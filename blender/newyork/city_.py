# ---------- a fast builder for thousands of walls and roofs ----------
class Walls:
    def __init__(s): s.v, s.u, s.r, s.n, s.f = [], [], [], 0, []
    def wall(s, q, z0, z1, r, v0=0., top=None):
        """walls around outline q, optionally leaning in to outline top"""
        n = len(q); a, b = np.arange(n), (np.arange(n) + 1) % n; e = np.hypot(*(q[b] - q[a]).T); u = np.r_[0, np.cumsum(e)]; T = q if top is None else top; V = np.empty((n * 4, 3)); U = np.empty((n * 4, 2))
        for k, (P_, i, z, uu, vv) in enumerate(((q, a, z0, u[:-1], v0), (q, b, z0, u[1:], v0), (T, b, z1, u[1:], v0 + z1 - z0), (T, a, z1, u[:-1], v0 + z1 - z0))): V[k::4, :2] = P_[i]; V[k::4, 2] = z; U[k::4, 0] = uu; U[k::4, 1] = vv
        s.f.append(np.full(n, 4)); s.v.append(V); s.u.append(U); s.r.append(np.full(n * 4, r)); s.n += n * 4
    def cap(s, q, z, r): n = len(q); s.f.append(np.array([n])); s.v.append(np.column_stack([q, np.full(n, z)])); s.u.append(q * .1); s.r.append(np.full(n, r)); s.n += n
    def make(s, name, mat):
        if not s.v: return
        V, U, R, F = np.concatenate(s.v).astype('f4'), np.concatenate(s.u).astype('f4'), np.concatenate(s.r).astype('f4'), np.concatenate(s.f).astype('i4'); me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(len(V)); me.loops.foreach_set('vertex_index', np.arange(len(V), dtype='i4'))
        me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.r_[0, np.cumsum(F)[:-1]].astype('i4')); me.uv_layers.new(name='UVMap').data.foreach_set('uv', U.ravel()); me.attributes.new('rnd', 'FLOAT', 'POINT').data.foreach_set('value', R); me.materials.append(M[mat]); me.update(calc_edges=True); o = bpy.data.objects.new(name, me); C.objects.link(o); return o
W = {k: Walls() for k in ('brick', 'tan', 'white', 'glass', 'dark', 'roof', 'metal', 'tank', 'tankroof', 'bulk', 'cooler', 'pane_roof', 'deckwood', 'hedge')}
def rect(c, a, b, d=None): d = ST if d is None else d; n = np.array([-d[1], d[0]]); return np.array([c - d * a / 2 - n * b / 2, c + d * a / 2 - n * b / 2, c + d * a / 2 + n * b / 2, c - d * a / 2 + n * b / 2])
def block(mat, q, z0, z1, r, v0=0., parapet=1.1): W[mat].wall(q, z0, z1, r, v0); W['roof'].cap(q, z1 - parapet, r)
def ring(c, r, n=10): a = np.arange(n) / n * 2 * np.pi; return c + r * np.stack([np.cos(a), np.sin(a)], 1)

