#!/usr/bin/env python3
"""Pip's kids videos: real photos, cut-outs, icons and real sounds for every item (docs/PLAN_KIDS_VIDEOS.md §5).

usage: kids_pics.py <job.json>
job = {"out": "<work dir>", "items": [{"key": "cow", "query": "cow", "icon": "Cow", "sound": "moo",
        "sound_file": "File:Cow.ogg"}], "config": {...config/kids.json "pictures"}}

Writes <out>/images/<key>-1.png, <key>-2.png (cut-out on transparent ground with a 12 px white sticker border),
<out>/images/<key>-icon.png (Fluent Emoji 3D), <out>/sounds/<key>.wav (-16 LUFS) and <out>/pictures.json
(scores, sizes, subject share, licence, author, source page for every kept file).

Open licences only (CC0, PDM, CC BY, CC BY-SA, Pixabay/Pexels licence). Sources: Wikimedia Commons, Openverse;
Pixabay / Pexels only when PIXABAY_KEY / PEXELS_KEY are set. Free, no GPU: rembg u2netp on the CPU.
Time limits: slot_timeout_s per item, total_timeout_s overall; past them a WARN line and the run goes on.
Run with the vision venv (python/.venv/bin/python): it has rembg, cv2, numpy, PIL.
"""
import io
import json
import os
import re
import socket
import subprocess
import sys
import time
import urllib.parse
import urllib.request

socket.setdefaulttimeout(20)
UA = "video-maker/1.0 (open-licence picture fetcher)"
T0 = time.time()


def warn(msg):
    print("WARN " + msg, file=sys.stderr, flush=True)


def get(url, binary=False, tries=3):
    for k in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
            with urllib.request.urlopen(req, timeout=20) as r:
                data = r.read()
            return data if binary else json.loads(data.decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code == 429 and k < tries - 1:
                time.sleep([5, 15, 30][k])
                continue
            raise
    return None


OPEN = re.compile(r"^(cc0|cc[- ]?zero|pdm|public domain|pd|cc[- ]by(?:[- ]sa)?(?:[- ][\d.]+)?)", re.I)


def lic_ok(name):
    n = (name or "").strip().lower().replace("_", " ")
    if "nc" in n.split("-") or " nc" in n or "nd" in n.split("-") or " nd" in n:
        return False
    return bool(OPEN.match(n)) or n.startswith("cc by") or n in ("pixabay", "pexels")


def strip_html(s):
    return re.sub(r"<[^>]+>", "", s or "").strip()


def commons(query, n):
    q = urllib.parse.urlencode({
        "action": "query", "format": "json", "generator": "search", "gsrnamespace": 6, "gsrlimit": n,
        "gsrsearch": f"{query} filetype:bitmap", "prop": "imageinfo", "iiprop": "url|size|extmetadata|mime",
        "iiurlwidth": 1600,
    })
    j = get("https://commons.wikimedia.org/w/api.php?" + q) or {}
    out = []
    for p in (j.get("query", {}).get("pages", {}) or {}).values():
        ii = (p.get("imageinfo") or [{}])[0]
        md = ii.get("extmetadata", {})
        lic = (md.get("LicenseShortName", {}) or {}).get("value", "")
        if not lic_ok(lic) or ii.get("mime") not in ("image/jpeg", "image/png"):
            continue
        out.append({
            "source": "commons", "title": p.get("title", ""), "url": ii.get("thumburl") or ii.get("url"),
            "w": ii.get("width", 0), "h": ii.get("height", 0), "licence": lic,
            "author": strip_html((md.get("Artist", {}) or {}).get("value", ""))[:120],
            "page": ii.get("descriptionurl", ""),
        })
    return out


def openverse(query, n):
    q = urllib.parse.urlencode({"q": query, "page_size": n, "license": "cc0,pdm,by,by-sa", "mature": "false"})
    j = get("https://api.openverse.org/v1/images/?" + q) or {}
    out = []
    for r in j.get("results", []):
        lic = (r.get("license") or "") + (" " + r.get("license_version") if r.get("license_version") else "")
        lic = "CC " + lic.upper() if r.get("license") not in ("cc0", "pdm") else r.get("license").upper()
        out.append({"source": "openverse", "title": r.get("title", ""), "url": r.get("url"), "w": r.get("width") or 0,
                    "h": r.get("height") or 0, "licence": lic, "author": r.get("creator") or "", "page": r.get("foreign_landing_url") or ""})
    return out


def pixabay(query, n):
    key = os.environ.get("PIXABAY_KEY")
    if not key:
        return []
    q = urllib.parse.urlencode({"key": key, "q": query, "image_type": "photo", "per_page": max(3, n), "safesearch": "true"})
    j = get("https://pixabay.com/api/?" + q) or {}
    return [{"source": "pixabay", "title": h.get("tags", ""), "url": h.get("largeImageURL"), "w": h.get("imageWidth", 0), "h": h.get("imageHeight", 0),
             "licence": "Pixabay", "author": h.get("user", ""), "page": h.get("pageURL", "")} for h in j.get("hits", [])]


def score(img_bytes, cv2, np):
    arr = np.frombuffer(img_bytes, np.uint8)
    im = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if im is None:
        return None
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    small = cv2.resize(g, (512, int(512 * g.shape[0] / g.shape[1])))
    sharp = cv2.Laplacian(small, cv2.CV_64F).var()
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
    bright = float(hsv[..., 2].mean()) / 255
    sat = float(hsv[..., 1].mean()) / 255
    s = min(1, sharp / 400) * 0.5 + (1 - abs(bright - 0.55) * 2) * 0.3 + min(1, sat / 0.45) * 0.2
    return {"sharp": round(sharp, 1), "bright": round(bright, 2), "sat": round(sat, 2), "score": round(s, 3), "w": im.shape[1], "h": im.shape[0]}


def cutout(img_bytes, session, border, Image, np, share_rng):
    """rembg u2netp → crop to the subject → 12 px white sticker border. Returns (PNG bytes, subject share, edge-cut)."""
    from rembg import remove
    src = Image.open(io.BytesIO(img_bytes)).convert("RGB")
    src.thumbnail((1400, 1400))
    rgba = remove(src, session=session)
    a = np.array(rgba)[..., 3]
    mask = a > 128
    share = float(mask.mean())
    if share < 0.02:
        return None, share, True
    ys, xs = np.where(mask)
    H, W = mask.shape
    edge = int(xs.min() <= 1) + int(xs.max() >= W - 2) + int(ys.min() <= 1) + int(ys.max() >= H - 2)
    crop = rgba.crop((max(0, xs.min() - 4), max(0, ys.min() - 4), min(W, xs.max() + 5), min(H, ys.max() + 5)))
    # sticker border: dilate the alpha by `border` px, paint it white under the subject
    import cv2
    al = np.array(crop)[..., 3]
    pad = border + 6
    al = np.pad(al, pad)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * border + 1, 2 * border + 1))
    grown = cv2.dilate((al > 128).astype(np.uint8) * 255, k)
    grown = cv2.GaussianBlur(grown, (3, 3), 0)
    canvas = Image.new("RGBA", (al.shape[1], al.shape[0]), (255, 255, 255, 0))
    white = Image.new("RGBA", canvas.size, (255, 255, 255, 255))
    canvas.paste(white, (0, 0), Image.fromarray(grown))
    canvas.alpha_composite(crop, (pad, pad))
    buf = io.BytesIO()
    canvas.save(buf, "PNG", optimize=True)
    return buf.getvalue(), share, edge >= 2


