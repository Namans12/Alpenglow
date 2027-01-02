# ---------- a daybed with linen, coffee on a low table, offerings, a shrine among the fields, a field hut ----------
mark = set(C.objects); b = Lane()
def cushion(name, mat, c, size, rot=(0, 0, 0), p_=3.2, puff=.5, seed=1, n=34):
    """a stuffed cushion: full in the middle, pinched at the corners, with a few creases"""
    u, v = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, n), indexing='ij'); d = np.clip((1 - np.abs(u) ** p_) * (1 - np.abs(v) ** p_), 0, 1) ** puff; cr = .035 * fbm(u * 2.2 + seed, v * 2.2, seed, 4) * d; pin = 1 - .05 * (np.abs(u * v)) ** 2; R = Matrix.LocRotScale(Vector(c), Euler(rot), None); out = []
    for sg in (1, -1): X, Y, Z = u * size[0] / 2 * pin, v * size[1] / 2 * pin, sg * (d * size[2] / 2 + cr * size[2] * 2); o = grid(f'{name}{sg}', X, Y, Z, M[mat]); uv = o.data.uv_layers.new(name='UVMap'); li = np.zeros(len(o.data.loops), 'i4'); o.data.loops.foreach_get('vertex_index', li); uv.data.foreach_set('uv', np.stack([X.ravel()[li], Y.ravel()[li]], 1).astype('f4').ravel()); o.matrix_world = R
BX, BY = -1.55, 3.05; BW, BD, BH = 2.15, 1.02, .30  # the daybed, its long side to the view
for sx in (-1, 1):
    for sy in (-1, 1): b.box('teak', (BX + sx * (BW / 2 - .05), BY + sy * (BD / 2 - .05), .36 if sx > 0 else .17), (.085, .085, .72 if sx > 0 else .34), None, .002)
for sy in (-1, 1): b.box('teak', (BX, BY + sy * (BD / 2 - .03), BH - .03), (BW, .05, .15), None, .002)
for sx in (-1, 1): b.box('teak', (BX + sx * (BW / 2 - .03), BY, BH - .03), (.05, BD, .15), None, .002)
for z in (.50, .60, .70): b.box('teak', (BX + BW / 2 - .05, BY, z), (.035, BD - .1, .065), None, .002)
for k in range(12): b.box('teaklight', (BX - BW / 2 + .12 + k * .175, BY, BH + .03), (.10, BD - .08, .02), None, .001)
cushion('mattress', 'linen', (BX + .02, BY, BH + .115), (BW - .10, BD - .06, .17), p_=14, puff=.30, seed=2, n=46); cushion('pil1', 'pillow', (BX + .80, BY - .20, BH + .36), (.50, .50, .20), (0, 1.05, -.15), seed=3); cushion('pil2', 'pillow2', (BX + .64, BY + .20, BH + .35), (.46, .46, .19), (.1, .92, .2), seed=4); cushion('pil3', 'linen', (BX + .84, BY + .28, BH + .38), (.52, .52, .2), (0, 1.15, -.05), seed=5)
u, v = np.meshgrid(np.linspace(0, 1, 40), np.linspace(-.62, .78, 90), indexing='ij'); edge_ = BD / 2 - .01; ya = np.clip(v, -edge_, edge_); dn = np.abs(v) - edge_; X = BX - .78 + .42 * u + .03 * np.sin(v * 5) + .02 * vn(u * 3, v * 3, 2); Y = BY + ya + np.sign(v) * (.02 * sm(0, .05, dn) + .018 * np.sin(u * 26 + v * 4) * sm(0, .2, dn)); Z = BH + .212 - np.clip(dn, 0, None) + .008 * fbm(u * 5, v * 5, 3, 3)
o = grid('throw', X, Y, Z, M['throw']); uv = o.data.uv_layers.new(name='UVMap'); li = np.zeros(len(o.data.loops), 'i4'); o.data.loops.foreach_get('vertex_index', li); uv.data.foreach_set('uv', np.stack([v.ravel()[li], u.ravel()[li]], 1).astype('f4').ravel())
for k in range(40):
    for j in (0, -1): p = np.array([X[k, j], Y[k, j], Z[k, j]]); tube(b, 'linen', [p, p + [0, .004, -.03], p + [rnd.uniform(-.008, .008), .006, -.065]], .0032, 4)
