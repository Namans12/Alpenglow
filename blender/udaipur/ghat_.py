# ---------- the bathing steps ----------
# Ghat frame: lx rises away from the lake, ly runs along the steps into the picture; the pavilion's near left corner is the origin.
class Stone(Lane):
    """every side of one block comes from the same piece of rock"""
    hold = None
    def add(s, mat, vs, fs, uvs, smooth=False, top=None, foot=None):
        super().add(mat, vs, fs, uvs, smooth, top, foot)
        if s.hold is not None: s.d[mat]['r'][-len(vs):] = [s.hold] * len(vs)
mark = set(C.objects); b = Stone(); LAND, RISE, GO, LX0 = 2.95, .18, .46, 3.50
stepz = lambda lx: LAND - RISE * max(0, math.ceil((LX0 - lx) / GO - 1e-6))
def block(mat, x0, x1, y0, y1, z0, z1, rad=.022, amp=.010, res=.05, tilt=.0, sides='xXyYZ'):
    b.hold = rnd.random(); n0 = {m_: len(d_['v']) for m_, d_ in b.d.items()}; rough_box(b, mat, x0, x1, y0, y1, z0, z1, rad, amp, res, sides=sides, foot=z0)
    if tilt:                                                                   # settled a little, each its own way
        a, c_ = rnd.gauss(0, tilt), rnd.gauss(0, tilt); xm, ym = (x0 + x1) / 2, (y0 + y1) / 2; V = b.d[mat]['v']; i0 = n0.get(mat, 0)
        for i in range(i0, len(V)): x, y, z = V[i]; V[i] = (x, y, z + a * (x - xm) + c_ * (y - ym))
    b.hold = None
for k in range(25):
    z = LAND - RISE * (k + 1); x1 = LX0 - GO * k; x0 = x1 - GO; y = -15.2 + rnd.uniform(0, .8); near_ = .028 if x1 < 2.8 and k < 17 else .05
    while y < .02:
        l = rnd.uniform(.85, 1.75); y1 = min(y + l, .03); y1 = .03 if .03 - y1 < .35 else y1
        if y1 > -12.3: res_ = near_ if y1 < -3.5 else .04; block('step', x0 - .035, x1 + .03, y + .004, y1 - .004, z - RISE - .05, z + rnd.gauss(0, .003), .026, .009, res_, .006)
        y = y1
x = LX0
while x < 6.:                                                                  # the landing, in large slabs
    w_ = rnd.uniform(.62, .95); y = -15. + rnd.uniform(0, .7)
    while y < 3.: l = rnd.uniform(.9, 1.5); block('landing', x + .004, x + w_ - .004, y + .004, y + l - .004, LAND - .2, LAND + rnd.gauss(0, .003), .018, .007, .09, .004); y += l
    x += w_
b.add('shade', [(LX0 - 11.2, -15, LAND - RISE * 24 - .5), (LX0, -15, LAND - .42), (LX0, .0, LAND - .42), (LX0 - 11.2, .0, LAND - RISE * 24 - .5)], [(0, 1, 2, 3)], [[(0, 0), (1, 0), (1, 1), (0, 1)]])

# ---------- carving ----------
def petals(mat, p0, p1, z, h=.085, w=.085, out=(0, -1, 0), d_=.030):
    """a row of hanging lotus petals under a ledge"""
    p0, p1 = Vector(p0), Vector(p1); L = (p1 - p0).length; u = (p1 - p0) / L; n = Vector(out); k = max(1, round(L / w)); w = L / k; prof = [(.47, 0), (.49, .30), (.40, .62), (.22, .86), (0, 1.)]
    for i in range(k):
        c = p0 + u * (i + .5) * w; V = []
        for a, e in prof: V += [c + u * s * a * w + n * (d_ * (1 - .55 * e ** 2) * q) + Vector((0, 0, z - h * e)) for s, q in ((-1, .45), (-.5, .9), (0, 1.15), (.5, .9), (1, .45))]
        F = [(j * 5 + q, j * 5 + q + 1, j * 5 + q + 6, j * 5 + q + 5) for j in range(4) for q in range(4)]; b.add(mat, V, F, [[(V[q].x + V[q].y, V[q].z) for q in f_] for f_ in F], True)
        rim = [c + u * s * a * w + Vector((0, 0, z - h * e)) for s, E_ in ((-1, prof), (1, prof[::-1])) for a, e in E_]; idx = [0, 5, 10, 15, 20, 24, 19, 14, 9, 4]; fr_ = [V[q] for q in idx]; b.add(mat, fr_ + rim, [(q, (q + 1) % 10, 10 + (q + 1) % 10, 10 + q) for q in range(10)], [[(0, 0), (.02, 0), (.02, .02), (0, .02)]] * 10)
