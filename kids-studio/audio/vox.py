"""Our own singer: every word is spoken by Kokoro (synthetic voice, Apache 2.0), cut into syllables, and each syllable
is moved onto its note and its beat with the WORLD vocoder. The vowel lands on the beat, the consonant comes just before it."""
import os, json, hashlib, numpy as np, soundfile as sf, pyworld as pw
C = "/home/devashah/.cache/kidsong/"; SR = 24000; FP = .005; _k = None
# words of more than one syllable: where the cuts are (share of the word), refined to the quietest place nearby
CUT = {"peekaboo": [.34, .56], "surprise": [.33], "hello": [.34], "inside": [.33], "golden": [.55], "elephant": [.30, .56], "dino": [.50], "little": [.5], "ribbit": [.5], "meow": [.42], "yellow": [.45], "purple": [.55], "orange": [.5], "eggy": [.42], "today": [.3], "bye-bye": [.5]}
SAY = {"oink": "oink", "ribbit": "ribbit", "meow": "meeow", "toot": "toot", "rawr": "raw", "wow": "wow"}
def speak(w, voice, speed):
    """the analysed word: pitch, spectrum, breath (one frame every 5 ms)"""
    global _k
    f = C + "words/" + hashlib.sha1(f"{w}|{voice}|{speed}|2".encode()).hexdigest()[:14] + ".npz"
    if os.path.exists(f): z = np.load(f); return z["f0"], z["sp"], z["ap"]
    if _k is None:
        from kokoro_onnx import Kokoro
        _k = Kokoro(C + "model/kokoro.onnx", C + "model/voices.bin")
    x, sr = _k.create(SAY.get(w, w).capitalize() + "!", voice=voice, speed=speed, lang="en-us"); x = np.asarray(x, float)
    e = np.array([np.sqrt(np.mean(x[i:i + 240] ** 2)) for i in range(0, len(x) - 240, 120)]); on = np.where(e > e.max() * .022)[0]
    x = x[max(0, on[0] * 120 - 240): on[-1] * 120 + 600]; f0, t = pw.harvest(x, SR, f0_floor=90, f0_ceil=520, frame_period=FP * 1000); f0 = pw.stonemask(x, f0, t, SR)
    sp, ap = pw.cheaptrick(x, f0, t, SR), pw.d4c(x, f0, t, SR); os.makedirs(C + "words", exist_ok=True); np.savez_compressed(f, f0=f0, sp=sp.astype("f4"), ap=ap.astype("f4")); return f0, sp, ap
def syllables(w, voice, speed):
    f0, sp, ap = speak(w, voice, speed); n = len(f0); en = np.sqrt(sp[:, 8:220].mean(1)); en = np.convolve(en, np.ones(5) / 5, "same"); cuts = [0]
    for c in CUT.get(w, []): a, b = int((c - .11) * n), int((c + .11) * n); cuts.append(a + int(np.argmin(en[a:b])))
    cuts.append(n); out = []
    for a, b in zip(cuts, cuts[1:]):
        v, e = f0[a:b] > 0, en[a:b]; p = int(np.argmax(e * v)); th = e[p] * .42; i = j = p
        while i > 0 and v[i - 1] and e[i - 1] > th: i -= 1
        while j < b - a - 1 and v[j + 1] and e[j + 1] > th: j += 1
        out.append((a, a + i, a + j + 1, b))                  # start, vowel from, vowel to, end
    return out, f0, sp, ap
