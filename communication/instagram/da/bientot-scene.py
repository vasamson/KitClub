# Téléphone 3D du post « Bientôt » : blender -b -P bientot-scene.py
import bpy, math, os
from mathutils import Vector
ICI = os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def mat(nom, couleur, metal=0.0, rough=0.4):
    m = bpy.data.materials.new(nom); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*couleur, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    return m

def contour(w, h, r, n=24):
    pts = []
    for cx, cy, a0 in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        for i in range(n+1):
            a = math.radians(a0 + 90*i/n)
            pts.append((cx + r*math.cos(a), cy + r*math.sin(a)))
    return pts

def plaque(nom, w, h, r, ep, y, m, biseau=0.0, uv=False):
    """Rectangle arrondi debout (plan XZ), face avant à y."""
    pts = contour(w, h, r); n = len(pts)
    verts = [(x, y, z) for x, z in pts] + [(x, y+ep, z) for x, z in pts]
    faces = [list(range(n)), list(range(2*n-1, n-1, -1))]
    faces += [[i, i+n, (i+1) % n + n, (i+1) % n] for i in range(n)]
    me = bpy.data.meshes.new(nom); me.from_pydata(verts, [], faces); me.update()
    if uv:
        l = me.uv_layers.new()
        for poly in me.polygons:
            for li in poly.loop_indices:
                v = me.vertices[me.loops[li].vertex_index].co
                l.data[li].uv = ((v.x + w/2)/w, (v.z + h/2)/h)
    o = bpy.data.objects.new(nom, me); sc.collection.objects.link(o); o.data.materials.append(m)
    if biseau:
        b = o.modifiers.new('biseau', 'BEVEL'); b.width = biseau; b.segments = 8; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(50)
        for p in me.polygons: p.use_smooth = True
    return o

titane = mat('titane', (0.42, 0.45, 0.52), 1.0, 0.28)
noir = mat('noir', (0.004, 0.004, 0.006), 0.0, 0.08)

# écran : image en émission (couleurs fidèles)
ecran = bpy.data.materials.new('ecran'); ecran.use_nodes = True
nt = ecran.node_tree; nt.nodes.clear()
tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = bpy.data.images.load(os.path.join(ICI, 'bientot-ecran.png')); tex.extension = 'EXTEND'
em = nt.nodes.new('ShaderNodeEmission'); out = nt.nodes.new('ShaderNodeOutputMaterial')
nt.links.new(tex.outputs['Color'], em.inputs['Color']); nt.links.new(em.outputs[0], out.inputs['Surface'])

W, H = 3.6, 7.5
pieces = [
    plaque('corps', W, H, .58, .40, -.20, titane, .09),
    plaque('verre', W-.09, H-.09, .54, .02, -.215, noir),
    plaque('dalle', W-.26, H-.26, .46, .004, -.222, ecran, uv=True),
    plaque('ile', 1.02, .30, .148, .006, -.232, mat('ile', (0, 0, 0), 0.0, 1.0)),
]
pieces[-1].location.z = H/2 - .42
pieces[-1].data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0
for nom, x, z, long in (('b1', -W/2-.02, 1.55, .72), ('b2', -W/2-.02, .65, .72), ('b3', W/2+.02, 1.1, 1.15), ('b0', -W/2-.02, 2.35, .36)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, 0, z))
    o = bpy.context.object; o.name = nom; o.scale = (.07, .17, long); o.data.materials.append(titane)
    b = o.modifiers.new('biseau', 'BEVEL'); b.width = .06; b.segments = 4
    pieces.append(o)

tel = bpy.data.objects.new('telephone', None); sc.collection.objects.link(tel)
for o in pieces: o.parent = tel
tel.rotation_euler = (math.radians(-4), math.radians(9), math.radians(-19))

cam = bpy.data.cameras.new('cam'); cam.lens = 100
c = bpy.data.objects.new('cam', cam); sc.collection.objects.link(c)
c.location = (0, -26, 0); c.rotation_euler = (math.radians(90), 0, 0); sc.camera = c

def lampe(pos, puissance, taille, couleur=(1, 1, 1)):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = puissance; l.size = taille; l.color = couleur
    o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = pos
    o.rotation_euler = (-Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
lampe((-8, -8, 6), 1100, 5)
lampe((9, -3, 1), 900, 2, (.55, .72, 1))
lampe((3, 6, 7), 1400, 3, (.45, .65, 1))
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True
bg = sc.world.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.12, .18, .4, 1); bg.inputs['Strength'].default_value = .7

sc.render.engine = 'CYCLES'; sc.cycles.samples = 96; sc.cycles.use_denoising = True
sc.render.film_transparent = True
sc.view_settings.view_transform = 'Standard'
sc.render.resolution_x, sc.render.resolution_y = 1400, 2400
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
sc.render.filepath = os.path.join(ICI, 'bientot-tel.png')
bpy.ops.render.render(write_still=True)

# --- Notifications 3D, une image détourée par notification ---
import sys
faces = sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else None
def image(nom, chemin):
    m = bpy.data.materials.new(nom); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(chemin); t.extension = 'EXTEND'
    e = nt.nodes.new('ShaderNodeEmission'); s = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(t.outputs['Color'], e.inputs['Color']); nt.links.new(e.outputs[0], s.inputs['Surface'])
    return m
if faces:
    for o in list(sc.collection.objects):
        if o.type in ('MESH', 'EMPTY'): bpy.data.objects.remove(o)
    tranche = mat('tranche', (0.30, 0.48, 0.95), 0.25, 0.18)
    icone = image('icone', os.path.join(ICI, '../../../Graphisme/03_Icones-application/Arrondies/kitclub-icone-k-bleu-1024px.png'))
    bleu = mat('bleu', (0.02, 0.06, 0.45), 0.3, 0.2)
    sc.render.resolution_x, sc.render.resolution_y = 1500, 700
    cam.lens = 100; c.location = (0, -18, 0)
    poses = [(8, -5, 24), (7, 4, -24), (9, 3, 22), (6, -5, -22), (10, -6, 26)]
    for i, (rx, ry, rz) in enumerate(poses, 1):
        lot = [
            plaque('carte', 5.2, 1.4, .40, .30, -.15, tranche, .07),
            plaque('face', 5.08, 1.28, .34, .004, -.156, image(f'face{i}', f'{faces}/face{i}.png'), uv=True),
            plaque('icone_c', .92, .92, .22, .20, -.34, bleu, .04),
            plaque('icone_f', .90, .90, .21, .004, -.345, icone, uv=True),
        ]
        for o in lot[2:]: o.location.x = -1.83
        g = bpy.data.objects.new('g', None); sc.collection.objects.link(g)
        for o in lot: o.parent = g
        g.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))
        sc.render.filepath = os.path.join(ICI, f'bientot-notif-{i}.png')
        bpy.ops.render.render(write_still=True)
        for o in lot + [g]: bpy.data.objects.remove(o)
