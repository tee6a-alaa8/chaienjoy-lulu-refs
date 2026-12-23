"""زاوية CHA i ENJOY بضوء شمس طبيعي: بلوط، گنبة جلد بالشعار، زهر كرز، مصباح نحاس، وظل شباك صيني.

pip install bpy numpy ثم:
  python tools/corner.py -- p 960 2280 40 p.png   (طولي للموبايل)
  python tools/corner.py -- w 1900 1520 32 w.png  (عريض للشاشات)
وبعدها احفظهم webp باسم img/b/corner_p.webp و img/b/corner_w.webp
"""
from pathlib import Path
import bpy,sys,math,random,time
import numpy as np
from mathutils import Vector as V
a=sys.argv[sys.argv.index('--')+1:];mode,W,H,spp,out=a[0],int(a[1]),int(a[2]),int(a[3]),a[4]
HERE=Path(__file__).resolve().parent;random.seed(11)
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;col=sc.collection
def link(o): col.objects.link(o);return o
def mat(name,**k):
    m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF']
    for q,v in k.items(): b.inputs[q.replace('_',' ')].default_value=v
    return m,m.node_tree,b
def rgb(h,k=1): return tuple((((int(h[i:i+2],16)/255)+.055)/1.055)**2.4*k for i in (0,2,4))+(1,)
def box(x0,x1,y0,y1,z0,z1,m,bev=0,sub=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=((x0+x1)/2,(y0+y1)/2,(z0+z1)/2));o=bpy.context.object;o.scale=(x1-x0,y1-y0,z1-z0);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(m)
    if bev: q=o.modifiers.new('b','BEVEL');q.width=bev;q.segments=5
    if sub: q=o.modifiers.new('s','SUBSURF');q.levels=q.render_levels=sub;q.subdivision_type='SIMPLE'
    for p in o.data.polygons: p.use_smooth=True
    return o
# خشب بلوط بعروق طولية، كل لوح بلونه
def oak(name,dark,light,rough=.52):
    m,t,b=mat(name,Roughness=rough);n=t.nodes;L=t.links.new
    tc=n.new('ShaderNodeTexCoord');oi=n.new('ShaderNodeObjectInfo');off=n.new('ShaderNodeVectorMath');off.operation='ADD';mul=n.new('ShaderNodeVectorMath');mul.operation='SCALE';mul.inputs[3].default_value=37
    cx=n.new('ShaderNodeCombineXYZ');L(oi.outputs['Random'],cx.inputs[0]);L(oi.outputs['Random'],cx.inputs[2]);L(cx.outputs[0],mul.inputs[0]);L(tc.outputs['Object'],off.inputs[0]);L(mul.outputs[0],off.inputs[1])
    def noise(sx,sz,scale,det,dist):
        mp=n.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(sx,sx,sz);L(off.outputs[0],mp.inputs[0]);w=n.new('ShaderNodeTexNoise');w.inputs['Scale'].default_value=scale;w.inputs['Detail'].default_value=det;w.inputs['Distortion'].default_value=dist;L(mp.outputs[0],w.inputs['Vector']);return w.outputs[0]
    big=noise(5,.55,1.6,5,1.6);fine=noise(60,1.6,2.4,6,.4);pore=noise(190,5,3,3,0)
    mx=n.new('ShaderNodeMath');mx.operation='MULTIPLY_ADD';mx.inputs[1].default_value=.42;L(fine,mx.inputs[0]);h=n.new('ShaderNodeMath');h.operation='MULTIPLY';h.inputs[1].default_value=.62;L(big,h.inputs[0]);L(h.outputs[0],mx.inputs[2])
    r=n.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.36;r.color_ramp.elements[0].color=dark;r.color_ramp.elements[1].position=.66;r.color_ramp.elements[1].color=light;L(mx.outputs[0],r.inputs[0])
    pr=n.new('ShaderNodeValToRGB');pr.color_ramp.elements[0].position=.34;pr.color_ramp.elements[0].color=(.45,.4,.36,1);pr.color_ramp.elements[1].position=.46;pr.color_ramp.elements[1].color=(1,1,1,1);L(pore,pr.inputs[0])
    mm=n.new('ShaderNodeMix');mm.data_type='RGBA';mm.blend_type='MULTIPLY';mm.inputs[0].default_value=.55;L(r.outputs[0],mm.inputs[6]);L(pr.outputs[0],mm.inputs[7])
    hv=n.new('ShaderNodeHueSaturation');vr=n.new('ShaderNodeMapRange');vr.inputs[3].default_value=.84;vr.inputs[4].default_value=1.14;L(oi.outputs['Random'],vr.inputs[0]);L(vr.outputs[0],hv.inputs['Value']);L(mm.outputs[2],hv.inputs['Color']);L(hv.outputs[0],b.inputs['Base Color'])
    bp=n.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.22;bp.inputs['Distance'].default_value=.004;L(mx.outputs[0],bp.inputs['Height']);L(bp.outputs[0],b.inputs['Normal']);return m
