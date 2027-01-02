# ---------- an open bale: four carved posts on stone feet, a steep shingled roof, woven lamps ----------
mark = set(C.objects); b = Lane(); px0, px1, py1 = -3.7, 0., 4.5; OV = 1.15; EZ = 2.42; RX0, RX1, RY0, RY1 = px0 - OV, px1 + OV, -OV, py1 + OV; PIT = .74; cs = math.cos(math.atan(PIT)); sn = PIT * cs; HALF = (RX1 - RX0) / 2; APZ = EZ + HALF * PIT; RYA, RYB = RY0 + HALF, RY1 - HALF; r = np.random.default_rng(3)
# the floor: big irregular flags of volcanic stone, laid by eye
fx0, fx1, fy0, fy1 = -11.5, 1.02, -1.2, 5.9; ds = .05 if QUICK else .02; X, Y = np.meshgrid(np.arange(fx0, fx1 + ds / 2, ds), np.arange(fy0, fy1 + ds / 2, ds), indexing='ij'); gp = .58; gx, gy = np.meshgrid(np.arange(fx0 - 1, fx1 + 1, gp), np.arange(fy0 - 1, fy1 + 1, gp), indexing='ij'); SX_, SY_ = gx + r.uniform(-.38, .38, gx.shape) * gp, gy + r.uniform(-.38, .38, gx.shape) * gp; sid = r.random(gx.shape)
wx, wy = X + .035 * vn(X * 5, Y * 5, 1), Y + .035 * vn(X * 5, Y * 5, 4); D1 = np.full(X.shape, 9.); D2 = D1.copy(); ID = np.zeros(X.shape); ic, jc = np.round((wx - gx[0, 0]) / gp).astype(int), np.round((wy - gy[0, 0]) / gp).astype(int)
for di in (-2, -1, 0, 1, 2):
    for dj in (-2, -1, 0, 1, 2): i, j = np.clip(ic + di, 0, gx.shape[0] - 1), np.clip(jc + dj, 0, gx.shape[1] - 1); d = np.hypot(wx - SX_[i, j], wy - SY_[i, j]); new_ = d < D1; D2 = np.where(new_, D1, np.minimum(D2, d)); ID = np.where(new_, sid[i, j], ID); D1 = np.minimum(D1, d)
jn = D2 - D1; rim = np.minimum.reduce([X - fx0, fx1 - X, Y - fy0, fy1 - Y]); J_ = sm(.045, .012, jn) * sm(.02, .07, rim); wear = .5 * fbm(X * 2.3, Y * 2.3, 2, 4) + .25 * vn(X * 13, Y * 13, 3); Z = .010 * (ID - .5) + .004 * wear - .014 * J_ - .020 * sm(.05, .0, rim)
grid('deck', X, Y, Z, M['paving_lava'], dict(slab=ID, joint=J_, pool=np.clip(.52 + .30 * fbm(X * .9, Y * .9, 5, 3) + .22 * (.5 - ID) + .25 * J_ + .1 * wear, .02, 1)))
for s_, a in (('Y', None),): pass
rough_box(b, 'lavawall', fx0, fx1 - .02, fy0 + .02, fy1, -1.1, -.010, .05, .035, .07, sides='xXyY'); rough_box(b, 'lava', fx0, fx1 + .05, fy0 - .05, fy0 + .28, -.16, -.022, .03, .012, .05, sides='XyY'); rough_box(b, 'lava', fx1 - .28, fx1 + .05, fy0 - .05, fy1, -.16, -.022, .03, .012, .05, sides='xXy')
for k in range(3): rough_box(b, 'paving_step', -2.9 - .06 * k, -.75 + .05 * k, fy0 - .36 - .36 * k, fy0 - .02 - .36 * k, -.9, -.17 * (k + 1), .035, .014, .05)
# posts
def post(x, y):
    rough_box(b, 'lava', x - .24, x + .24, y - .24, y + .24, -.02, .16, .03, .010, .05); rough_box(b, 'lava', x - .19, x + .19, y - .19, y + .19, .16, .30, .03, .010, .05); rough_box(b, 'lava', x - .145, x + .145, y - .145, y + .145, .30, .42, .035, .008, .05)
    w = .088
    for z0, z1, h in ((.42, .66, w), (.66, .70, w * .80), (.70, 1.94, w * .93), (1.94, 1.98, w * .78), (1.98, 2.44, w)):  # shallow carved necks
        c_ = .016; V = [(x + sx, y + sy, z) for z in (z0, z1) for sx, sy in ((-h + c_, -h), (h - c_, -h), (h, -h + c_), (h, h - c_), (h - c_, h), (-h + c_, h), (-h, h - c_), (-h, -h + c_))]; b.add('teak', V, [(j, (j + 1) % 8, 8 + (j + 1) % 8, 8 + j) for j in range(8)] + [tuple(range(8, 16)), tuple(range(7, -1, -1))], [[(V[q][2] * 1. + x, V[q][0] + V[q][1]) for q in (j, (j + 1) % 8, 8 + (j + 1) % 8, 8 + j)] for j in range(8)] + [[(.1 * q, .05) for q in range(8)]] * 2)
