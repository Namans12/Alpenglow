# ---------- the channel, its banks, and everything growing on them ----------
_y = np.arange(-60, 1700, 1.); _sm = lambda a, k=25: np.convolve(np.pad(a, k, mode='edge'), np.hanning(2 * k + 1) / np.hanning(2 * k + 1).sum(), 'valid')
_R = _sm(np.interp(_y, [-60, 0, 40, 70, 110, 160, 230, 320, 430, 600, 800, 930, 1010, 1100], [25, 23.5, 22.5, 23.5, 23, 18, 7, -10, -36, -82, -142, -195, -330, -700])); _L = _sm(np.interp(_y, [-60, 0, 30, 60, 100, 150, 220, 320, 450, 650, 800, 880, 960], [-22, -19.5, -20, -24, -31, -41, -56, -80, -116, -176, -232, -300, -620]))
def edge(side, y): y = np.asarray(y, float); k = .55 * vn(y / 3.1, side * 7.3, 2) + 1.3 * vn(y / 13., side * 3.1, 4); return np.interp(y, _y, _R if side > 0 else _L) + side * k
def landz(e, y): e, y = np.asarray(e, float), np.asarray(y, float); return -1.5 + 2.15 * sm(-.9, .45, e) + .25 * sm(.4, 5., e) + .10 * fbm(e / 3.3, y / 3.3, 2) * sm(0, 2, e) + .05 * vn(e * 1.9, y * 1.9, 5) * sm(-.2, 1, e)
_e = np.r_[np.linspace(-2.2, -1, 4), np.arange(-.9, 1.6, .16), np.arange(1.7, 9, .55), np.geomspace(9.5, 420, 24)]
for side in (-1, 1):
    ys = np.r_[np.arange(-40, 140, .45), np.arange(140, 420, 1.3), np.arange(420, 1060 if side > 0 else 930, 4.)]; E, Y = np.meshgrid(_e, ys, indexing='ij'); grid(f'ground_{side}', edge(side, Y) + side * E, Y, landz(E, Y), M['ground'])
X, Y = np.meshgrid(np.linspace(-420, 60, 70), np.r_[np.linspace(-12, 60, 50), np.geomspace(64, 1300, 50)], indexing='ij'); m, t, p = new('bed'); p.inputs['Base Color'].default_value = (.055, .060, .030, 1); p.inputs['Roughness'].default_value = .95; M['bed'] = m; grid('bed', X, Y, -2.3 + .2 * fbm(X / 6, Y / 6, 1), m)
# homes: side, distance along the channel, metres in from the water, colour, shutters, width, lit porch
HOMES = [(1, 76., 7.6, 'limewash', 'shutblue', 11.5), (1, 117., 7.5, 'pinkwash', 'shutgreen', 9.5), (1, 168., 8., 'butter', 'shutbrown', 10.), (1, 262., 9., 'limewash', 'shutgreen', 11.), (-1, 64., 7.2, 'mint', 'shutbrown', 9.5), (-1, 150., 8., 'limewash', 'shutblue', 10.), (-1, 236., 8., 'butter', 'shutgreen', 11.), (1, 395., 9., 'limewash', 'shutblue', 11.)]
HP = [(edge(s_, y) + s_ * e, y, s_) for s_, y, e, *_ in HOMES]
def clear(P, tall):
    """how much each plant may keep: 0 where it would stand on a house or hide one from the boat"""
    k = np.ones(len(P)); a = np.arctan2(P[:, 0], P[:, 1]); d = np.hypot(P[:, 0], P[:, 1])
    for (x, y, s_), h in zip(HP, HOMES):
        k[np.hypot(P[:, 0] - x - s_ * 1.5, P[:, 1] - y - 1.) < h[5] * .5 + 2.2] = 0; dh = math.hypot(x, y); wide = h[5] * .44 / dh; near = (np.abs(a - math.atan2(x, y)) < wide) & (d < dh) & (d > dh - 48); k[near] *= tall
    return k
def sow(n, side, y0, y1, e0, e1, power=1., bias=1.):
    """points on a bank, thicker towards the water and nearer the boat"""
    y = y0 + (y1 - y0) * rng.random(n) ** bias; e = e0 + (e1 - e0) * rng.random(n) ** power; return np.stack([edge(side, y) + side * e, y, landz(e, y)], 1), e
