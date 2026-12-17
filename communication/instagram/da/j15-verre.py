# J-15 en verre bleu. Usage : Blender -b -P j15-verre.py -- sortie.png largeur echantillons
import bpy, bmesh, sys, math, os
from mathutils import Vector, Matrix
out, W, S = sys.argv[sys.argv.index('--')+1:][:3]; W, S = int(W), int(S)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def lin(h):
    c = [int(h[i:i+2], 16)/255 for i in (1, 3, 5)]
    return [v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in c] + [1]
def ramp(nt, src, stops):
    r = nt.nodes.new('ShaderNodeValToRGB'); el = r.color_ramp.elements
    r.color_ramp.interpolation = 'EASE'
    while len(el) < len(stops): el.new(.5)
    for e, (p, c) in zip(el, stops): e.position = p; e.color = lin(c)
    nt.links.new(src, r.inputs[0]); return r.outputs[0]
def op(nt, o, a, b=None):
    n = nt.nodes.new('ShaderNodeMath'); n.operation = o
    for i, v in enumerate((a, b)):
        if v is None: continue
        if isinstance(v, (int, float)): n.inputs[i].default_value = v
        else: nt.links.new(v, n.inputs[i])
    return n.outputs[0]
def mat(nom):
    m = bpy.data.materials.new(nom); m.use_nodes = True
    return m, m.node_tree, m.node_tree.nodes['Principled BSDF']
def regle(b, **k):
    for n, v in k.items(): b.inputs[n.replace('_', ' ')].default_value = v

# fond : dégradé profond + halo
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree
tc = nt.nodes.new('ShaderNodeTexCoord')
d = nt.nodes.new('ShaderNodeVectorMath'); d.operation = 'DISTANCE'
nt.links.new(tc.outputs['Generated'], d.inputs[0]); d.inputs[1].default_value = Vector((.02, 1, .02)).normalized()
nt.links.new(ramp(nt, d.outputs['Value'], [(0, '#2C6CF2'), (.11, '#163FC4'), (.25, '#081B6E'), (.5, '#030A33')]),
             nt.nodes['Background'].inputs[0])

# grandes vagues douces derrière (rubans larges et plats, bord éclairé)
def vague(pts, larg, nom):
    def bez(t):
        a, b, c, e = [Vector(p) for p in pts]; u = 1-t
        return a*u**3 + b*3*u*u*t + c*3*u*t*t + e*t**3
    bm = bmesh.new(); N, M = 120, 24; g = []
    for i in range(N+1):
        t = i/N; p = bez(t); tg = (bez(min(t+.01, 1))-bez(max(t-.01, 0))).normalized()
        cote = tg.cross(Vector((0, 1, 0))).normalized()
        g.append([bm.verts.new(p + cote*(larg*j/M) + Vector((0, 2.2*(1-math.cos(j/M*math.pi/2)), 0))) for j in range(M+1)])
    uv = bm.loops.layers.uv.new()
    for i in range(N):
        for j in range(M):
            f = bm.faces.new((g[i][j], g[i+1][j], g[i+1][j+1], g[i][j+1])); f.smooth = True
            for l, (a, b) in zip(f.loops, ((i, j), (i+1, j), (i+1, j+1), (i, j+1))): l[uv].uv = (a/N, b/M)
    me = bpy.data.meshes.new(nom); bm.to_mesh(me); bm.free()
    m, nt, b = mat(nom)
    sx = nt.nodes.new('ShaderNodeSeparateXYZ'); c = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(c.outputs['UV'], sx.inputs[0])
    col = ramp(nt, sx.outputs['Y'], [(0, '#9DC6FF'), (.025, '#3F7DFF'), (.2, '#1946CE'), (.7, '#071A68'), (1, '#030A33')])
    nt.links.new(col, b.inputs['Emission Color']); regle(b, Emission_Strength=.8, Roughness=.3)
    b.inputs['Base Color'].default_value = lin('#04104A')
    me.materials.append(m); o = bpy.data.objects.new(nom, me); sc.collection.objects.link(o)
vague([(-10, 13, -1), (0, 13, .5), (5.5, 13, 5), (6.5, 13, 16)], 4.5, 'v1')
vague([(-10, 16, 5.5), (-3, 16, 9), (1, 16, 11), (3.5, 16, 18)], 6, 'v2')

vague([(3, 12, -2), (9, 11, 2), (5, 11, 7), (10, 11, 13)], 3.2, 'v3')

