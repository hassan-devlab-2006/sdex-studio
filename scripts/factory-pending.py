# Moves brands that fail the library gate into src/brands-pending/<domain>/ (never deletes). Run, then factory-index.
import json,glob,os,shutil
MIN_V,MIN_PH=5,3
moved={}
for p in sorted(glob.glob("src/brands/*/*.json")):
    d=json.load(open(p)); items=[i for c in d["categories"] for i in c["items"]]
    nv=sum(1 for i in items if i.get("v")); ph=sum(1 for i in items if i.get("image"))+(1 if d["hero"].get("image") else 0)
    if nv>=MIN_V or (ph>=MIN_PH and len(items)>=3): continue
    dst=f"src/brands-pending/{d['domain']}"; os.makedirs(dst,exist_ok=True); shutil.move(p,dst+"/"+os.path.basename(p)); moved.setdefault(d["domain"],[]).append(d["name"])
for k,v in moved.items(): print("pending",k,len(v))
