# ---------- stone, marble, water-worn steps ----------
def emit(t, p, col, power, sw='LAMP'):
    p.inputs['Emission Color'].default_value = (*col, 1) if isinstance(col, tuple) else (1, 1, 1, 1)
    if not isinstance(col, tuple): t.links.new(col, p.inputs['Emission Color'])
    t.links.new(mth(t, 'MULTIPLY', value(t, sw), power), p.inputs['Emission Strength'])
def crevice(t, dist=.05):
    """1 in the corners and hollows where brooms and rain never reach"""
    a = nd(t, 'ShaderNodeAmbientOcclusion'); a.samples = 6; a.inputs['Distance'].default_value = dist; return smooth(t, a.outputs[1], .78, .30)
def ghatstone(name, tint, scale=.55, sat=.42, streak=.7, tide=1., carve=0., steps=0., polish=0., bump=1.):
    """buff sandstone under bare feet and monsoons: pale where it is trodden, black streaks down the risers, a dark tide line above the water"""
    m, t, p = new(name); g = nd(t, 'ShaderNodeNewGeometry'); pos = g.outputs['Position']; x = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Normal'], x.inputs[0]); nz = x.outputs[2]; z = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(pos, z.inputs[0]); z = z.outputs[2]
    h = nd(t, 'ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = sat; t.links.new(tex(t, 'sandstone_cracks', 'Diffuse', pos, scale, True), h.inputs['Color']); c = h.outputs[0]
    h2 = nd(t, 'ShaderNodeHueSaturation'); h2.inputs['Saturation'].default_value = .5; t.links.new(tex(t, 'concrete_floor_worn_001', 'Diffuse', pos, .45, True), h2.inputs['Color']); c = mixc(t, 1., mixc(t, .40, c, h2.outputs[0]), tint, 'MULTIPLY')
    r_ = at_(t, 'rnd'); c = mixc(t, 1., c, ramp(t, r_, [(0, (.78, .76, .72)), (.3, (1.06, 1.0, .92)), (.6, (.90, .90, .90)), (.8, (1.16, 1.08, .96)), (1, (.84, .78, .70))]), 'MULTIPLY')  # every block from another bed of the quarry
    n1, n2, n3 = noise(t, pos, 6.5, 10, .72), noise(t, pos, 1.3, 8, .66), noise(t, pos, 34., 6, .7)
    c = mixc(t, 1., c, ramp(t, n1, [(.28, .70), (.5, 1.), (.72, 1.18)]), 'MULTIPLY'); c = mixc(t, 1., c, ramp(t, n3, [(.3, .86), (.7, 1.10)]), 'MULTIPLY'); c = mixc(t, 1., c, ramp(t, n2, [(.3, .78), (.7, 1.14)]), 'MULTIPLY')
    c = mixc(t, mth(t, 'MULTIPLY', smooth(t, noise(t, pos, 2.7, 9, .7), .55, .68), .45), c, mixc(t, 1., c, (.62, .50, .36), 'MULTIPLY'))                              # damp, iron-brown blotches
    run = noise(t, stretch(t, pos, (5., 5., .5)), 1., 8, .66); side = smooth(t, nz, .8, .25); c = mixc(t, mth(t, 'MULTIPLY', mth(t, 'MULTIPLY', smooth(t, mth(t, 'ADD', run, mth(t, 'MULTIPLY', n2, .55)), .76, .98), side), streak), c, (.060, .050, .038))
    if steps:                                                                  # cracks, oil and water stains, soot in the pits, grey lichen
        wp_ = nd(t, 'ShaderNodeVectorMath', operation='ADD'); t.links.new(pos, wp_.inputs[0]); dn = nd(t, 'ShaderNodeVectorMath', operation='SCALE'); dn.inputs['Scale'].default_value = .30; nn = nd(t, 'ShaderNodeTexNoise'); nn.inputs['Scale'].default_value = 3.1; nn.inputs['Detail'].default_value = 6.; t.links.new(pos, nn.inputs['Vector']); t.links.new(nn.outputs['Color'], dn.inputs[0]); t.links.new(dn.outputs[0], wp_.inputs[1])
        vo = nd(t, 'ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); vo.inputs['Scale'].default_value = .85; t.links.new(wp_.outputs[0], vo.inputs['Vector']); crack = mth(t, 'MULTIPLY', smooth(t, vo.outputs[0], .009, .002), smooth(t, noise(t, pos, .9, 4, .6), .50, .58))
        c = mixc(t, mth(t, 'MULTIPLY', smooth(t, noise(t, pos, 1.9, 10, .74), .535, .60), .55 * steps), c, mixc(t, 1., c, (.50, .44, .36), 'MULTIPLY')); c = mixc(t, mth(t, 'MULTIPLY', smooth(t, noise(t, pos, 15., 8, .74), .58, .68), .60 * steps), c, (.085, .070, .050)); c = mixc(t, mth(t, 'MULTIPLY', smooth(t, noise(t, pos, 8.3, 9, .70), .60, .70), .40 * steps), c, (.50, .47, .39)); c = mixc(t, mth(t, 'MULTIPLY', crack, .85 * steps), c, (.045, .035, .025))
    if carve: c = mixc(t, mth(t, 'MULTIPLY', crevice(t, carve), .72), c, mixc(t, 1., c, (.30, .23, .16), 'MULTIPLY'))
    if tide:
        k = mth(t, 'ADD', z, mth(t, 'MULTIPLY', mth(t, 'SUBTRACT', run, .5), -1.0)); k = mth(t, 'ADD', k, mth(t, 'MULTIPLY', mth(t, 'SUBTRACT', n1, .5), -.35))
        c = mixc(t, mth(t, 'MULTIPLY', smooth(t, k, .95, .20), .62 * tide), c, mixc(t, 1., c, (.42, .37, .30), 'MULTIPLY')); c = mixc(t, mth(t, 'MULTIPLY', smooth(t, k, .36, .05), .88 * tide), c, mixc(t, n1, (.020, .022, .012), (.052, .056, .026)))
    t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .80 - polish; p.inputs['Specular IOR Level'].default_value = .28
    b_ = nd(t, 'ShaderNodeBump'); b_.inputs['Strength'].default_value = bump; b_.inputs['Distance'].default_value = .010; t.links.new(mth(t, 'ADD', mth(t, 'ADD', n1, mth(t, 'MULTIPLY', n3, .30)), mth(t, 'MULTIPLY', tex(t, 'sandstone_cracks', 'Displacement', pos, scale, True), .7)), b_.inputs['Height']); t.links.new(b_.outputs[0], p.inputs['Normal']); M[name] = m; return m
ghatstone('step', (.90, .80, .56), .6, .34, .85, steps=1.); ghatstone('wallblock', (.98, .84, .57), .6, .38, 1., steps=.6); ghatstone('cap', (1.02, .90, .64), .7, .32, .9, carve=.05, steps=.7)
ghatstone('carved', (1.12, .99, .72), .8, .32, .6, 0., .05, bump=.5, steps=.35); ghatstone('pillar', (1.14, 1.02, .76), .9, .30, .6, 0., .05, bump=.5, steps=.35); ghatstone('landing', (.92, .81, .58), .5, .34, .3, 0., polish=.08, steps=1.)
# white marble and lime wash of the palace, yellowed where the rain runs off its ledges
def marble(name, tint, dirt=1.):
    m, t, p = new(name); g = nd(t, 'ShaderNodeNewGeometry'); pos = g.outputs['Position']; x = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Normal'], x.inputs[0]); z = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(pos, z.inputs[0]); n1 = noise(t, pos, .35, 8, .65); run = noise(t, stretch(t, pos, (1.5, 1.5, .13)), 1., 8, .68)
    c = mixc(t, 1., tint, ramp(t, n1, [(.3, (.84, .82, .78)), (.7, (1.05, 1.04, 1.02))]), 'MULTIPLY'); r_ = at_(t, 'rnd'); c = mixc(t, 1., c, ramp(t, r_, [(0, .93), (1, 1.04)]), 'MULTIPLY')
    c = mixc(t, mth(t, 'MULTIPLY', mth(t, 'MULTIPLY', smooth(t, run, .52, .72), smooth(t, x.outputs[2], .8, .2)), .42 * dirt), c, (.30, .27, .22)); c = mixc(t, mth(t, 'MULTIPLY', crevice(t, .6), .30), c, (.34, .30, .25)); low = mth(t, 'ADD', z.outputs[2], mth(t, 'MULTIPLY', mth(t, 'SUBTRACT', run, .5), -2.2)); c = mixc(t, mth(t, 'MULTIPLY', smooth(t, low, 1.5, .1), .72), c, (.095, .088, .066))
    t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .62; p.inputs['Specular IOR Level'].default_value = .3; M[name] = m
marble('marble', (.80, .775, .72)); marble('marble2', (.74, .70, .62), 1.3); marble('dome', (.82, .80, .76), 1.5); marble('ochrewall', (.66, .50, .30), 1.4)
M['palacegold'] = flat('palacegold', (.72, .46, .12), .35, .15); M['shade'] = flat('shade', (.030, .026, .022), .9)
# lit rooms of the palace: always a warm lamp, never a tube
m = M['room'].copy(); m.name = 'palaceroom'; t = m.node_tree; wid = t.nodes['WINID']; t.links.remove(wid.inputs[1].links[0]); wid.inputs[1].default_value = .42; M['palaceroom'] = m
m, t, p = new('lampglass'); p.inputs['Base Color'].default_value = (.62, .50, .32, 1); p.inputs['Roughness'].default_value = .3; emit(t, p, (1., .56, .20), 14.); M['lampglass'] = m
M['brassold'] = flat('brassold', (.36, .22, .07), .38, .15)
# boat timber: painted once, sun-bleached, bare along the edges
m, t, p = new('hull'); uv = nd(t, 'ShaderNodeTexCoord').outputs['UV']; pos = nd(t, 'ShaderNodeTexCoord').outputs['Object']; w_ = tex(t, 'weathered_peeling_timber', 'Diffuse', uv, .8); h = nd(t, 'ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = .55; t.links.new(w_, h.inputs['Color']); c = mixc(t, 1., h.outputs[0], (1.55, 1.32, 1.02), 'MULTIPLY'); c = mixc(t, 1., c, ramp(t, at_(t, 'rnd'), [(0, .78), (1, 1.16)]), 'MULTIPLY')
z = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(pos, z.inputs[0]); n1 = noise(t, pos, 5., 8, .7); c = mixc(t, smooth(t, mth(t, 'ADD', z.outputs[2], mth(t, 'MULTIPLY', n1, .12)), .22, .12), c, (.055, .050, .036)); c = mixc(t, mth(t, 'MULTIPLY', smooth(t, n1, .54, .66), .5), c, (.16, .115, .075)); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .75; b_ = nd(t, 'ShaderNodeBump'); b_.inputs['Distance'].default_value = .006; t.links.new(n1, b_.inputs['Height']); t.links.new(b_.outputs[0], p.inputs['Normal']); M['hull'] = m
M['boatin'] = surf('boatin', 'old_planks_02', .8, (.78, .60, .42), .7, var=.25, spec=.2); M['hullblue'] = surf('hullblue', 'weathered_peeling_timber', .9, (.34, .66, .86), .7, var=.12); M['rope'] = flat('rope', (.30, .235, .14), .95)
