# شيت الطباعة: عرض 28 سم، صفوف بارتفاع 5 سم، 600 DPI، خلفية شفافة
from PIL import Image
import glob
import os; os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../work'))
DPI=600; mm=DPI/25.4; SW=round(280*mm); M=5; G=3; H=round(50*mm)
ps=sorted(glob.glob('out/*.png')); ims={}
for p in ps:
    im=Image.open(p); ims[p]=im.convert('RGBa').resize((round(im.width*H/im.height),H),Image.LANCZOS).convert('RGBA')
w={p:ims[p].width/mm for p in ps}; use=280-2*M
def fill(row): return sum(w[p] for p in row)+G*(len(row)-1)
import random
best=None; R=5
for seed in range(6000):
    r=random.Random(seed); items=ps*2; r.shuffle(items); items.sort(key=lambda p:-w[p]+r.random()*6); rows=[[] for _ in range(R)]; ok=True
    for p in items:
        c=[x for x in rows if fill(x+[p])<=use and p not in x]
        if not c: ok=False;break
        min(c,key=fill).append(p) if r.random()<.6 else max(c,key=fill).append(p)
    if not ok: continue
    extra=0
    for x in rows:
        for p in sorted(ps,key=lambda q:-w[q]):
            if p not in x and fill(x+[p])<=use: x.append(p); extra+=1
    sc=(sum(map(len,rows)),-max(use-fill(x) for x in rows))
    if best is None or sc>best[0]: best=(sc,[x[:] for x in rows])
print(best[0]); rows=best[1]; r=random.Random(3)
def adj(rows):  # ما تتجاور نفس الشخصية قدر الإمكان
    k=lambda p:p.split('/')[-1].split('-')[1]; t=0
    for i,x in enumerate(rows):
        t+=sum(k(a)==k(b) for a,b in zip(x,x[1:]))*3
        if i: t+=sum(a==b for a,b in zip(x,rows[i-1]))*3
    return t
b=None
for _ in range(20000):
    c=[r.sample(x,len(x)) for x in rows]; r.shuffle(c); s=adj(c)
    if b is None or s<b[0]: b=(s,c)
    if s==0: break
rows=b[1]; SH=round((2*M+R*50+(R-1)*G)*mm); S=Image.new('RGBA',(SW,SH),(255,255,255,0))
for i,x in enumerate(rows):
    gap=(use-sum(w[p] for p in x))/(len(x)-1); X=M; y=round((M+i*(50+G))*mm)
    for p in x: S.paste(ims[p],(round(X*mm),y)); X+=w[p]+gap
    print(len(x),'gap %.1f'%gap,[p[7:-4] for p in x])
S.save('sheet.png',dpi=(DPI,DPI)); print(S.size,SH/mm)
pv=S.convert('RGBa').resize((1800,round(1800*SH/SW)),Image.LANCZOS).convert('RGBA'); bg=Image.new('RGB',pv.size,(196,205,214)); bg.paste(pv,(0,0),pv); bg.save('sheet-prev.png')
