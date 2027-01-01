# ---------- clapboard houses ----------
# House frame: the front is y = 0 and looks towards -y, x runs 0..W, the garden is at z = 0.
FLOOR = .62
def lamp(name, loc, e, col=(1., .62, .30), r=.06):
    l = bpy.data.lights.new(name, 'POINT'); l.energy = e; l.color = col; l.shadow_soft_size = r; o = bpy.data.objects.new(name, l); o.location = loc; C.objects.link(o); return o
class Side:
    """one outside wall: boards laid over each other around its openings. u along it, d outwards."""
    def __init__(s, b, p0, p1): s.b = b; s.p = Vector((*p0, 0)); q = Vector((*p1, 0)) - s.p; s.L = q.length; s.u = q / s.L; s.n = Vector((s.u.y, -s.u.x, 0)); s.rot = Euler((0, 0, math.atan2(s.u.y, s.u.x)))
    def at(s, u, d, z): return s.p + s.u * u + s.n * d + Vector((0, 0, z))
    def put(s, mat, u, d, z, size, rot=None): s.b.box(mat, s.at(u, d, z), size, rot or s.rot)
    def boards(s, mat, z0, top, ops, near=True, exp=.108):
        """top(u) is the height of the wall; each course is a tilted board with a shadow under its lip"""
        for (u0, u1, v0, v1) in ops:                                           # where a course stops short of a sill or a head
            for a, c_ in ((z0 + math.floor((v0 - z0) / exp) * exp, v0 + .03), (v1 - .03, z0 + math.ceil((v1 - z0) / exp) * exp)): s.b.add(mat, [s.at(u0 - .01, .010, a), s.at(u1 + .01, .010, a), s.at(u1 + .01, .010, c_), s.at(u0 - .01, .010, c_)], [(0, 1, 2, 3)], [[(u0, 0), (u1, 0), (u1, .1), (u0, .1)]])
        z = z0; us = np.linspace(0, s.L, 161); tops = np.array([top(u) for u in us]); zt = tops.max()
        while z < zt - .01:
            e = z + exp; k = tops > z + .03
            if not k.any(): break
            a, c_ = us[k][0], us[k][-1]; spans = [(a, c_)]
            for (u0, u1, v0, v1) in ops:
                if v1 > z + .02 and v0 < e - .02: spans = [q for (x, y) in spans for q in ((x, min(y, u0)), (max(x, u1), y)) if q[1] - q[0] > .01]
            for x, y in spans:
                cut = [x]
                while near and y - cut[-1] > 4.6: cut.append(cut[-1] + rnd.uniform(2., 4.2))
                cut.append(y); full = us[tops >= e]                            # under a gable a course is a trapezium: break it where the slope begins
                if len(full): cut = sorted(set(cut + [v for v in (full[0], full[-1]) if x + .01 < v < y - .01]))
                else: cut = sorted(set(cut + [v for v in (float(us[tops.argmax()]),) if x + .01 < v < y - .01]))
                for p, q in zip(cut, cut[1:]):
                    g = .0015 if q < y else 0; q -= g; d0, d1 = .024 + rnd.gauss(0, .0012), .008; o_ = rnd.random() * 9; zt0, zt1 = (min(e, max(z + .004, float(np.interp(v, us, tops)))) for v in (p, q)); s.b.add(mat, [s.at(p, d0, z), s.at(q, d0, z), s.at(q, d1, zt1), s.at(p, d1, zt0), s.at(p, 0, z), s.at(q, 0, z)], [(0, 1, 2, 3), (4, 5, 1, 0)], [[(p + o_, 0), (q + o_, 0), (q + o_, .1), (p + o_, .1)], [(p, 0), (q, 0), (q, .02), (p, .02)]])
            z = e
    def window(s, um, z, w=.82, h=1.45, trim='trimwhite', shut=None, muntin=1, glass='glasslit'):
        """a sash window: casing, sill, two sashes, curtains inside"""
        P = s.put; c = .105; P(trim, um - w / 2 - c / 2, .022, z + h / 2, (c, .05, h)); P(trim, um + w / 2 + c / 2, .022, z + h / 2, (c, .05, h)); P(trim, um, .026, z + h + .07, (w + 2 * c + .04, .06, .14)); P(trim, um, .05, z + h + .155, (w + 2 * c + .12, .13, .035)); P(trim, um, .045, z - .03, (w + 2 * c + .06, .13, .055)); P(trim, um, .02, z - .10, (w + 2 * c - .04, .03, .09))
        for a, c_, d in ((z, z + h * .52, -.055), (z + h * .48, z + h, -.022)):
            m_ = (a + c_) / 2; t_ = .046
            for q in (-1, 1): P(trim, um + q * (w / 2 - t_ / 2), d, m_, (t_, .034, c_ - a))
            for q in (a + t_ / 2 + .006, c_ - t_ / 2): P(trim, um, d, q, (w, .034, t_ + (.02 if q < m_ else 0)))
            for k in range(muntin): P(trim, um - w / 2 + (k + 1) * w / (muntin + 1), d, m_, (.018, .028, c_ - a))
            if muntin > 1: P(trim, um, d, m_, (w, .028, .018))
        s.b.add(glass, [s.at(um - w / 2, -.062, z), s.at(um + w / 2, -.062, z), s.at(um + w / 2, -.062, z + h), s.at(um - w / 2, -.062, z + h)], [(0, 1, 2, 3)], [[(0, 0), (1, 0), (1, 1), (0, 1)]])
        for q in (-1, 1): s.b.add('dark', [s.at(um + q * w / 2, .0, z), s.at(um + q * w / 2, -.08, z), s.at(um + q * w / 2, -.08, z + h), s.at(um + q * w / 2, .0, z + h)], [(0, 1, 2, 3)], [[(0, 0)] * 4])
        if shut:
            for q in (-1, 1):
                x = um + q * (w / 2 + c + .215); P(shut, x, .035, z + h / 2, (.40, .02, h + .04))
                for v in (-1, 1): P(shut, x + v * .178, .05, z + h / 2, (.045, .03, h + .04))
                for v in (z + .03, z + h * .48, z + h - .03): P(shut, x, .05, v, (.32, .03, .07))
                for k in range(int(h / .052)): s.b.box(shut, s.at(x, .048, z + .07 + k * .052), (.315, .008, .048), Euler((.6, 0, s.rot.z)))
        return (um - w / 2 - c + .01, um + w / 2 + c - .01, z - .13, z + h + .165)
    def door(s, um, z, mat, trim='trimwhite', w=.92, h=2.08):
        P = s.put; c = .12; [P(trim, um + q * (w / 2 + c / 2), .025, z + h / 2, (c, .06, h)) for q in (-1, 1)]; P(trim, um, .03, z + h + .09, (w + 2 * c + .06, .07, .18)); P(trim, um, .06, z + h + .195, (w + 2 * c + .16, .16, .04)); P(mat, um, -.05, z + h / 2, (w, .04, h)); P('concrete', um, .05, z - .02, (w + .1, .25, .05))
        s.b.add('glasslit', [s.at(um - .27, -.026, z + 1.12), s.at(um + .27, -.026, z + 1.12), s.at(um + .27, -.026, z + 1.88), s.at(um - .27, -.026, z + 1.88)], [(0, 1, 2, 3)], [[(0, 0), (1, 0), (1, 1), (0, 1)]])
        for q in (-1, 1): P(mat, um + q * .30, -.022, z + 1.5, (.06, .03, .84)); P(mat, um + q * .215, -.022, z + .52, (.05, .025, .80)); P(mat, um + q * .03, -.022, z + .52, (.05, .025, .80))
        for q in (1.09, 1.5, 1.91): P(mat, um, -.022, z + q, (.62 if q != 1.5 else .55, .03, .06 if q != 1.5 else .02))
        for q in (.12, .93): P(mat, um, -.022, z + q, (.50, .025, .06))
        lathe(s.b, 'brass_', s.at(um + w / 2 - .09, -.01, z + 1.0), [(0, -.03), (.03, -.015), (.033, 0), (.03, .015), (0, .03)], 10); return (um - w / 2 - c + .01, um + w / 2 + c - .01, z - .05, z + h + .20)