seen_ = lambda P, pad=14.: (np.abs(P[:, 0]) < P[:, 1] * TH / 2 + pad) & (P[:, 1] > 8)
def thin(P, gap):
    """drop whatever stands closer than `gap` to one already there"""
    keep = []; cell = {}
    for i, (x, y) in enumerate(P[:, :2]):
        c = (int(x // gap), int(y // gap)); near = [j for a in (-1, 0, 1) for b_ in (-1, 0, 1) for j in cell.get((c[0] + a, c[1] + b_), ())]
        if all((P[j, 0] - x) ** 2 + (P[j, 1] - y) ** 2 > gap * gap for j in near): keep.append(i); cell.setdefault(c, []).append(i)
    return np.array(keep, int)
PP, PR, PS = [], [], []
for side in (-1, 1):
    wat = math.pi if side > 0 else 0.
    for n, y0, y1, e0, e1, gap, tall in ((80, 16, 150, .5, 4.2, 4.6, .22), (300, 16, 260, 4., 34, 5.2, .5), (900, 240, 1040 if side > 0 else 910, .5, 40, 4.6, .8)):
        P, e = sow(n, side, y0, y1, e0, e1, 1.15); k = seen_(P) & (rng.random(n) < clear(P, tall)); P, e = P[k], e[k]; i = thin(P, gap); P, e = P[i], e[i]; PP.append(P - [0, 0, .1]); PR.append(np.where(e < 7, wat + rng.normal(0, .75, len(P)), rng.uniform(0, 6.28, len(P)))); PS.append(rng.uniform(.72, 1.08, len(P)) * np.where(e < 7, .92, 1.06))
        if side < 0: PS[-1] = np.minimum(PS[-1], P[:, 1] * .205 / 15.5); q = PS[-1] > .5; PP[-1], PR[-1], PS[-1] = PP[-1][q], PR[-1][q], PS[-1][q]  # the clock needs open sky
P, R_, Z_ = np.concatenate(PP), np.concatenate(PR), np.concatenate(PS); scatter('palms', P, Z_, PALMS, rot=R_, tilt=.035); print('palms', len(P))
for name, objs, n, y0, y1, e0, e1, pw, gap, tall, s0, s1, sink in (('saplings', YOUNG, 260, 16, 420, .8, 16, 1., 2.6, .12, .7, 1.15, .05), ('bananas', BANANA, 300, 16, 330, 1., 13, 1., 1.9, .10, .75, 1.2, .05), ('broads', BROAD, 640, 26, 430, 3.5, 40, 1., 4.9, .0, .5, 1.08, .2), ('shoretrees', BROAD, 150, 30, 330, 1.2, 6., 1., 4.2, .0, .30, .62, .15), ('broads_far', BROAD, 620, 330, 1040, 2., 60, 1., 5.6, .0, .7, 1.2, .3), ('bushes', BUSH, 2900, 14, 300, .25, 20, 1.5, .95, .07, .5, 1.15, .12), ('bushes_far', BUSH, 1500, 280, 1040, .2, 14, 1.4, 1.5, .3, .9, 1.8, .2), ('tufts', TUFT, 9000, 14, 190, -.28, 3.6, 1.9, .0, .6, .6, 1.25, .03), ('tufts_far', TUFT, 2600, 170, 520, -.25, 1.6, 1.4, .0, .7, 1., 2., .03), ('tufts_end', TUFT, 5200, 480, 1040, -.25, 7., 1., .0, .8, 2., 3.6, .05)):
    Q = []
    for side in (-1, 1):
        P, e = sow(n if not QUICK else n // 2, side, y0, min(y1, 1040 if side > 0 else 905), e0, e1, pw, 1.25); k = seen_(P, 8.) & (rng.random(len(P)) < clear(P, tall)); P = P[k]; Q.append(P[thin(P, gap)] if gap else P)
    P = np.concatenate(Q); P[:, 2] -= sink; scatter(name, P, rng.uniform(s0, s1, len(P)), objs, tilt=.07); print(name, len(P))
# water hyacinth: rafts that drift in and lodge along the edge
Q = []
for side in (-1, 1):
    y = 16 + 330 * rng.random(26000) ** 1.5; lie = np.clip(fbm(y / 21., side * 5., 3) * 1.7 + .18, 0, 1.7); e = -.10 - 3.6 * lie * rng.random(len(y)) ** 1.25; k = (lie > .08) & (fbm(y / 1.9, e / 1.3, 6) > -.28); P = np.stack([edge(side, y) + side * e, y, rng.normal(.0, .015, len(y))], 1)[k]; Q.append(P[seen_(P, 3.)])
P = np.concatenate(Q); P = P[thin(P, .20)]; fl = (fbm(P[:, 0] / 1.7, P[:, 1] / 1.7, 2) > .25) & (rng.random(len(P)) < .34); scatter('rafts', P[~fl], rng.uniform(.8, 1.5, (~fl).sum()), HYA[:3], tilt=.10); scatter('raftflowers', P[fl], rng.uniform(.8, 1.3, fl.sum()), HYA[3:], tilt=.10)
P = np.concatenate([np.stack([rng.normal(x, s, n), rng.normal(y, s * .6, n), rng.normal(0, .012, n)], 1) for x, y, s, n in ((14.6, 33., .55, 60), (6.1, 41., .35, 26), (17.9, 52., .8, 90), (-3.5, 66., .5, 40), (2.2, 95., .9, 80), (-16., 84., .9, 70), (13., 24.5, .28, 16))]); P = P[thin(P, .17)]; scatter('adrift', P, rng.uniform(.7, 1.3, len(P)), HYA[:3], tilt=.12); print('hyacinth', len(P))
