#!/usr/bin/env python3
"""Local English voice worker. Runs in the English voice venv (../../setup-english-voice.sh), never in the engine venv.

argv : <engine> <voice>          pocket jean | pocket marius | kokoro af_heart | chatterbox vctk-p339 …
stdin: one JSON request per line  {"text": "Still fresh.", "out": "/path/phrase.wav"}
stdout: {"ready": true} once loaded, then one line per request
        {"ok": true, "dur": 1.23, "words": [{"text": "Still", "start": 0.03, "end": 0.31}, …], "wer": 0.0}

One request = one phrase (tts.py splits lines at sentence ends and "…", and puts the pauses in itself). The phrase is
spoken, trimmed, written as 24 kHz mono 16-bit, then timed word by word with faster-whisper base.en. The words
returned are the words of `text` (so "131" stays "131" for the captions) with the heard timings; a phrase whose
heard words differ too much from the text (dropped or garbled words) is spoken again, up to two more times.

Engines
  pocket  Kyutai Pocket TTS (100M, CPU, CC BY 4.0: credit "Voice: Kyutai Pocket TTS (CC BY 4.0)"). Voices: alba,
          marius, javert, jean, fantine, cosette, eponine, azelma … (jean is the channel voice, Dec 2026).
  kokoro  Kokoro-82M ONNX (Apache-2.0). Voices af_heart, am_michael, bm_george … Needs models/kokoro-v1.0.onnx and
          models/voices-v1.0.bin in the voice dir.
  chatterbox  Chatterbox Turbo (MIT) through llama.cpp's llama-tts: the channel voice since 31 Dec 2026 (the owner's pick by
          ear). Speaks whole paragraphs, so one sentence leads into the next; needs no torch and runs in the engine's own venv.
          The voice is a speaker of the open VCTK library (CC BY 4.0: credit it). BRIEF_CHATTERBOX_DIR has the files,
          setup-chatterbox.sh fetches them.
"""
import atexit
import difflib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import wave

ENGINE = sys.argv[1] if len(sys.argv) > 1 else "pocket"
VOICE = sys.argv[2] if len(sys.argv) > 2 else "jean"
DIR = os.environ.get("BRIEF_VOICE_DIR", os.path.expanduser("~/.local/share/daily-brief/english-voice"))
THREADS = int(os.environ.get("BRIEF_TTS_THREADS", "4"))
SR = 24000

os.environ.setdefault("OMP_NUM_THREADS", str(THREADS))
import numpy as np  # noqa: E402

# ------------------------------------------------------------------ numbers → words (what the voice must read)
ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()


