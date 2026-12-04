#!/usr/bin/env python3
"""Caches remote images of brand JSONs into our own static folders so they never hotlink.
Usage: python3 scripts/factory-cache.py [domain]   (run from the project root)
 logo        -> public/brandlogos/<id>.<ext>      JSON path /brandlogos/<id>.<ext>
 hero/items  -> public/brandimg/<id>/<name>.<ext> JSON path /brandimg/<id>/<name>.<ext>
Only https URLs from a legitimately captured source (assets.sources). Retries 4x politely. On failure the URL is left in
the JSON, the file is skipped and listed as FAIL (move it to assets.missing and drop the image, never bypass a block).
Respect robots.txt: do not feed it URLs from disallowed paths."""
import json,subprocess,time,glob,os,sys,urllib.parse,re
UA="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
only=sys.argv[1] if len(sys.argv)>1 else "*"
OKEXT=(".svg",".png",".jpg",".jpeg",".gif",".webp")
def fetch(u,out):
    os.makedirs(os.path.dirname(out),exist_ok=True)
    for t in range(4):
        r=subprocess.run(["curl","-sSL","-A",UA,"-o",out,"-w","%{http_code} %{content_type}","--max-time","30",u],capture_output=True,text=True)
        code,_,ct=r.stdout.partition(" ")
        if code=="200" and os.path.getsize(out)>200 and ct.startswith("image/"): return True
        time.sleep(6)
    if os.path.exists(out): os.remove(out)
    return False
def ext(u,ct=""):
    e=os.path.splitext(urllib.parse.urlparse(u).path)[1].lower()
    return e if e in OKEXT else ".jpg"
ok=bad=0
for p in sorted(glob.glob(f"src/brands/{only}/*.json")):
    d=json.load(open(p)); ch=False
    def go(holder,key,out_base,url_prefix):
        global ok,bad,ch
        u=holder.get(key,"")
        if not u.startswith("http"): return
        e=ext(u)
        if fetch(u,out_base+e): holder[key]=url_prefix+e; ch=True; ok+=1
        else: bad+=1; print("FAIL",d["id"],u)
        time.sleep(2)
    go(d["logo"],"image",f"public/brandlogos/{d['id']}",f"/brandlogos/{d['id']}")
    if d["hero"].get("image"):
        go(d["hero"],"image",f"public/brandimg/{d['id']}/hero",f"/brandimg/{d['id']}/hero")
    n=0
    for c in d["categories"]:
        for i in c["items"]:
            n+=1
            slug=re.sub(r"[^a-z0-9]+","-",i["name"].lower()).strip("-")[:40] or "item"
            go(i,"image",f"public/brandimg/{d['id']}/{n:02d}-{slug}",f"/brandimg/{d['id']}/{n:02d}-{slug}")
    if ch: json.dump(d,open(p,"w"),ensure_ascii=False,indent=1)
print("cached",ok,"failed",bad)
