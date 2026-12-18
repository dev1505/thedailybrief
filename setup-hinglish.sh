#!/usr/bin/env bash
# Hinglish writer for the Hindi edition: a local LLM (llama.cpp + Gemma 3) that rewrites the script as spoken
# Hinglish. No sudo, nothing system-wide: everything goes to ~/.local/share/daily-brief/llm (delete it to undo).
# The engine starts the model only while writing the Hindi script and stops it before voice and rendering.
#
#   ./setup-hinglish.sh          # gemma-3-4b  (~2.5 GB download, ~3.5 GB RAM while writing) — 8–16 GB laptops
#   ./setup-hinglish.sh large    # gemma-3-12b (~7.3 GB download, ~8.5 GB RAM while writing) — 16–32 GB laptops
set -euo pipefail
DIR="${BRIEF_LLM_DIR:-$HOME/.local/share/daily-brief/llm}"
SIZE="${1:-small}"
mkdir -p "$DIR"

if [ ! -x "$DIR/llama/llama-server" ]; then
  TAG=$(curl -s "https://api.github.com/repos/ggml-org/llama.cpp/releases?per_page=10" |
    python3 -c "import json,sys;print(next(r['tag_name'] for r in json.load(sys.stdin) if any(a['name'].endswith('bin-ubuntu-x64.tar.gz') for a in r['assets'])))")
  echo "llama.cpp $TAG (CPU build) → $DIR/llama"
  tmp=$(mktemp -d)
  curl -sL "https://github.com/ggml-org/llama.cpp/releases/download/$TAG/llama-$TAG-bin-ubuntu-x64.tar.gz" | tar xz -C "$tmp"
  rm -rf "$DIR/llama" && mv "$tmp"/llama-* "$DIR/llama" && rm -rf "$tmp"
fi

case "$SIZE" in
  large) URL="https://huggingface.co/ggml-org/gemma-3-12b-it-GGUF/resolve/main/gemma-3-12b-it-Q4_K_M.gguf" ;;
  *)     URL="https://huggingface.co/ggml-org/gemma-3-4b-it-GGUF/resolve/main/gemma-3-4b-it-Q4_K_M.gguf" ;;
esac
F="$DIR/$(basename "$URL")"
if [ ! -s "$F" ]; then
  echo "model → $F"
  curl -L --fail -C - -o "$F.part" "$URL" && mv "$F.part" "$F"
fi
# only one model is used: the one named in $DIR/model.txt (or the first .gguf)
basename "$F" > "$DIR/model.txt"
echo "Hinglish writer ready: $(cat "$DIR/model.txt"). Test: node bin/video-maker --topic \"…\" --lang hi --brief-only"
