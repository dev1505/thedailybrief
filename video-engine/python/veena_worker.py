"""Veena (maya-research/Veena, Apache-2.0): local Hindi/Hinglish voice, Llama-3B -> SNAC audio tokens, CPU via llama.cpp.

Installed by setup-hindi-voice.sh into VEENA_DIR (~/.local/share/daily-brief/veena): the GGUF model + a venv (torch CPU,
snac). llama-server comes from the Hinglish writer install (~/.local/share/daily-brief/llm/llama).

Protocol (one process per run, started by tts.py): prints {"ready": true}, then for every stdin line
{"text": "<display Hinglish>", "out": "<file.wav>"} writes a 24 kHz wav and prints {"ok": true, ...}.

Voice stability (an Orpheus-style model samples a voice per request, so a long script can drift between speakers):
  1. Reference: one sentence in the chosen voice is generated once (anchor-<voice>.json) and used only as a scoring
     reference. Each chunk is voiced on its own (plain single-turn prompt, temp 0.4, seed 7 first), exactly like the
     approved test clip; putting the reference in front of the prompt scrambled the speech (VEENA_ANCHOR_PREFIX=1).
  2. Check: every chunk's pitch and timbre are compared with the anchor; a chunk that drifted, babbled or came out
     too fast/slow is generated again with another seed (VEENA_TRIES, default 3) and the closest take is kept.
"""
import json, os, signal, subprocess, sys, time, urllib.request
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from hinglish_front import chunks

