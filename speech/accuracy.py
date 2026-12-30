"""Second-pass Mandarin recognition, with a bounded, in-memory speech window."""
import os
import re
from concurrent.futures import ThreadPoolExecutor
import time
from collections import deque
from pathlib import Path

import numpy as np
import sherpa_onnx as api

ROOT = Path(os.environ["LOCALAPPDATA"]) / "HuifangAI/speech-v1"
MODELS = {
    "paraformer": "sherpa-onnx-paraformer-zh-int8-2025-10-07",
    "sensevoice": "sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8-2025-09-09",
    "qwen": "sherpa-onnx-qwen3-asr-0.6B-int8-2026-03-25",
}


def load_model(name):
    root = ROOT / MODELS[name]
    model = str(root / "model.int8.onnx")
    tokens = str(root / "tokens.txt")
    if name == "paraformer":
        return api.OfflineRecognizer.from_paraformer(model, tokens, num_threads=4)
    if name == "sensevoice":
        return api.OfflineRecognizer.from_sense_voice(model, tokens, num_threads=4, language="zh", use_itn=False)
    return api.OfflineRecognizer.from_qwen3_asr(
        conv_frontend=str(next(root.glob("conv_frontend*.onnx"))),
        encoder=str(next(root.glob("encoder*.onnx"))),
        decoder=str(next(root.glob("decoder*.onnx"))),
        tokenizer=str(next(root.rglob("vocab.json")).parent), num_threads=5)


def detector():
    cfg = api.VadModelConfig()
    cfg.silero_vad.model = str(ROOT / "silero_vad.onnx")
    cfg.silero_vad.threshold = .48
    cfg.silero_vad.min_speech_duration = .16
    cfg.silero_vad.min_silence_duration = .62
    cfg.silero_vad.max_speech_duration = 14
    cfg.sample_rate = 16000
    cfg.num_threads = 1
    return api.VoiceActivityDetector(cfg, buffer_size_in_seconds=30)


class Dual:
    def __init__(self, online, name, background=False):
        self.online = online
        self.offline = load_model(name)
        self.name = name
        self.pool = ThreadPoolExecutor(max_workers=1) if background else None
        self.jobs = deque()

    def submit(self, fn, *args):
        if self.pool is None:
            return fn(*args)
        while self.jobs and (self.jobs[0].done() or len(self.jobs) >= 4):
            self.jobs.popleft().result()
        self.jobs.append(self.pool.submit(fn, *args))

    def finish(self):
        if self.pool:
            self.pool.shutdown(wait=True)
        while self.jobs:
            self.jobs.popleft().result()


def critical_change(first, final):
    # This is disagreement between recognizers, not a calibrated confidence score.
    def facts(text):
        numbers = re.findall(r"[零〇一二两三四五六七八九十百千万亿0-9]+", text.replace("两", "二"))
        limits = re.findall(r"禁止|取消|作废|暂停|改到|改成|不|别|未|没|只[能可]|等我", text)
        return numbers, limits
    return bool(first and final and facts(first) != facts(final))


class AccurateTrack:
    def __init__(self, engine, side, send, started):
        self.engine = engine
        self.side = side
        self.send = send
        self.started = started
        self.vad = detector()
        self.meter = 0.0
        self.pre = deque(maxlen=16)
        self.frames = []
        self.tail = np.empty(0, dtype=np.float32)
        self.envelope = 0.0
        self.last = ""
        self.live = None
        self.sequence = 0

    def feed(self, samples):
        if not len(samples):
            return
        self.meter = max(self.meter, float(np.max(np.abs(samples))))
        data = np.concatenate([self.tail, samples]).astype(np.float32, copy=False)
        end = len(data)//512*512
        for pos in range(0, end, 512):
            self.frame(data[pos:pos+512])
        self.tail = data[end:].copy()

    def frame(self, frame):
        self.envelope = max(float(np.max(np.abs(frame))), self.envelope*.96)
        gain = min(24, .42/max(.0175, self.envelope))
        audio = frame * np.float32(max(1, gain))
        self.vad.accept_waveform(audio)
        if self.live is None:
            self.pre.append(audio)
            if self.vad.is_speech_detected() or not self.vad.empty():
                self.sequence += 1
                self.at = max(0, round(1000*(time.monotonic()-self.started))-180)
                self.live = self.engine.online.create_stream()
                self.frames = list(self.pre)
                self.pre.clear()
                self.live.accept_waveform(16000, np.concatenate(self.frames))
        else:
            self.frames.append(audio)
            self.live.accept_waveform(16000, audio)
        if self.live is not None:
            while self.engine.online.is_ready(self.live):
                self.engine.online.decode_stream(self.live)
            text = self.engine.online.get_result(self.live).strip()
            if text and text != self.last:
                self.last = text
                self.send("text", side=self.side, text=text, final=False, at=self.at, seq=self.sequence)
        if not self.vad.empty():
            self.vad.pop()
            self.flush()
        elif len(self.frames) >= 485:
            self.flush()
            self.vad.reset()

    def flush(self):
        if self.live is None:
            return
        x = np.concatenate(self.frames)
        x = x - np.mean(x)
        x *= np.float32(min(16., .8/max(.0001, float(np.max(np.abs(x))))))
        # Finish the fast recognizer before comparing dates, amounts and negations.
        self.live.accept_waveform(16000, np.zeros(4800, dtype=np.float32))
        self.live.input_finished()
        while self.engine.online.is_ready(self.live):
            self.engine.online.decode_stream(self.live)
        first = self.engine.online.get_result(self.live).strip() or self.last
        self.engine.submit(self.review, x, first, self.at, self.sequence)
        self.frames.clear()
        self.last = ""
        self.live = None

    def review(self, samples, first, at, sequence):
        offline = self.engine.offline
        stream = offline.create_stream()
        stream.accept_waveform(16000, np.pad(samples, (2000, 3200)))
        offline.decode_stream(stream)
        text = stream.result.text.strip()
        self.send("text", side=self.side, text=text, final=True, at=at, seq=sequence,
                  revised=bool(first and text != first), check=critical_change(first, text))

    def finish(self):
        self.feed(np.zeros(14400, dtype=np.float32))
        self.flush()
        self.pre.clear()
        self.tail = np.empty(0, dtype=np.float32)
