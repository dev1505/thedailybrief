"""The song of one episode: words + notes -> voice, band, sound effects, and timeline.json for the animation.
   python song.py episodes/ep1.json OUT_DIR [short]
Tune: "Here We Go Round the Mulberry Bush" (traditional, public domain) for the chorus; verses and words are our own."""
import os; os.environ.setdefault("OMP_NUM_THREADS", "2")
import sys, os, json, numpy as np, soundfile as sf, librosa, scipy.signal as ss, subprocess
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import vox
C = vox.C; RAW = C + "snd/raw/"; SR = 48000; RNG = np.random.default_rng(7)
ep = json.load(open(sys.argv[1])); OUT = sys.argv[2]; SHORT = len(sys.argv) > 3; os.makedirs(OUT, exist_ok=True); BEAT = 60 / ep["bpm"]; E8 = BEAT / 3
W = {"yellow": ["yellow/0", "yellow/1"], "orange": ["orange/0", "orange/1"], "golden": ["golden/0", "golden/1"], "elephant": ["elephant/0", "elephant/1", "elephant/2"], "dino": ["dino/0", "dino/1"]}
syl = lambda w: W.get(w, [w])
sung, band, fx, secs, words = [], [], [], [], []      # sung: who, beat, [(syllable, midi, eighths)]; band: beat, chord pair, style; fx: beat, name, gain, pan
pos = 0; key = 0
def line(who, txt, chords, style="full", **k):
    """one line = four beats = twelve eighths"""
    global pos
    if txt: assert abs(sum(n[2] for n in txt) - 12) < 1e-6, (txt, sum(n[2] for n in txt)); sung.append(dict(who=who, beat=pos, n=[(s, m + key if m else 0, d) for s, m, d in txt], **k))
    if chords: band.append((pos, chords, style, key))
    pos += 4
def sec(kind, beats, **k): secs.append(dict(kind=kind, beat=pos, beats=beats, **k))
def f(at, name, gain=1., pan=0., **k): fx.append(dict(beat=at, name=name, gain=gain, pan=pan, **k))
G, A, B, c, d, e, D, F = 67, 69, 71, 72, 74, 76, 62, 66
def beeps(at):
    for o, n in ((0, A), (2 / 3, A), (1, F), (2, F), (2 + 2 / 3, F), (3, D)): f(at + o, "horn", .5, 0, note=n + key)
def chorus(last=False, third=None):
    sec("chorus", 16, last=last)
    line("all", [("here", G, 2), ("comes", G, 1), ("the", G, 2), ("peekaboo/0", B, 1), ("peekaboo/1", d, 2), ("peekaboo/2", B, 1), ("bus", G, 3)], "GGGG"); beeps(pos)
    line("all", [("beep", A, 2), ("beep", A, 1), ("beep", F, 3), ("beep", F, 2), ("beep", F, 1), ("beep", D, 3)], "DDDD")
    line("all", third or [("what", G, 2), ("is", G, 1), ("in", G, 2), ("the", B, 1), ("golden/0", d, 2), ("golden/1", B, 1), ("egg", G, 3)], "GGGG")
    line("all", [("let's", A, 3), ("go", D, 2), ("and", F, 1), ("see", G, 3), ("", 0, 3)] if not last else [("bye", A, 3), ("bye", F, 2), ("bye", F, 1), ("bye", G, 3), ("", 0, 3)], "DDGG", "full" if not last else "end")
def says(s, rows):
    """an animal's sound, sung slowly: three long notes, then a gap where the real animal answers"""
    return [(x, m, d) for ns in rows for m in ns[:3] for x, d in ([(s[0], 3)] if len(s) == 1 else [(s[0], 1), (s[1], 2)])] + [("", 0, 3)]
