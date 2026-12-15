#!/usr/bin/env python3
"""Strict validation of a brief file (brief.json / brief.hi.json) before rendering.

stdin : {"file": "/path/brief.json"}
stdout: {"ok": bool, "errors": [{"path": str, "msg": str}], "warnings": [str]}
"""
import json
import re
import sys
from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, Field, ValidationError, field_validator, model_validator

TEMPLATES = ("workspace", "newsroom", "magazine", "terminal", "canvas", "keynote", "atlas", "timeline", "deck", "aurora")
PLACEHOLDER = re.compile(r"\b(TITLE|IMAGE|TEXT|SOURCE) REQUIRED\b")
HEX = r"^#[0-9a-fA-F]{6}$"


class Mark(BaseModel):
    key: str
    phrase: str


class Line(BaseModel):
    id: str = Field(min_length=1)
    text: str = Field(min_length=2, max_length=600)
    cue: Optional[str] = None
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
    kind: Literal["story", "trends", "market", "drivers", "watch", "coverage"]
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


class ImageSlot(BaseModel):
    label: str
    queries: List[str]
    urls: Optional[List[str]] = None


class Brief(BaseModel):
    lang: Literal["en", "hi"]
    topic: str = Field(min_length=1)
    channel: Literal["The Daily Brief"]
    host: str
    title: str = Field(min_length=5, max_length=140)
    prompt: str = Field(min_length=3, max_length=90)
    theme: Theme
    hook: List[Line] = Field(min_length=2)
    intro: List[Line] = Field(min_length=1)
    workspace: List[Line] = Field(min_length=1)
    prep: List[Line] = Field(min_length=1)
    board: List[Line] = Field(min_length=1)
    sections: List[Section] = Field(min_length=3, max_length=5)
    takeaways: List[Line] = Field(min_length=1, max_length=3)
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
