# ---------- what grows ----------
def libs(f, sub):
    with bpy.data.libraries.load(f'{A}/{f}/{f}.blend') as (a, b): b.objects = [n for n in a.objects if n.startswith(f) and sub in n]
    out = [o for o in b.objects if o.type == 'MESH']
    for o in out: o.location = (0, 0, 0); o.modifiers.clear(); LIB.objects.link(o)
    return out
def G2W(P): P = np.asarray(P, float).reshape(-1, 3); x, y = W2(P[:, 0], P[:, 1]); return np.stack([x, y, P[:, 2] + T], 1)
def sprig(name, mat, seed, n=8, leaf=.017, reach=.03, wide=.62, spread=0.):
    """a tuft of small oval leaves, as box carries at the end of every twig"""
    r = np.random.default_rng(seed); V, F = [], []
    for k in range(n):
        if k % 8 == 0: o_ = r.normal(0, spread, 3) if spread else np.zeros(3)     # eight leaves to a twig, several twigs to a tuft
        D = unit3(np.array([*r.normal(0, .8, 2), r.uniform(.1, 1.)])); w = unit3(np.cross(D, r.normal(0, 1, 3))); N = np.cross(w, D); s = leaf * r.uniform(.75, 1.2); c = o_ + D * reach * r.uniform(.2, 1.); i = len(V)
        for x, y in ((0, 0), (.35, -.5), (.35, .5), (.75, -.42), (.75, .42), (1, 0)): V.append(c + s * (D * x + w * y * wide + N * (.18 * abs(y) - .15 * x * x)))
        F += [(i, i + 1, i + 2), (i + 1, i + 3, i + 4, i + 2), (i + 3, i + 5, i + 4)]
    return raw(name, V, F, mat)
BOXL = leaf_mat('sway_box', [(.024, .054, .013), (.038, .076, .017), (.056, .100, .022), (.044, .084, .019)], .62, .24); BX = [sprig(f'box{i}', BOXL, i, 48, spread=.026) for i in range(8)]; M['hedgecore'] = flat('hedgecore', (.010, .018, .006), 1.)
hc = B(); near_, near_s, far_, far_s = [], [], [], []
for p0, p1, w, h, base in HEDGE:
    a, c = np.array(p0), np.array(p1); D = c - a; L = math.hypot(*D); u = D / L; n = np.array([-u[1], u[0]]); a, L = a - u * w / 2, L + w; far_h = base is None; dens = 45 if far_h else 400; area = L * (w + 2 * h) + 2 * w * h; N = int(area * dens); s = rng.uniform(0, L, N); q = rng.uniform(-(w / 2 + h), w / 2 + h, N); end = rng.random(N) < 2 * w * h / area
    top = np.abs(q) < w / 2; o_ = np.where(top, q, np.sign(q) * w / 2); z = np.where(top, h, h - (np.abs(q) - w / 2)); s = np.where(end, np.where(rng.random(N) < .5, 0., L), s); o_ = np.where(end, rng.uniform(-w / 2, w / 2, N), o_); z = np.where(end, rng.uniform(0, h, N), z)
    P = a + u * s[:, None] + n * o_[:, None]; bump = .022 * fbm(P[:, 0] * 1.9 + z, P[:, 1] * 1.9 + z * 2, 1) + rng.normal(0, .009, N); P = P + n * (np.sign(o_) * bump * ~top)[:, None]; z = z + bump * top
    if far_h:
        for k in range(int(L / 6) + 1):
            sa_, sb = k * 6., min(L, k * 6. + 6.); 
            if sb - sa_ < .2: continue
            m0 = a + u * (sa_ + sb) / 2; X_, Y_ = W2(*m0); zz = float(gz(X_, Y_)); hc.box('hedgecore', (X_, Y_, zz + h / 2 - .1), (sb - sa_, w - .12, h + .1), Euler((0, 0, math.atan2(u[1], u[0]) + YAW)))
        X_, Y_ = W2(P[:, 0], P[:, 1]); far_.append(np.stack([X_, Y_, gz(X_, Y_) + z], 1)); far_s.append(rng.uniform(2.2, 3.4, N))
    else:
        m0 = a + u * L / 2; X_, Y_ = W2(*m0); hc.box('hedgecore', (X_, Y_, T + h / 2 - .01), (L - .06, w - .06, h - .04), Euler((0, 0, math.atan2(u[1], u[0]) + YAW))); near_.append(G2W(np.stack([P[:, 0], P[:, 1], z], 1))); near_s.append(rng.uniform(.8, 1.35, N))
