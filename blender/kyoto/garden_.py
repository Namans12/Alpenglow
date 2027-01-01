# ---------- rocks, lantern, bridge, basin, clipped azaleas, moss ----------
RK = libs('rock_moss_set_01', 'rock0') + libs('rock_moss_set_02', 'rock'); recolour(RK, .5, .6, .58, (.94, .96, .92)); mossify(RK, .42); RK = [(o, max(o.dimensions)) for o in RK]
for o, _ in RK: o['z0'] = min(v[2] for v in o.bound_box)
def rock(i, x, y, size, rz, sink=.25, z=None, tall=1.):
    o, d_ = RK[i % len(RK)]; s = size / d_; q = put(o, (x, y, (float(gz(x, y)) if z is None else z) - o['z0'] * s * tall - sink * size), rz, s); q.scale = (s, s, s * tall); return q
P = SL; seg = np.r_[0, np.cumsum(np.hypot(*np.diff(np.r_[P, P[:1]], axis=0).T))]; s_ = 0.; K = 0; ro = random.Random(3)
while s_ < seg[-1]:                                                            # the pond is edged with stone, big ones in groups and small between
    j = min(np.searchsorted(seg, s_, 'right') - 1, len(P) - 1); f_ = (s_ - seg[j]) / (seg[j + 1] - seg[j]); a, c = P[j], P[(j + 1) % len(P)]; x, y = a + (c - a) * f_; grp = vn(s_ / 3.1, 2.2, 3); sz = ro.uniform(.32, .62) if grp < .05 else ro.uniform(.65, 1.25); sz *= 1 + .3 * sm(17, 24, y)
    if abs(x) < y * .62 + 1 and not (abs(x - 2.6) < 1.5 and abs(y - 20.9) < 1.3 and False): rock(ro.randrange(99), x + ro.uniform(-.12, .12), y + ro.uniform(-.12, .12), sz, ro.uniform(0, 6.28), .18, .0 + ro.uniform(-.02, .12), ro.uniform(.8, 1.25)); K += 1
    s_ += sz * ro.uniform(.62, .95)
for x, y, sz, tl, i in ((-2.45, 6.35, 1.25, 1.15, 3), (-1.75, 6.75, .6, .9, 12), (-3.75, 7.35, 1.35, .95, 1), (-2.55, 7.6, .75, .8, 9), (-4.9, 7.0, .9, .9, 4), (-1.15, 9.55, .95, 1.1, 2), (-.95, 10.9, .8, .9, 11), (.9, 14.6, 1.2, 1.2, 0), (1.9, 15.6, .9, 1.1, 7), (-6.3, 15.6, 1.3, 1.25, 3), (-6.9, 17.9, 1.0, 1., 8), (-5.8, 24.3, 1.5, 1.2, 5), (-2.4, 24.9, 1.2, 1., 6), (.2, 24.0, 1.4, 1.1, 1)): rock(i, x, y, sz, i * 1.7, .2, None, tl)
for x, y, sz, tl, i in ((ISLE[0] - .95, ISLE[1] - .35, .95, 1.1, 2), (ISLE[0] + .95, ISLE[1] - .3, .8, 1.3, 4), (ISLE[0] + .15, ISLE[1] - .8, .75, .8, 9), (ISLE[0] - .4, ISLE[1] + .55, .8, 1., 7), (ISLE[0] + 1.3, ISLE[1] + .3, .5, .9, 11), (ISLE[0] - 1.45, ISLE[1] + .1, .45, .9, 8)): rock(i, x, y, sz, i * 2.1, .2, -.05, tl)
print('rocks', K)
# stepping stones, and the big shoe stone below the veranda
b = Lane()
def flagstone(x, y, w, d_, rz, z, h=.16, seed=0):
    r = np.random.default_rng(900 + seed); n = 40; q = np.arange(n) / n * 6.2832; rad = 1 / (np.abs(np.cos(q)) ** 3.0 + np.abs(np.sin(q)) ** 3.0) ** (1 / 3.0); rad = rad * (1 + .07 * np.sin(2 * q + r.uniform(0, 6)) + .05 * np.sin(3 * q + r.uniform(0, 6)) + .025 * np.sin(5 * q + r.uniform(0, 6))); ring = np.stack([np.cos(q) * rad * w / 2, np.sin(q) * rad * d_ / 2], 1); c, s = math.cos(rz), math.sin(rz); V, F = [], []
    for k, dz in ((1.02, -h), (1.03, -.03), (1., -.010), (.965, -.002), (.80, .003), (.5, .001), (.2, .0), (.02, .0)):
        for a in ring * k: V.append((x + a[0] * c - a[1] * s, y + a[0] * s + a[1] * c, z + dz + (.007 * float(vn(a[0] * 7 + seed * 3, a[1] * 7, 2)) if dz > -.05 else 0)))
    F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(7) for j in range(n)]; b.add('paving_step', V, F, [[(0, 0)] * 4] * len(F), True)
