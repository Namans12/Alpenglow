# ---------- fences, hedges, the bicycle, the car, the church, leaves ----------
b = Lane(); rnd.seed(5)
def fence(u, y0, y1, side=1, h=1.06, near=True):
    """weathered pickets on two rails, not one of them quite upright"""
    X = lambda y: (CURR + u if side > 0 else CURL - u) + float(bend(y)); y = y0; zg = lambda y: float(gz(X(y), y)); gap = .125 if near else .17
    while y < y1:
        lean, tw, hh = rnd.gauss(0, .012), rnd.gauss(0, .02), h + rnd.gauss(0, .012); w, z = .076, zg(y) + .05; pts = [(-w / 2, 0), (w / 2, 0), (w / 2, hh - .085), (0, hh - .01), (-w / 2, hh - .085)]; slab_poly(b, 'picket', pts, (X(y) - side * .030, y, z), (0, 1, lean * .3), (lean * .4, lean, 1), (side * .018, tw * .02, 0)); o_ = rnd.random() * 7; q_ = b.d['picket']['u']; q_[-28:] = [(a + o_, c_ + o_ * 1.7) for a, c_ in q_[-28:]]; y += gap
    for z in (.28, .78): board(b, 'picket', (X(y0 - .05), y0 - .05, zg(y0) + z + .05), (X(y1), y1 - .05, zg(y1) + z + .05), .040, .085)
    for k in range(int((y1 - y0) / 2.35) + 2): y = min(y0 - .02 + k * 2.35, y1 - .05); b.box('picket', (X(y) + side * .035, y, zg(y) + .54), (.095, .095, 1.16), Euler((rnd.gauss(0, .01), rnd.gauss(0, .01), 0)), .002); lathe(b, 'picket', (X(y) + side * .035, y, zg(y) + 1.12), [(.07, 0), (.07, .03), (0, .06)], 4)
fence(3.16, 5.2, 13.2); fence(3.16, 17.0, 26.6); fence(3.16, 51.6, 60., 1, 1.0, False); fence(3.5, 47.4, 64., -1, 1.05, False); fence(3.5, 68., 83., -1, 1., False)
b.make('fences')
# clipped hedges and the shrubs along the foundations
HL = leaf_mat('shrub_hedge', by([(.060, .115, .022), (.090, .155, .032), (.045, .090, .018)], [(.026, .056, .012), (.042, .080, .018), (.034, .068, .015)], [(.050, .070, .018), (.090, .095, .026), (.16, .11, .030), (.036, .058, .015)], [(.10, .078, .048), (.07, .060, .036), (.045, .055, .025)]), .5, .3); HC = []
for q in range(4):
    r = np.random.default_rng(600 + q); V, F = [], []
    for k in range(13): c_ = r.normal(0, .038, 3); a = unit3(r.normal(0, 1, 3)); w = unit3(np.cross(a, r.normal(0, 1, 3))) * .012; s = r.uniform(.022, .036); i = len(V); V += [c_, c_ + a * s * .5 + w, c_ + a * s, c_ + a * s * .5 - w]; F.append((i, i + 1, i + 2, i + 3))
    HC.append(raw(f'hedge{q}', V, F, HL, False))
HP = []
def hedge(u, y0, y1, w, h, side=1, dens=420):
    n = int(dens * ((y1 - y0) * (2 * h + w) + 2 * w * h)); r = rng.random(n); y = rng.uniform(y0, y1, n); f = rng.uniform(0, 2 * h + w, n); a = np.where(f < h, -w / 2, np.where(f > h + w, w / 2, f - h - w / 2)); z = np.where(f < h, f, np.where(f > h + w, 2 * h + w - f, h)); e = rng.random(n) < w / (y1 - y0 + w); y = np.where(e, np.where(r < .5, y0, y1), y); a = np.where(e, rng.uniform(-w / 2, w / 2, n), a); z = np.where(e, rng.uniform(0, h, n), z)
    k = 1 + .10 * fbm(y * 1.3, z * 2 + a, 3); rr = np.minimum(1, .86 + .14 * (1 - z / h) * 2); u_ = u + a * k * rr; x = (CURR + u_ if side > 0 else CURL - u_) + bend(y); HP.append(np.stack([x + rng.normal(0, .02, n), y + rng.normal(0, .02, n), gz(x, y) + z * (.96 + .07 * vn(y * 1.1, a, 2))], 1)); xx = CURR + u if side > 0 else CURL - u; b.box('dark', (xx + float(bend((y0 + y1) / 2)), (y0 + y1) / 2, float(gz(xx, (y0 + y1) / 2)) + h * .44), (w * .72, y1 - y0 - .2, h * .84))