# a low table with black coffee
TX, TY = -1.35, 1.62; b.box('teaklight', (TX, TY, .385), (.62, .46, .035), None, .002); [b.box('teak', (TX + sx * .26, TY + sy * .18, .185), (.045, .045, .37), None, .001) for sx in (-1, 1) for sy in (-1, 1)]; b.box('teak', (TX, TY, .12), (.52, .36, .02)); CP = (TX - .05, TY - .10, .403)
lathe(b, 'cup', CP, [(0, .002), (.055, .002), (.078, .012), (.080, .015), (.050, .007), (0, .006)], 28); lathe(b, 'cup', (CP[0], CP[1], CP[2] + .008), [(.024, 0), (.030, .010), (.040, .040), (.043, .066), (.0395, .066), (.036, .040), (.02, .012)], 28); lathe(b, 'coffee', (CP[0], CP[1], CP[2] + .008), [(0, .055), (.039, .055)], 24); tube(b, 'cup', [(CP[0] + .040 + .022 * math.sin(a), CP[1] + .0, CP[2] + .042 + .020 * math.cos(a)) for a in np.linspace(.1, 3.0, 9)], .005, 6); STEAM = PM @ Vector((CP[0], CP[1], CP[2] + .075)); b.box('pillow2', (TX + .16, TY + .05, .412), (.20, .15, .022), Euler((0, 0, .3)))
# canang sari: a palm-leaf tray of petals, set down fresh each morning
def offering(x, y, z, s=1., a0=.3):
    R = Euler((0, 0, a0)); b.box('palmleaf', (x, y, z + .006 * s), (.15 * s, .15 * s, .008 * s), R)
    for k in range(4): q = R.to_matrix() @ Matrix.Rotation(k * math.pi / 2, 3, 'Z'); c_ = Vector((x, y, z)) + q @ Vector((0, .074 * s, .018 * s)); b.box('palmleaf', c_, (.15 * s, .004, .020 * s), q.to_euler())
    for k in range(64): mt = ('petalpink', 'petalyellow', 'petalwhite', 'petalblue')[int(k / 64 * 4)]; a = k / 64 * 6.28 + rnd.uniform(-.2, .2); d = .066 * rnd.random() ** .6 * s; c_ = Vector((x + d * math.cos(a), y + d * math.sin(a), z + (.020 + .012 * rnd.random()) * s)); b.box(mt, c_, (.022 * s, .015 * s, .003), Euler((rnd.uniform(-.5, .5), rnd.uniform(-.5, .5), rnd.uniform(0, 6))), .002)
    tube(b, 'end', [(x + .02, y, z + .02), (x + .05, y + .01, z + .20 * s)], .0016, 4)
