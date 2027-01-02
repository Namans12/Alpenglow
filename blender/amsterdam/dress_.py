# ---------- bicycles, lamps ----------
src_ = open(os.path.join(HERE, 'street', 'dress_.py'), encoding='utf8').read(); BIKE = src_[src_.index('b = Lane(); R_ = .345'):src_.index('by_ = 7.9')]; BK = []; LAMPMAT = {}
def bicycle(col, name, basket=False):
    """the bicycle of Maple street in another colour; its own frame: wheels on y = 0, front towards +x"""
    global b
    painted('bikepaint', col, .3, .05); M['bikepaint'] = M.pop('bikepaint'); exec(BIKE, globals())
    if basket:
        for k in range(8): f = k / 7; tube(b, 'plank', [(.86 + (.17 + .03 * f) * sx + .12, (.20 + .03 * f) * sy, .72 + .26 * f) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))], .010, 5, True)
        for k in range(26): a = k / 26; q = a * 4; s_ = [(-1 + 2 * (q % 1), -1), (1, -1 + 2 * (q % 1)), (1 - 2 * (q % 1), 1), (-1, 1 - 2 * (q % 1))][int(q)]; b.log('plank', (.98 + .17 * s_[0], .20 * s_[1], .72), (.98 + .20 * s_[0], .23 * s_[1], .98), .006, 4, 'plank', 0)
    obs = b.make(name); [(C.objects.unlink(o), LIB.objects.link(o)) for o in obs]; return obs
def park(objs, mw):
    for o in objs: q = o.copy(); C.objects.link(q); q.matrix_world = mw
COL = [(.014, .015, .016), (.030, .060, .050), (.10, .020, .016), (.030, .050, .090), (.16, .15, .13)]
for i, c_ in enumerate(COL): BK.append(bicycle(c_, f'bike{i}', i in (0, 2)))
print('bike faces', sum(len(o.data.polygons) for o in BK[0]))
def lean(u, v, z, rz, i, a=.16): park(BK[i], spot(u, v, z) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(a, 4, 'X'))
rnd.seed(31)
for v in (24.6, 26.3, 30.2, 31.9, 33.4, 39.3, 40.9, 42.6, 45.2, 52.4, 54.0, 55.6): lean(UL - .62 - rnd.uniform(0, .12), v, Q + .01, math.pi / 2 if rnd.random() < .5 else -math.pi / 2, rnd.randrange(5), .15 if rnd.random() < 9 else 0)
for v in (35., 36.6, 40.2, 41.6, 43., 50.2, 52., 53.5): lean(UR + .62 + rnd.uniform(0, .12), v, Q + .01, math.pi / 2 if rnd.random() < .5 else -math.pi / 2, rnd.randrange(5), .10)
for u in (-17.6, -15.9, -14.4, -9.0, -7.5, -6.0, -1.6, 0., 1.7, 3.2): a_ = math.atan(float(deck(u + .5) - deck(u - .5))); park(BK[rnd.randrange(5)], Matrix.Translation((u, BV + .42, float(deck(u)))) @ Matrix.Rotation(-a_, 4, 'Y') @ Matrix.Rotation(.14, 4, 'X'))
def crownlamp(b, name, x, y, z, e=1000., rz=0.):
    """the crown lantern: an iron post on a square foot, a six-sided lantern, a crown on top"""
    lathe(b, 'ironred', (x, y, z), [(.23, 0), (.23, .16), (.17, .22), (.155, .78), (.19, .82), (.19, .88), (.11, 1.0), (.075, 1.15), (.060, 2.0), (.085, 2.04), (.055, 2.10), (.046, 3.25), (.085, 3.30), (.05, 3.38), (.12, 3.52), (.15, 3.56)], 14, 1, 7, .04); b.log('ironred', (x - .34, y, z + 3.05), (x + .34, y, z + 3.05), .020, 7, 'ironred', 0); lathe(b, 'lampglass', (x, y, z + 3.57), [(.125, 0), (.235, .50)], 6); lathe(b, 'ironblack', (x, y, z + 4.07), [(.265, 0), (.255, .04), (.15, .20), (.12, .22), (.10, .30), (.13, .33), (.05, .40), (.02, .50), (0, .52)], 6)
    for k in range(6): a = k * math.pi / 3; b.log('ironblack', (x + .128 * math.cos(a), y + .128 * math.sin(a), z + 3.56), (x + .242 * math.cos(a), y + .242 * math.sin(a), z + 4.09), .013, 5, 'ironblack', 0); lathe(b, 'brass_', (x + .21 * math.cos(a), y + .21 * math.sin(a), z + 4.14), [(.02, 0), (.035, .05), (0, .12)], 6)
    lamp('lamp_' + name, (x, y, z + 3.86), e, (1., .60, .28), .12)
b = Lane(); i = 0
for u, v in ((-22.3, 29.0), (-22.3, 46.0), (-22.3, 58.6), (8.7, 40.6), (8.7, 59.0), (-22.3, 76.), (-22.3, 98.), (-22.3, 122.), (8.7, 76.5), (8.7, 97.), (8.7, 120.), (-22.3, 148.), (8.7, 145.), (8.7, 172.), (-22.3, 176.)): o = spot(u, v).translation; crownlamp(b, f'q{i}', o.x, o.y, Q, 900.); i += 1
for u in (UC - 4.9, UC + 4.9): crownlamp(b, f'b{u:.0f}', u, BV + .15, float(deck(u)), 800.)
for o in b.make('lamps'):
    if any(m_ and m_.name.startswith('lampglass') for m_ in o.data.materials): o.visible_shadow = False
