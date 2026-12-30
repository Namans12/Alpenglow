# ---------- the far shore ----------
d = dict(np.load(f'{OUT}/mtn.npz')); m, t, p = new('mountain'); g = nd(t, 'ShaderNodeNewGeometry'); pos = g.outputs['Position']; el = at('elev'); n1 = noise(t, pos, .0022, 9, .62); n2 = noise(t, pos, .012, 8, .65); n3 = noise(t, pos, .06, 6, .65)
nz = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Normal'], nz.inputs[0]); steep = smooth(t, nz.outputs[2], .74, .58)
wood = mixc(t, ramp(t, n2, [(.35, 0.), (.65, 1.)]), by((.014, .025, .009), (.024, .021, .015), (.034, .026, .011)), by((.028, .044, .015), (.050, .041, .029), (.064, .046, .018))); meadow = mixc(t, n3, by((.085, .105, .036), (.115, .105, .062)), by((.13, .14, .055), (.16, .14, .09)))
c = mixc(t, smooth(t, noise(t, pos, .0045, 8, .62), .70, .76), wood, meadow); c = mixc(t, ramp(t, mth(t, 'DIVIDE', el, 3000.), [(.010, 0.), (.024, 1.)]), meadow, c); high = smooth(t, mth(t, 'ADD', el, mth(t, 'MULTIPLY', mth(t, 'SUBTRACT', n1, .5), 700.)), 1250., 1600.); c = mixc(t, high, c, mixc(t, n2, by((.075, .085, .04), (.11, .095, .06)), by((.12, .12, .065), (.15, .13, .09))))
c = mixc(t, mth(t, 'MULTIPLY', steep, smooth(t, n2, .50, .62)), c, mixc(t, n3, (.13, .125, .115), (.24, .23, .21)))                                   # limestone cliffs
if WIN: c = mixc(t, smooth(t, mth(t, 'ADD', el, mth(t, 'MULTIPLY', mth(t, 'SUBTRACT', n2, .5), 420.)), 800., 1060.), c, (.80, .83, .88))               # snow stays on the tops
t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .95; p.inputs['Specular IOR Level'].default_value = .1; bp = nd(t, 'ShaderNodeBump'); bp.inputs['Distance'].default_value = 5.; bp.inputs['Strength'].default_value = .4; t.links.new(n3, bp.inputs['Height']); t.links.new(bp.outputs[0], p.inputs['Normal'])
q_ = (slice(None, None, 2), slice(None, None, 2)); grid('mountain', d['X'][q_], d['Y'][q_], d['Z'][q_], m, dict(elev=d['elev'][q_], conc=d['conc'][q_]))  # half the survey mesh: woods hide the rest
LEAF = [(.040, .066, .018), (.062, .090, .026), (.050, .074, .022), (.085, .105, .034)] if SEASON == 'summer' else [(.115, .062, .017), (.150, .098, .024), (.060, .068, .020), (.095, .042, .015), (.046, .064, .020)] if AUT else [(.072, .057, .041), (.092, .074, .053), (.060, .050, .038), (.040, .050, .025)]
far = leaf_mat('far_leaf', LEAF, .9, .25); BL, BN = [], []
for q in range(8):
    T_ = Tree([(1.5, (2.2, 4.2), 5, .9, .0), (.8, (.9, 1.7), 3, .8, 0.)], 30 + q); T_.grow(smooth_path([(0, 0, -.5), (.1, 0, 2.5), (.2, .1, 5.5), (0, .2, 9.5)], .6), .2, .04); P = T_.buds(.55 if q < 4 else .16, .28); r = np.random.default_rng(q); V, F = [], []
    for c_ in P[r.permutation(len(P))[:1300 if q < 4 else 6500]]:
        a = unit3(r.normal(0, 1, 3)); b_ = unit3(np.cross(a, r.normal(0, 1, 3))); s = r.uniform(.30, .55) * by(1.3, 1.05, 1.3) * (1 if q < 4 else .42); i = len(V); V += [c_ - a * s, c_ + b_ * s * .8, c_ + a * s, c_ - b_ * s * .8]; F.append((i, i + 1, i + 2, i + 3))
    (BL if q < 4 else BN).append(raw(f'broad{q}', V, F, far, False))
