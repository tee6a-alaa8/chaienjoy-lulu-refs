"""يكمّل الجزء المغطّى من الكوكيز من قطعه الظاهرة هو نفسه: لكل مكان ناقص يدوّر على أقرب قطعة حقيقية تشبه جيرانها
(بأي لفّة)، ويحطها، ويمزج الحدود. ماكو أي بكسل مرسوم."""
import os
import cv2,numpy as np,sys
from numba import njit,prange
from scipy.ndimage import gaussian_filter,gaussian_filter1d
import scipy.sparse as sp,scipy.sparse.linalg as sl
S=os.environ['SWEETS_WORK']+'/food/';R=350;N=2*R+80;C=N/2
rgb=cv2.imread(S+'r2/cookies.png')[...,:3].astype('f4');mk=np.load('masks.npz');NR=16;PR=4;INIT=dict(y=((6,1),(11,-1),(9,0)),r=((11,1),(6,-1),(8,0)),k=());GAP=dict(y=(9,8),r=(30,26),k=(9,8))
@njit(parallel=True,fastmath=True,cache=True)
def pm(T,Src,Val,ys,xs,nnf,dist,idx,it,seed,PR):
    ns,h,w=Val.shape;n=len(ys);ch=T.shape[2]
    def_=0
    for q in range(it):
        par=q&1
        for color in range(2):
            for i in prange(n):
                y,x=ys[i],xs[i]
                if ((y+x)&1)!=color: continue
                bs,by,bx=nnf[i,0],nnf[i,1],nnf[i,2];bd=dist[i]
                if bd<0: bd=pd(T,Src,y,x,bs,by,bx,PR,1e30)
                for k in range(8):
                    st=1 if k<4 else 5
                    dy=(0,0,1,-1)[k&3]*st;dx=(1,-1,0,0)[k&3]*st;yy=y+dy;xx=x+dx
                    if yy<0 or xx<0 or yy>=h or xx>=w: continue
                    j=idx[yy,xx]
                    if j<0: continue
                    s,sy,sx=nnf[j,0],nnf[j,1]-dy,nnf[j,2]-dx
                    if sy<PR or sx<PR or sy>=h-PR or sx>=w-PR or not Val[s,sy,sx]: continue
                    d=pd(T,Src,y,x,s,sy,sx,PR,bd)
                    if d<bd: bd=d;bs,by,bx=s,sy,sx
                rad=float(max(h,w));z=np.uint32((i*2654435761+seed*97+q*7919+color)&0xffffffff)
                while rad>1:
                    z=np.uint32((z*1664525+1013904223)&0xffffffff);r1=(z>>8)/16777216.;z=np.uint32((z*1664525+1013904223)&0xffffffff);r2=(z>>8)/16777216.;z=np.uint32((z*1664525+1013904223)&0xffffffff);r3=(z>>8)/16777216.
                    sy=int(by+(r1*2-1)*rad);sx=int(bx+(r2*2-1)*rad);s=int(r3*ns) if rad>max(h,w)*.2 else bs;rad*=.5
                    if s>=ns or sy<PR or sx<PR or sy>=h-PR or sx>=w-PR or not Val[s,sy,sx]: continue
                    d=pd(T,Src,y,x,s,sy,sx,PR,bd)
                    if d<bd: bd=d;bs,by,bx=s,sy,sx
                nnf[i,0],nnf[i,1],nnf[i,2]=bs,by,bx;dist[i]=bd
@njit(fastmath=True,cache=True)
def pd(T,Src,y,x,s,sy,sx,PR,lim):
    d=0.;c=T.shape[2];h,w=T.shape[:2]
    for a in range(-PR,PR+1):
        for b in range(-PR,PR+1):
            yy=min(max(y+a,0),h-1);xx=min(max(x+b,0),w-1)
            for k in range(c):
                e=T[yy,xx,k]-Src[s,sy+a,sx+b,k];d+=e*e
        if d>lim: return d
    return d