def fluent_icon(name, dest):
    folder = urllib.parse.quote(name)
    file = name.lower().replace(" ", "_").replace("-", "_") + "_3d.png"
    url = f"https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/{folder}/3D/{file}"
    data = get(url, binary=True)
    with open(dest, "wb") as f:
        f.write(data)
    return {"url": url, "licence": "MIT", "author": "Microsoft Fluent Emoji", "page": "https://github.com/microsoft/fluentui-emoji"}


def commons_sound(item, sound_file, dest):
    """a real recording from Commons (CC0/BY/PD), cut to 3 s and levelled to -16 LUFS"""
    titles = [sound_file] if sound_file else []
    if not titles:
        q = urllib.parse.urlencode({"action": "query", "format": "json", "list": "search", "srnamespace": 6, "srlimit": 8,
                                    "srsearch": f"{item} filetype:audio"})
        j = get("https://commons.wikimedia.org/w/api.php?" + q) or {}
        titles = [r["title"] for r in j.get("query", {}).get("search", [])]
    for t in titles:
        q = urllib.parse.urlencode({"action": "query", "format": "json", "titles": t, "prop": "imageinfo", "iiprop": "url|extmetadata|mime"})
        j = get("https://commons.wikimedia.org/w/api.php?" + q) or {}
        for p in j.get("query", {}).get("pages", {}).values():
            ii = (p.get("imageinfo") or [{}])[0]
            md = ii.get("extmetadata", {})
            lic = (md.get("LicenseShortName", {}) or {}).get("value", "")
            if not lic_ok(lic) or not ii.get("url"):
                continue
            raw = dest + ".src"
            with open(raw, "wb") as f:
                f.write(get(ii["url"], binary=True))
            r = subprocess.run(["nice", "-n", "10", "ffmpeg", "-y", "-v", "error", "-i", raw, "-t", "3", "-af",
                                "silenceremove=start_periods=1:start_threshold=-45dB,loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=out:st=2.6:d=0.4",
                                "-ar", "48000", "-ac", "2", dest], capture_output=True, text=True)
            if os.path.exists(raw):
                os.remove(raw)
            if r.returncode != 0 or not os.path.exists(dest):
                continue
            d = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", dest], capture_output=True, text=True)
            return {"file": os.path.relpath(dest, os.path.dirname(os.path.dirname(dest))), "seconds": round(float(d.stdout.strip() or 1.5), 2),
                    "title": t, "licence": lic, "author": strip_html((md.get("Artist", {}) or {}).get("value", ""))[:120],
                    "page": ii.get("descriptionurl", "")}
    return None


