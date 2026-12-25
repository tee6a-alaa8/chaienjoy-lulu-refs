"""كيكة مدوّرة مقصوص منها قطعة: الكيك الصيني (القالب وربعه يمّه) وبيتزا الكوكيز. الوجه المبين هو الصورة نفسها، والمخفي من نفس القطعة."""
import sys
from mesh3d import *
from extra import cam0
from spec import G,SIZE
def fold(a,lo,hi): # يرجّع أي زاوية لجوّه المدى المبين، مثل المراية
    L=hi-lo;q=(a-lo)%(2*L);return lo+np.where(q>L,2*L-q,q)
class Rev:
    """شكل ملفوف حول محور: مركز القاعدة c، ونصف قطر R، ومقطع prof (نسبة من R)"""
    def __init__(s,cam,c,R,prof): up=cam.n;s.cam,s.c,s.R,s.up=cam,c,R,up;s.s=unit(np.cross(up,[0,0,1.])[None])[0];s.b=np.cross(up,s.s);p=np.array(prof,float);l=arc(p);s.l=l/l[-1];s.p=p
    def rz(s,t): return np.interp(t,s.l,s.p[:,0])*s.R,np.interp(t,s.l,s.p[:,1])*s.R
    def d(s,a): return np.cos(a)[...,None]*s.s+np.sin(a)[...,None]*s.b
    def P(s,a,t): r,z=s.rz(t);return s.c+r[...,None]*s.d(a)+z[...,None]*s.up
    def N(s,a,t): e=.01;r1,z1=s.rz(np.clip(t+e,0,1));r0,z0=s.rz(np.clip(t-e,0,1));dr,dz=r1-r0,z1-z0;return unit(-dz[...,None]*s.d(a)+dr[...,None]*s.up)
def surface(M,o,src,a0,a1,win,occ=None,see=(.14,.36),h=420,na=110,nt=44,alt=None):
    """السطح الخارجي: المبين مباشرة من الصورة، والمخفي من شريط ينخبز من الجهة المبينة (win) مثل المراية"""
    W=min(M.base.shape[1],700);y0=M.room(h);H0,W0=M.base.shape[:2];pr=lambda X:M.cam.proj(X.reshape(-1,3)).reshape(X.shape[:-1]+(2,))
    def seen(a,t):
        X=o.P(a,t);w=ss(*see,(o.N(a,t)*unit(-X)).sum(-1));q=pr(X)
        if occ is not None: w=w*(1-cv2.remap(occ,q[...,0].astype('f4'),q[...,1].astype('f4'),cv2.INTER_LINEAR))
        return X,q,w
    a,t=np.meshgrid(np.linspace(a0,a1,W),np.linspace(0,1,h));X,q,w=seen(a,t);w=cv2.GaussianBlur(w.astype('f4'),(0,0),3);w=np.minimum(w,seen(a,t)[2])[...,None];a2=fold(a,*win);_,q2,w2=seen(a2,t);cn=np.mean(win);a3=fold(a+.9,*win);q3=pr(o.P(a3,t));k=ss(.35,.65,.5+.5*np.sin(a*3.1+1))[...,None]*.5;C2=samp(src,q2)*(1-k)+samp(src,q3)*k
    M.tex[y0:y0+h,:W]=np.clip(samp(src,q)*w+C2*(1-w),0,255)
    a,t=np.meshgrid(np.linspace(a0,a1,na),np.linspace(0,1,nt));X,q,w=seen(a,t);n=o.N(a,t);n2=o.N(fold(a,*win),t);nr=np.where((w>.5)[...,None],n,n2);I=np.arange(na*nt).reshape(nt,na);Q=np.stack([I[:-1,:-1],I[:-1,1:],I[1:,:-1],I[1:,1:]],-1).reshape(-1,4);vis=(w.ravel()[Q]>.97).all(1);UV=np.stack([(a-a0)/(a1-a0)*(W-1)+.5,y0+t*(h-1)+.5,np.ones_like(a)],-1).reshape(-1,3)
    for k,u in ((vis,None),(~vis,UV)):
        q=Q[k]
        if len(q): ids,inv=np.unique(q,return_inverse=True);inv=inv.reshape(-1,4);Y=X.reshape(-1,3)[ids];M.add(Y,M.proj(Y) if u is None else u[ids],n.reshape(-1,3)[ids],np.r_[inv[:,[0,1,2]],inv[:,[1,3,2]]],nr.reshape(-1,3)[ids])
