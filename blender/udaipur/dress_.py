# ---------- things people set out on the steps ----------
def lampat(name, p, e, col, r): lamp(name, GM @ Vector(p), e, col, r)
def diya(x, y, z, s=1.):
    lathe(b, 'clay', (x, y, z), [(0, .004), (.030, 0), (.045, .012), (.055, .028), (.053, .031), (.040, .018), (0, .012)], 20, s); lip = rnd.uniform(0, 6.28); fx, fy = x + .036 * s * math.cos(lip), y + .036 * s * math.sin(lip); b.log('iron', (x, y, z + .014 * s), (fx, fy, z + .036 * s), .004, 5, 'iron', 0); w_ = GM @ Vector((fx, fy, z + .058 * s)); FL_.append((w_.x, w_.y, w_.z, s)); lampat(f'flame{len(FL_)}', (fx, fy, z + .075 * s), .9 * s, (1., .50, .16), .012)
for i in range(NB): diya(-BLK * (i + .5) + rnd.uniform(-.12, .12), .10 + rnd.uniform(-.03, .05), capz(i) + .004, 1.35)
TR = lambda k: LX0 - GO * (k - .5)                                             # the middle of the k-th tread down
for lx, ly in ((TR(4) + .05, -2.2), (TR(5) - .05, -3.9), (TR(6) + .04, -1.2), (TR(7), -2.9), (TR(8) + .05, -.5), (TR(10), -.45), (TR(12), -.5), (TR(6), -6.1), (TR(6) + .08, -6.36)): diya(lx, ly, stepz(lx) + .006, 1.25)
for lx in (.62, 1.75): diya(lx, -.02, FZ + .004, 1.25)
# the lantern in the arch
LC = (W / 2 + .04, W / 2 + .04, FZ + 2.02)
for k in range(13): b.log('brassold', (LC[0], LC[1], ZT - .02 - k * .052), (LC[0], LC[1], ZT - .02 - k * .052 - .045), .007 if k % 2 else .011, 6, 'brassold', 0)
LZ = ZT - .70; lathe(b, 'brassold', (LC[0], LC[1], LZ - .06), [(.0, .14), (.03, .13), (.045, .09), (.10, .06), (.155, .0), (.15, -.012)], 8); lathe(b, 'brassold', (LC[0], LC[1], LZ - .40), [(.0, -.07), (.02, -.06), (.035, -.03), (.10, -.005), (.118, .02), (.110, .03)], 8); lathe(b, 'lampglass', (LC[0], LC[1], LZ - .37), [(.092, 0), (.118, .15), (.112, .28)], 8)
for k in range(8): a = k * math.pi / 4; b.log('brassold', (LC[0] + .102 * math.cos(a), LC[1] + .102 * math.sin(a), LZ - .375), (LC[0] + .125 * math.cos(a), LC[1] + .125 * math.sin(a), LZ - .07), .007, 5, 'brassold', 0)
lampat('lampArch', (LC[0], LC[1], LZ - .22), 420, (1., .58, .24), .07); lampat('lampArchDown', (LC[0], LC[1], LZ - .52), 260, (1., .58, .24), .06)
lampat('lampBank', (4.6, -9.6, LAND + 3.3), 900, (1., .62, .30), .12); lampat('lampBank2', (4.4, -3.2, LAND + 2.7), 1100, (1., .60, .28), .10)   # lanterns on the bank, out of the picture to the right
LAN = libs('wooden_lantern_01', ''); BRP, BRP2 = libs('brass_pot_01', ''), libs('brass_pot_02', ''); BSK = libs('wicker_basket_01', ''); print('props', [o.name for q in (LAN, BRP, BRP2, BSK) for o in q], [tuple(round(v, 2) for v in o.dimensions) for q in (LAN, BRP, BRP2, BSK) for o in q])
def setdown(objs, lx, ly, z, rz, s=1.):
    for o in objs: put(o, (lx, ly, z), rz, s)