wall=oak('oak',rgb('6f4f31'),rgb('b98d5e'));floor=oak('floor',rgb('3d3733'),rgb('6b635b'),.4);tab=oak('table',rgb('8a6238'),rgb('c9a06c'),.35)
blk,_,_=mat('blk',Base_Color=(.008,.007,.007,1),Roughness=.45);wht,_,_=mat('wht',Base_Color=(.82,.80,.76,1),Roughness=.45);cop,_,_=mat('copper',Base_Color=rgb('c4703c'),Metallic=1,Roughness=.24)
X=2.9
x=-X
while x<X: box(x+.004,x+.596,-.02,.02,0,2.98,wall,.003);x+=.6
box(-X,X,.02,.04,0,3.1,blk);box(-X,X,-3.2,.04,-.02,0,floor);box(-X,X,-1.1,.04,2.98,3.02,wht).visible_shadow=False
box(-X,X,-.95,-.9,2.93,2.98,blk).visible_shadow=False
for k in np.arange(-2.4,2.6,.8): # سبوتات سودة على سكة مثل المحل
    bpy.ops.mesh.primitive_cylinder_add(radius=.032,depth=.13,location=(k+.1,-.92,2.86),rotation=(.35,.12,0));bpy.context.object.data.materials.append(blk);bpy.context.object.visible_shadow=False
led,t,b=mat('led');b.inputs['Emission Color'].default_value=(1,.62,.3,1);b.inputs['Emission Strength'].default_value=9;box(-X,X,-.05,-.035,2.955,2.968,led)
# الگنبة: جلد عسلي مطوي، والشعار مطبوع أبيض
lea,t,b=mat('leather',Base_Color=rgb('5a2d1b'),Roughness=.43);n=t.nodes;tc=n.new('ShaderNodeTexCoord')
def bump(scale,det,st,dist,prev=None,sx=1,sz=1):
    mp=n.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(sx,1,sz);t.links.new(tc.outputs['Object'],mp.inputs[0]);w=n.new('ShaderNodeTexNoise');w.inputs['Scale'].default_value=scale;w.inputs['Detail'].default_value=det;t.links.new(mp.outputs[0],w.inputs['Vector']);q=n.new('ShaderNodeBump');q.inputs['Strength'].default_value=st;q.inputs['Distance'].default_value=dist;t.links.new(w.outputs[0],q.inputs['Height'])
    if prev: t.links.new(prev,q.inputs['Normal'])
    return q.outputs[0]
q=bump(260,2,.18,.0008);q=bump(4.5,3,.55,.012,q,1.6,.8);t.links.new(q,b.inputs['Normal'])
dec=bpy.data.images.load(str(HERE/'corner-decal.png'));dm,t,b=mat('decal',Base_Color=(.86,.84,.8,1),Roughness=.5);im=t.nodes.new('ShaderNodeTexImage');im.image=dec;t.links.new(im.outputs['Alpha'],b.inputs['Alpha'])
def plane(w,h,loc,m,rot=(math.pi/2,0,0)):
    bpy.ops.mesh.primitive_plane_add(size=1,location=loc,rotation=rot);o=bpy.context.object;o.scale=(w,h,1);o.data.materials.append(m);return o
