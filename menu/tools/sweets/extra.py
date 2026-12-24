"""الأصناف اللي شكلها خاص: الكيك الصيني (مخروط)، كيكة التوت (صندوق وفوگه كريمة)، لندن كيك (شريحتين)، وكل كوكيز (قرص)."""
import sys
from mesh3d import *
from scipy.spatial.transform import Rotation as Ro
def cam0(w,h,D,up): c=Cam(w,h,0,0,D);c.n=unit(np.array(up,float)[None])[0];return c
def quad(M,O,U,V,N,src=None,rest=None,flip=False):
    """وجه مستوي: O زاوية، U و V ضلعين. src نفس الشي للمكان اللي تنلگط منه الصورة"""
    P=np.array([O,O+U,O+V,O+U+V]);o,u,v=src or (O,U,V);G=np.array([o,o+u,o+v,o+u+v]);M.add(P,M.proj(G),np.tile(N,(4,1)),[[0,1,2],[1,3,2]],None if rest is None else np.tile(rest,(4,1)))
def chinese(out,n='chinese_cake'):
    a,m=load(n);h,w=m.shape;rgb=bleed(a[...,:3],m);D=3.2;ph=np.linspace(0,2*np.pi,120,endpoint=False);ys,xs=np.nonzero(m);ce=np.array([xs.mean(),ys.mean()]);an=np.radians(np.arange(0,360,4))
    ct=max(cv2.findContours(m.astype('u1'),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0],key=len)[:,0]-ce;ta=np.arctan2(ct[:,1],ct[:,0]);tr=np.hypot(ct[:,0],ct[:,1]);tgt=np.array([tr[np.abs((ta-q+np.pi)%(2*np.pi)-np.pi)<.05].mean() for q in an]);gv=np.array([(30,362),(60,408),(100,442),(150,470),(200,490),(260,508),(320,520),(400,512),(480,497),(550,478),(600,456),(650,418),(690,372),(722,300)],float)
    zf=np.array([0,.10,.24,.42,.52,.60,.70,.80,.89,.955,.99,1.])
    def model(x):
        e,ro,cx,cy,H=x[:5];R=np.r_[x[5:9],x[9],x[10:13],x[13],x[13]*.72,x[13]*.38,0];c=Cam(w,h,e,ro,D);base=np.array([(cx-w/2)/w,-(cy-h/2)/w,-1])*D;return c,base,R,zf*H
    def pts(x):
        c,b,R,Z=model(x);up=c.n;s=unit(np.cross(up,[0,0,1.])[None])[0];f=np.cross(s,up);C=(np.sin(ph)[:,None]*s+np.cos(ph)[:,None]*f);return c,np.array([c.proj(b+up*z+C*r) for r,z in zip(R,Z)])
    def loss(x):
        c,q=pts(x);d=q.reshape(-1,2)-ce;t=np.arctan2(d[:,1],d[:,0]);r=np.hypot(d[:,0],d[:,1]);rr=np.array([(r*np.cos((t-v)))[np.abs((t-v+np.pi)%(2*np.pi)-np.pi)<.12].max(initial=0) for v in an]);g=q[4];gd=np.sqrt(((gv[:,None]-g[None])**2).sum(-1)).min(1);R=x[5:14];return np.abs(rr-tgt).mean()/3+gd.mean()/3+60*max(0,R[4]-min(R[3],R[5])+.012)+8*np.abs(np.diff(R[:4],2)).sum()+14*np.abs(np.diff(R[5:8],2)).sum()+60*max(0,R[5]-R[6])+40*max(0,R[8]-R[7]*.93)+30*abs(x[0]-np.radians(44))**2+20*max(0,.3-x[4])
    x=np.array([np.radians(44),.10,.51*w,.56*h,.36,.45,.475,.485,.48,.45,.475,.475,.455,.40])
    for _ in range(3): x=minimize(loss,x,method='Powell',options=dict(maxiter=6,xtol=1e-3,ftol=1e-3)).x
    c,b,R,Z=model(x);print('chinese e',np.degrees(x[0]).round(1),'roll',np.degrees(x[1]).round(1),'H',x[4].round(3),'loss',round(loss(x),2),R.round(3))
    t=np.linspace(0,1,64);from_=np.r_[0,np.cumsum(np.hypot(np.diff(R),np.diff(Z)))];from_/=from_[-1];Rf=gaussian_filter1d(np.interp(t,from_,R),1.3,mode='nearest');Zf=gaussian_filter1d(np.interp(t,from_,Z),1.3,mode='nearest');Rf[-1]=0
    M=Mesh(c,rgb);lathe(M,b,None,c.n,Rf,Zf,rgb,(w,420),direct=True,rows=56,see=(.28,.47));M.save(n,b+c.n*Z[-1]*.5,out)