# a bench, flower tubs by the doors, iron bollards
b = Lane()
for u, v in ((-24.6, 41.), (-24.6, 27.2)):
    Mx = spot(u, v, Q); [b.box('dgreen', Mx @ Vector((.0 + k * .11, 0, .45)), (.09, 1.7, .035)) for k in range(4)]; [b.box('dgreen', Mx @ Vector((-.06, 0, .58 + k * .12)), (.03, 1.7, .09)) for k in range(3)]; [b.box('ironblack', Mx @ Vector((.15, s_, .22)), (.42, .05, .45)) for s_ in (-.7, .7)]
FLW = leaf_mat('sway_geranium', by([(.62, .030, .035), (.70, .10, .12), (.62, .030, .035), (.050, .10, .022), (.070, .13, .03)], [(.50, .12, .10), (.45, .20, .05), (.06, .09, .025), (.07, .10, .03)], [(.030, .060, .022), (.045, .080, .030), (.026, .050, .020)]), .6, .3); FC = [leaf_cluster(f'ger{i}', FLW, 900 + i, 9, .075, .8) for i in range(4)]; PF = []
for k, v0 in MARKS.items() if False else []: pass
for v in (23.1, 27.9, 29.6, 34.1, 38.3, 40.4, 47.0, 54.3, 60.2, 66.5, 73.):
    Mx = spot(FL + .55, v, Q); lathe(b, 'clay' if rnd.random() < .6 else 'dgreen', Mx.translation, [(.0, .0), (.17, 0), (.25, .42), (.27, .44), (.24, .44), (.22, .36), (0, .36)], 14); q = unit3(rng.normal(0, 1, (110, 3))); q[:, 2] = np.abs(q[:, 2]); PF.append(np.array(Mx.translation) + [0, 0, .46] + q * [.30, .30, .42])
b.make('bits'); PF = np.concatenate(PF); scatter('tubs', PF, rng.uniform(.8, 1.3, len(PF)), FC, tilt=1.5)
# a church tower over the far roofs: brick below, white timber lanterns, a lead crown
b = Lane(); W = 9.; b.box('bbrown', (0, 0, 15), (W, W, 30)); [b.box('sandst', (0, 0, z), (W + .7, W + .7, .6)) for z in (11.5, 21., 30.2)]; [b.box('sandst', (sx * W / 2, sy * W / 2, 15), (.9, .9, 30)) for sx in (-1, 1) for sy in (-1, 1)]
for rz in range(4):
    c_, s_ = math.cos(rz * math.pi / 2), math.sin(rz * math.pi / 2); q = lambda x, y, z: (c_ * x - s_ * y, s_ * x + c_ * y, z); bx = lambda mat, x, y, z, sx, sy, sz: b.box(mat, q(x, y, z), (sx, sy, sz), Euler((0, 0, rz * math.pi / 2)))
    for x in (-1.9, 1.9): bx('dark', x, -W / 2 - .02, 25.4, 1.8, .2, 5.6); [bx('sandst', x, -W / 2 - .10, 23.2 + k * .62, 1.8, .14, .16) for k in range(8)]
    b.log('dblue', q(0, -W / 2 - .05, 17.6), q(0, -W / 2 - .22, 17.6), 1.95, 28, 'dblue', 0); [b.box('brass_', q(1.62 * math.cos(a), -W / 2 - .26, 17.6 + 1.62 * math.sin(a)), (.20, .20, .34)) for a in np.arange(12) * math.pi / 6]; board(b, 'brass_', q(0, -W / 2 - .30, 17.6), q(.95, -W / 2 - .30, 18.2), .07, .16); board(b, 'brass_', q(0, -W / 2 - .30, 17.6), q(-.25, -W / 2 - .30, 19.1), .07, .14); bx('ironwhite', 0, -3.05, 35.2, 2.2, .2, 6.4); bx('dark', 0, -3.2, 35., 1.5, .2, 5.2)
b.box('ironwhite', (0, 0, 31.2), (8., 8., 1.6)); b.box('ironwhite', (0, 0, 35.2), (5.9, 5.9, 7.)); b.box('ironwhite', (0, 0, 39.), (7.1, 7.1, .7)); lathe(b, 'lead', (0, 0, 39.3), [(4.4, 0), (3.6, .8), (2.9, 2.6), (2.7, 3.4)], 8); lathe(b, 'ironwhite', (0, 0, 42.6), [(2.5, 0), (2.5, 5.4), (3.2, 5.6), (3.2, 6.2)], 8); [b.box('dark', (2.46 * math.cos(a), 2.46 * math.sin(a), 45.2), (.12, 1.15, 3.9), Euler((0, 0, a))) for a in (np.arange(8) + .5) * math.pi / 4]; lathe(b, 'lead', (0, 0, 48.8), [(3.2, 0), (2.5, .7), (1.9, 1.5), (1.75, 2.2), (2.5, 3.4), (2.75, 4.6), (2.3, 6.0), (1.3, 7.2), (.7, 8.2), (.5, 9.6), (.8, 10.2), (.5, 10.9), (.18, 12.), (.08, 17.)], 16); lathe(b, 'brass_', (0, 0, 65.4), [(0, 0), (.55, .5), (0, 1.1)], 10)
b.make('tower', GM.inverted() @ Matrix.Translation((79., 430., 0)) @ Matrix.Rotation(.42, 4, 'Z')); lamp('lampTower', GM.inverted() @ Vector((68., 405., 34.)), 9000, (1., .74, .46), 1.5)
