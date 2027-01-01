# ---------- the white palace on its island ----------
# Local frame: x along the front (right), y away from us, z up; the front stands about 290 m off, so a pixel is some 12 cm of it.
b = Lane(); MAR = 'marble'
def archhead(wl, u0, u1, zs, zt, mat, cusps=5, out=-.05, n=18):
    """fills the top corners of a square opening so that it ends in a scalloped arch: springs at zs, closes at zt"""
    w = (u1 - u0) / 2; um = (u0 + u1) / 2; h = zt - zs; P = []
    for i in range(n + 1):
        s = i / n; a = math.pi * s; x = -math.cos(a); e = math.sin(a) ** .82 * (1 + .10 * (1 - abs(x))); k = 1 - .11 * abs(math.sin(cusps * math.pi * s)) ** .7 * (-1 if False else 1); P.append((um + w * x * (1 - .05 * (1 - k) * 9 * (abs(x) < .99)), zs + h * .93 * e * (.86 + .14 * (1 - abs(math.cos(cusps * math.pi * s)) ** 3))))
    for (a0, c0), (a1, c1) in zip(P, P[1:]): b.add(mat, [wl.at(a0, out, c0), wl.at(a1, out, c1), wl.at(a1, out, zt), wl.at(a0, out, zt)], [(0, 1, 2, 3)], [[(a0, c0), (a1, c1), (a1, zt), (a0, zt)]])
def ledge(wl, u0, u1, z, d_=.55, th_=.10, drop=.16, brackets=1.1, mat=None):
    """chhajja: a thin sloping stone eave on brackets, whose shadow draws the line of every floor"""
    mat = mat or MAR; q0, q1, o1, o0 = wl.at(u0, 0, z), wl.at(u1, 0, z), wl.at(u1, d_, z - drop), wl.at(u0, d_, z - drop); up = Vector((0, 0, th_)); V = [q0, q1, o1, o0] + [k + up for k in (q0, q1, o1, o0)]; b.add(mat, V, [(0, 1, 2, 3), (7, 6, 5, 4), (3, 2, 6, 7), (0, 3, 7, 4), (2, 1, 5, 6)], [[(0, 0), (1, 0), (1, 1), (0, 1)]] * 5, top=[.2] * 8)
    if brackets:
        n = max(1, int((u1 - u0) / brackets))
        for i in range(n): wl.put(mat, u0 + (i + .5) * (u1 - u0) / n, d_ * .36, z - .22, (.13, d_ * .72, .26))
def parapet(wl, u0, u1, z, h=.85, mat=None, knobs=2.1):
    mat = mat or MAR; L = u1 - u0; um = (u0 + u1) / 2; wl.put(mat, um, -.10, z + h / 2, (L, .20, h)); wl.put(mat, um, -.10, z + h + .05, (L + .1, .32, .10)); wl.put(mat, um, -.06, z + .05, (L + .1, .34, .10)); n = max(1, int(L / 1.05))
    for i in range(n): wl.put('marble2', u0 + (i + .5) * L / n, .006, z + h * .52, (.60, .02, h * .46))                            # pierced panels
    if knobs:
        for i in range(int(L / knobs) + 1): q = wl.at(u0 + min(L - .1, i * knobs + .1), -.10, z + h + .1); lathe(b, mat, q, [(.11, 0), (.13, .08), (.19, .20), (.17, .34), (.06, .50), (0, .66)], 7)
ONION = [(1.0, 0), (1.07, .10), (1.10, .26), (1.07, .44), (.97, .62), (.80, .80), (.58, .95), (.34, 1.08), (.15, 1.18), (.07, 1.30)]
def domed(x, y, z, r, mat='dome', ribs=12, squat=.86):
    lathe(b, mat, (x, y, z), [(a * r, c * r * squat) for a, c in ONION], 36, 1, ribs, .030); t_ = z + 1.27 * r * squat; lathe(b, mat, (x, y, t_ - .12 * r), [(.30 * r, 0), (.34 * r, .05 * r), (.20 * r, .13 * r)], 14); lathe(b, 'palacegold', (x, y, t_), [(.10 * r, 0), (.17 * r, .12 * r), (.06 * r, .24 * r), (.11 * r, .34 * r), (.02 * r, .50 * r), (0, .72 * r)], 8)
