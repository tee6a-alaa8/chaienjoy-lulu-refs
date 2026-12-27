# تجهيز الملصقات للطباعة UV DTF: ارتفاع 5 سم بالضبط (أو 3 سم ويا --3cm)، 1200 DPI، حافة بيضة وشريط الاسم
import cv2,numpy as np,sys
import os; os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../work'))
[os.makedirs(d,exist_ok=True) for d in('out','out3')]
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
S3='--3cm' in sys.argv; X='-s' if S3 else ''; OUT='out3' if S3 else 'out'
DPI=1200; mm=DPI/25.4; H=round((30 if S3 else 50)*mm); P=round(2*mm)
BW,BG,CL,GR,PW=(1.0,1.4,1.15,.8,16.5) if S3 else (1.25,1.75,1.6,1.05,23.5)  # الحافة، حافة النادر، سد الفراغات، سمك الذهبي، عرض الشريط (ملم)
CFG={ # لون الشريط، تداخل الشريط ويا الرسمة، إزاحة أفقية، قص من تحت
'01-lulu-macaron':('rose',.45,.02,1),'02-lulu-love':('red',.10,.06,1),'03-lulu-luna':('matcha',.60,.0,1),'04-peek-trio':('rust',.10,0,1),
'05-noor-selfie':('rose',.60,.06,.80),'06-noor-moon':('gold',.12,-.10,1),'07-noor-queen':('red',.40,0,1),'08-lin-bouquet':('rose',.55,0,.90),
'09-lin-twirl':('rose',.10,.02,1),'10-besties':('lav',.55,0,.93),'11-luna-cup':('brown',.18,0,1),'12-luna-bow':('rose',.35,.0,1),
'13-luna-berry':('red',.30,0,1),'14-luna-nap':('lav',.50,0,1),'15-bunduq-float':('rust',.35,0,1),
'16-bunduq-tulips':('rose',.25,0,1),'17-mimi-cake':('rose',.35,0,1),'18-mimi-boba':('rose',.35,0,1),
# القديمة محدّثة
'19-dj-panda':('lav',.40,-.04,.925),'20-dj-chill':('matcha',.30,0,1),'21-boy-cookies':('rust',.35,0,1),'22-boy-cup':('red',.25,0,1),
'23-girl-macaron':('rose',.35,0,1),'24-girl-fruit':('gold',.12,0,1),'25-original-trio':('red',.55,0,1),'26-dj-lulu-party':('matcha',.55,0,.93),
'27-girl-lulu':('rose',.55,0,1),'28-badge':(None,0,0,1),
# النادرة بالإطار الذهبي
'29-gold-lulu':('gold',.30,0,1),'30-gold-luna':('gold',.40,0,1),
# ياسمين (أم لولو) بخمس لبسات، ولولو باللبسة الخضرة
'31-yasmin-fan':('lav',.45,0,1),'32-yasmin-lulu':('matcha',.55,0,1),'33-yasmin-cozy':('rose',.50,0,1),'34-yasmin-dance':('gold',.12,0,1),
'35-yasmin-noor':('lav',.55,0,1),'36-lulu-jump':('rust',.20,0,1),
# المشاريب: الاسم الرسمي بالمنيو
'37-drink-caramel':('caramel',.50,-.05,1),'38-drink-mango':('mango',.45,0,1),'39-drink-jasmine':('jasmine',.50,0,1)}
DRINK={'37-drink-caramel','38-drink-mango','39-drink-jasmine'}
GOLD={'29-gold-lulu','30-gold-luna'}
FLAT={'03-lulu-luna','05-noor-selfie','08-lin-bouquet','10-besties','25-original-trio','26-dj-lulu-party','27-girl-lulu','32-yasmin-lulu','35-yasmin-noor','19-dj-panda','33-yasmin-cozy'}
disk=lambda r:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))
def clean(im,crop):
    a=np.array(im).astype(np.float32); al=a[...,3]; al[al<20]=0; al=np.clip((al-20)*255/(245-20),0,255)
    m=(al>100).astype(np.uint8); m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,disk(6))
    n,lab,st,_=cv2.connectedComponentsWithStats(m); big=st[1:,4].max(); keep=np.isin(lab,[i for i in range(1,n) if st[i,4]>.02*big])
    keep=cv2.dilate(keep.astype(np.uint8),disk(8)); al*=keep; a[...,3]=al
    ys,xs=np.where(al>100); a=a[ys.min():ys.max()+1,xs.min():xs.max()+1]
    if crop<1:
        a=a[:round(a.shape[0]*crop)]; xs=np.where((a[...,3]>100).any(0))[0]; a=a[:,xs.min():xs.max()+1]
    return a
