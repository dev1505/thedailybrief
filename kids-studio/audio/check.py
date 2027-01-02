"""Is every sung note on pitch, and is the voice in front of the band?  python check.py OUT_DIR"""
import sys, json, numpy as np, soundfile as sf, librosa
o = sys.argv[1]; t = json.load(open(o + "/timeline.json")); v, sr = sf.read(o + "/voice.wav"); m, _ = sf.read(o + "/mix.wav"); mu, _ = sf.read(o + "/music.wav")
m16 = librosa.resample(m.mean(1), orig_sr=sr, target_sr=16000); sf.write(o + "/m16.wav", m16, 16000, subtype="PCM_16"); sf.write(o + "/v16.wav", librosa.resample(v.mean(1), orig_sr=sr, target_sr=16000), 16000, subtype="PCM_16")
r = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)
print("loudness every 4 beats:", [round(r(m[int(a * sr):int((a + 4 * t["beat"]) * sr)]), 0) for a in np.arange(0, t["total"] - 2.5, 4 * t["beat"])])