flagstone(*H2(-.42, 2.30), 1.02, .62, -TURN + math.pi / 2, .74, .5, 0)
for i, (x, y) in enumerate(PATH[1:]): flagstone(x, y, rnd.uniform(.50, .68), rnd.uniform(.42, .54), rnd.uniform(-.7, .7), float(gz(x, y)) + .065, .16, i + 1)
for i, (x, y) in enumerate(((-.62, 7.0), (-.20, 6.2), (-1.05, 7.75))): flagstone(x, y, .74, .56, rnd.uniform(-.6, .6), float(gz(x, y)) + .06, .16, i + 20)
# stone lantern: base, post, light box, wide roof, jewel
LX, LY = -.10, 11.3; lz = float(gz(LX, LY)) - .03; rz6 = .3; l6 = lambda mat, prof, seg=6: lathe(b, mat, (LX, LY, lz), prof, seg)
l6('lantern', [(0, 0), (.42, 0), (.43, .10), (.40, .13), (.33, .15), (.30, .20), (.22, .25), (.17, .27)], 24); l6('lantern', [(.145, .26), (.150, .40), (.138, .60), (.165, .62), (.165, .68), (.138, .70), (.136, .98), (.150, 1.02)], 20); l6('lantern', [(.15, 1.01), (.20, 1.04), (.30, 1.12), (.315, 1.15), (.315, 1.21), (.25, 1.22), (0, 1.22)])
for i in range(6): q = i * 1.0472; b.box('lantern', (LX + .205 * math.cos(q), LY + .205 * math.sin(q), lz + 1.36), (.075, .075, .30), Euler((0, 0, q)), .004)
for i in range(6):
    q = (i + .5) * 1.0472; c_ = Vector((LX + .178 * math.cos(q), LY + .178 * math.sin(q), lz)); e = Euler((0, 0, q))
    for z in (1.245, 1.480): b.box('lantern', c_ + Vector((0, 0, z)), (.055, .17, .05), e)
