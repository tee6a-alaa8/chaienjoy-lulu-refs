"""يفصل الكوكيز الثلاثة من صورتهم الحقيقية: قناع دقيق لكل وحدة."""
import os
import cv2,numpy as np
S=os.environ['SWEETS_WORK']+'/food/'
rgb=cv2.imread(S+'r2/cookies.png')[...,:3];a=cv2.imread(S+'c2/cookies.png',-1)
print(a.shape)
al=a[...,3] if a.shape[2]==4 else None
ys,xs=np.nonzero(al>127);x0,y0=xs.min(),ys.min();sc=702/(ys.max()-y0+1);print('box',x0,y0,xs.max(),ys.max(),sc)
up=lambda P:np.array(P,float)/sc+[x0,y0]
K=up([(237,480),(243,430),(250,395),(262,355),(290,322),(320,298),(355,270),(400,250),(430,243),(470,245),(510,230),(560,228),(605,241),(650,270),(700,305),(735,350),(755,400),(758,500),(750,560),(720,612),(695,624),(665,642),(640,663),(560,685),(490,696),(430,682),(360,653),(330,628),(300,593),(265,545)])
Y=up([(233,480),(195,460),(150,400),(125,340),(130,260),(155,200),(200,150),(250,113),(310,101),(390,98),(460,116),(520,141),(560,176),(604,240)])
h,w=al.shape;obj=al>127
def poly(p): return cv2.fillPoly(np.zeros((h,w),'u1'),[np.int32(p.round())],1)>0
def cut(p,img,allow,r=13):
    m=poly(p);k=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1));i=cv2.erode(m.astype('u1'),k)>0;o=cv2.dilate(m.astype('u1'),k)>0
    g=np.full((h,w),cv2.GC_BGD,'u1');g[o]=cv2.GC_PR_BGD;g[m&o]=cv2.GC_PR_FGD;g[i]=cv2.GC_FGD;g[~allow]=cv2.GC_BGD
    cv2.grabCut(img,g,None,np.zeros((1,65)),np.zeros((1,65)),6,cv2.GC_INIT_WITH_MASK);r_=((g==1)|(g==3)).astype('u1');n,l,st,_=cv2.connectedComponentsWithStats(r_);r_=(l==1+st[1:,4].argmax()).astype('u1');inv=1-r_;n,l,st,_=cv2.connectedComponentsWithStats(inv)
    for q in range(1,n):
        if st[q,4]<4000: r_[l==q]=1
    return cv2.morphologyEx(cv2.morphologyEx(r_,cv2.MORPH_OPEN,np.ones((5,5),'u1')),cv2.MORPH_CLOSE,np.ones((7,7),'u1'))>0
lab=cv2.cvtColor(rgb,cv2.COLOR_BGR2LAB)
k=cut(K,lab,obj);yv=np.r_[Y,K[7:12][::-1],K[:7][::-1]]
y=cut(yv,lab,obj&~k);r=obj&~k&~y
n,l,st,_=cv2.connectedComponentsWithStats(cv2.morphologyEx(r.astype('u1'),cv2.MORPH_OPEN,np.ones((7,7),'u1')));r=l==1+st[1:,4].argmax()
np.savez_compressed('masks.npz',k=k,y=y,r=r,al=al)
o=rgb.copy()
for m,c in ((k,(255,120,0)),(y,(0,0,255)),(r,(0,255,0))):
    ct=cv2.findContours(m.astype('u1'),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0];cv2.drawContours(o,ct,-1,c,2)
cv2.imwrite('seg.jpg',o)