for mm in {q for o in BRP + BRP2 for q in o.data.materials if q}:                # bare metal has no colour of its own to relight: give it polished, warm paint
    for bs in [n for n in mm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED']:
        for l in list(bs.inputs['Metallic'].links): mm.node_tree.links.remove(l)
        bs.inputs['Metallic'].default_value = .12; bs.inputs['Specular IOR Level'].default_value = .8
BK = (TR(5) + .02, -5.35, stepz(TR(5))); setdown(BRP, TR(4), -4.75, stepz(TR(4)) + .004, .6, 1.); setdown(BRP2, TR(5) + .05, -4.72, stepz(TR(5)) + .004, 2., .9); setdown(BSK, *BK[:2], BK[2] + .004, .9, 1.)
# marigold: heaped in the basket, strung in the arch, loose on the stone
fr = np.random.default_rng(3); MG = []
for q in range(3):
    V, F = [], []
    for k in range(90):
        D = unit3(fr.normal(0, 1, 3)); a = unit3(np.cross(D, fr.normal(0, 1, 3))); c_ = np.cross(D, a); o = D * fr.uniform(.45, .85); s = .42; i = len(V); V += [o, o + D * .22 + a * s * .5 + c_ * .16, o + D * .34 + a * s, o + D * .22 + a * s * .5 - c_ * .16]; F.append((i, i + 1, i + 2, i + 3))
    MG.append(raw(f'marigold{q}', V, F, leaf_mat(f'marigold{q}', [((.80, .22, .008), (.86, .30, .01), (.78, .17, .006)), ((.88, .46, .015), (.90, .52, .03), (.84, .38, .01)), ((.80, .24, .01), (.88, .42, .02), (.76, .16, .01))][q], .7, .25)))
def garland(p0, p1, drop, step=.046):
    p0, p1 = np.array(p0, float), np.array(p1, float); L = np.linalg.norm(p1 - p0) + drop * 1.6; t_ = np.linspace(0, 1, max(3, int(L / step)))[:, None]; q = p0 + (p1 - p0) * t_; q[:, 2] -= drop * 4 * (t_ * (1 - t_))[:, 0]; return q
ga = X0 + PW + .01; gb = X1_ - PW - .01; gy = Y0_ - .005; gz = ZS + .03; G_ = [garland((ga, gy, gz), (ga, gy, gz - .74), 0), garland((gb, gy, gz), (gb, gy, gz - .74), 0), garland((ga + .07, gy, gz), (ga + .07, gy, gz - .46), 0), garland((gb - .07, gy, gz), (gb - .07, gy, gz - .46), 0)]
n_ = 5; xs = np.linspace(X0 + .02, X1_ - .02, n_ + 1); G_ += [garland((a, lo[2] - .035, ZT + .10), (c_, lo[2] - .035, ZT + .10), .17) for a, c_ in zip(xs, xs[1:])] + [garland((a, lo[2] - .035, ZT + .10), (a, lo[2] - .035, ZT - .18), 0) for a in xs[1:-1]]
P = np.concatenate(G_); P = P + fr.normal(0, .003, P.shape); scatter('garlands', P, fr.uniform(.026, .034, len(P)), [MG[0], MG[1]], tilt=2.)
bz = max((o.bound_box[6][2] for o in BSK), default=.2); q = fr.uniform(0, 6.28, 300); rr = .165 * np.sqrt(fr.random(300)); P = np.stack([BK[0] + rr * np.cos(q), BK[1] + rr * np.sin(q), BK[2] + bz * .80 + .075 * (1 - (rr / .18) ** 2) * fr.uniform(.3, 1., 300)], 1); scatter('basketful', P, fr.uniform(.028, .038, 300), MG, tilt=2.)
PET = [raw(f'petal{i}', [(math.cos(z) * r_, math.sin(z) * r_ * .5, .12 * math.sin(2 * z + i)) for z, r_ in zip(np.arange(6) / 6 * 6.283, (1, .9, .8, .9, .95, .9))], [(0, 1, 2, 3, 4, 5)], leaf_mat(f'loose{i}', [(.80, .24, .01), (.88, .46, .02), (.70, .12, .02)], .7, .2)) for i in range(3)]
n_ = 420; lx, ly = fr.uniform(-2.2, 3.4, n_), -fr.random(n_) ** .8 * 9.; k = fr.random(n_) < .25 + .75 * np.exp(-((lx - BK[0]) ** 2 + (ly - BK[1]) ** 2) / 1.2) + .5 * np.exp(-((lx - 1.1) ** 2 + (ly + .5) ** 2) / .5); lx, ly = lx[k], ly[k]; scatter('loosepetals', np.stack([lx, ly, [max(stepz(a), 0) + .008 for a in lx]], 1), fr.uniform(.008, .017, len(lx)), PET, tilt=.25)
# weeds in the joints, where nobody treads
WD = libs('weed_plant_02', '_LOD1') or libs('weed_plant_02', ''); FE = libs('fern_02', '_LOD1') or libs('fern_02', ''); P = np.array([(-BLK * (i + 1) + rnd.uniform(-.02, .05), -.06, stepz(-BLK * (i + 1) - .1) + rnd.uniform(.0, .28)) for i in range(4) for _ in range(2)] + [(a_, -.06, stepz(a_) + rnd.uniform(0, .05)) for a_ in (.3, .8, 1.6)]); scatter('fern_joint', P, rng.uniform(.18, .42, len(P)) * by(1.2, .9), FE or WD, tilt=.5)
b.make('ghat'); placed(mark, GM)

# ---------- the rowing boat ----------
def boat(name, mw, L=6.3, beam=.78, paint='hull', canopy=False):
    b = Lane(); N_ = 44; t_ = np.linspace(-1, 1, N_ + 1); half = beam * np.clip(1 - np.abs(t_) ** 2.5, 0, 1) ** .78 + .035; sheer = .46 + .34 * np.abs(t_) ** 2.4; keel = -.20 + .42 * np.clip(np.abs(t_) - .35, 0, 1) ** 1.9 * 1.9; K = 7; xs = t_ * L / 2
    def sect(i, f_, off=0.):                                                  # from the keel, 0, to the gunwale, 1
        a = f_ * math.pi / 2; return (xs[i] * (1 + .05 * f_ * abs(t_[i]) ** 6), (half[i] + off) * math.sin(a) ** .72, keel[i] + (sheer[i] - keel[i]) * (1 - math.cos(a)) ** .86 * 1.0)
    for sg in (-1, 1):
        for k in range(K):
            f0, f1 = k / K, (k + 1) / K; V = []; off0, off1 = .022, .0
            for i in range(N_ + 1): p0_, p1_ = sect(i, f0, off0 if k else 0), sect(i, f1, 0.); V += [(p0_[0], sg * p0_[1], p0_[2]), (p1_[0], sg * p1_[1], p1_[2])]
            b.add(paint if k < K - 1 else ('hullblue' if paint == 'hull' else paint), V, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(N_)], [[(k * .2, xs[i]), (k * .2, xs[i + 1]), (k * .2 + .17, xs[i + 1]), (k * .2 + .17, xs[i])] for i in range(N_)], True)
            V = [(a, sg * max(0, c_ - .035), z + .03) for i in range(N_ + 1) for a, c_, z in (sect(i, f0), sect(i, f1))]; b.add('boatin', V, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(N_)], [[(k * .2, xs[i]), (k * .2, xs[i + 1]), (k * .2 + .17, xs[i + 1]), (k * .2 + .17, xs[i])] for i in range(N_)], True)
        G0 = [sect(i, 1.) for i in range(N_ + 1)]; tube(b, 'boatin', [(a, sg * (c_ - .01), z + .012) for a, c_, z in G0], .032, 7); tube(b, 'boatin', [(a, sg * (c_ + .018), z - .06) for a, c_, z in G0], .018, 6)
    for i in range(5, N_ - 4, 4): tube(b, 'boatin', [(xs[i], sg * max(0, sect(i, f_)[1] - .05), sect(i, f_)[2] + .035) for sg, f_ in [(-1, q) for q in (1, .85, .7, .5, .3, .1)] + [(1, q) for q in (.1, .3, .5, .7, .85, 1)]], .018, 5)
    wat = lambda x: float(np.interp(x, xs, half)); zat = lambda x: float(np.interp(x, xs, sheer))
    for x, w_ in ((-L * .30, .26), (-L * .05, .28), (L * .20, .28), (L * .36, .24)): b.box('boatin', (x, 0, zat(x) - .15), (w_, 2 * wat(x) * .93, .035), None, .003)
    for y in np.arange(-.36, .37, .145): b.box('boatin', (0, y, .01), (L * .62, .135, .022), Euler((0, 0, rnd.uniform(-.006, .006))), .003)
    for sg in (-1, 1): x = sg * L / 2 * 1.045; b.box('boatin', (x - sg * .01, 0, sheer[0] * .62 + .1), (.07, .075, .95), Euler((0, sg * .22, 0)), .003)
    if not canopy:
        for sg, rz in ((-1, .10), (1, -.13)): a, c_ = Vector((-1.7, sg * .30, zat(0) - .08)), Vector((1.55, sg * .38, zat(0) + .02)); b.log('boatin', a, c_, .022, 8, 'end', .01); b.box('boatin', c_ + Vector((.36, sg * .012, .005)), (.74, .145, .018), Euler((.2 * sg, 0, 0)), .003)
        for k in range(4): tube(b, 'rope', [(2.35 + .17 * (1 - k * .15) * math.cos(a), .17 * (1 - k * .15) * math.sin(a), zat(2.3) - .12 + k * .022) for a in np.linspace(0, 6.1, 26)], .013, 5)
    else:
        for x in (-L * .30, -L * .02, L * .26):
            for sg in (-1, 1): b.log('boatin', (x, sg * wat(x) * .9, zat(x)), (x, sg * wat(x) * .9, 2.05), .025, 6, 'end', 0)
        X, Y = np.meshgrid(np.linspace(-L * .36, L * .32, 60), np.linspace(-1., 1., 30), indexing='ij'); o = grid(name + '_canopy', X, Y * (beam * .98), 2.02 + .24 * np.sqrt(np.clip(1 - Y ** 2 * .96, 0, 1)) + .01 * np.sin(X * 5), M['sheet']); o.data.uv_layers.new(name='UVMap'); o.matrix_world = mw
        for x in np.arange(-L * .36, L * .32, .30):
            for sg in (-1, 1): b.add('sareered', [(x, sg * beam * .99, 2.07), (x + .29, sg * beam * .99, 2.07), (x + .145, sg * beam * 1.0, 1.86)], [(0, 1, 2)], [[(0, 0), (.3, 0), (.15, .2)]])
        for x in (-L * .2, L * .05, L * .2): b.box('mustard', (x, 0, zat(x) - .09), (.40, 1.6 * wat(x), .09), None, .01)
    b.make(name, mw)
