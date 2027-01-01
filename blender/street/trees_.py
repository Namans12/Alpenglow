# ---------- street maples ----------
m, t, p = new('bark'); co = nd(t, 'ShaderNodeTexCoord').outputs['Object']; n1 = noise(t, stretch(t, co, (17, 17, 3.2)), 1., 9, .74); n2 = noise(t, co, 2.2, 8, .7); c = ramp(t, n1, [(.32, (.020, .016, .013)), (.52, (.080, .067, .054)), (.74, (.170, .150, .126))]); c = mixc(t, mth(t, 'MULTIPLY', smooth(t, n2, .52, .66), .6), c, (.20, .205, .165)); c = mixc(t, mth(t, 'MULTIPLY', smooth(t, noise(t, co, 1.3, 7, .7), .55, .68), .45), c, (.060, .072, .030)); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .92; bp = nd(t, 'ShaderNodeBump'); bp.inputs['Distance'].default_value = .045; t.links.new(n1, bp.inputs['Height']); t.links.new(bp.outputs[0], p.inputs['Normal']); BARK = m
def maple_cluster(name, mat, seed, n=7, size=.05, spread=.075):
    """a spray of five-pointed leaves lying in one loose layer, as maples hold them to the light"""
    r = np.random.default_rng(seed); V, F = [], []
    for k in range(n):
        q = r.uniform(0, 6.28); c = np.array([*(np.array([math.cos(q), math.sin(q)]) * spread * math.sqrt(r.random())), r.normal(0, .016)]); N = unit3(np.array([*r.normal(0, .36, 2), 1.])); th = r.uniform(0, 6.28); u = unit3(np.cross(N, [math.cos(th), math.sin(th), .1])); w = np.cross(N, u); s = size * r.uniform(.72, 1.2); i = len(V); V.append(c); an = (-2.15, -1.12, 0., 1.12, 2.15); ln = (.58, .88, 1., .88, .58); va = (-2.8, -1.62, -.56, .56, 1.62, 2.8); vr = (.12, .34, .40, .40, .34, .12); cup = r.uniform(.05, .35)
        pt = lambda a, l: c + s * (u * math.cos(a) * l + w * math.sin(a) * l - N * cup * l * l * .5)
        V += [pt(a, l) for a, l in zip(va, vr)] + [pt(a, l) for a, l in zip(an, ln)]; F += [(i, i + 1 + j, i + 7 + j, i + 2 + j) for j in range(5)]
    return raw(name, V, F, mat, False)
PAL = dict(rust=[(0.310, 0.127, 0.055), (0.390, 0.181, 0.074), (0.253, 0.087, 0.044), (0.442, 0.241, 0.093), (0.203, 0.095, 0.048)], orange=[(0.450, 0.193, 0.073), (0.519, 0.270, 0.097), (0.398, 0.133, 0.058), (0.497, 0.325, 0.115), (0.312, 0.143, 0.063)], gold=[(0.513, 0.342, 0.115), (0.475, 0.275, 0.096), (0.444, 0.370, 0.133), (0.364, 0.316, 0.113), (0.485, 0.236, 0.087)], red=[(0.271, 0.052, 0.039), (0.364, 0.095, 0.054), (0.210, 0.038, 0.032), (0.415, 0.150, 0.067)], turning=[(0.115, 0.153, 0.051), (0.225, 0.209, 0.074), (0.385, 0.253, 0.090), (0.404, 0.174, 0.070), (0.089, 0.119, 0.041)],
    fresh=[(.12, .22, .030), (.16, .27, .042), (.21, .30, .055), (.10, .18, .026)], flush=[(.17, .23, .045), (.20, .23, .050), (.21, .20, .050), (.14, .22, .040)], deep=[(.042, .098, .019), (.064, .135, .027), (.090, .170, .035), (.055, .116, .024)], mid=[(.058, .120, .024), (.088, .160, .035), (.116, .195, .044), (.072, .134, .027)], last=[(.20, .11, .045), (.15, .085, .040)])
CLU = {}
def clusters(pal, big=1.):
    key = (pal, big)
    if key not in CLU: mt = leaf_mat(f'sway_{pal}{int(big * 10)}', PAL[pal], .55, .42); CLU[key] = [maple_cluster(f'mp_{pal}{int(big * 10)}_{i}', mt, 300 + i, 8, .058 * big, .115 * big) for i in range(6)]
    return CLU[key]
