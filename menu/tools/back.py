"""back.py — ظهر كل كوب من صورته نفسها. الصورة تغطي ±1.08 من الزاوية، والفراغ لحد نص اللفّة الثاني ينخيّط من جوانبها
(اللي ما عليها كتابة) بأقل خط يبين. يقرا js/cups.js وimg/c ويكتب img/k/<id>.webp:
الزاوية من S0 لـ P-S0 بالعرض، وارتفاع الكوب بالطول."""
import cv2,numpy as np,json,base64,os,subprocess,sys
from scipy.ndimage import distance_transform_edt,gaussian_filter
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/';P=np.pi;S0=.9;W=520;H=1100;PX=W/(P-2*S0);OV=.12
M=json.loads(subprocess.check_output(['node','-e',"import('./js/cups.js').then(m=>console.log(JSON.stringify(m.default)))"],cwd=R));os.makedirs(R+'img/k',exist_ok=True);tot=0
def cut(E): # أقل خط فرق من فوگ لجوّه
    h,w=E.shape;C=E.copy();
    for y in range(1,h):
        p=np.pad(C[y-1],1,constant_values=1e18);C[y]+=np.minimum(np.minimum(p[:-2],p[1:-1]),p[2:])
    x=int(C[-1].argmin());out=np.zeros(h,int)
    for y in range(h-1,-1,-1):
        out[y]=x
        if y: a=max(0,x-1);x=a+int(C[y-1,a:min(w,x+2)].argmin())
    return out
