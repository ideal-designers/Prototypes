import bpy, math, sys, os
from mathutils import Vector
OUT = os.path.dirname(os.path.abspath(__file__)) if '__file__' in dir() else os.getcwd()
OUT = sys.argv[sys.argv.index('--')+1]
RES = int(sys.argv[sys.argv.index('--')+2]); SAMPLES = int(sys.argv[sys.argv.index('--')+3])

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices: d.use = True
    sc.cycles.device = 'GPU'
except Exception as e: print('GPU fail', e)
sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
sc.render.film_transparent = True
sc.render.resolution_x = RES; sc.render.resolution_y = RES
sc.view_settings.view_transform = 'Standard'

def box(name, dims, loc, bevel=0.03, mat=None, rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = dims
    bpy.ops.object.transform_apply(scale=True)
    m = o.modifiers.new('bev', 'BEVEL'); m.width = bevel; m.segments = 4; m.harden_normals = True
    bpy.ops.object.shade_smooth()
    if mat: o.data.materials.append(mat)
    return o

# ── materials ──
def green_mat():
    m = bpy.data.materials.new('GiftGreen'); m.use_nodes = True
    nt = m.node_tree; n = nt.nodes; l = nt.links
    p = n['Principled BSDF']
    tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (0.5,0.5,0.5)
    img = n.new('ShaderNodeTexImage'); img.image = bpy.data.images.load(os.path.join(OUT,'deer_mask.png'))
    img.image.colorspace_settings.name = 'Non-Color'; img.projection = 'BOX'; img.projection_blend = 0.15; img.interpolation = 'Closest'
    l.new(tc.outputs['Object'], mp.inputs['Vector']); l.new(mp.outputs['Vector'], img.inputs['Vector'])
    mix = n.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    mix.inputs[6].default_value = (0.004, 0.11, 0.035, 1)   # deep glossy green
    mix.inputs[7].default_value = (1.0, 0.72, 0.28, 1)    # gold foil deer
    l.new(img.outputs['Color'], mix.inputs['Factor']); l.new(mix.outputs[2], p.inputs['Base Color'])
    met = n.new('ShaderNodeMapRange'); met.inputs['To Min'].default_value = 0.0; met.inputs['To Max'].default_value = 0.35
    l.new(img.outputs['Color'], met.inputs['Value']); l.new(met.outputs['Result'], p.inputs['Metallic'])
    rg = n.new('ShaderNodeMapRange'); rg.inputs['To Min'].default_value = 0.14; rg.inputs['To Max'].default_value = 0.32
    l.new(img.outputs['Color'], rg.inputs['Value']); l.new(rg.outputs['Result'], p.inputs['Roughness'])
    p.inputs['Coat Weight'].default_value = 1.0; p.inputs['Coat Roughness'].default_value = 0.04
    return m
def red_mat():
    m = bpy.data.materials.new('Ribbon'); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (0.50, 0.004, 0.012, 1); p.inputs['Roughness'].default_value = 0.22
    p.inputs['Sheen Weight'].default_value = 0.15; p.inputs['Sheen Tint'].default_value = (1, 0.5, 0.5, 1)
    p.inputs['Coat Weight'].default_value = 0.5; p.inputs['Coat Roughness'].default_value = 0.08
    p.inputs['Anisotropic'].default_value = 0.4
    return m
G = green_mat(); R = red_mat()

H = 1.5; LH = 0.42; W = 2.0; LW = 2.12; RW = 0.34
body  = box('Body', (W, W, H), (0,0,H/2), 0.035, G)
lidz  = H - 0.12 + LH/2; top = lidz + LH/2
lid   = box('Lid', (LW, LW, LH), (0,0,lidz), 0.05, G)
bb1 = box('BodyBandX', (W+0.025, RW, H-0.1), (0,0,(H-0.1)/2), 0.01, R)
bb2 = box('BodyBandY', (RW, W+0.025, H-0.1), (0,0,(H-0.1)/2), 0.01, R)
lb1 = box('LidBandX', (LW+0.025, RW, LH+0.02), (0,0,lidz+0.005), 0.012, R)
lb2 = box('LidBandY', (RW, LW+0.025, LH+0.02), (0,0,lidz+0.005), 0.012, R)

bow_parts = []
def loop(side):
    bpy.ops.mesh.primitive_torus_add(major_radius=0.50, minor_radius=0.055, major_segments=64, minor_segments=24,
        location=(0.44*side, 0, top+0.30), rotation=(math.radians(90), math.radians(-32*side), 0))
    o = bpy.context.object; o.scale = (1.0, 0.6, 3.4); o.data.materials.append(R); bpy.ops.object.shade_smooth(); return o
bow_parts += [loop(1), loop(-1)]
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.2, location=(0,0,top+0.13), segments=48, ring_count=24)
k = bpy.context.object; k.scale = (1.0, 0.95, 0.8); k.data.materials.append(R); bpy.ops.object.shade_smooth(); bow_parts.append(k)
for s in (1,-1):
    t = box('Tail', (0.75, 0.30, 0.03), (0.34*s, 0.42*s, top+0.02), 0.01, R, rot=(0, 0, math.radians(62)))
    t.rotation_euler = (math.radians(-6*s), math.radians(4*s), math.radians(62)); bow_parts.append(t)