def street_maple(seed, h=11., reach=4.4, limbs=7, clear=.22, fine=1.):
    """a town maple: a clear stem, limbs that climb steeply and then arch out, a full oval head"""
    r = np.random.default_rng(seed); T_ = Tree([(.50 * fine, (1.1, 2.9), 7, .80, -.06), (.27 * fine, (.45, 1.25), 5, .82, -.10), (.17 * fine, (.18, .50), 3, .8, -.12)], seed); k = h / 11.; base = np.array([r.uniform(-.1, .1), r.uniform(-.1, .1), h * clear]); T_.grow(smooth_path([(0, 0, -.4), (.02, .01, .25), base * [.5, .5, .55], base], .18), .27 * k, .20 * k, 5)
    T_.tube(smooth_path([(0, 0, -.4), (0, 0, .05), (.01, 0, .45)], .1), np.linspace(.46, .25, len(smooth_path([(0, 0, -.4), (0, 0, .05), (.01, 0, .45)], .1))) * k, 12)
    for q in range(limbs):
        a = q * 2.399 + r.uniform(-.3, .3); u = np.array([math.cos(a), math.sin(a), 0]); f = q / max(1, limbs - 1); hh = h * (.60 + .36 * f) * r.uniform(.94, 1.04); rr = reach * (1.08 - .62 * f ** 1.5) * r.uniform(.85, 1.1); z0 = base[2] + h * .10 * f; st = np.array([base[0], base[1], z0]) * [1, 1, 1]
        T_.grow(smooth_path([st - [0, 0, .12], st + u * rr * .22 + [0, 0, (hh - z0) * .34], st + u * rr * .52 + [0, 0, (hh - z0) * .68], st + u * rr * .82 + [0, 0, (hh - z0) * .92], st + u * rr * 1.02 + [0, 0, hh - z0]], .25), .125 * k * (1.1 - .3 * f), .012, 0)
    T_.grow(smooth_path([base - [0, 0, .15], base + [.15, .1, h * .28], base + [-.1, .2, h * .52], base + [.1, .1, h * (.99 - clear)]], .25), .15 * k, .012, 0); return T_
TC = {}
def leafed(T_, name, pal, gap, big, keep=1., wind=True):
    """points of its leaves, once for every palette"""
    P = T_.buds(gap, .05, lambda p_: np.clip(.80 + .75 * vn(p_[:, 0] * .55 + 5, p_[:, 2] * .8 + p_[:, 1] * .5, 3), .12, 1) * keep); print(name, 'sprays', len(P)); return scatter(name, P, rng.uniform(.75, 1.25, len(P)), clusters(pal, big), tilt=.55)
def stand(objs, x, y, rz=0., s=1.):
    for q in objs: q.location = (x + float(bend(y)), y, float(gz(x + float(bend(y)), y)) - .03); q.rotation_euler = (0, 0, rz); q.scale = (s,) * 3