isin = lambda p, P_: sum(((a[1] > p[1]) != (b[1] > p[1])) and p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0] for a, b in zip(P_, P_[1:] + P_[:1])) % 2
# ---------- the real buildings ----------
SKIP = [(40.7484, -73.9857, 75), (40.7516, -73.9755, 45), (40.7530, -73.9786, 50), (40.7558, -73.9755, 60), (40.7585, -73.9703, 45), (40.7130, -74.0132, 60)]    # built by hand in landmarks_.py
SKIP = [(loc(a, b), r) for a, b, r in SKIP]; FORCE = [(np.array([-339., 748.]), 60, 25, 'tan'), (np.array([-323., 820.]), 60, 25, 'glass'), (np.array([-99., 557.]), 40, 40, 'tan'), (np.array([-65., 703.]), 60, 25, 'brick'), (np.array([-32., 556.]), 60, 25, 'white'), (np.array([-244., 573.]), 30, 25, 'brick'), (np.array([-275., 988.]), 60, 25, 'tan'), (np.array([-218., 334.]), 60, 25, 'brick'), (np.array([-14., 717.]), 60, 25, 'brick'), (loc(40.7585, -73.9617), 200, 45, 'white'), (loc(40.7524, -73.9680), 240, 45, 'dark'), (loc(40.7489, -73.9681), 120, 60, 'glass')]
i0 = np.r_[0, np.cumsum(D['n'])]; pts = D['pts'].astype(float); pick = lambda *k: rnd.choice(k)
def slab(mat, c, a, b_, z0, z1, r, d=None): q_ = rect(c, a, b_, d); W[mat].wall(q_, z0, z1, r); W[mat if mat in ('metal', 'cooler') else 'roof'].cap(q_, z1, r)
def rooftop(q, top, area, h, yr, far):
    """everything that collects on a New York roof"""
    c = q.mean(0); s = math.sqrt(area); r = rnd.random(); ins = lambda p_: isin(p_, [tuple(v) for v in q]); e = q[(np.argmax(np.hypot(*(np.roll(q, -1, 0) - q).T)) + 1) % len(q)] - q[np.argmax(np.hypot(*(np.roll(q, -1, 0) - q).T))]; X_ = e / np.hypot(*e); Y_ = np.array([-X_[1], X_[0]]); z = top - 1.1; spot = lambda k=.36: c + X_ * rnd.uniform(-k, k) * s + Y_ * rnd.uniform(-k, k) * s
    if h > 14 and ins(c):
        a, b_ = min(.42 * s, rnd.uniform(5, 13)), min(.34 * s, rnd.uniform(4, 8)); hb = rnd.uniform(2.8, 4.5) + (h > 60) * rnd.uniform(1, 5); bc = c + X_ * rnd.uniform(-.14, .14) * s; slab('bulk', bc, a, b_, z, z + hb, r, X_)
        if a > 6: slab('bulk', bc + X_ * a * .2, a * .4, b_ * .7, z + hb - .1, z + hb + rnd.uniform(1.2, 2.6), r, X_)
        if rnd.random() < .4: slab('metal', bc + X_ * (a / 2 - .4), .16, .16, z + hb, z + hb + rnd.uniform(4, 9), r)
    for _ in range(min(30, int(area / (34 if far < 1000 else 60)))):
        p_ = spot(); k = rnd.random()
        if not ins(p_): continue
        if k < .35:                                                                  # cooling unit on feet with a round fan
            a = rnd.uniform(1.4, 3.6); slab('cooler', p_, a, a * .62, z + .35, z + rnd.uniform(1.5, 2.5), rnd.random(), X_)
            for o_ in ((-.25, .25) if a > 2.4 else (0.,)): W['tankroof'].cap(ring(p_ + X_ * a * o_, a * .2, 12), z + 2.52, r); W['cooler'].wall(ring(p_ + X_ * a * o_, a * .22, 12), z + 1.3, z + 2.56, r)
        elif k < .55:                                                                # duct running across
            L_ = rnd.uniform(4, 11); slab('cooler', p_, L_, .55, z + .4, z + 1., rnd.random(), X_ if rnd.random() < .6 else Y_)
        elif k < .75: slab('metal', p_, .35, .35, z, z + rnd.uniform(.9, 2.2), r)
        elif k < .88: slab('bulk', p_, rnd.uniform(2., 3.), rnd.uniform(2., 3.4), z, z + 2.5, rnd.random(), X_)
        else: slab('pane_roof', p_, 2.2, 1.3, z, z + .55, r, X_)
    if 17 < h < 120 and ins(c) and rnd.random() < (.62 if yr < 1965 else .15):       # the wooden water tank
        p_ = spot(.2); zt = top + rnd.uniform(3.5, 7.5); rr = rnd.uniform(1.8, 2.5); W['tank'].wall(ring(p_, rr, 20), zt, zt + 4.3, rnd.random()); W['tankroof'].wall(ring(p_, rr + .15, 20), zt + 4.25, zt + 5.9, r, top=ring(p_, .1, 20)); W['metal'].cap(ring(p_, rr + .2, 20), zt - .02, r)
        for hh in (.5, 1.4, 2.5, 3.6): W['metal'].wall(ring(p_, rr + .035, 20), zt + hh, zt + hh + .09, r)
        for d in (X_, -X_, Y_, -Y_): W['metal'].wall(rect(p_ + d * rr * .72, .22, .22), z, zt, r)
        for hh in (.45, .95): W['metal'].wall(rect(p_, rr * 1.44, .14, X_), z + (zt - z) * hh - .1, z + (zt - z) * hh + .1, r); W['metal'].wall(rect(p_, .14, rr * 1.44, X_), z + (zt - z) * hh - .1, z + (zt - z) * hh + .1, r)
    if rnd.random() < .22 and area > 250:                                            # a planted roof deck
        p_ = spot(.2); slab('deckwood', p_, 9, 6, z + .02, z + .2, r, X_)
        for _ in range(7): g_ = p_ + X_ * rnd.uniform(-4.5, 4.5) + Y_ * rnd.choice((-3, 3)); slab('hedge', g_, rnd.uniform(1, 2.6), .8, z + .2, z + rnd.uniform(1.1, 2.4), rnd.random(), X_)
