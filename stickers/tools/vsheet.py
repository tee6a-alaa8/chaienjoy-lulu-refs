# شيت 3.5 سم ويا الاسم: PDF كله حدود وحروف فكتور (للكورل)، و PNG احتياط بدقة 1200
import json,zlib,sys,os; HERE=os.path.dirname(os.path.abspath(__file__))
from PIL import Image
import numpy as np
from comp import *
Image.MAX_IMAGE_PIXELS=None; ROWS=json.load(open(HERE+'/layout-35.json')); M=5; GAP=3; W=280; PT=72/25.4
rh=[max(C[k]['h'] for k in r) for r in ROWS]; Y=[M+sum(rh[:i])+i*GAP for i in range(len(rh))]; SH=Y[-1]+rh[-1]+M; pos=[]
for i,r in enumerate(ROWS):
    g=(W-2*M-sum(C[k]['w'] for k in r))/(len(r)-1); assert g>=2.4,(i,g); x=M; top=max((-C[k]['h']+0 for k in r),default=0)
    for k in r: pos.append((k,x,Y[i]+(1.6 if k=='28' else 0),i)); x+=C[k]['w']+g
def pdf(path,rib_on=True,char_on=True):
    objs=[]; add=lambda b:(objs.append(b),len(objs))[1]; ids={}
    for k in J:
        d=open(f'{V}/{names[k]}.jpg','rb').read(); w,h=J[k]['px']; ids['I'+k]=add(b'<</Type/XObject/Subtype/Image/Width %d/Height %d/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length %d>>stream\n'%(w,h,len(d))+d+b'\nendstream')
    gi={}
    for c in [*RB,'rim']:
        t=np.linspace(0,1,256)[:,None]; g=grad(c,256) if c!='rim' else np.array(GRIM[0])*(1-t)+np.array(GRIM[1])*t; d=zlib.compress(np.repeat(g.round().astype(np.uint8)[:,None],16,1).tobytes(),9)
        gi[c]='G%d'%len(gi); ids[gi[c]]=add(b'<</Type/XObject/Subtype/Image/Width 16/Height 256/ColorSpace/DeviceRGB/BitsPerComponent 8/Interpolate true/Filter/FlateDecode/Length %d>>stream\n'%len(d)+d+b'\nendstream')
    c=[]; P=lambda x,y:'%.4f %.4f'%(x*PT,(SH-y)*PT)
    def poly(r,x,y): c.append(P(r[0][0]+x,r[0][1]+y)+' m'); c.extend(P(a+x,b+y)+' l' for a,b in r[1:]); c.append('h')
    # المستطيل المدور ببيزيه حقيقي: 4 أقواس و4 خطوط
    def rrect(w,h,r,x,y,ins=0):
        X0,Y0,X1,Y1=x+ins,y+ins,x+w-ins,y+h-ins; q=r-ins; k=q*.5522847
        c.append(P(X0+q,Y0)+' m '+P(X1-q,Y0)+' l '+P(X1-q+k,Y0)+' '+P(X1,Y0+q-k)+' '+P(X1,Y0+q)+' c '+P(X1,Y1-q)+' l '+P(X1,Y1-q+k)+' '+P(X1-q+k,Y1)+' '+P(X1-q,Y1)+' c '+P(X0+q,Y1)+' l '+P(X0+q-k,Y1)+' '+P(X0,Y1-q+k)+' '+P(X0,Y1-q)+' c '+P(X0,Y0+q)+' l '+P(X0,Y0+q-k)+' '+P(X0+q-k,Y0)+' '+P(X0+q,Y0)+' c h')
    im=lambda n,x,y,w,h:c.append('W* n %.4f 0 0 %.4f %.4f %.4f cm /%s Do Q'%(w*PT,h*PT,x*PT,(SH-y-h)*PT,n))
    for k,x,y,_ in pos:
        s=C[k]
        if s['rib'] and rib_on:
            R=RB[s['rib']]; X,Yy=x+s['rx'],y+s['ry']; r=min(R['h']/2,2.2); b=.2
            for ins,g in (([(0,'rim'),(.32,s['rib'])]) if R['inner'] is not None else [(0,s['rib'])]): c.append('q'); rrect(R['w'],R['h'],r,X,Yy,ins); im(gi[g],X-b,Yy,R['w']+2*b,R['h'])
            c.append('q %.4f %.4f %.4f rg'%tuple(v/255 for v in R['ink'])); [poly(t,X,Yy) for t in R['text']]; c.append('f* Q')
        if char_on:
            j=J[k]; ox=x+s['cx']-j['box'][0]; oy=y-j['box'][1]; f=lambda px,py:P(px+ox,py+oy); c.append('q')
            for p in j['paths']: c.append(f(*p['s'])+' m'); c+=[' '.join(f(z[i],z[i+1]) for i in(0,2,4))+' c' for z in p['c']]; c.append('h')
            im('I'+k,ox,oy,*j['size'])
    s=zlib.compress('\n'.join(c).encode(),9); cid=add(b'<</Filter/FlateDecode/Length %d>>stream\n'%len(s)+s+b'\nendstream'); n=len(objs)
    add(('<</Type/Page/Parent %d 0 R/MediaBox[0 0 %.4f %.4f]/Contents %d 0 R/Resources<</XObject<<%s>>>>>>'%(n+2,W*PT,SH*PT,cid,''.join(f'/{k} {v} 0 R' for k,v in ids.items()))).encode()); add(b'<</Type/Pages/Count 1/Kids[%d 0 R]>>'%(n+1)); add(b'<</Type/Catalog/Pages %d 0 R>>'%(n+2))
    with open(path,'wb') as o:
        o.write(b'%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'); off=[]
        for i,b in enumerate(objs): off.append(o.tell()); o.write(b'%d 0 obj'%(i+1)+b+b'\nendobj\n')
        x=o.tell(); o.write(b'xref\n0 %d\n0000000000 65535 f \n'%(len(objs)+1)+b''.join(b'%010d 00000 n \n'%v for v in off)+b'trailer<</Size %d/Root %d 0 R>>\nstartxref\n%d\n%%%%EOF'%(len(objs)+1,len(objs),x))
def png(part,rows):
    y0=Y[rows[0]]-M; h=Y[rows[-1]]+rh[rows[-1]]+M-y0; S=Image.new('RGBA',(round(W*PX),round(h*PX)),(0,0,0,0)); I={}
    for k,x,y,i in pos:
        if i in rows:
            if k not in I: I[k]=Image.open(f'st/{names[k]}.png')
            S.paste(I[k],(round(x*PX),round((y-y0)*PX)))
    S.save(f'sheet35-{part}.png',dpi=(1200,1200),compress_level=6)
PARTS={'A':range(0,3),'B':range(3,6),'C':range(6,10),'D':range(10,13)}
if __name__=='__main__':
    from multiprocessing import Process
    print('stickers',len(pos),'%.1f x %.2f cm'%(W/10,SH/10)); P=[Process(target=pdf,args=('sheet35.pdf',))]+[Process(target=png,args=(k,list(v))) for k,v in PARTS.items()]
    [p.start() for p in P]; [p.join() for p in P]; [print(f,p.exitcode,os.path.getsize(f)//2**20,'MB') for p,f in zip(P,['sheet35.pdf']+[f'sheet35-{k}.png' for k in PARTS])]
