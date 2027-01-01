# ---------- the bow we sit on ----------
mark = set(C.objects); b = Lane(); YP = 6.9                                      # the prow, in the boat's frame
hw = lambda y: 2.02 * np.clip((YP + .05 - np.asarray(y, float)) / (YP + 1.2), 0, 1) ** .74 + .045   # half the width between the rails
dz = lambda y: 1.05 + .30 * sm(1.2, YP, np.asarray(y, float)); rz_ = lambda y: dz(0) + .62 + .16 * sm(2., YP, np.asarray(y, float))
# deck: long planks that rise with the bow, butted here and there, pegged at each beam
pw = .178; r = np.random.default_rng(5)
for i in range(-13, 14):
    x = i * pw + .01; y = -3.2 + r.uniform(0, 1.2); ymax = next((q for q in np.arange(YP, -3, -.05) if hw(q) > abs(x) + .01), -3)
    while y < ymax - .15:
        y1 = min(ymax, y + r.uniform(1.9, 3.1)); ymid = np.linspace(y + .002, y1 - .002, max(3, int((y1 - y) / .25))); g_ = .0025 + r.uniform(0, .002); w0, w1 = x - pw / 2 + g_, x + pw / 2 - g_; lift = r.normal(0, .0022); prof = ((w0, -.03), (w0, -.004), (w0 + .005, 0.), (w1 - .005, 0.), (w1, -.004), (w1, -.03)); ox, oy = r.uniform(0, 5, 2)
        V = [(px, yy, float(dz(yy)) + pz + lift + .0012 * math.sin(yy * 5 + i)) for yy in ymid for px, pz in prof]; F = [(k * 6 + j, k * 6 + j + 1, k * 6 + j + 7, k * 6 + j + 6) for k in range(len(ymid) - 1) for j in range(5)]; b.add('deckwood', V, F, [[(V[q][1] * 1. + oy, V[q][0] + ox)[::-1] for q in f] for f in F])
        for yy in np.arange(math.ceil(y / .62) * .62, y1 - .04, .62):
            for s_ in (-.055, .055): lathe(b, 'end', (x + s_ + r.normal(0, .003), yy + r.normal(0, .004), float(dz(yy)) + lift - .002), [(.0095, 0), (.0085, .0028), (0, .0032)], 8)
        y = y1
yy = np.linspace(-3.2, YP - .05, 90)                                             # the margin board that follows the side
for sg in (-1, 1):
    for k0 in range(0, 89, 22): k1 = min(89, k0 + 22); V = [(sg * max(.0, float(hw(a)) - in_), a, float(dz(a)) + z) for a in yy[k0:k1 + 1] for in_, z in ((.0, .010), (.185, .010), (.192, .004), (.192, -.02))]; b.add('deckwood', V, [(i * 4 + j, i * 4 + j + 1, i * 4 + j + 5, i * 4 + j + 4) for i in range(k1 - k0) for j in range(3)], [[(.05 * q[1], yy[k0 + q[0]]) for q in ((i, j), (i, j + 3), (i + 1, j + 3), (i + 1, j))] for i in range(k1 - k0) for j in range(3)])
yy = np.linspace(-3.2, YP, 60); b.add('end', [(sg * float(hw(a)), a, float(dz(a)) - .05) for a in yy for sg in (-1, 1)], [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(59)], [[(0, 0)] * 4] * 59)
curve = lambda sg, y, in_=0.: (sg * (float(hw(y)) - in_), y)
ys = np.linspace(-3.2, YP - .02, 400); CX = np.array([float(hw(y)) for y in ys]); arc = np.r_[0, np.cumsum(np.hypot(np.diff(CX), np.diff(ys)))]; yof = lambda s: np.interp(s, arc, ys); yb = np.r_[ys[:-1:4], ys[-1]]
def sleeve(pts, rad, wraps, rr=.006, turn=0.):
    """coir bound round a bundle that runs through pts"""
    a, c_ = np.array(pts[0], float), np.array(pts[1], float); T = unit3(c_ - a); U = unit3(np.cross(T, [.1, .3, .9])); W = np.cross(T, U); th = np.linspace(0, wraps * 2 * math.pi, wraps * 11); s = np.linspace(0, 1, len(th))[:, None]; wob = 1 + .05 * np.sin(th * 1.3 + turn); tube(b, 'coir', a + (c_ - a) * s + rad * (np.cos(th) * wob)[:, None] * U + rad * (np.sin(th) * wob)[:, None] * W, rr, 6)