def chhatri(x, y, z, r, h=2.5, n=8, mat=None, floor_=True):
    """an open kiosk: slender columns, scalloped arches, a sloping eave, a dome"""
    mat = mat or MAR; off = math.pi / n
    if floor_: lathe(b, mat, (x, y, z), [(0, .30), (r * 1.22, .30), (r * 1.22, 0)], n); z += .30
    P = [(x + r * math.cos(off + k * 2 * math.pi / n), y + r * math.sin(off + k * 2 * math.pi / n)) for k in range(n)]
    for q in P: lathe(b, mat, (*q, z), [(.17, 0), (.17, .22), (.10, .30), (.085, h * .66), (.15, h * .72), (.15, h * .78)], 7, max(.8, r / 1.6))
    for k in range(n):
        w_ = Wall(b, mat, P[(k + 1) % n], P[k], z + h * .97, z + h * 1.10, (), depth=.1); archhead(w_, .06, w_.L - .06, z + h * .70, z + h * .98, mat, 3, 0., 10)
    zt = z + h * 1.06; lathe(b, mat, (x, y, zt), [(r * .9, .16), (r * 1.46, -.12), (r * 1.46, -.06), (r * 1.02, .26), (r * 1.02, .44), (r * .96, .44)], n * 2); domed(x, y, zt + .40, r * .93, squat=.80)
def front(p0, p1, z0, z1, rows, mat=None, depth=.45, cols=2.9, seed=0, solid=.08, par=.85, eaves=True, arcade=(), winw=1.15):
    """one wall: rows of (floor height, sill, head); in an arcade row the openings are wide, and go dark"""
    mat = mat or MAR; r = random.Random(700 + seed); L = math.dist(p0, p1); n = max(1, round(L / cols)); s = L / n; ops = []; info = []
    for i, (zf, sill, head) in enumerate(rows):
        for k in range(n):
            if i not in arcade and r.random() < solid: continue
            w = s * .74 if i in arcade else winw * r.choice((.92, 1., 1., 1.1)); uc = (k + .5) * s; ops.append((uc - w / 2, uc + w / 2, zf + sill, zf + head)); info.append(i in arcade)
    wl = Wall(b, mat, p0, p1, z0, z1, ops, depth=depth)
    for (u0, u1, a, c), arc in zip(ops, info):
        rise = min((u1 - u0) * .55, (c - a) * .42); archhead(wl, u0, u1, c - rise, c, mat, 5 if arc else 3)
        b.add('shade' if arc else 'palaceroom', [wl.at(u0, -depth + .02, a), wl.at(u1, -depth + .02, a), wl.at(u1, -depth + .02, c), wl.at(u0, -depth + .02, c)], [(0, 1, 2, 3)], [[(0, 0), (1, 0), (1, 1), (0, 1)]])
        if arc:
            for u in (u0 - .02, u1 + .02): q = wl.at(u, .05, a); lathe(b, mat, q, [(.19, 0), (.19, .2), (.12, .32), (.11, (c - a) * .55), (.19, (c - a) * .62)], 7)
        else:
            um, w, h = (u0 + u1) / 2, u1 - u0, c - a; wl.put(mat, um, .05, a - .07, (w + .44, .22, .13))
            for q in (u0 - .11, u1 + .11): wl.put(mat, q, .03, a + h / 2, (.13, .10, h + .1))
            wl.put(mat, um, .09, c + .13, (w + .56, .30, .09)); wl.put('marble2', um, -.28, a + h * .36, (.06, .05, h * .72)); wl.put('marble2', um, -.28, a + h * .40, (w, .05, .06))
    for zf, _, head in rows:
        if zf > z0 + .5: wl.put(mat, L / 2, .05, zf + .05, (L + .12, .14, .16))
        if eaves: ledge(wl, -.2, L + .2, zf + head + .50)
    if par: wl.put(mat, L / 2, .05, z1 - .08, (L + .15, .18, .18)); parapet(wl, 0, L, z1, par)
    return wl
