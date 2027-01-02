# ---------- canal houses ----------
# House frame: the front is y = 0 and looks towards -y, x runs 0..W, the street is at z = 0.
def sheet(b, mat, pts, y, th=.30, off=0.):
    """a wall cut to an outline, with upright bricks: pts are (x, z)"""
    n = len(pts); V = [(x, y, z) for x, z in pts] + [(x, y + th, z) for x, z in pts]; F = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    b.add(mat, V, F, [[(V[i][0] + off, V[i][2]) for i in F[0]], [(V[i][0] + off, V[i][2]) for i in F[1]]] + [[(V[i][1] + V[i][0], V[i][2]) for i in f] for f in F[2:]])
def sash(b, x0, x1, z0, z1, room, idx, kind, y=.10, trim='trim', near=2, lintel='sandst'):
    """a sliding window: box frame, two sashes, small panes or large, a room behind"""
    w, h, xm = x1 - x0, z1 - z0, (x0 + x1) / 2; P = lambda mat, x, yy, z, sx, sy, sz: b.box(mat, (x, yy, z), (sx, sy, sz)); f = .085
    for q in (x0 + f / 2, x1 - f / 2): P(trim, q, y - .05, (z0 + z1) / 2, f, .14, h)
    P(trim, xm, y - .05, z1 - f / 2, w, .14, f); P(trim, xm, y - .05, z0 + f / 2, w, .14, f); P(lintel, xm, -.035, z0 - .05, w + .16, .16, .10)
    if near:
        zm = z0 + h * (.5 if kind == 'small' else .58); P(trim, xm, y - .02, zm, w - .1, .07, .07)
        if kind == 'small':
            nx, nz = max(2, round(w / .32)), max(4, round(h / .42))
            if near > 1:
                for k in range(1, nx): P(trim, x0 + f + (w - 2 * f) * k / nx, y, (z0 + z1) / 2, .030, .04, h - .1)
                for k in range(1, nz): P(trim, xm, y, z0 + f + (h - 2 * f) * k / nz, w - .1, .04, .030)
        elif kind == 'six':
            for k in (1, 2) if w > 1.1 else (1,): P(trim, x0 + f + (w - 2 * f) * k / (3 if w > 1.1 else 2), y, (z0 + z1) / 2, .034, .04, h - .1)
        else: P(trim, xm, y, (zm + z1) / 2, .040, .04, z1 - zm)
    a = .0; b.add('pane', [(x0, y + .03, z0), (x1, y + .03, z0), (x1, y + .03, z1), (x0, y + .03, z1)], [(0, 1, 2, 3)], [[(idx + .004, 0), (idx + .996, 0), (idx + .996, 1), (idx + .004, 1)]]); b.d['pane']['r'][-4:] = [room] * 4
def entry(b, x0, x1, z0, z1, door, trim, room, near):
    w, xm = x1 - x0, (x0 + x1) / 2; P = lambda mat, x, yy, z, sx, sy, sz: b.box(mat, (x, yy, z), (sx, sy, sz)); zd = z0 + 2.35
    for q in (x0 + .07, x1 - .07): P(trim, q, .0, (z0 + z1) / 2, .16, .22, z1 - z0)
    P(trim, xm, -.02, z1 - .02, w + .2, .28, .16); P(trim, xm, .02, zd + .05, w - .2, .16, .10); P(door, xm, .10, (z0 + zd) / 2, w - .26, .06, zd - z0); b.add('pane', [(x0 + .1, .12, zd), (x1 - .1, .12, zd), (x1 - .1, .12, z1), (x0 + .1, .12, z1)], [(0, 1, 2, 3)], [[(.30, .5), (.7, .5), (.7, .8), (.3, .8)]]); b.d['pane']['r'][-4:] = [room] * 4
    if near:
        for sx in (-1, 1):
            for za, zc in ((.18, 1.0), (1.12, 2.16)): P(door, xm + sx * (w - .30) / 4, .06, z0 + (za + zc) / 2, (w - .30) / 2 - .16, .03, zc - za)
        P('brass_', xm + .05, .05, z0 + 1.05, .05, .05, .05)
