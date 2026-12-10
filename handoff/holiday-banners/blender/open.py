import bpy, bmesh, sys, os, math
OUT = sys.argv[sys.argv.index('--')+1]; SAMPLES = int(sys.argv[sys.argv.index('--')+2])
bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT, 'gift.blend'))
sc = bpy.context.scene; sc.cycles.samples = SAMPLES
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences; prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices: d.use = True
    sc.cycles.device = 'GPU'
except Exception as e: print(e)
O = bpy.data.objects
G = bpy.data.materials['GiftGreen']; R = bpy.data.materials['Ribbon']
W = 2.0; H = 1.5; RW = 0.34
# hide lid + bow
for o in O:
    if o.type == 'MESH' and (o.name.startswith(('Lid', 'Torus', 'Sphere', 'Tail'))): o.hide_render = True
for n in ('Body', 'BodyBandX', 'BodyBandY'): bpy.data.objects.remove(O[n])

# open body: cube without its top face, walls thickened inwards; inner shell in warm satin
me = bpy.data.meshes.new('OpenBody'); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
for v in bm.verts: v.co.x *= W; v.co.y *= W; v.co.z = v.co.z * H + H/2
top = [f for f in bm.faces if f.normal.z > 0.9]; bmesh.ops.delete(bm, geom=top, context='FACES'); bm.to_mesh(me); bm.free()
ob = bpy.data.objects.new('OpenBody', me); sc.collection.objects.link(ob)
inner = bpy.data.materials.new('Inner'); inner.use_nodes = True; p = inner.node_tree.nodes['Principled BSDF']
p.inputs['Base Color'].default_value = (0.85, 0.55, 0.22, 1); p.inputs['Roughness'].default_value = 0.35
p.inputs['Emission Color'].default_value = (1.0, 0.7, 0.3, 1); p.inputs['Emission Strength'].default_value = 0.08
ob.data.materials.append(G); ob.data.materials.append(inner)
so = ob.modifiers.new('sol', 'SOLIDIFY'); so.thickness = 0.04; so.offset = -1; so.material_offset = 1; so.material_offset_rim = 1
bv = ob.modifiers.new('bev', 'BEVEL'); bv.width = 0.012; bv.segments = 3; bv.harden_normals = True
bpy.context.view_layer.objects.active = ob; ob.select_set(True); bpy.ops.object.shade_smooth()

# ribbon only on the outside walls now (so it does not cross the open interior), folding over the rim
def plate(dims, loc):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = bpy.context.object; o.scale = dims
    bpy.ops.object.transform_apply(scale=True); m = o.modifiers.new('b', 'BEVEL'); m.width = 0.004; m.segments = 2
    bpy.ops.object.shade_smooth(); o.data.materials.append(R)
t = 0.014; h = H + 0.004
for s in (1, -1):
    plate((t, RW, h), (s*(W/2 + t/2), 0, h/2)); plate((RW, t, h), (0, s*(W/2 + t/2), h/2))
    plate((0.06, RW, 0.012), (s*(W/2 - 0.02), 0, H + 0.006)); plate((RW, 0.06, 0.012), (0, s*(W/2 - 0.02), H + 0.006))

# light inside: glowing floor + warm point light, spills over the rim
bpy.ops.mesh.primitive_plane_add(size=W - 0.15, location=(0, 0, 0.08)); gl = bpy.context.object
em = bpy.data.materials.new('Glow'); em.use_nodes = True; nt = em.node_tree
for n in list(nt.nodes):
    if n.type != 'OUTPUT_MATERIAL': nt.nodes.remove(n)
e = nt.nodes.new('ShaderNodeEmission'); e.inputs['Color'].default_value = (1.0, 0.72, 0.32, 1); e.inputs['Strength'].default_value = 2.2
nt.links.new(e.outputs[0], nt.nodes['Material Output'].inputs['Surface']); gl.data.materials.append(em)
L = bpy.data.lights.new('Inside', 'POINT'); L.energy = 45; L.color = (1.0, 0.75, 0.4); L.shadow_soft_size = 0.5
lo = bpy.data.objects.new('Inside', L); sc.collection.objects.link(lo); lo.location = (0, 0, 0.9)

sc.render.filepath = os.path.join(OUT, 'gift_open.png'); bpy.ops.render.render(write_still=True)
