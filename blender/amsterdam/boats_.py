# ---------- sloops moored along the right quay ----------
def sloop(name, mw, L=6.6, beam=1.12, paint='hullblack', rail='teak', cover=False, cabin=False, near=True):
    """a round-bilged wooden sloop: pointed bow, tucked stern, a thick rope all round"""
    b = Lane(); N_ = 52 if near else 28; t_ = np.linspace(-1, 1, N_ + 1); xs = t_ * L / 2; half = beam * np.clip(1 - np.clip(t_, 0, 1) ** 2.6, 0, 1) ** .72 * np.clip(1 - np.clip(-t_, 0, 1) ** 4.5 * .46, 0, 1) + .02; sheer = .60 + .30 * np.clip(t_, 0, 1) ** 2 + .12 * np.clip(-t_, 0, 1) ** 2; keel = -.34 + .40 * np.clip(t_ - .45, 0, 1) ** 1.7 * 2.0 + .12 * np.clip(-t_ - .6, 0, 1); K = 9
    def sect(i, f, off=0.): a = f * math.pi / 2; return (xs[i] + .16 * f * max(0, t_[i]) ** 8, max(0., half[i] - off) * math.sin(a) ** .56, keel[i] + off * .8 + (sheer[i] - keel[i]) * (1 - math.cos(a)) ** .92)
    uv = lambda k, i: [(k * .17, xs[i]), (k * .17, xs[i + 1]), (k * .17 + .16, xs[i + 1]), (k * .17 + .16, xs[i])]; Fq = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(N_)]
    for sg in (-1, 1):
        for k in range(K):
            V = [(a, sg * c_, z) for i in range(N_ + 1) for a, c_, z in (sect(i, k / K), sect(i, (k + 1) / K))]; b.add(paint if k < K - 1 else 'teak', V, Fq, [uv(k, i) for i in range(N_)], True)
            V = [(a, sg * c_, z) for i in range(N_ + 1) for a, c_, z in (sect(i, k / K, .05), sect(i, (k + 1) / K, .05))]; b.add('teak' if k > 3 else 'plank', V, Fq, [uv(k, i) for i in range(N_)], True)
        G = [sect(i, 1.) for i in range(N_ + 1)]; tube(b, rail, [(a, sg * max(0, c_ - .03), z + .015) for a, c_, z in G], .038, 7); rp = [(a, sg * (c_ + .045), z - .085) for a, c_, z in G]; tube(b, 'rope', rp, .052 if near else .05, 8)
        if near: [(b.log('hullblack', (xs[i], sg * (half[i] + .085), sheer[i] - .12), (xs[i], sg * (half[i] * .97 + .085), sheer[i] - .50), .060, 10, 'hullblack', .0), b.log('rope', (xs[i], sg * (half[i] + .05), sheer[i] + .03), (xs[i], sg * (half[i] + .085), sheer[i] - .12), .010, 5, 'rope', 0)) for i in (int(N_ * .28), int(N_ * .60))]
    b.add(paint, [(a, sg * c_, z) for f in np.linspace(0, 1, 7) for sg in (-1, 1) for a, c_, z in (sect(0, f),)], [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(6)], [[(0, 0), (1, 0), (1, .1), (0, .1)]] * 6); wat = lambda x, f=1.: float(np.interp(x, xs, half)) * f; zat = lambda x: float(np.interp(x, xs, sheer))
    b.add('dark', [(xs[0] + .05, -.5, -.05), (xs[-1] - .5, 0, -.05), (xs[0] + .05, .5, -.05)], [(0, 1, 2)], [[(0, 0)] * 3])
    for y in np.arange(-.60, .61, .15): x1 = L * (.34 - .30 * abs(y)); b.box('teak', ((x1 - L * .42) / 2, y, .06), (x1 + L * .42, .138, .025), None, .002)                        # floor boards
    b.box('hullblack', (xs[0] - .10, 0, .20), (.16, .045, .95)); tube(b, 'teak', [(xs[0] - .08, 0, .70), (xs[0] + .35, 0, .86), (xs[0] + 1.25, .06, .98)], [.032, .028, .020], 8); b.box('teak', (xs[-1] + .10, 0, .74), (.10, .09, .62), Euler((0, .30, 0)))
    if cover:                                                                   # a tarpaulin over a ridge pole, laced below the rope
        X, Y = np.meshgrid(np.linspace(0, 1, 60), np.linspace(-1, 1, 31), indexing='ij'); xx = -L * .49 + X * L * .985; hw = np.interp(xx, xs, half) + .07; zz = np.interp(xx, xs, sheer); rg = .46 * sm(0, .18, X) * sm(1., .72, X); Z = zz + .03 + rg * (1 - np.abs(Y) ** 1.25) - .16 * sm(.93, 1., np.abs(Y)) + .020 * np.sin(X * 46) * (1 - Y ** 2) + .016 * fbm(X * 9, Y * 4, 3, 4); o = grid(name + '_tarp', xx, Y * hw, Z, M['tarp']); o.matrix_world = mw
    else:
        for x in (-L * .37, L * .02, L * .22): b.box('teak', (x, 0, zat(x) - .17), (.30, 2 * wat(x) * .90, .04), None, .002)
        for sg in (-1, 1): b.box('teak', (-L * .20, sg * wat(-L * .2) * .74, zat(0) - .19), (L * .34, .34, .035), Euler((0, 0, sg * .03)), .002)
        b.box('wood2', (-L * .10, 0, .32), (.95, .62, .52), None, .004); b.box('teak', (-L * .10, 0, .595), (1.02, .68, .04), None, .002)
        xd = L * .33; b.add('teak', [(xd, -wat(xd) * .95, zat(xd) - .03), (xs[-1] - .1, 0, sheer[-1] - .04), (xd, wat(xd) * .95, zat(xd) - .03)], [(0, 1, 2)], [[(0, 0), (2, .5), (0, 1)]])
        for k in range(4): tube(b, 'rope', [(L * .40 + .17 * (1 - k * .16) * math.cos(a), .17 * (1 - k * .16) * math.sin(a), zat(L * .4) - .01 + k * .020) for a in np.linspace(0, 6.1, 24)], .014, 5)
    if cabin:
        x0, x1, w = -L * .02, L * .30, wat(L * .2) * .74; b.box('hullwhite', ((x0 + x1) / 2, 0, zat(0) + .22), (x1 - x0, 2 * w, .78), None, .01); b.box('teak', ((x0 + x1) / 2, 0, zat(0) + .63), (x1 - x0 + .18, 2 * w + .16, .05), None, .004)
        for sg in (-1, 1): [b.box('dark', (x0 + (x1 - x0) * f, sg * (w + .004), zat(0) + .32), (.42, .02, .26), None) for f in (.2, .5, .8)]
        b.box('dark', (x0 - .005, 0, zat(0) + .28), (.02, .9, .34))
    b.make(name, mw)
