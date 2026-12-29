import json, os, glob
for d in ['fastfood','cafes','restaurants']:
    keep=[]; drop=[]; heroless=[]
    for f in sorted(glob.glob(f'src/brands/{d}/*.json')):
        b=json.load(open(f)); bid=b['id']
        own=sorted(glob.glob(f'public/brandimg/{bid}/**/*.*', recursive=True))
        own=[p for p in own if os.path.isfile(p)]
        h=(b.get('hero') or {}).get('image')
        hero_own = isinstance(h,str) and h.startswith(f'/brandimg/{bid}/') and os.path.exists('public'+h)
        if not own: drop.append(bid); continue
        keep.append((bid,len(own),hero_own))
        if not hero_own: heroless.append(bid)
    print(f"{d}: keep {len(keep)} delete {len(drop)}")
    print("  DELETE:", ",".join(drop) or "-")
    print("  keep w/o own hero (will set hero from own photo):", ",".join(heroless) or "-")
    low=[k for k in keep if k[1]<3]
    print("  kept with <3 own photos:", ",".join(f"{k[0]}({k[1]})" for k in low) or "-")