def egg(g, k):
    global pos, key
    key += g.get("key_up", 0); a = g["animal"]; col = syl(g["colour"]); sec("egg", 32, i=k, **{x: g[x] for x in ("colour", "animal", "place")}); p0 = pos
    line("bus", ([(col[0], G, 2), (col[0], B, 1)] if len(col) == 1 else [(col[0], G, 2), (col[1], B, 1)]) + [("egg", d, 3), ("who's", e, 2), ("inside/0", d, 1), ("inside/1", B, 3)], "GGCG")
    for i in range(3): f(pos + i, "knock", 1, .1)
    line("in", [("knock", d, 3)] * 3 + [("", 0, 3)], "DDDD", "stop")
    for o in (0, 2): f(pos + o, a, .8, .15, muffled=True); f(pos + o, "wobble", .35)
    line(None, None, "eeaa", "tiptoe")
    f(pos, "crack", .6); f(pos + 1, "crack", .9); f(pos, "rise", .5); f(pos + 2, "pop", 1); f(pos + 2, "sparkle", .5); f(pos + 2.75, a, 1)
    line("all", [("peekaboo/0", A, 3), ("peekaboo/1", c, 3), ("peekaboo/2", d, 6)], "DDGG", "hit"); words.append(dict(beat=pos - 2, text=g["animal"]))
    nm = {"duck": [("duck", B, 3)], "pig": [("pig", B, 3)], "frog": [("frog", B, 3)], "cat": [("cat", B, 3)], "elephant": None}[a]
    if nm: line("bus", [("hello/0", G, 2), ("hello/1", c, 1)] + [(nm[0][0], e, 3), ("come", d, 2), ("and", d, 1), ("ride", B, 3)], "CCGG")
    else: line("bus", [("hello/0", G, 1), ("hello/1", c, 2), ("elephant/0", e, 1), ("elephant/1", e, 1), ("elephant/2", c, 1), ("come", d, 2), ("and", d, 1), ("ride", B, 3)], "CCGG")
    f(pos + 1.85, a, .45, .2); f(pos + 3.8, a, .4, .2)
    line("pal:" + a, says(g["say"], ((c, A, G),)), "DDGG", "bounce")
    f(pos - .95, a, .9, .2); f(pos + .6, "hop", .5); f(pos + 1.6, "boing", .45 if a != "elephant" else .8)
    line("bus", [("hop", G, 2), ("on", G, 1), ("the", G, 2), ("peekaboo/0", B, 1), ("peekaboo/1", d, 2), ("peekaboo/2", B, 1), ("bus", G, 3)], "GGGG"); f(pos, "horn", .6, 0, note=A + key); f(pos + 1, "horn", .6, 0, note=F + key)
    line("all", [("beep", A, 3), ("beep", F, 3), ("off", D, 2), ("we", F, 1), ("go", G, 3)], "DDGG")
def golden(g):
    global pos
    sec("golden", 44, colour="golden", animal=g["animal"], place="hill")
    line("bus", [("who", G, 2), ("is", G, 1), ("in", G, 2), ("the", B, 1), ("golden/0", d, 2), ("golden/1", B, 1), ("egg", G, 3)], "GGGG")
    for i in range(3): f(pos + i, "boom", 1)
    line("deep", [("knock", d - 24, 3)] * 3 + [("", 0, 3)], "DDDD", "stop")
    line("bus", [("is", G, 2), ("it", B, 1), ("big", d, 3), ("is", e, 2), ("it", d, 1), ("small", B, 3)], "GGCG")
    for o in (0, 2): f(pos + o, "rumble", .9)
    line(None, None, "eeaa", "tiptoe")
    f(pos, "crack", .7); f(pos + 1, "crack", 1); f(pos + 2, "crack", .8); f(pos + 3, "crack", 1.1); f(pos, "roll", .6)
    line(None, None, "DDDD", "roll")
    f(pos, "rise", .6); f(pos + 2, "pop", 1.1); f(pos + 2, "sparkle", .9); f(pos + 2, "chime", .6)
    line("all", [("peekaboo/0", A, 3), ("peekaboo/1", c, 3), ("peekaboo/2", d, 6)], "DDGG", "hit"); words.append(dict(beat=pos - 2, text="dino"))
    f(pos + 1, "squeak", 1); f(pos + 2.2, "giggle", .5)
    line(None, None, None)
    line("bus", [("hello/0", G, 2), ("hello/1", c, 1), ("dino/0", e, 2), ("dino/1", c, 1), ("come", d, 2), ("and", d, 1), ("ride", B, 3)], "CCGG")
    line("pal:dino", says(g["say"], ((c, A, G),)), "DDGG", "bounce")
    f(pos - .95, "squeak", .8, .2); f(pos + .6, "hop", .5); f(pos + 1.6, "boing", .4)
    line("bus", [("hop", G, 2), ("on", G, 1), ("the", G, 2), ("peekaboo/0", B, 1), ("peekaboo/1", d, 2), ("peekaboo/2", B, 1), ("bus", G, 3)], "GGGG"); f(pos, "horn", .6, 0, note=A + key); f(pos + 1, "horn", .6, 0, note=F + key)
    line("all", [("beep", A, 3), ("beep", F, 3), ("off", D, 2), ("we", F, 1), ("go", G, 3)], "DDGG")
