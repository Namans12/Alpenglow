# ---------- road, kerbs, sidewalks, lawns ----------
DRIVE0, DRIVE1 = 13.6, 16.5
ys = [3.6]
while ys[-1] < 236: ys.append(ys[-1] + max(.022 if not QUICK else .05, ys[-1] * (.0050 if not QUICK else .010)))
ys = np.array(ys); nr = 150 if not QUICK else 70
U, Y = np.meshgrid(np.linspace(CURL, CURR, nr), ys, indexing='ij'); X = U + bend(Y); Z = gz(X - 0., Y); e_ = np.minimum(U - CURL, CURR - U); hollow = .55 * fbm(X / 1.9 + 3, Y / 2.6, 1, 4) + .40 * vn(X / 6, Y / 9, 3); pool = np.clip(.50 - (Z - rise(Y)) / .075 + .36 * hollow, .02, 1) * sm(75, 45, Y); tread = np.exp(-((U - .95) / .34) ** 2) + np.exp(-((U + .55) / .34) ** 2) + np.exp(-((U + 1.75) / .34) ** 2) + np.exp(-((U + 3.25) / .34) ** 2)
grid('lane_road', X, Y, Z, M['road'], dict(across=(U - CURL) / (CURR - CURL), edge=sm(.9, .0, e_), wheel=np.clip(tread, 0, 1), oil=np.exp(-((U - .2) / .5) ** 2) + np.exp(-((U + 2.5) / .5) ** 2), pool=pool, tread=np.clip(tread * 1.1 + .25 * vn(X * 1.3, Y / 4, 4), 0, 1)))
def strip(name, side, a, c_, n, mat, far=236., lift=0., attrs=None, res=1.):
    """a band of ground between two distances behind a kerb"""
    e = np.linspace(a, c_, n) if n < 60 else a + (c_ - a) * np.linspace(0, 1, n) ** 1.6; yy = ys[::max(1, int(1 * res))]; yy = yy[yy < far]; E, Y = np.meshgrid(e, yy, indexing='ij'); U = CURR + E if side > 0 else CURL - E; X = U + bend(Y); return grid(name, X, Y, gz(X, Y) + lift, M[mat], attrs(E, X, Y) if attrs else {})
shade_ = lambda X, Y: sum(np.exp(-((X - a) ** 2 + (Y - c_) ** 2) / r_ ** 2) for a, c_, r_ in ((7.2, 34., 5.), (-9.3, 34., 5.5), (9.4, 9.5, 6.), (3.6, 9., 3.), (-9.2, 54.4, 5.), (7.4, 47., 5.), (7.6, 62., 5.), (-9.6, 20., 6.)))
litter = lambda E, X, Y: dict(litter=np.clip(.10 + .75 * shade_(X, Y) + .35 * sm(.6, .15, E) + .30 * vn(X / 1.5, Y / 1.5, 2), 0, 1))
WR, WL = (1.45, 2.95), (1.75, 3.2)                                                # sidewalks, metres behind the kerb
strip('terrace_vergeR', 1, .15, WR[0], 30, 'lawn', attrs=litter, res=2); strip('terrace_vergeL', -1, .15, WL[0], 20, 'lawn', attrs=litter, res=2); strip('terrace_lawnR', 1, WR[1], 62., 90, 'lawn', attrs=litter, res=2); strip('terrace_lawnL', -1, WL[1], 90., 90, 'lawn', attrs=litter, res=2)
for side in (-1, 1):                                                              # dark earth well below every joint and driveway mouth, or the sky shows through them
    E, Y = np.meshgrid(np.linspace(-.4, 4.2, 4), ys[::6], indexing='ij'); X = (CURR + E if side > 0 else CURL - E) + bend(Y); grid(f'terrace_under{side}', X, Y, rise(Y) - .11, M['lawn'], dict(litter=0 * X))
    E, Y = np.meshgrid(np.linspace(.09, .24, 4), ys[::2], indexing='ij'); X = (CURR + E if side > 0 else CURL - E) + bend(Y); grid(f'terrace_fill{side}', X, Y, gz((CURR + .2 if side > 0 else CURL - .2) + bend(Y), Y) - .014, M['lawn'], dict(litter=0 * X))    # earth in the joint behind the kerb
