# ---------- the quay we stand on, in the camera's frame ----------
E0 = np.array([-9.1, 14.6]); ed = np.array([.788, -.616]); ed /= np.linalg.norm(ed); nn = np.array([ed[1], -ed[0]]); nn = nn if nn @ (-E0) > 0 else -nn     # along the edge; away from the water
w2 = lambda s, d: (E0[0] + ed[0] * s + nn[0] * d, E0[1] + ed[1] * s + nn[1] * d)
inv = lambda x, y, m_=.5: (np.abs(x) < y * TH / 2 + m_) & (y > 3.4)
lie = lambda s, d: .020 * fbm(s / 2.3, d / 2.3, 3, 4) - .022 * np.exp(-((d - 2.6 - .25 * np.sin(s * .5)) / .5) ** 2)
# clinkers: each one a worn block with its own tilt, height and firing
m, t, p = new('paving_brick'); pos = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; r_ = at('tone'); n1, n2, n3 = noise(t, pos, 26., 8, .74), noise(t, pos, .8, 8, .66), noise(t, pos, 130., 3, .7); c = ramp(t, r_, [(0, (.040, .029, .029)), (.22, (.078, .045, .040)), (.5, (.100, .062, .055)), (.75, (.124, .082, .071)), (.92, (.128, .108, .096)), (1, (.072, .060, .060))]); c = mixc(t, 1., c, ramp(t, n1, [(.28, .55), (.5, .98), (.74, 1.40)]), 'MULTIPLY'); c = mixc(t, 1., c, ramp(t, n2, [(.3, .66), (.7, 1.20)]), 'MULTIPLY'); c = mixc(t, 1., c, ramp(t, n3, [(.3, .80), (.7, 1.2)]), 'MULTIPLY')
c = mixc(t, mth(t, 'MULTIPLY', at('low'), .88), c, mixc(t, n2, (.030, .026, .018), (.048, .056, .024))); c = mixc(t, mth(t, 'MULTIPLY', smooth(t, noise(t, pos, 1.5, 8, .7), .58, .70), .34), c, (.20, .185, .16)); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .78; p.inputs['Specular IOR Level'].default_value = .28; bumpof(t, p, mth(t, 'ADD', n1, mth(t, 'MULTIPLY', n3, .35)), .0045); M['paving_brick'] = m
m, t, p = new('paving_stone'); pos = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; n1, n2, n3 = noise(t, pos, 9., 9, .74), noise(t, pos, 1.1, 8, .66), noise(t, pos, 120., 3, .7); c = mixc(t, at('tone'), (.095, .098, .098), (.165, .162, .152)); c = mixc(t, 1., c, ramp(t, n1, [(.28, .60), (.72, 1.25)]), 'MULTIPLY'); c = mixc(t, 1., c, ramp(t, n2, [(.3, .72), (.7, 1.2)]), 'MULTIPLY'); c = mixc(t, 1., c, ramp(t, n3, [(.3, .82), (.7, 1.18)]), 'MULTIPLY'); c = mixc(t, mth(t, 'MULTIPLY', at('low'), .85), c, (.034, .036, .022)); c = mixc(t, mth(t, 'MULTIPLY', smooth(t, noise(t, pos, 2.3, 8, .72), .56, .68), .5), c, mixc(t, n1, (.060, .072, .030), (.33, .33, .28))); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .74; p.inputs['Specular IOR Level'].default_value = .3; bumpof(t, p, n1, .008); M['paving_stone'] = m
def blocks(name, cen, size, ang, mat, seed, nx=6, ny=4, rad=.0045, rough=.0011, hj=.0018, tilt=.009):
    """many worn blocks at once: cen (n, 2) in the quay's (s, d), size (n, 2), ang turns them"""
    r = np.random.default_rng(seed); n = len(cen); e = lambda k: np.r_[-1, -1 + 1e-6, np.linspace(-1, 1, k)[1:-1], 1 - 1e-6, 1]; U, V = np.meshgrid(e(nx), e(ny), indexing='ij'); a, c_ = U.shape; rim = np.zeros_like(U, bool); rim[0] = rim[-1] = True; rim[:, 0] = rim[:, -1] = True
    hx, hy = size[:, 0, None, None] / 2, size[:, 1, None, None] / 2; ux, uy = np.clip(U[None] * (hx - .0), -(hx - rad * (1 - rim)), hx - rad * (1 - rim)), np.clip(V[None] * hy, -(hy - rad * (1 - rim)), hy - rad * (1 - rim)); q = np.minimum(hx - np.abs(ux), hy - np.abs(uy)); co, si = np.cos(ang)[:, None, None], np.sin(ang)[:, None, None]; sx = cen[:, 0, None, None] + ux * co - uy * si; sy = cen[:, 1, None, None] + ux * si + uy * co
    sx = sx + .0022 * vn(sx * 23, sy * 23, 2); sy = sy + .0022 * vn(sx * 21 + 7, sy * 22, 4); h = r.normal(0, hj, n)[:, None, None] + r.normal(0, tilt, n)[:, None, None] * ux + r.normal(0, tilt * 1.6, n)[:, None, None] * uy; Z = h + rough * fbm(sx * 17, sy * 17, 5, 3) - .004 * np.exp(-q / (rad * .6)) - .030 * rim + lie(sx, sy); X, Y = w2(sx, sy); base = np.arange(a * c_).reshape(a, c_); F0 = np.stack([base[:-1, :-1], base[1:, :-1], base[1:, 1:], base[:-1, 1:]], -1).reshape(-1, 4); F = (F0[None] + (np.arange(n) * a * c_)[:, None, None]).reshape(-1, 4).astype('i4')
    P = np.stack([X, Y, Q + Z], -1).reshape(-1, 3).astype('f4'); nrm = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); F = F[:, ::-1] if nrm[:, 2].mean() < 0 else F
    me = bpy.data.meshes.new(name); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 4, 'i4')); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.update(calc_edges=True)
    for k, v in (('tone', np.broadcast_to(np.clip(r.beta(2.2, 2.2, n) + 0., 0, 1)[:, None, None], Z.shape)), ('low', np.broadcast_to(rim, Z.shape) * 1. + .6 * np.exp(-q / .004)), ('pool', np.clip(.52 - (h + lie(sx, sy) + .002) / .055, .02, 1))): me.attributes.new(k, 'FLOAT', 'POINT').data.foreach_set('value', np.clip(v, 0, 1).ravel().astype('f4'))
    me.materials.append(M[mat]); o = bpy.data.objects.new(name, me); C.objects.link(o); print(name, n); return o