def rollcall():
    sec("rollcall", 16); p = pos
    line("all", [("duck", G, 2), ("goes", G, 1), ("quack", G, 2), ("and", B, 1), ("pig", d, 2), ("goes", B, 1), ("oink", G, 3)], "GGGG"); f(p + 1, "duck", .5, -.3); f(p + 3, "pig", .5, .3)
    line("all", [("frog", A, 2), ("goes", A, 1), ("ribbit/0", F, 2), ("ribbit/1", F, 1), ("cat", F, 2), ("goes", F, 1), ("meow", D, 3)], "DDDD"); f(p + 5, "frog", .5, -.3); f(p + 7, "cat", .5, .3)
    line("all", [("elephant/0", G, 1), ("elephant/1", G, 1), ("elephant/2", G, 1), ("goes", G, 2), ("toot", B, 1), ("toot", d, 2), ("toot", B, 1), ("toot", G, 3)], "GGGG"); f(p + 11, "elephant", .55, .2)
    line("all", [("dino/0", A, 2), ("dino/1", A, 1), ("goes", F, 3), ("rawr", G, 6)], "DDGG"); f(p + 14, "squeak", .7, 0)
def intro(n=8):
    global pos
    sec("intro", n); f(0, "knock", .9); f(1, "knock", .9); f(2, "pop", .6); band.append((0, "GGDD", "tiptoe", key)) if n == 8 else None; sung.append(dict(who="all", beat=0, n=[("peekaboo/0", A, 2), ("peekaboo/1", c, 1), ("peekaboo/2", d, 5), ("", 0, 4)])) if n == 8 else None; f(n - 4, "horn2", .8); band.append((n - 4, "GGDD", "intro", key)); pos += n
def tag():
    global pos
    sec("tag", 8); band.append((pos + 1, "eea", "tiptoe", key)); f(pos + 1, "pop", .5); f(pos + 2, "knock", .9); f(pos + 3, "knock", .9); f(pos + 4, "wobble", .5); f(pos + 4.3, "secret", .8); f(pos + 6, "horn", .5, 0, note=G + key); f(pos + 6 + 2 / 3, "horn", .5, 0, note=c + key); pos += 8
if not SHORT:
    intro(); chorus()
    for i, g in enumerate(ep["eggs"]):
        egg(g, i)
        if g.get("chorus_after"): chorus()
    golden(ep["golden"]); rollcall(); chorus(True, [("everyone/0", G, 1), ("everyone/1", G, 1), ("everyone/2", G, 1), ("ride", G, 2), ("the", B, 1), ("golden/0", d, 2), ("golden/1", B, 1), ("bus", G, 3)] if 0 else [("we", G, 2), ("all", G, 1), ("ride", G, 2), ("the", B, 1), ("peekaboo/0", d, 1), ("peekaboo/1", d, 1), ("peekaboo/2", B, 1), ("bus", G, 3)]); tag()
else:
    intro(4); g = next(x for x in ep["eggs"] if x["colour"] in ep["short"]["eggs"]); egg(g, 0); g2 = next(x for x in ep["eggs"] if x["animal"] == "frog"); egg(g2, 1)
    sec("tease", 12); line("bus", [("what", G, 2), ("is", G, 1), ("in", G, 2), ("the", B, 1), ("golden/0", d, 2), ("golden/1", B, 1), ("egg", G, 3)], "GGGG"); f(pos, "crack", .7); f(pos + 1, "crack", 1); f(pos, "rise", .5)
    line("all", [("peekaboo/0", A, 3), ("peekaboo/1", c, 3), ("", 0, 6)], "DD--", "stop")
    line("all", [("come", A, 2), ("and", A, 1), ("see", F, 2), ("the", F, 1), ("full", D, 3), ("song", G, 3)], "DDGG", "end")
