# Post compte à rebours (cadran). Rendu : Blender -b -P j15-scene.py -- sortie.png 2160 200 Anton.ttf [N]
import bpy, math, sys
from mathutils import Vector
A = sys.argv[sys.argv.index('--')+1:]
OUT, W, SPP, FONT = A[0], int(A[1]), int(A[2]), A[3]
N = int(A[4]) if len(A) > 4 else 15
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; C = S.collection
font = bpy.data.fonts.load(FONT)

# La composition reprend l'exemple point par point : positions en pixels de l'exemple (736 x 920),
# agrandies à 1080 x 1350 et descendues de DY pour laisser le haut au fondu blanc.
K, DY = 1080/736, 120
def P(x, y, z=0.0): return Vector(((x*K-540)/100, (675-(y*K+DY))/100, z))
PIV = (603, 115)
def lin(h):
    f = lambda c: c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4
    return tuple(f(int(h[i:i+2], 16)/255) for i in (1, 3, 5)) + (1,)
def mat(n, col, rough=.4, metal=0.0, emi=None, es=0.0):
    m = bpy.data.materials.new(n); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF'].inputs
    b['Base Color'].default_value = lin(col); b['Roughness'].default_value = rough; b['Metallic'].default_value = metal
    if emi: b['Emission Color'].default_value = lin(emi); b['Emission Strength'].default_value = es
    return m
def lueur(n, col, force):
    m = bpy.data.materials.new(n); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = lin(col); e.inputs[1].default_value = force
    o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0], o.inputs[0]); return m
def degrade(n, stops, force, axe='X'):
    """émission en dégradé le long de l'objet (comme l'or de l'exemple, en bleu clair)"""
    m = lueur(n, '#FFFFFF', force); nt = m.node_tree; e = nt.nodes['Emission']
    tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); r = nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs[axe], r.inputs[0]); nt.links.new(r.outputs[0], e.inputs[0])
    E = r.color_ramp.elements; E[0].position, E[0].color = stops[0][0], lin(stops[0][1]); E[1].position, E[1].color = stops[-1][0], lin(stops[-1][1])
    for po, c in stops[1:-1]: E.new(po).color = lin(c)
    return m
def obj(n, data, m=None):
    o = bpy.data.objects.new(n, data); C.objects.link(o)
    if m: data.materials.append(m)
    return o
def mesh(n, verts, faces, m, bevel=0.0):
    me = bpy.data.meshes.new(n); me.from_pydata(verts, [], faces); me.update(); o = obj(n, me, m)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3; b.limit_method = 'ANGLE'
    return o
def prism(pts, z0, z1, m, bevel=.008):
    k = len(pts)
    v = [(p.x, p.y, z0) for p in pts] + [(p.x, p.y, z1) for p in pts]
    f = [tuple(range(k))[::-1], tuple(range(k, 2*k))] + [(i, (i+1) % k, (i+1) % k+k, i+k) for i in range(k)]
    return mesh('p', v, f, m, bevel)

fond = mat('cadran', '#030617', .55, .3)
prism([P(-300, -300), P(1100, -300), P(1100, 1300), P(-300, 1300)], -.5, 0, fond, 0)