def bump_field(samples):
    S_ = np.array(samples, float)
    def h(x, z):
        sh = np.shape(x); q = np.stack([np.ravel(x), np.ravel(z)], 1); out = np.zeros(len(q))
        for i in range(0, len(S_), 400): s = S_[i:i + 400]; d2 = (q[:, None, 0] - s[None, :, 0]) ** 2 + (q[:, None, 1] - s[None, :, 1]) ** 2; out = np.maximum(out, (s[None, :, 3] * np.sqrt(np.clip(1 - d2 / s[None, :, 2] ** 2, 0, 1))).max(1))
        return out.reshape(sh)
    return h
def scrolls(circles, seed=0, hh=.026):
    """a vine that curls into every space it is given, with leaves along the stem and a flower in each curl"""
    r = np.random.default_rng(seed); Q = []
    for i, (cx, cz, R_) in enumerate(circles):
        sg = 1 if i % 2 else -1; a0 = r.uniform(0, 6.28); n = int(R_ * 900) + 20; th = np.linspace(0, 1.55 * 2 * np.pi, n); rr = R_ * .94 * np.exp(-th * .135)
        for a, q in zip(th, rr): Q.append((cx + q * math.cos(a0 + sg * a), cz + q * math.sin(a0 + sg * a), .0095 + .006 * q / R_, hh * .85))
        for k in range(9):                                                     # leaves outside the stem
            a = a0 + sg * (k * .62 + .2); q = R_ * .94 * math.exp(-(k * .62 + .2) * .135)
            for e in np.linspace(0, 1, 9): an = a + sg * .55 * e; rq = q + R_ * .30 * math.sin(e * 1.9) * (1 - .25 * e) * (1 if k % 2 else -.9); Q.append((cx + rq * math.cos(an), cz + rq * math.sin(an), (.015 * math.sin(math.pi * min(1, e * .9 + .12)) + .003) * min(1.2, R_ / .10), hh * (1.05 - .4 * e)))
        for k in range(6):                                                     # the flower
            a = k * 1.047 + a0
            for e in (.45, .75, 1.): Q.append((cx + R_ * .21 * e * math.cos(a), cz + R_ * .21 * e * math.sin(a), R_ * .085 * (1.1 - .3 * e) + .003, hh * 1.1))
        Q.append((cx, cz, R_ * .10, hh * 1.45))
    return Q
def pack(inside, x0, x1, z0, z1, rmax, rmin, seed, n=4000):
    """circles that fill a shape without touching, big ones first"""
    r = np.random.default_rng(seed); out = []
    for rad in np.linspace(rmax, rmin, 7):
        for _ in range(n // 7):
            x, z = r.uniform(x0, x1), r.uniform(z0, z1)
            if inside(x, z, rad) and all(math.hypot(x - a, z - c) > (rad + q) * .97 for a, c, q in out): out.append((x, z, rad))
    return out
def sheet(mat, P, N, h, uv, flip=False):
    """a carved face: points P (a x c x 3), raised along N by h"""
    a, c = h.shape; V = (P + h[..., None] * np.array(N)).reshape(-1, 3); i = np.arange(a * c).reshape(a, c); F = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    if flip: F = F[:, ::-1]
    uv = uv.reshape(-1, 2); b.add(mat, V, F.tolist(), [[tuple(uv[q]) for q in f_] for f_ in F], True)
def arch_line(W, zs, rise, foils=9, n=22, deep=.060):
    """a scalloped, pointed arch from the left springing to the right: points (x, z)"""
    w = W / 2; t_ = np.linspace(0, 1, foils * n + 1); ang = np.abs(1 - 2 * t_) * math.pi / 2; x = -np.sign(.5 - t_) * w * np.sin(ang) ** 1.0; z = rise * np.cos(ang) ** .80 * (1 + .0 * x); tip = np.exp(-(x / (.16 * w)) ** 2) * .055 * rise; z = z + tip
    dx, dz = np.gradient(x), np.gradient(z); L = np.hypot(dx, dz) + 1e-9; nx, nz = -dz / L, dx / L; s = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(z)))]; f_ = s / s[-1] * foils; k = deep * (np.sqrt(np.abs(np.sin(np.pi * f_)) + 1e-9) - 1.0); nx, nz = np.where(nz < 0, -nx, nx), np.abs(nz); edge = np.clip(np.minimum(s, s[-1] - s) / (s[-1] / foils * .5), 0, 1)
    return np.stack([x + nx * k * edge, zs + np.maximum(z + nz * k * edge, 0)], 1)
