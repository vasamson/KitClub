# Post compte à rebours (cadran). Rendu : Blender -b -P j15-scene.py -- sortie.png 2160 200 Anton.ttf [N]
import bpy, math, sys
from mathutils import Vector
A = sys.argv[sys.argv.index('--')+1:]
OUT, W, SPP, FONT = A[0], int(A[1]), int(A[2]), A[3]
N = int(A[4]) if len(A) > 4 else 15
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; C = S.collection
font = bpy.data.fonts.load(FONT)

# Repère : les positions sont données en pixels de l'image (1080 x 1190), 100 px = 1 unité
def P(px, py, z=0.0): return Vector(((px-540)/100, (595-py)/100, z))
PIV = (885, 150)
def lin(h):
    f = lambda c: c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4
    return tuple(f(int(h[i:i+2], 16)/255) for i in (1, 3, 5)) + (1,)
def mat(n, col, rough=.4, metal=0.0, emi=None, es=0.0, coat=0.0):
    m = bpy.data.materials.new(n); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF'].inputs
    b['Base Color'].default_value = lin(col); b['Roughness'].default_value = rough; b['Metallic'].default_value = metal
    b['Coat Weight'].default_value = coat; b['Coat Roughness'].default_value = .08
    if emi: b['Emission Color'].default_value = lin(emi); b['Emission Strength'].default_value = es
    return m
def obj(n, data, m=None):
    o = bpy.data.objects.new(n, data); C.objects.link(o)
    if m: data.materials.append(m)
    return o
def mesh(n, verts, faces, m, bevel=0.0):
    me = bpy.data.meshes.new(n); me.from_pydata(verts, [], faces); me.update()
    o = obj(n, me, m)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 4; b.limit_method = 'ANGLE'
        for p in me.polygons: p.use_smooth = True
        o.modifiers.new('w', 'WEIGHTED_NORMAL')
    return o
def prism(n, pts, z0, z1, m, bevel=.012):
    k = len(pts)
    v = [(p.x, p.y, z0) for p in pts] + [(p.x, p.y, z1) for p in pts]
    f = [tuple(range(k))[::-1], tuple(range(k, 2*k))] + [(i, (i+1) % k, (i+1) % k+k, i+k) for i in range(k)]
    return mesh(n, v, f, m, bevel)

