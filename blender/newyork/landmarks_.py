# The towers everyone knows, built by hand at their true places, sizes and heights.
W['roof'], W['metal'] = Walls(), Walls()
W.update(crown=Walls(), steel=Walls(), chrysler=Walls(), bronze=Walls(), pale=Walls(), tower1=Walls())
def lit_metal(name, c, rough, metal, col, power, stripes=None, fall=0.):
    m, t, p = new(name); p.inputs['Metallic'].default_value = metal; p.inputs['Roughness'].default_value = rough; k = power; cc = c
    uv = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(nd(t, 'ShaderNodeTexCoord').outputs['UV'], uv.inputs[0])
    if stripes: s = mth(t, 'LESS_THAN', mth(t, 'FRACT', mth(t, 'DIVIDE', uv.outputs[0], stripes[0])), stripes[1]); t.links.new(mixc(t, s, c, stripes[2]), p.inputs['Base Color']); k = mth(t, 'MULTIPLY', power, mth(t, 'ADD', .35, mth(t, 'MULTIPLY', mth(t, 'SUBTRACT', 1., s), .65)))
    else: p.inputs['Base Color'].default_value = (*c, 1)
    if fall: k = mth(t, 'MULTIPLY', k, mth(t, 'ADD', .18, mth(t, 'EXPONENT', mth(t, 'MULTIPLY', uv.outputs[1], -1. / fall))))
    glow(t, p, col, k); M[name] = m
lit_metal('crown', (.42, .37, .30), .8, 0., (1., .60, .26), 3.0, None, 13.)
lit_metal('steel', (.42, .43, .45), .34, .85, (1., .72, .42), .16); lit_metal('tri', (.5, .48, .42), .5, 0., (1., .74, .42), 5.)
lit_metal('spire', (.40, .40, .41), .45, .6, (1., .74, .44), .8)
facade('stone', [(.40, .355, .29), (.40, .355, .29)], 2.7, 3.7, (.30, .72), (.22, .86), (.035, .04, .05), .34, .45, piers=.42)
facade('bronze', [(.115, .070, .040), (.115, .070, .040)], 1.6, 4.4, (.12, .90), (.20, .97), (.040, .034, .030), .34, .75, .25, .3, (.09, .055, .032), blind=(.085, .062, .045))
facade('clear', [(.24, .29, .33), (.24, .29, .33)], 1.55, 4.3, (.04, .96), (.20, .98), (.085, .13, .165), .34, .8, .2, .3, (.17, .22, .26), blind=(.13, .18, .215))
for k in ('stone', 'clear'): W[k] = Walls()
W['spire'] = Walls(); W['tri'] = Walls()
def stack(mat, c, levels, r=.5, z0=0., d=None):
    """boxes on top of one another: (width along the street, depth, top)"""
    z = z0
    for a, b_, h in levels: W[mat].wall(rect(c, a, b_, d), z, h, r, z); W['roof'].cap(rect(c, a, b_, d), h - .8, r); z = h - 1
# Empire State Building
def tower(y, c, levels, z0, r=.5, d=None):
    z = z0
    for a, b_, h in levels: q_ = rect(c, a, b_, d); body('stone', q_, z, h, r, y, 60., 900.); W['roof'].cap(q_, h - .8, r); z = h - .5
