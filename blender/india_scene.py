# ---------- ground ----------
STEPS, SLANT, SUNK = (12.4, 12.85), 33., -.30  # two low steps down, a level stretch, then a slope to the temple
def fall(y): return sum(-.15 * (np.asarray(y) > q) for q in STEPS) - .002 * np.maximum(0, np.asarray(y) - 12.85) - .034 * np.maximum(0, np.asarray(y) - SLANT)
zc = lambda y: float(fall(y))
def lie(x, y):  # the lane sags to a shallow drain along the middle, with hollows where the puddles stand
    return -.030 * np.exp(-((x - .15 - .35 * vn(y * .16, 3.3, 1)) / .75) ** 2) + .024 * fbm(x * .55 + 3, y * .42, 2, 3) + .02 * sm(1.1, 1.9, np.abs(x - .2)) + .005
floor('lane_near', -1.62, 2.0, 7.2, 20., 0., .014, 3, low=lie, drop=fall); floor('lane_mid', -1.62, 2.0, 19.97, 40., 0., .03, 4, low=lie, drop=fall); floor('lane_far', -6., 4.6, 39.96, 62., 0., .07, 5, low=lie, drop=fall)
floor('terrace', -10.5, -1.62, 5.6, 11.3, TER, .016, 6, (.62, .98), (.55, .8), low=lambda x, y: .016 * fbm(x * .5, y * .5, 4, 3))
b = Lane()
for a, c, x0, x1 in ((5., 12.41, -1.72, 1.95), (12.41, 12.86, -1.72, 1.95), (12.86, SLANT, -1.72, 1.95), (SLANT, 40.1, -1.72, 1.95), (39.9, 62., -6., 4.6)): b.add('black', [(x0, a, zc(a + .02) - .1), (x1, a, zc(a + .02) - .1), (x1, c, zc(c - .02) - .1), (x0, c, zc(c - .02) - .1)], [(0, 1, 2, 3)], [[(0, 0), (1, 0), (1, 1), (0, 1)]])  # under the paving, so no sky shows between its parts
for y in STEPS:  # long worn stones along the edge of each step
    x0 = -1.46
    while x0 < 1.8: w = rnd.uniform(.75, 1.25); x1_ = 1.96 if 1.96 - x0 - w < .4 else x0 + w; rough_box(b, 'steps', x0, x1_ - .015, y - .33, y + .015, zc(y + .01) - .12, zc(y - .1) + .016, .028, .009, .06, foot=zc(y) - 1); x0 = x1_
rough_box(b, 'steps', -1.92, -1.50, 5.6, 11.4, -.05, TER + .022, .035, .010, .05)                      # terrace edge
rough_box(b, 'steps', -1.55, -1.14, 8.1, 10.2, -.05, .20, .035, .010, .05)                             # one step down to the lane
rough_box(b, 'mossy', -10.6, -1.42, 11.3, 11.72, -2.5, TER + .82, .07, .022, .05, foot=TER, wob=.05)     # parapet
rough_box(b, 'mossy', -1.78, -1.38, 11.05, 11.78, -.05, TER + .98, .06, .016, .05)                      # its end pier
rough_box(b, 'mossy', -1.76, -1.42, 11.78, 19.6, -.6, .82, .07, .020, .06, foot=0., wob=.06)              # low wall along the lane
rough_box(b, 'mossy', -10.9, -10.5, 5., 11.7, -1., TER + .82, .07, .02, .08, foot=TER)
g_ = [(-60, -2.2), (60, -2.2)]; b.add('steps', [(-300, 11.7, -1.6), (-1.7, 11.7, -1.6), (-1.7, 400, -1.6), (-300, 400, -1.6)], [(0, 1, 2, 3)], [[(0, 0), (90, 0), (90, 90), (0, 90)]]); b.add('steps', [(1.9, 7, -.4), (300, 7, -.4), (300, 400, -1.7), (1.9, 400, -1.7)], [(0, 1, 2, 3)], [[(0, 0), (90, 0), (90, 90), (0, 90)]])

