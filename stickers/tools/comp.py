# تركيب الملصق: الشريط ورا، والشخصية كدامه واكفة على حافته. الأبعاد بالملم
import json,os,numpy as np,cv2
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../work'))
from PIL import Image
from finish import CFG,GOLD
import rib
V='v35'; PX=1200/25.4; H=35
names={n[:2]:n[:-5] for n in sorted(os.listdir(V)) if n.endswith('.json')}; J={k:json.load(open(f'{V}/{n}.json')) for k,n in names.items()}
SHIFT={'22':4.9}     # تعديل يدوي لمكان الشريط (ملم)
OVK={'22':1.4,'06':1.0}   # تداخل أكثر حتى ما يبقى شق رفيع، والحروف بعيدة عنه
def kind(k): n=names[k]; return 'rare' if n in GOLD else CFG[n][0]
RB={c:rib.ribbon(c) for c in sorted({kind(k) for k in J}-{None})}
def comp(k):
    j=J[k]; b=j['box']; cw,ch=b[2]-b[0],b[3]-b[1]; c=kind(k)
    if c is None: return {'w':cw,'h':ch,'cx':0,'cy':0,'rib':None}
    R=RB[c]; a=np.array(Image.open(f'{V}/{names[k]}.png'))[...,3]>128; s=a.shape[1]/cw; ov=OVK.get(k,rib.OV)
    low=np.where(a[-round(1.2*s):].any(0))[0]/s; l,r=low.min(),low.max(); xs=np.where(a)[1]/s; c0=(cw/2+xs.mean())/2     # وسط الشخصية
    # نقطة الاستناد لازم تكون فوق القسم المستوي من الشريط
    m=R['w']/2-2.2; mid=(l+r)/2
    if r-l<2*m: c0=float(np.clip(c0,r-m,l+m))
    else: c0=float(np.clip(c0,l+m,r-m))
    # وما يطلع برا عرض الشخصية إذا يكفيه
    if cw>=R['w']: c0=float(np.clip(c0,R['w']/2,cw-R['w']/2))
    c0=j.get('rc',c0)+SHIFT.get(k,0); x=c0-R['w']/2; lo=min(0,x); hi=max(cw,x+R['w'])
    return {'w':hi-lo,'h':ch-ov+R['h'],'cx':-lo,'cy':0,'rib':c,'rx':x-lo,'ry':ch-ov,'low':(l,r),'cw':cw}
C={k:comp(k) for k in J}
def cov(rs,w,h,s,ss=6):
    M=np.zeros((h*ss,w*ss),np.uint8); cv2.fillPoly(M,[np.round((np.array(r)*s*ss-.5)*16).astype(np.int32) for r in rs],255,cv2.LINE_8,4); return cv2.resize(M,(w,h),interpolation=cv2.INTER_AREA).astype(np.float32)[...,None]/255
def grad(c,h):
    t=np.linspace(0,1,h)[:,None]; g=RB[c]['grad']; return np.array(g[0])*(1-t)+np.array(g[1])*t
GRIM=((255,222,130),(206,146,40))
def raster(k,with_rib=True,with_char=True):
    c=C[k]; W,Hh=int(np.ceil(c['w']*PX)),int(np.ceil(c['h']*PX)); o=np.zeros((Hh,W,4),np.float32)   # مضروبة بالشفافية
    def over(rgb,a,x,y):
        h,w=a.shape[:2]; h=min(h,Hh-y); w=min(w,W-x); d=o[y:y+h,x:x+w]; a=a[:h,:w]; d[...,:3]=rgb[:h,:w]*a+d[...,:3]*(1-a); d[...,3:]=a+d[...,3:]*(1-a)
    if c['rib'] and with_rib:
        R=RB[c['rib']]; off=np.array([c['rx'],c['ry']]); h=int(np.ceil(R['h']*PX))+2; f=lambda rs:cov([np.array(r)+off-[0,int(c['ry']*PX)/PX] for r in rs],W,h,PX); y=int(c['ry']*PX); g=np.broadcast_to(grad(c['rib'],h)[:,None],(h,W,3))
        body=f([R['body']]); rgb=g
        if R['inner'] is not None: t=np.linspace(0,1,h)[:,None,None]; i=f([R['inner']]); rgb=g*i+(np.array(GRIM[0])*(1-t)+np.array(GRIM[1])*t)*(1-i)
        t=f(R['text']); rgb=rgb*(1-t)+np.array(R['ink'],np.float32)*t; over(rgb,body,0,y)
    if with_char: im=np.array(Image.open(f'{V}/{names[k]}.png')).astype(np.float32); over(im[...,:3],im[...,3:]/255,round(c['cx']*PX),0)
    a=o[...,3:]; o[...,:3]=np.where(a>0,o[...,:3]/np.maximum(a,1e-4),0); o[...,3]*=255; return Image.fromarray(o.round().clip(0,255).astype(np.uint8),'RGBA')
def one(k): im=raster(k); im.save(f'st/{names[k]}.png',dpi=(1200,1200)); return k
if __name__=='__main__':
    from multiprocessing import Pool
    os.makedirs('st',exist_ok=True); cv2.setNumThreads(1)
    with Pool(4) as p: print(len(p.map(one,list(J),chunksize=1)))
    print({k:('%.1fx%.1f'%(c['w'],c['h'])) for k,c in C.items()}); print('sum w %.0f'%sum(c['w'] for c in C.values()))
