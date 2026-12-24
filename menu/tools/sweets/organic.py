"""لندن كيك وكيكة التوت: صندوق مدوّر الحواف، وحدوده تنسحب على حدود القطعة الحقيقية بالصورة، فالكريمة والفتات يطلعون بالحافة مو خط مستقيم."""
from mesh3d import *
from scipy.ndimage import maximum_filter1d,minimum_filter1d
def noise(seed,n=9,lo=5,hi=16):
    r=np.random.default_rng(seed);d=unit(r.normal(size=(n,3)));f=r.uniform(lo,hi,n);p=r.uniform(0,7,n);a=1/np.sqrt(f);a/=a.sum();return lambda P:(np.sin((P@d.T)*f+p)*a).sum(-1)
class Box:
    """O زاوية گدام-يسار-فوگ، U يمين، V جوّه، K وره. كل وجه شبكة صغيرة"""
    def __init__(s,O,U,V,K,r=.03,amp=0,seed=1):
        s.O,s.A=O,[unit(x[None])[0] for x in (U,V,K)];s.L=np.array([np.linalg.norm(x) for x in (U,V,K)]);s.r=r;s.amp=amp;s.f=noise(seed)
    def pt(s,l):
        """l إحداثيات محلية [0..1]^3 على السطح -> النقطة واتجاهها"""
        p=l*s.L;q=np.clip(p,s.r,s.L-s.r);d=p-q;n=d/np.maximum(np.linalg.norm(d,axis=-1,keepdims=True),1e-9);p=q+n*s.r;p=p+n*(s.amp*s.f(p*1.0))[...,None];B=np.stack(s.A);return s.O+p@B,n@B
FACE=dict(front=(2,0),back=(2,1),left=(0,0),right=(0,1),top=(1,0),bottom=(1,1))
def grid(box,face,step=.036,a0=None,a1=None):
    """شبكة الوجه. a0,a1 حدود المحور الأول كدالة للثاني (للجزء المغطّى)"""
    ax,v=FACE[face];i,j=[k for k in range(3) if k!=ax];ni,nj=[max(4,int(np.ceil(box.L[k]/step))) for k in (i,j)];e=lambda n:np.unique(np.r_[0,box.r*.33/1,np.linspace(0,1,n+1),1]) if False else np.linspace(0,1,n+1)
    def ed(k,n):
        # نقاط أكثر على الحافة حتى تدوّر ناعم
        q=box.r/box.L[k];t=np.r_[0,q*.18,q*.45,q,np.linspace(q,1-q,n)[1:-1],1-q,1-q*.45,1-q*.18,1];return t
    a,b=np.meshgrid(ed(i,ni),ed(j,nj),indexing='ij');l=np.zeros(a.shape+(3,));lo=0 if a0 is None else a0(b);hi=1 if a1 is None else a1(b);l[...,i]=lo+(hi-lo)*a;l[...,j]=b;l[...,ax]=v;return l
