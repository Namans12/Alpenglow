# ---------- the monastery: battered white blocks with black-framed windows and dark red eaves ----------
def lumpwall(b_name, mw, L, H, holes, mat, res, batter=0., amp=.02, seed=0, foot=0., base=0.):
    """a hand-built wall with openings: face y = 0 looks to -y, x runs 0..L, z from base to H; it leans back by `batter` per metre and is uneven by `amp`"""
    cut = lambda a, c_, hs: np.unique(np.round(np.r_[np.arange(a, c_, res), c_, hs], 4)); xs, zs = cut(0, L, [q for h in holes for q in h[:2]]), cut(base, H, [q for h in holes for q in h[2:4]]); X, Z = np.meshgrid(xs, zs, indexing='ij'); off = seed * 13.7; edge = np.minimum.reduce([X / .4, (L - X) / .4, np.ones_like(X)]); D_ = amp * (fbm((X + off) * 1.3, Z * 1.3, 2, 5) + .5 * vn((X + off) * 7, Z * 9, 4)) * np.clip(edge, .25, 1); ins = np.zeros_like(X, bool); n, m_ = X.shape; xm, zm = (xs[1:] + xs[:-1]) / 2, (zs[1:] + zs[:-1]) / 2; keep = np.ones((n - 1, m_ - 1), bool)
    for x0, x1, z0, z1 in [h[:4] for h in holes]: keep &= ~((xm[:, None] > x0) & (xm[:, None] < x1) & (zm[None] > z0) & (zm[None] < z1))
    ids = np.arange(n * m_).reshape(n, m_); F = np.stack([ids[:-1, :-1], ids[1:, :-1], ids[1:, 1:], ids[:-1, 1:]], -1)[keep]; P = np.stack([X, batter * (Z - base) - D_, Z], -1).reshape(-1, 3); o = raw(b_name, P.tolist(), F.tolist(), M[mat]); me = o.data
    for k, v in (('top', H - Z), ('foot', Z - foot)): me.attributes.new(k, 'FLOAT', 'POINT').data.foreach_set('value', v.ravel().astype('f4'))
    if o.name not in C.objects: C.objects.link(o)
    o.matrix_world = mw; return o
def tibwindow(b, x, z, w, h, y, near=1, seed=0, balcony=False):
    """black tapered surround, a painted frame with small panes, and a stepped lintel with a little roof; y is the wall face"""
    P = lambda mat, xx, yy, zz, sx, sy, sz: b.box(mat, (xx, yy, zz), (sx, sy, sz)); e = .20 + .05 * w; x0, x1, z0, z1 = x - w / 2, x + w / 2, z, z + h
    b.add('wblack', [(x0 - e * 1.45, y - .02, z0 - .16), (x1 + e * 1.45, y - .02, z0 - .16), (x1 + e * .85, y - .02, z1 + .06), (x0 - e * .85, y - .02, z1 + .06)], [(0, 1, 2, 3)], [[(0, 0), (1, 0), (1, 1), (0, 1)]]); y_ = y - .035
    b.add('pane', [(x0, y_, z0), (x1, y_, z0), (x1, y_, z1), (x0, y_, z1)], [(0, 1, 2, 3)], [[(0, 0), (1, 0), (1, 1), (0, 1)]]); b.d['pane']['r'][-4:] = [(seed * .6180) % 1] * 4; f = .075
    for q in (x0 + f / 2, x1 - f / 2): P('wred', q, y_ - .03, (z0 + z1) / 2, f, .09, h)
    for q in (z0 + f / 2, z1 - f / 2): P('wred', x, y_ - .03, q, w, .09, f)
    nx = max(2, round(w / .42))
    for k in range(1, nx): P('wred', x0 + w * k / nx, y_ - .02, (z0 + z1) / 2, .05, .06, h - .1)
    P('wred', x, y_ - .02, z0 + h * .62, w - .1, .06, .05); P('wood', x, y_ - .03, z0 - .06, w + .24, .16, .09)
    zz = z1 + .02; W_ = w + .18
    for k, (mat, hh, out) in enumerate((('wochre', .07, .10), ('wblue', .07, .16), ('wred', .08, .23), ('wwhite', .05, .30), ('wood', .09, .38))):
        if near and mat in ('wblue', 'wwhite'): m_ = int(W_ / .13); [P(mat if q % 2 else 'wochre', x - W_ / 2 + (q + .5) * W_ / m_, y_ - out / 2, zz + hh / 2, W_ / m_ * .72, out, hh * .9) for q in range(m_)]; P('wood', x, y_ - out / 2 + .03, zz + hh / 2, W_, out - .05, hh * .6)
        else: P(mat, x, y_ - out / 2, zz + hh / 2, W_, out, hh)
        zz += hh; W_ += .09
    b.add('mud', [(x - W_ / 2 - .05, y_ - .46, zz), (x + W_ / 2 + .05, y_ - .46, zz), (x + W_ / 2 + .05, y_ + .05, zz + .14), (x - W_ / 2 - .05, y_ + .05, zz + .14), (x - W_ / 2 - .05, y_ - .46, zz + .05), (x + W_ / 2 + .05, y_ - .46, zz + .05)], [(4, 5, 2, 3), (0, 1, 5, 4)], [[(0, 0)] * 4] * 2)
