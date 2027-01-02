# ---------- roofs to the horizon ----------
r = np.random.default_rng(21); PROT = []; before = set(C.objects)
def farhouse(seed, L, D, stone, roof):
    b = Lane(); q = random.Random(seed); zc = 0.; n = round(L / 2.75); bw = L / n
    for (x0, y0, x1, y1, l_) in ((0, 0, L, 0, L), (L, D, 0, D, L), (0, D, 0, 0, D), (L, 0, L, D, D)):
        b.add(stone, [(x0, y0, -26), (x1, y1, -26), (x1, y1, zc), (x0, y0, zc)], [(0, 1, 2, 3)], [[(0, -26), (l_, -26), (l_, 0), (0, 0)]]); d = Vector((x1 - x0, y1 - y0, 0)).normalized(); o = Vector((d.y, -d.x, 0)); m_ = round(l_ / 2.75)
        for f in range(4):
            for k in range(m_):
                c_ = Vector((x0, y0, 0)) + d * (l_ * (k + .5) / m_) + o * .04; z0 = -3.05 * (f + 1) + .1; rm = q.random(); b.add('pane', [c_ - d * .56 + Vector((0, 0, z0)), c_ + d * .56 + Vector((0, 0, z0)), c_ + d * .56 + Vector((0, 0, z0 + 2.3)), c_ - d * .56 + Vector((0, 0, z0 + 2.3))], [(0, 1, 2, 3)], [[(.02, 0), (.98, 0), (.98, 1), (.02, 1)]]); b.d['pane']['r'][-4:] = [rm] * 4
        R_ = Euler((0, 0, math.atan2(d.y, d.x))); mid = (Vector((x0, y0, 0)) + Vector((x1, y1, 0))) / 2; b.box('mould', mid + o * .2 + Vector((0, 0, .1)), (l_, .6, .4), R_); b.box('ironfar', mid + o * .55 + Vector((0, 0, -2.65)), (l_, .05, .8), R_) if q.random() < .7 else None
    top, zr, e = 3.1, 3.1 + q.uniform(.9, 1.9), 1.1; V = [(0, 0, .3), (L, 0, .3), (L, D, .3), (0, D, .3), (e, e, top), (L - e, e, top), (L - e, D - e, top), (e, D - e, top), (D / 2, D / 2, zr), (L - D / 2, D / 2, zr)] if L > D + 2 else [(0, 0, .3), (L, 0, .3), (L, D, .3), (0, D, .3), (e, e, top), (L - e, e, top), (L - e, D - e, top), (e, D - e, top), (L / 2 - .3, D / 2, zr), (L / 2 + .3, D / 2, zr)]
    b.add(roof, V, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], [[(0, 0)] * 4] * 4); b.add('zinc', V, [(4, 5, 9, 8), (5, 6, 9), (6, 7, 8, 9), (7, 4, 8)], [[(0, 0)] * 4, [(0, 0)] * 3, [(0, 0)] * 4, [(0, 0)] * 3])
    for k in range(n):
        for y, s in ((.25, -1), (D - .25, 1)): x = bw * (k + .5); b.box('mould', (x, y - s * .25, 1.55), (1.35, .9, 2.1)); b.box('zinc', (x, y - s * .2, 2.68), (1.6, 1.1, .14)); rm = q.random(); yy = y + s * .22; b.add('pane', [(x - .45, yy, .75), (x + .45, yy, .75), (x + .45, yy, 2.45), (x - .45, yy, 2.45)], [(0, 1, 2, 3)], [[(.02, 0), (.98, 0), (.98, 1), (.02, 1)]]); b.d['pane']['r'][-4:] = [rm] * 4
    for x in (.4, L - .4, L * q.uniform(.35, .65)):
        y0 = q.uniform(1.6, 3.); l_ = q.uniform(2.6, 4.6); zt = zr + q.uniform(.5, 1.6); b.box('render', (x, y0 + l_ / 2, (zt + 1.) / 2), (.6, l_, zt - 1.)); [b.box('pot', (x, y0 + .2 + (l_ - .4) * k / 7, zt + .3), (.22, .22, q.choice((.5, .6, .8)))) for k in range(8)]
    return b.make(f'far{seed}', Matrix.Translation((0, 0, -3000)))
