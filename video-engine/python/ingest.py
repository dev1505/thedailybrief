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
import time
import urllib.error
import urllib.parse
import urllib.request
import warnings
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from typing import Optional

warnings.filterwarnings("ignore")

from pydantic import BaseModel, Field, HttpUrl, ValidationError, field_validator  # noqa: E402

UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
# generic client name: no channel, repo or personal details go to outside services
MEDIA_UA = "video-maker/1.0 (open-licence picture fetcher)"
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
_LAST_MEDIA = {"t": 0.0}


def fetch(url: str, timeout=7) -> bytes:
    ua = MEDIA_UA if "wikimedia.org" in url or "openverse.org" in url else UA
    host = urllib.parse.urlparse(url).netloc
    if host in DEAD_HOSTS:
        raise OSError("host unreachable earlier")
    req = urllib.request.Request(url, headers={"User-Agent": ua, "Accept": "*/*"})
    wiki = "wikimedia.org" in host
    backoff = (5, 15, 30) if wiki else (4, 8)
    for i in range(len(backoff) + 1):
        if wiki:
            # Wikimedia's image servers block bursts for well over 10 s ("robot policy" 429): pace every download
            wait = 1.0 - (time.time() - _LAST_MEDIA["t"])
            if wait > 0:
                time.sleep(wait)
            _LAST_MEDIA["t"] = time.time()
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read(15 * 1024 * 1024)
        except urllib.error.HTTPError as e:
            if e.code in (429, 503) and i < len(backoff):
                time.sleep(backoff[i])
                continue
            raise
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            DEAD_HOSTS.add(host)
            raise


def wiki_thumb(url: str, width: int) -> str:
    """A standard thumbnail size (1280 or 960 px) instead of the original: Wikimedia throttles original-file
    downloads (HTTP 429) far sooner than its cached standard thumbnails."""
    m = re.match(r"https://upload\.wikimedia\.org/wikipedia/commons/(\w)/(\w\w)/([^/?]+)(?:\?.*)?$", url)
    if not m or width < 960:
        return url
    name = m.group(3)
    px = 1280 if width > 1280 else 960
    return f"https://upload.wikimedia.org/wikipedia/commons/thumb/{m.group(1)}/{m.group(2)}/{name}/{px}px-{name}" + (".jpg" if name.lower().endswith((".tif", ".tiff")) else "")


def save_image(data: bytes, path: str, min_w=800, min_h=450, max_ar=2.6):
    """Keep wide and tall pictures alike (templates fit any shape); reject tiny or extreme strips."""
    from PIL import Image

    im = Image.open(io.BytesIO(data))
    im.load()
    long_side, short_side = max(im.width, im.height), min(im.width, im.height)
    if long_side < min_w or short_side < min_h * 0.8 or not (0.5 <= im.width / im.height <= max_ar):
        return None
    if im.mode in ("RGBA", "LA", "P"):
        rgba = im.convert("RGBA")
        bg = Image.new("RGB", rgba.size, (255, 255, 255))
        bg.paste(rgba, mask=rgba.split()[3])
        im = bg
    im = im.convert("RGB")
    if long_side > 1920:
        k = 1920 / long_side
        im = im.resize((int(im.width * k), int(im.height * k)), Image.LANCZOS)
    im.save(path, "JPEG", quality=88)
    return im.size


LAST_STATUS = {"code": 0}
_LAST_CALL = {"t": 0.0}