lathe(b, 'lampglass', (LX, LY, lz), [(.142, 1.25), (.142, 1.48)], 6); ca_ = [(.0, 1.50), (.22, 1.50), (.40, 1.53), (.475, 1.57), (.48, 1.60), (.40, 1.625), (.28, 1.68), (.17, 1.76), (.11, 1.83), (.0, 1.84)]; l6('lantern', ca_); l6('lantern', [(.07, 1.82), (.12, 1.85), (.13, 1.88), (.08, 1.90), (.075, 1.92), (.115, 1.96), (.125, 2.01), (.10, 2.07), (.05, 2.12), (.0, 2.16)], 18)
for i in range(6): q = i * 1.0472; tube(b, 'lantern', [(LX + r_ * math.cos(q), LY + r_ * math.sin(q), lz + z) for r_, z in ((.34, 1.655), (.44, 1.635), (.50, 1.655), (.525, 1.71))], [.030, .034, .036, .022], 8)
lamp('lampStone', (LX, LY, lz + 1.36), 70, .10)
# a second, low lantern across the water
SX, SY = -6.9, 19.6; sz_ = float(gz(SX, SY)) - .02; lz_keep, LX_, LY_ = lz, LX, LY
for q in (.5, 2.1, 3.7, 5.3): tube(b, 'lantern', [(SX + .20 * math.cos(q), SY + .20 * math.sin(q), sz_ + .36), (SX + .30 * math.cos(q), SY + .30 * math.sin(q), sz_ + .20), (SX + .36 * math.cos(q), SY + .36 * math.sin(q), sz_ - .02)], [.06, .055, .06], 8)
sl = lambda mat, prof, seg=6: lathe(b, mat, (SX, SY, sz_), prof, seg); sl('lantern', [(0, .34), (.30, .34), (.32, .38), (.30, .43), (0, .43)]); sl('lampglass', [(.13, .44), (.13, .66)])
for i in range(6): q = i * 1.0472; b.box('lantern', (SX + .185 * math.cos(q), SY + .185 * math.sin(q), sz_ + .55), (.06, .06, .24), Euler((0, 0, q)), .003)
sl('lantern', [(0, .66), (.20, .66), (.52, .70), (.62, .73), (.62, .76), (.45, .81), (.25, .90), (.10, .97), (0, .98)]); sl('lantern', [(.05, .96), (.09, .99), (.06, 1.01), (.09, 1.05), (.07, 1.10), (0, 1.14)], 14); lamp('lampSnow', (SX, SY, sz_ + .55), 60, .09)
# arched bridge over the stream that feeds the pond
A0, A1 = np.array([3.75, 19.15]), np.array([.75, 22.75]); D = A1 - A0; Lb = math.hypot(*D); u = D / Lb; nrm = np.array([-u[1], u[0]]); arch = lambda s: .42 + .62 * (1 - (2 * s / Lb - 1) ** 2); n_ = int(Lb / .135); yaw = math.atan2(u[1], u[0]); WB = 1.25
for i in range(n_): s = (i + .5) * Lb / n_; pi_ = -math.atan(-.62 * 4 * (2 * s / Lb - 1) / Lb); x, y = A0 + u * s; b.box('bridgewood', (x, y, arch(s) + rnd.uniform(-.003, .003)), (.127, WB + rnd.uniform(-.02, .02), .05), Euler((0, pi_, yaw)), .002)
for sg in (-1, 1):
    q = lambda s, z, o_=0.: (*(A0 + u * s + nrm * sg * (WB / 2 - .07 + o_)), arch(s) + z); S_ = np.linspace(-.05, Lb + .05, 19)
    for s0, s1 in zip(S_, S_[1:]): a, c = Vector(q(s0, -.13)), Vector(q(s1, -.13)); m0 = (a + c) / 2; dv = c - a; b.box('sugi', m0, (dv.length + .01, .13, .20), Euler((0, -math.atan2(dv.z, math.hypot(dv.x, dv.y)), yaw)))
    for z, w_, h_ in ((.60, .085, .055), (.34, .045, .05)):
        for s0, s1 in zip(S_, S_[1:]): a, c = Vector(q(s0, z)), Vector(q(s1, z)); m0 = (a + c) / 2; dv = c - a; b.box('bridgewood', m0, (dv.length + .006, w_, h_), Euler((0, -math.atan2(dv.z, math.hypot(dv.x, dv.y)), yaw)))
    for s in np.linspace(.12, Lb - .12, 5): b.box('bridgewood', q(s, .31), (.095, .095, .72), Euler((0, 0, yaw)), .002); x, y, z = q(s, .69); lathe(b, 'bronze', (x, y, z - .02), [(.0, 0), (.058, 0), (.060, .03), (.045, .05), (.055, .085), (.04, .12), (0, .15)], 12)
for s in (Lb * .28, Lb * .72):
    for sg in (-1, 1): x, y = A0 + u * s + nrm * sg * .45; b.log('sugi', (x, y, -.8), (x, y, arch(s) - .2), .075, 10, 'end', .02)