def blueberry(out,n='blueberry_cake'):
    a,m=load(n);h,w=m.shape;rgb=bleed(a[...,:3],m);C2=[((0,0,0),(205,436)),((1,0,0),(577,152)),((0,1,0),(20,374)),((0,0,1),(262,695)),((1,0,1),(570,368)),((0,1,1),(60,572))]
    def geo(x): R=Ro.from_euler('YXZ',x[:3]).as_matrix();L,W,H=np.exp(x[3:6]);D=np.exp(x[6]);O=np.array([x[7],x[8],-1])*D;return R,L,W,H,D,O
    def res(x):
        R,L,W,H,D,O=geo(x);c=cam0(w,h,D,R[:,1]);o=[]
        for (i,j,k),q in C2: P=O+R@np.array([i*L,-k*H,-j*W]);o+=list((c.proj(P[None])[0]-q)/w/.02)
        return o+[(x[6]-np.log(2.8))/.5]
    x=min((least_squares(res,[np.radians(y),np.radians(p),0,np.log(1.),np.log(.5),np.log(.5),np.log(2.8),-.15,-.12]) for y in (25,40,55) for p in (25,40,55)),key=lambda z:z.cost).x;R,L,W,H,D,O=geo(x);print('blueberry yaw/pitch/roll',np.degrees(x[:3]).round(1),'L W H',np.round([L,W,H],2),'D',round(D,2),'res',np.abs(res(x)).max().round(2),'up',R[:,1].round(2))
    ex,up,ez=R[:,0],R[:,1],R[:,2];c=cam0(w,h,D,up);M=Mesh(c,rgb);g=np.array
    # الجوانب: الطويل (گدام) والقصير (يسار) ظاهرين، والباقي نفسهم من الجهة الثانية
    A=O;quad(M,A,ex*L,-up*H,ez);quad(M,A-ez*W,ez*W,-up*H,-ex);quad(M,A+ex*L-ez*W,-ex*L,-up*H,-ez,src=(A,ex*L,-up*H),rest=ez);quad(M,A+ex*L,-ez*W,-up*H,ex,src=(A-ez*W,ez*W,-up*H),rest=-ex)
    quad(M,A,ex*L,-ez*W,up,src=(A-up*.03,ex*L,-up*H*.22),rest=ez)
    # الكريمة: ظهرها مدوّر، وأسفلها متموّج مثل الوردات بالصورة
    ctr=A+ex*L/2-ez*W/2;Hc=.30*W/.5
    def P(f,v):
        sq=np.clip(1-np.abs(v)**7,0,1)**.5;lob=.055*np.abs(np.cos((v+1)*np.pi*2.4));ac=(W/2+.012+lob*W)*sq;return ctr+(v*(L/2+.02))[...,None]*ex+(np.cos(f)*ac)[...,None]*ez+(np.clip(np.sin(f),0,1)**.9*Hc*(1-.10*np.abs(np.sin((v+1)*np.pi*2.4)))*np.clip(1-np.abs(v)**5*.55,0,1)-.025)[...,None]*up
    def Nn(f,v): e=1e-3;return unit(np.cross(P(f+e,v)-P(f-e,v),P(f,np.clip(v+e,-1,1))-P(f,np.clip(v-e,-1,1))))
    hb=300;y0=M.room(hb);F,V=np.meshgrid(np.linspace(0,np.pi,hb),np.linspace(-1,1,w),indexing='ij');d,q=P(F,V),P(np.pi-F,-V);nn=Nn(F,V);sg=np.sign((nn*(d-ctr)).sum(-1).mean());nn*=sg;nv=(nn*unit(-d)).sum(-1);k=ss(.16,.42,nv)[...,None];pr=lambda X:c.proj(X.reshape(-1,3)).reshape(hb,w,2);k=np.where(((pr(d)[...,1]<4)|(pr(d)[...,0]<3))[...,None],0,k);k=cv2.GaussianBlur(k,(0,0),4)[...,None];M.tex[y0:y0+hb,:w]=np.clip(samp(rgb,pr(d))*k+samp(rgb,pr(q))*(1-k),0,255)
    F,V=np.meshgrid(np.linspace(0,np.pi,36),np.linspace(-1,1,90),indexing='ij');nn=np.nan_to_num(Nn(F,V))*sg;nb=np.nan_to_num(Nn(np.pi-F,-V))*sg;v=(nn*unit(-P(F,V))).sum(-1)>.13;M.grid(P(F,V),np.stack([(V+1)/2*(w-1)+.5,y0+F/np.pi*(hb-1)+.5,np.ones_like(F)],-1),nn,np.where(v[...,None],nn,nb));M.save(n,ctr-up*(H-Hc)/2,out)
