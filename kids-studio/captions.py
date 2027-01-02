"""python captions.py RUN OUT.srt   the sung words as captions, one line of the song at a time"""
import json, os, sys, re
t = json.load(open(os.path.expanduser(f"~/.cache/kidsong/out/{sys.argv[1]}/timeline.json"))); L = []
for s, d, who, x in t["sung"]:
    w, _, part = x.partition("/"); new = part in ("", "0")
    if not L or s - L[-1][1] > .12 or len(L[-1][2]) >= 7 and new or who != L[-1][3] or s - L[-1][0] >= 2.2 and new: L.append([s, s + d, [], who])
    if new: L[-1][2].append(w)
    L[-1][1] = s + d
tc = lambda s: f"{int(s // 3600):02}:{int(s // 60 % 60):02}:{int(s % 60):02},{int(s % 1 * 1000):03}"
with open(sys.argv[2], "w") as f:
    for i, (a, b, w, who) in enumerate(L):
        b = max(b, a + .9); b = min(b, L[i + 1][0]) if i + 1 < len(L) else b; x = re.sub(r" (who's|come and|cat goes|is it small)", r", \1", " ".join(w)); x = re.sub(r"(\w+)(?= \1\b)", r"\1,", x); x = x[0].upper() + x[1:] + ("?" if re.match(r"who|what|is it", x) or "who's" in w else "!" if who.startswith("pal") or len(w) < 4 else "")
        f.write(f"{i + 1}\n{tc(a)} --> {tc(b)}\n{x}\n\n")