BX_, BY_ = 2.75, 35.; boat('boat', Matrix.Translation((BX_, BY_, .02)) @ Matrix.Rotation(math.radians(7), 4, 'Z') @ Matrix.Rotation(.02, 4, 'X'))
boat('ferry', Matrix.Translation((33., 168., .02)) @ Matrix.Rotation(math.radians(-16), 4, 'Z'), 9.6, 1.25, 'hull', True); boat('ferry2', Matrix.Translation((-58., 232., .02)) @ Matrix.Rotation(math.radians(24), 4, 'Z'), 9., 1.2, 'hull', True)
b = Lane()
for (x, y), (ex, ey, ez) in (((BX_ - 4.3, BY_ - 1.0), (BX_ - 3.25, BY_ - .42, .75)), ((BX_ + 4.5, BY_ + .1), (BX_ + 3.25, BY_ + .42, .75))):
    b.log('end', (x, y, -2.), (x + .05, y, .55), .045, 8, 'end', .05); q = [Vector((x, y, .42)).lerp(Vector((ex, ey, ez)), s) - Vector((0, 0, .22 * 4 * s * (1 - s))) for s in np.linspace(0, 1, 12)]; tube(b, 'rope', q, .012, 5)
b.make('mooring')
# the bed of the lake, pale near the steps
X, Y = np.meshgrid(np.linspace(-90, 60, 90), np.linspace(1, 130, 90), indexing='ij'); m, t, p = new('ground'); g = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; t.links.new(mixc(t, 1., tex(t, 'river_small_rocks', 'Diffuse', g, .5), (.52, .48, .36), 'MULTIPLY'), p.inputs['Base Color']); p.inputs['Roughness'].default_value = .95
dd_ = np.array([-(GM.inverted() @ Vector((x, y, 0))).x for x, y in zip(X.ravel(), Y.ravel())]).reshape(X.shape); grid('bed', X, Y, -1.3 - .16 * np.clip(dd_ - 4, 0, 22) + .08 * fbm(X / 3, Y / 3, 1), m)