b = Lane(); hedge(4.1, 17.6, 30.4, .75, .95); hedge(8.1, 18.3, 20.6, .9, .80, 1, 480); hedge(8.1, 23.0, 25.3, .9, .85, 1, 480); hedge(7.9, 35.2, 38.9, .9, .85, 1, 300); hedge(4.0, 31.4, 43.6, .8, .9, 1, 300); hedge(4.2, 62., 71., .8, 1., 1, 160); hedge(5.2, 33., 43.4, .9, 1., -1, 260); hedge(5., 86.8, 100., .9, 1.1, -1, 130); b.make('hedgecore'); P = np.concatenate(HP); scatter('hedges', P, rng.uniform(.8, 1.35, len(P)) * by(1., 1.05, 1., .8), HC, tilt=2.); print('hedge', len(P))
SH = lib('shrub_02', [f'shrub_02_{k}_LOD1' for k in 'abcd']) + lib('shrub_01', [f'shrub_01_{k}_LOD1' for k in 'abc']); recolour(SH, .5, by(1., .95, .85, .5), by(1.1, .95, .95, .9), by((.9, 1., .6), (.8, .9, .6), (1.35, .95, .5), (1.1, .9, .7))); P = []
for side, u, y0, y1, n in ((1, 9.9, 32., 38.6, 7), (1, 9.8, 48.8, 57.6, 9), (1, 9., 62., 69., 6), (-1, 13.2, 34.6, 42., 8), (-1, 13., 50.4, 59., 9), (-1, 5.6, 27., 33., 6), (1, 12.8, 14.0, 17.8, 3), (1, 5., 44., 44.3, 1), (-1, 6.5, 60., 66., 5)):
    y = rng.uniform(y0, y1, n); x = np.full(n, CURR + u if side > 0 else CURL - u) + rng.normal(0, .18, n) + bend(y); P.append(np.stack([x, y, gz(x, y) - .03], 1))
P = np.concatenate(P); scatter('shrubs', P, rng.uniform(.9, 1.7, len(P)), SH, tilt=.08)
# ---------- the bicycle against the fence ----------
b = Lane(); R_ = .345; WB = 1.06; Vt = Vector
def ring(c, r, tr, mat, seg=64, k=10): tube(b, mat, [(c[0] + r * math.cos(a), 0, c[2] + r * math.sin(a)) for a in np.linspace(0, 2 * math.pi, seg, endpoint=False)], tr, k, True)
RW, FW = (0, 0, R_), (WB, 0, R_)
for c_ in (RW, FW):
    ring(c_, R_ - .016, .0165, 'rubber'); ring(c_, R_ - .040, .010, 'chrome', 64, 6); b.log('chrome', (c_[0], -.045, c_[2]), (c_[0], .045, c_[2]), .020, 10, 'chrome', 0)
    for k in range(32): a = k * 2 * math.pi / 32; s_ = (-1) ** k * .032; o = .42 * (1 if k % 4 < 2 else -1); b.log('chrome', (c_[0] + .018 * math.cos(a + o), s_, c_[2] + .018 * math.sin(a + o)), (c_[0] + (R_ - .042) * math.cos(a), 0, c_[2] + (R_ - .042) * math.sin(a)), .0011, 3, 'chrome', 0)
    lo_, hi_ = (-.25, 2.75) if c_ is RW else (.55, 3.3)
    for w in (-.022, 0, .022): tube(b, 'bikepaint', [(c_[0] + (R_ + .020 - abs(w) * .25) * math.cos(a), w, c_[2] + (R_ + .020 - abs(w) * .25) * math.sin(a)) for a in np.linspace(lo_, hi_, 40)], .0125, 6)          # mudguards
