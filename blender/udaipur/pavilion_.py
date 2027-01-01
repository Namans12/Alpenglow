# ---------- the pavilion: four pillars, scalloped arches, a sloping eave ----------
PW = .32; ZS, RISE_, ZT = FZ + 1.86, .98, FZ + 3.12; IN = .10; X0, X1_, Y0_, Y1_ = IN, W - .02, IN, W - .02   # outer faces of the pillars
def pillar(x, y):
    """square shaft with cut corners, a flared foot, a leafy capital and slim half-columns towards the openings"""
    c = (x, y); q = lambda w_, z0, z1, rad=.012, amp=.003, mat='pillar': block(mat, x - w_ / 2, x + w_ / 2, y - w_ / 2, y + w_ / 2, z0, z1, rad, amp, .03)
    q(PW + .09, FZ, FZ + .10); q(PW + .05, FZ + .10, FZ + .17); q(PW + .01, FZ + .17, FZ + .24); q(PW - .025, FZ + .24, ZS - .10); q(PW + .01, ZS - .10, ZS - .04); q(PW + .05, ZS - .04, ZS + .02); q(PW - .005, ZS + .02, ZT)
    for sx, sy in ((1, 0), (-1, 0), (0, 1), (0, -1)):                          # a sunk, framed field on each face, and petals round the foot
        n = Vector((sx, sy, 0)); u = Vector((-sy, sx, 0)); o = Vector((x, y, 0)) + n * ((PW - .025) / 2)
        for a in (-.105, .105): b.box('pillar', o + u * a + Vector((0, 0, (FZ + .30 + ZS - .16) / 2)), ((abs(u.x) * .020 + abs(n.x) * .016), (abs(u.y) * .020 + abs(n.y) * .016), ZS - .16 - FZ - .30), None, .0008)
        for z_ in (FZ + .31, FZ + 1.02, ZS - .17): b.box('pillar', o + Vector((0, 0, z_)), (abs(u.x) * .22 + abs(n.x) * .016, abs(u.y) * .22 + abs(n.y) * .016, .020), None, .0008)
        a0, a1 = o - u * .16, o + u * .16; petals('pillar', (*a0.to_2d(), 0), (*a1.to_2d(), 0), FZ + .335, -.085, .064, n, .020); petals('pillar', (*a0.to_2d(), 0), (*a1.to_2d(), 0), ZS - .10, .075, .064, n, .020)
        X, Z = np.meshgrid(np.linspace(-.095, .095, 40), np.linspace(FZ + 1.04, ZS - .19, 130), indexing='ij'); zz = np.arange(FZ + 1.12, ZS - .24, .145); h = bump_field(scrolls([(0, k, .066) for k in zz], int(x * 7 + y * 3) + sx, .011))(X, Z); P = np.array(o)[None, None] + X[..., None] * np.array(u) + np.stack([0 * Z, 0 * Z, Z], -1); sheet('pillar', P, n, h + .001, np.stack([X, Z], -1))
def colonnette(x, y, z1=None):
    z1 = ZS if z1 is None else z1; H = z1 - FZ; lathe(b, 'pillar', (x, y, FZ), [(.072, 0), (.075, .05), (.055, .07), (.066, .11), (.048, .15), (.060, .20), (.064, .26), (.040, .32), (.036, .36), (.037, H * .55), (.034, H - .34), (.046, H - .32), (.036, H - .29), (.050, H - .22), (.062, H - .16), (.050, H - .12), (.070, H - .05), (.072, H)], 24, 1, 12, .035)
cx = [X0 + PW / 2, X1_ - PW / 2]; cy = [Y0_ + PW / 2, Y1_ - PW / 2]
for x in cx:
    for y in cy:
        pillar(x, y)
        for dx, dy in (((1 if x == cx[0] else -1) * (PW / 2 + .030), 0), (0, (1 if y == cy[0] else -1) * (PW / 2 + .030))): colonnette(x + dx, y + dy)
