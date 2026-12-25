"""الأصناف اللي شكلها خاص: الكيك الصيني (مخروط)، كيكة التوت (صندوق وفوگه كريمة)، لندن كيك (شريحتين)، وكل كوكيز (قرص)."""
import sys
from mesh3d import *
from organic import *
from spec import G
from scipy.spatial.transform import Rotation as Ro
def cam0(w,h,D,up): c=Cam(w,h,0,0,D);c.n=unit(np.array(up,float)[None])[0];return c
def FG(P): a,b=P.shape[:2];I=np.arange(a*b).reshape(a,b);return np.r_[np.c_[I[:-1,:-1].ravel(),I[:-1,1:].ravel(),I[1:,:-1].ravel()],np.c_[I[:-1,1:].ravel(),I[1:,1:].ravel(),I[1:,:-1].ravel()]]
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
    a,m=load(n);h,w=m.shape;rgb=bleed(a[...,:3],m);C2=[((0,0,0),(388*G,705*G)),((1,0,0),(912*G,236*G)),((0,1,0),(44*G,610*G)),((0,0,1),(436*G,1106*G)),((1,0,1),(898*G,628*G)),((0,1,1),(98*G,905*G))]
    def geo(x): R=Ro.from_euler('YXZ',x[:3]).as_matrix();L,W,H=np.exp(x[3:6]);D=np.exp(x[6]);O=np.array([x[7],x[8],-1])*D;return R,L,W,H,D,O
    def res(x):
        R,L,W,H,D,O=geo(x);c=cam0(w,h,D,R[:,1]);o=[]
        for (i,j,k),q in C2: P=O+R@np.array([i*L,-k*H,-j*W]);o+=list((c.proj(P[None])[0]-q)/w/.02)
        return o+[(x[6]-np.log(2.8))/.5]
    x=min((least_squares(res,[np.radians(y),np.radians(p),0,np.log(1.),np.log(.5),np.log(.5),np.log(2.8),-.15,-.12]) for y in (25,40,55) for p in (25,40,55)),key=lambda z:z.cost).x;R,L,W,H,D,O=geo(x);print('blueberry yaw/pitch/roll',np.degrees(x[:3]).round(1),'L W H',np.round([L,W,H],2),'D',round(D,2),'res',np.abs(res(x)).max().round(2),'up',R[:,1].round(2))
    ex,up,ez=R[:,0],R[:,1],R[:,2];c=cam0(w,h,D,up);M=Mesh(c,rgb);g=np.array
    A=O;sp=spare(M);bx=Box(A,ex*L,-up*H,-ez*W,.05,.016,5)
    # الكريمة: ظهرها مدوّر، وأسفلها متموّج مثل الوردات بالصورة
    ctr=A+ex*L/2-ez*W/2;Hc=.30*W/.5
    def P(f,v):
        sq=np.clip(1-np.abs(v)**7,0,1)**.5;lob=.055*np.abs(np.cos((v+1)*np.pi*2.4));ac=(W/2+.012+lob*W)*sq;return ctr+(v*(L/2+.02))[...,None]*ex+(np.cos(f)*ac)[...,None]*ez+(np.clip(np.sin(f),0,1)**.9*Hc*(1-.10*np.abs(np.sin((v+1)*np.pi*2.4)))*np.clip(1-np.abs(v)**5*.55,0,1)-.025)[...,None]*up
    def Nn(f,v): e=1e-3;return unit(np.cross(P(f+e,v)-P(f-e,v),P(f,np.clip(v+e,-1,1))-P(f,np.clip(v-e,-1,1))))
    GF,GV=np.meshgrid(np.linspace(0,np.pi,30),np.linspace(-1,1,70),indexing='ij');wp=Warp(c,tris(c,*[bx.pt(grid(bx,f))[0] for f in ('front','left','top')],P(GF,GV)),m)
    hb=300;y0=M.room(hb+24)+12;F,V=np.meshgrid(np.linspace(0,np.pi,hb),np.linspace(-1,1,w),indexing='ij');d,q=P(F,V),P(np.pi-F,-V);nn=Nn(F,V);sg=np.sign((nn*(d-ctr)).sum(-1).mean());nn*=sg;nv=(nn*unit(-d)).sum(-1);far=ss(.7,.95,V);k=ss(.10+.12*far,.30+.2*far,nv)[...,None];pr=lambda X:(lambda q:q+wp.disp(q,-1.,True))(c.proj(X.reshape(-1,3))).reshape(hb,w,2);k=np.where(((pr(d)[...,1]<4)|(pr(d)[...,0]<3))[...,None],0,k);k=cv2.GaussianBlur(k,(0,0),4)[...,None];M.tex[y0:y0+hb,:w]=np.clip(samp(rgb,pr(d))*k+samp(rgb,pr(q))*(1-k),0,255);M.tex[y0-12:y0]=M.tex[y0];M.tex[y0+hb:y0+hb+12]=M.tex[y0+hb-1]
    F,V=np.meshgrid(np.linspace(0,np.pi,36),np.linspace(-1,1,90),indexing='ij');nn=np.nan_to_num(Nn(F,V))*sg;nb=np.nan_to_num(Nn(np.pi-F,-V))*sg;v=ss(.02,.32,(nn*unit(-P(F,V))).sum(-1));L0=np.clip(nn@LIGHT,0,1)*v+(1-v);M.grid(wp(P(F,V),0.,True),np.stack([(V+1)/2*(w-1)+.5,y0+F/np.pi*(hb-1)+.5,np.ones_like(F)],-1),nn,dull(L0.reshape(-1)).reshape(nn.shape));
    for f in FACE:
        l=grid(bx,f);X,nn=bx.pt(l)
        if f in('front','left','top'): Q=wp(X,5.);M.add(Q.reshape(-1,3),M.proj(Q.reshape(-1,3)),nn.reshape(-1,3),FG(X))
        else:
            l2=np.clip(l,.06,.94);l2=l2*[1,1,0] if f in('back','bottom') else l2*[0,1,1];R0,n0=bx.pt(l2);Q=wp(X,-9.);M.add(Q.reshape(-1,3),sp(R0).reshape(-1,3),nn.reshape(-1,3),FG(X),dull(1.,X.size//3))
    M.save(n,ctr-up*(H-Hc)/2,out)
def london(out,n='london_cake'):
    a,m=load(n);h,w=m.shape;rgb=bleed(a[...,:3],m)
    def geo(x,D): return Ro.from_euler('YXZ',x[:3]).as_matrix(),np.array([x[3],x[4],-x[5]])*D
    CA=[((0,0,0),(102*G,240*G)),((1,0,0),(602*G,158*G)),((1,1,0),(580*G,560*G)),((0,1,0),(168*G,698*G)),((0,0,1),(20*G,222*G)),((0,1,1),(62*G,615*G))]
    def res(x):
        R,O=geo(x,np.exp(x[6]));c=cam0(w,h,np.exp(x[6]),R[:,1]);W,H,T=np.exp(x[7:10]);o=[]
        for (i,j,k),q in CA: o+=list((c.proj((O+R@np.array([i*W,-j*H,-k*T]))[None])[0]-q)/w/.015)
        return o+[(x[6]-np.log(1.8))/.6]
    x=min((least_squares(res,[np.radians(y),np.radians(p),0,-.4,.17,1.,np.log(1.8),np.log(.6),np.log(.5),np.log(.25)]) for y in (15,30,45) for p in (10,25,40)),key=lambda z:z.cost).x;D=np.exp(x[6]);R,O=geo(x,D);W,H,T=np.exp(x[7:10]);print('london A ypr',np.degrees(x[:3]).round(1),'W H T',np.round([W,H,T],2),'D',round(D,2),'res',np.abs(res(x)).max().round(2))
    CB=[((1,0,0),(906*G,138*G),1),((1,1,0),(896*G,492*G),1),((0,0,0),(405*G,118*G),.35),((0,0,1),(388*G,58*G),.35),((1,0,1),(850*G,58*G),.25)]
    def resb(z):
        R,O=geo(z,D);c=cam0(w,h,D,R[:,1]);o=[]
        for (i,j,k),q,g in CB: o+=list((c.proj((O+R@np.array([i*W,-j*H,-k*T]))[None])[0]-q)/w/.015*g)
        p,q=c.proj(np.array([O+R@[0,-H,0],O+R@[W,-H,0]]));y=p[1]+(q[1]-p[1])*(600*G-p[0])/(q[0]-p[0]);return o+[(y-504*G)/w/.015]
    z=min((least_squares(resb,[np.radians(y),x[1],0,-.05,.3,1.15]) for y in (-10,5,20)),key=lambda z:z.cost).x;Rb,Ob=geo(z,D);print('up A',R[:,1].round(2),'B',Rb[:,1].round(2));print('london B ypr',np.degrees(z[:3]).round(1),'depth',z[5].round(2),'res',np.abs(resb(z)).max().round(2))
    up=unit((R[:,1]+Rb[:,1])[None])[0];c=cam0(w,h,D,up);M=Mesh(c,rgb);f=lambda R,O:(O,R[:,0]*W,-R[:,1]*H,R[:,2]);A,B=f(R,O),f(Rb,Ob);kA,kB=-R[:,2]*T,-Rb[:,2]*T
    sp=spare(M);bA=Box(A[0],A[1],A[2],kA,.028,.010,3);bB=Box(B[0],B[1],B[2],kB,.028,.010,8);O1,U,V,N=B
    pt=lambda q:(lambda P:((P-O1)@U/(U@U),(P-O1)@V/(V@V)))(c.ray(q)[0]*((O1@N)/(c.ray(q)[0]@N)));(u0,v0),(u1,v1)=pt((606*G,162*G)),pt((588*G,470*G));cutl=lambda b:np.clip(u0+(u1-u0)/(v1-v0)*(b-v0),.02,.9)
    see=lambda b,L:[b.pt(grid(b,f))[0] for f in L];tA,tB=tris(c,*see(bA,('front','left','top'))),tris(c,*see(bB,('front','top','right')));wA=Warp(c,tA,m,occ=hull(tB,h,w));wB=Warp(c,tB,m,occ=hull(tA,h,w,3))
    hide=cv2.dilate(wA.mask,np.ones((21,21),'u1'));ds=np.linspace(0,1,40);us=np.linspace(0,.9,120);UU,DD=np.meshgrid(us,ds,indexing='ij');q=c.proj(bB.pt(np.stack([UU,0*UU,DD],-1))[0].reshape(-1,3)).round().astype(int);hd=hide[q[:,1].clip(0,h-1),q[:,0].clip(0,w-1)].reshape(UU.shape)>0
    tc=np.array([us[hd[:,i]].max(initial=0) for i in range(40)]);tc=gaussian_filter1d(tc,1.5,mode='nearest').clip(0,.62);cutt=lambda b:np.interp(b,ds,tc);pA=lambda l:bA.pt(l)
    for b,wp,isB in ((bA,wA,0),(bB,wB,1)):
        for f in FACE:
            cu=cutl if f=='front' else cutt;L=[(grid(b,f),0)] if not(isB and f in('front','top')) else [(grid(b,f,a1=cu),1),(grid(b,f,a0=cu),0)]
            for l,hid in L:
                P,nn=b.pt(l);show=not hid and f in (('front','top') if isB else ('front','top','left'))
                bk=1.12 if isB else 1.
                if show: Q=wp(P,5.)*bk;M.add(Q.reshape(-1,3),M.proj(Q.reshape(-1,3)),nn.reshape(-1,3),FG(P))
                elif hid:
                    l2=l.copy();C0=cu(l[...,1] if f=='front' else l[...,2])+.012;l2[...,0]=np.clip(2*C0-l[...,0],0,.985);R0,_=b.pt(l2);Q=wp(P,-3.)*bk;M.add(Q.reshape(-1,3),M.proj(wp(R0,0.).reshape(-1,3)),nn.reshape(-1,3),FG(P))
                else:
                    Q=wp(P,-9.)*bk;l2=np.clip(l,.05,.95)
                    if f in('front','back'): l2=l2*[1,1,0];rs_=1
                    elif f in('left','right'): l2=np.stack([0*l2[...,0],l2[...,1],l2[...,2]],-1)
                    else: l2=np.stack([0*l2[...,0],l2[...,0],l2[...,2]],-1)
                    R0,n0=pA(l2);M.add(Q.reshape(-1,3),sp(R0).reshape(-1,3),nn.reshape(-1,3),FG(P),dull(1.,P.size//3))
    g=(A[0]+A[1]/2+A[2]/2+kA/2+B[0]+B[1]/2+B[2]/2+kB/2)/2;M.save(n,g,out)
def cookie(out,n):
    """كوكيز وحدة: قرص مدور بسماكته، وجهه الصورة نفسها، وحافته مدورة وظهره من نفس القطعة"""
    a,m=load(n);h,w=m.shape;rgb=bleed(a[...,:3],m,3);D=3.6;up=unit(np.array([[.05,.985,.16]]))[0];c=cam0(w,h,D,up);N=np.array([0,0,1.]);ct=max(cv2.findContours(m.astype('u1'),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0],key=len)[:,0].astype(float);o=ct.mean(0);an=np.unwrap(np.arctan2(ct[:,1]-o[1],ct[:,0]-o[0]));rr=np.hypot(*(ct-o).T);i=np.argsort(an%(2*np.pi));K=120;t=np.arange(K)/K*2*np.pi;ed=gaussian_filter1d(np.interp(t,(an%(2*np.pi))[i],rr[i],period=2*np.pi),5,mode='wrap')-2.2
    R3=ed.mean()/w;th=.088*R3*2;g=cv2.GaussianBlur(cv2.cvtColor(rgb,cv2.COLOR_BGR2GRAY),(0,0),2.2).astype(float);g-=cv2.GaussianBlur(g,(0,0),30);M=Mesh(c,rgb);at_=lambda q:o+np.stack([np.cos(t)*ed*q,np.sin(t)*ed*q],-1);Xx=lambda p:np.c_[(p[:,0]-w/2)/w,-(p[:,1]-h/2)/w,-D*np.ones(len(p))]
    ctr=Xx(o[None])[0];rad=unit(np.c_[np.cos(t),-np.sin(t),np.zeros(K)]);wob=1+.06*np.sin(t*5+1)+.04*np.sin(t*11)
    # الحافة: شريط من وجه القطعة نفسها ينفتح حواليها، يبدي من لون الطرف ويرجعله، حتى تكمل بدون خط
    Wb,hb=w,150;y0=M.room(hb);tt,v=np.meshgrid(np.arange(Wb)/Wb*2*np.pi,np.linspace(0,1,hb));fold=1-np.abs(2*v-1);rq=.985-.115*fold+.008*np.sin(tt*9)*fold;e2=np.interp(tt,np.r_[t,2*np.pi],np.r_[ed,ed[0]])
    smp=lambda ang,rad:samp(rgb,np.stack([o[0]+np.cos(ang)*e2*rad,o[1]+np.sin(ang)*e2*rad],-1));k=ss(.45,.60,v)[...,None];band=smp(tt,rq)*(1-k)+smp(-tt+2.4,rq)*k;M.tex[y0:y0+hb,:Wb]=np.clip(band*(1-.10*np.sin(v*np.pi))[...,None],0,255)
    pr=lambda x:np.sqrt(np.clip(1-(1-np.clip(x,0,1))**2,0,1));ff=np.array([.955,.91,.86,.80,.72,.62,.5,.36,.2,0]);rf=np.clip((1-ff)/.17,0,1)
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
        an2=np.pi*x;f2=.955+.045*np.sin(an2);p=at_(f2)[T2];z=(top[:,2]*(1+np.cos(an2))/2+bot[:,2]*(1-np.cos(an2))/2)[T2];rows.append(np.c_[Xx(p)[:,:2],z])
    X3=np.stack(rows);r2=rad[T2];nm=np.stack([unit(r2*(.18+np.sin(np.pi*x))+N*np.cos(np.pi*x)*.9) for x in ph]);uv=np.stack([np.c_[tu/(2*np.pi)*(Wb-1)+.5,np.full(K+1,y0+1+x*(hb-3)),np.ones(K+1)] for x in ph]);M.grid(X3,uv,nm,np.stack([unit(r2*.35+N*.75)]*len(ph)))
    M.save(n,ctr-N*th*.86,out)
if __name__=='__main__' and 0:
    for f in sys.argv[2:] or ('chinese','blueberry','london','cookie_double','cookie_red','cookie_ny'): cookie(sys.argv[1],f) if f.startswith('cookie_') else globals()[f](sys.argv[1])
