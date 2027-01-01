# ---------- coconut palms, banana plants, broad trees, bushes, water hyacinth: all grown here ----------
def joined(name, parts, link=LIB):
    """one mesh from (V, F, material, tone) parts; faces are quads"""
    me = bpy.data.meshes.new(name); n = 0; VV, FF, TT, MI, mats = [], [], [], [], []
    for V, F, mat, tone in parts:
        V, F = np.asarray(V, 'f4').reshape(-1, 3), np.asarray(F, 'i4').reshape(-1, 4)
        if mat not in mats: mats.append(mat)
        VV.append(V); FF.append(F + n); TT.append(np.broadcast_to(np.asarray(tone, 'f4'), len(V))); MI.append(np.full(len(F), mats.index(mat), 'i4')); n += len(V)
    V, F = np.concatenate(VV), np.concatenate(FF); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 4, 'i4'))
    for q in mats: me.materials.append(M[q])
    me.polygons.foreach_set('material_index', np.concatenate(MI)); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.attributes.new('tone', 'FLOAT', 'POINT').data.foreach_set('value', np.concatenate(TT).astype('f4')); me.update(calc_edges=True); o = bpy.data.objects.new(name, me); link.objects.link(o); return o
def pipe(P, rad, seg=8):
    P = np.asarray(P, float); m = len(P); rad = np.broadcast_to(rad, m); T = unit3(np.gradient(P, axis=0)); a = np.array([.13, .97, .2]); U = unit3(np.cross(T, a)); W = np.cross(T, U); th = np.arange(seg) / seg * 2 * np.pi
    V = (P[:, None] + rad[:, None, None] * (np.cos(th)[None, :, None] * U[:, None] + np.sin(th)[None, :, None] * W[:, None])).reshape(-1, 3); i, j = np.meshgrid(np.arange(m - 1), np.arange(seg), indexing='ij'); k = (j + 1) % seg; return V, np.stack([i * seg + j, i * seg + k, (i + 1) * seg + k, (i + 1) * seg + j], -1).reshape(-1, 4)
def blades(Q, W):
    """strips: Q (n, k, 3) points along each, W (n, k, 3) half-widths"""
    n, k = Q.shape[:2]; V = np.stack([Q - W, Q + W], 2).reshape(-1, 3); b = (np.arange(n) * k * 2)[:, None] + np.arange(k - 1)[None] * 2; return V, np.stack([b, b + 1, b + 3, b + 2], -1).reshape(-1, 4)
def ball(c, r, squash=1., seg=8, rows=6):
    th = np.linspace(0, math.pi, rows); P = np.stack([np.zeros(rows), np.zeros(rows), np.cos(th) * r * squash], 1) + c; V = np.concatenate([np.stack([np.cos(a := np.arange(seg) / seg * 6.2832) * r * math.sin(t_), np.sin(a) * r * math.sin(t_), np.full(seg, r * squash * math.cos(t_))], 1) + c for t_ in th]); i, j = np.meshgrid(np.arange(rows - 1), np.arange(seg), indexing='ij'); k = (j + 1) % seg; return V, np.stack([i * seg + j, (i + 1) * seg + j, (i + 1) * seg + k, i * seg + k], -1).reshape(-1, 4)
def frond(r, c, az, el, L, tone, n=74, droop=1.15):
    """one leaf: an arching rib with two combs of leaflets that hang from it"""
    K = 15; t_ = np.linspace(0, 1, K); e = np.maximum(el - droop * t_ ** 1.35 - .10 * np.sin(t_ * 9) * r.normal(0, .3), -1.50); sway = az + r.normal(0, .10) * t_ ** 2; D = np.stack([np.cos(sway) * np.cos(e), np.sin(sway) * np.cos(e), np.sin(e)], 1); P = c + np.concatenate([[[0, 0, 0]], np.cumsum((D[1:] + D[:-1]) / 2 * L / (K - 1), 0)])
    parts = [(*pipe(P, .040 * (1 - t_) ** .8 + .006, 5), 'palm', max(tone, .34) if tone > .2 else .05)]; roll = r.normal(0, .35)
    for sg in (-1, 1):
        x = np.linspace(.13, .995, n) + r.normal(0, .002, n); at3 = lambda A_: np.stack([np.interp(x, t_, A_[:, k]) for k in range(3)], 1); b0, T = at3(P), unit3(at3(D)); side = unit3(np.cross(T, [0, 0, 1.]) + 1e-6); up = np.cross(side, T); s2 = side * math.cos(roll) + up * math.sin(roll) * sg; u2 = np.cross(s2, T)
        an = (1.22 - .78 * x + r.normal(0, .07, n))[:, None]; ln = (L * .205 * (.50 + .62 * np.sin(np.pi * np.clip(x * 1.02 - .02, 0, 1) ** .85)) * np.clip((1.06 - x) * 5, .35, 1) * r.uniform(.84, 1.1, n))[:, None]
        d = unit3(T * np.cos(an) + s2 * sg * np.sin(an) + u2 * r.normal(.30, .10, (n, 1))); g = np.array([0, 0, -1.]); soft = r.uniform(.6, 1.35, (n, 1)); d1 = unit3(d + g * .42 * soft); d2 = unit3(d + g * 1.15 * soft); d3 = unit3(d + g * 2.1 * soft)
        Q = np.stack([b0, b0 + d * ln * .28, b0 + (d * .28 + d1 * .27) * ln, b0 + (d * .28 + d1 * .27 + d2 * .25) * ln, b0 + (d * .28 + d1 * .27 + d2 * .25 + d3 * .20) * ln], 1)
        w = unit3(np.cross(d, np.cross(T, d)) + r.normal(0, .18, (n, 3)) + u2 * .45 * sg); hw = np.array([.35, 1., .9, .6, .08])[None, :, None] * (.0235 * r.uniform(.85, 1.15, n))[:, None, None]; V, F = blades(Q, w[:, None] * hw); tn = np.clip(tone + r.normal(0, .07, n)[:, None] + np.linspace(0, -.10, 5)[None] * (x[:, None] > .5), .0, 1.); parts.append((V, F, 'palm', np.repeat(tn[..., None], 2, 2).ravel()))
    return parts