LEAFY = not WINTER
T1 = street_maple(41, 11.4, 4.5, 11, .21, .88); o = [T1.mesh('mapleA_wood', BARK)] + ([leafed(T1, 'mapleA_leaves', by('fresh', 'deep', 'rust', ''), .046, by(1., 1.25, 1.05, 1.), by(.9, 1., .80, 0))] if LEAFY else []); stand(o, 7.2, 34., .4)
T2 = street_maple(42, 14., 5.8, 13, .20, .9); o = [T2.mesh('mapleB_wood', BARK)] + ([leafed(T2, 'mapleB_leaves', by('fresh', 'deep', 'orange', ''), .052, by(1., 1.25, 1.1, 1.), by(.9, 1., .95, 0))] if LEAFY else []); stand(o, -9.3, 34., 1.1)
T3 = street_maple(43, 11.5, 4.5, 10, .24, .95); o = [T3.mesh('mapleC_wood', BARK)] + ([leafed(T3, 'mapleC_leaves', by('flush', 'mid', 'gold', ''), .056, by(1.1, 1.35, 1.2, 1.), by(.9, 1., .85, 0))] if LEAFY else []); stand(o, -9.2, 54.4, 2.)
# the near one stands out of the picture: its lowest limb hangs over the sidewalk
LX, LY = 9.6, 7.9; T4 = Tree([(.26, (.7, 1.7), 7, .85, -.30), (.15, (.28, .75), 5, .85, -.35), (.10, (.10, .30), 3, .8, -.3)], 44); hb = np.array([0, 0, 4.0])
for q, pts in enumerate(([(0, 0, 4.0), (-1.2, .9, 5.1), (-2.6, 1.9, 5.5), (-3.9, 2.8, 5.35), (-4.9, 3.4, 4.9)], [(0, 0, 4.2), (-.7, 1.6, 5.6), (-1.5, 3.3, 6.2), (-2.5, 4.9, 6.1), (-3.3, 6.0, 5.6)], [(0, 0, 4.5), (-1.6, .3, 6.2), (-3.3, .9, 7.1), (-4.9, 1.6, 7.3), (-6.1, 2.3, 7.0)], [(0, 0, 3.7), (-.7, 1.1, 4.5), (-1.5, 2.2, 4.7), (-2.4, 3.1, 4.45), (-3.0, 3.7, 4.0)])): T4.grow(smooth_path(pts, .2), .105 - .012 * q, .012, 0)
T4.grow(smooth_path([(0, 0, -.4), (0, .05, 2.), (0, 0, 4.6)], .2), .34, .24, 5); inview = lambda p_: np.ones(len(p_)); o = [T4.mesh('mapleD_wood', BARK)] + ([leafed(T4, 'mapleD_leaves', by('fresh', 'deep', 'rust', ''), .036, by(.85, 1.05, .95, 1.), by(.85, 1., .80, 0))] if LEAFY else []); stand(o, LX, LY)
# the rest of the street: six heads of leaves, turned and coloured so that no two are alike
PRO = [street_maple(50 + i, h, rc, 8, .22, 1.4) for i, (h, rc) in enumerate(((11., 4.2), (12.6, 4.9), (9.6, 3.9), (13.4, 4.6)))]; WO = [T_.mesh(f'row{i}_wood', BARK) for i, T_ in enumerate(PRO)]; PP = [T_.buds(.115, .10, lambda p_: np.clip(.85 + .7 * vn(p_[:, 0] * .5 + 5, p_[:, 2] * .7 + p_[:, 1] * .5, 3), .1, 1)) for T_ in PRO]; RC = {}; print('row sprays', [len(q) for q in PP])
for o in WO: o.location = (0, 0, -500)
def rowtree(x, y, i, pal, s=1., rz=None):
    o = WO[i].copy(); C.objects.link(o); q = [o]
    if LEAFY:
        if (i, pal) not in RC: RC[i, pal] = scatter(f'row{i}_{pal}', PP[i], rng.uniform(.8, 1.3, len(PP[i])), clusters(pal, by(1.9, 2.3, 2.1, 1.)), tilt=.45); RC[i, pal].location = (0, 0, -500)
        l = RC[i, pal].copy(); C.objects.link(l); q.append(l)
    stand(q, x, y, rnd.uniform(0, 6.28) if rz is None else rz, s)
AU = ('rust', 'orange', 'gold', 'red', 'turning', 'rust', 'gold', 'orange'); SP = ('fresh', 'flush', 'fresh', 'fresh'); SU = ('deep', 'mid', 'deep', 'mid')
for k, (x, y, i, s) in enumerate(((7.4, 47.5, 2, 1.), (7.7, 61., 0, 1.0), (6.9, 75., 1, .95), (7.6, 88., 3, .95), (7.2, 102., 0, 1.), (7.4, 117., 1, 1.), (7.6, 133., 2, 1.1), (7.4, 150., 3, 1.), (7.2, 168., 0, 1.1), (-9.4, 69., 1, .95), (-9.2, 82., 2, 1.05), (-9.6, 97., 3, .9), (-9.3, 112., 0, 1.), (-9.2, 128., 1, 1.), (-9.5, 146., 2, 1.1), (-9.2, 165., 3, 1.),
    (20., 29.4, 3, 1.05), (27., 41.5, 1, 1.15), (30., 24., 3, 1.1), (24., 60., 3, 1.1), (29., 76., 1, 1.1), (23., 90., 0, 1.2), (28., 108., 3, 1.1), (36., 52., 1, 1.25), (-18., 47., 2, .8), (-27., 62., 3, 1.1), (-31., 48., 1, 1.1), (-19., 84., 0, 1.05), (-29., 80., 1, 1.2), (-26., 102., 3, 1.1), (-20., 120., 1, 1.1), (-34., 95., 0, 1.3), (-24., 142., 3, 1.1), (-12., 184., 1, 1.1), (6., 186., 0, 1.1), (24., 130., 1, 1.1), (30., 150., 0, 1.3), (-4., 205., 3, 1.1), (-38., 130., 1, 1.3), (18., 205., 1, 1.1), (-44., 75., 3, 1.2))): rowtree(x, y, i, by(SP[k % 4], SU[k % 4], AU[(k * 5 + 2) % 8], ''), s)
