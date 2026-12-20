#!/usr/bin/env python3
"""Voice gaps: word alignment and gap measurement (docs/FIX_PLAN.md "Voice: sentence gaps as a hard gate").

Runs in video-engine/python/.venv (requirements-align.txt: faster-whisper, numpy), CPU only, 2 threads, nice 10.

mode "align"  : every clip is transcribed with faster-whisper (word_timestamps) and its words are matched to the
                engine's words; the result is the clip's measured word times, where its speech starts and ends in
                the audio, and its quiet stretches (captions are kept out of them).
  stdin  {"mode": "align", "lang", "model"?, "threads"?, "cache", "clips": [{"id", "file", "text", "words": [{text,start,end}]}]}
  stdout {"model", "threshold", "clips": {"<id>": {"words": [{text,start,end,src}], "speech_start", "speech_end",
          "quiet": [[a, b]], "matched": n, "heard": n}}}
mode "measure": the voice track is put together exactly as the timeline places the clips, and every planned pause
                (join) is measured there: the longest quiet stretch around the words' boundary (gapcore), where the
                boundary comes from the timeline's word times and is confirmed by the Whisper words. Writes the
                listen clip (the 3 tightest sentence joins with ~3 s around each).
  stdin  {"mode": "measure", "lang", "model"?, "threads"?, "cache", "lines": [{"id", "file", "clipStart"}],
          "joins": [{"key", "a", "b", ...}], "clip": {"out", "n", "context"} | null}
  stdout {"model", "threshold", "joins": {"<key>": {"measured_ms", "from", "to", "confirmed"}}, "clip": {...} | null}

Model per language (tiny or base int8 only, the brief's CPU limit): English "base.en" (English-only base: clearly
better word timing than tiny.en at ~2x its cost, still ~15x real time on 2 threads), Hindi "base" (multilingual; tiny
mostly mishears Hinglish). Override with BRIEF_ALIGN_MODEL_EN / BRIEF_ALIGN_MODEL_HI.
"""
import difflib
import hashlib
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

try:
    import numpy as np
    from faster_whisper import WhisperModel
except Exception as e:  # never pass silently: the gate must measure
    sys.stderr.write(
        f"gaps.py: missing package ({e}). Install: ~/.local/bin/uv pip install --python video-engine/python/.venv/bin/python -r video-engine/python/requirements-align.txt\n"
    )
    sys.exit(2)

import gapcore  # noqa: E402

FFMPEG = os.environ.get("FFMPEG", "ffmpeg")
SR = gapcore.SR
MODELS = {"en": os.environ.get("BRIEF_ALIGN_MODEL_EN", "base.en"), "hi": os.environ.get("BRIEF_ALIGN_MODEL_HI", "base")}
_model = {}


def model(name, threads):
    if name not in _model:
        if not any(name.startswith(x) for x in ("tiny", "base")):
            raise SystemExit(f"gaps.py: model {name} is over the CPU limit (tiny or base only)")
        _model[name] = WhisperModel(name, device="cpu", compute_type="int8", cpu_threads=threads, num_workers=1)
    return _model[name]


def decode(path, rate):
    r = subprocess.run([FFMPEG, "-v", "error", "-i", path, "-f", "s16le", "-ac", "1", "-ar", str(rate), "-"], capture_output=True, check=True)
    return np.frombuffer(r.stdout, dtype=np.int16)


def levels_np(x):
    """gapcore.levels for a numpy int16-scale array (same windows, every 4th sample)."""
    win = int(SR * gapcore.WIN)
    n = len(x) // win
    if n == 0:
        return []
    m = np.abs(x[: n * win].astype(np.float32)).reshape(n, win)[:, ::4]
    return (m.sum(axis=1) * 4.0 / win).tolist()


def file_key(path, name):
    st = os.stat(path)
    return hashlib.sha1(f"{path}|{st.st_size}|{int(st.st_mtime_ns)}|{name}".encode()).hexdigest()[:20]


def whisper_words(path, text, lang, name, threads, cache):
    """Words heard in one clip (seconds from the clip start), cached by file and model."""
    k = file_key(path, name)
    if k in cache:
        return cache[k]
    x = decode(path, 16000).astype(np.float32) / 32768.0
    segs, _ = model(name, threads).transcribe(
        x, language=lang, word_timestamps=True, beam_size=1, vad_filter=False, condition_on_previous_text=False, initial_prompt=text[:200] if text else None,
        # one greedy pass: no temperature fallback re-decoding (on Hindi it looped for minutes per clip), and a clip
        # is at most ~30 s of speech, so ~3 tokens a word is plenty
        temperature=0.0, max_new_tokens=220, without_timestamps=False,
    )
    out = []
    for s in segs:
        for w in s.words or []:
            if w.word.strip():
                out.append({"text": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3)})
    cache[k] = out
    return out