# ---------- the balcony house, on the right ----------
FX, PX, Y0, Y1 = 3.1, 1.92, 3.6, 14.7; FL = 3.42
rough_box(b, 'steps', PX, FX + .1, Y0, Y1, -.7, .52, .04, .012, .06, foot=0.)
for y0, y1, z in ((9.1, 10.7, .34), (8.85, 10.95, .17)): rough_box(b, 'steps', PX - (.32 if z > .2 else .62), PX + .05, y0, y1, -.05, z, .035, .010, .05, foot=0.)
U = lambda y: Y1 - y
ops0 = [(U(6.1), U(4.9), .52, 2.75), (U(8.3), U(7.2), 1.3, 2.7), (U(10.75), U(9.2), .52, 2.85), (U(13.1), U(11.9), 1.3, 2.7)]
w0 = Wall(b, 'ochre', (FX, Y1), (FX, Y0), .4, FL - .1, ops0, foot=.5); w0.door(*ops0[0]); w0.window(*ops0[1], shut='shutgreen', open_=1.); w0.door(*ops0[2]); w0.window(*ops0[3], shut='shutgreen', open_=1.)
ops1 = [(U(y + .62), U(y - .62), FL + .22, FL + 2.45) for y in (5.4, 7.7, 10., 12.6)]; w1 = Wall(b, 'cream', (FX, Y1), (FX, Y0), FL - .1, FL + 3.4, ops1, foot=FL)
for q in ops1: w1.window(*q, shut='shutgreen', open_=1., bars=False)
Wall(b, 'ochre', (12, Y1), (FX, Y1), .0, FL + 3.4); b.box('wood', (FX - .02, (Y0 + Y1) / 2, FL - .05), (.12, Y1 - Y0, .22))
POST = [y for y in (4.6, 6.85, 9.1, 11.35, 13.6)]; X1 = 2.06; BX = 1.62
def bracket(x, y, z, dx, dy, s=1.):
    """a carved strut: scrolled outline cut from a board"""
    pts = [(0, 0), (.62, 0), (.66, -.05), (.60, -.11), (.50, -.10), (.44, -.17), (.46, -.25), (.38, -.31), (.29, -.28), (.24, -.36), (.27, -.45), (.19, -.53), (.10, -.52), (.09, -.62), (.0, -.70)]; pts = [(a * s, c * s) for a, c in pts]; w = Vector((-dy, dx, 0)) * .085; slab_poly(b, 'wood', pts, Vector((x, y, z)) - w / 2, (dx, dy, 0), (0, 0, 1), w)
    slab_poly(b, 'wood', [(a * .8 + .03 * s, c * .8 - .03 * s) for a, c in pts], Vector((x, y, z)) - w * .8, (dx, dy, 0), (0, 0, 1), w * 1.6)
def post(x, y, z0, z1, r=.095, base=True):
    if base: rough_box(b, 'steps', x - .19, x + .19, y - .19, y + .19, z0 - .01, z0 + .30, .02, .004, .08, foot=z0 - 1); lathe(b, 'steps', (x, y, z0 + .29), [(.17, 0), (.18, .03), (.15, .06), (.125, .08), (.14, .11), (.12, .14)], 16); z0 += .42
    H = z1 - z0; lathe(b, 'wood', (x, y, z0), [(r * 1.25, 0), (r * 1.3, .05), (r * 1.02, .09), (r * 1.12, .13), (r, .18), (r * .92, H * .5), (r * .86, H - .42), (r * 1.08, H - .38), (r * .9, H - .33), (r * 1.2, H - .27), (r * 1.25, H - .24)], 16); b.box('wood', (x, y, z1 - .12), (.26, .26, .24), None, .003); b.box('wood', (x, y, z1 - .27), (.21, .21, .06), None, .002)
for y in POST:
    post(X1, y, .52, FL - .34); bracket(X1 - .1, y, FL - .14, -1, 0, .62); bracket(X1, y + .1, FL - .30, 0, 1, .9); bracket(X1, y - .1, FL - .30, 0, -1, .9)
    b.box('wood', ((BX + FX) / 2, y, FL - .05), (FX - BX + .1, .15, .17))
    post(BX + .12, y, FL + .14, FL + 2.62, .062, False); bracket(BX + .12, y + .06, FL + 2.5, 0, 1, .55); bracket(BX + .12, y - .06, FL + 2.5, 0, -1, .55)
