# ---------- our balcony, in its own frame ----------
mark = set(C.objects); UW, UR_, V1 = .74, -.80, 9.6; r = np.random.default_rng(31); rnd.seed(77)
# floor: lead-grey stone slabs that hold the rain
X, Y = np.meshgrid(np.arange(UR_ - .16, UW + .02, .014), np.arange(1.2, V1 + .2, .014), indexing='ij'); js = np.minimum(np.abs((Y - .3) % 1.15 - .575) * -1 + .575, 9); slab = np.floor((Y - .3) / 1.15); Z = .010 * fbm(X / .8, Y / .8, 2, 4) + .0035 * vn(slab * 3.1, X * 0, 5) - .012 * np.exp(-js / .008) - .010 * np.exp(-((X + .28) / .28) ** 2) + .010; wall_ = np.clip(1 - (UW - X) / .25, 0, 1); m, t, p = new('floor'); pos = nd(t, 'ShaderNodeTexCoord').outputs['Object']; n1, n2, n3 = noise(t, pos, 2.1, 9, .7), noise(t, pos, 13., 9, .74), noise(t, pos, 90., 5, .74); c = mixc(t, n1, (.090, .088, .083), (.185, .178, .165)); c = mixc(t, 1., c, ramp(t, n2, [(.28, .68), (.72, 1.25)]), 'MULTIPLY'); c = mixc(t, 1., c, ramp(t, n3, [(.3, .82), (.7, 1.18)]), 'MULTIPLY'); c = mixc(t, mth(t, 'MULTIPLY', at('edge'), .8), c, (.032, .034, .024)); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .8; bumpof(t, p, n2, .004)
grid('terrace_floor', X, Y, Z - .008, m, dict(pool=np.clip(.62 - (Z - .002) / .030, .05, 1), edge=np.clip(np.exp(-js / .010) + wall_ ** 2 * .8, 0, 1)))
b = Lane(); [rough_box(b, 'cope', -1.50, UR_ - .13, v0, v0 + 1.488, .44 + (k % 3) * .002, .68 + (k % 3) * .003, .026, .012, .035) for k, v0 in enumerate(np.arange(.55, V1 + 9., 1.5))]; rough_box(b, 'cope', -1.40, UR_ - .20, .55, V1 + 9., -.5, .44, .02, .008, .12); [b.box('mould', (-1.48, v, .34), (.20, .13, .20)) for v in np.arange(.8, V1 + 8, .30)]; b.make('parapet')
# the railing: bars, and between them scrolls drawn with a compass
b = Lane(); H_ = .98; r0 = .0085
def scroll(v, z, s, flip, turns=1.35, R0=.066, n=26): a = np.linspace(0, turns * 2 * math.pi, n); rr = R0 * (1 - .78 * a / a[-1]); return [(UR_, v + flip * (rr_ * math.sin(a_)) * s, z + s * (R0 - rr_ * math.cos(a_))) for a_, rr_ in zip(a, rr)]
for z, w, h in ((H_, .052, .026), (H_ - .125, .024, .016), (.20, .024, .016), (.075, .034, .020)): b.box('iron', (UR_, V1 / 2 + .2, z), (w, V1 - .4, h), None, .0)
lathe  # a rounded hand rail on top
tube(b, 'iron', [(UR_, v, H_ + .014) for v in np.linspace(.4, V1, 60)], .024, 10)
pitch = .36; k_ = 0
for v in np.arange(.52, V1 - .05, pitch):
    b.box('iron', (UR_, v, H_ / 2), (.020, .020, H_)); near = v < 6.5
    for z in (.48, .72): lathe(b, 'iron', (UR_, v, z), [(.010, -.03), (.022, -.012), (.022, .012), (.010, .03)], 8)
    vm = v + pitch / 2; b.box('iron', (UR_, vm, .5 * (.20 + H_ - .125)), (.014, .014, H_ - .325))
    for s_ in (-1, 1):
        for z, fl in ((.215, 1), (H_ - .14, -1)):
            P = scroll(vm + s_ * .012, 0, 1., s_); P = [(x, y, z + fl * zz) for x, y, zz in P]; tube(b, 'iron', P, r0, 6 if near else 4)
            Q = [(UR_, vm + s_ * (.012 + .066 * math.sin(q * math.pi) + .030 * q), z + fl * (.13 + .17 * q)) for q in np.linspace(0, 1, 12)]; tube(b, 'iron', Q, r0, 6 if near else 4)
        tube(b, 'iron', [(UR_, vm + s_ * .088 + .046 * math.cos(a), .53 + .046 * math.sin(a)) for a in np.linspace(0, 6.28, 15)[:-1]], r0 * .9, 6, True)
    tube(b, 'iron', [(UR_, v + (pitch / 12) * (2 * q + 1) + .020 * math.cos(a), H_ - .062 + .044 * math.sin(a)) for q in (0,) for a in np.linspace(0, 6.28, 11)[:-1]], .006, 5, True); [tube(b, 'iron', [(UR_, v + pitch * (q + .5) / 6 + .022 * math.cos(a), H_ - .062 + .046 * math.sin(a)) for a in np.linspace(0, 6.28, 11)[:-1]], .006, 5, True) for q in range(1, 6)]
