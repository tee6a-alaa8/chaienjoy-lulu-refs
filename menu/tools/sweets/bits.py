"""قطع طايرة حقيقية: حبات الچوكليت من صورة الكوكيز، وصورة الكوكيز المدوّرة لخانات المكونات."""
import os
import numpy as np
from PIL import Image,ImageFilter
from scipy import ndimage as nd
S=os.environ['SWEETS_WORK']+'/';I=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','')+'img/i/'
k=Image.open(S+'ck3/k_g.png').convert('RGBA');a=np.array(k);m=np.load(S+'ck3/k2.npz')['chip'];print(a.shape,m.shape)
if m.shape!=a.shape[:2]: m=np.array(Image.fromarray((m>.5).astype('u1')*255).resize(k.size))>127
sat=np.ptp(a[...,:3].astype(float),axis=2)+a[...,:3].mean(2)*.6;ys,xs=np.nonzero(m);best=None # القناع مأخوذ قبل الإضاءة: نطابقه على الصورة النهائية
for z in np.linspace(.94,1.06,13):
    Y=(ys-520)*z+520;X=(xs-520)*z+520
    for dy in range(-24,25,4):
        for dx in range(-24,25,4):
            v=sat[np.clip(Y+dy,0,1039).astype(int),np.clip(X+dx,0,1039).astype(int)].mean()
            if best is None or v<best[0]: best=(v,z,dy,dx)
print(best);_,z,dy,dx=best
m=nd.affine_transform(m.astype(float),[1/z,1/z],offset=[520-(520+dy)/z,520-(520+dx)/z],order=1)
m=nd.binary_opening(m>.5,iterations=2);l,n=nd.label(m);sz=nd.sum(m,l,range(1,n+1));o=np.argsort(-sz);print(sz[o][:14])
bx=nd.find_objects(l);cells=[]
for j in o:
    y,x=bx[j];w,h=x.stop-x.start,y.stop-y.start
    if min(w,h)/max(w,h)<.5: continue
    p=6;yy=slice(max(0,y.start-p),y.stop+p);xx=slice(max(0,x.start-p),x.stop+p);mm=(l[yy,xx]==j+1)
    al=np.clip(nd.gaussian_filter(nd.binary_erosion(mm,iterations=2).astype(float),1.1)*1.25,0,1)
    c=a[yy,xx,:3].astype(float);c=np.clip((c-c[mm].mean(0))*1.25+c[mm].mean(0)*1.05,0,255)
    e=nd.distance_transform_edt(~mm,return_indices=True)[1];c=c[e[0],e[1]]
    d=nd.gaussian_filter(np.minimum(nd.distance_transform_edt(mm),9),2.2);gy,gx=np.gradient(d);lit=np.clip(-(gx*.5+gy*.85),-1,1);c=c*np.array([1.62,1.5,1.42])*(1+.55*lit)[...,None]+70*np.clip(lit-.35,0,1)[...,None] # نفس الحبة بضوء أقوى من فوگ، حتى تبين طايرة بالهوا
    c=np.clip(c,0,255)
    im=Image.fromarray(np.dstack([c,al*255]).astype('u1'),'RGBA');q=122/max(im.size);im=im.resize((round(im.width*q),round(im.height*q)),Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2,60,2));t=Image.new('RGBA',(132,132));t.paste(im,((132-im.width)//2,(132-im.height)//2));cells.append(t)
    if len(cells)==8: break
b=Image.open(I+'bits.webp').convert('RGBA').crop((0,0,1056,528));B=Image.new('RGBA',(1056,660));B.paste(b,(0,0))
for i,c in enumerate(cells): B.paste(c,(i*132,528))
B.save(I+'bits.webp',quality=90,method=6)
C=Image.new('RGBA',(990,330));ck={n:Image.open(S+f'hi/final/cookie_{n}.png').convert('RGBA') for n in ('red','ny','double')}
for i,n in enumerate(('red','ny','double')): c=ck[n].resize((322,322),Image.LANCZOS);C.paste(c,(i*330+4,4))
C.save(I+'cookie.webp',quality=88,method=6)
T=Image.open(I+'th.webp').convert('RGBA');put=lambda i,im:T.paste(im,((i%8)*112,(i//8)*112))
def cell(im,s=106): c=Image.new('RGBA',(112,112));im=im.resize((s,round(s*im.height/im.width)),Image.LANCZOS);c.paste(im,((112-im.width)//2,(112-im.height)//2),im);return c
import json,subprocess
K=json.loads(subprocess.check_output(['node','-e',"import('"+os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','')+"js/data.js').then(m=>console.log(JSON.stringify(Object.keys(m.ING))))"]));ix=K.index
for n,i in (('red','redVelvet'),('ny','newYork'),('double','doubleChoc')): put(ix(i),cell(ck[n]))
h=Image.new('RGBA',(300,260))
for c,(x,y,s,r) in zip(cells,((70,10,150,10),(0,90,140,-20),(150,95,146,35),(80,130,130,80),(10,20,96,140))): q=c.rotate(r,expand=True,resample=Image.BICUBIC).resize((s,s),Image.LANCZOS);h.paste(q,(x,y),q)
for i in ('darkBelgian','belgian'): put(ix(i),cell(h.crop(h.getbbox())))
w=T.crop(((ix('cream')%8)*112,(ix('cream')//8)*112,(ix('cream')%8)*112+112,(ix('cream')//8)*112+112));put(ix('whiteBelgian'),w)
T.save(I+'th.webp',quality=90,method=6);print(len(K),[(n,ix(n)) for n in ('whiteBelgian','darkBelgian','belgian')])
W=Image.new('RGB',(1060,1200),(60,45,35));W.paste(B.crop((0,396,1056,660)),(0,0),B.crop((0,396,1056,660)));W.paste(C,(0,280),C);t=T.crop((0,784,896,1008));W.paste(t,(0,640),t);t=T.crop((0,448,896,560));W.paste(t,(0,880),t);W.save(S+'shots/b2.png')
