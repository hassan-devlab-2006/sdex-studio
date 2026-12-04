"""Writes src/factory/imgbg.json: edge colour of each food photo whose border is a plain colour (others stay cover-fit), so contain-fit tiles blend with the photo (no letterbox bands)."""
import os, json, glob
from PIL import Image
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ids = set()
for d in ("restaurants", "fastfood", "cafes"):
    for f in glob.glob(f"{root}/src/brands/{d}/*.json"):
        try: ids.add(json.load(open(f))["id"])
        except Exception: pass
out = {}
for i in sorted(ids):
    for f in sorted(glob.glob(f"{root}/public/brandimg/{i}/*")):
        if not f.lower().endswith((".jpg", ".jpeg", ".png", ".webp")): continue
        try:
            im = Image.open(f).convert("RGB"); im.thumbnail((64, 64)); w, h = im.size; px = im.load()
            ring = [px[x, 0] for x in range(w)] + [px[x, h - 1] for x in range(w)] + [px[0, y] for y in range(h)] + [px[w - 1, y] for y in range(h)]
            ch = [sorted(c[k] for c in ring)[len(ring) // 2] for k in range(3)]
            sd = max((sum((c[k] - ch[k]) ** 2 for c in ring) / len(ring)) ** 0.5 for k in range(3))
            if sd < 14: out[f"/brandimg/{i}/{os.path.basename(f)}"] = "#%02x%02x%02x" % tuple(ch)
        except Exception: pass
json.dump(out, open(f"{root}/src/factory/imgbg.json", "w"), separators=(",", ":"))
print(len(out))
