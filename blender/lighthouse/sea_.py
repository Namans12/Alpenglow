# ---------- how the swell comes in: worked out once here, moved by the page ----------
# A wave crest is a line of equal travel time. Shallow water slows it, so it bends round the rocks and steepens towards them.
import json
SX0, SY0, SD, NX, NY = 0., 20., .3125, 256, 320; DIR = np.array([-.80, -.60]); C0 = 5.2
bpy.context.view_layer.update(); dg_ = bpy.context.evaluated_depsgraph_get(); hide = [o for o in C.objects if o.name.startswith(('turf', 'far', 'heather', 'thrift', 'tower', 'cottage', 'yard', 'store'))]; [o.hide_set(True) for o in hide]; bpy.context.view_layer.update(); dg_ = bpy.context.evaluated_depsgraph_get()
xs, ys = SX0 + (np.arange(NX) + .5) * SD, SY0 + (np.arange(NY) + .5) * SD; GX, GY = np.meshgrid(xs, ys); Zb = np.full(GX.shape, -9.); dn = Vector((0, 0, -1))
for i, (x, y) in enumerate(zip(GX.ravel(), GY.ravel())):
    hit, loc, *_ = S.ray_cast(dg_, (x, y, 30.), dn, distance=45.)
    if hit: Zb.flat[i] = loc[2]
[o.hide_set(False) for o in hide]
def soft(a, n):
    for _ in range(n): p = np.pad(a, 1, mode='edge'); a = (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:] + 4 * a) / 8
    return a
rock = soft(Zb, 1) > 0
def edt(m):  # distance to the nearest True
    f = np.where(m, 0., 1e6)
    for n in (NX, NY): i = np.arange(n); D2 = (i[:, None] - i[None]) ** 2.; f = np.stack([(row[None] + D2).min(1) for row in f]).T
    return np.sqrt(f) * SD
dist = edt(rock) - edt(~rock); hw = np.clip(-soft(Zb, 12), .25, 9.); cw = np.clip(C0 * np.sqrt(hw / 7.), 1.5, C0); plane = (GX * DIR[0] + GY * DIR[1]) / C0; tau = np.where(rock, 1e4, 1e4); tau[:, -1] = plane[:, -1]; tau[-1] = plane[-1]; cost = np.where(rock, 1e3, SD / cw)
for it in range(1400):
    p = np.pad(tau, 1, constant_values=1e4); a = np.minimum(p[1:-1, :-2], p[1:-1, 2:]); b_ = np.minimum(p[:-2, 1:-1], p[2:, 1:-1]); d = np.abs(a - b_); new_ = np.where(d >= cost, np.minimum(a, b_) + cost, (a + b_ + np.sqrt(np.maximum(2 * cost ** 2 - d * d, 0))) / 2); new_ = np.where(rock, 1e4, np.minimum(tau, new_))
    if np.abs(new_ - tau).max() < 1e-5: break
    tau = new_
ok = tau < 900; diff = np.where(ok, tau - plane, 0.); w = ok.astype(float); cnt = w.copy(); val = diff.copy()
for _ in range(60):  # carry it a little way up the rocks
    if (cnt > 0).all(): break
    ps, pw = np.pad(val * cnt, 1), np.pad(cnt, 1); s_ = ps[:-2, 1:-1] + ps[2:, 1:-1] + ps[1:-1, :-2] + ps[1:-1, 2:]; c_ = pw[:-2, 1:-1] + pw[2:, 1:-1] + pw[1:-1, :-2] + pw[1:-1, 2:]; g_ = (cnt == 0) & (c_ > 0); val = np.where(g_, s_ / np.maximum(c_, 1e-9), val); cnt = np.where(g_, 1., cnt)
diff = soft(val, 24); E = np.zeros(GX.shape)
for a in np.radians((-38, -19, 0, 19, 38)):  # open water in front of it, or shelter
    ux, uy = -DIR[0] * math.cos(a) + DIR[1] * math.sin(a), -DIR[1] * math.cos(a) - DIR[0] * math.sin(a); free = np.ones(GX.shape)
    for s in np.arange(1.2, 34, .6): i, j = np.round((GY + uy * s - SY0) / SD - .5).astype(int), np.round((GX + ux * s - SX0) / SD - .5).astype(int); in_ = (i >= 0) & (i < NY) & (j >= 0) & (j < NX); hit = np.zeros(GX.shape, bool); hit[in_] = Zb[i[in_], j[in_]] > .5; free = np.where(hit, 0, free)
    E += free / 5
E = soft(np.clip(.18 + .95 * E, 0, 1), 8); far_ = np.minimum.reduce([(GX[0, -1] - GX) / 9., (GY[-1, 0] - GY) / 9., np.ones(GX.shape)]).clip(0, 1); diff *= far_
np.stack([diff, dist, E, np.clip(Zb, -9, 9)], -1).astype('<f2').tofile(f'{OUT}/sea.bin'); print('sea', it, 'delay', round(float(diff.min()), 2), round(float(diff.max()), 2), 'rock', round(float(rock.mean()), 3))
gy, gx = np.gradient(soft(dist, 4)); nl = np.hypot(gx, gy) + 1e-6; face = (gx / nl * -DIR[0] + gy / nl * -DIR[1]); cand = np.argwhere((np.abs(dist) < .5) & (E > .42) & (face > .15)); r2 = np.random.default_rng(5); r2.shuffle(cand); pts = []
for i, j in cand:
    if all((GX[i, j] - q[0]) ** 2 + (GY[i, j] - q[1]) ** 2 > 1.5 ** 2 for q in pts): pts.append((float(GX[i, j]), float(GY[i, j]), float(diff[i, j]), float(E[i, j] * (.45 + .55 * face[i, j])), float(gx[i, j] / nl[i, j]), float(gy[i, j] / nl[i, j])))
pts = [[round(v, 3) for v in q] for q in pts][:170]; u_ = [.5 + q[0] / q[1] / TH for q in pts]; pts = [q for q, u in zip(pts, u_) if .3 < u < 1.02]
json.dump(dict(box=[SX0, SY0, NX * SD, NY * SD], size=[NX, NY], dir=DIR.tolist(), speed=C0, strikes=pts, lamp=[round(v, 2) for v in BEACON]), open(f'{OUT}/sea.json', 'w')); print('strikes', len(pts), 'lamp', [round(v, 2) for v in BEACON])