def course_roof(b, mat, e0, e1, r0, r1, exp=.143, th_=.10, near=True):
    """a roof plane from its eave (e0, e1) to its ridge (r0, r1), in courses of shingles"""
    e0, e1, r0, r1 = (Vector(q) for q in (e0, e1, r0, r1)); H_ = ((r0 + r1) / 2 - (e0 + e1) / 2).length; n = max(2, int(H_ / exp)); up = (e1 - e0).cross(r0 - e0).normalized(); up = up if up.z > 0 else -up; L = (e1 - e0).length; o_ = rnd.randrange(60)
    for i in range(n):
        f0, f1 = i / n, (i + 1.) / n; p = [e0.lerp(r0, f0), e1.lerp(r1, f0), e1.lerp(r1, f1), e0.lerp(r0, f1)]; l0 = .013; a, c_ = (p[0] - e0).dot((e1 - e0) / L), (p[1] - e0).dot((e1 - e0) / L); V = [p[0] + up * l0, p[1] + up * l0, p[2] + up * .002, p[3] + up * .002, p[0], p[1]]; b.add(mat, V, [(0, 1, 2, 3), (4, 5, 1, 0)], [[(a, i + o_ + .01), (c_, i + o_ + .01), (c_, i + o_ + .99), (a, i + o_ + .99)], [(a, i + o_ + .01), (c_, i + o_ + .01), (c_, i + o_ + .02), (a, i + o_ + .02)]])
    dn = -up * th_; b.add('ceiling' if False else 'trimwhite', [e0, e1, r1, r0, e0 + dn, e1 + dn, r1 + dn, r0 + dn], [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (3, 0, 4, 7)], [[(0, 0), (L, 0), (L, H_), (0, H_)], [(0, 0), (L, 0), (L, .1), (0, .1)], [(0, 0), (H_, 0), (H_, .1), (0, .1)], [(0, 0), (H_, 0), (H_, .1), (0, .1)]])
