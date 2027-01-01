# ---------- country canoes tied to the bank, a houseboat at anchor, stakes, two egrets ----------
def canoe(name, mw, L=8.5, beam=.52):
    b = Lane(); N_ = 48; t_ = np.linspace(-1, 1, N_ + 1); half = beam * np.clip(1 - np.abs(t_) ** 2.2, 0, 1) ** .85 + .03; sheer = .34 + .46 * np.abs(t_) ** 3.2; keel = -.14 + .46 * np.clip(np.abs(t_) - .55, 0, 1) ** 1.6 * 2.2; xs = t_ * L / 2; K = 6
    def sect(i, f, off=0.): a = f * math.pi / 2; return (xs[i], max(0, half[i] - off) * math.sin(a) ** .6, keel[i] + off * .8 + (sheer[i] - keel[i]) * (1 - math.cos(a)) ** .9)
    for sg in (-1, 1):
        for k in range(K):
            for mat, off in (('tarred', 0.), ('hullin', .03)):
                V = [(a, sg * c_, z) for i in range(N_ + 1) for a, c_, z in (sect(i, k / K, off), sect(i, (k + 1) / K, off))]; b.add(mat, V, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(N_)], [[(k * .2, xs[i]), (k * .2, xs[i + 1]), (k * .2 + .18, xs[i + 1]), (k * .2 + .18, xs[i])] for i in range(N_)], True)
        tube(b, 'darkwood', [(xs[i], sg * (half[i] - .01), sheer[i] + .01) for i in range(N_ + 1)], .024, 6)
    for x in (-L * .28, L * .02, L * .27): i = int(np.searchsorted(xs, x)); b.box('hullin', (x, 0, sheer[i] - .09), (.20, 2 * half[i] * .94, .03), None, .003)
    for sg in (-1, 1): tube(b, 'darkwood', [(sg * (L / 2 - .25), 0, .55), (sg * L / 2, 0, .82), (sg * (L / 2 + .20), 0, 1.06)], [.055, .045, .02], 7)
    b.log('bamboo', (-L * .32, .10, .40), (L * .36, .02, .46), .020, 7, 'end', .02); b.make(name, mw)