b.box('wood', (X1, (Y0 + Y1) / 2, FL - .20), (.17, Y1 - Y0, .2)); b.box('wood', (BX + .12, (Y0 + Y1) / 2, FL + 2.70), (.13, Y1 - Y0, .17))
for y in np.arange(Y0 + .15, Y1, .42): b.box('wood', ((BX + FX) / 2, y, FL + .015), (FX - BX, .07, .09))
for i, x in enumerate(np.arange(BX + .07, FX, .15)): b.box('woodlit', (x, (Y0 + Y1) / 2, FL + .085), (.142, Y1 - Y0, .035))
b.box('wood', (BX - .02, (Y0 + Y1) / 2, FL + .02), (.05, Y1 - Y0, .24)); lobes = lambda n, w, h: [(0, 0)] + [(w * (i + q) / n, -h * (.35 + .65 * math.sin(math.pi * q) ** .8)) for i in range(n) for q in (.04, .25, .5, .75, .96)] + [(w, 0)]
slab_poly(b, 'wood', lobes(58, Y1 - Y0, .085), (BX - .05, Y0, FL - .09), (0, 1, 0), (0, 0, 1), (.022, 0, 0))
# railing: carved lower panel, turned balusters, moulded rail
RZ = FL + .10
for z, hh, ww in ((RZ + .06, .07, .07), (RZ + .34, .05, .06), (RZ + .93, .07, .11)): b.box('wood', (BX + .02, (Y0 + Y1) / 2, z), (ww, Y1 - Y0, hh))
n_ = int((Y1 - Y0) / .155)
for i in range(n_):
    y = Y0 + (i + .5) * (Y1 - Y0) / n_; lathe(b, 'wood', (BX + .02, y, RZ + .36), [(.024, 0), (.016, .03), (.030, .09), (.034, .14), (.020, .22), (.013, .28), (.020, .34), (.030, .40), (.022, .47), (.014, .53)], 8)
    slab_poly(b, 'wood', [(math.cos(a) * r, math.sin(a) * r * 1.25) for a, r in ((k * math.pi / 8, .072 if k % 2 == 0 else .036) for k in range(16))], (BX + .005, y, RZ + .20), (0, 1, 0), (0, 0, 1), (.025, 0, 0))
# eave over the balcony
ex, ez, tx_, tz = BX - .62, FL + 2.52, FX + 2.2, FL + 4.32; sl = math.hypot(tx_ - ex, tz - ez); vv = ((tx_ - ex) / sl, 0, (tz - ez) / sl); tiles('eave0', (ex, Y1 + .35, ez + .09), (0, -1, 0), vv, Y1 - Y0 + .4, sl, 71)
b.add('wood', [(ex, Y0, ez + .03), (ex, Y1 + .35, ez + .03), (tx_, Y1 + .35, tz + .03), (tx_, Y0, tz + .03)], [(0, 1, 2, 3)], [[(0, 0), (0, 11), (5, 11), (5, 0)]])
for y in np.arange(Y0 + .1, Y1 + .35, .46): b.log('wood', (ex + .03, y, ez - .02), (ex + 2.1, y, ez - .02 + 2.07 * (tz - ez) / (tx_ - ex)), .04, 7, 'end', .02)
b.box('wood', (ex - .01, (Y0 + Y1 + .35) / 2, ez + .02), (.035, Y1 - Y0 + .35, .12)); slab_poly(b, 'wood', lobes(74, Y1 - Y0 + .35, .13), (ex - .03, Y0, ez - .03), (0, 1, 0), (0, 0, 1), (.022, 0, 0))

