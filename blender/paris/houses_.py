# ---------- Haussmann's houses ----------
def frenchwin(b, W, u0, u1, a, c, room, idx, near=2, sill=False, curtain=True):
    """a pair of tall glazed doors in a stone opening of Wall W"""
    w, h, um, zm = u1 - u0, c - a, (u0 + u1) / 2, (a + c) / 2; q = [W.at(u0, -.17, a), W.at(u1, -.17, a), W.at(u1, -.17, c), W.at(u0, -.17, c)]; b.add('pane', q, [(0, 1, 2, 3)], [[(idx + .004, 0), (idx + .996, 0), (idx + .996, 1), (idx + .004, 1)]]); b.d['pane']['r'][-4:] = [room] * 4; f = .065
    for q in (u0 + f / 2, u1 - f / 2): W.put('frame', q, -.13, zm, (f, .10, h))
    W.put('frame', um, -.13, zm, (.095, .11, h)); W.put('frame', um, -.13, c - f / 2, (w, .10, f)); W.put('frame', um, -.13, a + .09, (w, .10, .18))
    if near: [W.put('frame', um, -.145, a + h * k, (w - .1, .05, .035)) for k in ((.36, .68) if near > 1 else (.5,))]
def railing(b, W, u0, u1, z, out, near=1, h=.98):
    """a light iron railing with a band of scrolls"""
    m_ = max(2, round((u1 - u0) / .145)) if near else max(2, round((u1 - u0) / .29)); mat = 'ironfar'
    for zz, t_ in ((h, .05), (h - .15, .025), (.10, .03)): W.put(mat, (u0 + u1) / 2, out, z + zz, (u1 - u0, t_, t_ * .8))
    for k in range(m_ + 1): W.put(mat, u0 + (u1 - u0) * k / m_, out, z + h / 2, (.018 if near else .026, .018, h))
    if near:
        for k in range(m_ // 2):
            uc = u0 + (u1 - u0) * (2 * k + 1) / m_
            for zc, r_ in ((.34, .065), (.62, .065)): tube(b, mat, [W.at(uc + r_ * math.cos(a), out, z + zc + r_ * 1.5 * math.sin(a)) for a in np.linspace(0, 6.28, 9)[:-1]], .009, 4, True)
def chimneywall(b, x, y0, y1, zb, zt, rz=0., mat='render', n=None, thick=.62):
    """the party wall that carries everyone's flues, and a row of clay pots"""
    L = y1 - y0; b.box(mat, (x, (y0 + y1) / 2, (zb + zt) / 2), (thick, L, zt - zb)); b.box('mould', (x, (y0 + y1) / 2, zt + .05), (thick + .16, L + .16, .12)); n = n or int(L / .36)
    for k in range(n): y = y0 + .22 + (L - .44) * k / max(1, n - 1); h_ = rnd.choice((.42, .5, .62, .8)); lathe(b, 'pot', (x + rnd.uniform(-.06, .06), y, zt + .10), [(.135, 0), (.115, h_ * .8), (.14, h_ * .86), (.14, h_), (.10, h_), (.09, h_ * .7)], 9)
def house(name, mw, L, D, zc, stone='stone', near=2, seed=0, dorm=True, floors=5, balc=(0,), ridge=1.5, roof='zinc', bay=2.75, ends=(True, True), man=3.25, back=True):
    """front y = 0 facing -y, x 0..L; zc is the height of the main cornice"""
    b = Lane(); rnd.seed(900 + seed); n = max(2, round(L / bay)); bw = L / n; X = [bw * (k + .5) for k in range(n)]; ops, wins = [], []; fh = 3.15; ww = 1.16
    for f in range(floors):
        z0 = zc - fh * (f + 1) + .12; h_ = 2.42 if f < floors else 2.1
        for k, x in enumerate(X): ops.append((x - ww / 2, x + ww / 2, z0, z0 + h_)); wins.append((f, k, x, z0, h_))
    W = Wall(b, stone, (0, 0), (L, 0), zc - fh * floors - 1.2, zc, ops, depth=.26, foot=STREET); rooms = {}
    for f, k, x, z0, h_ in wins:
        rm = rooms.setdefault((f, k // 2), rnd.random()); frenchwin(b, W, x - ww / 2, x + ww / 2, z0, z0 + h_, rm, k, near)
        if near: [W.put('mould', x + s * (ww / 2 + .09), .03, z0 + h_ / 2, (.18, .07, h_ + .1)) for s in (-1, 1)]; W.put('mould', x, .05, z0 + h_ + .13, (ww + .50, .12, .26)); W.put('mould', x, .10, z0 + h_ + .29, (ww + .64, .24, .07))
        if near > 1: W.put('mould', x, .09, z0 + h_ + .12, (.20, .16, .30))
        if f not in balc: railing(b, W, x - ww / 2 - .05, x + ww / 2 + .05, z0 + .02, .05, near > 1 and f < 3, .92)
        if f in balc and near > 1 and rnd.random() < .22: lathe(b, 'pot', W.at(x + .85, .45, z0 + .02), [(0, 0), (.13, 0), (.19, .30), (.16, .30)], 10); TUBS.append(tuple(mw @ (W.at(x + .85, .45, z0 + .50))))
    for f in range(floors):
        z0 = zc - fh * (f + 1)
        if f in balc:
            W.put('mould', L / 2, .42, z0 - .02, (L, .92, .14)); W.put('mould', L / 2, .36, z0 - .14, (L, .74, .10)); railing(b, W, 0., L, z0 + .06, .80, near)
            for k in range(n + 1): W.put('mould', min(L - .12, max(.12, bw * k)), .30, z0 - .36, (.20, .58, .36))
        else: W.put('mould', L / 2, .05, z0 - .03, (L, .14, .16)); W.put('mould', L / 2, .03, z0 - .18, (L, .08, .08))
    for z_, o, h_ in ((-.30, .06, .14), (-.06, .16, .16), (.10, .34, .14), (.22, .48, .11)): W.put('mould', L / 2, o / 2, zc + z_, (L + .02, o + .06, h_))
    if near: [W.put('mould', L * (k + .5) / int(L / .5), .16, zc - .02, (.20, .34, .17)) for k in range(int(L / .5))]
    W.put('zinc2', L / 2, .30, zc + .32, (L, .50, .10)); z1 = zc + .36; top = z1 + man; y1 = 1.05; w_ = .68; m_ = int(round(L / w_)); w_ = L / m_               # mansard in strips of zinc with standing seams
    for k in range(m_): b.add('slate' if roof == 'slate' else 'zinc2', [(k * w_, .05, z1), ((k + 1) * w_, .05, z1), ((k + 1) * w_, y1, top), (k * w_, y1, top)], [(0, 1, 2, 3)], [[(0, 0), (w_, 0), (w_, 3.4), (0, 3.4)]]); roof == 'slate' or board(b, 'zinc2', (k * w_, .04, z1), (k * w_, y1 - .01, top), .035, .06, (1, 0, 0))
    b.box('zinc', (L / 2, y1 - .03, top + .03), (L, .26, .14)); ym = D / 2 if back else D; zr = top + ridge; k2 = m_
    for k in range(k2): b.add('zinc', [(k * w_, y1, top + .06), ((k + 1) * w_, y1, top + .06), ((k + 1) * w_, ym, zr), (k * w_, ym, zr)], [(0, 1, 2, 3)], [[(0, 0), (w_, 0), (w_, 5), (0, 5)]]); board(b, 'zinc', (k * w_, y1, top + .08), (k * w_, ym, zr + .02), .045, .06)
    b.box('zinc', (L / 2, ym, zr + .04), (L, .30, .12))
    if back: b.add('zinc2', [(0, ym, zr), (L, ym, zr), (L, D - 1, top), (0, D - 1, top), (L, D, z1), (0, D, z1)], [(0, 1, 2, 3), (3, 2, 4, 5)], [[(0, 0)] * 4] * 2)
    b.add(stone, [(L, D, STREET), (0, D, STREET), (0, D, z1), (L, D, z1)], [(0, 1, 2, 3)], [[(0, STREET), (L, STREET), (L, zc), (0, zc)]])
    for e, x in zip(ends, (0., L)):
        b.add('render' if not e else stone, [(x, 0, STREET), (x, D, STREET), (x, D, z1), (x, D - 1, top), (x, ym, zr), (x, y1, top), (x, .05, z1), (x, 0, z1)], [tuple(range(8))], [[(0, STREET), (D, STREET), (D, z1), (D - 1, top), (ym, zr), (y1, top), (.05, z1), (0, z1)]])
    if dorm:
        for k, x in enumerate(X):
            if near < 2 and k % 2 and rnd.random() < .3: continue
            z0 = z1 + .36; h_ = 1.78; yf = .22; rm = rooms.setdefault((-1, k), rnd.random()); dw = 1.02; V = Wall.__new__(Wall); V.b = b; V.p0 = Vector((x - dw / 2, yf + .12, 0)); V.d = Vector((1, 0, 0)); V.n = Vector((0, -1, 0)); V.rot = Euler((0, 0, 0)); V.L = dw
            for s in (-1, 1): b.box('mould', (x + s * (dw / 2 + .10), yf + .50, z0 + h_ / 2), (.20, 1.05, h_ + .1))
            b.box('mould', (x, yf + .48, z0 + h_ + .12), (dw + .62, 1.10, .16)); b.add('zinc', [(x - dw / 2 - .36, yf - .14, z0 + h_ + .20), (x + dw / 2 + .36, yf - .14, z0 + h_ + .20), (x, yf - .14, z0 + h_ + .50), (x - dw / 2 - .36, 1.5, z0 + h_ + .20), (x + dw / 2 + .36, 1.5, z0 + h_ + .20), (x, 1.5, z0 + h_ + .50)], [(0, 1, 2), (0, 2, 5, 3), (2, 1, 4, 5)], [[(0, 0)] * 3, [(0, 0)] * 4, [(0, 0)] * 4]); b.box('mould', (x, yf + .5, z0 - .06), (dw + .44, 1.1, .12)); frenchwin(b, V, 0., dw, z0, z0 + h_, rm, k, near)
            if near: W.put('ironfar', x, -.02, z0 + .62, (dw + .1, .03, .035)); W.put('ironfar', x, -.02, z0 + .15, (dw + .1, .03, .03)); [W.put('ironfar', x - dw / 2 + dw * q / 7, -.02, z0 + .36, (.016, .016, .60)) for q in range(8)]
    for e, x in zip(ends, (.31, L - .31)):
        if e: chimneywall(b, x, 2.2, min(D - 2., 2.2 + rnd.uniform(3.6, 5.2)), top - 1., zr + rnd.uniform(.7, 1.3))
    if near > 1 and L > 11: chimneywall(b, L * (.44 if L > 14 else .56), 3.4, 6.6, top - .5, zr + .95)
    elif L > 16: chimneywall(b, L * rnd.uniform(.42, .58), 2.6, 5.8, top - .5, zr + rnd.uniform(.7, 1.2))
    if near:                                                                    # roof windows, an aerial
        for _ in range(int(L / 7)): x = rnd.uniform(1, L - 1); s = rnd.uniform(.25, .6); y = y1 + (ym - y1) * s; z = top + .06 + (zr - top) * s; b.box('leadgrey', (x, y, z + .08), (.62, .95, .12), Euler((math.atan2(zr - top, ym - y1), 0, 0)))
        x = L * rnd.uniform(.2, .8); b.log('ironfar', (x, ym, zr), (x, ym, zr + 2.1), .022, 5, 'ironfar', 0); board(b, 'ironfar', (x - .7, ym, zr + 2.0), (x + .7, ym, zr + 2.0), .025, .025); [board(b, 'ironfar', (x - .6 + .2 * k, ym - .28, zr + 2.0), (x - .6 + .2 * k, ym + .28, zr + 2.0), .014, .014) for k in range(7)]
    b.make(name, mw); return X
TUBS = []; FR = lambda x, y, deg: Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.radians(deg), 4, 'Z')
# the long house across the street, bending with it, then the corner beyond the side street
house('A1', FR(-30.5, 24.6, -1.5), 16.0, 12., -3.35, 'stone', 2, 1, ends=(False, True)); house('A2', FR(-14.5, 24.2, -.5), 12.2, 12., -3.35, 'stone', 2, 2, ends=(False, True))
house('A3', FR(-2.35, 24.1, 38.), 6.2, 11., -3.35, 'stone2', 2, 3, ends=(False, True), roof='slate', ridge=1.2); house('A4', FR(2.52, 27.9, 52.), 11.5, 11., -3.45, 'stone2', 2, 4, ends=(False, True), ridge=1.1)
house('B1', FR(8.2, 50., 8.), 9.2, 11., -5.4, 'stone3', 1, 5, roof='slate', ends=(True, False)); house('B2', FR(17.3, 51.3, 47.), 13.5, 11., -5.4, 'stone', 1, 6, ends=(False, True)); house('B3', FR(26.6, 61.3, 54.), 14., 11., -5.0, 'stone2', 1, 7); house('B4', FR(35., 72.8, 56.), 15., 11., -5.6, 'stone3', 1, 8, roof='slate'); house('B5', FR(43.5, 85.3, 57.), 16., 11., -4.6, 'stone', 1, 9)
house('C1', FR(-47., 25., -1.), 16.4, 12., -3.9, 'stone3', 1, 10)