def stoop(b, x0, x1, h, side, rail='ironblack', near=2):
    """blue stone steps up to the door, and the iron hand rails"""
    n = max(2, round(h / .19)); dep = 1.25; d = .30; b.box('blue', ((x0 + x1) / 2, -dep / 2, h - .09), (x1 - x0, dep, .18)); b.box('plinth', ((x0 + x1) / 2, -dep / 2 + .06, (h - .18) / 2), (x1 - x0 - .12, dep - .12, h - .18))
    for k in range(1, n): zt = h * (n - k) / n; xs = x1 + d * (k - .5) if side > 0 else x0 - d * (k - .5); b.box('blue', (xs, -dep / 2, zt - .05), (d + .04, dep, .10)); b.box('plinth', (xs, -dep / 2, (zt - .1) / 2), (d, dep - .1, zt - .1))
    e = (x1 + d * (n - 1) if side > 0 else x0 - d * (n - 1)); a = x1 if side > 0 else x0; o = x0 if side > 0 else x1
    for y in (-dep + .05,):
        for p, q in (((o, y, h), (a, y, h)), ((a, y, h), (e, y, .1))):
            board(b, rail, (p[0], y, p[2] + .92), (q[0], y, q[2] + .92), .04, .04); board(b, rail, (p[0], y, p[2] + .46), (q[0], y, q[2] + .46), .022, .022); L = abs(p[0] - q[0]); m_ = max(1, int(L / (.16 if near > 1 else .4)))
            for k in range(m_ + 1): f = k / m_; x = p[0] + (q[0] - p[0]) * f; z = p[2] + (q[2] - p[2]) * f; b.box(rail, (x, y, z + .46), (.035 if k in (0, m_) else .016,) * 2 + (.94,))
    board(b, rail, (o, -dep + .05, h + .92), (o, 0, h + .92), .04, .04); [b.box(rail, (o, -dep * f, h + .46), (.018, .018, .92)) for f in (.1, .3, .5, .7)]
def coping(b, pts, mat, y0=-.07, w=.16, h=.14, dep=.44):
    for (xa, za), (xc, zc) in zip(pts, pts[1:]):
        if abs(xa - xc) + abs(za - zc) > .03: board(b, mat, (xa, y0 + dep / 2, za), (xc, y0 + dep / 2, zc), dep, h, (0, 0, 1) if abs(xa - xc) > .05 else (1, 0, 0))
