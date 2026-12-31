"""Listen back to a finished narration: transcribe every line with faster-whisper and compare it with the script.

Runs in the local English voice venv (it has faster-whisper), for every engine, so cloud voices (edge Ava) get the
same check the local worker does phrase by phrase. It never changes the audio; it reports.

stdin:  {"lines": [{"id", "text", "file"}], "out": "<edition>/voice/report.json"}
stdout: {"ok": bool, "lines": n, "flagged": [{"id", "wer", "missing", "extra"}], "wpm": float}
"""

import difflib
import json
import os
import re
import sys
import wave

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402

import voice_worker as vw  # noqa: E402

# a line is flagged when over this share of its words was not heard, or a word was dropped / said twice
LIMIT = float(os.environ.get("BRIEF_VOICE_WER", "0.15"))


# unit words the voice adds or Whisper writes as a symbol ("$72M" said "72 million dollars", heard "$72 million"):
# they say nothing about a dropped or doubled word, so neither side counts them
UNITS = {"dollar", "dollars", "percent", "rupee", "rupees", "rs", "inr", "usd"}


def tidy(text):
    """Whisper splits numbers and abbreviations ("131 .5", "4 ,000", "16 %", "U .S.", "Spider -Man"): glue them back."""
    text = re.sub(r"(\d) (?=[.,]\d)", r"\1", text)
    text = re.sub(r"(\d) %", r"\1%", text)
    text = re.sub(r"\b([A-Za-z]) \.(?=[A-Za-z]\.)", r"\1.", text)
    return re.sub(r"(\w) -(?=\w)", r"\1-", text)


def words(seq):
    out = []
    for x in " ".join(seq).replace("-", " ").split():
        w = vw.norm(x)
        if w and w not in UNITS:
            out.append(w)
    return out


def same_when_joined(a, b):
    """'walk ups' vs 'walkups', 'l o l' vs 'lol', 'up front' vs 'upfront': the same speech, written differently."""
    return "".join(a) == "".join(b)


def main():
    try:
        os.nice(10)
    except OSError:
        pass
    req = json.load(sys.stdin)
    rows, flagged, spoken, secs = [], [], 0, 0.0
    for ln in req["lines"]:
        with wave.open(ln["file"]) as w:
            sr = w.getframerate()
            a = (np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768).reshape(-1, w.getnchannels()).mean(axis=1)
        a = vw.resample(a, sr)
        heard = vw.heard_words(a)
        script = words(vw.spell(t) for t in ln["text"].split())
        ear = words(vw.spell(t) for t in tidy(" ".join(w["text"] for w in heard)).split())
        sm = difflib.SequenceMatcher(None, script, ear, autojunk=False)
        missing, extra = [], []
        ops = sm.get_opcodes()
        for tag, i1, i2, j1, j2 in ops:
            if tag == "replace" and same_when_joined(script[i1:i2], ear[j1:j2]):
                continue
            if tag in ("delete", "replace") and (tag == "delete" or (i2 - i1) > (j2 - j1)):
                missing += script[i1:i2]
            if tag == "insert":
                extra += ear[j1:j2]
        same = sum(i2 - i1 for tag, i1, i2, j1, j2 in ops if tag == "equal" or (tag == "replace" and same_when_joined(script[i1:i2], ear[j1:j2])))
        wer = round(1 - same / max(len(script), 1), 3) if script else 0.0
        # a word said twice in a row that the script says once ("the the")
        rep = [ear[k] for k in range(1, len(ear)) if ear[k] == ear[k - 1] and not any(script[i] == script[i - 1] == ear[k] for i in range(1, len(script)))]
        row = {"id": ln["id"], "wer": wer, "missing": missing, "extra": extra, "repeated": rep, "heard": " ".join(w["text"] for w in heard)}
        rows.append(row)
        spoken += len(script)
        secs += len(a) / vw.SR
        if wer > LIMIT or (missing and len(missing) >= 2) or rep:
            flagged.append({k: row[k] for k in ("id", "wer", "missing", "extra", "repeated")})
    wpm = round(spoken / secs * 60, 1) if secs else 0.0
    report = {"ok": not flagged, "limit": LIMIT, "wpm": wpm, "flagged": flagged, "lines": rows}
    with open(req["out"], "w") as f:
        json.dump(report, f, indent=1)
    print(json.dumps({"ok": not flagged, "lines": len(rows), "flagged": flagged, "wpm": wpm}))


if __name__ == "__main__":
    main()