BBk, ST, HT, HB_ = Vt((.43, 0, .285)), Vt((.285, 0, .80)), Vt((.855, 0, .825)), Vt((.885, 0, .700)); tb = lambda p, q, r, m_='bikepaint': b.log(m_, p, q, r, 12, m_, 0)
tb(BBk, ST, .0150); tb(BBk, HB_, .0165); tb(ST - Vt((0, 0, .03)), HT - Vt((-.006, 0, .03)), .0145); tb(HT + Vt((-.006, 0, .03)), HB_ - Vt((-.006, 0, .03)), .0190)
for s in (-1, 1):
    tb(BBk + Vt((0, s * .03, 0)), Vt((0, s * .062, R_)), .0095); tb(ST + Vt((0, s * .015, -.05)), Vt((0, s * .062, R_)), .0080); tube(b, 'bikepaint', [(HB_.x + .006, s * .045, HB_.z - .03), (.955, s * .052, .50), (WB - .035, s * .055, .40), (WB, s * .055, R_)], [.013, .012, .010, .009], 10)
tb(HB_ - Vt((-.004, .045, .03)), HB_ + Vt((.004, .045, -.03)), .014); tb(ST, Vt((.255, 0, .93)), .0130, 'chrome'); tb(HT + Vt((-.006, 0, .03)), HT + Vt((-.028, 0, .115)), .0125, 'chrome'); BC = HT + Vt((-.028, 0, .115)); tb(BC, BC + Vt((.07, 0, .012)), .011, 'chrome'); BC = BC + Vt((.07, 0, .012))
for s in (-1, 1):
    bar = [BC, BC + Vt((.005, s * .09, .012)), BC + Vt((-.015, s * .19, .055)), BC + Vt((-.085, s * .265, .062)), BC + Vt((-.215, s * .290, .030))]; tube(b, 'chrome', smooth_path([tuple(q) for q in bar], .02), .0110, 10); tb(bar[-1] + Vt((.11, -s * .010, .018)), bar[-1] + Vt((-.012, 0, -.003)), .0165, 'saddle'); tube(b, 'chrome', [tuple(bar[3] + Vt((.02, 0, -.01))), tuple(bar[3] + Vt((-.03, s * .01, -.045))), tuple(bar[4] + Vt((.02, 0, -.045)))], .005, 6)
    tube(b, 'rubber', smooth_path([tuple(bar[3] + Vt((.02, 0, -.01))), tuple(bar[2] + Vt((.10, 0, .04))), (.93, s * .01, .80), (.89, s * .01, .70) if s > 0 else (.60, .015, .79)], .03), .0028, 5)
xs_ = np.linspace(-.145, .135, 20); V, F = [], []                               # the saddle
for i, x in enumerate(xs_):
    f = (x + .145) / .28; w = .082 * (1 - f) ** .75 + .019; w *= min(1, (f + .03) / .12) ** .5; z = .952 + .022 * (1 - f) ** 3 + .006 * f
    for k in range(13): a = math.pi * k / 12; V.append((.245 + x, -w * math.cos(a), z - .045 + .045 * math.sin(a) ** .55 if 0 < k < 12 else z - .050))
for i in range(19):
    for k in range(12): F.append((i * 13 + k, i * 13 + k + 1, i * 13 + k + 14, i * 13 + k + 13))
