# ---------- stones, laid one by one ----------
def stones(name, O, U, V, N, cen, half, mat, seed, thick=.10, bulge=.012, rough=.006, nx=10, ny=7, round_=.30, skew=.10, hj=.006, tilt=.02, ang=None, pool=False, drop=None, facets=0):
    """worn blocks on a plane: O origin, U and V along it, N out of it; cen and half (n, 2) give each block's middle and half size"""
    O, U, V, N = (np.array(q, float) for q in (O, U, V, N)); r = np.random.default_rng(seed); n = len(cen); e = lambda k: np.r_[-1, np.linspace(-1, 1, k)[1:-1], 1]; A, B_ = np.meshgrid(np.r_[-1.0001, e(nx), 1.0001], np.r_[-1.0001, e(ny), 1.0001], indexing='ij'); a_, c_ = A.shape; rim = np.zeros_like(A, bool); rim[0] = rim[-1] = True; rim[:, 0] = rim[:, -1] = True; A, B_ = np.clip(A, -1, 1), np.clip(B_, -1, 1)
    hx, hy = half[:, 0, None, None], half[:, 1, None, None]; ex = np.minimum(.5, .06 / hx * round_ / .3); s = A * (1 - ex * .55 * np.abs(B_) ** 6) * hx; t_ = B_ * (1 - np.minimum(.5, .06 / hy * round_ / .3) * .55 * np.abs(A) ** 6) * hy; co_, si = 1., 0.
    off = r.uniform(0, 99, (n, 1, 1)); size = np.minimum(hx, hy); k4 = np.clip(r.normal(0, skew, (n, 2, 2, 2)), -2.2 * skew, 2.2 * skew); fa, fb = (A + 1) / 2, (B_ + 1) / 2; bil = lambda q: (q[:, 0, 0][:, None, None] * (1 - fa) * (1 - fb) + q[:, 1, 0][:, None, None] * fa * (1 - fb) + q[:, 0, 1][:, None, None] * (1 - fa) * fb + q[:, 1, 1][:, None, None] * fa * fb)     # every corner out of true
    s = s + size * (bil(k4[:, 0]) + skew * .55 * vn(off + B_ * 2.3, A * .7 + off, 3) * np.abs(A) ** 3 + skew * .25 * vn(off + B_ * 7, A * 2 + off, 5) * np.abs(A) ** 6); t_ = t_ + size * (bil(k4[:, 1]) + skew * .55 * vn(off + A * 2.3, B_ * .7 + off, 4) * np.abs(B_) ** 3 + skew * .25 * vn(off + A * 7, B_ * 2 + off, 6) * np.abs(B_) ** 6)
    if ang is not None: co_, si = np.cos(ang)[:, None, None], np.sin(ang)[:, None, None]; s, t_ = s * co_ - t_ * si, s * si + t_ * co_
    X, Y = cen[:, 0, None, None] + s, cen[:, 1, None, None] + t_; q = np.minimum(hx * (1 - np.abs(A)), hy * (1 - np.abs(B_))); h0 = r.normal(0, hj, (n, 1, 1)) + r.normal(0, tilt, (n, 1, 1)) * s + r.normal(0, tilt, (n, 1, 1)) * t_; h = h0 + bulge * (1 - np.maximum(np.abs(A), np.abs(B_)) ** 5) + rough * fbm(X * 7 + off, Y * 7, 5, 4) - bulge * .9 * np.exp(-q / (bulge * .8 + 1e-4))
    for _ in range(facets): w = r.uniform(0, 6.28, (n, 1, 1)); far = (A * np.cos(w) * hx + B_ * np.sin(w) * hy) / size; h = np.minimum(h, h0 + bulge * .9 - np.maximum(far - r.uniform(-.1, .75, (n, 1, 1)), 0) * size * r.uniform(.08, .42, (n, 1, 1)))     # broken faces
    h = np.where(rim, h - thick, h)
    if drop is not None: h = h + drop(X, Y)
    P = (O + X[..., None] * U + Y[..., None] * V + h[..., None] * N).reshape(-1, 3).astype('f4'); base = np.arange(a_ * c_).reshape(a_, c_); F0 = np.stack([base[:-1, :-1], base[1:, :-1], base[1:, 1:], base[:-1, 1:]], -1).reshape(-1, 4); F = (F0[None] + (np.arange(n) * a_ * c_)[:, None, None]).reshape(-1, 4).astype('i4')
    if np.dot(np.cross(U, V), N) < 0: F = F[:, ::-1]
    me = bpy.data.meshes.new(name); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 4, 'i4')); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.update(calc_edges=True)
    at_r = [('tone', np.broadcast_to(r.random((n, 1, 1)), h.shape)), ('low', np.clip(np.broadcast_to(rim, h.shape) * 1. + .55 * np.exp(-q / .006), 0, 1))] + ([('pool', np.clip(.45 - (h - bulge) / .050, .0, 1))] if pool else [])
    for k, v in at_r: me.attributes.new(k, 'FLOAT', 'POINT').data.foreach_set('value', np.ascontiguousarray(v, 'f4').ravel())
    me.materials.append(M[mat]); o = bpy.data.objects.new(name, me); C.objects.link(o); return o
