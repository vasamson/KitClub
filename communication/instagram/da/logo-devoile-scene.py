# Rendu : Blender -b -P logo-devoile-scene.py -- /chemin/sortie.png 2160 160 75
import bpy,bmesh,math,re,sys
from mathutils import Vector,noise
A=sys.argv[sys.argv.index('--')+1:]; OUT=A[0]; W=int(A[1]); SPP=int(A[2])
R='/Users/valentinsamson/Downloads/KitClub'
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; C=S.collection
def lin(h):
    f=lambda c:c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
    return tuple(f(int(h[i:i+2],16)/255) for i in (1,3,5))+(1,)
def mat(n,col,**k):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=col
    for a,v in k.items(): b.inputs[a.replace('_',' ')].default_value=v
    return m
def add(n,me,m):
    o=bpy.data.objects.new(n,me); C.objects.link(o)
    if m: o.data.materials.append(m)
    return o
def box(n,c,s,m,bev=.0):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,verts=bm.verts,vec=s); bmesh.ops.translate(bm,verts=bm.verts,vec=c)
    me=bpy.data.meshes.new(n); bm.to_mesh(me); bm.free(); o=add(n,me,m)
    if bev:
        b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=6
        for p in me.polygons: p.use_smooth=True
        o.modifiers.new('w','WEIGHTED_NORMAL')
    return o
# matières
blanc=mat('socle',lin('#F4F6FC'),Roughness=.45)
soie=mat('soie',lin('#1C49DC'),Roughness=.33,Metallic=.4,Anisotropic=.5,Sheen_Weight=.25,Sheen_Roughness=.3)
soie.node_tree.nodes['Principled BSDF'].inputs['Sheen Tint'].default_value=lin('#7FB4FF')
soie.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=.75
lblanc=mat('logo',(1,1,1,1),Roughness=.3,Emission_Color=(1,1,1,1),Emission_Strength=.22)
tuile=mat('tuile',lin('#2443CB'),Roughness=.22,Coat_Weight=.6,Coat_Roughness=.06)
nt=tuile.node_tree; tc=nt.nodes.new('ShaderNodeTexCoord'); sx=nt.nodes.new('ShaderNodeSeparateXYZ'); ma=nt.nodes.new('ShaderNodeMath'); ma.operation='SUBTRACT'; mr=nt.nodes.new('ShaderNodeMapRange'); ra=nt.nodes.new('ShaderNodeValToRGB')
mr.inputs[1].default_value=-1.5; mr.inputs[2].default_value=1.5
ra.color_ramp.elements[0].color=lin('#3B9BFF'); ra.color_ramp.elements[1].color=lin('#2443CB')
nt.links.new(tc.outputs['Object'],sx.inputs[0]); nt.links.new(sx.outputs[0],ma.inputs[0]); nt.links.new(sx.outputs[1],ma.inputs[1]); nt.links.new(ma.outputs[0],mr.inputs[0]); nt.links.new(mr.outputs[0],ra.inputs[0]); nt.links.new(ra.outputs[0],nt.nodes['Principled BSDF'].inputs['Base Color'])
def vm(n,tint,ior,emi):
    m=bpy.data.materials.new(n); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); N=nt.nodes.new
    t=N('ShaderNodeBsdfTransparent'); t.inputs[0].default_value=tint; g=N('ShaderNodeEmission'); g.inputs[0].default_value=(.86,.93,1,1); f=N('ShaderNodeFresnel'); f.inputs[0].default_value=ior
    x=N('ShaderNodeMixShader'); o=N('ShaderNodeOutputMaterial'); lp=N('ShaderNodeLightPath'); x2=N('ShaderNodeMixShader'); t2=N('ShaderNodeBsdfTransparent')
    L=nt.links.new; mu=N('ShaderNodeMath'); mu.operation='MULTIPLY'; mu.inputs[1].default_value=.35; L(f.outputs[0],mu.inputs[0]); L(mu.outputs[0],x.inputs[0]); L(t.outputs[0],x.inputs[1]); L(g.outputs[0],x.inputs[2]); last=x
    if emi:
        e=N('ShaderNodeEmission'); e.inputs[0].default_value=emi; e.inputs[1].default_value=1; a=N('ShaderNodeMixShader'); a.inputs[0].default_value=.55; L(x.outputs[0],a.inputs[1]); L(e.outputs[0],a.inputs[2]); last=a
    L(lp.outputs['Is Shadow Ray'],x2.inputs[0]); L(last.outputs[0],x2.inputs[1]); L(t2.outputs[0],x2.inputs[2]); L(x2.outputs[0],o.inputs[0]); return m