# the spiked fan that keeps the neighbours apart
c0 = (UW - .02, V1, .98)
for z in (.98, .10, .55): b.box('iron', ((UR_ + UW) / 2, V1, z), (UW - UR_, .03, .03))
for x in np.linspace(UR_ + .1, UW - .06, 13): b.box('iron', (x, V1, .5), (.016, .016, .98))
for rr in (.45, .85, 1.22): tube(b, 'iron', [(c0[0] - rr * math.cos(a), V1, c0[2] + rr * math.sin(a)) for a in np.linspace(0, math.pi / 2 + .1, 26)], .014, 6)
for a in np.linspace(.0, math.pi / 2, 13): p_, q_ = Vector((c0[0] - .25 * math.cos(a), V1, c0[2] + .25 * math.sin(a))), Vector((c0[0] - 1.44 * math.cos(a), V1, c0[2] + 1.44 * math.sin(a))); b.log('iron', p_, q_, .0095, 6, 'iron', 0); lathe(b, 'iron', q_, [(.0, -.03), (.022, 0), (.0, .10)], 6)
b.make('railing')
# the wall of our own house: pilasters, tall windows with folded shutters, a cornice above
b = Lane(); ops = [(1.9, 3.1, .12, 2.75), (4.5, 5.7, .12, 2.75), (7.1, 8.3, .12, 2.75), (10.4, 11.6, .12, 2.75), (13., 14.2, .12, 2.75)]; W = Wall(b, 'stone', (UW, 17.), (UW, 1.2), -2., 5.6, [(17. - 1.2 * 0 - b_ - 0., 17. - a_, c_, d_) for a_, b_, c_, d_ in ops], depth=.34)
for j, (a_, b_, c_, d_) in enumerate(ops):
    u0, u1 = 17. - b_, 17. - a_; frenchwin(b, W, u0, u1, c_, d_, .11 + .17 * j, j, 2); W.put('mould', (u0 + u1) / 2, .09, d_ + .22, (1.9, .18, .40)); W.put('mould', (u0 + u1) / 2, .14, d_ + .46, (2.1, .30, .09)); W.put('mould', (u0 + u1) / 2, .04, .06, (1.5, .14, .12))
    for s in (-1, 1):
        W.put('mould', (u0 if s < 0 else u1) + s * .09, .04, (c_ + d_) / 2, (.18, .08, d_ - c_ + .1)); uc = (u0 if s < 0 else u1) + s * .48; W.put('shutter', uc, .075, (c_ + d_) / 2, (.56, .030, d_ - c_)); [W.put('shutter', uc, .095, c_ + .10 + k * .052, (.47, .020, .036)) for k in range(int((d_ - c_ - .16) / .052))]