@njit(fastmath=True,cache=True)
def vote(T,Src,unk,ys,xs,nnf,dist,sig,PR):
    h,w,c=T.shape;acc=np.zeros((h,w,3));ws=np.zeros((h,w))
    for i in range(len(ys)):
        g=np.exp(-dist[i]/(2*sig))+1e-6;y,x=ys[i],xs[i];s,sy,sx=nnf[i]
        for a in range(-PR,PR+1):
            for b in range(-PR,PR+1):
                yy,xx=y+a,x+b
                if yy<0 or xx<0 or yy>=h or xx>=w or not unk[yy,xx]: continue
                k=g*np.exp(-(a*a+b*b)/9.)
                for q in range(3): acc[yy,xx,q]+=k*Src[s,sy+a,sx+b,q]
                ws[yy,xx]+=k
    for y in range(h):
        for x in range(w):
            if ws[y,x]>0:
                for q in range(3): T[y,x,q]=acc[y,x,q]/ws[y,x]
def go(n,occ,asp=None):
    m=mk[n];h,w=m.shape;ct=max(cv2.findContours(m.astype('u1'),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0],key=len)[:,0];do=cv2.distanceTransform((~occ).astype('u1'),cv2.DIST_L2,5);outer=ct[do[ct[:,1],ct[:,0]]>GAP[n][0]]
    (cx,cy),(p,q),t=cv2.fitEllipseDirect(outer.astype('f4'));print(n,'ellipse',round(cx),round(cy),round(p),round(q),round(t),'visible',m.sum()/(np.pi*p*q/4))
    t=np.radians(t);Q=np.array([[np.cos(t),-np.sin(t)],[np.sin(t),np.cos(t)]]);A=Q@np.diag([p/2/R,q/2/R])@Q.T # من الدائرة للصورة
    M=np.c_[A,np.array([cx,cy])-A@[C,C]];wr=lambda im,f=cv2.INTER_CUBIC:cv2.warpAffine(im,M,(N,N),flags=f|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE)
    ins_=cv2.distanceTransform(m.astype('u1'),cv2.DIST_L2,5);src_=cv2.inpaint(rgb.astype('u1'),((ins_<3.2)&(cv2.dilate(m.astype('u1'),np.ones((25,25),'u1'))>0)).astype('u1'),4,cv2.INPAINT_TELEA).astype('f4')
    I=np.clip(wr(src_),0,255);V=wr(m.astype('f4'),cv2.INTER_LINEAR)>.5
    # الحافة: الظاهرة مثل ما هي، والمغطّاة تنعكس من طرفيها
    z=(outer-np.array([cx,cy]))@np.linalg.inv(A).T;th=np.degrees(np.arctan2(z[:,1],z[:,0]))%360;ro=np.hypot(z[:,0],z[:,1]);g=np.arange(720)/2;vis=np.zeros(720,bool);b=(th*2).round().astype(int)%720;vis[b]=1;vis=np.convolve(np.r_[vis,vis,vis],np.ones(5),'same')[720:1440]>0;o=np.argsort(th);rho=np.interp(g,np.r_[th[o]-360,th[o],th[o]+360],np.r_[ro[o],ro[o],ro[o]])
    hid=np.nonzero(~vis)[0]
    if len(hid):
        gaps=np.split(hid,np.nonzero(np.diff(hid)>1)[0]+1)
        if len(gaps)>1 and gaps[0][0]==0 and gaps[-1][-1]==719: gaps=[np.r_[gaps[-1],gaps[0]+720]]+gaps[1:-1]
        G=max(gaps,key=len);L=len(G);a0,a1=G[0],G[-1];u=np.linspace(0,1,L);f1=rho[(a0-1-np.arange(L))%720];f2=rho[(a1+1+np.arange(L)[::-1])%720];k=u*u*(3-2*u);base=lambda f:gaussian_filter1d(f,30,mode='nearest');b1,b2=f1[0]+(base(f1)-base(f1)[0])*(1-k)*.4,f2[-1]+(base(f2)-base(f2)[-1])*k*.4;rho[G%720]=(b1*(1-k)+b2*k)+np.where(u<.5,f1-base(f1),f2-base(f2))*np.clip(np.abs(u-.5)*10,0,1);print('  hidden arc',L/2)
    rho=gaussian_filter1d(rho,1.2,mode='wrap');yy,xx=np.mgrid[:N,:N];d=np.stack([xx-C,yy-C],-1);r=np.hypot(d[...,0],d[...,1]);an=np.degrees(np.arctan2(d[...,1],d[...,0]))%360;rn0=0;rn=r/np.interp(an,np.r_[g,360],np.r_[rho,rho[0]]);T=rn<=1
    kn=V&(cv2.distanceTransform((wr(occ.astype('f4'),cv2.INTER_LINEAR)<.5).astype('u1'),cv2.DIST_L2,5)>GAP[n][1]);kn&=T;unk=T&~kn
    # الضوء العام ينفصل عن التفاصيل حتى القطع الملفوفة ما تجيب ضوء بالمقلوب
    X=d/R;B=np.stack([np.ones_like(rn),X[...,0],X[...,1],X[...,0]**2,X[...,1]**2,X[...,0]*X[...,1],np.clip(rn,0,1.02)**8],-1);lg=np.log(np.clip(I,6,255));med=np.exp(np.median(lg[kn],0));lum=lg.mean(-1);ok=kn&(lum>np.percentile(lum[kn],22));co=np.linalg.lstsq(B[ok],lum[ok],rcond=None)[0];sh=np.exp(np.clip(B@co-np.median((B@co)[kn]),-.55,.4));F=np.clip(I/sh[...,None],0,255)
    rr=np.clip((rn-.76)/.24,0,1.4)**2*46;out=~T;F[out]=med*.35
    full=np.dstack([F,rr]).astype('f4');hidm=(unk).astype('f4');Src=[];Bad=[]
    for k in range(NR):
        A2=cv2.getRotationMatrix2D((C-.5,C-.5),360*k/NR,1);im=cv2.warpAffine(full,A2,(N,N),flags=cv2.INTER_CUBIC if k else cv2.INTER_NEAREST,borderMode=cv2.BORDER_REPLICATE);Src.append(im);Bad.append(cv2.warpAffine(hidm,A2,(N,N),flags=cv2.INTER_LINEAR,borderValue=0)>.01)
    Src=np.stack(Src);Bad=np.stack(Bad);cur=None
    for lv in (8,4,2,1):
        n2=N//lv;rs=lambda a:cv2.resize(a,(n2,n2),interpolation=cv2.INTER_AREA) if lv>1 else a;s2=np.stack([rs(x) for x in Src]).astype('f4');bd=np.stack([rs(x.astype('f4'))>.02 for x in Bad]);ke=np.ones((2*PR+1,)*2,'u1');va=np.stack([cv2.dilate(b.astype('u1'),ke)==0 for b in bd]);rs_t=np.stack([(s[...,3]<rs(rr.astype('f4')).max()*.985) for s in s2]);va&=rs_t;u2=rs(unk.astype('f4'))>.02;t2=rs(full).copy()
        tm=cv2.dilate(u2.astype('u1'),ke)>0;ys,xs=np.nonzero(tm);idx=np.full((n2,n2),-1,'i8');idx[ys,xs]=np.arange(len(ys));rng=np.random.default_rng(3);cand=np.argwhere(va);nnf=cand[rng.integers(0,len(cand),len(ys))].astype('i8')
        if cur is None: # يغطي الناقص بأقل عدد من القطع الكبيرة، يفضّل اللي بيها تفاصيل وما انخذت قبل
            g0=t2[...,:3].mean(-1);ok0=(~u2)&(t2[...,3]<46);dt=np.sqrt(np.maximum(gaussian_filter(g0*g0*ok0,2.2)/np.maximum(gaussian_filter(ok0*1.,2.2),.05)-(gaussian_filter(g0*ok0,2.2)/np.maximum(gaussian_filter(ok0*1.,2.2),.05))**2,0));dt=np.clip(dt/np.percentile(dt[ok0],80),0,1.3);use=np.zeros((n2,n2));left=u2.copy();lab=np.full((n2,n2,3),-1);gy,gx=np.mgrid[:n2,:n2]
            rot=lambda im,k,f=cv2.INTER_LINEAR:cv2.warpAffine(im.astype('f4'),cv2.getRotationMatrix2D(((n2-1)/2,)*2,360*k/NR,1),(n2,n2),flags=f)
            for st in range(14):
                best=None;dn=cv2.distanceTransform(left.astype('u1'),cv2.DIST_L2,3)
                for k in range(NR):
                    if min(k,NR-k)<3: continue
                    dk=rot(dt,k)*np.exp(-3.2*rot(use,k))
                    for sy in range(-30,31,6):
                        for sx in range(-30,31,6):
                            if k==0 and abs(sy)+abs(sx)<18: continue
                            yy_=gy+sy;xx_=gx+sx;i_=(yy_>=PR)&(xx_>=PR)&(yy_<n2-PR)&(xx_<n2-PR);yy_=np.clip(yy_,0,n2-1);xx_=np.clip(xx_,0,n2-1);w_=left&i_&va[k][yy_,xx_]&(np.abs(s2[k][yy_,xx_,3]-t2[...,3])<9)
                            sc=((.18+dk[yy_,xx_])*w_).sum()
                            if best is None or sc>best[0]: best=(sc,k,sy,sx,w_)
                sc,k,sy,sx,w_=best
                if w_.sum()<6: break
                n_,l_,st_,_=cv2.connectedComponentsWithStats(w_.astype('u1'));w_=l_==1+st_[1:,4].argmax();lab[w_]=np.stack([np.full(w_.sum(),k),gy[w_]+sy,gx[w_]+sx],1);left&=~w_;um=np.zeros((n2,n2));um[gy[w_]+sy,gx[w_]+sx]=1;use+=np.clip(rot(um,-k),0,1);print('   stamp',k*360/NR,sy,sx,w_.sum(),'left',left.sum())
            g_=lab[ys,xs,0]>=0;nnf[g_]=lab[ys[g_],xs[g_]]
            for j in np.nonzero(~g_)[0]: # اللي ما تغطّى وحواف المعروف: من أقرب جار إله قطعة
                d_=(lab[...,0]>=0)*1e4-(gy-ys[j])**2-(gx-xs[j])**2;q=np.unravel_index(d_.argmax(),d_.shape);k,a_,b_=lab[q];a_+=ys[j]-q[0];b_+=xs[j]-q[1]
                if PR<=a_<n2-PR and PR<=b_<n2-PR and va[k,a_,b_]: nnf[j]=k,a_,b_
        else:
            py,px=np.minimum(ys//2,pidx.shape[0]-1),np.minimum(xs//2,pidx.shape[0]-1);j=pidx[py,px];g_=j>=0;c0=pn[j[g_]];cy_=c0[:,1]*2+ys[g_]%2;cx_=c0[:,2]*2+xs[g_]%2;o_=(cy_>=PR)&(cx_>=PR)&(cy_<n2-PR)&(cx_<n2-PR);o_[o_]=va[c0[o_,0],cy_[o_],cx_[o_]];w_=np.nonzero(g_)[0][o_];nnf[w_]=np.c_[c0[o_,0],cy_[o_],cx_[o_]]
        uy=u2[ys,xs];t2[ys[uy],xs[uy],:3]=s2[nnf[uy,0],nnf[uy,1],nnf[uy,2],:3]
        for it in range({8:6,4:5,2:4,1:3}[lv]):
            dist=np.full(len(ys),-1.);pm(t2,s2,va,ys,xs,nnf,dist,idx,5 if lv>1 else 4,it+lv*31,PR);sig=np.percentile(dist,60 if lv>2 else 40)*(.5 if lv>2 else .25)+1e-3;vote(t2,s2,u2,ys,xs,nnf,dist,sig,PR)
        cur=t2[...,:3].copy();pidx,pn=idx,nnf.copy();print('  level',lv,'dist',np.sqrt(np.median(dist)/(4*(2*PR+1)**2)).round(2))
    # نسخة حادّة: كل بكسل من أقرب قطعة، والتدرجات تنحل سوا حتى ما يبين خياط
    ii=idx;cop=F.copy();cop[ys,xs]=Src[nnf[:,0],nnf[:,1],nnf[:,2],:3];cop[~unk]=F[~unk]
    e=cv2.erode(unk.astype('u1'),np.ones((3,3),'u1'))>0;zone=unk;num=np.full((N,N),-1);zy,zx=np.nonzero(zone);num[zy,zx]=np.arange(len(zy));rows=[];cols=[];vals=[];rhs=np.zeros((len(zy),3));diag=np.zeros(len(zy));lam=.02
    J=Src[...,:3]
    for dy,dx in ((0,1),(0,-1),(1,0),(-1,0)):
        yy2,xx2=zy+dy,zx+dx;ins=T[yy2,xx2];i_=np.nonzero(ins)[0];nn=nnf[idx[zy[i_],zx[i_]]];sy=np.clip(nn[:,1]+dy,0,N-1);sx=np.clip(nn[:,2]+dx,0,N-1);gr=J[nn[:,0],nn[:,1],nn[:,2]]-J[nn[:,0],sy,sx];j=idx[yy2[i_],xx2[i_]];ok2=j>=0;g2=gr.copy();nj=nnf[j[ok2]];by=np.clip(nj[:,1]-dy,0,N-1);bx=np.clip(nj[:,2]-dx,0,N-1);g2[ok2]=J[nj[:,0],by,bx]-J[nj[:,0],nj[:,1],nj[:,2]];gr=(gr+g2)/2
        diag[i_]+=1;rhs[i_]+=gr;nu=num[yy2[i_],xx2[i_]];inn=nu>=0;rows.append(i_[inn]);cols.append(nu[inn]);vals.append(-np.ones(inn.sum()));kn_=~inn;rhs[i_[kn_]]+=F[yy2[i_[kn_]],xx2[i_[kn_]]]
    tgt=t2[zy,zx,:3];rhs+=lam*tgt;K=sp.csr_matrix((np.r_[diag+lam,np.concatenate(vals)],(np.r_[np.arange(len(zy)),np.concatenate(rows)],np.r_[np.arange(len(zy)),np.concatenate(cols)])),shape=(len(zy),)*2);sol=sl.splu(K.tocsc()).solve(rhs);fin=F.copy();fin[zy,zx]=sol
    fin=np.clip(fin*sh[...,None],0,255);fin[kn]=I[kn];fin=np.clip(fin,0,255)
    lo=gaussian_filter1d(rho,8,mode='wrap');m_=lo.mean();ro2=1+(lo/m_-1)*.12+(rho-lo)/m_*.6;rf=np.interp(an,np.r_[g,360],np.r_[rho,rho[0]]);r2=np.interp(an,np.r_[g,360],np.r_[ro2,ro2[0]]);Rn=R
    fb=cv2.inpaint(fin.astype('u1'),(rn>.978).astype('u1'),4,cv2.INPAINT_TELEA).astype('f4');sc=rf/(r2*m_)
    rho_px=1.0;mx=(C-.5+(xx-C+.5)*sc).astype('f4');my=(C-.5+(yy-C+.5)*sc).astype('f4');o3=cv2.remap(fb,mx,my,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE);np.savez_compressed(n+'.npz',rgb=np.clip(o3,0,255).astype('u1'),edge=ro2*lo.mean(),R=lo.mean())
    big=np.zeros((N*4,N*4),'u1');rr_=ro2*lo.mean();cv2.fillPoly(big,[np.int32((np.stack([C+rr_*np.cos(np.radians(g)),C+rr_*np.sin(np.radians(g))],1)*4).round())],255,cv2.LINE_AA);al=cv2.resize(big,(N,N),interpolation=cv2.INTER_AREA);cv2.imwrite(n+'_c.png',np.dstack([np.clip(o3,0,255).astype('u1'),al]));print('  R',lo.mean())
if __name__=='__main__':
    for n in sys.argv[1:]: go(n,{'y':mk['k'],'r':mk['y']|mk['k'],'k':np.zeros_like(mk['k'])}[n])