verre=vm('verre',(.965,.98,1,1),1.5,None); arete=vm('arete',(.8,.9,1,1),1.6,lin('#A9CBFF'))
# socle et vitrine
H=2.5; w=2.5; e=.045
socle=box('socle',(0,0,-1.5),(3.0,3.0,3.0),blanc,.05)
for n,c,s in (('av',(0,-w/2,H/2),(w,e,H)),('ga',(-w/2,0,H/2),(e,w-e*1.1,H)),('dr',(w/2,0,H/2),(e,w-e*1.1,H)),('to',(0,0,H+e/2+.002),(w+e,w+e,e))): box('verre_'+n,c,tuple(x if x>.1 else .004 for x in s),verre)
for sx_ in (-1,1):
    for sy_ in (-1,1):
        box('ar',(sx_*w/2,sy_*w/2,H/2),(e,e,H),arete,.012); 
    box('ar',(sx_*w/2,0,H),(e,w-e,e),arete,.012); box('ar',(0,sx_*w/2,H),(w-e,e,e),arete,.012)
    box('ar',(sx_*w/2,0,.015),(e,w-e,.03),arete,.008); box('ar',(0,sx_*w/2,.015),(w-e,e,.03),arete,.008)
# reflets en biais sur la face avant
rf=bpy.data.materials.new('reflet'); rf.use_nodes=True; nt=rf.node_tree; nt.nodes.clear(); N=nt.nodes.new; L=nt.links.new
tc=N('ShaderNodeTexCoord'); sp=N('ShaderNodeSeparateXYZ'); m1=N('ShaderNodeMath'); m1.operation='MULTIPLY_ADD'; m1.inputs[1].default_value=-.55; cr=N('ShaderNodeValToRGB'); mp=N('ShaderNodeMapRange'); mp.inputs[1].default_value=-2; mp.inputs[2].default_value=2
L(tc.outputs['Object'],sp.inputs[0]); L(sp.outputs[2],m1.inputs[0]); L(sp.outputs[0],m1.inputs[2]); L(m1.outputs[0],mp.inputs[0]); L(mp.outputs[0],cr.inputs[0])
E=cr.color_ramp.elements; E[0].position=.0; E[0].color=(0,0,0,1); E[1].position=.205; E[1].color=(0,0,0,1)
for po,va in ((.21,.2),(.30,.05),(.305,0),(.325,0),(.33,.14),(.36,.06),(.365,0)): q=E.new(po); q.color=(va,va,va,1)
em=N('ShaderNodeEmission'); tr=N('ShaderNodeBsdfTransparent'); mx=N('ShaderNodeMixShader'); ou=N('ShaderNodeOutputMaterial'); L(cr.outputs[0],mx.inputs[0]); L(tr.outputs[0],mx.inputs[1]); L(em.outputs[0],mx.inputs[2]); L(mx.outputs[0],ou.inputs[0])
o=box('reflet',(0,-w/2-.004,H/2),(w-e,.001,H-e),rf); o.visible_shadow=False; o.visible_glossy=False; o.visible_diffuse=False
# tuile + K exact
def curve(n,loops,ext,bev,m):
    cu=bpy.data.curves.new(n,'CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=ext; cu.bevel_depth=bev; cu.bevel_resolution=8; cu.resolution_u=32
    for L in loops:
        sp=cu.splines.new('BEZIER'); sp.bezier_points.add(len(L)-1); sp.use_cyclic_u=True
        for p,(co,hl,hr) in zip(sp.bezier_points,L):
            p.handle_left_type=p.handle_right_type='FREE'; p.co=(*co,0); p.handle_left=(*hl,0); p.handle_right=(*hr,0)
    return add(n,cu,m)
svg=open(R+'/Graphisme/03_Icones-application/Arrondies/kitclub-icone-k-bleu.svg').read()
T=1.86; k=T/512
def pt(x,y): return ((x-130.5)*1.1378*k,-(y-124)*1.1378*k)
loops=[]
for d in re.findall(r'M[^MZ]*Z',re.search(r' d="([^"]+)"',svg).group(1)):
    L=[]
    for c,a in re.findall(r'([MLC])([^MLCZ]*)',d):
        v=[float(x) for x in re.findall(r'-?[\d.]+',a)]; q=[pt(v[i],v[i+1]) for i in range(0,len(v),2)]
        if c=='M': L.append([q[0],q[0],q[0]])
        elif c=='L': L.append([q[0],q[0],q[0]])
        else: L[-1][2]=q[0]; L.append([q[2],q[1],q[2]])
    if (Vector(L[-1][0])-Vector(L[0][0])).length<1e-5: L[0][1]=L[-1][1]; L.pop()
    loops.append(L)
ep=.17; bv=.05; h=T/2-bv; r=112*k-bv; q=r*.5523
sq=[]
for x,y,a,b in ((h,h,0,1),(-h,h,1,0),(-h,-h,0,1),(h,-h,1,0)):
    sgx,sgy=(1 if x>0 else -1),(1 if y>0 else -1); cx,cy=x-sgx*r,y-sgy*r
    P1=(x,cy),(x,cy),(x,cy+sgy*q); P2=(cx,y),(cx+sgx*q,y),(cx,y)
    if a==0: sq+=[P1,P2]
    else: sq+=[((cx,y),(cx,y),(cx-(-sgx)*q,y)),((x,cy),(x,cy+sgy*q),(x,cy))]
tu=curve('tuile',[sq],ep,bv,tuile); kk=curve('K',loops,.018,.006,lblanc)
Z=T/2+.16
for o,y in ((tu,0),(kk,-(ep+bv)-.016)): o.rotation_euler=(math.pi/2,0,0); o.location=(0,y,Z)
box('cale',(0,0,.08),(1.3,.5,.16),blanc,.03)
# --- soie : vrais drapés simulés
def coll(o,fr=12):
    c=o.modifiers.new('col','COLLISION'); o.collision.thickness_outer=.03; o.collision.cloth_friction=fr
bloc=box('c_vitrine',(0,0,H/2),(w+e*2,w+e*2,H+e*2),None,.03); bloc.hide_render=True; coll(bloc,25); coll(socle,20)
sol=box('c_sol',(0,0,-2.3),(30,30,.4),None); sol.hide_render=True; coll(sol,30)
def drap(n,size,res,loc,rot,amp,seed,shr=0,bend=.4,fric=5):
    bm=bmesh.new(); nx=res; ny=int(res*size[1]/size[0]); bmesh.ops.create_grid(bm,x_segments=nx,y_segments=ny,size=.5); me=bpy.data.meshes.new(n); cell=size[0]/nx
    for v in bm.verts:
        v.co.x*=size[0]; v.co.y*=size[1]; v.co.z=amp*noise.noise(Vector((v.co.x*.6+seed,v.co.y*.6,seed)))
    bm.to_mesh(me); bm.free(); o=add(n,me,soie); o.location=loc; o.rotation_euler=rot
    for p in me.polygons: p.use_smooth=True
    m=o.modifiers.new('cl','CLOTH'); s=m.settings; s.quality=10; s.mass=.3; s.air_damping=1.5
    s.tension_stiffness=s.compression_stiffness=25; s.shear_stiffness=8; s.bending_stiffness=bend; s.tension_damping=s.compression_damping=15; s.shear_damping=10; s.bending_damping=1; s.shrink_min=shr
    cs=m.collision_settings; cs.collision_quality=4; cs.distance_min=.02; cs.use_self_collision=True; cs.self_distance_min=cell*.35; cs.self_friction=2; cs.friction=fric
    m.point_cache.frame_end=F
    sm=o.modifiers.new('sm','SMOOTH'); sm.factor=.5; sm.iterations=4
    u=o.modifiers.new('s','SUBSURF'); u.levels=0; u.render_levels=2
    return o
F=int(A[3])
# formes cachées sous la soie du premier plan
for k_,(x,y,z,rr) in enumerate(((-3.2,-1.0,-1.0,1.35),(3.6,-1.0,-1.1,1.3),(-2.0,-2.6,-1.35,.85),(2.5,-2.8,-1.4,.85),(.3,-2.5,-1.75,.75),(-5,.8,-.7,1.8),(5.2,.9,-.7,1.8),(-.9,-4.4,-1.9,.7),(1.2,-4.6,-1.9,.7),(-3.4,-3.6,-1.5,.9),(3.8,-3.8,-1.5,.9))):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=rr,location=(x,y,z),segments=32,ring_count=16); o=bpy.context.object; o.hide_render=True; coll(o,15)
vo=drap('voile',(4.4,5.0),115,(2.5,-.8,H+.12),(0,math.radians(1),math.radians(33)),.16,4.2,-.12,.12)
bpy.context.view_layer.update(); vg=vo.vertex_groups.new(name='pin')
ids=[v.index for v in vo.data.vertices if .3<(vo.matrix_world@v.co).x<1.0 and -.5<(vo.matrix_world@v.co).y<1.1]
vg.add(ids,1,'ADD'); vo.modifiers['cl'].settings.vertex_group_mass='pin'
drap('nappe',(13.5,6.6),200,(0,-4.95,.9),(0,0,0),.75,2.1,-.42,.12)
S.frame_end=F
for f in range(1,F+1): S.frame_set(f)
# lumière et caméra
def area(n,loc,tgt,sz,p,col=(1,1,1)):
    l=bpy.data.lights.new(n,'AREA'); l.shape='RECTANGLE'; l.size,l.size_y=sz; l.energy=p; l.color=col
    o=bpy.data.objects.new(n,l); C.objects.link(o); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False
