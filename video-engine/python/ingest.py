#!/usr/bin/env python3
"""Free ingestion helpers. Every result is validated with Pydantic before it is returned.

  news    ddgs.news (last day, then last week) + full article text (ddgs.extract, trafilatura fallback)
  images  openly licensed pictures only (Openverse: CC0 / Public Domain / CC BY / CC BY-SA),
          optionally web pictures when the caller explicitly allows them

stdin : {"cmd": "news", "query": str, "max": int, "extract": int}
        {"cmd": "images", "outDir": str, "allowWeb": bool, "slots": [{"slot", "queries": [...], "urls": [...]}]}
stdout: JSON (list of NewsItem | {slot: ImageResult})
"""
from __future__ import annotations

import io
import json
import os
import re
import sys
import urllib.parse
import urllib.request
import warnings
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from typing import Optional

warnings.filterwarnings("ignore")

from pydantic import BaseModel, Field, HttpUrl, ValidationError, field_validator  # noqa: E402

UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
MEDIA_UA = "TheDailyBrief/1.0 (daily news video research; open-license images with attribution)"
OPEN_LICENSES = {"cc0", "pdm", "by", "by-sa"}  # commercial use + modification allowed
AVOID = ("crash", "accident", "wreck", "collision", "dead", "death", "killed", "injur", "blood", "fire", "burn", "war ", "weapon",
         "gun", "protest", "riot", "funeral", "nude", "ntsb", "investigation", "police", "memorial", "meme")
BAD_HOSTS = ("gettyimages", "shutterstock", "alamy", "istockphoto", "dreamstime", "123rf", "depositphotos", "adobe.com")


class NewsItem(BaseModel):
    title: str = Field(min_length=8)
    url: HttpUrl
    source: str = "News"
    date: str
    body: str = ""
    image: Optional[str] = None
    lead: str = ""  # first sentences of the article itself (for attribution-quoted summaries)

    @field_validator("date", mode="before")
    @classmethod
    def norm_date(cls, v):
        try:
            if isinstance(v, (int, float)):
                return datetime.fromtimestamp(v, tz=timezone.utc).isoformat()
            return datetime.fromisoformat(str(v).replace("Z", "+00:00")).isoformat()
        except Exception:
            return datetime.now(timezone.utc).isoformat()


class ImageResult(BaseModel):
    file: str
    url: str
    page: str = ""
    width: int
    height: int
    query: str
    license: str  # cc0 | pdm | by | by-sa | web | article
    license_url: str = ""
    creator: str = ""
    title: str = ""
    attribution: str = ""
    safe: bool  # True when the license allows commercial reuse


def lead_of(text: str, max_words: int = 45) -> str:
    text = re.sub(r"\s+", " ", text or "").strip()
    sents = re.split(r"(?<=[.!?])\s+", text)
    out = []
    for s in sents:
        if len(s) < 30 or s.lower().startswith(("advertisement", "sign up", "subscribe", "read more")):
            continue
        out.append(s)
        if len(" ".join(out).split()) >= 25:
            break
    lead = " ".join(out)
    words = lead.split()
    return " ".join(words[:max_words]) + ("…" if len(words) > max_words else "")


def extract_text(url: str) -> str:
    try:
        import trafilatura

        html = trafilatura.fetch_url(url)
        txt = trafilatura.extract(html, include_links=False, include_tables=False) or ""
        if len(txt) > 200:
            return txt
    except Exception:
        pass
    try:
        from ddgs import DDGS

        with DDGS() as d:
            r = d.extract(url)
        txt = r.get("content") if isinstance(r, dict) else str(r or "")
        txt = txt if isinstance(txt, str) else txt.decode("utf-8", "ignore")
        # drop markdown navigation, links and short menu lines
        lines = [l for l in txt.splitlines() if len(l.split()) > 12 and "](" not in l and not l.lstrip().startswith(("*", "#", "["))]
        return re.sub(r"\[[^\]]*\]\[\d+\]", "", " ".join(lines))
    except Exception:
        return ""


