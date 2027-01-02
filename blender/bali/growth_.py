# ---------- grass on the bunds, rice in the fields, palms and jungle around them ----------
RICE = [tuft(f'rice{i}', 171 + i, 70, h) for i, h in enumerate((.52, .60, .46))]; GRASS = [tuft(f'grass{i}', 181 + i, 80, h) for i, h in enumerate((.34, .48, .26, .70))]
for o in RICE: o.data.materials[0] = M['rice']
for o in GRASS: o.data.materials[0] = M['grass']
def shoot(name, seed, n):
    """a seedling: a few upright blades, planted a hand apart in the mud"""
    o = tuft(name, seed, n, .30); o.data.materials[0] = M['rice']; return o
SHOOT = [shoot(f'shoot{i}', 191 + i, 9 + 2 * i) for i in range(3)]
seen_ = lambda P, pad=6.: (np.abs(P[:, 0]) < P[:, 1] * TH / 2 + pad) & (P[:, 1] > 3)
PI = np.array(PM.inverted()); inpav = lambda P, m=.3: (lambda q: (q[:, 0] > -12) & (q[:, 0] < 1.05 + m) & (q[:, 1] > -1.2 - m) & (q[:, 1] < 5.8 + m))(P[:, :2] @ PI[:2, :2].T + PI[:2, 3])
PATH = smooth_path([(1.7, 3.2, 0), (1.35, 5.2, 0), (.55, 6.9, 0), (-.35, 8.05, 0)], .2)[:, :2]; onpath = lambda P, w=.5: np.min(np.hypot(P[:, None, 0] - PATH[None, ::2, 0], P[:, None, 1] - PATH[None, ::2, 1]), 1) < w
def fan(n, r0, r1, bias=.5):
    """points spread over the view, as thick on the screen near as far"""
    r = r0 * (r1 / r0) ** (rng.random(n) ** bias); a = np.radians(rng.uniform(-36, 36, n)); return np.stack([np.sin(a) * r, np.cos(a) * r], 1)