f = np.load(f'{OUT}/forest.npz'); FP, FS = f['P'], f['S']; dd = np.hypot(FP[:, 0], FP[:, 1]); k = rng.random(len(FP)) < np.clip(3200 / dd, .30, .95); FP, FS, dd = FP[k], FS[k] * np.clip(dd[k] / 2600, 1, 1.6), dd[k]; con_ = vn(FP[:, 0] / 330, FP[:, 1] / 330, 2) * .6 + rng.normal(0, .2, len(FP)) > by(.30, .12)
# trees behind a ridge are seen neither from the terrace nor in the lake: leave them out
RR = np.hypot(d['X'], d['Y']); AZ = np.arctan2(d['X'][:, 0], d['Y'][:, 0]); o_ = np.argsort(AZ); ia = o_[np.clip(np.searchsorted(AZ[o_], np.arctan2(FP[:, 0], FP[:, 1])), 0, len(AZ) - 1)]; ir = np.clip(np.searchsorted(RR[0], np.hypot(FP[:, 0], FP[:, 1])) - 2, 0, RR.shape[1] - 1); see = np.zeros(len(FP), bool)
for e_ in (EYE, -EYE): hz_ = np.maximum.accumulate((d['Z'] - e_) / RR, axis=1); see |= (FP[:, 2] + 16 * FS - e_) / np.hypot(FP[:, 0], FP[:, 1]) > hz_[ia, ir]
see &= np.abs(np.arctan2(FP[:, 0], FP[:, 1])) < math.radians(30.5); FP, FS, con_ = FP[see], FS[see], con_[see]
fir2 = lib('fir_tree_01', [f'fir_tree_01_{k}_LOD2' for k in 'abc']); scatter('forest', FP[con_], FS[con_] * .8, fir2, tilt=.03); scatter('broadleaf', FP[~con_] - [0, 0, 2.2], FS[~con_] * 1.10, BL, tilt=.05); print('far trees', len(FP))

# ---------- villages: plaster boxes under clay roofs, with real little windows ----------
def housemat(n, wall, lit):
    m, t, p = new(n); uv = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(nd(t, 'ShaderNodeTexCoord').outputs['UV'], uv.inputs[0]); fr = lambda s, k: mth(t, 'FRACT', mth(t, 'DIVIDE', s, k)); inr = lambda s, a, b_: mth(t, 'MULTIPLY', mth(t, 'GREATER_THAN', s, a), mth(t, 'LESS_THAN', s, b_)); U, V_ = uv.outputs[0], uv.outputs[1]
    rows = inr(fr(V_, 3.1), .30, .76); w = mth(t, 'MULTIPLY', inr(fr(U, 2.7), .36, .68), rows); sh = mth(t, 'MULTIPLY', inr(fr(U, 2.7), .20, .84), rows); cell = nd(t, 'ShaderNodeTexWhiteNoise', noise_dimensions='3D'); cb = nd(t, 'ShaderNodeCombineXYZ'); rn = nd(t, 'ShaderNodeAttribute', attribute_name='rnd').outputs['Fac']
    for q, s in ((0, mth(t, 'FLOOR', mth(t, 'DIVIDE', U, 2.7))), (1, mth(t, 'FLOOR', mth(t, 'DIVIDE', V_, 3.1))), (2, mth(t, 'MULTIPLY', rn, 97.))): t.links.new(s, cb.inputs[q])
    t.links.new(cb.outputs[0], cell.inputs[0]); on = mth(t, 'MULTIPLY', w, mth(t, 'LESS_THAN', cell.outputs[0], lit)); pos = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; c = mixc(t, 1., ramp(t, rn, wall), ramp(t, noise(t, pos, .5, 8, .68), [(.3, .72), (.7, 1.15)]), 'MULTIPLY')
    c = mixc(t, sh, c, ramp(t, rn, [(0, (.055, .075, .05)), (.5, (.12, .08, .05)), (1, (.07, .09, .085))])); t.links.new(mixc(t, w, c, (.035, .04, .045)), p.inputs['Base Color']); p.inputs['Roughness'].default_value = .8; emit(t, p, mixc(t, on, (0., 0., 0.), mixc(t, rn, (1., .54, .22), (1., .74, .45))), 5.); m.cycles.emission_sampling = 'NONE'; return m
