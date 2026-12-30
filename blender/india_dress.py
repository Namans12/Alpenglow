# ---------- lamps and flames ----------
FL_ = []  # where each open flame burns, for the live picture to draw
def lamp(name, loc, e, col=(1., .60, .28), r=.06, spot=None):
    l = bpy.data.lights.new(name, 'SPOT' if spot else 'POINT'); l.energy = e; l.color = col; l.shadow_soft_size = r; o = bpy.data.objects.new(name, l); o.location = loc; C.objects.link(o)
    if spot: l.spot_size = math.radians(spot[1]); l.spot_blend = .6; o.rotation_euler = (Vector(spot[0]) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
def diya(x, y, z, s=1.):
    lathe(b, 'clay', (x, y, z), [(0, .004), (.030, 0), (.045, .012), (.055, .028), (.053, .031), (.040, .018), (0, .012)], 14, s); lip = rnd.uniform(0, 6.28); fx, fy = x + .036 * s * math.cos(lip), y + .036 * s * math.sin(lip); b.log('iron', (x, y, z + .014 * s), (fx, fy, z + .036 * s), .004, 5, 'iron', 0); FL_.append((fx, fy, z + .058 * s, s)); lamp(f'flame{len(FL_)}', (fx, fy, z + .075 * s), .9 * s, (1., .50, .16), .012)

# ---------- the tulsi planter on the terrace ----------
VX, VY = -4.35, 9.15; rough_box(b, 'terra', VX - .46, VX + .46, VY - .46, VY + .46, TER - .01, TER + .14, .02, .005, .06); rough_box(b, 'white', VX - .38, VX + .38, VY - .38, VY + .38, TER + .13, TER + .24, .02, .004, .06)
rough_box(b, 'terra', VX - .13, VX + .13, VY - .13, VY + .13, TER + .23, TER + .78, .015, .004, .06)  # the core, set back behind the arches
for sx in (-1, 1):
    for sy in (-1, 1): rough_box(b, 'terra', *sorted((VX + sx * .27, VX + sx * .165)), *sorted((VY + sy * .27, VY + sy * .165)), TER + .23, TER + .78, .012, .003, .05)
for z, k, h_ in ((TER + .24, .33, .07), (TER + .74, .33, .06), (TER + .80, .38, .09)): rough_box(b, 'white', VX - k, VX + k, VY - k, VY + k, z, z + h_, .018, .003, .06)
for sx, sy in ((0, -1), (1, 0), (-1, 0)):  # an arched niche on each face: a plate with an arched opening, and its thickness
    u = Vector((abs(sy), abs(sx), 0)); n = Vector((sx, sy, 0)); at = lambda x, z, d: Vector((VX, VY, TER + .31)) + u * x + n * d + Vector((0, 0, z))
    arc = [(-.125, 0), (-.125, .20)] + [(-.125 * math.cos(t_), .20 + .15 * math.sin(t_) ** .8) for t_ in np.linspace(.22, math.pi - .22, 13)] + [(.125, .20), (.125, 0)]
    out = [(-.20, 0), (-.20, .20)] + [(max(-.20, min(.20, -.30 * math.cos(t_))), .44 if .7 < t_ < 2.44 else .20 + .24 * min(1, math.sin(t_) / math.sin(.7))) for t_ in np.linspace(.22, math.pi - .22, 13)] + [(.20, .20), (.20, 0)]
    for i in range(len(arc) - 1):
        p, q, r_, o_ = arc[i], arc[i + 1], out[i + 1], out[i]; b.add('terra', [at(*p, .274), at(*q, .274), at(*r_, .274), at(*o_, .274)], [(0, 1, 2, 3)], [[p, q, r_, o_]]); b.add('white', [at(*p, .278), at(*q, .278), at(*q, .15), at(*p, .15)], [(0, 1, 2, 3)], [[p, q, (q[0], q[1] + .12), (p[0], p[1] + .12)]])
        w_ = lambda c, k=1.17: (c[0] * k, c[1] * 1.07); b.add('white', [at(*p, .279), at(*q, .279), at(*w_(q), .279), at(*w_(p), .279)], [(0, 1, 2, 3)], [[p, q, w_(q), w_(p)]])
diya(VX, VY - .20, TER + .318, 1.1)
for sx in (-1, 1):
    for sy in (-1, 1): lathe(b, 'white', (VX + sx * .34, VY + sy * .34, TER + .88), [(.045, 0), (.05, .02), (.03, .04), (.045, .08), (.02, .12), (.0, .15)], 12)
b.box('end', (VX, VY, TER + .875), (.62, .62, .02)); sh = lib('shrub_01', [f'shrub_01_{k}_LOD0' for k in 'abc']); recolour_ = None
P = np.array([(VX + a, VY + c, TER + .88) for a, c in ((0, 0), (.12, .08), (-.13, .05), (.05, -.14), (-.08, -.11), (.16, -.09), (-.17, -.03), (.02, .16))]); scatter('sway_tulsi', P, rng.uniform(1.35, 1.95, len(P)), sh, tilt=.22)
diya(VX + .02, VY - .43, TER + .245, 1.1); diya(VX - .30, VY - .40, TER + .245); diya(VX + .33, VY - .41, TER + .245)

# ---------- pots along the parapet ----------
pot = lib('planter_pot_clay', ['planter_pot_clay'])[0]; peri = lib('periwinkle_plant', [f'periwinkle_plant_0{k}_LOD0' for k in (1, 2, 3)]); net = lib('nettle_plant', [f'nettle_plant_{k}_LOD0' for k in ('tall_a', 'tall_b', 'medium_a')]); PP, PS = [], []
for x, y, z, s in ((-5.55, 11.02, TER, 1.25), (-5.12, 11.06, TER, 1.0), (-2.15, 10.98, TER, 1.3), (-7.4, 11.0, TER, 1.35), (-8.0, 10.9, TER, 1.1), (2.13, 7.98, .53, 1.15), (2.15, 12.45, .53, 1.3), (2.45, 12.62, .53, 1.0), (1.86, 4.9, .53, 1.)):
    put(pot, (x, y, z), rnd.uniform(0, 6), s); k = rnd.randint(4, 6); PP += [(x + rnd.uniform(-.06, .06) * s, y + rnd.uniform(-.06, .06) * s, z + .17 * s) for _ in range(k)]; PS += [rnd.uniform(1.0, 1.45) * s for _ in range(k)]
scatter('sway_pots', np.array(PP), np.array(PS), peri, tilt=.25)
for x, y, z, s in ((2.02, 7.95, FL + .13, 1.0), (1.98, 12.5, FL + .13, 1.1)): put(pot, (x, y, z), 1, s)

# ---------- diyas ----------
for x in (-9.2, -8.3, -6.6, -4.7, -3.75, -2.75, -2.05): diya(x + rnd.uniform(-.1, .1), 11.42 + rnd.uniform(-.03, .03), TER + .822 + .02, 1.15)
for y in (12.6, 13.9, 15.3, 16.8, 18.4): diya(-1.60, y + rnd.uniform(-.2, .2), .835, 1.1)
for x, y, z in ((-1.70, 8.0, TER), (-1.68, 10.35, TER), (-1.34, 8.35, .205), (-1.35, 9.95, .205), (2.06, 10.95, .525), (2.05, 8.85, .525), (1.74, 10.55, .345), (1.74, 9.25, .345), (2.06, 13.0, .525)): diya(x, y, z, 1.1)

# ---------- marigold garlands ----------
fr = np.random.default_rng(3); MG = []
for q in range(3):  # a ruffled flower head
    V, F = [], []
    for k in range(70):
        D = unit3(fr.normal(0, 1, 3)); a = unit3(np.cross(D, fr.normal(0, 1, 3))); c_ = np.cross(D, a); o = D * fr.uniform(.45, .85); s = .42; i = len(V); V += [o, o + D * .22 + a * s * .5 + c_ * .16, o + D * .34 + a * s, o + D * .22 + a * s * .5 - c_ * .16]; F.append((i, i + 1, i + 2, i + 3))
    MG.append(raw(f'marigold{q}', V, F, leaf_mat(f'sway_marigold{q}', [((.80, .22, .008), (.86, .30, .01), (.78, .17, .006)), ((.88, .46, .015), (.90, .52, .03), (.84, .38, .01)), ((.80, .24, .01), (.88, .42, .02), (.76, .16, .01))][q], .7, .25)))
def garland(p0, p1, drop, step=.052):
    p0, p1 = np.array(p0, float), np.array(p1, float); L = np.linalg.norm(p1 - p0) + drop * 1.6; t_ = np.linspace(0, 1, max(3, int(L / step)))[:, None]; q = p0 + (p1 - p0) * t_; q[:, 2] -= drop * 4 * (t_ * (1 - t_))[:, 0]; return q
G_ = []; gy = [y for y in POST]; gz = FL - .30
for a, c in zip(gy, gy[1:]):
    m_ = (a + c) / 2
    for u, v in ((a + .02, m_), (m_, c - .02)): G_.append(garland((X1 - .13, u, gz), (X1 - .13, v, gz), .34))
    G_.append(garland((X1 - .13, m_, gz), (X1 - .13, m_, gz - .55), 0))
for y in gy: G_.append(garland((X1 - .14, y, gz), (X1 - .14, y, gz - .78), 0))
for u, v in ((9.2, 9.98), (9.98, 10.75)): G_.append(garland((FX - .09, u, 2.96), (FX - .09, v, 2.96), .20))
P = np.concatenate(G_); P = P + fr.normal(0, .004, P.shape); scatter('garlands', P, fr.uniform(.030, .040, len(P)), [MG[0], MG[1]], tilt=2.)
P = np.array([(VX + .33 * c_, VY + .33 * s_, TER + .80 - .06 * abs(math.sin(4 * a))) for a in np.linspace(0, 6.28, 60) for c_, s_ in [(max(-1, min(1, 1.35 * math.cos(a))), max(-1, min(1, 1.35 * math.sin(a))))]]); scatter('garland_tulsi', P * [1, 1, 1] + [0, 0, .06], fr.uniform(.022, .03, len(P)), [MG[0], MG[1]], tilt=2.)
for i, (y0, y1, z, c) in enumerate(((5., 5.7, FL + 1.12, 'sareered'), (10.2, 11.1, FL + 1.10, 'mustard'))):  # cloth over the railing
    y, z_ = np.meshgrid(np.linspace(y0, y1, 90), np.linspace(-.95, 0, 26), indexing='ij'); X = BX - .06 - .007 * np.sin(y * 31 + i + 2 * np.sin(y * 7)) * (-z_) ** .5 - .02 * np.abs(z_); z_ = z_ * (1 - .06 * (y - y0) / (y1 - y0)) + .012 * np.sin(y * 11) * (-z_); o = grid(f'hung{i}', X, y, z + z_, M[c]); uv = o.data.uv_layers.new(name='UVMap'); co_ = np.zeros(len(o.data.vertices) * 3, 'f4'); o.data.vertices.foreach_get('co', co_); vi = np.zeros(len(o.data.loops), 'i4'); o.data.loops.foreach_get('vertex_index', vi); co_ = co_.reshape(-1, 3)[vi]; uv.data.foreach_set('uv', np.stack([co_[:, 1], (z - co_[:, 2])], 1).ravel())
def washing(p0, p1, items, h0=0):
    """a line of clothes drying"""
    p0, p1 = Vector(p0), Vector(p1); d = (p1 - p0).normalized(); L = (p1 - p0).length; sag = lambda s: -.10 * L / 4 * 4 * (s / L) * (1 - s / L); tube(b, 'iron', [p0 + d * s + Vector((0, 0, sag(s))) for s in np.linspace(0, L, 14)], .006, 5); n = Vector((-d.y, d.x, 0)); s = .25
    for i, (c, w, h) in enumerate(items):
        if s + w > L: break
        a, v = np.meshgrid(np.linspace(0, w, 24), np.linspace(0, h, 16), indexing='ij'); off = .035 * np.sin(a * 17 + i * 2) * (.3 + v / h) + .05 * v * math.sin(i * 1.9); X = p0.x + d.x * (s + a) + n.x * off; Y = p0.y + d.y * (s + a) + n.y * off; Z = p0.z + sag(s + w / 2) - v; o = grid(f'wash{rnd.random()}', X, Y, Z, M[c]); uv = o.data.uv_layers.new(name='UVMap'); vi = np.zeros(len(o.data.loops), 'i4'); o.data.loops.foreach_get('vertex_index', vi); uv.data.foreach_set('uv', np.stack([a.ravel(), (v / h).ravel()], 1)[vi].astype('f4').ravel()); s += w + rnd.uniform(.04, .16)
washing((-16.2, 32.6, 9.6), (-9., 32.6, 9.6), [('sareegreen', 1.1, 1.5), ('sheet', 1.4, 1.2), ('sareered', 1.1, 1.6), ('mustard', .7, .8), ('sareeblue', 1.1, 1.5), ('pink', .6, .8)])
for x in (-16.2, -9.): b.log('iron', (x, 32.6, 8.2), (x, 32.6, 9.7), .03, 6, 'end', 0)

# ---------- bougainvillea over the gap between the two houses ----------
BM = leaf_mat('sway_bract', [(.62, .030, .22), (.72, .05, .30), (.55, .02, .16), (.78, .10, .36), (.68, .035, .20)], .5, .45); LM = leaf_mat('sway_vine', [(.040, .085, .018), (.065, .125, .028), (.09, .15, .035)], .4, .4); BK = flat('bark_vine', (.10, .075, .055)); BR = [leaf_cluster(f'bract{i}', BM, 40 + i, 7, .042, .80) for i in range(4)]; LV = [leaf_cluster(f'vine{i}', LM, 60 + i, 5, .062, .52) for i in range(4)]
T = Tree([(.13, (.55, 1.25), 7, .95, -.55), (.09, (.22, .55), 5, .9, -.35), (.07, (.10, .22), 3, .9, -.1)], 21); K = np.array([2.2, 15.15, .3])
for pts, r0 in (([(0, 0, 0), (.15, -.05, 1.2), (.02, .06, 2.4), (-.15, -.05, 3.3), (-.35, -.35, 4.1)], .045), ([(0, 0, 1.2), (.2, .15, 2.2), (.1, .1, 3.4), (-.1, .3, 4.6), (-.5, .3, 5.4)], .035), ([(-.1, 0, 3.0), (-.35, -.8, 3.75), (-.52, -1.8, 4.25), (-.56, -2.9, 4.30), (-.60, -4.0, 4.22)], .028), ([(-.2, 0, 3.4), (-.45, .9, 4.0), (-.6, 1.8, 4.3), (-.62, 2.7, 4.2)], .025), ([(0, 0, .8), (-.2, .25, 1.6), (-.35, .3, 2.4), (-.5, .2, 2.9)], .025), ([(-.35, -.35, 4.0), (-.5, -1.1, 4.9), (-.55, -1.6, 5.6)], .02)): T.grow(smooth_path([K + np.array(q) for q in pts], .1), r0, .010, 0)
T.mesh('vine_wood', BK); P = T.buds(.045, .05, lambda p: np.clip(.75 + .5 * vn(p[:, 1] * 1.6, p[:, 2] * 1.6, 3), .2, 1)); k = rng.random(len(P)) < np.clip(.42 + .55 * vn(P[:, 1] * 1.3 + 4, P[:, 2] * 1.3, 5), .06, .9); scatter('sway_bracts', P[k], rng.uniform(.8, 1.3, k.sum()), BR, tilt=1.4); scatter('sway_leaves', P[~k], rng.uniform(.8, 1.3, (~k).sum()), LV, tilt=1.2); print('bougainvillea', len(P))
T = Tree([(.14, (.4, .9), 6, .95, -.5), (.09, (.2, .4), 4, .9, -.3)], 22); K = np.array([1.70, 7.9, FL + .30])  # a smaller one in a pot on the balcony, falling over the rail
for pts in ([(.3, 0, 0), (.1, -.1, .6), (-.12, -.3, .9), (-.2, -.7, .7), (-.2, -.95, .25)], [(.3, 0, 0), (.1, .15, .7), (-.12, .5, .95), (-.2, 1., .75), (-.22, 1.3, .3)], [(.3, 0, 0), (.0, 0, .8), (-.18, .1, .7), (-.24, .15, .1), (-.24, .1, -.45)]): T.grow(smooth_path([K + np.array(q) for q in pts], .08), .016, .006, 0)
T.mesh('vine_wood2', BK); P = T.buds(.045, .045); k = rng.random(len(P)) < .55; scatter('sway_bracts2', P[k], rng.uniform(.8, 1.2, k.sum()), BR, tilt=1.4); scatter('sway_leaves2', P[~k], rng.uniform(.75, 1.15, (~k).sum()), LV, tilt=1.2)
n_ = 420; scatter('fallen_bracts', np.stack([1.55 - np.abs(rng.normal(0, .5, n_)), (fy_ := rng.normal(15.4, 1.5, n_)), fall(fy_) + .024], 1), rng.uniform(.35, .6, n_), BR, tilt=.5)

# ---------- small growth in cracks and at the foot of walls ----------
wd = lib('weed_plant_02', [f'weed_plant_02_{k}_LOD1' for k in 'abcde']); line = lambda n, x0, x1, y0, y1, z: np.stack([rng.uniform(x0, x1, n), rng.uniform(y0, y1, n), np.full(n, z)], 1); road = lambda P: P + np.stack([0 * P[:, 1], 0 * P[:, 1], fall(P[:, 1])], 1)
P = np.concatenate([road(line(46, -1.42, -1.30, 11.9, 20.4, .0)), road(line(30, 1.84, 1.91, 11.2, 15.5, .0)), line(34, -9.5, -1.9, 11.18, 11.28, TER), road(line(16, -1.36, -1.3, 20.8, 40, 0)), road(line(20, 1.55, 1.68, 24.4, 40, 0)), line(26, -10., -1.8, 11.4, 11.6, TER + .80), line(18, -1.7, -1.5, 12, 19.4, .80)]); scatter('sway_weeds', P, rng.uniform(.55, 1.25, len(P)), wd, tilt=.2); P = P[::3]; scatter('sway_nettles', P, rng.uniform(.8, 1.7, len(P)), net, tilt=.2)
tr_ = lib('tree_small_02', ['tree_small_02_LOD1'])[0]
for x, y, z, s, r_ in ((-8.9, 51.5, -1.2, 2.9, 1.2), (-14.6, 27.5, -1.6, 1.75, 0), (-3.6, 52., -1., 1.9, 2), (6.5, 58., -1., 2.2, 4), (-6.4, 50., -1.2, 2.5, 5.5), (-19., 54, -1.6, 2.4, 1), (-30., 62., -1.6, 2.7, 3), (-41., 70., -1.6, 2.8, 5), (17., 70, -1., 2.6, 1.5), (-13., 84., -1., 3., .7), (-55, 95, -1.6, 3.2, 2), (-28, 105, -1.6, 3.3, 4), (22, 100, -1.6, 3.2, 2.6)): q = put(tr_, (x, y, z), r_, s)

# ---------- things people left out ----------
br = lib('brass_pot_01', ['brass_pot_01', 'brass_pot_01_lid']); jug = lib('metal_jug', ['metal_jug'])[0]; st = lib('wooden_stool_01', ['wooden_stool_01'])[0]; put(st, (2.62, 8.55, .52), .6, .95); put(jug, (-3.3, 11.0, TER), .4, 1.15)
for o in br: put(o, (2.55, 11.55, .52 + (.19 if 'lid' in o.name else 0)), .3, .95)
lathe(b, 'gold', (VX - .62, VY - .25, TER), [(0, 0), (.06, 0), (.085, .03), (.09, .07), (.075, .10), (.045, .125), (.05, .14), (.07, .155), (.066, .157), (.04, .142)], 24)  # a lota of water
def bicycle(x, y, z, rz, lean):
    """an old black roadster, propped against the wall"""
    q = Lane(); R1 = .345; wh = [Vector((-.56, 0, R1)), Vector((.56, 0, R1))]; bb = Vector((-.10, 0, .28)); seat = Vector((-.27, 0, .80)); hd, hl = Vector((.36, 0, .83)), Vector((.41, 0, .66)); T_ = lambda *p, r=.014, m='black': tube(q, m, [Vector(k) for k in p], r, 8)
    for c in wh:
        a = np.linspace(0, 6.2832, 41)[:-1]; tube(q, 'rubber', [c + Vector((math.cos(k) * R1, 0, math.sin(k) * R1)) for k in a], .017, 8, True); tube(q, 'steel', [c + Vector((math.cos(k) * (R1 - .025), 0, math.sin(k) * (R1 - .025))) for k in a], .010, 6, True); q.log('steel', c + Vector((0, -.045, 0)), c + Vector((0, .045, 0)), .022, 10, 'steel', 0)
        for k in range(32): e = k / 32 * 6.2832; tube(q, 'steel', [c + Vector((math.cos(e + .4 * (-1) ** k) * .02, .02 * (-1) ** (k // 2), math.sin(e + .4 * (-1) ** k) * .02)), c + Vector((math.cos(e) * (R1 - .03), 0, math.sin(e) * (R1 - .03)))], .0017, 4)
        e0, e1 = (.25, 3.0) if c.x < 0 else (.45, 2.9); tube(q, 'black', [c + Vector((math.cos(k) * (R1 + .035), 0, math.sin(k) * (R1 + .035))) for k in np.linspace(e0, e1, 16)], .020, 6)
    T_(bb, seat); T_(seat * .94 + bb * .06, hd * 1.0); T_(bb, hl); T_(hd + Vector((-.012, 0, .06)), hl, r=.017)
    for s in (-.05, .05): T_(bb, wh[0] + Vector((0, s, 0)), r=.009); T_(seat * .96 + bb * .04, wh[0] + Vector((0, s, 0)), r=.008); T_(hl + Vector((.01, s, -.02)), hl + Vector((.08, s, -.18)), wh[1] + Vector((0, s, 0)), r=.010)
    T_(seat, seat + Vector((-.03, 0, .12)), r=.012, m='steel'); lathe(q, 'end', seat + Vector((-.04, 0, .115)), [(.02, 0), (.085, .02), (.10, .05), (.07, .068), (0, .07)], 14); q.box('end', seat + Vector((.09, 0, .16)), (.18, .055, .04), None, .006)
    T_(hd + Vector((-.012, 0, .05)), hd + Vector((-.02, 0, .15)), r=.011, m='steel'); T_(hd + Vector((-.20, -.27, .16)), hd + Vector((-.06, -.25, .17)), hd + Vector((.02, -.08, .15)), hd + Vector((.02, .08, .15)), hd + Vector((-.06, .25, .17)), hd + Vector((-.20, .27, .16)), r=.011, m='steel')
    for s in (-1, 1): q.log('rubber', hd + Vector((-.24, s * .272, .16)), hd + Vector((-.13, s * .265, .165)), .016, 8, 'rubber', 0); T_(bb + Vector((0, s * .06, 0)), bb + Vector((.11 * s, s * .07, -.12 * s)), r=.009, m='steel'); q.box('rubber', bb + Vector((.11 * s, s * .12, -.12 * s)), (.08, .09, .025))
    q.box('black', seat + Vector((-.33, 0, -.06)), (.36, .14, .015)); T_(seat + Vector((-.48, .06, -.07)), wh[0] + Vector((-.02, .06, 0)), r=.006); T_(seat + Vector((-.48, -.06, -.07)), wh[0] + Vector((-.02, -.06, 0)), r=.006); a = np.linspace(0, 6.2832, 25)[:-1]; tube(q, 'steel', [bb + Vector((math.cos(k) * .09, -.05, math.sin(k) * .09)) for k in a], .006, 5, True)
    T_((-.22, .05, .27), (-.30, .16, .13), (-.33, .25, .035), r=.010, m='steel'); q.box('steel', (-.34, .27, .035), (.09, .05, .015))
    q.box('black', (bb + wh[0]) / 2 + Vector((0, -.055, .02)), (.52, .02, .10), Euler((0, math.atan2(-(wh[0].z - bb.z), wh[0].x - bb.x) + math.pi, 0))); q.make('bicycle', Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(lean, 4, 'X'))
BIKE = float(os.environ.get('BIKE', 113)); bicycle(-.93, 15.0, zc(15.) + .012, math.radians(BIKE), math.radians(-10))

# ---------- poles, wires, street light ----------
ep = lib('modular_electricity_poles', ['pole', 'connection_large_01', 'connection_small_01'])
def pole(x, y, z, rz):
    """stands a pole; returns where its insulators are: two on the upper arm, two on the lower"""
    for o in ep: put(o, (x, y, z + (0 if o.name.startswith('pole') else 5.55 if 'large' in o.name else 5.0)), rz)
    return [Vector((x, y, z)) + Matrix.Rotation(rz, 3, 'Z') @ Vector(q) for q in ((-.45, -.1, 5.69), (.45, -.1, 5.69), (-.2, -.1, 5.14), (.2, -.1, 5.14))]
wire = lambda a, c, sag, r=.0085: tube(b, 'black', [Vector(a).lerp(Vector(c), t_) + Vector((0, 0, -sag * 4 * t_ * (1 - t_))) for t_ in np.linspace(0, 1, 26)], r, 5)
M['china'] = flat('china', (.62, .60, .55), .3)
def service(a, wall, out, sag):
    """one house's supply: from the pole to an insulator on an iron arm, then down the wall into a meter box"""
    w_, n = Vector(wall), Vector(out); e = w_ + n * .24; b.log('iron', w_, e, .014, 6, 'iron', 0); b.log('iron', w_ + Vector((0, 0, -.2)), e, .010, 6, 'iron', 0); lathe(b, 'china', e, [(.02, 0), (.034, .015), (.034, .04), (.022, .05), (.03, .07), (.018, .10), (0, .105)], 10); wire(a, e + Vector((0, 0, .06)), sag, .007)
    s_ = Vector((-n.y, n.x, 0)); q = w_ + n * .03 + s_ * .05; tube(b, 'black', [e + Vector((0, 0, .06)), e + s_ * .04 - n * .08 + Vector((0, 0, -.06)), q + Vector((0, 0, -.12)), q + Vector((0, 0, -1.5))], .009, 6); b.box('tin', q + Vector((0, 0, -1.66)) + n * .04, (.26 if n.y else .12, .12 if n.y else .26, .34), None, .003)
p1, p2 = pole(-1.60, 19.9, zc(19.9), .1), pole(1.72, 41.5, zc(41.5), .2); p0 = [q + Vector((-.9, -31., .33)) for q in p1]  # the next pole stands behind us
for k in (0, 1): wire(p1[k], p2[k], .5); wire(p1[k], p0[k], .55)
service(p1[2], (-1.85, 22.2, 3.45), (1, 0, 0), .10); service(p2[3], (2.1, 39.4, 4.4), (-1, 0, 0), .06)
SX, SY, SZ = -1.05, 19.85, zc(19.9); tube(b, 'iron', [(-1.58, 19.9, 4.45 + SZ), (-1.3, 19.88, 4.62 + SZ), (SX, SY, 4.60 + SZ), (SX + .12, SY, 4.52 + SZ)], .018, 8); lathe(b, 'paintgreen', (SX + .12, SY, 4.38 + SZ), [(.17, 0), (.165, .015), (.10, .07), (.045, .10), (.035, .16), (0, .17)], 20); lathe(b, 'bulb', (SX + .12, SY, 4.31 + SZ), [(0, 0), (.03, .012), (.04, .04), (.03, .07), (.015, .1)], 12); lamp('lampStreet', (SX + .12, SY, 4.26 + SZ), 520, (1., .62, .30), .05)
# hanging brass lamps under the balcony, a bulb by the far doors, light on the temple
br_ = lib('brass_diya_lantern', ['brass_diya_lantern', 'brass_diya_lantern_chain'])
for y in (5.7, 7.98, 10.2, 12.5):
    for o in br_: put(o, (X1 + .02, y, FL - .62) if 'chain' not in o.name else (X1 + .02, y, FL - .62 + .25), 0, 2.1)
    lathe(b, 'bulb', (X1 + .02, y, FL - .68), [(0, 0), (.016, .012), (.018, .03), (.006, .06)], 8); lamp(f'lampPorch{y}', (X1 + .02, y, FL - .62), 85, (1., .56, .24), .07)
for y in (6.4, 10.4): lamp(f'lampBalcony{y}', (2.6, y, FL + 2.3), 80, (1., .60, .30), .06); lathe(b, 'bulb', (2.6, y, FL + 2.33), [(0, 0), (.03, .012), (.035, .04), (.02, .08)], 10)
for i, (x, y, z, e) in enumerate(((2.45, 20., 2.9, 110), (2.1, 28.6, 2.45, 110), (-1.6, 25.2, 2.8, 100), (1.8, 38., 2.2, 130), (-1.6, 34.5, 2.4, 110), (2.6, 43.6, 1.65, 130), (-8.05, 15.02, 2.75, 60), (-14., 22.85, 2.3, 70))): w_ = Vector({2.45: (2.72, 20.), 2.1: (2.35, 28.6), -1.6: (-1.85, y), 1.8: (2.1, 38.), 2.6: (2.6, 44.), -8.05: (-8.05, 15.4), -14.: (-14., 23.2)}[x]).to_3d(); w_.z = z + .16; tube(b, 'iron', [w_, w_.lerp(Vector((x, y, z + .22)), .6) + Vector((0, 0, .05)), (x, y, z + .13)], .009, 6); lathe(b, 'paintgreen', (x, y, z + .06), [(.13, 0), (.125, .012), (.07, .06), (.03, .085), (0, .10)], 16); lamp(f'lampDoor{i}', (x, y, z), e, (1., .66, .36), .05); lathe(b, 'bulb', (x, y, z + .02), [(0, 0), (.03, .012), (.04, .04), (.02, .08)], 10)
for i, (dx, dy, tz_, e) in enumerate(((-6.5, -9., 9., 9000), (6.5, -9., 9., 8000), (0., -9.5, 15., 9000))): lamp(f'lampTemple{i}', (TX + dx, TY + dy, 4.8), e, (1., .66, .34), .3, ((TX, TY, TZ + tz_), 62))
for i, (x, y, z, e, wx, wy) in enumerate(((-4.5, 20.2, 5.2, 130, -4.5, 20.6), (-15.68, 24.5, 5.75, 210, -16., 24.5))): w_ = Vector((wx, wy, z + .16)); tube(b, 'iron', [w_, w_.lerp(Vector((x, y, z + .22)), .6) + Vector((0, 0, .05)), (x, y, z + .13)], .009, 6); lathe(b, 'paintgreen', (x, y, z + .06), [(.13, 0), (.125, .012), (.07, .06), (.03, .085), (0, .10)], 16); lamp(f'lampNew{i}', (x, y, z), e, (1., .66, .36), .05); lathe(b, 'bulb', (x, y, z + .02), [(0, 0), (.03, .012), (.04, .04), (.02, .08)], 10)
b.make('town')

# ---------- camera & render ----------
MW = Matrix.Rotation(-TURN, 4, 'Z')
bpy.context.view_layer.update()
for o in list(C.objects): o.matrix_world = MW @ o.matrix_world
cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); C.objects.link(co); S.camera = co
cam.angle = math.radians(58); cam.clip_start = .3; cam.clip_end = 60000; co.location = (0, 0, EYE); co.rotation_euler = (math.pi / 2, 0, 0); cam.shift_y = .055; S.render.resolution_x, S.render.resolution_y = 2560, 1440
S['pools'] = 1; S['nosnow'] = 1
from bpy_extras.object_utils import world_to_camera_view
import json; bpy.context.view_layer.update(); out_ = []
dg = bpy.context.evaluated_depsgraph_get()
for x, y, z, s in FL_:
    w_ = MW @ Vector((x, y, z)); d_ = w_ - co.location; hit = S.ray_cast(dg, co.location + d_.normalized() * .3, d_.normalized(), distance=d_.length - .35)
    if hit[0]: print('hidden flame', x, y); continue  # behind a pillar: only its glow shows
    q = world_to_camera_view(S, co, w_); out_.append([round(q.x, 4), round(1 - q.y, 4), round(.030 * s / (q.z * 2 * math.tan(math.radians(29))), 5)])
json.dump([q for q in out_ if 0 < q[0] < 1 and 0 < q[1] < 1], open(f'{OUT}/flames.json', 'w')); print('flames', out_)
q0, q1, q2 = (world_to_camera_view(S, co, MW @ Vector(p)) for p in FLAG_); json.dump([round(q0.x, 5), round(1 - q0.y, 5), round((q0.y - q1.y) * 9 / 16, 5), round(((q2.x - q0.x) ** 2 + ((q2.y - q0.y) * 9 / 16) ** 2) ** .5, 5)], open(f'{OUT}/flag.json', 'w'))  # x, y, height and length, in widths of the picture
bpy.context.preferences.filepaths.use_relative_paths = False; bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/india.blend', compress=False); print('SAVED india', sum(len(o.data.polygons) for o in C.objects if o.type == 'MESH'))
