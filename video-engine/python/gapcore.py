"""Shared gap helpers (pure Python, no numpy): used by tts.py (which BUILDS the pauses) and gaps.py (which MEASURES
them), so both find a pause in the audio the same way.

A pause is measured in the audio, never taken from word timings alone: the quiet stretch (10 ms windows whose mean
level is under `threshold()`) around the boundary between two words. Word timings (edge WordBoundary or Whisper)
only say where to look.
"""
import array
import random
import re
import unicodedata

SR = 24000
WIN = 0.01  # level window, seconds
SENT = ("…", ".", "?", "!", "।")  # marks that end a sentence ("।" = Hindi full stop)
ABBR = re.compile(r"^(?:jr|sr|dr|mr|mrs|ms|st|vs|etc|inc|ltd|co|[a-z]|(?:[a-z]\.)+[a-z])\.$", re.I)
TRAIL = re.compile(r"[\"”’')\]*]+$")


def norm(s):
    s = unicodedata.normalize("NFC", s.lower())
    return re.sub(r"[^\w]", "", s)


def is_abbr(core, nxt=""):
    """A dot that doesn't end the sentence: "Jr.", "U.S.", and "No." only before a number ("No. 1")."""
    return bool(ABBR.match(core)) or (core.lower() == "no." and bool(re.match(r"[#\d]", nxt or "")))


def mark_of(token, nxt=""):
    """The pause mark that closes a written word: "…" (also "..."), ".", "?", "!", "।", ",", ":", ";" or None."""
    core = TRAIL.sub("", token)
    m = re.search(r"(\.\.\.|…|[.?!:;,।]|—|–)$", core)
    if not m:
        return None
    p = m.group(1)
    if p in ("...", "…"):
        return "…"
    if p in ("—", "–"):
        return ","  # the director says dashes as commas
    if p == "." and is_abbr(core, nxt):
        return None
    return p


def marks(words, text):
    """The pause mark that closes each heard word of `text` (None inside a sentence). Heard words are matched to the
    written tokens by consuming their normalised letters in order, so "Shah Rukh" heard as two words still lands."""
    toks = []
    ts = text.split()
    for x, t in enumerate(ts):
        n = norm(t)
        p = mark_of(t, ts[x + 1] if x + 1 < len(ts) else "")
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


def kind_of(mark):
    return "sentence" if mark in SENT else "comma" if mark == "," else "clause" if mark in (":", ";") else None


def planned_ms(mark, table):
    """The plan for a pause after `mark` (config/design-gates.json voice_gaps.lengths_ms)."""
    key = {"…": "ellipsis", ".": "full_stop", "।": "full_stop", "?": "question", "!": "exclamation", ",": "comma", ":": "colon", ";": "semicolon"}.get(mark)
    return table.get(key) if key else None


# ---------------------------------------------------------------------------------------------------------------
# levels and quiet stretches
# ---------------------------------------------------------------------------------------------------------------
def levels(pcm):
    """Mean loudness of every 10 ms of 16-bit mono PCM bytes (every 4th sample: fast enough without numpy)."""
    x = array.array("h", pcm)
    win = int(SR * WIN)
    return [sum(abs(v) for v in x[i:i + win:4]) * 4.0 / win for i in range(0, len(x) - win + 1, win)]


def threshold(lv):
    """Under this mean level a 10 ms window counts as quiet: 6 % of the loud (95th percentile) speech level, at
    least 160 (16-bit units, about -46 dBFS)."""
    return max(160.0, sorted(lv)[int(len(lv) * 0.95)] * 0.06) if lv else 160.0


def silence(lv, thr, at):
    """(start, end) in seconds of the quiet stretch around `at` (empty when `at` is inside sound)."""
    i = min(max(0, int(at / WIN)), len(lv) - 1) if lv else 0
    if not lv or lv[i] > thr:
        return at, at
    j, k = i, i
    while j > 0 and lv[j - 1] <= thr:
        j -= 1
    while k < len(lv) - 1 and lv[k + 1] <= thr:
        k += 1
    return j * WIN, (k + 1) * WIN