def face(M,o,a,sg,src=None,occ=None,n=26,uf=None):
    """وجه القص بزاوية a. sg جهة الوجه. src=(قطعة، زاوية، جهة) مكان الصورة إذا هذا الوجه مغطّى"""
    def grid(o,a,uf=None):
        t=np.linspace(0,1,56);u=np.linspace(0,1,n);u=fold(u,*uf) if uf else u;r,z=o.rz(t);T,U=np.meshgrid(t,u,indexing='ij');return o.c+(r[:,None]*U)[...,None]*o.d(np.array(a))+z[:,None,None]*o.up
    # من المحور للحافة: كل صف نقطة من المقطع
    X=grid(o,a);nn=unit((np.cos(a+sg*np.pi/2)*o.s+np.sin(a+sg*np.pi/2)*o.b)[None])[0];N=np.tile(nn,X.shape[:2]+(1,));o2,a2,s2=src or (o,a,sg);Y=grid(o2,a2,uf);n2=unit((np.cos(a2+s2*np.pi/2)*o2.s+np.sin(a2+s2*np.pi/2)*o2.b)[None])[0];R2=np.tile(n2,X.shape[:2]+(1,));I=np.arange(X.shape[0]*n).reshape(-1,n);Q=np.stack([I[:-1,:-1],I[:-1,1:],I[1:,:-1],I[1:,1:]],-1).reshape(-1,4)
    def put(k,uv,rest):
        q=Q[k]
        if len(q): ids,inv=np.unique(q,return_inverse=True);inv=inv.reshape(-1,4);M.add(X.reshape(-1,3)[ids],M.proj(uv.reshape(-1,3)[ids]),N.reshape(-1,3)[ids],np.r_[inv[:,[0,1,2]],inv[:,[1,3,2]]],rest.reshape(-1,3)[ids])
    if occ is None: put(np.ones(len(Q),bool),Y,R2);return
    # وجه نصه مغطّى: ينخبز بصورة صغيرة، المبين من مكانه والمغطّى من نفس الوجه، والدمج ناعم
    K=300;y0=M.room(K);t=np.linspace(0,1,K);u=np.linspace(0,1,K);r,z=o.rz(t);T,U=np.meshgrid(t,u,indexing='ij');pt=lambda U:M.cam.proj((o.c+(r[:,None]*U)[...,None]*o.d(np.array(a))+z[:,None,None]*o.up).reshape(-1,3)).reshape(K,K,2)
    q=pt(U);w_=cv2.GaussianBlur(cv2.remap(occ,q[...,0].astype('f4'),q[...,1].astype('f4'),cv2.INTER_LINEAR),(0,0),9);w_=np.clip(w_*2,0,1)[...,None];M.tex[y0:y0+K,:K]=np.clip(samp(M.base,q)*(1-w_)+samp(M.base,pt(fold(U,*uf)))*w_,0,255)
    t=np.linspace(0,1,56);u=np.linspace(0,1,n);T,U=np.meshgrid(t,u,indexing='ij');M.add(X.reshape(-1,3),np.stack([U*(K-1)+.5,y0+T*(K-1)+.5,np.ones_like(U)],-1).reshape(-1,3),N.reshape(-1,3),np.r_[Q[:,[0,1,2]],Q[:,[1,3,2]]]);return
    q=M.cam.proj(X.reshape(-1,3));w=cv2.remap(occ,q[:,0].astype('f4')[None],q[:,1].astype('f4')[None],cv2.INTER_LINEAR)[0]<.02;v=w[Q].all(1);put(v,X,N);put(~v,Y,R2)
def poly(pts,w,h,g=5):
    m=np.zeros((h,w),'u1');cv2.fillPoly(m,[(np.array(pts)*G).round().astype(int)],1);return cv2.GaussianBlur(cv2.dilate(m,np.ones((2*g+1,)*2,'u1')).astype('f4'),(0,0),1.5)
