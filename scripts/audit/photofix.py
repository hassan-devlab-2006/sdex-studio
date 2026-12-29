import json, os, glob
hidden=[]
for d in ['fastfood','cafes','restaurants']:
    for f in sorted(glob.glob(f'src/brands/{d}/*.json')):
        b=json.load(open(f)); bid=b['id']
        own=[p for p in glob.glob(f'public/brandimg/{bid}/**/*.*', recursive=True) if os.path.isfile(p)]
        # strip shared/generic refs from data everywhere
        changed=False
        h=(b.get('hero') or {})
        def bad(u): return not u or '_generic' in str(u)
        if not own:
            hidden.append(bid)
        # hero: keep if own local; else set to best own photo (prefer *hero*, else largest jpg); else remove
        cur=h.get('image')
        if not (isinstance(cur,str) and cur.startswith(f'/brandimg/{bid}/') and os.path.exists('public'+cur)):
            if own:
                pref=[p for p in own if 'hero' in os.path.basename(p).lower()]
                cand=pref or own
                best=max(cand, key=os.path.getsize)
                h['image']='/'+os.path.relpath(best,'public').replace(os.sep,'/')
                changed=True
            elif 'image' in h:
                del h['image']; changed=True
        for c in b.get('categories',[]):
            for it in c.get('items',[]):
                u=it.get('image')
                if u and ('_generic' in u or (u.startswith('/brandimg/') and not u.startswith(f'/brandimg/{bid}/'))):
                    del it['image']; changed=True
        if changed: json.dump(b,open(f,'w'),indent=1,ensure_ascii=False)
json.dump(sorted(hidden),open('src/factory/hidden-brands.json','w'),indent=0)
print('hidden:',len(hidden))
print('heroes set/cleaned; sample:')
for d in ['fastfood','restaurants']:
    for f in sorted(glob.glob(f'src/brands/{d}/*.json'))[:3]:
        b=json.load(open(f)); print(' ',b['id'],(b.get('hero') or {}).get('image'))
