#!/usr/bin/env bash
# One-time setup. Needs: Node 20+, Python 3.10+, Google Chrome, ffmpeg/ffprobe (on PATH or in ~/bin).
set -e
cd "$(dirname "$0")/video-engine"
npm install --no-audit --no-fund
npx tsc
python3 -m venv .venv
.venv/bin/pip install -q -r python/requirements.txt
node ../bin/video-maker doctor