def main():
    job = json.load(open(sys.argv[1]))
    cfg = job.get("config", {})
    out = job["out"]
    os.makedirs(os.path.join(out, "images"), exist_ok=True)
    os.makedirs(os.path.join(out, "sounds"), exist_ok=True)
    slot_s = cfg.get("slot_timeout_s", 75)
    total_s = cfg.get("total_timeout_s", 600)
    n = cfg.get("candidates", 15)
    keep = cfg.get("keep", 2)
    min_long = cfg.get("min_long_px", 1200)
    share_rng = cfg.get("subject_share", [0.25, 0.7])
    border = cfg.get("sticker_border_px", 12)
    import numpy as np
    import cv2
    from PIL import Image
    session = None
    try:
        from rembg import new_session
        session = new_session("u2netp")
    except Exception as e:
        warn(f"cut-outs off: rembg u2netp could not start ({str(e)[:80]}); photos stay framed")
    res_file = os.path.join(out, "pictures.json")
    res = json.load(open(res_file)) if os.path.exists(res_file) else {"items": {}}
    for it in job["items"]:
        key = it["key"]
        if time.time() - T0 > total_s:
            warn(f"picture {key}: the picture step stopped after {total_s} s; the rest are skipped")
            break
        t_item = time.time()
        rec = res["items"].get(key) or {}
        rec.setdefault("pictures", [])
        have = [p for p in rec["pictures"] if os.path.exists(os.path.join(out, "images", p["slot"] + ".png")) or os.path.exists(os.path.join(out, "images", p["slot"] + ".jpg"))]
        rec["pictures"] = have
        if len(have) < keep:
            cands = []
            for fn in (commons, openverse, pixabay):
                if time.time() - t_item > slot_s:
                    break
                try:
                    cands += fn(it.get("query") or key, n)
                except Exception as e:
                    warn(f"picture {key}: {fn.__name__} search failed ({str(e)[:60]})")
            cands = [c for c in cands if c.get("url") and max(c["w"], c["h"]) >= min_long]
            scored = []
            for c in cands[: n + 5]:
                if time.time() - t_item > slot_s:
                    warn(f"picture {key}: stopped after {slot_s} s with {len(scored)} scored")
                    break
                try:
                    data = get(c["url"], binary=True)
                    time.sleep(1 if c["source"] == "commons" else 0.2)
                    sc = score(data, cv2, np)
                    if sc:
                        scored.append((sc["score"], c, sc, data))
                except Exception as e:
                    warn(f"picture {key}: download failed ({str(e)[:60]})")
                if len(scored) >= 6:
                    break
            scored.sort(key=lambda x: -x[0])
            for s, c, sc, data in scored:
                if len(have) >= keep:
                    break
                slot = f"{key}-{len(have) + 1}"
                entry = {"slot": slot, **{k: c[k] for k in ("source", "title", "licence", "author", "page")}, **sc}
                png = None
                if session is not None:
                    try:
                        png, share, cut = cutout(data, session, border, Image, np, share_rng)
                        entry["subject_share"] = round(share, 3)
                        entry["edge_cut"] = cut
                        if not (share_rng[0] <= share <= share_rng[1]) or cut:
                            png = None  # bad cut-out: subject too small/large or cut by the edge → next photo
                    except Exception as e:
                        warn(f"picture {key}: cut-out failed ({str(e)[:60]})")
                if png:
                    with open(os.path.join(out, "images", slot + ".png"), "wb") as f:
                        f.write(png)
                    entry["cutout"] = True
                elif session is None:
                    with open(os.path.join(out, "images", slot + ".jpg"), "wb") as f:
                        f.write(data)
                    entry["cutout"] = False
                else:
                    continue
                have.append(entry)
            if len(have) < keep:
                warn(f"picture {key}: {len(have)} of {keep} good pictures (subject share {share_rng}, not cut by the edge)")
        rec["pictures"] = have
        if it.get("icon") and not rec.get("icon"):
            try:
                rec["icon"] = {"slot": f"{key}-icon", **fluent_icon(it["icon"], os.path.join(out, "images", f"{key}-icon.png"))}
            except Exception as e:
                warn(f"picture {key}: Fluent icon '{it['icon']}' not found ({str(e)[:50]})")
        if it.get("sound") and not (rec.get("sound") and os.path.exists(os.path.join(out, rec["sound"]["file"]))):
            try:
                snd = commons_sound(key, it.get("sound_file"), os.path.join(out, "sounds", f"{key}.wav"))
                if snd:
                    rec["sound"] = snd
                else:
                    warn(f"sound {key}: no open-licence recording found; the clue falls back to Pip's voice")
            except Exception as e:
                warn(f"sound {key}: {str(e)[:60]}")
        rec["seconds"] = round(time.time() - t_item, 1)
        res["items"][key] = rec
        with open(res_file, "w") as f:
            json.dump(res, f, indent=1)
        print(f"{key}: {len(rec['pictures'])} picture(s), icon {'yes' if rec.get('icon') else 'no'}, sound {'yes' if rec.get('sound') else 'no'} ({rec['seconds']} s)", flush=True)
    print(json.dumps({"ok": True, "seconds": round(time.time() - T0, 1)}))


if __name__ == "__main__":
    main()
