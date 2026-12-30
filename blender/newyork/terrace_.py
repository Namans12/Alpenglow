# ---------- the terrace: 2.4 m below the eye, railing straight in front, turning back at both edges ----------
def tp(x, y, z=0.): return Vector((x, y, DECK + z))
m = bpy.data.materials.new('glass'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = nd(t, 'ShaderNodeOutputMaterial'); mx = nd(t, 'ShaderNodeMixShader'); mx.inputs[0].default_value = .045; gl = nd(t, 'ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .02; tr = nd(t, 'ShaderNodeBsdfTransparent'); tr.inputs[0].default_value = (.93, .965, .95, 1); t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(gl.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs[0]); M['glass'] = m; bpy.context.scene['clearglass'] = .045
m, t, p = new('slate'); co_ = nd(t, 'ShaderNodeTexCoord').outputs['UV']; pos = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; rn = at(t, 'rnd')   # riven slate: thin layers split away in steps
n1 = noise(t, co_, 1.7, 7, .60); n2 = noise(t, co_, 9., 8, .72); lay = mth(t, 'DIVIDE', mth(t, 'FLOOR', mth(t, 'MULTIPLY', n1, 11.)), 11.); fr_ = mth(t, 'FRACT', mth(t, 'MULTIPLY', n1, 11.)); edge = ramp(t, fr_, [(0, 1.), (.10, 0.)])
c = ramp(t, mth(t, 'FRACT', mth(t, 'MULTIPLY', rn, 17.3)), [(0, (.098, .093, .087)), (.35, (.130, .122, .112)), (.6, (.108, .099, .088)), (.85, (.152, .142, .128)), (1, (.120, .104, .088))]); c = mixc(t, .8, c, ramp(t, lay, [(.36, .86), (.64, 1.14)]), 'MULTIPLY'); c = mixc(t, .55, c, ramp(t, n2, [(.36, .55), (.64, 1.42)]), 'MULTIPLY'); c = mixc(t, mth(t, 'MULTIPLY', edge, .30), c, (.24, .23, .215))
c = mixc(t, mth(t, 'MULTIPLY', ramp(t, noise(t, pos, .85, 7, .66), [(.45, 0.), (.75, 1.)]), .22), c, (.15, .145, .14)); t.links.new(c, p.inputs['Base Color']); t.links.new(mth(t, 'ADD', .10, mth(t, 'MULTIPLY', ramp(t, mixc(t, .5, n2, noise(t, pos, .85, 7, .66)), [(.36, .34), (.62, .62)]), .85)), p.inputs['Roughness'])
bp = nd(t, 'ShaderNodeBump'); bp.inputs['Distance'].default_value = .009; t.links.new(mth(t, 'ADD', lay, mth(t, 'ADD', mth(t, 'MULTIPLY', fr_, .03), mth(t, 'MULTIPLY', n2, .22))), bp.inputs['Height']); t.links.new(bp.outputs[0], p.inputs['Normal']); M['slate'] = m
M.update(kerb=surf('kerb', 'concrete_floor_worn_001', .5, (1.0, .99, .97), .3, box=True), rail=flat('rail', (.16, .16, .165), .34, .85), charcoal=surf('charcoal', 'concrete_floor_worn_001', .8, (.21, .21, .215), .2, box=True, bump=.3, spec=.4), soil=surf('soil', 'forest_floor', 1.4, (.35, .3, .26), .6, box=True), black=flat('black', (.014, .014, .015), .42, .5), joint=flat('joint', (.030, .030, .031), .95))
M['teak'] = surf('teak', 'teak_veneer', (.85, .85, .85), (.80, .68, .55), .64, var=.26, bump=.35, spec=.35)
m, t, p = new('stonetop'); pos = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; c = mixc(t, noise(t, pos, 5., 6, .6), (.44, .43, .41), (.56, .55, .525))   # pale terrazzo with fine chips
for sc, th, cc in ((95., .30, (.16, .155, .15)), (150., .34, (.72, .70, .66)), (60., .22, (.33, .27, .215))):
    v_ = nd(t, 'ShaderNodeTexVoronoi'); v_.inputs['Scale'].default_value = sc; t.links.new(pos, v_.inputs['Vector']); q = nd(t, 'ShaderNodeSeparateColor'); t.links.new(v_.outputs['Color'], q.inputs[0]); c = mixc(t, mth(t, 'MULTIPLY', mth(t, 'LESS_THAN', v_.outputs['Distance'], th), mth(t, 'LESS_THAN', q.outputs[0], .55)), c, cc)
t.links.new(c, p.inputs['Base Color']); t.links.new(ramp(t, noise(t, pos, 9., 5, .6), [(.35, .27), (.65, .34)]), p.inputs['Roughness']); M['stonetop'] = m
m, t, p = new('mug'); pos = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; t.links.new(mixc(t, ramp(t, noise(t, pos, 420., 2, .5), [(.62, 0.), (.70, 1.)]), mixc(t, noise(t, pos, 22., 4, .6), (.34, .30, .255), (.44, .395, .34)), (.10, .075, .055)), p.inputs['Base Color']); p.inputs['Roughness'].default_value = .34; M['mug'] = m
b = B(); FR, LX, RX, FX = 10.5, -5.24, 4.66, 1.0                                     # railing: depth, left corner, right corner
side_l = lambda y: LX - (FR - y) * .181; side_r = lambda y: RX + (FR - y) * .205
b.add('joint', [tp(side_l(1), 1, -.05), tp(side_r(1), 1, -.05), tp(RX, FR, -.05), tp(LX, FR, -.05)], [(0, 1, 2, 3)], [[(0, 0)] * 4]); y = FR - .22; row = 0
while y > .4:                                                                        # slate courses, broken bond
    d_ = .60; x = -8.6 + (row % 3) * .43
    while x < 9:
        w = 1.2; lo, hi = max(x, side_l(y - .3) + .2), min(x + w, side_r(y - .3) - .2)
        if hi - lo > .08: b.box('slate', tp((lo + hi) / 2, y - d_ / 2, -.02 + rnd.uniform(-.0012, .0012)), (hi - lo - .008, d_ - .008, .04), Euler((rnd.uniform(-.0012, .0012), rnd.uniform(-.0012, .0012), 0)))
        x += w
    y -= d_; row += 1
m, t, p = new('led'); p.inputs['Base Color'].default_value = (.75, .72, .66, 1); glow(t, p, (1., .43, .12), 8.); M['led'] = m
M['steel_'] = flat('steel_', (.46, .46, .47), .28, .9); M['rubber'] = flat('rubber', (.012, .012, .012), .8)
def rail(a, c, n):
    a, c = Vector(a), Vector(c); d_ = c - a; e = Euler((0, 0, math.atan2(d_.y, d_.x))); L_ = d_.length; u = d_ / L_
    b.box('kerb', (a + c) / 2 + Vector((0, 0, .06)), (L_ + .3, .34, .2), e); b.box('rail', (a + c) / 2 + Vector((0, 0, 1.092)), (L_ + .06, .075, .022), e)
    iv = Vector((-u.y, u.x, 0)); iv = iv if iv.dot(tp(0, 5) - a) > 0 else -iv; mid = (a + c) / 2                                    # warm strip set in a channel on the inner side, under the cap
    b.box('rail', mid + iv * .012 + Vector((0, 0, 1.066)), (L_, .030, .032), e); b.box('led', mid + iv * .0305 + Vector((0, 0, 1.064)), (L_ - .06, .007, .017), e)
    l = bpy.data.lights.new('lampStrip', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = L_ - .1, .02; l.energy = 6. * L_; l.color = (1, .55, .23); o = bpy.data.objects.new('lampStrip', l); o.location = mid + iv * .045 + Vector((0, 0, 1.055)); d_l = (iv * .75 + Vector((0, 0, -1))).normalized(); o.rotation_euler = Matrix((u, d_l.cross(-u), -d_l)).transposed().to_euler(); o.visible_camera = o.visible_glossy = False; C.objects.link(o)
    for q_ in np.arange(.6, L_, 1.4): b.box('rail', a + u * q_ + Vector((0, 0, .175)), (.09, .066, .06), e); b.box('steel_', a + u * q_ + iv * .036 + Vector((0, 0, .175)), (.018, .006, .018), e); b.box('rail', (a + c) / 2 + Vector((0, 0, .175)), (L_, .05, .035), e)
    for i in range(n): p0 = a + u * (L_ * (i + .5) / n); b.box('glass', p0 + Vector((0, 0, .63)), (L_ / n - .025, .014, .88), e)
rail(tp(LX, FR), tp(RX, FR), 6); rail(tp(LX, FR), tp(side_l(2), 2), 5); rail(tp(RX, FR), tp(side_r(2), 2), 5)
for x, y in ((LX, FR), (RX, FR)): b.box('rail', tp(x, y, .6), (.045, .045, 1.0))
# planters as tall as the railing
PL = [(-3.95, 9.95, 1.98), (-1.82, 9.95, 1.98)]
for x, y, w in PL:
    h, d_ = .66, .52; b.box('charcoal', tp(x, y, .33), (w, d_, h)); b.box('soil', tp(x, y, h + .003), (w - .07, d_ - .07, .012))
    for sy in (-1, 1): b.box('charcoal', tp(x, y + sy * (d_ / 2 - .018), h + .012), (w, .036, .03))
    for sx in (-1, 1): b.box('charcoal', tp(x + sx * (w / 2 - .018), y, h + .012), (.036, d_, .03))
# table: round stone top on one black foot
TX, TY = -2.75, 7.6
def lathe(mat, prof, c, n=48):
    c = Vector(c); V = [c + Vector((r * math.cos(6.28318 * j / n), r * math.sin(6.28318 * j / n), z)) for r, z in prof for j in range(n)]; F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(prof) - 1) for j in range(n)]; b.add(mat, V, F, [[(0, 0)] * 4] * len(F), True)
lathe('stonetop', [(0, .712), (.585, .712), (.612, .718), (.62, .728), (.62, .737), (.614, .742), (0, .743)], tp(TX, TY), 72); lathe('black', [(0, 0), (.30, 0), (.30, .012), (.28, .02), (.045, .03), (.036, .06), (.036, .682), (.055, .690), (.19, .698), (.19, .712)], tp(TX, TY))
for q in range(4): b.log('steel_', tp(TX, TY, .018) + Vector((.10 * math.cos(q * 1.571 + .4), .10 * math.sin(q * 1.571 + .4), 0)), tp(TX, TY, .034) + Vector((.10 * math.cos(q * 1.571 + .4), .10 * math.sin(q * 1.571 + .4), 0)), .009, 6, 'steel_', 0.)
K = 1.22                                                                            # stoneware: bare clay foot, dipped cream glaze, crema on the coffee
def ware(name, z0_, z1_):
    m, t, p = new(name); pos = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; z_ = nd_out3(t, pos); hz_ = mth(t, 'ADD', mth(t, 'SUBTRACT', z_, DECK + .743), mth(t, 'MULTIPLY', noise(t, pos, 38., 3, .5), .009)); gl_ = ramp(t, hz_, [(z0_, 0.), (z1_, 1.)])
    glz = mixc(t, noise(t, pos, 30., 5, .6), (.40, .365, .31), (.56, .525, .46)); glz = mixc(t, ramp(t, noise(t, pos, 520., 2, .5), [(.63, 0.), (.68, 1.)]), glz, (.13, .085, .055)); clay = mixc(t, noise(t, pos, 260., 4, .7), (.20, .125, .080), (.31, .205, .135))
    t.links.new(mixc(t, gl_, clay, glz), p.inputs['Base Color']); t.links.new(ramp(t, gl_, [(0, .85), (1, .20)]), p.inputs['Roughness']); bp = nd(t, 'ShaderNodeBump'); bp.inputs['Distance'].default_value = .0006; t.links.new(noise(t, pos, 160., 4, .6), bp.inputs['Height']); t.links.new(bp.outputs[0], p.inputs['Normal']); M[name] = m
def nd_out3(t, v): q = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(v, q.inputs[0]); return q.outputs[2]
ware('mug', .034, .037); ware('saucer', -.004, -.002)
m, t, p = new('coffee'); pos = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; t.links.new(ramp(t, noise(t, pos, 70., 5, .65), [(.40, (.045, .019, .008)), (.62, (.17, .080, .030))]), p.inputs['Base Color']); p.inputs['Roughness'].default_value = .12; M['coffee'] = m
for x, y, a in ((TX - .21, TY - .12, 2.75), (TX + .25, TY + .02, .25)):
    q = tp(x, y, .743); lathe('saucer', [(0, .004), (.034, .004), (.036, .0), (.041, .0), (.050, .006), (.074, .0135), (.0795, .0165), (.0795, .0185), (.073, .0165), (.048, .0095), (0, .0085)], q, 56); q = q + Vector((0, 0, .0085)); k_ = lambda pr: [(r * K, z * K) for r, z in pr]
    lathe('mug', k_([(0, .003), (.028, .003), (.030, .0), (.033, .0), (.0375, .006), (.0415, .016), (.0430, .034), (.0428, .074), (.0418, .0862), (.0406, .0880), (.0392, .0868), (.0392, .074), (.039, .02), (0, .014)]), q, 56); lathe('coffee', k_([(0, .0745), (.0393, .0745)]), q, 40); u = Vector((math.cos(a), math.sin(a), 0)); pr = None
    for i in range(17): th = -1.45 + i * 2.9 / 16; k = q + (u * (.0395 + .0275 * math.cos(th) ** .8) + Vector((0, 0, .046 + .0275 * math.sin(th)))) * K; pr and b.log('mug', pr, k, .0058, 12, 'mug', 0.); pr = k
    w_ = Vector((math.cos(a + 1.9), math.sin(a + 1.9), 0)); n_ = Vector((-w_.y, w_.x, 0)); c_ = tp(x, y, .762) + n_ * -.058; b.log('steel_', c_ - w_ * .068, c_ + w_ * .040, .0021, 10, 'steel_', 0.); V_ = [c_ + w_ * (.055 + .017 * math.cos(h_)) + n_ * (.0115 * math.sin(h_)) for h_ in np.arange(16) * .3927]; b.add('steel_', V_, [tuple(range(16))], [[(0, 0)] * 16], True)
def chair(x, y, a):
    """a: the way it faces. Wide teak boards on a square black steel frame"""
    f = Vector((math.cos(a), math.sin(a), 0)); s = Vector((-f.y, f.x, 0)); c = tp(x, y); P_ = lambda p: c + f * p[0] + s * p[1] + Vector((0, 0, p[2]))
    def bar(p0, p1, w=.024, h=.024): p0, p1 = P_(p0), P_(p1); d = p1 - p0; k = d.normalized(); up = s; X_ = Matrix((k, up, k.cross(up))).transposed(); b.box('black', (p0 + p1) / 2, (d.length + .012, w, h), X_.to_euler())
    for sg in (-.232, .232): bar((.235, sg, 0), (.225, sg, .432)); bar((-.285, sg, 0), (-.225, sg, .432)); bar((-.225, sg, .432), (-.325, sg, .865)); bar((.232, sg, .432), (-.23, sg, .432))
    for g_ in (.222, -.222): b.box('black', P_((g_, 0, .432)), (.024, .464, .024), Euler((0, 0, a)))
    for i in range(5): b.box('teak', P_((.196 - i * .099, 0, .456)), (.091, .490, .022), Euler((0, rnd.uniform(-.004, .004), a)))
    for gx, gz in ((.235, 0), (-.285, 0)):
        for sg in (-.232, .232): b.box('rubber', P_((gx, sg, .006)), (.032, .032, .014), Euler((0, 0, a)))
    for sg in (-.232, .232): bar((.230, sg, .20), (-.257, sg, .20), .014, .014)
    bar((-.02, -.232, .20), (-.02, .232, .20), .014, .014)
    up = Vector((0, 0, 1))
    for i in range(5):
        for sg in (-.232, .232): b.log('steel_', P_((.196 - i * .099, sg, .466)), P_((.196 - i * .099, sg, .4682)), .0048, 10, 'steel_', 0.)
    for i in range(3):
        for sg in (-.232, .232): z = .565 + i * .118; k_ = P_((-.236 - (z - .432) * .231, sg, z)); b.log('steel_', k_ + f * .009, k_ + f * .0118, .0048, 10, 'steel_', 0.)
    for i in range(3): z = .565 + i * .118; b.box('teak', P_((-.236 - (z - .432) * .231, 0, z)), (.020, .490, .108), Euler((0, -.227, a), 'XYZ'))
chair(TX - .56, TY + .10, -.18); chair(TX + 1.0, TY - .18, math.pi - .18)               # one pushed in, one pulled out
# a low warm light from the rooms behind us
l = bpy.data.lights.new('lampRoom', 'AREA'); l.energy = 210; l.size = 5; l.size_y = 1.8; l.shape = 'RECTANGLE'; l.color = (1, .70, .42); o = bpy.data.objects.new('lampRoom', l); o.visible_glossy = False  # or the railing glass mirrors it over the river
o.location = tp(-1.5, -1.5, 2.2); o.rotation_euler = (math.radians(68), 0, 0); C.objects.link(o)
for o in b.make('terrace'):
    w_ = dict(teak=.0055, rail=.004, slate=.0028, charcoal=.007, kerb=.010, black=.0025).get(o.name.split('_')[1].split('.')[0])
    if w_: m = o.modifiers.new('bevel', 'BEVEL'); m.width = w_; m.segments = 2; m.limit_method = 'ANGLE'; m.angle_limit = .9

# ---------- geraniums, lavender, ivy ----------
def petal_mat(n, cols): return leaf_mat(n, cols, .55, .35)
GW, GP = petal_mat('sway_white', [(.60, .575, .54), (.66, .635, .59), (.64, .53, .52)]), petal_mat('sway_pink', [(.70, .24, .33), (.76, .36, .42), (.62, .17, .27)]); GL = leaf_mat('sway_geranium', [(.06, .125, .03), (.095, .165, .045), (.075, .14, .04)], .5, .35); IV = leaf_mat('sway_ivy', [(.040, .085, .025), (.09, .14, .05), (.055, .10, .03)], .4, .3); LV = leaf_mat('sway_lavender', [(.17, .12, .34), (.23, .17, .42), (.14, .10, .28)], .8, .25); LS = leaf_mat('sway_stem', [(.13, .16, .10), (.17, .20, .13)], .8, .2)
def paint(mat, kind):
    t = mat.node_tree; co = nd(t, 'ShaderNodeTexCoord').outputs['Object']; q = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(co, q.inputs[0]); x, y = q.outputs[0], q.outputs[1]; r_ = nd(t, 'ShaderNodeVectorMath', operation='LENGTH'); t.links.new(co, r_.inputs[0]); r_ = r_.outputs['Value']; src = [l.from_socket for l in t.links if l.to_node.type == 'BSDF_PRINCIPLED' and l.to_socket.name == 'Base Color'][0]
    if kind == 'petal': c = mixc(t, 1., src, ramp(t, mth(t, 'MULTIPLY', r_, 10.), [(.30, .42), (.52, 1.10)]), 'MULTIPLY')
    else:
        ang = mth(t, 'ARCTAN2', y, x); v = mth(t, 'ABSOLUTE', mth(t, 'SINE', mth(t, 'MULTIPLY', ang, 3.5 if kind == 'zone' else 2.5))); k = 10. if kind == 'zone' else 14.; rr = mth(t, 'MULTIPLY', r_, k)
        c = mixc(t, mth(t, 'MULTIPLY', mth(t, 'LESS_THAN', v, mth(t, 'SUBTRACT', .17, mth(t, 'MULTIPLY', rr, .22))), .55), src, (.20, .27, .11)); c = mixc(t, 1., c, ramp(t, rr, [(0, 1.15), (.17, 1.05), (.235, .52), (.29, .98), (.40, 1.2)]) if kind == 'zone' else ramp(t, rr, [(0, .8), (.3, 1.15)]), 'MULTIPLY')
    for l in [l for l in t.links if l.from_socket == src and l.to_node.type in ('BSDF_PRINCIPLED', 'BSDF_TRANSLUCENT')]: t.links.new(c, l.to_socket)
paint(GW, 'petal'); paint(GP, 'petal'); paint(GL, 'zone'); paint(IV, 'ivy')
def umbel(nm, mat, seed):                                                            # a geranium head: a ball of small five-petalled flowers
    r = np.random.default_rng(seed); V, F = [], []
    for k in range(44):
        z_ = 1 - 1.35 * (k + .5) / 44; q_ = k * 2.4 + r.normal(0, .2); d_ = unit3(np.array([math.sqrt(max(0, 1 - z_ * z_)) * math.cos(q_), math.sqrt(max(0, 1 - z_ * z_)) * math.sin(q_), z_]) + r.normal(0, .16, 3)); c = d_ * r.uniform(.038, .050); a = unit3(np.cross(d_, [.2, .1, .9])); w = np.cross(d_, a); ph = r.uniform(0, 6.3)
        c = d_ * r.uniform(.034, .052); s_ = .0150 * r.uniform(.8, 1.15); cup = r.uniform(.15, .55)
        for q in range(5):
            th = ph + q * 1.2566; u = a * math.cos(th) + w * math.sin(th); v = np.cross(d_, u); i = len(V); V += [c, c + s_ * (u * .45 - v * .30 + d_ * cup * .3), c + s_ * (u * .92 - v * .40 + d_ * cup * .35), c + s_ * (u * 1.10 + d_ * cup * .2), c + s_ * (u * .92 + v * .40 + d_ * cup * .35), c + s_ * (u * .45 + v * .30 + d_ * cup * .3)]; F += [(i, i + 1, i + 2, i + 3), (i, i + 3, i + 4, i + 5)]
    return raw(nm, V, F, mat, False)
def leafpad(nm, mat, seed, R_=.040, lobes=7):
    """round scalloped leaf with folds along its veins; five lobes make ivy"""
    r = np.random.default_rng(seed); n = lobes * 6; V = [(0, 0, 0)]; F = []; ivy_ = lobes == 5; tilt_ = r.uniform(-.25, .25, 2)
    for ring_ in (.36, .70, 1.):
        for q in np.arange(n) / n * 6.283:
            lob = abs(math.cos(lobes * q / 2)); e_ = (1 + (.42 * (lob ** 2.2) - .22) * ring_ ** 1.5 * (.72 + .28 * math.cos(q))) if ivy_ else 1 + (.13 * lob ** .7 - .05) * ring_ ** 2 - .55 * ring_ * max(0., math.cos(q - math.pi)) ** 24
            x_, y_ = R_ * ring_ * e_ * math.cos(q), R_ * ring_ * e_ * math.sin(q); V.append((x_, y_, R_ * (.30 * ring_ ** 1.6 * (.4 if ivy_ else 1.) - .10 * lob * ring_ + .05 * math.sin(3 * q + seed) * ring_) + tilt_[0] * x_ + tilt_[1] * y_))
    F += [(0, i + 1, (i + 1) % n + 1) for i in range(n)]
    for k in range(2): F += [(1 + k * n + i, 1 + (k + 1) * n + i, 1 + (k + 1) * n + (i + 1) % n, 1 + k * n + (i + 1) % n) for i in range(n)]
    return raw(nm, V, F, mat)
def spike(nm, seed):
    r = np.random.default_rng(seed); V, F = [], []
    for k in range(46): z = .0 + .062 * k / 46; q = k * 2.4; d_ = np.array([math.cos(q), math.sin(q), .35]); w = np.array([-math.sin(q), math.cos(q), 0]); c = np.array([0, 0, z]); s = .0085 * (1 - .4 * k / 46); i = len(V); V += [c, c + d_ * s - w * s * .45, c + d_ * s * 1.7, c + d_ * s + w * s * .45]; F.append((i, i + 1, i + 2, i + 3))
    return raw(nm, V, F, LV, False)
def blade(nm, mat, h, w, bend): return raw(nm, [(-w, 0, 0), (w, 0, 0), (w * .8, bend * .35, h * .55), (-w * .8, bend * .35, h * .55), (0, bend, h)], [(0, 1, 2, 3), (3, 2, 4)], mat)
UW, UP_, LF, IL, SPK, ST_ = [umbel(f'uw{i}', GW, i) for i in range(3)], [umbel(f'up{i}', GP, 9 + i) for i in range(3)], [leafpad(f'gl{i}', GL, i) for i in range(3)], [leafpad(f'iv{i}', IV, i, .025, 5) for i in range(3)], [spike(f'sp{i}', i) for i in range(3)], [blade(f'st{i}', LS, .26 + .05 * i, .0016, .02 + .02 * i) for i in range(3)]
if WINTER:                                                                          # clipped box, and small firs between them
    LV = None; BX = leaf_mat('sway_box', [(.035, .070, .022), (.05, .09, .028), (.03, .06, .024)], .5, .25); BXL = [leafpad(f'bx{i}', BX, i, .012, 3) for i in range(3)]
heads, leaves, lav, lstem, ivy = {0: [], 1: []}, [], [], [], []; r = np.random.default_rng(5); z0 = DECK + .67
box_, needles = [], []
for pi_, (x, y, w) in enumerate(PL):
    if WINTER:
        for k, u in enumerate(np.linspace(-w / 2 + .21, w / 2 - .21, 5)):
            c = np.array([x + u, y, z0])
            if k % 2 == 0:
                d_ = unit3(r.normal(0, 1, (1500, 3))); d_[:, 2] = np.abs(d_[:, 2]) * 1.0 - .25; box_.append(c + [0, 0, .13] + d_ * r.uniform(.150, .195, (1500, 1)))
            else:
                h = r.random(1700) ** 1.5; a = r.uniform(0, 6.283, 1700); q = .165 * (1 - h) ** .85 * r.uniform(.45, 1., 1700) * (1 + .22 * np.sin(h * 60)); needles.append(c + np.stack([np.cos(a) * q, np.sin(a) * q, .03 + h * .50], 1))
    for k, u in enumerate(np.linspace(-w / 2 + .16, w / 2 - .16, 7) if not WINTER else ()):                 # seven plants: geraniums with lavender between them
        cx, cy = x + u + r.uniform(-.03, .03), y + r.uniform(-.05, .05)
        if (k + pi_) % 7 in (2, 5):
            for _ in range(150): a, rr = r.uniform(0, 6.3), .15 * r.random() ** .6; h = r.uniform(.26, .46); tx, ty = cx + math.cos(a) * rr * 1.45, cy + math.sin(a) * rr * 1.2; lstem.append((cx + math.cos(a) * rr, cy + math.sin(a) * rr, z0)); lav.append((tx, ty, z0 + h))
            continue
        for _ in range(190): a, rr = r.uniform(0, 6.3), .20 * r.random() ** .5; leaves.append((cx + math.cos(a) * rr, cy + math.sin(a) * rr * .95, z0 + .03 + .20 * math.sqrt(max(0, 1 - (rr / .21) ** 2)) * r.uniform(.45, 1.)))
        for _ in range(11): a, rr = r.uniform(0, 6.3), .19 * r.random() ** .5; heads[(k + 2 * pi_) % 3 == 0].append((cx + math.cos(a) * rr, cy + math.sin(a) * rr - .02, z0 + .23 + .15 * math.sqrt(max(0, 1 - (rr / .2) ** 2)) * r.uniform(.55, 1.2)))
    for _ in range(20):                                                               # ivy hanging over the front edge
        cx, L_ = x + r.uniform(-w / 2 + .05, w / 2 - .05), r.uniform(.12, .46); sw = r.uniform(-.12, .12)
        for q in np.arange(0, L_ + .1, .015): ivy.append((cx + sw * q + r.normal(0, .014), y - .245 - min(q, .05) - r.uniform(0, .03), z0 + .035 - max(0, q - .05)))
rr_ = np.random.default_rng(8)
if not WINTER:                                                                      # a few petals and leaves have dropped on the slate
    pt_ = np.stack([rr_.uniform(-5., -.6, 60), 9.62 - np.abs(rr_.normal(0, .55, 60)), np.full(60, DECK + .006)], 1); one = raw('petal1', [(-.007, -.006, 0), (.008, -.005, .002), (.007, .008, .003), (-.006, .007, .001)], [(0, 1, 2, 3)], GP); two = raw('petal2', [(-.007, -.006, 0), (.008, -.005, .002), (.007, .008, .003), (-.006, .007, .001)], [(0, 1, 2, 3)], GW); scatter('fl_drop', pt_, rr_.uniform(.8, 1.5, 60), [one, two, leafpad('leaf1', GL, 3, .013)], tilt=.12)
if not WINTER:                                                                      # scanned leafy stems fill the planters under the flowers
    fh_ = lib('flower_heliophila', ('flower_heliophila_medium_LOD1', 'flower_heliophila_small_LOD1')); fp_ = [(x + rr_.uniform(-w / 2 + .1, w / 2 - .1), y - rr_.uniform(.10, .22), z0 - .02) for x, y, w in PL for _ in range(9)]; scatter('fl_filler', np.array(fp_), rr_.uniform(.55, .85, len(fp_)), fh_, tilt=.15)
    BS = [o for o in lib('potted_plant_01', ('potted_plant_01_leaves', 'potted_plant_01_stem'))]
    for o in BS: o.data.transform(Matrix.Translation((0, 0, -.44)))
    bp_, br_, bs_ = [], [], []
    for x, y, w in PL:
        for u in np.linspace(-w / 2 + .13, w / 2 - .13, 11): bp_.append((x + u + rr_.uniform(-.03, .03), y + rr_.uniform(-.11, .11), z0 - .03)); br_.append(rr_.uniform(0, 6.28)); bs_.append(rr_.uniform(.42, .60))
    for o in BS: scatter('bush_' + o.name[-4:], np.array(bp_), np.array(bs_), [o], rot=np.array(br_), tilt=0.)
if WINTER:
    FN = leaf_mat('sway_needle', [(.025, .058, .034), (.04, .078, .045), (.03, .066, .036)], .6, .15); NB = [raw(f'nb{i}', *(lambda V: (V, [(j * 3, j * 3 + 1, j * 3 + 2) for j in range(9)]))([p for j in range(9) for p in ((0, 0, 0), (.030 * math.cos(j * .7 + i), .030 * math.sin(j * .7 + i), .010 + .006 * (j % 3)), (.030 * math.cos(j * .7 + i + .12), .030 * math.sin(j * .7 + i + .12), .012 + .006 * (j % 3)))]), FN, False) for i in range(3)]
    scatter('fl_box', np.concatenate(box_), rr_.uniform(.7, 1.3, sum(map(len, box_))), BXL, tilt=.9); scatter('fl_fir', np.concatenate(needles), rr_.uniform(.8, 1.3, sum(map(len, needles))), NB, tilt=.3); heads = None
if heads: scatter('fl_white', np.array(heads[0]), rr_.uniform(.7, 1.1, len(heads[0])), UW, tilt=.3); scatter('fl_pink', np.array(heads[1]), rr_.uniform(.75, 1.15, len(heads[1])), UP_, tilt=.3); scatter('fl_leaves', np.array(leaves), rr_.uniform(.7, 1.35, len(leaves)), LF, tilt=.55)
scatter('fl_ivy', np.array(ivy), rr_.uniform(.7, 1.3, len(ivy)), IL, tilt=1.1)
if heads: scatter('fl_lav', np.array(lav), rr_.uniform(.8, 1.2, len(lav)), SPK, tilt=.16); scatter('fl_stem', np.array(lstem), rr_.uniform(.85, 1.2, len(lstem)), ST_, tilt=.22)
