"""Local, fixed ASR comparison. Uses Windows synthesized speech only, never a microphone."""
import re
import sys
import time
import statistics
import numpy as np
import stream

CASES = [
    ("客户预算五万元，明天下午三点微信联系", "五万 三点 微信"),
    ("报价四万九千元，不能写成四万九千八百元", "四万九千元 不能 四万九千八百元"),
    ("不要打电话，只能发邮件", "不要 电话 只能 邮件"),
    ("原来约的周三取消，改到周五上午十点半", "周三 取消 周五 十点半"),
    ("先试用三十天，合同还没签", "三十天 还没签"),
    ("如果我没回复，就别再发消息了", "如果 没回复 别再发"),
    ("一共十二家门店，先在苏州试点三家", "十二家 苏州 三家"),
    ("预留两万元，剩下八万元才是采购预算", "预留 两万 八万 预算"),
    ("王经理说先发报价单，不要发合同", "报价单 不要 合同"),
    ("下周二下午两点半给我发微信", "下周二 两点半 微信"),
    ("等我通知，暂时不要再联系我", "等我通知 不要再联系"),
    ("不是十五万，是五十万，还没审批", "不是 十五万 五十万 还没审批"),
]


def normalize(s):
    # Treat common numeric renderings of the same test values identically.
    s = re.sub(r"[^\w]", "", s.lower()).replace("两", "二")
    for spoken, written in [("四万九千八百", "49800"), ("四万九千", "49000"),
                            ("十五万", "150000"), ("五十万", "500000"),
                            ("三十", "30"), ("十二", "12"), ("十", "10")]:
        s = s.replace(spoken, written)
    s = s.translate(str.maketrans("零一二三四五六七八九", "0123456789"))
    return re.sub(r"(\d+)万", lambda m: str(int(m[1])*10000), s)


def distance(a, b):
    prev = list(range(len(b)+1))
    for i, c in enumerate(a):
        row = [i+1]
        for j, d in enumerate(b):
            row.append(min(row[-1]+1, prev[j+1]+1, prev[j]+(c != d)))
        prev = row
    return prev[-1]


def variants(samples):
    rng = np.random.default_rng(20261230)
    for name in ["clean", "quiet", "noisy"]:
        batch = []
        for x in samples:
            a = x.copy()
            if name == "quiet":
                a *= .012
            if name == "noisy":
                a[1800:] += .24*x[:-1800]
                a += rng.normal(0, np.sqrt(np.mean(x*x))*.25, len(x))
                a *= .07
            batch.append(a)
        yield name, batch


def public_clips(folder, count=24):
    """Use only local, public Google FLEURS cmn_hans_cn test data, in archive order."""
    import tarfile
    from pathlib import Path
    root = Path(folder)
    rows = [line.split("\t") for line in (root / "test.tsv").read_text(encoding="utf-8").splitlines()]
    texts = {r[1]: r[3] for r in rows}
    clips, refs = [], []
    with tarfile.open(root / "samples.tar.gz", "r|gz") as t:
        for entry in t:
            if not entry.isfile():
                continue
            data = t.extractfile(entry).read()
            assert data[20:28] == bytes.fromhex("03000100803e0000")
            idx = data.index(b"data", 36)
            n = int.from_bytes(data[idx+4:idx+8], "little")
            clips.append(np.frombuffer(data, dtype="<f4", offset=idx+8, count=n//4))
            refs.append((texts[Path(entry.name).name], ""))
            if len(clips) == count:
                break
    assert len(clips) == count
    return refs, clips


def run(engine, samples, label, refs=None):
    elapsed = []
    for kind, batch in (variants(samples) if refs is None else [('FLEURS',samples)]):
        failures = edits = chars = 0
        for index, ((text, keys), data) in enumerate(zip(refs or CASES, batch)):
            out = []
            stream.send = lambda k, **r: out.append(r["text"]) if k == "text" and r.get("final") else None
            stream.started = time.monotonic()
            track = stream.Track(engine, "self")
            for i in range(0, len(data), 320):
                track.feed(data[i:i+320])
            track.finish()
            elapsed.append(time.monotonic()-stream.started)
            actual = "".join(out)
            a, b = normalize(text), normalize(actual)
            edits += distance(a,b)
            chars += len(a)
            if not all(normalize(k) in b for k in keys.split()):
                failures += 1
                if "--detail" in sys.argv:
                    print(kind, index+1, actual)
        if refs:
            print(label, kind, "CER %.2f%% (%d/%d)" % (100*edits/chars, edits,chars), flush=True)
            continue
        print(label,kind, "CER %.2f%% (%d/%d)" % (100*edits/chars, edits,chars),
              "keywords %d/%d" % (len(CASES)-failures,len(CASES)),flush=True)
    print("Median compute per clip %.0f ms" % (1000*statistics.median(elapsed)),flush=True)


if __name__ == "__main__":
    folder = next((arg.split("=", 1)[1] for arg in sys.argv if arg.startswith("--fleurs=")), None)
    refs, clips = public_clips(folder) if folder else (None, [stream.speech_sample(s) for s, _ in CASES])
    from accuracy import Dual, MODELS, ROOT
    online = stream.recognizer()
    names = [n for n in sys.argv[1:] if not n.startswith("--")] or ["baseline"] + [
        k for k, v in MODELS.items() if (ROOT / v).is_dir()]
    for name in names:
        engine = online if name == "baseline" else Dual(online, name)
        run(engine, clips, name, refs)