def board(b, mat, p, q, w, h, up=(0, 0, 1)):
    """a straight board from p to q, w across and h deep"""
    p, q = Vector(p), Vector(q); d = (q - p); L = d.length; d /= L; s = d.cross(Vector(up)).normalized(); v = s.cross(d); R = Matrix((d, s, v)).transposed(); b.box(mat, (p + q) / 2, (L, w, h), R.to_euler())
def chimney(b, x, y, z0, z1, w=.62, d=.46):
    b.box('chimney', (x, y, (z0 + z1) / 2), (w, d, z1 - z0)); b.box('chimney', (x, y, z1 + .04), (w + .10, d + .10, .10)); b.box('chimney', (x, y, z1 + .13), (w + .04, d + .04, .09)); b.box('concrete', (x, y, z1 + .20), (w + .02, d + .02, .05))
    for q in (-1, 1): lathe(b, 'terra', (x + q * w * .22, y, z1 + .21), [(.11, 0), (.11, .30), (.09, .30), (.09, .05)], 12)
def turned(b, mat, x, y, z0, z1, r=.060):
    """a porch post: square at both ends, turned between"""
    H_ = z1 - z0; b.box(mat, (x, y, z0 + .46), (.125, .125, .92)); b.box(mat, (x, y, z1 - .16), (.125, .125, .32)); b.box(mat, (x, y, z0 + .04), (.17, .17, .08)); b.box(mat, (x, y, z1 - .02), (.18, .18, .05)); h = H_ - .92 - .32; lathe(b, mat, (x, y, z0 + .92), [(.060, 0), (.045, .02), (.062, .05), (.040, .08), (.050, .14), (.062, h * .35), (.050, h * .70), (.040, h - .14), (.062, h - .10), (.040, h - .06), (.060, h - .02), (.060, h)], 18)
