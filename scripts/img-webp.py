import os,sys
from PIL import Image
root=os.path.expanduser('~/forge/public/brandimg')
n=0;saved=0
for d,_,fs in os.walk(root):
    for f in fs:
        b,e=os.path.splitext(f)
        if e.lower() not in ('.jpg','.jpeg','.png'): continue
        src=os.path.join(d,f); dst=os.path.join(d,b+'.webp')
        if os.path.exists(dst): continue
        try:
            im=Image.open(src); im.load()
            if max(im.size)>1600: im.thumbnail((1600,1600),Image.LANCZOS)
            if im.mode not in('RGB','RGBA'): im=im.convert('RGBA' if 'transparency' in im.info or im.mode in('LA','P') else 'RGB')
            im.save(dst+'.tmp','WEBP',quality=78,method=4); os.rename(dst+'.tmp',dst)
            n+=1; saved+=os.path.getsize(src)-os.path.getsize(dst)
        except Exception as ex: print('FAIL',src,ex,flush=True)
        if n%200==0: print(n,saved//1048576,'MB saved',flush=True)
print('DONE',n,saved//1048576,'MB saved',flush=True)