area('cle',(-5.5,-5,6),(0,0,.8),(2.2,4.5),900)
area('contre',(5.5,3.5,5),(0,0,.5),(1.4,5),900,(.75,.87,1))
area('bande',(5,-4.5,2.5),(0,0,0),(.5,5),260)
area('dessus',(0,0,8),(0,0,0),(2.5,2.5),260)
wo=bpy.data.worlds.new('w'); S.world=wo; wo.use_nodes=True; wo.node_tree.nodes['Background'].inputs[0].default_value=(.82,.89,1,1); wo.node_tree.nodes['Background'].inputs[1].default_value=.38
ca=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',ca); C.objects.link(co); S.camera=co
ca.lens=70; ca.sensor_fit='HORIZONTAL'; ca.sensor_width=36
co.location=(0,-12.2,2.7); co.rotation_euler=(Vector((0,0,1.15))-co.location).to_track_quat('-Z','Y').to_euler()
S.render.engine='CYCLES'; p=bpy.context.preferences.addons['cycles'].preferences if 'cycles' in bpy.context.preferences.addons else None
if p:
    p.compute_device_type='METAL'; p.get_devices()
    for d in p.devices: d.use=True
    S.cycles.device='GPU'
S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.max_bounces=14; S.cycles.transmission_bounces=12; S.cycles.transparent_max_bounces=16; S.cycles.caustics_refractive=False
S.render.film_transparent=True; S.cycles.film_transparent_glass=True
S.render.resolution_x=W; S.render.resolution_y=W*5//4; S.view_settings.view_transform='Standard'
S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'; S.render.filepath=OUT
bpy.ops.wm.save_as_mainfile(filepath=OUT.replace('.png','.blend'))
bpy.ops.render.render(write_still=True)
