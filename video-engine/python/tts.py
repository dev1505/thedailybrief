#!/usr/bin/env python3
"""Narration synthesis with word timings ("performance" mode).

Lines are spoken in *groups* (a hook, a section body, a call to action…) so the voice carries one continuous
intonation across sentences, the way a narrator reads a paragraph, instead of restarting flat on every line.
The group audio is then cut back into one clip per line, in the silences between sentences, so the timeline
can still place, cue and caption each line. The natural pause the voice took after each line is returned
(`pause`) so the scheduler can reproduce the continuous read exactly.

stdin : {"provider": "edge", "voice": str, "outDir": str, "maxPause": float,
         "groups": [{"id": str, "rate": str, "pitch": str, "volume": str, "lines": [{"id": str, "text": str}]}]}
        (legacy shape {"voice", "rate", "pitch", "outDir", "lines"} is still accepted: one line per group)
stdout: {"<line id>": {"file": str, "words": [{"text", "start", "end"}], "pause": float | null}}

Providers: "edge" (Microsoft neural voices via edge-tts; free, cloud, word timings, EN + HI), "veena" (local Hindi /
Hinglish voice, see veena_group). Add more providers
by writing a function with the signature of `edge_group` and registering it in PROVIDERS (see the audio skill).
"""
import asyncio
import inspect
import json
import os
import random
import re
import subprocess
import sys
import types
import unicodedata
import wave

import edge_tts
import edge_tts.communicate as _C

FFMPEG = os.environ.get("FFMPEG", "ffmpeg")
SR = 24000
LEAD = 0.06  # seconds of room kept before the first word of a clip
TAIL_MAX = 0.30  # most of the trailing room kept after the last word
SLACK = 0.15  # a pause may run this much over its target before the dead air is taken out

# ---------------------------------------------------------------------------------------------------------------
# edge-tts at 96 kbps. The library hard-codes 48 kbps MP3 (audible "phone" artifacts); the service also accepts the
# 96 kbps stream, so we build a copy of the communicate module with that format and fall back if it is refused.
# ---------------------------------------------------------------------------------------------------------------
HQ_FMT = "audio-24khz-96kbitrate-mono-mp3"
_HQ = None


def _hq_module():
    global _HQ
    if _HQ is None:
        try:
            src = inspect.getsource(_C)
            if "audio-24khz-48kbitrate-mono-mp3" not in src:
                raise RuntimeError("edge-tts layout changed")
            mod = types.ModuleType("edge_tts._communicate_hq")
            mod.__package__ = "edge_tts"
            exec(compile(src.replace("audio-24khz-48kbitrate-mono-mp3", HQ_FMT), _C.__file__, "exec"), mod.__dict__)
            mod.MP3_BITRATE_BPS = 96_000
            _HQ = mod
        except Exception:  # pragma: no cover - fall back to the stock module
            _HQ = False
    return _HQ or None


_hq_ok = True  # flips off for the run if the service refuses the 96 kbps stream


async def edge_stream(text, voice, rate, pitch, volume, out_mp3):
    global _hq_ok
    mods = ([_hq_module()] if _hq_ok and _hq_module() else []) + [_C]
    last = None
    for mod in mods:
        try:
            comm = mod.Communicate(text, voice, rate=rate, pitch=pitch, volume=volume, boundary="WordBoundary")
            words = []
            with open(out_mp3, "wb") as f:
                async for ch in comm.stream():
                    if ch["type"] == "audio":
                        f.write(ch["data"])
                    elif ch["type"] == "WordBoundary":
                        s = ch["offset"] / 1e7
                        words.append({"text": ch["text"], "start": round(s, 3), "end": round(s + ch["duration"] / 1e7, 3)})
            if not words or os.path.getsize(out_mp3) < 1000:
                raise RuntimeError("empty synthesis")
            return words
        except Exception as e:
            last = e
            if mod is not _C and "1007" in str(e):
                _hq_ok = False  # format refused: use 48 kbps from now on
                continue
            raise
    raise last


