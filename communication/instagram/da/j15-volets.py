# Compte à rebours à volets. Rendu : Blender -b -P j15-volets.py -- sortie.png 2160 200 police.ttf [N]
import bpy, math, sys
from mathutils import Vector
A = sys.argv[sys.argv.index('--')+1:]
OUT, W, SPP, FONT = A[0], int(A[1]), int(A[2]), A[3]
N = int(A[4]) if len(A) > 4 else 15
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; C = S.collection
font = bpy.data.fonts.load(FONT)
# positions en pixels de l'exemple (736 px de large), ramenées à 1080 x 1350
K, DY = 1080/736, -50
def X(x): return (x*K-540)/100
def Y(y): return (675-(y*K+DY))/100
def L_(v): return v*K/100
def lin(h):
    f = lambda c: c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4
    return tuple(f(int(h[i:i+2], 16)/255) for i in (1, 3, 5)) + (1,)
def mat(n, col, rough=.4, metal=0.0, coat=0.0, emi=None, es=0.0):
    m = bpy.data.materials.new(n); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF'].inputs
    b['Base Color'].default_value = lin(col); b['Roughness'].default_value = rough; b['Metallic'].default_value = metal
    b['Coat Weight'].default_value = coat; b['Coat Roughness'].default_value = .06
    if emi: b['Emission Color'].default_value = lin(emi); b['Emission Strength'].default_value = es
    return m
def lueur(col, force):
    m = bpy.data.materials.new('l'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = lin(col); e.inputs[1].default_value = force
    o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0], o.inputs[0]); return m
def obj(n, data, m):
    o = bpy.data.objects.new(n, data); C.objects.link(o); data.materials.append(m); return o
def contour(x0, y0, x1, y1, r):
    """rectangle arrondi (coordonnées Blender)"""
    pts = []
    for cx, cy, a0 in ((x1-r, y1-r, 0), (x0+r, y1-r, 90), (x0+r, y0+r, 180), (x1-r, y0+r, 270)):
        for i in range(17):
            a = math.radians(a0+i*90/16); pts.append((cx+r*math.cos(a), cy+r*math.sin(a)))
    return pts
