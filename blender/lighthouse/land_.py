# ---------- the headland: moor, cliff edge, cliffs, and the ground that runs on under the sea ----------
COAST = np.array([(60., -30.), (20., -8.), (7.5, -1.), (3.6, 3.), (2.5, 6.), (1.9, 10.), (1.7, 15.), (1.8, 20.), (2.4, 26.), (4.4, 32.), (8.2, 37.), (10.2, 43.), (9.6, 49.), (6.0, 54.), (4.4, 60.), (6.2, 66.), (6.4, 73.), (4.6, 80.), (.8, 86.), (-3.5, 96.), (-8., 105.), (-16., 112.), (-30., 117.), (-48., 126.), (-70., 131.), (-110., 150.), (-170., 165.), (-400., 150.)])
def coast(x, y):
    """metres inland of the cliff edge, less than 0 out at sea"""
    x, y = np.asarray(x, float), np.asarray(y, float); best = np.full(x.shape, 1e9); A_, B_ = COAST[:-1], COAST[1:]; inside = np.zeros(x.shape, bool)
    for (ax, ay), (bx, by) in zip(A_, B_):
        dx, dy = bx - ax, by - ay; t = np.clip(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1); best = np.minimum(best, np.hypot(x - ax - t * dx, y - ay - t * dy))
    P = np.concatenate([COAST, [(-400., -30.)]]); Q = np.roll(P, -1, 0)
    for (ax, ay), (bx, by) in zip(P, Q):
        c = (ay > y) != (by > y); inside ^= c & (x < (bx - ax) * (y - ay) / (by - ay if by != ay else 1e-9) + ax)
    return np.where(inside, best, -best)
PATHP = smooth_path([(-.9, 1.5, 0), (-1.15, 4., 0), (-1.75, 7., 0), (-2.5, 12., 0), (-3.3, 18., 0), (-4.3, 26., 0), (-5.2, 36., 0), (-7., 50., 0), (-8.8, 66., 0), (-10.6, 82., 0)], .4)[:, :2]
def topath(x, y): x, y = np.asarray(x, float), np.asarray(y, float); return np.abs(x - np.interp(y, PATHP[:, 1], PATHP[:, 0]) - .22 * vn(y / 2.3, 1.1, 3))
def moor(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float); r = np.hypot(x, y)
    z = np.interp(y, [-10, 0, 10, 40, 75, 100, 130], [14.5, 14.35, 13.75, 12.5, 11.6, 11.3, 10.6]) + 5.6 * sm(-9, -85, x) * sm(5, 70, y + .3 * np.abs(x)) + 1.0 * sm(-3, -14, x) * sm(70, 20, y)
    return z + .55 * fbm(x / 13., y / 13., 2, 3) * sm(4, 16, r) + .10 * fbm(x / 1.9, y / 1.9, 4, 3) - .09 * sm(.46, .16, topath(x, y)) * (1 + .5 * vn(x * 2, y * 2, 2))
def land(x, y):
    """height; how much turf holds here; how far out of the grass the rock stands"""
    x, y = np.asarray(x, float), np.asarray(y, float); e0 = coast(x, y); e = e0 + 1.6 * vn(x / 7.3, y / 7.3, 1) + .8 * np.abs(vn(x / 2.7, y / 2.7, 5)) - .3
    jx, jy = .86 * x + .5 * y, -.5 * x + .86 * y; bl = .9 * np.round(2 * (vn(jx / 2.1, jy / 4.2, 5) + .5 * vn(jx / .9, jy / 1.7, 2))) / 2 + 1.3 * np.round(1.6 * vn(x / 3.1 + .2 * vn(x / 1.1, y / 1.1, 2), y / 3.1, 6)) / 1.6 + .5 * np.round(2 * vn(x / 1.15, y / 1.15, 3)) / 2; o = -e  # blocks split along joints
    T_ = moor(x, y) - 2.1 * sm(4.5, -.4, e) ** 1.5 - .5 * sm(1.2, -.6, e); wide = .86 + .35 * vn(x / 15., y / 15., 4) + .9 * 0
    q = np.maximum(o + .9 * bl * sm(.1, 1.6, o), 0) / wide; d = np.interp(q, [0, .8, 2.2, 3.2, 5.0, 7.5, 10., 14., 22., 60.], [0, .9, 3.8, 4.6, 8.6, 10.2, 11.6, 13.8, 17.5, 21.])
    z = T_ - d + .35 * bl * sm(.8, 2.5, o) * sm(-4, 0, T_ - d) + .18 * fbm(x * 1.3, y * 1.3, 3, 4) * sm(.3, 1.5, o)
    def reef(ax, ay, bx, by, w, top):  # low black rock running out to sea
        dx, dy = bx - ax, by - ay; t = np.clip(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1); k = np.hypot(x - ax - t * dx, y - ay - t * dy) + 1.1 * vn(x / 3.7, y / 3.7, 3) + .5 * bl; return np.interp(k, [0, w * .55, w, w * 1.8, w * 3.5], [top, top * .8, .1, -2.2, -9.]) * np.where(k < w, 1 - .45 * t, 1) + .55 * bl + .3 * fbm(x / 1.1, y / 1.1, 4, 3)
    for q_ in ((15., 42., 25.5, 46.5, 3.6, 3.0), (29., 52., 34., 53.5, 1.7, 1.1), (9., 62., 17.5, 66., 3.2, 2.4), (10., 78., 19., 84., 3.4, 2.2), (36., 76., 40., 78., 2.6, 1.9)): z = np.maximum(z, reef(*q_))
    return z, sm(1.1, -.2, o + .8 * vn(x / 1.7, y / 1.7, 7)), sm(.3, 1.6, o)
