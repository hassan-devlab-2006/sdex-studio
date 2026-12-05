"""Generator step: crop uniform near-white borders off food photos (cover tiles then fill). Idempotent.
Only crops when the outer ring of the picture is >=98% near-white and the content is under 85% of the frame."""
import os, json, glob, sys
from PIL import Image
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ids = set()
for d in ("restaurants", "fastfood", "cafes"):
    for f in glob.glob(f"{root}/src/brands/{d}/*.json"):
        try: ids.add(json.load(open(f))["id"])
        except Exception: pass
only = set(sys.argv[1:])
if not only: sys.exit("usage: trim_images.py <brand-id>... (originals are backed up to /tmp/trimbak first; check a contact sheet before keeping)")
import shutil
n = 0
for i in sorted(ids):
    if only and i not in only: continue
    for f in glob.glob(f"{root}/public/brandimg/{i}/*"):
        if not f.lower().endswith((".jpg", ".jpeg", ".png", ".webp")): continue
        try: im = Image.open(f).convert("RGB")
        except Exception: continue
        w, h = im.size
        if w < 120 or h < 120: continue
        px = im.load(); t = max(2, min(w, h) // 40)
        ring = [px[x, y] for x in range(0, w, 3) for y in list(range(0, t)) + list(range(h - t, h))] + [px[x, y] for y in range(0, h, 3) for x in list(range(0, t)) + list(range(w - t, w))]
        white = sum(1 for r, g, b in ring if min(r, g, b) >= 238) / len(ring)
        if white < 0.98: continue
        mask = im.point(lambda v: 255 if v < 238 else 0).convert("L") if False else None
        g = im.convert("L").point(lambda v: 255 if v < 238 else 0)
        bb = g.getbbox()
        if not bb: continue
        if (bb[2] - bb[0]) * (bb[3] - bb[1]) >= 0.85 * w * h: continue
        pad = int(0.03 * max(w, h))
        bb = (max(0, bb[0] - pad), max(0, bb[1] - pad), min(w, bb[2] + pad), min(h, bb[3] + pad))
        if bb[2] - bb[0] < 200 or bb[3] - bb[1] < 120: continue
        os.makedirs(f"/tmp/trimbak/{i}", exist_ok=True); shutil.copy(f, f"/tmp/trimbak/{i}/{os.path.basename(f)}")
        im.crop(bb).save(f, quality=92); n += 1
print("trimmed", n)