for i in range(-2,3):
    c=i*1.18+(0 if mode=='p' else 0);box(c-.585,c+.585,-.2,-.02,.53,1.04,lea,.035);box(c-.585,c+.585,-.66,-.06,.40,.52,lea,.04)
    plane(1.0,1.0*420/1600,(c-.0,-.2035,.82),dm)
box(-X,X,-.6,-.04,0,.4,wall,.004)
# زهر الكرز
bark,_,_=mat('bark',Base_Color=rgb('3a281d'),Roughness=.8);pet=[]
for h in ('f7c3cf','f3a9bb','fbe3e6'):
    m,t,b=mat('petal'+h,Base_Color=rgb(h),Roughness=.6);b.inputs['Subsurface Weight'].default_value=.35;b.inputs['Subsurface Radius'].default_value=(.02,.008,.008);pet.append(m)
sta,_,_=mat('stamen',Base_Color=rgb('d98a3a'),Roughness=.6);leafm,t,b=mat('leaf',Base_Color=rgb('5d7f34'),Roughness=.45);b.inputs['Subsurface Weight'].default_value=.2
def flower(m):
    vs,fs,mi=[],[],[]
    for k in range(5):
        an=k*math.tau/5+random.uniform(-.1,.1);c,s=math.cos(an),math.sin(an);base=len(vs);R,Q=6,6;up=random.uniform(.25,.6)
        for i in range(R):
            r=.0015+.0165*i/(R-1);w=.0098*math.sin(math.pi*(.12+.80*i/(R-1)))**.75
            for j in range(Q): u=(j/(Q-1)-.5)*2;y=u*w;z=up*r*.6+.005*u*u-(.003 if i==R-1 and abs(u)<.25 else 0);rr=r-(.0025 if i==R-1 and abs(u)<.25 else 0);vs.append((c*rr-s*y,s*rr+c*y,z))
        for i in range(R-1):
            for j in range(Q-1): p=base+i*Q+j;fs.append((p,p+1,p+Q+1,p+Q));mi.append(0)
    for k in range(9):
        an=random.random()*math.tau;r=random.uniform(.002,.006);b0=len(vs);z=random.uniform(.006,.010)
        for dx,dy,dz in ((-1,-1,0),(1,-1,0),(1,1,0),(-1,1,0)): vs.append((math.cos(an)*r+dx*.0007,math.sin(an)*r+dy*.0007,z))
        fs.append((b0,b0+1,b0+2,b0+3));mi.append(1)
    me=bpy.data.meshes.new('fl');me.from_pydata(vs,[],fs);me.materials.append(m);me.materials.append(sta)
    for p,i in zip(me.polygons,mi): p.use_smooth=True;p.material_index=i
    return me
FL=[flower(pet[i%3]) for i in range(9)]
def leafmesh():
    vs,fs=[],[]
    for i in range(9):
        u=i/8;w=.011*math.sin(math.pi*u)**.8
        for s in (-1,0,1): vs.append((u*.055,s*w,-.004*(1-abs(s))-.02*u*u))
    for i in range(8):
        for s in (0,1): p=i*3+s;fs.append((p,p+1,p+4,p+3))
    me=bpy.data.meshes.new('lf');me.from_pydata(vs,[],fs);me.materials.append(leafm);[setattr(p,'use_smooth',True) for p in me.polygons];return me
