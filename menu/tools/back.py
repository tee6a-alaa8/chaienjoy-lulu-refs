"""back.py — ظهر الكوب: نفس طبقات المشروب وألوانه بدون كتابة ولا قطرات، مفرودة بالزاوية.
المنيو يلف الكوب بيها، والكتابة تطلع مرة بكل نص لفّة مثل الكوب الحقيقي. يقرا js/cups.js وimg/c ويكتب img/k/<id>.webp"""
import cv2,numpy as np,json,base64,os,subprocess
from scipy.ndimage import gaussian_filter1d,distance_transform_edt
PRINT=('americano','chocolate_latte','matcha_latte')
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
M=json.loads(subprocess.check_output(['node','-e',"import('./js/cups.js').then(m=>console.log(JSON.stringify(m.default)))"],cwd=R));os.makedirs(R+'img/k',exist_ok=True);A,H,W=1.1,448,288;tot=0
for id,m in M.items():
    a=cv2.imread(R+f'img/c/{id}.webp',-1);h,w=a.shape[:2];rgb=a[...,:3].copy();al=a[...,3]
    e=np.frombuffer(base64.b64decode(m['e']),np.uint8).reshape(64,2)/255.;paper=id.startswith('hot_') or m['k']>.2 or id=='bubble_milk_tea'
    ix=distance_transform_edt(al<215,return_distances=False,return_indices=True);rgb=rgb[ix[0],ix[1]]
    if id in PRINT: y=int(h*.5);o=cv2.morphologyEx(rgb[y:],cv2.MORPH_OPEN,np.ones((int(h*.09),int(h*.05)),np.uint8));rgb[y:]=cv2.blur(o,(31,9)) # كتابة ENJOY العريضة
    k=int(h*.05)|1;med=cv2.medianBlur(cv2.medianBlur(rgb,k),k)
    v=np.linspace(0,1,H);f=np.linspace(-A,A,W);L=np.interp(v,np.linspace(0,1,64),e[:,0]);Rr=np.interp(v,np.linspace(0,1,64),e[:,1]);c,hw=(L+Rr)/2,(Rr-L)/2
    X=((c[:,None]+np.sin(f)[None]*hw[:,None]*.985)*w).astype(np.float32);Y=((v[:,None]+m['k']*hw[:,None]*m['q']*np.cos(f)[None])*h).clip(0,h-2).astype(np.float32)
    t=cv2.remap(med,X,Y,cv2.INTER_LINEAR).astype(np.float32);g=t@np.array([.114,.587,.299],np.float32)
    if paper: s=np.abs(f);col=np.median(t[:,(s>.55)&(s<.95)],1,keepdims=True);col*=(np.percentile(g[:,s<.7],75,axis=1)[:,None]/np.maximum(np.median(g[:,(s>.55)&(s<.95)],1)[:,None],8))[...,None];t=np.repeat(gaussian_filter1d(col,3,0),W,1)
    else:
        lo=gaussian_filter1d(gaussian_filter1d(g,W*.13,1,mode='nearest'),4,0);t*=(np.median(lo[:,W//4:-W//4],1,keepdims=True)/np.maximum(lo,8))[...,None]
        # الأطراف بالصورة بيها انعكاس حافة البلاستك، فناخذ لونها من جوّه
        q=np.clip((np.abs(f)-.78)/.2,0,1)[None,:,None];mir=t[:,np.clip(np.interp(np.where(np.abs(f)>.78,np.sign(f)*(1.56-np.abs(f)),f),f,np.arange(W)).round().astype(int),0,W-1)];t=t*(1-q)+mir*q
    cv2.imwrite(R+f'img/k/{id}.webp',t.clip(0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,84]);tot+=os.path.getsize(R+f'img/k/{id}.webp')
print(len(M),tot//1024,'KB')