# ---------------------------------------------------------------------------------------------------------------
# audio helpers (no numpy: 16-bit PCM through the wave module)
# ---------------------------------------------------------------------------------------------------------------
def decode_pcm(path):
    r = subprocess.run([FFMPEG, "-v", "error", "-i", path, "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True)
    return r.stdout


def write_wav(path, pcm):
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm)


def fade(pcm, ms=8):
    """Short linear fade at both ends so a cut never clicks."""
    import array

    a = array.array("h", pcm)
    n = min(len(a) // 2, int(SR * ms / 1000))
    for i in range(n):
        g = i / n
        a[i] = int(a[i] * g)
        a[-1 - i] = int(a[-1 - i] * g)
    return a.tobytes()


def norm(s):
    s = unicodedata.normalize("NFC", s.lower())
    return re.sub(r"[^\w]", "", s)


def assign(words, lines):
    """Map word-boundary events onto lines by consuming each line's normalised letters in order."""
    targets = [norm(l["text"]) for l in lines]
    out = [[] for _ in lines]
    li, pos = 0, 0
    for w in words:
        nw = norm(w["text"])
        if not nw:
            continue
        # move to the next line once this one is (almost) used up
        while li < len(lines) - 1 and (pos >= len(targets[li]) or targets[li].find(nw, pos) < 0 and targets[li + 1].startswith(nw)):
            li, pos = li + 1, 0
        k = targets[li].find(nw, pos)
        pos = (k + len(nw)) if k >= 0 else pos + len(nw)
        out[li].append(w)
    return out


# ---------------------------------------------------------------------------------------------------------------
# providers
# ---------------------------------------------------------------------------------------------------------------
async def edge_group(group, cfg, tmp_mp3):
    """Speak all lines of the group in one request; return (pcm, per-line word lists in group time)."""
    text = " ".join(l["text"].strip() for l in group["lines"])
    words = await edge_stream(text, cfg["voice"], group.get("rate", "+0%"), group.get("pitch", "+0Hz"), group.get("volume", "+0%"), tmp_mp3)
    per = assign(words, group["lines"])
    if any(not p for p in per):
        raise ValueError("alignment")
    return decode_pcm(tmp_mp3), per


# ---------------------------------------------------------------------------------------------------------------
# Veena (local Hindi/Hinglish voice, maya-research/Veena 3B, Apache-2.0). Installed by setup-hindi-voice.sh into
# VEENA_DIR with its own venv; a worker process (veena_worker.py) is started once per run and speaks one line per
# request. The worker turns display Hinglish into what the voice reads (hinglish_front.py: numbers as English words,
# English words in Devanagari via hinglish_lexicon.json → <run>/pronounce.json → Google transliteration, cached),
# keeps the voice stable (anchor + per-chunk check) and returns the line with its inner pauses.
# No word timestamps: words are spread over the line by length (line timing itself is exact).
# ---------------------------------------------------------------------------------------------------------------
import atexit

VEENA_DIR = os.environ.get("VEENA_DIR", os.path.expanduser("~/.local/share/daily-brief/veena"))
_veena = {"proc": None, "lock": None}


def _veena_start():
    if _veena["proc"] is None:
        py = os.path.join(VEENA_DIR, "venv", "bin", "python")
        here = os.path.dirname(os.path.abspath(__file__))
        p = subprocess.Popen([py, os.path.join(here, "veena_worker.py")], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                             stderr=subprocess.DEVNULL, text=True, env=os.environ.copy(), preexec_fn=lambda: os.nice(10))
        line = p.stdout.readline()
        if '"ready"' not in line:
            raise RuntimeError("veena worker did not start (run ./setup-hindi-voice.sh)")
        atexit.register(lambda: p.poll() is None and p.terminate())
        _veena["proc"] = p
        _veena["lock"] = asyncio.Lock()
    return _veena["proc"]


def _veena_say(text, out_wav, pronounce):
    p = _veena["proc"]
    p.stdin.write(json.dumps({"text": text, "out": out_wav, "pronounce": pronounce}, ensure_ascii=False) + "\n")
    p.stdin.flush()
    r = json.loads(p.stdout.readline() or '{"ok": false, "error": "worker died"}')
    if not r.get("ok"):
        raise RuntimeError(r.get("error"))


def _pause_after(text):
    t = text.rstrip()
    if t.endswith(("...", "…")):
        return 0.36
    if t.endswith("?"):
        return 0.3
    if t.endswith("!"):
        return 0.22
    return 0.2


async def veena_group(group, cfg, tmp_path):
    await asyncio.to_thread(_veena_start)
    run = os.path.dirname(os.path.dirname(os.path.abspath(cfg["outDir"])))  # <run>/<edition>/voice
    pronounce = os.path.join(run, "pronounce.json")
    # speed: VEENA_TEMPO (default 1.12, ffmpeg atempo) × the director's rate for the mood
    rate = float(re.sub(r"[^\d.+-]", "", group.get("rate", "+0%")) or 0)
    tempo = max(0.8, min(1.5, float(os.environ.get("VEENA_TEMPO", "1.12")) * (1 + rate / 100)))
    pcm_all, per, t = b"", [], 0.0
    for i, l in enumerate(group["lines"]):
        f = f"{tmp_path}.{i}.wav"
        async with _veena["lock"]:
            await asyncio.to_thread(_veena_say, l["text"], f, pronounce)
        r = subprocess.run([FFMPEG, "-v", "error", "-i", f, "-af", f"atempo={tempo:.3f}", "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"],
                           capture_output=True, check=True)
        os.remove(f)
        pcm = r.stdout
        dur = len(pcm) / 2 / SR
        toks = l["text"].split()
        wts = [len(x) + 1 for x in toks]
        tot, acc, words = sum(wts) or 1, 0.0, []
        for x, wt in zip(toks, wts):
            s0 = t + 0.02 + (dur - 0.07) * acc / tot
            acc += wt
            words.append({"text": x, "start": round(s0, 3), "end": round(t + 0.02 + (dur - 0.07) * acc / tot, 3)})
        per.append(words)
        gap = _pause_after(l["text"])
        pcm_all += pcm + b"\x00\x00" * int(SR * gap)
        t += dur + gap
    return pcm_all, per


# ---------------------------------------------------------------------------------------------------------------
# Local English voices (Pocket TTS "jean", Kokoro "af_heart" …) through voice_worker.py, which runs in the English
# voice venv (./setup-english-voice.sh; BRIEF_TTS_PYTHON overrides the python). Each line is spoken phrase by phrase
# (a phrase ends at . ? ! or …) so no sentence is ever cut by the next one; perform() then puts in the pauses.
# The worker times every word with faster-whisper, so captions, reaction sounds and ~stretched~ words keep working.
# ---------------------------------------------------------------------------------------------------------------
VOICE_DIR = os.environ.get("BRIEF_VOICE_DIR", os.path.expanduser("~/.local/share/daily-brief/english-voice"))
_local = {"proc": None, "lock": None}
ABBR = re.compile(r"^(?:jr|sr|dr|mr|mrs|ms|st|vs|etc|inc|ltd|co|[a-z]|(?:[a-z]\.)+[a-z])\.$", re.I)


def _abbr(core, nxt=""):
    """A dot that doesn't end the sentence: "Jr.", "U.S.", and "No." only before a number ("No. 1"; "So is it a
    flop? No. America…" is a full stop: it used to run straight into the next sentence with a 1 s gap later)."""
    return bool(ABBR.match(core)) or (core.lower() == "no." and bool(re.match(r"[#\d]", nxt or "")))


def local_python():
    for p in (os.environ.get("BRIEF_TTS_PYTHON"), os.path.join(VOICE_DIR, "venv", "bin", "python"), os.path.expanduser("~/.cache/tts-eval/venv/bin/python")):
        if p and os.path.exists(p):
            return p
    raise RuntimeError("English voice is not installed: run ./setup-english-voice.sh (or TTS_PROVIDER=edge)")


def _local_start(engine, voice):
    if _local["proc"] is None:
        here = os.path.dirname(os.path.abspath(__file__))
        p = subprocess.Popen([local_python(), "-I", os.path.join(here, "voice_worker.py"), engine, voice], stdin=subprocess.PIPE,
                             stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, env={**os.environ, "BRIEF_VOICE_DIR": VOICE_DIR})
        line = p.stdout.readline()
        if '"ready"' not in line:
            raise RuntimeError(f"{engine} voice did not start (run ./setup-english-voice.sh)")
        atexit.register(lambda: p.poll() is None and p.terminate())
        _local["proc"] = p
        _local["lock"] = asyncio.Lock()
    return _local["proc"]


def _local_say(text, out_wav):
    p = _local["proc"]
    p.stdin.write(json.dumps({"text": text, "out": out_wav}, ensure_ascii=False) + "\n")
    p.stdin.flush()
    r = json.loads(p.stdout.readline() or '{"ok": false, "error": "voice worker died"}')
    if not r.get("ok"):
        raise RuntimeError(r.get("error"))
    return r


def phrases(text):
    """Split a line where the narrator takes a breath: after . ? ! and … (never after "Jr." or "U.S.")."""
    out, cur = [], []
    ts = text.split()
    for n, t in enumerate(ts):
        cur.append(t)
        core = re.sub(r"[\"”’')\]]+$", "", t)
        if re.search(r"(\.\.\.|…|[.?!])$", core) and not _abbr(core, ts[n + 1] if n + 1 < len(ts) else ""):
            out.append(" ".join(cur))
            cur = []
    if cur:
        out.append(" ".join(cur))
    return out


def tempo_pcm(pcm, f):
    if abs(f - 1) < 0.005 or not pcm:
        return pcm
    r = subprocess.run([FFMPEG, "-v", "error", "-f", "s16le", "-ar", str(SR), "-ac", "1", "-i", "-", "-af", f"atempo={f:.4f}", "-f", "s16le", "-ar", str(SR), "-ac", "1", "-"],
                       input=pcm, capture_output=True, check=True)
    return r.stdout


async def local_group(group, cfg, tmp_path):
    engine = cfg.get("provider", "pocket")
    voice = cfg.get("voice") or ("jean" if engine == "pocket" else "af_heart")
    await asyncio.to_thread(_local_start, engine, voice)
    pcm_all, per, t = b"", [], 0.0
    gap = int(SR * 0.08)  # the real pauses come from perform()
    for i, l in enumerate(group["lines"]):
        words = []
        for k, ph in enumerate(phrases(l["text"])):
            f = f"{tmp_path}.{i}.{k}.wav"
            async with _local["lock"]:
                r = await asyncio.to_thread(_local_say, ph, f)
            pcm = decode_pcm(f)
            os.remove(f)
            words += [{"text": w["text"], "start": round(t + w["start"], 3), "end": round(t + w["end"], 3)} for w in r["words"]]
            pcm_all += pcm + b"\x00\x00" * gap
            t += len(pcm) / 2 / SR + gap / SR
        per.append(words)
    # the director's mood speed (twist slower, tease brighter …), kept gentle: these voices already act
    rate = float(re.sub(r"[^\d.+-]", "", group.get("rate", "+0%")) or 0)
    f = max(0.9, min(1.08, 1 + rate / 100))
    if abs(f - 1) >= 0.005:
        pcm_all = tempo_pcm(pcm_all, f)
        per = [[{**w, "start": round(w["start"] / f, 3), "end": round(w["end"] / f, 3)} for w in ws] for ws in per]
    return pcm_all, per


# ---------------------------------------------------------------------------------------------------------------
# Delivery for every voice: a real breath after each sentence (inside a line and between lines), a beat on "…",
# and a punch line's tag said a little quicker ("Still fresh. (beat) Just a little less fresh." → setup, pause, quick
# tag). Edge reads a paragraph in one go with ~0.1 s between sentences; this stretches those gaps to PAUSES.
# ---------------------------------------------------------------------------------------------------------------
PAUSES = {".": 0.46, "!": 0.42, "?": 0.52, "…": 0.66, ":": 0.3, ";": 0.32}
TAG_TEMPO = 1.1  # how much quicker a punch line's tag is said


def _marks(words, text):
    """The punctuation that closes each heard word in `text` (None inside a sentence)."""
    toks = []
    ts = text.split()
    for x, t in enumerate(ts):
        n = norm(t)
        core = re.sub(r"[\"”’')\]]+$", "", t)
        m = re.search(r"(\.\.\.|…|[.?!:;])$", core)
        p = ("…" if m.group(1) in ("...", "…") else m.group(1)) if m and not _abbr(core, ts[x + 1] if x + 1 < len(ts) else "") else None
        if n:
            toks.append([n, p])
        elif p and toks:
            toks[-1][1] = p
    out, ti, pos = [], 0, 0
    for w in words:
        need, mark = len(norm(w["text"])), None
        while need > 0 and ti < len(toks):
            left = len(toks[ti][0]) - pos
            if need >= left:
                need, mark, ti, pos = need - left, toks[ti][1], ti + 1, 0
            else:
                pos, need = pos + need, 0
        out.append(mark if pos == 0 else None)
    return out


def quiet_point(pcm, a, b):
    """The quietest 10 ms between a and b (seconds): where a cut or a pause can't clip a word's tail."""
    import array

    x = array.array("h", pcm)
    n = len(x)
    i0, i1 = max(0, int(a * SR)), min(n, int(b * SR))
    win = int(SR * 0.01)
    if i1 - i0 <= win:
        return (a + b) / 2
    best, at = None, i0
    for i in range(i0, i1 - win, win // 2):
        e = sum(abs(v) for v in x[i:i + win:4])
        if best is None or e < best:
            best, at = e, i
    return (at + win / 2) / SR


def _levels(pcm):
    """Mean loudness of every 10 ms of 16-bit PCM (every 4th sample: fast enough without numpy)."""
    import array

    x = array.array("h", pcm)
    win = int(SR * 0.01)
    return [sum(abs(v) for v in x[i:i + win:4]) * 4.0 / win for i in range(0, len(x) - win + 1, win)]


def _silence(lv, thr, at):
    """(start, end) in seconds of the quiet stretch around `at` (empty when `at` is inside sound)."""
    i = min(max(0, int(at / 0.01)), len(lv) - 1) if lv else 0
    if not lv or lv[i] > thr:
        return at, at
    j, k = i, i
    while j > 0 and lv[j - 1] <= thr:
        j -= 1
    while k < len(lv) - 1 and lv[k + 1] <= thr:
        k += 1
    return j * 0.01, (k + 1) * 0.01


def perform(pcm, per, lines, mood, scale=1.0):
    dur = len(pcm) / 2 / SR
    cuts = {}  # cut time → seconds of silence to add there
    fast = []  # (from, to) said TAG_TEMPO× quicker
    drops = []  # (from, to) of dead air taken out: a pause is at least its target and at most target + SLACK, so
    # every voice breathes the same way (edge leaves up to 1.4 s at a full stop; Ryan read at 137 wpm because of it)

    lv = _levels(pcm)
    thr = max(160.0, sorted(lv)[int(len(lv) * 0.95)] * 0.06) if lv else 160.0

    def gap_point(a, b):
        """Where the pause between two words really is: the longest silence in the audio near their gap (word
        timings are only a hint: Whisper stretches a last word to its phrase end or starts the next one late, and a
        cut point picked from them alone could land inside a word, so a 0.6 s silence next to it was never seen).
        Returns (cut point, silence start, silence end)."""
        if not lv:
            return (a + b) / 2, (a + b) / 2, (a + b) / 2
        lo, hi = max(0, int((a - 0.15) / 0.01)), min(len(lv), int((b + 0.15) / 0.01) + 1)
        best, i = None, lo
        while i < hi:
            if lv[i] <= thr:
                sa, sb = _silence(lv, thr, i * 0.01 + 0.005)
                if best is None or sb - sa > best[1] - best[0]:
                    best = (sa, sb)
                i = max(i + 1, int(round(sb / 0.01)))
            else:
                i += 1
        if best is None:
            at = quiet_point(pcm, a - 0.02, max(a + 0.04, b + 0.02))
            return at, at, at
        return round((best[0] + best[1]) / 2, 4), best[0], best[1]

    def settle(at, want, sa, sb):
        g = sb - sa
        if g < want:
            cuts[round(at, 4)] = want - g
        elif g > want + SLACK:
            ex = g - want - SLACK
            lo, hi = sa + 0.05, sb - 0.05
            x0 = min(max(lo, at - ex / 2), hi - ex)
            if x0 >= lo - 1e-6 and ex > 0.02:
                drops.append((round(x0, 4), round(x0 + ex, 4)))
    for i, ws in enumerate(per):
        if not ws:
            continue
        marks = _marks(ws, lines[i]["text"])
        inner = []
        for k in range(len(ws) - 1):
            m = marks[k]
            if m in PAUSES:
                at, sa, sb = gap_point(ws[k]["end"], ws[k + 1]["start"])
                inner.append((at, PAUSES[m] * scale, (sa, sb), m))
        if mood == "punch" and inner:
            # the tag after the last breath: a beat before it, then a little quicker
            at, _, g, m = inner[-1]
            inner[-1] = (at, max(PAUSES["…"] * scale, PAUSES.get(m, 0)), g, m)
            fast.append((at, min(dur, ws[-1]["end"] + 0.05)))
        for at, want, (sa, sb), _ in inner:
            settle(at, want, sa, sb)
        if i < len(per) - 1 and per[i + 1]:
            want = PAUSES.get(marks[-1] or ".", PAUSES["."]) * scale
            at, sa, sb = gap_point(ws[-1]["end"], per[i + 1][0]["start"])
            settle(at, want, sa, sb)
    if not any(cuts.values()) and not fast and not drops:
        return pcm, per
    pts = sorted({0.0, dur, *cuts.keys(), *(x for r in fast for x in r), *(x for r in drops for x in r)})
    segs, out, t_new = [], b"", 0.0
    for a, b in zip(pts, pts[1:]):
        if b <= a:
            continue
        if any(r[0] - 1e-6 <= a and b <= r[1] + 1e-6 for r in drops):
            segs.append((a, b, t_new, 0.0))
            continue
        f = TAG_TEMPO if any(r[0] <= a and b <= r[1] + 1e-6 for r in fast) else 1.0
        chunk = tempo_pcm(fade(pcm[int(a * SR) * 2:int(b * SR) * 2], 4), f) if f != 1.0 else pcm[int(a * SR) * 2:int(b * SR) * 2]
        if f == 1.0 and any(abs(b - r[0]) < 1e-6 or abs(a - r[1]) < 1e-6 for r in drops):
            chunk = fade(chunk, 4)  # a join inside a silence: no click
        segs.append((a, b, t_new, f))
        out += chunk
        t_new += len(chunk) / 2 / SR
        pad = cuts.get(round(b, 4), 0.0)
        if pad > 0:
            out += b"\x00\x00" * int(SR * pad)
            t_new += int(SR * pad) / SR

    def remap(t):
        for a, b, n0, f in segs:
            if t <= b + 1e-6:
                return round(n0 + (max(0.0, t - a) / f if f else 0.0), 3)
        a, b, n0, f = segs[-1]
        return round(n0 + ((t - a) / f if f else 0.0), 3)

    per = [[{**w, "start": remap(w["start"]), "end": remap(w["end"])} for w in ws] for ws in per]
    return out, per


PROVIDERS = {"edge": edge_group, "veena": veena_group, "pocket": local_group, "kokoro": local_group}


def split(pcm, per, max_pause):
    """Cut the group audio in the silences between lines. Returns [(pcm, words relative to clip, pause)]."""
    dur = len(pcm) / 2 / SR
    cuts = []
    for i in range(len(per) - 1):
        a, b = per[i][-1]["end"], per[i + 1][0]["start"]
        # the quietest point of the gap: a word's tail (which runs past its timing) is never cut off
        cuts.append(quiet_point(pcm, a, b) if b - a > 0.03 else a + max(0.0, b - a) * 0.5)
    res = []
    for i, ws in enumerate(per):
        first, last = ws[0]["start"], ws[-1]["end"]
        start = max(cuts[i - 1] if i else 0.0, first - LEAD)
        end = min(cuts[i] if i < len(cuts) else dur, last + TAIL_MAX)
        if i == len(per) - 1:
            end = min(dur, max(end, last + TAIL_MAX))
        a, b = int(start * SR) * 2, int(end * SR) * 2
        clip = fade(pcm[a:b])
        rel = [{"text": w["text"], "start": round(w["start"] - start, 3), "end": round(w["end"] - start, 3)} for w in ws]
        pause = None
        if i < len(per) - 1:
            nxt_start = max(cuts[i], per[i + 1][0]["start"] - LEAD)
            # time from the end of this line's speech to where the next clip begins (keeps the read continuous)
            pause = round(min(max_pause, max(0.05, nxt_start - last)), 3)
        res.append((clip, rel, pause))
    return res


async def run_group(group, cfg, sem):
    out_dir = cfg["outDir"]
    tmp = os.path.join(out_dir, f"_{group['id']}.mp3")
    provider = PROVIDERS[cfg.get("provider", "edge")]
    if cfg.get("provider") in ("pocket", "kokoro"):
        tmp = tmp[:-4]
    last_err = None
    for attempt in range(5):
        async with sem:
            try:
                pcm, per = await provider(group, cfg, tmp)
                if cfg.get("perform", True) and cfg.get("provider") != "veena":
                    pcm, per = await asyncio.to_thread(perform, pcm, per, group["lines"], group.get("mood", "body"), float(cfg.get("pauseScale", 1.0)))
                break
            except ValueError:
                # words could not be matched to lines: speak the lines one by one instead
                if len(group["lines"]) == 1:
                    raise
                res = {}
                for k, l in enumerate(group["lines"]):
                    sub = {**group, "id": f"{group['id']}~{k}", "lines": [l]}
                    res.update(await run_group(sub, cfg, asyncio.Semaphore(1)))
                return res
            except Exception as e:  # network hiccups / rate limiting: back off and retry
                last_err = e
        await asyncio.sleep(1.5 * (attempt + 1) + random.random())
    else:
        raise RuntimeError(f"tts failed for {group['id']}: {last_err}")
    os.path.exists(tmp) and os.remove(tmp)
    res = {}
    for l, (clip, words, pause) in zip(group["lines"], split(pcm, per, cfg.get("maxPause", 0.6))):
        f = os.path.join(out_dir, f"{l['id']}.wav")
        write_wav(f, clip)
        res[l["id"]] = {"file": f, "words": words, "pause": pause}
    return res


async def main():
    cfg = json.load(sys.stdin)
    os.makedirs(cfg["outDir"], exist_ok=True)
    groups = cfg.get("groups")
    if groups is None:  # legacy: one line per request
        groups = [{"id": l["id"], "rate": cfg.get("rate", "+0%"), "pitch": cfg.get("pitch", "+0Hz"), "lines": [l]} for l in cfg["lines"]]
    sem = asyncio.Semaphore(int(cfg.get("concurrency", 3)))  # >4 parallel sockets gets rate-limited (close 1006)
    parts = await asyncio.gather(*(run_group(g, cfg, sem) for g in groups))
    out = {}
    for p in parts:
        out.update(p)
    json.dump(out, sys.stdout, ensure_ascii=False)


if __name__ == "__main__":
    asyncio.run(main())