b.add('saddle', V, F, [[(0, 0), (.1, 0), (.1, .1), (0, .1)]] * len(F), True); [tube(b, 'chrome', [(.13, s * .045, .905), (.22, s * .022, .90), (.34, s * .012, .935)], .0035, 6) for s in (-1, 1)]; [tube(b, 'chrome', [(.135 + .016 * math.cos(a), s * .045 + .016 * math.sin(a), .87 + a * .0022) for a in np.linspace(0, 18.8, 40)], .003, 5) for s in (-1, 1)]
cr = Vt((BBk.x, -.050, BBk.z)); tube(b, 'chrome', [(cr.x + .088 * math.cos(a), cr.y, cr.z + .088 * math.sin(a)) for a in np.linspace(0, 6.283, 44, endpoint=False)], .005, 5, True); [tb(cr, cr + Vt((.085 * math.cos(a), 0, .085 * math.sin(a))), .005, 'chrome') for a in np.arange(5) * 1.2566]
for s, a in ((-1, -.9), (1, 2.24)): e = BBk + Vt((.170 * math.cos(a), s * .070, .170 * math.sin(a))); tb(BBk + Vt((0, s * .058, 0)), e, .0085, 'chrome'); b.box('rubber', e + Vt((0, s * .052, 0)), (.090, .085, .022), Euler((0, .2, 0)), .002)
for s in (-1, 1): z_ = s * .088; tb(Vt((BBk.x - .01, -.050, BBk.z + z_)), Vt((0, -.050, R_ + z_ * .45)), .0035, 'chrome')
slab_poly(b, 'bikepaint', [(-.06, -.035), (.40, -.10), (.53, -.075), (.545, .02), (.50, .095), (.40, .085), (-.04, .045)], (0, -.060, R_ - .03), (1, 0, 0), (0, 0, 1), (0, -.004, 0))                                            # chain guard
for s in (-1, 1): tube(b, 'chrome', [(.19, s * .055, .735), (-.02, s * .062, .735), (-.20, s * .062, .735)], .005, 6); tube(b, 'chrome', [(-.14, s * .062, .735), (0, s * .066, R_)], .0045, 6)
for x in (-.20, -.12, -.04, .04, .12, .19): tb(Vt((x, -.062, .735)), Vt((x, .062, .735)), .0042, 'chrome')
b.box('taillight', (-.225, 0, .70), (.02, .05, .035)); lathe(b, 'chrome', (HT.x + .075, 0, .80), [(0, -.03), (.03, -.02), (.038, .0), (.030, .03), (0, .04)], 16); tb(Vt((.40, .03, .27)), Vt((.33, .13, .03)), .007, 'chrome')
by_ = 7.9; bx = CURR + 3.16 - .155; lean_ = .145; BM = Matrix.Translation((bx - .10, by_, float(gz(bx - .1, by_)) + .018)) @ Matrix.Rotation(math.pi / 2, 4, 'Z') @ Matrix.Rotation(-lean_, 4, 'X'); b.make('bicycle', BM)
# ---------- the parked car ----------
def car(name, mw, paint='carpaint', L=4.55, W_=1.80):
    """a small saloon: the body is one skin drawn through cross-sections"""
    b = Lane(); N_ = 72; x = np.linspace(0, L, N_); s = x / L                    # from the back bumper to the nose
    belt = np.interp(s, [0, .015, .05, .20, .70, .80, .95, 1], [.62, .78, .93, .955, .93, .86, .74, .60]); roof = np.interp(s, [0, .13, .17, .25, .33, .52, .60, .72, .76, 1], [0, 0, .08, .28, .43, .46, .41, .09, 0, 0]); roof = np.convolve(np.pad(roof, 2, 'edge'), np.ones(5) / 5, 'valid'); half = W_ / 2 * (1 - .16 * np.clip((.10 - s) / .10, 0, 1) ** 2 - .22 * np.clip((s - .86) / .14, 0, 1) ** 2); sill = np.interp(s, [0, .05, .9, 1], [.34, .20, .20, .32]); prof = []
    for i in range(N_):
        h, r_, g, l = belt[i], roof[i], half[i], sill[i]; pts = [(0, l)] + [(g * .93, l), (g * .99, l + .10), (g, .48), (g * .995, .62), (g * .965, h - .05), (g * .92, h)]; top_ = g * .74; pts += [(g * .90, h + .012), (g * .90 + (top_ - g * .90) * .5, h + r_ * .50 + .012), (top_, h + r_ * .88 + .012), (top_ * .72, h + r_ * .985 + .016), (0, h + r_ + .03)]; prof.append(pts)
    K = len(prof[0]); V = [(x[i], sg * a, z) for sg in (-1, 1) for i in range(N_) for a, z in prof[i]]
    for sg in (0, 1):
        for k in range(K - 1):
            for i in range(N_ - 1):
                m_ = paint; f = (s[i] + s[i + 1]) / 2
                if 7 <= k <= 8 and .22 < f < .68 and min(roof[i], roof[i + 1]) > .05 and not any(abs(f - q) < .008 for q in (.30, .475)): m_ = 'carglass'
                if k >= 9 and (.145 < f < .30 or .59 < f < .745) and roof[i] > .02 and roof[i + 1] > .02: m_ = 'carglass'
                o = sg * N_ * K; q = [V[o + i * K + k], V[o + (i + 1) * K + k], V[o + (i + 1) * K + k + 1], V[o + i * K + k + 1]]; b.add(m_, q, [(0, 1, 2, 3)], [[(0, 0)] * 4], True)
    for i in (0, N_ - 1):
        for sg in (-1, 1): b.add(paint, [(x[i], sg * a, z) for a, z in prof[i]], [tuple(range(K))], [[(0, 0)] * K])
    for xw in (.86, L - .88):
        for sg in (-1, 1): y = sg * (W_ / 2 - .09); b.log('rubber', (xw, y - .1, .315), (xw, y + .1, .315), .315, 28, 'rubber', 0); b.log('chrome', (xw, y + sg * .085, .315), (xw, y + sg * .104, .315), .205, 24, 'chrome', 0); b.log('dark', (xw, y - sg * .02, .36), (xw, y + sg * .082, .36), .385, 28, 'dark', 0)
    for sg in (-1, 1): b.box('taillight', (.035, sg * .62, .78), (.10, .34, .13), Euler((0, .1, -sg * .18)), .004); b.box('chrome', (L - .10, sg * .60, .66), (.12, .32, .12), Euler((0, 0, sg * .25)), .004); b.box(paint, (L * .655, sg * .97, 1.0), (.10, .18, .12), None, .008)
    b.box(paint, (-.015, 0, .50), (.14, W_ * .86, .20), None, .01); b.box('plate', (-.01, 0, .74), (.02, .31, .155)); b.box('dark', (.04, 0, .34), (.12, W_ * .74, .14)); b.box('taillight', (.60, 0, 1.18), (.02, .3, .02)); b.make(name, mw)