def longest_quiet(lv, thr, a, b, reach=0.15):
    """The longest quiet stretch that touches [a - reach, b + reach] (seconds): where the pause between two words
    really is. None when the words run into each other."""
    if not lv:
        return None
    lo, hi = max(0, int((a - reach) / WIN)), min(len(lv), int((b + reach) / WIN) + 1)
    best, i = None, lo
    while i < hi:
        if lv[i] <= thr:
            sa, sb = silence(lv, thr, i * WIN + WIN / 2)
            if best is None or sb - sa > best[1] - best[0]:
                best = (sa, sb)
            i = max(i + 1, int(round(sb / WIN)))
        else:
            i += 1
    return best


def quiet_runs_near(lv, thr, a, b, reach=0.15):
    """Every quiet stretch that touches [a - reach, b + reach] (seconds), in order."""
    if lv is None or not len(lv):
        return []
    lo, hi = max(0, int((a - reach) / WIN)), min(len(lv), int((b + reach) / WIN) + 1)
    out, i = [], lo
    while i < hi:
        if lv[i] <= thr:
            sa, sb = silence(lv, thr, i * WIN + WIN / 2)
            out.append((sa, sb))
            i = max(i + 1, int(round(sb / WIN)))
        else:
            i += 1
    return out


STOP = 0.06  # a quiet stretch shorter than this is the closed mouth of a t, k or p inside a word, not a pause


def assign_quiet(lv, thr, hints, reach=0.15):
    """The quiet stretch of each pause, for several pauses at once: hints = [(a, b)] (end of the word before, start of
    the word after). Each stretch belongs to one pause only, so a short word between two pauses ("Jumanji? Hmm… it")
    can never make both pauses read the same silence. Best first: long and close to its own hint. None = the words
    run into each other. Word timings can be 0.2 s off, so a real pause a little further away beats the closed "t" inside a
    word ("count…ry, called", 31 Dec 2026)."""
    pairs = []
    for j, (a, b) in enumerate(hints):
        lo, hi = min(a, b), max(a, b)
        near = quiet_runs_near(lv, thr, a, b, reach)
        if not any(q[1] - q[0] >= STOP for q in near):
            near = quiet_runs_near(lv, thr, a, b, reach * 2)
        for q in near:
            dist = max(0.0, lo - q[1], q[0] - hi)
            pairs.append(((q[1] - q[0]) - 2.0 * dist - (0.0 if q[1] - q[0] >= STOP else 1.0), j, q))
    pairs.sort(key=lambda x: -x[0])
    out, used = [None] * len(hints), set()
    for _, j, q in pairs:
        if out[j] is None and q not in used:
            out[j] = q
            used.add(q)
    return out


# ---------------------------------------------------------------------------------------------------------------
# room tone: what fills a built pause (never digital silence)
# ---------------------------------------------------------------------------------------------------------------
NOISE_AMP = 8  # 16-bit units (~ -72 dBFS): the floor when the voice itself has no usable quiet stretch


def room_sample(pcm, lv=None, thr=None, ms=120):
    """The quietest `ms` of the voice's own room sound (not exact digital zero), as PCM bytes; a low noise bed when
    there is none."""
    lv = lv if lv is not None else levels(pcm)
    n = max(1, int(ms / 1000 / WIN))
    best, at = None, None
    for i in range(0, max(0, len(lv) - n)):
        seg = lv[i:i + n]
        if min(seg) <= 0.5:  # exact digital zero (an earlier pad): not a room sound
            continue
        s = sum(seg)
        if best is None or s < best:
            best, at = s, i
    if at is not None and (thr is None or best / n <= thr):
        win = int(SR * WIN)
        return pcm[at * win * 2:(at + n) * win * 2]
    rnd = random.Random(7)
    return array.array("h", (int(rnd.gauss(0, NOISE_AMP)) for _ in range(int(SR * ms / 1000)))).tobytes()


def room_tone(sample, seconds):
    """`seconds` of room tone: the sample played forwards and backwards in turn (no jump at the joins), faded in and
    out over 5 ms so it sits under the cut without a click."""
    want = int(SR * seconds)
    if want <= 0:
        return b""
    src = array.array("h", sample) or array.array("h", [0])
    rev = array.array("h", reversed(src))
    out, flip = array.array("h"), False
    while len(out) < want:
        out.extend(rev if flip else src)
        flip = not flip
    del out[want:]
    f = min(len(out) // 2, int(SR * 0.005))
    for i in range(f):
        g = i / f
        out[i] = int(out[i] * g)
        out[-1 - i] = int(out[-1 - i] * g)
    return out.tobytes()
