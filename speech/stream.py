"""Local streaming ASR. stdout carries JSON text only. No live audio is written to disk."""
import contextlib
import hashlib
import json
import os
import sys
import threading
import time
import wave
from pathlib import Path

import numpy as np
import sherpa_onnx

MODEL = Path(os.environ["LOCALAPPDATA"]) / "HuifangAI/speech-v1/sherpa-onnx-streaming-zipformer-zh-14M-2023-02-23"
STOP = threading.Event()
OUTPUT = threading.Lock()
APPS = {"weixin.exe", "wechat.exe"}


def send(event, **payload):
    with OUTPUT:
        print(json.dumps(dict(event=event, **payload), ensure_ascii=False), flush=True)


def control():
    # stop, EOF (the local server has exited), or disconnected browser.
    try:
        os.read(0, 32)
    finally:
        STOP.set()


def recognizer():
    return sherpa_onnx.OnlineRecognizer.from_transducer(
        tokens=str(MODEL / "tokens.txt"),
        encoder=str(MODEL / "encoder-epoch-99-avg-1.int8.onnx"),
        decoder=str(MODEL / "decoder-epoch-99-avg-1.onnx"),
        joiner=str(MODEL / "joiner-epoch-99-avg-1.int8.onnx"),
        num_threads=2, enable_endpoint_detection=True,
        rule1_min_trailing_silence=2.5, rule2_min_trailing_silence=0.85,
        rule3_min_utterance_length=16)


def Track(engine, side):
    if hasattr(engine, 'offline'):
        from accuracy import AccurateTrack
        return AccurateTrack(engine, side, send, started)
    return PreviewTrack(engine, side)


class PreviewTrack:
    def __init__(self, engine, side):
        self.engine = engine
        self.side = side
        self.stream = engine.create_stream()
        self.last = ""
        self.since = None
        self.meter = 0.0
        self.envelope = 0.0

    def feed(self, samples, finish=False):
        if len(samples):
            peak = float(np.max(np.abs(samples)))
            self.meter = max(self.meter, peak)
            if self.side == "self" and not finish:
                # Maintain a decaying peak across small WASAPI frames. Keep the meter raw.
                self.envelope = max(peak, self.envelope * np.exp(-len(samples) / 16000))
                gain = min(16.0, 0.40 / max(self.envelope, 0.025))
                if gain > 1.0:
                    samples = (samples * np.float32(gain)).astype(np.float32, copy=False)
            if self.since is None and peak > 0.003:
                self.since = time.monotonic()
            self.stream.accept_waveform(16000, samples)
        if finish:
            self.stream.input_finished()
        while self.engine.is_ready(self.stream):
            self.engine.decode_stream(self.stream)
            text = self.engine.get_result(self.stream).strip()
            if text != self.last:
                self.last = text
                self.emit(False)
            if self.engine.is_endpoint(self.stream):
                self.flush()
                self.engine.reset(self.stream)
        if finish:
            self.flush()

    def emit(self, final):
        send("text", side=self.side, text=self.last, final=final,
             at=round(1000*((self.since or time.monotonic())-started)))

    def flush(self):
        if self.last:
            self.emit(True)
        self.last = ""
        self.since = None

    def finish(self):
        self.feed(np.zeros(16000, dtype=np.float32), True)


def speech_sample(text):
    # Only these fixed, fictitious sentences go to Windows' local synthesizer.
    from comtypes.client import CreateObject
    voice = CreateObject("SAPI.SpVoice", dynamic=True)
    voices = voice.GetVoices("Language=804")
    if not voices.Count:
        raise RuntimeError("no zh voice")
    voice.Voice = voices.Item(0)
    buf = CreateObject("SAPI.SpMemoryStream", dynamic=True)
    fmt = CreateObject("SAPI.SpAudioFormat", dynamic=True)
    fmt.Type = 18
    buf.Format = fmt
    voice.AudioOutputStream = buf
    voice.Speak(text, 0)
    return np.frombuffer(bytes(buf.GetData()), dtype="<i2").astype(np.float32)/32768


def demo(engine, fast):
    lines = ["您好，请问您这边的预算是多少", "我们的预算是五万元", "请问什么时候方便联系您", "明天下午三点给我发微信"]
    try:
        clips = [speech_sample(s) for s in lines]
    except Exception:
        clips = []
        for f in ("0.wav", "1.wav"):
            with wave.open(str(MODEL/"test_wavs"/f), "rb") as w:
                clips.append(np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(np.float32)/32768)
    send("ready", at=round(1000*(time.monotonic()-started)), mode="demo", generated=len(clips)==4)
    for i, audio in enumerate(clips):
        track = Track(engine, "customer" if i % 2 else "self")
        for pos in range(0, len(audio), 3200):
            if STOP.is_set():
                break
            track.feed(audio[pos:pos+3200])
            if not fast:
                send("level", **{track.side:track.meter})
                track.meter = 0
                STOP.wait(0.2)
        track.finish()
        if STOP.is_set():
            break


def call_session():
    # Inspect session metadata only. Capture is limited to the active WeChat tree.
    import psutil
    from pycaw.pycaw import AudioUtilities, IAudioSessionControl2
    for dev in AudioUtilities.GetAllDevices(1, 1):
        sessions = dev.AudioSessionManager.GetSessionEnumerator()
        for i in range(sessions.GetCount()):
            ctl = sessions.GetSession(i).QueryInterface(IAudioSessionControl2)
            if ctl.GetState() != 1 or not ctl.GetProcessId():
                continue
            try:
                p = psutil.Process(ctl.GetProcessId())
                if p.name().lower() not in APPS:
                    continue
                while True:
                    parent = p.parent()
                    if not parent or parent.name().lower() not in APPS:
                        break
                    p = parent
                return p.pid, dev.id
            except psutil.Error:
                continue
    return None