# stone basin with a bamboo spout, beside the veranda
BX_, BY_ = H2(-.66, 5.25); bz = float(gz(BX_, BY_)); BR, BZ = .125, bz + .33; lathe(b, 'granite', (BX_, BY_, bz), [(0, -.1), (.235, -.1), (.265, .06), (.262, .20), (.240, .30), (.212, .345), (.175, .355), (.142, .348), (.130, .325), (.122, .27), (.08, .25), (0, .25)], 28); lathe(b, 'waterdark', (BX_, BY_, BZ), [(.0, 0), (BR, 0)], 28)
SPO = Vector((BX_ - .02, BY_ + .02, BZ + .30)); s0 = Vector((BX_ - .40, BY_ + .34, bz - .05)); b.log('bamboo', s0, s0 + Vector((0, 0, .80)), .024, 14, 'bamboo', .01); a = s0 + Vector((-.05, .045, .72)); b.log('bamboo', a, SPO + Vector((0, 0, .02)), .016, 12, 'bamboo', .01)
for f_ in (.35, .72): q = a.lerp(SPO + Vector((0, 0, .02)), f_); d_ = (SPO - a).normalized(); b.log('bamboo', q - d_ * .006, q + d_ * .006, .019, 12, 'bamboo', 0.)
tube(b, 'bamboo', [(BX_ - .19, BY_ - .06, BZ + .034), (BX_ + .02, BY_ - .05, BZ + .036), (BX_ + .22, BY_ - .04, BZ + .038)], .006, 6); lathe(b, 'bamboo', (BX_ - .20, BY_ - .06, BZ + .012), [(0, 0), (.032, 0), (.034, .055), (.030, .055), (.028, .006), (0, .006)], 14)
obs = b.make('garden')
for o in obs:
    if o.name.startswith('garden_lampglass'): o.visible_shadow = False
    if o.name.startswith('garden_paving'): V = np.zeros(len(o.data.vertices) * 3, 'f4'); o.data.vertices.foreach_get('co', V); V = V.reshape(-1, 3); o.data.attributes.new('pool', 'FLOAT', 'POINT').data.foreach_set('value', np.clip(.55 + .5 * vn(V[:, 0] * 4, V[:, 1] * 4, 1), 0, 1).astype('f4'))
S['spring'] = [BX_, BY_, BZ, BR, SPO.x, SPO.y, SPO.z]
for i, (dx, dy, sz) in enumerate(((-.62, -.30, .55), (-.15, -.62, .42), (.45, -.45, .5), (-.75, .25, .6), (.42, .42, .45), (.05, .62, .5))): rock(i + 3, BX_ + dx, BY_ + dy, sz, i * 1.3, .24)
# clipped azaleas: round cushions of small dark leaves
def sprig(name, mat, seed, n=48, leaf=.017, reach=.03, wide=.62, spread=.026):
    r = np.random.default_rng(seed); V, F = [], []
    for k in range(n):
        if k % 8 == 0: o_ = r.normal(0, spread, 3)
        D = unit3(np.array([*r.normal(0, .8, 2), r.uniform(.1, 1.)])); w = unit3(np.cross(D, r.normal(0, 1, 3))); N = np.cross(w, D); s = leaf * r.uniform(.75, 1.2); c = o_ + D * reach * r.uniform(.2, 1.); i = len(V)
        for x, y in ((0, 0), (.35, -.5), (.35, .5), (.75, -.42), (.75, .42), (1, 0)): V.append(c + s * (D * x + w * y * wide + N * (.18 * abs(y) - .15 * x * x)))
        F += [(i, i + 1, i + 2), (i + 1, i + 3, i + 4, i + 2), (i + 3, i + 5, i + 4)]
    return raw(name, V, F, mat)