def arc(cx, cz, r0, a0, a1, n=8, rz=None): return [(cx + r0 * math.cos(a), cz + (rz or r0) * math.sin(a)) for a in np.linspace(a0, a1, n)]
def canalhouse(name, mw, W, wall, gable='cornice', floors=(3.9, 3.5, 3.0), kind='six', door='dgreen', trim='trim', near=2, seed=0, step=.95, ground='house', lean=None, roof='pan', shut=None, D=13.):
    r = random.Random(4000 + seed); b = Lane(); rnd.seed(7000 + seed); n = 2 if W < 4.9 else 3 if W < 7.7 else 4 if W < 9.6 else 5; bay = (W - .5) / n; X = lambda k: .25 + bay * (k + .5); ww = min(1.34, bay * .68); ops, wins = [], []; z = step; dk = 0 if r.random() < .5 else n - 1; off = r.random() * 7
    for fi, fh in enumerate(floors):
        rooms = [r.random() for _ in range(3)]; hh = fh * (.70 if fi == 0 else .66 if fh > 2.7 else .58); z0 = z + (.55 if fi == 0 else .62)
        for k in range(n):
            x0, x1 = X(k) - ww / 2, X(k) + ww / 2
            if fi == 0 and k == dk: ops.append((x0 - .06, x1 + .06, step, z0 + hh)); wins.append(('door', x0 - .06, x1 + .06, step, z0 + hh, rooms[0], k)); continue
            if ground == 'shop' and fi == 0: continue
            ops.append((x0, x1, z0, z0 + hh)); wins.append(('win', x0, x1, z0, z0 + hh, rooms[0 if fi == 0 else k * 2 // n + 1 if n > 2 else 1], k))
        if fi == 0 and ground == 'shop':
            a, c_ = (X(1) - ww / 2 - .12, W - .32) if dk == 0 else (.32, X(n - 2) + ww / 2 + .12); ops.append((a, c_, step + .35, z0 + hh)); wins.append(('shop', a, c_, step + .35, z0 + hh, rooms[0], 9))
        if fi == 0 and step > .6:
            for k in range(n):
                if k != dk: ops.append((X(k) - .42, X(k) + .42, .16, step - .22)); wins.append(('cellar', X(k) - .42, X(k) + .42, .16, step - .22, r.random(), k))
        z += fh
    H = z + .10; wl = Wall(b, wall, (0, 0), (W, 0), 0., H, ops, depth=.16)
    for d_ in (b.d[wall]['u'],): d_[:] = [(x, y) for x, y in d_]
    for kd, x0, x1, z0, z1, room, k in wins:
        if kd == 'door': entry(b, x0, x1, z0, z1, door, trim, room, near)
        elif kd == 'cellar': b.box(trim, ((x0 + x1) / 2, .06, (z0 + z1) / 2), (x1 - x0, .05, z1 - z0)); b.add('pane', [(x0 + .07, .03, z0 + .06), (x1 - .07, .03, z0 + .06), (x1 - .07, .03, z1 - .06), (x0 + .07, .03, z1 - .06)], [(0, 1, 2, 3)], [[(.1, .5), (.9, .5), (.9, .95), (.1, .95)]]); b.d['pane']['r'][-4:] = [room] * 4
        elif kd == 'shop':
            m_ = max(2, round((x1 - x0) / 1.25)); cw = (x1 - x0) / m_
            for q in range(m_): sash(b, x0 + q * cw, x0 + (q + 1) * cw, z0, z1 - .55, room, q, 'big', .06, trim, 1, trim); b.add('pane', [(x0 + q * cw + .06, .05, z1 - .50), (x0 + (q + 1) * cw - .06, .05, z1 - .50), (x0 + (q + 1) * cw - .06, .05, z1 - .06), (x0 + q * cw + .06, .05, z1 - .06)], [(0, 1, 2, 3)], [[(q + .1, .6), (q + .9, .6), (q + .9, .9), (q + .1, .9)]]); b.d['pane']['r'][-4:] = [room] * 4
            b.box(trim, ((x0 + x1) / 2, -.04, z1 + .12), (x1 - x0 + .5, .34, .22)); b.box(trim, ((x0 + x1) / 2, -.02, z1 - .52), (x1 - x0 + .1, .16, .10)); b.box(door, ((x0 + x1) / 2, -.02, step + .16), (x1 - x0 + .1, .10, .36))
        else:
            sash(b, x0, x1, z0, z1, room, k, kind, .10, trim, near, 'blue' if seed % 3 else 'sandst')
            if near and seed % 2: b.box('sandst' if seed % 4 == 1 else wall, ((x0 + x1) / 2, -.012, z1 + .13), (x1 - x0 + .24, .05, .24))
            if shut and r.random() < .96:
                for s_ in (-1, 1): b.box(shut, ((x0 + x1) / 2 + s_ * ((x1 - x0) / 2 + .25), -.05, (z0 + z1) / 2), (.46, .05, z1 - z0)); [b.box(trim, ((x0 + x1) / 2 + s_ * ((x1 - x0) / 2 + .25), -.08, z_), (.44, .02, .05)) for z_ in (z0 + .1, (z0 + z1) / 2, z1 - .1)]
    b.box('blue' if seed % 2 else 'plinth', (W / 2, -.03, .09 if step < .6 else .07), (W, .08, .18)); [b.box('sandst', (W / 2, -.03, sum(floors[:1]) + step + .02), (W, .10, .16))] if seed % 3 == 0 else None
    if step > .25: stoop(b, X(dk) - ww / 2 - .15, X(dk) + ww / 2 + .15, step, 1 if dk == 0 else -1, 'ironblack', near)
    for x in (.05, W - .05): b.box(wall, (x, D / 2, H / 2), (.10, D, H))
    tip = H
    if gable == 'cornice':                                                      # a straight white cornice on brackets, over a frieze with small attic windows
        b.box(trim, (W / 2, -.06, H + .30), (W + .02, .22, .66)); b.box(trim, (W / 2, -.24, H + .66), (W + .10, .60, .13)); b.box(trim, (W / 2, -.30, H + .77), (W + .16, .74, .11)); b.box(trim, (W / 2, -.10, H - .04), (W + .04, .30, .08)); m_ = max(3, round(W / .62))
        for k in range(m_ + 1): b.box(trim, (.12 + (W - .24) * k / m_, -.28, H + .52), (.13, .42, .17))
        for k in range(n): b.add('dark', [(X(k) - .32, -.172, H + .14), (X(k) + .32, -.172, H + .14), (X(k) + .32, -.172, H + .42), (X(k) - .32, -.172, H + .42)], [(0, 1, 2, 3)], [[(0, 0)] * 4])
        h_ = 2.6; b.add(roof, [(0, .3, H + .78), (W, .3, H + .78), (W, .3 + h_ * .95, H + .78 + h_), (0, .3 + h_ * .95, H + .78 + h_), (W, D, H + .78 + h_), (0, D, H + .78 + h_)], [(0, 1, 2, 3), (3, 2, 4, 5)], [[(0, 0), (W, 0), (W, 3.4), (0, 3.4)], [(0, 3.4), (W, 3.4), (W, 9), (0, 9)]]); [b.add(wall, [(x, .3, H), (x, D, H), (x, D, H + .78 + h_), (x, .3 + h_ * .95, H + .78 + h_), (x, .3, H + .78)], [(0, 1, 2, 3, 4)], [[(0, 0), (9, 0), (9, 3), (2, 3), (0, 1)]]) for x in (.01, W - .01)]
        if W > 5.4:                                                             # a dormer with the hoisting beam
            xm = W / 2; zd = H + .80; b.box(trim, (xm, .55, zd + .85), (1.30, .5, 1.75)); b.add('pane', [(xm - .42, .29, zd + .30), (xm + .42, .29, zd + .30), (xm + .42, .29, zd + 1.45), (xm - .42, .29, zd + 1.45)], [(0, 1, 2, 3)], [[(0.1, 0), (.9, 0), (.9, 1), (.1, 1)]]); b.add(trim, [(xm - .85, .22, zd + 1.70), (xm + .85, .22, zd + 1.70), (xm, .22, zd + 2.25), (xm - .85, 1.6, zd + 1.70), (xm + .85, 1.6, zd + 1.70), (xm, 1.6, zd + 2.25)], [(0, 1, 2), (0, 2, 5, 3), (2, 1, 4, 5)], [[(0, 0)] * 3, [(0, 0)] * 4, [(0, 0)] * 4]); b.box(trim, (xm, -.25, zd + 1.58), (.16, 1.3, .18)); b.log('ironblack', (xm, -.80, zd + 1.5), (xm, -.80, zd + 1.25), .02, 5, 'ironblack', 0); tip = zd + 2.25
    else:
        xm = W / 2
        if gable == 'step':
            s = max(3, round(W / 1.5)); a = (W / 2 - .55) / s; hh = 1.02; pts = [(0, H)]
            for k in range(s): pts += [(k * a, H + .55 + k * hh), ((k + 1) * a, H + .55 + k * hh)]
            pts += [(xm - .55, H + .55 + s * hh), (xm + .55, H + .55 + s * hh)]; full = pts + [(W - x, z_) for x, z_ in reversed(pts[:-2])]
            sheet(b, wall, full, 0., .32, off); [b.box('sandst', (x_, .14, H + .59 + k * hh), (a + .10, .46, .11)) for k in range(s) for x_ in ((k + .5) * a, W - (k + .5) * a)]; b.box('sandst', (xm, .14, H + .60 + s * hh), (1.22, .46, .12)); tip = H + .6 + s * hh; b.box('sandst', (xm, .14, tip + .28), (.34, .34, .5))
        elif gable == 'neck':                                                   # a raised neck between two carved sandstone scrolls, under a pediment
            nw = W * .25; zn = 3.5; full = [(0, H), (0, H + .35), (xm - nw, H + .35), (xm - nw, H + zn), (xm + nw, H + zn), (xm + nw, H + .35), (W, H + .35), (W, H)]; sheet(b, wall, full, 0., .32, off)
            for s_ in (-1, 1):
                L_ = xm - nw; q = [(0, 0), (L_ - .08, 0), (L_ - .05, .42), (L_ * .80, .60), (L_ * .58, .55), (L_ * .42, .80), (L_ * .30, 1.25), (L_ * .24, 1.75), (L_ * .30, 2.15), (L_ * .18, 2.45), (0, 2.5)]; slab_poly(b, 'sandst', q, (xm + s_ * nw, -.07, H + .40), (s_, 0, 0), (0, 0, 1), (0, .34, 0)); lathe(b, 'sandst', (xm + s_ * (nw + L_ * .78), -.10, H + .74), [(0, -.2), (.20, -.12), (.25, 0), (.20, .12), (0, .2)], 10); b.box('sandst', (xm + s_ * (nw - .13), -.03, H + .35 + (zn - .35) / 2), (.22, .10, zn - .35))
            b.box('sandst', (xm, .06, H + zn + .06), (2 * nw + .42, .56, .16)); slab_poly(b, 'sandst', [(-nw - .18, 0), (nw + .18, 0), (nw * .7, .34), (0, .78), (-nw * .7, .34)] if seed % 2 else [(nw + .18, 0)] + [(x - xm, z_) for x, z_ in arc(xm, 0, nw + .05, 0., math.pi, 11, .62)] + [(-nw - .18, 0)], (xm, -.10, H + zn + .14), (1, 0, 0), (0, 0, 1), (0, .40, 0)); tip = H + zn + .8; lathe(b, 'sandst', (xm, .08, tip - .02), [(.10, 0), (.06, .08), (.15, .25), (.10, .40), (0, .48)], 10)
        elif gable == 'bell':
            L_ = W / 2; half_ = [(0, H), (0, H + .45), (.10 * L_, H + .55), (.22 * L_, H + .95), (.30 * L_, H + 1.6), (.36 * L_, H + 2.3), (.46 * L_, H + 2.8), (.62 * L_, H + 2.98), (.64 * L_, H + 3.30), (.74 * L_, H + 3.62), (.88 * L_, H + 3.84), (L_, H + 3.92)]; full = half_ + [(W - x, z_) for x, z_ in reversed(half_[:-1])]; sheet(b, wall, full, 0., .32, off); coping(b, full[1:-1], 'sandst' if seed % 2 else trim); tip = H + 3.95; slab_poly(b, 'sandst', [(-.45, 0), (.45, 0), (.30, .30), (0, .50), (-.30, .30)], (xm, -.10, tip), (1, 0, 0), (0, 0, 1), (0, .40, 0))
        else:                                                                   # a warehouse's plain spout gable
            zt = W * .62; full = [(0, H), (0, H + .25), (xm - .55, H + zt), (xm - .55, H + zt + .9), (xm + .55, H + zt + .9), (xm + .55, H + zt), (W, H + .25), (W, H)]; sheet(b, wall, full, 0., .32, off); coping(b, full[1:-1], 'sandst'); tip = H + zt + .9
        zb = H + (1.75 if gable != 'spout' else W * .35) if gable != 'step' else H + 1.5; aw = .44; b.box(trim, (xm, -.02, zb), (2 * aw + .18, .08, 1.68)); b.add('pane', [(xm - aw, -.065, zb - .74), (xm + aw, -.065, zb - .74), (xm + aw, -.065, zb + .74), (xm - aw, -.065, zb + .74)], [(0, 1, 2, 3)], [[(.1, 0), (.9, 0), (.9, 1), (.1, 1)]]); [b.box(trim, (xm, -.075, zb + q), (2 * aw, .03, .05)) for q in (-.25, .25)]; b.box(trim, (xm, -.075, zb), (.05, .03, 1.5)); b.box('sandst', (xm, -.06, zb - .90), (2 * aw + .36, .20, .11))
        b.box(trim, (xm, -.45, zb + 1.12), (.17, 1.1, .20)); b.log('ironblack', (xm, -.92, zb + 1.03), (xm, -.92, zb + .78), .022, 5, 'ironblack', 0)
        rt = tip - (1.5 if gable != 'spout' else .9); [b.add(roof, [(x, .30, H - .05), (x, D, H - .05), (xm, D, rt), (xm, .30, rt)], [(0, 1, 2, 3)], [[(0, 0), (D, 0), (D, 5), (0, 5)]]) for x in (-.02, W + .02)]
    for q in range(1 + (W > 6)):                                                # chimneys
        x = (.35, W - .35)[q if seed % 2 else 1 - q]; y = r.uniform(3., 6.); zc = H + (3.4 if gable == 'cornice' else 3.); b.box(wall, (x, y, zc), (.6, .95, 3.4)); b.box('sandst', (x, y, zc + 1.72), (.72, 1.07, .12)); [lathe(b, 'clay', (x, y + s_, zc + 1.78), [(.11, 0), (.09, .45), (.11, .5), (.08, .5), (.07, .1)], 9) for s_ in (-.25, .25)]
    ln = r.gauss(0, .006) if lean is None else lean; b.make('house_' + name, mw @ Matrix.Translation((W / 2, 0, 0)) @ Matrix.Rotation(ln, 4, 'Y') @ Matrix.Rotation(r.uniform(.000, .013), 4, 'X') @ Matrix.Translation((-W / 2, 0, 0)))
SPEC = [  # width, brick, gable, floors, window, door, trim, step, ground
    (6.4, 'bplum', 'cornice', (4.0, 3.6, 3.1), 'small', 'dgreen', 'trim', .95, 'house'), (5.6, 'bbrown', 'neck', (3.9, 3.3, 2.9), 'six', 'dblack', 'trim', .95, 'house'), (7.0, 'bplum', 'cornice', (4.1, 3.6, 3.0), 'six', 'dred', 'trim2', 1.1, 'house'), (5.2, 'bblack', 'bell', (3.8, 3.2, 2.7), 'small', 'dgreen', 'trim', .8, 'house'), (6.2, 'bred', 'step', (3.8, 3.3, 2.8), 'small', 'dgreen', 'trim', .6, 'house'),
    (8.6, 'bgrey', 'cornice', (4.2, 3.7, 3.2), 'big', 'dblack', 'trim', 1.2, 'house'), (5.4, 'brust', 'neck', (3.8, 3.3, 2.8), 'small', 'dblue', 'trim', .9, 'house'), (6.6, 'bochre', 'cornice', (4.0, 3.4, 2.9), 'six', 'dgreen', 'trim2', .35, 'shop'), (5.0, 'bplum', 'bell', (3.7, 3.1, 2.7), 'small', 'dred', 'trim', .8, 'house'), (7.2, 'bblack', 'spout', (3.6, 3.1, 2.9, 2.7), 'small', 'dred', 'trim', .3, 'house'), (5.8, 'bbrown', 'cornice', (3.9, 3.5, 3.0), 'big', 'doak', 'trim', .9, 'house'), (6.0, 'bred', 'neck', (3.9, 3.3, 2.9), 'six', 'dgreen', 'trim', .95, 'house')]
def rowof(side, v0, v1, start, first=0):
    v, i = v0, start; k = first
    while v < v1:
        W, wall, gab, fl, kind, door, trim, step, ground = SPEC[i % len(SPEC)]; vm = v + W / 2; dist = math.hypot(vm, 30 if side < 0 else 18); near = 2 if dist < 78 else 1 if dist < 130 else 0
        if (i // len(SPEC)) % 2: fl = tuple(x * random.Random(i).uniform(.93, 1.05) for x in fl); wall = SPEC[(i * 5 + 3) % len(SPEC)][1]
        u = FL if side < 0 else FR; h = slant(vm); base = spot(u, vm, Q); mw = base @ Matrix.Rotation(math.pi / 2 if side < 0 else -math.pi / 2, 4, 'Z') @ Matrix.Translation((-W / 2, 0, 0)); canalhouse(f'{"L" if side < 0 else "R"}{k}', mw, W + .04, wall, gab, fl, kind, door, trim, near, i + (0 if side < 0 else 40), step, ground, None, 'pan' if i % 3 else 'pandark', 'dgreen' if gab == 'spout' else None); MARKS[k] = v; v += W * (1 + .02 * (h > .1)); i += 1; k += 1
rowof(-1, 21.5, 330. if not QUICK else 200., 0); rowof(1, 52., 330. if not QUICK else 200., 5)
