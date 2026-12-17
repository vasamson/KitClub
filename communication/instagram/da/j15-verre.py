# J-15 en verre bleu. Usage : Blender -b -P j15-verre.py -- sortie.png largeur echantillons
import bpy, sys, math, os
from mathutils import Vector
out, W, S = sys.argv[sys.argv.index('--')+1:][:3]; W, S = int(W), int(S)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def lin(h):
    c = [int(h[i:i+2], 16)/255 for i in (1, 3, 5)]
    return [v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in c] + [1]

def mat(nom, base, rough, trans=0, metal=0, emis=None, force=0, ior=1.45, coat=0):
    m = bpy.data.materials.new(nom); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    v = {'Base Color': lin(base), 'Roughness': rough, 'Transmission Weight': trans,
         'Metallic': metal, 'IOR': ior, 'Coat Weight': coat}
    if emis: v['Emission Color'] = lin(emis); v['Emission Strength'] = force
    for k, x in v.items(): b.inputs[k].default_value = x
    return m

def lueur(nom, coul, force):
    m = bpy.data.materials.new(nom); m.use_nodes = True
    n = m.node_tree.nodes; n.remove(n['Principled BSDF'])
    e = n.new('ShaderNodeEmission'); e.inputs[0].default_value = lin(coul); e.inputs[1].default_value = force
    m.node_tree.links.new(e.outputs[0], n['Material Output'].inputs[0])
    return m

# fond : dégradé bleu selon la direction du regard, halo derrière le chiffre
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
nt = w.node_tree; N = nt.nodes; L = nt.links
tc = N.new('ShaderNodeTexCoord')
def ramp(src, stops):
    r = N.new('ShaderNodeValToRGB'); el = r.color_ramp.elements
    while len(el) < len(stops): el.new(.5)
    for e, (p, c) in zip(el, stops): e.position = p; e.color = lin(c)
    L.new(src, r.inputs[0]); return r.outputs[0]
sub = N.new('ShaderNodeVectorMath'); sub.operation = 'DISTANCE'
L.new(tc.outputs['Generated'], sub.inputs[0]); sub.inputs[1].default_value = Vector((.03, .998, .03)).normalized()
fond = ramp(sub.outputs['Value'], [(0, '#2E72F5'), (.10, '#1C4BD6'), (.22, '#0D2585'), (.42, '#050D3A')])
bg = N['Background']; L.new(fond, bg.inputs[0]); bg.inputs[1].default_value = 1

def ramp2(N, L, src, stops):
    r = N.new('ShaderNodeValToRGB'); el = r.color_ramp.elements
    while len(el) < len(stops): el.new(.5)
    for e, (p, c) in zip(el, stops): e.position = p; e.color = lin(c)
    L.new(src, r.inputs[0]); return r.outputs[0]