for v in (3.8, 6.4, 9.05, 12.3): W.put('mould', 17. - v, .07, 1.8, (.42, .14, 7.2)); W.put('mould', 17. - v, .10, .22, (.50, .20, .44))
for z_, o, h_ in ((3.55, .12, .16), (3.72, .26, .14), (3.86, .40, .12), (4.0, .52, .10)): W.put('mould', W.L / 2, o / 2, z_, (W.L, o + .05, h_))
[W.put('mould', u, .22, 3.66, (.13, .36, .17)) for u in np.arange(.2, W.L, .34)]; b.log('leadgrey', W.at(17. - 9.75, .12, -.1), W.at(17. - 9.75, .12, 5.), .055, 12, 'leadgrey', 0); b.make('ourwall')
# ---------- geraniums ----------
GL = leaf_mat('sway_gerleaf', [(.040, .105, .022), (.060, .140, .030), (.085, .170, .040), (.048, .118, .026)], .5, .35); LC = [leaf_cluster(f'gl{i}', GL, 400 + i, 8, .038, .98) for i in range(5)]; HEATH = leaf_mat('sway_heath', [(.055, .090, .045), (.10, .065, .085), (.17, .075, .11), (.060, .100, .050)], .7, .25); HC = [leaf_cluster(f'hl{i}', HEATH, 430 + i, 12, .020, .30) for i in range(4)]
m, t, p = new('sway_gerred'); rn = nd(t, 'ShaderNodeObjectInfo').outputs['Random']; c = mixc(t, rn, (.34, .004, .010), (.52, .010, .014)); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .55; tr = nd(t, 'ShaderNodeBsdfTranslucent'); t.links.new(c, tr.inputs['Color']); mx = nd(t, 'ShaderNodeMixShader'); mx.inputs[0].default_value = .30; out_ = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'); t.links.new(p.outputs[0], mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], out_.inputs[0]); RED = m; HEADS = []
for q in range(6):                                                              # a loose umbel of five-petalled flowers, each on its own stalk, flatter than a ball
    g = np.random.default_rng(500 + q); V, F = [], []
    for d_ in unit3(g.normal(0, 1, (30, 3)) * [1, 1, .55] + [0, 0, .42]):
        c_ = d_ * g.uniform(.022, .047) * [1.12, 1.12, .78]; d_ = unit3(d_ + g.normal(0, .28, 3)); a_ = unit3(np.cross(d_, g.normal(0, 1, 3))); e_ = np.cross(d_, a_); op = g.uniform(.72, 1.1)
        for k in range(5):
            w = k * 1.2566 + g.uniform(-.14, .14); u_ = a_ * math.cos(w) + e_ * math.sin(w); s_ = np.cross(d_, u_); l = g.uniform(.0125, .0165) * op; wd = l * g.uniform(.30, .42); i = len(V); tip = g.uniform(-.004, .003); V += [c_ + u_ * l * .08, c_ + u_ * l * .55 + s_ * wd + d_ * .0035, c_ + u_ * l * 1.02 + s_ * wd * .75 + d_ * tip, c_ + u_ * l * 1.02 - s_ * wd * .75 + d_ * tip, c_ + u_ * l * .55 - s_ * wd + d_ * .0035]; F.append((i, i + 1, i + 2, i + 3, i + 4))
    HEADS.append(raw(f'head{q}', V, F, RED, False))
