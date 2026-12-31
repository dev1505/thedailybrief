"""calm.py RUN: where every picture and clip of a film is quiet (RUN/images/calm.json), so Pip never stands on a face or on what matters.
Two looks a second, 12 x 16 fields each, 0 = empty, 100 = busy; a face and the space around it count 160. Only changed files are looked at again."""
import json, os, subprocess, sys
import cv2, numpy as np
cv2.utils.logging.setLogLevel(cv2.utils.logging.LOG_LEVEL_ERROR)
RUN = sys.argv[1]; D = os.path.join(RUN, "images"); OUT = os.path.join(D, "calm.json"); W, H, FPS = 12, 16, 2; DET = {}
old = json.load(open(OUT)) if os.path.exists(OUT) else {}
MODEL = os.path.expanduser("~/.local/share/daily-brief/face/yunet.onnx")  # OpenCV Zoo, YuNet (MIT); setup-chatterbox.sh fetches it


def grid(im):
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY); h, w = g.shape; s = 640 / max(h, w); size = (int(w * s), int(h * s)); e = cv2.GaussianBlur(cv2.resize(g, size, interpolation=cv2.INTER_AREA), (0, 0), 2.4)  # a fine even pattern (a wall of lamps, cloth) is quiet
    e = np.abs(cv2.Sobel(e, cv2.CV_32F, 1, 0)) + np.abs(cv2.Sobel(e, cv2.CV_32F, 0, 1)); q = cv2.resize(cv2.blur(e, (17, 17)), (W, H), interpolation=cv2.INTER_AREA); q = np.clip(q * 1.7, 0, 100)
    if size not in DET: DET[size] = cv2.FaceDetectorYN.create(MODEL, "", size, 0.6, 0.3, 50)
    _, F = DET[size].detect(cv2.resize(im, size, interpolation=cv2.INTER_AREA))
    return q, [(f[0] / size[0], f[1] / size[1], f[2] / size[0], f[3] / size[1]) for f in (F if F is not None else [])]


def paint(q, faces):
    q = q.copy()
    for x, y, a, b in faces:
        x0, x1, y0, y1 = x - 0.15 * a, x + 1.15 * a, y - 0.35 * b, y + 1.35 * b
        q[max(0, int(y0 * H)):max(0, min(H, int(np.ceil(y1 * H)))), max(0, int(x0 * W)):max(0, min(W, int(np.ceil(x1 * W))))] = 160
    return [int(round(v)) for v in q.ravel()]


out, n = {}, 0
files = {}
for f in sorted(os.listdir(D)):
    s, x = os.path.splitext(f)
    if s.isdigit() and x.lower() in (".mp4", ".jpg", ".jpeg", ".png", ".webp") and (x == ".mp4" or s not in files): files[s] = f
for s, f in files.items():
    p = os.path.join(D, f); m = int(os.path.getmtime(p))
    if old.get(s, {}).get("m") == m and old[s].get("v") == 2: out[s] = old[s]; continue
    L = []
    if f.endswith(".mp4"):
        v = cv2.VideoCapture(p); fps = v.get(cv2.CAP_PROP_FPS) or 30; i, want = 0, 0.0
        while v.grab():
            if i / fps >= want: L.append(grid(v.retrieve()[1])); want += 1 / FPS
            i += 1
    else:
        im = cv2.imread(p); L = [grid(im)] if im is not None else []
    # the detector loses a face now and then: one that is seen counts half a second before and after, too
    out[s] = {"m": m, "w": W, "h": H, "fps": FPS if f.endswith(".mp4") else 0, "f": [paint(L[i][0], [b for j in (i - 1, i, i + 1) if 0 <= j < len(L) for b in L[j][1]]) for i in range(len(L))], "v": 2}; n += 1; print(s, 'faces per look:', ' '.join(str(len(x[1])) for x in L))
json.dump(out, open(OUT, "w"), separators=(",", ":")); print(f"calm places: {len(out)} pictures, {n} looked at")