def match(eng, heard, max_shift=0.35):
    """Measured times for the engine's words: a heard (Whisper) word that matches it in order and is within
    max_shift s of it gives its time; the rest keep the engine's time (src "engine")."""
    if not eng:  # nothing from the engine (an older clip measured as it is): the heard words are the timing
        return [dict(w, src="whisper") for w in heard], len(heard)
    a = [gapcore.norm(w["text"]) for w in eng]
    b = [gapcore.norm(w["text"]) for w in heard]
    out = [dict(w, src="engine") for w in eng]
    sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
    n = 0
    for blk in sm.get_matching_blocks():
        for k in range(blk.size):
            i, j = blk.a + k, blk.b + k
            if not a[i]:
                continue
            h = heard[j]
            if abs(h["start"] - eng[i]["start"]) <= max_shift:
                out[i] = {"text": eng[i]["text"], "start": h["start"], "end": max(h["start"] + 0.02, h["end"]), "src": "whisper"}
                n += 1
    return out, n


def speech_edges(lv, thr):
    loud = [i for i, v in enumerate(lv) if v > thr]
    if not loud:
        return 0.0, len(lv) * gapcore.WIN
    return loud[0] * gapcore.WIN, (loud[-1] + 1) * gapcore.WIN


def quiet_runs(lv, thr, a, b, min_len=0.08):
    out, i = [], int(a / gapcore.WIN)
    stop = min(len(lv), int(b / gapcore.WIN))
    while i < stop:
        if lv[i] <= thr:
            j = i
            while j < stop and lv[j] <= thr:
                j += 1
            if (j - i) * gapcore.WIN >= min_len:
                out.append([round(i * gapcore.WIN, 3), round(j * gapcore.WIN, 3)])
            i = j
        else:
            i += 1
    return out


def load_cache(path):
    try:
        with open(path) as f:
            return json.load(f)
    except Exception:
        return {}


def save_cache(path, cache):
    tmp = path + ".tmp"
    with open(tmp, "w") as f:
        json.dump(cache, f)
    os.replace(tmp, path)


def do_align(req):
    lang = req.get("lang", "en")
    name = req.get("model") or MODELS.get(lang, "base")
    threads = int(req.get("threads", 2))
    cache = load_cache(req["cache"])
    pcms = {c["id"]: decode(c["file"], SR) for c in req["clips"]}
    lvs = {k: levels_np(v) for k, v in pcms.items()}
    allv = [v for lv in lvs.values() for v in lv]
    thr = gapcore.threshold(allv)
    out = {}
    for c in req["clips"]:
        heard = whisper_words(c["file"], c.get("text", ""), lang, name, threads, cache)
        save_cache(req["cache"], cache)  # kept clip by clip: a stopped run never loses what was heard
        words, n = match(c.get("words") or [], heard)
        lv = lvs[c["id"]]
        s0, s1 = speech_edges(lv, thr)
        out[c["id"]] = {"words": words, "speech_start": round(s0, 3), "speech_end": round(s1, 3), "quiet": quiet_runs(lv, thr, s0, s1), "matched": n, "heard": len(heard)}
    save_cache(req["cache"], cache)
    return {"model": name, "threshold": round(thr, 1), "clips": out}