hc.make('hedgecore'); scatter('hedge_near', np.concatenate(near_), np.concatenate(near_s), BX, tilt=.8); scatter('hedge_far', np.concatenate(far_), np.concatenate(far_s), BX, tilt=.8); print('box sprigs', sum(map(len, near_)), sum(map(len, far_)))
# lemon trees in their pots; in winter they stand indoors and clipped bay takes their place
m, t, p = new('bark'); co = nd(t, 'ShaderNodeTexCoord').outputs['Object']; n1 = noise(t, stretch(t, co, (14, 14, 5)), 1., 8, .7); c = ramp(t, n1, [(.3, (.060, .048, .036)), (.6, (.135, .115, .09)), (.8, (.21, .19, .155))]); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .85; bp = nd(t, 'ShaderNodeBump'); bp.inputs['Distance'].default_value = .008; t.links.new(n1, bp.inputs['Height']); t.links.new(bp.outputs[0], p.inputs['Normal']); BARK = m
LEM = leaf_mat('sway_lemon', [(.042, .100, .018), (.060, .130, .025), (.090, .165, .034), (.145, .205, .048)] if not WIN else [(.016, .038, .012), (.024, .052, .016), (.034, .066, .020)], .38, .40); LC = [leaf_cluster(f'lem{i}', LEM, 60 + i, 6, .088 if not WIN else .07, .62) for i in range(6)]
m, t, p = new('sway_fruit'); r_ = nd(t, 'ShaderNodeObjectInfo').outputs['Random']; t.links.new(ramp(t, r_, [(0, (.42, .40, .05)), (.3, (.74, .50, .035)), (1, (.82, .56, .05))]), p.inputs['Base Color']); p.inputs['Roughness'].default_value = .42; th = np.arange(10) * .6283; V = [(.027 * s_ * math.cos(q), .027 * s_ * math.sin(q), z_) for s_, z_ in ((.18, -.048), (.35, -.042), (.8, -.026), (1., 0.), (.88, .02), (.5, .036), (.12, .041)) for q in th]; FRUIT = raw('fruit', V, [(i * 10 + j, i * 10 + (j + 1) % 10, i * 10 + 10 + (j + 1) % 10, i * 10 + 10 + j) for i in range(6) for j in range(10)], m)
def lemon(seed):
    r = np.random.default_rng(seed); T_ = Tree([(.15, (.26, .52), 5, .85, -.12), (.085, (.10, .24), 4, .8, -.05)], seed); k = r.uniform(-.05, .05, 2); fork = np.array([k[0], k[1], .52]); T_.grow(smooth_path([(0, 0, -.06), (k[0] * .4, k[1] * .3, .2), fork], .06), .030, .024, 5)
    for q in range(7): a = q * .8976 + r.uniform(-.3, .3); u = np.array([math.cos(a), math.sin(a), 0]); h_ = r.uniform(.75, 1.12); T_.grow(smooth_path([fork - [0, 0, .05], fork + u * .20 + [0, 0, .24 * h_], fork + u * .42 + [0, 0, .52 * h_], fork + u * .52 + [0, 0, .80 * h_]], .08), .017, .005, 0)
    T_.grow(smooth_path([fork, fork + [.03, 0, .4], fork + [0, .04, .95]], .08), .016, .004, 0); w = T_.mesh(f'lemon{seed}', BARK); P = T_.buds(.030, .020); lv = scatter(f'lemonleaf{seed}', P, r.uniform(.75, 1.2, len(P)), LC, tilt=.7); out = [w, lv]
    if not WIN: k = P[r.random(len(P)) < .06]; k = k[np.hypot(k[:, 0], k[:, 1]) > .24][:34]; out.append(scatter(f'lemons{seed}', k - [0, 0, .06], r.uniform(.9, 1.25, len(k)), [FRUIT], tilt=.35))
    print('lemon', seed, len(P)); return out
LT = [lemon(s) for s in (3, 4, 5)]
def place(objs, n_, x, y, z, rz, s):
    for o in objs:
        q = o if n_ else o.copy()
        if not n_: C.objects.link(q)
        q.location = (x, y, z); q.rotation_euler = (0, 0, rz); q.scale = (s,) * 3 if not isinstance(s, tuple) else s