offering(.52, -.62, .002, 1.15); offering(-1.75, -1.38, -.168, 1.1, .9)
b.make('furnish'); placed(mark, PM)
# stepping stones through the grass
b = Lane()
for k, (x, y) in enumerate(PATH[2::4]): z = float(land(np.array([x]), np.array([y]))[0][0]); mark2 = set(C.objects); s_ = rnd.uniform(.24, .32); bb = Lane(); rough_box(bb, 'paving_step', -s_, s_, -s_ * .72, s_ * .72, -.12, .045, .05, .022, .05); bb.make(f'stone{k}'); placed(mark2, Matrix.Translation((x + rnd.uniform(-.06, .06), y, z)) @ Matrix.Rotation(rnd.uniform(-.5, .5), 4, 'Z'))
# the shrine of the fields: stone foot, wooden house for the goddess, black palm-fibre roof, checked cloth
def ground(x, y): return float(land(np.array([float(x)]), np.array([float(y)]))[0][0])
mark = set(C.objects); b = Lane()
for h, z0, z1 in ((.46, -.5, .14), (.38, .14, .26), (.29, .26, .80), (.36, .80, .88), (.42, .88, .97)): rough_box(b, 'lava', -h, h, -h, h, z0, z1, .025, .012, .05)
V = [(sx * .315, sy * .315, z) for z in (.34, .74) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; b.add('poleng', V, [(j, (j + 1) % 4, 4 + (j + 1) % 4, 4 + j) for j in range(4)], [[(0, 0), (8, 0), (8, 5), (0, 5)]] * 4)
b.box('teakdark', (0, 0, 1.28), (.52, .46, .58)); b.box('gilt', (0, -.235, 1.28), (.30, .02, .44)); b.box('teakdark', (0, -.25, 1.28), (.018, .02, .44)); [b.box('gilt', (sx * .30, sy * .27, 1.27), (.035, .035, .62)) for sx in (-1, 1) for sy in (-1, 1)]; b.box('gilt', (0, 0, 1.60), (.72, .66, .05)); b.box('teakdark', (0, 0, 1.0), (.70, .62, .05))
n = 12; V = []; prof = ((.60, 1.58), (.57, 1.68), (.40, 1.88), (.22, 2.10), (.06, 2.28)); ring = [(math.copysign(abs(math.cos(a)) ** .45, math.cos(a)), math.copysign(abs(math.sin(a)) ** .45, math.sin(a))) for a in np.arange(24) / 24 * 6.2832]
for q, z in prof: V += [(q * cx * 1.03, q * cy * .95, z + .02 * rnd.random()) for cx, cy in ring]
b.add('ijuk', V, [(i * 24 + j, i * 24 + (j + 1) % 24, (i + 1) * 24 + (j + 1) % 24, (i + 1) * 24 + j) for i in range(4) for j in range(24)], [[(j * .1, i * .2), (j * .1 + .1, i * .2), (j * .1 + .1, i * .2 + .2), (j * .1, i * .2 + .2)] for i in range(4) for j in range(24)]); lathe(b, 'lava', (0, 0, 2.26), [(.07, 0), (.05, .05), (.06, .09), (.02, .16), (0, .22)], 12)
ux, uy = .86, .25; tube(b, 'teaklight', [(ux, uy, -.3), (ux + .01, uy, 2.75)], .021, 8); lathe(b, 'umbrella', (ux, uy, 2.38), [(.50, 0), (.48, .03), (.33, .14), (.14, .25), (.0, .30)], 28, 1., 14, .018); lathe(b, 'petalwhite', (ux, uy, 2.38), [(.50, .0), (.505, -.06)], 28, 1., 14, .018); lathe(b, 'umbrella', (ux, uy, 2.32), [(.505, .0), (.51, -.10)], 28, 1., 14, .03); lathe(b, 'gilt', (ux, uy, 2.67), [(.02, 0), (.03, .03), (0, .09)], 8)
offering(0, -.34, .975, 1.2); SH = (4.55, 19.3); b.make('shrine'); placed(mark, Matrix.Translation((*SH, ground(*SH) - .02)) @ Matrix.Rotation(-.28, 4, 'Z'))
# a hut where the farmer waits out the rain, with one lamp
mark = set(C.objects); b = Lane()
for sx in (-1, 1):
    for sy in (-1, 1): b.log('teakdark', (sx * .95, sy * .75, -.6), (sx * .92, sy * .72, 2.05), .05, 8)
b.box('teak', (0, 0, .62), (2.1, 1.7, .07)); [b.log('teakdark', (-1.1, sy * .74, 2.0), (1.1, sy * .74, 2.0), .04, 8) for sy in (-1, 1)]; [b.box('matting', (-.93, 0, 1.0), (.03, 1.5, .70)), b.box('matting', (0, .74, 1.0), (1.9, .03, .70))]
for sy in (-1, 1): X, Y = np.meshgrid(np.linspace(-1.45, 1.45, 40), np.linspace(0, 1, 18), indexing='ij'); o = grid(f'hutroof{sy}', X, sy * 1.25 * (1 - Y), 1.86 + .98 * Y + .05 * vn(X * 7, Y * 6, 2) + .05, M['thatch']); uv = o.data.uv_layers.new(name='UVMap'); li = np.zeros(len(o.data.loops), 'i4'); o.data.loops.foreach_get('vertex_index', li); uv.data.foreach_set('uv', np.stack([X.ravel()[li] * 3, Y.ravel()[li]], 1).astype('f4').ravel())
b.box('bulbwarm', (.3, .0, 1.78), (.07, .07, .10)); HT = (15.2, 46.5); mw = Matrix.Translation((*HT, ground(*HT) + .1)) @ Matrix.Rotation(.5, 4, 'Z'); lamp('lampHut', mw @ Vector((.3, 0, 1.66)), 30, (1., .62, .30), .05); b.make('hut'); placed(mark, mw)
# lights of a few houses among the trees on the far side
b = Lane()
for x, y, h in ((88., 262., 5.), (96., 270., 4.), (132., 305., 6.), (60., 330., 5.), (-38., 180., 6.), (14., 620., 9.), (150., 760., 10.), (-90., 540., 9.), (210., 840., 10.)): z = float(wild(np.array([x]), np.array([y]))[0]) + h; b.box('bulbwarm', (x, y, z), (.28 * y / 250, .2, .22 * y / 250))
b.make('farlights')
# two white herons and a few ducks on the water
b = Lane()
def heron(x, y, z, a, s=1.):
    c, n_ = math.cos(a), math.sin(a); g = lambda u, h: (x + c * u * s, y + n_ * u * s, z + h * s)
    for k in (-.02, .02): b.log('end', (x - n_ * k, y + c * k, z - .1), (x - n_ * k, y + c * k, z + .24 * s), .006, 5, 'end', 0)
    tube(b, 'egret', [g(-.26, .25), g(-.17, .29), g(-.05, .33), g(.06, .38), g(.12, .43)], [.006, .045, .075, .062, .030], 10); tube(b, 'egret', [g(.10, .41), g(.16, .47), g(.13, .55), g(.10, .62), g(.13, .68), g(.18, .69)], [.032, .022, .017, .015, .019, .012], 8); tube(b, 'nutripe', [g(.175, .69), g(.26, .675)], [.010, .002], 5)
heron(3.1, 24.5, -.04, 2.5, 1.15); heron(4.4, 26.8, -.04, .5, 1.1); heron(10.6, 21.5, ground(10.6, 21.5), 2., 1.1); b.make('birds')