TOTAL = pos * BEAT + 1.2; N = int(TOTAL * SR); T = lambda b: b * BEAT
# ---------- voice ----------
LAY = {"all": [("af_heart", 1.1, 1, 0, 0), ("af_bella", 1.24, .34, -.6, .008), ("af_nova", 1.2, .34, .6, .008)], "bus": [("af_heart", 1.1, 1, 0, 0), ("af_bella", 1.2, .1, 0, .005)],
       "in": [("af_nova", 1.38, 1, .1, 0)], "deep": [("af_bella", .8, 1.2, 0, 0)],
       "duck": [("af_bella", 1.34, 1, .15, 0)], "pig": [("af_nova", 1.16, 1, .15, 0)], "frog": [("bf_emma", 1.05, 1, .15, 0)], "cat": [("af_bella", 1.42, 1, .15, 0)], "elephant": [("bf_emma", .92, 1, .15, 0)], "dino": [("af_nova", 1.5, 1, .15, 0)]}
def job(a): s, v, fo, lo, seed = a; return vox.sing([(x, m, d * E8) for x, m, d in s["n"]], v, 1.0 if s["who"] != "deep" else .8, fo, seed=seed, loose=lo)
def lay(buf, y, t, g=1., pan=0.):
    i = int(round(t * SR)); j = max(0, -i); i = max(0, i); y = y[j:]; n = min(len(y), N - i)
    if n > 0: y = y if y.ndim == 2 else np.stack([y * np.cos((pan + 1) * np.pi / 4), y * np.sin((pan + 1) * np.pi / 4)], 1) * 1.2; buf[i:i + n] += y[:n] * g