def join(A,B,n): # يلصق B بعد A ويا تداخل n. أول شي ينزل B أو يصعده شوية حتى تتطابق الطبقات، ويرجع لمكانه بآخره
    g=lambda v:cv2.GaussianBlur(v,(0,0),4)[60:-60];a0=g(A[:,-n:]);best=min(range(-26,27),key=lambda d:float(((a0-g(np.roll(B[:,:n],d,0)))**2).mean())*(1+.012*abs(d)))
    X,Y=np.meshgrid(np.arange(B.shape[1],dtype=np.float32),np.arange(B.shape[0],dtype=np.float32));r=1-X/B.shape[1];B=cv2.remap(B,X,Y-best*r*r*(3-2*r),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    a,b=A[:,-n:],B[:,:n];e=gaussian_filter(((a-b)**2).sum(2),(2,1));x=cut(e.astype(float));X=np.arange(n)[None];m=(X>x[:,None]).astype(np.float32)
    lo=lambda v:cv2.GaussianBlur(v,(0,0),18);m1=cv2.GaussianBlur(m,(0,0),1.6)[...,None];m2=np.clip((X+.5)/n,0,1)[...,None].astype(np.float32) # اللون العام ينتقل بهدوء والتفاصيل تنتقل عالخط
    la,lb=lo(a),lo(b);j=(la*(1-m2)+lb*m2)+((a-la)*(1-m1)+(b-lb)*m1);return np.concatenate([A[:,:-n],j,B[:,n:]],1)
# الأكواب الورقية الملونة: ظهرها سادة بلون الكوب نفسه سطر بسطر، بدل ما تنعاد عليه كتابة الوجه مقلوبة
PLAIN={'hot_bubble_milk_tea':50,'hot_caramel_bubble_milk':50,'hot_caramel_bubble_coffee':50,'hot_bubble_milk_tea_xl':14}
# والبيضة هم: جوانبها بالصورة ماخذة لون الخشب والظل، فكانت تطلع خطوط صفرة وهي تلف وتتبدل من بارد لساخن
WHITE=['hot_matcha_latte','hot_bubble_latte','hot_espresso','hot_chocolate_latte','hot_spanish_latte','hot_americano','black_tea','golden_flower_tea'];PLAIN|={k:50 for k in WHITE}
def plain(strip,p,r,white=False): # يمين ويسار الوجه حقيقي لحد وين يخلص، وبعده لون الكوب النظيف: بالجسم p من السطر (حتى الكتابة ما تدخل)، وبالحافة والقاعدة الوسط
    n=int((1.2-S0)*PX);t=np.zeros((H,W,3),np.float32);t[:,:n]=strip(S0,1.2,n);t[:,-n:]=strip(-1.2,-S0,n);q=strip(-1.02,1.02,400);l=q@np.array([.114,.587,.299]);o=np.argsort(l,1)
    row=lambda k:np.take_along_axis(q,o[:,slice(max(0,k*4-24),k*4+24),None],1).mean(1,keepdims=True);v=((np.arange(H)+.5)/H)[:,None,None];g=row(50).astype(np.float32);b=row(p)[:,0];lum=b@np.array([.114,.587,.299]);gr=np.abs(np.gradient(cv2.GaussianBlur(g[:,0]@np.array([.114,.587,.299]),(1,9),0).ravel()))*(v[:,0,0]>.8)*(v[:,0,0]<.98);end=int(gr.argmax());y=np.arange(H);z=(y>(r+.02)*H)&(y<end-12);c=[];ok=z.copy()
    for _ in range(6): # لون الجسم ينزل بهدوء من فوگ لجوّه، وأي سطر داخلته كتابة ما ينحسب
        f=np.polyval(np.polyfit(y[ok],lum[ok],2),y);d=np.abs(lum-f);ok=z&(d<max(2.5,1.4*np.median(d[z])))
    f=np.stack([np.polyval(np.polyfit(y[ok],b[ok,k],2),y) for k in range(3)],1)[:,None];g=np.where((y>(r+.012)*H)[:,None,None]&(y<end-3)[:,None,None],f,g).astype(np.float32);g=cv2.GaussianBlur(g,(1,0),sigmaX=.1,sigmaY=1.6)
    x=np.arange(W);e=lambda z:(lambda z:z*z*(3-2*z))(np.clip(z,0,1));w=np.minimum(e((x-n*.22)/(n*.7)),e((W-1-x-n*.22)/(n*.7)))[None,:,None]
    if white: # اللون يمشي بهدوء من جنب الوجه اليمين لجنبه اليسار حول الظهر كله، وتفاصيل الورق تبقى: لا خطوط ولا لون خشب
        lo=cv2.GaussianBlur(t,(0,0),sigmaX=9,sigmaY=14,borderType=cv2.BORDER_REPLICATE);body=((y>(r+.03)*H)&(y<end-6));ra,rb=[np.log((lo[body][:,q].mean(1)/g[body][:,0]).mean(0)) for q in (slice(0,8),slice(-8,None))];k=e(x/(W-1.))[:,None];g=g*np.where(body[:,None,None],np.exp(ra*(1-k)+rb*k)[None],1).astype(np.float32);t=np.where(body[:,None,None],t*np.clip(g/np.maximum(lo,1),.5,2),t)
    return t*(1-w)+g*w+np.random.default_rng(3).normal(0,1.1,(H,W,1))*w
ONLY=sys.argv[1].split(',') if len(sys.argv)>1 else M # أكواب محددة بس
for id,m in M.items():
    if id not in ONLY: continue
    a=cv2.imread(R+f'img/c/{id}.webp',-1);h,w=a.shape[:2];e=np.frombuffer(base64.b64decode(m['e']),np.uint8).reshape(64,2)/255.;S=np.frombuffer(base64.b64decode(m['s']),np.uint8).reshape(48,3)[:,::-1]/128.
    ix=distance_transform_edt(a[...,3]<215,return_distances=False,return_indices=True);rgb=a[...,:3][ix[0],ix[1]]
    v=(np.arange(H)+.5)/H;L=np.interp(v,np.linspace(0,1,64),e[:,0]);Rr=np.interp(v,np.linspace(0,1,64),e[:,1]);c,hw=(L+Rr)/2,(Rr-L)/2
    def strip(f0,f1,n): # قطعة مفرودة من الصورة بين زاويتين، بدون ضوء الكوب الثابت
        f=np.linspace(f0,f1,n);x=np.sin(f);X=((c[:,None]+x[None]*hw[:,None]*.985)*w-.5).astype(np.float32);Y=((v[:,None]+m['k']*hw[:,None]*m['q']*np.cos(f)[None])*h-.5).clip(0,h-2).astype(np.float32)
        return cv2.remap(rgb,X,Y,cv2.INTER_CUBIC).astype(np.float32)/np.stack([np.interp(x,np.linspace(-1,1,48),S[:,q]) for q in range(3)],1)[None].astype(np.float32)
    E0,E1=1.08+OV/2,P/2;paper=m['k']>.2 or id=='bubble_milk_tea';z=.84 if paper else .7;n=int(OV*PX);mid=int(round((E1-E0+OV*1.5)*PX))
    A=strip(S0,E0+OV/2,int(round((E0+OV/2-S0)*PX)));B=strip(-z,-1.12,mid);C=strip(1.12,z,mid);D=strip(-(E0+OV/2),-S0,A.shape[1])
    if paper: B,C=[cv2.GaussianBlur(q,(0,0),7) for q in (B,C)]
    t=join(join(join(A,B,n),C,n),D,n);t=cv2.resize(t,(W,H),interpolation=cv2.INTER_AREA) if t.shape[1]!=W else t
    # اللون العام يمشي بهدوء من حافة الصورة اليمين للحافة اليسار، والتفاصيل تبقى
    t=t.clip(1,None);lo=cv2.GaussianBlur(t,(0,0),sigmaX=80,sigmaY=30,borderType=cv2.BORDER_REPLICATE);k=np.linspace(0,1,W)[None,:,None];to=lo[:,:20].mean(1,keepdims=True)*(1-k)+lo[:,-20:].mean(1,keepdims=True)*k;t=t*np.clip(to/lo,.4,2.5)**.9
    if id in PLAIN: t=plain(strip,PLAIN[id],m['r']-m['k']*m['w']*m['q'],id in WHITE)
    cv2.imwrite(R+f'img/k/{id}.webp',t.clip(0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,60 if paper else 80]);tot+=os.path.getsize(R+f'img/k/{id}.webp')
print(len(M),tot//1024,'KB')
