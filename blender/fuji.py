"""Mount Fuji across Lake Kawaguchi: blender -b --factory-startup --python fuji.py -- <assets> <out> <spring|summer|autumn|winter>"""
import os, sys
for f in ('kit.py', 'tree.py'): exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), f), encoding='utf8').read())
SEASON = sys.argv[-1]; IX = ('spring', 'summer', 'autumn', 'winter').index(SEASON); by = lambda *v: v[IX]
at = lambda n: nd(t, 'ShaderNodeAttribute', attribute_name=n).outputs['Fac']
EYE = 2.85; DECK = 1.2; HF = 58.
def lampglow(t, p, col, power):
    """light that bake.py switches on only for the lamp layer, through the value node called LAMP"""
    v = nd(t, 'ShaderNodeValue', name='LAMP', label='LAMP'); v.outputs[0].default_value = 0.; k = mth(t, 'MULTIPLY', v.outputs[0], power)
    if isinstance(col, tuple): p.inputs['Emission Color'].default_value = (*col, 1)
    else: t.links.new(col, p.inputs['Emission Color'])
    t.links.new(k, p.inputs['Emission Strength'])
def recolour(objs, hue, sat, val, tint=(1, 1, 1)):
    seen = set()
    for mm in {o.data.materials[0] for o in objs}:
        for tt in [mm.node_tree] + [n.node_tree for n in mm.node_tree.nodes if n.type == 'GROUP' and n.node_tree]:
            if tt in seen: continue
            seen.add(tt)
            for bs in [n for n in tt.nodes if n.type in ('BSDF_PRINCIPLED', 'BSDF_TRANSLUCENT')]:
                i = bs.inputs['Base Color' if bs.type == 'BSDF_PRINCIPLED' else 'Color']; h = nd(tt, 'ShaderNodeHueSaturation'); h.inputs['Hue'].default_value = hue; h.inputs['Saturation'].default_value = sat; h.inputs['Value'].default_value = val
                if i.links: tt.links.new(i.links[0].from_socket, h.inputs['Color'])
                else: h.inputs['Color'].default_value = i.default_value
                tt.links.new(mixc(tt, 1., h.outputs[0], tint, 'MULTIPLY'), i)

# ---------- materials ----------
M.update(plank=surf('plank', 'wood_planks_grey', .6, (1.45, 1.36, 1.25), .6, var=.3), rail=surf('rail', 'wood_planks_grey', (.42, .6, 1), (1.02, .94, .85), .6, var=.16), end=flat('end', (.2, .16, .12)), dark=flat('dark', (.035, .025, .02), .6))
m, t, p = new('paper'); p.inputs['Base Color'].default_value = (.82, .76, .64, 1); p.inputs['Roughness'].default_value = .8; lampglow(t, p, (1., .60, .27), 5.); M['paper'] = m
m, t, p = new('cherry_bark'); co = nd(t, 'ShaderNodeTexCoord').outputs['Object']; mp = nd(t, 'ShaderNodeMapping'); mp.inputs['Scale'].default_value = (9, 9, 34); t.links.new(co, mp.inputs[0]); n1 = noise(t, mp.outputs[0], 1., 8, .7); c = ramp(t, n1, [(.3, (.030, .023, .021)), (.55, (.075, .058, .052)), (.75, (.15, .125, .115))])
c = mixc(t, ramp(t, noise(t, co, 3., 8, .7), [(.6, 0.), (.75, .5)]), c, (.12, .14, .09)); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .7; bp = nd(t, 'ShaderNodeBump'); bp.inputs['Distance'].default_value = .012; t.links.new(n1, bp.inputs['Height']); t.links.new(bp.outputs[0], p.inputs['Normal']); BARK = m

