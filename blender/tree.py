"""Grown trees: limbs as smooth paths, side branches by recursion, flowers or leaves as instances. Loaded with exec after kit.py."""
def unit3(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)
def smooth_path(P, step=.1):
    P = np.array(P, float); Q = np.concatenate([[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]]); out = []
    for i in range(1, len(Q) - 2):
        n = max(2, int(np.linalg.norm(Q[i + 1] - Q[i]) / step)); t = np.linspace(0, 1, n, endpoint=False)[:, None]; a, b, c, d = Q[i - 1:i + 3]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.concatenate(out + [P[-1:]])
class Tree:
    """levels: list of (spacing along the parent, length range, steps, spread angle, droop)"""
    def __init__(s, levels, seed): s.lv = levels; s.r = np.random.default_rng(seed); s.V = []; s.F = []; s.R = []; s.n = 0; s.tips = []
    def tube(s, P, rad, seg):
        T = unit3(np.gradient(P, axis=0)); a = np.array([.13, .97, .2]); U = unit3(np.cross(T, a)); W = np.cross(T, U); th = np.arange(seg) / seg * 2 * np.pi; m = len(P)
        V = P[:, None] + rad[:, None, None] * (np.cos(th)[None, :, None] * U[:, None] + np.sin(th)[None, :, None] * W[:, None]); s.V.append(V.reshape(-1, 3)); s.R.append(np.repeat(rad, seg))
        i, j = np.meshgrid(np.arange(m - 1), np.arange(seg), indexing='ij'); k = (j + 1) % seg; s.F.append((np.stack([i * seg + j, i * seg + k, (i + 1) * seg + k, (i + 1) * seg + j], -1).reshape(-1, 4) + s.n)); s.n += m * seg
    def grow(s, P, r0, r1, level=0, keep=None):
        # level 5 is a bare trunk: no side shoots and no leaves
        m = len(P); t = np.linspace(0, 1, m); s.tube(P, r0 + (r1 - r0) * t ** .8, (12, 7, 5, 3, 3)[level % 5]); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; L = d[-1]
        if len(s.lv) - 1 <= level < 5: s.tips.append((P, level))
        if level >= len(s.lv): return
        gap, (l0, l1), steps, spread, droop = s.lv[level]; x = L * (.16 if level else .2) + s.r.uniform(0, gap); az = s.r.uniform(0, 6.28)
        while x < L * .985:
            i = min(m - 2, int(np.searchsorted(d, x))); T = unit3(P[i + 1] - P[i]); A = unit3(np.cross(T, [.1, .2, .97])); Bn = np.cross(T, A); az += 2.4 + s.r.normal(0, .5); an = spread * s.r.uniform(.7, 1.25)
            D = T * math.cos(an) + (A * math.cos(az) + Bn * math.sin(az)) * math.sin(an); D[2] = D[2] * .7 + .12; D = unit3(D); f = x / L; ln = s.r.uniform(l0, l1) * (1.08 - .62 * f); q = [P[i]]; st = ln / steps
            for k in range(steps): D = unit3(D + s.r.normal(0, .17, 3) + np.array([0, 0, droop * (k / steps - .25)])); q.append(q[-1] + D * st)
            q = np.array(q)
            if keep is None or keep(q[-1]): rr = (r0 + (r1 - r0) * f ** .8); s.grow(q, min(rr * .62, .012 * ln + .0022), .0016 if level else .003, level + 1, keep)
            x += gap * s.r.uniform(.6, 1.4)
    def mesh(s, name, mat):
        V, F = np.concatenate(s.V).astype('f4'), np.concatenate(s.F).astype('i4'); me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 4, 'i4')); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.update(calc_edges=True)
        me.attributes.new('rad', 'FLOAT', 'POINT').data.foreach_set('value', np.concatenate(s.R).astype('f4')); me.materials.append(mat); o = bpy.data.objects.new(name, me); C.objects.link(o); return o
    def buds(s, gap, off, dens=lambda p: 1.):
        out = []
        for P, _ in s.tips:
            d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; x = np.arange(d[-1] * .12, d[-1] + gap * .5, gap); x = np.minimum(x + s.r.uniform(-.4, .4, len(x)) * gap, d[-1]); out.append(np.stack([np.interp(x, d, P[:, k]) for k in range(3)], 1))
        out = np.concatenate(out); out = out[s.r.random(len(out)) < dens(out)]; return out + s.r.normal(0, off, out.shape)

