# ---------- the tower: 330 m of puddled iron, strut by strut ----------
TC, TB = Vector((191., 1070., 0.)), STREET - 3.; TM = Matrix.Translation((TC.x, TC.y, TB)) @ Matrix.Rotation(math.radians(10.), 4, 'Z'); hw = lambda z: float(np.interp(z, [0, 20, 40, 57, 80, 100, 115, 150, 190, 230, 276, 300], [62.4, 52.2, 42.6, 35.6, 27.4, 22.0, 19.0, 13.9, 9.9, 7.3, 5.2, 3.])); lw = lambda z: float(np.interp(z, [0, 57, 115, 150, 190], [25., 17.5, 11.2, 8.9, 8.6]))
m, t, p = new('puddled'); g = nd(t, 'ShaderNodeNewGeometry'); pos = g.outputs['Position']; rel = nd(t, 'ShaderNodeVectorMath', operation='SUBTRACT'); rel.inputs[1].default_value = (TC.x, TC.y, 0); t.links.new(pos, rel.inputs[0]); flat_ = nd(t, 'ShaderNodeVectorMath', operation='MULTIPLY'); flat_.inputs[1].default_value = (1, 1, 0); t.links.new(rel.outputs[0], flat_.inputs[0]); nr = nd(t, 'ShaderNodeVectorMath', operation='NORMALIZE'); t.links.new(flat_.outputs[0], nr.inputs[0]); dt = nd(t, 'ShaderNodeVectorMath', operation='DOT_PRODUCT'); t.links.new(nr.outputs[0], dt.inputs[0]); t.links.new(g.outputs['Normal'], dt.inputs[1])
inw = smooth(t, dt.outputs['Value'], .35, -.65); z = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(pos, z.inputs[0]); lev = mth(t, 'FRACT', mth(t, 'DIVIDE', mth(t, 'SUBTRACT', z.outputs[2], TB), 19.)); beam = mth(t, 'ADD', .34, mth(t, 'MULTIPLY', mth(t, 'POWER', mth(t, 'SUBTRACT', 1., lev), 1.6), 1.1)); nn_ = noise(t, pos, .05, 5, .7)      # projectors stand inside, every 19 m, and shine upwards
p.inputs['Base Color'].default_value = (.125, .082, .052, 1); p.inputs['Roughness'].default_value = .6; p.inputs['Emission Color'].default_value = (1., .43, .096, 1); t.links.new(mth(t, 'MULTIPLY', value(t, 'LAMP'), mth(t, 'MULTIPLY', mth(t, 'POWER', mth(t, 'MULTIPLY', mth(t, 'MULTIPLY', mth(t, 'ADD', .16, inw), beam), mth(t, 'ADD', .5, nn_)), 1.5), 1.2)), p.inputs['Emission Strength']); m.cycles.emission_sampling = 'NONE'; M['puddled'] = m
b = B(); S_ = lambda p_, q_, w: board(b, 'puddled', p_, q_, w, w)
def face(c0, c1, z0, z1, w, sub=1):
    """a lattice panel between two chords: an X, and its horizontals; c0 and c1 give each chord's place at a height"""
    a, c_, d_, e = (*c0(z0), z0), (*c1(z0), z0), (*c1(z1), z1), (*c0(z1), z1); S_(a, d_, w); S_(c_, e, w); S_(a, c_, w); m0, m1 = tuple((Vector(a) + Vector(e)) / 2), tuple((Vector(c_) + Vector(d_)) / 2)
    if sub:                                                                     # finer lacing inside, as seen close to
        k = 4; L = lambda f, z_s: Vector(a).lerp(Vector(c_), f).lerp(Vector(e).lerp(Vector(d_), f), z_s)
        for i in range(k): S_(L(i / k, 0), L((i + 1) / k, 1 / k * 1.), w * .45); [S_(L(i / k, j / k), L((i + 1) / k, (j + 1) / k), w * .36) for j in range(1, k)]; [S_(L((i + 1) / k, j / k), L(i / k, (j + 1) / k), w * .36) for j in range(k)]