# ---------- far country: the real slopes of Fuji ----------
d = np.load(f'{OUT}/mtn.npz'); m, t, p = new('mountain'); g = nd(t, 'ShaderNodeNewGeometry'); pos = g.outputs['Position']; el = at('elev'); nz = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Normal'], nz.inputs[0]); nz = nz.outputs[2]
n1 = noise(t, pos, .0022, 9, .62); n2 = noise(t, pos, .012, 8, .65); n3 = noise(t, pos, .06, 6, .65); con = at('conc'); rad = at('gully')
rock = mixc(t, n2, by((.060, .046, .042), (.070, .047, .040), (.070, .049, .042), (.060, .048, .045)), by((.105, .082, .074), (.120, .082, .070), (.118, .085, .074), (.105, .086, .08)))
wood = mixc(t, ramp(t, n2, [(.35, 0.), (.65, 1.)]), (.017, .027, .014), by((.046, .050, .030), (.034, .054, .020), (.085, .058, .024), (.052, .048, .036)))
meadow = mixc(t, n3, by((.13, .12, .06), (.075, .10, .032), (.15, .12, .05), (.15, .125, .08)), by((.19, .17, .10), (.11, .13, .045), (.20, .155, .075), (.2, .17, .115)))
elk = mth(t, 'DIVIDE', mth(t, 'ADD', el, mth(t, 'ADD', mth(t, 'MULTIPLY', mth(t, 'SUBTRACT', n1, .5), 620.), mth(t, 'MULTIPLY', rad, -170.))), 3000.)
c = mixc(t, ramp(t, elk, [(.008, 0.), (.018, 1.)]), meadow, wood); c = mixc(t, ramp(t, elk, [(.44, 0.), (.56, 1.)]), c, rock)
c = mixc(t, ramp(t, mth(t, 'ADD', mth(t, 'DIVIDE', el, 16.), mth(t, 'MULTIPLY', mth(t, 'SUBTRACT', n3, .5), .5)), [(.3, .85), (.75, 0.)]), c, by((.060, .054, .032), (.040, .056, .020), (.075, .052, .026), (.070, .056, .036)))  # reeds and scrub at the water
snow = mth(t, 'ADD', mth(t, 'DIVIDE', el, 3000.), mth(t, 'ADD', mth(t, 'MULTIPLY', rad, .115), mth(t, 'MULTIPLY', mth(t, 'SUBTRACT', n2, .5), .16))); lo = by(.545, 1.25, .80, .47)
c = mixc(t, ramp(t, snow, [(min(lo, .99), 0.), (min(lo + .075, 1.), 1.)] if lo < 1 else [(0., 0.), (1., 0.)]), c, mixc(t, n1, (.80, .83, .88), (.90, .92, .95)))
t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .95; p.inputs['Specular IOR Level'].default_value = .1; bp = nd(t, 'ShaderNodeBump'); bp.inputs['Distance'].default_value = 5.; bp.inputs['Strength'].default_value = .4; t.links.new(n3, bp.inputs['Height']); t.links.new(bp.outputs[0], p.inputs['Normal'])
# erosion gullies run straight down the cone from the summit
i = np.unravel_index(d['Z'].argmax(), d['Z'].shape); fx, fy = d['X'][i], d['Y'][i]; ang = np.arctan2(d['Y'] - fy, d['X'] - fx); dist = np.hypot(d['X'] - fx, d['Y'] - fy); gu = vn(ang * 26 + 1.2 * vn(dist / 900, ang * 4, 2), dist / 5200, 1) * .55 + vn(ang * 61 + .8 * vn(dist / 500, ang * 9, 4), dist / 3100, 3) * .45; cone = sm(700, 1500, d['elev']) * sm(9500, 6000, dist)
Z = d['Z'] - 26 * np.clip(-gu, 0, 1) * cone * sm(100, 700, dist); print('summit at', round(float(fx)), round(float(fy)))
grid('mountain', d['X'], d['Y'], Z, m, dict(elev=d['elev'], conc=d['conc'], gully=-gu * cone))

