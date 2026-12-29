import json, os, glob, collections
domains = sorted(os.listdir('src/brands'))
use = collections.defaultdict(list)   # image path -> [(domain,id)]
hero_state = {}
for d in domains:
    for f in sorted(glob.glob(f'src/brands/{d}/*.json')):
        b = json.load(open(f)); bid = b['id']
        paths = []
        h = (b.get('hero') or {}).get('image')
        def add(u, where):
            if u: paths.append((u, where)); use[u].append((d, bid))
        add(h, 'hero')
        add((b.get('logo') or {}).get('image'), 'logo')
        for c in b.get('categories', []):
            for it in c.get('items', []): add(it.get('image'), 'item')
        own = isinstance(h, str) and h.startswith(f'/brandimg/{bid}/') and os.path.exists('public' + h)
        hero_state[(d, bid)] = ('own' if own else f'not-own({str(h)[:60]})')
# shared paths
shared = {u: ids for u, ids in use.items() if len(set(ids)) > 1}
print("== SHARED image paths across brands:", len(shared))
for u, ids in sorted(shared.items(), key=lambda kv: -len(kv[1]))[:15]:
    print(f"  {u} <- {len(set(ids))} brands, e.g. {sorted(set(ids))[:4]}")
print()
for d in domains:
    ks = [(dd, i) for (dd, i) in hero_state if dd == d]
    if not ks: continue
    keep = [i for (dd, i) in ks if hero_state[(dd, i)] == 'own']
    drop = [i for (dd, i) in ks if hero_state[(dd, i)] != 'own']
    print(f"{d}: keep {len(keep)} delete {len(drop)}")
    if drop: print("  DELETE:", ",".join(drop))
