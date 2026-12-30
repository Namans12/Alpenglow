# ---------- the terrace ----------
gb = Lane(); FC = (AXIS, 15.2); EDGE, BACK = 7.4, 29.
lie = lambda x, y: .010 * vn(x / 3.1, y / 3.1, 6) + .006 * vn(x / 1.2, y / 1.2, 2) + .03 * sm(1.9, 3.6, np.hypot(x - FC[0], y - FC[1])) - .03
fl_ = floor('terrace', -14.5, EDGE + .1, 7.2, BACK + .35, 0., .027, 41, (.62, 1.45), (.46, .82), lie, 1.); fl_.matrix_world = GM
PROF = [(.075, 0), (.075, .05), (.052, .07), (.046, .10), (.060, .15), (.092, .22), (.104, .29), (.098, .36), (.074, .44), (.050, .52), (.041, .57), (.050, .60), (.052, .62), (.042, .64), (.068, .67), (.068, .71)]
def smoothprof(pr, n=3):
    p = np.array(pr); t_ = np.arange(len(p)); tt = np.linspace(0, len(p) - 1, (len(p) - 1) * n + 1); return [(float(np.interp(q, t_, p[:, 0])), float(np.interp(q, t_, p[:, 1]))) for q in tt]
BAL = B(); lathe(BAL, 'stone', (0, 0, 0), smoothprof(PROF, 2), 20); BAL.box('stone', (0, 0, .012), (.17, .17, .03)); BAL.box('stone', (0, 0, .70), (.16, .16, .03)); bo = BAL.make('balproto')
for o in bo: C.objects.unlink(o); LIB.objects.link(o)
BP = []
def rail(p0, p1, piers, pier0=True, pier1=True):
    p0, p1 = Vector((*p0, 0)), Vector((*p1, 0)); D = p1 - p0; L = D.length; u = D / L; an = math.atan2(u.y, u.x); e = Euler((0, 0, an)); n = piers; ps = [p0 + u * L * k / n for k in range(n + 1)]
    for k, q in enumerate(ps):
        if (k == 0 and not pier0) or (k == n and not pier1): continue
        rough_box(gb, 'stone', q.x - .21, q.x + .21, q.y - .21, q.y + .21, -.05, .98, .018, .005, .05); gb.box('stone', q + Vector((0, 0, .09)), (.52, .52, .18), e, .006); gb.box('coping', q + Vector((0, 0, 1.02)), (.56, .56, .10), e, .006); gb.box('coping', q + Vector((0, 0, .955)), (.49, .49, .05), e, .004)
    for a, c in zip(ps, ps[1:]):
        m_ = (a + c) / 2; s = L / n - .42; gb.box('stone', m_ + Vector((0, 0, .06)), (s, .32, .13), e, .005); gb.box('coping', m_ + Vector((0, 0, .925)), (s + .02, .36, .11), e, .006); gb.box('stone', m_ + Vector((0, 0, .855)), (s, .28, .04), e, .003); k_ = max(2, round(s / .235))
        for i in range(k_): q = a + u * (.21 + (i + .5) * s / k_); BP.append((q.x, q.y, .125, an))
rail((EDGE, 6.6), (EDGE, BACK), 8); rail((EDGE, BACK), (.95, BACK), 2, False); rail((-2.75, BACK), (X1 + .1, BACK), 1, True, False)
for x, y, z, an in BP: o = [put(q, GM @ Vector((x, y, z)), an + YAW + rnd.randrange(4) * 1.5708 + rnd.uniform(-.02, .02), rnd.uniform(.985, 1.01)) for q in bo]
for x in (.95, -2.75):                                                        # stone urns either side of the steps
    lathe(gb, 'stone', (x, BACK, 1.07), smoothprof([(.17, 0), (.17, .05), (.08, .09), (.07, .14), (.16, .20), (.25, .30), (.28, .42), (.25, .50), (.27, .54), (.33, .57), (.33, .60), (.27, .605), (.25, .55)], 2), 28, 1., 14, .018); gb.box('stone', (x, BACK, 1.085), (.38, .38, .05), None, .003)