# ---------- woods and town on the far shore ----------
f = np.load(f'{OUT}/forest.npz'); FP, FS = f['P'], f['S']; dd = np.hypot(FP[:, 0], FP[:, 1]); k = rng.random(len(FP)) < np.clip(3300 / dd, .22, .8); FP, FS, dd = FP[k], FS[k] * np.clip(dd[k] / 3300, 1, 1.75), dd[k]; con_ = vn(FP[:, 0] / 330, FP[:, 1] / 330, 2) * .6 + vn(FP[:, 0] / 90, FP[:, 1] / 90, 3) * .4 + rng.normal(0, .22, len(FP)) > .02
fir2 = lib('fir_tree_01', [f'fir_tree_01_{k}_LOD2' for k in 'abc']); scatter('forest', FP[con_], FS[con_] * .9, fir2, tilt=.03)
far = leaf_mat('far_leaf', by([(.13, .12, .055), (.18, .15, .07), (.62, .47, .48), (.11, .13, .05), (.16, .12, .08)], [(.045, .075, .02), (.075, .105, .03), (.055, .085, .026)], [(.30, .10, .025), (.36, .19, .04), (.20, .055, .02), (.16, .13, .04), (.33, .14, .03)], [(.10, .08, .065), (.13, .105, .085), (.09, .075, .06)]), .9, .25)
BL = []
for q in range(3):
    T = Tree([(1.5, (2.2, 4.2), 5, .9, .0), (.8, (.9, 1.7), 3, .8, 0.)], 30 + q); T.grow(smooth_path([(0, 0, -.5), (.1, 0, 2.5), (.2, .1, 5.5), (0, .2, 9.5)], .6), .2, .04); P = T.buds(.55, .28); r = np.random.default_rng(q); V, F = [], []
    for c_ in P[:900]:
        a = unit3(r.normal(0, 1, 3)); b_ = unit3(np.cross(a, r.normal(0, 1, 3))); s = r.uniform(.16, .34) * by(1., 1.25, 1.1, .42); i = len(V); V += [c_ - a * s, c_ + b_ * s * .8, c_ + a * s, c_ - b_ * s * .8]; F.append((i, i + 1, i + 2, i + 3))
    BL.append(raw(f'broad{q}', V, F, far, False))
scatter('broadleaf', FP[~con_], FS[~con_] * 1.05, BL, tilt=.05)
SCR = []; sc_ = leaf_mat('far_scrub', by([(.075, .075, .035), (.10, .085, .045), (.05, .06, .028)], [(.035, .058, .018), (.055, .08, .024), (.03, .05, .016)], [(.11, .07, .03), (.17, .08, .025), (.06, .055, .025)], [(.075, .06, .042), (.095, .075, .05), (.045, .045, .028)]), .9, .2)
for o in BL: q = o.copy(); q.data = o.data.copy(); q.data.materials[0] = sc_; LIB.objects.link(q); SCR.append(q)
row = np.repeat(np.arange(0, d['X'].shape[0], 3), 3); j = np.argmax(d['Z'][row] > .25, 1) + rng.integers(0, 5, len(row)); ok = (j > 4) & (j < d['X'].shape[1] - 8) & (rng.random(len(row)) < .30 + .55 * (vn(row / 60., 3.3, 5) > -.1)); row, j = row[ok], j[ok]  # trees and scrub along the waterfront
scatter('waterfront', np.stack([d['X'][row, j] + rng.uniform(-2, 2, len(row)), d['Y'][row, j], d['Z'][row, j] - .4], 1), rng.uniform(.12, .55, len(row)), SCR, tilt=.06)
H = np.load(f'{OUT}/town.npz')['P']; b = B()
def housemat(n, wall, lit):
    m, t, p = new(n); uv = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(nd(t, 'ShaderNodeTexCoord').outputs['UV'], uv.inputs[0]); fr = lambda s, k: mth(t, 'FRACT', mth(t, 'DIVIDE', s, k)); inr = lambda s, a, b_: mth(t, 'MULTIPLY', mth(t, 'GREATER_THAN', s, a), mth(t, 'LESS_THAN', s, b_))
    w = mth(t, 'MULTIPLY', inr(fr(uv.outputs[0], 2.6), .22, .78), inr(fr(uv.outputs[1], 2.9), .32, .74)); cell = nd(t, 'ShaderNodeTexWhiteNoise', noise_dimensions='3D'); cb = nd(t, 'ShaderNodeCombineXYZ'); rn = nd(t, 'ShaderNodeAttribute', attribute_name='rnd').outputs['Fac']
    for q, s in ((0, mth(t, 'FLOOR', mth(t, 'DIVIDE', uv.outputs[0], 2.6))), (1, mth(t, 'FLOOR', mth(t, 'DIVIDE', uv.outputs[1], 2.9))), (2, mth(t, 'MULTIPLY', rn, 97.))): t.links.new(s, cb.inputs[q])
    t.links.new(cb.outputs[0], cell.inputs[0]); on = mth(t, 'MULTIPLY', w, mth(t, 'LESS_THAN', cell.outputs[0], lit)); t.links.new(mixc(t, w, ramp(t, rn, wall), (.05, .06, .07)), p.inputs['Base Color']); p.inputs['Roughness'].default_value = .7
    lampglow(t, p, mixc(t, on, (0., 0., 0.), mixc(t, rn, (1., .56, .24), (1., .78, .5))), 9.); return m
