"""لمسة أخيرة لكل الحلويات: ألوان براقة، ضوء سينمائي دافي وظلال عميقة، ولمعة ناعمة على البلل والچوكليت."""
import cv2,numpy as np,sys,os
from scipy.ndimage import gaussian_filter as G
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
EX=dict(cookie_double=1.16,cookie_red=1.12,layer_chocolate=1.05,layer_cloud=1.03,matilda_cake=1.06,chocolate_cake=1.04)
VB=dict(layer_cloud=1.2,cookie_ny=1.34,cookie_red=1.3,chinese_cake=1.12,pizza_cookie=1.12,matilda_cake=1.42,chocolate_cake=1.4,cookie_double=1.42,layer_chocolate=1.35,lazy_cake=1.35,cheesecake_chocolate=1.34,cheesecake_pistachio=1.22,layer_pistachio=1.24)
MX=dict(chinese_cake=.30,pizza_cookie=.15,matilda_cake=.35,chocolate_cake=.35,layer_cloud=.35,cookie_double=.30,cookie_ny=.35,cookie_red=.6,lazy_cake=.5)
LF=dict(cookie_double=1.0,cookie_red=1.12,chinese_cake=1.02,matilda_cake=.97,chocolate_cake=1.0,layer_cloud=1.0,pizza_cookie=1.0)
HU=dict(chinese_cake=76,pizza_cookie=68,cookie_ny=74,lazy_cake=70,matilda_cake=56,chocolate_cake=60,layer_chocolate=74,cookie_double=52,layer_cloud=86,london_cake=74,blueberry_cake=82,cheesecake_lotus=76,layer_lotus=72)
src=dict(cookie_double='../ck3/k_g',cookie_red='../ck3/r_g',cookie_ny='../ck3/y_g')
def run(n):
    a=cv2.imread((src.get(n) or n+'_ad')+'.png',-1);al=a[...,3];k=al>8;w=(al/255.).astype('f4');lab=cv2.cvtColor((a[...,:3]/255.).astype('f4'),cv2.COLOR_BGR2LAB);L,A,B=[lab[...,i] for i in range(3)];h,W=L.shape
    p1,p99=np.percentile(L[al>200],[.7,99.4]);x=np.clip((L-p1*.8)/(min(p99*1.015,97)-p1*.8),0,1.03);x=x*EX.get(n,1.04)/(1+(EX.get(n,1.04)-1)*x);x=x+.055*np.sin((np.clip(x,0,1)-.5)*2*np.pi)*.9;L2=2+95*x;q=MX.get(n,.55);L2=L2*q+L*(1-q)*LF.get(n,1.03)
    C=np.hypot(A,B);hu=np.degrees(np.arctan2(B,A));g=HU.get(n,80.);lim=np.where(hu>g,g+(hu-g)*.30,hu);wt=ss(3,9,C)*(1-ss(118,128,hu))*(0. if n in('layer_pistachio','cheesecake_pistachio') else 1.);lim=np.where((hu>100)&(C<14),g+2,lim);hu2=hu+(lim-hu)*wt;A=C*np.cos(np.radians(hu2));B=C*np.sin(np.radians(hu2));v=VB.get(n,1.22);f=(1+(v-1)*(1-ss(45,85,C))*ss(1.5,8,C));A2,B2=A*f,B*f
    # درجة سينمائية: الفاتح ذهبي والغامق أعمق
    t=ss(25,85,L2);A2=A2+1.2*t*ss(3,10,C);B2=B2+2.0*t*ss(3,10,C)
    o=np.clip(cv2.cvtColor(np.dstack([np.clip(L2,0,99.5),A2,B2]).astype('f4'),cv2.COLOR_LAB2BGR),0,1)**2.2
    hi=np.clip(o.max(-1)-.62,0,1)*w;s=max(h,W)/1400;bl=(G(hi,7*s)*.55+G(hi,22*s)*.45)[...,None];o=o+bl*np.array([.62,.82,1.0])*.26;o=np.where(o>.84,.84+(o-.84)*.5,o);o=np.clip(o,0,1)**(1/2.2);b=cv2.GaussianBlur(o,(0,0),1.6*s);o=np.clip(o+(o-b)*.30,0,1)
    cv2.imwrite('final/'+n+'.png',np.dstack([(o*255+.5).astype('u1'),al]))
for n in sys.argv[1:]: run(n)