AZL = leaf_mat('sway_azalea', by([(.045, .085, .018), (.070, .120, .026), (.095, .145, .033)], [(.034, .074, .016), (.054, .104, .023), (.078, .132, .030)], [(.042, .076, .018), (.070, .102, .026), (.12, .095, .03)], [(.036, .058, .019), (.056, .076, .026), (.085, .064, .030)]), .6, .22); AZ = [sprig(f'az{i}', AZL, 500 + i) for i in range(8)]; M['hedgecore'] = flat('hedgecore', (.010, .016, .006), 1.); hc = B(); AP, AS, AR = [], [], []
def mound(x, y, r_, h, seed=0):
    z = float(gz(x, y)); n = int(520 * (r_ * r_ * 6.28)); q, w = rng.uniform(0, 6.2832, n), rng.random(n); f_ = np.sqrt(1 - (1 - w) ** 2) if False else np.arccos(1 - w * 1.02); el = f_; k = 1 + .06 * np.sin(q * 3 + seed) + .05 * vn(q * 2 + seed, el * 3, 3); P_ = np.stack([x + r_ * k * np.sin(el) * np.cos(q), y + r_ * k * np.sin(el) * np.sin(q), z + h * k * np.cos(el)], 1) + rng.normal(0, .010, (n, 3)); AP.append(P_); AS.append(rng.uniform(.85, 1.4, n) * (1 + .03 * max(0, y - 12)))
    a = np.arange(16) / 16 * 6.2832; e_ = np.linspace(.02, 1.62, 9); V = [(x + r_ * .93 * math.sin(e) * math.cos(c), y + r_ * .93 * math.sin(e) * math.sin(c), z + h * .93 * math.cos(e)) for e in e_ for c in a]; hc.add('hedgecore', V, [(i * 16 + j, i * 16 + (j + 1) % 16, i * 16 + 16 + (j + 1) % 16, i * 16 + 16 + j) for i in range(8) for j in range(16)], [[(0, 0)] * 4] * 128)
for i, (x, y, r_, h) in enumerate(((-3.35, 6.35, .62, .58), (.42, 12.75, .5, .55), (1.05, 10.75, .50, .55), (1.75, 11.9, .62, .70), (.95, 12.95, .60, .66), (-5.1, 6.75, .62, .62), (-6.6, 7.0, .75, .8), (-7.4, 14.95, .6, .6), (-8.9, 18.9, .8, .8), (-7.9, 21.9, .7, .7), (-9.9, 22.5, .9, .95), (-4.4, 25.4, .85, .8), (-3.0, 26.2, 1.0, .95), (-7.2, 25.2, .9, .9), (.9, 24.7, .8, .8), (2.4, 24.6, .95, .95), (5.1, 21.0, .8, .85), (4.6, 19.2, .7, .75), (3.6, 16.6, .65, .7), (2.9, 15.5, .5, .55), (-11.6, 25.4, 1.1, 1.05), (-.9, 28.6, 1.1, 1.), (3.8, 26.9, 1.1, 1.05), (-6.4, 29.4, 1.2, 1.1), (6.8, 25.2, 1.1, 1.1))): mound(x, y, r_, h, i)
hc.make('hedgecore'); scatter('azaleas', np.concatenate(AP), np.concatenate(AS), AZ, tilt=.8); print('azalea sprigs', sum(map(len, AP)))
if IX == 1:                                                                    # hydrangeas flower through the rains of June and July
    HYM = leaf_mat('sway_hydrangea', [(.12, .20, .50), (.20, .24, .56), (.32, .26, .56), (.16, .30, .55), (.44, .34, .56)], .7, .3); HB = []
    for i in range(5):
        r = np.random.default_rng(600 + i); V, F = [], []
        for k in range(64):
            D = unit3(np.array([*r.normal(0, 1, 2), r.uniform(-.25, 1.)])); a = unit3(np.cross(D, r.normal(0, 1, 3))); c_ = np.cross(D, a); o_ = D * [.072, .072, .058] * r.uniform(.92, 1.04)
            for q in range(4): d_ = a * math.cos(q * 1.5708) + c_ * math.sin(q * 1.5708); e_ = np.cross(D, d_); j = len(V); V += [o_, o_ + d_ * .010 + e_ * .0075 + D * .002, o_ + d_ * .018 - D * .001, o_ + d_ * .010 - e_ * .0075 + D * .002]; F.append((j, j + 1, j + 2, j + 3))
        HB.append(raw(f'hydrangea{i}', V, F, HYM, False))
    P = [];
    for x, y, r_, h, n in ((-3.35, 6.35, .62, .58, 46), (1.05, 10.75, .50, .55, 34), (1.75, 11.9, .62, .70, 42), (-5.1, 6.75, .62, .62, 30), (4.6, 19.2, .7, .75, 34), (-8.9, 18.9, .8, .8, 40)):
        q, e_ = rng.uniform(0, 6.2832, n), np.arccos(1 - rng.random(n) * .95); P.append(np.stack([x + r_ * 1.05 * np.sin(e_) * np.cos(q), y + r_ * 1.05 * np.sin(e_) * np.sin(q), float(gz(x, y)) + h * 1.05 * np.cos(e_)], 1))
    P = np.concatenate(P); scatter('hydrangeas', P, rng.uniform(.75, 1.15, len(P)), HB, tilt=.35)
