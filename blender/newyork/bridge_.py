# Queensboro Bridge: a steel cantilever truss with two decks, four pointed towers and stone piers. Two trusses 18 m apart.
m, t, p = new('bridge'); pos = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; c = mixc(t, noise(t, pos, .35, 7, .7), (.150, .108, .088), (.285, .215, .170)); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .7; xz = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(pos, xz.inputs[0]); nx = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(nd(t, 'ShaderNodeNewGeometry').outputs['Normal'], nx.inputs[0])
fall = mth(t, 'POWER', 2.718, mth(t, 'DIVIDE', mth(t, 'ABSOLUTE', mth(t, 'SUBTRACT', xz.outputs[2], 46.)), -15.)); side = mth(t, 'ADD', .35, mth(t, 'MULTIPLY', mth(t, 'ABSOLUTE', nx.outputs[1]), .65))   # lit from the decks, so it fades with height, and faces differ
glow(t, p, mixc(t, 1., c, (1., .74, .44), 'MULTIPLY'), mth(t, 'MULTIPLY', side, mth(t, 'ADD', .16, mth(t, 'MULTIPLY', fall, 1.9)))); M['bridge'] = m
M['pier'] = surf('pier', 'stacked_stone_wall', .22, (1.5, 1.4, 1.25), .4); m, t, p = new('deckroad'); p.inputs['Base Color'].default_value = (.07, .07, .072, 1); p.inputs['Roughness'].default_value = .7; glow(t, p, (1., .52, .22), ramp(t, noise(t, nd(t, 'ShaderNodeNewGeometry').outputs['Position'], .07, 3, .6), [(.35, .10), (.65, .75)])); M['deckroad'] = m; m, t, p = new('bulb'); p.inputs['Base Color'].default_value = (.7, .68, .6, 1); glow(t, p, (1., .70, .38), 50.); M['bulb'] = m
b = B(); T = [loc(a, o) for a, o in ((40.7587, -73.9600), (40.7580, -73.9583), (40.7567, -73.9546), (40.7560, -73.9529), (40.7545, -73.9490))]; dv = T[3] - T[1]; dv = dv / np.hypot(*dv); nv = np.array([-dv[1], dv[0]]); O = T[1]
S1, S2, S3, S0 = 360., 360. + 192., 360. + 192. + 300., -143.                       # towers at 0, 360, 552 and 852 m along it
P3 = lambda s, o, z: Vector((*(O + dv * s + nv * o), z)); LOW, UP = 41., 49.
def beam(a, c_, w, mat='bridge', h=None):
    d = c_ - a; b.box(mat, (a + c_) / 2, (d.length, w, h or w), d.to_track_quat('X', 'Z').to_euler())
def top(s):
    """height of the upper chord: high at the towers, sagging to the middle of each span"""
    for a, z, low in ((S0, 0, 57.), (0, S1, 58.), (S1, S2, 66.), (S2, S3, 58.), (S3, S3 + 140, 57.)):
        if a <= s <= z:
            u = (s - a) / (z - a); u = (1 - u) if a == S0 else u if a == S3 else abs(2 * u - 1) ; u = (1 - u) if a == S0 and False else u
            if a == S0: u = (s - a) / (z - a)
            if a == S3: u = 1 - (s - a) / (z - a)
            return low + (97. - low) * u ** 1.75
    return 57.
