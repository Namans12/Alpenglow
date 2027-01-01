# ---------- the Aravalli hills across the lake ----------
d = dict(np.load(f'{OUT}/mtn.npz')); q_ = (slice(None, None, 4 if QUICK else 2), slice(None, None, 4 if QUICK else 2)); d = {k: (v[q_] if v.ndim == 2 else v) for k, v in d.items()}
m, t, p = new('mountain'); g = nd(t, 'ShaderNodeNewGeometry'); pos = g.outputs['Position']; el = at('elev'); con = at('conc'); n1, n2, n3 = noise(t, pos, .0024, 9, .62), noise(t, pos, .013, 9, .66), noise(t, pos, .065, 7, .68); nz = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Normal'], nz.inputs[0]); nz = nz.outputs[2]
rock = mixc(t, n2, (.135, .098, .070), (.27, .205, .150)); grass = mixc(t, n3, by((.060, .088, .024), (.175, .130, .068)), by((.105, .130, .040), (.285, .215, .120))); scrub = mixc(t, n2, by((.020, .038, .010), (.052, .050, .026)), by((.044, .068, .018), (.088, .076, .040)))
c = mixc(t, smooth(t, mth(t, 'ADD', n2, mth(t, 'MULTIPLY', n1, .5)), .64, .80), grass, scrub); steep = smooth(t, nz, .88, .72); c = mixc(t, mth(t, 'MULTIPLY', steep, smooth(t, n3, .42, .60)), c, rock)
c = mixc(t, smooth(t, mth(t, 'ADD', con, mth(t, 'MULTIPLY', mth(t, 'SUBTRACT', n3, .5), 6.)), 1.0, 5.), c, mixc(t, .5, scrub, c)); c = mixc(t, smooth(t, mth(t, 'ADD', el, mth(t, 'MULTIPLY', mth(t, 'SUBTRACT', n3, .5), 7.)), 9., 3.), c, by((.055, .068, .026), (.120, .096, .058)))
t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .95; p.inputs['Specular IOR Level'].default_value = .1; bp = nd(t, 'ShaderNodeBump'); bp.inputs['Distance'].default_value = 11.; bp.inputs['Strength'].default_value = .7; t.links.new(mth(t, 'ADD', n3, mth(t, 'MULTIPLY', n2, .6)), bp.inputs['Height']); t.links.new(bp.outputs[0], p.inputs['Normal'])
grid('mountain', d['X'], d['Y'], d['Z'], m, dict(elev=d['elev'], conc=d['conc']))
# ---------- scrub on the slopes, gardens by the water ----------
far = leaf_mat('far_leaf', by([(.030, .055, .012), (.050, .082, .020), (.038, .066, .015), (.072, .100, .028)], [(.052, .058, .022), (.078, .076, .034), (.040, .050, .018), (.110, .092, .050), (.062, .064, .026)]), .9, .25); BL, SCR = [], []
for q in range(6):
    T_ = Tree([(1.5, (2.2, 4.4), 5, 1.0, .0), (.8, (.9, 1.8), 3, .8, 0.)], 30 + q); T_.grow(smooth_path([(0, 0, -.5), (.1, 0, 2.2), (.2, .1, 4.6), (0, .2, 7.6)], .6), .2, .04); P = T_.buds(.05, .55); r = np.random.default_rng(q); V, F = [], []
    for c_ in P[r.permutation(len(P))[:420 if q % 2 else 1000]]:
        a = unit3(r.normal(0, 1, 3)); b_ = unit3(np.cross(a, r.normal(0, 1, 3))); s = r.uniform(.22, .50) * (1.25 if q % 2 else 1.); i = len(V); V += [c_ - a * s, c_ + b_ * s * .8, c_ + a * s, c_ - b_ * s * .8]; F.append((i, i + 1, i + 2, i + 3))
    print('tree', q, len(F)); (SCR if q % 2 else BL).append(raw(f'broad{q}', V, F, far, False))