span = X1_ - X0 - 2 * PW; AWX, AWY = X1_ - X0 - 2 * PW, Y1_ - Y0_ - 2 * PW
for (ox, oy), u, n, wd, sd in (((W / 2 + .04, Y0_ + .035), (1, 0, 0), (0, -1, 0), AWX, 5), ((W / 2 + .04, Y1_ - .035), (-1, 0, 0), (0, 1, 0), AWX, 6), ((X0 + .035, W / 2 + .04), (0, -1, 0), (-1, 0, 0), AWY, 7), ((X1_ - .035, W / 2 + .04), (0, 1, 0), (1, 0, 0), AWY, 8)):
    b.hold = .62; arch_panel('carved', (ox, oy, 0), u, n, wd + .012, wd - .035, ZS, RISE_, ZT, .20, sd); b.hold = None
    # the inner faces are seen through the front arch: carve those too
b.hold = .62
arch_panel('carved', (W / 2 + .04, Y1_ - .035 - .201, 0), (1, 0, 0), (0, -1, 0), AWX + .012, AWX - .035, ZS, RISE_, ZT, .01, 16)
arch_panel('carved', (X1_ - .035 - .201, W / 2 + .04, 0), (0, -1, 0), (-1, 0, 0), AWY + .012, AWY - .035, ZS, RISE_, ZT, .01, 18); b.hold = None
# ceiling, beam, frieze
block('carved', X0 - .02, X1_ + .02, Y0_ - .02, Y1_ + .02, ZT, ZT + .17, .012, .004, .04, sides='xXyY'); b.box('carved', (W / 2 + .04, W / 2 + .04, ZT + .05), (W - .3, W - .3, .06)); lathe(b, 'carved', (W / 2 + .04, W / 2 + .04, ZT + .02), [(.0, -.05), (.06, -.03), (.10, .0), (.22, -.02), (.26, .0), (.40, -.018), (.44, .004)], 48, 1, 12, .03)
for (a0, a1, n) in (((X0 - .03, Y0_ - .022), (X1_ + .03, Y0_ - .022), (0, -1, 0)), ((X0 - .022, Y1_ + .03), (X0 - .022, Y0_ - .03), (-1, 0, 0)), ((X1_ + .022, Y0_), (X1_ + .022, Y1_), (1, 0, 0))): petals('carved', (*a0, 0), (*a1, 0), ZT + .165, .115, .088, n, .028)
# the sloping eave and the brackets that carry it
EO, ED = .84, .36; ZE = ZT + .40; lo = [X0 - .02, X1_ + .02, Y0_ - .02, Y1_ + .02]; inn = [(lo[0], lo[2]), (lo[1], lo[2]), (lo[1], lo[3]), (lo[0], lo[3])]; outr = [(lo[0] - EO, lo[2] - EO), (lo[1] + EO, lo[2] - EO), (lo[1] + EO, lo[3] + EO), (lo[0] - EO, lo[3] + EO)]
block('carved', lo[0], lo[1], lo[2], lo[3], ZT + .17, ZE + .02, .012, .004, .05, sides='xXyY')
for i in range(4):
    a, c_, e, g_ = Vector((*inn[i], ZE)), Vector((*inn[(i + 1) % 4], ZE)), Vector((*outr[(i + 1) % 4], ZE - ED)), Vector((*outr[i], ZE - ED)); nu, nv = 60, 12; s, t2 = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing='ij'); A4 = [np.array(q) for q in (a, c_, e, g_)]; P = (A4[0] * (1 - s)[..., None] + A4[1] * s[..., None]) * (1 - t2)[..., None] + (A4[3] * (1 - s)[..., None] + A4[2] * s[..., None]) * t2[..., None]; P[..., 2] += .05 * np.sin(t2 * math.pi) * -1 + .006 * fbm(s * 5 + i * 3, t2 * 3, 2)
    L = (e - g_).length; seam = .008 * np.exp(-((np.abs((s * L / .62) % 1 - .5) - .5) / .012) ** 2); uv = np.stack([s * L, t2 * .9], -1); sheet('cap', P + [0, 0, .062], (0, 0, 1), -seam, uv, True); sheet('cap', P, (0, 0, 1), 0 * s, uv); E0, E1 = P[:, -1], P[:, -1] + [0, 0, .062]; b.add('cap', np.concatenate([E0, E1]), [(k, k + 1, nu + 2 + k, nu + 1 + k) for k in range(nu)], [[(k * L / nu, 0), ((k + 1) * L / nu, 0), ((k + 1) * L / nu, .06), (k * L / nu, .06)] for k in range(nu)])