def chinese(out,n='chinese_cake'):
    a,m=load(n);h,w=m.shape;rgb=bleed(a[...,:3],m);pf=lambda H,e: [(0,H),(.30,H*.998),(.55,H*.985),(.74,H*.955),(.88,H*.90),(.96,H*.82),(1.,H*.71),(.995,H*.62),(.965,H*.565),(.975,H*.50),(.985,H*.32),(.975,H*.12),(e,0)]
    def geo(x): c=Cam(w,h,x[0],x[1],np.exp(x[2]));c0=np.array([(x[3]-w/2)/w,-(x[4]-h/2)/w,-1])*c.D;o=Rev(c,c0,x[5],pf(x[6],.95));q=Rev(c,c0+x[9]*o.s+x[10]*o.b,x[5],pf(x[6],.95));return c,o,q
    g=lambda x,y:np.array([x*G,y*G]);PT=[]
    def res(x):
        c,o,q=geo(x);pr=lambda X:c.proj(X.reshape(-1,3));P1=lambda o,a,t:pr(o.P(np.array([a]),np.array([t])))[0];r=[];ad=lambda p,x_,y_,s=.012:r.extend(list((p-g(x_,y_))/w/s));ax=lambda o,z:pr((o.c+o.up*z)[None])[0];H=x[5]*x[6]
        ad(ax(o,H),390,166);ad(ax(o,0),398,392);ad(P1(o,x[7],1.),257,588);ad(P1(o,x[8],1.),772,470,.05);ad(ax(q,H),537,297);ad(ax(q,0),542,543);ad(P1(q,x[11],1.),745,725)
        A=np.linspace(0,2*np.pi,90);T=np.linspace(0,1,30);AA,TT=np.meshgrid(A,T);S1=pr(o.P(AA,TT));r+=[(S1[:,0].min()-18*G)/w/.008,(S1[:,1].min()-22*G)/w/.008,(S1[:,0].max()-771*G)/w/.010];aa=np.linspace(x[11],x[11]+np.pi/2,40);S2=pr(q.P(*np.meshgrid(aa,T)));r+=[(S2[:,0].max()-919*G)/w/.008,(S2[:,1].min()-252*G)/w/.012]
        i=np.argmin(np.abs(o.l-.0));k=pr(o.P(np.array([x[8]]*4),np.array([.35,.5,.6,.7])));r+=[(k[:,0].max()-752*G)/w/.03,x[1]/.05,(x[2]-np.log(3.2))/.4,(x[8]-x[7]-np.pi/2)/.03];return r
    z=min((least_squares(res,[np.radians(e),0,np.log(3.2),398*G,392*G,.40,.7,np.radians(-112),np.radians(-20),.18,-.30,np.radians(-58)]) for e in (30,36,42)),key=lambda z:z.cost);x=z.x;c,o,q=geo(x);print('chinese e',np.degrees(x[0]).round(1),'roll',np.degrees(x[1]).round(1),'D',c.D.round(2),'R',x[5].round(3),'H',x[6].round(2),'cut',np.degrees(x[[7,8,11]]).round(1),'cost',round(z.cost,1),np.abs(z.fun).max().round(1))
    M=Mesh(c,rgb);occ=poly([(530,300),(640,264),(772,246),(860,250),(915,330),(925,540),(745,735),(535,550),(520,440),(522,340)],w,h);a0,a1,b=x[7],x[8],x[11]
    surface(M,o,rgb,a1-2*np.pi+0,a0,(np.radians(-162),np.radians(-119)),occ,na=130);face(M,o,a0,1);face(M,o,a1,-1,(o,a1,-1),occ,uf=(.03,.34))
    surface(M,q,rgb,b,b+np.pi/2,(b+np.radians(6),b+np.radians(48)),None,na=50);face(M,q,b,-1);face(M,q,b+np.pi/2,1,(q,b,-1))
    M.save(n,(o.c*.62+q.c*.38)+o.up*x[5]*x[6]*.5,out)
def pizza(out,n='pizza_cookie'):
    a,m=load(n);h,w=m.shape;rgb=bleed(a[...,:3],m);pf=lambda H:[(0,H),(.5,H),(.9,H),(.955,H*.985),(.985,H*.92),(1.,H*.80),(.995,H*.6),(.985,H*.3),(.965,.0)];g=lambda x,y:np.array([x*G,y*G])
    def geo(x): c=Cam(w,h,x[0],x[1],np.exp(x[2]));o=Rev(c,np.array([(x[3]-w/2)/w,-(x[4]-h/2)/w,-1])*c.D,x[5],pf(x[6]));return c,o
    def res(x):
        c,o=geo(x);pr=lambda X:c.proj(X.reshape(-1,3));P1=lambda a,t:pr(o.P(np.array([a]),np.array([t])))[0];r=[];ad=lambda p,x_,y_,s=.012:r.extend(list((p-g(x_,y_))/w/s));H=x[5]*x[6];ad(pr((o.c+o.up*H)[None])[0],470,222,.02)
        S1=pr(o.P(*np.meshgrid(np.linspace(0,2*np.pi,90),np.linspace(0,1,24))));r+=[(S1[:,0].min()-19*G)/w/.006,(S1[:,0].max()-921*G)/w/.006,(S1[:,1].min()-11*G)/w/.006,(S1[:,1].max()-496*G)/w/.006];ad(P1(x[7],1.),643,470,.015);ad(P1(x[8],1.),848,384,.015);r+=[(x[6]-.17)/.03,x[1]/.05,(x[2]-np.log(3.2))/.4];return r
    z=least_squares(res,[np.radians(30),0,np.log(3.2),470*G,250*G,.48,.17,np.radians(-66),np.radians(-36)]);x=z.x;c,o=geo(x);print('pizza e',np.degrees(x[0]).round(1),'D',c.D.round(2),'R',x[5].round(3),'H',x[6].round(3),'cut',np.degrees(x[[7,8]]).round(1),'cost',round(z.cost,1),np.abs(z.fun).max().round(1))
    M=Mesh(c,rgb);surface(M,o,rgb,x[8]-2*np.pi,x[7],(np.radians(-160),np.radians(-70)),None,h=300,na=150,nt=34);face(M,o,x[8],-1);face(M,o,x[7],1,(o,x[8],-1));M.save(n,o.c+o.up*x[5]*x[6]*.5,out)
if __name__=='__main__':
    for f in sys.argv[2:] or ('chinese','pizza'): globals()[f](sys.argv[1])