def on(P): z, bed, face, damp, k, farm = land(P[:, 0], P[:, 1]); return np.column_stack([P, z]), bed, face, damp, k, farm
def thin(P, gap):
    keep = []; cell = {}
    for i, (x, y) in enumerate(P[:, :2]):
        c = (int(x // gap), int(y // gap)); near = [j for a in (-1, 0, 1) for b_ in (-1, 0, 1) for j in cell.get((c[0] + a, c[1] + b_), ())]
        if all((P[j, 0] - x) ** 2 + (P[j, 1] - y) ** 2 > gap * gap for j in near): keep.append(i); cell.setdefault(c, []).append(i)
    return np.array(keep, int)
q_ = .35 if QUICK else 1.
# turf: short on the trodden crests, long and hanging on the faces
P, bed, face, damp, k, farm = on(fan(int(190000 * q_), 4.2, 120, .8)); r = np.hypot(P[:, 0], P[:, 1]); ok = (bed < .05) & (damp < .6) & ~inpav(P, .05) & ~onpath(P, .42) & (farm + (shelf(P[:, 0], P[:, 1]) > -.1) > 0) & (rng.random(len(P)) < np.clip(1.15 - .55 * face, .3, 1)); P, r = P[ok], r[ok]; scatter('turf', P - [0, 0, .02], np.clip(.36 + r / 95, .36, 1.2) * rng.uniform(.6, 1.35, len(P)), GRASS[:3], tilt=.22); print('turf', len(P))
P, bed, face, damp, k, farm = on(fan(int(26000 * q_), 4.5, 60, .8)); r = np.hypot(P[:, 0], P[:, 1]); e = shelf(P[:, 0], P[:, 1]); ok = (bed < .02) & ~inpav(P, .15) & ~onpath(P, .6) & (fbm(P[:, 0] / 1.6, P[:, 1] / 1.6, 3) > .12) & ((e > .0) & (e < 2.6) | (face > .3)); P = P[ok]; scatter('long', P - [0, 0, .03], rng.uniform(.55, 1.2, len(P)), [GRASS[3], TUFT[0]], tilt=.18); print('long', len(P))
# rice: full fields, and seedlings in rows where the water still shows
def rows(gap, x0, x1, y0, y1, ang): u, v = np.meshgrid(np.arange(-90, 90, gap), np.arange(-90, 90, gap * 1.15), indexing='ij'); u, v = u.ravel() + rng.normal(0, gap * .10, u.size), v.ravel() + rng.normal(0, gap * .10, u.size); c, s = math.cos(ang), math.sin(ang); P = np.stack([c * u - s * v, s * u + c * v + 45], 1); return P[(P[:, 0] > x0) & (P[:, 0] < x1) & (P[:, 1] > y0) & (P[:, 1] < y1) & seen_(P)]
Q = [];
for lv in GREEN:
    P, bed, face, damp, k, farm = on(rows(.24 if not QUICK else .4, -60, 70, 5, 100, .3 + lv)); r = np.hypot(P[:, 0], P[:, 1]); ok = (k == lv) & (bed > .6) & (farm > .9) & (rng.random(len(P)) < np.clip(34 / r, .12, 1)); Q.append(np.column_stack([P[ok], np.clip(r[ok] / 34, 1, 2.4) ** .8]))
Q = np.concatenate(Q); scatter('ricefull', Q[:, :3], Q[:, 3] * rng.uniform(.8, 1.15, len(Q)), RICE, tilt=.10); print('rice', len(Q))
Q = []
for lv, frac in ((0, .55), (-2, .7), (1, .6), (-4, .9)):
    P, bed, face, damp, k, farm = on(rows(.30, -40, 50, 5, 75, .55 + lv)); ok = (k == lv) & (bed > .8) & (farm > .9) & (fbm(P[:, 0] / 9., P[:, 1] / 9., 6, 2) > .05 - frac * .25) & (rng.random(len(P)) < .9); Q.append(P[ok])
Q = np.concatenate(Q); r = np.hypot(Q[:, 0], Q[:, 1]); k = rng.random(len(Q)) < np.clip(26 / r, .2, 1); Q = Q[k]; scatter('seedlings', Q, rng.uniform(.6, 1.1, len(Q)) * np.clip(r[k] / 26, 1, 1.7), SHOOT, tilt=.12); print('seedlings', len(Q))
# trees that stand by themselves, and the wall of jungle where the fields end
def stand(P, sink=.15): return np.column_stack([P, land(P[:, 0], P[:, 1])[0] - sink])
SOLO = np.array([(-6.2, 47., 1.0, 0), (-3.9, 50.5, .92, 1), (-8.7, 41., .86, 4), (-12.5, 52., 1.05, 2), (-15., 45., .95, 5), (16.5, 52., .80, 2), (24., 60., .84, 0), (31., 47., .78, 4), (9.3, 75., .9, 5), (34.5, 63., .9, 1), (27.5, 75., .9, 3), (27.5, 36.5, .62, 4)])
for x, y, s, i in SOLO: put(PALMS[int(i)], (x, y, float(land(np.array([x]), np.array([y]))[0][0]) - .2), rng.uniform(0, 6.28), s)
def grove(name, objs, n, r0, r1, gap, s0, s1, ok, sink=.2, tilt=.05):
    r = np.sqrt(rng.uniform(r0 ** 2, r1 ** 2, int(n * q_) if r1 > 400 else n)); a = np.radians(rng.uniform(-37, 37, len(r))); P = np.stack([np.sin(a) * r, np.cos(a) * r], 1); P = P[ok(P)]; P = P[thin(P, gap)]; z = np.where(np.hypot(P[:, 0], P[:, 1]) < 128, land(P[:, 0], P[:, 1])[0], wild(P[:, 0], P[:, 1])); scatter(name, np.column_stack([P, z - sink]), rng.uniform(s0, s1, len(P)), objs, tilt=tilt); print(name, len(P))
notfarm = lambda P: (land(P[:, 0], P[:, 1])[5] < .05) & (shelf(P[:, 0], P[:, 1]) < -1) | (np.hypot(P[:, 0], P[:, 1]) > 128); edgeof = lambda P: notfarm(P) & (Uz(P[:, 0], P[:, 1]) < 9)
left = lambda P: edgeof(P) & (P[:, 0] < -6); low = lambda P: edgeof(P) & (P[:, 0] > -6)
grove('jpalms', PALMS, 900, 60, 330, 6.5, .75, 1.15, lambda P: notfarm(P) & (fbm(P[:, 0] / 40, P[:, 1] / 40, 4, 2) > -.25)); grove('jbroad', BROAD, 5200, 60, 420, 5.2, .75, 1.35, notfarm); grove('jbanana', BANANA, 700, 55, 170, 3., .9, 1.4, notfarm); grove('jbush', BUSH, 5200, 55, 200, 2.0, 1., 2.2, notfarm); grove('mbroad', BROAD, 15000, 400, 1500, 11., 1.1, 1.9, lambda P: P[:, 1] > 0, .5); grove('mpalms', PALMS, 2600, 330, 1300, 16., 1., 1.3, lambda P: fbm(P[:, 0] / 130, P[:, 1] / 130, 4, 2) > -.1)
# the garden behind the pavilion
gard = lambda P: (shelf(P[:, 0], P[:, 1]) > 1.2) & ~inpav(P, 1.0)
for name, objs, n, gap, s0, s1, box in (('gbanana', BANANA, 60, 1.6, .75, 1.15, (-16, -3, 12.5, 19)), ('gbush', BUSH, 260, 1.0, .35, .8, (-18, -2.5, 12.4, 19)), ('gsap', YOUNG, 14, 3., .7, 1., (-18, -6, 14, 20))):
    P = np.stack([rng.uniform(box[0], box[1], n), rng.uniform(box[2], box[3], n)], 1); P = P[gard(P)]; P = P[thin(P, gap)]; scatter(name, stand(P), rng.uniform(s0, s1, len(P)), objs, tilt=.06); print(name, len(P))
put(PALMS[2], (-7.6, 15.5, GZ - .2), 2.2, .95); put(PALMS[0], (-12.5, 17.5, GZ - .2), .3, 1.); put(BANANA[2], (-5.4, 17.2, float(land(np.array([-5.4]), np.array([17.2]))[0][0]) - .1), 2.6, .95)
