# نسخة مفرغة بحدود فكتور: الشخصية وحدها، ارتفاعها الصافي 3.5 سم. تطلع: v35/<name>.json (المسار بالملم) + .jpg (الصورة وياها امتداد لون) + .png (1200 DPI بأطراف ناعمة)
import os,sys,json; sys.argv.append('--3cm')
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../work'))
from finish import *
from scipy import ndimage as N
OUT='v35'; HMM=35; Q=2400/25.4; HQ=round(30*Q); PAD=round(2.5*Q); PX=1200/25.4; BLEED=.35
ARC={'03-lulu-luna','05-noor-selfie','08-lin-bouquet','10-besties','25-original-trio','26-dj-lulu-party','27-girl-lulu','32-yasmin-lulu','33-yasmin-cozy','35-yasmin-noor'}
CROP={'05-noor-selfie':1,'19-dj-panda':.905}
CLOSE={'07-noor-queen':.32,'31-yasmin-fan':.10}   # سد زخارف التاج والمروحة
YAS={'31-yasmin-fan','32-yasmin-lulu','33-yasmin-cozy','34-yasmin-dance','35-yasmin-noor','39-drink-jasmine'}
FUR=YAS|{'03-lulu-luna','04-peek-trio','08-lin-bouquet','11-luna-cup','12-luna-bow','13-luna-berry','14-luna-nap','15-bunduq-float','16-bunduq-tulips','17-mimi-cake','18-mimi-boba','19-dj-panda','20-dj-chill','25-original-trio','26-dj-lulu-party','30-gold-luna','36-lulu-jump','37-drink-caramel'}   # بس هذولة ينشال منهم الشعر الطاير
# دلايات وريش أرفع من إنها تنطبع، تنشال: [x0,x1,y0,y1] نسبة من الرسمة، ونوع اللي ينشال
ERASE={'32-yasmin-lulu':[(.90,1,.181,.262,'light')],'39-drink-jasmine':[(.935,1,.156,.226,'light')],'35-yasmin-noor':[(.455,.505,.172,.29,'all')],
'31-yasmin-fan':[(.68,.81,.10,.27,'redgold')],'33-yasmin-cozy':[(.76,.91,.09,.245,'redgold')],'07-noor-queen':[(.36,.402,.13,.268,'all'),(.79,.86,.13,.275,'redgold')],'38-drink-mango':[(0,.115,.27,.36,'feather')]}
LOCAL={'34-yasmin-dance':(.14,.315,.06,.215,.20)}   # سد فراغات الريشة الذهبية وحدها
HOLE=.6   # ملم مربع: الثقب الأصغر ينسد
def drop(m,area):
    n,l,st,_=cv2.connectedComponentsWithStats(m,connectivity=8); ok=st[:,4]>=area*Q*Q; ok[0]=False; return ok[l].astype(np.uint8)
def curves(m,soft=None,s1=.05,s2=.30):
    # حدود القناع كمنحنيات مغلقة ناعمة. الفرو (طرفه مشوش بالأصل) تنعيمه أقوى من القماش والأصابع
    out=[]
    for c in cv2.findContours(m,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE)[0]:
        c=c[:,0].astype(np.float64); d=np.r_[0,np.cumsum(np.hypot(*(np.roll(c,-1,0)-c).T))]; L=d[-1]
        if L<1.2*Q: continue
        n=int(L); t=np.linspace(0,L,n,endpoint=False); cc=np.vstack([c,c[:1]]); p=np.c_[np.interp(t,d,cc[:,0]),np.interp(t,d,cc[:,1])]
        g=lambda v,s:N.gaussian_filter1d(v,s*Q,axis=0,mode='wrap'); a=g(p,s1)
        if soft is not None:
            w=soft[p[:,1].astype(int),p[:,0].astype(int)].astype(np.float64); w=g(w,.35)[:,None]; a=(1-w)*a+w*g(p,s2)
        out.append(a+.5)
    return out
def fill(cs,shape,k=1.,o=(0,0),ss=4):
    # تغطية ناعمة (anti-alias) من المسار نفسه
    h,w=shape; M=np.zeros((h*ss,w*ss),np.uint8); cv2.fillPoly(M,[np.round(((c*k-np.array(o))*ss-.5)*16).astype(np.int32) for c in cs],255,cv2.LINE_8,4); return cv2.resize(M,(w,h),interpolation=cv2.INTER_AREA)