c = loc(40.7484, -73.9857); tower(LIME, c, [(129, 57, 32), (104, 53, 88), (88, 50, 104), (74, 46, 122), (57, 41, 268)], 10)
for s_ in (-1, 1): tower(LIME, c + ST * s_ * 16, [(18, 45, 250)], 30)
CROWN = dict(LIME, mull='crown', sp='spandrel_bronze', lit=.5, fin=(1.6, .8))
z = 267
for a, b_, h in ((49, 37, 312), (42, 33, 334), (34, 28, 352)): tower(CROWN, c, [(a, b_, h)], z); W['roof'].cap(rect(c, a, b_), h - .5, .5); z = h - 1
for r0, r1, a, b_ in ((11, 9.5, 351, 362), (8, 6.6, 362, 384), (6.6, 4.4, 384, 393), (4.4, 1.6, 393, 402), (1.5, 1.1, 402, 422), (.8, .3, 422, 443)): W['spire'].wall(ring(c, r0, 16), a, b_, .5, top=ring(c, r1, 16))
for a in range(4): v = (ST, AVE, -ST, -AVE)[a]; W['spire'].wall(rect(c + v * 8.2, 2.6, 2.6), 351, 372, .5, top=rect(c + v * 6.4, 1.2, 1.2))
# Chrysler Building: seven arched steel tiers and a needle
c = loc(40.7516, -73.9755); W['chrysler'] = W['tan']; M['chr'] = M['stone']; W['chr'] = Walls(); tower(dict(LIME, mull='w_white', fin=(1.35, .4), bay=2.6), c, [(60, 60, 62), (50, 44, 82), (42, 36, 118), (33, 33, 208), (28, 28, 226)], 10, .02)
z, hw = 225., 14.
for j in range(7):
    q = 14.6 * (1 - ((j + .0) / 7.2) ** 1.55) ** .8; h = 9.4 - j * .35; n = 9; prof = [(math.cos(t_) * q, math.sin(t_) * h) for t_ in np.linspace(0, math.pi, n)]
    for v, w_ in ((ST, AVE), (AVE, ST)):                                             # an arch on each face, run right through the tower
        for (x0, y0), (x1, y1) in zip(prof[:-1], prof[1:]): A0, A1 = c + v * x0, c + v * x1; Q = [(*(A0 - w_ * q), z + y0), (*(A1 - w_ * q), z + y1), (*(A1 + w_ * q), z + y1), (*(A0 + w_ * q), z + y0)]; s_ = W['steel']; s_.v.append(np.array(Q)); s_.u.append(np.zeros((4, 2))); s_.r.append(np.full(4, .5)); s_.n += 4; s_.f.append(np.array([4]))
        for sg in (-1, 1):
            F_ = np.array([(*(c + v * x0 + w_ * sg * q), z + y0) for x0, y0 in prof] + [(*(c - v * q + w_ * sg * q), z - 1), (*(c + v * q + w_ * sg * q), z - 1)]); s_ = W['steel']; s_.v.append(F_); s_.u.append(np.zeros((len(F_), 2))); s_.r.append(np.full(len(F_), .5)); s_.n += len(F_); s_.f.append(np.array([len(F_)]))
            for i in range(1, 6):                                                    # its triangular windows
                t_ = i * math.pi / 6; pc = lambda k, dt: (*(c + v * math.cos(t_ + dt) * q * k + w_ * sg * (q + .15)), z + math.sin(t_ + dt) * h * k); T_ = np.array([pc(.92, 0), pc(.62, .13), pc(.62, -.13)]); s_ = W['tri']; s_.v.append(T_); s_.u.append(np.zeros((3, 2))); s_.r.append(np.full(3, .5)); s_.n += 3; s_.f.append(np.array([3]))
    z += h * .74
W['steel'].wall(ring(c, 2.6, 8), z - 3, 292, .5, top=ring(c, 1.1, 8)); W['steel'].wall(ring(c, 1.1, 8), 292, 319, .5, top=ring(c, .12, 8))
for sx in (-1, 1):
    for sy in (-1, 1): W['steel'].wall(rect(c + ST * sx * 15.5 + AVE * sy * 15.5, 3, 3), 203, 210, .5, top=rect(c + ST * sx * 17 + AVE * sy * 17, 1, 1))
# One Vanderbilt: four tapering glass blades that end at different heights
c = loc(40.7530, -73.9786)
for (dx, dy), h, k in (((-1, -1), 397, .0), ((1, -1), 352, .2), ((-1, 1), 372, .4), ((1, 1), 330, .6)):
    q = rect(c + ST * dx * 14 + AVE * dy * 13, 29, 27); t_ = rect(c + ST * dx * 7.5 + AVE * dy * 7, 16, 15); W['clear'].wall(q, 10, h, .5, top=t_); W['roof'].cap(t_, h, .5)
    for i_ in range(4):                                                              # pale ribs and floor lines on the leaning glass
        b0, b1, t0, t1 = q[i_], q[(i_ + 1) % 4], t_[i_], t_[(i_ + 1) % 4]; nn = np.array([(b1 - b0)[1], -(b1 - b0)[0]]); nn = nn / np.hypot(*nn); nn = nn * np.sign(nn @ ((b0 + b1) / 2 - c - ST * dx * 14 - AVE * dy * 13)) * .35
        kk = QS.setdefault('f_alu', Quads()); lines = [((k_ - .012, 0), (k_ + .012, 0), (k_ + .012, 1), (k_ - .012, 1)) for k_ in np.linspace(.02, .98, 9)] + [((0, v_), (1, v_), (1, v_ + .0035), (0, v_ + .0035)) for v_ in np.arange(0, 1, 4.6 / (h - 10))]
        for L4 in lines: kk.P.append(np.array([[(*((b0 * (1 - u_) + b1 * u_) * (1 - v_) + (t0 * (1 - u_) + t1 * u_) * v_ + nn), 10 + (h - 10) * v_) for u_, v_ in L4]], 'f4')); kk.U.append(np.zeros((1, 4, 2), 'f4')); kk.R.append(np.full(1, .5, 'f4')); kk.W.append(np.zeros((1, 3), 'f4')); kk.L.append(np.zeros(1, 'f4'))
    W['crown'].wall(rect(c + ST * dx * 7.6 + AVE * dy * 7.1, 16.3, 15.3), h - 5, h + .3, .5)