def cane(P, rad, seg=12, mat='bamboo', gap=.34):
    """a length of bamboo with its nodes"""
    P = np.array(P, float); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; off = r.uniform(0, gap); s = np.unique(np.r_[np.arange(0, L[-1], .045), *[off + k * gap + np.array([-.010, -.004, 0, .004, .010]) for k in range(int(L[-1] / gap))], L[-1]]); s = s[(s >= 0) & (s <= L[-1])]; Q = np.stack([np.interp(s, L, P[:, k]) for k in range(3)], 1); d_ = np.abs((s - off + gap / 2) % gap - gap / 2); n0 = len(b.d.get(mat, {}).get('b', ())); tube(b, mat, Q, rad * (1 + .11 * np.exp(-(d_ / .006) ** 2) - .03 * np.exp(-((d_ - .016) / .006) ** 2)), seg); b.d[mat]['b'][n0:] = np.repeat(d_ + r.uniform(0, .004), seg).tolist()  # how far each ring is from a node
for sg in (-1, 1):
    # the woven skin: strips of split bamboo in a two-over, two-under twill
    s0 = float(np.interp(-.6 if sg > 0 else .8, ys, arc)); ds = .0042 if not QUICK else .009; s = np.arange(s0, arc[-1] - .02, ds); h = np.arange(0, 1, ds / .60); SS, H_ = np.meshgrid(s, h, indexing='ij'); Yc = yof(SS); Xc = np.interp(SS, arc, CX); lo_, hi_ = dz(Yc) + .015, rz_(Yc) - .02; Z = lo_ + (hi_ - lo_) * H_; zz = Z - 1.; pw_ = .030
    p_, q_ = (SS + zz) / 1.4142 / pw_, (SS - zz) / 1.4142 / pw_; ip, iq = np.floor(p_).astype(int), np.floor(q_).astype(int); fp, fq = p_ - ip, q_ - iq; over = ((ip + iq) % 4) < 2; rs = np.random.default_rng(91 + sg); rp, rq = rs.random(4096), rs.random(4096); ac = np.where(over, fp, fq); run = np.where(over, q_, p_); ph = np.where(over, (ip + iq) % 4 + fq, (ip + iq) % 4 - 2 + fp) / 2
    hump = .0036 * np.sin(np.pi * np.clip(ph, 0, 1)) ** .7 + .0016 * np.clip(1 - (2 * ac - 1) ** 2, 0, 1) ** .5; gapd = np.clip(1 - np.minimum(ac, 1 - ac) / .09, 0, 1); gapd = np.maximum(gapd, .75 * np.clip(1 - np.minimum(ph, 1 - ph) / .05, 0, 1)); hump = hump - .003 * gapd + .010 * fbm(SS * .9, H_ * 1.2, 4 + sg)
    nx, ny = np.gradient(Xc, axis=0) / ds, np.gradient(Yc, axis=0) / ds; X = sg * (Xc - ny * (hump)); Y = Yc + nx * hump; grid(f'weave{sg}', X, Y, Z, M['weave'], dict(height=H_, strip=np.where(over, rp[ip % 4096], rq[iq % 4096]), along=run * pw_ / .03, across=ac, edge=np.clip(gapd * .85 + .25 * sm(.10, .0, H_), 0, 1)))
    b.add('end', [(sg * (float(hw(a)) + .035), a, z) for a in yb for z in (float(dz(a)) - .3, float(rz_(a)) - .02)], [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(len(yb) - 1)], [[(0, 0)] * 4] * (len(yb) - 1))
    sec = ((-.03, -.03), (-.03, .050), (.012, .050), (.020, .042), (.022, -.03)); b.add('darkwood', [(sg * max(0., float(hw(a)) - in_), a, float(dz(a)) + z) for a in yb for in_, z in sec], [(i * 5 + j, i * 5 + j + 1, i * 5 + j + 6, i * 5 + j + 5) for i in range(len(yb) - 1) for j in range(4)], [[(yb[i], .05 * j), (yb[i], .05 * j + .05), (yb[i + 1], .05 * j + .05), (yb[i + 1], .05 * j)] for i in range(len(yb) - 1) for j in range(4)])  # the toe-board: without it the bright water shows under the rail
    # its frame: three poles along the top, split canes across, uprights, all tied with coir
    in3 = lambda y, z, in_: (sg * (float(hw(y)) - in_), y, z); yy = np.r_[ys[(ys > -1.6)][::6], YP + .06]
    for dx, dz_, rad in ((.022, .030, .031), (-.034, .022, .029), (-.004, -.020, .024)): cane([in3(a, float(rz_(a)) + dz_ + .004 * math.sin(a * 3 + dx * 90), dx) for a in yy], rad)
    for f in (.05, .36, .68): cane([in3(a, float(dz(a)) + .01 + f * (float(rz_(a)) - float(dz(a))), .024) for a in yy], .0125, 9, gap=.29)
    k = 0
    for s_ in np.arange(s0 + .1, arc[-1] - .12, .46):
        a = float(yof(s_)); lean = r.normal(0, .012); cane([in3(a, float(dz(a)) + .0, .040), in3(a + lean, float(rz_(a)) + .01, .038)], .0155, 9, gap=.26); nrm = np.array([sg, 0, 0]); tan = np.array([sg * (float(hw(a + .05)) - float(hw(a - .05))), .1, 0]); tan /= np.linalg.norm(tan)
        c_ = np.array(in3(a, float(rz_(a)) + .010, -.006)); w_ = r.integers(4, 7); q = np.linspace(0, w_ * 6.2832, w_ * 20); nh = np.stack([np.cos(q), np.sin(q)], 1); PO = np.array(((.022, .030, .031), (-.034, .022, .029), (-.004, -.020, .024), (.038, -.012, .016))); best = np.argmax(nh @ PO[:, :2].T + PO[:, 2], 1); hl = PO[best, :2] + nh * (PO[best, 2] + .0055)[:, None]  # pulled tight round the bundle
        out_ = np.array([tan[1], -tan[0], 0.]) * sg; base = np.array(in3(a, float(rz_(a)), 0.)); tube(b, 'coir', base + hl[:, :1] * -out_ + hl[:, 1:] * np.array([0, 0, 1.]) + (q / 6.2832 - w_ / 2)[:, None] * .0125 * tan, .0062, 6); k += 1
        for f in (.05, .36, .68): z = float(dz(a)) + .01 + f * (float(rz_(a)) - float(dz(a))); c_ = np.array(in3(a, z, .032)); sleeve((c_ - tan * .012 + [0, 0, -.014], c_ + tan * .012 + [0, 0, .014]), .027, 3, .0036, k)
    # hull outside
    K = 12; yh = np.linspace(-6, YP, 60); V = [(sg * ((float(hw(a)) + .05) * (.80 + .20 * f ** .6)), a + .10 * f * (a > 5), -.5 + (float(dz(a)) + .48) * f) for a in yh for f in np.linspace(0, 1, K)]; F = [(i * K + j, i * K + j + 1, (i + 1) * K + j + 1, (i + 1) * K + j) for i in range(59) for j in range(K - 1)]; b.add('tarred', V, F, [[(V[q][2], V[q][1]) for q in f] for f in F], True)