def rail(b, mat, p, q, z0, near=True, z1=None, top=.90):
    p, q = Vector((*p, z0)), Vector((*q, z0 if z1 is None else z1)); L = (q - p).length; up = Vector((0, 0, 1)); board(b, mat, p + up * top, q + up * top, .075, .045); board(b, mat, p + up * (top - .055), q + up * (top - .055), .04, .06); board(b, mat, p + up * .11, q + up * .11, .045, .065); n = max(2, int(L / (.105 if near else .16)))
    for i in range(1, n): c = p.lerp(q, i / n); b.box(mat, c + up * (top * .5 + .04), (.032, .032, top - .17))
MARKS = {}
def house(name, side, s0, W, D, front, eave=4.75, pitch=.86, wall='clapcream', trim='trimwhite', roof='shingle', shut=None, door='doorred', porch=(0., 1.), step=.5, near=2, chim=(.62, .55), ell=True, seed=0, style='gable', lit=1.):
    """near: 2 all the detail, 1 less, 0 little. porch: which part of the front it covers. step: where its steps are"""
    r = random.Random(90 + seed); b = Lane(); rnd.seed(900 + seed); nr_ = near > 0; over = .34; zg = float(gz(CURR + front if side > 0 else CURL - front, s0 + W / 2)) - .02; wx = lambda x, y, z: (GMH @ Vector((x, y, z)))
    tx = CURR + front + float(bend(s0 + W / 2)) if side > 0 else CURL - front + float(bend(s0 + W / 2)); GMH = Matrix.Translation((tx, s0 + W if side > 0 else s0, zg)) @ Matrix.Rotation(-math.pi / 2 if side > 0 else math.pi / 2, 4, 'Z')
    zb = .50; ridge = eave + W / 2 * pitch
    if style == 'gable': ftop = lambda u: min(eave + u * pitch, eave + (W - u) * pitch); stop = lambda u: eave
    else: ridge = eave + D / 2 * pitch; ftop = lambda u: eave; stop = lambda u: min(eave + u * pitch, eave + (D - u) * pitch)
    F, R_, L_, K = Side(b, (0, 0), (W, 0)), Side(b, (W, 0), (W, D)), Side(b, (0, D), (0, 0)), Side(b, (W, D), (0, D))
    b.box('stonebase', (W / 2, D / 2, zb / 2 - .5), (W - .06, D - .06, zb + 1.)); b.box('dark', (W / 2, D / 2, eave / 2 + .2), (W - .24, D - .24, eave - .5))
    vis = (F, R_) if side > 0 else (F, L_); p0, p1 = porch[0] * W, porch[1] * W; has = p1 - p0 > .5; z1_, z2_ = FLOOR + .80, FLOOR + 2.85 if eave > 4.2 else 99
    # openings
    fo = []; n2 = 2 if W < 7.6 else 3; dx = p0 + (p1 - p0) * step if has else W * step
    fo.append(F.door(dx, FLOOR + .02, door, trim))
    for u in ([W * .20, W * .50, W * .80] if W > 6 else [W * .25, W * .75]):
        if abs(u - dx) > 1.25: fo.append(F.window(u, FLOOR + .62, .86, 1.55, trim, None if has else shut, 1))
    if z2_ < 90:
        for k in range(n2): fo.append(F.window(W * (k + .5) / n2 if n2 == 3 else W * (.30 + .40 * k), z2_ + .18, .80, 1.35, trim, shut, 1))
    if style == 'gable' and ridge - eave > 2.2: fo.append(F.window(W / 2, eave + .62, .52, .85, trim, None, 1))
    F.boards(wall, zb, ftop, fo, nr_)
    for s in vis[1:]:
        so = []; n = max(2, int(D / 2.9))
        for k in range(n):
            u = D * (k + .5) / n + r.uniform(-.25, .25)
            if r.random() < .88: so.append(s.window(u, FLOOR + .62, .82, 1.45, trim, shut if r.random() < 9 else None, 1))
            if z2_ + 1.75 < eave and r.random() < .9: so.append(s.window(u, z2_ + .18, .80, 1.30, trim, shut, 1))
        s.boards(wall, zb, stop, so, nr_)
        if near > 1: s.window(D * .22, .14, .62, .26, 'trimold', None, 1, 'dark'); s.put('shutblack', D * .36, .07, 1.75, (.20, .13, .30)); b.log('blackiron', s.at(D * .36, .05, 1.9), s.at(D * .36, .05, 3.6), .018, 6, 'blackiron', 0)
    for s in (R_, L_, K):
        if s not in vis: s.b.add(wall, [s.at(0, 0, zb), s.at(s.L, 0, zb), s.at(s.L, 0, eave), s.at(0, 0, eave)], [(0, 1, 2, 3)], [[(0, 0), (s.L, 0), (s.L, eave), (0, eave)]])
    for x, y in ((0, 0), (W, 0), (W, D), (0, D)): b.box(trim, (x + (.02 if x == 0 else -.02) * -1, y + (.02 if y == 0 else -.02) * -1, (zb + eave) / 2), (.135, .135, eave - zb))
    b.box(trim, (W / 2, D / 2, zb - .03), (W + .07, D + .07, .15))                                    # the water table
    # roof
    if style == 'gable':
        for sx, xe, xr in ((-1, -over, W / 2), (1, W + over, W / 2)): ze = eave - over * pitch; course_roof(b, roof, (xe, -over, ze + .12), (xe, D + over, ze + .12), (xr, -over, ridge + .12), (xr, D + over, ridge + .12)); board(b, trim, (xe, -over + .015, ze + .01), (xr, -over + .015, ridge + .01), .03, .20, (0, 0, 1)); board(b, trim, (xe + .06 * -sx, -.03, ze - .10), (xr, -.03, ridge - .15), .05, .22)
        for xe in (-over - .05, W + over + .05): ze = eave - over * pitch; tube(b, 'trimold', [(xe, -over, ze + .05), (xe, D + over, ze + .03)], .055, 8); cn = W + .05 if xe > 0 else -.05; tube(b, 'trimold', [(xe, -.10, ze + .02), (xe, -.10, ze - .10), (cn, -.10, ze - .40), (cn, -.10, .15), (cn + .2 * np.sign(xe), -.16, .08)], .036, 8)
        b.box(roof, (W / 2, D / 2, ridge + .135), (.22, D + 2 * over, .03)); b.box(trim, (-over * .5, D / 2, eave - .14), (over, D + .5, .03)); b.box(trim, (W + over * .5, D / 2, eave - .14), (over, D + .5, .03))
    else:
        for ye in (-over, D + over): ze = eave - over * pitch; course_roof(b, roof, (-over, ye, ze + .12), (W + over, ye, ze + .12), (-over, D / 2, ridge + .12), (W + over, D / 2, ridge + .12)); tube(b, 'trimold', [(-over, ye + (-.05 if ye < 0 else .05), ze + .05), (W + over, ye + (-.05 if ye < 0 else .05), ze + .03)], .055, 8)
        for xe in (-over + .015, W + over - .015):
            for ye in (-over, D + over): board(b, trim, (xe, ye, eave - over * pitch + .01), (xe, D / 2, ridge + .01), .03, .20)
        b.box(roof, (W / 2, D / 2, ridge + .135), (W + 2 * over, .22, .03)); b.box(trim, (W / 2, -over * .5, eave - .14), (W + .5, over, .03))
    zr = ridge - (abs(chim[0] - .5) * W * pitch if style == 'gable' else abs(chim[1] - .5) * D * pitch); chimney(b, W * chim[0], D * chim[1], zr - .5, ridge + .75)
    # porch
    if has:
        PD = 2.05; x0, x1 = p0 - .05, p1 + .05; zc, zf = FLOOR + 2.42, FLOOR + 2.72; zw = zf + .62; b.box('porchgrey', ((x0 + x1) / 2, -PD / 2, FLOOR - .03), (x1 - x0, PD, .05))
        for k in range(int((x1 - x0) / .09)): b.box('porchgrey', (x0 + .045 + k * .09, -PD / 2 - .02, FLOOR + .002), (.084, PD + .04, .018), None, .0006)
        b.box(trim, ((x0 + x1) / 2, -PD + .03, FLOOR - .15), (x1 - x0 - .02, .04, .22)); [b.box(trim, (q, -PD / 2, FLOOR - .15), (.04, PD, .22)) for q in (x0 + .03, x1 - .03)]; n = max(2, round((x1 - x0) / 2.3)); px = [x0 + .12 + (x1 - x0 - .24) * k / n for k in range(n + 1)]; gap = min(range(n), key=lambda k: abs((px[k] + px[k + 1]) / 2 - dx))
        for x in px: turned(b, trim, x, -PD + .14, FLOOR, zc + .02); b.box('concrete', (x, -PD + .14, .1), (.26, .26, .9))
        for x in (px[0], px[-1]): b.box(trim, (x, -.06, (FLOOR + zc) / 2), (.11, .09, zc - FLOOR))
        for k in range(n):
            if k != gap: rail(b, trim, (px[k] + .06, -PD + .14), (px[k + 1] - .06, -PD + .14), FLOOR, near > 0)
        for x in (px[0], px[-1]): rail(b, trim, (x, -PD + .2), (x, -.08), FLOOR, near > 0)
        b.box(trim, ((x0 + x1) / 2, -PD + .14, (zc + zf) / 2), (x1 - x0 - .06, .14, zf - zc)); [b.box(trim, (q, -PD / 2, (zc + zf) / 2), (.14, PD - .2, zf - zc)) for q in (px[0], px[-1])]; b.box('ceiling', ((x0 + x1) / 2, -PD / 2, zf - .03), (x1 - x0 - .2, PD - .1, .03))
        for x in px:                                                            # sawn brackets
            for q in (-1, 1):
                if x0 + .1 < x + q * .3 < x1 - .1: slab_poly(b, trim, [(.06, 0), (.34, 0), (.30, -.05), (.20, -.07), (.15, -.12), (.13, -.20), (.10, -.28), (.06, -.34)], (x, -PD + .16, zc), (q, 0, 0), (0, 0, 1), (0, -.035, 0))
        o = .26; A_, B_, C_, D_ = (x0 - o, -PD - o, zf), (x1 + o, -PD - o, zf), (x1 - .75, 0, zw), (x0 + .75, 0, zw); course_roof(b, roof, A_, B_, D_, C_, .13, .09); course_roof(b, roof, (x1 + o, -PD - o, zf), (x1 + o, 0, zf), (x1 - .75, -.02, zw), (x1 - .75, 0, zw), .13, .09); course_roof(b, roof, (x0 - o, 0, zf), (x0 - o, -PD - o, zf), (x0 + .75, 0, zw), (x0 + .75, -.02, zw), .13, .09); tube(b, 'trimold', [(x0 - o, -PD - o - .05, zf - .03), (x1 + o, -PD - o - .05, zf - .05)], .05, 8)
        # lattice under the floor, steps, their rails
        for q0, q1 in [((x0 + .05, -PD + .05), (px[gap], -PD + .05)), ((px[gap + 1], -PD + .05), (x1 - .05, -PD + .05)), ((x1 - .04, -PD + .05), (x1 - .04, 0)), ((x0 + .04, 0), (x0 + .04, -PD + .05))]:
            p, q = Vector((*q0, 0)), Vector((*q1, 0)); L = (q - p).length; hL = FLOOR - .26; u = (q - p) / max(L, .01)
            if L < .3: continue
            if near:
                for k in range(int(-hL / .105), int(L / .105)):
                    for sg in (1, -1):
                        a, c_ = k * .105, k * .105 + hL; za, zc_ = (0., hL) if sg > 0 else (hL, 0.); f0, f1 = max(0, -a / hL), min(1, (L - a) / hL)
                        if f1 - f0 > .05: board(b, 'lattice', p + u * (a + hL * f0) + Vector((0, 0, za + (zc_ - za) * f0)), p + u * (a + hL * f1) + Vector((0, 0, za + (zc_ - za) * f1)), .007, .030)
                board(b, 'lattice', p + Vector((0, 0, .03)), q + Vector((0, 0, .03)), .03, .07); board(b, 'lattice', p + Vector((0, 0, hL)), q + Vector((0, 0, hL)), .03, .05)
        b.add('dark', [(x0 + .2, -PD + .3, -.2), (x1 - .2, -PD + .3, -.2), (x1 - .2, -PD + .3, FLOOR - .1), (x0 + .2, -PD + .3, FLOOR - .1)], [(0, 1, 2, 3)], [[(0, 0)] * 4]); g0, g1 = px[gap] + .1, px[gap + 1] - .1; gm = min(max(dx, g0 + .65), g1 - .65); g0, g1 = gm - .65, gm + .65
        for k in range(4): zt = FLOOR * (3 - k) / 4 + .0; yy = -PD - .29 * (k + .5) + .0; b.box('porchgrey', (gm, yy, FLOOR * (4 - k - 1) / 4 + .12), (1.36, .33, .04), None, .002); b.box(trim, (gm, yy - .13, FLOOR * (4 - k - 1) / 4 + .03), (1.30, .02, .15))
        for x in (g0, g1): b.box(trim, (x, -PD - 1.12, .46), (.10, .10, 1.02)); b.box(trim, (x, -PD - 1.12, .985), (.14, .14, .04)); rail(b, trim, (x, -PD - 1.10), (x, -PD + .08), .02, near > 0, FLOOR, .88)
        zl = zf - .06; lathe(b, 'lampglass', ((x0 + x1) / 2, -PD * .5, zl - .16), [(0, 0), (.07, .012), (.11, .05), (.115, .09), (.09, .13), (.05, .15)], 20); lathe(b, 'brass_', ((x0 + x1) / 2, -PD * .5, zl - .02), [(.05, -.01), (.10, .0), (.11, .03), (0, .03)], 18); PL = ((x0 + x1) / 2, -PD * .5, zl - .24); e_ = 75
    else:
        b.box('concrete', (dx, -.6, FLOOR * .5 - .02), (1.7, 1.2, FLOOR)); b.box('concrete', (dx, -1.35, FLOOR * .22), (1.5, .35, FLOOR * .5)); PL = (dx + .72, -.30, FLOOR + 1.95); e_ = 55
    x = dx + .78 if dx < W * .6 else dx - .78; F.put('blackiron', x, .03, FLOOR + 1.78, (.07, .03, .18)); lathe(b, 'lampglass', F.at(x, .11, FLOOR + 1.66), [(.035, 0), (.055, .05), (.06, .14), (.05, .18)], 8); lathe(b, 'blackiron', F.at(x, .11, FLOOR + 1.84), [(.085, 0), (.05, .05), (.015, .09), (0, .10)], 8)     # a lantern beside the door
    F.put('shutblack', x, .07, FLOOR + 1.28, (.20, .11, .28)); MARKS[name + '_chimney'] = tuple(wx(W * chim[0], D * chim[1], ridge + 1.3))
    if lit: lamp(f'lampPorch_{name}', wx(*PL), e_ * lit); lamp(f'lampDoor_{name}', wx(x, -.30, FLOOR + 1.74), 22 * lit)
    if ell:                                                                     # a lower wing behind
        b2 = Side(b, (W - .6, D), (W - .6, D + 5.)) if side > 0 else Side(b, (.6, D + 5.), (.6, D)); op = [b2.window(1.5, 1.2, .8, 1.35, trim), b2.window(3.6, 1.2, .8, 1.35, trim)]; b2.boards(wall, zb, lambda u: 3.1, op, nr_); course_roof(b, roof, (W - .3, D - .05, 3.05), (W - .3, D + 5.3, 3.05), (W / 2, D - .05, 4.9), (W / 2, D + 5.3, 4.9)); course_roof(b, roof, (.3, D - .05, 3.05), (.3, D + 5.3, 3.05), (W / 2, D - .05, 4.9), (W / 2, D + 5.3, 4.9)); b.box('dark', (W / 2, D + 2.5, 1.5), (W - 1.6, 4.9, 2.9))
    b.make('house_' + name, GMH); return GMH