used = set()
for i, (x, y, s) in enumerate(POTS): X_, Y_ = W2(x, y); g_ = i % 3; place(LT[g_], g_ not in used, X_, Y_, T + .03 + .70 * s, i * 2.1, s * (1.08 if not WIN else .92)); used.add(g_)
# cypresses: thousands of upright sprays round a dark core
CYL = leaf_mat('sway_cyp', [(.024, .048, .018), (.036, .068, .024), (.050, .086, .030), (.066, .100, .038)], .75, .16); M['cypcore'] = flat('cypcore', (.007, .012, .005), 1.)
def spray(name, seed, many=8):
    r = np.random.default_rng(seed); V, F = [], []
    for k in range(34 * many):
        if k % 34 == 0: o_ = np.array([*r.normal(0, .085, 2), r.normal(0, .17)])
        f_ = r.random() ** .7; lean = r.normal(0, .42); D = unit3(np.array([math.sin(lean), r.normal(0, .16), 1.])); c = o_ + np.array([math.sin(lean) * .10 * f_, r.normal(0, .02), .30 * f_]); w = unit3(np.cross(D, [r.normal(0, .3), 1., 0])); s = r.uniform(.05, .10); i = len(V); V += [c, c + D * s * .5 + w * s * .17, c + D * s, c + D * s * .5 - w * s * .17]; F.append((i, i + 1, i + 2, i + 3))
    return raw(name, V, F, CYL, False)
SPR = [spray(f'spray{i}', 90 + i) for i in range(5)]
def cypress(seed, H_=11., R_=.82):
    r = np.random.default_rng(seed); N = 1450; f_ = r.random(N) ** .85; a = r.uniform(0, 6.2832, N); prof = lambda q: np.clip(1.62 * (q + .03) ** .42 * (1 - q) ** .70, 0, 1.05); lump = 1 + .20 * np.sin(a * 3 + seed + 5 * f_) * .6 + .22 * vn(a * 1.6 + seed * 3, f_ * 9, 2) + .12 * vn(a * 4 + seed, f_ * 24, 4); deep = 1 - .30 * r.random(N) ** 2.2; rad = R_ * prof(f_) * lump * deep; P = np.stack([rad * np.cos(a), rad * np.sin(a), .35 + f_ * (H_ - .5)], 1)
    sp = scatter(f'cyp{seed}', P, r.uniform(.9, 1.5, N) * (1.1 - .35 * f_), SPR, tilt=.20); cb = B(); th = np.arange(14) / 14 * 6.2832; zs = np.linspace(0, .97, 26); V = [(R_ * .70 * float(prof(q)) * math.cos(z_), R_ * .70 * float(prof(q)) * math.sin(z_), .3 + q * (H_ - .5)) for q in zs for z_ in th]; cb.add('cypcore', V, [(i * 14 + j, i * 14 + (j + 1) % 14, i * 14 + 14 + (j + 1) % 14, i * 14 + 14 + j) for i in range(25) for j in range(14)], [[(0, 0)] * 4] * 350); return [sp] + cb.make(f'cypcore{seed}')
CY = [cypress(s) for s in (1, 2, 3)]; used = set(); K = 0
def cyp(x, y, s, z=None):
    global K
    g_ = K % 3; K += 1; w = s * rnd.uniform(.92, 1.12); place(CY[g_], g_ not in used, x, y, float(gz(x, y)) - .2 if z is None else z, rnd.uniform(0, 6.28), (w, w, s * rnd.uniform(.95, 1.06))); used.add(g_)
for k, gy in enumerate((33.6, 39.5, 46., 53., 60.5, 68.5, 77., 86., 96., 107.)):
    for sg in (-1, 1):
        if sg < 0 and gy < 42: continue
        x, y = W2(AXIS + sg * 4.3 + rnd.uniform(-.2, .2), gy); cyp(x, y, (1.02, .96, 1.05, .98, 1., .94, 1.02, .97, 1., 1.03)[k] * (1.10 if sg < 0 else 1.))