M['house'] = housemat('house', [(0, (.40, .36, .31)), (.5, (.24, .20, .16)), (1, (.52, .49, .45))], .34); M['hotel'] = housemat('hotel', [(0, (.42, .37, .31)), (.5, (.52, .48, .42)), (1, (.30, .24, .19))], .42); M['tile'] = flat('tile', (.055, .06, .07), .6); M['tileb'] = flat('tileb', (.12, .075, .06), .7); M['flatroof'] = flat('flatroof', (.3, .3, .3), .9)
m, t, p = new('bulb'); p.inputs['Base Color'].default_value = (.6, .6, .55, 1); lampglow(t, p, (1., .72, .42), 60.); M['bulb'] = m
def prism(mat, roof, x, y, z, L, W_, h, rz, gable):
    R = np.array([[math.cos(rz), -math.sin(rz)], [math.sin(rz), math.cos(rz)]]); pt = lambda u, v, w_: (*(R @ [u, v] + [x, y]), z + w_); a, c_ = L / 2, W_ / 2; g_ = gable; ox = rnd.randrange(40) * 2.6
    for (u0, v0), (u1, v1), ln in (((-a, -c_), (a, -c_), L), ((a, -c_), (a, c_), W_), ((a, c_), (-a, c_), L), ((-a, c_), (-a, -c_), W_)): b.add(mat, [pt(u0, v0, -2), pt(u1, v1, -2), pt(u1, v1, h), pt(u0, v0, h)], [(0, 1, 2, 3)], [[(ox, -2), (ox + ln, -2), (ox + ln, h), (ox, h)]])
    e = .7 if g_ else .2; q = [pt(-a - e, -c_ - e, h - .15), pt(a + e, -c_ - e, h - .15), pt(a + e, 0, h + g_), pt(-a - e, 0, h + g_), pt(a + e, c_ + e, h - .15), pt(-a - e, c_ + e, h - .15)]; z4 = [(0, 0)] * 4; b.add(roof, q, [(0, 1, 2, 3), (3, 2, 4, 5)], [z4, z4])
    if g_: b.add(mat, [pt(-a, -c_, h), pt(-a, c_, h), pt(-a, 0, h + g_ - .1), pt(a, -c_, h), pt(a, c_, h), pt(a, 0, h + g_ - .1)], [(0, 1, 2), (3, 4, 5)], [[(0, 0)] * 3] * 2)
R_ = np.hypot(H[:, 0], H[:, 1]); front = np.zeros(len(H), bool); aa = np.degrees(np.arctan2(H[:, 0], H[:, 1]))
for q in np.arange(-34, 34, .9):
    w = np.flatnonzero((aa > q) & (aa < q + .9))
    if len(w): front[w[R_[w].argmin()]] = True
for (x, y, z), fr in zip(H, front):
    face = -math.atan2(x, y) + rnd.choice((0, 0, math.pi / 2)) + rnd.uniform(-.2, .2)
    if fr and rnd.random() < .3: n_ = rnd.choice((2, 3, 3, 4, 5)); prism('hotel', rnd.choice(('flatroof', 'tile')), x, y, z, rnd.uniform(16, 34), rnd.uniform(10, 14), 2.9 * n_, -math.atan2(x, y) + rnd.uniform(-.25, .25), 0)
    else: prism('house', rnd.choice(('tile', 'tile', 'tileb')), x, y, z, rnd.uniform(9, 14), rnd.uniform(7, 9.5), 2.9 * rnd.choice((1, 2, 2)), face, rnd.uniform(1.6, 2.6))
for a_ in np.radians(np.arange(-33, 33, .42)):  # lamps along the lakeside road
    row = np.abs(np.arctan2(d['X'][:, 0], d['Y'][:, 0]) - a_).argmin(); j = int(np.argmax(d['elev'][row] > 2.5))
    if j and rnd.random() < .8: x, y, z = d['X'][row, j + 2], d['Y'][row, j + 2], d['Z'][row, j + 2]; b.box('bulb', (x, y, z + 6.), (.55, .55, .55))
b.make('town')