def news(cfg) -> list:
    from ddgs import DDGS

    raw, seen = [], set()
    with DDGS() as d:
        for tl in ("d", "w"):
            try:
                res = d.news(cfg["query"], max_results=cfg.get("max", 40), timelimit=tl, region="us-en")
            except Exception:
                res = []
            for r in res or []:
                k = (r.get("title") or "").strip().lower()
                if k and k not in seen:
                    seen.add(k)
                    raw.append(r)
            if len(raw) >= 25:
                break
    items = []
    for r in raw:
        try:
            items.append(NewsItem(title=r.get("title", ""), url=r.get("url", ""), source=r.get("source") or "News",
                                  date=r.get("date") or "", body=r.get("body") or "", image=r.get("image")))
        except ValidationError:
            continue
    n = min(cfg.get("extract", 10), len(items))
    with ThreadPoolExecutor(6) as ex:
        texts = list(ex.map(lambda it: extract_text(str(it.url)), items[:n]))
    for it, txt in zip(items[:n], texts):
        it.lead = lead_of(txt)
    return [json.loads(i.model_dump_json()) for i in items]


DEAD_HOSTS: set = set()


def fetch(url: str, timeout=7) -> bytes:
    ua = MEDIA_UA if "wikimedia.org" in url or "openverse.org" in url else UA
    host = urllib.parse.urlparse(url).netloc
    if host in DEAD_HOSTS:
        raise OSError("host unreachable earlier")
    req = urllib.request.Request(url, headers={"User-Agent": ua, "Accept": "*/*"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.read(15 * 1024 * 1024)
    except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
        if not isinstance(e, urllib.error.HTTPError):
            DEAD_HOSTS.add(host)
        raise


def wiki_thumb(url: str, width: int) -> str:
    m = re.match(r"https://upload\.wikimedia\.org/wikipedia/commons/(\w)/(\w\w)/([^/]+)$", url)
    if not m or width <= 1280:
        return url
    name = m.group(3)
    return f"https://upload.wikimedia.org/wikipedia/commons/thumb/{m.group(1)}/{m.group(2)}/{name}/1280px-{name}" + (".jpg" if name.lower().endswith((".tif", ".tiff")) else "")


def save_image(data: bytes, path: str, min_w=800, min_h=450):
    from PIL import Image

    im = Image.open(io.BytesIO(data))
    im.load()
    if im.width < min_w or im.height < min_h or not (1.0 <= im.width / im.height <= 2.6):
        return None
    im = im.convert("RGB")
    if im.width > 1920:
        im = im.resize((1920, int(im.height * 1920 / im.width)), Image.LANCZOS)
    im.save(path, "JPEG", quality=88)
    return im.size


def api_get(url: str, timeout=25, tries=2) -> dict:
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": MEDIA_UA, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return json.loads(r.read())
        except Exception:
            continue
    return {}


def openverse(q: str) -> list:
    url = "https://api.openverse.org/v1/images/?" + urllib.parse.urlencode(
        {"q": q, "license": ",".join(sorted(OPEN_LICENSES)), "page_size": 20, "mature": "false"})
    return api_get(url).get("results", []) or commons(q)


def _lic(short: str) -> str:
    s = (short or "").lower()
    if "cc0" in s:
        return "cc0"
    if "public domain" in s or s == "pd":
        return "pdm"
    if "by-sa" in s or "by sa" in s:
        return "by-sa"
    if re.search(r"cc[ -]by\b", s):
        return "by"
    return ""


def commons(q: str) -> list:
    """Wikimedia Commons search, shaped like Openverse results."""
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({
        "action": "query", "generator": "search", "gsrsearch": f"filetype:bitmap {q}", "gsrnamespace": 6, "gsrlimit": 15,
        "prop": "imageinfo", "iiprop": "url|size|extmetadata", "iiurlwidth": 1280, "format": "json"})
    pages = (api_get(url).get("query") or {}).get("pages") or {}
    out = []
    for p in pages.values():
        ii = (p.get("imageinfo") or [{}])[0]
        md = ii.get("extmetadata") or {}
        lic = _lic((md.get("LicenseShortName") or {}).get("value", ""))
        if not lic:
            continue
        artist = re.sub(r"<[^>]+>", "", (md.get("Artist") or {}).get("value", "")).strip()
        title = re.sub(r"^File:|\.\w+$", "", p.get("title", ""))
        out.append({"url": ii.get("thumburl") or ii.get("url"), "width": ii.get("width"), "height": ii.get("height"), "license": lic,
                    "license_url": (md.get("LicenseUrl") or {}).get("value", ""), "creator": artist, "title": title,
                    "foreign_landing_url": ii.get("descriptionurl", ""), "source": "wikimedia", "tags": [],
                    "attribution": f"\"{title}\" by {artist or 'unknown'}, {(md.get('LicenseShortName') or {}).get('value', '')}, via Wikimedia Commons"})
    return out


def images(cfg) -> dict:
    os.makedirs(cfg["outDir"], exist_ok=True)
    allow_web = bool(cfg.get("allowWeb"))
    used, out = set(), {}
    for slot in cfg["slots"]:
        path = os.path.join(cfg["outDir"], f"{slot['slot']}.jpg")
        cands = []
        must = [m.lower() for m in slot.get("must") or [] if m]
        scored = []
        for qi, q in enumerate((slot.get("queries") or [])[:3]):
            for r in openverse(q):
                if (r.get("license") or "").lower() not in OPEN_LICENSES:
                    continue
                text = " ".join([r.get("title") or "", " ".join(t.get("name", "") for t in r.get("tags") or [])]).lower()
                if any(a in text for a in AVOID):
                    continue
                if must and not any(m in text for m in must):
                    continue
                ctx = [c.lower() for c in slot.get("ctx") or [] if c]
                if ctx and not any(re.search(r"\b" + re.escape(c) + r"\b", text) for c in ctx):
                    continue
                score = sum(2 for m in must if m in text) + sum(1 for w in q.lower().split() if w in text)
                score += 3 if r.get("source") == "wikimedia" else 0
                score -= qi * 0.5
                scored.append((score, q, r))
        scored.sort(key=lambda x: -x[0])
        cands.extend(("openverse", q, r) for _, q, r in scored[:6])
        if allow_web:
            for u in slot.get("urls") or []:
                cands.append(("article", "article picture", {"url": u}))
            try:
                from ddgs import DDGS

                with DDGS() as d:
                    for q in slot.get("queries") or []:
                        for r in d.images(q, max_results=10, size="Large") or []:
                            cands.append(("web", q, {"url": r.get("image"), "foreign_landing_url": r.get("url")}))
            except Exception:
                pass
        for kind, q, r in cands:
            url = r.get("url") or ""
            if not url or url in used or any(b in url for b in BAD_HOSTS):
                continue
            w, hgt = int(r.get("width") or 0), int(r.get("height") or 0)
            if w and hgt and (w < 800 or hgt < 450 or not (1.0 <= w / hgt <= 2.6)):
                continue
            size = None
            for u, mw in ((wiki_thumb(url, w), 800), (r.get("thumbnail") or "", 560)):
                if not u:
                    continue
                try:
                    size = save_image(fetch(u), path, min_w=mw, min_h=int(mw * 0.55))
                except Exception:
                    size = None
                if size:
                    break
            if not size:
                continue
            used.add(url)
            lic = (r.get("license") or kind).lower()
            ver = r.get("license_version") or ""
            res = ImageResult(
                file=path, url=url, page=r.get("foreign_landing_url") or "", width=size[0], height=size[1], query=q,
                license=lic, license_url=r.get("license_url") or "", creator=r.get("creator") or "",
                title=r.get("title") or "", attribution=r.get("attribution") or (f"{r.get('title','')} by {r.get('creator','')} ({lic.upper()} {ver})" if lic in OPEN_LICENSES else ""),
                safe=lic in OPEN_LICENSES)
            out[slot["slot"]] = json.loads(res.model_dump_json())
            break
    return out


if __name__ == "__main__":
    cfg = json.load(sys.stdin)
    fn = {"news": news, "images": images}[cfg["cmd"]]
    json.dump(fn(cfg), sys.stdout)