VEENA_DIR = os.environ.get("VEENA_DIR", os.path.expanduser("~/.local/share/daily-brief/veena"))
LLM_DIR = os.environ.get("BRIEF_LLM_DIR", os.path.expanduser("~/.local/share/daily-brief/llm"))
VOICE = os.environ.get("VEENA_VOICE", "kavya")
THREADS = int(os.environ.get("VEENA_THREADS", str(max(2, min(8, (os.cpu_count() or 4) // 2)))))
TRIES = int(os.environ.get("VEENA_TRIES", "3"))
TEMP = float(os.environ.get("VEENA_TEMP", "0.4"))  # 0.4 = the settings of the approved veena_kavya_deva clip
PORT = int(os.environ.get("VEENA_PORT", "9321"))
SR = 24000
HUMAN, END_HUMAN, AI, END_AI, SPEECH, END_SPEECH = 128259, 128260, 128261, 128262, 128257, 128258
OFFSET = 128266
ANCHOR_TEXT = "नमस्ते दोस्तों, आज की खबर सच में बहुत मज़ेदार है, तो चलो शुरू करते हैं।"


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def model_path():
    ggufs = sorted(f for f in os.listdir(VEENA_DIR) if f.endswith(".gguf"))
    if not ggufs:
        raise RuntimeError(f"no Veena model in {VEENA_DIR} (run ./setup-hindi-voice.sh)")
    return os.path.join(VEENA_DIR, ggufs[0])


def server_bin():
    for p in (os.path.join(LLM_DIR, "llama", "llama-server"), os.path.join(LLM_DIR, "llama-server")):
        if os.path.exists(p):
            return p
    raise RuntimeError(f"llama-server not found in {LLM_DIR} (run ./setup-hinglish.sh)")


def post(path, body, timeout=900):
    req = urllib.request.Request(f"http://127.0.0.1:{PORT}{path}", json.dumps(body).encode(), {"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.load(r)


def start_server():
    p = subprocess.Popen([server_bin(), "-m", model_path(), "-t", str(THREADS), "-c", "4096", "--host", "127.0.0.1",
                          "--port", str(PORT), "-np", "1", "--no-webui",
                          "--override-kv", f"tokenizer.ggml.eos_token_id=int:{END_SPEECH}"],
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, preexec_fn=lambda: os.nice(10))
    for _ in range(300):
        if p.poll() is not None:
            raise RuntimeError("llama-server exited while loading Veena")
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{PORT}/health", timeout=2) as r:
                if json.load(r).get("status") == "ok":
                    return p
        except Exception:
            pass
        time.sleep(0.5)
    p.kill()
    raise RuntimeError("llama-server did not start")


def text_ids(text):
    return post("/tokenize", {"content": f"<spk_{VOICE}> {text}", "add_special": False, "parse_special": True})["tokens"]


def generate(prefix, text, seed, n_chars):
    ids = prefix + [HUMAN, *text_ids(text), END_HUMAN, AI, SPEECH]
    n = min(1600, int(n_chars * 1.4 * 7 * 1.3) + 80)  # ~1.4 SNAC frames per letter, 7 tokens per frame, +30 %
    r = post("/completion", {"prompt": ids, "n_predict": n, "temperature": TEMP, "top_p": 0.9, "repeat_penalty": 1.1,
                             "repeat_last_n": 64, "seed": seed, "return_tokens": True, "cache_prompt": True})
    toks = r.get("tokens") or []
    closed = END_SPEECH in toks
    if closed:
        toks = toks[: toks.index(END_SPEECH)]
    codes = [t for t in toks if OFFSET <= t < OFFSET + 7 * 4096]
    return codes[: len(codes) // 7 * 7], closed


_snac = None


def decode(codes):
    global _snac
    import torch
    if _snac is None:
        from snac import SNAC
        torch.set_num_threads(max(2, THREADS // 2))
        _snac = SNAC.from_pretrained("hubertsiuzdak/snac_24khz").eval()
    l0, l1, l2 = [], [], []
    for i in range(0, len(codes), 7):
        c = [codes[i + j] - OFFSET - j * 4096 for j in range(7)]
        if any(x < 0 or x >= 4096 for x in c):
            continue
        l0.append(c[0]); l1 += [c[1], c[4]]; l2 += [c[2], c[3], c[5], c[6]]
    if not l0:
        return np.zeros(1, np.float32)
    with torch.inference_mode():
        a = _snac.decode([torch.tensor([l], dtype=torch.long) for l in (l0, l1, l2)])
    return a.squeeze().numpy().astype(np.float32)


# ---- voice features: pitch (autocorrelation) + timbre (mean log-mel) --------------------------------------------
def _mel_bank(n_fft=1024, n_mels=40, fmin=60, fmax=8000):
    mel = lambda f: 2595 * np.log10(1 + f / 700)
    imel = lambda m: 700 * (10 ** (m / 2595) - 1)
    pts = imel(np.linspace(mel(fmin), mel(fmax), n_mels + 2))
    bins = np.floor((n_fft + 1) * pts / SR).astype(int)
    fb = np.zeros((n_mels, n_fft // 2 + 1))
    for i in range(n_mels):
        a, b, c = bins[i], bins[i + 1], bins[i + 2]
        fb[i, a:b] = np.linspace(0, 1, max(1, b - a), endpoint=False)[: b - a]
        fb[i, b:c] = np.linspace(1, 0, max(1, c - b), endpoint=False)[: c - b]
    return fb


_FB = _mel_bank()


def features(a):
    a = a.astype(np.float64)
    if len(a) < SR // 4:
        return None
    w = 1024
    frames = np.lib.stride_tricks.sliding_window_view(a, w)[::256] * np.hanning(w)
    energy = np.sqrt((frames ** 2).mean(1))
    voiced = frames[energy > 0.25 * energy.max()]
    if len(voiced) < 4:
        return None
    spec = np.abs(np.fft.rfft(voiced, axis=1)) ** 2
    timbre = np.log(spec @ _FB.T + 1e-9).mean(0)
    f0s = []
    lo, hi = SR // 400, SR // 70
    for fr in voiced:
        c = np.correlate(fr, fr, "full")[w - 1:]
        k = lo + int(np.argmax(c[lo:hi]))
        if 2 * k < hi and c[2 * k - 2:2 * k + 3].max() > 0.9 * c[k]:
            k = 2 * k - 2 + int(np.argmax(c[2 * k - 2:2 * k + 3]))
        if c[k] > 0.4 * c[0]:
            f0s.append(SR / k)
    return {"f0": float(np.median(f0s)) if f0s else 0.0, "timbre": timbre - timbre.mean()}


def distance(f, ref):
    """0 = same voice. Pitch difference in semitones + timbre difference (scaled so ~1 ≈ clearly another voice)."""
    if not f or not f["f0"] or not ref["f0"]:
        return 9.0
    semis = abs(12 * np.log2(f["f0"] / ref["f0"]))
    timbre = float(np.sqrt(((f["timbre"] - ref["timbre"]) ** 2).mean()))
    return semis / 2.0 + timbre / 1.2


def letters(s):
    import re
    return len(re.findall(r"[\u0905-\u0939\u0958-\u095fA-Za-z]", s))


# ---- anchor ----------------------------------------------------------------------------------------------------
def load_anchor():
    f = os.path.join(VEENA_DIR, f"anchor-{VOICE}.json")
    if os.path.exists(f):
        d = json.load(open(f))
        return d["codes"], {"f0": d["f0"], "timbre": np.array(d["timbre"])}
    # pick the most "central" of a few takes, so the stored voice is the typical one, not an outlier
    takes = []
    for seed in (11, 23, 37, 51, 73):
        codes, closed = generate([], ANCHOR_TEXT, seed, letters(ANCHOR_TEXT))
        ft = features(decode(codes)) if closed and codes else None
        if ft:
            takes.append((codes, ft))
    if not takes:
        raise RuntimeError("could not create the voice anchor")
    best = min(takes, key=lambda t: sum(distance(t[1], o[1]) for o in takes))
    json.dump({"voice": VOICE, "text": ANCHOR_TEXT, "codes": best[0], "f0": best[1]["f0"], "timbre": best[1]["timbre"].tolist()},
              open(f, "w"))
    log(f"veena: anchor for {VOICE} created ({best[1]['f0']:.0f} Hz)")
    return best[0], best[1]


def prefix_ids(anchor_codes):
    return [HUMAN, *text_ids(ANCHOR_TEXT), END_HUMAN, AI, SPEECH, *anchor_codes, END_SPEECH, END_AI]


# ---- post-processing ---------------------------------------------------------------------------------------------
def trim(a, lead=0.04, tail=0.08, thr_db=-40):
    win = int(SR * 0.02)
    n = len(a) // win
    if n == 0:
        return a
    rms = np.sqrt((a[: n * win].reshape(n, win) ** 2).mean(1) + 1e-12)
    loud = np.where(20 * np.log10(rms / (rms.max() + 1e-12)) > thr_db)[0]
    if not len(loud):
        return a
    out = a[max(0, loud[0] * win - int(SR * lead)): min(len(a), (loud[-1] + 1) * win + int(SR * tail))].copy()
    f = min(len(out), int(SR * 0.008))
    out[:f] *= np.linspace(0, 1, f)
    out[-f:] *= np.linspace(1, 0, f)
    return out


def speak_chunk(prefix, say, deva, ref, stats):
    n = letters(deva)
    best = None
    for k in range(TRIES):
        codes, closed = generate(prefix, say, 7 if k == 0 else 1000 + 97 * k + len(say), n)
        a = trim(decode(codes)) if codes else np.zeros(1, np.float32)
        dur = len(a) / SR
        rate = n / dur if dur > 0.2 else 0
        d = distance(features(a), ref)
        bad_len = not closed or not (5.0 <= rate <= 15.0)   # babble / cut off / way too fast or slow
        score = d + (5 if bad_len else 0)
        if best is None or score < best[0]:
            best = (score, a, d, rate, k + 1)
        if not bad_len and d < 1.0:
            break
    stats.append({"say": say, "tries": best[4], "dist": round(best[2], 2), "rate": round(best[3], 1)})
    return best[1]


def speak(prefix, ref, text, out, pronounce=None):
    import soundfile as sf
    extra = json.load(open(pronounce, encoding="utf-8")) if pronounce and os.path.exists(pronounce) else None
    parts, stats = [], []
    for c in chunks(text, "deva", extra=extra):
        parts.append(speak_chunk(prefix, c["say"], c["deva"], ref, stats))
        parts.append(np.zeros(int(SR * c["pause"]), np.float32))
    parts = parts[:-1] or [np.zeros(int(SR * 0.1), np.float32)]  # the line's own end pause is added by tts.py
    sf.write(out, np.concatenate(parts), SR, subtype="PCM_16")
    return stats


def main():
    srv = start_server()
    signal.signal(signal.SIGTERM, lambda *_: (srv.terminate(), sys.exit(0)))
    try:
        anchor_codes, ref = load_anchor()
        # The anchor clip is only a scoring reference. Feeding it to the model as a prefix scrambled the speech,
        # so it stays off unless VEENA_ANCHOR_PREFIX=1.
        prefix = prefix_ids(anchor_codes) if os.environ.get("VEENA_ANCHOR_PREFIX") == "1" else []
        print(json.dumps({"ready": True, "voice": VOICE}), flush=True)
        for line in sys.stdin:
            if not line.strip():
                continue
            try:
                req = json.loads(line)
                stats = speak(prefix, ref, req["text"], req["out"], req.get("pronounce"))
                print(json.dumps({"ok": True, "chunks": stats}, ensure_ascii=False), flush=True)
            except Exception as e:  # keep serving; tts.py decides what to do
                print(json.dumps({"ok": False, "error": str(e)}), flush=True)
    finally:
        srv.terminate()
        try:
            srv.wait(timeout=20)
        except Exception:
            srv.kill()


if __name__ == "__main__":
    main()
