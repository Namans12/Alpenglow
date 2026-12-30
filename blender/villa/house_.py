# ---------- the villa: garden frame, floor at 0 ----------
hb = Lane(); X0, X1, Y0_, Y1_, EV = -21., -5.45, 24.7, 41., 8.5
def louvres(wl, u, z, w, h, sg, ajar=0.):
    """one leaf of a shutter folded back against the wall; sg says which side of the window it hangs on"""
    an = sg * ajar; e = Euler((0, 0, wl.rot.z - an)); R = e.to_matrix(); base = wl.at(u, .035, z); c = lambda x, y, zz: base + R @ Vector((sg * x, -y, zz)); fr = .062
    for x in (fr / 2, w - fr / 2): hb.box('louvre', c(x, 0, 0), (fr, .038, h), e, .001)
    for zz in (-h / 2 + fr / 2, -.04, h / 2 - fr / 2): hb.box('louvre', c(w / 2, 0, zz), (w - 2 * fr, .036, fr * (1.2 if zz < 0 else 1)), e, .001)
    n = int((h - 3 * fr) / .058)
    for k in range(n):
        zz = -h / 2 + fr * 1.5 + (k + .5) * (h - 3 * fr) / n
        if abs(zz + .04) > .055: hb.box('louvre', c(w / 2, 0, zz), (w - 2 * fr, .052, .010), Euler((math.radians(38) + rnd.uniform(-.05, .05), 0, e.z), 'XYZ'))
def window(wl, uc, a, c, w=1.18, hood=True, closed=False, ajar=None):
    h, z = c - a, (a + c) / 2; u0, u1 = uc - w / 2, uc + w / 2
    wl.b.add('salon', [wl.at(u0, -.29, a), wl.at(u1, -.29, a), wl.at(u1, -.29, c), wl.at(u0, -.29, c)], [(0, 1, 2, 3)], [[(0, 0), (1, 0), (1, 1), (0, 1)]])
    for q in (u0 + .04, u1 - .04): wl.put('frame', q, -.23, z, (.08, .07, h))
    for q in (a + .045, c - .04): wl.put('frame', uc, -.23, q, (w - .16, .07, .085))
    wl.put('frame', uc, -.225, z, (.085, .075, h - .17))
    for k in (1, 2, 3): wl.put('frame', uc, -.24, a + k * h / 4, (w - .16, .035, .032))
    s = .17
    for q in (u0 - s / 2, u1 + s / 2): wl.put('trim', q, .015, z, (s, .09, h + .02), .003)
    wl.put('trim', uc, .015, c + s / 2, (w + 2 * s, .09, s), .003); wl.put('trim', uc, .07, a - .055, (w + 2 * s + .14, .24, .11), .004)
    if hood: wl.put('trim', uc, .10, c + s + .05, (w + 2 * s + .20, .26, .07), .004); wl.put('trim', uc, .06, c + s - .01, (w + 2 * s + .08, .16, .05), .003)
    lw = w / 2 + .05
    for sg in (-1, 1): louvres(wl, uc + sg * (w / 2 + s * .55), z, lw, h + .06, sg, rnd.uniform(.04, .16) if ajar is None else ajar)
LO, HI = (1.15, 3.0), (5.15, 6.95); fu = [X1 - q for q in (2.25, 6.25, 10.25, 14.)]; ops = [(X1 - X0 - (X1 - q) - .59, X1 - X0 - (X1 - q) + .59, a, c) for q in fu for a, c in (LO, HI)]
WF = Wall(hb, 'villa', (X0, Y0_), (X1, Y0_), 0., EV, ops, .3)
for o in ops: window(WF, (o[0] + o[1]) / 2, o[2], o[3])
su = [2.1, 5.1, 11.6, 14.4]; dr = 8.3; sops = [(q - .55, q + .55, a, c) for q in su for a, c in (LO, HI)] + [(dr - .75, dr + .75, .36, 3.05), (dr - .62, dr + .62, 4.62, 6.95)]
WS = Wall(hb, 'villa', (X1, Y0_), (X1, Y1_), 0., EV, sops, .3)
for o in sops[:8]: window(WS, (o[0] + o[1]) / 2, o[2], o[3], 1.10)
window(WS, dr, 4.62, 6.95, 1.24)                                             # balcony door
u0, u1, a, c = sops[8]; WS.put('trim', dr, .02, c + .14, (2.1, .14, .28), .004); WS.put('trim', dr, .12, c + .31, (2.36, .34, .09), .004)
for q in (u0 - .13, u1 + .13): WS.put('trim', q, .02, (a + c) / 2, (.26, .14, c - a), .004)
for sg in (-1, 1):
    x = dr + sg * .37; WS.put('door', x, -.2, (a + c) / 2, (.72, .07, c - a))
    for k in range(3): WS.put('door', x, -.155, a + (k + .5) * (c - a) / 3, (.50, .03, (c - a) / 3 - .16))