def palm(name, seed, H, lean, young=False, n=74):
    """stands at the origin and leans towards +x"""
    r = np.random.default_rng(seed); K = 26; t_ = np.linspace(0, 1, K); P = np.stack([lean * (1.5 * t_ - .55 * t_ ** 2.4) + .10 * np.sin(t_ * 5 + seed), .16 * np.sin(t_ * 3.6 + seed * 2), H * t_ - .5 * (t_ < .01)], 1); rad = .115 + .045 * (1 - t_) + .14 * np.exp(-t_ * H / .55); V, F = pipe(P, rad, 10); parts = [(V, F, 'palmtrunk', np.repeat(t_ * H, 10))]; top = P[-1]; nf = int(r.integers(27, 33)) if not young else 15
    for k in range(nf):
        f = k / (nf - 1); el = 1.42 - 2.30 * f ** .92 + r.normal(0, .07); az = k * 2.39996 + r.normal(0, .12); L = (4.9 if not young else 3.9) * (.62 + .46 * math.sin(math.pi * min(1, .22 + f * .75))) * r.uniform(.92, 1.08); tone = .95 - .55 * f + r.normal(0, .05); tone = (.10 if r.random() < .55 else .26) if f > .90 and not young else tone
        parts += frond(r, top + np.array([math.cos(az), math.sin(az), 0]) * .10 + [0, 0, .25 * (1 - f)], az, el, L, tone, n, r.uniform(.95, 1.35) * (.75 + .4 * f) if f < .9 else .5)
    th = np.linspace(0, 1, 6); parts.append((*pipe(top + np.stack([0 * th, 0 * th, -.35 + .9 * th], 1), .16 * (1 - .75 * th), 8), 'husk', 0))
    if not young:
        for q in range(r.integers(3, 5)):                                      # bunches of nuts on their stalks, green above, ripe below
            az = r.uniform(0, 6.28); c = top + np.array([math.cos(az) * .42, math.sin(az) * .42, -.28 - .14 * q]); parts.append((*pipe([top + [0, 0, .1], top + np.array([math.cos(az) * .3, math.sin(az) * .3, .05]), c], .022, 5), 'husk', 0)); mt = 'nut' if q < 2 or r.random() < .5 else 'nutripe'
            for _ in range(r.integers(5, 10)): parts.append((*ball(c + r.normal(0, .125, 3), r.uniform(.105, .135), 1.15, 8, 6), mt, 0))
    return joined(name, parts)