for nm, u, y, pt_, rz in (('car', 1.75, 62., 'carpaint', 0), ('car2', -4.25, 101., 'clapgrey', math.pi)):
    if nm == 'car2': enamel('carsilver', (.30, .31, .32), .3); pt_ = 'carsilver'
    car(nm, Matrix.Translation((u + .0, y, float(gz(u, y)) + .0)) @ Matrix.Rotation(math.pi / 2 + rz, 4, 'Z'), pt_)
# ---------- street lamps, a letter box, a street sign ----------
b = Lane()
for i, (side, y) in enumerate(((-1, 29.5), (1, 43.2), (-1, 62.5), (1, 80.), (-1, 98.), (1, 116.))):
    x = (CURR + .62 if side > 0 else CURL - .62) + float(bend(y)); z = float(gz(x, y)); lathe(b, 'blackiron', (x, y, z - .02), [(.17, 0), (.17, .10), (.12, .16), (.115, .55), (.075, .68), (.060, .80), (.050, 1.6), (.042, 2.95), (.075, 3.0), (.055, 3.06), (.10, 3.16), (.105, 3.20)], 16, 1, 8, .03); lathe(b, 'lampglass', (x, y, z + 3.18), [(.10, 0), (.16, .07), (.185, .20), (.165, .34), (.11, .44), (.055, .50)], 20); lathe(b, 'blackiron', (x, y, z + 3.67), [(.07, 0), (.05, .05), (.02, .09), (.025, .12), (0, .17)], 12); lamp(f'lampStreet{i}', (x, y, z + 3.42), 1250, (1., .64, .32), .16).visible_camera = False
x, y = CURL - .7, 41.; z = float(gz(x, y)); b.log('picket', (x, y, z - .1), (x, y, z + 1.05), .045, 4, 'picket', 0); b.box('blackiron', (x, y, z + 1.17), (.20, .48, .20)); lathe(b, 'blackiron', (x, y, z + 1.27), [(.1, 0), (.07, .06), (0, .10)], 12)
lamp('lampStreetNear', (CURR + .62, 3.6, 3.6), 620, (1., .64, .32), .16).visible_camera = False                       # the next one along stands just out of view
for o in b.make('lamps'):
    if any(m_ and m_.name.startswith('lampglass') for m_ in o.data.materials): o.visible_shadow = False    # the bulb shines out through its globe