class Warp:
    """من حدود المجسّم إلى حدود الصورة"""
    def __init__(s,cam,tris,alpha,occ=None,reach=74,sig=3.5):
        h,w=alpha.shape;pad=60;mk=np.zeros((h+2*pad,w+2*pad),'u1')
        for t in tris: cv2.fillConvexPoly(mk,np.int32(np.round((t+pad)*16)),255,cv2.LINE_8,4)
        mk=(mk>0).astype('u1');al=np.pad(alpha.astype('f4'),pad);al=cv2.GaussianBlur(al,(0,0),1.2);ct=max(cv2.findContours(mk,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0],key=len)[:,0].astype(float)[::2]
        g=lambda k:gaussian_filter1d(ct,k,axis=0,mode='wrap');sm=g(3);t=unit(np.roll(sm,-2,0)-np.roll(sm,2,0));n=np.c_[t[:,1],-t[:,0]];ins=cv2.remap(mk.astype('f4'),(ct[:,0]+n[:,0]*5).astype('f4')[None],(ct[:,1]+n[:,1]*5).astype('f4')[None],0)[0];n*=np.where(np.median(ins)>.5,-1,1)
        R=np.arange(-reach,reach+.1,.5);v=np.stack([cv2.remap(al,(ct[:,0]+n[:,0]*r).astype('f4')[None],(ct[:,1]+n[:,1]*r).astype('f4')[None],1)[0] for r in R],1);off=np.zeros(len(ct));ok=np.ones(len(ct),bool)
        for i in range(len(ct)):
            x=np.nonzero((v[i,:-1]>=.5)&(v[i,1:]<.5))[0]
            if len(x): off[i]=R[x[np.argmin(np.abs(R[x]))]]
            else: ok[i]=False
        if occ is not None:
            o=np.pad(occ.astype('f4'),pad);ok&=o[ct[:,1].astype(int),ct[:,0].astype(int)]<.5
        lost=~ok
        if occ is not None: lost&=o[ct[:,1].astype(int),ct[:,0].astype(int)]<.5
        off[~ok]=0;L=len(off);off=median_filter(off,5,mode='wrap')
        if lost.any() and ok.any(): k=np.arange(L);g_=np.nonzero(ok)[0];off[lost]=np.interp(k[lost],np.r_[g_-L,g_,g_+L],np.tile(off[ok],3))
        s.mid=gaussian_filter1d(off,2.2,mode='wrap');s.low=gaussian_filter1d(minimum_filter1d(off,23,mode='wrap'),sig,mode='wrap')
        off=np.where(ok|lost,maximum_filter1d(np.where(ok|lost,off,-99),23,mode='wrap'),0);s.off=gaussian_filter1d(off,sig,mode='wrap');s.on=gaussian_filter1d(ok.astype(float),6,mode='wrap');s.n=np.stack([gaussian_filter1d(n[:,k],3,mode='wrap') for k in (0,1)],1);s.ct=ct-pad;s.cam=cam;s.mask=mk[pad:-pad,pad:-pad]
    def disp(s,q,edge=0.,mid=False,fall=52):
        """q نقاط بالصورة -> شكد تنسحب"""
        sh=q.shape;q=q.reshape(-1,2);o=np.zeros_like(q);of=s.mid if mid else s.low if edge<-4 else s.off
        for a in range(0,len(q),4000):
            Q=q[a:a+4000];d2=((Q[:,None]-s.ct[None])**2).sum(-1);w=1/(d2+9)**2;w/=w.sum(1,keepdims=True);dm=np.sqrt(d2.min(1));on=w@s.on;o[a:a+4000]=(w@(s.n*of[:,None]))*np.exp(-(dm/fall)**2)[:,None]+(w@s.n)*(edge*on*np.exp(-(dm/9)**2))[:,None]
        return o.reshape(sh)
    def __call__(s,P,edge=0.,mid=False):
        sh=P.shape;P=P.reshape(-1,3);d=s.disp(s.cam.proj(P),edge,mid);z=-P[:,2];O=P.copy();O[:,0]+=d[:,0]/s.cam.w/s.cam.D*z;O[:,1]-=d[:,1]/s.cam.w/s.cam.D*z;return O.reshape(sh)
def hull(t,h,w,g=9):
    m=np.zeros((h,w),'u1')
    for q in t: cv2.fillConvexPoly(m,np.int32(np.round(q)),1)
    return cv2.dilate(m,np.ones((2*g+1,)*2,'u1'))
def tris(c,*G):
    o=[]
    for P in G: q=c.proj(P.reshape(-1,3)).reshape(P.shape[:2]+(2,));o+=[np.array([q[i,j],q[i+1,j],q[i+1,j+1],q[i,j+1]]) for i in range(q.shape[0]-1) for j in range(q.shape[1]-1)]
    return o
def spare(M):
    """نسخة نص حجم من الصورة بدون قص، للأوجه اللي ما تبين بالصورة"""
    h,w=M.base.shape[:2];y=M.room(h//2);M.tex[y:y+h//2,:w//2]=cv2.resize(M.base,(w//2,h//2),interpolation=cv2.INTER_AREA);M.solid=y
    return lambda P:(lambda q:np.stack([q[...,0]*.5+.25,q[...,1]*.5+.25+y,np.ones(q.shape[:-1])],-1))(M.cam.proj(P.reshape(-1,3)).reshape(P.shape[:-1]+(2,)))
def dull(L,n=None):
    """اتجاه يعطي قوة ضوء محددة: الأوجه المخفية ما تبيض من تلف"""
    L=np.full(n,L) if n else np.asarray(L,float);o=unit(np.cross(LIGHT,[0,1.,0])[None])[0];return LIGHT*L[...,None]+o*np.sqrt(np.clip(1-L**2,0,1))[...,None]