# ---------- our shore ----------
A_, B_ = np.array([.466, -.885]), np.array([-.885, -.466]); CO = np.array([-4.2, 14.]); wp = lambda a, c, z: Vector((*(CO + A_ * a + B_ * c), z)); ROT = math.atan2(A_[1], A_[0])
def inland(x, y):
    """metres in from the water's edge, on the left of the view"""
    e = np.interp(y, [0, 8, 13, 20, 32, 52, 90, 150, 240], [-2.6, -3.4, -5.4, -8.6, -14.5, -25., -47., -90., -160.]); return e - x + 1.1 * vn(y / 5.2, 1.3, 1) + .5 * vn(y / 1.9, x / 3., 2)
def ground_z(x, y):
    q = inland(x, y); c = np.clip(q, 0, None); return np.where(q > 0, 1.5 * (1 - np.exp(-c / 3.6)) + .045 * c + .22 * fbm(x / 4.6, y / 4.6, 0) * np.clip(q / 3, 0, 1), q * .16) + .05 * fbm(x / .9, y / .9, 4) * np.clip(q + 1.5, 0, 1)
gx = np.concatenate([np.linspace(-250, -34, 170), np.linspace(-33.6, 6, 620)]); gy = np.concatenate([np.linspace(1, 40, 520), np.linspace(40.3, 300, 330)]); X, Y = np.meshgrid(gx, gy, indexing='ij'); Z = ground_z(X, Y)
m, t, p = new('ground'); g = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; c = mixc(t, ramp(t, noise(t, g, .5), [(.38, 0.), (.62, 1.)]), tex(t, 'leafy_grass', 'Diffuse', g, .45), tex(t, 'forest_floor', 'Diffuse', g, .4)); c = mixc(t, 1., c, by((.62, .60, .42), (.42, .52, .30), (.66, .50, .32), (.62, .54, .42)), 'MULTIPLY')
c = mixc(t, at('beach'), c, mixc(t, 1., tex(t, 'river_small_rocks', 'Diffuse', g, .5), (.46, .45, .43), 'MULTIPLY')); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .9; bp = nd(t, 'ShaderNodeBump'); bp.inputs['Distance'].default_value = .06; t.links.new(mixc(t, at('beach'), tex(t, 'forest_floor', 'Displacement', g, .4), tex(t, 'river_small_rocks', 'Displacement', g, .5)), bp.inputs['Height']); t.links.new(bp.outputs[0], p.inputs['Normal'])
grid('ground', X, Y, Z, m, dict(beach=1 - sm(.18, .55, Z + .12 * vn(X / 1.1, Y / 1.1, 6))))
gz = lambda x, y: ground_z(np.asarray(x, float), np.asarray(y, float))
def field(n, x0, x1, y0, y1, ok):
    x, y = rng.uniform(x0, x1, n), rng.uniform(y0, y1, n); q = np.stack([x, y], 1) - CO; a, c = q @ A_, q @ B_; k = (np.abs(x) < y * .66 + 1.5) & ~((a > -.3) & (a < 17) & (c > -.3) & (c < 10)); x, y = x[k], y[k]; z = gz(x, y); k = rng.random(len(x)) < ok(x, y, z); return np.stack([x[k], y[k], z[k]], 1)