near_n = 0; order = sorted(range(len(D['n'])), key=lambda k: float(np.hypot(*pts[i0[k]:i0[k + 1]].mean(0))))
for k in order:
    q = pts[i0[k]:i0[k + 1]]; h, g, yr = float(D['h'][k]), float(D['g'][k]), int(D['year'][k]); c = q.mean(0); far = c[1]
    if any(np.hypot(*(c - s)) < r and h > 60 for s, r in SKIP): continue
    off = c[0] - (22 + .0876 * c[1]); cap_ = 999                                    # the avenue the terrace looks along, with the river to its right
    if off > 0 and c[1] < 1150: cap_ = 22 if c[1] < 640 else 28
    elif -80 < off <= 0 and c[1] < 1900: cap_ = 20 if c[1] < 700 else 28 if c[1] < 1300 else 42
    if np.hypot(*(c - [-389, 912])) < 40: cap_ = 95                                  # it stands exactly in front of the Empire State Building
    if np.hypot(*(c - [-14, 717])) < 25: cap_ = 62                                    # a wide slab right in front of Sutton Tower
    if np.hypot(*(c - [-99, 557])) < 45: cap_ = 86                                    # keep the low blocks behind it in sight
    if np.hypot(*(c - [-19, 469])) < 30: cap_ = 36
    if h > cap_: h = cap_ * rnd.uniform(.7, 1.)
    x, y = q.T; area = abs((x * np.roll(y, -1) - y * np.roll(x, -1)).sum()) / 2; r = rnd.random(); new_ = yr >= 1990 or yr == 0; mid = 1946 <= yr < 1990
    if h > 100: mat = pick('glass', 'glass', 'dark', 'white') if new_ else pick('dark', 'white', 'glass', 'brick', 'tan') if mid else pick('tan', 'tan', 'brick')
    elif h > 45: mat = pick('glass', 'white', 'brick', 'tan') if new_ else pick('white', 'white', 'brick', 'brick', 'dark') if mid else pick('tan', 'brick', 'brick')
    else: mat = pick('brick', 'white', 'glass') if new_ else pick('white', 'brick') if mid else pick('brick', 'brick', 'brick', 'tan', 'white')
    for s, hh, rr, mm in FORCE:
        if h > hh and np.hypot(*(c - s)) < rr: mat = mm
    top = g + h; cen = (q.min(0) + q.max(0)) / 2; dist = float(np.hypot(*c)); detail = dist < 1900 and -.56 * c[1] - 60 < c[0] < .70 * c[1] + 60 and c[1] > 60; zv = horizon(q); lv, f = [1.], 1.
    if h > 55 and area > 1300 and not any(np.hypot(*(c - s)) < rr for s, hh, rr, mm in FORCE):   # the map gives one height for a whole plot; real towers step back
        n = 4 if not (new_ or mid) else 2; f = np.clip(math.sqrt(1100 / area), .45, .82) if n == 2 else .5; lv = [.34, .58, .78, 1.] if n == 4 else [rnd.uniform(.12, .3), 1.]
    if detail and top > zv:
        near_n += 1; y = SUTTON if h > 200 and np.hypot(*(c - FORCE[-3][0])) < 45 else style(mat, h, yr if yr else 2000, r); z = g - 3
        for j, e in enumerate(lv):
            s = 1 - (1 - f) * j / max(1, len(lv) - 1); zz = g + h * e; qq = cen + (q - cen) * s; body(mat, qq, z, zz, r, y, zv, dist); W['roof'].cap(qq, zz - 1.1, r); z = zz - 1.1
        q = qq
    else:
        z = g - 3
        for j, e in enumerate(lv): s = 1 - (1 - f) * j / max(1, len(lv) - 1); zz = g + h * e; block(mat, cen + (q - cen) * s, z, zz, r, z - g + 3); z = zz - 1.1
        q = cen + (q - cen) * (f if len(lv) > 1 else 1.)
    hide(pts[i0[k]:i0[k + 1]], g + h * lv[0])
    if far < 3000 and area > 90 and top > zv: rooftop(q, top, area, h, yr, far)
