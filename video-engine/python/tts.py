#!/usr/bin/env python3
"""Synthesize narration lines with word timings.

stdin : {"voice": str, "rate": str, "pitch": str, "outDir": str, "lines": [{"id": str, "text": str}]}
stdout: {"<id>": {"file": str, "words": [{"text": str, "start": float, "end": float}]}}
"""
import asyncio
import json
import os
import sys

import edge_tts


async def synth(line, cfg, sem):
    out = os.path.join(cfg["outDir"], f"{line['id']}.mp3")
    last_err = None
    for attempt in range(4):
        async with sem:
            try:
                words = []
                comm = edge_tts.Communicate(
                    line["text"], cfg["voice"], rate=cfg.get("rate", "+0%"), pitch=cfg.get("pitch", "+0Hz"),
                    boundary="WordBoundary",
                )
                with open(out, "wb") as f:
                    async for chunk in comm.stream():
                        if chunk["type"] == "audio":
                            f.write(chunk["data"])
                        elif chunk["type"] == "WordBoundary":
                            start = chunk["offset"] / 1e7
                            words.append({"text": chunk["text"], "start": round(start, 3),
                                          "end": round(start + chunk["duration"] / 1e7, 3)})
                if not words or os.path.getsize(out) < 1000:
                    raise RuntimeError("empty synthesis")
                return line["id"], {"file": out, "words": words}
            except Exception as e:  # network hiccups: retry
                last_err = e
        await asyncio.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"tts failed for {line['id']}: {last_err}")


async def main():
    cfg = json.load(sys.stdin)
    os.makedirs(cfg["outDir"], exist_ok=True)
    sem = asyncio.Semaphore(8)
    results = await asyncio.gather(*(synth(l, cfg, sem) for l in cfg["lines"]))
    json.dump(dict(results), sys.stdout)


if __name__ == "__main__":
    asyncio.run(main())