gr = lib('grass_medium_01', [f'grass_medium_01_{k}_LOD1' for k in ('large_a', 'large_b', 'large_c', 'mid_a', 'mid_b', 'tall_a', 'tall_b', 'tall_c')]); g2 = lib('grass_medium_02', [f'grass_medium_02_{k}' for k in 'abcde']); shr = lib('shrub_02', [f'shrub_02_{k}_LOD1' for k in 'abcd']); dan = lib('dandelion_01', [f'dandelion_01_{k}_LOD1' for k in 'ab'])
recolour(gr, *by((.48, .85, 1.), (.5, 1., .9), (.46, .7, 1.05), (.45, .42, 1.15))); recolour(g2, .445, .5, 1.25); recolour(shr, *by((.49, .9, 1.05), (.5, 1., .85), (.42, 1.1, 1.1), (.43, .45, .8)))
P = field(150000, -26, 0, 5, 42, lambda x, y, z: sm(.4, .85, z + .15 * vn(x / 1.2, y / 1.2, 6))); scatter('grass', P, rng.uniform(.5, 1.15, len(P)) * by(.85, 1.1, .95, .65), gr, tilt=.15); P = field(70000, -110, -8, 42, 170, lambda x, y, z: sm(.4, .85, z) * .8); scatter('grass_far', P, rng.uniform(1.3, 2.4, len(P)), gr, tilt=.12)
P = field(30000, -40, 0, 9, 75, lambda x, y, z: sm(-.12, .1, z) * sm(.75, .4, z) * sm(-.05, .35, vn(x / 3.4, y / 3.4, 5) + .2)); scatter('grass_reeds', P, rng.uniform(1.9, 3.4, len(P)), g2, tilt=.13)  # dry reeds stand in the shallows all year
P = field(1500, -60, -2, 12, 110, lambda x, y, z: sm(.7, 1.1, z) * sm(.05, .5, vn(x / 5, y / 5, 1)) * .5); scatter('shrubs', P, rng.uniform(.5, 1.5, len(P)), shr, tilt=.1)
if IX < 2: P = field(5000, -20, -3, 8, 30, lambda x, y, z: sm(.6, .9, z) * sm(.1, .5, vn(x / 3, y / 3, 7))); scatter('flowers', P, rng.uniform(1., 1.7, len(P)), dan, tilt=.1)
n5b = lib('namaqualand_boulder_05', ['namaqualand_boulder_05_LOD1'])[0]; n2b = lib('namaqualand_boulder_02', ['namaqualand_boulder_02_LOD1'])[0]; recolour([n5b, n2b], .5, .35, .62)
P = field(5200, -30, 3, 5, 60, lambda x, y, z: sm(-.7, -.1, z) * sm(.45, .1, z) * .7); scatter('stones', P - [0, 0, .04], rng.uniform(.06, .42, len(P)) ** 1.25, [n5b, n2b], tilt=.35)
for x, y, s, r in ((-5.9, 15.6, .8, .4), (-7.4, 17.2, 1.1, 2.), (-4.6, 16.4, .55, 4.), (-10.6, 22.5, 1.3, 1.), (-8.5, 19.6, .6, 3.), (-13.6, 29.5, 1.2, 5.)): put(rnd.choice([n5b, n2b]), (x, y, float(gz(x, y)) - .12 * s), r, s)

# ---------- deck, railing, lantern ----------
b = B(); L, W2, k = 17., 10., 0; w = .165
while k * w < W2: b.box('plank', wp(L / 2 - .5 + rnd.uniform(-.015, .015), k * w + w / 2, DECK - .02 + rnd.uniform(-.0025, .0025)), (L, w - .009, .045), Euler((rnd.uniform(-.004, .004), 0, ROT))); k += 1
for a in np.arange(0, L, 2.1):
    b.box('rail', wp(a, W2 / 2, DECK - .13), (.12, W2, .17), Euler((0, 0, ROT)))
    for c in (.15, 3.2, 6.4): b.log('rail', wp(a, c, -1.4), wp(a, c, DECK - .2), .1, 10, 'end', .03)
b.box('rail', wp(L / 2 - .5, -.03, DECK - .11), (L, .05, .2), Euler((0, 0, ROT))); b.box('rail', wp(-.53, W2 / 2, DECK - .11), (.05, W2, .2), Euler((0, 0, ROT)))
RH = .98
def railing(p0, p1, n):
    for i in range(n + 1): q = p0.lerp(p1, i / n); b.box('rail', q + Vector((0, 0, RH / 2 - .08)), (.125, .125, RH + .1), Euler((rnd.uniform(-.006, .006), 0, ROT)), .002)
    D = p1 - p0; e = Euler((0, 0, math.atan2(D.y, D.x))); ln = D.length; q = p0
    for i in range(0, n, 2):
        a, c = p0.lerp(p1, i / n), p0.lerp(p1, min(1, (i + 2) / n)); s = (c - a).length
        b.box('rail', (a + c) / 2 + Vector((0, 0, RH + .035)), (s + .0, .165, .062), e, .002); b.box('rail', (a + c) / 2 + Vector((0, 0, RH * .56)), (s, .05, .12), e, .002); b.box('rail', (a + c) / 2 + Vector((0, 0, RH * .22)), (s, .05, .12), e, .002)