M['hullin'] = surf('hullin', 'old_planks_02', .8, (.52, .40, .29), .6, var=.25, spec=.2)
def bankat(side, y, out): a = math.atan2(float(edge(side, y + 3) - edge(side, y - 3)), 6.); return Matrix.Translation((float(edge(side, y)) - side * out, y, .02)) @ Matrix.Rotation(math.pi / 2 - a, 4, 'Z')
canoe('canoe1', bankat(1, 62., 1.9) @ Matrix.Rotation(math.radians(5), 4, 'Z')); canoe('canoe2', bankat(1, 103., 1.8), 7.4); canoe('canoe3', bankat(-1, 52., 1.9) @ Matrix.Rotation(math.radians(-6), 4, 'Z'), 7.8); canoe('canoe4', bankat(1, 158., 1.8), 8.)
# the houseboat: a rice barge under a roof of bamboo and palm mats
def houseboat(mw, L=23., beam=2.35):
    b = Lane(); N_ = 60; t_ = np.linspace(-1, 1, N_ + 1); half = beam * np.clip(1 - np.abs(t_) ** 3.2, 0, 1) ** .8 + .06; sheer = .95 + 1.35 * np.clip(np.abs(t_) - .45, 0, 1) ** 2. * 2.4; xs = t_ * L / 2
    for sg in (-1, 1):
        for k in range(5): f0, f1 = k / 5, (k + 1) / 5; V = [(xs[i] * (1 + .02 * f), sg * half[i] * (.72 + .28 * f ** .6), -.4 + (sheer[i] + .4) * f) for i in range(N_ + 1) for f in (f0, f1)]; b.add('tarred', V, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(N_)], [[(k * .25, xs[i]), (k * .25, xs[i + 1]), (k * .25 + .24, xs[i + 1]), (k * .25 + .24, xs[i])] for i in range(N_)], True)
        tube(b, 'darkwood', [(xs[i], sg * half[i], sheer[i] + .02) for i in range(N_ + 1)], .06, 6)
    b.add('hullin', [(xs[i], sg * half[i] * .97, sheer[i] - .10) for i in range(N_ + 1) for sg in (-1, 1)], [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(N_)], [[(0, xs[i]), (0, xs[i + 1]), (4, xs[i + 1]), (4, xs[i])] for i in range(N_)])
    for x in (L / 2, -L / 2): sg = np.sign(x); tube(b, 'darkwood', [(x - sg * .5, 0, 1.9), (x + sg * .1, 0, 2.6), (x + sg * .35, 0, 3.2), (x + sg * .2, 0, 3.6)], [.16, .14, .11, .06], 8)
    x0, x1 = -L * .40, L * .27
    for (a, c_, rise_, w_, z0) in ((x0, -L * .20, 0., 2.25, 2.55), (-L * .22, L * .10, .22, 2.32, 2.6), (L * .08, x1, .05, 2.2, 2.55)):   # three arched roofs, overlapping
        u_ = np.linspace(a, c_, 40); q_ = np.linspace(0, math.pi, 26); X, Q_ = np.meshgrid(u_, q_, indexing='ij'); rr = 1 + .012 * np.sin(X * 21) + .008 * vn(X * 3, Q_ * 5, 2); o = grid('hb_roof', X, np.cos(Q_) * (w_ + .28) * rr, z0 + rise_ + np.sin(Q_) ** .85 * 1.55 * rr, M['thatch']); ua = np.stack([X.ravel(), Q_.ravel() * 1.6], 1); vi = np.zeros(len(o.data.loops), 'i4'); o.data.loops.foreach_get('vertex_index', vi); o.data.uv_layers.new(name='UVMap').data.foreach_set('uv', ua[vi].ravel().astype('f4')); o.matrix_world = mw
        for xx in (a, c_): tube(b, 'bamboo', [(xx, math.cos(q) * (w_ + .30), z0 + rise_ + math.sin(q) ** .85 * 1.58) for q in q_], .05, 6)
        for sg in (-1, 1): tube(b, 'bamboo', [(x, sg * (w_ + .30), z0 + rise_ - .01) for x in np.linspace(a, c_, 8)], .05, 6)
    for sg in (-1, 1):                                                         # cabin sides: woven mats, curtained windows
        p0, p1 = ((x0 + .2, -2.12), (L * .09, -2.12)) if sg < 0 else ((L * .09, 2.12), (x0 + .2, 2.12)); ln = abs(p1[0] - p0[0]); ops = [(1.1 + 2.25 * k, 2.35 + 2.25 * k, 1.75, 2.62) for k in range(int((ln - 1) / 2.25))]; w = Wall(b, 'thatch', p0, p1, .8, 2.85, ops, .08); [(w.room(*q, out=-.10), w.put('darkwood', (q[0] + q[1]) / 2, .02, q[2] - .03, (1.35, .08, .07)), w.put('darkwood', (q[0] + q[1]) / 2, .02, q[3] + .03, (1.35, .08, .07))) for q in ops]
        for x in np.arange(L * .11, x1, 1.05): b.log('darkwood', (x, sg * 2.1, .8), (x, sg * 2.1, 2.75), .05, 7, 'end', 0)
        tube(b, 'darkwood', [(x, sg * 2.1, 1.65) for x in np.linspace(L * .10, x1 + 1.2, 5)], .035, 6); [b.log('darkwood', (x, sg * 2.1, .85), (x, sg * 2.1, 1.65), .018, 5, 'end', 0) for x in np.arange(L * .10, x1 + 1.2, .22)]
    b.add('thatch', [(L * .09, -2.1, .8), (L * .09, 2.1, .8), (L * .09, 2.1, 3.9), (L * .09, -2.1, 3.9)], [(0, 1, 2, 3)], [[(0, 0), (0, 4), (3, 4), (3, 0)]])
    b.box('hullin', (L * .17, 0, 1.25), (1.3, .9, .06)); [b.box('hullin', (L * .17 + sx * 1.1, 0, 1.2), (.5, .5, .5)) for sx in (-1, 1)]; b.box('bulb', (L * .17, 0, 3.55), (.14, .14, .14)); lamp('lampHouseboat', mw @ Vector((L * .17, 0, 3.3)), 260, (1., .62, .30), .1); lamp('lampHouseboat2', mw @ Vector((L * .33, 0, 2.6)), 60, (1., .62, .30), .08)
    b.make('houseboat', mw)
houseboat(Matrix.Translation((7.5, 152., .0)) @ Matrix.Rotation(math.radians(-128), 4, 'Z'))
b = Lane(); EG = []
for x, y, h, tip in ((11.5, 47., 1.5, .10), (12.4, 48.2, 1.1, -.06), (-13., 61., 1.3, .07), (16.3, 79., 1.4, -.1), (-22., 96., 1.3, .05), (9.2, 108., 1.5, .08)): b.log('darkwood', (x, y, -2.2), (x + tip, y, h), .05, 8, 'end', .06); EG.append((x + tip, y, h))
def egret(x, y, z, a, s=1.):
    c, n_ = math.cos(a), math.sin(a); g = lambda u, h: (x + c * u * s, y + n_ * u * s, z + h * s)
    for k in (-.02, .02): b.log('end', (x - n_ * k, y + c * k, z), (x - n_ * k, y + c * k, z + .24 * s), .006, 5, 'end', 0)
    tube(b, 'egret', [g(-.26, .25), g(-.17, .29), g(-.05, .33), g(.06, .38), g(.12, .43)], [.006, .045, .075, .062, .030], 10); tube(b, 'egret', [g(.10, .41), g(.16, .47), g(.13, .55), g(.10, .62), g(.13, .68), g(.18, .69)], [.032, .022, .017, .015, .019, .012], 8); tube(b, 'nutripe', [g(.175, .69), g(.26, .675)], [.010, .002], 5)
egret(*EG[0], 2.6, 1.15); egret(*EG[3], .4, 1.1); b.make('stakes')