M['house'] = housemat('house', [(0, (.52, .32, .18)), (.2, (.62, .50, .32)), (.4, (.50, .27, .19)), (.55, (.68, .62, .50)), (.75, (.60, .44, .25)), (1, (.72, .69, .62))], .36)
m, t, p = new('cotto'); pos = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; c = mixc(t, 1., ramp(t, nd(t, 'ShaderNodeAttribute', attribute_name='rnd').outputs['Fac'], [(0, (.22, .10, .06)), (.5, (.29, .135, .08)), (1, (.25, .15, .105))]), ramp(t, noise(t, pos, 1.1, 9, .72), [(.3, .5), (.7, 1.3)]), 'MULTIPLY'); uv = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(nd(t, 'ShaderNodeTexCoord').outputs['UV'], uv.inputs[0]); rib = mth(t, 'SINE', mth(t, 'MULTIPLY', uv.outputs[0], 21.)); c = mixc(t, 1., c, ramp(t, rib, [(0., .62), (.6, 1.1)]), 'MULTIPLY'); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .9; M['cotto'] = m
m, t, p = new('streetlamp'); p.inputs['Base Color'].default_value = (.6, .6, .55, 1); emit(t, p, (1., .60, .28), 60.); M['streetlamp'] = m
vb = B()
def prism(mat, roof, x, y, z, L, W_, h, rz, gable, hip=.0, deep=3.):
    R = np.array([[math.cos(rz), -math.sin(rz)], [math.sin(rz), math.cos(rz)]]); pt = lambda u, v, w_: (*(R @ [u, v] + [x, y]), z + w_); a, c_ = L / 2, W_ / 2; ox = rnd.randrange(40) * 2.7
    for (u0, v0), (u1, v1), ln in (((-a, -c_), (a, -c_), L), ((a, -c_), (a, c_), W_), ((a, c_), (-a, c_), L), ((-a, c_), (-a, -c_), W_)): n_ = max(1, round(ln / 2.7)) * 2.7; vb.add(mat, [pt(u0, v0, -deep), pt(u1, v1, -deep), pt(u1, v1, h), pt(u0, v0, h)], [(0, 1, 2, 3)], [[(ox, -deep), (ox + n_, -deep), (ox + n_, h), (ox, h)]])
    e = .55; r_ = a + e - hip * (c_ + e); q = [pt(-a - e, -c_ - e, h - .1), pt(a + e, -c_ - e, h - .1), pt(a + e, c_ + e, h - .1), pt(-a - e, c_ + e, h - .1), pt(-r_, 0, h + gable), pt(r_, 0, h + gable)]; sl = math.hypot(c_, gable)
    vb.add(roof, q, [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4)], [[(0, 0), (L, 0), (L, sl), (0, sl)]] * 2 + [[(0, 0), (W_, 0), (W_ / 2, sl)]] * 2)
    if not hip: vb.add(mat, [pt(-a, -c_, h), pt(-a, c_, h), pt(-a, 0, h + gable - .1), pt(a, -c_, h), pt(a, c_, h), pt(a, 0, h + gable - .1)], [(0, 1, 2), (3, 4, 5)], [[(0, 0)] * 3] * 2)
