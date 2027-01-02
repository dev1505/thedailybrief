"""python check.py FILE.mp4   flashing (general flash rule: 3 in a second over a quarter of the picture), frozen pictures, black, loudness"""
import subprocess, sys, numpy as np
f = sys.argv[1]; W, H = 64, 64; raw = subprocess.run(["ffmpeg", "-v", "error", "-threads", "4", "-i", f, "-vf", f"scale={W}:{H}:flags=area,format=rgb24", "-f", "rawvideo", "-"], capture_output=True).stdout
v = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3).astype(np.float32) / 255; lin = np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4); Y = lin @ [.2126, .7152, .0722]; n = len(Y)
# a flash = a pair of opposing changes of 10 % or more where the darker one is below 0.8
ext = Y[0].copy(); dirn = np.zeros((H, W)); cnt = np.zeros((n, H, W), np.uint8)
for i in range(1, n):
    d = Y[i] - ext; hit = (abs(d) >= .1) & (np.minimum(Y[i], ext) < .8) & (np.sign(d) != dirn); cnt[i] = hit; same = np.sign(d) == dirn; ext = np.where(hit | same, Y[i], ext); dirn = np.where(hit, np.sign(d), dirn)
up = np.zeros((n, H, W), bool); dn = up.copy()
for i in range(1, n): d = Y[i] - Y[max(0, i - 4)]; lo = np.minimum(Y[i], Y[max(0, i - 4)]) < .8; up[i] = (d >= .1) & lo; dn[i] = (d <= -.1) & lo
def times(a):   # how often a quarter of the picture jumps together, per second
    z = a.mean((1, 2)) >= .25; st = np.where(z & ~np.r_[False, z[:-1]])[0]; return max([((st >= x) & (st < x + 30)).sum() for x in st], default=0)
both = min(times(up), times(dn)); print("   a quarter of the picture flashing together, most in one second:", both, "(limit 3)")
c = np.cumsum(cnt.astype(np.int32), 0); win = c[30:] - c[:-30]; area = (win >= 6).mean((1, 2)); two = (win >= 4).mean((1, 2))
red = (v[..., 0] / (v.sum(-1) + 1e-6) >= .8) ; dif = abs(np.diff(v, axis=0)).mean((1, 2, 3)); fz = dif < .0006; run = best = at = 0
for i, z in enumerate(fz): run = run + 1 if z else 0; (best, at) = (run, i) if run > best else (best, at)
print(f.split("/")[-1], "pictures", n, "| busiest moment (movement, not flashing):", round(float(area.max()) * 100, 1), "% of the picture at", round(int(area.argmax()) / 30, 1), "s | strong red share max", round(float(red.mean((1, 2)).max()) * 100, 1), "% | longest still stretch", round(best / 30, 2), "s at", round(at / 30, 1), "| darkest picture", round(float(Y.mean((1, 2)).min()), 2), "| cuts", [round((i + 1) / 30, 1) for i in np.where(dif > .12)[0]])
