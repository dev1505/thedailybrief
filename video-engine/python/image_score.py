#!/usr/bin/env python3
"""Picture scoring and cut-outs for the news plan (§8.5 image scoring, §11.2 thumbnail cut-outs). CPU only, no AI.

stdin JSON:
  {"cmd": "score", "face_model": path, "face_score": 0.75, "gates": {...images gates...},
   "files": [{"file": path, "person": bool, "fit": "poster"|"billboard"|null}]}
  -> {"results": {file: {w, h, long, faces: [[x0,y0,x1,y1,score] normalised], main_face, face_h, others, head_whole,
                         lapvar, gray, aspect, fit_aspect, fit_score, crop: [x0,y0,x1,y1] px | null, reasons: [..]}}}

  {"cmd": "cutout", "face_model": path, "items": [{"file": path, "out": png path}], "model": "u2netp"}
  -> {"results": {file: {ok, out, fg, face_alpha, reason}}}

Methods:
  faces      YuNet (OpenCV zoo) on the picture scaled to 1024 px on the long side. The main face is the tallest; other
             faces under half its height are background people. Exactly one main face, its height 15-55 % of the
             picture height, and the whole head inside: hair line estimated at face top - 35 % of the face height,
             15 % of the face width free on both sides, chin + 20 % inside.
  blur       Laplacian variance of the grey picture scaled to 1024 px on the long side (no resampling bias between
             big and small files).
  gray       mean HSV saturation < 0.06 = black-and-white.
  fit        aspect distance to the frame it sits in (2:3 poster case, 16:9 billboard): min(a,b)/max(a,b).
  crop       the largest crop of the frame's aspect that keeps the whole head, with headroom = 15 % of the crop height
             above the estimated hair line; null when no such crop exists inside the picture.
  cut-out    rembg u2netp on CPU; ok when the foreground is 5-85 % of the picture and the main face box is >= 80 %
             opaque (a cut-out that loses the face is useless: the caller falls back to a rounded frame).
"""
import json
import os
import sys


def fail(msg):
    sys.stderr.write(msg + "\n")
    sys.exit(2)


try:
    import numpy as np
    import cv2
except Exception as e:  # never pass silently without the vision packages
    fail(f"image_score.py needs opencv-python-headless and numpy in video-engine/python/.venv "
         f"(~/.local/bin/uv pip install --python video-engine/python/.venv/bin/python -r video-engine/python/requirements-vision.txt): {e}")

_det = None


def load(path):
    img = cv2.imread(path, cv2.IMREAD_COLOR)
    if img is None:
        try:  # webp / odd pngs through PIL
            from PIL import Image
            im = Image.open(path).convert("RGB")
            img = np.array(im)[..., ::-1].copy()
        except Exception:
            return None
    return img


def faces(img, model, score_min):
    global _det
    h, w = img.shape[:2]
    s = min(1.0, 1024.0 / max(h, w))
    small = cv2.resize(img, (max(1, int(w * s)), max(1, int(h * s)))) if s < 1 else img
    sh, sw = small.shape[:2]
    if _det is None:
        _det = cv2.FaceDetectorYN.create(model, "", (sw, sh), score_min, 0.3, 5000)
    _det.setInputSize((sw, sh))
    _det.setScoreThreshold(score_min)
    _, found = _det.detect(small)
    out = []
    if found is not None:
        for f in found:
            x, y, fw, fh, sc = float(f[0]), float(f[1]), float(f[2]), float(f[3]), float(f[-1])
            if min(fw, fh) < 12:
                continue
            out.append([x / sw, y / sh, (x + fw) / sw, (y + fh) / sh, round(sc, 3)])
    out.sort(key=lambda b: -(b[3] - b[1]))
    return out


def head_box(f, w, h, hair=0.35, side=0.15, chin=0.2):
    """face box (normalised) -> estimated whole head in px"""
    x0, y0, x1, y1 = f[0] * w, f[1] * h, f[2] * w, f[3] * h
    fw, fh = x1 - x0, y1 - y0
    return [x0 - side * fw, y0 - hair * fh, x1 + side * fw, y1 + chin * fh]


def face_crop(head, w, h, aspect, headroom=0.15):
    """largest crop with this aspect (w/h) inside the picture that keeps the head whole with headroom above it"""
    hx0, hy0, hx1, hy1 = head
    if hy0 < 0 or hx0 < 0 or hx1 > w or hy1 > h:
        return None
    # tallest crop first: width limited by the picture
    ch = min(h, w / aspect)
    for _ in range(40):
        cw = ch * aspect
        top = max(0.0, hy0 - headroom * ch)
        if hy0 - top < headroom * ch - 1 and top > 0:
            top = 0.0
        if top + ch > h:
            top = h - ch
        cx = (hx0 + hx1) / 2
        left = min(max(0.0, cx - cw / 2), w - cw)
        ok = top >= 0 and left >= 0 and hy0 - top >= headroom * ch - 1 and hx0 >= left and hx1 <= left + cw and hy1 <= top + ch
        if ok:
            return [round(left), round(top), round(left + cw), round(top + ch)]
        ch *= 0.94
        if ch < (hy1 - hy0) * 1.3:
            break
    return None