H = np.load(f'{OUT}/town.npz')['P']
for x, y, z in H: prism('house', 'cotto', x, y, z, rnd.uniform(9, 14), rnd.uniform(8.5, 11), 3.1 * rnd.choice((2, 2, 2, 3, 3, 4)), -math.atan2(x, y) + rnd.choice((0, .5, math.pi / 2, 1.1)) + rnd.uniform(-.25, .25), rnd.uniform(2.2, 3.4), rnd.choice((0, .8)))
for a_ in np.radians(np.arange(-31, 31, .5)):                                       # lamps along the far promenade
    row = np.abs(np.arctan2(d['X'][:, 0], d['Y'][:, 0]) - a_).argmin(); j = int(np.argmax(d['elev'][row] > 2.5))
    if j and rnd.random() < .6: vb.box('streetlamp', (d['X'][row, j + 2], d['Y'][row, j + 2], d['Z'][row, j + 2] + 5.), (.6, .6, .6))

# ---------- our shore ----------
def shore(y): return np.interp(y, [-50, 0, 30, 60, 100, 160, 230, 300, 350, 395, 425, 450, 480, 560], [38, 34, 31, 27, 22, 19, 24, 41, 62, 74, 72, 58, 20, -160]) + 1.6 * vn(np.asarray(y) / 21., .4, 1) + .7 * vn(np.asarray(y) / 6.5, 2.7, 2)
def land(x, y):
    q = shore(y) - x; c = np.clip(q, 0, None); base = 1.1 * sm(0, 1.2, q) + 9.5 * sm(0, 30, q) * (1 - .45 * sm(250, 330, y)) + 150 * (1 - np.exp(-np.clip(q - 24, 0, None) * .30 / 150)) * sm(50, 190, y) * (1 - .25 * sm(300, 400, y)) + 60 * (1 - np.exp(-np.clip(q - 70, 0, None) * .2 / 60)) * sm(20, 80, y)
    z = np.where(q > 0, base + (.9 * fbm(x / 26., y / 26., 0) + .25 * fbm(x / 5., y / 5., 3)) * sm(2, 14, q), q * .35)
    gx, gy = L2(x, y); lawn = T - 1.9 - 3.2 * sm(34, 100, gy) - 2.5 * sm(100, 170, gy); z = z + (lawn - z) * sm(17., 12., np.abs(gx - AXIS)) * sm(26, 30, gy) * sm(165, 110, gy)
    under = np.maximum(np.maximum(gx - 8.1, gy - 29.8), -40 - gx); k = sm(2.2, 0., under); z = z + (np.minimum(z, T - 2.2) - z) * sm(9., 1.5, under) ; return z + (T - .35 - z) * sm(.45, .1, under)
gx_ = np.concatenate([np.linspace(-420, -60, 130), np.linspace(-59, 84, 360)]); gy_ = np.concatenate([np.linspace(2, 60, 230), np.linspace(60.7, 600, 400)]); X, Y = np.meshgrid(gx_, gy_, indexing='ij'); Z = land(X, Y)
m, t, p = new('ground'); g = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; n2 = noise(t, g, .16, 8, .65); c = mixc(t, ramp(t, noise(t, g, .5), [(.38, 0.), (.62, 1.)]), tex(t, 'leafy_grass', 'Diffuse', g, .35), tex(t, 'forest_floor', 'Diffuse', g, .3)); c = mixc(t, 1., c, by((.23, .33, .20), (.60, .54, .42), (.52, .44, .24)), 'MULTIPLY'); c = mixc(t, at('lawn'), c, mixc(t, n2, by((.030, .042, .015), (.068, .070, .032), (.040, .058, .016)), by((.052, .066, .027), (.092, .088, .045), (.070, .080, .025))))
c = mixc(t, at('beach'), c, mixc(t, 1., tex(t, 'river_small_rocks', 'Diffuse', g, .5), (.75, .72, .66), 'MULTIPLY')); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .92; bp = nd(t, 'ShaderNodeBump'); bp.inputs['Distance'].default_value = .06; t.links.new(tex(t, 'forest_floor', 'Displacement', g, .4), bp.inputs['Height']); t.links.new(bp.outputs[0], p.inputs['Normal'])
LX, LY = L2(X, Y); grid('ground', X, Y, Z, m, dict(beach=1 - sm(.5, 1.0, Z + .3 * vn(X / 3, Y / 3, 6)), lawn=sm(7.5, 6.8, np.abs(LX - AXIS)) * sm(29, 31, LY) * sm(170, 150, LY)))
gz = lambda x, y: land(np.asarray(x, float), np.asarray(y, float))
def field(n, x0, x1, y0, y1, ok):
    x, y = rng.uniform(x0, x1, n), rng.uniform(y0, y1, n); k = np.abs(x) < y * .60 + 3; x, y = x[k], y[k]; z = gz(x, y); k = rng.random(len(x)) < ok(x, y, z); return np.stack([x[k], y[k], z[k]], 1)
