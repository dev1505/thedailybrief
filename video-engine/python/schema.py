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
             "premiere", "streamer", "comic", "broadcast", "trader", "arena", "dossier", "expo", "cover", "social", "vertical", "marquee", "binge", "faceoff", "trailer")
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
    kind: Literal["story", "trends", "market", "drivers", "watch", "coverage", "profile", "people", "numbers", "gallery", "twist"]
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
    intro: List[Line]
    workspace: List[Line]
    prep: List[Line]
    board: List[Line]
    sections: List[Section] = Field(min_length=2, max_length=9)
    takeaways: List[Line] = Field(max_length=3)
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
                if l.cue and s.kind == "story" and l.cue not in ("lead", "coverage", "why", "related"):
                    warnings.append(f"sections.{s.id}.{l.id}: unknown cue '{l.cue}' (cursor will stay put)")
        if len(b.title) > 100:
            warnings.append("title longer than 100 characters; it will be shortened for YouTube")
        print(json.dumps({"ok": True, "errors": [], "warnings": warnings}))
    except ValidationError as e:
        errs = [{"path": ".".join(str(p) for p in er["loc"]), "msg": er["msg"]} for er in e.errors()]
        print(json.dumps({"ok": False, "errors": errs, "warnings": warnings}, ensure_ascii=False))


if __name__ == "__main__":
    main()
