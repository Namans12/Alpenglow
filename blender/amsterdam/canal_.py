# ---------- quay walls, far pavements, the bridge ----------
vs_ = np.concatenate([np.arange(8., 128., 2.), np.arange(128., 345., 3.)])
def band(name, u0, u1, z, mat, n=6, uvs=None, v0=8.):
    """a strip of ground along the canal"""
    vv = vs_[vs_ >= v0]; U, V_ = np.meshgrid(np.linspace(u0, u1, n), vv, indexing='ij'); a = np.array([slant(v) for v in vv])[None]; X = U * np.cos(a) + bend(V_); Y = V_ + U * np.sin(a); return grid(name, X, Y, z + .012 * vn(U * .6, V_ * .5, 2), M[mat], dict(pool=np.clip(.45 + .5 * fbm(U * .5, V_ * .35, 3, 3), .02, .9)))
for s_, u0, uf in ((-1, UL, FL), (1, UR, FR)):
    b = Lane(); cu = lambda o: u0 + s_ * o
    for v, w in zip(vs_, vs_[1:]):
        A0, A1 = spot(u0, v), spot(u0, w); p = A0.translation; q = A1.translation; L = (q - p).length; k = float(v); b.add('bquay', [(p.x, p.y, -1.5), (q.x, q.y, -1.5), (q.x, q.y, Q - .16), (p.x, p.y, Q - .16)], [(0, 1, 2, 3)], [[(k, -1.5), (k + L, -1.5), (k + L, Q - .16), (k, Q - .16)]])
    v = 8.
    while v < 200: L = rnd.uniform(1.0, 1.5); Mx = spot(u0 + s_ * .20, v + L / 2, Q - .07); o = Mx.translation; b.box('blue', o, (.52, L - .012, .20 + rnd.uniform(-.006, .006)), Mx.to_euler(), .004); v += L
    b.make(f'quaywall{s_}'); band(f'quayside{s_}', u0 + s_ * .44, uf + s_ * .5, Q, 'paving_far', 14)
    b = Lane()                                                                  # the iron rail on its posts
    for v in np.arange(9., 62. if s_ < 0 else 62., 2.1):
        o = spot(u0 + s_ * .30, v).translation; lathe(b, 'ironblack', (o.x, o.y, Q + .02), [(.065, 0), (.065, .10), (.045, .14), (.040, .70), (.055, .74), (.055, .86), (.065, .88), (.05, .96), (0, 1.0)], 8)
        for z in (.48, .84): b.log('ironblack', (o.x, o.y, Q + z), (o.x, o.y + 2.1, Q + z), .022, 6, 'ironblack', 0)
    for v in np.arange(74., 190., 2.1):
        o, o2 = spot(u0 + s_ * .30, v).translation, spot(u0 + s_ * .30, v + 2.1).translation; b.box('ironblack', (o.x, o.y, Q + .46), (.08, .08, .92)); [board(b, 'ironblack', (o.x, o.y, Q + z), (o2.x, o2.y, Q + z), .045, .045) for z in (.48, .84)]
    b.make(f'rail{s_}')
X, Y = np.meshgrid(np.linspace(-120, 80, 20), np.linspace(-5, 420, 30), indexing='ij'); m, t, p = new('ground'); p.inputs['Base Color'].default_value = (.030, .032, .020, 1); grid('bed', X, Y, -2.4 + 0 * X, m)
# the bridge: three brick arches
BV, BW_ = 62., 8.6; UC = (UL + UR) / 2; HALF = (UR - UL) / 2; deck = lambda u: Q + 1.85 * np.clip(1 - ((np.asarray(u, float) - UC) / (HALF + .6)) ** 2, 0, 1) ** 1.1
ARCH = [(UC - 9.25, 3.75, 1.45), (UC, 4.25, 2.05), (UC + 9.25, 3.75, 1.45)]; SPR = .28                       # middle, half width, rise of each arch above its springing
def under(u):
    for c, h, r_ in ARCH:
        if abs(u - c) < h: R = (h * h + r_ * r_) / (2 * r_); return SPR + r_ - R + math.sqrt(R * R - (u - c) ** 2)
    return -1.5