def do_measure(req):
    lang = req.get("lang", "en")
    name = req.get("model") or MODELS.get(lang, "base")
    threads = int(req.get("threads", 2))
    cache = load_cache(req["cache"])
    lines = req["lines"]
    pcms = [decode(l["file"], SR) for l in lines]
    end = max((l["clipStart"] + len(p) / SR for l, p in zip(lines, pcms)), default=0) + 1
    track = np.zeros(int(end * SR) + SR, dtype=np.float32)
    for l, p in zip(lines, pcms):
        o = int(round(l["clipStart"] * SR))
        track[o:o + len(p)] += p.astype(np.float32)
    lv = levels_np(track)
    thr = gapcore.threshold(lv)
    # Whisper's word boundaries in track time (across lines too): they confirm where each pause is
    heard = []
    for l in lines:
        for w in whisper_words(l["file"], l.get("text", ""), lang, name, threads, cache):
            heard.append((l["clipStart"] + w["start"], l["clipStart"] + w["end"]))
    heard.sort()
    bounds = [(x[1], y[0]) for x, y in zip(heard, heard[1:])]
    save_cache(req["cache"], cache)
    res = {}
    joins = req["joins"]
    # every pause gets its own quiet stretch (never two pauses reading the same silence), as tts.py built them
    found = gapcore.assign_quiet(lv, thr, [(float(j["a"]), float(j["b"])) for j in joins])
    for j, q in zip(joins, found):
        a, b = float(j["a"]), float(j["b"])
        mid = (a + b) / 2
        near = [(abs((x + y) / 2 - mid), x, y) for x, y in bounds if x <= b + 0.3 and y >= a - 0.3]
        wb = min(near)[1:] if near else None
        # confirmed: Whisper also hears a word boundary inside (or within 0.1 s of) the measured quiet stretch
        confirmed = bool(q and wb and wb[0] <= q[1] + 0.1 and wb[1] >= q[0] - 0.1)
        if q is None:
            res[j["key"]] = {"measured_ms": 0, "from": round(a, 3), "to": round(a, 3), "confirmed": confirmed}
        else:
            res[j["key"]] = {"measured_ms": int(round((q[1] - q[0]) * 1000)), "from": round(q[0], 3), "to": round(q[1], 3), "confirmed": confirmed}
    clip = None
    if req.get("clip"):
        clip = listen_clip(track, req["joins"], res, req["clip"])
    return {"model": name, "threshold": round(thr, 1), "joins": res, "clip": clip}


def listen_clip(track, joins, res, cfg):
    """The tightest sentence joins with `context` s of voice around each, one after another with a short soft
    tone between them, as AAC (.m4a)."""
    n, ctx = int(cfg.get("n", 3)), float(cfg.get("context", 3))
    sent = [j for j in joins if j.get("kind") == "sentence" and j["key"] in res]
    sent.sort(key=lambda j: res[j["key"]]["measured_ms"])
    pick = sorted(sent[:n], key=lambda j: res[j["key"]]["from"])
    if not pick:
        return None
    parts, index, t = [], [], 0.0
    sep_n = int(SR * 0.6)
    tt = np.arange(int(SR * 0.12)) / SR
    beep = (np.sin(2 * np.pi * 880 * tt) * np.hanning(len(tt)) * 2500).astype(np.float32)
    for k, j in enumerate(pick):
        r = res[j["key"]]
        a = max(0.0, r["from"] - ctx)
        b = min(len(track) / SR, r["to"] + ctx)
        seg = track[int(a * SR):int(b * SR)].copy()
        f = min(len(seg) // 2, int(SR * 0.03))
        if f:
            seg[:f] *= np.linspace(0, 1, f)
            seg[-f:] *= np.linspace(1, 0, f)
        if k:
            sep = np.zeros(sep_n, dtype=np.float32)
            o = (sep_n - len(beep)) // 2
            sep[o:o + len(beep)] = beep
            parts.append(sep)
            t += sep_n / SR
        index.append({"key": j["key"], "line": j.get("line"), "next": j.get("next"), "measured_ms": r["measured_ms"], "planned_ms": j.get("planned_ms"), "track_from": round(a, 2), "pause_at": round(t + (r["from"] - a), 2)})
        parts.append(seg)
        t += len(seg) / SR
    audio = np.clip(np.concatenate(parts), -32768, 32767).astype(np.int16)
    wav = cfg["out"] + ".wav"
    import wave

    with wave.open(wav, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(audio.tobytes())
    subprocess.run([FFMPEG, "-y", "-v", "error", "-i", wav, "-af", "loudnorm=I=-16:TP=-1.5", "-ar", "48000", "-c:a", "aac", "-b:a", "128k", cfg["out"]], check=True)
    os.remove(wav)
    return {"file": cfg["out"], "seconds": round(len(audio) / SR, 1), "joins": index}


def main():
    try:
        os.nice(10)
    except OSError:
        pass
    req = json.load(sys.stdin)
    out = do_align(req) if req.get("mode") == "align" else do_measure(req)
    json.dump(out, sys.stdout, ensure_ascii=False)


if __name__ == "__main__":
    main()