def moor(u, v, rz=0.): return spot(u, v, 0.) @ Matrix.Rotation(math.pi / 2 + rz, 4, 'Z')
sloop('sloop1', moor(4.35, 22.6, .05), 7.0, 1.2, 'hullblack'); sloop('sloop2', moor(5.3, 31.2, -.02), 7.0, 1.2, 'hullblue', cover=True); sloop('sloop3', moor(5.3, 39.8, .01), 7.6, 1.3, 'hullwhite', cabin=True); sloop('sloop4', moor(5.5, 48.2, .02), 6.2, 1.1, 'hullgreen', cover=True)
for i, (u, v, p_, c_, k_) in enumerate(((5.5, 82., 'hullblack', True, False), (5.4, 92., 'hullwhite', False, True), (5.5, 103., 'hullgreen', False, False), (5.5, 118., 'hullblue', True, False), (-19., 88., 'hullblack', False, True), (-19.1, 98., 'hullwhite', True, False), (-19., 121., 'hullgreen', True, False), (-19., 52., 'hullgreen', True, False))): sloop(f'far{i}', moor(u, v, rnd.uniform(-.04, .04)), rnd.uniform(6., 8.), 1.15, p_, 'teak', c_, k_, False)
b = Lane()                                                                      # mooring lines up to the quay
for (u, v), (u1, v1, z1) in (((7.62, 17.6), (4.5, 19.2, .74)), ((7.62, 27.2), (4.4, 26.1, .92)), ((7.62, 26.6), (5.4, 27.8, .78)), ((7.62, 35.9), (5.3, 34.6, .92)), ((7.62, 44.6), (5.3, 43.5, .95))): p_, q_ = Vector((u, v, Q + .12)), Vector((u1, v1, z1)); tube(b, 'rope', [p_.lerp(q_, s) - Vector((0, 0, .18 * 4 * s * (1 - s))) for s in np.linspace(0, 1, 12)], .018, 6)
b.make('lines')
