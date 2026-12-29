import re, os, shutil, glob
for fam in ['shop','fintech','booking','learn','social','chat','media']:
    root=f'/tmp/xf_{fam}'
    assets=set()
    for p in glob.glob(root+'/**/*',recursive=True):
        if not os.path.isfile(p) or 'node_modules' in p or p.endswith(('.png','.jpg','.jpeg','.svg','.webp','.gif')): continue
        try: c=open(p,encoding='utf-8',errors='ignore').read()
        except: continue
        for m in re.finditer(r'/(?:emoji|mascots|brandlogos|brandimg)/[\w./-]+\.(?:svg|png|jpe?g|webp|gif)',c):
            assets.add(m.group(0))
    n=0
    for a in assets:
        src='public'+a; dst=root+'/public'+a
        if os.path.exists(src):
            os.makedirs(os.path.dirname(dst),exist_ok=True)
            if not os.path.exists(dst): shutil.copy2(src,dst); n+=1
        else: print('MISSING IN REPO',fam,a)
    print(fam,'assets referenced',len(assets),'copied',n)
