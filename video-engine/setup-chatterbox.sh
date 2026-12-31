#!/usr/bin/env bash
# The channel's English voice since 31 Dec 2026: Chatterbox Turbo (Resemble AI, MIT) through llama.cpp's llama-tts, on the CPU,
# with speaker p339 of the VCTK Corpus (CSTR, University of Edinburgh, CC BY 4.0: the credit goes into every description).
# About 1.1 s of work per second of speech with 4-6 threads, 1.5 GB on disk. No sudo; delete the folder to undo.
# Without it the engine speaks with edge Ava and says so in the log.
set -euo pipefail
DIR="${BRIEF_CHATTERBOX_DIR:-$HOME/.local/share/daily-brief/chatterbox}"
LAB="$HOME/.local/share/daily-brief/voice-lab"
mkdir -p "$DIR"
# 1. reuse what the voice tests of Dec 2026 downloaded (hard links: no extra space)
[ -x "$DIR/bin/llama-tts" ] || { [ -d "$LAB/bin/llama-b13656" ] && cp -al "$LAB/bin/llama-b13656" "$DIR/bin"; } || true
for f in models/chatterbox-turbo-BF16.gguf models/mmproj-chatterbox-turbo-F16.gguf us/vctk-p339.wav; do
  [ -s "$DIR/$(basename $f)" ] || { [ -s "$LAB/$f" ] && cp -al "$LAB/$f" "$DIR/"; } || true
done
# the face finder that keeps Pip off faces (tools/studio/calm.py): YuNet, OpenCV Zoo, MIT, 230 KB
FACE="$HOME/.local/share/daily-brief/face/yunet.onnx"; mkdir -p "$(dirname "$FACE")"
[ -s "$FACE" ] || curl -fsSL -A "daily-brief-tools/1.0 (generic client)" -o "$FACE" https://github.com/opencv/opencv_zoo/raw/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx
# 2. say what is missing
miss=0
for f in bin/llama-tts chatterbox-turbo-BF16.gguf mmproj-chatterbox-turbo-F16.gguf vctk-p339.wav; do [ -s "$DIR/$f" ] || { echo "missing: $DIR/$f"; miss=1; }; done
if [ $miss = 1 ]; then
  echo "bin/: a llama.cpp release with llama-tts that knows Chatterbox (b13656 or later) from its GitHub releases page"
  echo "gguf files: chatterbox-turbo in GGUF form (backbone BF16 + mmproj F16) from Hugging Face"
  echo "vctk-p339.wav: 10-12 s of speaker p339 from the VCTK Corpus 0.92 (datashare.ed.ac.uk), 48 kHz mono"
  exit 1
fi
echo "Chatterbox voice ready in $DIR"
