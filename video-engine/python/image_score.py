#!/usr/bin/env python3
"""Picture scoring and cut-outs for the news plan (§8.5 image scoring, §11.2 thumbnail cut-outs). CPU only, no AI.

stdin JSON:
  {"cmd": "score", "face_model": path, "face_score": 0.75, "gates": {...images gates...},
   "files": [{"file": path, "person": bool, "fit": "poster"|"billboard"|null}]}
  -> {"results": {file: {w, h, long, faces: [[x0,y0,x1,y1,score] normalised], main_face, face_h, others, head_whole,
                         lapvar, gray, aspect, fit_aspect, fit_score, crop: [x0,y0,x1,y1] px | null, reasons: [..]}}}

  {"cmd": "cutout", "face_model": path, "items": [{"file": path, "out": png path}], "model": "u2netp"}
  -> {"results": {file: {ok, out, fg, face_alpha, fuzzy, reason, w, h, bottom, faces, bands}}}  (cached next to out)

  {"cmd": "thumbstats", "face_model": path, "files": [path]}
  -> {"results": {file: {sat, vivid, spread}}}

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
  cut-out    rembg (isnet-general-use, else u2netp) on CPU, cached per file; specks dropped, holes filled, soft edge; ok when the foreground is 5-85 % of the picture and the main face box is >= 80 %
             opaque, the outline is clean (<= 25 % half-transparent pixels) and the mask does not hug the top / sides
             (a cut-out that loses the face is useless: the caller falls back to a rounded frame).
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


def _clean_alpha(a):
    """drop specks and holes, then a soft 1.5 px edge: keeps the largest blobs (>= 3 % of the biggest), fills holes"""
    m = (a > 0.5).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
    if n > 2:
        big = st[1:, cv2.CC_STAT_AREA].max()
        keep = np.zeros(n, np.uint8)
        keep[1:] = (st[1:, cv2.CC_STAT_AREA] >= 0.03 * big).astype(np.uint8)
        m = keep[lab]
    inv = (1 - m).astype(np.uint8)
    n2, lab2, st2, _ = cv2.connectedComponentsWithStats(inv, 4)
    h, w = m.shape
    for k in range(1, n2):
        x, y, bw, bh, ar = st2[k]
        if x > 0 and y > 0 and x + bw < w and y + bh < h and ar < 0.002 * h * w:
            m[lab2 == k] = 1
    k = max(1, int(round(max(h, w) / 900)))
    m = cv2.erode(m, np.ones((2 * k + 1, 2 * k + 1), np.uint8))
    soft = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 0.9 * k)
    return np.clip(soft, 0, 1)


def cutout(req):
    try:
        from rembg import new_session, remove
        from PIL import Image
    except Exception as e:
        fail(f"cut-outs need rembg + pillow in video-engine/python/.venv (~/.local/bin/uv pip install --python video-engine/python/.venv/bin/python -r video-engine/python/requirements-vision.txt): {e}")
    name = req.get("model", "u2netp")
    sess = None
    model = req["face_model"]
    res = {}
    for it in req.get("items", []):
        f, out = it["file"], it["out"]
        # cache: the same file (size + mtime) cut with the same model gives the same result
        meta = out + ".json"
        sig = f"{name}|{os.path.getsize(f) if os.path.exists(f) else 0}|{int(os.path.getmtime(f)) if os.path.exists(f) else 0}|v9"
        if os.path.exists(meta) and os.path.exists(out):
            try:
                old = json.load(open(meta))
                if old.get("sig") == sig:
                    res[f] = old["res"]
                    continue
            except Exception:
                pass
        img = load(f)
        if img is None:
            res[f] = {"ok": False, "reason": "cannot read picture file"}
            continue
        if sess is None:
            sess = new_session(name)
        im = Image.fromarray(img[..., ::-1])
        raw = np.array(remove(im, session=sess, only_mask=True)).astype(np.float32) / 255.0
        h, w = raw.shape
        # edge sanity: a clean mask is mostly 0 or 1; a share of half-transparent pixels next to the foreground means
        # a fuzzy, uncertain outline (hair against a busy crowd, two people merged)
        fg = float((raw > 0.5).mean())
        fuzzy = float(((raw > 0.15) & (raw < 0.85)).mean()) / max(fg, 1e-6)
        a = _clean_alpha(raw)
        fc = faces(img, model, 0.75)
        fa = None
        if fc and not any((b[3] - b[1]) >= 0.7 * (fc[0][3] - fc[0][1]) for b in fc[1:]):
            # one person (no second face 70 % as big): whatever the mask kept further than 2.3 face heights left / right of the face (a second
            # person, a chair, a crowd) is not them; faded out over half a face height
            fh = (fc[0][3] - fc[0][1]) * h
            cx = (fc[0][0] + fc[0][2]) / 2 * w
            xs_ = np.arange(w, dtype=np.float32)
            keep = np.clip(1 - (np.abs(xs_ - cx) - 2.3 * fh) / (0.5 * fh), 0, 1)
            a = a * keep[None, :]
            # at head height only the head belongs to them: whatever sits beside it (a fan's face, a guard's cap)
            # further than half a face width from the face is someone else
            # below the chin the allowed width widens like shoulders do (a head-and-shoulders outline), so someone
            # standing just behind a shoulder is cut away too
            fx0, fx1 = fc[0][0] * w, fc[0][2] * w
            fw = fx1 - fx0
            fcx = (fx0 + fx1) / 2
            chin = fc[0][3] * h + 0.1 * fh
            ys_ = np.arange(h, dtype=np.float32)
            t = np.clip((ys_ - chin) / (0.9 * fh), 0, 1)
            half = fw * 1.0 + t * max(0.0, 2.3 * fh - fw * 1.0)
            allow = np.abs(xs_[None, :] - fcx) <= half[:, None]
            a = a * allow
        islands = 0
        if fc:
            # keep only the blob that holds the face (another person's arm, a chair, a crowd fragment is dropped)
            m = (a > 0.5).astype(np.uint8)
            n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
            fx0, fy0, fx1, fy1 = int(fc[0][0] * w), int(fc[0][1] * h), int(fc[0][2] * w), int(fc[0][3] * h)
            sub = lab[max(0, fy0):max(fy0 + 1, fy1), max(0, fx0):max(fx0 + 1, fx1)]
            ids, cnt = np.unique(sub[sub > 0], return_counts=True)
            if len(ids):
                keep_id = int(ids[np.argmax(cnt)])
                a = a * (lab == keep_id)
            # what is left besides the person: blobs over 0.2 % of the picture (should be none)
            n2, _, st2, _ = cv2.connectedComponentsWithStats((a > 0.5).astype(np.uint8), 8)
            islands = int(sum(1 for k in range(1, n2) if st2[k, cv2.CC_STAT_AREA] >= 0.002 * h * w)) - 1
            islands = max(0, islands)
        if fc:
            x0, y0, x1, y1 = int(fc[0][0] * w), int(fc[0][1] * h), int(fc[0][2] * w), int(fc[0][3] * h)
            fa = float(a[y0:y1, x0:x1].mean()) if x1 > x0 and y1 > y0 else None
        # the subject may run off the bottom edge (a bust) but a mask touching the top or both sides along much of
        # their length kept the background
        edge_top = float((a[0, :] > 0.5).mean())
        edge_lr = float(((a[:, 0] > 0.5).mean() + (a[:, -1] > 0.5).mean()) / 2)
        ok = 0.05 <= fg <= 0.85 and (fa is None or fa >= 0.8) and bool(fc) and fuzzy <= 0.25 and edge_top <= 0.35 and edge_lr <= 0.6 and islands == 0
        reason = "" if ok else ("no face" if not fc else f"foreground {fg * 100:.0f} %, face {0 if fa is None else fa * 100:.0f} % opaque, fuzzy edge {fuzzy * 100:.0f} %, top edge {edge_top * 100:.0f} %, sides {edge_lr * 100:.0f} %")
        rgba = np.dstack([img[..., ::-1], (a * 255).astype(np.uint8)])
        cut = Image.fromarray(rgba, "RGBA")
        # trim to the subject so the page can place it by its real box
        ys, xs = np.where(a > 0.5)
        box = [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1] if len(xs) else [0, 0, w, h]
        cut.crop(box).save(out)
        bw, bh = box[2] - box[0], box[3] - box[1]
        main_h = (fc[0][3] - fc[0][1]) if fc else 0
        # every face at least half the main face's height, in the trimmed cut-out's own 0..1 coordinates
        faces_in_cut = [[(b[0] * w - box[0]) / bw, (b[1] * h - box[1]) / bh, (b[2] * w - box[0]) / bw, (b[3] * h - box[1]) / bh]
                        for b in fc if (b[3] - b[1]) >= 0.5 * main_h]
        # the subject's left/right edge in 64 horizontal bands (0..1 of the trimmed cut-out; null = empty band), so the
        # page knows the person's real outline at any scale and crop
        sub = a[box[1]:box[3], box[0]:box[2]] > 0.5
        bands = []
        for k in range(64):
            r0, r1 = int(k * bh / 64), max(int((k + 1) * bh / 64), int(k * bh / 64) + 1)
            cols = np.where(sub[r0:r1].any(axis=0))[0]
            bands.append([round(float(cols.min()) / bw, 4), round(float(cols.max() + 1) / bw, 4)] if len(cols) else None)
        r = {"ok": ok, "out": out, "fg": round(fg, 3), "face_alpha": None if fa is None else round(fa, 3), "fuzzy": round(fuzzy, 3), "reason": reason,
             "w": bw, "h": bh, "bottom": box[3] >= h - 2, "top_touch": round(edge_top, 3), "islands": islands, "faces": faces_in_cut, "bands": bands, "model": name}
        res[f] = r
        json.dump({"sig": sig, "res": r}, open(meta, "w"))
    return {"results": res}


def thumbstats(req):
    """colour punch of a finished thumbnail: mean HSV saturation, share of strongly saturated pixels, luminance spread"""
    res = {}
    for f in req.get("files", []):
        img = load(f)
        if img is None:
            res[f] = {"error": "cannot read"}
            continue
        hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(np.float32) / 255.0
        g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255.0
        res[f] = {"sat": round(float(hsv[..., 1].mean()), 3), "vivid": round(float(((hsv[..., 1] > 0.5) & (hsv[..., 2] > 0.35)).mean()), 3),
                  "spread": round(float(np.percentile(g, 95) - np.percentile(g, 5)), 3)}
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
    elif cmd == "thumbstats":
        out = thumbstats(req)
    else:
        fail(f"unknown cmd {cmd!r}")
    json.dump(out, sys.stdout)


if __name__ == "__main__":
    main()