POSTS = [(px1, 0.), (px0, 0.), (px1, py1), (px0, py1)]
for q in POSTS: post(*q)
def beam(p0, p1, w, h, mat='teak'):
    p0, p1 = Vector(p0), Vector(p1); d = p1 - p0; q = d.to_track_quat('X', 'Z'); b.box(mat, (p0 + p1) / 2, (d.length, w, h), q.to_euler(), .002)
for y in (0., py1): beam((px0 - .45, y, EZ - .03), (px1 + .45, y, EZ - .03), .12, .19)
for x in (px0, px1): beam((x, -.45, EZ + .12), (x, py1 + .45, EZ + .12), .12, .17)
for x, y in POSTS:
    for dx, dy in ((1 if x == px0 else -1, 0), (0, 1 if y == 0 else -1)):  # curved knee braces
        P_ = [Vector((x + dx * (.08 + .62 * t_), y + dy * (.08 + .62 * t_), 1.66 + .62 * t_ + .10 * math.sin(math.pi * t_) * -1)) for t_ in np.linspace(0, 1, 7)]; [beam(p, q + (q - p) * .10, .065, .10, 'teakdark') for p, q in zip(P_, P_[1:])]
# roof: rafters, matting between them, shingles one by one
def slope(o, u, v, L, H, tag, ins, dense=True):
    """u along the eave, v up the slope; ins(s) is how far the hips have cut in at height s"""
    o, u, v = (np.array(q, float) for q in (o, u, v)); n = np.cross(u, v); n *= np.sign(n[2]); s1 = H; lo = lambda s: ins(s); hi = lambda s: L - ins(s); pt = lambda a, s, d: o + u * a + v * s + n * d
    b.add('matting', [pt(lo(0), 0, -.035), pt(hi(0), 0, -.035), pt(hi(s1), s1, -.035), pt(lo(s1), s1, -.035)], [(0, 1, 2, 3)], [[(0, 0), (L, 0), (hi(s1), s1), (lo(s1), s1)]])
    for a in np.arange(.16, L - .1, .36):  # rafters stop at the hip
        top = s1 if lo(s1) <= a <= hi(s1) else s1 * min(a, L - a) / max(lo(s1), 1e-3)
        if top > .15: beam(pt(a, -.02, -.085), pt(a, top, -.085), .055, .085, 'teakdark')
    for s in np.arange(.25, s1, .42): beam(pt(lo(s), s, -.050), pt(hi(s), s, -.050), .035, .025, 'teaklight')
    beam(pt(0, .01, -.06), pt(L, .01, -.06), .035, .16, 'teakdark')
    ex = .115 if dense else .30; rows_ = np.arange(-.05, s1, ex); V, F, U, R_ = [], [], [], []
    for k, s in enumerate(rows_):
        a = lo(max(s, 0)) - .02 + r.uniform(0, .1); end = hi(max(s, 0)) + .02
        while a < end:
            w = r.uniform(.085, .165) if dense else .4; a1 = min(a + w, end); g = .004; s0_ = s + r.normal(0, .007); ln = ex * 2.1; h0, h1 = .034 + r.uniform(0, .008), .004; tw = r.normal(0, .003); i = len(V); V += [pt(a + g, s0_, h0 + tw), pt(a1 - g, s0_, h0 - tw), pt(a1 - g, s0_ + ln, h1), pt(a + g, s0_ + ln, h1), pt(a + g, s0_, h0 + tw - .016), pt(a1 - g, s0_, h0 - tw - .016), pt(a1 - g, s0_ + ln, h1 - .016), pt(a + g, s0_ + ln, h1 - .016)]; oy = r.uniform(0, 5)
            F += [(i, i + 1, i + 2, i + 3), (i + 4, i + 5, i + 1, i), (i + 4, i, i + 3, i + 7), (i + 1, i + 5, i + 6, i + 2)]; U += [[(oy, a + oy), (oy, a1 + oy), (oy + ln, a1 + oy), (oy + ln, a + oy)], [(oy, a), (oy, a1), (oy + .02, a1), (oy + .02, a)], [(oy, a), (oy + .02, a), (oy + ln, a), (oy + ln, a + .02)], [(oy, a), (oy + .02, a), (oy + ln, a), (oy + ln, a + .02)]]; R_ += [float(np.clip(r.beta(2, 2), 0, 1))] * 8; a = a1
    me = bpy.data.meshes.new(f'shingles_{tag}'); me.from_pydata([tuple(q) for q in V], [], F); me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array([c for f in U for c in f], 'f4').ravel()); me.attributes.new('rnd', 'FLOAT', 'POINT').data.foreach_set('value', np.array(R_, 'f4')); me.materials.append(M['shingle']); C.objects.link(bpy.data.objects.new(me.name, me))
