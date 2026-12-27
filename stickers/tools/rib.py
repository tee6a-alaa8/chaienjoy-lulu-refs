# شريط الاسم بحروف فكتور (بالملم): CHA i ENJOY، وأسماء المشاريب الرسمية بالعربي فوقه
import uharfbuzz as hb,numpy as np,os
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from shapely.geometry import Polygon,box
from shapely.ops import unary_union
from shapely import affinity
FD=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../lulu-card/pass-assets/fonts/')
_F={}
def font(n):
    if n not in _F: t=TTFont(FD+n); _F[n]=(t,t.getGlyphSet(),hb.Font(hb.Face(hb.Blob.from_file_path(FD+n))),t['head'].unitsPerEm)
    return _F[n]
def shape(text,n,size,rtl=False,track=0,fat=0):
    # النص -> شكل هندسي واحد. y لجوه، خط الأساس على 0
    t,gs,hf,u=font(n); b=hb.Buffer(); b.add_str(text); b.guess_segment_properties(); hb.shape(hf,b,{'kern':True,'liga':True}); x=y=0; P=[]; order=t.getGlyphOrder(); k=size/u
    for g,p in zip(b.glyph_infos,b.glyph_positions):
        assert g.codepoint!=0,('حرف ناقص',text); pen=DecomposingRecordingPen(gs); gs[order[g.codepoint]].draw(pen); R=[]; c=[]
        for op,a in pen.value:
            if op=='moveTo': c=[a[0]]
            elif op=='lineTo': c.append(a[0])
            elif op=='qCurveTo':
                pts=list(a); q0=c[-1]
                for i in range(len(pts)-1):
                    q1=pts[i]; q2=pts[i+1] if i==len(pts)-2 else ((pts[i][0]+pts[i+1][0])/2,(pts[i][1]+pts[i+1][1])/2)
                    for s in np.linspace(0,1,25)[1:]: c.append(tuple((1-s)**2*q0[j]+2*s*(1-s)*q1[j]+s*s*q2[j] for j in(0,1)))
                    q0=q2
            elif op=='curveTo':
                q0,(q1,q2,q3)=c[-1],a
                for s in np.linspace(0,1,33)[1:]: c.append(tuple((1-s)**3*q0[j]+3*s*(1-s)**2*q1[j]+3*s*s*(1-s)*q2[j]+s**3*q3[j] for j in(0,1)))
            elif op in('closePath','endPath'): R.append(c)
        # قاعدة nonzero: الحلقات بعكس الاتجاه ثقوب
        A=lambda r:sum(r[i][0]*r[(i+1)%len(r)][1]-r[(i+1)%len(r)][0]*r[i][1] for i in range(len(r)))
        if R:
            sg=np.sign(A(max(R,key=lambda r:abs(A(r))))); pos=unary_union([Polygon(r).buffer(0) for r in R if np.sign(A(r))==sg]); neg=[Polygon(r).buffer(0) for r in R if np.sign(A(r))!=sg]
            G=pos.difference(unary_union(neg)) if neg else pos; P.append(affinity.translate(G,x+p.x_offset,y+p.y_offset))
        x+=p.x_advance+track*u
    G=affinity.scale(unary_union(P),k,-k,origin=(0,0)); return G.buffer(fat,quad_segs=24) if fat else G
def rings(G):
    gs=[G] if G.geom_type=='Polygon' else list(G.geoms); return [np.array(r.coords)[:-1] for g in gs for r in [g.exterior,*g.interiors]]
def lines(rs):   # حلقات -> مقاطع مستقيمة/ناعمة: نقاط كثيفة مبسطة بخطأ 0.0008 ملم
    out=[]
    for r in rs:
        q=np.array(Polygon(r).simplify(.0008).exterior.coords); out.append(q[:-1].round(4).tolist())
    return out
def rr(w,h,r,ins=0,n=60):   # مستطيل مدور
    a=np.linspace(0,np.pi/2,n); r2=r-ins; q=[]
    for cx,cy,s in((w-r,h-r,0),(r,h-r,1),(r,r,2),(w-r,r,3)): t=a+s*np.pi/2; q.append(np.c_[cx+r2*np.cos(t),cy+r2*np.sin(t)])
    return np.vstack(q)