def mic_sources():
    import capture_system_or_process_audio as audio
    devices = audio.input_devices()
    default = audio.default_input_device_id() if devices else None
    for dev in devices:
        key = hashlib.sha256(dev.device_id.encode()).hexdigest()[:16]
        yield {"key": key, "name": dev.name, "default": dev.device_id == default}, dev.device_id


def legacy_input(engine, source):
    # Some drivers open successfully in WASAPI but never deliver frames.
    # Only retry the same, uniquely named device through Windows MME.
    import pyaudiowpatch as pa
    name = source[0]["name"]
    if sum(info["name"] == name for info, _ in mic_sources()) != 1:
        raise RuntimeError("ambiguous device")
    with pa.PyAudio() as host:
        devices = [d for d in host.get_device_info_generator()
                   if d["name"] == name and d["maxInputChannels"] and
                   host.get_host_api_info_by_index(d["hostApi"])["type"] == pa.paMME]
        if len(devices) != 1:
            raise RuntimeError("device")
        with contextlib.closing(host.open(format=pa.paInt16, channels=1, rate=16000,
                                         input=True, input_device_index=devices[0]["index"],
                                         frames_per_buffer=800)) as stream:
            track = Track(engine, "self")
            started_input = received = meter = time.monotonic()
            send("ready", at=round(1000*(received-started)), mode="mic", compatibility=True)
            try:
                while not STOP.wait(0.02):
                    now = time.monotonic()
                    if now-started_input > 7200:
                        return "limit"
                    if now-received > 5:
                        raise RuntimeError("device")
                    if stream.get_read_available() >= 800:
                        pcm = stream.read(800, exception_on_overflow=False)
                        received = now
                        track.feed(np.frombuffer(pcm, dtype="<i2").astype(np.float32)/32768)
                    if now-meter >= 0.2:
                        send("level", self=track.meter)
                        track.meter = 0
                        meter = now
            finally:
                track.finish()
    return "manual"


def live(engine, mode, selected=""):
    import capture_system_or_process_audio as audio
    if mode == "wechat":
        send("waiting")
        deadline = time.monotonic()+90
        while not STOP.is_set():
            session = call_session()
            if session:
                break
            if time.monotonic() >= deadline:
                return "timeout"
            STOP.wait(0.6)
        if STOP.is_set():
            return "manual"
        pid, device = session
        inputs = {"customer": audio.process(pid, scope="tree"), "self": audio.input_device(device)}
    else:
        source = next((pair for pair in mic_sources() if
                       (pair[0]["key"] == selected if selected else pair[0]["default"])), None)
        if not source:
            send("error", code="missing_input")
            return "missing"
        inputs = {"self": audio.input_device(source[1])}
    retry = False
    streams = {}
    tracks = {}
    since = None
    with contextlib.ExitStack() as stack:
        for side, target in inputs.items():
            converter = audio.OutputConverter(rate=16000, channels=1, sample_format="f32")
            streams[side] = stack.enter_context(audio.capture(target, output_converter=converter, silence_on_idle=True))
            tracks[side] = Track(engine, side)
        send("ready", at=round(1000*(time.monotonic()-started)), mode=mode)
        start = last_check = meter = time.monotonic()
        received = {k:start for k in streams}
        reason = "manual"
        try:
            while not STOP.wait(0.025):
                now = time.monotonic()
                if now-start > 7200:
                    reason = "limit"
                    break
                if mode == "wechat" and now-last_check >= 0.55:
                    last_check = now
                    current = call_session()
                    if current != session:
                        since = since or now
                        if now-since >= 3:
                            reason = "hangup"
                            break
                    else:
                        since = None
                for side, stream in streams.items():
                    result = stream.read(3200, timeout_ms=60)
                    if mode == "mic" and received[side] == start and (result.failure or (not result.blocks and now-start > 2)):
                        retry = True
                        break
                    if result.failure or now-received[side]>6:
                        raise RuntimeError("device")
                    for block in result.blocks:
                        received[side] = time.monotonic()
                        if since is None:
                            tracks[side].feed(block.to_numpy().reshape(-1))
                if retry:
                    break
                if now-meter >= 0.2:
                    send("level", **{s:t.meter for s,t in tracks.items()})
                    for track in tracks.values():
                        track.meter = 0
                    meter = now
        finally:
            for track in tracks.values():
                track.finish()
    if retry and not STOP.is_set():
        send("retry")
        return legacy_input(engine, source)
    return reason


def main():
    mode = sys.argv[1]
    if mode == "devices":
        send("devices", devices=[info for info, _ in mic_sources()])
        return
    if mode != "check":
        threading.Thread(target=control, daemon=True).start()
    from accuracy import Dual
    engine = Dual(recognizer(), "qwen", background=True)
    try:
        if mode == "check":
            import capture_system_or_process_audio
            call_session()
            demo(engine, True)
            return
        if mode == "demo":
            demo(engine, False)
            reason = "demo"
        elif mode in ("wechat", "mic"):
            reason = live(engine, mode, sys.argv[2] if mode == "mic" and len(sys.argv) > 2 else "")
        else:
            raise ValueError()
    finally:
        engine.finish()
    send("end", reason=reason)


if __name__ == "__main__":
    started = time.monotonic()
    try:
        main()
    except Exception as error:
        send("error", code=type(error).__name__)
        sys.exit(1)