# ---------- houses down the lane and across the roofs ----------
W2 = house(b, 2.72, 9.5, 15.7, 24.2, 0, 6.3, 'terra', 'y', ('-y', '-x'), 3.0, 2, rise=1.9, door='-x', over=.6)
rough_box(b, 'steps', 1.95, 3.2, 14.6, 15.7, -.9, .22, .04, .012, .08, foot=-.3); rough_box(b, 'steps', 1.95, 2.75, 15.6, 24.3, -.9, .42, .04, .012, .08, foot=0.); rough_box(b, 'steps', 1.62, 2.0, 18.6, 20.6, -.9, .06, .035, .01, .08, foot=0.)
for y in (17., 19.6, 22.4):  # jharokha: closed wooden bays on brackets
    for sx in (-.42, .42): bracket(2.72, y + sx, 3.35, -1, 0, .75)
    b.box('wood', (2.42, y, 3.42), (.66, 1.3, .12)); b.box('wood', (2.40, y, 5.0), (.70, 1.36, .1))
    for sx in (-.6, -.2, .2, .6): b.box('wood', (2.12, y + sx, 4.2), (.07, .07, 1.5))
    b.box('woodlit', (2.13, y, 3.72), (.04, 1.2, .5)); b.add('room', [(2.16, y + .6, 3.98), (2.16, y - .6, 3.98), (2.16, y - .6, 4.9), (2.16, y + .6, 4.9)], [(0, 1, 2, 3)], [[(0, 0), (1, 0), (1, 1), (0, 1)]])
    tiles(f'jh{y}', (1.72, y + .85, 5.08), (0, -1, 0), (.86, 0, .51), 1.7, 1.2, int(y), .2, .24)
W3 = house(b, 2.35, 9.2, 24.9, 33.4, -.25, 5.4, 'cream', 'y', ('-y', '-x'), 2.8, 3, rise=1.7, door='-x'); rough_box(b, 'steps', 1.7, 2.4, 25., 33., -1.2, .15, .04, .01, .12, foot=0.)
house(b, 2.1, 8., 34.2, 43., -.5, 5.6, 'rose', 'flat', ('-y', '-x'), 3., 4, door='-x'); house(b, .2, 6.5, 44., 51., -.85, 3.6, 'ochre', 'x', ('-y', '-x'), 2.7, 5, rise=1.3, door='-y')
W6 = house(b, -7.2, -1.85, 20.6, 29.4, 0, 3.9, 'ochre', 'y', ('-y', '+x'), 3.0, 21, rise=1.75, door='+x', over=.5); rough_box(b, 'steps', -7.2, -1.83, 20.58, 29.4, -1.8, .03, .04, .01, .3, foot=-1.); rough_box(b, 'steps', 1.68, 2.2, 34.4, 42.6, -1.9, -.25, .04, .01, .12, foot=-.6); rough_box(b, 'steps', -1.95, -1.4, 30.4, 39., -1.9, -.05, .04, .01, .12, foot=-.4); rough_box(b, 'steps', -1.9, -1.35, 21., 29., -1., .16, .04, .01, .1, foot=0.)
house(b, -7.4, -1.9, 30.2, 39.4, -.3, 5.6, 'terra', 'y', ('-y', '+x'), 2.8, 7, rise=1.8, door='+x'); house(b, -10., -4.6, 40.5, 48., -.8, 6.2, 'white', 'flat', ('-y', '+x'), 3., 8)
H9 = house(b, -13.4, -7.6, 15.4, 21.6, -1.6, 4.9, 'terra', 'flat', ('-y', '+x'), 2.25, 9, par=.10); balustrade(b, 'grey', -13.3, -7.7, 15.5, 3.38); balustrade(b, 'grey', 15.6, 21.4, -7.7, 3.38, axis='y')
house(b, -13.2, -7.9, 23.2, 29.6, -1.6, 5.2, 'white', 'y', ('-y', '+x'), 2.6, 10, rise=1.6); house(b, -24.5, -16., 18.8, 27., -1.6, 6.6, 'cream', 'x', ('-y', '+x'), 2.9, 11, rise=2.2, over=.6); house(b, -20.2, -13.9, 13.8, 18.4, -1.6, 3.3, 'rose', 'x', ('-y', '+x'), 2.8, 12, rise=1.2)
H13 = house(b, -16.5, -8.6, 32., 41., -1.6, 9.1, 'blue', 'flat', ('-y', '+x'), 3., 13); H14 = house(b, -27., -18.2, 32., 42., -1.6, 10.2, 'grey', 'flat', ('-y', '+x'), 3.1, 14); house(b, -24., -20., 35., 39., 9.3, 2.5, 'white', 'flat', ('-y', '+x'), 2.6, 15, par=.4)
house(b, -36., -27.6, 26., 35., -1.6, 7.4, 'ochre', 'flat', ('-y', '+x'), 3., 16)
r = random.Random(4); BT = [(-3., 66., 14.)]  # the rest of the old town, thinning out; the temple stands clear
for k in range(230):
    y = 46 + 210 * r.random() ** 1.5; x = r.uniform(-.80, .62) * y; w, l = r.uniform(5, 10), r.uniform(6, 11)
    if any(abs(x - a) < (w / 2 + c / 2 if i else 11) and abs(y - q) < (l / 2 + c / 2 if i else 11) for i, (a, q, c) in enumerate(BT)) or (y < 54 and -9 < x < 8): continue
    BT.append((x, y, max(w, l) * .92)); h = r.choice((5.5, 6.4, 8.6, 8.8, 9.6, 11.4)) * (1 if y < 120 else 1.15); h = min(h, 6.6) if abs(x / y + .03) < .16 and y < 110 else h
    house(b, x - w / 2, x + w / 2, y - l / 2, y + l / 2, -1.6, h, r.choice(('white', 'white', 'cream', 'ochre', 'grey', 'grey', 'terra', 'blue', 'rose')), 'flat' if r.random() < .72 or y > 110 else r.choice('xy'), ('-y', '+x' if x < 0 else '-x'), r.uniform(2.8, 3.1), 100 + k, detail=False, shade=y < 90, rise=1.7)
    if r.random() < .75: lathe(b, 'black', (x + r.uniform(-w, w) * .3, y - l * .2, h - 1.6 + .5), [(0, 0), (.55, 0), (.57, .1), (.53, .2), (.57, .3), (.53, .45), (.57, .6), (.53, .75), (.57, .9), (.45, 1.1), (.2, 1.2), (.18, 1.3), (0, 1.32)], 14, r.uniform(.9, 1.15))
    if r.random() < .5: q = (x + r.uniform(-w, w) * .4, y - l * .3, h - 1.6); b.log('iron', q, (q[0], q[1], q[2] + r.uniform(1.8, 3.4)), .025, 5, 'end', 0)