pos = lambda t: nd(t, 'ShaderNodeNewGeometry').outputs['Position']
def rockshade(t, p, at_turf=None):
    """layered slate and granite: pale and lichened on top, ochre below, black where the sea keeps it wet"""
    g = pos(t); z = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(g, z.inputs[0]); a = tex(t, 'rock_face_03', 'Diffuse', g, .23, True); b_ = tex(t, 'seaside_rock', 'Diffuse', g, .17, True); n = noise(t, g, .55, 8, .65); n2 = noise(t, g, 3.1, 9, .7)
    h = nd(t, 'ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = .34; h.inputs['Value'].default_value = .50; t.links.new(mixc(t, smooth(t, n, .42, .60), a, b_), h.inputs['Color']); c = h.outputs[0]
    warp = nd(t, 'ShaderNodeVectorMath', operation='ADD'); nv = nd(t, 'ShaderNodeTexNoise'); nv.inputs['Scale'].default_value = .9; nv.inputs['Detail'].default_value = 7; t.links.new(g, nv.inputs['Vector']); t.links.new(g, warp.inputs[0]); t.links.new(nv.outputs[1], warp.inputs[1]); rt = nd(t, 'ShaderNodeMapping'); rt.inputs['Rotation'].default_value = (.35, .22, .5); t.links.new(warp.outputs[0], rt.inputs[0]); jn = None
    for sc in ((.30, .55, 1.15), (.9, 1.9, 3.4)):  # joints: the rock is split into blocks, and smaller blocks
        v = nd(t, 'ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); v.inputs['Scale'].default_value = 1.; t.links.new(stretch(t, rt.outputs[0], sc), v.inputs['Vector']); e_ = mixc(t, smooth(t, noise(t, g, .8 if sc[1] < 1 else 1.9, 6, .65), .44, .58), (1., 1., 1.), smooth(t, v.outputs[0], .0, .030)); jn = e_ if jn is None else mth(t, 'MINIMUM', jn, mth(t, 'MULTIPLY_ADD', e_, .55, .45))
    c = mixc(t, 1., c, mixc(t, jn, (.34, .32, .30), (1., 1., 1.)), 'MULTIPLY'); vt = nd(t, 'ShaderNodeTexVoronoi'); vt.inputs['Scale'].default_value = 1.; t.links.new(stretch(t, rt.outputs[0], (.30, .55, 1.15)), vt.inputs['Vector']); sp = nd(t, 'ShaderNodeSeparateColor'); t.links.new(vt.outputs['Color'], sp.inputs[0]); c = mixc(t, 1., c, ramp(t, sp.outputs[0], [(0, .66), (1, 1.30)]), 'MULTIPLY')
    hz = mth(t, 'ADD', z.outputs[2], mth(t, 'MULTIPLY', mth(t, 'SUBTRACT', n, .5), 7.)); c = mixc(t, mth(t, 'MULTIPLY', smooth(t, n2, .50, .66), ramp(t, mth(t, 'DIVIDE', hz, 16.), [(.26, 0.), (.45, .55), (.75, .30)])), c, (.17, .115, .045)); c = mixc(t, mth(t, 'MULTIPLY', smooth(t, noise(t, g, 5.3, 8, .7), .56, .64), ramp(t, mth(t, 'DIVIDE', hz, 16.), [(.45, 0.), (.70, .6)])), c, (.24, .24, .205))
    wet = ramp(t, mth(t, 'DIVIDE', mth(t, 'ADD', z.outputs[2], mth(t, 'MULTIPLY', mth(t, 'SUBTRACT', n, .5), 4.5)), 10.), [(.16, 1.), (.52, 0.)]); c = mixc(t, wet, c, mixc(t, 1., c, (.24, .24, .25), 'MULTIPLY')); p.inputs['Specular IOR Level'].default_value = .35; t.links.new(mixc(t, wet, (.85, .85, .85), (.42, .42, .42)), p.inputs['Roughness'])
    d = mth(t, 'ADD', tex(t, 'rock_face_03', 'Displacement', g, .23, True), mth(t, 'ADD', mth(t, 'MULTIPLY', n2, .7), mth(t, 'ADD', mth(t, 'MULTIPLY', jn, .8), mth(t, 'MULTIPLY', sp.outputs[1], 1.6)))); return c, d, g
m, t, p = new('cliff'); c, d, g = rockshade(t, p); at = nd(t, 'ShaderNodeAttribute', attribute_name='turf').outputs['Fac']; pa = nd(t, 'ShaderNodeAttribute', attribute_name='path').outputs['Fac']; gn = noise(t, g, 1.7, 8, .7); fine = noise(t, g, 14., 8, .75)
turf = mixc(t, gn, (.040, .050, .016), (.115, .098, .042)); turf = mixc(t, .7, turf, ramp(t, fine, [(.3, .5), (.7, 1.4)]), 'MULTIPLY'); dirt = mixc(t, fine, (.060, .045, .032), (.185, .150, .115)); dirt = mixc(t, smooth(t, noise(t, g, 9., 5, .6), .56, .62), dirt, tex(t, 'rocky_trail', 'Diffuse', g, .6, True))
k = smooth(t, mth(t, 'ADD', at, mth(t, 'MULTIPLY', mth(t, 'SUBTRACT', gn, .5), .7)), .42, .58); c = mixc(t, k, c, turf); c = mixc(t, smooth(t, mth(t, 'ADD', pa, mth(t, 'MULTIPLY', mth(t, 'SUBTRACT', gn, .5), .6)), .40, .62), c, dirt); t.links.new(c, p.inputs['Base Color'])
b = nd(t, 'ShaderNodeBump'); b.inputs['Strength'].default_value = .9; b.inputs['Distance'].default_value = .20; t.links.new(mixc(t, k, d, mth(t, 'MULTIPLY', fine, .5)), b.inputs['Height']); t.links.new(b.outputs[0], p.inputs['Normal']); M['cliff'] = m
def sheet(name, x0, x1, y0, y1, ds):
    X, Y = np.meshgrid(np.arange(x0, x1 + ds / 2, ds), np.arange(y0, y1 + ds / 2, ds), indexing='ij'); Z, tf, rk = land(X, Y); return grid(name, X, Y, Z, M['cliff'], dict(turf=tf, path=sm(.52, .20, topath(X, Y)) * sm(83, 78, Y)))
q = 2.2 if QUICK else 1.; sheet('near', -12, 12, 1.5, 24, .07 * q); sheet('crag', -6, 44, 24, 84, .13 * q); sheet('left', -100, -6, 24, 170, .5); sheet('point', -6, 60, 84, 130, .3 * q); sheet('floor', 12, 60, -20, 24, .5); sheet('deep', 44, 110, 24, 84, .6); sheet('deep2', 60, 110, 84, 130, .8); sheet('side', -60, -12, 1.5, 24, .4)
# a far coast to the left, low and grey
m, t, p = new('farcoast'); g = pos(t); z = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(g, z.inputs[0]); n = noise(t, g, .006, 8, .6); c = mixc(t, n, (.050, .055, .022), (.120, .100, .050)); c = mixc(t, ramp(t, mth(t, 'DIVIDE', mth(t, 'ADD', z.outputs[2], mth(t, 'MULTIPLY', n, 40.)), 100.), [(.35, 1.), (.55, 0.)]), c, (.085, .078, .070)); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = 1.; M['farcoast'] = m
az = np.linspace(-48, -13.5, 500); u = np.linspace(0, 1, 40); A2, U = np.meshgrid(az, u, indexing='ij'); pr = np.interp(A2, [-48, -38, -31, -25, -20, -16, -13.5], [150, 190, 135, 165, 105, 62, -6]) * (1 + .25 * fbm(A2 / 3.1, A2 * 0, 3, 4)); R2 = 5200 + 1500 * U + 260 * vn(A2 / 1.7, A2 * 0, 1); Z2 = pr * np.interp(U, [0, .03, .10, .5, 1.], [-.1, .30, .50, .86, 1.]) + 7 * fbm(A2 * 3, U * 9, 2, 4) * U; grid('farland', R2 * np.sin(np.radians(A2)), R2 * np.cos(np.radians(A2)), Z2, M['farcoast'])