def walk(name, side, a, c_, slab=1.52):
    e = np.linspace(a, c_, 34 if not QUICK else 16); E, Y = np.meshgrid(e, ys, indexing='ij'); U = CURR + E if side > 0 else CURL - E; X = U + bend(Y); k = np.floor(Y / slab).astype(int); r_ = np.random.default_rng(5 + side); h = r_.normal(0, .007, 400)[k % 400]; tl = r_.normal(0, .006, (2, 400)); f = Y - (k + .5) * slab; d_ = np.minimum(Y - k * slab, (k + 1) * slab - Y); j = np.exp(-(d_ / .013) ** 2); ed = sm(.14, 0, np.minimum(E - a, c_ - E))
    Z = gz(X, Y) + .018 + h + tl[0][k % 400] * f + tl[1][k % 400] * (E - (a + c_) / 2) - .012 * j - .012 * ed ** 2; grid(name, X, Y, Z, M['walk'], dict(slab=r_.random(400)[k % 400], joint=j, edge=ed * (.7 + .5 * vn(X, Y * 1.2, 3)), pool=np.clip(.33 - h * 14 + .22 * vn(X / 1.1, Y / 1.1, 4), .02, .62) * sm(60, 35, Y)))
walk('terrace_walkR', 1, *WR); walk('terrace_walkL', -1, *WL)
# kerbs of split granite
b = Lane(); y = 3.4
while y < 150:
    l = rnd.uniform(1.5, 2.3)
    for side in (1, -1):
        if side > 0 and DRIVE0 - .2 < y + l / 2 < DRIVE1 + .2 if 'DRIVE0' in globals() else False: continue
        u = CURR if side > 0 else CURL - .15; x = u + float(bend(y + l / 2)); z = float(rise(y + l / 2)); h = .145 + rnd.gauss(0, .006)
        if y < 34: rough_box(b, 'kerb', x, x + .15, y + .006, y + l - .006, z - .1, z + h, .018, .007, .05 if y < 16 else .12)
        else: b.box('kerb', (x + .075, y + l / 2, z + h / 2 - .05), (.15, l - .012, h + .1), Euler((0, 0, -math.atan(2 * .004 * max(0, y - 120)))))
    y += l
b.make('kerbs')
# driveways between the houses: old asphalt across verge, sidewalk and lawn
DRV = [(13.6, 16.5, 24.), (44.6, 47.2, 24.), (72., 74.6, 26.)]; DRVL = [(44., 46.6, 24.), (84., 86.8, 24.)]
for side, L_ in ((1, DRV), (-1, DRVL)):
    for a, c_, far_ in L_:
        E, Y = np.meshgrid(np.linspace(-.02, far_, 160), np.linspace(a, c_, 30), indexing='ij'); fl = .5 * sm(1.2, 0, E); Y = a - fl + (Y - a) / (c_ - a) * (c_ - a + 2 * fl); U = CURR + E if side > 0 else CURL - E; X = U + bend(Y); z = gz(X, Y); Z = np.where(E < 1.4, rise(Y) + .02 + (z + .025 - rise(Y) - .02) * sm(0, 1.3, E), z + .028); q = np.minimum(Y - Y.min(1, keepdims=True), Y.max(1, keepdims=True) - Y); grid(f'terrace_drive{side}{a}', X, Y, Z, M['road'], dict(across=0 * E, edge=sm(.5, 0, q), wheel=0 * E, oil=0 * E + .3, pool=0 * E, tread=0 * E))
