import os
import sys
from PIL import Image,ImageFilter,ImageChops
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from spec import SIZE
O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','')+'img/'
def save(im,n,w=320): im.save(O+f'c/{n}.webp',quality=88,method=6,exact=False);t=im.crop(im.getbbox());t=t.resize((w,round(t.height*w/t.width)),Image.LANCZOS);t.save(O+f't/{n}.webp',quality=86,method=6)
F={n:Image.open(f'final/{n}.png').convert('RGBA') for n in SIZE}
for n,s in SIZE.items(): save(F[n].resize(s,Image.LANCZOS),n)
def group(L,size):
    W=Image.new('RGBA',size,(0,0,0,0))
    for n,w,rot,x,y in L:
        a=F[n];a=a.crop(a.getbbox());a=a.resize((w,round(a.height*w/a.width)),Image.LANCZOS).rotate(rot,Image.BICUBIC,expand=True);l=Image.new('RGBA',size,(0,0,0,0));l.paste(a,(x,y),a)
        s=l.getchannel('A').filter(ImageFilter.GaussianBlur(16));s=ImageChops.offset(s,10,16).point(lambda v:int(v*.62));s=ImageChops.multiply(s,W.getchannel('A'));sh=Image.new('RGBA',size,(24,12,6,255));sh.putalpha(s);A=W.getchannel('A');W=Image.alpha_composite(W,sh);W.putalpha(A);W=Image.alpha_composite(W,l)
    return W
g=group([('cookie_red',560,18,0,0),('cookie_ny',560,-14,330,110),('cookie_double',560,9,90,430)],(980,1090));g=g.crop(g.getbbox());g.save('final/butter_cookies.png');save(g.resize((round(g.width*.75),round(g.height*.75)),Image.LANCZOS),'butter_cookies')
g=group([('layer_cloud',560,0,560,0),('layer_lotus',560,0,380,90),('layer_pistachio',700,0,130,330),('layer_chocolate',600,0,0,430)],(1140,1100));g=g.crop(g.getbbox());g.save('final/layer_cake.png');save(g.resize((round(g.width*.75),round(g.height*.75)),Image.LANCZOS),'layer_cake')
