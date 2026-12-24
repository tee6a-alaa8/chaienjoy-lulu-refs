"""تعديل إعلاني لصور الحلويات الحقيقية: ميزان اللون، عمق التفاصيل، لمعة السطوح الملساء، وحواف نظيفة. كل البكسلات من صورة الصنف نفسه."""
import cv2,numpy as np,sys
from scipy.ndimage import gaussian_filter as G,distance_transform_edt as DT
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
# da db: ميزان اللون | ex: إضاءة | ct: تباين | cl: وضوح (ناعم، وسط) | sat | gl: لمعة | sheen: لمعة الاستوديو على السطح الأملس | fall: خفوت الضوء
D=dict(da=4,db=-6,ex=1.05,ct=1.10,cl=(.45,.30),sat=1.05,gl=.5,sheen=.0,fall=.16,er=2.2)
P=dict(london_cake=dict(da=3,db=-2,ex=1.05,ct=1.14,gl=.75,sat=1.10),
 matilda_cake=dict(da=5,db=1,ex=1.22,ct=1.08,gl=.8,sheen=.10),
 chocolate_cake=dict(da=5,db=-1,ex=1.14,ct=1.08,gl=.7,sheen=.22),
 blueberry_cake=dict(da=4,db=-4,ex=1.10,ct=1.10,gl=.45,sat=1.12),
 lazy_cake=dict(da=4,db=-1,ex=1.08,ct=1.10,gl=.7,sheen=.16),
 chinese_cake=dict(da=4,db=-5,ex=1.05,ct=1.08,cl=(.35,.32),gl=.35,sat=1.04),
 cheesecake_pistachio=dict(da=2,db=-3,ex=1.12,ct=1.10,gl=.8,sheen=.12),
 cheesecake_chocolate=dict(da=5,db=0,ex=1.12,ct=1.08,gl=.85,sheen=.16),
 cheesecake_lotus=dict(da=5,db=0,ex=1.13,ct=1.10,gl=.8,sheen=.14,sat=1.1),
 pizza_cookie=dict(da=2,db=-6,ex=1.08,ct=.98,cl=(.2,.12),gl=.35,sat=.95),
 layer_chocolate=dict(da=5,db=0,ex=1.16,ct=1.08,gl=.7,sheen=.16),
 layer_cloud=dict(da=6,db=-12,ex=1.04,ct=1.12,cl=(.4,.5),gl=.3),
 layer_lotus=dict(da=5,db=0,ex=1.20,ct=1.08,gl=.7,sheen=.16,sat=1.12),
 layer_pistachio=dict(da=1,db=-2,ex=1.16,ct=1.10,gl=.7,sheen=.14))
def clean(al,er):
    """حافة نظيفة: بدون الخط الفاتح حول القطعة وبدون نقاط سايبة"""
    m=(al>140).astype('u1');m=cv2.morphologyEx(m,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7)));k,l,st,_=cv2.connectedComponentsWithStats(m);m=np.isin(l,[i for i in range(1,k) if st[i,4]>.01*m.sum()]).astype('u1');inv,l2,st2,_=cv2.connectedComponentsWithStats(1-m)
    for i in range(1,inv):
        if st2[i,4]<3000: m[l2==i]=1
    sd=DT(m)-DT(1-m);sd=G(sd,1.6);return np.clip(sd-er+.5,0,1)