def eaves(b, L, D, H, band, inset):
    """the dark red twig band under white dots, a flat mud roof with a stone rim; for a block whose top measures L by D"""
    x0, x1, y0, y1 = inset, L - inset, inset, D - inset; cx, cy, w, d_ = (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0; bx = lambda mat, z, h, o_: b.box(mat, (cx, cy, z), (w + 2 * o_, d_ + 2 * o_, h)); bx('wood', H + .04, .10, .10); m_ = int(w / .42)
    for k in range(m_ + 1): b.box('wood', (x0 + w * k / m_, y0 - .12, H + .12), (.11, .36, .10))
    for k in range(int(d_ / .42) + 1): b.box('wood', (x0 - .12, y0 + d_ * k / int(d_ / .42), H + .12), (.36, .11, .10)); b.box('wood', (x1 + .12, y0 + d_ * k / int(d_ / .42), H + .12), (.36, .11, .10))
    bx('wwhite', H + .20, .06, .14); z = H + .23; bx('penbe', z + band / 2, band, .06); z += band; bx('wood', z + .04, .08, .16); bx('mud', z + .13, .10, .30); bx('slate' if False else 'mud', z + .24, .13, .22); return z + .30
def finial(b, x, y, z, s=1., kind=0):
    if kind == 0: lathe(b, 'gold', (x, y, z), [(.16 * s, 0), (.20 * s, .12 * s), (.12 * s, .22 * s), (.24 * s, .42 * s), (.27 * s, .62 * s), (.14 * s, .80 * s), (.08 * s, .95 * s), (.11 * s, 1.03 * s), (.03 * s, 1.35 * s), (0, 1.5 * s)], 12)
    else: lathe(b, 'copper' if kind == 1 else 'gold', (x, y, z), [(.22 * s, 0), (.24 * s, .05 * s), (.22 * s, .1 * s), (.22 * s, .95 * s), (.26 * s, 1.0 * s), (.26 * s, 1.1 * s), (.05 * s, 1.2 * s), (.04 * s, 1.6 * s), (0, 1.75 * s)], 14); [lathe(b, 'gold', (x, y, z + q * s), [(.235 * s, 0), (.25 * s, .03 * s), (.235 * s, .06 * s)], 14) for q in (.28, .58)]
def block(name, x, y, rz, L, D, z0, H, rows, band=1.0, batter=.055, res=.16, fins=(), near=0, side=None, deep=14., seed=0):
    """rows: (height of sill above z0, window height, [(u, width), ...]) for the front; side the same for the left and right walls"""
    mw = Matrix.Translation((x, y, z0)) @ Matrix.Rotation(rz, 4, 'Z'); ins = batter * H; b = Lane(); k_ = seed * 17
    for i, (ang, ox, oy, l_, rws) in enumerate(((0, 0, 0, L, rows), (-math.pi / 2, 0, D, D, side or []), (math.pi / 2, L, 0, D, side or []), (math.pi, L, D, L, []))):
        wm = Matrix.Translation((ox, oy, 0)) @ Matrix.Rotation(ang, 4, 'Z'); o = lumpwall(f'{name}_w{i}', mw @ wm, l_, H, [], 'limefar', res, batter, .05, seed + i, 0., -deep); me = o.data; n = len(me.vertices); co_ = np.zeros(n * 3, 'f4'); me.vertices.foreach_get('co', co_); co_ = co_.reshape(-1, 3); f = np.clip(co_[:, 2], -3, H) * batter; u = co_[:, 0] / l_; co_[:, 0] = f + u * (l_ - 2 * f); co_[:, 1] += batter * (np.clip(co_[:, 2], -3, H) - (co_[:, 2] + deep)); me.vertices.foreach_set('co', co_.ravel()); me.update(); wb = Lane()
        for zr, hw, us in rws:
            for u_, w_ in us: k_ += 1; tibwindow(wb, u_, 0., w_, hw, 0., near, k_)
            for (mat, dd) in list(wb.d.items()): pass
            wb.make(f'{name}_win{i}_{zr:.0f}', mw @ wm @ Matrix.Translation((0, batter * zr - .05, zr)) @ Matrix.Rotation(-math.atan(batter), 4, 'X')); wb = Lane()
    top = eaves(b, L, D, H, band, ins); [finial(b, u * L, .06 * D + ins if v < .5 else D - ins - .5, top, s_, kd) for u, v, s_, kd in fins]; b.make(name + '_top', mw); return mw, top
even = lambda a, c_, n, w: [(a + (c_ - a) * (k + .5) / n, w) for k in range(n)]; ROT = math.radians(-9)
A_ = block('mid', 7.6, 92., ROT, 15.6, 13., -1.2, 11.2, [(2.0, 1.2, even(2.0, 9.0, 3, .8)), (4.9, 1.5, even(1.4, 9.6, 4, .95) + [(12.9, 1.0)]), (8.0, 2.1, even(1.2, 8.4, 3, 1.45) + [(12.2, 2.9)])], 1.15, .050, .13, [(.05, 0, 1.0, 1), (.32, 0, .8, 0), (.62, 0, .8, 0), (.95, 0, 1.0, 1)], 1, [(4.9, 1.4, even(1.5, 11., 3, .9)), (8.0, 1.9, even(1.5, 11., 3, 1.3))], seed=1)
block('porch', 1.6, 89., ROT, 7.0, 5.5, -2.4, 5.2, [(2.4, 1.1, [(2.0, .8)]), (1.0, 2.0, [(5.2, 1.0)])], .55, .045, .13, [(.5, 0, .5, 0)], 1, seed=2); block('annex', 22.4, 95., ROT, 6.2, 8., 1.5, 5.6, [(2.4, 1.3, even(.8, 5.6, 2, .95))], .8, .045, .15, [], 0, seed=3)
block('link', 24.5, 122., ROT, 12.5, 10., 6.5, 10.5, [(3.0, 1.2, even(1.4, 11., 3, .9)), (6.6, 1.7, even(1.2, 11.2, 3, 1.3))], 1.1, .045, .2, [(.06, 0, .9, 0), (.5, 0, .9, 2), (.94, 0, .9, 0)], 0, [(6.6, 1.5, even(1., 9., 2, 1.1))], seed=4); block('link2', 35.5, 118., ROT, 12., 8., 5., 7.2, [(3.6, 1.3, even(.8, 11.2, 4, .9))], .7, .045, .2, [], 0, seed=5)
B_w = block('fort', 45., 184., math.radians(-14), 25., 16., 24., 15.5, [(4.0, 1.4, even(3., 22., 5, 1.0)), (7.6, 1.9, even(2., 23., 6, 1.35)), (11.4, 2.3, even(1.6, 8., 2, 1.7) + [(12.5, 5.2)] + even(17., 23.4, 2, 1.7))], 1.7, .05, .24, [(.04, 0, 1.5, 1), (.34, 0, 1.3, 0), (.5, 0, 1.6, 2), (.66, 0, 1.3, 0), (.96, 0, 1.5, 1)], 0, [(7.6, 1.8, even(2., 14., 3, 1.3)), (11.4, 2.2, even(2., 14., 3, 1.5))], seed=6)
block('fort2', 66., 190., math.radians(-14), 17., 14., 26., 17.5, [(8., 1.8, even(2., 15., 3, 1.3)), (12.8, 2.3, even(2., 15., 3, 1.7))], 1.7, .05, .24, [(.06, 0, 1.5, 0), (.5, 0, 1.7, 2), (.94, 0, 1.5, 0)], 0, [(12.8, 2.1, even(2., 12., 3, 1.5))], seed=7); block('fortlow', 38., 180., math.radians(-14), 9., 9., 20., 11., [(5.2, 1.4, even(1., 8., 2, 1.)), (8., 1.6, even(1., 8., 2, 1.1))], 1.1, .05, .24, [], 0, seed=8)
# retaining walls of rough stone on the crag
for j, (x0, y0, x1, y1, z1, H_) in enumerate(((7.0, 86.5, 31., 90., 1.3, 7.5), (64., 181., 96., 192., 28., 9.), (18., 112., 40., 110., 7., 7.))):
    c_, h_ = rubble(math.hypot(x1 - x0, y1 - y0), H_, 900 + j, .28, .62, .35, 1.5, .03); d_ = np.array([x1 - x0, y1 - y0, 0.]); d_ /= np.linalg.norm(d_); stones(f'retain{j}', (x0, y0, z1 - H_), d_, (0, 0, 1), (d_[1], -d_[0], 0), c_, h_, 'rubble', 910 + j, .3, .07, .03, 7, 6, .4, .16, .04, .05); b = B(); b.box('mortar', Vector(((x0 + x1) / 2 - d_[1] * .6, (y0 + y1) / 2 + d_[0] * .6, z1 - H_ / 2)), (math.hypot(x1 - x0, y1 - y0), 1., H_), Euler((0, 0, math.atan2(d_[1], d_[0])))); b.make(f'retaincore{j}')
# ---------- the long house beside the terrace ----------
NP, NQ = np.array([3.62, 13.6]), np.array([4.05, 2.2]); dn = NQ - NP; NL = float(np.linalg.norm(dn)); NB = -1.9; NT = 2.05; nm = Matrix.Translation((*NP, 0)) @ Matrix.Rotation(math.atan2(dn[1], dn[0]), 4, 'Z'); WN = [(2.35, .80, 1.35), (5.25, .86, 1.42), (8.35, .86, 1.42)]; holes = [(u - w / 2, u + w / 2, .02, .02 + h) for u, w, h in WN]
lumpwall('near_wall', nm, NL, NT, holes, 'lime', .026 if not QUICK else .07, .0, .050, 21, NB, NB); b = Lane()
for (u, w, h), q in zip(WN, holes):
    x0, x1, z0, z1 = q; [b.add('lime', s_, [(0, 1, 2, 3)], [[(0, 0), (1, 0), (1, .3), (0, .3)]]) for s_ in ([(x0, -.03, z0), (x0, .30, z0), (x0, .30, z1), (x0, -.03, z1)], [(x1, .30, z0), (x1, -.03, z0), (x1, -.03, z1), (x1, .30, z1)], [(x0, -.03, z0), (x1, -.03, z0), (x1, .30, z0), (x0, .30, z0)])]
    # black border painted on the wall, wider at the foot
    for s_ in (-1, 1): xa = x0 if s_ < 0 else x1; b.add('wblack', [(xa, -.052, z0 - .22), (xa + s_ * .30, -.052, z0 - .22), (xa + s_ * .17, -.052, z1 + .02), (xa, -.052, z1 + .02)], [(0, 1, 2, 3) if s_ > 0 else (3, 2, 1, 0)], [[(0, 0)] * 4])
    b.add('wblack', [(x0, -.052, z0 - .22), (x1, -.052, z0 - .22), (x1, -.052, z0), (x0, -.052, z0)], [(0, 1, 2, 3)], [[(0, 0)] * 4]); b.add('pane', [(x0, .20, z0), (x1, .20, z0), (x1, .20, z1), (x0, .20, z1)], [(0, 1, 2, 3)], [[(0, 0), (1, 0), (1, 1), (0, 1)]]); b.d['pane']['r'][-4:] = [.37 * u % 1] * 4; P = lambda mat, xx, yy, zz, sx, sy, sz: b.box(mat, (xx, yy, zz), (sx, sy, sz), None, .002)
    for s_ in (x0 + .045, x1 - .045): P('wred', s_, .12, (z0 + z1) / 2, .09, .12, h)
    for s_ in (z0 + .045, z1 - .045, z0 + h * .64): P('wred', u, .12, s_, w - .1, .11, .085)
    for k in (1, 2): P('wood', x0 + w * k / 3, .13, (z0 + z1) / 2, .045, .07, h - .1)
    P('wochre', u, .06, z0 + h * .64, w - .2, .02, .03); P('wood', u, -.02, z0 - .03, w + .10, .20, .07); zz = z1 - .01; W_ = w + .16
    for mat, hh, out in (('wochre', .050, .09), ('wblue', .060, .14), ('wred', .055, .19), ('wgreen', .060, .25), ('wood', .050, .30), ('wwhite', .055, .36), ('wood', .07, .42)):
        if mat in ('wblue', 'wgreen', 'wwhite'): m_ = int(W_ / .085); [P(mat if k % 2 else 'wochre', u - W_ / 2 + (k + .5) * W_ / m_, -out / 2, zz + hh / 2, W_ / m_ * .66, out, hh * .92) for k in range(m_)]; P('wood', u, -out / 2 + .03, zz + hh / 2, W_, out - .04, hh * .7)
        else: P(mat, u, -out / 2, zz + hh / 2, W_, out, hh)
        zz += hh; W_ += .065
m_ = int(NL / .36)
for k in range(m_ + 1): b.log('wood', (NL * k / m_, .10, NT + .09), (NL * k / m_, -.34 - .02 * rnd.random(), NT + .09), .050, 9, 'wood', .01)
board(b, 'wood', (0, -.06, NT + .015), (NL, -.06, NT + .015), .16, .05); board(b, 'wood', (0, -.17, NT + .165), (NL, -.17, NT + .165), .36, .045); b.make('near_trim', nm)
# twig band, then flat stones and mud along the edge of the roof
X, Z = np.meshgrid(np.linspace(0, NL, 900), np.linspace(NT + .18, NT + .74, 50), indexing='ij'); pv = np.stack([X, -.06 - .022 * vn(X * 26, Z * 60, 3) - .016 * vn(X * 60, Z * 120, 4) - .02 * fbm(X * 1.1, Z * 1.5, 2, 3), Z], -1); pw = (np.array(nm)[:3, :3] @ pv.reshape(-1, 3).T).T + np.array(nm)[:3, 3]; pw = pw.reshape(*X.shape, 3); grid('near_penbe', pw[..., 0], pw[..., 1], pw[..., 2], M['penbe'])
c_, h_ = [], []; x = 0.; r = np.random.default_rng(6)
while x < NL: w = r.uniform(.30, .75); c_.append((x + w / 2, .16 + r.normal(0, .02))); h_.append((w / 2 - .008, .42 + r.uniform(-.03, .05))); x += w
D3 = np.array([*dn / NL, 0.]); IN = np.array([-D3[1], D3[0], 0.]); O3 = np.array([*NP, NT + .80]); stones('near_slabs', O3, D3, IN, (0, 0, 1), np.array(c_), np.array(h_), 'slate', 61, .055, .008, .010, 18, 14, .5, .10, .006, .015)
X, V = np.meshgrid(np.linspace(-.1, NL + .1, 400), np.linspace(-.10, 5., 120), indexing='ij'); P = O3 + X[..., None] * D3 + V[..., None] * IN; grid('near_roof', P[..., 0], P[..., 1], NT + .80 + .13 * sm(-.10, .06, V) + .035 * fbm(X * 1.5, V * 1.5, 3, 4) + .02 * V, M['mud']); b = Lane(); b.box('limefar', (NL / 2, 2.95, (NB + NT) / 2 + .35), (NL - .12, 5.0, NT - NB + .7)); b.make('near_body', nm)
b = Lane(); finial(b, 0, 0, 0, .36, 2); b.make('near_finial', Matrix.Translation(Vector(O3 + D3 * .5 + IN * .45 + np.array([0, 0, .1]))))