def london(out,n='london_cake'):
    a,m=load(n);h,w=m.shape;rgb=bleed(a[...,:3],m)
    def geo(x,D): return Ro.from_euler('YXZ',x[:3]).as_matrix(),np.array([x[3],x[4],-x[5]])*D
    CA=[((0,0,0),(86,232)),((1,0,0),(523,152)),((1,1,0),(503,478)),((0,1,0),(147,602)),((0,0,1),(12,198)),((0,1,1),(52,548))]
    def res(x):
        R,O=geo(x,np.exp(x[6]));c=cam0(w,h,np.exp(x[6]),R[:,1]);W,H,T=np.exp(x[7:10]);o=[]
        for (i,j,k),q in CA: o+=list((c.proj((O+R@np.array([i*W,-j*H,-k*T]))[None])[0]-q)/w/.015)
        return o+[(x[6]-np.log(1.8))/.6]
    x=min((least_squares(res,[np.radians(y),np.radians(p),0,-.4,.17,1.,np.log(1.8),np.log(.6),np.log(.5),np.log(.25)]) for y in (15,30,45) for p in (10,25,40)),key=lambda z:z.cost).x;D=np.exp(x[6]);R,O=geo(x,D);W,H,T=np.exp(x[7:10]);print('london A ypr',np.degrees(x[:3]).round(1),'W H T',np.round([W,H,T],2),'D',round(D,2),'res',np.abs(res(x)).max().round(2))
    CB=[((1,0,0),(793,120),1),((1,1,0),(785,429),1),((0,0,0),(352,112),.35),((0,0,1),(334,52),.35),((1,0,1),(735,50),.25)]
    def resb(z):
        R,O=geo(z,D);c=cam0(w,h,D,R[:,1]);o=[]
        for (i,j,k),q,g in CB: o+=list((c.proj((O+R@np.array([i*W,-j*H,-k*T]))[None])[0]-q)/w/.015*g)
        p,q=c.proj(np.array([O+R@[0,-H,0],O+R@[W,-H,0]]));y=p[1]+(q[1]-p[1])*(500-p[0])/(q[0]-p[0]);return o+[(y-434)/w/.015]
    z=min((least_squares(resb,[np.radians(y),x[1],0,-.05,.3,1.15]) for y in (-10,5,20)),key=lambda z:z.cost).x;Rb,Ob=geo(z,D);print('up A',R[:,1].round(2),'B',Rb[:,1].round(2));print('london B ypr',np.degrees(z[:3]).round(1),'depth',z[5].round(2),'res',np.abs(resb(z)).max().round(2))
    up=unit((R[:,1]+Rb[:,1])[None])[0];c=cam0(w,h,D,up);M=Mesh(c,rgb);f=lambda R,O:(O,R[:,0]*W,-R[:,1]*H,R[:,2]);A,B=f(R,O),f(Rb,Ob);kA,kB=-R[:,2]*T,-Rb[:,2]*T
    for (O1,U,V,N),K,isB in ((A,kA,0),(B,kB,1)):
        Oa,Ua,Va,Na=A;up1=-unit(V[None])[0];rt=unit(U[None])[0];ra=unit(Ua[None])[0]
        if isB: # الجزء المغطّى من الشريحة الثانية ياخذ صورته من الأولى
            nb=N;pt=lambda q:(lambda P:((P-O1)@U/(U@U),(P-O1)@V/(V@V)))(c.ray(q)[0]*((O1@N)/(c.ray(q)[0]@N)));(u0,v0),(u1,v1)=pt((531,150)),pt((512,428));at0,at1=u0-(u1-u0)/(v1-v0)*v0,u0+(u1-u0)/(v1-v0)*(1-v0);G=lambda a,b:O1+U*a+V*b;S=lambda a,b:Oa+Ua*a+Va*b
            P=np.array([G(0,0),G(at0,0),G(0,1),G(at1,1)]);Q=np.array([S(0,0),S(at0,0),S(0,1),S(at1,1)]);M.add(P,M.proj(Q),np.tile(N,(4,1)),[[0,1,2],[1,3,2]],np.tile(Na,(4,1)));P=np.array([G(at0,0),G(1,0),G(at1,1),G(1,1)]);M.add(P,M.proj(P),np.tile(N,(4,1)),[[0,1,2],[1,3,2]])
        else: quad(M,O1,U,V,N)
        quad(M,O1+U+K,-U,V,-N,src=(Oa,Ua,Va),rest=Na)
        quad(M,O1+K,-K,V,-rt,src=(Oa+kA,-kA,Va),rest=-ra);quad(M,O1+U+K,-K,V,rt,src=(Oa+kA,-kA,Va),rest=-ra);quad(M,O1+K,U,-K,up1,src=(Oa+kA,Va,-kA),rest=-ra*.8+up1*.25)
    g=(A[0]+A[1]/2+A[2]/2+kA/2+B[0]+B[1]/2+B[2]/2+kB/2)/2;M.save(n,g,out)
