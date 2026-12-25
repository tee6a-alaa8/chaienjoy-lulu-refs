"""قناع دقيق لكل قطعة: GrabCut بحدود تقريبية، وحافة نظيفة بدون أي أثر للصحن"""
import cv2,numpy as np,sys
from outline import O
from scipy.ndimage import gaussian_filter as G,distance_transform_edt as DT
for n in sys.argv[1:]:
    a=cv2.imread(f'crop/{n}.png');h,w=a.shape[:2];f=w/940.
    if O[n] is None:
        lab=cv2.cvtColor(a,cv2.COLOR_BGR2LAB).astype(float);sat=np.hypot(lab[...,1]-130,lab[...,2]-136);m=((sat>22)|(lab[...,0]<120)).astype('u1');yy,xx=np.mgrid[:h,:w];m[np.hypot(xx-w/2,yy-h/2)>w*.47]=0;m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((9,9),'u1'));k,l,s,_=cv2.connectedComponentsWithStats(m);m=(l==1+np.argmax(s[1:,4])).astype('u1');P=max(cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0],key=len)[:,0].astype(float);poly=P;b1,b2=int(16*f),int(14*f)
    else: poly=np.array(O[n],float)*f;b1,b2=int(20*f),int(13*f)
    M=np.zeros((h,w),'u1');cv2.fillPoly(M,[poly.round().astype(int)],1);E=lambda r:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,)*2)
    fg=cv2.erode(M,E(b1),borderValue=0);bg=cv2.dilate(M,E(b2));q=.5;s=(int(w*q),int(h*q));g=np.full((h,w),cv2.GC_PR_BGD,'u1');g[M>0]=cv2.GC_PR_FGD;g[fg>0]=cv2.GC_FGD;g[bg==0]=cv2.GC_BGD
    gs=cv2.resize(g,s,interpolation=cv2.INTER_NEAREST);im=cv2.bilateralFilter(cv2.resize(a,s,interpolation=cv2.INTER_AREA),5,18,3);cv2.grabCut(im,gs,None,np.zeros((1,65)),np.zeros((1,65)),6,cv2.GC_INIT_WITH_MASK)
    m=np.isin(gs,(1,3)).astype('f4');m=(cv2.resize(m,(w,h),interpolation=cv2.INTER_CUBIC)>.5).astype('u1');m=cv2.morphologyEx(m,cv2.MORPH_OPEN,E(3));k,l,st,_=cv2.connectedComponentsWithStats(m);m=np.isin(l,[i for i in range(1,k) if st[i,4]>.03*m.sum()]).astype('u1')
    inv,l2,s2,_=cv2.connectedComponentsWithStats(1-m)
    for i in range(1,inv):
        if s2[i,4]<.004*h*w: m[l2==i]=1
    sd=G(DT(m)-DT(1-m),1.8);al=np.clip(sd-2.4+.5,0,1);cv2.imwrite(f'cut/{n}_m.png',(al*255).astype('u1'))
    k=al>.98;d,i=DT(~(cv2.erode(k.astype('u1'),np.ones((3,3),'u1'))>0),return_indices=True);c=a[i[0],i[1]];cv2.imwrite(f'cut/{n}.png',np.dstack([np.where(k[...,None],a,c),(al*255).astype('u1')]));print(n,(w,h),round(al.mean(),3))