for o in C.objects:                                                            # the verge dips to let each driveway down to the road
    if not o.name.startswith('terrace_verge'): continue
    V = np.zeros(len(o.data.vertices) * 3, 'f4'); o.data.vertices.foreach_get('co', V); V = V.reshape(-1, 3); ri = 'vergeR' in o.name; u_ = V[:, 0] - bend(V[:, 1]); E = u_ - CURR if ri else CURL - u_
    for a, c_, _ in (DRV if ri else DRVL):
        fl = .5 * sm(1.2, 0, E) - .06; k = (V[:, 1] > a - fl) & (V[:, 1] < c_ + fl) & (E < 1.5); r0 = rise(V[:, 1]) + .02; V[:, 2] = np.where(k, np.minimum(V[:, 2], r0 + (V[:, 2] - r0) * sm(0, 1.3, E) - .035), V[:, 2])
    o.data.vertices.foreach_set('co', V.ravel()); o.data.update()
# ---------- grass: blades near the eye ----------
def field(n, u0, u1, y0, y1, ok):
    u, y = rng.uniform(u0, u1, n), y0 + (y1 - y0) * rng.random(n) ** 1.5; x = u + bend(y); k = seen(x, y); u, x, y = u[k], x[k], y[k]; z = gz(x, y); k = rng.random(len(x)) < ok(u, y); return np.stack([x[k], y[k], z[k]], 1)
def offpath(u, y):
    r_, l_ = u - CURR, CURL - u; ok = np.ones(len(u), bool)
    for a, c_, _ in DRV: ok &= ~((r_ > 0) & (y > a - .1) & (y < c_ + .1))
    for a, c_, _ in DRVL: ok &= ~((l_ > 0) & (y > a - .1) & (y < c_ + .1))
    return ok & ~((r_ > WR[0] - .03) & (r_ < WR[1] + .03)) & ~((l_ > WL[0] - .03) & (l_ < WL[1] + .03)) & ((r_ > .17) | (l_ > .17))
def libs(f, sub, lod=''):
    with bpy.data.libraries.load(f'{A}/{f}/{f}.blend') as (a, b_): b_.objects = [n for n in a.objects if n.startswith(f) and sub in n and lod in n]
    out = [o for o in b_.objects if o.type == 'MESH']
    for o in out: o.location = (0, 0, 0); o.modifiers.clear(); LIB.objects.link(o)
    return out
exec("def recolour" + open(os.path.join(HERE, 'kyoto', 'materials_.py'), encoding='utf8').read().split('def recolour', 1)[1].split('\n\n')[0].split('\ndef ')[0].split('\nfor ')[0].split('\nM[')[0].split('\nm, t')[0].split('\n#')[0])
gr = lib('grass_medium_01', [f'grass_medium_01_{k}_LOD1' for k in ('mid_a', 'mid_b', 'large_a', 'large_b')]); recolour(gr, .5, by(1., .95, .8, .55), by(1.5, 1.35, 1.1, 1.1), by((.72, 1., .50), (.66, .95, .46), (.92, .95, .55), (1.25, 1.02, .72)))
P = field(by(330000, 330000, 260000, 70000) if not QUICK else 40000, -16., 24., 4.6, 46., lambda u, y: offpath(u, y) * np.clip(9 / y, .12, .9)); scatter('grass_lawn', P - [0, 0, .01], rng.uniform(.18, .36, len(P)) * by(1., 1.05, 1., .6), gr, tilt=.2); print('grass', len(P))
P = np.concatenate([np.stack([np.full(700, u_) + rng.normal(0, .02, 700) + bend(y_ := 4.4 + 40 * rng.random(700) ** 1.5), y_, 0 * y_], 1) for u_ in (CURR + .17, CURR + WR[0] - .02, CURR + WR[1] + .02, CURL - .17, CURL - WL[0] + .02, CURL - WL[1] - .02)]); P = P[seen(P[:, 0], P[:, 1])]; k = np.ones(len(P), bool)
for a, c_, _ in DRV: k &= ~((P[:, 0] > 0) & (P[:, 1] > a - .15) & (P[:, 1] < c_ + .15))
P = P[k]; P[:, 2] = gz(P[:, 0], P[:, 1]); scatter('grass_edge', P, rng.uniform(.20, .42, len(P)) * by(1., 1.15, 1., .8), gr, tilt=.3)