KINDS = [(13., 11., 'stone', 'zinc2'), (18., 12., 'stone2', 'zinc2'), (22., 12., 'stone3', 'slate'), (16., 11., 'stone', 'slate'), (26., 13., 'stone2', 'zinc2'), (12., 12., 'stone3', 'zinc2')]; PR = [farhouse(40 + i, *k) for i, k in enumerate(KINDS)]; P, n_ = [], 0; r = np.random.default_rng(22)
def free(x, y): return not ((x < 62 and y < 100 and x > -60 and x < .9 * y + 4) or abs(x - y * .74) < (11 if y < 420 else 0) or math.hypot(x - 190, y - 1070) < 120 or (abs((x - 190) * .97 + (y - 1070) * .22) < 62 and 560 < y < 1700))
y = 40.
while y < 3000:
    step_ = 24. + y * .006; half = y * TH / 2 + 40
    for x in np.arange(-half, half, 27. + y * .004):
        xx, yy = x + r.normal(0, 3.), y + r.normal(0, 3.)
        if not free(xx, yy) or r.random() < .05: continue
        a = .55 * math.sin(xx / 330 + yy / 470) + .35 * math.sin(yy / 260 + 1) + (math.pi / 2 if r.random() < .45 else 0) + r.normal(0, .02); k = int(r.integers(len(PR))); zc = -5.6 + r.normal(0, 1.7) + (2.5 if r.random() < .06 else 0) + .0009 * y; n_ += 1; mw = Matrix.Translation((xx, yy, zc)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((-KINDS[k][0] / 2, -KINDS[k][1] / 2, 0))
        for o in PR[k]: q = o.copy(); C.objects.link(q); q.matrix_world = mw
    y += step_
print('far houses', n_); m, t, p = new('ground'); p.inputs['Base Color'].default_value = (.055, .055, .055, 1); X, Y = np.meshgrid(np.linspace(-6000, 6000, 30), np.linspace(-20, 12000, 40), indexing='ij'); grid('streets', X, Y, STREET - 1. + 0 * X, m)
# beyond: a blur of suburbs and the low hills in the west
m, t, p = new('mountain'); pos = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; n1, n2 = noise(t, pos, .004, 9, .7), noise(t, pos, .03, 8, .8); c = mixc(t, smooth(t, n2, .46, .56), by((.045, .065, .030), (.070, .064, .050)), mixc(t, n1, (.24, .22, .19), (.42, .40, .36))); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .95
X, Y = np.meshgrid(np.linspace(-8500, 8500, 420), np.linspace(2900, 11000, 120), indexing='ij'); Z = -20 + 95 * sm(5200, 8800, Y) * (.55 + .8 * fbm(X / 2600, Y / 3000, 3, 4)) + 6 * vn(X / 60, Y / 60, 4) * sm(2900, 3400, Y); grid('hills', X, Y, Z, m)
b = Lane()
for k in range(26): x = r.uniform(-3600, 3600); y = r.uniform(3400, 5600); h = r.uniform(28, 62) + (40 if r.random() < .15 else 0); b.box(('render', 'stone2', 'leadgrey')[k % 3], (x, y, h / 2 - 20), (r.uniform(18, 46), 18, h + 20), Euler((0, 0, r.uniform(-.5, .5))))
x, y = -560., 1500.; b.box('stone2', (x, y, 8), (46, 46, 56)); lathe(b, 'stone2', (x, y, 36), [(17, 0), (17, 14), (18.5, 14.5), (18.5, 16), (15, 16.5), (14.6, 24)], 24); lathe(b, 'gold', (x, y, 60), [(14.2, 0), (13.6, 5), (11.4, 10), (7.5, 14.5), (3.2, 17), (3., 19)], 24); lathe(b, 'gold', (x, y, 78), [(2.6, 0), (2.6, 6), (1.6, 7.5), (.5, 12), (.1, 22)], 10)
M['gold'] = flat('gold', (.50, .33, .09), .3, .7); b.make('farland'); lamp('lampDome', (x - 40, y - 60, 46), 60000, (1., .72, .42), 3.)
# plane trees along the avenue, seen from above
LF = leaf_mat('sway_plane', by([(.045, .085, .020), (.070, .115, .028), (.095, .140, .038)], [(.085, .065, .042), (.11, .085, .055)]), .5, .35); CL = [leaf_cluster(f'pl{i}', LF, 60 + i, 9, .30, .7) for i in range(4)]; P = []
if not WINTER:
    for d_ in np.arange(62., 400., 9.5):
        for s in (-6.5, 6.5): x = d_ * .74 + s * 1.2; y = d_ + s * -.7; c_ = unit3(r.normal(0, 1, (170, 3))) * r.uniform(.55, 1., (170, 1)) * [3.7, 3.7, 4.2] + [x, y, STREET + 10.5 + r.normal(0, .8)]; P.append(c_)
    P = np.concatenate(P); scatter('avenue', P, r.uniform(.8, 1.4, len(P)), CL, tilt=1.2)
b = Lane()
for d_ in np.arange(66., 420., 24.): x, y = d_ * .74 - 4., d_; lathe(b, 'lampglass', (x, y, STREET + 8.), [(0, 0), (.3, .2), (.3, .6), (0, .8)], 6); lamp(f'lampS{d_:.0f}', (x, y, STREET + 7.6), 1500, (1., .68, .38), .3)
for x in (-26., -14., -3.): lamp(f'lampT{x:.0f}', (x, 17., STREET + 7.), 1400, (1., .68, .38), .3)
b.make('streetlamps')