for k in range(2): hb.box('stone', WS.at(dr, .45 + .32 * (1 - k) * .5, .09 + .18 * k), (2.5 - .3 * k, 1.2 - .34 * k, .18), WS.rot, .006)
bz = 4.42                                                                    # balcony: slab on scrolled brackets, wrought iron rail
hb.box('stone', WS.at(dr, .45, bz), (2.7, 1.0, .14), WS.rot, .005); hb.box('stone', WS.at(dr, .43, bz - .10), (2.5, .9, .08), WS.rot, .004)
for sg in (-1, 1): slab_poly(hb, 'stone', [(0, 0), (.78, 0), (.76, -.10), (.45, -.20), (.24, -.42), (.12, -.60), (0, -.62)], WS.at(dr + sg * .95 - .09, .0, bz - .14), WS.n, (0, 0, 1), WS.d * .18)
R0 = [WS.at(dr - 1.26, .04, 0), WS.at(dr - 1.26, .88, 0), WS.at(dr + 1.26, .88, 0), WS.at(dr + 1.26, .04, 0)]
for zz in (bz + .14, bz + .98): tube(hb, 'iron', [tuple(q + Vector((0, 0, zz))) for q in R0], .018 if zz > 5 else .012, 6)
for q0, q1 in zip(R0, R0[1:]):
    n = max(2, int((q1 - q0).length / .115))
    for k in range(n + 1):
        q = q0.lerp(q1, k / n); hb.box('iron', q + Vector((0, 0, bz + .52)), (.013, .013, .9))
        if k < n: r_ = .045; cen = q0.lerp(q1, (k + .5) / n); dv = (q1 - q0).normalized(); tube(hb, 'iron', [tuple(cen + dv * r_ * math.cos(w_) + Vector((0, 0, bz + .86 + r_ * math.sin(w_)))) for w_ in np.arange(8) * .785], .005, 4, True)
# base course, corner stones, eaves
for wl in (WF, WS): L = wl.L; wl.put('wallstone', L / 2, .02, .32, (L + .08, .10, .64), .006); wl.put('trim', L / 2, .03, .66, (L + .10, .13, .06), .003); wl.put('trim', L / 2, .02, 4.18, (L + .06, .08, .15), .003); wl.put('trim', L / 2, .06, EV - .24, (L + .12, .16, .16), .003); wl.put('trim', L / 2, .13, EV - .10, (L + .28, .30, .12), .003)
OV, RISE, HALF = .95, 3.25, (Y1_ - Y0_) / 2; sl = math.hypot(HALF, RISE); cs, sn = HALF / sl, RISE / sl; drop = OV * RISE / HALF; ze = EV - drop + .18
def hipped(name, o, u, v, L, seed):
    H_ = (HALF + OV) / cs; ob = tiles(name, o, u, v, L, H_, seed, .20, .33, .05); me = ob.data; n = len(me.vertices); P = np.zeros(n * 3, 'f4'); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); O, U_, V_ = (np.array(q, float) for q in (o, u, v)); uu, vv = (P - O) @ U_, np.clip((P - O) @ V_, 0, None); lo, hi = vv * cs, L - vv * cs; mid = L / 2
    lo, hi = np.minimum(lo, mid), np.maximum(hi, mid); P = P + (np.clip(uu, lo, hi) - uu)[:, None] * U_; me.vertices.foreach_set('co', P.astype('f4').ravel()); me.update(); ob.matrix_world = GM; O_, U, V = Vector(o), Vector(u), Vector(v); dn = Vector((0, 0, -.05)); ins = H_ * cs
    hb.add('wood', [O_ + dn, O_ + U * L + dn, O_ + U * (L - min(ins, mid)) + V * H_ + dn, O_ + U * min(ins, mid) + V * H_ + dn], [(0, 1, 2, 3)], [[(0, 0), (L, 0), (L, H_), (0, H_)]])
    for k in range(int(L / .52) + 1): e = O_ + U * min(L - .05, k * .52 + .05) + dn * 2.4; hb.box('wood', e + V * .62, (.085, 1.25, .12) if abs(U.x) > .5 else (1.25, .085, .12), Euler((math.atan2(sn, cs), 0, 0)) if abs(U.x) > .5 else Euler((0, math.atan2(sn, cs), 0)))
    tube(hb, 'gutter', [tuple(O_ + U * q - V * .06 + dn * 1.2) for q in np.linspace(0, L, 24)], .075, 8)