railing(wp(-.42, .08, DECK), wp(15.4, .08, DECK), 8); railing(wp(-.42, .08, DECK), wp(-.42, 9.6, DECK), 5)
LN = wp(.35, .75, DECK); e = Euler((0, 0, ROT + .3)); R = e.to_matrix()
for sx in (-1, 1):
    for sy in (-1, 1): b.box('dark', LN + R @ Vector((sx * .15, sy * .15, .33)), (.028, .028, .66), e)
for z, q in ((.05, .34), (.16, .30), (.60, .34)):
    for sx in (-1, 1): b.box('dark', LN + R @ Vector((sx * .15, 0, z)), (.026, q, .026), e); b.box('dark', LN + R @ Vector((0, sx * .15, z)), (q, .026, .026), e)
b.box('dark', LN + Vector((0, 0, .665)), (.37, .37, .022), e); b.box('dark', LN + Vector((0, 0, .075)), (.3, .3, .02), e)
for sx in (-1, 1): b.box('dark', LN + R @ Vector((sx * .1, 0, .76)), (.016, .016, .19), e)
b.box('dark', LN + Vector((0, 0, .85)), (.22, .02, .02), e)
for sx in (-1, 1):
    b.box('paper', LN + R @ Vector((sx * .142, 0, .38)), (.004, .27, .42), e); b.box('paper', LN + R @ Vector((0, sx * .142, .38)), (.27, .004, .42), e)
    for y in (-.05, .05): b.box('dark', LN + R @ Vector((sx * .15, y, .38)), (.008, .01, .42), e); b.box('dark', LN + R @ Vector((y, sx * .15, .38)), (.01, .008, .42), e)
    for z in (.3, .45): b.box('dark', LN + R @ Vector((sx * .15, 0, z)), (.008, .28, .01), e); b.box('dark', LN + R @ Vector((0, sx * .15, z)), (.28, .008, .01), e)
for o in b.make('deck'):
    if 'paper' in o.name: o.visible_shadow = False
l = bpy.data.lights.new('lampAndon', 'POINT'); l.energy = 26; l.shadow_soft_size = .09; l.color = (1, .56, .23); o = bpy.data.objects.new('lampAndon', l); o.location = LN + Vector((0, 0, .38)); C.objects.link(o)

# ---------- cherry trees ----------
if SEASON == 'spring': PM = leaf_mat('sway_petal', [(.92, .79, .83), (.94, .85, .88), (.95, .90, .91), (.93, .82, .85), (.95, .88, .90)], .6, .38); HM = flat('sway_heart', (.55, .16, .22)); CL = [flower_cluster(f'bloom{i}', PM, HM, i) for i in range(5)]; gap, off, sc = .031, .008, (1., 1.35)
elif SEASON != 'winter': PM = leaf_mat('sway_leaf', by([], [(.045, .085, .018), (.07, .12, .028), (.055, .10, .022)], [(.42, .10, .025), (.52, .19, .03), (.34, .05, .022), (.50, .28, .05), (.27, .12, .03)], []), .4, .42); CL = [leaf_cluster(f'leaf{i}', PM, i) for i in range(5)]; gap, off, sc = by(0, .062, .085, 0), .012, (.8, 1.25)
def dress(T, name, thin=1., big=1., mw=None):
    o = T.mesh(name + '_wood', BARK); obs = [o]
    if SEASON != 'winter':
        P = T.buds(gap * thin, off * big, lambda p: np.clip(.86 + .5 * vn(p[:, 0] * 1.7 + 5, p[:, 2] * 1.7 + p[:, 1], 3), .25, 1)); n = len(P); q = scatter(name + '_dress', P, rng.uniform(*sc, n) * big, CL, tilt=1.2); print(name, 'clusters', n); obs.append(q)
    return obs