# evergreen shrubs close the view below the trees
shr = libs('shrub_02', '_LOD1'); recolour(shr, .5, .85, .8, by((.62, .78, .55), (.50, .72, .48), (.62, .62, .40), (.50, .54, .40))); P = field(5200, -26, 20, 26.5, 44, lambda x, y, z: .42 + .4 * vn(x / 3., y / 3., 1), 2.); scatter('shrubs_back', P - [0, 0, .1], rng.uniform(1.0, 2.3, len(P)), shr, tilt=.1)
P = field(900, 1.5, 9, 13.8, 26, lambda x, y, z: (z > .3) * (.30 + .3 * vn(x / 2., y / 2., 4)) * (x > .25 * y + 1.2)); scatter('shrubs_side', P - [0, 0, .05], rng.uniform(.8, 1.5, len(P)), shr, tilt=.1)
P = field(2600, -16, -5, 14.5, 27, lambda x, y, z: (z > .9) * (wet(x, y) < -1.1) * (.34 + .4 * vn(x / 2., y / 2., 8)), 1.); scatter('shrubs_left', P - [0, 0, .05], rng.uniform(.7, 1.35, len(P)), shr, tilt=.1); print('left shrubs', len(P))
# ferns between the stones, dark tufts of lilyturf, moss
fe = libs('fern_02', 'fern_02_'); recolour(fe, .5, .9, .75, by((.75, .95, .6), (.55, .82, .5), (.85, .72, .42), (.62, .55, .38))); P = field(9000, -9, 6, 6.5, 26, lambda x, y, z: (z > .15) * sm(-1.0, -.35, wet(x, y)) * sm(.15, .45, vn(x / 1.1, y / 1.1, 6)) * .30); scatter('ferns', P, rng.uniform(.35, .8, len(P)), fe, tilt=.15); print('ferns', len(P))
gr = libs('grass_medium_02', 'grass_medium_02_'); gr = [o for o in gr if 'geo' not in o.name]; recolour(gr, .5, .9, .8, by((.55, .75, .42), (.42, .66, .36), (.55, .60, .32), (.45, .48, .30))); P = field(14000, -9, 4, 5.5, 24, lambda x, y, z: (z > .12) * sm(.10, .42, vn(x / .9, y / .9, 7)) * (nearpath(x, y) > .50) * .10); scatter('grass_turf', P, rng.uniform(.35, .75, len(P)), gr, tilt=.15); print('lilyturf', len(P))
MOS = leaf_mat('mosstuft', by([(.055, .095, .014), (.085, .135, .022), (.125, .18, .032)], [(.042, .078, .012), (.066, .112, .018), (.10, .15, .026)], [(.060, .082, .015), (.095, .118, .024), (.14, .15, .034)], [(.055, .062, .018), (.085, .088, .026), (.12, .118, .04)]), .9, .15); MT = [sprig(f'moss{i}', MOS, 520 + i, 56, .0048, .009, .5, .015) for i in range(5)]
P = field(560000, -9, 6, 4.5, 16, lambda x, y, z: (z > .10) * (nearpath(x, y) > .36) * sm(-1.1, -.35, vn(x / 1.4, y / 1.4, 2) + .35 * vn(x / .3, y / .3, 5)) * np.clip(9. / y, 0, 1) ** 1.4); scatter('moss', P - [0, 0, .003], rng.uniform(.8, 1.5, len(P)) * by(1, 1, 1, .6), MT, tilt=.3); print('moss', len(P))
# what the trees let fall lies on the moss, the stones, the water
if IX in (0, 2):
    if SPRING: FA = [raw(f'petal{i}', *(lambda V: (V, [(0, 1, 2, 3, 4, 5)]))([(math.cos(z) * r_ * .010, math.sin(z) * r_ * .0075, .0015 * math.sin(3 * z + i)) for z, r_ in zip(np.arange(6) / 6 * 6.283, (1, .9, .95, .75, .95, .9))]), PM) for i in range(3)]
    else: FA = [maple_cluster(f'fallenleaf{p_}{i}', leaf_mat(f'fallen_{p_}{i}', PAL[p_], .6, .2), 700 + i, 1, .040, .0) for p_ in ('red', 'orange', 'gold') for i in range(2)]
    near = lambda x, y: np.exp(-((x - 1.2) / 3.0) ** 2 - ((y - 13.2) / 3.0) ** 2) + np.exp(-((x + 7.4) / 2.8) ** 2 - ((y - 16) / 3.) ** 2) + .8 * np.exp(-((x + 5.6) / 4) ** 2 - ((y - 25.5) / 4) ** 2) + .16
    P = field(by(60000, 0, 42000, 0), -10, 6, 5, 27, lambda x, y, z: (z > .02) * np.clip(near(x, y), 0, 1) * by(.75, 0, .62, 0)); scatter('fallen', P + [0, 0, .016], rng.uniform(.8, 1.25, len(P)), FA, tilt=.28); print('fallen', len(P))
    P = field(by(26000, 0, 9000, 0), -10, 4, 7.6, 24, lambda x, y, z: (z < -.02) * np.clip(near(x, y), 0, 1) * sm(-.15, .45, vn(x / 1.7, y / 1.1, 3) + .5 * vn(x / .5, y / .35, 5)) * .6); P[:, 2] = .004; scatter('floating', P, rng.uniform(.8, 1.2, len(P)), FA, tilt=.02); print('floating', len(P))
    n = by(260, 0, 34, 0); u_, v_ = rng.random(n) ** 1.7 * 1.2 + .03, rng.uniform(.2, 7.6, n); k = ~((np.abs(u_ - TX) < .3) & (np.abs(v_ - TY - .1) < .95)); q = np.array([H2(a, c) for a, c in zip(u_[k], v_[k])]); scatter('onboards', np.c_[q, np.full(len(q), VF + .004)], rng.uniform(.8, 1.2, len(q)), FA, tilt=.05)