def mass(x0, x1, y0, y1, z0, h, rows, seed=0, **kw):
    """a block of the palace with its front and both sides, and a roof"""
    W = [front((x0, y0), (x1, y0), z0, z0 + h, rows, seed=seed, **kw)]; W.append(front((x1, y0), (x1, y1), z0, z0 + h, rows, seed=seed + 1, **kw)); W.append(front((x0, y1), (x0, y0), z0, z0 + h, rows, seed=seed + 2, **kw)); b.add('marble2', [(x0, y0, z0 + h), (x1, y0, z0 + h), (x1, y1, z0 + h), (x0, y1, z0 + h)], [(0, 1, 2, 3)], [[(0, 0), (1, 0), (1, 1), (0, 1)]]); return W
def jharokha(wl, u, z, w=2.5, h=2.5, out=1.0):
    """a bay window on a carved cone, under a little dome"""
    c = wl.at(u, 0, z); d_, n_ = wl.d, wl.n; r = w / 2; pts = [(-r, 0), (-r * .62, out), (r * .62, out), (r, 0)]; q = lambda a, o, zz: c + d_ * a + n_ * o + Vector((0, 0, zz))
    for (a0, o0), (a1, o1) in zip(pts, pts[1:]):
        k = Wall(b, MAR, q(a0, o0, 0).to_2d(), q(a1, o1, 0).to_2d(), z, z + h, [(.18, math.dist((a0, o0), (a1, o1)) - .18, z + .75, z + h - .28)], depth=.14); L = k.L; archhead(k, .18, L - .18, z + h - .28 - min(.5, L * .3), z + h - .28, MAR, 3, 0.); b.add('palaceroom', [k.at(.18, -.16, z + .75), k.at(L - .18, -.16, z + .75), k.at(L - .18, -.16, z + h - .28), k.at(.18, -.16, z + h - .28)], [(0, 1, 2, 3)], [[(0, 0), (1, 0), (1, 1), (0, 1)]]); ledge(k, -.12, L + .12, z + h + .10, .45, .08, .14, 0)
        b.add(MAR, [q(a0, o0, 0), q(a1, o1, 0), q(a1 * .12, o1 * .08, -1.25), q(a0 * .12, o0 * .08, -1.25)], [(0, 1, 2, 3)], [[(0, 0), (1, 0), (1, 1), (0, 1)]])
    domed(*(c + n_ * out * .38 + Vector((0, 0, h + .12))), r * .80, squat=.62)