# the stem post, curving up and forward, bound in rope
pr = [(6.72, .55), (6.84, 1.1), (6.93, 1.55), (7.02, 1.95), (7.16, 2.22), (7.36, 2.40)]; P = smooth_path([(0, a, z) for a, z in pr], .05); n_ = len(P); T = unit3(np.gradient(P, axis=0)); nn = np.stack([0 * T[:, 0], T[:, 2], -T[:, 1]], 1); f = np.linspace(0, 1, n_); wd, th_ = .095 - .030 * f ** 2, .135 - .035 * f ** 1.5; sec = ((-1, -.72), (-.8, -1), (.8, -1), (1, -.72), (1, .72), (.8, 1), (-.8, 1), (-1, .72)); V = np.concatenate([[P[i] + np.array([sx * wd[i], 0, 0]) + nn[i] * sy * th_[i] for sx, sy in sec] for i in range(n_)]); F = [(i * 8 + j, i * 8 + (j + 1) % 8, (i + 1) * 8 + (j + 1) % 8, (i + 1) * 8 + j) for i in range(n_ - 1) for j in range(8)]; b.add('darkwood', V, F, [[(.09 * q[1], q[0] * .05) for q in ((i // 8, 0), (i // 8, 1), (i // 8 + 1, 1), (i // 8 + 1, 0))] for i in range(0, (n_ - 1) * 8)]); b.add('darkwood', V[-8:], [tuple(range(8))], [[(a * .1, c_ * .1) for a, c_ in sec]])
for z, w_ in ((1.44, 7), (1.83, 9)): y = float(np.interp(z, P[:, 2], P[:, 1])); q = np.arange(w_ * 20) / 20 * 6.2832; tube(b, 'coir', np.stack([.117 * np.sign(np.cos(q)) * np.abs(np.cos(q)) ** .55, y + .158 * np.sign(np.sin(q)) * np.abs(np.sin(q)) ** .55, z + q / 6.2832 * .0205 - w_ * .01], 1), .0105, 7)
# the breast hook: a dark knee that fills the corner between the rails
yy = np.linspace(6.05, YP, 12); V = [(sg * max(.02, float(hw(a)) - .01), a - .10 * (abs(sg) < 1), float(rz_(a)) - .035 + z) for a in yy for z in (0, -.07) for sg in (-1, 1)]; b.add('darkwood', V, [(i * 4, i * 4 + 1, i * 4 + 5, i * 4 + 4) for i in range(11)] + [(i * 4 + 2, i * 4 + 6, i * 4 + 7, i * 4 + 3) for i in range(11)] + [(0, 2, 3, 1)], [[(V[q][1], V[q][0]) for q in ((i // 1) * 4, (i // 1) * 4 + 1, (i // 1) * 4 + 5, (i // 1) * 4 + 4)] for i in range(11)] * 2 + [[(0, 0), (0, .07), (.5, .07), (.5, 0)]])
# rope from the post: one turn over the rail, the rest coiled on the deck
def coil(c, turns, r0, rr, lay=3):
    q = np.linspace(0, turns * 6.2832, turns * 26); ly = np.floor(q / 6.2832 / (turns / lay)).clip(0, lay - 1); fr_ = (q / 6.2832 / (turns / lay)) % 1; rad = r0 * (1 - .52 * np.where(ly % 2 == 0, fr_, 1 - fr_)) + .012 * np.sin(q * 1.37) + .008 * np.sin(q * 3.1); return np.stack([c[0] + rad * np.cos(q), c[1] + rad * np.sin(q) * .94, c[2] + rr + ly * rr * 1.75 + .004 * np.sin(q * 2.3)], 1)
CO = (.10, 4.92, float(dz(4.92))); Q = coil(CO, 15, .235, .0125); tail = smooth_path([Q[0], Q[0] + [.16, .22, -.0], (.20, 5.75, float(dz(5.75)) + .014), (.09, 6.3, float(dz(6.3)) + .05), (.02, 6.68, 1.62)], .03); tube(b, 'coir', np.concatenate([tail[::-1], Q[1:]]), .0125, 8)
# the thwart beam, its post, and the lantern
YB = 3.55; bh = float(rz_(YB)) + .115; bx = float(hw(YB)); q = np.linspace(-bx - .22, bx + .14, 24)
V = []; sec = ((-.052, -.062), (.052, -.062), (.062, -.05), (.062, .05), (.05, .064), (-.05, .064), (-.062, .05), (-.062, -.05))
for x in q: V += [(x, YB + sy, bh + sz + .014 * math.cos(x * .9)) for sy, sz in sec]
F = [(i * 8 + j, (i + 1) * 8 + j, (i + 1) * 8 + (j + 1) % 8, i * 8 + (j + 1) % 8) for i in range(23) for j in range(8)]; b.add('darkwood', V, F, [[(j * .09 + c_, q[i + a]) for a, c_ in ((0, 0), (1, 0), (1, .09), (0, .09))] for i in range(23) for j in range(8)]); [b.add('darkwood', V[s:s + 8], [tuple(range(8))], [[(a, c_) for a, c_ in sec]]) for s in (0, 23 * 8)]
PX = -.62; z0 = float(dz(YB)); rough_box(b, 'darkwood', PX - .095, PX + .095, YB - .095, YB + .095, z0, bh - .055, .012, .002, .08); rough_box(b, 'darkwood', PX - .18, PX + .18, YB - .17, YB + .17, z0, z0 + .055, .012, .002, .08); rough_box(b, 'darkwood', PX - .14, PX + .14, YB - .135, YB + .135, z0 + .055, z0 + .10, .012, .002, .08)
for sg in (-1, 1):
    x = sg * bx; t_ = np.linspace(0, 1, 90); q = t_ * 7 * 6.2832; tube(b, 'coir', np.stack([x + (t_ - .5) * .15, YB + .082 * np.sign(np.cos(q)) * np.abs(np.cos(q)) ** .6, bh - .055 + .135 * np.sign(np.sin(q)) * np.abs(np.sin(q)) ** .7], 1), .0095, 7)
LT = libs('Lantern_01', ''); LX, LS = .93, 1.3; LZ = bh - .075 - .294 * LS - .045
for o in LT:
    for q, mm in enumerate(o.data.materials): o.data.materials[q] = M['lanternglass'] if 'glass' in mm.name else M['brassold']
    put(o, (LX, YB, LZ), .5, LS)
tube(b, 'iron', [(LX, YB - .066, bh + .066), (LX, YB - .070, bh - .02), (LX, YB - .05, bh - .085), (LX, YB, LZ + .288 * LS), (LX, YB + .05, bh - .085), (LX, YB + .07, bh - .02), (LX, YB + .066, bh + .066), (LX, YB, bh + .069), (LX, YB - .066, bh + .066)], .0028, 5)
lathe(b, 'wick', (LX, YB, LZ + .098 * LS), [(.0, 0), (.0095, .012), (.0085, .026), (0, .050)], 8); lamp('lampLantern', BM @ Vector((LX, YB, LZ + .125 * LS)), 60, (1., .56, .22), .012)
# tender coconuts, a stool with a tumbler of tea
def tender(x, y, s, a, tip):
    """a green coconut lying where it was put down: three blunt ribs, a dry cap where it hung, a blossom scar at the other end"""
    L = Lane(); V, F = ball(np.zeros(3), .100 * s, 1.16, 26, 18); q = np.arctan2(V[:, 1], V[:, 0]); zz = V[:, 2] / (.116 * s); k = 1 + .055 * np.cos(3 * q + a) * (1 - zz ** 2) + .012 * fbm(q * 2 + a, zz * 2, 3); V = V * np.stack([k * (1 - .10 * zz), k * (1 - .10 * zz), 1 + 0 * k], 1); L.add('tender', V, F.tolist(), [[(0, 0)] * 4] * len(F), True, foot=((1 - zz) * .5).tolist())
    for n_ in range(6): t_ = n_ * 1.047 + a; r_ = .036 * s; c_ = np.array([math.cos(t_), math.sin(t_), 0]); d = np.array([-math.sin(t_), math.cos(t_), 0]); z_ = .114 * s; L.add('husk', [c_ * .006 - d * .008 + [0, 0, z_ + .006], c_ * .006 + d * .008 + [0, 0, z_ + .006], c_ * r_ + d * .017 * s + [0, 0, z_ - .004], c_ * r_ * 1.25 + [0, 0, z_ - .012], c_ * r_ - d * .017 * s + [0, 0, z_ - .004]], [(0, 1, 2, 3, 4)], [[(0, 0)] * 5])
    L.b = None; L.log('palmrib', (0, 0, .112 * s), (.004, .003, .128 * s), .0075, 8, 'husk', .05); L.make('tender', Matrix.Translation((x, y, float(dz(y)) + .097 * s)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(tip, 4, 'X'))
for q in ((.93, 3.00, 1.05, .6, 1.35), (.70, 3.10, .96, 2.3, 1.15), (.88, 3.25, 1., 4.4, 1.5)): tender(*q)
ST = libs('wooden_stool_01', ''); sb = np.array([c for o in ST for c in o.bound_box]); print('stool', sb.min(0).round(2), sb.max(0).round(2)); SX, SY = .20, 2.42; ss = .36 / sb.max(0)[2]
for o in ST: o.data.materials.clear(); o.data.materials.append(M['stoolwood']); put(o, (SX, SY, float(dz(SY))), .35, ss)
zt = float(dz(SY)) + .36; lathe(b, 'brass', (SX - .01, SY, zt), [(0, .001), (.040, .001), (.044, .006), (.047, .030), (.050, .034), (.050, .030), (0, .012)], 24); lathe(b, 'brass', (SX - .01, SY, zt + .008), [(.029, 0), (.030, .05), (.037, .098), (.040, .100), (.0355, .098), (.028, .05), (.027, .045)], 24); lathe(b, 'chai', (SX - .01, SY, zt + .008), [(0, .086), (.0345, .086)], 24)
CHAI = BM @ Vector((SX - .01, SY, zt + .12))
obs = b.make('bow'); M['deckwood'].name = 'paving_deck'                         # rain leaves it shining, and stands in its hollows
for o in obs:
    if o.data.materials[0] == M['deckwood']: V = np.zeros(len(o.data.vertices) * 3, 'f4'); o.data.vertices.foreach_get('co', V); V = V.reshape(-1, 3); o.data.attributes.new('pool', 'FLOAT', 'POINT').data.foreach_set('value', np.clip(.45 + .42 * fbm(V[:, 0] * 3.1, V[:, 1] * .9, 3) + .10 * vn(np.floor(V[:, 0] / pw + .44) * 7.7, 0 * V[:, 0], 6), .02, 1).astype('f4'))
placed(mark, BM); S['wetdeck'] = 1
