import os,sys
from multiprocessing import Pool
from PIL import Image
orig=os.path.expanduser('~/img-orig/brandimg'); dstroot=os.path.expanduser('~/forge/public/brandimg')
def job(a):
    src,dst=a
    try:
        im=Image.open(src); im.load()
        if max(im.size)>2400: im.thumbnail((2400,2400),Image.LANCZOS)
        if im.mode not in('RGB','RGBA'): im=im.convert('RGBA' if 'transparency' in im.info or im.mode in('LA','P') else 'RGB')
        im.save(dst+'.tmp','WEBP',quality=92,method=5,exact=True); os.replace(dst+'.tmp',dst); return 1
    except Exception as ex: print('FAIL',src,ex,flush=True); return 0
jobs=[]
for d,_,fs in os.walk(orig):
    for f in fs:
        b,e=os.path.splitext(f)
        if e.lower() in('.jpg','.jpeg','.png'):
            rel=os.path.relpath(d,orig); jobs.append((os.path.join(d,f),os.path.join(dstroot,rel,b+'.webp')))
print(len(jobs),flush=True)
with Pool(4) as p: n=sum(p.imap_unordered(job,jobs,chunksize=20))
print('DONE',n,flush=True)