def run(n,show=True):
    p={**D,**P[n]};a=cv2.imread(n+'.png',-1);al=clean(a[...,3],p['er']);k=al>.98;d,i=DT(~(cv2.erode(k.astype('u1'),np.ones((3,3),'u1'))>0),return_indices=True);im=a[...,:3][i[0],i[1]].astype('f4');h,w=al.shape;big=max(h,w)
    lab=cv2.cvtColor(im/255,cv2.COLOR_BGR2LAB);L,A,B=[lab[...,q].copy() for q in range(3)];C0=np.hypot(A,B);hue=np.degrees(np.arctan2(B,A))%360
    mid=ss(4,22,L)*(1-.45*ss(86,98,L));A+=p['da']*mid;B+=p['db']*mid*np.clip(C0/22,.35,1.15)
    # ألوان خاصة بكل صنف
    if n=='chocolate_cake': q=ss(8,0,B)*ss(45,20,L)*ss(2,8,A);A=A*(1-q)+(9*q);B=B*(1-q)+(9*q)
    if n=='lazy_cake': q=ss(28,44,B)*ss(35,50,L);A+=2*q;B-=14*q;q2=ss(30,14,L)*ss(4,-3,lab[...,1]);A+=5*q2
    if n=='pizza_cookie': q=ss(38,60,B);A+=2*q;B-=9*q;L+=3*q
    if n.startswith('layer_'): # العلبة: ذهبي بدل الأخضر المصفر
        yy=np.mgrid[:h,:w][0]/h;q=ss(26,40,lab[...,2])*ss(9,1,lab[...,1])*(1 if n!='layer_lotus' else 1)*ss(.02,.12,yy)
        if n=='layer_cloud': q*=ss(74,60,L)
        if n=='layer_pistachio': q*=ss(-14,-6,lab[...,1])
        cT=np.hypot(A,B);A=A*(1-q)+cT*.20*q;B=B*(1-q)+cT*.96*q;L+=(8+.30*(L-45))*q
    if n in('blueberry_cake',): q=ss(8,18,lab[...,2])*ss(6,0,lab[...,1])*ss(45,62,L);A+=3*q;B-=7*q;v=ss(4,10,lab[...,1])*ss(4,-2,lab[...,2])*ss(40,60,L);A+=3*v;B-=5*v;r=ss(14,24,lab[...,1])*ss(60,40,L);A+=7*r
    if n=='chinese_cake': q=ss(66,78,L);B-=5*q;A+=1.5*q
    if n in('cheesecake_pistachio','layer_pistachio'): q=ss(-6,-14,lab[...,1])*ss(12,24,lab[...,2]);A-=1*q;B+=5*q;L+=4*q
    if 'lotus' in n: q=ss(18,32,lab[...,2])*ss(80,66,L)*ss(14,24,L);A+=(9 if n[0]=='c' else 8)*q;B+=3*q
    if n=='layer_cloud': q=ss(66,80,L);A+=2.5*q;B-=3*q
    sat=p['sat'];A*=sat;B*=sat
    f1,f2=L-G(L,1.5*big/1400),L-G(L,14*big/1400);std=np.sqrt(np.maximum(G(f1*f1,6),0));smooth=ss(2.0,.8,std)
    L=50+(L*p['ex']-50*(1 if p['ex']<1.1 else .97))*p['ct']+(1.5 if p['ex']>1.1 else 0);halo=np.clip(1-np.abs(f2)/26,.35,1);L+=p['cl'][0]*f1*(1-smooth*.7)+p['cl'][1]*f2*halo
    L+=p['gl']*np.clip(f2-5,0,16)*ss(0,1,smooth*.6+.4)*(C0<46) # اللمعات الموجودة تصير أوضح
    yy,xx=np.mgrid[:h,:w].astype('f4');u=(xx/w*.6+yy/h*.8)
    if p['sheen']: # softbox ناعم على السطح الأملس الغامق
        ms=G(smooth*ss(58,40,L)*(k),7);band=np.exp(-((xx/w-.42+(yy/h-.3)*.55)/.17)**2)+.55*np.exp(-((xx/w-.78+(yy/h-.5)*.4)/.10)**2);L+=p['sheen']*100*ms*band*.62
    L=np.where(L>86,86+(L-86)*.62,L);L=np.clip(L,0,99);L=np.where(L<9,L*.93,L)
    o=cv2.cvtColor(np.dstack([L,A,B]).astype('f4'),cv2.COLOR_LAB2BGR);o=np.clip(o,0,1)**2.2;t=ss(.25,1.25,u);o*=(1.07-p['fall']*1.6*t)[...,None]*(np.array([.965,1.0,1.03])*(1-t[...,None])+np.array([1.02,.995,.985])*t[...,None])
    o=np.clip(o,0,1.2);o=np.where(o>.82,.82+(o-.82)*.55,o)**(1/2.2);cv2.imwrite(n+'_ad.png',np.dstack([np.clip(o*255+.5,0,255).astype('u1'),(al*255+.5).astype('u1')]))
if __name__=='__main__':
    for n in (sys.argv[1:] or P): run(n)