def banana(name, seed, H):
    r = np.random.default_rng(seed); parts = []
    for s_ in range(r.integers(2, 4)):
        b0 = np.array([*r.normal(0, .45, 2), 0]) * (s_ > 0); h = H * (1 if s_ == 0 else r.uniform(.45, .8)); t_ = np.linspace(0, 1, 8); tilt = r.normal(0, .12, 2); P = b0 + np.stack([tilt[0] * t_ ** 2 * h, tilt[1] * t_ ** 2 * h, h * t_ - .2], 1); parts.append((*pipe(P, .13 * (1 - .45 * t_) * (h / H) ** .5, 9), 'bananastem', 0)); top = P[-1]; nl = r.integers(8, 11)
        for k in range(nl):
            f = k / (nl - 1); az = k * 2.4 + r.normal(0, .3); el = 1.40 - 1.5 * f + r.normal(0, .1); L = h * r.uniform(.72, .92) * (.75 + .25 * f); K = 27; u = np.linspace(0, 1, K); e = np.maximum(el - (1.0 + .9 * f) * u ** 1.6, -1.45); D = np.stack([math.cos(az) * np.cos(e), math.sin(az) * np.cos(e), np.sin(e)], 1); R = top + np.concatenate([[[0, 0, 0]], np.cumsum(D[1:] * L / (K - 1), 0)]); side = np.array([-math.sin(az), math.cos(az), 0]); up = np.cross(D, side) * -1; up *= np.sign(up[:, 2:] + 1e-6); parts.append((*pipe(R, .022 * (1 - u) + .006, 5), 'banana', .9)); tn = .95 - .5 * f + r.normal(0, .06) if f < .88 else r.uniform(.05, .25)
            wd = L * .135 * np.sin(np.pi * np.clip((u - .14) / .86, 0, 1) ** .72) ** .75; torn = r.uniform(.2, .8)
            for sg in (-1, 1):
                a_ = r.uniform(-.1, .5); V, F, T_ = [], [], []
                for i in range(3, K - 1):
                    if r.random() < torn * .5: a_ = r.uniform(-.1, 1.0)           # wind tears the blade between its ribs; every ribbon hangs its own way
                    o = [R[j] + side * sg * wd[j] * .55 * math.cos(a_ * .6) - np.array([0, 0, 1]) * wd[j] * .55 * math.sin(a_ * .6) + up[j] * wd[j] * .10 for j in (i, i + 1)]; o2 = [o[q] + side * sg * wd[j] * .48 * math.cos(a_ * 1.5) - np.array([0, 0, 1]) * wd[j] * .48 * math.sin(a_ * 1.5) for q, j in enumerate((i, i + 1))]; n_ = len(V); V += [R[i], R[i + 1], o[0], o[1], o2[0], o2[1]]; F += [(n_, n_ + 1, n_ + 3, n_ + 2), (n_ + 2, n_ + 3, n_ + 5, n_ + 4)]; e_ = .30 * (r.random() < .25); T_ += [tn + .1, tn + .1, tn, tn, tn - e_, tn - e_]
                parts.append((V, F, 'banana', np.clip(T_, 0, 1)))
    return joined(name, parts)
def broadtree(name, seed, H, spread, n, size):
    r = np.random.default_rng(seed); T_ = Tree([(1.1, (spread * .55, spread * .95), 6, 1.05, .15), (.7, (1.2, 2.4), 4, .85, .05), (.45, (.5, 1.1), 3, .8, 0.)], seed); T_.grow(smooth_path([(0, 0, -.5), (.15, .1, H * .25), (-.1, .2, H * .5), (.2, 0, H * .9)], .4), .26, .05); P = np.concatenate([T_.buds(.05, .15) for _ in range(3)]); P = P[r.permutation(len(P))[:n]]; c_ = P.mean(0); out = unit3(P - c_ + r.normal(0, .6, P.shape)); a = unit3(np.cross(out, r.normal(0, 1, P.shape))); d = unit3(a + np.array([0, 0, -.55]) + out * .25); w = unit3(np.cross(d, out)); s = (size * r.uniform(.7, 1.25, len(P)))[:, None]
    Q = np.stack([P, P + d * s * .5, P + unit3(d + [0, 0, -.35]) * s], 1); W = w[:, None] * s[:, None] * np.array([.05, .24, .03])[None, :, None]; V, F = blades(Q, W); hgt = (P[:, 2] - P[:, 2].min()) / np.ptp(P[:, 2]); rr = np.linalg.norm((P - c_) / P.std(0), axis=1); tone = np.clip(.12 + .30 * hgt + .16 * rr + r.normal(0, .13, len(P)), 0, 1)
    return joined(name, [(np.concatenate(T_.V), np.concatenate(T_.F), 'bark', 0), (V, F, 'broad', np.repeat(tone, 6))])
def bush(name, seed, R, H, n, size, mat='bush', wide=.30):
    r = np.random.default_rng(seed); q, z = r.uniform(0, 6.28, n), r.random(n) ** .7; lob = 1 + .28 * np.sin(q * 3 + seed) * (1 - z) + .16 * np.sin(q * 7 + seed * 2); rr = R * lob * np.sqrt(np.clip(1 - z ** 2.2, .02, 1)) * r.uniform(.62, 1.04, n); P = np.stack([rr * np.cos(q), rr * np.sin(q), H * z * r.uniform(.85, 1.08, n)], 1); out = unit3(P * [1, 1, .8] + [0, 0, .2] + r.normal(0, .25, P.shape)); d = unit3(out + r.normal(0, .55, P.shape) + [0, 0, .15]); w = unit3(np.cross(d, r.normal(0, 1, P.shape) + [0, 0, 1.])); s = (size * r.uniform(.6, 1.3, n))[:, None]
    Q = np.stack([P, P + d * s * .5, P + unit3(d + [0, 0, -.7]) * s], 1); V, F = blades(Q, w[:, None] * s[:, None] * np.array([.08, wide, .03])[None, :, None]); return joined(name, [(V, F, mat, np.repeat(np.clip(.15 + .55 * z + .25 * (rr / R) + r.normal(0, .14, n), 0, 1), 6))])