W['clear'].wall(rect(c, 68, 60), 10, 34, .5); W['roof'].cap(rect(c, 68, 60), 34, .5); W['spire'].wall(ring(c - ST * 6, 2.2, 8), 380, 427, .5, top=ring(c - ST * 6, .3, 8))
# 270 Park Avenue: bronze, stepping in towards the middle
c = loc(40.7558, -73.9755); stack('bronze', c, [(106, 60, 62), (92, 40, 172), (76, 38, 252), (58, 36, 330), (40, 34, 392), (26, 32, 423)], .5, 10)
W['crown'].wall(rect(c, 40.4, 34.4), 386, 392, .5); W['crown'].wall(rect(c, 26.4, 32.4), 414, 423, .5)
# Citigroup Center with its slanted top
c = loc(40.7585, -73.9703); M['alu'] = M['white']; W['alu'] = Walls(); W['alu'].wall(rect(c, 48, 48), 40, 240, .8); q = rect(c, 48, 48); s_ = W['metal']
for idx, zz in (((0, 1, 2, 3), (240, 240, 279, 279)), ((1, 2, 2), (240, 240, 279)), ((3, 0, 3), (240, 240, 279)), ((2, 3, 3, 2), (240, 240, 279, 279))): F_ = np.array([(*q[i], z_) for i, z_ in zip(idx, zz)]); s_.v.append(F_); s_.u.append(np.zeros((len(F_), 2))); s_.r.append(np.full(len(F_), .5)); s_.n += len(F_); s_.f.append(np.array([len(F_)]))
# One World Trade Center: a square turning into a smaller square set at 45 degrees
c = loc(40.7130, -74.0132); q = rect(c, 62, 62); a = math.atan2(ST[1], ST[0]); d2 = np.array([math.cos(a + math.pi / 4), math.sin(a + math.pi / 4)]); t_ = rect(c, 44, 44, d2); W['clear'].wall(q, 4, 60, .5); s_ = W['clear']
near_ = lambda p: min(range(4), key=lambda i: np.hypot(*(t_[i] - p)))
for i in range(4): j = (i + 1) % 4; tm = t_[near_((q[i] + q[j]) / 2 * 1.0 + ((q[i] + q[j]) / 2 - c) * .0)]; tn = t_[near_((q[j] + q[(j + 1) % 4]) / 2)]; F1 = np.array([(*q[i], 60), (*q[j], 60), (*tm, 417)]); F2 = np.array([(*tm, 417), (*q[j], 60), (*tn, 417)]); [(s_.v.append(F_), s_.u.append(np.array([(0, 0), (60, 0), (30, 357)]) if F_ is F1 else np.array([(0, 357), (22, 0), (44, 357)])), s_.r.append(np.full(3, .5)), s_.f.append(np.array([3]))) for F_ in (F1, F2)]; s_.n += 6
W['roof'].cap(t_, 417, .5); W['spire'].wall(ring(c, 3.5, 8), 417, 541, .5, top=ring(c, .5, 8))
for k in ('crown', 'steel', 'spire', 'tri', 'stone', 'bronze', 'clear', 'chr', 'alu'): W[k].make('mark_' + k, k)
finish()
for k in ('metal', 'roof'): W[k].make('mark_' + k, k)