F2 = lambda z: [(z, 1.05, 3.0), (z + 4.0, .95, 2.95)]; F3 = lambda z: F2(z) + [(z + 7.9, .95, 2.9)]; PL = 1.5
# the island: a stone platform with a low wall, landing steps and a garden terrace
for q in ((-9, 142, -6, 78, -2., PL), (-16, 12, -11, 14, -2., 1.1), (118, 154, -9, 30, -2., 1.0)): b.box('marble2', ((q[0] + q[1]) / 2, (q[2] + q[3]) / 2, (q[4] + q[5]) / 2), (q[1] - q[0], q[3] - q[2], q[5] - q[4]))
for (x0, x1, y, z) in ((-9, 62, -6, PL), (90, 118, -6, PL), (-16, 12, -11, 1.1), (120, 154, -9, 1.0)): w_ = Wall(b, MAR, (x0, y), (x1, y), z - .02, z, ()); parapet(w_, 0, x1 - x0, z, .75, knobs=3.)
for k in range(7): b.box('marble2', (76, -6.3 - .45 * k, PL - .12 - .24 * k), (26 - k * .2, .5, .24))                                                                       # steps down to the boats
# left: a low water pavilion with three domes, then the long two-storey wing
W_ = mass(-6, 8, 2, 14, 1.1, 4.6, [(1.1, .1, 3.3)], 1, arcade=(0,), cols=2.35, par=.7)
for x, r in ((-3.4, 1.5), (1., 2.1), (5.4, 1.5)): chhatri(x, 6.5, 5.7, r, 2.1)
WA = mass(8, 44, 6, 34, PL, 8.6, F2(PL), 10, cols=2.95); jharokha(WA[0], 9., PL + 4.5); jharokha(WA[0], 27., PL + 4.5)
for x, y, r in ((9.8, 8., 1.45), (26., 8., 1.7), (42., 8., 1.45)): chhatri(x, y, PL + 8.6, r)
mass(14, 24, 16, 30, PL + 8.6, 3.6, [(PL + 8.6, .9, 2.7)], 14, cols=2.6, par=.6); mass(30, 40, 18, 32, PL + 8.6, 3.2, [(PL + 8.6, .8, 2.5)], 15, cols=2.6, par=.6)
# centre: taller, with a great domed hall on the water side
WB = mass(44, 64, 2, 30, PL, 10.6, F2(PL) + [(PL + 7.8, .7, 2.2)], 20, cols=2.6); jharokha(WB[0], 5., PL + 4.5, 2.8); jharokha(WB[0], 15., PL + 4.5, 2.8)
for x in (46., 62.): chhatri(x, 4., PL + 10.6, 1.5)
WC = mass(64, 88, -3, 26, PL, 10.2, [(PL, .1, 4.0), (PL + 5.2, .15, 3.7)], 30, arcade=(0, 1), cols=2.7, par=.9)
chhatri(76, 3.5, PL + 10.2, 3.3, 3.5, 12)
for x in (66.3, 85.7): chhatri(x, -.6, PL + 10.2, 1.7)
for x in (70.6, 81.4): chhatri(x, .2, PL + 10.2, 1.25, 2.1)
# right: three storeys and a stepped end
WD = mass(88, 120, 3, 34, PL, 12.6, F3(PL), 40, cols=2.75)
for u in (5.5, 16., 26.5): jharokha(WD[0], u, PL + 8.3, 2.5)
for x in (90., 104., 118.): chhatri(x, 5., PL + 12.6, 1.55)
mass(96, 112, 14, 30, PL + 12.6, 3.4, [(PL + 12.6, .9, 2.6)], 44, cols=2.6, par=.6)
WE = mass(120, 140, 5, 30, PL, 6.2, [(PL, .1, 3.9)], 50, arcade=(0,), cols=2.6)
for x in (122., 138.): chhatri(x, 7., PL + 6.2, 1.4)
chhatri(148., -3.5, 1.0, 2.0, 2.6); chhatri(-12.5, -7., 1.1, 1.9, 2.5)
# behind: the old residence rises over everything
mass(50, 84, 36, 62, PL, 15.2, F3(PL) + [(PL + 11.8, .8, 2.6)], 60, cols=2.9); chhatri(67, 42, PL + 15.2, 3., 3.2, 12)
for x in (52., 82.): chhatri(x, 38., PL + 15.2, 1.6)
mass(16, 40, 40, 62, PL, 11.4, F2(PL) + [(PL + 7.9, .8, 2.5)], 70, cols=2.9)
for x in (18., 38.): chhatri(x, 42., PL + 11.4, 1.5)
for i, x in enumerate(np.arange(-12, 152, 9.)):                                 # lamps along the quay
    if 62 < x < 90: continue
    y, z = (-10.4, 1.1) if x < 11 else (-8.4, 1.) if x > 120 else (-5.4, PL); b.log('shade', (x, y, z), (x, y, z + 2.9), .05, 5, 'shade', 0); lathe(b, 'lampglass', (x, y, z + 2.85), [(0, 0), (.17, .06), (.22, .22), (.15, .40), (0, .46)], 8)
AZP, DP = math.atan(-.222), 292.; PM = Matrix.Translation((math.sin(AZP) * DP, math.cos(AZP) * DP, 0)) @ Matrix.Rotation(-AZP * .55, 4, 'Z') @ Matrix.Translation((-69., 0, 0))  # turned a little, so its right ends show their sides
b.make('palace', PM); print('palace at', [round(v, 1) for v in PM @ Vector((0, 0, 0))], [round(v, 1) for v in PM @ Vector((140, 0, 0))])
# trees in its courtyards
def libs(f, sub, lod=''):
    with bpy.data.libraries.load(f'{A}/{f}/{f}.blend') as (a, b_): b_.objects = [n for n in a.objects if n.startswith(f) and sub in n and lod in n]
    out = [o for o in b_.objects if o.type == 'MESH']
    for o in out: o.location = (0, 0, 0); o.modifiers.clear(); LIB.objects.link(o)
    return out