# ---------- the white church and the brick shops at the end of the street ----------
b = Lane(); MC = Matrix.Translation((-13., 332., float(hillz(-13., 332.)) + .8)) @ Matrix.Rotation(.35, 4, 'Z'); W = 'clapwhite'; b.box(W, (0, 12, 4), (13, 24, 9)); b.add('shingle', [(-7, -.6, 8.3), (7, -.6, 8.3), (0, -.6, 14.2), (-7, 24.6, 8.3), (7, 24.6, 8.3), (0, 24.6, 14.2)], [(0, 3, 5, 2), (1, 4, 5, 2)], [[(0, 0), (1, 0), (1, 1), (0, 1)]] * 2); b.add(W, [(-6.5, 0, 8.4), (6.5, 0, 8.4), (0, 0, 13.8)], [(0, 1, 2)], [[(0, 0), (1, 0), (.5, 1)]])
b.box(W, (0, 1.2, 9), (5., 5., 18.)); b.box('trimwhite', (0, 1.2, 18.1), (5.7, 5.7, .5)); b.box(W, (0, 1.2, 21), (4., 4., 5.6)); b.box('trimwhite', (0, 1.2, 23.9), (4.7, 4.7, .5)); lathe(b, W, (0, 1.2, 24.), [(1.75, 0), (1.75, 2.4), (1.95, 2.5), (1.95, 2.8), (1.35, 3.1), (.05, 14.5), (.02, 16.)], 8); b.log('brass_', (0, 1.2, 39.8), (0, 1.2, 41.4), .05, 5, 'brass_', 0); lathe(b, 'brass_', (0, 1.2, 40.2), [(0, 0), (.22, .2), (0, .4)], 8)
for sx, sy, rz in ((0, -1, 0), (1, 0, 1), (-1, 0, 1)):
    for w, z, h in ((1.5, 21, 3.4), (1.2, 12.6, 2.6)): c_ = ((2.02 if z > 15 else 2.52) * sx, 1.2 + (2.02 if z > 15 else 2.52) * sy, z); b.box('shutgreen' if z > 15 else 'dark', c_, (w if not rz else .06, .06 if not rz else w, h))
b.box('doorred', (0, -1.36, 2.2), (2.2, .06, 3.9)); [b.box('dark', (sx * 6.53, 4 + k * 4.6, 5.2), (.06, 1.5, 4.2)) for sx in (-1, 1) for k in range(4)]; b.make('church', MC); CL = MC @ Vector((0, -6, 2)); lampC = lamp('lampChurch', CL, 5200, (1., .78, .52), .4); lamp('lampBelfry', MC @ Vector((0, -5., 15.)), 2200, (1., .78, .52), .4)
for i, (x, y, w, d_, fl, rz) in enumerate(((-16., 212., 13., 10., 2, .15), (-30., 218., 12., 10., 3, .05), (-2.5, 228., 11., 10., 2, .3), (12., 236., 14., 10., 2, .5), (-44., 232., 14., 11., 2, 0.))):
    b = Lane(); z = float(rise(y)) + .2; Mh = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z'); h = fl * 3.5 + .8; sd = Side(b, (0, 0), (w, 0)); n = int(w / 2.3); ops = [sd.window(w * (k + .5) / n, 3.5 * j + 1., 1.05, 1.7, 'trimwhite') for k in range(n) for j in range(fl)]; b.box('chimney', (w / 2, d_ / 2 + .12, h / 2), (w, d_, h)); b.box('trimwhite', (w / 2, -.1, h), (w + .5, .7, .35)); b.box('dark', (w / 2, d_ / 2, h + .1), (w - .6, d_ - .6, .3)); b.make(f'shop{i}', Mh)