for x, y, s in ((13.5, 74., .72), (19., 118., .66), (4., 146., .9), (-31., 128., 1.1), (-38., 133., .95), (-24., 176., 1.2), (-60., 190., 1.15), (12., 208., 1.), (16., 214., .85), (24., 268., .95), (34., 305., 1.), (8., 262., 1.1), (-44., 235., 1.2), (-95., 226., 1.1), (-70., 262., 1.2), (-10., 300., 1.2), (30., 352., 1.1), (24., 356., 1.2), (60., 352., .8)): cyp(x, y, s)
# olives on the slope below the terrace
OLL = leaf_mat('sway_olive', [(.075, .092, .055), (.105, .125, .080), (.145, .165, .115), (.19, .205, .155)], .55, .2); OC = [leaf_cluster(f'olive{i}', OLL, 80 + i, 9, .062, .26) for i in range(5)]
def olive(seed):
    T_ = Tree([(.42, (.8, 1.7), 6, .85, -.10), (.20, (.32, .75), 5, .8, -.18), (.13, (.12, .30), 3, .8, -.1)], seed); r = np.random.default_rng(seed); T_.grow(smooth_path([(0, 0, -.3), (.12, .05, .6), (.05, .15, 1.3)]), .21, .17, 5)
    for q in range(5): a = q * 1.2566 + r.uniform(-.3, .3); u = np.array([math.cos(a), math.sin(a), 0]); T_.grow(smooth_path([(.06, .12, 1.15), u * .55 + [0, 0, 2.], u * 1.15 + [0, 0, 2.9], u * 1.6 + [0, 0, 3.7]], .2), .10, .015, 0)
    P = T_.buds(.085, .05); return [T_.mesh(f'olive{seed}', BARK), scatter(f'oliveleaf{seed}', P, r.uniform(.9, 1.6, len(P)), OC, tilt=1.)]
OV_ = [olive(s) for s in (21, 22)]; n_ = 0; spots = []; TH_ = 1.1086
for _ in range(4000):
    x, y = rnd.uniform(6, 34), rnd.uniform(17, 150); gx, gy = L2(x, y); z = float(gz(x, y))
    if z > 1.8 and (gx > 10.4 or gy > 33) and abs(gx - AXIS) > 6.4 and all((x - a) ** 2 + (y - b_) ** 2 > 5.2 ** 2 for a, b_ in spots): spots.append((x, y))
for x, y in spots[:90]:
    s = min(rnd.uniform(.72, 1.12), (EYE - (.085 * y if x / (y * TH_) > .06 else .01 * y) - float(gz(x, y))) / 4.5)
    if s < .38: continue
    place(OV_[n_ % 2], n_ < 2, x, y, float(gz(x, y)), rnd.uniform(0, 6.28), s); n_ += 1
# broad-leaved trees behind the house and over the hill
def bare(seed):
    T_ = Tree([(.7, (1.6, 3.2), 7, .8, .0), (.42, (.6, 1.4), 5, .8, 0.), (.26, (.2, .55), 3, .8, 0.)], seed); T_.grow(smooth_path([(0, 0, -.3), (.1, .1, 1.6), (0, .2, 3.)]), .2, .16, 5); r = np.random.default_rng(seed)
    for q in range(6): a = q * 1.047; u = np.array([math.cos(a), math.sin(a), 0]); T_.grow(smooth_path([(0, .15, 2.7), u * 1. + [0, 0, 4.4], u * 1.9 + [0, 0, 6.2], u * 2.3 + [0, 0, 7.8]], .3), .10, .015, 0)
    o = T_.mesh(f'bare{seed}', BARK); C.objects.unlink(o); LIB.objects.link(o); return o
AUTL = dict(tree_small_02=.55)
if WIN: TR = [bare(s) for s in (41, 42)]; ts = 1.
else: TR = libs('tree_small_02', '_LOD1'); TR = [o for o in TR if 'leaves_' not in o.name]; ts = 2.
P = field(9000, -130, 26, 46, 175, lambda x, y, z: (z > 2.5) * (np.abs(L2(x, y)[0] - AXIS) > 8.5) * sm(-.35, .25, vn(x / 17., y / 17., 5) + .15) * np.where(x > 1, 0., 1.)); keep = []
for q in P:
    if all((q[0] - a[0]) ** 2 + (q[1] - a[1]) ** 2 > 4.7 ** 2 for a in keep): keep.append(q)