r = np.random.default_rng(12); s0, s1 = -9., 19.; cs, sz = [], []; s = s0                                        # coping
while s < s1: L = r.uniform(.95, 1.5); cs.append((s + L / 2, .24)); sz.append((L - .010, .50)); s += L
cs, sz = np.array(cs), np.array(sz); blocks('coping', cs, sz, r.normal(0, .002, len(cs)), 'paving_stone', 3, 40, 14, .018, .0032, .005, .004)
bl, bw, gp = .202, .101, .0042; cs, an = [], []
for s in np.arange(s0, s1, bw + gp): cs.append((s, .50 + bl / 2 + gp)); an.append(math.pi / 2)                   # a soldier course against the stone
d = .50 + bl + 2 * gp + bw / 2
for k in range(9):                                                              # courses along the edge
    for s in np.arange(s0 + (k % 2) * (bl + gp) / 2, s1, bl + gp): cs.append((s, d)); an.append(0.)
    d += bw + gp
for s in np.arange(s0, s1, bw + gp): cs.append((s, d + (bl - bw) / 2)); an.append(math.pi / 2)
d1 = d + bl - bw / 2 + gp - 2 * (bw + gp); P_ = bw + gp                                         # then herringbone, as the carts needed it
NB_ = len(cs); bats = []
for i in range(-20, 260):
    for j in range(-10, 120):
        x0, y0 = i * P_, j * P_; k = (i + j) % 4                                # each square of a 4-cycle belongs to a lying or a standing brick
        if k == 0: cs.append((s0 + x0 + P_, d1 + y0 + P_ / 2)); an.append(0.)
        elif k == 2:
            cs.append((s0 + x0 + P_ / 2, d1 + y0 + P_)); an.append(math.pi / 2)
            if j == 1: bats.append((s0 + x0 + P_ / 2, d1 + 2.5 * P_))           # cut half bricks where the two bonds meet
