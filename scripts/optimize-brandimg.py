#!/usr/bin/env python3
"""Re-encode public/brandimg in place, one top-level brand folder at a time, resumable.

Caps width at MAX_W (never below what a full-width preview needs), re-encodes WebP at QUALITY,
and skips any file that would not shrink by MIN_SAVING. Originals stay in git history.

Usage:
  python3 scripts/optimize-brandimg.py --list          # folders still to do
  python3 scripts/optimize-brandimg.py --apply golds pret ...
  python3 scripts/optimize-brandimg.py --apply --all --budget 100   # stop after ~100s
  python3 scripts/optimize-brandimg.py --report        # totals so far
"""
import io, json, os, sys, time
from concurrent.futures import ProcessPoolExecutor
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(os.path.dirname(HERE), "public", "brandimg")
REPORT = os.path.join(HERE, "brandimg-report.json")
MAX_W = 1280
QUALITY = 72
MIN_SAVING = 0.10
MIN_BYTES = 60000  # below this the gain is not worth the CPU; skip


def one(p):
    b = os.path.getsize(p)
    if b < MIN_BYTES:
        return {"file": p, "before": b, "after": b, "skipped": True}
    try:
        im = Image.open(p)
        if im.mode not in ("RGB", "RGBA"):
            im = im.convert("RGB")
        if im.width > MAX_W:
            im = im.resize((MAX_W, max(1, round(im.height * MAX_W / im.width))), Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, "WEBP", quality=QUALITY, method=4)
        d = buf.getvalue()
    except Exception as e:
        return {"file": p, "before": b, "after": b, "error": str(e)[:120]}
    if len(d) < b * (1 - MIN_SAVING):
        return {"file": p, "before": b, "after": len(d), "write": d}
    return {"file": p, "before": b, "after": b, "skipped": True}


def load():
    try:
        with open(REPORT) as f:
            return json.load(f)
    except Exception:
        return {"done": [], "rows": []}


def save(state):
    with open(REPORT, "w") as f:
        json.dump(state, f)


def main():
    args = sys.argv[1:]
    folders = sorted(d for d in os.listdir(ROOT) if os.path.isdir(os.path.join(ROOT, d)))
    state = load()
    done = set(state.get("done", []))
    if "--list" in args:
        print(json.dumps({"todo": [f for f in folders if f not in done], "done": len(done)}))
        return
    if "--report" in args:
        rows = state.get("rows", [])
        before = sum(r["before"] for r in rows)
        after = sum(r["after"] for r in rows)
        print(json.dumps({"folders_done": len(done), "files": len(rows),
                          "before_mb": round(before / 1048576, 1), "after_mb": round(after / 1048576, 1),
                          "saved_pct": round(100 * (1 - after / before), 1) if before else 0}))
        return
    apply = "--apply" in args
    budget = float(args[args.index("--budget") + 1]) if "--budget" in args else 1e9
    names = [a for a in args if not a.startswith("--") and (a in folders)]
    if "--all" in args:
        names = [f for f in folders if f not in done]
    t0 = time.time()
    rows = state.get("rows", [])
    for name in names:
        if time.time() - t0 > budget:
            break
        d = os.path.join(ROOT, name)
        files = [os.path.join(r, f) for r, _, fs in os.walk(d) for f in fs if f.lower().endswith(".webp")]
        with ProcessPoolExecutor() as ex:
            for res in ex.map(one, files, chunksize=8):
                if apply and "write" in res:
                    with open(res["file"], "wb") as fh:
                        fh.write(res.pop("write"))
                else:
                    res.pop("write", None)
                rows.append(res)
        done.add(name)
        state["done"], state["rows"] = sorted(done), rows
        save(state)
    before = sum(r["before"] for r in rows)
    after = sum(r["after"] for r in rows)
    print(json.dumps({"applied": apply, "folders_done": len(done), "files": len(rows),
                      "before_mb": round(before / 1048576, 1), "after_mb": round(after / 1048576, 1),
                      "saved_pct": round(100 * (1 - after / before), 1) if before else 0,
                      "seconds": round(time.time() - t0, 1)}))


if __name__ == "__main__":
    main()