hipped('roofF', (X0 - OV, Y0_ - OV, ze), (1, 0, 0), (0, cs, sn), X1 - X0 + 2 * OV, 3); hipped('roofS', (X1 + OV, Y0_ - OV, ze), (0, 1, 0), (-cs, 0, sn), Y1_ - Y0_ + 2 * OV, 4)
cr = lambda q: (X1 + OV - q, Y0_ - OV + q, ze + q * RISE / HALF + .07)
for k in range(24): tube(hb, 'terracotta', [cr(k * .36), cr(k * .36 + .40)], (.125, .105), 10)
px_ = X1 - .42; tube(hb, 'gutter', [(px_, Y0_ - OV + .02, ze - .10), (px_, Y0_ - OV + .05, ze - .32), (px_, Y0_ - .12, EV - .62), (px_, Y0_ - .10, EV - 1.), (px_, Y0_ - .10, 1.), (px_, Y0_ - .10, .16), (px_, Y0_ - .34, .10)], .052, 10)
for zz in (1.4, 3.4, 5.4, 7.2): tube(hb, 'iron', [(px_ + .06 * math.cos(q), Y0_ - .10 + .06 * math.sin(q), zz) for q in np.arange(10) * .628], .012, 5, True)
chx, chy = -11.6, 27.9; zc = EV + (chy - Y0_) * RISE / HALF; rough_box(hb, 'villa2', chx - .48, chx + .48, chy - .36, chy + .36, zc - .4, zc + 1.45, .03, .008, .12); hb.box('trim', (chx, chy, zc + 1.48), (1.16, .92, .10), None, .004)
for sx in (-.42, 0, .42):
    for sy in (-.30, .30): hb.box('terracotta', (chx + sx, chy + sy, zc + 1.72), (.12, .12, .38), None, .004)
hb.box('black', (chx, chy, zc + 1.7), (.7, .4, .34)); hb.box('trim', (chx, chy, zc + 1.94), (1.12, .88, .06)); hb.add('tile2', [(chx - .62, chy - .5, zc + 1.97), (chx + .62, chy - .5, zc + 1.97), (chx + .62, chy + .5, zc + 1.97), (chx - .62, chy + .5, zc + 1.97), (chx - .2, chy, zc + 2.3), (chx + .2, chy, zc + 2.3)], [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4)], [[(0, 0)] * 4] * 2 + [[(0, 0)] * 3] * 2); M['tile2'] = M['terracotta']
def lantern(P, n, s=1., power=60., bracket=True):
    """six-sided wrought iron lantern hanging from a wall bracket; P is where the bracket meets the wall, n points out of it"""
    P, n = Vector(P), Vector(n); q = P + n * .46 * s if bracket else P
    if bracket: hb.box('iron', P + n * .012, (.09, .03, .34) if abs(n.y) > .5 else (.03, .09, .34)); tube(hb, 'iron', [tuple(P + Vector((0, 0, -.10))), tuple(P + n * .16 * s + Vector((0, 0, .04))), tuple(P + n * .32 * s + Vector((0, 0, .13))), tuple(q + Vector((0, 0, .10)))], .011, 6); tube(hb, 'iron', [tuple(q + Vector((0, 0, .10))), tuple(q)], .008, 5)
    z0 = q.z - .56 * s; ring = lambda r, z, k0=0.: [(q.x + r * s * math.cos(k * 1.0472 + k0), q.y + r * s * math.sin(k * 1.0472 + k0), z) for k in range(6)]
    a_, b_ = ring(.085, z0 + .02 * s), ring(.135, z0 + .36 * s); hb.add('lampglass', a_ + b_, [(k, (k + 1) % 6, (k + 1) % 6 + 6, k + 6) for k in range(6)], [[(0, 0)] * 4] * 6)
    for u_, v_ in zip(ring(.092, z0 + .01 * s), ring(.142, z0 + .37 * s)): tube(hb, 'iron', [u_, v_], .0075 * s, 5)
    for r, z in ((.092, z0 + .01 * s), (.145, z0 + .37 * s), (.118, z0 + .19 * s)): tube(hb, 'iron', ring(r, z), .009 * s, 5, True)
    lathe(hb, 'iron', (q.x, q.y, z0 + .37 * s), [(.17, 0), (.13, .04), (.07, .10), (.05, .15), (.02, .17), (.012, .22)], 12, s); lathe(hb, 'iron', (q.x, q.y, z0 - .05 * s), [(.004, 0), (.02, .02), (.03, .04), (.09, .06)], 10, s)
    l = bpy.data.lights.new('lampVilla', 'POINT'); l.energy = power; l.color = (1, .58, .25); l.shadow_soft_size = .07; o = bpy.data.objects.new('lampVilla', l); o.location = GM @ (q + n * .20 + Vector((0, 0, -.33 * s))); C.objects.link(o)
lantern((X1 - 4.25, Y0_, 3.55), (0, -1, 0), 1.15, 95.); lantern((X1, Y0_ + dr - 1.5, 3.1), (1, 0, 0), 1., 70.); lantern((X1, Y0_ + dr + 1.5, 3.1), (1, 0, 0), 1., 50.)
hb.make('villa', GM)