def arch_panel(mat, o, u, n, W, width, zs, rise, ztop, thick, seed, foils=9, carve=True, rows=70):
    """a wall with a scalloped opening, its spandrels carved: o is the floor point at the middle of the front face, u along it, n out of it"""
    o, u, n = (np.array(q, float) for q in (o, u, n)); A_ = arch_line(width, zs, rise, foils); m_ = len(A_); s = np.linspace(0, 1, m_); hw = W / 2; side = (ztop - zs) / (2 * (ztop - zs) + W); rx = np.interp(s, [0, side, 1 - side, 1], [-hw, -hw, hw, hw]); rz = np.interp(s, [0, side, 1 - side, 1], [zs, ztop, ztop, zs]); t_ = np.r_[0, np.linspace(.012, 1, rows)]
    X = A_[:, None, 0] * (1 - t_) + rx[:, None] * t_; Z = A_[:, None, 1] * (1 - t_) + rz[:, None] * t_; flat_ = lambda X, Z: o + X[..., None] * u + np.stack([0 * Z, 0 * Z, Z], -1); uv = np.stack([X, Z], -1)
    if carve:
        dist = lambda x, z: np.hypot(A_[:, 0] - x, A_[:, 1] - z).min(); above = lambda x, z: z > np.interp(x, A_[:, 0], A_[:, 1]) if abs(x) < width / 2 else True
        ins = lambda x, z, r: x + r < -.035 and x - r > -hw + .055 and z + r < ztop - .055 and z - r > zs + .04 and above(x, z) and dist(x, z) > r + .050; L_ = pack(ins, -hw, 0, zs, ztop, .17, .034, seed); Q = scrolls(L_, seed); Q += [(-a, c, e, g_) for a, c, e, g_ in Q]; h = bump_field(Q)(X, Z)
        da = np.array([np.hypot(A_[::2, 0][:, None] - X[i][None], A_[::2, 1][:, None] - Z[i][None]).min(0) for i in range(m_)]); band = .013 * np.clip(1 - np.abs(da - .020) / .011, 0, 1) ** .5 + .009 * np.clip(1 - np.abs(da - .040) / .006, 0, 1) ** .5; er = np.minimum(np.minimum(hw - np.abs(X), ztop - Z), 9.); band = np.maximum(band, .013 * np.clip(1 - np.abs(er - .024) / .014, 0, 1) ** .5); h = np.maximum(h, band); h = np.where(t_[None] <= 0, 0, h)
    else: h = 0 * X
    sheet(mat, flat_(X, Z), n, h, uv); P1 = flat_(X[:, :2], Z[:, :2])[:, 0]; back = P1 - n * thick; b.add(mat, np.concatenate([P1, back]), [(i, i + 1, m_ + i + 1, m_ + i) for i in range(m_ - 1)], [[(s[i] * 3, 0), (s[i + 1] * 3, 0), (s[i + 1] * 3, thick), (s[i] * 3, thick)] for i in range(m_ - 1)])
    sheet(mat, flat_(X[:, [0, -1]], Z[:, [0, -1]]) - n * thick, n, 0 * X[:, [0, -1]], uv[:, [0, -1]], True)
def jali(mat, o, u, n, W, z0, z1, th_=.045, cell=.0055, pitch=.115, kind=0):
    """a pierced stone screen: flowers of six petals cut from one slab"""
    o, u, n = (np.array(q, float) for q in (o, u, n)); na, nc = int(W / cell), int((z1 - z0) / cell); x, z = (np.arange(na) + .5) * cell - W / 2, (np.arange(nc) + .5) * cell; X, Z = np.meshgrid(x, z, indexing='ij'); k = 4 * math.pi / math.sqrt(3) / pitch; w3 = [np.cos(k * (X * math.cos(a) + (Z - (z1 - z0) / 2) * math.sin(a))) for a in (math.pi / 2, math.pi / 2 + 2.0944, math.pi / 2 + 4.1888)]; f_ = sum(w3)
    hole = (f_ > .95) | (f_ < -1.28); er = np.minimum(np.minimum(W / 2 - np.abs(X), Z), (z1 - z0) - Z); solid = ~hole | (er < .045); i = np.arange((na + 1) * (nc + 1)).reshape(na + 1, nc + 1); gx, gz = np.meshgrid(np.arange(na + 1) * cell - W / 2, np.arange(nc + 1) * cell + z0, indexing='ij'); fr_ = o + gx[..., None] * u + np.stack([0 * gz, 0 * gz, gz], -1); V = np.concatenate([fr_.reshape(-1, 3), (fr_ - n * th_).reshape(-1, 3)]); N_ = (na + 1) * (nc + 1)
    q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1)[solid]; F = [q, q[:, ::-1] + N_]; sp = np.pad(solid, 1)
    for dx, dz, e in ((-1, 0, (0, 3)), (1, 0, (2, 1)), (0, -1, (1, 0)), (0, 1, (3, 2))):
        nb = sp[1 + dx:na + 1 + dx, 1 + dz:nc + 1 + dz]; m_ = solid & ~nb; q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1)[m_]; F.append(np.stack([q[:, e[0]], q[:, e[1]], q[:, e[1]] + N_, q[:, e[0]] + N_], 1))
    F = np.concatenate(F); uu = np.concatenate([np.stack([gx, gz], -1).reshape(-1, 2)] * 2); b.add(mat, V, F.tolist(), [[tuple(uu[j]) for j in f_] for f_ in F])

