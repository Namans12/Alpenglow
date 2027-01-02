# ---------- scanned rock set into the cliffs and along the waterline, and a dry-stone wall laid stone by stone ----------
H = lambda x, y: float(land(np.array([float(x)]), np.array([float(y)]))[0][0]); r = np.random.default_rng(11)
slab = lib('coast_land_rocks_03', ['coast_land_rocks_03_LOD2'])[0]; c5 = lib('coast_rocks_05', ['coast_rocks_05_LOD2'])[0]; c3 = lib('coast_rocks_03', ['coast_rocks_03_LOD2'])[0]; n2b = lib('namaqualand_boulder_02', ['namaqualand_boulder_02_LOD2'])[0]; n5b = lib('namaqualand_boulder_05', ['namaqualand_boulder_05_LOD2'])[0]; bo = lib('boulder_01', ['boulder_01_LOD2'])[0]
for o in (slab, c5, c3, n2b, n5b, bo):  # the same stone as the cliff: pale above, ochre, black where it is wet
    mt = o.data.materials[0]; tt = mt.node_tree; bs = next(n for n in tt.nodes if n.type == 'BSDF_PRINCIPLED'); i = bs.inputs['Base Color']; src = i.links[0].from_socket; h = nd(tt, 'ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = .32; h.inputs['Value'].default_value = .36; tt.links.new(src, h.inputs['Color']); g = pos(tt); z = nd(tt, 'ShaderNodeSeparateXYZ'); tt.links.new(g, z.inputs[0]); n = noise(tt, g, .55, 8, .65)
    c = mixc(tt, mth(tt, 'MULTIPLY', smooth(tt, noise(tt, g, 3.1, 9, .7), .52, .68), ramp(tt, mth(tt, 'DIVIDE', z.outputs[2], 16.), [(.22, 0.), (.4, .5), (.8, .2)])), h.outputs[0], (.24, .16, .055)); wet = ramp(tt, mth(tt, 'DIVIDE', mth(tt, 'ADD', z.outputs[2], mth(tt, 'MULTIPLY', mth(tt, 'SUBTRACT', n, .5), 4.5)), 10.), [(.16, 1.), (.52, 0.)]); tt.links.new(mixc(tt, wet, c, mixc(tt, 1., c, (.26, .26, .27), 'MULTIPLY')), i)
    for l in list(bs.inputs['Roughness'].links): tt.links.remove(l)
    tt.links.new(mixc(tt, wet, (.85, .85, .85), (.40, .40, .40)), bs.inputs['Roughness'])
def along(o_, y):
    """the point o_ metres out from the cliff edge at this y"""
    xs = np.linspace(-4, 34, 400); e = coast(xs, np.full(400, float(y))); k = np.argmax(-e > o_); return xs[k]
R_ = []
for k in range(120 if not QUICK else 60):  # on the face: big pieces leaning out of it
    y = r.uniform(26, 82) if r.random() < .45 else r.uniform(30, 48); o_ = r.uniform(1.4, 9.5); x = along(o_, y); q = [bo, c5, bo, n2b, n2b, n5b][int(r.integers(0, 6))]; s = {slab: r.uniform(.45, .85), c5: r.uniform(1.0, 2.1), bo: r.uniform(1.2, 2.4), n2b: r.uniform(1.2, 2.3), n5b: r.uniform(1.6, 3.4)}[q]; tl = r.uniform(.1, .42) if q is c5 else r.uniform(-.5, .5); put(q, (x, y, H(x, y) - (.42 if q is c5 else .28) * s), r.uniform(-.9, .9), s, r.uniform(-.25, .25), tl)
for x, y, s, rz, q in ((17.5, 43., .85, .5, slab), (21.5, 45.2, .80, 2.2, slab), (16.2, 40.2, .70, -.6, slab), (12.5, 63.5, .8, 1.3, slab), (24.6, 46.6, 1.7, .3, c5), (19.5, 42.0, 1.6, 2., bo), (30.2, 52.2, 1.5, 4., bo), (32.6, 53.2, 1.2, 1., c5), (15.6, 65.2, 1.7, 1., c5), (23., 44.4, 1.5, 1.1, n2b), (14., 80.5, 1.8, .9, c5), (17., 82.6, 2., .3, bo)):  # skerries: the sea breaks over and around these
    put(q, (x, y, max(H(x, y), -1.1) - .10 * s), rz, s, r.uniform(-.12, .12), r.uniform(-.12, .12))
P = np.stack([r.uniform(6, 30, 2600), r.uniform(26, 84, 2600)], 1); z = land(P[:, 0], P[:, 1])[0]; k = (z > -2.2) & (z < 3.5) & (r.random(len(P)) < .30); P = np.column_stack([P[k], z[k] - .12]); scatter('shorestones', P, np.random.default_rng(3).uniform(.3, 1.25, len(P)), [n5b, n2b, bo], tilt=.5); print('shore stones', len(P))
# stones underfoot on the path, and breaking through the turf beside it
P = np.stack([r.uniform(-9, 3, 5000), 3. + 60 * r.random(5000) ** 1.8], 1); d = topath(P[:, 0], P[:, 1]); k = (d < .55) & (r.random(len(P)) < .34); P = P[k]; z = land(P[:, 0], P[:, 1])[0]; scatter('pathstones', np.column_stack([P, z - .035]), np.random.default_rng(4).uniform(.05, .26, len(P)) ** 1.0, [n5b, n2b], tilt=.15)
for x, y, s, rz in ((-1.05, 5.1, .30, .3), (-1.55, 7.4, .42, 1.2), (-2.1, 9.8, .36, .2), (1.15, 10.6, .55, .8), (.9, 17.5, .8, 2.), (-.6, 21., .5, .5), (1.6, 24., 1., 1.5), (-.9, 13.2, .4, 3.), (3., 31., 1.1, .6), (-2.2, 29., .6, 2.2)): put(n2b if s > .5 else n5b, (x, y, H(x, y) - .17 * s), rz, s * 1.4, .05, .05)
# the wall
m, t, p = new('wallstone'); g = pos(t); ri = nd(t, 'ShaderNodeObjectInfo').outputs['Random']; a = tex(t, 'lichen_rock', 'Diffuse', g, .9, True); b_ = tex(t, 'rock_face_03', 'Diffuse', g, .8, True); h = nd(t, 'ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = .45; t.links.new(mixc(t, ramp(t, ri, [(.35, 0.), (.65, 1.)]), a, b_), h.inputs['Color'])
h.inputs['Value'].default_value = .72; c = mixc(t, 1., h.outputs[0], ramp(t, mth(t, 'FRACT', mth(t, 'MULTIPLY', ri, 7.3)), [(0, (.62, .60, .57)), (.5, (.92, .92, .92)), (1, (1.25, 1.22, 1.15))]), 'MULTIPLY'); l1 = noise(t, g, 7., 8, .7); c = mixc(t, mth(t, 'MULTIPLY', smooth(t, l1, .58, .64), .75), c, (.30, .30, .265)); c = mixc(t, mth(t, 'MULTIPLY', smooth(t, noise(t, g, 4.1, 8, .7), .62, .69), .7), c, (.30, .21, .045)); c = mixc(t, mth(t, 'MULTIPLY', smooth(t, noise(t, g, 2.3, 8, .7), .56, .68), .6), c, (.055, .065, .028))
t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .93; p.inputs['Specular IOR Level'].default_value = .2; b = nd(t, 'ShaderNodeBump'); b.inputs['Distance'].default_value = .03; t.links.new(mth(t, 'ADD', noise(t, g, 11., 9, .75), tex(t, 'rock_face_03', 'Displacement', g, .8, True)), b.inputs['Height']); t.links.new(b.outputs[0], p.inputs['Normal']); M['wallstone'] = m; M['wallcore'] = flat('wallcore', (.012, .011, .010), 1.)
def stone(i, n=9):
    """a field stone: a block knocked out of round"""
    q = np.random.default_rng(200 + i); u = np.linspace(-1, 1, n); V, F = [], []
    for ax in range(3):
        for sg in (-1, 1):
            A1, B1 = np.meshgrid(u, u, indexing='ij'); P = np.zeros((n, n, 3)); P[..., (ax + 1) % 3] = A1; P[..., (ax + 2) % 3] = B1; P[..., ax] = sg; idx = np.arange(n * n).reshape(n, n) + sum(len(v) for v in V); f = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4); F.append(f if sg > 0 else f[:, ::-1]); V.append(P.reshape(-1, 3))
    V = np.concatenate(V); L = (np.abs(V) ** 5.5).sum(1) ** (1 / 5.5); V = V / L[:, None]; sh = q.normal(0, .13, (3, 3)); V = V + V @ sh
    for _ in range(4): d = unit3(q.normal(0, 1, 3)); h_ = q.uniform(.80, 1.02); ov = np.maximum(V @ d - h_, 0); V = V - ov[:, None] * d * .9  # split faces
    V = V * (1 + .05 * fbm(V[:, 0] * 2.3 + i, V[:, 1] * 2.3 + V[:, 2] * 1.7, i, 4))[:, None]; o = raw(f'stone{i}', V * .5, np.concatenate(F), M['wallstone']); [c_.objects.unlink(o) for c_ in list(o.users_collection)]; LIB.objects.link(o); return o
ST = [stone(i) for i in range(16)]
def laid(o, p_, rot, size): q = o.copy(); q.location = p_; q.rotation_euler = rot; q.scale = size; C.objects.link(q); return q
def drystone(line, h, near=40., gapless=True):
    W_ = smooth_path([(x, y, 0) for x, y in line], .1)[:, :2]; S_ = np.r_[0, np.cumsum(np.hypot(*np.diff(W_, axis=0).T))]; at = lambda s: np.array([np.interp(s, S_, W_[:, k]) for k in (0, 1)]); n = 0; L = S_[-1]
    g_ = np.arange(0, L, .5); G_ = np.array([H(*at(s)) for s in g_]); gz = lambda s: np.interp(s, g_, np.convolve(np.pad(G_, 2, mode='edge'), np.ones(5) / 5, 'valid')); top = lambda s: h * (1 + .07 * vn(s / 3.3, 1.7, 2) - .30 * sm(.55, .9, vn(s / 9., 5.3, 4)))
    def frame(s): a, b_ = at(max(s - .2, 0)), at(min(s + .2, L)); d = (b_ - a) / np.linalg.norm(b_ - a); return at(s), d, np.array([d[1], -d[0]])
    for side in (1, -1):
        z = 0.
        while z < h + .15:
            s = r.uniform(0, .3); ch = r.uniform(.12, .20) * (1.25 - .4 * z / h)
            while s < L:
                c_, d, n_ = frame(s); dist = np.hypot(*c_); big = 1. if dist < near else min(2.2, dist / near); w = r.uniform(.20, .52) * big
                if z < top(s) - .12 and (side == 1 or dist < 30): hh = ch * r.uniform(.9, 1.2); dp = r.uniform(.26, .36); bt = .27 - .07 * z / h; q_ = c_ + n_ * side * (bt - dp / 2 + r.normal(0, .022)); laid(ST[int(r.integers(0, 16))], (*q_, gz(s) + z + ch / 2 - .05), (r.normal(0, .06), r.normal(0, .07), math.atan2(d[1], d[0]) + r.normal(0, .06) + (math.pi if r.random() < .5 else 0)), (w * 1.06, dp, hh * 1.10)); n += 1
                s += w
            z += ch
    s = 0.
    while s < L:  # cope stones set on edge
        c_, d, n_ = frame(s); dist = np.hypot(*c_); big = 1. if dist < near else min(2.2, dist / near); w = r.uniform(.11, .30) * big; laid(ST[int(r.integers(0, 16))], (*(c_ + n_ * r.normal(0, .02)), gz(s) + top(s) + .04), (r.normal(0, .12), r.normal(0, .22), math.atan2(d[1], d[0]) + r.normal(0, .12)), (w * 1.1, r.uniform(.38, .52), r.uniform(.22, .36))); s += w * .94; n += 1
    V, F = [], []
    for i, s in enumerate(np.arange(0, L, .4)): c_, d, n_ = frame(s); V += [(*(c_ + n_ * .15), gz(s) - .2), (*(c_ + n_ * .12), gz(s) + top(s) - .06), (*(c_ - n_ * .12), gz(s) + top(s) - .06), (*(c_ - n_ * .15), gz(s) - .2)]
    F = [(4 * i + j, 4 * i + j + 1, 4 * i + j + 5, 4 * i + j + 4) for i in range(len(V) // 4 - 1) for j in range(3)]; raw('core', np.array(V), F, M['wallcore'], False); print('wall', n)
WALL = [(-3.1, 1.2), (-3.75, 6.), (-5.1, 16.), (-6.6, 30.), (-8.9, 50.), (-11.3, 66.), (-15.5, 76.)]; drystone(WALL, 1.22); drystone([(-8.9, 50.), (-22., 57.), (-42., 64.), (-75., 78.)], 1.15, 30.)