# ---------- what the season leaves about ----------
if not SUMMER:
    DL = leaf_mat('deadleaf', by([(.90, .64, .73), (.94, .80, .85), (.92, .72, .79)], [(.1, .1, .1)], [(.25, .105, .034), (.37, .18, .050), (.155, .070, .032), (.43, .26, .075), (.115, .065, .038), (.30, .125, .036), (.20, .115, .055), (.34, .090, .030)], [(.16, .095, .050), (.11, .070, .042), (.20, .125, .065)]), .7, .15); LE = []
    for q in range(6):                                                         # a fallen maple leaf, curled as it dried
        r = np.random.default_rng(800 + q); an = np.linspace(-2.6, 2.6, 21); ln = np.array([.25, .42, .55, .38, .62, .80, .58, .48, .78, .92, 1., .92, .78, .48, .58, .80, .62, .38, .55, .42, .25]) * r.uniform(.92, 1.08, 21); cu, cv = r.uniform(.0, .42), r.uniform(-.25, .30); pt = lambda a, l: (l * math.cos(a), l * math.sin(a), .06 + cu * .55 * (l * math.sin(a)) ** 2 + cv * .45 * (l * math.cos(a)) ** 2 + .05 * math.sin(7 * a)); V = [(0, 0, .05)] + [pt(a, l) for a, l in zip(an, ln)] + [pt(a, l * .5) for a, l in zip(an, ln)]; F = [(0, 22 + i, 23 + i) for i in range(20)] + [(22 + i, 1 + i, 2 + i, 23 + i) for i in range(20)]; V += [(0, .02, .05), (0, -.02, .05), (-.75, -.01, .12), (-.75, .01, .12)]; F.append((43, 44, 45, 46)); LE.append(raw(f'leaf{q}', V, F, DL))
    if SPRING:                                                                  # petals instead, blown about from the crab apples
        LE = []
        for q in range(4): r = np.random.default_rng(820 + q); a_ = np.linspace(0, 6.283, 9)[:-1]; V = [(0, 0, 0)] + [(math.cos(a) * r.uniform(.9, 1.1), .78 * math.sin(a) * r.uniform(.9, 1.1), .10 + r.uniform(.0, .28)) for a in a_]; LE.append(raw(f'petal{q}', V, [(0, 1 + i, 1 + (i + 1) % 8) for i in range(8)], DL))
    def cast(n, u0, u1, y0, y1, ok, lift=.004): u, y = rng.uniform(u0, u1, n), y0 + (y1 - y0) * rng.random(n) ** 1.7; x = u + bend(y); k = seen(x, y) & (rng.random(n) < ok(u, y)); u, x, y = u[k], x[k], y[k]; z = gz(x, y) + np.where(((u - CURR > WR[0]) & (u - CURR < WR[1])) | ((CURL - u > WL[0]) & (CURL - u < WL[1])), .025, 0) + lift; return np.stack([x, y, z], 1)
    gut = lambda u: np.exp(-((CURR - .16 - u) / .22) ** 2) + np.exp(-((u - CURL - .16) / .22) ** 2); cl = lambda u, y, k=.9, i=4: np.clip(.5 + .9 * fbm(u / k, y / k, i, 3), .04, 1); am = by(.5, 0, 1., .045)
    lawnk = lambda u: (u > CURR + .15) | (u < CURL - .15); pathk = lambda u: ((u - CURR > WR[0]) & (u - CURR < WR[1])) | ((CURL - u > WL[0]) & (CURL - u < WL[1]))
    dens = lambda u, y: np.where(pathk(u), .10 + .30 * shade_(u, y), np.where(lawnk(u), .16 + .50 * shade_(u, y), .020 + .11 * shade_(u, y) + .8 * gut(u) * cl(u * 0, y, 1.6, 2))) * cl(u, y) * am
    n_ = 240000 if not QUICK else 60000; P = np.concatenate([cast(n_, -13., 13., 4.2, 40., dens), cast(int(26000 * am), CURR - .62, CURR - .02, 4.2, 36., lambda u, y: np.clip((.5 + .8 * fbm(y / 2.3, 0 * y, 6, 3)) * np.exp(-((CURR - .05 - u) / (.16 + .16 * vn(y / 1.3, 0 * y, 2))) ** 2), .0, 1)) + [0, 0, .012], cast(int(15000 * am), CURR + .2, CURR + 1.4, 4.6, 19., lambda u, y: np.clip(.34 + 1.1 * fbm(u / .9, y / 1.1, 1, 4), 0, 1) ** 1.6) + [0, 0, .015]]); scatter('fallen', P, rng.uniform(*by((.006, .0105), (1, 1), (.034, .070), (.034, .070)), len(P)), LE, tilt=.28); print('fallen leaves', len(P))