for x, y, z in ((-10.4, 36, 7.5), (-25.6, 34, 8.6), (-17.6, 24.6, 5.2)): lathe(b, 'black', (x, y, z), [(0, 0), (.55, 0), (.57, .1), (.53, .2), (.57, .3), (.53, .45), (.57, .6), (.53, .75), (.57, .9), (.45, 1.1), (.2, 1.2), (.18, 1.3), (0, 1.32)], 18)

# ---------- the swing ----------
M['brass'] = flat('brass', (.75, .48, .14), .32, .35); M['swingwood'] = surf('swingwood', 'old_planks_02', .8, (.62, .30, .16), .5, var=.2, spec=.3)
def swing_(name, x, y, z, rz):
    """a hichko: turned posts, a beam, a plank seat with a spindle back on brass chains"""
    q = Lane(); W, D, H = 2.1, .5, 1.72
    for sx in (-1, 1):
        for sy in (-1, 1): lathe(q, 'swingwood', (sx * W / 2, sy * D, 0), [(.07, 0), (.075, .05), (.045, .10), (.06, .2), (.04, .3), (.038, .85), (.06, .95), (.04, 1.05), (.036, 1.42), (.055, 1.52), (.04, H)], 14)
        q.box('swingwood', (sx * W / 2, 0, H), (.10, D * 2 + .2, .10)); q.box('swingwood', (sx * W / 2, 0, .22), (.06, D * 2, .07))
    q.box('swingwood', (0, 0, H + .09), (W + .35, .13, .13), None, .004); w = 1.66; d = .28; h = .42
    q.box('swingwood', (0, 0, h), (w, d * 2, .06), None, .004); q.box('sheet', (0, 0, h + .07), (w - .08, d * 2 - .04, .09), None, .01)
    for k in range(15): lathe(q, 'swingwood', (-w / 2 + .06 + k * (w - .12) / 14, d - .03, h + .03), [(.016, 0), (.024, .08), (.012, .16), (.024, .26), (.014, .38)], 8)
    q.box('swingwood', (0, d - .03, h + .44), (w, .05, .09), None, .003)
    for sx in (-1, 1):
        q.box('swingwood', (sx * (w / 2 - .03), 0, h + .28), (.05, d * 2, .05)); lathe(q, 'sareered', (sx * (w / 2 - .20), 0, h + .20), [(.0, -.10), (.09, -.09), (.10, 0), (.09, .09), (0, .10)], 14)
        for sy in (-1, 1):
            a, c = Vector((sx * (w / 2 - .03), sy * (d - .03), h)), Vector((sx * (w / 2 - .03), sy * .05, H + .02)); n = 34
            for i in range(n): q.log('brass', a.lerp(c, i / n), a.lerp(c, (i + .8) / n), .013 if i % 5 else .024, 6, 'brass', 0)
    q.make(name, Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z'))
rough_box(b, 'mossy', -11.7, -8.9, 16.3, 17.8, 3.2, 3.68, .04, .012, .08, foot=2.6); swing_('hichko', -10.3, 17.05, 3.68, math.radians(10))
m, t, p = new('mural'); im = nd(t, 'ShaderNodeTexImage'); im.image = bpy.data.images.load(os.path.join(HERE, 'india_mural.png')); t.links.new(nd(t, 'ShaderNodeTexCoord').outputs['UV'], im.inputs[0]); pos = nd(t, 'ShaderNodeNewGeometry').outputs['Position']
n1, n2 = noise(t, pos, 1.4, 9, .72), noise(t, pos, 9., 8, .7); wear = smooth(t, mth(t, 'ADD', mth(t, 'MULTIPLY', n1, .7), mth(t, 'MULTIPLY', n2, .3)), .29, .45)
c = mixc(t, 1., im.outputs[0], ramp(t, n2, [(.25, .55), (.75, 1.05)]), 'MULTIPLY'); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .9; t.links.new(mth(t, 'MULTIPLY', im.outputs[1], mth(t, 'MULTIPLY', wear, .88)), p.inputs['Alpha']); bb_ = nd(t, 'ShaderNodeBump'); bb_.inputs['Distance'].default_value = .02; t.links.new(n1, bb_.inputs['Height']); t.links.new(bb_.outputs[0], p.inputs['Normal']); M['mural'] = m
b.add('mural', [(-7.2, 20.592, 0), (-1.85, 20.592, 0), (-1.85, 20.592, 3.9), (-4.525, 20.592, 5.65), (-7.2, 20.592, 3.9)], [(0, 1, 2, 3, 4)], [[(0, 0), (1, 0), (1, 3.9 / 5.65), (.5, 1), (0, 3.9 / 5.65)]])

# ---------- the temple ----------
def ring(w):  # one quarter of the stepped plan, turned four times
    q = [(1., .0), (1., .24), (.96, .24), (.96, .27), (.90, .27), (.90, .46), (.86, .46), (.86, .49), (.79, .49), (.79, .66), (.74, .66), (.74, .74), (.66, .74), (.66, .79), (.49, .79), (.49, .86), (.46, .86), (.46, .90), (.27, .90), (.27, .96), (.24, .96), (.24, 1.)]; out = []
    for k in range(4): c_, s_ = round(math.cos(k * math.pi / 2)), round(math.sin(k * math.pi / 2)); out += [((c_ * x - s_ * y) * w, (s_ * x + c_ * y) * w) for x, y in q]
    return out
def stack(cx, cy, levels, mat='sand'):
    V = []; F = []; n = len(ring(1)); per = np.r_[0, np.cumsum([math.dist(a, c) for a, c in zip(ring(1), ring(1)[1:] + ring(1)[:1])])]
    for w, z in levels: V += [(cx + x, cy + y, z) for x, y in ring(w)]
    for i in range(len(levels) - 1): F += [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for j in range(n)]
    b.add(mat, V, F, [[(per[k % n], V[k][2]) for k in f] for f in F])
curve = lambda t: (1 - t ** 1.75) * .74 + .26
def spire(cx, cy, z0, w, h, bands, crown=True):
    L = []
    for i in range(bands):
        t0, t1 = i / bands, (i + 1) / bands
        for f, k in ((0, .975), (.10, .975), (.12, 1.012), (.30, 1.016), (.32, .992), (.44, .992), (.46, 1.012), (.62, 1.012), (.64, .985), (.98, .975)): t = t0 + (t1 - t0) * f; L.append((w * curve(t) * k, z0 + h * t))
    stack(cx, cy, L); z = z0 + h; q = w * .26
    if crown:
        lathe(b, 'sand', (cx, cy, z), [(q * .95, 0), (q * .8, q * .25), (q * .8, q * .5)], 24); lathe(b, 'sand', (cx, cy, z + q * .45), [(q * .8, 0), (q * 1.35, q * .16), (q * 1.55, q * .42), (q * 1.35, q * .68), (q * .7, q * .82)], 96, 1, 24, .055)
        lathe(b, 'gold', (cx, cy, z + q * 1.22), [(q * .55, 0), (q * .3, q * .12), (q * .62, q * .42), (q * .60, q * .62), (q * .24, q * .85), (q * .34, q * .95), (q * .12, q * 1.12), (q * .16, q * 1.3), (.01, q * 1.75)], 18)
def temple(cx, cy, z0, w, H):
    base = [(1.22, 0), (1.22, .5), (1.14, .55), (1.18, .8), (1.10, .9), (1.10, 1.2), (1.16, 1.3), (1.06, 1.45), (1.04, 3.4), (1.10, 3.5), (1.10, 3.7), (1.03, 3.8), (1.03, 5.2), (1.12, 5.35), (1.16, 5.6), (1.05, 5.75)]; stack(cx, cy, [(w * a, z0 + c) for a, c in base]); z = z0 + 5.7; h = H - 5.7
    spire(cx, cy, z, w, h * .86, 17)
    for dx, dy in ((0, -1), (0, 1), (1, 0), (-1, 0)): spire(cx + dx * w * .58, cy + dy * w * .58, z, w * .60, h * .60, 13); spire(cx + dx * w * .92, cy + dy * w * .92, z, w * .42, h * .36, 9)
    for dx in (-1, 1):
        for dy in (-1, 1): spire(cx + dx * w * .70, cy + dy * w * .70, z, w * .32, h * .42, 9); spire(cx + dx * w * .92, cy + dy * w * .92, z - .4, w * .25, h * .22, 7)
    mx = cx - w * 2.35; stack(mx, cy, [(w * 1.15 * a, z0 + c) for a, c in base[:-2]])  # the hall, under a stepped pyramid
    for i in range(9): k = 1.2 * (1 - i / 9.8); zz = z0 + 5.3 + i * .36; stack(mx, cy, [(w * k, zz), (w * k * 1.03, zz + .08), (w * k * 1.03, zz + .18), (w * k * .93, zz + .22), (w * k * .93, zz + .37)])
    lathe(b, 'sand', (mx, cy, z0 + 8.5), [(w * .22, 0), (w * .34, .14), (w * .36, .3), (w * .2, .5)], 60, 1, 20, .05); lathe(b, 'gold', (mx, cy, z0 + 8.95), [(.3, 0), (.42, .2), (.4, .35), (.14, .55), (.2, .65), (.02, 1.1)], 14)
TX, TY = -.9, 66.; TZ = -1.; temple(TX, TY, TZ, 4.1, 21.6); top_ = TZ + 22.6
b.log('gold', (TX + .5, TY, top_ - 1.6), (TX + .5, TY, top_ + 1.7), .045, 8, 'gold', 0); fl_ = [(0, 0), (2., -.15), (1.28, -.52), (1.92, -.94), (0, -1.06)]
FLAG_ = [(TX + .52, TY, top_ + 1.62), (TX + .52, TY, top_ + .56), (TX + 2.52, TY, top_ + 1.62)]  # hoist top, hoist foot, tip: the page draws the cloth, so it can fly
for k, (w_, z_) in enumerate(((7.4, -1.02), (7.8, -1.22), (8.2, -1.42))): rough_box(b, 'steps', TX - w_, TX + w_, TY - 6.6 - .45 * k, TY + 7, -3.4, z_, .05, .012, .25, foot=-2.)  # its plinth and steps, at the foot of the slope
exec(open(os.path.join(HERE, 'india_dress.py'), encoding='utf8').read())