if SPRING:                                                                      # a crab apple in flower beside the second house, another across the road
    PMT = leaf_mat('sway_petal', [(.90, .62, .72), (.93, .74, .81), (.94, .84, .87), (.90, .68, .77)], .6, .38); HMT = flat('sway_heart', (.55, .16, .22)); BLO = [flower_cluster(f'bloom{i}', PMT, HMT, i, 7, .036) for i in range(5)]
for i, (x, y, h_, rc) in enumerate(((9.6, 29.2, 4.4, 2.3), (-13.2, 45.6, 4.8, 2.6))):
    T_ = street_maple(70 + i, h_, rc, 6, .24, .62); o = [T_.mesh(f'crab{i}_wood', BARK)]
    if SPRING: P = T_.buds(.060, .03); o.append(scatter(f'crab{i}_bloom', P, rng.uniform(.9, 1.5, len(P)), BLO, tilt=1.2)); print('blossom', len(P))
    elif LEAFY: o.append(leafed(T_, f'crab{i}_leaves', by('', 'mid', 'red', ''), .075, .70, .9))
    stand(o, x, y, i)
# ---------- the wooded hill behind the town ----------
def hillz(x, y): return 74 * np.exp(-((x + 150 + .1 * (y - 800)) / 260.) ** 2) * sm(330, 820, y) * (1 + .16 * fbm(x / 130., y / 130., 2)) + 92 * np.exp(-((x + 560) / 330.) ** 2) * sm(380, 900, y) * (1 + .15 * fbm(x / 150., y / 150., 4)) + 66 * np.exp(-((x - 420) / 300.) ** 2) * sm(380, 950, y) * (1 + .18 * fbm(x / 140., y / 140., 6)) + 5.9 * sm(190, 300, y) + 4 * fbm(x / 60., y / 60., 3)* sm(200, 420, y)
X, Y = np.meshgrid(np.linspace(-1100, 1000, 180), np.linspace(205, 1500, 130), indexing='ij'); grid('hill', X, Y, hillz(X, Y) + 1.2, M['lawn'], dict(litter=0 * X + 1))
far = leaf_mat('far_leaf', by([(.10, .17, .035), (.14, .21, .05), (.075, .13, .03), (.19, .20, .06), (.05, .085, .028)], [(.030, .062, .014), (.048, .086, .020), (.040, .072, .016), (.066, .105, .028)], [(.40, .14, .025), (.52, .24, .035), (.34, .075, .022), (.58, .36, .06), (.15, .15, .035), (.26, .12, .03), (.045, .070, .025)], [(.13, .105, .085), (.17, .14, .115), (.10, .085, .07), (.15, .12, .10)]), .9, .25); BL = []
for q in range(6):
    T_ = Tree([(1.5, (2.2, 4.4), 5, 1.0, .0), (.8, (.9, 1.8), 3, .8, 0.)], 30 + q); T_.grow(smooth_path([(0, 0, -.5), (.1, 0, 2.2), (.2, .1, 4.6), (0, .2, 7.6)], .6), .2, .04); P = T_.buds(.05, .55); r = np.random.default_rng(q); V, F = [], []
    for c_ in P[r.permutation(len(P))[:by(420, 460, 420, 260)]]: a = unit3(r.normal(0, 1, 3)); b_ = unit3(np.cross(a, r.normal(0, 1, 3))); s = r.uniform(.22, .50) * by(1., 1.1, 1., .55); i = len(V); V += [c_ - a * s, c_ + b_ * s * .8, c_ + a * s, c_ - b_ * s * .8]; F.append((i, i + 1, i + 2, i + 3))
    BL.append(raw(f'broad{q}', V, F, far, False))
FIR = lib('fir_tree_01', [f'fir_tree_01_{k}_LOD2' for k in 'abc']); n = 90000 if not QUICK else 20000; x, y = rng.uniform(-900, 700, n), 212 + 1000 * rng.random(n) ** 1.25; k = seen(x, y, 20) & ((y > 300) | (np.abs(x - 20) > 26)); x, y = x[k], y[k]; z = hillz(x, y) + 1.2; ev = (.55 * vn(x / 70., y / 70., 4) + .25) > rng.random(len(x)) * 1.1; near_ = y < 380; ok = ~near_ | (rng.random(len(x)) < .35); P = np.stack([x, y, z - 1.], 1)
scatter('hill_broad', P[ok & ~ev], rng.uniform(1.1, 2.0, (ok & ~ev).sum()), BL, tilt=.07); scatter('hill_fir', P[ok & ev], rng.uniform(.55, .95, (ok & ev).sum()), FIR, tilt=.03); print('hill trees', ok.sum(), (ok & ev).sum())
