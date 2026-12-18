#!/usr/bin/env bash
# Local English voice for the channel. Runs on the CPU, needs no internet once installed, and has no rate limits.
#   jean      Kyutai Pocket TTS (100M, CC BY 4.0). The default channel voice (picked Dec 2026).
#             Put "Voice: Kyutai Pocket TTS (CC BY 4.0)" in the description; the engine adds it itself.
#   af_heart  Kokoro-82M (ONNX, Apache-2.0), plus the other Kokoro voices.
#   Whisper base.en (faster-whisper) gives every word its time, for karaoke captions and stretched words.
# Uses about 1.2 GB of RAM while speaking; a 60 s Short takes 1–2 min of voice at nice 10 with 4 threads.
# No sudo and nothing system-wide: everything goes into ~/.local/share/daily-brief/english-voice (delete it to undo).
# An existing ~/.cache/tts-eval install (from the voice tests) is moved here instead of downloading again.
# Without this install, the engine falls back to the edge-tts cloud voice (Andrew) and says so in the log.
set -euo pipefail
DIR="${BRIEF_VOICE_DIR:-$HOME/.local/share/daily-brief/english-voice}"
OLD="$HOME/.cache/tts-eval"
mkdir -p "$DIR/models"

# 1. reuse the test install when there is one (venv + Kokoro models); the Chatterbox test model is not used
if [ ! -x "$DIR/venv/bin/python" ] && [ -x "$OLD/venv/bin/python" ]; then
  echo "moving the voice venv from $OLD"
  mv "$OLD/venv" "$DIR/venv"
  # a moved venv keeps its old path in bin/ scripts; python itself works, scripts are fixed by the reinstall below
fi
for f in kokoro-v1.0.onnx voices-v1.0.bin; do
  [ -s "$DIR/models/$f" ] || { [ -s "$OLD/models/$f" ] && mv "$OLD/models/$f" "$DIR/models/$f"; } || true
done

# 2. the venv (Python 3.12: pocket-tts and torch have no wheels for the engine's 3.14)
if command -v uv >/dev/null; then
  [ -x "$DIR/venv/bin/python" ] || uv venv -q -p 3.12 "$DIR/venv"
  PIP=(env VIRTUAL_ENV="$DIR/venv" uv pip install -q)
else
  PY=$(command -v python3.12 || command -v python3)
  [ -x "$DIR/venv/bin/python" ] || "$PY" -m venv "$DIR/venv"
  PIP=("$DIR/venv/bin/python" -m pip install -q)
fi
"${PIP[@]}" torch --index-url https://download.pytorch.org/whl/cpu
"${PIP[@]}" pocket-tts kokoro-onnx faster-whisper soundfile numpy

# 3. Kokoro model files (optional voice; 340 MB)
K=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
for f in kokoro-v1.0.onnx voices-v1.0.bin; do
  if [ ! -s "$DIR/models/$f" ]; then
    echo "model → $DIR/models/$f"
    curl -L --fail -C - -o "$DIR/models/$f.part" "$K/$f" && mv "$DIR/models/$f.part" "$DIR/models/$f"
  fi
done

# 4. first run downloads the jean voice and Whisper base.en (Hugging Face cache) and speaks a test line
echo '{"text":"Doctor Doom just beat Jawan in India.","out":"/tmp/english-voice-test.wav"}' |
  BRIEF_VOICE_DIR="$DIR" nice -n 10 "$DIR/venv/bin/python" -I "$(dirname "$(readlink -f "$0")")/video-engine/python/voice_worker.py" pocket jean 2>/dev/null | tail -1

# 5. the test install's leftovers (Chatterbox model, empty folders) are not needed any more
if [ -d "$OLD" ]; then
  rm -rf "$OLD/models/cbt"
  rmdir "$OLD/models" "$OLD" 2>/dev/null || true
fi
echo "English voice ready (Pocket TTS jean): /tmp/english-voice-test.wav. Videos use it automatically;"
echo "pick another with --voice-en ryan | andrew | ava | christopher | af_heart."
