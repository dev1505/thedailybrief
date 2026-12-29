#!/usr/bin/env python3
"""Strict validation of a brief file (brief.json / brief.hi.json) before rendering.

stdin : {"file": "/path/brief.json"}
stdout: {"ok": bool, "errors": [{"path": str, "msg": str}], "warnings": [str]}
"""
import json
import re
import sys
from typing import Dict, List, Literal, Optional, Union

from pydantic import BaseModel, Field, ValidationError, field_validator, model_validator

TEMPLATES = ("workspace", "newsroom", "magazine", "terminal", "canvas", "keynote", "atlas", "timeline", "deck", "aurora",
             "premiere", "streamer", "comic", "broadcast", "trader", "arena", "dossier", "expo", "cover", "social", "vertical", "marquee", "binge", "faceoff", "trailer", "fanpulse", "firstday", "championship", "pixel", "altitude", "liftoff", "cipher", "chain", "receipt", "grove", "snowpost", "knit", "kundli", "lifeline", "canopy", "porchlight", "gifttag", "windowseat", "sunbeam", "shoreline", "marigold", "kingsize", "fanlight", "loudring", "bannerlane", "brushwall", "ticketbook", "citylights", "emberline", "royalmint", "meridian", "lightbeam", "nightflight", "twosides", "goldline", "kids", "street", "kidsbook")
PLACEHOLDER = re.compile(r"\b(TITLE|IMAGE|TEXT|SOURCE) REQUIRED\b")
HEX = r"^#[0-9a-fA-F]{6}$"


class Mark(BaseModel):
    key: str
    phrase: str


class Line(BaseModel):
    id: str = Field(min_length=1)
    text: str = Field(min_length=2, max_length=600)
    cue: Optional[str] = None
    say: Optional[str] = None  # spoken form when it differs from the displayed text
    mood: Optional[Literal["hook", "body", "punch", "twist", "tease", "cta"]] = None  # delivery override
    marks: Optional[List[Mark]] = None

    @field_validator("text")
    @classmethod
    def balanced(cls, v):
        if v.count("**") % 2:
            raise ValueError("unbalanced ** emphasis markers")
        if PLACEHOLDER.search(v):
            raise ValueError(f"placeholder still present: {PLACEHOLDER.search(v).group(0)}")
        return v


class Section(BaseModel):
    id: str
    kind: Literal["story", "trends", "market", "drivers", "watch", "coverage", "profile", "people", "numbers", "gallery", "twist", "reveal", "word", "letter", "kid"]
    label: str = Field(min_length=2)
    color: str = Field(pattern=HEX)
    title: Line
    summary: str = Field(min_length=3)
    meta: str
    lines: List[Line] = Field(min_length=1)
    visual: dict


class Theme(BaseModel):
    template: Literal[TEMPLATES]  # type: ignore[valid-type]
    accent: str = Field(pattern=HEX)
    accentInk: str = Field(pattern=HEX)
    category: str
    skin: Optional[str] = None  # Shorts/Reels: source template whose look the shared vertical engine wears


class ImageSlot(BaseModel):
    label: str
    queries: List[str]
    urls: Optional[List[str]] = None
    files: Optional[List[str]] = None
    depicts: Optional[Union[str, List[str]]] = None
    trust: Optional[List[str]] = None
    categories: Optional[List[str]] = None
    prefer: Optional[Literal["wide", "tall"]] = None
    must: Optional[List[str]] = None
    ctx: Optional[List[str]] = None
    owner: Optional[str] = None
    role: Optional[str] = None
    person: Optional[str] = None
    credit: Optional[str] = None


