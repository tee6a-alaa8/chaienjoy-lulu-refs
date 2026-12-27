# شيت 3 سم المفرغ: PDF بحدود فكتور (للكورل)، و PNG بدقة 1200 بجزئين. الترتيب من layout-3cm.json
import json,zlib,sys,os
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../work'))
Image.MAX_IMAGE_PIXELS=None; ROWS=json.load(open(HERE+'/layout-3cm.json')); M=5; H=30; GAP=3; W=280; PX=1200/25.4; PT=72/25.4
names={n[:2]:n[:-5] for n in os.listdir('vec') if n.endswith('.json')}; J={k:json.load(open(f'vec/{n}.json')) for k,n in names.items()}
hs=lambda k:J[k]['box'][3]-J[k]['box'][1]; ws=lambda k:J[k]['box'][2]-J[k]['box'][0]
SH=2*M+len(ROWS)*H+(len(ROWS)-1)*GAP; pos=[]
for i,r in enumerate(ROWS):
    g=(W-2*M-sum(map(ws,r)))/(len(r)-1); assert g>=2.4,(i,g); x=M; y=M+i*(H+GAP)
    for k in r: pos.append((k,x,y+(H-hs(k))/2,i)); x+=ws(k)+g
def pdf(path):
    objs=[]; add=lambda b:(objs.append(b),len(objs))[1]; ids={}
    for k in J:
        d=open(f'vec/{names[k]}.jpg','rb').read(); w,h=J[k]['px']; ids[k]=add(b'<</Type/XObject/Subtype/Image/Width %d/Height %d/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Interpolate true/Length %d>>stream\n'%(w,h,len(d))+d+b'\nendstream')
    c=[]
    for k,x,y,_ in pos:
        j=J[k]; ox=x-j['box'][0]; oy=y-j['box'][1]; f=lambda px,py:'%.4f %.4f'%((px+ox)*PT,(SH-py-oy)*PT); c.append('q')
        for p in j['paths']:
            c.append(f(*p['s'])+' m'); c+=[' '.join(f(s[i],s[i+1]) for i in(0,2,4))+' c' for s in p['c']]; c.append('h')
        w,h=j['size']; c.append('W* n %.4f 0 0 %.4f %.4f %.4f cm /I%s Do Q'%(w*PT,h*PT,ox*PT,(SH-oy-h)*PT,k))
    s=zlib.compress('\n'.join(c).encode(),9); cid=add(b'<</Filter/FlateDecode/Length %d>>stream\n'%len(s)+s+b'\nendstream'); n=len(objs)
    add(('<</Type/Page/Parent %d 0 R/MediaBox[0 0 %.4f %.4f]/Contents %d 0 R/Resources<</XObject<<%s>>>>>>'%(n+2,W*PT,SH*PT,cid,''.join(f'/I{k} {v} 0 R' for k,v in ids.items()))).encode()); add(b'<</Type/Pages/Count 1/Kids[%d 0 R]>>'%(n+1)); add(b'<</Type/Catalog/Pages %d 0 R>>'%(n+2))
    with open(path,'wb') as o:
        o.write(b'%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'); off=[]
        for i,b in enumerate(objs): off.append(o.tell()); o.write(b'%d 0 obj'%(i+1)+b+b'\nendobj\n')
        x=o.tell(); o.write(b'xref\n0 %d\n0000000000 65535 f \n'%(len(objs)+1)+b''.join(b'%010d 00000 n \n'%v for v in off)+b'trailer<</Size %d/Root %d 0 R>>\nstartxref\n%d\n%%%%EOF'%(len(objs)+1,len(objs),x))
def png(part,rows):
    a=rows[0]; h=2*M+len(rows)*H+(len(rows)-1)*GAP; S=Image.new('RGBA',(round(W*PX),round(h*PX)),(0,0,0,0)); C={}
    for k,x,y,i in pos:
        if i in rows:
            if k not in C: C[k]=Image.open(f'vec/{names[k]}.png')
            S.paste(C[k],(round(x*PX),round((y-a*(H+GAP))*PX)))
    S.save(f'sheet-1200-{part}.png',dpi=(1200,1200),compress_level=6); return S.size
if __name__=='__main__':
    from multiprocessing import Process
    print('stickers',len(pos),'%.1f x %.1f cm'%(W/10,SH/10)); n=len(ROWS); parts={'A':list(range(0,4)),'B':list(range(4,8)),'C':list(range(8,n))}
    P=[Process(target=pdf,args=('sheet.pdf',))]+[Process(target=png,args=a) for a in parts.items()]
    [p.start() for p in P]; [p.join() for p in P]; [print(f,os.path.getsize(f)//2**20,'MB') for f in ['sheet.pdf']+[f'sheet-1200-{k}.png' for k in parts]]