def _w99(n):
    return ONES[n] if n < 20 else TENS[n // 10] + ("-" + ONES[n % 10] if n % 10 else "")


def _w999(n):
    h, r = divmod(n, 100)
    return " ".join(x for x in [(ONES[h] + " hundred") if h else "", _w99(r) if r or not h else ""] if x)


def int_words(n):
    if n == 0:
        return "zero"
    out = []
    for div, name in ((10**9, "billion"), (10**6, "million"), (1000, "thousand")):
        if n >= div:
            out.append(_w999(n // div) + " " + name)
            n %= div
    if n:
        out.append(_w999(n))
    return " ".join(out)


ABBR = {"jr.": "Junior", "sr.": "Senior", "dr.": "Doctor", "mr.": "Mister", "mrs.": "Missus", "vs": "versus", "vs.": "versus", "st.": "Saint"}


def spell(tok):
    if tok.lower() in ABBR:
        return ABBR[tok.lower()]
    if tok.lower().rstrip(",") in ABBR:
        return ABBR[tok.lower().rstrip(",")] + ","
    """'131' → 'one hundred thirty-one', '2026' → 'twenty twenty-six', '17.5' → 'seventeen point five', '3rd' → 'third'.
    Punctuation around the number is kept so the voice still pauses."""
    m = re.match(r"^([^\d]*?)(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(st|nd|rd|th|s)?([^\w]*)$", tok)
    if not m:
        return tok
    pre, num, suf, post = m.groups()
    pre = pre.replace("#", "number ").replace("≈", "about ").replace("~", "about ")
    raw = num.replace(",", "")
    if "." in raw:
        a, b = raw.split(".", 1)
        words = int_words(int(a)) + " point " + " ".join(ONES[int(d)] for d in b)
    else:
        n = int(raw)
        if suf == "s" and 1900 <= n <= 2099 and "," not in num:  # "1990s"
            words = _year(n)[:-1] + "ies" if _year(n).endswith("y") else _year(n) + "s"
            suf = ""
        elif 1900 <= n <= 2099 and "," not in num and not suf:
            words = _year(n)
        else:
            words = int_words(n)
        if suf in ("st", "nd", "rd", "th"):
            words = _ordinal(words)
    return pre + words + post


def _year(n):
    a, b = divmod(n, 100)
    if 2000 <= n <= 2009:
        return "two thousand" + (" " + ONES[b] if b else "")
    if b == 0:
        return _w99(a) + " hundred"
    return _w99(a) + (" oh " + ONES[b] if b < 10 else " " + _w99(b))


def _ordinal(words):
    last = re.split(r"[ -]", words)[-1]
    irr = {"one": "first", "two": "second", "three": "third", "five": "fifth", "eight": "eighth", "nine": "ninth", "twelve": "twelfth"}
    new = irr.get(last) or (last[:-1] + "ieth" if last.endswith("y") else last + "th")
    return words[: len(words) - len(last)] + new


def norm(s):
    return re.sub(r"[^\w]", "", s.lower())


# ------------------------------------------------------------------ engines
def load_engine():
    if ENGINE == "pocket":
        import torch

        torch.set_num_threads(THREADS)
        from pocket_tts import TTSModel

        m = TTSModel.load_model()
        state = m.get_state_for_audio_prompt(VOICE)

        def say(text):
            a = m.generate_audio(state, text).numpy().astype(np.float32).reshape(-1)
            return a, m.sample_rate

        return say
    if ENGINE == "kokoro":
        from kokoro_onnx import Kokoro

        k = Kokoro(os.path.join(DIR, "models", "kokoro-v1.0.onnx"), os.path.join(DIR, "models", "voices-v1.0.bin"))

        def say(text):
            a, sr = k.create(text, voice=VOICE, speed=1.0, lang="en-gb" if VOICE.startswith("b") else "en-us")
            return np.asarray(a, dtype=np.float32).reshape(-1), sr

        return say
    if ENGINE == "chatterbox":
        d = os.environ.get("BRIEF_CHATTERBOX_DIR", os.path.expanduser("~/.local/share/daily-brief/chatterbox"))
        tmp = tempfile.mkdtemp(prefix="cbt-")
        atexit.register(lambda: shutil.rmtree(tmp, ignore_errors=True))
        out = os.path.join(tmp, "a.wav")

        def say(text, attempt=0):
            if os.path.exists(out):
                os.remove(out)
            # the first try always has the same seed: the same words give the same take
            subprocess.run(["nice", "-n", "10", os.path.join(d, "bin", "llama-tts"), "-m", os.path.join(d, "chatterbox-turbo-BF16.gguf"), "-mm", os.path.join(d, "mmproj-chatterbox-turbo-F16.gguf"),
                            "--tts-speaker-file", os.path.join(d, VOICE + ".wav"), "-n", "1500", "-t", str(THREADS), "--seed", str(7 + attempt * 12), "-p", text, "-o", out],
                           check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=600)
            with wave.open(out) as w:
                a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
                return a.reshape(-1, w.getnchannels()).mean(axis=1), w.getframerate()

        return say
    raise SystemExit(f"unknown engine {ENGINE}")


_whisper = None


def whisper():
    global _whisper
    if _whisper is None:
        from faster_whisper import WhisperModel

        _whisper = WhisperModel("base.en", device="cpu", compute_type="int8", cpu_threads=THREADS)
    return _whisper


def resample(a, sr):
    if sr == SR:
        return a
    x = np.linspace(0, len(a) - 1, int(len(a) * SR / sr))
    return np.interp(x, np.arange(len(a)), a).astype(np.float32)


def trim(a):
    """Cut the silence and stray breath the model leaves at both ends: loudness in 10 ms windows against the
    phrase's own speech level (a quiet breath after "No." used to stay in as almost a second of dead air)."""
    win = int(SR * 0.01)
    n = len(a) // win
    if n < 3:
        return a
    rms = np.sqrt(np.mean(a[: n * win].reshape(n, win) ** 2, axis=1))
    thr = max(0.006, float(np.percentile(rms, 95)) * 0.1)
    on = np.where(rms > thr)[0]
    if not len(on):
        return a
    # sound separated from the speech by over 0.25 s of quiet and much weaker than it is a breath or a click
    # (one after "No." left 1.4 s of dead air): drop such bits at both ends, keep the last word's natural decay
    peak = float(np.percentile(rms, 95))
    groups = np.split(on, np.where(np.diff(on) > 25)[0] + 1)
    weak = lambda g: float(rms[g].max()) < 0.2 * peak
    while len(groups) > 1 and weak(groups[-1]):
        groups.pop()
    while len(groups) > 1 and weak(groups[0]):
        groups.pop(0)
    first, last = int(groups[0][0]), int(groups[-1][-1])
    return a[max(0, (first - 4) * win): min(len(a), (last + 6) * win)]


def heard_words(a):
    # a numpy array at 16 kHz (the file path route needs a PyAV build that matches faster-whisper)
    x = np.interp(np.linspace(0, len(a) - 1, int(len(a) * 16000 / SR)), np.arange(len(a)), a).astype(np.float32)
    segs, _ = whisper().transcribe(x, language="en", word_timestamps=True, beam_size=1, vad_filter=False, condition_on_previous_text=False)
    out = []
    for s in segs:
        for w in s.words or []:
            out.append({"text": w.word.strip(), "start": float(w.start), "end": float(w.end)})
    return out


def fix_heard(heard, a):
    """Whisper writes a number said as several words ("one hundred sixty-four") as one word "164" and sometimes
    gives it no length, stuck to the start of the next word, so the caption came 1.4 s late (af_heart, "record:
    ₹164 crore"). Such a word starts where the sound starts again after the previous word."""
    win = int(SR * 0.01)
    n = len(a) // win
    if n < 3:
        return heard
    rms = np.sqrt(np.mean(a[: n * win].reshape(n, win) ** 2, axis=1))
    thr = max(0.006, float(np.percentile(rms, 95)) * 0.1)
    for i, w in enumerate(heard):
        prev = heard[i - 1]["end"] if i else 0.0
        if w["end"] - w["start"] >= 0.08 or w["start"] - prev < 0.15:
            continue
        i0, i1 = int(prev * 100), min(n, int(w["start"] * 100))
        start, quiet = i0, 0
        for k in range(i0, i1):  # first sound after a quiet stretch (≥ 0.1 s) that follows the previous word
            if rms[k] <= thr:
                quiet += 1
            elif quiet >= 10:
                start = k
                break
            else:
                quiet = 0
        w["start"] = round(start / 100, 3)
        if i + 1 < len(heard):
            w["end"] = max(w["end"], heard[i + 1]["start"])
    return heard


def time_words(tokens, heard, dur):
    """Give each script token the timing of the heard word(s) it matches; tokens the ear wrote differently
    ("131" vs "one hundred thirty-one", "Doomsday" vs "Dooms day") share the time between their matched neighbours."""
    a = [norm(spell(t)) for t in tokens]
    b = [norm(spell(w["text"])) for w in heard]
    res = [None] * len(tokens)
    sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal" or (tag == "replace" and i2 - i1 == j2 - j1):
            for k in range(i2 - i1):
                res[i1 + k] = (heard[j1 + k]["start"], heard[j1 + k]["end"])
        elif tag == "replace" and j2 > j1:
            # n script tokens ↔ m heard words: spread the heard span over the tokens by spoken length
            s0, e0 = heard[j1]["start"], heard[j2 - 1]["end"]
            ln = [max(1, len(a[i])) for i in range(i1, i2)]
            tot, acc = sum(ln), 0
            for k, i in enumerate(range(i1, i2)):
                res[i] = (s0 + (e0 - s0) * acc / tot, s0 + (e0 - s0) * (acc + ln[k]) / tot)
                acc += ln[k]
    # anything left (not heard at all) sits between its neighbours
    for i in range(len(res)):
        if res[i] is None:
            prev = next((res[k][1] for k in range(i - 1, -1, -1) if res[k]), 0.02)
            j = next((k for k in range(i + 1, len(res)) if res[k]), None)
            nxt = res[j][0] if j is not None else dur - 0.02
            n = (j if j is not None else len(res)) - i
            step = max(0.05, (nxt - prev) / (n + 0))
            res[i] = (prev, min(dur, prev + step))
    # the phrase is trimmed to its sound: the first word starts where the sound starts, the last ends with it
    # (Whisper often puts the first word ~0.2 s late, which made captions lag and pauses look longer)
    if res:
        res[0] = (min(res[0][0], 0.04), res[0][1])
        res[-1] = (res[-1][0], max(res[-1][1], dur - 0.06))
    return [{"text": t, "start": round(max(0.0, s), 3), "end": round(min(dur, max(s + 0.04, e)), 3)} for t, (s, e) in zip(tokens, res)]


def wer(tokens, heard):
    a = [norm(x) for x in " ".join(spell(t) for t in tokens).replace("-", " ").split() if norm(x)]
    b = [norm(x) for x in " ".join(spell(w["text"]) for w in heard).replace("-", " ").split() if norm(x)]
    if not a:
        return 0.0
    sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
    same = sum(i2 - i1 for tag, i1, i2, _, _ in sm.get_opcodes() if tag == "equal")
    return round(1 - same / max(len(a), 1), 3)


def respelled():
    """[(spoken, display)] of config/pronunciation/en.json: a name given to the voice as "Latt-veria" must be HEARD as "Latveria"."""
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "config", "pronunciation", "en.json")
    try:
        with open(f, encoding="utf-8") as h:
            es = json.load(h)["entries"]
        return [(e["spoken"], e["display"]) for e in es if e.get("status") == "ok" and e["spoken"] != e["display"]]
    except (OSError, ValueError, KeyError):
        return []


def shown(text, names):
    for spoken, display in names:
        text = re.sub(r"(?<!\w)" + re.escape(spoken) + r"(?!\w)", lambda _: display, text)
    return text


def main():
    try:
        os.nice(10)
    except OSError:
        pass
    say = load_engine()
    names = respelled()
    print(json.dumps({"ready": True}), flush=True)
    for line in sys.stdin:
        if not line.strip():
            continue
        try:
            req = json.loads(line)
            text = re.sub(r"\s+", " ", req["text"]).strip()
            tokens = text.split()
            speak = " ".join(spell(t) for t in tokens)
            real = shown(text, names).split()  # with the names as they are really written
            best = None
            whole = ENGINE == "chatterbox"  # a paragraph: one wrong word in forty is already a mistake
            for attempt in range(7 if whole else 3):
                a, sr = say(speak, attempt) if whole else say(speak)
                a = trim(resample(a, sr))
                peak = float(np.abs(a).max()) or 1.0
                a = a * min(1.0, 0.89 / peak)
                heard = fix_heard(heard_words(a), a)
                e = wer(real, heard)
                if whole:  # a take that rushes, drags or goes on after the last word is a bad take
                    wps = len(speak.split()) / max(0.5, len(a) / SR)
                    e += 0.2 if not 1.9 <= wps <= 3.9 else 0
                    e += 0.1 if heard and len(a) / SR - heard[-1]["end"] > 0.7 else 0
                if best is None or e < best[0]:
                    best = (e, a, heard)
                if e <= (0.02 if whole else 0.15):
                    break
            e, a, heard = best
            with wave.open(req["out"], "wb") as w:
                w.setnchannels(1), w.setsampwidth(2), w.setframerate(SR)
                w.writeframes((np.clip(a, -1, 1) * 32767).astype(np.int16).tobytes())
            dur = len(a) / SR
            print(json.dumps({"ok": True, "dur": round(dur, 3), "wer": e, "words": time_words(tokens, heard, dur)}), flush=True)
        except Exception as ex:  # keep serving; tts.py decides what to do
            print(json.dumps({"ok": False, "error": f"{type(ex).__name__}: {ex}"}), flush=True)


if __name__ == "__main__":
    main()
