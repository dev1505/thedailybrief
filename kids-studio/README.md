# Kids studio: The Peekaboo Bus

Own tool for the kids channel, apart from the Daily Brief engine. Everything on screen is built in code (three.js), the song is made here too.

| Step | Command (in this folder) |
| --- | --- |
| Song | `PY=~/.cache/kidsong/venv/bin/python; $PY audio/song.py episodes/ep1.json ~/.cache/kidsong/out/ep1` (add `short` and `ep1s` for the Short) |
| Look at moments | `node sheet.mjs ep1 960 540 OUT.jpg 4 b0 b13 b25 30.5` (`b` = beat, else seconds) |
| Render | `../bin/studio heavy node render.mjs ep1 1920 1080 long.mp4` (about 50 ms a picture); Short: `ep1s 1080 1920` |
| Check | `$PY check.py long.mp4`: flashing, frozen pictures, darkness |
| Captions | `python3 captions.py ep1 long.srt` |
| Thumbnails, icon, banner | `node still.mjs episodes/ep1.stills.json` |

- `episodes/*.json`: order, colours, animals, sounds, places. `audio/song.py`: melody and band. `audio/vox.py`: the singer.
- `scene/clay.js` shapes, `animals.js` characters, `props.js` eggs and bus, `world.js` the planet, `film.js` camera and acting.
- A new animal needs a shape in `animals.js`, a seat in `props.js` and a sound in `song.py`. Each song also needs its own idea, not only other animals.
- Rules: nothing scary, no brands or known characters, flash check: never more than 3 together in a second, big camera sweeps at least 1.3 s, one word on screen at a time.
- Setting up again on another PC: `npm ci`, a Python venv with kokoro, pyworld, librosa, soundfile, scipy, tinysoundfont; the FluidR3 soundfont; the sounds named in the film's `image-rights.txt`.