# ---------- arcs : une courbe lisse qui passe par les points de l'exemple ----------
def arc(pts, ep, z, m, bouts=(0.0, 0.0)):
    q = [pts[0]] + pts + [pts[-1]]; fin = []
    for i in range(1, len(q)-2):
        a, b, c, d = (Vector(q[j]) for j in (i-1, i, i+1, i+2))
        for s in range(24):
            t = s/24
            fin.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t))
    fin.append(Vector(q[-2]))
    cu = bpy.data.curves.new('arc', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = ep*K/100; cu.bevel_resolution = 4; cu.use_fill_caps = True
    sp = cu.splines.new('POLY'); sp.points.add(len(fin)-1); n = len(fin)-1
    for i, (pt, p) in enumerate(zip(sp.points, fin)):
        v = P(p.x, p.y, z); pt.co = (v.x, v.y, v.z, 1)
        t = i/n; pt.radius = min(1, bouts[0]+t*5, bouts[1]+(1-t)*5)
    return obj('arc', cu, m)
# disques du cadran (légèrement plus clairs que le fond)
def plaque(pts, z, col):
    prism([P(*p) for p in pts], -.01, z, mat('pl', col, .5, .35), .004)
plaque([(97, -200), (100, 130), (135, 255), (215, 380), (330, 466), (450, 516), (565, 540), (690, 544), (900, 520), (900, -200)], .004, '#060B24')
plaque([(215, -200), (205, 130), (255, 290), (375, 420), (515, 466), (700, 478), (900, 450), (900, -200)], .008, '#040819')

filet = degrade('filet', [(0.0, '#8FB4FF'), (.5, '#33489A'), (1.0, '#151E48')], 1.5)
arc([(100, 60), (96, 130), (135, 255), (215, 380), (330, 466), (450, 516), (565, 540), (690, 544), (750, 538)], 1.5, .03, filet, (0, .1))
arc([(262, 40), (205, 130), (222, 222), (255, 290), (375, 420), (515, 466), (700, 478), (750, 474)], .9, .025, lueur('f2', '#2C3C80', .9))
arc([(226, 130), (262, 265), (372, 395), (515, 446), (690, 458)], .45, .02, lueur('f3', '#18224E', 1))
arc([(20, 678), (93, 724), (195, 784), (330, 840), (470, 876), (600, 900), (750, 912)], 1.5, .035, lueur('bas', '#3557C8', 1.1), (0, .4))
arc([(150, 759), (195, 784), (228, 799), (262, 813), (300, 828)], 2.6, .045, lueur('chaud', '#BFD6FF', 5.0))
def trait(a, b, ep, col, force=1.0):
    a, b = Vector(a), Vector(b); d = (b-a).normalized(); v = Vector((-d.y, d.x))*ep/2
    prism([P(*(a-v)), P(*(b-v)), P(*(b+v)), P(*(a+v))], .02, .035, lueur('t', col, force), 0)
for a, b in (((107, 688), (92, 716)), ((343, 802), (331, 832)), ((533, 846), (529, 881))): trait(a, b, 2.6, '#8FA9EA')
# petites graduations du cadran intérieur
for i in range(34):
    t = math.radians(148-i*2.35); c = Vector((PIV[0], PIV[1]-8)); u = Vector((math.cos(t), math.sin(t)))
    r = Vector((u.x*352, u.y*318)); lg = 17 if i % 8 == 3 else 7
    trait(c+r, c+r*(1-lg/r.length), 3 if i % 8 == 3 else 2, '#6C7FBE' if i % 8 == 3 else '#394985')

# ---------- faisceau ----------
def rayon(x, y): return math.atan2(y-PIV[1], x-PIV[0])
def faisceau(e1, e2):
    a0, a1 = rayon(*e1), rayon(*e2)
    m = lueur('fx', '#2443CB', 1); nt = m.node_tree; N = nt.nodes.new; L = nt.links.new
    uv = N('ShaderNodeUVMap'); sp = N('ShaderNodeSeparateXYZ'); L(uv.outputs[0], sp.inputs[0])
    def rampe(src, stops):
        r = N('ShaderNodeValToRGB'); E = r.color_ramp.elements
        E[0].position, E[0].color = stops[0][0], (stops[0][1],)*3+(1,); E[1].position, E[1].color = stops[-1][0], (stops[-1][1],)*3+(1,)
        for po, v in stops[1:-1]: E.new(po).color = (v, v, v, 1)
        L(src, r.inputs[0]); return r.outputs[0]
    lat = rampe(sp.outputs['X'], [(0, 0), (.012, .62), (.2, .42), (.55, .95), (.85, .45), (.988, .6), (1, 0)])
    lon = rampe(sp.outputs['Y'], [(0, 1.0), (.2, .7), (.45, .42), (.68, .2), (.85, .05), (1, 0)])
    mu = N('ShaderNodeMath'); mu.operation = 'MULTIPLY'; L(lat, mu.inputs[0]); L(lon, mu.inputs[1])
    f = N('ShaderNodeMath'); f.operation = 'MULTIPLY'; f.inputs[1].default_value = .95; L(mu.outputs[0], f.inputs[0])
    em = nt.nodes['Emission']; L(f.outputs[0], em.inputs[1])
    tr = N('ShaderNodeBsdfTransparent'); ad = N('ShaderNodeAddShader'); L(tr.outputs[0], ad.inputs[0]); L(em.outputs[0], ad.inputs[1])
    L(ad.outputs[0], nt.nodes['Material Output'].inputs[0])
    n, R = 48, 900; verts = []; faces = []
    for i in range(n+1):
        a = a0+(a1-a0)*i/n
        verts += [P(PIV[0]+8*math.cos(a), PIV[1]+8*math.sin(a), .06), P(PIV[0]+R*math.cos(a), PIV[1]+R*math.sin(a), .06)]
    for i in range(n): faces.append((2*i, 2*i+1, 2*i+3, 2*i+2))
    o = mesh('beam', verts, faces, m); lay = o.data.uv_layers.new()
    for poly in o.data.polygons:
        for li in poly.loop_indices:
            vi = o.data.loops[li].vertex_index; lay.data[li].uv = ((vi//2)/n, vi % 2)
    o.visible_shadow = False
faisceau((0, 482), (262, 830))

# ---------- chiffres : mêmes places, mêmes angles que les années de l'exemple ----------
def texte(body, centre, ang, long, haut, m, z, ext):
    cu = bpy.data.curves.new(body, 'FONT'); cu.body = body; cu.font = font; cu.size = 1
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = ext; cu.bevel_depth = .004; cu.bevel_resolution = 2
    o = obj(body, cu, m); bpy.context.view_layer.update()
    d = o.dimensions; o.scale = (long*K/100/d.x, haut*K/100/d.y, 1)
    o.location = P(*centre, z); o.rotation_euler.z = math.radians(ang)
    return o
texte(f'J-{N}', (204, 524), 43, 248, 128, degrade('or', [(0.0, '#7FB0FF'), (.35, '#EAF2FF'), (.6, '#FFFFFF'), (1.0, '#9CC2FF')], 1.25), .12, .012)
for k, (c, ang, lg, ht, a, b) in enumerate((
        ((406, 672), 73, 236, 108, '#3F57A8', '#7C96DC'),
        ((562, 700), 85, 212, 96, '#1B2760', '#35498C'),
        ((708, 712), 96, 196, 88, '#0C122F', '#182350'))):
    texte(f'J-{N+k+1}', c, ang, lg, ht, degrade(f'n{k}', [(0.0, a), (.55, b), (1.0, a)], .85), .09, .006)

# ---------- aiguilles : fines et lumineuses, comme les aiguilles dorées ----------
metal = mat('alu', '#C4D6FF', .22, 1.0, '#7FA6FF', .9)
vif = lueur('vif', '#E4EEFF', 2.6)
def tige(a, b, w0, w1, z, m):
    a, b = Vector(a), Vector(b); d = (b-a).normalized(); v = Vector((-d.y, d.x))
    prism([P(*(a-v*w0/2)), P(*(b-v*w1/2)), P(*(b+v*w1/2)), P(*(a+v*w0/2))], z, z+.05, m, .012)
def etoile(c, r, z):
    bpy.ops.mesh.primitive_torus_add(major_radius=r*K/100, minor_radius=r*.3*K/100, major_segments=80, minor_segments=16, location=P(*c, z+.02))
    bpy.context.object.data.materials.append(metal)
    pts = []
    for i in range(10):
        a = -math.pi/2+i*math.pi/5; q = r*(.66 if i % 2 == 0 else .28)
        pts.append(P(c[0]+q*math.cos(a), c[1]+q*math.sin(a)))
    prism(pts, z, z+.05, vif, 0)
def lame(a, b, larg, z):
    """pointe ajourée : deux flancs et une fente au milieu"""
    a, b = Vector(a), Vector(b); d = b-a; v = Vector((-d.y, d.x)).normalized()
    q = lambda t, w: P(*(a+d*t+v*w*larg))
    for s in (-1, 1):
        prism([q(0, .16*s), q(.14, .5*s), q(.50, .34*s), q(1, 0), q(.52, .12*s), q(.12, .14*s)], z, z+.04, metal, .004)
    prism([q(.62, -.13), q(1, 0), q(.62, .13)], z, z+.045, vif, 0)
z = .30
tige((603, 115), (582, 135), 7, 11, z, metal)
tige((582, 135), (509, 205), 13, 10, z, metal); tige((578, 138.5), (512, 202), 3.5, 3, z+.052, vif)
tige((509, 205), (477, 238), 4, 4, z, metal)
etoile((468, 247), 10, z)
tige((459, 256), (441, 273), 4.5, 4.5, z, metal)
lame((445, 270), (340, 373), 15, z)
z = .20
tige((601, 122), (605, 160), 5, 9, z, metal)
tige((605, 160), (608, 229), 11, 7, z, metal)
tige((608, 229), (609, 255), 3, 3, z, metal)
etoile((610, 264), 8.5, z)
tige((611, 272), (612, 288), 3.5, 3.5, z, metal)
lame((612, 287), (620, 396), 11, z)
bpy.ops.mesh.primitive_uv_sphere_add(radius=19*K/100, segments=64, ring_count=32, location=P(*PIV, .42))
o = bpy.context.object; o.scale.z = .55; o.data.materials.append(mat('dome', '#EEF3FF', .24, 1.0, '#A9C4FF', .8))
for p in o.data.polygons: p.use_smooth = True

# ---------- caméra, lumières, rendu ----------
cam = bpy.data.cameras.new('c'); cam.lens = 85; cam.sensor_width = 36; cam.sensor_fit = 'HORIZONTAL'
co = bpy.data.objects.new('c', cam); C.objects.link(co); co.location = (0, 0, 10.8*85/36); S.camera = co
def area(loc, e, size, col, cible=(0, 0, 0)):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = e; l.size = size; l.color = col
    o = bpy.data.objects.new('a', l); C.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(cible)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
area((6.5, 7.0, 5.0), 150, 3.0, (1.0, .98, .96), (2, 2, 0))
area((-8.0, 1.0, 6.0), 40, 6.0, (.55, .68, 1.0))
area((2.0, -9.0, 4.0), 70, 5.0, (.40, .55, 1.0), (0, -3, 0))
area((0.0, 0.0, 12.0), 18, 12.0, (.75, .82, 1.0))
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.001, .0016, .006, 1); bg.inputs[1].default_value = 1.0

S.render.engine = 'CYCLES'; S.cycles.samples = SPP; S.cycles.use_denoising = True; S.cycles.transparent_max_bounces = 16
prefs = bpy.context.preferences.addons['cycles'].preferences
try:
    prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices: d.use = True
    S.cycles.device = 'GPU'
except Exception as e: print('CPU', e)
S.render.resolution_x = W; S.render.resolution_y = round(W*1350/1080)
S.view_settings.view_transform = 'Standard'; S.view_settings.look = 'None'
# halo léger autour des parties allumées
S.use_nodes = True; T = S.node_tree; T.nodes.clear()
rl = T.nodes.new('CompositorNodeRLayers'); gl = T.nodes.new('CompositorNodeGlare'); gl.glare_type = 'FOG_GLOW'; gl.quality = 'HIGH'
gl.inputs['Threshold'].default_value = .85; gl.inputs['Strength'].default_value = .75; gl.inputs['Size'].default_value = .65
out = T.nodes.new('CompositorNodeComposite'); T.links.new(rl.outputs['Image'], gl.inputs['Image']); T.links.new(gl.outputs['Image'], out.inputs['Image'])
S.render.filepath = OUT; S.render.image_settings.file_format = 'PNG'
bpy.ops.render.render(write_still=True)