# ---------- matières ----------
fond = mat('cadran', '#0A1236', .42, .55)
nt = fond.node_tree; L = nt.links.new; New = nt.nodes.new
b = nt.nodes['Principled BSDF']
# brossage circulaire autour du pivot
geo = New('ShaderNodeNewGeometry'); sub = New('ShaderNodeVectorMath'); sub.operation = 'SUBTRACT'; sub.inputs[1].default_value = P(*PIV)
ln = New('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; comb = New('ShaderNodeCombineXYZ'); mul = New('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = 38
noi = New('ShaderNodeTexNoise'); noi.inputs['Scale'].default_value = 1; noi.inputs['Detail'].default_value = 3
bump = New('ShaderNodeBump'); bump.inputs['Strength'].default_value = .16; bump.inputs['Distance'].default_value = .02
L(geo.outputs['Position'], sub.inputs[0]); L(sub.outputs[0], ln.inputs[0]); L(ln.outputs['Value'], mul.inputs[0]); L(mul.outputs[0], comb.inputs[0])
L(comb.outputs[0], noi.inputs['Vector']); L(noi.outputs['Fac'], bump.inputs['Height']); L(bump.outputs[0], b.inputs['Normal'])
acier = mat('acier', '#C9D2E8', .24, 1.0)
acier_s = mat('acier_sombre', '#56628C', .34, 1.0)
blanc = mat('blanc_allume', '#FFFFFF', .28, 0.0, '#EAF2FF', 1.05, .5)
coeur = mat('coeur', '#6FA8FF', .3, 0.0, '#4F8DFF', 7.0)

# ---------- cadran ----------
prism('fond', [P(-400, -400), P(1500, -400), P(1500, 1600), P(-400, 1600)], -.5, 0, fond, 0)
def ring(r, ep, z, m):
    bpy.ops.mesh.primitive_torus_add(major_radius=r/100, minor_radius=ep/100, major_segments=720, minor_segments=16, location=P(*PIV, z))
    o = bpy.context.object; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
def polar(r, a, z=0.0): return P(PIV[0]+r*math.cos(a), PIV[1]-r*math.sin(a), z)
def bar(r0, r1, a, wid, z, h, m):
    u = Vector((math.cos(a), math.sin(a), 0)); v = Vector((-u.y, u.x, 0))*(wid/200)
    p0, p1 = polar(r0, a), polar(r1, a)
    prism('t', [p0-v, p1-v, p1+v, p0+v], z, z+h, m, min(.008, wid/500))
ring(606, 3.2, .03, acier); ring(636, 1.2, .012, acier_s)
ring(1100, 4.5, .04, acier); ring(1142, 1.6, .015, acier_s)
for i in range(240):
    a = math.radians(i*1.5); big = i % 10 == 0
    bar(530 if big else 558, 590, a, 5 if big else 2.2, 0, .03, acier if big else acier_s)
for i in range(72):
    a = math.radians(i*5+2); bar(1055, 1096, a, 3.5, 0, .025, acier_s)

# ---------- faisceau bleu (lumière posée sur le cadran) ----------
def beam(a0, a1, col, force, z):
    m = bpy.data.materials.new('faisceau'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N_ = nt.nodes.new; L = nt.links.new
    uv = N_('ShaderNodeUVMap'); sp = N_('ShaderNodeSeparateXYZ'); L(uv.outputs[0], sp.inputs[0])
    edge = N_('ShaderNodeValToRGB'); E = edge.color_ramp.elements
    E[0].position = 0; E[0].color = (0, 0, 0, 1); E[1].position = 1; E[1].color = (0, 0, 0, 1)
    for po, va in ((.025, .75), (.10, .42), (.5, .62), (.90, .42), (.975, .75)):
        q = E.new(po); q.color = (va, va, va, 1)
    rad = N_('ShaderNodeValToRGB'); R = rad.color_ramp.elements
    R[0].position = 0; R[0].color = (1, 1, 1, 1); R[1].position = 1; R[1].color = (0, 0, 0, 1)
    for po, va in ((.3, .66), (.55, .42), (.74, .14)):
        q = R.new(po); q.color = (va, va, va, 1)
    L(sp.outputs['X'], edge.inputs[0]); L(sp.outputs['Y'], rad.inputs[0])
    mu = N_('ShaderNodeMath'); mu.operation = 'MULTIPLY'; L(edge.outputs[0], mu.inputs[0]); L(rad.outputs[0], mu.inputs[1])
    s = N_('ShaderNodeMath'); s.operation = 'MULTIPLY'; s.inputs[1].default_value = force; L(mu.outputs[0], s.inputs[0])
    em = N_('ShaderNodeEmission'); em.inputs[0].default_value = lin(col); L(s.outputs[0], em.inputs[1])
    tr = N_('ShaderNodeBsdfTransparent'); ad = N_('ShaderNodeAddShader'); ou = N_('ShaderNodeOutputMaterial')
    L(tr.outputs[0], ad.inputs[0]); L(em.outputs[0], ad.inputs[1]); L(ad.outputs[0], ou.inputs[0])
    n, R1 = 40, 1350
    verts = [polar(0, 0, z)] ; uvs = []
    verts = []; faces = []
    for i in range(n+1):
        a = math.radians(a0+(a1-a0)*i/n); verts.append(polar(12, a, z)); verts.append(polar(R1, a, z))
    for i in range(n): faces.append((2*i, 2*i+1, 2*i+3, 2*i+2))
    o = mesh('beam', verts, faces, m)
    lay = o.data.uv_layers.new()
    for poly in o.data.polygons:
        for li in poly.loop_indices:
            vi = o.data.loops[li].vertex_index
            lay.data[li].uv = ((vi//2)/n, vi % 2)
    o.visible_shadow = False
beam(-153, -120, '#2F5BEA', 1.15, .006)

# ---------- chiffres, posés en rayon comme les heures d'un cadran ----------
def text(body, size, loc, ang, m, ext=.06, bev=.012, spacing=1.0):
    cu = bpy.data.curves.new(body, 'FONT'); cu.body = body; cu.font = font; cu.size = size/100
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = ext; cu.bevel_depth = bev; cu.bevel_resolution = 4
    cu.space_character = spacing
    o = obj(body, cu, m); o.location = loc; o.rotation_euler.z = ang
    return o
teintes = [('#8C99C4', .34, .9), ('#5A689A', .36, .85), ('#404E7E', .38, .85)]
def vers_pivot(p): d = P(*PIV)-p; return math.atan2(d.y, d.x)
p = P(292, 672, .10); text(f'J-{N}', 305, p, vers_pivot(p), blanc, .075, .014)
for k, (px, py) in enumerate(((575, 882), (806, 915), (1028, 915))):
    col, rg, me = teintes[k]
    p = P(px, py, .055); text(f'J-{N+k+1}', 222 - 8*k, p, vers_pivot(p), mat(f'n{k}', col, rg, me), .04, .01)
text('AVANT L’OUVERTURE', 40, P(268, 935, .03), 0, mat('leg', '#DCE7FF', .4, 0, '#C9DBFF', .8), .006, .0015, 1.32)

# ---------- aiguilles ----------
def aiguille(bout, z, allumee):
    o = P(*PIV, z); t = P(*bout, z); d = t-o; lg = d.length; u = d.normalized(); v = Vector((-u.y, u.x, 0))
    q = lambda s, w: o+u*(s*lg)+v*(w*1.35/100)
    prism('tige', [q(-.02, -10), q(.50, -7), q(.50, 7), q(-.02, 10)], z, z+.085, acier, .022)
    c = q(.55, 0); bpy.ops.mesh.primitive_torus_add(major_radius=.20, minor_radius=.052, major_segments=96, minor_segments=20, location=(c.x, c.y, z+.045))
    r = bpy.context.object; r.data.materials.append(acier)
    for pl in r.data.polygons: pl.use_smooth = True
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.072, segments=48, ring_count=24, location=(c.x, c.y, z+.045))
    s = bpy.context.object; s.data.materials.append(coeur if allumee else acier)
    for pl in s.data.polygons: pl.use_smooth = True
    prism('col', [q(.592, -4.5), q(.655, -4), q(.655, 4), q(.592, 4.5)], z, z+.075, acier, .016)
    for sens in (-1, 1):   # pointe ajourée
        prism('flanc', [q(.65, 4*sens), q(.72, 13*sens), q(1.0, 0), q(.73, 5.5*sens)], z, z+.065, acier, .01)
    if allumee:
        prism('lum', [q(.04, -2.2), q(.485, -1.8), q(.485, 1.8), q(.04, 2.2)], z+.084, z+.094, coeur, .003)
        prism('lum2', [q(.66, -1.6), q(.90, 0), q(.66, 1.6)], z+.03, z+.045, coeur, .002)
aiguille((468, 508), .52, True)
aiguille((910, 565), .34, False)
def disque(r, z, h, m, bev):
    bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=r/100, depth=h, location=P(*PIV, z))
    o = bpy.context.object; o.data.materials.append(m)
    b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 8
    for pl in o.data.polygons: pl.use_smooth = True
    o.modifiers.new('w', 'WEIGHTED_NORMAL')
disque(52, .52, .34, acier_s, .06); disque(40, .70, .14, acier, .065)

# ---------- caméra, lumières, rendu ----------
cam = bpy.data.cameras.new('c'); cam.lens = 85; cam.sensor_width = 36; cam.sensor_fit = 'HORIZONTAL'
co = bpy.data.objects.new('c', cam); C.objects.link(co); co.location = (0, 0, 10.8*85/36); S.camera = co
def area(loc, e, size, col, cible=(0, 0, 0)):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = e; l.size = size; l.color = col
    o = bpy.data.objects.new('a', l); C.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(cible)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
area((6.5, 7.0, 5.0), 420, 3.0, (1.0, .98, .96), (2, 2, 0))
area((-8.0, 1.0, 6.0), 130, 6.0, (.55, .68, 1.0))
area((2.0, -9.0, 4.0), 170, 5.0, (.40, .55, 1.0), (0, -3, 0))
area((0.0, 0.0, 12.0), 90, 12.0, (.75, .82, 1.0))
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.012, .018, .05, 1); bg.inputs[1].default_value = 1.0

S.render.engine = 'CYCLES'; S.cycles.samples = SPP; S.cycles.use_denoising = True; S.cycles.transparent_max_bounces = 16
prefs = bpy.context.preferences.addons['cycles'].preferences
try:
    prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices: d.use = True
    S.cycles.device = 'GPU'
except Exception as e: print('CPU', e)
S.render.resolution_x = W; S.render.resolution_y = round(W*1190/1080)
S.view_settings.view_transform = 'Standard'; S.view_settings.look = 'None'
# halo léger autour des parties allumées
S.use_nodes = True; T = S.node_tree; T.nodes.clear()
rl = T.nodes.new('CompositorNodeRLayers'); gl = T.nodes.new('CompositorNodeGlare'); gl.glare_type = 'FOG_GLOW'; gl.quality = 'HIGH'
gl.inputs['Threshold'].default_value = 1.3; gl.inputs['Strength'].default_value = .45; gl.inputs['Size'].default_value = .5
out = T.nodes.new('CompositorNodeComposite'); T.links.new(rl.outputs['Image'], gl.inputs['Image']); T.links.new(gl.outputs['Image'], out.inputs['Image'])
S.render.filepath = OUT; S.render.image_settings.file_format = 'PNG'
bpy.ops.render.render(write_still=True)