def raw(name, V, F, mat, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V], [], F); me.polygons.foreach_set('use_smooth', [smooth] * len(F)); me.materials.append(mat); me.update(); o = bpy.data.objects.new(name, me); LIB.objects.link(o); return o
def leaf_mat(name, cols, gloss=.45, through=.45):
    """thin leaf or petal: colour varies by instance, light shines through"""
    m, t, p = new(name); inf = nd(t, 'ShaderNodeObjectInfo').outputs['Random']; c = ramp(t, inf, [(i / max(1, len(cols) - 1), k) for i, k in enumerate(cols)]); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = gloss; p.inputs['Specular IOR Level'].default_value = .25
    tr = nd(t, 'ShaderNodeBsdfTranslucent'); t.links.new(c, tr.inputs[0]); mx = nd(t, 'ShaderNodeMixShader'); mx.inputs[0].default_value = through; t.links.new(p.outputs[0], mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2]); o = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'); t.links.new(mx.outputs[0], o.inputs[0]); return m
def flower_cluster(name, mat, heart, seed, n=5, size=.0175):
    """an umbel of open five-petalled cherry flowers with notched petals"""
    r = np.random.default_rng(seed); V, F, H = [], [], []
    for k in range(n):
        D = unit3(np.array([*r.normal(0, 1, 2), r.normal(-.1, .8)])); c = D * r.uniform(.018, .034); a = unit3(np.cross(D, [.2, .1, .9])); b_ = np.cross(D, a); ph = r.uniform(0, 6.28); cup = r.uniform(.15, .75); s = size * r.uniform(.85, 1.12)
        for q in range(5):
            th = ph + q * 1.2566; u = a * math.cos(th) + b_ * math.sin(th); w = np.cross(D, u); i = len(V); pt = lambda x, y: c + s * (u * x + w * y + D * (cup * x * x - .25 * y * y + r.normal(0, .02)))
            V += [pt(.06, 0), pt(.42, -.34), pt(.40, 0), pt(.42, .34), pt(.84, -.36), pt(.86, 0), pt(.84, .36), pt(1.05, -.17), pt(1.05, .17)]; F += [(i, i + 1, i + 2), (i, i + 2, i + 3), (i + 1, i + 4, i + 5, i + 2), (i + 2, i + 5, i + 6, i + 3), (i + 4, i + 7, i + 5), (i + 5, i + 8, i + 6)]
        i = len(V); H += [len(F), len(F) + 1]; V += [c + s * (D * .22 + .12 * (a * math.cos(z) + b_ * math.sin(z))) for z in (0, 1.57, 3.14, 4.71)]; F += [(i, i + 1, i + 2, i + 3), (i + 3, i + 2, i + 1, i)]
    o = raw(name, V, F, mat); o.data.materials.append(heart)
    for h in H: o.data.polygons[h].material_index = 1
    return o
def leaf_cluster(name, mat, seed, n=5, size=.075, wide=.42):
    r = np.random.default_rng(seed); V, F = [], []
    for k in range(n):
        D = unit3(np.array([*r.normal(0, 1, 2), r.normal(-.35, .5)])); w = unit3(np.cross(D, [0, 0, 1.])); N = np.cross(w, D); s = size * r.uniform(.7, 1.15); c = D * .015; i = len(V); bend = r.uniform(.1, .5); fold = r.uniform(.05, .25)
        for x, y in ((0, 0), (.3, -.8), (.3, 0), (.3, .8), (.65, -.75), (.65, 0), (.65, .75), (1, 0)): V.append(c + s * (D * x + w * y * wide * .6 + N * (-bend * x * x + fold * abs(y))))
        F += [(i, i + 1, i + 2), (i, i + 2, i + 3), (i + 1, i + 4, i + 5, i + 2), (i + 2, i + 5, i + 6, i + 3), (i + 4, i + 7, i + 5), (i + 5, i + 7, i + 6)]
    return raw(name, V, F, mat)