def cookie(out,n):
    """كوكيز وحدة: قرص مدور بسماكته، وجهه الصورة نفسها، وحافته مدورة وظهره من نفس القطعة"""
    a,m=load(n);h,w=m.shape;rgb=bleed(a[...,:3],m,3);D=3.6;up=unit(np.array([[.05,.985,.16]]))[0];c=cam0(w,h,D,up);N=np.array([0,0,1.]);ct=max(cv2.findContours(m.astype('u1'),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0],key=len)[:,0].astype(float);o=ct.mean(0);an=np.unwrap(np.arctan2(ct[:,1]-o[1],ct[:,0]-o[0]));rr=np.hypot(*(ct-o).T);i=np.argsort(an%(2*np.pi));K=120;t=np.arange(K)/K*2*np.pi;ed=gaussian_filter1d(np.interp(t,(an%(2*np.pi))[i],rr[i],period=2*np.pi),1.1,mode='wrap')-1.2
    R3=ed.mean()/w;th=.125*R3*2;g=cv2.GaussianBlur(cv2.cvtColor(rgb,cv2.COLOR_BGR2GRAY),(0,0),2.2).astype(float);g-=cv2.GaussianBlur(g,(0,0),30);M=Mesh(c,rgb);at_=lambda q:o+np.stack([np.cos(t)*ed*q,np.sin(t)*ed*q],-1);Xx=lambda p:np.c_[(p[:,0]-w/2)/w,-(p[:,1]-h/2)/w,-D*np.ones(len(p))]
    ctr=Xx(o[None])[0];rad=unit(np.c_[np.cos(t),-np.sin(t),np.zeros(K)]);wob=1+.06*np.sin(t*5+1)+.04*np.sin(t*11)
    # الحافة: شريط من وجه القطعة نفسها ينفتح حواليها، يبدي من لون الطرف ويرجعله، حتى تكمل بدون خط
    Wb,hb=w,150;y0=M.room(hb);tt,v=np.meshgrid(np.arange(Wb)/Wb*2*np.pi,np.linspace(0,1,hb));fold=1-np.abs(2*v-1);rq=.965-.27*fold+.012*np.sin(tt*9)*fold;e2=np.interp(tt,np.r_[t,2*np.pi],np.r_[ed,ed[0]])
    smp=lambda ang,rad:samp(rgb,np.stack([o[0]+np.cos(ang)*e2*rad,o[1]+np.sin(ang)*e2*rad],-1));k=ss(.52,.95,v)[...,None];band=smp(tt,rq)*(1-k)+smp(-tt+2.4,rq)*k;M.tex[y0:y0+hb,:Wb]=np.clip(band*(1-.10*np.sin(v*np.pi))[...,None],0,255)
    pr=lambda x:np.sqrt(np.clip(1-(1-np.clip(x,0,1))**2,0,1));ff=np.array([.935,.90,.86,.80,.72,.62,.5,.36,.2,0]);rf=np.clip((1-ff)/.17,0,1)
    for sd in (1,-1):
        V=[];Q=[];Nn=[]
        for fi,r_ in zip(ff,rf):
            p=at_(fi);P=Xx(p);d=th*(pr(r_)-1);rel=samp(g[...,None],p)[:,0]*.00022*ss(0,.5,r_)
            V.append(P+N*(d*wob+rel)[:,None] if sd>0 else P-N*(th*1.72+d*.9*wob)[:,None]);q=at_(fi) if sd>0 else (lambda A_:o+np.stack([np.cos(A_)*np.interp(A_%(2*np.pi),np.r_[t,2*np.pi],np.r_[ed,ed[0]])*fi,np.sin(A_)*np.interp(A_%(2*np.pi),np.r_[t,2*np.pi],np.r_[ed,ed[0]])*fi],-1))(-t+2.4)
            Q.append(Xx(q));Nn.append(unit(rad*(1-r_)+N*sd*(.10+r_)))
        I=np.arange(len(ff)*K).reshape(len(ff),K);J=np.roll(I,-1,1);F=np.r_[np.c_[I[:-1].ravel(),J[:-1].ravel(),I[1:].ravel()],np.c_[J[:-1].ravel(),J[1:].ravel(),I[1:].ravel()]];R0=np.concatenate(Nn);R0=R0 if sd>0 else R0*np.array([1,1,-1.]);M.add(np.concatenate(V),M.proj(np.concatenate(Q)),np.concatenate(Nn),F,R0)
        if sd>0: top=V[0]
        else: bot=V[0]
    ph=np.linspace(0,1,15);T2=np.r_[np.arange(K),0];tu=np.r_[t,2*np.pi];rows=[]
    for x in ph: # نص دائرة بين الوجه والظهر
        an2=np.pi*x;f2=.935+.065*np.sin(an2);p=at_(f2)[T2];z=(top[:,2]*(1+np.cos(an2))/2+bot[:,2]*(1-np.cos(an2))/2)[T2];rows.append(np.c_[Xx(p)[:,:2],z])
    X3=np.stack(rows);r2=rad[T2];nm=np.stack([unit(r2*(.18+np.sin(np.pi*x))+N*np.cos(np.pi*x)*.9) for x in ph]);uv=np.stack([np.c_[tu/(2*np.pi)*(Wb-1)+.5,np.full(K+1,y0+1+x*(hb-3)),np.ones(K+1)] for x in ph]);M.grid(X3,uv,nm,np.stack([unit(r2*.35+N*.75)]*len(ph)))
    M.save(n,ctr-N*th*.86,out)
if __name__=='__main__':
    for f in sys.argv[2:] or ('chinese','blueberry','london','cookie_double','cookie_red','cookie_ny'): cookie(sys.argv[1],f) if f.startswith('cookie_') else globals()[f](sys.argv[1])
