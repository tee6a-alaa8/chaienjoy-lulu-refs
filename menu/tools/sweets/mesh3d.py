"""يبني مجسّم كل حلوى من صورتها ويحفظه للمنيو: img/m/<id>.bin (الشكل) و img/m/<id>.webp (الصورة نفسها ممدودة للجوانب المخفية)."""
import sys,struct,cv2,numpy as np,mapbox_earcut as ec
from scipy.optimize import least_squares,minimize
from scipy.ndimage import distance_transform_edt,gaussian_filter1d,median_filter
import os
from build3d import S,Cam,rs,fit,C,HI
from spec import SIZE
LIGHT=np.array([-.36,.74,.57]);LIGHT/=np.linalg.norm(LIGHT)
unit=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
FINE={}
def load(n):
    f=HI and os.path.join(HI,n+'.png');a=cv2.imread(f if f and os.path.exists(f) else C+n+'.webp',-1);FINE[n]=a
    if n in SIZE: a=cv2.resize(a,SIZE[n],interpolation=cv2.INTER_AREA)
    m=a[...,3]>127;k,l,st,_=cv2.connectedComponentsWithStats(m.astype('u1'));m=np.isin(l,[i for i in range(1,k) if st[i,4]>.02*m.sum()]) if k>2 else m;return a,m
def bleed(rgb,m,er=2):
    """الألوان تنمد لبره الحافة، حتى ما تطلع أي هالة على الأطراف"""
    k=cv2.erode(m.astype('u1'),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*er+1,)*2))>0;d,i=distance_transform_edt(~k,return_indices=True);o=rgb[i[0],i[1]];b=cv2.GaussianBlur(o,(0,0),3);w=np.clip(d/14,0,1)[...,None];return np.where(k[...,None],rgb,(o*(1-w)+b*w)).astype('u1')