if AUTUMN:                                                                      # pumpkins on the steps and the rail
    m, t, p = new('pumpkin'); pos = nd(t, 'ShaderNodeTexCoord').outputs['Object']; c = mixc(t, noise(t, pos, 6., 6, .6), (.52, .15, .012), (.66, .25, .025)); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .45; M['pumpkin'] = m; b = Lane()
    for (x, y, z), s in (((1.95, -2.42, .48), 1.), ((1.62, -1.86, .62), .8), ((4.8, -2.7, .34), .85), ((5.3, -3.35, .0), 1.25), ((5.62, -3.2, .0), .8), ((6.5, -1.9, .62), .9)): lathe(b, 'pumpkin', (x, y, z), [(.02, .02), (.10, .0), (.165, .05), (.185, .12), (.165, .19), (.10, .235), (.03, .222), (0, .215)], 40, s, 10, .045); b.log('picket', (x, y, z + .21 * s), (x + .02, y, z + .28 * s), .018 * s, 6, 'picket', 0)
    b.make('pumpkins', HA)
# a rocking chair and two pots on the nearest porch
RK = libs('Rockingchair_01', ''); [put(o, (0, 0, 0)) for o in []]
for o in RK: q = o.copy(); C.objects.link(q); q.matrix_world = HA @ Matrix.Translation((1.35, -.95, FLOOR + .012)) @ Matrix.Rotation(.35, 4, 'Z') @ Matrix.Scale(1., 4)
MUM = leaf_mat('sway_mum', by([(.80, .30, .42), (.85, .55, .62)], [(.72, .10, .10), (.80, .22, .20)], [(.72, .36, .030), (.62, .22, .020), (.78, .50, .06)], [(.050, .070, .030), (.075, .090, .040)]), .6, .3); b = Lane(); QP = []
for x, y, z in ((2.55, -2.95, .17), (4.62, -2.95, .17), (6.72, -1.55, FLOOR + .01)):
    lathe(b, 'clay', (x, y, z), [(.0, .0), (.10, 0), (.145, .22), (.165, .225), (.165, .27), (.14, .27), (.13, .20), (0, .20)], 24); n = 240; D = unit3(rng.normal(0, 1, (n, 3))); D[:, 2] = np.abs(D[:, 2]); QP.append(np.array([tuple(HA @ Vector((x + d_[0] * .21, y + d_[1] * .21, z + .24 + d_[2] * .20))) for d_ in D]))
b.make('pots', HA); MC_ = [raw(f'mum{i}', [(math.cos(a) * r_, math.sin(a) * r_, .3 * r_) for a, r_ in zip(np.arange(16) * .3927, [1, .55] * 8)], [tuple(range(16))], MUM) for i in range(3)]; P = np.concatenate(QP); scatter('mums', P, rng.uniform(.020, .032, len(P)), MC_, tilt=.9)
if WINTER:                                                                      # fir wreaths on the two nearest doors
    WG = leaf_mat('wreath', [(.020, .050, .018), (.034, .072, .026), (.026, .060, .030)], .55, .15); WT = []
    for q in range(3):
        r = np.random.default_rng(900 + q); V, F = [], []
        for k in range(26): D = unit3(r.normal(0, 1, 3)); w = unit3(np.cross(D, r.normal(0, 1, 3))) * .0035; l = r.uniform(.035, .06); i = len(V); V += [-w, w, D * l + w * .3, D * l - w * .3]; F.append((i, i + 1, i + 2, i + 3))
        WT.append(raw(f'fir_tuft{q}', V, F, WG, False))
    b = Lane(); P = []
    for M_, dx in ((HA, 3.6), (HB, 7.4 * .32)):
        a = rng.uniform(0, 6.283, 420); q = rng.uniform(0, 6.283, 420); rr = .21 + .035 * np.cos(q); P += [tuple(M_ @ Vector((dx + r_ * math.cos(t_), -.045 - .03 * abs(math.sin(k)), FLOOR + 1.62 + r_ * math.sin(t_)))) for r_, t_, k in zip(rr, a, q)]
        for sx in (-1, 1): b.box('doorred', M_ @ Vector((dx + sx * .05, -.10, FLOOR + 1.40)), (.03, .10, .07)); b.box('doorred', M_ @ Vector((dx + sx * .03, -.10, FLOOR + 1.30)), (.02, .03, .17))
    scatter('wreaths', np.array(P), rng.uniform(.8, 1.2, len(P)), WT, tilt=2.); b.make('bows')
