"""يطابق صورة المنيو الحالية ويا الأصل العالي الدقة، ويطلّع نسخة بنفس القص بس أوضح بمرتين."""
import os
import cv2,numpy as np,sys,json
C=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','')+'img/c/';F=os.environ['SWEETS_WORK']+'/food/'
SRC=dict(london_cake='r2/london',matilda_cake='r2/matilda',chocolate_cake='r2/choco',blueberry_cake='r2/blueberry',lazy_cake='r2/lazy',chinese_cake='r2/cotton',cheesecake_pistachio='r2/cheese_pistachio',cheesecake_chocolate='r2/cheese_choco',cheesecake_lotus='r2/cheese_lotus',pizza_cookie='r2/pizza',layer_chocolate='arch_in/layer_choco',layer_cloud='arch_in/layer_cloud',layer_lotus='arch_in/layer_lotus',layer_pistachio='arch_in/layer_pistachio')
def run(n):
    a=cv2.imread(C+n+'.webp',-1);s=cv2.imread(F+SRC[n]+'.png')[...,:3];h,w=a.shape[:2];g=cv2.cvtColor(a[...,:3],cv2.COLOR_BGR2GRAY);cl=cv2.createCLAHE(3,(8,8));k=1 if max(s.shape)<1700 else .8;s1=cv2.resize(s,None,fx=k,fy=k,interpolation=cv2.INTER_AREA);best=None
    sf=cv2.SIFT_create(6000,contrastThreshold=.015);ka,da=sf.detectAndCompute(cl.apply(g),(cv2.erode((a[...,3]>200).astype('u1'),np.ones((9,9)))*255));ks,ds=sf.detectAndCompute(cl.apply(cv2.cvtColor(s1,cv2.COLOR_BGR2GRAY)),None)
    m=cv2.BFMatcher().knnMatch(da,ds,k=2);m=[p for p,q in m if p.distance<.78*q.distance];A=np.float32([ka[p.queryIdx].pt for p in m]);B=np.float32([ks[p.trainIdx].pt for p in m])/k
    H,ok=cv2.findHomography(A,B,cv2.USAC_MAGSAC,2.5,maxIters=20000,confidence=.9999);M,ok2=cv2.estimateAffine2D(A,B,ransacReprojThreshold=3,maxIters=20000)
    sc=np.sqrt(abs(np.linalg.det(M[:,:2])));f=min(1400/max(h,w),2.0);W2,H2=round(w*f),round(h*f);T=np.diag([1/f,1/f,1]);T[0,2]=T[1,2]=(1/f-1)/2;o=cv2.warpPerspective(s,H@T,(W2,H2),flags=cv2.INTER_LANCZOS4|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE)
    al=cv2.resize(a[...,3],(W2,H2),interpolation=cv2.INTER_CUBIC);print(f'{n:22s} match {len(m)} in {int(ok.sum())} native scale {sc:.2f} out {W2}x{H2} persp {np.abs(H[2,:2]).max():.1e}',flush=True)
    cv2.imwrite(n+'.png',np.dstack([o,al]));np.save(n+'_H.npy',H);up=cv2.resize(a,(W2,H2),interpolation=cv2.INTER_CUBIC);cv2.imwrite(n+'_old.png',up)
for n in (sys.argv[1:] or SRC): run(n)