HS = HALF / cs; LX, LY = RX1 - RX0, RY1 - RY0; slope((RX0, RY0, EZ), (1, 0, 0), (0, cs, sn), LX, HS, 'front', lambda s: s * cs); slope((RX1, RY0, EZ), (0, 1, 0), (-cs, 0, sn), LY, HS, 'right', lambda s: s * cs); slope((RX0, RY1, EZ), (1, 0, 0), (0, -cs, sn), LX, HS, 'back', lambda s: s * cs, False); slope((RX0, RY0, EZ), (0, 1, 0), (cs, 0, sn), LY, HS, 'left', lambda s: s * cs, False)
APX = (RX0 + RX1) / 2
for c_, t_ in (((RX0, RY0), RYA), ((RX1, RY0), RYA), ((RX0, RY1), RYB), ((RX1, RY1), RYB)):
    p0, p1 = np.array([*c_, EZ + .02]), np.array([APX, t_, APZ + .03]); beam(p0 - [0, 0, .11], p1 - [0, 0, .11], .07, .12, 'teakdark'); n_ = 34
    for k in range(n_): q0, q1 = p0 + (p1 - p0) * k / n_, p0 + (p1 - p0) * (k + 1.5) / n_; d = Vector(q1 - q0); [b.box('shingle', Vector((q0 + q1) / 2) + Vector((0, 0, .035)) + off, (d.length, .13, .014), (d.to_track_quat('X', 'Z') @ Euler((sg * .62, 0, 0)).to_quaternion()).to_euler(), .003) for sg in (-1, 1) for off in [d.to_track_quat('X', 'Z') @ Vector((0, sg * .05, 0))]]
b.log('teakdark', (APX, RYA - .1, APZ + .05), (APX, RYB + .1, APZ + .05), .06, 10)
# lamps woven from rattan, each round a warm bulb
def woven(x, y, z, R, H, k_):
    N_ = 30; zz = np.linspace(0, 1, 13); prof = R * (.42 + .62 * np.sin(np.pi * (.10 + .62 * zz)) ** 1.1)
    for j in range(N_):
        for tw in (1, -1): a = j / N_ * 6.2832 + tw * zz * 1.15; tube(b, 'rattan', np.stack([x + prof * np.cos(a), y + prof * np.sin(a), z + H * (1 - zz)], 1), .0042, 4)
    for q in (0, 3, 6, 9, 12): a = np.linspace(0, 6.2832, 40, endpoint=False); tube(b, 'rattan', np.stack([x + prof[q] * np.cos(a), y + prof[q] * np.sin(a), np.full(40, z + H * (1 - zz[q]))], 1), .0085 if q in (0, 12) else .0055, 5, True)
    tube(b, 'black', [(x, y, z + H), (x, y, EZ + HALF * PIT * .55)], .005, 5); lathe(b, 'bulbwarm', (x, y, z + H * .34), [(0, 0), (.026, .012), (.034, .04), (.022, .075), (.012, .09)], 12); tube(b, 'black', [(x, y, z + H * .34 + .09), (x, y, z + H)], .014, 8); lamp(f'lampWoven{k_}', PM @ Vector((x, y, z + H * .34 + .03)), 120, (1., .60, .27), .04)
woven(-.95, 1.35, 1.60, .23, .38, 0); woven(-1.75, 2.5, 1.44, .27, .44, 1); woven(-2.9, 1.9, 1.70, .19, .31, 2)
b.make('pavilion'); placed(mark, PM)
