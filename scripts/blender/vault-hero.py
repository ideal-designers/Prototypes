"""
Vault Hero: procedural Blender scene for the /vault-hero prototype.
All models are built here from code (no third-party assets).

  Blender -b -P scripts/blender/vault-hero.py -- <mode> <outdir> [--scale 50] [--samples 64] [--frame N] [--only 12,13]

Modes
  still   combined frames (safe + branch + bird), --frames 0,43 = door frames
  door    door frames 0..43 (opening); the opening is a holdout, so it stays transparent
  bird    96 looping frames of the bird inside the safe, cropped to the opening
"""
import bpy, sys, os, math
import numpy as np
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:]
MODE, OUT = argv[0], os.path.abspath(argv[1])
def opt(name, default):
    return type(default)(argv[argv.index(name) + 1]) if name in argv else default
SCALE, SAMPLES, FRAME = opt('--scale', 100), opt('--samples', 64), opt('--frame', 0)
DOOR_FRAMES, BIRD_FRAMES = 44, 96
rng = np.random.default_rng(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
col = scene.collection

# ── noise ────────────────────────────────────────────────────────────────────
_perm = rng.permutation(256); _perm = np.concatenate([_perm, _perm, _perm])
_grad = rng.normal(size=(256, 3)); _grad /= np.linalg.norm(_grad, axis=1)[:, None]
def perlin(p):
    i = np.floor(p).astype(int); f = p - i; i &= 255
    u = f * f * f * (f * (f * 6 - 15) + 10)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                g = _grad[_perm[_perm[_perm[(i[:, 0] + dx) & 255] + ((i[:, 1] + dy) & 255)] + ((i[:, 2] + dz) & 255)]]
                d = f - np.array([dx, dy, dz])
                w = np.abs(1 - dx - u[:, 0]) * np.abs(1 - dy - u[:, 1]) * np.abs(1 - dz - u[:, 2])
                out = out + w * (g * d).sum(1)
    return out * 1.6
def fbm(p, o=4):
    s, a = 0, 1.0
    for _ in range(o):
        s = s + a * perlin(p); p = p * 2.03 + 11.3; a *= .5
    return s
def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

# ── materials ────────────────────────────────────────────────────────────────
def lin(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def rgba(h): return (*lin(h), 1)

def mat(name, color='#808080', rough=.5, metal=0., coat=0., sheen=0., attr=None, bump=None, rough_noise=None, sss=0.):
    m = bpy.data.materials.new(name)
    try: m.use_nodes = True
    except Exception: pass
    nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = rgba(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = .06
    b.inputs['Sheen Weight'].default_value = sheen
    b.inputs['Subsurface Weight'].default_value = sss
    b.inputs['Subsurface Scale'].default_value = .05
    if attr:
        a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = attr
        nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    if bump or rough_noise:
        tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping')
        nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Detail'].default_value = 6
        scale, strength, stretch = bump or rough_noise
        n.inputs['Scale'].default_value = scale; mp.inputs['Scale'].default_value = stretch
        nt.links.new(mp.outputs['Vector'], n.inputs['Vector'])
        if bump:
            bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = strength
            bp.inputs['Distance'].default_value = .01
            nt.links.new(n.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
        r = nt.nodes.new('ShaderNodeMapRange')
        r.inputs['To Min'].default_value = max(rough - .12, .02); r.inputs['To Max'].default_value = rough + .16
        nt.links.new(n.outputs[0], r.inputs['Value']); nt.links.new(r.outputs[0], b.inputs['Roughness'])
    return m

M = dict(
    shell=mat('shell', '#B9BDBF', .27, 1, bump=(7, .10, (1, 1, 14))),
    trim=mat('trim', '#D7DADB', .13, 1),
    chrome=mat('chrome', '#F0F2F2', .05, 1),
    lacquer=mat('lacquer', '#0F9766', .30, coat=.7),
    lacquer2=mat('lacquer2', '#075C3C', .3, coat=.8),
    ink=mat('ink', '#EFFFF6', .5),
    rubber=mat('rubber', '#0C0F0E', .55),
    tray=mat('tray', '#C9CFCC', .36, coat=.3),
    inner=mat('inner', '#030706', .6, bump=(30, .1, (1, 1, 1))),
    bark=mat('bark', attr='tint', rough=.85, bump=(16, .55, (1, 1, 1))),
    moss=mat('moss', attr='tint', rough=.8, sheen=.3),
    mossbase=mat('mossbase', '#2C4216', .95),
    petal=mat('petal', '#FBFBF4', .5, sss=.3),
    pollen=mat('pollen', '#F2BE2C', .7),
    stem=mat('stem', '#8E9C55', .6, sss=.2),
    feather=mat('feather', attr='tint', rough=.5, sheen=.25),
    skin=mat('skin', attr='tint', rough=.8),
    suit=mat('suit', attr='tint', rough=.72, sheen=.35, bump=(160, .35, (1, 1, 1))),
    satin=mat('satin', '#12B77A', .3, sheen=.6),
    beak=mat('beak', '#1B1D1F', .24, coat=.5),
    claw=mat('claw', '#2A2B2B', .42, coat=.2),
    eye=mat('eye', '#060403', .03, coat=1),
    iris=mat('iris', '#7A3E12', .2, coat=1),
    button=mat('button', '#0C5F43', .25, coat=1),
)

# ── mesh helpers ─────────────────────────────────────────────────────────────
def link(o, parent=None):
    col.objects.link(o)
    if parent: o.parent = parent
    return o
def empty(name, loc=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None); o.location = loc; return link(o, parent)
def mesh(name, v, f, m, parent=None, tint=None, angle=40):
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(v).tolist(), [], [list(map(int, q)) for q in f]); me.update()
    me.materials.append(M[m]); me.shade_smooth()
    if angle: me.set_sharp_from_angle(angle=math.radians(angle))
    if tint is not None:
        a = me.color_attributes.new('tint', 'FLOAT_COLOR', 'POINT')
        a.data.foreach_set('color', np.c_[tint, np.ones(len(tint))].astype(np.float32).ravel())
    return link(bpy.data.objects.new(name, me), parent)
def grid_faces(nu, nv, wrap=True):
    i = np.arange(nu - 1)[:, None]; j = np.arange(nv if wrap else nv - 1)[None]; k = (j + 1) % nv
    return np.stack([i * nv + j, i * nv + k, (i + 1) * nv + k, (i + 1) * nv + j], -1).reshape(-1, 4)

def rrect(w, h, r, n=24):
    r = min(r, w, h); pts = []
    for cx, cz, a0 in ((w - r, h - r, 0), (-w + r, h - r, 90), (-w + r, -h + r, 180), (w - r, -h + r, 270)):
        for t in np.linspace(0, 90, n):
            a = math.radians(a0 + t); pts.append((cx + r * math.cos(a), cz + r * math.sin(a)))
    return np.array(pts)
def loft(name, rings, m, parent=None, cap0=True, cap1=True, off=(0, 0, 0), angle=40):
    """rings: (half width, half height, corner radius, y)"""
    v, nv = [], None
    for w, h, r, y in rings:
        p = rrect(w, h, r); nv = len(p)
        v.append(np.c_[p[:, 0], np.full(nv, y), p[:, 1]])
    f = grid_faces(len(rings), nv).tolist(); n = len(rings)
    if cap0: f.append(list(range(nv))[::-1])
    if cap1: f.append([(n - 1) * nv + i for i in range(nv)])
    return mesh(name, np.concatenate(v) + np.array(off), f, m, parent, angle=angle)
def bevel(w, h, r, y0, y1, b, k=5):
    """Rounded-over edge from the side (y0) to the front plane (y1); y1 < y0 is towards the camera."""
    s = -1 if y1 < y0 else 1
    out = [(w, h, r, y0)]
    for t in np.linspace(0, math.pi / 2, k):
        d = b * (1 - math.cos(t)); out.append((w - d, h - d, max(r - d, .01), y1 - s * b + s * b * math.sin(t)))
    return out
def tube(name, pts, rad, m, parent=None, n=16, closed=False):
    pts = np.asarray(pts, float); rad = np.broadcast_to(rad, len(pts))
    t = unit(np.roll(pts, -1, 0) - np.roll(pts, 1, 0) if closed else np.gradient(pts, axis=0))
    ref = np.array([0, 0, 1.]) if abs(t[0][2]) < .9 else np.array([1., 0, 0])
    v = []
    for p, tt, r in zip(pts, t, rad):
        a = unit(ref - tt * (ref @ tt)); ref = a; b = np.cross(tt, a)
        th = np.linspace(0, 2 * math.pi, n, endpoint=False)[:, None]
        v.append(p + r * (np.cos(th) * a + np.sin(th) * b))
    f = grid_faces(len(pts), n).tolist()
    if closed: f += [[(len(pts) - 1) * n + j, (len(pts) - 1) * n + (j + 1) % n, (j + 1) % n, j] for j in range(n)]
    else: f += [list(range(n))[::-1], [(len(pts) - 1) * n + j for j in range(n)]]
    return mesh(name, np.concatenate(v), f, m, parent)
def ball(name, loc, rad, m, parent=None, nu=48, nv=64, fn=None):
    """Ellipsoid; fn(unit dirs, points) -> (points, tint) allows sculpting and painting."""
    th = np.linspace(0.001, math.pi - .001, nu)[:, None]; ph = np.linspace(0, 2 * math.pi, nv, endpoint=False)[None]
    d = np.stack([np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph), np.cos(th) * np.ones_like(ph)], -1).reshape(-1, 3)
    v = d * np.array(rad); tint = None
    if fn: v, tint = fn(d, v)
    o = mesh(name, v, grid_faces(nu, nv)[:, ::-1], m, parent, tint, angle=0); o.location = loc
    return o
def disc(name, loc, r, h, m, parent=None, axis='Y', b=.01):
    rings = [(r - b, r - b, r - b, h / 2), (r, r, r, h / 2 - b), (r, r, r, -h / 2 + b), (r - b, r - b, r - b, -h / 2)]
    o = loft(name, rings, m, parent); o.location = loc
    if axis == 'Z': o.rotation_euler.x = math.pi / 2
    if axis == 'X': o.rotation_euler.z = math.pi / 2
    return o
def text(name, body, loc, size, m, parent=None):
    c = bpy.data.curves.new(name, 'FONT'); c.body = body; c.size = size; c.extrude = .0015; c.space_line = .92
    c.font = bpy.data.fonts.load('/System/Library/Fonts/Supplemental/Arial Bold.ttf', check_existing=True)
    c.materials.append(M[m]); o = bpy.data.objects.new(name, c); o.location = loc; o.rotation_euler.x = math.pi / 2
    return link(o, parent)
def hair(name, root, direc, length, rad, tint, m, parent=None, bend=None, k=5, taper=1.):
    n = len(root); t = np.linspace(0, 1, k)[None, :, None]
    p = root[:, None] + direc[:, None] * length[:, None, None] * t
    if bend is not None: p = p + bend[:, None] * (length[:, None, None] * t ** 2)
    c = bpy.data.hair_curves.new(name); c.add_curves([k] * n)
    c.attributes['position'].data.foreach_set('vector', p.astype(np.float32).ravel())
    ra = c.attributes.get('radius') or c.attributes.new('radius', 'FLOAT', 'POINT')
    prof = (1 - np.linspace(0, 1, k) ** 2 * taper)
    ra.data.foreach_set('value', (np.broadcast_to(rad, n)[:, None] * prof[None]).astype(np.float32).ravel())
    a = c.attributes.new('tint', 'FLOAT_COLOR', 'CURVE')
    a.data.foreach_set('color', np.c_[tint, np.ones(n)].astype(np.float32).ravel())
    c.materials.append(M[m]); return link(bpy.data.objects.new(name, c), parent)

# ── branch ───────────────────────────────────────────────────────────────────
ctrl = np.array([(-5.4, .1, -4.6), (-3.9, 0, -3.15), (-2.5, .02, -2.18), (-1.1, .08, -1.72), (.6, .12, -1.54), (1.75, .15, -1.24),
                 (2.5, .2, -.45), (2.9, .3, .55), (3.6, .38, 1.35), (4.8, .4, 1.8), (6.4, .4, 2.0)])
def catmull(P, n):
    P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for i in range(1, len(P) - 2):
        t = np.linspace(0, 1, n, endpoint=False)[:, None]; a, b, c, d = P[i - 1:i + 3]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.vstack(out)
def branch():
    c = catmull(ctrl, 400); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]
    nu, nv = 1700, 720
    S = np.linspace(0, s[-1], nu); C = np.stack([np.interp(S, s, c[:, i]) for i in range(3)], 1)
    T = unit(np.gradient(C, axis=0)); Y = np.array([0, 1., 0]); A = unit(Y - T * (T @ Y)[:, None]); B = np.cross(T, A)
    th = np.linspace(0, 2 * math.pi, nv, endpoint=False)
    SS, TH = np.meshgrid(S, th, indexing='ij'); ss, tt = SS.ravel(), TH.ravel()
    tw = tt + .22 * ss + .35 * np.sin(ss * .9)                     # the grain spirals around the limb
    cx, cy = np.cos(tw), np.sin(tw)
    q = np.c_[cx * 1.5, cy * 1.5, ss * .42]
    warp = fbm(q * 1.1, 3)
    big = fbm(np.c_[np.cos(tt) * .8, np.sin(tt) * .8, ss * .55] + 5, 3)
    def ridge(f, l, o=0.): return 1 - np.abs(perlin(np.c_[cx * f + warp * .9, cy * f + warp * .6, ss * l + o])) * 2.1
    r1, r2, r3 = ridge(2.6, .5), ridge(6., 1.0, 9), ridge(14., 2.4, 21)
    fine = perlin(np.c_[cx * 34 + warp * 3, cy * 34, ss * 5.])
    crack = smooth(.86, 1., 1 - np.abs(perlin(np.c_[cx * 3.6 + warp * 1.3, cy * 3.6, ss * .8 + 40])) * 2)
    h = .13 * big + .085 * r1 + .05 * r2 + .022 * r3 + .010 * fine - .085 * crack
    base = .60 + .05 * np.sin(ss * 1.3 + 1) - .012 * np.maximum(ss - 7, 0)
    R = base - .10 + h
    P = np.repeat(C, nv, 0) + R[:, None] * (np.cos(tt)[:, None] * np.repeat(A, nv, 0) + np.sin(tt)[:, None] * np.repeat(B, nv, 0) * .94)
    k = smooth(-.03, .17, .085 * r1 + .05 * r2 + .03 * r3 + .02 * fine - .1 * crack)[:, None]
    tone = smooth(-.6, .6, fbm(q * 2.2 + 30, 3))[:, None]
    dark, mid, lite, grey = lin('#24140D'), lin('#5E3A27'), lin('#A97B5E'), lin('#927D6C')
    tint = np.where(k < .5, dark + (mid - dark) * k * 2, mid + ((lite * (1 - tone) + grey * tone) - mid) * (k - .5) * 2)
    mesh('branch', P, grid_faces(nu, nv), 'bark', tint=tint, angle=0)
    return P
BRANCH = branch()
def top_z(x, y):
    d = np.hypot(BRANCH[:, 0] - x, BRANCH[:, 1] - y); return BRANCH[d < max(.06, d.min() + .03)][:, 2].max()

def moss(name, cx, cy, rx, ry, rz, n, lift=0.):
    z0 = np.array([top_z(cx + dx * rx, cy) for dx in (-.7, 0, .7)]); slope = (z0[2] - z0[0]) / (1.4 * rx)
    c = np.array([cx, cy, z0[1] - .05 + lift]); basis = np.array([1, 0, slope])
    d = unit(rng.normal(size=(n, 3))); d[:, 2] = np.abs(d[:, 2]) - .25
    def surf(d):
        bump = 1 + .30 * fbm(d * 2.4 + cx * 3, 3)[:, None]
        p = d * np.array([rx, ry, rz]) * bump; p[:, 2] += p[:, 0] * slope; return p
    ball(name + 'b', c, (1, 1, 1), 'mossbase', fn=lambda dd, v: (surf(dd) * .97, None))
    p = surf(d); nn = unit(d / np.array([rx, ry, rz]))
    clump = fbm(p * 14, 3); g = np.clip(.5 + clump * .6 + rng.normal(size=n) * .16, 0, 1)[:, None]
    tint = lin('#33520F') + (lin('#9DBB34') - lin('#33520F')) * g ** 1.5
    dirs = unit(nn + rng.normal(size=(n, 3)) * .55 + np.array([0, 0, .25]))
    hair(name, c + p, dirs, rng.uniform(.02, .05, n) * (1 + .7 * clump), .0028, tint, 'moss', bend=rng.normal(size=(n, 3)) * .3, k=4)
    return c, surf, slope
def flower(x, y, z, h, lean, r=.13, tilt=(-.5, 0)):
    t = np.linspace(0, 1, 14)[:, None]
    pts = np.array([x, y, z]) + np.c_[lean * t ** 1.6 + .03 * np.sin(t * 5), -.05 * t, h * t]
    tube('stem', pts, np.linspace(.013, .009, 14), 'stem', n=10)
    e = empty('flower', pts[-1]); e.rotation_mode = 'ZYX'; e.rotation_euler = (tilt[0] * -1 + .5, tilt[1], rng.uniform(0, 6))
    for ring, (np_, rr, up) in enumerate(((8, r, .22), (6, r * .72, .5))):
        for i in range(np_):
            u = np.linspace(0, 1, 9)[:, None]; w = np.linspace(-1, 1, 7)[None]
            wid = .30 * rr * np.sin(np.clip(u, .04, .97) * math.pi) ** .6 * (0.65 + .5 * u)
            X = u * rr; Y = w * wid; Z = up * rr * u ** 1.3 + .10 * rr * w ** 2 - .16 * rr * u ** 3
            v = np.stack([X * np.ones_like(w), Y, Z * np.ones_like(w)], -1).reshape(-1, 3)
            o = mesh('petal', v, grid_faces(9, 7, False), 'petal', e, angle=0)
            o.rotation_euler.z = 2 * math.pi * (i + .5 * ring + rng.uniform(-.08, .08)) / np_
            o.modifiers.new('s', 'SOLIDIFY').thickness = .003
    ball('pollen', (0, 0, .022), (.026, .026, .02), 'pollen', e, 16, 20)

for a in (('m1', -1.42, -.22, .42, .30, .17, 60000), ('m2', -.82, -.42, .34, .22, .15, 45000), ('m3', -1.95, -.18, .24, .2, .10, 25000),
          ('m4', 1.42, -.22, .40, .28, .20, 60000), ('m5', 1.72, -.42, .22, .2, .16, 30000), ('m6', .35, -.5, .22, .12, .07, 18000)):
    moss(*a)
for x, y, h, lean, r, tilt in ((-1.55, -.25, .42, -.14, .19, (-.6, -.2)), (-1.28, -.2, .55, .05, .21, (-.45, .1)), (-1.08, -.5, .16, .02, .16, (-1.0, .1)),
                               (1.36, -.2, .42, -.06, .18, (-.5, -.2)), (1.58, -.18, .50, .06, .20, (-.5, .2)), (1.74, -.5, .15, .02, .16, (-1.0, .15))):
    flower(x, y, top_z(x, y) + .08, h, lean, r, tilt)

# ── safe ─────────────────────────────────────────────────────────────────────
safe = empty('safe', (0, .12, -.06)); safe.rotation_euler.z = math.radians(17)
FY = -.72                                   # front plane
W, H, R = 1.0, .93, .25                     # outer shell
OW, OH, OR = .83, .76, .17                  # opening
back = [(w, h, r, -y) for w, h, r, y in bevel(W, H, R, -.5, -.78, .10)][::-1]
loft('shell', back + bevel(W, H, R, FY + .2, FY, .05)[1:] + [(OW + .05, OH + .05, OR + .05, FY), (OW + .035, OH + .035, OR + .035, FY + .012),
     (OW + .03, OH + .03, OR + .03, FY + .06), (OW, OH, OR, FY + .06), (OW, OH, OR, FY + .10)], 'shell', safe, True, False)
loft('seal', [(OW + .032, OH + .032, OR + .03, FY + .058), (OW + .012, OH + .012, OR + .01, FY + .04), (OW - .002, OH - .002, OR, FY + .058)], 'rubber', safe, False, False)
for i in range(4):                          # feet
    disc('foot', ((-1, 1)[i % 2] * .72, (-.45, .5)[i // 2], -H - .02), .1, .08, 'rubber', safe, 'Z')
interior = loft('interior', [(OW, OH, OR, FY + .08), (OW, OH, OR, .55), (OW - .06, OH - .06, OR - .05, .62)], 'inner', safe, False, True)
for z in (-.735,):
    loft('sill', bevel(OW - .02, .022, .02, FY + .2, FY + .085, .015), 'trim', safe, off=(0, 0, z))

# door: origin on the hinge line
HX, HY = -(OW + .075), FY - .075
hinge = empty('hinge', (HX, HY, 0), safe)
door = empty('door', (-HX, -HY, 0), hinge)
DW, DH, DR = OW + .015, OH + .015, .19
loft('slab', bevel(DW, DH, DR, FY + .02, FY - .10, .045, 7) + [(DW - .085, DH - .085, DR - .07, FY - .10), (DW - .10, DH - .10, DR - .08, FY - .088),
     (DW - .115, DH - .115, DR - .09, FY - .088), (DW - .13, DH - .13, DR - .10, FY - .102)], 'lacquer', door, False)
loft('band', bevel(DW + .006, DH + .006, DR, FY + .012, FY - .012, .006), 'trim', door, False, False)
# inside of the door: rim, seal and a recessed tray with a shelf
yb = FY + .02
loft('back', [(DW - .01, DH - .01, DR, yb), (DW - .03, DH - .03, DR - .02, yb + .02), (DW - .07, DH - .07, DR - .05, yb + .02)], 'trim', door, False, False)
loft('gasket', [(DW - .07, DH - .07, DR - .05, yb + .018), (DW - .085, DH - .085, DR - .06, yb + .045), (DW - .12, DH - .12, DR - .08, yb + .045), (DW - .13, DH - .13, DR - .08, yb + .02)], 'rubber', door, False, False)
loft('tray', [(DW - .125, DH - .125, DR - .08, yb + .01), (DW - .14, DH - .14, DR - .09, yb + .07), (DW - .19, DH - .19, .09, yb + .075),
     (DW - .205, DH - .205, .08, yb + .06), (DW - .225, DH - .225, .07, yb - .045), (DW - .25, DH - .25, .05, yb - .055)], 'tray', door, False, True)
loft('shelf', [(DW - .225, .018, .015, yb - .05), (DW - .225, .018, .015, yb + .045), (DW - .235, .010, .008, yb + .055)], 'tray', door, off=(0, 0, -.08))
loft('lip', [(DW - .225, .06, .015, yb + .03), (DW - .225, .06, .015, yb + .042)], 'tray', door, off=(0, 0, -.03))
for sx in (-1, 1):
    for z in np.linspace(-.5, .5, 5):
        o = ball('rivet', (sx * (DW - .165), yb + .073, z), (.014, .008, .014), 'chrome', door, 10, 14)
for z in (-.42, .42):                       # hinges
    for dz, m in ((-.075, 'trim'), (0, 'chrome'), (.075, 'trim')):
        disc('knuckle', (0, 0, z + dz), .034, .07, m, hinge, 'Z', .006)
    loft('leaf', bevel(.05, .085, .012, HY + .07, HY + .015, .008), 'trim', door, off=(HX + .055, 0, z))
disc('pin', (0, 0, 0), .014, 1.1, 'chrome', hinge, 'Z', .004)

# front hardware
fy = FY - .102
wheel = empty('wheel', (.36, fy, .02), door)
disc('plate', (.36, fy - .008, .02), .205, .03, 'lacquer2', door, b=.012)
disc('plate2', (.36, fy - .02, .02), .105, .05, 'trim', door, b=.015)
a = np.linspace(0, 2 * math.pi, 96, endpoint=False)
tube('rim', np.c_[np.cos(a) * .19, np.full(96, -.13), np.sin(a) * .19], .021, 'chrome', wheel, 20, True)
for i in range(3):
    t = math.radians(90 + i * 120); u = np.linspace(0, 1, 12)
    tube('spoke', np.c_[np.cos(t) * .19 * u, -.10 - .03 * u ** 2, np.sin(t) * .19 * u], np.linspace(.02, .014, 12), 'chrome', wheel)
    ball('knob', (np.cos(t) * .19, -.13, np.sin(t) * .19), (.034, .034, .034), 'chrome', wheel, 24, 32)
disc('hub', (0, -.085, 0), .052, .11, 'chrome', wheel, b=.018)
text('t1', 'DATA\nROOM', (-.60, fy - .001, .43), .17, 'ink', door)
text('t2', '0718', (-.60, fy - .001, -.42), .10, 'ink', door)
x = -.60
while x < -.24:
    w = float(rng.choice([.003, .005, .009])); 
    loft('bar', [(w, .038, .0005, fy + .002), (w, .038, .0005, fy - .002)], 'ink', door, off=(x + w, 0, -.495)); x += 2 * w + float(rng.choice([.005, .009]))

def door_pose(i):
    """Wheel spins first, then the door swings with a small overshoot."""
    t = i / (DOOR_FRAMES - 1); e = lambda x: x * x * x * (x * (x * 6 - 15) + 10)
    s = min(max(t / .42, 0), 1); wheel.rotation_euler.y = math.radians(150) * e(s)
    k = min(max((t - .26) / .74, 0), 1)
    over = .035 * math.sin(math.pi * min(max((k - .62) / .38, 0), 1)) ** 2
    hinge.rotation_euler.z = -math.radians(148) * (e(min(k / .86, 1)) + over)

# ── the resident: a woodpecker in a suit ─────────────────────────────────────
bird = empty('bird', (.05, -.127, -.056), safe); bird.scale = (1.12,) * 3
suitC, suitD, shirt = lin('#0B6B47'), lin('#07402B'), lin('#F3F3EC')
def torso(d, v):
    x, y, z = v.T; front = smooth(.05, -.1, y)
    top, bot = .30, -.20
    k = np.clip((z - bot) / (top - bot), 0, 1); half = .015 + .165 * k ** 1.15                       # V of the shirt
    e = np.abs(x) - half; inV = (e < 0) & (z > bot) & (y < 0)
    lap = (e >= 0) & (e < .035 + .085 * np.sin(np.clip(k * 1.05, 0, 1) * math.pi) ** .7) & (z > bot) & (y < 0)
    notch = lap & (np.abs(z - (.13 - .35 * (e - .04))) < .007) & (e > .035)
    seam = (np.abs(x - .012) < .004) & (z < bot) & (y < 0)
    n = unit(d / np.array([.40, .33, .47]))
    v = v + n * (np.where(inV, -.012, 0) + np.where(lap & ~notch, .016, 0) + np.where(seam, -.008, 0))[:, None]
    v = v + n * (.006 * perlin(v * 7))[:, None]
    tint = np.where(inV[:, None], shirt, np.where(lap[:, None], suitC * .82, suitC))
    tint = np.where((notch | seam)[:, None], suitD * .5, tint)
    placket = inV & (np.abs(np.abs(x) - .018) < .0025)
    return v, np.where(placket[:, None], shirt * .72, tint)
body = ball('torso', (0, 0, -.30), (.40, .33, .47), 'suit', bird, 500, 900, torso)
for i, z in enumerate((-.27, -.38)):
    y = -.33 * math.sqrt(1 - (z / .47) ** 2)
    disc('btn', (.045, y - .008, -.30 + z), .02, .012, 'button', bird, b=.004)
for z in (.02, .10):
    disc('sbtn', (0, -.33 * math.sqrt(1 - (z / .47) ** 2) + .006, -.30 + z), .009, .008, 'petal', bird, b=.002)

def feathers(name, root, nrm, flow, length, rad, tint, parent, lift=.35, k=5):
    fl = unit(flow - nrm * (flow * nrm).sum(1)[:, None])
    d = unit(fl + nrm * lift + rng.normal(size=root.shape) * .13)
    hair(name, root, d, length, rad, tint, 'feather', parent, bend=-nrm * .22, k=k)
def wing(sx):
    w = empty('wing', (sx * .37, -.02, -.20), bird); w.rotation_euler = (math.radians(6), math.radians(sx * -9), math.radians(sx * -10))
    ball('sleeve', (0, 0, -.13), (.115, .17, .33), 'suit', w, 90, 120,
         lambda d, v: (v + unit(d) * (.008 * perlin(v * np.array([9, 9, 16]) + sx))[:, None], np.tile(suitC * .92, (len(v), 1))))
    n = 5000; u = rng.uniform(0, 1, n); an = rng.uniform(0, 2 * math.pi, n)                             # feather "hand"
    root = np.c_[.085 * np.cos(an) * (1 - .3 * u), .13 * np.sin(an) * (1 - .3 * u), -.36 - .10 * u]
    nr = unit(np.c_[np.cos(an), np.sin(an), np.zeros(n)])
    g = rng.uniform(0, 1, n)[:, None]; tint = lin('#0C5C2E') + (lin('#3FBF63') - lin('#0C5C2E')) * g ** 1.6
    feathers('hand', root, nr, np.tile([0, 0, -1.], (n, 1)), rng.uniform(.08, .16, n), .005, tint, w, .12)
    ball('cuff', (0, 0, -.375), (.09, .137, .045), 'petal', w, 20, 60)
    return w
wings = [wing(-1), wing(1)]
# collar and bow tie
for sx in (-1, 1):
    v = np.array([(0, -.27, .045), (.13, -.235, .125), (.165, -.23, .035), (.062, -.305, -.055)]) * np.array([sx, 1, 1])
    o = mesh('collar', v, [(0, 1, 2, 3)], 'petal', bird); o.modifiers.new('s', 'SOLIDIFY').thickness = .014
    b_ = o.modifiers.new('b', 'BEVEL'); b_.width = .006; b_.segments = 3
    u = np.linspace(0, 1, 20)[:, None]; an = np.linspace(0, 2 * math.pi, 40, endpoint=False)[None]
    ht = .022 + .062 * smooth(0, .8, u); dp = .018 + .020 * np.sin(np.clip(u, 0, 1) * math.pi * .8)
    fold = 1 + .16 * np.cos(an * 5) * (1 - u)
    end = np.sqrt(np.clip(1 - ((u - .9) / .1).clip(0) ** 2, .02, 1))
    v = np.stack([sx * (.015 + .135 * u) * np.ones_like(an), np.cos(an) * dp * fold * end, np.sin(an) * ht * fold * end], -1).reshape(-1, 3)
    mesh('bow', v, grid_faces(20, 40).tolist() + [[19 * 40 + j for j in range(40)]], 'satin', bird, angle=0).location = (0, -.335, -.03)
ball('knot', (0, -.352, -.03), (.03, .026, .034), 'satin', bird)

neck = empty('neck', (0, -.03, .06), bird)
HR = np.array([.265, .27, .28]); HC = np.array([0, -.03, .22])
G1, G2, WH, BK, RD, RD2 = map(lin, ('#07512A', '#2FB45A', '#F6F1E2', '#101312', '#8E0A08', '#F0301A'))
def paint(d, jit=0):
    x, y, z = d.T; n = len(d); r = (rng.uniform(0, 1, n) if jit else np.full(n, .4))[:, None]; w = perlin(d * 5) * .06
    c = G1 + (G2 - G1) * r ** 1.4
    white = (y < .30 + w) & (z < .30 + w - .25 * np.maximum(-y, 0) * 0) & ~((z > .05 + w) & (np.abs(x) < .30))
    ringd = np.hypot(np.abs(x) - .60, z - .20); white |= (ringd < .30 + w) & (y < .2)
    c = np.where(white[:, None], WH * (.80 + .2 * r), c)
    stripe = (np.abs(z + .24 + .22 * (y + .6) + w) < .075) & (np.abs(x) > .30) & (y < .32)               # moustache
    c = np.where(stripe[:, None], BK + .04 * r, c)
    crown = (z > .50 + w + .1 * np.abs(x)) & (np.abs(x) < .72)
    return np.where(crown[:, None], RD + (RD2 - RD) * r ** 1.3, c)
ball('head', HC, HR, 'skin', neck, 90, 120, lambda d, v: (v, paint(d) * .7))
ball('throat', (0, -.02, .02), (.19, .20, .16), 'skin', neck, 40, 60, lambda d, v: (v, np.tile(WH * .8, (len(v), 1))))
def head_feathers():
    n = 90000; d = unit(rng.normal(size=(n, 3)))
    eye = (np.hypot(np.abs(d[:, 0]) - .66, d[:, 2] - .22) < .185) & (d[:, 1] < 0)
    beak = (np.hypot(d[:, 0], d[:, 2] + .03) < .20) & (d[:, 1] < 0)
    d = d[~(eye | beak)]; p = HC + d * HR; nr = unit(d / HR); n = len(d)
    face = unit(d - np.array([0, -1.05, -.02]))                                                        # flow away from the beak
    feathers('plumage', p, nr, face + np.array([0, .25, -.25]), rng.uniform(.035, .07, n), .0034, paint(d, 1), neck, .30)
    n = 14000; an = rng.uniform(0, 2 * math.pi, n); u = rng.uniform(-.75, .25, n)                     # throat bib
    dd = unit(np.c_[np.cos(an), np.sin(an), u]); p = np.array([0, -.02, .02]) + dd * np.array([.19, .20, .16])
    feathers('bib', p, dd, np.tile([0, 0, -1.], (n, 1)), rng.uniform(.04, .08, n), .0036, WH * rng.uniform(.8, 1, n)[:, None], neck, .25)
    n = 9000; u = rng.uniform(0, 1, n); s = rng.normal(size=n) * .34 * (1 - .25 * u)                   # crest
    a = -1.05 + 1.75 * u; d = unit(np.c_[s, np.sin(a), np.cos(a)]); p = HC + d * HR * .97
    dirs = unit(np.c_[d[:, 0] * .55, .55 + .35 * u, 1.15 - .75 * u] + rng.normal(size=(n, 3)) * .11)
    ln = (.10 + .17 * np.sin(np.clip(u * .85 + .18, 0, 1) * math.pi)) * rng.uniform(.7, 1.12, n) * np.exp(-(s / .5) ** 2)
    c = RD + (RD2 - RD) * rng.uniform(0, 1, n)[:, None] ** 1.3
    hair('crest', p, dirs, ln, .0062, c, 'feather', neck, bend=np.tile([0, .25, -.05], (n, 1)), k=6)
head_feathers()
t = np.linspace(0, 1, 30)
def beak(name, z0, r0, ln, drop, sq):
    pts = np.c_[np.zeros(30), HC[1] - .235 - ln * t, HC[2] + z0 + drop * t ** 1.7]
    o = tube(name, pts, np.maximum(r0 * (1 - t ** 1.25), .004), 'beak', neck, 32); o.scale = (sq, 1, 1); return o
beak('upper', .0, .074, .40, -.055, .92)
beak('lower', -.045, .052, .33, -.012, .95)
eyes = []
for sx in (-1, 1):
    d = unit(np.array([sx * .66, -.72, .22])); p = HC + d * HR * .93
    ball('iris', p, (.066, .066, .066), 'iris', neck, 32, 40)
    ball('eye', p + d * .010, (.062, .062, .062), 'eye', neck, 32, 40)
    lid = ball('lid', p, (.076, .076, .076), 'skin', neck, 40, 48, lambda dd, v: (v, np.tile(WH * .62, (len(v), 1))))
    eyes.append(lid)
for sx in (-1, 1):                          # claws over the sill
    for i in range(3):
        u = np.linspace(0, 1, 16); fx = sx * .17 + (i - 1) * .055
        pts = np.c_[np.full(16, fx) + (i - 1) * .02 * u, -.20 - .245 * u, -.535 + .05 * np.sin(u * math.pi) - .085 * u ** 3]
        tube('toe', pts, .024 * (1 - .75 * u ** 3) + .002, 'claw', bird, 14)
    tube('leg', [(sx * .15, -.05, -.55), (sx * .16, -.14, -.53), (sx * .17, -.22, -.525)], .03, 'claw', bird)

def bird_pose(i):
    """Seamless loop: everything returns to its start pose."""
    t = i / BIRD_FRAMES; tau = 2 * math.pi
    def hold(keys):                        # snappy bird-like head turns: (time, value)
        for (a, va), (b, vb) in zip(keys, keys[1:]):
            if a <= t <= b:
                k = min((t - a) / .07, 1); k = k * k * (3 - 2 * k); return va + (vb - va) * k
        return keys[-1][1]
    yaw = hold([(0, 26), (.16, -4), (.42, -30), (.66, 26), (1, 26)])
    roll = hold([(0, 0), (.24, 11), (.42, -4), (.66, 0), (.80, -8), (.94, 0), (1, 0)])
    neck.rotation_euler = (math.radians(-2 + 2 * math.sin(tau * t)), math.radians(roll), math.radians(yaw))
    neck.location.z = .06 + .006 * math.sin(tau * t * 2)
    s = 1 + .012 * math.sin(tau * t * 2); body.scale = (s, s, 1)
    for sx, w in zip((-1, 1), wings): w.rotation_euler.y = math.radians(sx * (-9 - 1.6 * math.sin(tau * t * 2)))
    shut = max((max(0, 1 - abs(i - c) / 3) for c in (14, 42, 46, 78)), default=0)
    for l in eyes: l.scale = (1, 1, 1) if shut > .5 else (.7, .7, .7)

# ── light, camera, render ────────────────────────────────────────────────────
def area(name, loc, target, size, power, color='#FFFFFF', sy=None):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = power; l.size = size; l.color = lin(color)
    if sy: l.shape = 'RECTANGLE'; l.size_y = sy
    o = link(bpy.data.objects.new(name, l)); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
area('key', (-4.5, -3.5, 6.5), (0, 0, 0), 3, 520, '#FFF6E8')
area('fill', (5.5, -5, 1.5), (0, 0, 0), 4, 130, '#E4FFF2')
area('rim', (2.5, 4.5, 4), (0, 0, 0), 3, 420, '#DDFFEF')
area('strip', (-6, -1.2, 1), (0, 0, 0), .8, 60, '#FFFFFF', 5)
area('peek', (.9, -3.6, .3), (0, 0, -.1), 1.2, 26, '#FFF8EC').visible_glossy = False   # lights the bird, no hotspot on the lacquer
w = bpy.data.worlds.new('w'); scene.world = w
try: w.use_nodes = True
except Exception: pass
nt = w.node_tree; bg = next(n for n in nt.nodes if n.type == 'BACKGROUND')
env = nt.nodes.new('ShaderNodeTexEnvironment')
lib = os.path.join(bpy.utils.resource_path('LOCAL'), 'datafiles', 'studiolights', 'world')
env.image = bpy.data.images.load(os.path.join(lib, 'studio.exr'))
nt.links.new(env.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .55

cam = bpy.data.cameras.new('cam'); cam.lens = 70; cam.sensor_width = 36
co = link(bpy.data.objects.new('cam', cam)); scene.camera = co
co.location = (0, -14.2, .75); co.rotation_euler = (Vector((0, 0, -.06)) - co.location).to_track_quat('-Z', 'Y').to_euler()

r = scene.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y = 1920, 1200; r.resolution_percentage = SCALE
r.film_transparent = True; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
r.use_persistent_data = True
c = scene.cycles; c.samples = SAMPLES; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.adaptive_threshold = .02
c.max_bounces = 8; c.device = 'GPU'
p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices()
for d in p.devices: d.use = d.type == 'METAL'
scene.view_settings.view_transform = 'AgX'
try: scene.view_settings.look = 'AgX - High Contrast'
except Exception: pass
scene.view_settings.exposure = -.15

def shoot(path): r.filepath = path; bpy.ops.render.render(write_still=True)
def tree(o): return [o] + [x for k in o.children for x in tree(k)]
os.makedirs(OUT, exist_ok=True)
def border(x0, x1, y0, y1, crop):
    r.use_border = True; r.use_crop_to_border = crop
    r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0, x1, y0, y1

if MODE == 'still':
    if '--crop' in argv: border(.33, .70, .24, .76, True)
    for i in map(int, opt('--frames', '0,43').split(',')):
        door_pose(i); bird_pose(opt('--bird', 0)); shoot(os.path.join(OUT, f'still_{i:02d}.png'))
elif MODE == 'door':
    for o in tree(bird): o.hide_render = True
    interior.is_holdout = True
    for i in range(FRAME, DOOR_FRAMES):
        if i: border(.15, .72, .15, .80, False)     # only the moving area; encode.sh puts it over frame 0
        door_pose(i); shoot(os.path.join(OUT, f'door_{i:03d}.png'))
elif MODE == 'bird':
    door_pose(DOOR_FRAMES - 1); border(.36, .68, .26, .74, True)
    r.use_persistent_data = False           # with it Cycles drops the suit colour after a few frames
    keep = set(tree(safe)) - set(tree(hinge))   # nothing else shows through the opening
    for o in scene.objects:
        if o not in keep and o.type not in ('LIGHT', 'CAMERA'): o.hide_render = True
    only = opt('--only', '')
    for i in (map(int, only.split(',')) if only else range(FRAME, BIRD_FRAMES)):
        bird_pose(i); shoot(os.path.join(OUT, f'bird_{i:03d}.png'))
if '--save' in argv: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'vault-hero.blend'))