for k in range(9): gb.box('stone', (AXIS, BACK + .38 + k * .36, -.09 - k * .20), (3.4, .42, .20), None, .008)
for sg in (-1, 1): slab_poly(gb, 'wallstone', [(0, .02), (.5, .02), (3.7, -1.75), (3.7, -2.6), (0, -2.6)], (AXIS + sg * 1.85 - .15, BACK + .1, 0), (0, 1, 0), (0, 0, 1), (.30, 0, 0))
gb.box('wallstone', (EDGE + .24, 17.6, -2.2), (.30, 23.6, 4.2), None, .01); gb.box('coping', (EDGE + .22, 17.6, -.09), (.44, 23.6, .14), None, .006)
for a, c in ((.65, EDGE + .4), (X1 - 1., -2.45)): gb.box('wallstone', ((a + c) / 2, BACK + .34, -2.2), (c - a, .3, 4.2), None, .01)
# ---------- the fountain ----------
def ring8(prof, mat, seg=8, turn=math.pi / 8, fine=6):
    """a moulded eight-sided basin, its edges rubbed round and its faces a little uneven"""
    th = np.arange(seg * fine) / (seg * fine) * 6.28319; a = (th - turn + math.pi / seg) % (6.28319 / seg) - math.pi / seg; k = 1 / np.cos(a); k = np.minimum(k, 1 / math.cos(math.pi / seg) * .985); P = np.array(smoothprof(prof, 3)); V = []
    for r, z in P: w = r * k * (1 + .006 * vn(th * 9, z * 6 + r * 3, 2)); V += [(FC[0] + a_ * math.cos(q), FC[1] + a_ * math.sin(q), z) for a_, q in zip(w, th)]
    n = len(th); F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(P) - 1) for j in range(n)]; gb.add(mat, V, F, [[(V[q][0] + V[q][1], V[q][2]) for q in f_] for f_ in F], True)
ring8([(2.12, -.06), (2.12, .10), (2.02, .12), (1.98, .16), (1.70, .165)], 'basin'); ring8([(1.90, .10), (1.90, .16), (1.84, .19), (1.80, .24), (1.83, .32), (1.90, .40), (1.92, .47), (1.86, .52), (1.88, .55), (1.97, .57), (1.98, .64), (1.93, .665), (1.66, .665), (1.62, .64), (1.60, .30), (1.58, .12)], 'basin')
c3 = (*FC, 0.)
lathe(gb, 'basin', c3, smoothprof([(.42, .10), (.42, .50), (.44, .54), (.36, .58), (.30, .62), (.26, .70), (.25, .78), (.30, .88), (.33, .98), (.30, 1.08), (.20, 1.18), (.17, 1.24), (.21, 1.27), (.24, 1.30), (.34, 1.33), (.60, 1.385), (.80, 1.46), (.92, 1.55), (.965, 1.60), (.97, 1.64), (.93, 1.655), (.88, 1.63), (.80, 1.585), (.4, 1.50), (.10, 1.49)], 3), 72, 1., 24, .012)
lathe(gb, 'basin', c3, smoothprof([(.17, 1.45), (.17, 1.62), (.12, 1.67), (.10, 1.74), (.13, 1.82), (.15, 1.88), (.11, 1.96), (.09, 2.0), (.12, 2.02), (.24, 2.06), (.38, 2.12), (.47, 2.20), (.50, 2.25), (.47, 2.265), (.42, 2.235), (.2, 2.17), (.07, 2.16)], 3), 56, 1., 18, .012)
lathe(gb, 'basin', c3, smoothprof([(.075, 2.15), (.075, 2.24), (.05, 2.28), (.06, 2.33), (.085, 2.38), (.085, 2.42), (.05, 2.47), (.03, 2.49), (.018, 2.53)], 3), 24)
def disc(r, z, n=48, seg8=False): V = [(FC[0], FC[1], z)] + [(FC[0] + r * math.cos(q), FC[1] + r * math.sin(q), z) for q in np.arange(n) / n * 6.28319]; gb.add('waterdark', V, [(0, 1 + k, 1 + (k + 1) % n) for k in range(n)], [[(0, 0)] * 3] * n)
WZ = (.52, 1.615, 2.235); disc(1.63, WZ[0]); disc(.865, WZ[1]); disc(.415, WZ[2])
# ---------- box beds ----------
BEDS = [[(1.4, 7.6), (1.4, 10.1), (3.0, 11.9), (5.35, 11.9), (5.35, 7.6)], [(3.0, 18.5), (5.35, 18.5), (5.35, 27.), (1.15, 27.), (1.15, 20.5)], [(-3.2, 7.6), (-3.2, 10.1), (-4.8, 11.9), (-10.5, 11.9), (-10.5, 7.6)], [(-4.8, 18.5), (-2.95, 20.5), (-2.95, 23.), (-11., 23.), (-11., 18.5)]]
def inside(P, poly):
    x, y = P[:, 0], P[:, 1]; r = np.zeros(len(P), bool)
    for (x0, y0), (x1, y1) in zip(poly, poly[1:] + poly[:1]): h_ = (y0 > y) != (y1 > y); r ^= h_ & (x < (x1 - x0) * (y - y0) / ((y1 - y0) if y1 != y0 else 1e-9) + x0)
    return r