print('detailed buildings', near_n); finish()

# ---------- land beyond the map: low houses of Brooklyn and Queens, the Jersey shore, Staten Island ----------
from mathutils.geometry import tessellate_polygon
FAR = dict(brooklyn=[(40.7000, -73.9960), (40.6800, -74.0170), (40.6550, -74.0220), (40.6400, -74.0370), (40.6100, -74.0360), (40.5750, -74.0000), (40.5750, -73.8200), (40.7600, -73.8200), (40.7750, -73.9200), (40.7400, -73.9250), (40.6985, -73.9300)],
    jersey=[(40.8000, -74.0000), (40.7600, -74.0230), (40.7350, -74.0290), (40.7150, -74.0330), (40.7000, -74.0480), (40.6600, -74.0720), (40.6450, -74.1300), (40.6500, -74.4000), (40.8500, -74.4000)], staten=[(40.6450, -74.0750), (40.6050, -74.0600), (40.5400, -74.1300), (40.5000, -74.2500), (40.6300, -74.2000)])
gm = flat('farland', (.085, .085, .062), .95); isin = lambda p, P_: sum(((a[1] > p[1]) != (b[1] > p[1])) and p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0] for a, b in zip(P_, P_[1:] + P_[:1])) % 2
for nme, L_ in FAR.items():
    P_ = [tuple(loc(*q)) for q in L_]; me = bpy.data.meshes.new(nme); me.from_pydata([(*q, 3.) for q in P_], [], [tuple(f) for f in tessellate_polygon([[Vector((*q, 0)) for q in P_]])]); me.materials.append(gm); o = bpy.data.objects.new(nme, me); C.objects.link(o); A_ = np.array(P_); lo, hi = A_.min(0), A_.max(0)
    for _ in range(dict(brooklyn=60000, jersey=26000, staten=0)[nme]):
        y = max(1500, lo[1]) * (min(hi[1], 17000) / max(1500, lo[1])) ** rnd.random(); q = (rnd.uniform(max(lo[0], -y * .62), min(hi[0], y * .62)) if max(lo[0], -y * .62) < min(hi[0], y * .62) else 9e9, y)
        if q[0] > 8e9 or not isin(q, P_) : continue
        k = y / 5000; hh = rnd.choice((7, 9, 11, 13, 18)) * (1 + .3 * rnd.random()) + (rnd.random() < .015) * rnd.uniform(20, 60); block(rnd.choice(('brick', 'brick', 'white', 'tan')), rect(np.array(q), rnd.uniform(14, 40) * max(1, k), rnd.uniform(10, 18) * max(1, k)), 0, hh + 3, rnd.random())
for _ in range(34): c = loc(40.7170 + rnd.uniform(-.006, .012), -74.0350 - rnd.uniform(0, .006)); block(rnd.choice(('glass', 'dark', 'white')), rect(c, rnd.uniform(28, 45), rnd.uniform(25, 38)), 0, rnd.uniform(70, 235), rnd.random())
c = loc(40.595, -74.115); X, Y = np.meshgrid(np.linspace(-7000, 7000, 90), np.linspace(-5000, 5000, 60), indexing='ij'); grid('hills', X + c[0], Y + c[1], 118 * np.exp(-(X / 3900) ** 2 - (Y / 2300) ** 2) * (1 + .3 * vn(X / 1500, Y / 1500)) - 6, gm)
c = loc(40.63, -74.42); grid('ridge', X * 3 + c[0], Y + c[1], 150 * np.exp(-(Y / 1800) ** 2) * (1 + .25 * vn(X / 700, Y / 1500, 2)) - 6, gm)
for k, w in W.items(): w.make('city_' + k, k)

# ---------- ground, streets, water's edge ----------
EL = D['el'].astype(float)
def elev(x, y):
    a, b = np.clip(np.asarray(y) / 60 - .5, 0, EL.shape[0] - 1.001), np.clip((np.asarray(x) + 7500) / 60 - .5, 0, EL.shape[1] - 1.001); i, j = a.astype(int), b.astype(int); u, v = a - i, b - j; return EL[i, j] * (1 - u) * (1 - v) + EL[i + 1, j] * u * (1 - v) + EL[i, j + 1] * (1 - u) * v + EL[i + 1, j + 1] * u * v