P = np.array(keep); scatter('trees_mid', P - [0, 0, .2], rng.uniform(.75, 1.3, len(P)) * ts, TR, tilt=.05); print('mid trees', len(P))
P = field(30000, -330, 76, 135, 470, lambda x, y, z: (z > 2.5) * sm(-.8, -.1, vn(x / 34., y / 34., 5)) * .42 * np.where((x > 0) & (y < 290), sm(EYE - .02 * y, EYE - .05 * y, z + 7.), 1.)); k = np.array([all((q[0] - a) ** 2 + (q[1] - b_) ** 2 > 9 ** 2 for a, b_ in VP) and math.hypot(q[0] - 48, q[1] - 372) > 14 for q in P]); P = P[k]; scatter('trees_hill', P - [0, 0, .5], rng.uniform(.42, .92, len(P)), BN, tilt=.06); print('hill trees', len(P))
shr = libs('shrub_02', '_LOD1'); P = field(9000, -60, 34, 28, 180, lambda x, y, z: (z > .9) * (np.abs(L2(x, y)[0] - AXIS) > 7.4) * ((L2(x, y)[0] > 9.6) | (L2(x, y)[1] > 32)) * sm(-.1, .5, vn(x / 6., y / 6., 1)) * .5); P = P[P[:, 2] + 1.6 < np.where(P[:, 0] > 0, EYE - .05 * P[:, 1], 99)]; scatter('shrubs', P, rng.uniform(.7, 1.7, len(P)), shr, tilt=.1)
gr = lib('grass_medium_01', [f'grass_medium_01_{k}_LOD1' for k in ('large_a', 'large_b', 'mid_a', 'mid_b', 'tall_a', 'tall_b')])
P = field(90000, -25, 36, 28, 110, lambda x, y, z: (z > .8) * ((L2(x, y)[0] > 8.5) | (L2(x, y)[1] > 33)) * np.where(np.abs(L2(x, y)[0] - AXIS) < 2.1, .0, .55)); scatter('grass_slope', P, rng.uniform(.7, 1.5, len(P)), gr, tilt=.12)
n_ = 26000; gx, gy = AXIS + rng.uniform(-2.2, 2.2, n_), rng.uniform(33.2, 118., n_); X_, Y_ = W2(gx, gy); scatter('grass_lawn', np.stack([X_, Y_, gz(X_, Y_) - .01], 1), rng.uniform(.22, .42, n_), gr, tilt=.1)
# beds: low flowers in summer, evergreen cushions all year
def fill(f, sub, n, sc, seed, thr=-.2, lift=.10):
    obs = libs(f, sub); P = []
    for poly in BEDS: lo, hi = np.min(poly, 0), np.max(poly, 0); q = np.stack([rng.uniform(lo[0] + .3, hi[0] - .3, n), rng.uniform(lo[1] + .3, hi[1] - .3, n)], 1); c_ = np.mean(poly, 0); q = q[inside((q - c_) / .86 + c_, poly)]; P.append(q[vn(q[:, 0] / .8 + seed, q[:, 1] / .8, 5) > thr])
    P = np.concatenate(P); scatter('bed_' + f, G2W(np.c_[P, np.full(len(P), lift)]), rng.uniform(*sc, len(P)), obs, tilt=.15); print(f, len(P))
fill('shrub_04', '_LOD1', 420, (1.0, 1.7), 3); fill('fern_02', 'fern_02', 26, (.4, .7), 7, .1)
if not WIN: fill('periwinkle_plant', 'LOD1', 260, (1., 1.7), 11, -.1); fill('flower_heliophila', 'LOD1', 60, (.8, 1.3), 17, .25)
# an old vine on the corner of the house
VT = Tree([(.36, (.45, 1.0), 6, .8, -.1), (.2, (.15, .4), 3, .8, -.1)], 8); xw, yw = X1 + .07, Y0_ - .07
flat3 = lambda q: q
for pts, r0 in (([(X1 - .9, yw, 0), (X1 - .75, yw, 1.2), (X1 - .35, yw, 2.6), (X1 - .55, yw, 3.7), (X1 - 1.7, yw, 4.0), (X1 - 3., yw, 4.05), (X1 - 4.3, yw, 3.95), (X1 - 5.6, yw, 4.15)], .05), ([(X1 - .8, yw, .4), (X1 - .2, yw, 2.0), (X1 - .12, yw, 3.6), (X1 - .3, yw, 4.6), (X1 - .15, yw, 5.4)], .03), ([(xw, Y0_ + .5, 0), (xw, Y0_ + .7, 1.5), (xw, Y0_ + .45, 3.), (xw, Y0_ + 1.2, 4.0), (xw, Y0_ + 3., 4.12), (xw, Y0_ + 5., 4.05), (xw, Y0_ + 6.6, 3.9)], .055), ([(xw, Y0_ + 10.2, 0), (xw, Y0_ + 10., 1.6), (xw, Y0_ + 10.4, 3.4), (xw, Y0_ + 12.2, 4.1), (xw, Y0_ + 15., 4.0)], .05)):
    P = smooth_path(pts, .1); P = P + np.stack([.03 * vn(P[:, 2] * 3, P[:, 0], 1), .03 * vn(P[:, 2] * 3, P[:, 1], 2), .04 * vn(P[:, 0] * 2 + P[:, 1] * 2, P[:, 2], 3)], 1); VT.grow(P, r0, r0 * .35, 0)