def api_get(url: str, timeout=25, tries=2) -> dict:
    """GET JSON. Paced (>= 0.35 s between calls) and backs off on 429/503, so a burst of picture slots doesn't get
    the run rate-limited. LAST_STATUS["code"] keeps the last HTTP error (0 = fine)."""
    for i in range(tries):
        wait = 0.35 - (time.time() - _LAST_CALL["t"])
        if wait > 0:
            time.sleep(wait)
        _LAST_CALL["t"] = time.time()
        try:
            req = urllib.request.Request(url, headers={"User-Agent": MEDIA_UA, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                LAST_STATUS["code"] = 0
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            LAST_STATUS["code"] = e.code
            if e.code == 429 and "openverse" in url:
                return {}  # Openverse's anonymous limit lasts minutes; the caller switches to Commons
            if e.code in (429, 503) and i + 1 < tries:
                time.sleep(3 * (i + 1))
        except Exception:
            LAST_STATUS["code"] = -1
    return {}


OPENVERSE = {"off": False}


def openverse(q: str) -> list:
    """Openverse search, or Wikimedia Commons when Openverse is rate-limited (then it stays off for this run)."""
    if not OPENVERSE["off"]:
        url = "https://api.openverse.org/v1/images/?" + urllib.parse.urlencode(
            {"q": q, "license": ",".join(sorted(OPEN_LICENSES)), "page_size": 20, "mature": "false"})
        res = api_get(url).get("results", [])
        if LAST_STATUS["code"] == 429:
            OPENVERSE["off"] = True
            print("openverse rate-limited: using Wikimedia Commons for the rest of this run", file=sys.stderr)
        if res:
            return res
    return commons(q)


FILLER = re.compile(r"\b(actor|actress|portrait|photo|photograph|picture|image|still|close-?up|headshot|of|the|a|an)\b", re.I)


def relaxed_queries(q: str) -> list:
    """q, then q without filler words ("Chris Evans actor" -> "Chris Evans"), then its first two words."""
    out = [q]
    r = re.sub(r"\s+", " ", FILLER.sub(" ", q)).strip()
    if r and r.lower() != q.lower():
        out.append(r)
    w = r.split()
    if len(w) > 2:
        out.append(" ".join(w[:2]))
    return out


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


def _commons_pages(params: dict) -> list:
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({
        **params, "prop": "imageinfo", "iiprop": "url|size|extmetadata|mime", "iiurlwidth": 1280, "format": "json"})
    pages = (api_get(url).get("query") or {}).get("pages") or {}
    out = []
    for p in sorted(pages.values(), key=lambda p: p.get("index", 0)):
        ii = (p.get("imageinfo") or [{}])[0]
        md = ii.get("extmetadata") or {}
        lic = _lic((md.get("LicenseShortName") or {}).get("value", ""))
        if not lic or not ii:
            continue
        artist = re.sub(r"<[^>]+>", "", (md.get("Artist") or {}).get("value", "")).strip()
        title = re.sub(r"^File:|\.\w+$", "", p.get("title", ""))
        out.append({"url": ii.get("thumburl") or ii.get("url"), "width": ii.get("thumbwidth") or ii.get("width"), "height": ii.get("thumbheight") or ii.get("height"),
                    "license": lic, "mime": ii.get("mime", ""),
                    "license_url": (md.get("LicenseUrl") or {}).get("value", ""), "creator": artist, "title": title,
                    "foreign_landing_url": ii.get("descriptionurl", ""), "source": "wikimedia", "tags": [],
                    "attribution": f"\"{title}\" by {artist or 'unknown'}, {(md.get('LicenseShortName') or {}).get('value', '')}, via Wikimedia Commons"})
    return out


def commons(q: str) -> list:
    """Wikimedia Commons search, shaped like Openverse results."""
    return _commons_pages({"action": "query", "generator": "search", "gsrsearch": f"filetype:bitmap {q}", "gsrnamespace": 6, "gsrlimit": 15})


POOL_CACHE: dict = {}
# search results that are clearly not a scene picture (logos, screenshots of web pages); kept narrow on purpose
NOT_SCENE = re.compile(r"\blogo|wordmark|screenshot|wikidata|wikipedia|\bicon\b|signature|coat of arms|flag of", re.I)
NOT_PHOTO = re.compile(r"logo|map\b|education cent|fan collection|activity|museum|exhibit|statue|wax figure|mural|street sign|signature|diagram|chart|icon|flag of|coat of arms|seal of|wordmark|graph|plot|screenshot|on wikidata|on wikipedia|wikidata|poster|cover art|album cover|\.pdf|\.djvu", re.I)


def commons_files(names: list) -> list:
    names = [n for n in names if n]
    if not names:
        return []
    return _commons_pages({"action": "query", "titles": "|".join("File:" + n for n in names[:20])})


GROUP = re.compile(r"\s&\s|,[^,]+,|\b[A-Z][\w\u00C0-\u024F'-]+ [A-Z][\w\u00C0-\u024F'-]+ (?:and|with) [A-Z]")


def commons_pool(depicts: list, categories: list, must: list, trust: list) -> list:
    """Pictures that depict the Wikidata items, then files in the Commons categories (one level of subcategories).
    Unless trusted (people), a picture's title must name the topic."""
    key = (tuple(depicts or []), tuple(categories or []), tuple(must or []), tuple(trust or []))
    if key in POOL_CACHE:
        return POOL_CACHE[key]
    out = []
    for q in (depicts or [])[:6]:
        for r in _commons_pages({"action": "query", "generator": "search", "gsrsearch": f"haswbstatement:P180={q} filetype:bitmap", "gsrnamespace": 6, "gsrlimit": 30}):
            r["_depicts"] = q
            out.append(r)
    for cat in categories or []:
        out += _commons_pages({"action": "query", "generator": "categorymembers", "gcmtitle": "Category:" + cat, "gcmtype": "file", "gcmlimit": 40})
        if len(out) < 16:
            sub = api_get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(
                {"action": "query", "list": "categorymembers", "cmtitle": "Category:" + cat, "cmtype": "subcat", "cmlimit": 8, "format": "json"}))
            for sc in ((sub.get("query") or {}).get("categorymembers") or [])[:5]:
                out += _commons_pages({"action": "query", "generator": "categorymembers", "gcmtitle": sc["title"], "gcmtype": "file", "gcmlimit": 12})
    seen, named, other = set(), [], []
    for r in out:
        # photos only: charts, maps and graphics are almost never JPEG
        if r["url"] in seen or NOT_PHOTO.search(r["title"]) or str(r.get("mime", "")) != "image/jpeg":
            continue
        if any(a in r["title"].lower() for a in AVOID):
            continue
        # group shots ("Josh Brolin & Robert Downey Jr", "Momoa, Heard, Kidman…", "Chalamet and Saoirse Ronan") put
        # unrelated famous faces on screen while the voice names someone else; keep them only at the topic's own event
        if GROUP.search(r["title"]) and not any(m in r["title"].lower() for m in (must or [])[:2]):
            continue
        seen.add(r["url"])
        hit = any(m in r["title"].lower() for m in must)
        if hit:
            named.append(r)
        elif r.get("_depicts") in (trust or []):
            other.append(r)

    # mix sources so one person or one event does not fill every slot
    def mix(rs):
        groups = {}
        for r in rs:
            groups.setdefault(r.get("_depicts") or r["title"][:12], []).append(r)
        lists, res = list(groups.values()), []
        while any(lists):
            for g in lists:
                if g:
                    res.append(g.pop(0))
        return res

    POOL_CACHE[key] = mix(named) + mix(other)
    return POOL_CACHE[key]


def _openverse_cands(slot) -> list:
    must = [m.lower() for m in slot.get("must") or [] if m]
    ctx = [c.lower() for c in slot.get("ctx") or [] if c]
    scored = []
    qs = []
    for q in (slot.get("queries") or [])[:3]:
        qs += [x for x in relaxed_queries(q) if x not in qs]
    for qi, q in enumerate(qs[:4]):
        if qi and len(scored) >= 6:
            break  # enough candidates already; don't spend requests on looser queries
        for r in openverse(q):
            if (r.get("license") or "").lower() not in OPEN_LICENSES:
                continue
            text = " ".join([r.get("title") or "", " ".join(t.get("name", "") for t in r.get("tags") or [])]).lower()
            if any(a in text for a in AVOID) or NOT_SCENE.search(r.get("title") or ""):
                continue
            if must and not any(m in text for m in must):
                continue
            if ctx and not any(re.search(r"\b" + re.escape(c) + r"\b", text) for c in ctx):
                continue
            score = sum(2 for m in must if m in text) + sum(1 for w in q.lower().split() if w in text)
            score += 3 if r.get("source") == "wikimedia" else 0
            score -= qi * 0.5
            scored.append((score, q, r))
    scored.sort(key=lambda x: -x[0])
    return [("openverse", q, r) for _, q, r in scored[:6]]


def _shape_ok(r, prefer):
    w, h = int(r.get("width") or 0), int(r.get("height") or 0)
    if not (w and h):
        return 0
    ar = w / h
    if prefer == "tall":
        return 1 if ar < 1.05 else 0
    if prefer == "wide":
        return 1 if ar >= 1.2 else 0
    return 0


# Picture search time limits (news leftover 2026-12-20: one search hung > 6 min). Each slot gets SLOT_BUDGET_S;
# the whole search stops after TOTAL_BUDGET_S and returns what it found, with a WARN per skipped slot.
SLOT_BUDGET_S = 75
TOTAL_BUDGET_S = 300


def images(cfg) -> dict:
    import socket

    socket.setdefaulttimeout(20)  # backstop for any library call that has no timeout of its own
    os.makedirs(cfg["outDir"], exist_ok=True)
    allow_web = bool(cfg.get("allowWeb"))
    used, out = set(), {}
    t0 = time.time()
    total = float(cfg.get("totalTimeoutSec") or TOTAL_BUDGET_S)
    per_slot = float(cfg.get("slotTimeoutSec") or SLOT_BUDGET_S)
    for slot in cfg["slots"]:
        if time.time() - t0 > total:
            print(f"WARN picture {slot['slot']}: picture search stopped after {int(time.time() - t0)} s (limit {int(total)} s); no picture for this slot. Run again later to retry it.", file=sys.stderr)
            continue
        slot_t0 = time.time()
        slot_warned = {"v": False}

        def over() -> bool:
            if time.time() - slot_t0 > per_slot or time.time() - t0 > total:
                if not slot_warned["v"]:
                    slot_warned["v"] = True
                    print(f"WARN picture {slot['slot']}: search took over {int(time.time() - slot_t0)} s (limit {int(per_slot)} s per picture); moving on.", file=sys.stderr)
                return True
            return False
        path = os.path.join(cfg["outDir"], f"{slot['slot']}.jpg")
        prefer = slot.get("prefer")
        is_logo = slot["slot"] == "logo"

        def layers():
            # 1. exact Wikidata pictures (always open licence)
            yield [("wikidata", "wikidata picture", r) for r in commons_files(slot.get("files") or [])]
            # 2. Commons pictures that depict the topic / sit in its category
            if slot.get("depicts") or slot.get("categories"):
                must = [m.lower() for m in slot.get("must") or [] if m]
                pool = [r for r in commons_pool(slot.get("depicts") or [], slot.get("categories") or [], must, slot.get("trust") or []) if r["url"] not in used]
                yield [("commons", "commons depicts", r) for r in pool[:8]]
            # 3. open-licence search
            if over():
                return
            yield _openverse_cands(slot)
            if allow_web and not over():
                web = [("article", "article picture", {"url": u}) for u in slot.get("urls") or []]
                try:
                    from ddgs import DDGS

                    with DDGS(timeout=10) as d:
                        for q in slot.get("queries") or []:
                            if over():
                                break
                            for r in d.images(q, max_results=10, size="Large") or []:
                                web.append(("web", q, {"url": r.get("image"), "foreign_landing_url": r.get("url")}))
                except Exception:
                    pass
                yield web

        done = False
        for cands in layers():
            for kind, q, r in cands:
                if over():
                    break
                url = r.get("url") or ""
                if not url or url in used or any(b in url for b in BAD_HOSTS):
                    continue
                w, hgt = int(r.get("width") or 0), int(r.get("height") or 0)
                if w and hgt and not is_logo and (max(w, hgt) < 700 or min(w, hgt) < 380 or not (0.5 <= w / hgt <= 2.6)):
                    continue
                size = None
                for u, mw in ((wiki_thumb(url, w), 700), (r.get("thumbnail") or "", 560)):
                    if not u:
                        continue
                    try:
                        size = save_image(fetch(u), path, min_w=300 if is_logo else mw, min_h=60 if is_logo else int(mw * 0.55), max_ar=8 if is_logo else 2.6)
                    except Exception as e:
                        size = None
                        if kind == "wikidata":
                            # the script named this exact file: say why it was lost instead of quietly using a search result
                            print(f"picture {slot['slot']}: the requested file \"{r.get('title', '')}\" could not be downloaded ({str(e)[:80]}); using a search result. Run again later to retry it.", file=sys.stderr)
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
                done = True
                break
            if done or over():
                break
    return out


if __name__ == "__main__":
    cfg = json.load(sys.stdin)
    fn = {"news": news, "images": images}[cfg["cmd"]]
    json.dump(fn(cfg), sys.stdout)