# whole bow turned a bit so both loops read in 3/4 view
piv = bpy.data.objects.new('BowPivot', None); sc.collection.objects.link(piv); piv.location = (0,0,top); bpy.context.view_layer.update()
for o in bow_parts:
    mw = o.matrix_world.copy(); o.parent = piv; o.matrix_parent_inverse = piv.matrix_world.inverted()
piv.rotation_euler = (0,0,math.radians(-18))

# shadow catcher
bpy.ops.mesh.primitive_plane_add(size=20, location=(0,0,0)); floor = bpy.context.object; floor.is_shadow_catcher = True; floor.visible_glossy = False; floor.visible_diffuse = False; floor.visible_transmission = False

# ── lights: studio softboxes for glossy highlights ──
def area(name, loc, size, energy, color=(1,1,1), target=(0,0,1)):
    l = bpy.data.lights.new(name, 'AREA'); l.size = size; l.energy = energy; l.color = color
    o = bpy.data.objects.new(name, l); sc.collection.objects.link(o); o.location = loc
    d = Vector(target) - Vector(loc); o.rotation_euler = d.to_track_quat('-Z','Y').to_euler(); return o
area('Key',  (-3, -3.5, 7.5), 2.2, 560)
area('Strip', (-6, -1.0, 2.2), 0.6, 120, (1,1,1), (0,0,0.8))
area('Fill', (6, -3, 3.5), 1.2, 160, (0.9,0.95,1))
area('Rim',  (2, 5, 4.5), 2.5, 600, (1,0.85,0.7))
area('Top',  (0, 0, 7), 2.0, 160)
w = bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.05,0.09,0.08,1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.3

# camera
cam_d = bpy.data.cameras.new('Cam'); cam_d.lens = 70
cam = bpy.data.objects.new('Cam', cam_d); sc.collection.objects.link(cam); sc.camera = cam
cam.location = (5.4, -7.0, 5.6)
tgt = Vector((0, 0, 1.2)); cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z','Y').to_euler()

def render(name, hide):
    for o in sc.objects: o.hide_render = False; o.visible_camera = True
    for o in hide:
        if o is floor or name == 'gift_body.png': o.hide_render = True
        else: o.visible_camera = False   # still casts shadows / bounce, so shading matches the full render
    sc.render.filepath = os.path.join(OUT, name); bpy.ops.render.render(write_still=True)

lid_group = [lid, lb1, lb2] + bow_parts
body_group = [body, bb1, bb2, floor]
render('gift_full.png', [])
if '--layers' in sys.argv:
    render('gift_body.png', lid_group)
    render('gift_lid.png', body_group)
    # piece of the lid layer must not contain the shadow catcher
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'gift.blend'))