def rubble(L, H, seed, lo=.075, hi=.20, wmin=.12, wmax=.46, gap=.006):
    """a dry-stone pattern: rough courses, now and then a big stone through two of them, small ones to fill"""
    r = np.random.default_rng(seed); cen, half = [], []; z = 0.; skip = []
    while z < H - .03:
        h = min(r.uniform(lo, hi), H - z); h = H - z if H - z - h < lo * .7 else h; x = -r.uniform(0, .2); nxt = []
        while x < L:
            w = np.clip(r.lognormal(math.log(h * 1.75), .42), wmin, wmax); x1 = x + w
            hit = next((q for q in skip if q[0] < x1 and q[1] > x), None)
            if hit:
                if hit[0] - x > .07: cen.append(((x + hit[0]) / 2, z + h / 2)); half.append(((hit[0] - x) / 2 - gap / 2, h / 2 - gap / 2))
                x = hit[1]; continue
            if r.random() < .16 and z + h * 1.9 < H: cen.append((x + w / 2, z + h * .93)); half.append((w / 2 - gap / 2, h * .93 - gap / 2)); nxt.append((x, x1, h * .86))
            elif r.random() < .20 and h > .12: f = r.uniform(.35, .65); [(cen.append((x + w / 2, z + h * m_)), half.append((w / 2 - gap / 2, h * k_ / 2 - gap / 2))) for m_, k_ in ((f / 2, f), ((1 + f) / 2, 1 - f))]
            else: cen.append((x + w / 2, z + h / 2)); half.append((w / 2 - gap / 2, h / 2 - gap / 2))
            x = x1
        skip = nxt; z += h
        if skip: hs = skip[0][2]; skip = [(a, c_, 0) for a, c_, q in skip]; z += 0.
    cen, half = np.array(cen), np.maximum(np.array(half), .02); k = (cen[:, 0] - half[:, 0] > -.25) & (cen[:, 0] + half[:, 0] < L + .25); cen, half = cen[k], half[k]; a, c_ = np.clip(cen[:, 0] - half[:, 0], .0, L), np.clip(cen[:, 0] + half[:, 0], .0, L); cen[:, 0], half[:, 0] = (a + c_) / 2, np.maximum((c_ - a) / 2, .015); return cen, half
