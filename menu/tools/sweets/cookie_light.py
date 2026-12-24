"""إضاءة استوديو على صورة الكوكيز الحقيقية: ضوء دافي من فوق يسار، ظل ناعم بالجهة الثانية، وعمق للتشققات. الألوان والتفاصيل من الصورة نفسها."""
import cv2,numpy as np,sys
from scipy.ndimage import gaussian_filter as G
OUT=1040
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
#        تفتيح، تباين، a، b، تشبّع، عمق، لمعة
K=dict(y=(1.0,1.06,5,-13,.88,1.0,.35),r=(1.07,1.05,2,-4,1.0,.36,.25),k=(1.20,1.02,7,-8,1.0,.62,.75));Q=dict(y=(.42,.55,.22),r=(.30,.30,.12),k=(.12,.0,.14))
def run(n):
    z=np.load('k2.npz' if n=='k' else n+'.npz');im=z['rgb'].astype('f4');edge,R0=z['edge'],float(z['R']);N0=im.shape[0];sc=OUT/2*.965/ (R0*1.02);M=np.float32([[sc,0,OUT/2-N0/2*sc],[0,sc,OUT/2-N0/2*sc]]);im=cv2.warpAffine(im,M,(OUT,OUT),flags=cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_REPLICATE);im=np.clip(im,0,255);R=R0*sc
    if n=='k': im=cv2.fastNlMeansDenoisingColored(im.astype('u1'),None,5,9,5,15).astype('f4')
    # حبيبات أدق من نفس الصورة (نسخة أصغر من تفاصيلها) حتى تبقى حادة من يقترب
    gy,gx=np.mgrid[:OUT,:OUT].astype('f4');c=(OUT-1)/2;fine=cv2.remap(im,((gx-c)*1.9+c).astype('f4'),((gy-c)*1.9+c).astype('f4'),cv2.INTER_AREA,borderMode=cv2.BORDER_REFLECT);lf=fine.mean(-1);det=lf-G(lf,1.6)
    d=np.stack([gx-c,gy-c],-1);r=np.hypot(d[...,0],d[...,1]);an=np.degrees(np.arctan2(d[...,1],d[...,0]))%360;ed=np.interp(an,np.r_[np.arange(720)/2,360],np.r_[edge,edge[0]])*sc;rn=r/ed
    lab=cv2.cvtColor((im/255).astype('f4'),cv2.COLOR_BGR2LAB);L=lab[...,0];kk=ss(.90,.955,rn)*ss(6,16,G(L,30)-L)*(1 if n!='r' else .8);L=L*(1-kk)+(G(L,30)-3)*kk;lab[...,0]=L;ca=cv2.GaussianBlur(lab,(0,0),26);lab[...,1:]=lab[...,1:]*(1-kk[...,None])+ca[...,1:]*kk[...,None];up,ct,da,db,sat,dep,gl=K[n]
    base=G(L,34);dark=ss(.0,1.,(base-L-14)/16)*(rn<.97) # تشققات وحبات چوكليت
    blob=G(dark,3.2);chip=ss(.55,.85,blob) if n!='k' else ss(.35,.75,G(cv2.warpAffine(z['chip'],M,(OUT,OUT),flags=cv2.INTER_CUBIC),2.0));crack=dark*(1-chip)
    h=dep*(1.5*(.22 if n=='k' else 1)*(G(L,1.0)-G(L,5))/10+2.6*(G(L,4)-G(L,20))/10*(1-.5*chip)-2.2*G(crack,1.4))+7*G(chip,4.5)*(.5 if n=='r' else 1)
    wh=ss(74,84,L)*(np.abs(lab[...,2])<48) if n=='r' else 0*L;h=h+1.2*G(wh,3)*(n=='r')
    dome=np.where(rn<1,np.sqrt(np.clip(1-(np.clip((rn-.80)/.215,0,1))**2.4,0,1)),0)*34
    H=h+dome;gyy,gxx=np.gradient(H);nx,ny,nz=-gxx*.55,-gyy*.55,np.ones_like(H);q=np.sqrt(nx*nx+ny*ny+1);nx/=q;ny/=q;nz/=q
    l=np.array([-.52,-.60,.61]);l/=np.linalg.norm(l);dif=nx*l[0]+ny*l[1]+nz*l[2];rel=np.clip(dif/l[2],.18,1.75);rel=1+(rel-1)*.62
    fall=1.10-.30*ss(-.5,1.25,((d[...,0]*.62+d[...,1]*.78)/R)) # الضوء يضعف للجهة الثانية
    hv=np.array([l[0],l[1],l[2]+1]);hv/=np.linalg.norm(hv);sp=np.clip(nx*hv[0]+ny*hv[1]+nz*hv[2],0,1);spec=sp**26*.10+sp**70*(chip*(.9 if n!='k' else 1.1)+(wh*.25))*gl+(sp**34*chip*.10 if n=='k' else 0)
    ao=1-.38*G(crack,1.0)-.16*ss(.2,1,G(dark,7))*(1-chip)
    L2=50+(L*up-50)*ct;q1,q2,q3=Q[n];L2=L2+det*q1+(L-G(L,2.2))*q2+(L-G(L,14))*q3
    a_=lab[...,1]*sat+da;b_=lab[...,2]*sat+db
    if n=='y': b_=b_*(.86);a_+=5*ss(.72,1.0,rn)+3*ss(60,40,L2);L2=L2+5-11*ss(.80,1.0,rn);b_=np.where(chip>.4,b_*.45+6,b_);a_=np.where(chip>.4,a_*.6+4,a_)
    if n=='k': L2=G(L2,1.5)*.75+L2*.25+det*.13;L2=np.where(chip>.02,(1-chip)*(L2+2)+chip*np.clip(L*1.0+2,3,26),L2+2);a_=a_*(1-chip)+10*chip;b_=b_*(1-chip)+10.5*chip
    if n=='r': hb=np.clip(G(ss(60,72,L),2.2)*1.6,0,1);a_=a_*(1-hb*.45);b_=b_*(1-hb*.35);L2=L2-6*ss(.84,1.0,rn)
    o=cv2.cvtColor(np.dstack([np.clip(L2,1,98),a_,b_]).astype('f4'),cv2.COLOR_LAB2BGR);o=np.clip(o,0,1)**2.2
    sh=(rel*fall*ao)[...,None];warm=np.array([.90,1.0,1.09]);cool=np.array([1.02,.99,.97]);t=np.clip((rel*fall-.55)/.75,0,1)[...,None];o=o*sh*(warm*t+cool*(1-t));o+=spec[...,None]*np.array([.80,.93,1.0])
    o=o*1.10;o=o*(1+o/1.9)/(1+o*.86);o=np.clip(o,0,1)**(1/2.2)
    big=np.zeros((OUT*4,OUT*4),'u1');g=np.radians(np.arange(720)/2);e=edge*sc*.993;cv2.fillPoly(big,[np.int32((np.stack([OUT/2+e*np.cos(g),OUT/2+e*np.sin(g)],1)*4).round())],255,cv2.LINE_AA);al=cv2.resize(big,(OUT,OUT),interpolation=cv2.INTER_AREA);al=cv2.GaussianBlur(al,(0,0),.7)
    cv2.imwrite(n+'_g.png',np.dstack([(o*255+.5).astype('u1'),al]));np.savez_compressed(n+'_g.npz',edge=e/OUT,H=G(H,1.2).astype('f4'))
for n in sys.argv[1:]: run(n)