OAK = [o for o in libs('tree_small_02', '_LOD1') if 'leaves_' not in o.name]; P = np.array([tuple(PM @ Vector(q)) for q in ((3., 24., .5), (-2., 21., .5), (10., 37., 1.), (7., 41., 1.), (44., 37., 1.), (47., 44., 1.), (90., 44., 1.), (95., 40., 1.), (126., 36., 1.), (133., 33., 1.), (143., 12., .6), (28., 36.5, 1.))]); scatter('palace_trees', P, np.array([2.5, 1.9, 2.9, 2.5, 2.8, 2.5, 3.0, 2.7, 2.4, 2.0, 1.5, 2.5]), OAK, tilt=.05)
# floodlights at the water's edge, aimed up the walls
FL_ = []
def lamp(name, loc, e, col=(1., .60, .28), r=.06, spot=None):
    l = bpy.data.lights.new(name, 'SPOT' if spot else 'POINT'); l.energy = e; l.color = col; l.shadow_soft_size = r; o = bpy.data.objects.new(name, l); o.location = loc; C.objects.link(o)
    if spot: l.spot_size = math.radians(spot[1]); l.spot_blend = .8; o.rotation_euler = (Vector(spot[0]) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
for i, (x, y, ty, tz, e) in enumerate([(x, -5., 6., 7., 2300) for x in (12., 20., 28., 36.)] + [(x, -5., 2., 8., 2600) for x in (47., 54., 61.)] + [(x, -12., -3., 8., 3600) for x in (67., 76., 85.)] + [(x, -5., 3., 9., 2700) for x in (91., 99., 107., 115.)] + [(x, -7., 5., 5., 1700) for x in (124., 134.)] + [(-3., -8., 2., 5., 1300), (5., -8., 2., 5., 1300)]): lamp(f'lampFlood{i}', PM @ Vector((x, y, 1.9)), e * .6, (1., .66, .34), .4, (PM @ Vector((x, ty, tz)), 118))
for i, (x, y, z, e) in enumerate(((76., 3.5, PL + 11.2, 900), (67., 42., PL + 16.3, 800), (26., 8., PL + 9.6, 260), (104., 5., PL + 13.6, 260), (1., 6.5, 6.8, 320), (70., 4., PL + 2., 500), (82., 4., PL + 2., 500), (70., 4., PL + 7.2, 500), (82., 4., PL + 7.2, 500), (130., 9., PL + 2., 400))): lamp(f'lampKiosk{i}', PM @ Vector((x, y, z)), e, (1., .62, .28), .2)
# the right bank: hotels and havelis climbing from the water, seen through the arch
b = Lane(); r_ = random.Random(12)
for i, (x, y, z, w_, dp_, fl, rz) in enumerate(((228., 500., 1.2, 30., 16., 3, -.45), (266., 530., 1.6, 24., 16., 3, -.35), (196., 560., 1.2, 26., 15., 2, -.3), (296., 545., 3., 22., 18., 2, -.5), (246., 585., 5., 24., 16., 3, -.4), (212., 610., 4., 26., 16., 3, -.3), (276., 620., 8., 28., 18., 3, -.45), (176., 640., 2., 22., 14., 2, -.25), (232., 660., 8., 20., 16., 3, -.35), (306., 660., 12., 32., 20., 3, -.5), (156., 690., 2., 20., 13., 3, -.2))):
    b = Lane(); MAR = r_.choice(('marble2', 'marble2', 'ochrewall', 'marble', 'ochrewall')); h = 3.7 * fl + .9; mass(0, w_, 0, dp_, 0, h, [(3.7 * k, .9, 2.8) for k in range(fl)], 200 + i * 3, cols=3.1, arcade=(0,) if r_.random() < .5 else ())
    for x_ in (1.8, w_ - 1.8): chhatri(x_, 1.8, h, 1.5)
    if r_.random() < .5: chhatri(w_ / 2, 2.6, h, 2.2, 2.8)
    b.box(MAR, (w_ / 2, dp_ / 2, -4), (w_, dp_, 8)); b.make(f'haveli{i}', Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z')); lamp(f'lampHaveli{i}', Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Vector((w_ / 2, -9., 2.)), 3000, (1., .66, .36), .4)
x, y = rng.uniform(130, 340, 260), rng.uniform(470, 700, 260); scatter('rightbank', np.stack([x, y, np.full(260, .6) + np.clip((y - 540) / 18, 0, 9)], 1), rng.uniform(1.0, 2.3, 260), BL, tilt=.06)