LF=leafmesh()
def put(me,p,s): o=link(bpy.data.objects.new('i',me));o.location=p;o.rotation_euler=(random.uniform(-1.6,1.0),random.uniform(-1,1),random.random()*6.28);o.scale=(s,)*3
def twig(p,d,L,th,dep):
    pts=[];q=V(p);d=V(d).normalized();step=.045;n=max(4,int(L/step))
    for i in range(n):
        pts.append((q.copy(),th*(1-.72*i/n)));d=(d+V((random.gauss(0,.16),random.gauss(0,.08),random.gauss(0,.16)-.012))).normalized();q=q+d*step
        if dep and i>1 and random.random()<.34: twig(q,d+V((random.uniform(-1,1),random.uniform(-.4,.4),random.uniform(-.7,.9))),L*random.uniform(.3,.5),th*.5,dep-1)
        if (dep==0 or random.random()<.35) and i>0:
            for _ in range(random.choice((1,2,3,4) if dep==0 else (0,1,2))): put(random.choice(FL),q+V((random.gauss(0,.017),random.gauss(0,.017),random.gauss(0,.017))),random.uniform(.85,1.3))
        if random.random()<.07: put(LF,q,random.uniform(.6,1))
    c=bpy.data.curves.new('t','CURVE');c.dimensions='3D';c.bevel_depth=1;c.bevel_resolution=2;s=c.splines.new('POLY');s.points.add(len(pts)-1)
    for sp,(pp,r) in zip(s.points,pts): sp.co=(*pp,1);sp.radius=r
    c.materials.append(bark);link(bpy.data.objects.new('t',c))
twig((.95,-.30,2.15),(-1,.02,.30),1.15,.011,2);twig((.9,-.26,2.7),(-1,.04,-.18),.85,.009,2);twig((-1.0,-.28,2.42),(1,.0,.22),.6,.008,2)
if mode=='w': twig((-2.4,-.3,1.7),(1,.02,.5),1.3,.012,2);twig((2.5,-.3,2.75),(-1,.03,-.2),1.0,.01,2)
# فانوس ورق أبيض هادي
pap,t,b=mat('paper',Base_Color=(.9,.84,.74,1),Roughness=.8);b.inputs['Emission Color'].default_value=(1,.72,.42,1);b.inputs['Emission Strength'].default_value=.9
def lantern(x,y,z,r):
    vs,fs=[],[];R,Q=120,64
    for i in range(R+1):
        u=i/R;ph=math.pi*(.13+.74*u);rr=r*math.sin(ph)*(1+.012*abs(math.sin(u*math.pi*14)));zz=r*.82*math.cos(ph)
        for j in range(Q): an=j*math.tau/Q;vs.append((x+rr*math.cos(an),y+rr*math.sin(an),z+zz))
    for i in range(R):
        for j in range(Q): p=i*Q+j;p2=i*Q+(j+1)%Q;fs.append((p,p2,p2+Q,p+Q))
    me=bpy.data.meshes.new('ln');me.from_pydata(vs,[],fs);me.materials.append(pap);[setattr(p,'use_smooth',True) for p in me.polygons];link(bpy.data.objects.new('ln',me)).visible_shadow=False
    for s in (1,-1): bpy.ops.mesh.primitive_cylinder_add(radius=r*.42,depth=.02,location=(x,y,z+s*r*.75));bpy.context.object.data.materials.append(tab);bpy.context.object.visible_shadow=False
    bpy.ops.mesh.primitive_cylinder_add(radius=.0025,depth=3-z-r*.7,location=(x,y,(3+z+r*.75)/2));bpy.context.object.data.materials.append(blk);bpy.context.object.visible_shadow=False
lantern(-.40,-.55,2.60,.17);lantern(.47,-.75,2.74,.12)
if mode=='w': lantern(-1.75,-.5,2.55,.19);lantern(1.7,-.6,2.6,.17)
# طاولة خشب فاتح، مصباح نحاس، وإبريق سيلادون
cel,t,b=mat('celadon',Base_Color=rgb('9db8a0'),Roughness=.16);b.inputs['Coat Weight'].default_value=.6
def cyl(r,d,loc,m,v=64,r2=None):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=d,location=loc,vertices=v)
    else: bpy.ops.mesh.primitive_cone_add(radius1=r,radius2=r2,depth=d,location=loc,vertices=v)
    o=bpy.context.object;o.data.materials.append(m);bv=o.modifiers.new('b','BEVEL');bv.width=min(.006,d*.3);bv.segments=3
    for p in o.data.polygons: p.use_smooth=True
    return o
