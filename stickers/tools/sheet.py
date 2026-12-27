# شيت الطباعة: عرض 28 سم، 600 DPI، خلفية شفافة. 5 سم: كل تصميم مرة، والنادر (الإطار الذهبي) ما يتكرر. ويا --3cm: كل تصميم 3 مرات، و--cut المفرغة بلا حواف (3 سم)
from PIL import Image
import glob,random,sys
import os; os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../work'))
CUT='--cut' in sys.argv; S3=CUT or '--3cm' in sys.argv; HM=30 if S3 else 50; N=3 if S3 else 1; IN,OUT=('cut3','sheet3cut') if CUT else ('out3','sheet3') if S3 else ('out','sheet')
DPI=600; mm=DPI/25.4; SW=round(280*mm); M=5; G=2.6; H=round(HM*mm); use=280-2*M
EXTRA={'01','02','03','11','12','13','16','31','32','33','34','36','37','38','39'};  # اللي ينكررون إذا بقى مكان
idn=lambda p:p.split('/')[-1][:2]
ps=sorted(glob.glob(IN+'/*.png')); w={p:Image.open(p).width/(1200/25.4) for p in ps}
fill=lambda row:sum(w[p] for p in row)+G*(len(row)-1)
def pack(R,seeds):
    best=None
    for seed in range(seeds):
        r=random.Random(seed); items=sorted(ps*N,key=lambda p:-w[p]+r.random()*8); rows=[[] for _ in range(R)]; ok=True
        for p in items:
            c=[x for x in rows if fill(x+[p])<=use and p not in x]
            if not c: ok=False;break
            (min if r.random()<.5 else max)(c,key=fill).append(p)
        if not ok: continue
        ex=[]
        for x in ([] if S3 else rows):
            for p in sorted(ps,key=lambda q:-w[q]):
                if p not in x and idn(p) in EXTRA and ex.count(p)<1 and fill(x+[p])<=use: x.append(p); ex.append(p)
        sc=(sum(map(len,rows)),-max(use-fill(x) for x in rows))
        if best is None or sc>best[0]: best=(sc,[x[:] for x in rows],ex)
    return best
R=10 if S3 else 4
while not (b:=pack(R,400 if S3 else 3000)): R+=1
rows=b[1]; print('rows',R,b[0],'extra',[idn(p) for p in b[2]])
CH={'01':'l','02':'l','03':'l','04':'l','36':'l','29':'l','32':'y','31':'y','33':'y','34':'y','35':'y','39':'y','38':'l','05':'n','06':'n','07':'n','08':'i','09':'i','10':'n','11':'c','12':'c','13':'c','14':'c','30':'c','15':'b','16':'b','37':'b','17':'m','18':'m','19':'d','20':'d','25':'d','26':'d','21':'o','22':'o','23':'g','24':'g','27':'g','28':'z'}
def adj(rows):
    t=0
    for i,x in enumerate(rows):
        t+=3*sum(CH[idn(a)]==CH[idn(c)] for a,c in zip(x,x[1:]))
        if i: t+=sum(CH[idn(a)]==CH[idn(c)] for a,c in zip(x,rows[i-1]))
        for p in x:
            if any(p in y for y in rows[max(0,i-1):i]): t+=2
    return t
r=random.Random(5); cur=[x[:] for x in rows]; s=adj(cur)
for _ in range(30000 if S3 else 40000):
    n=[x[:] for x in cur]
    if r.random()<.15: r.shuffle(n)
    else:
        x=r.choice(n); i,j=r.randrange(len(x)),r.randrange(len(x)); x[i],x[j]=x[j],x[i]
    t=adj(n)
    if t<=s: cur,s=n,t
    if s==0: break
SH=round((2*M+R*HM+(R-1)*3)*mm); S=Image.new('RGBA',(SW,SH),(255,255,255,0)); ims={}
for i,x in enumerate(cur):
    gap=(use-sum(w[p] for p in x))/(len(x)-1); X=M; y=round((M+i*(HM+3))*mm)
    for p in x:
        if p not in ims:
            im=Image.open(p); h=round(im.height/2) if CUT else H; t=im.convert('RGBa').resize((round(im.width*h/im.height),h),Image.LANCZOS).convert('RGBA')
            if CUT: t.putalpha(t.getchannel('A').point(lambda v:255*(v>127)))   # شفافية حادة: الحبر الأبيض ما يطلع هالة
            ims[p]=t
        S.paste(ims[p],(round(X*mm),y+(H-ims[p].height)//2)); X+=w[p]+gap
    print(len(x),'gap %.1f'%gap,[idn(p) for p in x])
S.save(OUT+'.png',dpi=(DPI,DPI)); print('clash',s,S.size,'%.1f x %.1f cm'%(SW/mm/10,SH/mm/10))
pv=S.convert('RGBa').resize((1800,round(1800*SH/SW)),Image.LANCZOS).convert('RGBA'); bg=Image.new('RGB',pv.size,(196,205,214)); bg.paste(pv,(0,0),pv); bg.save(OUT+'-prev.png')
