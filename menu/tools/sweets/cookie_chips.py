"""حبات الچوكليت المصوّرة نفسها (ويا شق العجينة وظلها) تنّقل لكوكيز الكاكاو: لون العجينة حواليها يتحول للكاكاو، والحبة تبقى مثل ما هي بالصورة."""
import cv2,numpy as np,sys
from scipy.ndimage import gaussian_filter as G
rg=np.random.default_rng(int(sys.argv[1]) if len(sys.argv)>1 else 3);ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
tl=lambda im:cv2.cvtColor((im/255.).astype('f4'),cv2.COLOR_BGR2LAB);z=np.load('k.npz');K=z['rgb'].copy();N=K.shape[0];c=(N-1)/2;R=float(z['R']);yz=np.load('y.npz');Y=tl(yz['rgb']);kl=tl(K)
kL,kA,kB=[G(kl[...,q],22) for q in range(3)];P=[]
for i,(x,y,w,h) in enumerate([(173,172,71,52),(444,163,52,51),(653,301,51,77),(78,405,52,73),(360,463,63,63),(538,552,68,62),(542,118,34,34),(214,410,26,50),(648,207,28,34),(235,584,32,49),(549,272,48,66),(282,565,55,54)]):
    q=17;p=Y[y-q:y+h+q,x-q:x+w+q].copy();L=p[...,0];d=np.median(L[L>55]);t=ss(26,50,G(L,.8));yy,xx=np.mgrid[:L.shape[0],:L.shape[1]].astype('f4');e=np.hypot((xx-(L.shape[1]-1)/2)/((w+2*q)/2-1),(yy-(L.shape[0]-1)/2)/((h+2*q)/2-1));m=(L<31).astype('u1');m=cv2.morphologyEx(cv2.morphologyEx(m,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15))),cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9)));_,lb,st,_c=cv2.connectedComponentsWithStats(m);m=(lb==1+np.argmax(st[1:,4])).astype('f4');m=ss(.38,.62,G(m,2.8));dk=(L<24).astype('f4');fill=G(L*dk,5)/np.maximum(G(dk,5),1e-3);Lc=np.where(L<24,L,fill);Lc=G(Lc,.7);halo=ss(.02,.6,G(m,3.2))*(1-m);L=np.where(m>.5,Lc,np.maximum(L,d*.80));t=1-m;L=L*(1-.0*halo)
    P.append(dict(L=L,t=t,rel=(L-d)/d,feather=ss(1.0,.74,e),chip=m,halo=halo,a=w*h));
out=kl.copy();CH=np.zeros((N,N),'f4');pts=[];tr=0
order=[0,4,5,3,6,0,4,5,2,8,4,0,6]+[6,8,0,4,8,6,5]*2
while len(pts)<len(order) and tr<9000:
    tr+=1;i=len(pts);p=P[order[i]];sc=(rg.uniform(1.0,1.25) if p['a']>2500 else rg.uniform(1.4,1.8)) if i<13 else rg.uniform(.85,1.15)*(.55 if p['a']>2500 else 1);r=np.sqrt(p['a'])*sc*.62+8;rho=R*.88*np.sqrt(rg.uniform(.0,1));th=rg.uniform(0,2*np.pi);x,y=c+rho*np.cos(th),c+rho*np.sin(th)
    if any(np.hypot(x-a,y-b)<(r+q2)*(1.22 if i<13 else 1.0) for a,b,q2 in pts): continue
    ang=rg.uniform(-70,70);fl=rg.random()<.5;hh,ww=p['L'].shape;S=int(np.hypot(hh,ww)*sc/2)+3;M=cv2.getRotationMatrix2D(((ww-1)/2,(hh-1)/2),ang,sc);M[:,2]+=S-np.array([(ww-1)/2,(hh-1)/2])
    x0,y0=int(x)-S,int(y)-S
    if x0<0 or y0<0 or x0+2*S>=N or y0+2*S>=N: continue
    T=lambda v,b=0.:cv2.warpAffine((v[:,::-1] if fl else v).astype('f4').copy(),M,(2*S+1,2*S+1),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_CONSTANT if b==0 else cv2.BORDER_REPLICATE)
    s=(slice(y0,y0+2*S+1),slice(x0,x0+2*S+1));f=np.clip(T(p['feather']),0,1);t=np.clip(T(p['t'],1),0,1);L=T(p['L'],1);rel=T(p['rel'],1);ch=np.clip(T(p['chip']),0,1)*f
    d0=kL[s];dough=d0*(1+rel*.55)*(1-.34*np.clip(T(p['halo']),0,1))+ (out[s][...,0]-kL[s])*.75;dough=np.clip(dough,4,None);cl=4+np.clip(L-6,0,20)*.95 # العجينة كاكاو، والحبة بنفس لمعتها
    nL=dough*t+np.minimum(cl,34)*(1-t);nA=kA[s]*t+5.5*(1-t);nB=kB[s]*t+6.0*(1-t);f=f[...,None];out[s]=out[s]*(1-f)+np.dstack([nL,nA,nB])*f;CH[s]=np.maximum(CH[s],ch);pts.append((x,y,r))
o=np.clip(cv2.cvtColor(out.astype('f4'),cv2.COLOR_LAB2BGR)*255,0,255);np.savez_compressed('k2.npz',rgb=o.astype('u1'),edge=z['edge'],R=z['R'],chip=CH);print('chips',len(pts),N)