us = np.unique(np.round(np.concatenate([np.linspace(UL - .2, UR + .2, 150)] + [[c - h - .001, c - h + .001, c + h - .001, c + h + .001] for c, h, _ in ARCH]), 4)); b = Lane()
for y, s_ in ((BV, 1), (BV + BW_, -1)):
    for a, c_ in zip(us, us[1:]):
        za, zc = under(a), under(c_); ta, tc = float(deck(a)) - .05, float(deck(c_)) - .05; b.add('bbridge', [(a, y, za), (c_, y, zc), (c_, y, tc), (a, y, ta)], [(0, 1, 2, 3)], [[(a, za), (c_, zc), (c_, tc), (a, ta)]])
for a, c_ in zip(us, us[1:]):
    za, zc = under(a), under(c_)
    b.add('bbridge', [(a, BV, za), (a, BV + BW_, za), (c_, BV + BW_, zc), (c_, BV, zc)], [(0, 1, 2, 3)], [[(0, a), (BW_, a), (BW_, c_), (0, c_)]]) if min(za, zc) > -1.4 else None; b.add('paving_far', [(a, BV, float(deck(a))), (c_, BV, float(deck(c_))), (c_, BV + BW_, float(deck(c_))), (a, BV + BW_, float(deck(a)))], [(0, 1, 2, 3)], [[(0, 0)] * 4])
for c, h, r_ in ARCH:                                                           # piers, a ring of headers, keystones
    for e in (c - h, c + h): b.add('bbridge', [(e, BV, -1.5), (e, BV + BW_, -1.5), (e, BV + BW_, SPR), (e, BV, SPR)], [(0, 1, 2, 3)], [[(0, -1.5), (BW_, -1.5), (BW_, SPR), (0, SPR)]])
    n = int(2 * h / .30); R = (h * h + r_ * r_) / (2 * r_); a0 = math.asin(h / R)
    for k in range(n): a = -a0 + 2 * a0 * (k + .5) / n; b.box('sandst' if k in (0, n - 1) or abs(k - (n - 1) / 2) < .8 else 'bquay', (c + (R + .17) * math.sin(a), BV - .03, SPR + r_ - R + (R + .17) * math.cos(a)), (2 * a0 * R / n - .02, .12, .36 if k not in (0, n - 1) else .42), Euler((0, a, 0)))
    b.box('sandst', (c, BV - .07, SPR + r_ + .22), (.42, .20, .56))
for x in (UC - 4.9, UC + 4.9): lathe(b, 'bbridge', (x, BV + .1, -1.5), [(.62, 0), (.62, 2.25), (.48, 2.5), (.10, 2.75)], 12); b.box('sandst', (x, BV - .05, .90), (1.3, .3, .14))
for y in (BV, BV + BW_):
    for a, c_ in zip(np.linspace(UL - .2, UR + .2, 25), np.linspace(UL - .2, UR + .2, 25)[1:]):
        za, zc = float(deck(a)), float(deck(c_)); board(b, 'sandst', (a, y, za - .02), (c_ + .01, y, zc - .02), .36, .17); [board(b, 'ironblack', (a, y, za + z), (c_, y, zc + z), .05, .05) for z in (.50, .96)]; lathe(b, 'ironblack', (a, y, za + .05), [(.075, 0), (.075, .12), (.05, .18), (.045, .86), (.07, .90), (.07, 1.02), (.04, 1.08), (.06, 1.14), (0, 1.2)], 8); board(b, 'ironblack', ((a + c_) / 2, y, (za + zc) / 2 + .05), ((a + c_) / 2, y, (za + zc) / 2 + .96), .03, .03)
# the strings of bulbs that outline the arches
for c, h, r_ in ARCH:
    R = (h * h + r_ * r_) / (2 * r_); a0 = math.asin(h / R) * .985; n = int(2 * a0 * (R + .1) / .42)
    for k in range(n + 1): a = -a0 + 2 * a0 * k / n; lathe(b, 'bulb', (c + (R + .02) * math.sin(a), BV - .12, SPR + r_ - R + (R + .02) * math.cos(a) - .05), [(0, 0), (.040, .025), (.040, .065), (0, .09)], 6)
    lamp(f'lampArch{c:.0f}', (c, BV - .45, SPR + r_ * .55), 26, (1., .60, .26), .5).visible_glossy = False
b.make('bridge')