def bez(c,tol=.004):
    # منحنى كثيف -> قطع بيزيه قليلة بخطأ أقل من 0.004 ملم
    n=len(c); T=(np.roll(c,-3,0)-np.roll(c,3,0)); T/=np.maximum(np.hypot(*T.T),1e-9)[:,None]; S=np.r_[0,np.cumsum(np.hypot(*(np.roll(c,-1,0)-c).T))]; P=np.vstack([c,c[:1]]); T=np.vstack([T,T[:1]]); segs=[]
    k=max(4,int(S[-1]/2)); st=[(i*n//k,(i+1)*n//k) for i in range(k)][::-1]
    while st:
        i,j=st.pop(); L=S[j]-S[i]; b=[P[i],P[i]+T[i]*L/3,P[j]-T[j]*L/3,P[j]]; t=((S[i:j+1]-S[i])/max(L,1e-9))[:,None]
        e=(1-t)**3*b[0]+3*(1-t)**2*t*b[1]+3*(1-t)*t*t*b[2]+t**3*b[3]-P[i:j+1]
        if j-i>8 and np.hypot(*e.T).max()>tol: m=(i+j)//2; st+=[(m,j),(i,m)]
        else: segs.append([round(float(v),4) for q in b[1:] for v in q])
    return {'s':[round(float(v),4) for v in P[0]],'c':segs}
def make_v(name):
    col,_,_,crop=CFG[name]; raw=Image.open(f'raw/{name}.png').convert('RGBA')
    if col is None:
        t=Image.open('badge-text-s.png').convert('RGBA'); k=.56*raw.width/t.width; t=t.resize((round(t.width*k),round(t.height*k)),Image.LANCZOS); raw.alpha_composite(t,(round(.501*raw.width-t.width/2),round(.605*raw.height-t.height/2)))
    a=clean(raw,CROP.get(name,crop)); s=rs(a,round(a.shape[1]*HQ/a.shape[0]),HQ); s=cv2.copyMakeBorder(s,PAD,PAD,PAD,PAD,cv2.BORDER_CONSTANT); al=s[...,3]; m=(al>140).astype(np.uint8)
    if name in ARC:
        row=np.where(m[PAD+HQ-8])[0]; x0,x1=row.min(),row.max(); t=np.abs((np.arange(m.shape[1])-(x0+x1)/2)/((x1-x0)/2)).clip(0,1); lim=PAD+HQ-.075*HQ*(1-(1-t**2.4)**(1/2.4)); m*=(np.arange(m.shape[0])[:,None]<lim[None]).astype(np.uint8)
    h,w=s.shape[0]-2*PAD,s.shape[1]-2*PAD; box=lambda x0,x1,y0,y1:np.s_[PAD+int(y0*h):PAD+int(y1*h),max(0,PAD+int(x0*w)):PAD+int(x1*w)]
    for *e,kind in ERASE.get(name,[]):
        b=box(*e); R,G,Bl=[s[b][...,c] for c in range(3)]; mx=s[b][...,:3].max(-1)
        kill={'all':mx>-1,'light':mx>=105,'redgold':((R-G>60)&(G<110))|((G-Bl>42)&(mx>95)),'feather':(R>G+6)&(G-Bl>28)}[kind].astype(np.uint8); m[b]&=1-cv2.dilate(cv2.morphologyEx(kill,cv2.MORPH_OPEN,disk(2)),disk(5))
    r=round(.3*Q); semi=((al>30)&(al<225)).astype(np.float32); wid=cv2.boxFilter(semi,-1,(2*r+1,2*r+1),normalize=False)/(2*r+1); soft=np.clip((wid-4)/5,0,1)
    if name in LOCAL:
        b=box(*LOCAL[name][:4]); m[b]|=cv2.morphologyEx(m[b],cv2.MORPH_CLOSE,disk(round(LOCAL[name][4]*Q)))
    if name in CLOSE: m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,disk(round(CLOSE[name]*Q)))
    m=cv2.morphologyEx(m,cv2.MORPH_OPEN,disk(round(.11*Q))); m=1-drop(1-m,.03)
    # الشعيرات والشوارب الطايرة: قطع رفيعة بمنطقة فرو/شعر تنشال، والأشياء الرفيعة الحقيقية (شريط، مصاصة، دبوس) تبقى
    big=cv2.morphologyEx(m,cv2.MORPH_OPEN,disk(round((.34 if name in YAS else .26)*Q))); thin=m&~cv2.dilate(big,disk(3)); n,l,st,_=cv2.connectedComponentsWithStats(thin,connectivity=8); idx=np.arange(n)
    ms=N.mean(soft,l,idx); mx=s[...,:3].max(-1); sat=(mx-s[...,:3].min(-1))/np.maximum(mx,1); obj=N.mean(((mx>140)&(sat>.45)).astype(np.float32),l,idx); rem=ms>.35
    if name in YAS: rem&=obj<.5
    rem&=name in FUR; rem[0]=False; m=m&~rem[l].astype(np.uint8); m=cv2.morphologyEx(m,cv2.MORPH_OPEN,disk(round(.11*Q))); m=drop(m,8); m=1-drop(1-m,HOLE)
    cs=curves(m,soft); W=wid[(m>0)&(cv2.erode(m,disk(1))==0)]
    # ألوان: اللب المعتم مثل ما هو، والأطراف وما بعدها تمتد من لون الشخصية نفسه (ماكو أبيض ولا خلفية)
    rgb=np.where(al[...,None]>0,s[...,:3]*255/np.maximum(al[...,None],1e-3),0); inside=fill(cs,m.shape)
    core=(cv2.erode((al>246).astype(np.uint8),disk(3))>0)&(m>0); edge=cv2.distanceTransform(m,cv2.DIST_L2,5)<.10*Q; bad=~core&(edge|(al<170)|(m==0))
    iy,ix=N.distance_transform_edt(~core,return_distances=False,return_indices=True); ext=rgb[iy,ix]; sm=cv2.GaussianBlur(ext,(0,0),.03*Q); rgb=np.where(bad[...,None],sm,rgb)
    ys=np.concatenate([c[:,1] for c in cs]); f=HMM*Q/(ys.max()-ys.min()); K=f/Q   # ارتفاع المسار = 35.000 ملم
    if name in GOLD:   # خط ذهبي متصل بلا ثقوب، حدوده أنعم
        M=(inside>127).astype(np.uint8); M=N.binary_fill_holes(cv2.morphologyEx(cv2.copyMakeBorder(M,0,0,0,0,cv2.BORDER_CONSTANT),cv2.MORPH_CLOSE,disk(round(1.3*Q)))).astype(np.uint8)
        o=(cv2.distanceTransform(1-M,cv2.DIST_L2,5)<.75*Q).astype(np.uint8)
        # جسر ذهبي: الفراغ بين الإطار والشريط يمتلي ذهب حتى يصيرون قطعة وحدة
        yb=np.where(o.any(1))[0].max(); xs=np.where(o)[1]; low=np.where(o[yb-round(1.03*Q):yb+1].any(0))[0]; hw=round((19.3/2-1.6)/K); c0=int(np.clip((xs.min()+xs.max())/4+xs.mean()/2,low.max()-hw,low.min()+hw) if low.max()-low.min()<2*hw else np.clip((xs.min()+xs.max())/4+xs.mean()/2,low.min()+hw,low.max()-hw)); br=np.zeros_like(o); br[yb-round(2.4*Q):yb+1,c0-hw:c0+hw]=1
        o|=br&(o.cumsum(0)>0).astype(np.uint8); o=cv2.morphologyEx(o,cv2.MORPH_CLOSE,disk(round(.5*Q))); rc=c0
        A=inside.astype(np.float32)[...,None]/255; rgb=rgb*A+gold(*m.shape)*(1-A); cs=curves(cv2.findContours(o,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE) and o,None,s1=.35)
    al2=np.concatenate(cs); lo=al2.min(0)-BLEED/K; hi=al2.max(0)+BLEED/K; lo=np.maximum(np.floor(lo),0); hi=np.minimum(np.ceil(hi),[m.shape[1],m.shape[0]])
    im=np.clip(rgb[int(lo[1]):int(hi[1]),int(lo[0]):int(hi[0])],0,255).astype(np.float32); w,h=round(im.shape[1]*K*PX),round(im.shape[0]*K*PX); im=cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA).round().clip(0,255).astype(np.uint8)
    mmc=[(c-lo)*K for c in cs]; size=(np.array([hi[0]-lo[0],hi[1]-lo[1]])*K).tolist(); B=[bez(c) for c in mmc]
    A=fill([c*np.array([w/size[0],h/size[1]]) for c in mmc],(h,w),ss=8); b=np.concatenate(mmc); box=[*b.min(0).tolist(),*b.max(0).tolist()]
    Image.fromarray(im).save(f'{OUT}/{name}.jpg',quality=97,subsampling=0); x0,y0,x1,y1=int(box[0]/size[0]*w),int(box[1]/size[1]*h),int(np.ceil(box[2]/size[0]*w)),int(np.ceil(box[3]/size[1]*h))
    im[cv2.dilate(A,disk(4))==0]=0   # برا الشخصية فارغ تماماً
    Image.fromarray(np.dstack([im,A])[y0:y1,x0:x1],'RGBA').save(f'{OUT}/{name}.png',dpi=(1200,1200)); json.dump({'size':size,'box':box,'px':[w,h],'paths':B,**({'rc':float((rc-lo[0])*K-box[0])} if name in GOLD else {})},open(f'{OUT}/{name}.json','w'))
    hol=[round(abs(cv2.contourArea(c.astype(np.float32))),2) for c in mmc]; print(name,'box %.2f x %.3f'%(box[2]-box[0],box[3]-box[1]),'nodes',sum(len(x['c']) for x in B),'areas',sorted(hol)[::-1][:7],'soft p50/p90 %.1f %.1f'%tuple(np.percentile(W,[50,90])),flush=True)
if __name__=='__main__':
    from multiprocessing import Pool
    os.makedirs(OUT,exist_ok=True); cv2.setNumThreads(1)
    with Pool(4) as p: p.map(make_v,[a for a in sys.argv[1:] if a[0]!='-'] or list(CFG),chunksize=1)