# winter has its own flower: a sasanqua camellia by the lantern
if WIN:
    CAM = leaf_mat('sway_camellia', [(.018, .044, .014), (.030, .066, .020), (.042, .082, .025)], .28, .15); CC = [leaf_cluster(f'cam{i}', CAM, 560 + i, 7, .06, .6) for i in range(5)]; T_ = Tree([(.12, (.3, .6), 5, .7, .0), (.09, (.12, .3), 3, .7, 0.)], 77)
    for q in range(6): a = q * 1.047; T_.grow(smooth_path([(0, 0, -.1), (.12 * math.cos(a), .12 * math.sin(a), .5), (.34 * math.cos(a), .34 * math.sin(a), 1.1), (.42 * math.cos(a), .42 * math.sin(a), 1.65)], .1), .018, .005, 0)
    o = T_.mesh('camellia_wood', BARK); P = T_.buds(.035, .03); q = scatter('camellia_leaves', P, rng.uniform(.8, 1.2, len(P)), CC, tilt=.8); RED = leaf_mat('sway_redpetal', [(.42, .020, .035), (.52, .045, .065), (.60, .10, .13)], .5, .3); HRT = flat('sway_stamen', (.75, .55, .10)); FB = [flower_cluster(f'camf{i}', RED, HRT, 570 + i, 1, .036) for i in range(4)]; k = P[(rng.random(len(P)) < .035) & (np.hypot(P[:, 0], P[:, 1]) > .3)]; f2 = scatter('camellia_flowers', k * [1.08, 1.08, 1.02], rng.uniform(.9, 1.2, len(k)), FB, tilt=.9); print('camellias', len(k))
    for ob in (o, q, f2): ob.location = (.52, 12.0, float(gz(.52, 12.0)))