def courbe(pts, ep, m, nom='c'):
    cu = bpy.data.curves.new(nom, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = ep
    cu.bevel_resolution = 12; cu.resolution_u = 48; cu.use_fill_caps = True
    s = cu.splines.new('BEZIER'); s.bezier_points.add(len(pts)-1)
    for i, (p, co) in enumerate(zip(s.bezier_points, pts)):
        p.co = co; p.handle_left_type = p.handle_right_type = 'AUTO'
        p.radius = .15 if i in (0, len(pts)-1) else 1
    o = bpy.data.objects.new(nom, cu); o.data.materials.append(m); sc.collection.objects.link(o); return o

# grandes courbes derrière
ruban = mat('ruban', '#1F55E0', .16, metal=.85)
courbe([(-9, 10, -2.6), (-.5, 13, -.4), (6.4, 10, 5.6), (8, 9, 12)], 1.5, ruban)
courbe([(-9, 9, -1.2), (-.5, 11.4, 1.3), (5, 9, 6.6), (6.2, 8, 12)], .045, lueur('fil', '#8FC0FF', 4))
courbe([(-9, 14, 6), (-3, 15, 9), (3, 15, 11), (12, 14, 10)], .9, ruban)

# sol brillant
bpy.ops.mesh.primitive_plane_add(size=300, location=(0, 0, 0))
bpy.context.object.data.materials.append(mat('sol', '#030A2E', .17, metal=.2))

# J-15
police = bpy.data.fonts.load(os.path.expanduser('~/Library/Fonts/Montserrat-ExtraBoldItalic.ttf'))
cu = bpy.data.curves.new('t', 'FONT'); cu.body = 'J-15'; cu.font = police; cu.size = 5
cu.align_x = 'CENTER'; cu.extrude = .55; cu.bevel_depth = .085; cu.bevel_resolution = 8
cu.offset = -.085; cu.resolution_u = 32; cu.space_character = 1.04
t = bpy.data.objects.new('t', cu); sc.collection.objects.link(t)
t.rotation_euler = (math.pi/2, 0, 0); bpy.context.view_layer.update()
k = 9.5 / t.dimensions.x; t.scale = (k, k, k); bpy.context.view_layer.update()
bas = min((t.matrix_world @ Vector(c)).z for c in t.bound_box)
t.location = (0, 0, -bas + .06); t.rotation_euler.z = math.radians(-13)

verre = mat('verre', '#8DBBFF', .045, trans=1, ior=1.42, coat=.5)
# liseré lumineux sur les bords rasants
nv = verre.node_tree.nodes; lv = verre.node_tree.links
lw = nv.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .28
mul = nv.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = .9
lv.new(lw.outputs['Facing'], mul.inputs[0])
b = nv['Principled BSDF']; b.inputs['Emission Color'].default_value = lin('#3F8BFF')
ad = nv.new('ShaderNodeMath'); ad.operation = 'ADD'; lv.new(mul.outputs[0], ad.inputs[0])
lv.new(ad.outputs[0], b.inputs['Emission Strength'])
# teinte plus claire en haut, plus profonde en bas
g = nv.new('ShaderNodeNewGeometry'); sx = nv.new('ShaderNodeSeparateXYZ'); lv.new(g.outputs['Position'], sx.inputs[0])
mr = nv.new('ShaderNodeMapRange'); mr.inputs['From Max'].default_value = 3.9; lv.new(sx.outputs['Z'], mr.inputs['Value'])
lv.new(ramp2(nv, lv, mr.outputs[0], [(0, '#2D63F0'), (.55, '#79AEFF'), (1, '#EAF4FF')]), b.inputs['Base Color'])
em = ramp2(nv, lv, mr.outputs[0], [(0, '#1E5BF0'), (.5, '#3E86FF'), (1, '#BBDAFF')])
lv.new(em, b.inputs['Emission Color'])
ad.inputs[1].default_value = .42
cu.materials.append(verre)

# arête claire sur le contour avant
av = cu.copy(); av.extrude = 0; av.bevel_depth = .013; av.fill_mode = 'NONE'; av.materials.clear()
av.offset = -.004; av.materials.append(lueur('arete', '#D6E8FF', 2.4))
for dy in (-.515, .5):
    o = bpy.data.objects.new('a', av); sc.collection.objects.link(o)
    o.rotation_euler = t.rotation_euler; o.scale = t.scale
    a = t.rotation_euler.z
    o.location = t.location + Vector((-math.sin(a)*dy*k, math.cos(a)*dy*k, 0))
    if dy > 0: o.data = av.copy(); o.data.bevel_depth = .006

def lampe(pos, taille, p, coul, cible=(0, 0, 2.5), vis=False):
    l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = taille
    l.energy = p; l.color = lin(coul)[:3]
    o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = pos
    o.rotation_euler = (Vector(cible)-Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = vis
    return o
lampe((-9, -7, 9), (3, 9), 1500, '#FFFFFF')
lampe((10, -2, 4), (1, 9), 1100, '#9CC8FF')
lampe((0, 3.5, 7), (10, 1), 900, '#5C9BFF').visible_glossy = False
lampe((-6, 3, 3), (.6, 7), 500, '#FFFFFF').visible_glossy = False

cam = bpy.data.cameras.new('c'); cam.lens = 70; cam.sensor_fit = 'VERTICAL'; cam.sensor_height = 36
cam.shift_y = -(675-400)/1350; cam.dof.use_dof = True; cam.dof.focus_distance = 25.8; cam.dof.aperture_fstop = .25
co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co)
co.location = (0, -26.25, 3.2); co.rotation_euler = (math.pi/2, 0, 0); sc.camera = co

sc.render.engine = 'CYCLES'
p = bpy.context.preferences.addons['cycles'].preferences
p.compute_device_type = 'METAL'; p.get_devices()
for d in p.devices: d.use = True
c = sc.cycles; c.device = 'GPU'; c.samples = S; c.use_denoising = True
c.max_bounces = 24; c.transmission_bounces = 16
sc.render.resolution_x = W; sc.render.resolution_y = int(W*1.25)
sc.view_settings.view_transform = 'Standard'
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