CREAM=(255,248,238)
COL={'rose':((232,96,146),(200,52,104)),'red':((214,48,54),(160,24,34)),'rust':((190,86,40),(138,54,18)),'matcha':((112,152,54),(70,112,28)),'lav':((150,116,204),(108,72,162)),
'brown':((116,72,44),(74,42,23)),'gold':((248,200,96),(222,156,44)),'caramel':((138,82,48),(79,42,18)),'mango':((226,120,14),(186,84,4)),'jasmine':((92,140,40),(54,98,22)),'rare':((166,24,36),(110,10,22))}
NAMES={'caramel':(['بوبل كراميل'],3.75),'mango':(['ساغو المانجو'],3.55),'jasmine':(['شاي الياسمين','والليمون بالنعناع'],2.95)}
OV=.8      # الشخصية توكف كدام حافة الشريط بهالمقدار، والحروف أوطى منه فما يغطي واحد الثاني
def ribbon(c):
    en=shape('CHA i ENJOY','Quicksand-700.ttf',2.6 if c not in NAMES else 2.15,track=.008,fat=.035); L=[]; y=OV+.5
    W=lambda g:g.bounds[2]-g.bounds[0]; H=lambda g:g.bounds[3]-g.bounds[1]
    if c in NAMES:
        T,z=NAMES[c]; G=[shape(t,'Tajawal-800.ttf',z,fat=.02) for t in T]; base=y-.12-G[0].bounds[1]
        for i,g in enumerate(G): L.append(affinity.translate(g,0,base+i*z*1.08))
        y=L[-1].bounds[3]+.42
    L.append(affinity.translate(en,0,y-en.bounds[1])); y+=H(en); rim=.32 if c=='rare' else 0; w=max(map(W,L))+(3.0 if c not in NAMES else 2.7)+2*rim; h=y+.78+rim; r=min(h/2,2.2)
    T=[]
    for g in L: b=g.bounds; T+=rings(affinity.translate(g,w/2-(b[0]+b[2])/2,0))
    ink=(255,232,170) if c=='rare' else (74,42,23) if c=='gold' else CREAM
    return {'w':w,'h':h,'body':rr(w,h,r),'inner':rr(w,h,r,rim) if rim else None,'text':lines(T),'raw':T,'ink':ink,'grad':COL[c],'top':min(t[:,1].min() for t in T)}
def lum(c): v=[(x/255/12.92 if x/255<=.03928 else ((x/255+.055)/1.055)**2.4) for x in c]; return .2126*v[0]+.7152*v[1]+.0722*v[2]
if __name__=='__main__':
    import cv2; from PIL import Image
    Rr={c:ribbon(c) for c in COL}; k=26; X=Image.new('RGB',(1700,820),(120,150,175)); x=y=20; mh=0
    for c,R in Rr.items():
        w,h=round(R['w']*k),round(R['h']*k); f=lambda rs:cv2.resize((lambda M:(cv2.fillPoly(M,[np.round(np.array(r)*k*4*16).astype(np.int32) for r in rs],255,cv2.LINE_8,4),M)[1])(np.zeros((h*4,w*4),np.uint8)),(w,h),interpolation=cv2.INTER_AREA)[...,None]/255
        t=np.linspace(0,1,h)[:,None,None]; g=np.array(R['grad'][0])*(1-t)+np.array(R['grad'][1])*t; im=np.broadcast_to(g,(h,w,3)).copy()
        if R['inner'] is not None: a=f([R['inner']]); im=im*a+np.array((240,190,80))*(1-a)
        a=f(R['text']); im=im*(1-a)+np.array(R['ink'])*a; o=Image.fromarray(im.astype(np.uint8)); m=Image.fromarray((f([R['body']])[...,0]*255).astype(np.uint8))
        if x+w>1690: x=20; y+=mh+15; mh=0
        X.paste(o,(x,y),m); x+=w+15; mh=max(mh,h); mid=[(p+q)/2 for p,q in zip(*R['grad'])]; print(c,'%.1f x %.2f mm'%(R['w'],R['h']),'text top %.2f'%R['top'],'contrast %.1f'%((lum(R['ink'])+.05)/(lum(mid)+.05)),'pts',sum(map(len,R['text'])))
    X.save('rib.png')