span = [np.linspace(a, z, n + 1) for a, z, n in ((S0, 0, 11), (0, S1, 26), (S1, S2, 14), (S2, S3, 22), (S3, S3 + 140, 10))]
for q in span:
    for i, (a, c_) in enumerate(zip(q[:-1], q[1:])):
        za, zc = top(a), top(c_); up = za > zc
        for o in (-9.2, 9.2):
            beam(P3(a, o, za), P3(c_, o, zc), 1.15, h=1.3); beam(P3(a, o, LOW - 1.5), P3(c_, o, LOW - 1.5), 1.1, h=1.5); beam(P3(a, o, UP), P3(c_, o, UP), .7, h=1.)
            beam(P3(a, o, LOW - 1.5), P3(a, o, za), .62)
            for f in (.2, .4, .6, .8):                                               # lacing between the two halves of each chord
                q0, q1 = P3(a + (c_ - a) * (f - .2), o, za + (zc - za) * (f - .2) - 1.5), P3(a + (c_ - a) * f, o, za + (zc - za) * f + .3); beam(q0, q1, .17)
            beam(P3(a, o, za - 1.7), P3(c_, o, zc - 1.7), .42); beam(P3(a, o, LOW - 3.4), P3(c_, o, LOW - 3.4), .45); beam(P3(a, o, LOW - 3.4), P3((a + c_) / 2, o, LOW - 1.6), .2); beam(P3((a + c_) / 2, o, LOW - 1.6), P3(c_, o, LOW - 3.4), .2)
            for f in np.linspace(0, 1, 7)[:-1]: b.box('bridge', P3(a + (c_ - a) * f, o * 1.49, LOW + 1.1), (.14, .14, 1.9)); b.box('bridge', P3(a + (c_ - a) * f, o * 1.2, UP + 1.), (.12, .12, 1.7))
            zm = (LOW + za) / 2 if za - LOW > 26 else None; hi, lo = (P3(a, o, za), P3(c_, o, LOW - 1)) if up else (P3(c_, o, zc), P3(a, o, LOW - 1)); beam(hi, lo, .72)
            if za - LOW > 26: m_ = (hi + lo) / 2; e_ = P3(a if up else c_, o, LOW - 1); beam(m_, e_, .42); beam(P3(a, o, (za + LOW) / 2), P3(c_, o, (zc + LOW) / 2), .4)
        beam(P3(a, -9.2, za), P3(a, 9.2, za), .55); beam(P3(a, -9.2, za), P3(c_, 9.2, zc), .32); beam(P3(a, 9.2, za), P3(c_, -9.2, zc), .32); beam(P3(a, -13.5, LOW - 1.2), P3(a, 13.5, LOW - 1.2), .7, h=1.4); beam(P3(a, -11.5, UP - .6), P3(a, 11.5, UP - .6), .5, h=1.)
        for o in (-9.2, 9.2):                                                        # the string of lights along the top, and lamps on both decks
            for f in (.25, .75): q_ = P3(a + (c_ - a) * f, o, za + (zc - za) * f + 1.2); b.box('bulb', q_, (.36, .36, .36))
        for o, z in ((-13.2, LOW + 6.5), (13.2, LOW + 6.5), (-7, UP + 6), (7, UP + 6)): b.box('sodium', P3(a, o, z), (.5, .5, .3)); beam(P3(a, o, z - 6), P3(a, o, z), .16)