def roundcut(a,r):
    # زوايا مدورة للقص المستوي من تحت، على عرض الجسم الفعلي
    h=a.shape[0]; row=np.where(a[h-3,:,3]>100)[0]; x0,x1=row.min(),row.max()+1; r=min(r,(x1-x0)//3)
    yy,xx=np.mgrid[h-r:h,0:a.shape[1]].astype(np.float32); cy=h-r
    for cx,side in((x0+r,-1),(x1-r,1)):
        d=np.hypot(xx-cx,yy-cy); out=((xx-cx)*side>0); a[h-r:h,:,3]*=np.where(out,np.clip(r-d+.5,0,1),1)
    return a
def rs(a,w,h):
    a=a.copy(); a[...,:3]*=a[...,3:]/255; a=cv2.resize(a,(w,h),interpolation=cv2.INTER_AREA if h<a.shape[0] else cv2.INTER_CUBIC); a=np.clip(a,0,255)
    return a  # ألوان مضروبة بالشفافية
def over(dst,src,x,y):
    h,w=src.shape[:2]; d=dst[y:y+h,x:x+w]; d[:]=src+d*(1-src[...,3:]/255)
def gold(h,w):
    # تدرج ذهبي معدني مايل للإطار النادر
    yy,xx=np.mgrid[0:h,0:w].astype(np.float32); t=((xx*.8+yy)/(w*.8+h)*2.6)%1
    st=np.array([0,.18,.36,.5,.64,.82,1]); c=np.array([[176,116,22],[236,184,66],[255,238,170],[246,204,92],[196,134,30],[250,218,120],[176,116,22]],np.float32)
    return np.dstack([np.interp(t,st,c[:,i]) for i in range(3)]).astype(np.float32)
def make(name):
    B=round((BG if name in GOLD else BW)*mm)
    col,ov,dx,crop=CFG[name]; raw=Image.open(f'raw/{name}.png').convert('RGBA')
    if col is None:   # شعار الدائرة: الكتابة بخطوط الهوية فوق القرص الفارغ
        t=Image.open(f'badge-text{X}.png').convert('RGBA'); k=(.56 if S3 else .54)*raw.width/t.width; t=t.resize((round(t.width*k),round(t.height*k)),Image.LANCZOS); raw.alpha_composite(t,(round(.501*raw.width-t.width/2),round(.605*raw.height-t.height/2)))
    a=clean(raw,crop)
    if name in FLAT: a=roundcut(a,round(a.shape[0]*.07))
    pw=round(PW*mm); pill=np.array(Image.open(f'pill-{col or "rust"}{X}.png').convert('RGBA')).astype(np.float32); pw=round(pill.shape[1]/4/(29 if S3 else 24)*mm) if name in DRINK else pw; ph=round(pw*pill.shape[0]/pill.shape[1]); pill=rs(pill,pw,ph)
    if col is None: pill*=0; ov=1
    ah=H-2*B-round(ph*(1-ov)); aw=round(ah*a.shape[1]/a.shape[0]); scale=ah/a.shape[0]; art=rs(a,aw,ah)
    W=max(aw,pw)+2*(B+P); C=np.zeros((H+2*P,W,4),np.float32); ax=(W-aw)//2; ay=P+B
    over(C,art,ax,ay)
    bot=np.where(art[-round(ah*.12):,:,3].max(0)>100)[0]; cx=ax+(bot.min()+bot.max())//2+round(dx*aw)
    px=int(np.clip(cx-pw//2,P+B,W-P-B-pw)); py=P+B+ah-round(ph*ov)
    m=(C[...,3]>128).astype(np.uint8); m=cv2.morphologyEx(m,cv2.MORPH_OPEN,disk(round(.22*mm)))   # الشوارب الرفيعة ما تدخل بالحافة
    pm=np.zeros_like(m); pm[py:py+ph,px:px+pw]=pill[...,3]>128
    m=cv2.dilate(m|pm,disk(B)); r=round(CL*mm); q=cv2.copyMakeBorder(m,r,r,r,r,cv2.BORDER_CONSTANT); q=cv2.morphologyEx(q,cv2.MORPH_CLOSE,disk(r))[r:-r,r:-r]
    cs,_=cv2.findContours(q,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); q=np.zeros_like(q); cv2.drawContours(q,[max(cs,key=cv2.contourArea)],-1,1,-1)
    s=cv2.GaussianBlur(q.astype(np.float32),(0,0),.22*mm); s=np.clip((s-.5)*14+.5,0,1)      # حافة ناعمة وحادة
    # ظل خفيف جوه الحافة البيضة يفصل الشريط عن الرسمة
    ring=np.zeros((*C.shape[:2],4),np.float32); rp=cv2.dilate(pm,disk(round(.45*mm))).astype(np.float32); rp=cv2.GaussianBlur(rp,(0,0),2); ring[...]=(rp*255)[...,None]
    over(C,ring,0,0); over(C,pill,px,py)
    F=C+255*(1-C[...,3:]/255); F[...,3]=255
    if name in GOLD:
        d=cv2.distanceTransform((s>.5).astype(np.uint8),cv2.DIST_L2,5); k=np.clip(GR*mm-d+.5,0,1)[...,None]; F[...,:3]=F[...,:3]*(1-k)+gold(*d.shape)*k
    F*=s[...,None]
    al=F[...,3:]; rgb=np.where(al>0,F[...,:3]*255/np.maximum(al,1e-3),255)
    out=np.dstack([np.clip(rgb,0,255),al]).round().astype(np.uint8)
    ys,xs=np.where(out[...,3]>127); out=out[ys.min():ys.max()+1,xs.min():xs.max()+1]
    im=Image.fromarray(out,'RGBA'); w=round(im.width*H/im.height); im=im.resize((w,H),Image.LANCZOS) if im.height!=H else im
    im.save(f'{OUT}/{name}.png',dpi=(DPI,DPI),optimize=False)
    print(name,im.size,'%.1f x %.1f mm'%(im.width/mm,im.height/mm),'art scale %.2f'%scale,flush=True)
if __name__=='__main__':
    import os
    from multiprocessing import Pool
    cv2.setNumThreads(1)
    with Pool(min(4,os.cpu_count())) as p: p.map(make,[a for a in sys.argv[1:] if a[0]!='-'] or [k for k in CFG if os.path.exists(f'raw/{k}.png')],chunksize=1)
