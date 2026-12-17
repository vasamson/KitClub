# Post J-15 en 3D, calé au pixel sur l'exemple (repère 736 x 920).
# Blender -b -P j15-scene.py -- sortie.png largeur echantillons Anton.ttf [N]
import bpy, bmesh, math, sys
from mathutils import Vector
A = sys.argv[sys.argv.index('--')+1:]
OUT, W, SPP, FONT = A[0], int(A[1]), int(A[2]), A[3]
N = int(A[4]) if len(A) > 4 else 15
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; C = S.collection
font = bpy.data.fonts.load(FONT)
D = 7.36*85/36
def P(x, y, z=0.0):
    f = (D-z)/D
    return Vector(((x-368)/100*f, (460-y)/100*f, z))

def lin(h):
    f = lambda c: c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4
    return tuple(f(int(h[i:i+2], 16)/255) for i in (1, 3, 5)) + (1,)
def mat(col, rough=.35, metal=0.0, emi=None, es=0.0, coat=0.0):
    m = bpy.data.materials.new('m'); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF'].inputs
    b['Base Color'].default_value = lin(col); b['Roughness'].default_value = rough; b['Metallic'].default_value = metal
    b['Coat Weight'].default_value = coat
    if es: b['Emission Color'].default_value = lin(emi or col); b['Emission Strength'].default_value = es
    return m
def rampe(a, b, stops, rough=.3, metal=0.0, es=1.0, base=None):
    """matière dont la couleur suit un dégradé entre deux points (en px de l'exemple)"""
    m = mat('#000000', rough, metal); nt = m.node_tree; New = nt.nodes.new; Lk = nt.links.new
    bsdf = nt.nodes['Principled BSDF']
    pa, pb = P(*a), P(*b); d = pb-pa; d.z = 0
    g = New('ShaderNodeNewGeometry'); sub = New('ShaderNodeVectorMath'); sub.operation = 'SUBTRACT'; sub.inputs[1].default_value = pa
    dot = New('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; dot.inputs[1].default_value = d/d.length_squared
    ra = New('ShaderNodeValToRGB')
    Lk(g.outputs['Position'], sub.inputs[0]); Lk(sub.outputs[0], dot.inputs[0]); Lk(dot.outputs['Value'], ra.inputs[0])
    E = ra.color_ramp.elements
    E[0].position, E[0].color = stops[0][0], lin(stops[0][1]); E[1].position, E[1].color = stops[-1][0], lin(stops[-1][1])
    for p, c in stops[1:-1]: E.new(p).color = lin(c)
    Lk(ra.outputs[0], bsdf.inputs['Emission Color']); bsdf.inputs['Emission Strength'].default_value = es
    if base: bsdf.inputs['Base Color'].default_value = lin(base)
    else: Lk(ra.outputs[0], bsdf.inputs['Base Color'])
    return m
def objet(me, m, nom='o'):
    o = bpy.data.objects.new(nom, me); C.objects.link(o)
    if m: me.materials.append(m)
    return o
def plaque(boucles, z, ep, bev, m):
    """forme extrudée (contour puis trous), face avant à z + ep"""
    cu = bpy.data.curves.new('p', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    cu.extrude = max(ep/2-bev, .0005); cu.bevel_depth = bev; cu.bevel_resolution = 5; cu.offset = -bev
    for b in boucles:
        sp = cu.splines.new('POLY'); sp.points.add(len(b)-1); sp.use_cyclic_u = True
        for p, (x, y) in zip(sp.points, b):
            q = P(x, y, z+ep); p.co = (q.x, q.y, 0, 1)
    o = objet(cu, m); o.location.z = z+ep/2; return o
def lisse(pts, n=14):
    out = []
    for i in range(len(pts)-1):
        a, b, c, e = (Vector(pts[max(i-1, 0)]), Vector(pts[i]), Vector(pts[i+1]), Vector(pts[min(i+2, len(pts)-1)]))
        for k in range(n):
            t = k/n
            out.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-e)*t*t+(-a+3*b-3*c+e)*t**3))
    out.append(Vector(pts[-1])); return out