seen = lambda p: p[1] > .5 and -.70 < p[0] / (p[1] * 1.1086) < .1 and p[2] > DECK + .9
# the near tree stands just out of the picture; its limbs reach in over the deck and the water
T = Tree([(.27, (.95, 1.75), 9, .85, -.22), (.15, (.3, .62), 6, .8, -.2), (.095, (.09, .24), 4, .8, .05)], 5); K = np.array([-6.1, 8.6, 1.5]); T.grow(smooth_path([K, K + [.1, -.1, 1.0], K + [.35, -.15, 1.9]]), .24, .19, 4)
for pts, r0 in (([(.35, -.15, 1.9), (1.3, -.5, 2.75), (2.5, -.8, 3.45), (3.55, -1., 3.85), (4.35, -1.1, 3.9)], .10), ([(.3, -.1, 1.6), (1.4, .0, 2.15), (2.7, .1, 2.45), (3.9, .1, 2.55), (4.75, .0, 2.3)], .085), ([(.35, -.15, 1.9), (.7, .4, 3.2), (1.5, .9, 4.6), (2.6, 1.1, 5.5), (3.5, 1.1, 5.9)], .10), ([(.2, .0, 1.3), (1.2, .7, 1.55), (2.4, 1.1, 1.65), (3.4, 1.3, 1.5), (4.1, 1.3, 1.15)], .065), ([(.3, -.1, 1.8), (.8, -1.0, 2.8), (1.5, -2., 3.4), (2.2, -2.6, 3.7)], .07), ([(.35, -.1, 1.9), (.2, .6, 3.4), (.7, 1.8, 4.6), (1.7, 2.6, 5.4), (2.9, 3., 5.6)], .08)):
    T.grow(smooth_path([K + np.array(q) for q in pts], .12), r0, .012, 0, seen)
dress(T, 'near')
def whole(seed, h):
    T = Tree([(.55, (1.3, 2.5), 7, .85, -.12), (.32, (.5, 1.05), 5, .8, -.12), (.2, (.18, .42), 3, .8, 0.)], seed); T.grow(smooth_path([(0, 0, -.3), (.08, .05, .8), (.15, 0, 1.7)]), .23, .19, 4); r = np.random.default_rng(seed)
    for q in range(6): a = q * 1.047 + r.uniform(-.25, .25); u = np.array([math.cos(a), math.sin(a), 0]); s = r.uniform(.8, 1.15) * h / 6; T.grow(smooth_path([(.13, 0, 1.5), u * .9 * s + [0, 0, 2.6 * s], u * 2.1 * s + [0, 0, 4. * s], u * 3.4 * s + [0, 0, 4.9 * s], u * 4.4 * s + [0, 0, 5.1 * s]], .25), .11, .015, 0)
    return dress(T, f'cherry{seed}', 2.3, 1.75)
W = [whole(s, h) for s, h in ((11, 6.2), (12, 7.))]
for n_, (x, y, r, s) in enumerate(((-13.2, 21.5, .3, 1.), (-19.5, 31., 2.1, 1.05), (-27., 43., 4., 1.1), (-24.5, 36.5, 1.2, .9), (-37., 58., 5.2, 1.15), (-52., 80., 2.8, 1.1), (-66., 103., .9, 1.2))):
    for o in W[n_ % 2]:
        q = o if n_ < 2 else o.copy()
        if n_ >= 2: C.objects.link(q)
        q.location = (x, y, float(gz(x, y))); q.rotation_euler = (0, 0, r); q.scale = (s,) * 3
if SEASON in ('spring', 'autumn'):  # fallen petals or leaves on the boards and in the grass
    n_ = by(5200, 0, 420, 0); a, c = rng.uniform(0, 15, n_), 9.6 - 9.4 * rng.random(n_) ** by(.8, 0, .8, 0); PT = [raw(f'fall{i}', *(lambda V: (V, [(0, 1, 2, 3, 4, 5)]))([(math.cos(z) * r_, math.sin(z) * r_ * .75, .002 * math.sin(3 * z + i)) for z, r_ in zip(np.arange(6) / 6 * 6.283, (1, .9, .95, .75, .95, .9))]), PM) for i in range(3)]
    scatter('fallen', np.array([wp(u, v, DECK + .007) for u, v in zip(a, c)]), rng.uniform(.007, .012, n_) * by(1.15, 0, 3.4, 0), PT, tilt=.12)

# ---------- camera & render ----------
cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); C.objects.link(co); S.camera = co
cam.angle = math.radians(HF); cam.clip_start = .5; cam.clip_end = 60000; co.location = (0, 0, EYE); co.rotation_euler = (math.pi / 2, 0, 0); cam.shift_y = .055; S.render.resolution_x, S.render.resolution_y = 2560, 1440
bpy.context.preferences.filepaths.use_relative_paths = False; bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{SEASON}.blend', compress=False); print('SAVED', SEASON, len(FP), len(H))