L0, L1 = S0, S3 + 140; A_ = math.atan2(dv[1], dv[0]); e = Euler((0, 0, A_))
b.box('deckroad', P3((L0 + L1) / 2, 0, LOW), (L1 - L0, 27.5, .7), e); b.box('deckroad', P3((L0 + L1) / 2, 0, UP), (L1 - L0, 22, .6), e)
for o in (-13.7, 13.7): [b.box('bridge', P3((L0 + L1) / 2, o, LOW + h_), (L1 - L0, .12, t_), e) for h_, t_ in ((.5, .35), (1.2, .12), (2.0, .16))]
for o in (-11, 11): [b.box('bridge', P3((L0 + L1) / 2, o, UP + h_), (L1 - L0, .12, t_), e) for h_, t_ in ((.4, .3), (1.1, .12), (1.8, .14))]
for o in (-8, -4, 0, 4, 8): b.box('bridge', P3((L0 + L1) / 2, o, LOW - 1.1), (L1 - L0, .4, 1.4), e)
for s in (0, S1, S2, S3):                                                            # towers
    for o in (-10.4, 10.4):
        for ds in (-3.4, 3.4):
            beam(P3(s + ds, o * 1.12, 24), P3(s + ds * .72, o * .95, 99), 1.7)
        for k in range(11): z0, z1 = 26 + k * 6.6, 32.6 + k * 6.6; f = lambda z: 3.4 - .95 * (z - 24) / 75; g_ = lambda z: o * (1.12 - .17 * (z - 24) / 75); beam(P3(s - f(z0), g_(z0), z0), P3(s + f(z1), g_(z1), z1), .5); beam(P3(s + f(z0), g_(z0), z0), P3(s - f(z1), g_(z1), z1), .5); beam(P3(s - f(z1), g_(z1), z1), P3(s + f(z1), g_(z1), z1), .5); [beam(P3(s + sg * f(z0) - sg * .75, g_(z0), z0 + kk * 1.65), P3(s + sg * f(z0) + sg * .75, g_(z0) , z0 + (kk + 1) * 1.65), .16) for sg in (-1, 1) for kk in range(4)]
        q = P3(s, o * .95, 99); b.box('bridge', q + Vector((0, 0, .8)), (7.4, 4.4, 1.8), e); b.box('bridge', q + Vector((0, 0, 3)), (4.6, 3.2, 3.2), e)
        for k in range(9): r = 1.9 * (1 - k / 9) ** 1.3 + .12; b.box('bridge', q + Vector((0, 0, 5 + k * 1.15)), (r * 1.5, r * 1.5, 1.2), e)      # finial
        b.box('bulb', q + Vector((0, 0, 15.6)), (.5, .5, .5))
        w, d_ = 15., 9.5
        for z0, z1, k in ((-6, 8, 1.12), (8, 22, 1.), (22, 25, 1.1)): b.box('pier', P3(s, o * 1.1, (z0 + z1) / 2), (w * k, d_ * k, z1 - z0), e)
    for z in (60, 78, 95): beam(P3(s, -10.4, z), P3(s, 10.4, z), 1.3, h=2.2)
    for z0, z1 in ((60, 78), (78, 95)): beam(P3(s, -10, z0), P3(s, 10, z1), .8); beam(P3(s, 10, z0), P3(s, -10, z1), .8)
# the approach through Manhattan, on arches, coming down to the street
end = O + dv * S0; k = 0
for i in range(27):
    s0, s1 = S0 - i * 15, S0 - (i + 1) * 15; z0, z1 = LOW * (1 - i / 27) + 12 * i / 27, LOW * (1 - (i + 1) / 27) + 12 * (i + 1) / 27; beam(P3(s0, 0, z0), P3(s1, 0, z1), 27, 'deckroad', .7)
    for o in (-13.6, 13.6): beam(P3(s0, o, z0 - .8), P3(s1, o, z1 - .8), .6, 'pier', 3.2)
    b.box('pier', P3(s0, 0, z0 / 2 - 1), (2.4, 26.5, z0), e); b.box('sodium', P3(s0, 13, z0 + 7), (.7, .7, .4)); b.box('sodium', P3(s0, -13, z0 + 7), (.7, .7, .4))
r_ = random.Random(3)
for o, away in ((-11, 1), (-7.6, 1), (-3, 1), (3, 0), (7.6, 0), (11, 0)):             # traffic on the lower deck
    s = S0 - 380
    while s < L1:
        z = LOW + .4 if s > S0 else np.interp(s, [S0 - 405, S0], [12, LOW]) + .4; d_ = Vector((*dv, 0)) * (1 if away else -1); e2 = Euler((0, 0, math.atan2(d_.y, d_.x))); q = P3(s, o, z); sd = Vector((-d_.y, d_.x, 0)); b.box('paint', q + Vector((0, 0, .75)), (4.6, 1.85, 1.3), e2)
        for g_ in (-.62, .62): b.box('white_', q + d_ * 2.35 + sd * g_ + Vector((0, 0, .7)), (.07, .3, .22), e2); b.box('red_', q - d_ * 2.35 + sd * g_ + Vector((0, 0, .8)), (.07, .3, .22), e2)
        s += r_.uniform(8, 34)
b.make('bridge')
