# نسخة مفرغة لـ UV DTF: الشخصية وحدها بلا حافة بيضة ولا شريط، ارتفاعها الصافي 3 سم، 1200 DPI، وشفافية حادة (0 أو 255)
import os,sys; sys.argv.append('--3cm')
from finish import *
from scipy import ndimage as N
OUT='cut3'; ARC={'03-lulu-luna','05-noor-selfie','08-lin-bouquet','10-besties','25-original-trio','26-dj-lulu-party','27-girl-lulu','32-yasmin-lulu','33-yasmin-cozy','35-yasmin-noor'}
def drop(m,area):   # يشيل القطع الأصغر من المساحة (ملم مربع)
    n,l,st,_=cv2.connectedComponentsWithStats(m,connectivity=8); ok=st[:,4]>=area*mm*mm; ok[0]=False; return ok[l].astype(np.uint8)
def cut(name):
    col,_,_,crop=CFG[name]; crop={'05-noor-selfie':1,'19-dj-panda':.905}.get(name,crop); raw=Image.open(f'raw/{name}.png').convert('RGBA')
    if col is None:
        t=Image.open('badge-text-s.png').convert('RGBA'); k=.56*raw.width/t.width; t=t.resize((round(t.width*k),round(t.height*k)),Image.LANCZOS); raw.alpha_composite(t,(round(.501*raw.width-t.width/2),round(.605*raw.height-t.height/2)))
    a=clean(raw,crop); pad=round(3*mm)
    for _ in range(3):   # القص يشيل شعيرات من الأطراف، فينعاد القياس حتى يبقى الصافي 30 ملم
        w=round(a.shape[1]*H/a.shape[0]); s=rs(a,w,H); s=cv2.copyMakeBorder(s,pad,pad,pad,pad,cv2.BORDER_CONSTANT); al=s[...,3]
        m=(al>140).astype(np.uint8)
        if name in ARC:
            row=np.where(m[pad+H-4])[0]; x0,x1=row.min(),row.max(); t=np.abs((np.arange(m.shape[1])-(x0+x1)/2)/((x1-x0)/2)).clip(0,1); lim=pad+H-.075*H*(1-(1-t**2.4)**(1/2.4)); m*=(np.arange(m.shape[0])[:,None]<lim[None]).astype(np.uint8)
        m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,disk(round(.16*mm)))                      # زخارف التاج والمروحة تتوصل بلونها
        m=cv2.morphologyEx(m,cv2.MORPH_OPEN,disk(round(.10*mm))); m=drop(m,1.2)       # أقل من 0.2 ملم ما ينطبع زين
        m=1-drop(1-m,.35)                                                              # الثقوب الصغيرة تنسد، والفراغات الحقيقية تبقى مفتوحة
        m=(cv2.GaussianBlur(m.astype(np.float32),(0,0),.045*mm)>.53).astype(np.uint8); m=drop(m,8)
        ys,xs=np.where(m); h=ys.max()-ys.min()+1
        if h==H: break
        k=a.shape[0]/H; a=a[max(0,round((ys.min()-pad)*k)):round((ys.max()+1-pad)*k)]
    rgb=np.where(al[...,None]>0,s[...,:3]*255/np.maximum(al[...,None],1e-3),0)
    core=(cv2.erode((al>248).astype(np.uint8),disk(2))>0)&(m>0); edge=N.distance_transform_edt(m)<.10*mm
    bad=(m>0)&~core&(edge|(al<200)); iy,ix=N.distance_transform_edt(~core,return_distances=False,return_indices=True)
    rgb[bad]=rgb[iy[bad],ix[bad]]                                                      # لون الطرف من جوه الشخصية، حتى ما يبقى أثر خلفية
    if name in GOLD:   # النادر: خط ذهبي ملاصق للشخصية، بلا أبيض
        c=cv2.morphologyEx(m,cv2.MORPH_CLOSE,disk(round(.6*mm))); c=N.binary_fill_holes(cv2.dilate(c,disk(round(.7*mm)))); c=cv2.GaussianBlur(c.astype(np.float32),(0,0),.08*mm)>.5
        ring=c&~N.binary_fill_holes(m); rgb[ring]=gold(*m.shape)[ring]; m=(m>0)|ring
    out=np.dstack([np.clip(rgb,0,255),m.astype(np.float32)*255]).round().astype(np.uint8); out[out[...,3]==0]=0
    ys,xs=np.where(out[...,3]); out=out[ys.min():ys.max()+1,xs.min():xs.max()+1]
    im=Image.fromarray(out,'RGBA'); im.save(f'{OUT}/{name}.png',dpi=(DPI,DPI))
    print(name,'net %.2f mm'%(h/mm),'file %.1f x %.1f'%(im.width/mm,im.height/mm),'pieces',cv2.connectedComponents(out[...,3])[0]-1,flush=True)
if __name__=='__main__':
    from multiprocessing import Pool
    os.makedirs(OUT,exist_ok=True); cv2.setNumThreads(1)
    with Pool(4) as p: p.map(cut,[a for a in sys.argv[1:] if a[0]!='-'] or list(CFG),chunksize=1)