class Mesh:
    def __init__(s,cam,tex): s.cam,s.tex,s.P,s.Q,s.N,s.L,s.F,s.n=cam,tex,[],[],[],[],[],0;s.H=tex.shape[0];s.base=tex.copy()
    def add(s,P,uvq,N,F,rest=None,k=1.):
        """rest: اتجاه الوجه اللي انلگطت منه الصورة، حتى الضوء ما ينحسب مرتين"""
        P,uvq,N=np.asarray(P,float),np.asarray(uvq,float),unit(np.asarray(N,float));r=N if rest is None else unit(np.asarray(rest,float));s.P.append(P);s.Q.append(uvq);s.N.append(N);s.L.append(np.clip((r@LIGHT),0,1)/1.*np.ones(len(P)));s.F.append(np.asarray(F,int)+s.n);s.n+=len(P)
    def proj(s,P):
        d=-P[:,2];q=s.cam.proj(P);return np.c_[q*d[:,None],d]
    def strip(s,A,B,qa,qb,N,closed=False,rest=None):
        n=len(A);F=[]
        for i in range(n if closed else n-1): j=(i+1)%n;F+=[[i,j,n+i],[j,n+j,n+i]]
        s.add(np.r_[A,B],np.r_[qa,qb],np.r_[N,N],F,None if rest is None else np.r_[rest,rest])
    def grid(s,P,uv,N,rest=None):
        a,b=P.shape[:2];I=np.arange(a*b).reshape(a,b);F=np.r_[np.c_[I[:-1,:-1].ravel(),I[:-1,1:].ravel(),I[1:,:-1].ravel()],np.c_[I[:-1,1:].ravel(),I[1:,1:].ravel(),I[1:,:-1].ravel()]];s.add(P.reshape(-1,3),uv.reshape(-1,3),N.reshape(-1,3),F,None if rest is None else rest.reshape(-1,3))
    def room(s,h):
        """مكان إضافي جوّه الصورة للأجزاء المخبوزة"""
        y=s.H;s.tex=np.r_[s.tex,np.zeros((h,s.tex.shape[1],3),'u1')];s.H+=h;return y
    def fine(s,n,big):
        """الصورة النهائية: مكان الصورة الأصلية ياخذ الدقة العالية، والأجزاء المخبوزة تنكبر وياها"""
        t=s.tex;a=FINE[n];h,w=s.base.shape[:2];f=min(a.shape[1]/w,big/max(t.shape[:2]));T=cv2.resize(t,(round(t.shape[1]*f),round(t.shape[0]*f)),interpolation=cv2.INTER_CUBIC if f>1 else cv2.INTER_AREA);H,W=round(h*f),round(w*f)
        if f<=1: return T
        b=cv2.resize(bleed(a[...,:3],a[...,3]>127,3),(W,H),interpolation=cv2.INTER_AREA);k=(np.abs(t[:h,:w].astype(int)-s.base).max(-1)>3).astype('u1');k=cv2.GaussianBlur(cv2.dilate(k,np.ones((5,5),'u1')).astype('f4'),(0,0),2);k=cv2.resize(k,(W,H))[...,None];T[:H,:W]=np.clip(b*(1-k)+T[:H,:W]*k,0,255);return T
    def save(s,n,c0,out):
        P,Q,N,L,F=np.concatenate(s.P),np.concatenate(s.Q),np.concatenate(s.N),np.concatenate(s.L),np.concatenate(s.F);p=P-c0;sc=np.abs(p).max();cam=s.cam
        # حدود الدوران كله: حتى نعرف شكد تحتاج مساحة
        up=cam.n;B=[]
        for t in np.linspace(0,2*np.pi,48,endpoint=False):
            q=p*np.cos(t)+np.cross(up,p)*np.sin(t)+np.outer(p@up,up)*(1-np.cos(t))+c0;z=-q[:,2];B.append([(q[:,0]/z).min()*cam.D,(q[:,0]/z).max()*cam.D,(q[:,1]/z).min()*cam.D,(q[:,1]/z).max()*cam.D])
        B=np.array(B);x0,x1,y0,y1=B[:,0].min(),B[:,1].max(),B[:,2].min(),B[:,3].max();r=np.linalg.norm(p,axis=1).max()
        W,H=s.tex.shape[1],s.H;w=Q[:,2];wm=w.max();uv=Q[:,:2]/w[:,None]/[W,H]
        assert len(P)<65536 and uv.min()>-.35 and uv.max()<1.35,(n,uv.min(0),uv.max(0))
        v=np.zeros(len(P),dtype=[('p','<i2',3),('w','<u2'),('uv','<i2',2),('n','i1',3),('l','u1')]);v['p']=np.round(p/sc*32767);v['w']=np.round(w/wm*65535);v['uv']=np.round(np.clip(uv,-1,1)*32767)if False else np.round(uv/1.4*32767);v['n']=np.round(N*127);v['l']=np.round(L*255)
        head=np.array([len(P),len(F)*3,sc,cam.D,*c0,*cam.n,x0,x1,y0,y1,r,cam.h/cam.w],'<f4');open(out+n+'.bin','wb').write(head.tobytes()+v.tobytes()+F.astype('<u2').tobytes())
        t=s.fine(n,1600)
        if hasattr(s,'solid'): h,w=s.base.shape[:2];f=t.shape[1]/s.tex.shape[1];al=np.full(t.shape[:2],255,'u1');A0=FINE[n][...,3];A0=cv2.resize(A0,(round(w*f),round(h*f)),interpolation=cv2.INTER_AREA);al[:A0.shape[0],:A0.shape[1]]=A0;t=np.dstack([t,al])
        cv2.imwrite(out+n+'.webp',t,[cv2.IMWRITE_WEBP_QUALITY,88]);print(f'{n:22s} verts={len(P)} tris={len(F)} r={r:.2f} span x[{x0:.2f},{x1:.2f}] y[{y0:.2f},{y1:.2f}]')