HEDGE = []                                                                    # (p0, p1, width, height, base) for the leaves
for poly in BEDS:
    c_ = np.mean(poly, 0); q = [tuple(p) for p in poly]
    for a, c in zip(q, q[1:] + q[:1]): HEDGE.append((a, c, .56, .52, 0.))
    V = [(x, y, .10) for x, y in q]; gb.add('soil', V, [tuple(range(len(V)))[::1]], [[(x, y) for x, y in q]])
    for a, c in zip(q, q[1:] + q[:1]): a, c = Vector((*a, 0)), Vector((*c, 0)); D = c - a; nrm = Vector((D.y, -D.x, 0)).normalized(); nrm = nrm if nrm.dot((a + c) / 2 - Vector((*c_, 0))) > 0 else -nrm; gb.box('stone', (a + c) / 2 + nrm * .36 + Vector((0, 0, .03)), (D.length + .5, .12, .12), Euler((0, 0, math.atan2(D.y, D.x))), .008)
for sg in (-1, 1): HEDGE.append(((AXIS + sg * 2.6, 33.5), (AXIS + sg * 2.6, 118.), .7, .62, None))
# ---------- terracotta ----------
POTS = [(6.35, 13.6, 1.08), (3.55, 14.2, .95), (6.2, 17.3, 1.), (3.9, 17.4, .9), (6.25, 21.2, .98), (6.3, 25.2, .94), (-6.2, 13.9, 1.08), (-5.9, 16.9, 1.), (-9.2, 16.6, 1.), (-4.6, 24.0, .82)]
for x, y, s in POTS:
    lathe(gb, 'terracotta', (x, y, .03), smoothprof([(.27, 0), (.275, .03), (.33, .30), (.375, .52), (.378, .545), (.392, .555), (.392, .585), (.385, .60), (.40, .655), (.455, .665), (.465, .70), (.465, .755), (.455, .775), (.405, .775), (.385, .73), (.375, .69)], 2), 48, s); V = [(x + .38 * s * math.cos(q), y + .38 * s * math.sin(q), .03 + .70 * s) for q in np.arange(24) * .2618]; gb.add('soil', V, [tuple(range(24))], [[(q[0], q[1]) for q in V]])
    for k in range(3): q = k * 2.094 + x; gb.box('terracotta', (x + .22 * s * math.cos(q), y + .22 * s * math.sin(q), .015), (.09, .06, .035))
gb.make('garden', GM)
# ---------- evening light: lanterns on the balustrade, small lamps hidden in the fountain and at the foot of the first cypresses ----------
hb = Lane()                                                                   # lantern() builds into this
for k in (2, 4, 6, 8): lantern((EDGE, 6.6 + 2.8 * k, 1.07 + .61 * .85), (-1, 0, 0), .85, 34., False)
hb.make('lanterns', GM)
def glow(kind, p, power, size=.05, aim=None, col=(1, .70, .42)):
    l = bpy.data.lights.new('lampGarden', kind); l.energy = power; l.color = col; l.shadow_soft_size = size; o = bpy.data.objects.new('lampGarden', l); o.location = GM @ Vector(p); C.objects.link(o)
    if aim: l.spot_size = 1.15; l.spot_blend = .8; o.rotation_euler = (GM @ Vector(aim) - o.location).to_track_quat('-Z', 'Y').to_euler()
for k in range(4): q = .5 + k * 1.571; glow('POINT', (FC[0] + .80 * math.cos(q), FC[1] + .80 * math.sin(q), WZ[0] + .10), 9.)
for k in range(3): q = .9 + k * 2.094; glow('POINT', (FC[0] + .42 * math.cos(q), FC[1] + .42 * math.sin(q), WZ[1] + .07), 2.2)
glow('SPOT', (AXIS + 2.7, 31.6, -.9), 420., .06, (AXIS + 4.3, 33.6, 7.)); glow('SPOT', (AXIS - 3.2, 40.4, -1.6), 420., .06, (AXIS - 4.3, 42.4, 6.))
