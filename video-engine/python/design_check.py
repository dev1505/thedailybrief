#!/usr/bin/env python3
"""Pixel measurements for `video-maker design-check` (src/designcheck.ts). CPU only, OpenCV + numpy.

stdin JSON:
  {"face_model": path, "face_score": 0.75, "face_min_px": 24, "bg_percentile": 10, "jpeg_dir": path|null,
   "files": [path, ...],                       # picture files: faces (normalised boxes) per file
   "stills": [{"name", "shot", "notext", "texts": [[l,t,r,b], ...],
               "pictures": [{"file", "rect": [l,t,r,b], "vis": [l,t,r,b]}, ...]}]}
stdout JSON:
  {"faces": {file: [[x0,y0,x1,y1,score] normalised]}, "stills": [{"name", "brightness",
    "texts": [{"ratio", "text_lum", "bg_lum", "text_px"} | {"error"}], "pictures": [{"lapvar", "ref_lapvar", "ratio"} | {"error"}]}]}

Methods (documented in docs/FIX_PLAN_PROGRESS.md):
  brightness  mean of the greyscale frame / 255
  contrast    text colour = median colour of the pixels that change most when only the text is hidden (the glyphs as
              drawn, gradients and opacity included); background = the same box in the text-hidden frame. The ratio
              uses the WCAG relative luminance and the background percentile nearest to the text (10th if the text is
              darker than the median background, 90th if lighter), so a busy picture cannot average its way to a pass.
  visible     share of the picture's 4x4 tiles where the frame (text hidden) correlates >= 0.5 with the file
              scaled to the same place and size (panels or another scene on top drop their tiles)
  sharpness   (Laplacian variance / grey variance) of the frame divided by the same for the file, over the visible
              tiles: 1.0 = as sharp as the file. Dividing by the grey variance keeps a darkened or faded copy from
              counting as blurred (brightness and contrast have their own checks).
  faces       YuNet (OpenCV zoo, CPU) on the picture file itself, so a face under a text panel is still found.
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
    fail(f"design_check.py needs opencv-python-headless and numpy in video-engine/python/.venv "
         f"(~/.local/bin/uv pip install --python video-engine/python/.venv/bin/python -r video-engine/python/requirements-vision.txt): {e}")


def srgb_lum(rgb):
    c = np.asarray(rgb, dtype=np.float64) / 255.0
    c = np.where(c <= 0.03928, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]


def ratio(a, b):
    hi, lo = max(a, b), min(a, b)
    return (hi + 0.05) / (lo + 0.05)


def clip_box(b, w, h):
    l, t, r, bt = [int(round(v)) for v in b]
    return max(0, l), max(0, t), min(w, r), min(h, bt)


_detector = None


def faces_in(path, model, score_min, min_px):
    global _detector
    img = cv2.imread(path, cv2.IMREAD_COLOR)
    if img is None:
        return None
    h, w = img.shape[:2]
    s = min(1.0, 1024.0 / max(h, w))
    small = cv2.resize(img, (max(1, int(w * s)), max(1, int(h * s)))) if s < 1 else img
    sh, sw = small.shape[:2]
    if _detector is None:
        _detector = cv2.FaceDetectorYN.create(model, "", (sw, sh), score_min, 0.3, 5000)
    _detector.setInputSize((sw, sh))
    _detector.setScoreThreshold(score_min)
    _, found = _detector.detect(small)
    out = []
    if found is not None:
        for f in found:
            x, y, fw, fh, sc = float(f[0]), float(f[1]), float(f[2]), float(f[3]), float(f[-1])
            if min(fw, fh) / s < min_px:
                continue
            out.append([max(0.0, x / sw), max(0.0, y / sh), min(1.0, (x + fw) / sw), min(1.0, (y + fh) / sh), round(sc, 3)])
    return out


def lapvar(gray):
    if gray.size < 64:
        return None
    return float(cv2.Laplacian(gray, cv2.CV_64F).var())


def main():
    req = json.load(sys.stdin)
    model = req.get("face_model")
    if not model or not os.path.exists(model):
        fail(f"face model missing: {model} (download face_detection_yunet_2023mar.onnx from github.com/opencv/opencv_zoo into video-engine/python/models/)")
    score_min = float(req.get("face_score", 0.75))
    min_px = float(req.get("face_min_px", 24))
    pct = float(req.get("bg_percentile", 10))
    jpeg_dir = req.get("jpeg_dir")

    faces = {}
    for f in req.get("files", []):
        if f in faces:
            continue
        r = faces_in(f, model, score_min, min_px)
        faces[f] = r if r is not None else {"error": "cannot read picture file"}

    file_cache = {}
    out_stills = []
    for st in req.get("stills", []):
        shot = cv2.imread(st["shot"], cv2.IMREAD_COLOR)
        notext = cv2.imread(st["notext"], cv2.IMREAD_COLOR)
        if shot is None or notext is None:
            out_stills.append({"name": st["name"], "error": "cannot read screenshots"})
            continue
        h, w = shot.shape[:2]
        gray = cv2.cvtColor(shot, cv2.COLOR_BGR2GRAY)
        res = {"name": st["name"], "brightness": round(float(gray.mean()) / 255.0, 4), "texts": [], "pictures": []}
        shot_rgb = shot[..., ::-1]
        notext_rgb = notext[..., ::-1]
        diff = np.abs(shot.astype(np.int16) - notext.astype(np.int16)).max(axis=2)
        for box in st.get("texts", []):
            l, t, r, b = clip_box(box, w, h)
            if r - l < 2 or b - t < 2:
                res["texts"].append({"error": "box outside the frame"})
                continue
            d = diff[t:b, l:r]
            mask = d > 40
            n = int(mask.sum())
            if n < 12:
                res["texts"].append({"error": "no text pixels found (text hidden, faded or the same colour as the background)", "text_px": n})
                continue
            strong = d >= np.percentile(d[mask], 70)
            sel = mask & strong
            tc = np.median(shot_rgb[t:b, l:r][sel].reshape(-1, 3), axis=0)
            tl = float(srgb_lum(tc))
            bgl = srgb_lum(notext_rgb[t:b, l:r].reshape(-1, 3).astype(np.float64))
            med = float(np.median(bgl))
            near = float(np.percentile(bgl, 100 - pct) if tl > med else np.percentile(bgl, pct))
            res["texts"].append({"ratio": round(ratio(tl, near), 2), "ratio_median": round(ratio(tl, med), 2), "text_lum": round(tl, 4), "bg_lum": round(near, 4), "text_px": n,
                                 "text_rgb": [int(x) for x in tc]})
        ngray = cv2.cvtColor(notext, cv2.COLOR_BGR2GRAY)
        for p in st.get("pictures", []):
            l, t, r, b = clip_box(p["vis"], w, h)
            # inset 4% so frame borders around the picture do not count as detail
            iw, ih = r - l, b - t
            l2, t2, r2, b2 = l + int(iw * 0.04), t + int(ih * 0.04), r - int(iw * 0.04), b - int(ih * 0.04)
            if r2 - l2 < 16 or b2 - t2 < 16:
                res["pictures"].append({"error": "too small to measure"})
                continue
            lv = lapvar(ngray[t2:b2, l2:r2])
            src = file_cache.get(p["file"])
            if src is None:
                src = cv2.imread(p["file"], cv2.IMREAD_GRAYSCALE)
                file_cache[p["file"]] = src if src is not None else False
            if src is None or src is False:
                res["pictures"].append({"lapvar": lv, "error": "cannot read picture file"})
                continue
            pl, pt, pr, pb = p["rect"]
            pw, ph = max(1, int(round(pr - pl))), max(1, int(round(pb - pt)))
            if pw * ph > 40e6:
                res["pictures"].append({"lapvar": lv, "error": "shown rect too large"})
                continue
            ref = cv2.resize(src, (pw, ph), interpolation=cv2.INTER_AREA if pw < src.shape[1] else cv2.INTER_CUBIC)
            ox, oy = int(round(l2 - pl)), int(round(t2 - pt))
            crop = ref[max(0, oy):max(0, oy) + (b2 - t2), max(0, ox):max(0, ox) + (r2 - l2)]
            shown_px = ngray[t2:b2, l2:r2]
            if crop.shape != shown_px.shape or crop.size < 256:
                res["pictures"].append({"lapvar": lv, "error": "picture runs outside its file area"})
                continue
            # Is the picture really what the frame shows, and how sharp is it there? The region is cut into a 4x4
            # grid; a tile counts as showing the picture when the frame (text hidden) correlates with the file at
            # the same place (normalised correlation >= 0.5). Panels or another scene on top leave their tiles out.
            # Sharpness = Laplacian variance of the frame / of the file, over the tiles that show the picture.
            ys = np.linspace(0, shown_px.shape[0], 5).astype(int)
            xs = np.linspace(0, shown_px.shape[1], 5).astype(int)
            n_tiles = n_vis = 0
            lap_s = lap_r = var_s = var_r = 0.0
            for yi in range(4):
                for xi in range(4):
                    a = shown_px[ys[yi]:ys[yi + 1], xs[xi]:xs[xi + 1]].astype(np.float32)
                    c2 = crop[ys[yi]:ys[yi + 1], xs[xi]:xs[xi + 1]].astype(np.float32)
                    if a.size < 64 or float(c2.std()) < 4.0:
                        continue  # a flat part of the file says nothing
                    n_tiles += 1
                    a0, c0 = a - a.mean(), c2 - c2.mean()
                    den = float(np.sqrt((a0 * a0).sum() * (c0 * c0).sum()))
                    if den > 0 and float((a0 * c0).sum()) / den >= 0.5:
                        n_vis += 1
                        lap_s += float(cv2.Laplacian(a, cv2.CV_32F).var())
                        lap_r += float(cv2.Laplacian(c2, cv2.CV_32F).var())
                        var_s += float(a.var())
                        var_r += float(c2.var())
            rv = lapvar(crop)
            res["pictures"].append({"lapvar": round(lv, 1) if lv is not None else None, "ref_lapvar": round(rv, 1) if rv is not None else None,
                                    "visible": round(n_vis / n_tiles, 3) if n_tiles else None,
                                    "ratio": round((lap_s / var_s) / (lap_r / var_r), 3) if n_vis and lap_r > 0 and var_s > 0 and var_r > 0 else None})
        if jpeg_dir:
            cv2.imwrite(os.path.join(jpeg_dir, st["name"] + ".jpg"), shot, [cv2.IMWRITE_JPEG_QUALITY, 88])
        out_stills.append(res)
    json.dump({"faces": faces, "stills": out_stills}, sys.stdout)


if __name__ == "__main__":
    main()