class Brief(BaseModel):
    lang: Literal["en", "hi"]
    topic: str = Field(min_length=1)
    channel: Literal["The Daily Brief"]
    host: str
    title: str = Field(min_length=5, max_length=140)
    prompt: str = Field(min_length=3, max_length=90)
    theme: Theme
    hook: List[Line] = Field(min_length=2)
    format: Literal["long", "short", "reel"] = "long"
    length: Optional[int] = Field(default=None, ge=15, le=90)
    ending: Optional[Literal["open"]] = None  # a Short that ends on an open question, no subscribe line
    air: Optional[float] = Field(default=None, ge=0.35, le=1)  # long film: silent beats around scene changes, share of their usual length
    full: Optional[str] = None  # a Short's last button, "line one | line two": watch the full video
    intro: List[Line]
    workspace: List[Line]
    prep: List[Line]
    board: List[Line]
    sections: List[Section] = Field(min_length=2, max_length=40)  # news: 9 at most (checked below); kids: one per beat
    kids: Optional[dict] = None  # The Daily Brief Kids episode (src/kids/types.ts KidsMeta)
    takeaways: List[Line] = Field(max_length=5)
    outro: List[Line] = Field(min_length=1)
    images: Dict[str, ImageSlot]
    tags: List[str]
    description: str

    @field_validator("title")
    @classmethod
    def no_placeholder(cls, v):
        if PLACEHOLDER.search(v):
            raise ValueError("title still says TITLE REQUIRED")
        return v

    @model_validator(mode="after")
    def unique_ids(self):
        ids = [l.id for grp in (self.hook, self.intro, self.workspace, self.prep, self.board, self.takeaways, self.outro) for l in grp]
        for s in self.sections:
            ids += [s.title.id] + [l.id for l in s.lines]
        if self.kids is not None:
            # The Daily Brief Kids: hello → beats → goodbye; no news warm-up blocks, no "subscribe" push at toddlers
            if self.theme.template not in ("kids", "kidsbook"):
                raise ValueError("a kids episode renders with the kids (or kidsbook) template")
            for k in ("series", "episode", "items"):
                if k not in self.kids:
                    raise ValueError(f"kids.{k} is missing")
            for i, it in enumerate(self.kids.get("items") or []):
                if self.theme.template == "kidsbook":
                    # Pip's kids videos (PLAN_KIDS_VIDEOS §5): real photo cut-outs, never home-made SVG animals
                    if not it.get("image") or str(it.get("svg", "")).strip():
                        raise ValueError(f"kids.items.{i}: '{it.get('key')}' needs a real picture slot (image) and no svg — run: video-maker kids pictures RUN")
                    continue
                if not str(it.get("svg", "")).lstrip().startswith("<svg"):
                    raise ValueError(f"kids.items.{i}: no picture (svg) for '{it.get('key')}' — run: video-maker kids library check")
            dup = {i for i in ids if ids.count(i) > 1}
            if dup:
                raise ValueError(f"duplicate line ids: {sorted(dup)}")
            return self
        if len(self.sections) > 9:
            raise ValueError("a news video has at most 9 sections")
        if self.format == "long":
            for name in ("intro", "workspace", "prep", "board", "takeaways"):
                if not getattr(self, name):
                    raise ValueError(f"{name} needs at least one line in a long video")
            if len(self.sections) < 3:
                raise ValueError("a long video needs at least 3 sections")
        elif self.format == "reel" and not any("follow" in l.text.lower() or "फॉलो" in l.text for l in self.outro):
            raise ValueError("a reel's call to action must ask viewers to follow")
        dup = {i for i in ids if ids.count(i) > 1}
        if dup:
            raise ValueError(f"duplicate line ids: {sorted(dup)}")
        if (self.ending == "open" or self.full) and self.format == "short":
            return self
        if not any("subscri" in l.text.lower() or "सब्सक्राइब" in l.text for l in self.outro):
            raise ValueError("the last outro line must mention subscribing (the button is clicked on that word)")
        return self


def main():
    cfg = json.load(sys.stdin)
    warnings = []
    try:
        data = json.load(open(cfg["file"], encoding="utf-8"))
    except Exception as e:  # noqa: BLE001
        print(json.dumps({"ok": False, "errors": [{"path": "", "msg": f"cannot read JSON: {e}"}], "warnings": []}))
        return
    try:
        b = Brief.model_validate(data)
        for s in b.sections:
            for l in s.lines:
                if l.cue and s.kind == "story" and not b.kids and l.cue not in ("lead", "coverage", "why", "related"):
                    warnings.append(f"sections.{s.id}.{l.id}: unknown cue '{l.cue}' (cursor will stay put)")
        if len(b.title) > 100:
            warnings.append("title longer than 100 characters; it will be shortened for YouTube")
        print(json.dumps({"ok": True, "errors": [], "warnings": warnings}))
    except ValidationError as e:
        errs = [{"path": ".".join(str(p) for p in er["loc"]), "msg": er["msg"]} for er in e.errors()]
        print(json.dumps({"ok": False, "errors": errs, "warnings": warnings}, ensure_ascii=False))


if __name__ == "__main__":
    main()