LP, HP, WP = [], [], []; b = Lane()
def pot(u, v, z, s, hang=True, fl=7):
    prof = [(0, 0), (.095 * s, 0), (.100 * s, .01 * s), (.142 * s, .205 * s), (.160 * s, .210 * s), (.164 * s, .218 * s), (.168 * s, .265 * s), (.160 * s, .272 * s), (.148 * s, .270 * s), (.140 * s, .235 * s), (0, .235 * s)]; lathe(b, 'pot', (u, v, z), prof, 40); lathe(b, 'pot', (u, v, z - .020 * s), [(0, 0), (.125 * s, 0), (.155 * s, .032 * s), (.145 * s, .032 * s), (.12 * s, .012 * s)], 36)
    if hang:
        for h in (.17, .02): tube(b, 'iron', [(u + (.135 if h > .1 else .12) * s * math.cos(a), v + (.135 if h > .1 else .12) * s * math.sin(a), z + h * s) for a in np.linspace(0, 6.28, 25)[:-1]], .0055, 6, True)
        for dv in (-.05, .05): b.log('iron', (UR_ + .01, v + dv, z + .17 * s), (u - .1 * s, v + dv, z + .17 * s), .006, 5, 'iron', 0); b.log('iron', (UR_ + .01, v + dv, z + .01), (u - .08 * s, v + dv, z + .01), .006, 5, 'iron', 0)
    c_ = np.array([u, v, z + .335 * s]); g = np.random.default_rng(int(v * 100)); n = int(250 * s * s)
    if WINTER: d_ = unit3(g.normal(0, 1, (n * 3, 3))); d_[:, 2] = np.abs(d_[:, 2]); WP.append(c_ - [0, 0, .04] + d_ * g.uniform(.5, 1, (n * 3, 1)) ** .5 * np.array([.155, .155, .17]) * s); return
    d_ = unit3(g.normal(0, 1, (n, 3))); d_[:, 2] = np.where(d_[:, 2] < -.25, -d_[:, 2], d_[:, 2]); lump = 1 + .22 * np.sin(d_[:, 0] * 5 + v) * np.cos(d_[:, 1] * 6); LP.append(c_ + d_ * (g.uniform(.25, 1, (n, 1)) ** .4) * np.array([.195, .195, .135]) * s * lump[:, None])
    for k in range(fl): a = k * 2.4 + v; rr = g.uniform(.06, .24) * s; h = (g.uniform(.25, .40) - rr * .5) * s + .03; q = c_ + [rr * math.cos(a), rr * math.sin(a), h]; HP.append(q); P = [tuple(c_ + np.array([.3 * rr * math.cos(a), .3 * rr * math.sin(a), .02])), tuple((c_ + q) / 2 + [0, 0, .03]), tuple(q - [0, 0, .03])]; tube(b, 'stem', P, .0032, 5)
M['stem'] = flat('stem', (.075, .13, .035), .6)
pot(UR_ + .17, 2.85, .60, .98, True, 6); pot(UR_ + .17, 4.75, .66, .92, True, 6); pot(UR_ + .17, 5.65, .68, .84, True, 5); pot(.38, 8.3, .03, 1.15, False, 6); pot(-.42, 9.0, .03, 1.2, False, 5); pot(.28, 9.1, .03, .9, False, 4); b.make('pots')
if WINTER: P = np.concatenate(WP); scatter('heather', P, r.uniform(.8, 1.3, len(P)), HC, tilt=.8)
else:
    P = np.concatenate(LP); scatter('gerleaves', P, r.uniform(.75, 1.30, len(P)), LC, tilt=.9); P = np.array(HP); scatter('gerheads', P, r.uniform(.85, 1.25, len(P)), HEADS, tilt=.5); P = np.concatenate([np.array(q) + unit3(r.normal(0, 1, (26, 3))) * [.20, .20, .14] for q in [tuple(BM.inverted() @ Vector(q)) for q in TUBS]]) if TUBS else np.zeros((1, 3)); scatter('tubs', P, r.uniform(1.6, 2.4, len(P)), LC, tilt=1.)
b = Lane(); q = W.at(17. - 6.4, .22, 2.25); b.box('iron', W.at(17. - 6.4, .16, 2.42), (.05, .05, .30)); lathe(b, 'lampglass', q, [(0, 0), (.055, .02), (.075, .20), (.0, .22)], 8); lathe(b, 'iron', q + Vector((0, 0, .21)), [(.095, 0), (.03, .09), (0, .12)], 8); b.make('walllamp'); lamp('lamp_wall', W.at(17. - 6.4, .36, 2.22), 22, (1., .62, .32), .05)
bpy.context.view_layer.update()
for o in C.objects:
    if o not in mark: o.matrix_world = BM @ o.matrix_world