cs, an = np.array(cs), np.array(an); hb = np.arange(len(cs)) >= NB_; X, Y = w2(cs[:, 0], cs[:, 1]); k = inv(X, Y) & ((~hb) | (cs[:, 1] > d1 + 2 * P_)); cs, an = cs[k], an[k]; cs[:, 1] += .018 * np.sin(cs[:, 0] * .9) * sm(.5, 1.5, cs[:, 1]); cs += r.normal(0, .0015, cs.shape)
blocks('clinkers', cs, np.tile([bl, bw], (len(cs), 1)) * r.uniform(.975, 1.0, (len(cs), 2)), an + r.normal(0, .010, len(cs)), 'paving_brick', 4, 8 if not QUICK else 4, 5 if not QUICK else 3)
bats = np.array(bats); X, Y = w2(bats[:, 0], bats[:, 1]); bats = bats[inv(X, Y)]; bats[:, 1] += .018 * np.sin(bats[:, 0] * .9); blocks('bats', bats, np.full((len(bats), 2), bw * .985), r.normal(0, .010, len(bats)), 'paving_brick', 8, 5, 5)
m, t, p = new('paving_joint'); pos = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; c = mixc(t, smooth(t, noise(t, pos, 1.3, 8, .7), .46, .60), mixc(t, noise(t, pos, 90., 4, .7), (.040, .033, .025), (.105, .088, .066)), mixc(t, noise(t, pos, 60., 4, .7), (.030, .048, .014), (.070, .100, .030))); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .97; M['paving_joint'] = m
SS, DD = np.meshgrid(np.linspace(s0, s1, 700), np.linspace(-.0, 12., 300), indexing='ij'); X, Y = w2(SS, DD); grid('joints', X, Y, Q - .0120 + lie(SS, DD) + .0016 * fbm(SS * 6, DD * 6, 2, 3), M['paving_joint'], dict(pool=0 * SS + .5))
b = Lane(); L = s1 - s0; a, c_ = w2(s0, .0), w2(s1, .0); b.add('bquay', [(*a, -1.5), (*c_, -1.5), (*c_, Q - .05), (*a, Q - .05)], [(0, 1, 2, 3)], [[(0, -1.5), (L, -1.5), (L, Q), (0, Q)]]); b.make('ownwall')
# moss and grass in the joints
GRS = leaf_mat('grass_joint', by([(.070, .125, .028), (.100, .165, .040), (.125, .160, .050)], [(.085, .115, .032), (.140, .140, .050), (.17, .145, .07)], [(.070, .080, .036), (.110, .100, .055), (.09, .09, .04)]), .6, .3); GT = []
for q in range(5):
    g = np.random.default_rng(700 + q); V, F = [], []
    for k in range(16): a = g.uniform(0, 6.28); l = g.uniform(.4, 1.); o_ = np.array([*g.normal(0, .10, 2), 0]); D = np.array([math.cos(a) * g.uniform(.2, .8), math.sin(a) * g.uniform(.2, .8), 1.]); w = np.array([-math.sin(a), math.cos(a), 0]) * .035; i = len(V); V += [o_ - w, o_ + w, o_ + D * l * .55 + w * .7, o_ + D * l * .55 - w * .7, o_ + D * l * [1.5, 1.5, .9]]; F += [(i, i + 1, i + 2, i + 3), (i + 3, i + 2, i + 4)]
    GT.append(raw(f'gt{q}', V, F, GRS, False))