def table(x,y,lamp=True):
    cyl(.30,.03,(x,y,.66),tab);cyl(.022,.62,(x,y,.33),blk);cyl(.2,.015,(x,y,.012),blk)
    if lamp:
        lx=x-.1;cyl(.05,.012,(lx,y+.05,.682),cop);cyl(.006,.26,(lx,y+.05,.81),cop,24)
        bpy.ops.mesh.primitive_cone_add(radius1=.095,radius2=.038,depth=.1,location=(lx,y+.05,.965),end_fill_type='NOTHING',vertices=64);o=bpy.context.object;o.data.materials.append(cop);o.modifiers.new('s','SOLIDIFY').thickness=.003;[setattr(p,'use_smooth',True) for p in o.data.polygons]
        e,_,be=mat('bulb');be.inputs['Emission Color'].default_value=(1,.62,.28,1);be.inputs['Emission Strength'].default_value=60;bpy.ops.mesh.primitive_uv_sphere_add(radius=.018,location=(lx,y+.05,.94));bpy.context.object.data.materials.append(e)
    tx=x+.12;bpy.ops.mesh.primitive_uv_sphere_add(radius=.062,location=(tx,y-.06,.725),segments=48,ring_count=32);o=bpy.context.object;o.scale=(1,1,.8);o.data.materials.append(cel);[setattr(p,'use_smooth',True) for p in o.data.polygons]
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.011,location=(tx,y-.06,.785));bpy.context.object.data.materials.append(cel)
    bpy.ops.mesh.primitive_torus_add(major_radius=.034,minor_radius=.006,location=(tx+.066,y-.06,.735),rotation=(math.pi/2,0,0));bpy.context.object.data.materials.append(cel)
    o=cyl(.013,.075,(tx-.075,y-.06,.745),cel,24,.007);o.rotation_euler=(0,-.95,0)
table(-.33,-.9)
if mode=='w': table(1.55,-.95);table(-1.95,-.9,False)
# غصن بامبو بگلة خزف على اليمين
def bamboo(x,y):
    cyl(.085,.2,(x,y,.62),cel,64,.105)
    for k in range(6):
        px,py=x+random.gauss(0,.03),y+random.gauss(0,.03);h=random.uniform(.55,.95);lean=random.uniform(-.18,.18);c=bpy.data.curves.new('b','CURVE');c.dimensions='3D';c.bevel_depth=.0045;s=c.splines.new('POLY');s.points.add(11)
        for i,p in enumerate(s.points): u=i/11;p.co=(px+lean*u*u*h,py,.7+h*u,1)
        c.materials.append(leafm);link(bpy.data.objects.new('b',c))
        for i in range(26):
            u=random.uniform(.3,1);o=link(bpy.data.objects.new('l',LF));o.location=(px+lean*u*u*h,py,.7+h*u);o.rotation_euler=(random.uniform(-.6,.6),random.uniform(-.1,1.1),random.random()*6.28);k2=random.uniform(1.5,2.6);o.scale=(k2,k2*.55,k2)