def parapet(name, p0, p1, H, th, seed, faces=(1,), capmat='slate', cap=.055, over=.05, end0=True, end1=True, zb=-.05, fine=1.):
    """a rubble wall from p0 to p1 (its left side is face 1), capped with slabs"""
    p0, p1 = np.array([*p0, 0.]), np.array([*p1, 0.]); d = p1 - p0; L = np.linalg.norm(d); d /= L; n = np.array([-d[1], d[0], 0]); z = np.array([0, 0, 1.]); b = B(); b.box('mortar', Vector((p0 + p1) / 2 + z * (H + zb) / 2), (L - .09, th - .10, H - zb - .02), Euler((0, 0, math.atan2(d[1], d[0])))); b.make(name + '_core')
    for s_ in faces: c_, h_ = rubble(L, H - zb, seed + s_ + 5); stones(f'{name}_f{s_}', p0 + n * s_ * (th / 2 - .012) + z * zb, d, z, n * s_, c_, h_, 'rubble', seed + s_, .09, .020, .013, int(18 * fine), int(13 * fine), .05, .19, .014, .08, facets=9)
    for on, p_, s_ in ((end0, p0, -1), (end1, p1, 1)):
        if on: c_, h_ = rubble(th, H - zb, seed + 31 + s_, wmin=.12, wmax=.3); stones(f'{name}_e{s_}', p_ + d * s_ * (-.012) - n * th / 2 + z * zb, n, z, d * s_, c_, h_, 'rubble', seed + 9 + s_, .09, .020, .013, 18, 13, .05, .19, .014, .08, facets=9)
    r = np.random.default_rng(seed + 77); x = -over; c_, h_ = [], []
    while x < L + over - .1: w = min(r.uniform(.42, .95), L + over - x); w = L + over - x if L + over - x - w < .25 else w; c_.append((x + w / 2, r.normal(0, .010))); h_.append((w / 2 - .006, th / 2 + over + r.uniform(-.015, .025))); x += w
    c_, h_ = np.array(c_), np.array(h_); stones(name + '_cap', p0 + z * (H + cap), d, n, z, c_, h_, capmat, seed + 3, cap, .005, .008, 30, 18, .10, .10, .007, .016, facets=1)
    return lambda u, v=0.: p0 + d * u + n * v + z * (H + cap)
# the terrace: big worn flagstones in uneven rows
TX0, TX1, TY1 = -6.2, 3.1, 9.6; r = np.random.default_rng(8); y = .2; c_, h_ = [], []
dip = lambda X, Y: .016 * fbm(X / 2.6, Y / 2.6, 2, 3) - .024 * np.exp(-(((X + 1.9) / 1.5) ** 2 + ((Y - 5.9) / .75) ** 2)) - .016 * np.exp(-(((X - .35) / .7) ** 2 + ((Y - 6.0) / .30) ** 2))
while y < TY1:
    h = r.uniform(.42, .78); x = TX0 - r.uniform(0, .7)
    while x < TX1: w = r.uniform(.50, 1.25); two = r.random() < .22; [(c_.append((x + w / 2, y + h * m_)), h_.append((w / 2 - .006, h * k_ / 2 - .006))) for m_, k_ in (((.3, .6), (.8, .4)) if two else ((.5, 1.),))]; x += w
    y += h
c_, h_ = np.array(c_), np.array(h_); stones('terrace_flags', (0, 0, -.004), (1, 0, 0), (0, 1, 0), (0, 0, 1), c_, h_, 'flag', 9, .06, .004, .0060, 36, 24, .08, .085, .003, .005, r.normal(0, .012, len(c_)), True, dip)
X, Y = np.meshgrid(np.linspace(TX0 - .4, TX1 + .4, 500), np.linspace(0, TY1 + .4, 500), indexing='ij'); m, t, p = new('joint'); pos = nd(t, 'ShaderNodeTexCoord').outputs['Object']; c = mixc(t, noise(t, pos, 45., 6, .76), (.050, .040, .029), (.150, .120, .086)); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .97; Z = -.014 + .006 * fbm(X * 5, Y * 5, 1, 4) + dip(X, Y); grid('terrace_joint', X, Y, Z, m, dict(pool=np.clip(.75 - (Z + .012) / .05, 0, 1)))
RW = ((2.35, 1.35), (1.18, 8.75)); capR = parapet('parR', RW[0], RW[1], .92, .52, 100, (1, -1), end0=False, fine=1.2)                                # right, with the butter lamps
capS = parapet('parS', (1.05, 8.95), (-.60, 9.15), .84, .62, 200, (1,)); capL = parapet('parL', (-1.9, 7.75), (-5.25, 7.15), .55, .60, 300, (1, -1), cap=.07)
capL2 = parapet('parL2', (-5.05, 7.3), (-5.0, 2.2), .50, .58, 400, (1,), cap=.07, end1=False); capM = parapet('parM', (-.6, 9.5), (-2.4, 9.5), .30, .45, 500, (1,), cap=.05)