# ---------- the stepped wall beside the ghat ----------
TH_ = 1.10; BLK = .96; NB = 5; capz = lambda i: 2.56 - .42 * i
for i in range(NB):
    x1 = -BLK * i; x0 = x1 - BLK; top = capz(i); z = -1.6; course = [z]
    while course[-1] < top - .12: course.append(min(top - .11, course[-1] + rnd.choice((.30, .34, .38)))); course = course[:-1] + [top - .11] if top - .11 - course[-1] < .14 else course
    for a, c_ in zip(course, course[1:]):
        if c_ < -.7: continue
        cut = rnd.uniform(.3, .7) * BLK if rnd.random() < .75 else None
        for xa, xb in ([(x0, x1)] if cut is None else [(x0, x0 + cut), (x0 + cut, x1)]): block('wallblock', xa + .003, xb - .003, -.02 + rnd.gauss(0, .004), TH_, a + .003, c_ - .003, .014, .010, .045, sides='xXyZ')
    block('cap', x0 - .07, x1 + .0, -.09, TH_ + .06, top - .115, top, .022, .008, .03); petals('cap', (x0 - .03, -.022, 0), (x1, -.022, 0), top - .115, .095, .082); petals('cap', (x0 - .002, TH_, 0), (x0 - .002, -.02, 0), top - .115, .095, .082, (-1, 0, 0))
    b.box('cap', ((x0 + x1) / 2, -.028, top - .225), (BLK, .03, .018), None, .001)
ENDX = -BLK * NB; block('wallblock', ENDX - 1.25, ENDX, -.05, TH_ + .2, -1.6, .10, .05, .02, .05); block('cap', ENDX - .62, ENDX + .02, -.1, TH_ + .1, -.3, .42, .04, .016, .04)
# the plinth under the pavilion
W = 2.36; FZ = 2.95
z = -1.6; course = [z + .36 * k for k in range(12)] + [FZ - .14]
for a, c_ in zip(course, course[1:]):
    if c_ < -.5: continue
    x = -.0
    while x < W + 1.6: l = rnd.uniform(.55, 1.05); block('wallblock', x + .003, min(x + l, W + 1.6) - .003, -.02 + rnd.gauss(0, .004), .4, a + .003, c_ - .003, .014, .010, .035, sides='xXyZ'); x += l
    y = .4
    while y < W + .05: l = rnd.uniform(.6, 1.); block('wallblock', -.02 + rnd.gauss(0, .004), .4, y + .003, min(y + l, W + .1) - .003, a + .003, c_ - .003, .014, .010, .05, sides='xYyZ'); y += l
b.box('wallblock', (W / 2 + .8, W / 2, .5), (W + 1.4, W - .2, 4.6))
for x in np.arange(0, W + 1.6, .99): block('cap', x - (.10 if x == 0 else 0), min(x + .986, W + 1.6), -.12, .5, FZ - .14, FZ, .022, .007, .025)
for y in np.arange(.5, W, .93): block('cap', -.10, .5, y, y + .926, FZ - .14, FZ, .022, .007, .04)
for x in np.arange(.5, W + 1.6, .7): 
    for y in np.arange(.5, W, .7): block('landing', x + .003, x + .697, y + .003, y + .697, FZ - .14, FZ, .012, .005, .05)
petals('cap', (-.07, -.022, 0), (W + 1.6, -.022, 0), FZ - .14, .11, .095); petals('cap', (-.022, W, 0), (-.022, -.05, 0), FZ - .14, .11, .095, (-1, 0, 0)); b.box('cap', (W / 2 + .8, -.03, FZ - .275), (W + 1.66, .035, .022), None, .001)