# sol miroir sombre
bpy.ops.mesh.primitive_plane_add(size=400)
m, nt, b = mat('sol'); regle(b, Roughness=.055, Metallic=.5); b.inputs['Base Color'].default_value = lin('#0A1F7A')
bpy.context.object.data.materials.append(m)

# J-15 : lettres épaisses aux arêtes rondes, posées de biais
police = bpy.data.fonts.load(os.path.expanduser('~/Library/Fonts/Montserrat-ExtraBoldItalic.ttf'))
cu = bpy.data.curves.new('t', 'FONT'); cu.body = 'J-15'; cu.font = police; cu.size = 5
cu.align_x = 'CENTER'; cu.extrude = .5; cu.bevel_depth = .19; cu.bevel_resolution = 16
cu.offset = -.17; cu.resolution_u = 48; cu.space_character = 1.09
t = bpy.data.objects.new('t', cu); sc.collection.objects.link(t)
t.rotation_euler = (math.pi/2, 0, 0); bpy.context.view_layer.update()
k = 10.4 / t.dimensions.x; t.scale = (k, k, k); bpy.context.view_layer.update()
pts = [t.matrix_world @ Vector(c) for c in t.bound_box]
t.location = (0, 0, -min(p.z for p in pts)); bpy.context.view_layer.update()
pose = Matrix.Rotation(math.radians(-20), 4, 'Z') @ Matrix.Rotation(math.radians(0), 4, 'Y')
t.matrix_world = pose @ t.matrix_world
bpy.context.view_layer.update()
t.location.z -= min((t.matrix_world @ Vector(c)).z for c in t.bound_box) - .1
bpy.context.view_layer.update()
xs = [(t.matrix_world @ Vector(c)) for c in t.bound_box]
u = [p.x*26.25/(26.25+p.y) for p in xs]           # centrage à l'écran
t.location.x -= (min(u)+max(u))/2

m, nt, b = mat('verre')
regle(b, Roughness=.03, Transmission_Weight=1, IOR=1.5, Coat_Weight=1, Coat_Roughness=.02)
g = nt.nodes.new('ShaderNodeNewGeometry'); sx = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(g.outputs['Position'], sx.inputs[0])
h = op(nt, 'MULTIPLY', sx.outputs['Z'], 1/4.6)
nt.links.new(ramp(nt, h, [(0, '#4A80FF'), (1, '#B4D2FF')]), b.inputs['Base Color'])
nt.links.new(ramp(nt, h, [(0, '#1149E8'), (.55, '#2F7BFF'), (1, '#8FC3FF')]), b.inputs['Emission Color'])
lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .5
bord = op(nt, 'POWER', lw.outputs['Facing'], 2.2)          # bords lumineux, centre translucide
nt.links.new(op(nt, 'ADD', op(nt, 'MULTIPLY', bord, 1.0), .2), b.inputs['Emission Strength'])
cu.materials.append(m)

def lampe(pos, taille, p, coul, cible=(0, 0, 2.5), miroir=True):
    l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = taille
    l.energy = p; l.color = lin(coul)[:3]
    o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = pos
    o.rotation_euler = (Vector(cible)-Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False; o.visible_glossy = miroir
lampe((-10, -8, 10), (7, 7), 1700, '#FFFFFF', miroir=False)
lampe((-7, -9, 6), (.5, 10), 350, '#FFFFFF')
lampe((9, -3, 5), (.7, 9), 220, '#8FB8FF')
lampe((0, 4, 8), (12, .7), 800, '#B9D4FF', miroir=False)
lampe((-9, 3, 4), (.6, 8), 700, '#6FA8FF', miroir=False)
lampe((4, 5, 1.5), (6, 1.5), 90, '#2F6BFF', (0, 0, 1.5), False)

cam = bpy.data.cameras.new('c'); cam.lens = 70; cam.sensor_fit = 'VERTICAL'; cam.sensor_height = 36
cam.shift_y = -(675-375)/1350; cam.dof.use_dof = True; cam.dof.focus_distance = 25.6; cam.dof.aperture_fstop = .16
co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co)
co.location = (0, -26.25, 4.9); co.rotation_euler = (math.pi/2, 0, 0); sc.camera = co

sc.render.engine = 'CYCLES'
p = bpy.context.preferences.addons['cycles'].preferences
p.compute_device_type = 'METAL'; p.get_devices()
for dv in p.devices: dv.use = True
c = sc.cycles; c.device = 'GPU'; c.samples = S; c.use_denoising = True
c.max_bounces = 24; c.transmission_bounces = 16
sc.render.resolution_x = W; sc.render.resolution_y = int(W*1.25)
sc.view_settings.view_transform = 'Standard'
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