n = 16000; s, d = r.uniform(s0, s1, n), np.where(r.random(n) < .45, r.normal(.50, .012, n), r.uniform(0, 8, n)); X, Y = w2(s, d); k = inv(X, Y) & (r.random(n) < np.clip(.10 + 1.5 * fbm(s / 1.1, d / 1.1, 6, 3), 0, .9)); X, Y, s, d = X[k], Y[k], s[k], d[k]; P = np.stack([X, Y, Q - .010 + lie(s, d)], 1); scatter('grass_joints', P, r.uniform(.018, .050, len(P)), GT, tilt=.3); print('joint grass', len(P))
# leaves the elms have dropped
if not SUMMER:
    DL = leaf_mat('deadleaf', by([], [(.42, .28, .055), (.50, .36, .080), (.30, .17, .045), (.24, .20, .05), (.36, .22, .05), (.18, .10, .04)], [(.13, .085, .045), (.095, .065, .040), (.17, .11, .06)]), .65, .15); LE = []
    for q in range(5):
        g = np.random.default_rng(800 + q); a = np.linspace(0, 1, 9); w = np.sin(np.pi * np.clip(a * .96 + .02, 0, 1)) ** .8 * .36; cu, tw = g.uniform(-.5, .9), g.uniform(-.4, .4); V = [(x - .5, sg * w_, .10 + cu * (x - .5) ** 2 + abs(w_) * g.uniform(.1, .6) + tw * (x - .5) * sg * w_) for x, w_ in zip(a, w) for sg in (-1, 0, 1)]; V = [(x, y if k % 3 != 1 else 0, z) for k, (x, y, z) in enumerate(V)]; LE.append(raw(f'leaf{q}', V, [(3 * i + j, 3 * i + 3 + j, 3 * i + 4 + j, 3 * i + 1 + j) for i in range(8) for j in range(2)], DL))
    n = by(0, 9000, 700); s, d = r.uniform(s0, s1, n), 8.5 * r.random(n) ** 1.1; X, Y = w2(s, d); k = inv(X, Y) & (r.random(n) < np.clip(.28 + 1.3 * fbm(s / 1.6, d / 1.2, 7, 4) + .5 * np.exp(-((d - .62) / .18) ** 2), .03, 1)); X, Y, s, d = X[k], Y[k], s[k], d[k]; P = np.stack([X, Y, Q + lie(s, d) + .004], 1); scatter('fallen', P, r.uniform(.055, .095, len(P)), LE, tilt=.22); print('fallen', len(P))
# a bicycle on its stand, an iron mooring post with a worn rope round it
bpy.context.view_layer.update(); x, y = -3.9, 8.9; park(BK[0], Matrix.Translation((x, y, Q + .004)) @ Matrix.Rotation(math.radians(-24), 4, 'Z') @ Matrix.Rotation(-.09, 4, 'X'))
b = Lane(); x, y = w2(13.1, .27); lathe(b, 'ironblack', (x, y, Q - .01), [(.20, 0), (.20, .025), (.13, .05), (.105, .12), (.10, .22), (.104, .26), (.118, .295), (.145, .322), (.166, .340), (.175, .358), (.174, .376), (.162, .393), (.135, .405), (.09, .412), (0, .415)], 48); b.log('ironblack', (x - .21 * ed[0], y - .21 * ed[1], Q + .20), (x + .21 * ed[0], y + .21 * ed[1], Q + .20), .030, 12, 'ironblack', 0)
for k in range(4): tube(b, 'rope', [(x + (.128 + .004 * (k % 2)) * math.cos(a), y + (.128 + .004 * (k % 2)) * math.sin(a), Q + .075 + k * .024 + .004 * math.sin(a * 2 + k)) for a in np.linspace(0, 6.28, 30, endpoint=False)], .0125, 6, True)
b.make('mooringpost'); lamp('lampNear', (-7.5, 3.5, Q + 4.0), 800, (1., .60, .28), .14); lamp('lampNear2', (6.5, 1.0, Q + 4.0), 700, (1., .60, .28), .14)
