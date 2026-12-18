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


PROVIDERS = {"edge": edge_group, "veena": veena_group}


def split(pcm, per, max_pause):
    """Cut the group audio in the silences between lines. Returns [(pcm, words relative to clip, pause)]."""
    dur = len(pcm) / 2 / SR
    cuts = []
    for i in range(len(per) - 1):
        a, b = per[i][-1]["end"], per[i + 1][0]["start"]
        cuts.append(a + max(0.0, b - a) * 0.5)
    res = []
    for i, ws in enumerate(per):
        first, last = ws[0]["start"], ws[-1]["end"]
        start = max(cuts[i - 1] if i else 0.0, first - LEAD)
        end = min(cuts[i] if i < len(cuts) else dur, last + TAIL_MAX)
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
    last_err = None
    for attempt in range(5):
        async with sem:
            try:
                pcm, per = await provider(group, cfg, tmp)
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
