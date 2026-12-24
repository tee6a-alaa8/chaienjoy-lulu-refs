"""يجهّز صور الأكواب للمسرح: python3 tools/cups.py <مجلد القص PNG بشفافية> <مجلد الصور القديمة webp>
لأكواب محددة بس، والباقي يبقى مثل ما هو: python3 tools/cups.py <مجلد القص> img/c id1,id2
يطلع img/c (المسرح) و img/t (القوائم) و js/cups.js (حدود كل كوب وحافته وإضاءته، حتى يلف مثل أسطوانة حقيقية)."""
import base64,glob,json,os,re,sys
import cv2,numpy as np
SRC,OLD=sys.argv[1:3];ONLY=sys.argv[3].split(',') if len(sys.argv)>3 else None;M=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/';N=64
LID={'bubble_milk_tea'}
OPEN={'hot_bubble_milk_tea','hot_caramel_bubble_milk','hot_caramel_bubble_coffee','caramel_ginger_milk_tea','corn_milk','hot_chocolate'} # أكواب ورق مفتوحة مصورة من فوك شوية
CLEAR={'americano','bubble_latte','chocolate_latte','matcha_latte','spanish_latte'}
FLAT=[.4932,.1541,.4417,.1179] # سطح الشراب بصورة الكوب الحار: مستوي، فيلف ويا الكوب
# المذاق اللي بيه قطع واگفة فوگ ما يلف سطحه، والكوب يتمايل بس (SWAY بـ js/stage.js)
STAND={'hot_bubble_latte','corn_milk','hot_chocolate','caramel_ginger_milk_tea','hot_bubble_milk_tea','hot_caramel_bubble_milk','hot_caramel_bubble_coffee'}
RIM={'hot_bubble_milk_tea':.282,'hot_caramel_bubble_milk':.282,'hot_caramel_bubble_coffee':.282,'hot_bubble_milk_tea_xl':.238,'hot_chocolate':.335,'caramel_ginger_milk_tea':.349,'corn_milk':.362,'hot_espresso':.3654} # أسفل حافة الورق من گدام
KK={'hot_bubble_milk_tea_xl':.24,'hot_bubble_milk_tea':.42,'hot_caramel_bubble_milk':.42,'hot_caramel_bubble_coffee':.42} # انحناء الحلقات مقاس من الصورة
MINI={'hot_espresso':.614} # كوب أصغر من البقية (mini بـ js/data.js): صورته الصغيرة تنرسم بحجمها الحقيقي جنب غيرها
FOOD=set(json.load(open(M+'tools/food.json')))
os.makedirs(M+'img/t',exist_ok=True);out={}
new={os.path.basename(f)[:-4]:f for d in SRC.split(',') for f in glob.glob(d+'/*.png')};ids=[os.path.basename(f)[:-5] for f in sorted(glob.glob(OLD+'/*.webp'))]
if ONLY: # الباقي ينقرا من js/cups.js مثل ما هو
    out={k:json.loads(v) for k,v in re.findall(r'^  (\w+): (\{.*\}),$',open(M+'js/cups.js',encoding='utf8').read(),re.M)};ids=ONLY
def size(a,w,h):
    p=a.astype(np.float32);p[...,:3]*=p[...,3:]/255;p=cv2.resize(p,(w,h),interpolation=cv2.INTER_AREA if h<a.shape[0] else cv2.INTER_LANCZOS4);al=np.clip(p[...,3:],0,255);p[...,:3]=np.where(al>.5,p[...,:3]*255/np.maximum(al,1),0);p[...,3:]=al;return p.clip(0,255).round().astype(np.uint8)
