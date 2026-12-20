# CPU resource profile (measured 2026-12-18, idle machine, no renders run for this audit)

## 1. Machine (from `lscpu`, `free -h`, `df -h`, `uptime`)

| Item | Value |
|---|---|
| CPU | 11th Gen Intel Core i5-11300H @ 3.10 GHz, 4 cores / 8 threads, 1 socket |
| RAM | 7.6 GiB total (WSL2 cap), 6.9 GiB available at idle; swap 2.0 GiB (0 used) |
| GPU | none used / none needed (WSL2) |
| Disk | `/` 1007 G, 936 G free (3 % used); `/mnt/c` 146 G, **28 G free (82 % used)** |
| Load at audit | 0.45 / 0.13 / 0.04 (up 19 min) |
| Node | v24.18.0 |
| Python | 3.13.5 (system). **No `video-engine/.venv`** → `util.ts` `PYTHON` falls back to `python3`; it has edge_tts 7.4.2, ddgs, PIL, pydantic, trafilatura; **no faster_whisper** |
| ffmpeg | 7.1.6 (Debian) |
| Browser | Chromium 156.0.8078.149 at `/usr/bin/chromium` (picked by `util.ts` `CHROME`) |
| Other | `uv` in `~/.local/bin`; **no `~/.local/share/daily-brief/`** (no Pocket/Kokoro/Veena/Gemma installs) |

Note: `.claude/skills/daily-brief-producer/SKILL.md` and `docs/voice-options.md` describe an i7-12700T / 20 threads /
~30 GB PC; their speed figures do not apply here. `.claude/skills/video-audio/SKILL.md` does name the i5-11300H.

## 2. What the engine already does about load (`src/health.ts`)

- `beGentle()`: own priority nice ≥ 10, `ionice -c 3` (children inherit).
- `cleanLeftovers()`: kills orphaned headless Chromium with a `brief-chrome-*` profile whose node parent is gone;
  removes `/tmp/brief-chrome-*`, `/tmp/brief-job-*` older than 1 h.
- `waitForRoom(stage)`: waits ≤ 600 s while `memAvail < minMemGB` (check 2 GB, render 3 GB) or load1 > 0.85 × cpus
  (= 6.8 here).
- `safeWorkers(asked)` = min(asked, ⌊(memAvail − 3)/1.2⌋, ⌊cpus/3⌋). On this box ⌊8/3⌋ = **2 max**, and at 6.9 GB
  free the memory term is 3, so `--workers 2` (CLI default) is the ceiling; at < 5.4 GB free it drops to 1.
- Voice: `tts.py` gets `concurrency: 3` per call, `BATCH = 6` groups per call (`voice.ts`); local workers use
  `BRIEF_TTS_THREADS` (default 4) / `VEENA_THREADS` (default ⌊cpus/2⌋ clamped 2–8 = 4).

## 3. Measured render throughput (Dune run on this machine, from `status.json` timestamps)

The render stage's start record is overwritten when it finishes, so each figure is the wall time from the edition's
`audio:<ed>` done to `render:<ed>` done (includes thumbnails + kit, a few seconds). Worker count was not recorded by
that (older) code; the CLI default was 2.

| Edition | Video length | Frames (30 fps) | Wall | ≈ fps |
|---|---|---|---|---|
| `hi` (16:9, streamer) | 227.4 s | 6 823 | 36 min 0 s | **3.2** |
| `hi-short` (9:16) | 53.8 s | 1 613 | 4 min 12 s | **6.4** |
| `en-short` (9:16) | 59.0 s | 1 769 | 3 min 17 s | **9.0** |
| `en` (16:9, Dec-17 redo) | 186.6 s | 5 599 | interrupted | — |

Rule of thumb today: a 3–4 min 16:9 video ≈ 28–38 min of capture+encode; a 60 s Short ≈ 3–4 min. Matches the
"3–6 fps with --workers 2" figure for 16:9; Shorts were faster in this run. PENDING.md 7a reports **load 9.6 with 2
workers** on the know-before-Doomsday render (that run folder is not on this machine) — above the 6.8 threshold
`waitForRoom` uses. Other Dune stage gaps (same timestamps): check (`inspect()` stills + probes) 8–63 s, mix 8–37 s
per edition; `voice:en` took ~6 s after `validate:en` because the edge clips were cached. A cold voice stage was not
measured.

## 4. Cost per stage (where RAM/CPU go)

| Stage | Process | CPU | RAM (source) |
|---|---|---|---|
| research / images | node fetch + `python3 ingest.py` | light, network-bound | small; Wikimedia paced 1 s with 5/15/30 s back-off (commit `20d41a8`) |
| voice (edge) | `python3 tts.py` + ffmpeg decode | light; network-bound | small |
| voice (Pocket `jean`, if installed) | `voice_worker.py`, 4 threads, + faster-whisper base.en | 4 threads busy | ~1.2 GB (`setup-english-voice.sh`); ~3× real time on the i7 (`voice-options.md`), unmeasured here |
| voice (Veena, if installed) | llama-server Q5_K_M 2.8 GB + SNAC (torch CPU) | ≈ all cores | ~3 GB; "≈5× slower than real time on a 12-core" (`setup-hindi-voice.sh`) → expect worse on 4 cores, unmeasured |
| Hinglish LLM (if installed) | llama-server Gemma 3 4B | all cores | ~3.5 GB while writing (`setup-hinglish.sh`); started and stopped around the rewrite |
| check | 1 headless Chromium (`inspect()`) | 1–2 cores | waits for ≥ 2 GB free |
| mix | ffmpeg (two-pass loudnorm) | 1 core, seconds | small |
| render | N × (Chromium + libx264 `-preset medium -crf 17`) | ~3 cores per worker by `safeWorkers` heuristic | ~1.2 GB per worker (heuristic) + 3 GB headroom |

## 5. Recommendations (to be benchmarked, not assumed)

1. **Benchmark 1 vs 2 workers** on one fixed 30 s slice (spec §18.3): record fps, peak load, peak RSS, and whether the
   desktop stays usable. Keep 2 only if ≥ 25 % faster and load stays < 6.8.
2. Try `BRIEF_CHROME_FLAGS="--disable-gpu"` (drop `--enable-gpu --ignore-gpu-blocklist` from `capture.ts:45`) in the same
   benchmark; on a GPU-less WSL2 box Chromium uses software paths either way.
3. Try `-preset veryfast` (or `faster`) for the per-chunk x264 encode in the benchmark; each 10 s chunk is encoded once
   and the chunks are joined with `-c copy`, so the preset is the only encode cost — measure size/quality first.
4. Never overlap a local TTS model (Pocket 1.2 GB / Veena 3 GB / Gemma 3.5 GB) with a render: 7.6 GB cannot hold
   Veena + 2 render workers + 3 GB headroom.
5. Disk: renders and caches live on `/` (936 G free) — fine. `/mnt/c` is 82 % full: do not put caches or models there.
6. Record this profile automatically at run start (spec §18.1): extend `health()` / `doctor` output into the new run
   state (in progress this session: `src/runstate.ts`).
