"""Shared Blender helpers for every stage: materials, a small mesh builder, heightfields, instancing. Used with exec from a scene script."""
import bpy, sys, math, os, random
import numpy as np
from mathutils import Matrix, Vector, Euler
A, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
rnd = random.Random(7); rng = np.random.default_rng(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; C = S.collection
LIB = bpy.data.collections.new('lib')          # never linked: only instanced from

# ---------- materials ----------
def nd(t, typ, **kw):
    n = t.nodes.new(typ)
    for k, v in kw.items(): setattr(n, k, v)
    return n
def ramp(t, src, stops):
    r = nd(t, 'ShaderNodeValToRGB'); t.links.new(src, r.inputs[0]); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(.5)
    for q, (p, c) in zip(e, stops): q.position = p; q.color = (*c, 1) if isinstance(c, tuple) else (c, c, c, 1)
    return r.outputs[0]
def mixc(t, f, a, b, mode='MIX'):
    m = nd(t, 'ShaderNodeMix', data_type='RGBA', blend_type=mode)
    for i, v in ((0, f), (6, a), (7, b)):
        if hasattr(v, 'is_output'): t.links.new(v, m.inputs[i])
        else: m.inputs[i].default_value = (*v, 1) if isinstance(v, tuple) else v
    return m.outputs[2]
def mth(t, op, a, b=0., c=0.):
    m = nd(t, 'ShaderNodeMath', operation=op)
    for i, v in enumerate((a, b, c)):
        if hasattr(v, 'is_output'): t.links.new(v, m.inputs[i])
        else: m.inputs[i].default_value = v
    return m.outputs[0]
def noise(t, vec, scale, detail=6, rough=.6):
    n = nd(t, 'ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough
    if vec: t.links.new(vec, n.inputs['Vector'])
    return n.outputs[0]
def tex(t, name, ch, vec, scale, box=False):
    d = f'{A}/tex/{name}'; f = next(x for x in os.listdir(d) if x.startswith(ch))
    im = bpy.data.images.load(f'{d}/{f}', check_existing=True)
    if ch != 'Diffuse': im.colorspace_settings.name = 'Non-Color'
    m = nd(t, 'ShaderNodeMapping'); s = scale if isinstance(scale, tuple) else (scale,) * 3; m.inputs['Scale'].default_value = s; t.links.new(vec, m.inputs[0])
    i = nd(t, 'ShaderNodeTexImage', image=im)
    if box: i.projection = 'BOX'; i.projection_blend = .3
    t.links.new(m.outputs[0], i.inputs[0]); return i.outputs[0]
def new(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree
    return m, t, t.nodes['Principled BSDF']
def surf(name, tx, scale, tint=(1, 1, 1), sat=1., box=False, bump=1., var=.25, moss=0., spec=.25):
    """Scanned texture on metre-scaled UVs, with per-piece variation so repeated parts never match."""
    m, t, p = new(name); co = nd(t, 'ShaderNodeTexCoord'); v = co.outputs['Object' if box else 'UV']
    c = tex(t, tx, 'Diffuse', v, scale, box)
    h = nd(t, 'ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = sat; t.links.new(c, h.inputs['Color'])
    c = mixc(t, 1., h.outputs[0], tint, 'MULTIPLY')
    if not box:
        at = nd(t, 'ShaderNodeAttribute', attribute_name='rnd'); c = mixc(t, 1., c, ramp(t, at.outputs['Fac'], [(0, 1 - var), (1, 1 + var)]), 'MULTIPLY')
    big = noise(t, co.outputs['Object'], .9); c = mixc(t, .55, c, ramp(t, big, [(.3, .55), (.7, 1.25)]), 'MULTIPLY')
    if moss:
        g = nd(t, 'ShaderNodeNewGeometry'); mk = mth(t, 'MULTIPLY', ramp(t, noise(t, co.outputs['Object'], 2.2, 9, .7), [(.62 - moss * .2, 0.), (.72, 1.)]), .75)
        c = mixc(t, mk, c, (.055, .075, .02))
    t.links.new(c, p.inputs['Base Color']); t.links.new(tex(t, tx, 'Rough', v, scale, box), p.inputs['Roughness'])
    b = nd(t, 'ShaderNodeBump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = .02
    ch = 'Displacement' if any(x.startswith('Displacement') for x in os.listdir(f'{A}/tex/{tx}')) else 'Rough'
    t.links.new(tex(t, tx, ch, v, scale, box), b.inputs['Height']); t.links.new(b.outputs[0], p.inputs['Normal'])
    p.inputs['Specular IOR Level'].default_value = spec; return m

M = {}
def flat(name, c, rough=.8, metal=0.):
    m, t, p = new(name); p.inputs['Base Color'].default_value = (*c, 1); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal; return m

# ---------- mesh builder ----------
class B:
    def __init__(s): s.d = {}
    def add(s, mat, vs, fs, uvs, smooth=False):
        d = s.d.setdefault(mat, dict(v=[], f=[], u=[], r=[], s=[])); n = len(d['v']); r = rnd.random()
        d['v'] += [tuple(v) for v in vs]; d['r'] += [r] * len(vs)
        for f, u in zip(fs, uvs): d['f'].append([n + i for i in f]); d['u'] += u; d['s'].append(smooth)
    def box(s, mat, c, size, rot=None, jit=0.):
        h = [x / 2 for x in size]; R = rot.to_matrix() if rot else Matrix.Identity(3); c = Vector(c)
        P = [Vector((sx * h[0], sy * h[1], sz * h[2])) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
        P = [p + Vector([rnd.uniform(-jit, jit) for _ in range(3)]) for p in P]
        F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]; ax = [(1, 2), (1, 2), (0, 2), (0, 2), (0, 1), (0, 1)]
        L = max(range(3), key=lambda i: size[i]); ox, oy = rnd.random() * 5, rnd.random() * 5; U = []
        for f, (a, b) in zip(F, ax):
            if b == L: a, b = b, a
            U.append([(P[i][b] + ox, P[i][a] + oy) if a == L else (P[i][a] + ox, P[i][b] + oy) for i in f])
        s.add(mat, [c + R @ p for p in P], F, U)
    def log(s, mat, a, b, r, seg=14, cap='end', wob=.05):
        a, b = Vector(a), Vector(b); d = b - a; L = d.length; n = max(2, int(L / .4)); q = d.to_track_quat('Z', 'Y'); V = []; F = []; U = []; off = rnd.random() * 7; ph = [rnd.uniform(0, 6.3) for _ in range(4)]
        for i in range(n + 1):
            z = L * i / n; k = r * (1 + wob * .5 * math.sin(z * 1.7 + ph[0])); o = Vector((math.sin(z * .9 + ph[1]), math.cos(z * 1.1 + ph[2]), 0)) * r * wob
            for j in range(seg):
                t = 2 * math.pi * j / seg; kk = k * (1 + wob * .45 * math.sin(3 * t + ph[3] + z)); V.append(a + q @ (Vector((math.cos(t) * kk, math.sin(t) * kk, z)) + o))
        for i in range(n):
            for j in range(seg):
                jj = (j + 1) % seg; F.append((i * seg + j, i * seg + jj, (i + 1) * seg + jj, (i + 1) * seg + j)); u0, u1 = j / seg * 6.28 * r + off, (j + 1) / seg * 6.28 * r + off; v0, v1 = L * i / n + off, L * (i + 1) / n + off
                U.append([(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
        s.add(mat, V, F, U, True)
        for i, rev in ((0, 1), (n, 0)):
            ring = list(range(seg))[::-1] if rev else list(range(seg)); s.add(cap, [V[i * seg + j] for j in range(seg)], [ring], [[(math.cos(6.283 * j / seg) * r, math.sin(6.283 * j / seg) * r) for j in ring]])
    def make(s, name, mw=Matrix.Identity(4)):
        obs = []
        for mat, d in s.d.items():
            me = bpy.data.meshes.new(f'{name}_{mat}'); me.from_pydata(d['v'], [], d['f']); me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array(d['u'], 'f4').ravel())
            me.attributes.new('rnd', 'FLOAT', 'POINT').data.foreach_set('value', np.array(d['r'], 'f4')); me.polygons.foreach_set('use_smooth', d['s']); me.materials.append(M[mat]); me.update()
            o = bpy.data.objects.new(me.name, me); o.matrix_world = mw; C.objects.link(o); obs.append(o)
        return obs

# ---------- heightfields ----------
def grid(name, X, Y, Z, mat, attrs={}):
    a, b = X.shape; V = np.stack([X, Y, Z], -1).reshape(-1, 3).astype('f4'); i = np.arange((a - 1) * (b - 1)); q = (i // (b - 1)) * b + i % (b - 1)
    F = np.stack([q, q + b, q + b + 1, q + 1], 1).astype('i4'); me = bpy.data.meshes.new(name)
    me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 4, 'i4'))
    me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.update(calc_edges=True)
    for k, v in attrs.items(): me.attributes.new(k, 'FLOAT', 'POINT').data.foreach_set('value', v.ravel().astype('f4'))
    me.materials.append(mat); o = bpy.data.objects.new(name, me); C.objects.link(o); return o
G = [np.random.default_rng(50 + i).random((256, 256)) for i in range(8)]
def vn(x, y, i=0):
    x, y = np.asarray(x, float), np.asarray(y, float); g = G[i % 8]; x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - x0, y - y0; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); q = lambda a, b: g[b % 256, a % 256]
    return ((q(x0, y0) * (1 - u) + q(x0 + 1, y0) * u) * (1 - v) + (q(x0, y0 + 1) * (1 - u) + q(x0 + 1, y0 + 1) * u) * v) * 2 - 1
def fbm(x, y, i=0, o=4): return sum(vn(x * 2 ** k + 17 * k, y * 2 ** k, i + k) * .5 ** k for k in range(o))
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

# ---------- library assets ----------
def lib(f, names, tint=None):
    with bpy.data.libraries.load(f'{A}/{f}/{f}.blend') as (a, b): b.objects = [n for n in a.objects if n in names]
    for o in b.objects: o.location = (0, 0, 0); o.modifiers.clear(); LIB.objects.link(o)
    return list(b.objects)
def scatter(name, P, scale, objs, rot=None, tilt=.06):
    n = len(P); me = bpy.data.meshes.new(name); me.vertices.add(n); me.vertices.foreach_set('co', np.asarray(P, 'f4').ravel()); R = np.stack([rng.normal(0, tilt, n), rng.normal(0, tilt, n), rng.uniform(0, 6.283, n) if rot is None else np.broadcast_to(rot, n)], 1)
    me.attributes.new('rot', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', R.astype('f4').ravel()); me.attributes.new('scl', 'FLOAT', 'POINT').data.foreach_set('value', np.broadcast_to(scale, n).astype('f4')); me.attributes.new('idx', 'INT', 'POINT').data.foreach_set('value', rng.integers(0, len(objs), n).astype('i4'))
    col = bpy.data.collections.new(name + '_src')
    for o in objs: col.objects.link(o)
    ng = bpy.data.node_groups.new(name, 'GeometryNodeTree'); ng.interface.new_socket('g', in_out='INPUT', socket_type='NodeSocketGeometry'); ng.interface.new_socket('g', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    i, o, ci, ip = nd(ng, 'NodeGroupInput'), nd(ng, 'NodeGroupOutput'), nd(ng, 'GeometryNodeCollectionInfo'), nd(ng, 'GeometryNodeInstanceOnPoints'); ci.inputs[0].default_value = col; ci.inputs[1].default_value = True; ci.inputs[2].default_value = True
    ng.links.new(i.outputs[0], ip.inputs['Points']); ng.links.new(ci.outputs[0], ip.inputs['Instance']); ip.inputs['Pick Instance'].default_value = True
    for nm, ty, so in (('rot', 'FLOAT_VECTOR', 'Rotation'), ('scl', 'FLOAT', 'Scale'), ('idx', 'INT', 'Instance Index')):
        q = nd(ng, 'GeometryNodeInputNamedAttribute', data_type=ty); q.inputs[0].default_value = nm; src = q.outputs[0]
        if so == 'Rotation': e = nd(ng, 'FunctionNodeEulerToRotation'); ng.links.new(src, e.inputs[0]); src = e.outputs[0]
        ng.links.new(src, ip.inputs[so])
    ng.links.new(ip.outputs[0], o.inputs[0]); ob = bpy.data.objects.new(name, me); C.objects.link(ob); ob.modifiers.new('s', 'NODES').node_group = ng; return ob
def put(o, loc, rz=0, s=1., rx=0, ry=0):
    q = o.copy(); q.location = loc; q.rotation_euler = (rx, ry, rz); q.scale = (s,) * 3; C.objects.link(q); return q