def score(req):
    g = req.get("gates", {})
    model = req["face_model"]
    smin = float(req.get("face_score", 0.75))
    fh_min, fh_max = g.get("face_height", [0.15, 0.55])
    lap_min = float(g.get("blur_lapvar_min", 50))
    gray_max = float(g.get("gray_saturation_max", 0.06))
    aspects = g.get("fit_aspect", {"poster": 0.6667, "billboard": 1.7778})
    hair = float(g.get("hair_above_face", 0.35))
    headroom = float(g.get("crop_headroom", 0.15))
    res = {}
    for it in req.get("files", []):
        f = it["file"]
        img = load(f)
        if img is None:
            res[f] = {"error": "cannot read picture file"}
            continue
        h, w = img.shape[:2]
        s = min(1.0, 1024.0 / max(h, w))
        small = cv2.resize(img, (max(1, int(w * s)), max(1, int(h * s)))) if s < 1 else img
        grey = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
        lv = float(cv2.Laplacian(grey, cv2.CV_64F).var())
        sat = float(cv2.cvtColor(small, cv2.COLOR_BGR2HSV)[..., 1].mean()) / 255.0
        fc = faces(img, model, smin)
        r = {"w": w, "h": h, "long": max(w, h), "faces": fc, "lapvar": round(lv, 1), "saturation": round(sat, 3), "gray": sat < gray_max,
             "aspect": round(w / h, 4), "reasons": []}
        if lv < lap_min:
            r["reasons"].append(f"blurry (Laplacian variance {lv:.0f} < {lap_min:.0f})")
        if r["gray"]:
            r["reasons"].append(f"black-and-white (saturation {sat:.3f})")
        main = fc[0] if fc else None
        r["main_face"] = main
        r["face_h"] = round(main[3] - main[1], 4) if main else None
        r["others"] = sum(1 for b in fc[1:] if main and (b[3] - b[1]) >= 0.5 * (main[3] - main[1]))
        head = head_box(main, w, h, hair) if main else None
        r["head_px"] = [round(v) for v in head] if head else None
        r["head_whole"] = bool(head and head[0] >= 0 and head[1] >= 0 and head[2] <= w and head[3] <= h)
        if it.get("person"):
            if not main:
                r["reasons"].append("no face found")
            else:
                if r["others"]:
                    r["reasons"].append(f"{r['others'] + 1} main faces (want exactly one)")
                if not (fh_min <= r["face_h"] <= fh_max):
                    r["reasons"].append(f"face height {r['face_h'] * 100:.0f} % of the picture (want {fh_min * 100:.0f}-{fh_max * 100:.0f} %)")
                if not r["head_whole"]:
                    r["reasons"].append("head cut by the picture edge")
        fit = it.get("fit")
        if fit in aspects:
            a = float(aspects[fit])
            r["fit_aspect"] = a
            r["fit_score"] = round(min(a, w / h) / max(a, w / h), 3)
            r["crop"] = face_crop(head, w, h, a, headroom) if head else None
        res[f] = r
    return {"results": res}


def cutout(req):
    try:
        from rembg import new_session, remove
        from PIL import Image
    except Exception as e:
        fail(f"cut-outs need rembg + pillow in video-engine/python/.venv (~/.local/bin/uv pip install --python video-engine/python/.venv/bin/python -r video-engine/python/requirements-vision.txt): {e}")
    sess = new_session(req.get("model", "u2netp"))
    model = req["face_model"]
    res = {}
    for it in req.get("items", []):
        f, out = it["file"], it["out"]
        img = load(f)
        if img is None:
            res[f] = {"ok": False, "reason": "cannot read picture file"}
            continue
        im = Image.fromarray(img[..., ::-1])
        cut = remove(im, session=sess)
        a = np.array(cut)[..., 3].astype(np.float32) / 255.0
        h, w = a.shape
        fg = float((a > 0.5).mean())
        fc = faces(img, model, 0.75)
        fa = None
        if fc:
            x0, y0, x1, y1 = int(fc[0][0] * w), int(fc[0][1] * h), int(fc[0][2] * w), int(fc[0][3] * h)
            fa = float(a[y0:y1, x0:x1].mean()) if x1 > x0 and y1 > y0 else None
        ok = 0.05 <= fg <= 0.85 and (fa is None or fa >= 0.8) and bool(fc)
        reason = "" if ok else ("no face" if not fc else f"foreground {fg * 100:.0f} %, face {0 if fa is None else fa * 100:.0f} % opaque")
        # trim to the subject so the page can place it by its real box
        ys, xs = np.where(a > 0.5)
        box = [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1] if len(xs) else [0, 0, w, h]
        cut.crop(box).save(out)
        bw, bh = box[2] - box[0], box[3] - box[1]
        main_h = (fc[0][3] - fc[0][1]) if fc else 0
        # every face at least half the main face's height, in the trimmed cut-out's own 0..1 coordinates
        faces_in_cut = [[(b[0] * w - box[0]) / bw, (b[1] * h - box[1]) / bh, (b[2] * w - box[0]) / bw, (b[3] * h - box[1]) / bh]
                        for b in fc if (b[3] - b[1]) >= 0.5 * main_h]
        res[f] = {"ok": ok, "out": out, "fg": round(fg, 3), "face_alpha": None if fa is None else round(fa, 3), "reason": reason,
                  "w": bw, "h": bh, "faces": faces_in_cut}
    return {"results": res}


def main():
    req = json.load(sys.stdin)
    model = req.get("face_model")
    if not model or not os.path.exists(model):
        fail(f"face model missing: {model} (face_detection_yunet_2023mar.onnx from github.com/opencv/opencv_zoo into video-engine/python/models/)")
    cmd = req.get("cmd")
    if cmd == "score":
        out = score(req)
    elif cmd == "cutout":
        out = cutout(req)
    else:
        fail(f"unknown cmd {cmd!r}")
    json.dump(out, sys.stdout)


if __name__ == "__main__":
    main()