BR = [(0, 0), (.58, -.235), (.60, -.29), (.53, -.33), (.45, -.315), (.41, -.37), (.43, -.43), (.35, -.475), (.26, -.445), (.20, -.49), (.21, -.55), (.12, -.60), (0, -.62)]
def strut(p, n): w_ = Vector((-n[1], n[0], 0)) * .075; slab_poly(b, 'carved', [(a, c_ ) for a, c_ in BR], Vector(p) - w_ / 2, n, (0, 0, 1), w_); slab_poly(b, 'carved', [(a * .82 + .02, c_ * .82 - .035) for a, c_ in BR], Vector(p) - w_ * .72, n, (0, 0, 1), w_ * 1.44)
for k in range(5): f_ = lo[0] + .10 + k * (lo[1] - lo[0] - .20) / 4; strut((f_, lo[2], ZE - .01), (0, -1, 0)); strut((lo[0], lo[2] + .10 + k * (lo[3] - lo[2] - .20) / 4, ZE - .01), (-1, 0, 0))
# the parapet over the eave
block('carved', lo[0] + .02, lo[1] - .02, lo[2] + .02, lo[3] - .02, ZE, ZE + .15, .02, .004, .05); block('carved', lo[0] + .10, lo[1] - .10, lo[2] + .10, lo[3] - .10, ZE + .15, ZE + .74, .012, .004, .06); jali('carved', (W / 2 + .04, lo[2] + .062, 0), (1, 0, 0), (0, -1, 0), lo[1] - lo[0] - .22, ZE + .16, ZE + .72, .038, pitch=.15); jali('carved', (lo[0] + .062, W / 2 + .04, 0), (0, -1, 0), (-1, 0, 0), lo[3] - lo[2] - .22, ZE + .16, ZE + .72, .038, cell=.008, pitch=.15)
block('cap', lo[0] - .05, lo[1] + .05, lo[2] - .05, lo[3] + .05, ZE + .73, ZE + .85, .025, .005, .05); petals('cap', (lo[0], lo[2] + .03, 0), (lo[1], lo[2] + .03, 0), ZE + .73, .09, .09)
# pierced railings on the lake side and the far side, with a rounded seat rail
for (ox, oy), u, n, wd in (((W / 2 + .04, Y1_ - .13), (1, 0, 0), (0, -1, 0), AWX), ((X0 + .13, W / 2 + .04), (0, -1, 0), (-1, 0, 0), AWY)):
    jali('carved', (ox, oy, 0), u, n, wd + .02, FZ + .07, FZ + .60); m_ = Vector((ox, oy, 0)); ux, uy = abs(u[0]), abs(u[1])
    for z_, h_, d_ in ((FZ + .035, .07, .13), (FZ + .64, .085, .16)): block('carved', ox - ux * wd / 2 - uy * d_ / 2, ox + ux * wd / 2 + uy * d_ / 2, oy - uy * wd / 2 - ux * d_ / 2, oy + uy * wd / 2 + ux * d_ / 2, z_ - h_ / 2, z_ + h_ / 2, .02, .002, .03)