def samp(tex,q): return cv2.remap(tex,q[...,0].astype('f4'),q[...,1].astype('f4'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).astype(float)
def arc(p): return np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
def at(p,s,t): return np.stack([np.interp(t,s,p[:,k]) for k in range(p.shape[1])],1)
def snap(p,m,no,reach=13):
    """يلزّق الخط على حافة القطعة الحقيقية"""
    f=cv2.GaussianBlur(m.astype('f4'),(0,0),1.1);t=unit(np.gradient(p,axis=0));nn=np.c_[-t[:,1],t[:,0]];R=np.arange(-reach,reach+.1,.5);v=np.stack([cv2.remap(f,(p[:,0]+nn[:,0]*r).astype('f4')[None],(p[:,1]+nn[:,1]*r).astype('f4')[None],cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)[0] for r in R],1);off=np.zeros(len(p));ok=np.zeros(len(p),bool)
    for i in range(len(p)):
        x=np.nonzero((v[i,:-1]-.5)*(v[i,1:]-.5)<0)[0]
        if len(x): j=x[np.argmin(np.abs(R[x]))];off[i]=R[j];ok[i]=True
    for b in no:
        k=(p[:,0]>b[0])&(p[:,0]<b[1])&((p[:,1]>b[2])&(p[:,1]<b[3]) if len(b)==4 else True);off[k]=0;ok[k]=True
    if ok.any(): off=np.interp(np.arange(len(p)),np.nonzero(ok)[0],off[ok])
    off=gaussian_filter1d(median_filter(off,5,mode='nearest'),.8);return p+nn*off[:,None]
def heights(cam,A,d,m,H,free):
    """شكد ينزل الجانب لحد ما تخلص القطعة بالصورة"""
    f=m.astype('f4');T=np.linspace(0,1.25*H,260);h=np.full(len(A),np.nan)
    for i in range(len(A)):
        if not free[i]: continue
        q=cam.proj(A[i]+np.outer(T,d[i]));v=cv2.remap(f,q[:,0].astype('f4')[None],q[:,1].astype('f4')[None],cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)[0]>.5;j=np.nonzero(v&(T>.25*H))[0]
        if len(j): h[i]=T[j[-1]]
    ok=~np.isnan(h);h=np.interp(np.arange(len(A)),np.nonzero(ok)[0],h[ok]) if ok.any() else np.full(len(A),H);md=np.median(h);return np.clip(gaussian_filter1d(median_filter(h,7,mode='nearest'),1.2,mode='nearest'),md*.86,md*1.12)
def lathe(M,c3,ax,up,R,Z,src,size,lim=80,lean=0,direct=False,rows=40,see=(.1,.34),ruf=None):
    """قطعة مخروطة: گدامها من الصورة، وظهرها من گدامها. تنخبز بشريط جوّه الصورة"""
    W,h=size;y0=M.room(h);view=unit(-c3[None])[0];side=unit(np.cross(up,view)[None])[0];fr=np.cross(side,up);l=arc(np.c_[R,Z]);l/=l[-1]
    def P(ph,t):
        r=np.interp(t,l,R);z=np.interp(t,l,Z)
        if ruf: r=r*(1+ruf[1]*np.cos(ruf[0]*ph+5*t)*np.clip(1.15-t,0,1)*ss(0,.10,1-t))
        return c3+(np.sin(ph)*r)[...,None]*side+(np.cos(ph)*r)[...,None]*fr+z[...,None]*up+(z*lean)[...,None]*side
    def Nn(ph,t): e=.012;dr=np.interp(t+e,l,R)-np.interp(t-e,l,R);dz=np.interp(t+e,l,Z)-np.interp(t-e,l,Z);return unit((np.sin(ph)*dz)[...,None]*side+(np.cos(ph)*dz)[...,None]*fr-dr[...,None]*up)
    pr=lambda X:M.cam.proj(X.reshape(-1,3)).reshape(X.shape[0],X.shape[1],2);ph,t=np.meshgrid(np.linspace(-np.pi,np.pi,W),np.linspace(1,0,h));d=P(ph,t);nv=(Nn(ph,t)*unit(-d)).sum(-1);w=ss(*see,nv)[...,None];wr=lambda q:(q+np.pi)%(2*np.pi)-np.pi;acc=0;ws=0
    for c_ in np.radians([0,120,-120]): q=wr(ph-c_);k=ss(np.radians(68),np.radians(52),np.abs(q))[...,None]+1e-4;acc=acc+samp(src,pr(P(np.clip(q,-1.2,1.2),t)))*k;ws=ws+k
    M.tex[y0:y0+h,:W]=np.clip(samp(src,pr(d))*w+acc/ws*(1-w),0,255)
    ph,t=np.meshgrid(np.linspace(-np.pi,np.pi,97 if direct else 73),np.linspace(1,0,rows));u=(ph+np.pi)/(2*np.pi)*(W-1)+.5;v=y0+(1-t)*(h-1)+.5;n=Nn(ph,t);b=ph*0;nw=(n*unit(-P(ph,t))).sum(-1);nr=np.where((nw>see[0])[...,None],n,Nn(b,t));X=P(ph,t);a,b2=X.shape[:2];I=np.arange(a*b2).reshape(a,b2);Q4=np.stack([I[:-1,:-1],I[:-1,1:],I[1:,:-1],I[1:,1:]],-1).reshape(-1,4);vis=(nw.ravel()[Q4]>see[1]+.02).all(1)&direct
    for k,UV in ((vis,None),(~vis,np.stack([u,v,np.ones_like(u)],-1).reshape(-1,3))):
        q=Q4[k]
        if len(q): ids,inv=np.unique(q,return_inverse=True);inv=inv.reshape(-1,4);Y=X.reshape(-1,3)[ids];M.add(Y,M.proj(Y) if UV is None else UV[ids],n.reshape(-1,3)[ids],np.r_[inv[:,[0,1,2]],inv[:,[1,3,2]]],nr.reshape(-1,3)[ids])
def slab(n,o,out):
    """شريحة مثلثة أو علبة: السطح مستوي والجوانب تنزل من حافته"""
    a,m=load(n);h,w=m.shape;x,_=fit(o,w,h)
    if o['kind']=='box': # الأربع علب نفس القياس، فنسبة الطول للعرض وحدة
        def res(z):
            e,r,l=z;D=np.exp(l);c=Cam(w,h,e,r,D);k=-D*np.sin(e);g=lambda p:c.plane(p,k)[0];L=o['long'];s=o['short'];u=lambda a,b:unit((g(b)-g(a))[None])[0];l1,l2,s1,s2=u(L[0],L[1]),u(L[2],L[3]),u(s[0],s[1]),u(s[2],s[3]);cr=lambda a,b:np.dot(np.cross(a,b),c.n);q=unit((l1+l2)[None])[0];P=c.plane(np.array(o['crease']+o['back'],float),k);R=np.ptp(P@q)/np.ptp(P@np.cross(c.n,q));return [np.log(R/2.75)/.025,cr(l1,l2)/.03,cr(s1,s2)/.05,q@s1/.05,q@s2/.05,r/.07,(l-np.log(3.2))/.4]
        z=least_squares(res,[x[0],x[1],x[2]]).x;x=[*z,.25]
    e,r,l,H=x;D=np.exp(l);cam=Cam(w,h,e,r,D);k=-D*np.sin(e);up=cam.n;rgb=bleed(a[...,:3],m);src=rgb.copy();body=rgb.copy();dl=o.get('dollop')
    if dl:
        pm=np.zeros((h,w),'u1');cv2.fillPoly(pm,[np.array(dl['poly'],int)],255);pm=cv2.dilate(pm,np.ones((13,13),'u1'));(dx,dy),_=o['clone'];sh=cv2.warpAffine(rgb,np.float32([[1,0,-dx],[0,1,-dy]]),(w,h),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT);sm=cv2.inpaint(rgb,pm,5,cv2.INPAINT_TELEA);lo=lambda q:cv2.GaussianBlur(q,(0,0),14).astype(float);sh=np.clip(sh+lo(sm)-lo(sh),0,255);f=cv2.GaussianBlur(pm,(0,0),2.5)[...,None]/255.;sh=sh if o['clone'][1]==0 else np.clip(lo(sm)+(rgb[60:61,60:61]*0),0,255);body=(rgb*(1-f)+sh*f).astype('u1');src=bleed(a[...,:3],m&(cv2.fillPoly(np.zeros((h,w),'u1'),[np.array(dl['poly'],int)],1)>0),2)
    M=Mesh(cam,body);M.base=rgb;no=o.get('nosnap',[]);cr,bk=rs(o['crease'],3.),rs(o['back'],3.);sil=np.zeros(len(cr),bool)
    bk=snap(bk,m,no)
    if o['kind']=='wedge':
        j=int(np.argmin(np.linalg.norm(bk-np.array(o['B']),axis=1)));a0,a1=(j,len(bk)) if o['tip']=='R' else (0,j+1);g=bk[a0:a1];
        if len(g)>9: bk[a0:a1]=np.c_[gaussian_filter1d(g[:,0],o.get('soft',4),mode='nearest'),gaussian_filter1d(g[:,1],o.get('soft',4),mode='nearest')]
    bk[0],bk[-1]=cr[-1],cr[0]
    if o['kind']=='box': cr=np.c_[gaussian_filter1d(cr[:,0],3,mode='nearest'),gaussian_filter1d(cr[:,1],3,mode='nearest')];bk[0],bk[-1]=cr[-1],cr[0]
    T=np.r_[cr,bk[1:-1]];P=cam.plane(T,k);nc=len(cr);A=P[:nc];ctr=(P.max(0)+P.min(0))/2;F=ec.triangulate_float64(T.astype(float),np.array([len(T)],'u4')).reshape(-1,3);M.add(P,M.proj(P),np.tile(up,(len(P),1)),F)
    tan=lambda Q:unit(np.gradient(gaussian_filter1d(Q,4 if o['kind']=='wedge' else 6,axis=0,mode='nearest'),axis=0));inw=lambda Q,s:unit(np.cross(up,tan(Q)))*s
    s=1 if (inw(A,1)*(ctr-A)).sum()>0 else -1;tp=o.get('taper',0);IN=inw(A,s);dn=-up+IN*tp;face=(-IN*unit(-A)).sum(1);hh=heights(cam,A,dn,m,H,face>.3);Bt=A+dn*hh[:,None];
    sc=arc(A);good=np.nonzero(face>(.34 if o['kind']=='box' else -9))[0];ga,gb=sc[good[0]],sc[good[-1]];ga,gb=(ga+.04*sc[-1],gb-.03*sc[-1]) if o['kind']=='box' else (ga,gb);fold=lambda t:gb-np.abs((np.asarray(t)-ga)%(2*(gb-ga))-(gb-ga)) if o['kind']=='box' else np.clip(t,0,sc[-1])
    fh=fold
    if 'hid' in o: h0,h1=[sc[int(np.argmin(np.linalg.norm(cr-np.array(q),axis=1)))] for q in o['hid']];fh=lambda t:walk(np.asarray(t)-sc[-1])
    def walk(x):
        # الجهة المخفية: تبدي من نهاية الواجهة وترجع لبدايتها، وتلتف على الركن مثل ما هو بالصورة، حتى ما يبين خط بين الفاتح والغامق
        L=sg[-1];l1,l3=max(gb-h1,0),max(h0-ga,0);lm=max(L-l1-l3,1e-6);k=min((1,3,5),key=lambda q:abs(np.log(q*(h1-h0)/lm)));y=(x-l1)/lm*k;f=1-np.abs((y+1)%2-1) if False else np.where((np.floor(y)%2)==0,1-(y-np.floor(y)),y-np.floor(y))
        return np.where(x<l1,gb-x,np.where(x>L-l3,h0-(x-(L-l3)),h0+(h1-h0)*f))
    G=cam.plane(np.r_[T[nc-1:],T[:1]],k);sg=arc(G)
    if 'gold' in o: ga,gb=[sc[int(np.argmin(np.linalg.norm(cr-np.array(q),axis=1)))] for q in o['gold']];src_h=np.interp(fold(sc),sc,hh) # جانب العلبة مخفي بالصورة: ياخذ ذهب واجهتها
    ts=fold(sc);ga3=at(A,sc,ts);gd3=at(dn,sc,ts);M.strip(A,Bt,M.proj(ga3),M.proj(ga3+gd3*(src_h if 'gold' in o else hh)[:,None]),-IN,rest=at(-IN,sc,ts))
    # الجوانب المخفية: كل نقطة تاخذ صورتها من نفس المكان بالجهة الظاهرة
    def hidden(G,t,shade=1.):
        g=at(A,sc,t);hs=np.interp(t,sc,hh);dg=at(dn,sc,t);iG=inw(G,1);iG*=np.sign((iG*(ctr-G)).sum());L=G+(-up+iG*tp)*hs[:,None];M.strip(G,L,M.proj(g),M.proj(g+dg*(np.interp(t,sc,hh) if 'gold' not in o else hs)[:,None]),-iG,rest=at(-IN,sc,t));return hs
    if o['kind']=='box': hidden(G,fh(sc[-1]+sg))
    else:
        R=o['tip']=='R';iB=int(np.argmin(np.linalg.norm(cam.proj(G)-np.array(o['B']),axis=1)));cut,rim=(G[:iB+1],G[iB:]) if R else (G[iB:],G[:iB+1]);tc=arc(cut);tc=.02+.96*tc/tc[-1];hs=hidden(cut,(1-tc)*sc[-1] if R else (1-tc)*sc[-1]);tr=arc(rim);q=tr/tr[-1];wave=1-np.abs(2*q-1)
        if isinstance(o['crust'],str): b=o.get('skip',0)*sc[-1]+wave*min(tr[-1]/2,.42*sc[-1]);hidden(rim,b if R else sc[-1]-b)
        else:
            # كراست ملبّس كريمة: قطعة من السطح تنعاد مثل المرآة، وتنخبز على شريط
            cr4=o['crust'];Wb,hb=min(w,480),220;y0=M.room(hb);pp=lambda t:1-np.abs(t%2-1);a,b=np.meshgrid(np.linspace(0,1,Wb),np.linspace(0,1,hb));u=pp(a*cr4['reps'][0]+.03*np.sin(b*19))[...,None];v=pp(b*cr4['reps'][1]+.10*np.sin(a*5.3)+.05*np.sin(a*13+1))[...,None];c4=np.array(cr4['quad'],float);rm=samp(body,(c4[0]*(1-u)+c4[1]*u)*(1-v)+(c4[3]*(1-u)+c4[2]*u)*v);M.tex[y0:y0+hb,:Wb]=np.clip(rm*.35+cv2.GaussianBlur(rm,(0,0),3)*.65,0,255)
            iG=inw(rim,1);iG*=np.sign((iG*(ctr-rim)).sum());hr=(hs[-1]+(hh[0]-hs[-1])*q) if R else (hh[-1]+(hs[0]-hh[-1])*q);x=.5+q*(Wb-1);one=np.ones(len(rim));M.strip(rim,rim-up*hr[:,None],np.c_[x,one*(y0+1.5),one],np.c_[x,one*(y0+hb-1.5),one],-iG,rest=np.tile(up,(len(rim),1))*.6-iG*.4)
    if dl:
        c3=cam.plane(dl['c'],k)[0];z1=None;ps=np.array(dl['poly'],float);tip=np.array(dl['tip'],float);px=w*D/-c3[2];g=lambda z:cam.proj((c3+up*z)[None])[0];zt=minimize(lambda z:(g(z[0])[1]-tip[1])**2,[.15],method='Nelder-Mead').x[0];Zs=np.linspace(0,zt,16);R=[]
        for z in Zs:
            y=g(z)[1];X=[p[0]+(q[0]-p[0])*(y-p[1])/(q[1]-p[1]) for p,q in zip(ps,np.roll(ps,-1,0)) if (p[1]-y)*(q[1]-y)<0];R.append((max(X)-min(X))/2/px if X else 0)
        R=np.array(R);R[0]=max(R[0],R[1]);R[-1]=0;R=gaussian_filter1d(R,.8,mode='nearest');R[-1]=0;Rz=np.r_[R[0]*.9,R];Zz=np.r_[-.012,Zs];lathe(M,c3,None,up,Rz,Zz,src,(w,300),lean=(tip[0]-dl['c'][0])/px/zt,see=(.26,.50),rows=44,ruf=dl.get('ruf'))
    # محور الدوران: وسط القطعة
    if o['kind']=='wedge': t3=P[nc-1] if o['tip']=='R' else P[0];far=(A[0]+G[iB])/2 if o['tip']=='R' else (A[-1]+G[iB])/2;c0=t3+(far-t3)*.56-up*np.median(hh)/2
    else: c0=ctr-up*np.median(hh)/2
    M.save(n,c0,out)
if __name__=='__main__':
    out=sys.argv[1]
    for n in sys.argv[2:] or list(S): slab(n,S[n],out)