HA = house('A', 1, 18.2, 7.2, 10.5, 10.9, 4.65, .88, 'clapcream', 'trimwhite', 'shingle', None, 'doorred', (.0, 1.), .5, 2, (.58, .62), True, 1)
HB = house('B', 1, 31.6, 7.4, 10.5, 10.6, 4.7, .90, 'clapwhite', 'trimwhite', 'shingle', 'shutblack', 'doorblue', (.0, 1.), .32, 2, (.42, .55), True, 2)
house('C', 1, 48.4, 9.6, 8.2, 10.8, 5.7, .70, 'clapyellow', 'trimwhite', 'shinglebrown', 'shutgreen', 'doorred', (.22, .78), .5, 1, (.16, .5), False, 3, 'side')
house('D', 1, 61.5, 7.6, 10., 10.4, 4.9, .92, 'clapgrey', 'trimwhite', 'shingle', None, 'doorred', (0., 1.), .7, 1, (.60, .5), True, 4)
house('E', 1, 76.5, 8.8, 8., 11., 5.6, .72, 'clapred', 'trimwhite', 'shinglegreen', None, 'doorblue', (.25, .75), .5, 0, (.84, .5), False, 5, 'side')
house('F', 1, 91., 7.4, 10., 10.2, 4.8, .9, 'clapwhite', 'trimwhite', 'shingle', 'shutgreen', 'doorred', (0., 1.), .5, 0, (.5, .6), True, 6)
house('G', 1, 106., 8.6, 9., 10.6, 5.1, .8, 'clapsage', 'trimwhite', 'shinglebrown', None, 'doorred', (0., 1.), .4, 0, (.3, .5), False, 7)
house('H', 1, 122., 7.6, 10., 10.6, 4.8, .9, 'clapcream', 'trimwhite', 'shingle', None, 'doorred', (0., 1.), .5, 0, (.5, .6), False, 8)
for i, (s0, W_, D_, fr_, ev, pt_, wl_, rf, sh_, st) in enumerate(((34.5, 7.4, 10., 15.5, 4.8, .9, 'clapwhite', 'shingle', 'shutgreen', 'gable'), (50., 9.4, 8., 14.8, 5.7, .70, 'clapgrey', 'shingle', 'shutblack', 'side'), (66., 7.5, 10., 14.4, 4.8, .9, 'clapcream', 'shinglebrown', None, 'gable'), (88., 9., 8.4, 14.4, 5.6, .72, 'clapwhite', 'shingle', 'shutblack', 'side'), (104., 7.6, 10., 14., 4.9, .9, 'clapyellow', 'shingle', None, 'gable'), (122., 8., 10., 14., 4.9, .85, 'clapred', 'shinglegreen', None, 'gable'), (140., 9., 8., 13., 5.6, .7, 'clapwhite', 'shingle', None, 'side'))): house(f'L{i}', -1, s0, W_, D_, fr_, ev, pt_, wl_, 'trimwhite', rf, sh_, 'doorred', (0., 1.) if st == 'gable' else (.2, .8), .5, 1 if s0 < 70 else 0, (.5, .6), False, 20 + i, st)
rnd.seed(77)