def onwall(P):                                                                # shoots stay close to the plaster
    front = P[:, 1] < Y0_ + .02; x = np.where(front, np.minimum(P[:, 0], X1 + .3), np.clip(P[:, 0], X1 + .04, X1 + .42)); y = np.where(front, np.clip(P[:, 1], Y0_ - .42, Y0_ - .04), P[:, 1]); return np.stack([x, y, P[:, 2]], 1)
VT.V = [onwall(v) for v in VT.V]; VT.tips = [(onwall(P), k) for P, k in VT.tips]; o = VT.mesh('vine', BARK); o.matrix_world = GM
if not WIN: VL_ = leaf_mat('sway_vine', by([(.050, .095, .020), (.080, .135, .030), (.110, .165, .044), (.14, .175, .05)], None, [(.32, .055, .020), (.42, .12, .025), (.40, .22, .035), (.20, .030, .018)]), .5, .38); VC = [leaf_cluster(f'vine{i}', VL_, 120 + i, 6, .075, .66) for i in range(5)]; P = VT.buds(.055, .04); P = onwall(P); scatter('vineleaf', G2W(P - [0, 0, .05]), rng.uniform(.8, 1.5, len(P)), VC, tilt=.7); print('vine', len(P))
# creeping thyme and weeds where nobody walks; a few leaves lying about
wd = libs('weed_plant_02', 'LOD1') or libs('weed_plant_02', 'weed'); n_ = 700; gx = np.r_[rng.normal(EDGE - .35, .12, n_ // 3), rng.uniform(-13, 7, n_ // 3), rng.uniform(X1 - 8, X1 + .35, n_ // 3)]; gy = np.r_[rng.uniform(8, 28.6, n_ // 3), rng.normal(BACK - .32, .1, n_ // 3), rng.normal(Y0_ - .2, .12, n_ // 3)]; k = rng.random(len(gx)) < .30; scatter('weeds', G2W(np.stack([gx, gy, 0 * gx], 1)[k]), rng.uniform(.10, .30, k.sum()), wd, tilt=.1)
FL = leaf_mat('fallenleaf', [(.20, .13, .05), (.12, .09, .035), (.26, .19, .06), (.09, .10, .03)], .7, .15); fo = [leaf_cluster(f'fallen{i}', FL, 200 + i, 1, .06, .8) for i in range(4)]; n_ = by(170, 420, 900); gx, gy = rng.uniform(-9, 7.2, n_), rng.uniform(8, 28.5, n_); k = np.hypot(gx - FC[0], gy - FC[1]) > 2.2; scatter('fallen', G2W(np.stack([gx, gy, 0 * gx + .012], 1)[k]), rng.uniform(.6, 1.2, k.sum()), fo, tilt=.12)
# the garden trees come in spring green: deeper for summer, gold for autumn
for m_ in {q for o in TR for q in o.data.materials if q and not WIN}:
    if any(k in m_.name for k in ('leaf', 'leaves', 'twig', 'tree_small')) and 'bark' not in m_.name and 'trunk' not in m_.name:
        for b in [n for n in m_.node_tree.nodes if n.type in ('BSDF_PRINCIPLED', 'BSDF_TRANSLUCENT')]:
            i = b.inputs['Base Color' if b.type == 'BSDF_PRINCIPLED' else 'Color']; tt = m_.node_tree
            if i.links: src = i.links[0].from_socket; mx = tt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1.; tt.links.new(src, mx.inputs[6]); mx.inputs[7].default_value = (*by((.33, .56, .42), None, (1.25, .62, .16)), 1); tt.links.new(mx.outputs[2], i)
    print('tree material', m_.name)