f = np.load(f'{OUT}/forest.npz'); FP, FS = f['P'], f['S']; dd = np.hypot(FP[:, 0], FP[:, 1]); k = (rng.random(len(FP)) < np.clip(2600 / dd, .2, .75) * (.35 if QUICK else 1)) & (np.abs(FP[:, 0]) < FP[:, 1] * TH / 2 + 30); FP, FS, dd = FP[k], FS[k], dd[k]; flat_ = FP[:, 2] < 14
scatter('scrub', FP[~flat_] - [0, 0, .6], FS[~flat_] * np.clip(dd[~flat_] / 2600, .55, 1.25) * .62, SCR, tilt=.08); scatter('gardens', FP[flat_] - [0, 0, .8], FS[flat_] * rng.uniform(.9, 1.7, flat_.sum()), BL, tilt=.05); print('far trees', len(FP))
n_ = d['X'].shape[0]; row = np.repeat(np.arange(0, n_), 2 if not QUICK else 1); j = np.argmax(d['elev'][row] > 1.55, 1) + rng.integers(0, 4, len(row)); ok = (j > 4) & (j < d['X'].shape[1] - 8) & (rng.random(len(row)) < .30 + .62 * (vn(row / (n_ / 26.), 3.3, 5) > -.15)); row, j = row[ok], j[ok]
scatter('waterfront', np.stack([d['X'][row, j] + rng.uniform(-3, 3, len(row)), d['Y'][row, j], d['Z'][row, j] - .6], 1), rng.uniform(.8, 2.1, len(row)), BL, tilt=.06)
# ---------- the white town round the lake ----------
def housemat(n, wall, lit):
    m, t, p = new(n); uv = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(nd(t, 'ShaderNodeTexCoord').outputs['UV'], uv.inputs[0]); U, V_ = uv.outputs[0], uv.outputs[1]; fr = lambda s, k: mth(t, 'FRACT', mth(t, 'DIVIDE', s, k)); inr = lambda s, a, b_: mth(t, 'MULTIPLY', mth(t, 'GREATER_THAN', s, a), mth(t, 'LESS_THAN', s, b_))
    w = mth(t, 'MULTIPLY', inr(fr(U, 2.8), .34, .68), inr(fr(V_, 3.2), .28, .74)); cell = nd(t, 'ShaderNodeTexWhiteNoise', noise_dimensions='3D'); cb = nd(t, 'ShaderNodeCombineXYZ'); rn = nd(t, 'ShaderNodeAttribute', attribute_name='rnd').outputs['Fac']
    for q, s in ((0, mth(t, 'FLOOR', mth(t, 'DIVIDE', U, 2.8))), (1, mth(t, 'FLOOR', mth(t, 'DIVIDE', V_, 3.2))), (2, mth(t, 'MULTIPLY', rn, 97.))): t.links.new(s, cb.inputs[q])
    t.links.new(cb.outputs[0], cell.inputs[0]); on = mth(t, 'MULTIPLY', w, mth(t, 'LESS_THAN', cell.outputs[0], lit)); ledge = inr(fr(V_, 3.2), .93, .999); pos = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; c = mixc(t, 1., ramp(t, rn, wall), ramp(t, noise(t, stretch(t, pos, (1., 1., .25)), .5, 8, .68), [(.3, .66), (.7, 1.12)]), 'MULTIPLY'); c = mixc(t, mth(t, 'MULTIPLY', ledge, .5), c, (.10, .09, .075))
    t.links.new(mixc(t, w, c, (.045, .042, .040)), p.inputs['Base Color']); p.inputs['Roughness'].default_value = .85; emit(t, p, mixc(t, on, (0., 0., 0.), mixc(t, rn, (1., .58, .26), (1., .80, .55))), 5.); m.cycles.emission_sampling = 'NONE'; return m
WALL = [(0, (.62, .59, .53)), (.35, (.70, .68, .63)), (.55, (.60, .50, .36)), (.75, (.66, .63, .58)), (.9, (.50, .40, .30)), (1, (.46, .50, .52))]; M['house'] = housemat('house', WALL, .26); M['hotel'] = housemat('hotel', [(0, (.70, .66, .58)), (.5, (.76, .73, .67)), (1, (.66, .56, .42))], .40); M['roof'] = flat('roof', (.30, .27, .23), .95)
H_ = np.load(f'{OUT}/town.npz')['P']; b = B()
def prism(mat, x, y, z, L, W_, h, rz, par=.9):
    R = np.array([[math.cos(rz), -math.sin(rz)], [math.sin(rz), math.cos(rz)]]); pt = lambda u, v, w_: (*(R @ [u, v] + [x, y]), z + w_); a, c_ = L / 2, W_ / 2; ox = rnd.randrange(40) * 2.8
    for (u0, v0), (u1, v1), ln in (((-a, -c_), (a, -c_), L), ((a, -c_), (a, c_), W_), ((a, c_), (-a, c_), L), ((-a, c_), (-a, -c_), W_)): b.add(mat, [pt(u0, v0, -3), pt(u1, v1, -3), pt(u1, v1, h + par), pt(u0, v0, h + par)], [(0, 1, 2, 3)], [[(ox, -3), (ox + ln, -3), (ox + ln, h + par), (ox, h + par)]])
    b.add('roof', [pt(-a, -c_, h), pt(a, -c_, h), pt(a, c_, h), pt(-a, c_, h)], [(0, 1, 2, 3)], [[(0, 0)] * 4])
R_ = np.hypot(H_[:, 0], H_[:, 1]); far_ = R_ > 680
for (x, y, z), ok in zip(H_, far_):
    if not ok or abs(x) > y * TH / 2 + 30: continue
    near_ = math.hypot(x, y) < 1900 and rnd.random() < .22; fl = rnd.choice((2, 3, 3, 4) if near_ else (1, 2, 2, 3)); w, l = (rnd.uniform(14, 28), rnd.uniform(10, 15)) if near_ else (rnd.uniform(8, 14), rnd.uniform(7, 11)); rz = -math.atan2(x, y) + rnd.choice((0, 0, .5, -.4)) + rnd.uniform(-.2, .2); prism('hotel' if near_ else 'house', x, y, z, w, l, 3.2 * fl, rz)
    if rnd.random() < .6: prism('house', x + rnd.uniform(-w, w) * .25, y + 1, z + 3.2 * fl, w * .4, l * .5, 3.2, rz, .3)
m, t, p = new('streetlight'); p.inputs['Base Color'].default_value = (.6, .6, .55, 1); emit(t, p, (1., .70, .40), 60.); m.cycles.emission_sampling = 'NONE'; M['streetlight'] = m
for a_ in np.radians(np.arange(-31, 31, .36)):                                  # lamps along the lakeside road
    row = np.abs(np.arctan2(d['X'][:, 0], d['Y'][:, 0]) - a_).argmin(); j = int(np.argmax(d['elev'][row] > 1.7))
    if j and rnd.random() < .7: x, y, z = d['X'][row, j + 1], d['Y'][row, j + 1], d['Z'][row, j + 1]; b.box('streetlight', (x, y, z + 5.5), (.5, .5, .5))
b.make('town')