# the village on the point, with its bell tower
VP = []
for _ in range(900):
    y = rnd.uniform(300, 432); x = float(shore(y)) - rnd.uniform(7, 62); z = float(gz(x, y))
    if z > 1.4 and all((x - a) ** 2 + (y - b) ** 2 > 12.5 ** 2 for a, b in VP) and math.hypot(x - 50, y - 372) > 15: VP.append((x, y)); prism('house', 'cotto', x, y, z, rnd.uniform(9, 14), rnd.uniform(8, 10), 3.1 * rnd.choice((2, 3, 3, 4)), -math.atan2(x, y) + rnd.choice((0, 0, math.pi / 2)) + rnd.uniform(-.15, .15), rnd.uniform(1.3, 2.), rnd.choice((0, 0, .8)), 6.)
    if len(VP) > 34: break
cx_, cy_ = 50., 372.; cz_ = float(gz(cx_, cy_)); M['belfry'] = stone('belfry', (.98, .86, .70), .1, .6, .12); M['shade'] = flat('shade', (.03, .028, .025), 1.); th_ = -math.atan2(cx_, cy_); e_ = Euler((0, 0, th_ + .3)); Rm = e_.to_matrix()
vb.box('belfry', (cx_, cy_, cz_ + 8), (4.6, 4.6, 24), e_); [vb.box('belfry', (cx_, cy_, cz_ + q), (5.1, 5.1, .45), e_) for q in (7., 13.5, 20.1, 25.)]
for sx in (-1, 1):
    for sy in (-1, 1): vb.box('belfry', Vector((cx_, cy_, cz_ + 22.5)) + Rm @ Vector((sx * 1.8, sy * 1.8, 0)), (1., 1., 4.8), e_)
vb.box('shade', (cx_, cy_, cz_ + 22.5), (2.4, 2.4, 4.6), e_); cp_ = [Vector((cx_, cy_, cz_ + 25.2)) + Rm @ Vector((a * 2.7, b_ * 2.7, 0)) for a, b_ in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [Vector((cx_, cy_, cz_ + 31.))]; vb.add('cotto', cp_, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], [[(0, 0), (5, 0), (2.5, 6)]] * 4)
prism('belfry', 'cotto', cx_ - 10, cy_ + 5, cz_, 17, 9.5, 9.5, th_ + .3, 3.2, 0, 6.)
for y in np.arange(306, 424, 11.): x = float(shore(y)) - 3.5; vb.box('streetlamp', (x, y, float(gz(x, y)) + 4.2), (.34, .34, .34)); vb.box('shade', (x, y, float(gz(x, y)) + 2.), (.1, .1, 4.4))
for y in (268., 214., 176.): x = float(shore(y)) - rnd.uniform(24, 48); prism('house', 'cotto', x, y, float(gz(x, y)), 14, 10, 6.2, -math.atan2(x, y) + .2, 1.9, .8, 6.)   # farmhouses up the slope
vb.make('village')
l = bpy.data.lights.new('lampBelfry', 'POINT'); l.energy = 5200; l.color = (1, .66, .34); l.shadow_soft_size = .6
for q in ((-9, -14, 5.), (9, -13, 5.)): o = bpy.data.objects.new('lampBelfry', l); o.location = (cx_ + q[0], cy_ + q[1], cz_ + q[2]); C.objects.link(o)