def sing(notes, voice="af_heart", speed=.9, formant=1.1, shift=0, vib=.22, slide=.045, seed=1, lead=.25, tail=.4, loose=0):
    """notes: [(syllable text 'hel|lo' as 'hello/0', midi, seconds)]; '' is a rest. Returns audio; its first note is `lead` seconds in."""
    key = hashlib.sha1(json.dumps([notes, voice, speed, formant, shift, vib, slide, seed, lead, tail, loose, CUT, 8]).encode()).hexdigest()[:16]; f = C + "sung/" + key + ".wav"
    if os.path.exists(f): return sf.read(f)[0]
    rng = np.random.default_rng(seed); at, ev = lead, []
    for s, m, d in notes:
        if s: w, _, k = s.partition("/"); syl, f0, sp, ap = syllables(w, voice, speed); ev.append([at + loose * rng.uniform(-1, 1), d, m, syl[min(int(k or 0), len(syl) - 1)], f0, sp, ap])
        at += d
    N = int((at + tail) / FP) + 1; bins = ev[0][5].shape[1]; S = np.full((N, bins), 1e-9); A = np.ones((N, bins)); V = np.zeros(N, bool); M = np.full(N, np.nan); G = np.zeros(N)
    for q, (t, d, m, (a, i, j, b), f0, sp, ap) in enumerate(ev):
        cap = lambda k: 34 if k == 0 or ev[k][0] - ev[k - 1][0] - ev[k - 1][1] > .02 else min(34, int(.42 * ev[k - 1][1] / FP))     # a consonant takes at most 42 % of the note before
        on, co = min(i - a, cap(q)), min(b - j, 30, int(.3 * d / FP)); last = q == len(ev) - 1; nxt = ev[q + 1] if not last else None
        gap = nxt is None or nxt[0] - (t + d) > .02                                # a rest follows
        end = t + d if gap else nxt[0] - min(nxt[3][1] - nxt[3][0], cap(q + 1)) * FP
        t0, t1 = int(t / FP), int(end / FP); vo = max(8, t1 - t0 - co); L = j - i; u = np.linspace(0, 1, vo)
        src = i + np.interp(u, [0, .16, .78, 1], [0, .22, .62, .999]) * L if vo > L else i + u * (L - 1)
        for fr, tg in ((np.arange(i - on, i), t0 - on), (src.astype(int), t0), (np.arange(j, j + co), t0 + vo)):
            tg = np.arange(tg, tg + len(fr)); ok = (tg >= 0) & (tg < N); S[tg[ok]], A[tg[ok]], V[tg[ok]] = sp[fr[ok]], ap[fr[ok]], f0[fr[ok]] > 0; G[tg[ok]] = 1
        V[t0:t0 + vo] = True; M[max(0, t0 - on): t1 + (co if gap else 0) + 1] = m
        lv = np.sqrt(S[t0:t0 + vo, 8:220].mean()); S[max(0, t0 - on): t0 + vo + co] *= (.011 / max(lv, 1e-6)) ** 2        # every note equally loud
    ok = ~np.isnan(M); M = np.interp(np.arange(N), np.where(ok)[0], M[ok]); k = max(3, int(slide / FP)) | 1; M = np.convolve(np.pad(M, k // 2, mode="edge"), np.hanning(k + 2)[1:-1] / np.hanning(k + 2)[1:-1].sum(), "valid")
    tt = np.arange(N) * FP; grow = np.zeros(N)
    for t, d, *_ in ev: z = (tt >= t) & (tt < t + d); grow[z] = np.clip((tt[z] - t - .16) / .22, 0, 1)
    M = M + vib * np.sin(2 * np.pi * 5.6 * tt + seed) * grow + .05 * np.convolve(rng.normal(size=N), np.ones(40) / 40, "same") * 4
    hz = np.where(V, 440 * 2 ** ((M + shift - 69) / 12), 0)
    K = np.array([.2, .6, .2]); S = np.exp(np.apply_along_axis(lambda c: np.convolve(np.pad(c, 1, mode="edge"), K, "valid"), 0, np.log(S + 1e-12)))
    if formant != 1: fr = np.arange(bins); S = np.array([np.interp(fr / formant, fr, r) for r in S]); A = np.array([np.interp(fr / formant, fr, r) for r in A])
    y = pw.synthesize(hz.astype(float), S.astype(float).copy(order="C"), np.clip(A, 1e-6, 1).astype(float).copy(order="C"), SR, FP * 1000)
    g = np.interp(np.arange(len(y)) / SR, tt, np.convolve(G, np.ones(5) / 5, "same")); y = y * g; os.makedirs(C + "sung", exist_ok=True); sf.write(f, y, SR); return y
if __name__ == "__main__":                                                            # a quick listen by machine: are the words understood, are the notes right?
    import librosa, time
    import sys; e = 60 / float(sys.argv[1]) / 3; G, A, B, D, F, d = 67, 69, 71, 62, 66, 74
    T = [("here", G, 2), ("comes", G, 1), ("the", G, 2), ("peekaboo/0", B, 1), ("peekaboo/1", d, 2), ("peekaboo/2", B, 1), ("bus", G, 3), ("beep", A, 2), ("beep", A, 1), ("beep", F, 3), ("beep", F, 2), ("beep", F, 1), ("beep", D, 3),
         ("what", G, 2), ("is", G, 1), ("in", G, 2), ("the", B, 1), ("golden/0", d, 2), ("golden/1", B, 1), ("egg", G, 3), ("let's", A, 3), ("go", D, 2), ("and", F, 1), ("see", G, 3), ("", 0, 3)]
    for voice in sys.argv[2].split(","):
        t0 = time.time(); y = sing([(s, m, k * e) for s, m, k in T], voice); o = C + f"t_{voice}_{sys.argv[1]}.wav"; sf.write(o, y / abs(y).max() * .8, SR)
        p, _, _ = librosa.pyin(y, fmin=150, fmax=900, sr=SR, hop_length=240); er, at = [], .25
        for s, m, k in [x for x in T if x[0]]: z = p[int((at + .2 * k * e) * 100): int((at + .75 * k * e) * 100)]; z = z[~np.isnan(z)]; er.append(round(float(np.median(librosa.hz_to_midi(z)) - m), 1) if len(z) else None); at += k * e
        print(voice, round(time.time() - t0, 1), "s", er, flush=True)