def tube(pts, z, r, m, effile=(0, 0), courbe=True):
    q = lisse(pts) if courbe else [Vector(p) for p in pts]
    cu = bpy.data.curves.new('t', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1; cu.bevel_resolution = 5; cu.use_fill_caps = True
    sp = cu.splines.new('POLY'); sp.points.add(len(q)-1); n = len(q)-1
    for i, (p, v) in enumerate(zip(sp.points, q)):
        t = i/n; k = 1.0
        if effile[0] and t < effile[0]: k = max(t/effile[0], .05)
        if effile[1] and t > 1-effile[1]: k = max((1-t)/effile[1], .05)
        w = P(v.x, v.y, z); p.co = (w.x, w.y, w.z, 1); p.radius = r/100*k
    return objet(cu, m)

# ---------- sol ----------
sol = rampe((470, 330), (700, 960), [(0, '#010207'), (.55, '#03061A'), (1, '#0B1647')], rough=.42, es=.8, base='#04060F')
def mate(m, spec): m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = spec
def brosse(m, centre, echelle, force):
    """fines stries circulaires, comme un cadran usiné"""
    nt = m.node_tree; New = nt.nodes.new; Lk = nt.links.new
    g = New('ShaderNodeNewGeometry'); sub = New('ShaderNodeVectorMath'); sub.operation = 'SUBTRACT'; sub.inputs[1].default_value = P(*centre)
    ln = New('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; comb = New('ShaderNodeCombineXYZ')
    no = New('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = echelle; no.inputs['Detail'].default_value = 2
    bu = New('ShaderNodeBump'); bu.inputs['Strength'].default_value = force; bu.inputs['Distance'].default_value = .02
    Lk(g.outputs['Position'], sub.inputs[0]); Lk(sub.outputs[0], ln.inputs[0]); Lk(ln.outputs['Value'], comb.inputs[0])
    Lk(comb.outputs[0], no.inputs['Vector']); Lk(no.outputs['Fac'], bu.inputs['Height'])
    Lk(bu.outputs['Normal'], nt.nodes['Principled BSDF'].inputs['Normal'])
mate(sol, 0.0); brosse(sol, (603, 116), 24, .12)
plaque([[(-100, -100), (836, -100), (836, 1020), (-100, 1020)]], -.12, .1, .002, sol)

# ---------- cadran ----------
anneau = [(300,45),(260,80),(240,120),(227,165),(226,215),(237,265),(260,310),(295,350),(340,388),(390,418),(440,445),(500,462),(550,473),(600,477),(650,478),(700,473),(770,458)]
fond_cadran = rampe((480, 50), (520, 470), [(0, '#010207'), (.5, '#050A22'), (1, '#070D2A')], rough=.28, metal=.35, es=.75, base='#070C22')
mate(fond_cadran, .25); brosse(fond_cadran, (603, 116), 30, .22)
plaque([[(p.x, p.y) for p in lisse(anneau)] + [(800, 440), (800, -80), (420, -80)]], -.03, .045, .006, fond_cadran)
tube(anneau, .03, 3.4, rampe((300, 45), (700, 480), [(0, '#05081A'), (.2, '#1E2C66'), (.45, '#6F8FE6'), (.75, '#2B3F8C'), (1, '#121B45')], rough=.2, metal=.9, es=.55))
tube([(x+2, y-7) for x, y in anneau], .02, .55, mat('#5A72C0', .3, .8, es=.35), (.12, .1))

arcHaut = [(95,100),(98,155),(107,195),(125,250),(145,290),(170,330),(200,365),(250,410),(300,440),(350,470),(400,495),(450,512),(500,527),(550,537),(600,543),(650,545),(695,542)]
tube(arcHaut, .055, 1.55, rampe((95, 100), (695, 545), [(0, '#0B1030'), (.12, '#AFC6FF'), (.3, '#FFFFFF'), (.5, '#5A80EA'), (.75, '#A9C2FF'), (1, '#10183E')], rough=.2, metal=.8, es=1.25), (.12, .1))
arcBas = [(10,705),(60,745),(100,770),(150,798),(200,820),(250,843),(300,857),(350,878),(400,893),(450,905),(500,913),(550,920),(620,932)]
tube(arcBas, .03, 1.5, rampe((10, 705), (620, 932), [(0, '#0B1030'), (.15, '#4C70E0'), (.4, '#9CB8FF'), (.7, '#3350B8'), (1, '#18255F')], rough=.2, metal=.8, es=1.0), (.08, .05))
tube([(150,798),(176,810),(200,820),(228,833),(275,852)], .045, 3.1, mat('#FFFFFF', .2, 0, es=2.6), (.4, .45))

# graduations et points
trait = mat('#8FA6EE', .25, .8, es=.55)
for a, b in (((240,173),(263,169)), ((252,265),(276,257)), ((356,394),(373,377)), ((550,438),(547,462))):
    tube([a, b], .03, 1.3, trait, courbe=False)
for a, b in (((108,733),(91,761)), ((342,839),(331,867)), ((534,881),(529,913)), ((705,890),(710,917))):
    tube([a, b], .03, 1.1, mat('#C3D3FF', .25, .6, es=.8), courbe=False)
def point(x, y, r, m):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r/100); me = bpy.data.meshes.new('d'); bm.to_mesh(me); bm.free()
    objet(me, m).location = P(x, y, .02)
for x, y in [(248,205),(250,225),(255,244),(272,281),(286,303),(304,324),(320,340),(333,358),(391,396),(420,409),(480,432),(512,440),(582,451),(617,454),(652,453)]:
    point(x, y, 2.1, mat('#6F86D0', .35, .6, es=.4))
for x, y in [(248,330),(262,352),(280,372),(300,392),(322,410),(346,428),(372,443),(400,458),(430,470),(462,480),(495,488),(530,493),(566,497),(603,498),(640,498),(676,496)]:
    point(x, y, 1.2, mat('#4A5C98', .4, .5, es=.35))

# ---------- faisceau (lumière ajoutée) ----------
def faisceau():
    ap = Vector((598, 125)); haut = Vector((-40, 545)); bas = Vector((180, 970))
    NS, NT = 80, 150
    verts, cols, faces = [], [], []
    for i in range(NS+1):
        s = i/NS; fin = haut.lerp(bas, s)
        for j in range(NT+1):
            t = j/NT; p = ap.lerp(ap+(fin-ap)*1.7, t)
            z = .12-.075*min(t*4, 1)     # passe sous les chiffres, sous les aiguilles
            verts.append(P(p.x, p.y, .045))
            d = (p-ap).length
            prof = [(0, 1.0), (60, .62), (190, .50), (330, .27), (470, .12), (620, .06), (720, .018), (840, 0), (2000, 0)]
            a = 0
            for (d0, v0), (d1, v1) in zip(prof, prof[1:]):
                if d0 <= d <= d1: a = v0+(v1-v0)*(d-d0)/(d1-d0)
            bord = min(1, s/.02, (1-s)/.02)
            coeur = .72+.45*math.exp(-((s-.42)/.24)**2)
            a *= bord*coeur
            chaud = math.exp(-((d-200)/150)**2)
            base = Vector(lin('#2A50E0')[:3]).lerp(Vector(lin('#5C8CFF')[:3]), chaud)
            cols.append((base.x*a*1.15, base.y*a*1.15, base.z*a*1.15, 1))
    for i in range(NS):
        for j in range(NT):
            k = i*(NT+1)+j
            faces.append((k, k+1, k+NT+2, k+NT+1))
    me = bpy.data.meshes.new('f'); me.from_pydata(verts, [], faces); me.update()
    at = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(cols): at.data[i].color = c
    m = bpy.data.materials.new('f'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); New = nt.nodes.new; Lk = nt.links.new
    att = New('ShaderNodeAttribute'); att.attribute_name = 'c'; em = New('ShaderNodeEmission'); tr = New('ShaderNodeBsdfTransparent')
    add = New('ShaderNodeAddShader'); out = New('ShaderNodeOutputMaterial')
    Lk(att.outputs['Color'], em.inputs[0]); Lk(em.outputs[0], add.inputs[0]); Lk(tr.outputs[0], add.inputs[1]); Lk(add.outputs[0], out.inputs[0])
    o = objet(me, m); o.visible_shadow = False
faisceau()

# ---------- aiguilles ----------
acier = rampe((600, 130), (340, 374), [(0, '#B9CCFF'), (.3, '#FFFFFF'), (.55, '#C4D6FF'), (.8, '#FFFFFF'), (1, '#E6EEFF')], rough=.22, metal=.9, es=.95)
acier2 = rampe((600, 130), (620, 396), [(0, '#8FAAF0'), (.35, '#B4CAFF'), (1, '#FFFFFF')], rough=.22, metal=.9, es=.85)
def rond(x, y, r, n=64): return [(x+r*math.cos(i*2*math.pi/n), y+r*math.sin(i*2*math.pi/n)) for i in range(n)]
def etoile(x, y, r, rot=0): return [(x+(r if i % 2 == 0 else r*.43)*math.cos(-math.pi/2+rot+i*math.pi/5), y+(r if i % 2 == 0 else r*.43)*math.sin(-math.pi/2+rot+i*math.pi/5)) for i in range(10)]
def aig(boucles, m, z=.13, ep=.055): plaque(boucles, z, ep, .007, m)
aig([[(586,126),(509,200),(506.5,205.5),(510.5,208.5),(516,208),(596,134)]], acier)
aig([[(507,204),(475,236),(479.5,240.5),(513,208.5)]], acier, .132, .045)
aig([rond(468,248,11.4), etoile(468,248,7.4)[::-1]], acier, .135, .06)
aig([[(461,254.5),(441,271),(445.5,275.5),(465,258.5)]], acier, .132, .045)
aig([[(439,270),(399,309),(375,332),(339.5,371),(342.5,374),(380,337.5),(408,311.5),(446,276.5)], [(441,273.5),(403,309),(405,311),(443.5,276)]], acier)
aig([[(596,133),(607,133),(612,227),(609.5,231),(604.5,231),(602,227)]], acier2)
aig([[(605.5,230),(610,230),(611.8,257),(608.2,257.5)]], acier2, .132, .045)
aig([rond(610.3,265,9.4), etoile(610.3,265,6,.1)[::-1]], acier2, .135, .06)
aig([[(609,273),(612.6,273),(614,292),(610,292)]], acier2, .132, .045)
aig([[(608,292),(616,291.5),(619,342),(619.6,396),(618,396),(615.3,345),(611,320)], [(612,297),(614.6,297),(616,338),(615,338)]], acier2)
# boule du pivot
bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=96, v_segments=48, radius=.187); me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free()
for p in me.polygons: p.use_smooth = True
o = objet(me, mat('#DCE6FF', .28, .55, '#C9D8FF', .95, 1.0)); o.location = P(603.5, 115.8, .2)

# ---------- les jours, chacun dans le quadrilatère d'une année de l'exemple ----------
def homographie(q):
    (x0, y0), (x1, y1), (x2, y2), (x3, y3) = q
    dx1, dx2, sx = x1-x2, x3-x2, x0-x1+x2-x3
    dy1, dy2, sy = y1-y2, y3-y2, y0-y1+y2-y3
    den = dx1*dy2-dx2*dy1
    g = (sx*dy2-dx2*sy)/den; h = (dx1*sy-sx*dy1)/den
    a, b, c = x1-x0+g*x1, x3-x0+h*x3, x0; d, e, f = y1-y0+g*y1, y3-y0+h*y3, y0
    return lambda u, v: ((a*u+b*v+c)/(g*u+h*v+1), (d*u+e*v+f)/(g*u+h*v+1))
def jour(texte, quad, m, ep, tranche, dec):
    cu = bpy.data.curves.new(texte, 'FONT'); cu.body = texte; cu.font = font; cu.size = 1
    cu.extrude = .03; cu.bevel_depth = .007; cu.bevel_resolution = 3; cu.offset = -.007; cu.resolution_u = 24
    o = bpy.data.objects.new(texte, cu); C.objects.link(o); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    xs = [v.co.x for v in me.vertices]; ys = [v.co.y for v in me.vertices]; zs = [v.co.z for v in me.vertices]
    x0, x1, y0, y1, z0, z1 = min(xs), max(xs), min(ys), max(ys), min(zs), max(zs)
    H = homographie(quad)
    for v in me.vertices:
        x, y = H((v.co.x-x0)/(x1-x0), (y1-v.co.y)/(y1-y0))
        k = (v.co.z-z0)/(z1-z0)
        # la face avant reste à sa place exacte ; l'arrière est décalé pour montrer l'épaisseur
        v.co = P(x+dec*.7*(1-k), y+dec*(1-k), .05+ep*k)
    me.materials.clear(); me.update(); o = objet(me, m, texte); me.materials.append(tranche)
    zmax = max(v.co.z for v in me.vertices)
    for f in me.polygons: f.material_index = 0 if min(me.vertices[i].co.z for i in f.vertices) > zmax-ep*.22 else 1
jour(f'J-{N}',   [(72,532), (241,428), (321,486), (207,627)], rampe((90, 600), (300, 450), [(0, '#8FB2FF'), (.3, '#EEF4FF'), (.6, '#FFFFFF'), (1, '#BFD3FF')], rough=.3, metal=.2, es=.93), .12, mat('#6C8CE8', .2, .9, es=.22), 9)
jour(f'J-{N+1}', [(307,756), (414,558), (495,585), (440,789)], rampe((320, 760), (480, 570), [(0, '#4A6AC8'), (.5, '#8FACF2'), (1, '#6283DA')], rough=.32, metal=.4, es=.75), .1, mat('#24386F', .25, .9, es=.1), 8)
jour(f'J-{N+2}', [(498,786), (531,603), (617,608), (605,799)], rampe((500, 790), (610, 610), [(0, '#243474'), (.5, '#3F57A6'), (1, '#2C3E80')], rough=.35, metal=.35, es=.72), .08, mat('#141F47', .3, .9), 6)
jour(f'J-{N+3}', [(650,790), (656,613), (741,618), (738,806)], rampe((650, 790), (740, 615), [(0, '#131C44'), (.5, '#1E2B5E'), (1, '#0F1636')], rough=.4, metal=.2, es=.7), .06, mat('#0A1029', .4, .8), 4)

# ---------- caméra, lumières, rendu ----------
cam = bpy.data.cameras.new('c'); cam.lens = 85; cam.sensor_width = 36; cam.sensor_fit = 'HORIZONTAL'
co = bpy.data.objects.new('c', cam); C.objects.link(co); co.location = (0, 0, D); S.camera = co
def area(x, y, z, e, size, col, vers):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = e; l.size = size; l.color = col
    o = bpy.data.objects.new('a', l); C.objects.link(o); o.location = P(x, y)+Vector((0, 0, z))
    o.rotation_euler = (P(*vers)-o.location).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
area(-60, 330, 1.5, 34, 1.0, (.85, .9, 1.0), (368, 460))
area(780, 420, 1.1, 14, .7, (.45, .62, 1.0), (450, 450))
area(250, 560, 1.0, 14, .9, (.35, .55, 1.0), (200, 540))
area(420, 960, 1.6, 30, 2.0, (.3, .48, 1.0), (450, 700))
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.008, .014, .05, 1); bg.inputs[1].default_value = 1.0
S.render.engine = 'CYCLES'; S.cycles.samples = SPP; S.cycles.use_denoising = True; S.cycles.transparent_max_bounces = 16
prefs = bpy.context.preferences.addons['cycles'].preferences
try:
    prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices: d.use = True
    S.cycles.device = 'GPU'
except Exception as e: print('CPU', e)
S.render.resolution_x = W; S.render.resolution_y = round(W*920/736)
S.view_settings.view_transform = 'Standard'
S.use_nodes = True; T = S.node_tree; T.nodes.clear()
rl = T.nodes.new('CompositorNodeRLayers'); prec = rl.outputs['Image']
for seuil, force, taille in ((.95, .3, .35), (1.6, .45, .65)):
    gl = T.nodes.new('CompositorNodeGlare'); gl.glare_type = 'FOG_GLOW'; gl.quality = 'HIGH'
    gl.inputs['Threshold'].default_value = seuil; gl.inputs['Strength'].default_value = force; gl.inputs['Size'].default_value = taille
    T.links.new(prec, gl.inputs['Image']); prec = gl.outputs['Image']
out = T.nodes.new('CompositorNodeComposite'); T.links.new(prec, out.inputs['Image'])
S.render.filepath = OUT; S.render.image_settings.file_format = 'PNG'
bpy.ops.render.render(write_still=True)
