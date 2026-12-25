"""صور الحلويات للمنيو من القص الجديد: c الكبيرة، t الصغيرة، والمجموعات (اللير كيك والكوكيز)، وقرص الكوكيز الطاير وصور المكونات"""
import json,subprocess,sys
from PIL import Image,ImageFilter,ImageChops
import numpy as np
import os;S=os.path.join(os.environ['SWEETS_WORK'],'');MENU=os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'));O=MENU+'/img/'
from spec import SIZE
F={n:Image.open(S+f'hi/{n}.png').convert('RGBA') for n in SIZE};L=Image.LANCZOS
def fit(a,m): q=m/max(a.size);return a.resize((round(a.width*q),round(a.height*q)),L) if q<1 else a
def save(im,n): fit(im,1000).save(O+f'c/{n}.webp',quality=88,method=6);t=im.crop(im.getbbox());t.resize((320,round(t.height*320/t.width)),L).save(O+f't/{n}.webp',quality=86,method=6)
for n in SIZE: save(F[n],n)
def group(items,size):
    W=Image.new('RGBA',size,(0,0,0,0))
    for n,w,rot,x,y in items:
        a=F[n];a=a.crop(a.getbbox());a=a.resize((w,round(a.height*w/a.width)),L).rotate(rot,Image.BICUBIC,expand=True);l=Image.new('RGBA',size,(0,0,0,0));l.paste(a,(x,y),a)
        s=l.getchannel('A').filter(ImageFilter.GaussianBlur(20));s=ImageChops.offset(s,10,18).point(lambda v:int(v*.6));s=ImageChops.multiply(s,W.getchannel('A'));sh=Image.new('RGBA',size,(24,12,6,255));sh.putalpha(s);A=W.getchannel('A');W=Image.alpha_composite(W,sh);W.putalpha(A);W=Image.alpha_composite(W,l)
    return W.crop(W.getbbox())
save(group([('cookie_red',700,18,0,0),('cookie_ny',700,-14,420,140),('cookie_double',700,9,110,540)],(1300,1400)),'butter_cookies')
save(group([('layer_cloud',900,0,560,0),('layer_lotus',880,0,40,90),('layer_pistachio',940,0,470,420),('layer_chocolate',900,0,0,560)],(1560,1300)),'layer_cake')
C=Image.new('RGBA',(990,330))
for i,n in enumerate(('red','ny','double')): c=F['cookie_'+n];c=c.crop(c.getbbox()).resize((322,322),L);C.paste(c,(i*330+4,4))
C.save(O+'i/cookie.webp',quality=90,method=6)
# قشور الوجه المكرمل من صورة السان سبستيان نفسها، سطر جديد بصورة القطع الطايرة
rng=np.random.default_rng(5);san=F['san_sebastian'];top=san.crop((330,40,740,370)).convert('RGB');B=Image.open(O+'i/bits.webp').convert('RGBA').crop((0,0,1056,660));N=Image.new('RGBA',(1056,792));N.paste(B,(0,0));cells=[]
for i in range(8):
    R=528;yy,xx=np.mgrid[:R,:R];th=np.arctan2(yy-R/2,xx-R/2);r=np.hypot(xx-R/2,yy-R/2);k=np.zeros(720);a=np.linspace(-np.pi,np.pi,720)
    for q,am in ((2,.13),(3,.10),(5,.07),(9,.045),(17,.025),(31,.014)): k+=am*np.cos(q*a+rng.uniform(0,7))
    ed=R*.36*(1+k);d=np.interp(th,a,ed)-r;al=np.clip(d/2+.5,0,1);w,h=top.size;s=rng.integers(170,215);x=rng.integers(0,w-s);y=rng.integers(0,h-s);t=np.array(top.crop((x,y,x+s,y+s)).resize((R,R),L).rotate(float(rng.integers(0,4)*90))).astype(float)
    h0=np.clip(d/38,0,1);gy,gx=np.gradient(np.sqrt(np.clip(1-(1-h0)**2,0,1))*38);lit=np.clip(-(gx*.5+gy*.85),-1,1);t=t*(1.12+.5*lit)[...,None]+60*np.clip(lit-.4,0,1)[...,None]*np.array([1,.8,.55])
    under=np.array([236,196,128.]);m=np.clip((r-(np.interp(th,a,ed)-26))/26,0,1)*np.clip((yy-R/2)/R*3,0,1);t=t*(1-m[...,None]*.75)+under*m[...,None]*.75
    c=Image.fromarray(np.dstack([np.clip(t,0,255),al*255]).astype('u1'),'RGBA').resize((132,132),L);cells.append(c);N.paste(c,(i*132,660))
N.save(O+'i/bits.webp',quality=90,method=6)
T0=Image.open(O+'i/th.webp').convert('RGBA');T=Image.new('RGBA',(896,1120));T.paste(T0.crop((0,0,896,1008)),(0,0));K=json.loads(subprocess.check_output(['node','-e',"import('"+MENU+"/js/data.js').then(m=>console.log(JSON.stringify(Object.keys(m.ING))))"]));ix=K.index
def put(k,im,s=106): i=ix(k);im=im.crop(im.getbbox());q=s/max(im.size);im=im.resize((round(im.width*q),round(im.height*q)),L);T.paste(Image.new('RGBA',(112,112)),((i%8)*112,(i//8)*112));T.paste(im,((i%8)*112+(112-im.width)//2,(i//8)*112+(112-im.height)//2),im)
for k,n in (('redVelvet','red'),('newYork','ny'),('doubleChoc','double')): put(k,F['cookie_'+n])
h=Image.new('RGBA',(320,280))
for c,(x,y,s,r) in zip(cells,((70,10,170,10),(0,100,160,-20),(140,95,175,35))): q=c.rotate(r,expand=True,resample=Image.BICUBIC).resize((s,s),L);h.paste(q,(x,y),q)
if 'caramelTop' in K: put('caramelTop',h);i=ix('dutchCheese');put('creamCheese',T.crop(((i%8)*112,(i//8)*112,(i%8)*112+112,(i//8)*112+112)))
T.save(O+'i/th.webp',quality=90,method=6);W=Image.new('RGB',(1056,1130),(60,45,35));q=N.crop((0,528,1056,792));W.paste(q,(0,0),q);W.paste(C,(0,270),C);q=T.crop((0,784,896,1120));W.paste(q,(0,620),q);W.save(S+'ex.png')