def save(a,f,q): cv2.imwrite(f,a,[cv2.IMWRITE_WEBP_QUALITY,q])
b64=lambda v:base64.b64encode(np.clip(np.round(v),0,255).astype(np.uint8).tobytes()).decode()
for id in ids:
    a=cv2.imread(new.get(id) or f'{OLD}/{id}.webp',-1);h,w=a.shape[:2];tall=1300
    if id in FOOD:
        W=min(w,1500);b=size(a,W,round(h*W/w)) if W!=w else a;save(b,M+f'img/c/{id}.webp',86);save(size(a,320,round(h*320/w)),M+f'img/t/{id}.webp',82);continue
    if id in new: H=min(h,1500)
    else: H=max(h,tall)
    b=size(a,round(w*H/h),H)
    if id not in new: # القديمة أصغر: تكبير نظيف وحدّة خفيفة إلى أن تجي صورتها الجديدة
        c=b[...,:3].astype(np.float32);s=c+(c-cv2.GaussianBlur(c,(0,0),1.8))*.75;b[...,:3]=np.clip(s,0,255).round()
    save(b,M+f'img/c/{id}.webp',87 if id in new else 82);k=min(1,420/h,460/w);z=size(a,round(w*k),round(h*k))
    if id in MINI: c=np.zeros((420,315,4),np.uint8);k=420*MINI[id]/h;z=size(a,round(w*k),round(h*k));x=(315-z.shape[1])//2;c[420-z.shape[0]:,x:x+z.shape[1]]=z;z=c
    save(z,M+f'img/t/{id}.webp',84)
    # الحدود
    al=b[...,3]>120;h,w=al.shape;L=np.zeros(h);R=np.zeros(h)
    for y in range(h):
        x=np.where(al[y])[0]
        if len(x): L[y],R[y]=x[0],x[-1]+1
        elif y: L[y],R[y]=L[y-1],R[y-1]
    y=np.arange(h);k=(y>h*.5)&(y<h*.82);pl=np.polyfit(y[k],L[k],1);pr=np.polyfit(y[k],R[k],1);ow=np.polyval(pr,y)-np.polyval(pl,y);wd=R-L
    if id in LID: K=.045;rim=.165
    elif id in OPEN or id.startswith('hot_') or id in('black_tea','golden_flower_tea'):
        K=KK.get(id,.235);t=int(np.argmax(wd[:int(h*.35)]));cx=(L[t]+R[t])/2;hw=wd[t]/2;rim=None
        # الحافة الأمامية: آخر خط فاتح تحت سطح الشراب بنص الكوب
        g=cv2.GaussianBlur(cv2.cvtColor(b[...,:3],cv2.COLOR_BGR2GRAY),(0,0),2).astype(float)[:,int(cx)];s=int(h*.2);e=int(h*.4);d=np.diff(g[s:e]);p=s+int(np.argmax(d));rim=RIM.get(id) or min(.36,(p+hw*.115)/h)
    else:
        K=.05 if id not in CLEAR else .06;y0=int(h*.4)
        while y0>0 and wd[y0]<ow[y0]*1.022: y0-=1
        rim=(y0+3)/h if y0>h*.03 else .095
    # من جوّه الحافة الجسم مخروط نظيف، والقطرات والزينة اللي برّا ما تأثر
    r0=int(rim*h);Lb=np.where(y>r0,np.where(np.abs(L-np.polyval(pl,y))<w*.03,L,np.polyval(pl,y)),L);Rb=np.where(y>r0,np.where(np.abs(R-np.polyval(pr,y))<w*.03,R,np.polyval(pr,y)),R)
    base=y>h*.9;Lb[base]=L[base];Rb[base]=R[base];g=np.hanning(23);g/=g.sum();sm=lambda v:np.convolve(np.pad(v,11,'edge'),g,'valid');Lb=sm(Lb);Rb=sm(Rb)
    q=np.linspace(0,h-1,N).round().astype(int);e=np.stack([Lb[q],Rb[q]],1)/w*255
    # توزيع الضوء على عرض الكوب: يبقى ثابت والكوب يلف جوّاه
    # لكل لون وحده (أحمر، أخضر، أزرق): جهة ضوئها دافي وجهة بارد
    lum=b[...,2::-1].astype(np.float32)+6;xs=np.linspace(-.97,.97,48);rows=[]
    for yy in range(int(max(rim+.05,.2)*h),int(.93*h),4):
        c=(Lb[yy]+Rb[yy])/2;hw=(Rb[yy]-Lb[yy])/2;v=np.stack([np.interp(c+xs*hw,np.arange(w),lum[yy,:,q]) for q in range(3)],1);rows.append(v/np.median(v,0))
    S=np.median(np.array(rows),0);g=np.hanning(11);g/=g.sum();S=np.stack([np.convolve(np.pad(S[:,q],5,'edge'),g,'valid') for q in range(3)],1);S/=S[16:32].mean(0);lu=S@np.array([.299,.587,.114]);S=np.clip(lu,.5,1.5)[:,None]*np.clip(S/lu[:,None],.94,1.06);S=S**(.4 if id in CLEAR|STAND else .9) # اللي يتمايل بس يبقى أغلب ضوئه وياه
    if id.endswith('_xl'): S[:]=1 # كوب غامق وكتابته فاتحة: ضوؤه يبقى بصورته
    t=min(int(rim*h)+3,h-1);out[id]=dict(q=round(w/h,4),r=round(float(rim),4),k=K,c=round(float((Lb[t]+Rb[t])/2/w),4),w=round(float((Rb[t]-Lb[t])/2/w),4),e=b64(e.ravel()),s=b64(S.ravel()*128),n=1 if id in new else 0)
    if id in new and K>.2 and id not in STAND: k=1.3322/(h/w);out[id]['l']=FLAT if abs(k-1)<.01 else [FLAT[0],round(FLAT[1]*k,4),FLAT[2],round(FLAT[3]*k,4)] # الكوب الأقصر: نفس الوجه بنسبة طوله
open(M+'js/cups.js','w').write('// يتولّد من tools/cups.py. q العرض÷الارتفاع، r ارتفاع الحافة، k انحناء الحلقات، c وw مركز الجسم ونص عرضه، e الحدود، s الضوء، l سطح الشراب المفتوح، n صورة جديدة عالية الدقة\nexport default {\n'+',\n'.join(f'  {k}: {json.dumps(v)}' for k,v in sorted(out.items()))+',\n};\n')
print(len(out),sum(os.path.getsize(f) for f in glob.glob(M+'img/c/*'))//1024,'KB',sum(os.path.getsize(f) for f in glob.glob(M+'img/t/*'))//1024,'KB')