up = lambda y, r=24000: ss.resample_poly(y, SR // 1000, r // 1000) if r != SR else y
flt = lambda y, f0, kind, o=2: ss.sosfilt(ss.butter(o, f0, kind, fs=SR, output="sos"), y, axis=0)
if __name__ == "__main__":
    jobs = [(s, v, fo, lo, 3 + q * 5 + k) for k, s in enumerate(sung) for q, (v, fo, g, pan, lo) in enumerate(LAY[s["who"].split(":")[-1]])]
    with ProcessPoolExecutor(6) as ex: res = iter(list(ex.map(job, jobs, chunksize=4)))
    voc = np.zeros((N, 2)); lead = np.zeros((N, 2)); mouth = []
    for s in sung:
        who = s["who"].split(":")[-1]
        for q, (v, fo, g, pan, lo) in enumerate(LAY[who]):
            y = up(next(res)); y = flt(y, 130 if who != "deep" else 60, "high"); y = y + 1.1 * flt(y, [2400, 7000], "band", 1)
            if who == "in": y = flt(y, 3000, "low", 1) * 1.3
            lay(voc, y, T(s["beat"]) - .25, g, pan)
            if q == 0: lay(lead, y, T(s["beat"]) - .25, g, 0)
        b = s["beat"]
        for x, m, dd in s["n"]:
            if x: mouth.append([round(T(b), 3), round(dd * E8, 3), s["who"], x])
            b += dd / 3
    env = np.sqrt(ss.fftconvolve((voc ** 2).sum(1), np.ones(2400) / 2400, "same").clip(0)); voc = voc / (env[:, None] + .03) ** .35     # gentle levelling
    voc /= np.percentile(abs(voc), 99.5)
    # ---------- band ----------
    import tinysoundfont as tsf
    SF = C + "sf/x/usr/share/sounds/sf2/FluidR3_GM.sf2"; CH = {"G": (67, 71, 74), "D": (66, 69, 72), "C": (67, 72, 76), "e": (67, 71, 76), "a": (69, 72, 76)}; RT = {"G": 43, "D": 38, "C": 48, "e": 40, "a": 45}
    P = {"uke": (8, 24, .62, -.35), "gtr": (0, 24, .5, .35), "bass": (0, 32, 1.0, 0), "tuba": (0, 58, .5, 0), "glock": (0, 9, .34, .3), "xylo": (0, 13, .5, -.2), "pizz": (0, 45, .7, .15), "clar": (0, 71, .33, .3), "rec": (0, 74, .3, -.3), "drum": (128, 0, .75, 0), "harp": (0, 46, .5, 0), "accord": (0, 21, .16, -.2)}
    ev = {k: [] for k in P}
    def nt(k, b, m, v, ln=.9): t = T(b) + RNG.normal(0, .004); ev[k].append((max(0, t), 1, int(m), v * RNG.uniform(.92, 1.05))); ev[k].append((max(0, t) + ln * BEAT, 0, int(m), 0))
    mel = [(s["beat"] + sum(x[2] for x in s["n"][:i]) / 3, m, dd) for s in sung for i, (x, m, dd) in enumerate(s["n"]) if x]
    for li, (b, ch, st, ky) in enumerate(band):
        for q, h in enumerate(ch):
            x = b + q
            if h == "-": continue
            tr = [n + ky for n in CH[h]]; r = RT[h] + ky
            if st in ("full", "bounce", "intro", "end", "hit") and not (st == "hit" and q < 2):
                nt("bass", x, r if q % 2 == 0 else r + (7 if h != "D" else -5 + 12), .8, .6); nt("tuba", x, r if q % 2 == 0 else r + 7, .5, .45)
                for o, v in ((0, .55), (1 / 3, .0), (2 / 3, .5)):
                    for i, n in enumerate(tr):
                        if v: nt("uke", x + o + i * .012, n, v * (.9 if o else 1.0), .3)
                nt("gtr", x, tr[0] - 12, .5, .8); nt("gtr", x + 1 / 3, tr[1] - 12, .4, .6); nt("gtr", x + 2 / 3, tr[2] - 12, .45, .6)
                for o, v in ((0, .5), (1 / 3, .22), (2 / 3, .4)): nt("drum", x + o, 70, v, .1)
                nt("drum", x, 36 if q % 2 == 0 else 39, .62 if q % 2 == 0 else .42, .2)
                if q % 2: nt("drum", x, 54, .3, .2); nt("drum", x + 2 / 3, 54, .18, .2)
            if st == "stop": [nt("pizz", x, n, .75, .2) for n in (r, r + 12, tr[0])] if q < 3 else None; nt("drum", x, 76, .5, .1) if q < 3 else None
            if st == "tiptoe":
                for o, n in ((0, r + 12), (1 / 2, r + 19)): nt("pizz", x + o, n, .62, .2)
                nt("drum", x, 75, .25, .1); nt("clar", x + .5, tr[1], .4, .2)
            if st == "roll": [nt("harp", x + i / 6, r + 12 + [0, 4, 7, 10, 12, 16][i] + (q * 2), .3 + .1 * q, .3) for i in range(6)]
            if st == "hit" and q < 2: [nt("harp", x + i / 6, 50 + ky + [0, 4, 7, 12, 16, 19][i] + q * 12, .45 + .2 * q, .5) for i in range(6)]
            if st == "hit" and q == 2: [nt(k, x, n, .9, 1.6) for k, n in (("glock", tr[0] + 12), ("glock", tr[2] + 12), ("accord", tr[0]), ("accord", tr[1]), ("accord", tr[2]))]; nt("drum", x, 49, .38, 2)
            if st == "bounce": nt("xylo", x + 1 / 3, tr[2] + 12, .5, .3); nt("xylo", x + 2 / 3, tr[1] + 12, .45, .3)
            if st == "full" and li % 2: [nt("accord", x, n, .5, .8) for n in tr]
        if st == "end": [nt("glock", b + 3 + i * .06, n + 12 + ky, .7, 1.5) for i, n in enumerate((67, 71, 74, 79))]
        if st == "intro": [nt("rec", b + o, n + ky + 12, .6, l) for o, n, l in ((0, G, .6), (2 / 3, B, .3), (1, d, .9), (2, c, .6), (2 + 2 / 3, A, .3), (3, F, .9))]
    who_at = {s["beat"]: s["who"] for s in sung}
    for b, m, dd in mel:
        w = who_at[max(x for x in who_at if x <= b + 1e-6)]
        if w in ("all",): nt("glock", b, m + 12, .5, dd / 3); nt("rec", b, m + 12, .42, dd / 3 * .9)
        elif w == "bus": nt("clar", b, m, .5, dd / 3 * .9)
        elif w.startswith("pal"): nt("xylo", b, m + 12, .6, .3)
    mus = np.zeros((N, 2))
    for k, (bank, pre, g, pan) in P.items():
        s = tsf.Synth(samplerate=SR); i = s.sfload(SF); s.program_select(0, i, bank, pre); cur = 0; out = []
        for t, on, m, v in sorted(ev[k]):
            n = int(t * SR) - cur
            if n > 0: out.append(np.frombuffer(bytes(s.generate(n)), np.float32).reshape(-1, 2).copy()); cur += n
            s.noteon(0, m, int(np.clip(v, .05, 1) * 127)) if on else s.noteoff(0, m)
        out.append(np.frombuffer(bytes(s.generate(SR)), np.float32).reshape(-1, 2).copy()); y = np.concatenate(out); pk = np.percentile(abs(y), 99.8) + 1e-9
        lay(mus, (y / pk) * [np.sqrt(1 - pan), np.sqrt(1 + pan)], 0, g * .3); print(k, len(ev[k]) // 2, round(float(pk), 3))
    # ---------- sound effects ----------
    def cut(name, a=0, b=None, hp=90): y, _ = librosa.load(RAW + name, sr=SR, mono=True, offset=a, duration=None if b is None else b - a); y = flt(y, hp, "high"); n = min(480, len(y) // 4); y[:n] *= np.linspace(0, 1, n); y[-2 * n:] *= np.linspace(1, 0, 2 * n); return y / abs(y).max()
    tt = lambda s: np.arange(int(s * SR)) / SR
    def knock(f0=330): t = tt(.16); return (np.sin(2 * np.pi * f0 * t) * np.exp(-t * 45) + .6 * np.sin(2 * np.pi * f0 * 1.63 * t) * np.exp(-t * 60) + .5 * RNG.normal(size=len(t)) * np.exp(-t * 400)) * .7
    def sweep(f0, f1, s, p=1.): t = tt(s); u = (t / s) ** p; return np.sin(2 * np.pi * np.cumsum(f0 * (f1 / f0) ** u) / SR) * np.sin(np.pi * np.clip(t / s, 0, 1)) ** .6
    def ribbit():
        out = np.zeros(int(.5 * SR))
        for at, ln, lo, hi in ((0, .13, 700, 950), (.19, .22, 850, 1500)):
            t = tt(ln); car = ss.sawtooth(2 * np.pi * np.cumsum(np.linspace(150, 200, len(t))) / SR); am = .35 + .65 * (np.sin(2 * np.pi * 42 * t) > -.2); am = ss.fftconvolve(am, np.ones(140) / 140, "same")
            fr = np.linspace(lo, hi, 8); seg = np.zeros(len(t)); w = len(t) // 8 + 1
            for i in range(8): z = ss.sosfilt(ss.butter(2, [fr[i] * .8, fr[i] * 1.25], "band", fs=SR, output="sos"), car); m = np.zeros(len(t)); m[i * w:(i + 1) * w] = 1; seg += z * ss.fftconvolve(m, np.ones(400) / 400, "same")
            seg = (seg + .25 * flt(car, 500, "low")) * am * np.sin(np.pi * t / ln) ** .4; i = int(at * SR); out[i:i + len(seg)] += seg / abs(seg).max()
        return out
    def horn(m, s=.2): t = tt(s + .05); f0 = 440 * 2 ** ((m - 69) / 12); y = sum(np.sin(2 * np.pi * f0 * k * t) * a for k, a in ((1, 1), (2, .6), (3, .5), (4, .22), (5, .15))) + .5 * np.sin(2 * np.pi * f0 * 1.26 * t); return y * np.clip(t / .012, 0, 1) * np.clip((s + .05 - t) / .05, 0, 1) * .35
    def crack(): y = np.zeros(int(.32 * SR)); [y.__setitem__(slice(i, i + 700), y[i:i + 700] + RNG.normal(size=700) * np.exp(-np.arange(700) / 90) * g) for i, g in zip((np.array([0, .02, .05, .11, .16, .2]) * SR).astype(int), (1, .6, .8, .4, .5, .25))]; return flt(y, [900, 7000], "band", 1)
    quack = np.concatenate([cut("duckcc0.ogg", .9 + .29 * i - .005, .9 + .29 * i + .215, 350) for i in range(3)])
    squeak = up(vox.sing([("rawr", 86, .42)], "af_nova", 1, 1.5, vib=.5)); squeak /= abs(squeak).max()
    secret = up(vox.sing([("peekaboo/0", 76, .18), ("peekaboo/1", 79, .18), ("peekaboo/2", 83, .4)], "af_nova", 1, 1.45)); secret = flt(secret, 1600, "low"); secret /= abs(secret).max()
    t8 = tt(1.0); rum = flt(RNG.normal(size=len(t8)), 140, "low", 4); rum = rum / abs(rum).max() * np.sin(np.pi * t8) ** .5 * (.6 + .4 * np.sin(2 * np.pi * 9 * t8))
    SND = dict(duck=quack, pig=cut("mk3.mp3", 1.68, 2.5), cat=cut("mk93.mp3", .05, .9, 250), elephant=cut("elephant.ogg", .13, 1.4), frog=np.concatenate([ribbit(), ribbit()]), knock=knock(), boom=knock(95) * 1.3, pop=cut("mk2354.mp3", .05, .35), sparkle=cut("mk871.mp3"), chime=cut("mk3062.mp3"), boing=cut("mk2894.mp3"),
               giggle=cut("mk2885.mp3"), horn2=cut("mk716.mp3"), hop=sweep(300, 950, .24), rise=sweep(260, 1100, BEAT * 1.9, 1.3) * .5, wobble=np.concatenate([knock(210) * .6, np.zeros(4000), knock(190) * .6, np.zeros(4000), knock(230) * .6]), squeak=squeak, secret=secret, rumble=rum, roll=np.concatenate([knock(150) * (.2 + .8 * i / 24) for i in range(25)])[:int(4 * BEAT * SR)], crack=None)
    sfxb = np.zeros((N, 2)); IN = ss.butter(3, 1100, "low", fs=SR, output="sos")
    for x in fx:
        y = horn(x["note"]) if x["name"] == "horn" else crack() if x["name"] == "crack" else SND[x["name"]]; y = y / (np.sqrt(np.mean(y ** 2)) + 1e-9) * .12 if x["name"] in ("duck", "pig", "cat", "elephant", "frog") else y * .5
        if x.get("muffled"): y = ss.sosfilt(IN, y) * 1.3
        lay(sfxb, y, T(x["beat"]), x["gain"], x["pan"])
    birds = flt(librosa.load(RAW + "mk17.mp3", sr=SR, mono=True)[0], 900, "high"); birds = birds / abs(birds).max(); [lay(sfxb, birds, t, .05, .4) for t in np.arange(0, TOTAL, 24)]
    # ---------- mix ----------
    def verb(x, s, hp=250): n = int(s * SR); ir = RNG.normal(size=(n, 2)) * np.exp(-np.arange(n) / SR * 6.5 / s)[:, None]; ir = flt(flt(ir, 5500, "low"), hp, "high"); ir /= np.sqrt((ir ** 2).sum(0)); return ss.fftconvolve(x, ir, axes=0)[:N]
    duck = ss.fftconvolve(abs(voc).max(1), np.ones(4800) / 4800, "same"); duck = 1 - .28 * np.clip(duck * 3, 0, 1)
    on = ss.fftconvolve((voc ** 2).sum(1), np.ones(9600) / 9600, "same") > .004; R = lambda x: np.sqrt(np.mean(x[on] ** 2)); mus = mus - .55 * flt(mus, [900, 3800], "band", 1); mus *= R(voc * .5) / R(mus * duck[:, None]) * 10 ** (-8.5 / 20)   # the band 8.5 dB behind the voice, with room where words live
    mix = voc * .5 + verb(voc, .7) * .05 + mus * duck[:, None] + verb(mus, 1.2) * .06 + sfxb * .85 + verb(sfxb, .7) * .05
    fade = np.ones(N); k = int(.6 * SR); fade[-k:] = np.linspace(1, 0, k) ** 1.5; mix = np.tanh(mix * fade[:, None] * .9); sf.write(OUT + "/raw.wav", mix, SR)
    for n, x in (("voice", lead), ("music", mus * fade[:, None])): sf.write(f"{OUT}/{n}.wav", x / abs(x).max() * .9, SR)
    o = subprocess.run(["ffmpeg", "-hide_banner", "-i", OUT + "/raw.wav", "-af", "loudnorm=I=-15:TP=-1.5:LRA=9:print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr; m = json.loads(o[o.rindex("{"):o.rindex("}") + 1])
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", OUT + "/raw.wav", "-af", f"loudnorm=I=-15:TP=-1.5:LRA=9:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:linear=true", "-ar", "48000", OUT + "/mix.wav"], check=True)
    json.dump(dict(id=ep["id"], short=SHORT, beat=BEAT, total=round(TOTAL, 3), sections=secs, sung=mouth, fx=fx, words=words, eggs=ep["eggs"], golden=ep["golden"]), open(OUT + "/timeline.json", "w"), indent=1)
    print("seconds", round(TOTAL, 1), "beats", pos, "loudness", m["input_i"], "peak", m["input_tp"], [(s["kind"], s.get("animal", ""), round(T(s["beat"]), 1)) for s in secs])