def plaque(boucles, z, ep, bev, m, nom='p'):
    """forme plate extrudée (boucles : extérieur puis trous), face avant à z + ep"""
    cu = bpy.data.curves.new(nom, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    cu.extrude = max(ep/2-bev, .001); cu.bevel_depth = bev; cu.bevel_resolution = 6; cu.offset = -bev
    for b in boucles:
        sp = cu.splines.new('POLY'); sp.points.add(len(b)-1); sp.use_cyclic_u = True
        for p, (x, y) in zip(sp.points, b): p.co = (x, y, 0, 1)
    o = obj(nom, cu, m); o.location.z = z+ep/2; return o
def R(x0, y0, x1, y1, r): return contour(X(x0), Y(y1), X(x1), Y(y0), L_(r))

# ---------- fond : bleu profond avec un halo derrière le boîtier ----------
fond = lueur('#000000', 1); nt = fond.node_tree; New = nt.nodes.new; Lk = nt.links.new
g = New('ShaderNodeNewGeometry'); sub = New('ShaderNodeVectorMath'); sub.operation = 'SUBTRACT'; sub.inputs[1].default_value = (0, Y(560), -1.5)
mu = New('ShaderNodeVectorMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = (1/8.5, 1/8.5, 0)
ln = New('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; ra = New('ShaderNodeValToRGB')
Lk(g.outputs['Position'], sub.inputs[0]); Lk(sub.outputs[0], mu.inputs[0]); Lk(mu.outputs[0], ln.inputs[0]); Lk(ln.outputs['Value'], ra.inputs[0])
E = ra.color_ramp.elements; E[0].position = 0; E[0].color = lin('#2443CB'); E[1].position = 1; E[1].color = lin('#04092A')
E.new(.34).color = lin('#152C96'); E.new(.66).color = lin('#0A175C')
Lk(ra.outputs[0], nt.nodes['Emission'].inputs[0])
plaque([contour(-9, -10, 9, 10, .1)], -1.6, .1, .001, fond)

# ---------- traînées de lumière de chaque côté ----------
def trainee(a, b, r0, r1, m):
    cu = bpy.data.curves.new('t', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1; cu.bevel_resolution = 4
    sp = cu.splines.new('POLY'); sp.points.add(40)
    for i, p in enumerate(sp.points):
        t = i/40; p.co = (X(a[0]+(b[0]-a[0])*t), Y(a[1]+(b[1]-a[1])*t), -1.2, 1); p.radius = L_(r0+(r1-r0)*t)
    obj('t', cu, m)
for a, b, r0, r1, col, f in (((-30, 468), (190, 548), 1.6, .25, '#5C7BE6', .75), ((-30, 535), (190, 575), 2.2, .25, '#3F5CC8', .7),
                           ((-30, 611), (190, 612), 1.0, .2, '#7F9BF0', .8), ((-30, 664), (190, 646), 4.5, .4, '#2A45A8', .55),
                           ((-30, 842), (190, 724), 6.0, .6, '#C7D8FF', 1.9), ((-30, 872), (190, 738), 2.0, .3, '#5C82F0', 1.0),
                           ((-30, 930), (190, 762), 3.2, .4, '#8FAAF5', .8), ((-30, 975), (200, 775), 9.0, .8, '#1C3398', .7)):
    trainee(a, b, r0, r1, lueur(col, f))
    trainee((736-a[0], a[1]), (736-b[0], b[1]), r0, r1, lueur(col, f))

# ---------- boîtier ----------
laque = mat('laque', '#16309E', .17, .75, 1.0)
noir = mat('creux', '#030716', .45, .3)
levre = mat('levre', '#2443CB', .14, .8, 1.0)
plaque([R(163, 388, 577, 862, 64), R(194, 418, 546, 832, 40)[::-1]], -.55, 1.05, .16, laque, 'cadre')
plaque([R(184, 408, 556, 842, 50), R(197, 421, 543, 829, 38)[::-1]], .28, .34, .09, levre, 'levre')
plaque([R(180, 404, 560, 846, 53), R(183.5, 407.5, 556.5, 842.5, 50)[::-1]], .40, .12, .012, lueur('#4E82FF', 3.2), 'neon')
plaque([R(190, 414, 550, 836, 44)], -.6, .12, .02, noir, 'creux')

# ---------- volets ----------
blanc = mat('volet', '#F6F7FB', .46, 0.0, .25, '#FFFFFF', .12)
encre = mat('encre', '#0B1640', .42)
def chiffre(t, x, y, haut, z, m=encre, larg=1.0):
    cu = bpy.data.curves.new(t, 'FONT'); cu.body = t; cu.font = font; cu.size = 1; cu.align_x = 'CENTER'; cu.align_y = 'BOTTOM_BASELINE'
    cu.extrude = .004
    o = obj(t, cu, m); bpy.context.view_layer.update()
    s = L_(haut)/o.dimensions.y; o.scale = (s*larg, s, 1); o.location = (X(x), Y(y+haut/2), z); return o
a, b = f'{N:02d}'
for x0, x1, c in ((222, 366, a), (370, 514, b)):
    plaque([R(x0, 572, x1, 657, 9)], -.20, .30, .025, blanc)
    plaque([R(x0, 660, x1, 783, 11)], -.20, .30, .025, blanc)
    chiffre(c, (x0+x1)/2, 663, 150, .105)
    for k in range(1, 4):   # épaisseur des volets empilés, sous la carte du bas
        plaque([R(x0+3*k, 778+5*k, x1-3*k, 784+5*k, 3)], -.22-.07*k, .2, .012, mat('pile', '#8E99C0', .5))
plaque([R(218, 658, 518, 659.6, .5)], .09, .03, .004, mat('pli', '#3A4266', .6))
# carte du haut : le jour suivant, qui apparaît
def poly(pts, z, ep, m, bev=.02):
    return plaque([[(X(x), Y(y)) for x, y in pts]], z, ep, bev, m)
poly([(236, 458), (500, 458), (514, 540), (222, 540)], -.34, .2, blanc)
chiffre(f'{N-1:02d}', 368, 500, 66, -.128, larg=1.55)
# volet en train de tomber : vu presque sur la tranche
gris = mat('volet_tombe', '#C6CCE0', .4, 0.0, .3)
ombre = mat('volet_dessous', '#8C94B4', .5)
poly([(216, 519), (520, 519), (536, 545), (202, 545)], .10, .22, gris, .03)
poly([(202, 544), (536, 544), (533, 567), (205, 567)], .16, .26, ombre, .05)
poly([(208, 544), (530, 544), (530, 547.5), (208, 547.5)], .43, .02, mat('arete', '#F4F6FF', .3), .004)
# charnières
alu = mat('alu', '#8FA2DA', .2, 1.0)
def cyl(x, y, r, h, z, m, axe='y'):
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=L_(r), depth=L_(h), location=(X(x), Y(y), z))
    o = bpy.context.object; o.data.materials.append(m)
    if axe == 'y': o.rotation_euler.x = math.radians(90)
    bm = o.modifiers.new('b', 'BEVEL'); bm.width = .04; bm.segments = 4
    for p in o.data.polygons: p.use_smooth = True
    o.modifiers.new('w', 'WEIGHTED_NORMAL')
for x in (209, 527):
    cyl(x, 589, 9, 46, .18, alu)
    cyl(x, 566, 11.5, 7, .18, laque); cyl(x, 612, 11.5, 7, .18, laque)

# ---------- reflet au sol ----------
plaque([contour(X(230), Y(866), X(510), Y(862), .02)], -.3, .1, .005, lueur('#3D6CFF', 2.2))

# ---------- caméra, lumières, rendu ----------
cam = bpy.data.cameras.new('c'); cam.lens = 85; cam.sensor_width = 36; cam.sensor_fit = 'HORIZONTAL'
co = bpy.data.objects.new('c', cam); C.objects.link(co); co.location = (0, 0, 10.8*85/36); S.camera = co
def area(loc, e, size, col, cible=(0, -1.5, 0)):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = e; l.size = size; l.color = col
    o = bpy.data.objects.new('a', l); C.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(cible)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
area((-4.5, 3.5, 6.0), 360, 3.5, (.97, .98, 1.0))
area((5.5, 0.0, 4.0), 160, 2.0, (.55, .68, 1.0))
area((-6.0, -4.0, 2.0), 190, 1.2, (.35, .52, 1.0))
area((0.0, -7.0, 2.5), 130, 3.0, (.30, .48, 1.0), (0, -3, 0))
area((0.0, 1.0, 12.0), 150, 8.0, (.92, .94, 1.0))
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.01, .02, .09, 1); bg.inputs[1].default_value = 1.0
S.render.engine = 'CYCLES'; S.cycles.samples = SPP; S.cycles.use_denoising = True
prefs = bpy.context.preferences.addons['cycles'].preferences
try:
    prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices: d.use = True
    S.cycles.device = 'GPU'
except Exception as e: print('CPU', e)
S.render.resolution_x = W; S.render.resolution_y = round(W*1350/1080)
S.view_settings.view_transform = 'Standard'
S.use_nodes = True; T = S.node_tree; T.nodes.clear()
rl = T.nodes.new('CompositorNodeRLayers'); gl = T.nodes.new('CompositorNodeGlare'); gl.glare_type = 'FOG_GLOW'; gl.quality = 'HIGH'
gl.inputs['Threshold'].default_value = 1.15; gl.inputs['Strength'].default_value = .6; gl.inputs['Size'].default_value = .6
out = T.nodes.new('CompositorNodeComposite'); T.links.new(rl.outputs['Image'], gl.inputs['Image']); T.links.new(gl.outputs['Image'], out.inputs['Image'])
S.render.filepath = OUT; S.render.image_settings.file_format = 'PNG'
bpy.ops.render.render(write_still=True)