def ground(name, land, x0, s, y1, mat, hole=None):
    h, w = land.shape; X, Y = np.meshgrid(x0 + (np.arange(w) + .5) * s, (np.arange(h) + .5) * s, indexing='ij'); L_ = land.T; Z = np.where(L_, elev(X, Y) - .1, -9.)
    if hole is not None: Z = np.where(hole(X, Y), -30., Z)
    grid(name, X, Y, Z, mat); return X, Y, Z
la, lb = D['land_a'], D['land_b']
ground('ground_a', la, -2000, 5., 3200, groundmat('street_a', 'ground_a', -2000, 1.25, 3200, 2560)); ground('ground_b', lb, -7500, 10., 10500, groundmat('street_b', 'ground_b', -7500, 5., 3000, 2100), lambda x, y: (np.abs(x) < 1990) & (y < 3185))

# ---------- traffic, street lamps, trees ----------
b = B(); m, t, p = new('paint'); c = ramp(t, at(t, 'rnd'), [(0, (.02, .02, .022)), (.25, (.55, .55, .54)), (.45, (.10, .11, .12)), (.6, (.30, .31, .32)), (.72, (.75, .42, .02)), (.86, (.07, .10, .17)), (1, (.28, .03, .025))]); c.node.color_ramp.interpolation = 'CONSTANT'; t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .3; M['paint'] = m
M['carglass'] = flat('carglass', (.02, .025, .03), .1)
for n_, col, pw in (('white_', (1., .74, .46), 20.), ('red_', (1., .05, .015), 15.), ('sodium', (1., .56, .24), 55.)): m, t, p = new(n_); p.inputs['Base Color'].default_value = (.5, .5, .5, 1); glow(t, p, col, pw); M[n_] = m
for x, y, z, a, parked, ave in D['cars']:
    e = Euler((0, 0, a)); f = Vector((math.cos(a), math.sin(a), 0)); s = Vector((-f.y, f.x, 0)); L_ = rnd.uniform(4.2, 5.); big = rnd.random() < .05; c = Vector((x, y, z)); hb = 1.9 if big else .72; L_ = 8.5 if big else L_
    b.box('paint', c + Vector((0, 0, .3 + hb / 2)), (L_, 1.85, hb), e)
    if not big: b.box('carglass', c - f * .2 + Vector((0, 0, 1.25)), (L_ * .52, 1.6, .5), e)
    if parked: continue
    k = max(1., y / 900)                                                             # far lamps are drawn larger and dimmer would be lost otherwise
    for sg in (-.62, .62): b.box('white_', c + f * (L_ / 2 + .03) + s * sg + Vector((0, 0, .72)), (.07, .30 * k, .22 * k), e); b.box('red_', c - f * (L_ / 2 + .03) + s * sg + Vector((0, 0, .85)), (.07, .30 * k, .22 * k), e)
for x, y, z in D['lamps']: k = max(1., y / 1100); b.box('metal', (x, y, z + 4), (.16, .16, 8.)); b.box('sodium', (x, y, z + 8.1), (.42 * k, .42 * k, .25 * k))
b.make('street')
far = leaf_mat('street_leaf', [(.045, .075, .02), (.075, .105, .03), (.055, .085, .026), (.09, .11, .035)] if not WINTER else [(.10, .085, .07), (.13, .11, .09), (.085, .075, .06)], .9, .25); BL = []
for q in range(3):
    T = Tree([(1.5, (2.2, 4.2), 5, .9, .0), (.8, (.9, 1.7), 3, .8, 0.)], 30 + q); T.grow(smooth_path([(0, 0, -.5), (.1, 0, 2.5), (.2, .1, 5.5), (0, .2, 9.5)], .6), .2, .04); P = T.buds(.32, .30); r = np.random.default_rng(q); V, F = [], []
    for c_ in np.concatenate([P[:1300] + r.normal(0, .38, P[:1300].shape) for _ in range(4)]): a = unit3(r.normal(0, 1, 3)); b_ = unit3(np.cross(a, r.normal(0, 1, 3))); s = r.uniform(.22, .42) * (.3 if WINTER else 1.); i = len(V); V += [c_ - a * s, c_ + b_ * s * .8, c_ + a * s, c_ - b_ * s * .8]; F.append((i, i + 1, i + 2, i + 3))
    BL.append(raw(f'plane{q}', V, F, far, False))
TR = D['trees'].astype(float); scatter('trees', TR, rng.uniform(.8, 1.45, len(TR)), BL, tilt=.05)
