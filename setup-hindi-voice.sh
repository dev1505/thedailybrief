#!/usr/bin/env bash
# Local Hindi/Hinglish voice for the Hindi edition: Veena (maya-research/Veena, 3B Llama → SNAC 24 kHz, Apache-2.0),
# voice "kavya", quantised to Q5_K_M (2.8 GB) and run on the CPU by llama.cpp. ~3 GB RAM while speaking, about 5×
# slower than real time on a 12-core laptop CPU (a 60 s Short ≈ 5–6 min of voice).
# Needs llama-server from the Hinglish writer install (./setup-hinglish.sh) — run that first.
# No sudo, nothing system-wide: everything goes to ~/.local/share/daily-brief/veena (delete it to undo).
set -euo pipefail
DIR="${VEENA_DIR:-$HOME/.local/share/daily-brief/veena}"
LLM="${BRIEF_LLM_DIR:-$HOME/.local/share/daily-brief/llm}"
[ -x "$LLM/llama/llama-server" ] || { echo "llama-server missing: run ./setup-hinglish.sh first"; exit 1; }
mkdir -p "$DIR"
if command -v uv >/dev/null; then
  [ -x "$DIR/venv/bin/python" ] || uv venv -q -p 3.12 "$DIR/venv"
  PIP=(env VIRTUAL_ENV="$DIR/venv" uv pip install -q)
else
  PY=$(command -v python3.12 || command -v python3.11 || command -v python3)
  [ -x "$DIR/venv/bin/python" ] || "$PY" -m venv "$DIR/venv"
  PIP=("$DIR/venv/bin/pip" install -q)
fi
# torch 2.8: the SNAC decoder still uses torch.jit.script, which newer torch removed
"${PIP[@]}" "torch==2.8.*" --index-url https://download.pytorch.org/whl/cpu
"${PIP[@]}" snac numpy soundfile
F="$DIR/veena-q5_k_m.gguf"
if [ ! -s "$F" ]; then
  echo "model → $F (2.8 GB)"
  curl -L --fail -C - -o "$F.part" "https://huggingface.co/Mungert/Veena-GGUF/resolve/main/Veena-q5_k_m.gguf" && mv "$F.part" "$F"
fi
"$DIR/venv/bin/python" -c "from snac import SNAC; SNAC.from_pretrained('hubertsiuzdak/snac_24khz')" >/dev/null
# first start creates the voice anchor (anchor-kavya.json) and speaks a test line
echo '{"text":"नमस्ते दोस्तों, ये test है।","out":"/tmp/veena-test.wav"}' |
  nice -n 10 "$DIR/venv/bin/python" "$(dirname "$0")/video-engine/python/veena_worker.py" 2>/dev/null | tail -1
echo "Hindi voice ready (Veena, kavya): /tmp/veena-test.wav. The Hindi edition uses it automatically."
