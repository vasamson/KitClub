# J-15 en lettres blanches mates, studio bleu KitClub. Usage : Blender -b -P j15-studio.py -- sortie.png largeur echantillons
import bpy, bmesh, sys, math, os
from mathutils import Vector
out, W, S = sys.argv[sys.argv.index('--')+1:][:3]; W, S = int(W), int(S)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def lin(h):
    c = [int(h[i:i+2], 16)/255 for i in (1, 3, 5)]
    return [v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in c] + [1]
def peinture(nom, coul, rough, grain):
    m = bpy.data.materials.new(nom); m.use_nodes = True; nt = m.node_tree
    b = nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = lin(coul)
    b.inputs['Roughness'].default_value = rough
    # léger grain de matière, comme une vraie surface peinte
    tc = nt.nodes.new('ShaderNodeNewGeometry'); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 28
    bu = nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = grain; bu.inputs['Distance'].default_value = .05
    nt.links.new(tc.outputs['Position'], n.inputs['Vector']); nt.links.new(n.outputs['Fac'], bu.inputs['Height'])
    nt.links.new(bu.outputs['Normal'], b.inputs['Normal'])
    return m

# fond de studio : le sol remonte en courbe vers le mur, sans couture
profil = [(-60, 0), (6, 0)] + [(6+9*math.sin(a), 9*(1-math.cos(a))) for a in [i/32*math.pi/2 for i in range(1, 33)]] + [(15, 60)]
bm = bmesh.new()
g = [[bm.verts.new((x, y, z)) for x in (-60, 60)] for y, z in profil]
for i in range(len(g)-1):
    bm.faces.new((g[i][0], g[i][1], g[i+1][1], g[i+1][0])).smooth = True
me = bpy.data.meshes.new('fond'); bm.to_mesh(me); bm.free()
me.materials.append(peinture('bleu', '#0C3AB8', .7, .12))
me.materials[0].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .12
sc.collection.objects.link(bpy.data.objects.new('fond', me))

police = bpy.data.fonts.load(os.path.expanduser('~/Library/Fonts/Montserrat-ExtraBoldItalic.ttf'))
cu = bpy.data.curves.new('t', 'FONT'); cu.body = 'J-15'; cu.font = police; cu.size = 5
cu.align_x = 'CENTER'; cu.extrude = .55; cu.bevel_depth = .06; cu.bevel_resolution = 6
cu.offset = -.05; cu.resolution_u = 48; cu.space_character = 1.05
cu.materials.append(peinture('blanc', '#FFFDF6', .48, .1))
t = bpy.data.objects.new('t', cu); sc.collection.objects.link(t)
t.rotation_euler = (math.pi/2, 0, 0); bpy.context.view_layer.update()
k = 9.5 / t.dimensions.x; t.scale = (k, k, k); bpy.context.view_layer.update()
t.location.z = -min((t.matrix_world @ Vector(c)).z for c in t.bound_box)
t.rotation_euler.z = math.radians(-14); bpy.context.view_layer.update()
u = [p.x*26.25/(26.25+p.y) for p in [t.matrix_world @ Vector(c) for c in t.bound_box]]
t.location.x -= (min(u)+max(u))/2

w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
fd = w.node_tree.nodes['Background']; fd.inputs[0].default_value = lin('#D5D8E4'); fd.inputs[1].default_value = .5
def lampe(pos, taille, p, coul, cible):
    l = bpy.data.lights.new('l', 'AREA'); l.shape = 'DISK'; l.size = taille; l.energy = p; l.color = lin(coul)[:3]
    o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = pos
    o.rotation_euler = (Vector(cible)-Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
lampe((-12, -9, 16), 5, 5200, '#FFEBCF', (0, 0, 1))     # lumière principale, ombre vers la droite
lampe((13, -12, 6), 10, 1100, '#FFF4E4', (0, 0, 2))      # débouchage
lampe((3, 5, 15), 7, 1400, '#FFFFFF', (0, 13, 4))       # halo sur le mur

cam = bpy.data.cameras.new('c'); cam.lens = 70; cam.sensor_fit = 'VERTICAL'; cam.sensor_height = 36
cam.shift_y = -(675-290)/1350; cam.dof.use_dof = True; cam.dof.focus_distance = 26; cam.dof.aperture_fstop = .2
co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co)
co.location = (0, -26.25, 5.6); co.rotation_euler = (math.pi/2, 0, 0); sc.camera = co

sc.render.engine = 'CYCLES'
p = bpy.context.preferences.addons['cycles'].preferences
p.compute_device_type = 'METAL'; p.get_devices()
for d in p.devices: d.use = True
c = sc.cycles; c.device = 'GPU'; c.samples = S; c.use_denoising = True
sc.render.resolution_x = W; sc.render.resolution_y = int(W*1.25)
sc.view_settings.view_transform = 'Standard'
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