def tuft(name, seed, n, H):
    r = np.random.default_rng(seed); q = r.uniform(0, 6.28, n); b0 = np.stack([r.normal(0, .14, n), r.normal(0, .14, n), np.zeros(n)], 1); lean = r.uniform(.15, .95, n)[:, None]; o = np.stack([np.cos(q), np.sin(q), 0 * q], 1); h = (H * r.uniform(.5, 1.1, n))[:, None]; u = np.linspace(0, 1, 5); Q = np.stack([b0 + o * lean * h * k ** 1.8 * .8 + np.array([0, 0, 1.]) * h * (k - .45 * lean * k ** 2.6) for k in u], 1); w = np.stack([-np.sin(q), np.cos(q), 0 * q], 1); V, F = blades(Q, w[:, None] * (np.array([.8, 1, .85, .55, .08]) * .0095)[None, :, None]); return joined(name, [(V, F, 'reed', np.repeat(np.clip(r.normal(.62, .22, n), 0, 1), 10))])
def hyacinth(name, seed, flower=False):
    r = np.random.default_rng(seed); parts = []
    for k in range(r.integers(8, 13)):
        az = k * 2.4 + r.normal(0, .3); f = r.random(); h = .10 + .20 * f; o = np.array([math.cos(az), math.sin(az), 0]); c = o * (.05 + .15 * (1 - f)) + [0, 0, h]; parts.append((*pipe([o * .01 - [0, 0, .03], o * .07 + [0, 0, h * .5], c], .010, 4), 'hyacinth', .9)); N = unit3(o * .5 + np.array([*r.normal(0, .25, 2), .9])); u = unit3(np.cross(N, [o[1], -o[0], .1])); w = np.cross(N, u); s = r.uniform(.050, .085); a = np.arange(8) / 8 * 6.2832; ring = c + s * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * w * .92) + N * .016; parts.append((np.concatenate([[c], ring]), [(0, 1 + j, 1 + (j + 1) % 8, 1 + (j + 2) % 8) for j in range(0, 8, 2)], 'hyacinth', np.clip(.35 + .5 * f + r.normal(0, .1), 0, 1)))
    if flower:
        for k in range(16): z = .30 + .012 * k; a = k * 2.4; c = np.array([math.cos(a) * .035, math.sin(a) * .035, z]); u = np.array([math.cos(a), math.sin(a), .4]); w = np.array([-math.sin(a), math.cos(a), 0]); parts.append(([c - w * .022, c + u * .022 - [0, 0, .01], c + w * .022, c + [0, 0, .03]], [(0, 1, 2, 3)], 'lilac', 1))
    return joined(name, parts)
nq = 40 if QUICK else 74
PALMS = [palm(f'palm{i}', 11 + i, H, lean, n=nq) for i, (H, lean) in enumerate(((13.5, 1.9), (15.5, 3.2), (11.5, 1.2), (17., 2.4), (9.5, 2.6), (14., .7)))]; YOUNG = [palm(f'sapling{i}', 31 + i, h, .3, True, nq) for i, h in enumerate((1.2, 2.6, 4.6))]
BANANA = [banana(f'banana{i}', 41 + i, h) for i, h in enumerate((2.6, 3.2, 2.1))]
BROAD = [broadtree(f'broad{i}', 51 + i, H, sp, 4000 if QUICK else 15000, .25) for i, (H, sp) in enumerate(((9., 4.6), (11.5, 5.6), (7., 4.2), (13., 5.2)))]
BUSH = [bush(f'bush{i}', 61 + i, R, H, n, s, wide=w) for i, (R, H, n, s, w) in enumerate(((1.1, 1.3, 2200, .15, .30), (1.5, 1.9, 2600, .20, .28), (.8, .9, 700, .34, .42), (1.3, 1.1, 2600, .12, .34)))]
TUFT = [tuft(f'tuft{i}', 71 + i, 90, h) for i, h in enumerate((.55, .8, 1.15))]; HYA = [hyacinth(f'hya{i}', 81 + i, i == 3) for i in range(4)]
print('plants', {o.name: len(o.data.polygons) for o in LIB.objects})