zs = [0.]
while zs[-1] < 112: zs.append(zs[-1] + float(np.interp(zs[-1], [0, 57, 115], [13., 9.5, 7.3])))
zs = np.array(zs) * 115 / zs[-1]; up = [115.]
while up[-1] < 274: up.append(up[-1] + float(np.interp(up[-1], [115, 190, 276], [8.6, 7., 5.2])))
up = 115 + (np.array(up) - 115) * 161 / (up[-1] - 115); LV = [z_ for z_ in up if z_ <= 190]; HV = [z_ for z_ in up if z_ >= LV[-1]]
for sx in (-1, 1):
    for sy in (-1, 1):
        ch = [lambda z_, sx=sx, sy=sy: (sx * hw(z_), sy * hw(z_)), lambda z_, sx=sx, sy=sy: (sx * (hw(z_) - min(lw(z_), hw(z_) * .96)), sy * hw(z_)), lambda z_, sx=sx, sy=sy: (sx * (hw(z_) - min(lw(z_), hw(z_) * .96)), sy * (hw(z_) - min(lw(z_), hw(z_) * .96))), lambda z_, sx=sx, sy=sy: (sx * hw(z_), sy * (hw(z_) - min(lw(z_), hw(z_) * .96)))]
        for A_, c_w in ((list(zs), 1.5), (LV, 1.0)):
            for z0, z1 in zip(A_, A_[1:]):
                for c_ in ch: S_((*c_(z0), z0), (*c_(z1), z1), c_w * (1.1 - .3 * z0 / 190)); SPARK.append(tuple(TM @ Vector((*c_(z0), z0))))
                for i in range(4): face(ch[i], ch[(i + 1) % 4], z0, z1, .62 * c_w ** .5, 1)
for z0, z1 in zip(HV, HV[1:]):
    cs = [lambda z_, a=a, c_=c_: (a * hw(z_), c_ * hw(z_)) for a, c_ in ((-1, -1), (0, -1), (1, -1), (1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0))]
    for i, c_ in enumerate(cs): S_((*c_(z0), z0), (*c_(z1), z1), .85 if i % 2 == 0 else .5); SPARK.append(tuple(TM @ Vector((*c_(z0), z0)))); face(c_, cs[(i + 1) % 8], z0, z1, .42, 1)
def deck(z_, w, h, n):
    """a platform: a ring of galleries with arches under a parapet"""
    for s in (-1, 1):
        for ax in (0, 1):
            q = lambda u, o, zz: (u, s * o, zz) if ax == 0 else (s * o, u, zz)
            for zz, th_ in ((z_ - h * .55, .9), (z_, .7), (z_ + h * .5, .5)): board(b, 'puddled', q(-w, w, zz), q(w, w, zz), .9, th_)
            for k in range(n + 1): u = -w + 2 * w * k / n; S_(q(u, w, z_ - h * .55), q(u, w, z_ + h * .5), .42); SPARK.append(tuple(TM @ Vector(q(u, w, z_)))) if k % 2 == 0 else None
            for k in range(n): u = -w + 2 * w * k / n; S_(q(u, w, z_ - h * .55), q(u + w / n, w, z_ - .2), .3); S_(q(u + w / n, w, z_ - .2), q(u + 2 * w / n, w, z_ - h * .55), .3)
    b.box('puddled', (0, 0, z_ - .2), (2 * w, 2 * w, .5))
deck(57.6, 37.5, 8.5, 32); deck(115.7, 20.8, 6.4, 20); deck(276., 8.6, 4., 8)
for s in (-1, 1):                                                               # the great arches between the feet
    for ax in (0, 1):
        q = lambda a, r_, o: ((r_ * math.cos(a)), s * o, 2. + r_ * 1.04 * math.sin(a)) if ax == 0 else (s * o, r_ * math.cos(a), 2. + r_ * 1.04 * math.sin(a)); N_ = 40; an = np.linspace(.20, math.pi - .20, N_ + 1); ow = lambda a, r_: hw(2. + r_ * 1.04 * math.sin(a)) - .2
        for a, a1 in zip(an, an[1:]): [S_(q(a, r_, ow(a, r_)), q(a1, r_, ow(a1, r_)), .75) for r_ in (37.2, 41.8)]; S_(q(a, 37.2, ow(a, 37.2)), q(a1, 41.8, ow(a1, 41.8)), .36); S_(q(a, 41.8, ow(a, 41.8)), q(a1, 37.2, ow(a1, 37.2)), .36)
b.box('puddled', (0, 0, 282.), (11., 11., 7.)); b.box('puddled', (0, 0, 287.5), (7., 7., 5.)); lathe(b, 'puddled', (0, 0, 290.), [(3.4, 0), (3.6, 3), (2.6, 6), (1.2, 8), (1.1, 15), (.8, 16), (.7, 27), (.35, 28), (.3, 40)], 10)
for sx in (-1, 1):
    for sy in (-1, 1): b.box('mould', (sx * 50, sy * 50, 1.5), (27, 27, 5))
b.make('tower', TM); print('tower sparks', len(SPARK))
for z_ in (8, 30, 62, 90, 120): lamp(f'lampTw{z_}', TM @ Vector((0, 0, z_)), 2.2e5, (1., .56, .22), 6.)