bamboo(.60,-.36)
cyl(.16,.51,(.60,-.36,.257),tab)
if mode=='w': bamboo(2.25,-.4);cyl(.16,.51,(2.25,-.4,.257),tab)
# الشمس من شباك صيني: الظل يوگع على الخشب
g,_,_=mat('gobo',Base_Color=(.3,.25,.2,1));gy=-2.6;sd=V((.52,1,-.44)).normalized();sh=V((sd.x/sd.y*(-gy),0,sd.z/sd.y*(-gy)))
holes=[(.0,2.06,.60)]+([(-1.72,1.95,.52),(1.78,1.95,.52)] if mode=='w' else []);low=[(-.75,.75,.35,.95)] if mode=='p' else [(-2.6,2.6,.35,.95)]
N=1100;xs=np.linspace(-6,6,N);zs=np.linspace(-2,7,int(N*.75));G=np.ones((len(zs),N),bool);XX,ZZ=np.meshgrid(xs,zs)
for cx,cz,R in holes:
    u,v=(XX-(cx-sh.x)),(ZZ-(cz-sh.z));r=np.hypot(u,v);bars=np.zeros_like(G);p=R/3.5
    for k in range(-4,5):
        for w in (u,v): bars|=np.abs(w-(k+.5)*p)<.0115
    dm_=np.abs(np.abs(((u/p+.5)%1)-.5)+np.abs(((v/p+.5)%1)-.5)-.33)*p<.008;G&=~((r<R)&~bars&~dm_&~(np.abs(r-R*.93)<.010))
for x0,x1,z0,z1 in low:
    u,v=XX+sh.x,ZZ+sh.z;m=(u>x0)&(u<x1)&(v>z0)&(v<z1);bars=(np.abs((u%.24)-.12)<.012)|(np.abs((v-z0)-.3)<.012);G&=~(m&~bars)
img=bpy.data.images.new('g',N,len(zs),float_buffer=False);img.colorspace_settings.name='Non-Color';px=np.ones((len(zs),N,4),'f4');px[...,0]=px[...,1]=px[...,2]=G;img.pixels.foreach_set(px.ravel());img.update();img.pack()
t=g.node_tree;it=t.nodes.new('ShaderNodeTexImage');it.image=img;it.interpolation='Linear';t.links.new(it.outputs[0],t.nodes['Principled BSDF'].inputs['Alpha'])
gp=plane(12,9,(0,gy,2.5),g);gp.visible_camera=False;gp.visible_glossy=False;gp.visible_diffuse=False
su=bpy.data.lights.new('sun','SUN');su.energy=10.5;su.angle=math.radians(.75);su.color=(1,.80,.56);so=link(bpy.data.objects.new('sun',su));so.rotation_euler=sd.to_track_quat('-Z','Y').to_euler()
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.62,.74,1,1);w.node_tree.nodes['Background'].inputs[1].default_value=.34
fl=bpy.data.lights.new('f','AREA');fl.energy=44;fl.size=2.4;fl.color=(1,.90,.78);fo=link(bpy.data.objects.new('f',fl));fo.location=(-2.6,-3.0,2.6);fo.rotation_euler=(V((0,0,1.4))-fo.location).to_track_quat('-Z','Y').to_euler()
# الكاميرا: عدسة 45 بفتحة واسعة
VH=3.06 if mode=='p' else 3.02;cd=4.4;c=bpy.data.cameras.new('c');co=link(bpy.data.objects.new('c',c));co.location=(0,-cd,1.52);co.rotation_euler=(math.pi/2,0,0);c.sensor_fit='VERTICAL';c.sensor_height=24;c.lens=24*cd/VH;c.dof.use_dof=True;c.dof.focus_distance=1.75;c.dof.aperture_fstop=float(a[5]) if len(a)>5 else 1.6;c.dof.aperture_blades=0;sc.camera=co
r=sc.render;r.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=spp;sc.cycles.use_denoising=True;sc.cycles.max_bounces=7;sc.cycles.sample_clamp_indirect=6;sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_threshold=.02;r.resolution_x=W;r.resolution_y=H;r.film_transparent=False
sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.view_settings.exposure=.35;r.image_settings.file_format='PNG';r.image_settings.color_depth='16';r.filepath=str(Path(out).resolve())
t0=time.time();bpy.ops.render.render(write_still=True);print('RENDER',mode,round(time.time()-t0,1),'s')
