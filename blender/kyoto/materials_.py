# ---------- materials of the tea garden ----------
exec(open(os.path.join(HERE, 'villa', 'materials_.py'), encoding='utf8').read().split("# garden paving")[0])                 # weathered plaster and carved stone
def green(t, c, pos, nz, amount, lo=.55):
    """moss on whatever faces the sky, thick in the hollows"""
    n1, n2 = noise(t, pos, 3.2, 8, .7), noise(t, pos, 42., 5, .7); k = mth(t, 'MULTIPLY', smooth(t, nz, lo, lo + .3), smooth(t, mth(t, 'ADD', n1, mth(t, 'MULTIPLY', n2, .25)), .74 - .28 * amount, .82 - .28 * amount)); return mixc(t, k, c, mixc(t, n2, (.018, .030, .007), (.070, .094, .020))), k
def rockmat(name, tint, moss=.6, scale=.9, wet=0.):
    """old garden granite: speckled grain, lichen in rings, dark where rain runs, moss on top"""
    m, t, p = new(name); g = nd(t, 'ShaderNodeNewGeometry'); pos = g.outputs['Position']; nz = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Normal'], nz.inputs[0]); nz = nz.outputs[2]
    h = nd(t, 'ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = .55; t.links.new(tex(t, 'lichen_rock', 'Diffuse', pos, scale, True), h.inputs['Color']); c = mixc(t, 1., h.outputs[0], tint, 'MULTIPLY'); n1, n3 = noise(t, pos, 5., 9, .7), noise(t, pos, 95., 4, .75)
    c = mixc(t, 1., c, ramp(t, n3, [(.32, .55), (.5, 1.), (.68, 1.5)]), 'MULTIPLY'); c = mixc(t, 1., c, ramp(t, n1, [(.28, .50), (.72, 1.25)]), 'MULTIPLY'); c = mixc(t, mth(t, 'MULTIPLY', smooth(t, noise(t, pos, 9., 7, .65), .60, .67), .5), c, (.30, .31, .26))
    run = noise(t, stretch(t, pos, (6., 6., .8)), 1., 7, .65); c = mixc(t, mth(t, 'MULTIPLY', mth(t, 'MULTIPLY', smooth(t, run, .50, .64), smooth(t, nz, .7, .2)), .65), c, (.028, .030, .022)); c, k = green(t, c, pos, nz, moss)
    t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .85 - wet; p.inputs['Specular IOR Level'].default_value = .3; b_ = nd(t, 'ShaderNodeBump'); b_.inputs['Distance'].default_value = .010; t.links.new(mth(t, 'ADD', mth(t, 'ADD', mth(t, 'MULTIPLY', tex(t, 'lichen_rock', 'Displacement', pos, scale, True), 1.2), n1), mth(t, 'ADD', mth(t, 'MULTIPLY', n3, .25), mth(t, 'MULTIPLY', k, 1.2))), b_.inputs['Height']); t.links.new(b_.outputs[0], p.inputs['Normal']); M[name] = m
rockmat('lantern', (.80, .80, .72), 1., 1.6); rockmat('granite', (.62, .62, .56), .9, 1.4); rockmat('paving_step', (.56, .56, .53), .32, .8, .2)
def mossify(objs, amount):
    for m in {q for o in objs for q in o.data.materials if q}:
        t = m.node_tree; g = nd(t, 'ShaderNodeNewGeometry'); nz = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Normal'], nz.inputs[0])
        for p in [n for n in t.nodes if n.type == 'BSDF_PRINCIPLED']:
            i = p.inputs['Base Color']; src = i.links[0].from_socket if i.links else None
            if src: t.links.new(green(t, src, g.outputs['Position'], nz.outputs[2], amount, .45)[0], i)
M['engawa'] = surf('engawa', 'old_planks_02', .55, (.62, .43, .29), .72, var=.20, spec=.45); M['sugi'] = surf('sugi', 'old_planks_02', .8, (.50, .335, .22), .72, var=.12, spec=.2); M['sugilight'] = surf('sugilight', 'old_planks_02', .8, (.66, .47, .31), .72, var=.14, spec=.2); M['bridgewood'] = surf('bridgewood', 'wood_planks_grey', .6, (.86, .76, .64), .55, var=.25, moss=.6)
for n in ('engawa',):                                                          # boards polished by a century of socks
    p = M[n].node_tree.nodes['Principled BSDF']; tt = M[n].node_tree; l = p.inputs['Roughness'].links[0]; s_ = l.from_socket; tt.links.remove(l); tt.links.new(mth(tt, 'MULTIPLY', s_, .62), p.inputs['Roughness'])
m, t, p = new('juraku'); g = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; t.links.new(mixc(t, 1., ramp(t, noise(t, g, .9, 6, .6), [(.3, (.30, .225, .125)), (.7, (.40, .31, .185))]), ramp(t, noise(t, g, 120., 4, .7), [(.35, .86), (.65, 1.12)]), 'MULTIPLY'), p.inputs['Base Color']); p.inputs['Roughness'].default_value = .95; M['juraku'] = m; M['soffit'] = surf('soffit', 'old_planks_02', .8, (1.05, .78, .54), .66, var=.12, spec=.2)
M['koshi'] = surf('koshi', 'old_planks_02', .9, (.30, .19, .12), .8, var=.10, spec=.25); M['lacquer'] = flat('lacquer', (.060, .014, .009), .18); M['castiron'] = flat('castiron', (.020, .020, .021), .52, .35); M['bronze'] = flat('bronze', (.060, .075, .058), .55, .5); M['heri'] = flat('heri', (.018, .030, .022), .9)
m, t, p = new('tatami'); uv = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(nd(t, 'ShaderNodeTexCoord').outputs['UV'], uv.inputs[0]); w_ = mth(t, 'SINE', mth(t, 'MULTIPLY', uv.outputs[0], 900.)); t.links.new(mixc(t, mth(t, 'ADD', .5, mth(t, 'MULTIPLY', w_, .22)), (.23, .22, .10), (.36, .33, .17)), p.inputs['Base Color']); p.inputs['Roughness'].default_value = .7; M['tatami'] = m
# paper screens: white by day, and lit from the room behind them, brightest where the lamp stands
def washi(name, power, lampz):
    m, t, p = new(name); g = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; z = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(g, z.inputs[0]); fib = noise(t, stretch(t, g, (30., 30., 9.)), 1., 7, .7)
    t.links.new(mixc(t, fib, (.66, .63, .54), (.84, .82, .74)), p.inputs['Base Color']); p.inputs['Roughness'].default_value = .9; p.inputs['Emission Color'].default_value = (1, 1, 1, 1); dz = mth(t, 'SUBTRACT', z.outputs[2], lampz)
    k = mth(t, 'ADD', .42, mth(t, 'MULTIPLY', mth(t, 'EXPONENT', mth(t, 'MULTIPLY', mth(t, 'MULTIPLY', dz, dz), -2.4)), .75)); k = mth(t, 'MULTIPLY', k, mth(t, 'ADD', .82, mth(t, 'MULTIPLY', fib, .36))); t.links.new(mth(t, 'MULTIPLY', value(t, 'WINDOW'), mth(t, 'MULTIPLY', k, power)), p.inputs['Emission Strength'])
    rn = nd(t, 'ShaderNodeAttribute', attribute_name='room').outputs['Fac']; wid = nd(t, 'ShaderNodeCombineColor', name='WINID'); t.links.new(rn, wid.inputs[0]); wid.inputs[1].default_value = .42; wid.inputs[2].default_value = 1.; M[name] = m
    tr = nd(t, 'ShaderNodeBsdfTranslucent'); tr.inputs[0].default_value = (.80, .74, .60, 1); mx = nd(t, 'ShaderNodeMixShader'); mx.inputs[0].default_value = .45; t.links.new(p.outputs[0], mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL').inputs[0])
washi('washi', 4., VF + .75); washi('andon', 16., VF + .55)
m, t, p = new('lampglass'); p.inputs['Base Color'].default_value = (.60, .50, .34, 1); p.inputs['Roughness'].default_value = .5; emit(t, p, (1., .55, .20), 7.); M['lampglass'] = m
m, t, p = new('matcha'); p.inputs['Base Color'].default_value = (.16, .24, .035, 1); p.inputs['Roughness'].default_value = .55; M['matcha'] = m
m, t, p = new('raku'); g = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; t.links.new(ramp(t, noise(t, g, 38., 8, .7), [(.3, (.035, .036, .030)), (.55, (.12, .115, .085)), (.75, (.26, .23, .17))]), p.inputs['Base Color']); p.inputs['Roughness'].default_value = .3; M['raku'] = m
m, t, p = new('bamboodry'); g = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; t.links.new(mixc(t, noise(t, g, 60., 5, .6), (.36, .28, .14), (.56, .46, .27)), p.inputs['Base Color']); p.inputs['Roughness'].default_value = .5; M['bamboodry'] = m
m, t, p = new('bamboo'); g = nd(t, 'ShaderNodeTexCoord').outputs['Object']; t.links.new(ramp(t, noise(t, stretch(t, g, (14., 14., 14.)), 1., 7, .65), [(.3, (.24, .20, .10)), (.55, (.38, .32, .17)), (.75, (.20, .19, .10))]), p.inputs['Base Color']); p.inputs['Roughness'].default_value = .45; M['bamboo'] = m
m, t, p = new('waterdark'); p.inputs['Base Color'].default_value = (.018, .024, .020, 1); p.inputs['Roughness'].default_value = .5; nd(t, 'ShaderNodeValue', name='SPRING', label='SPRING').outputs[0].default_value = 1.; M['waterdark'] = m
M['cushion'] = flat('cushion', (.022, .036, .085), .95); M['basket'] = flat('basket', (.30, .20, .10), .8)
def recolour(objs, hue, sat, val, tint=(1, 1, 1)):
    seen_ = set()
    for mm in {q for o in objs for q in o.data.materials if q}:
        for tt in [mm.node_tree] + [n.node_tree for n in mm.node_tree.nodes if n.type == 'GROUP' and n.node_tree]:
            if tt in seen_: continue
            seen_.add(tt)
            for bs in [n for n in tt.nodes if n.type in ('BSDF_PRINCIPLED', 'BSDF_TRANSLUCENT')]:
                i = bs.inputs['Base Color' if bs.type == 'BSDF_PRINCIPLED' else 'Color']; h = nd(tt, 'ShaderNodeHueSaturation'); h.inputs['Hue'].default_value = hue; h.inputs['Saturation'].default_value = sat; h.inputs['Value'].default_value = val
                if i.links: tt.links.new(i.links[0].from_socket, h.inputs['Color'])
                else: h.inputs['Color'].default_value = i.default_value
                tt.links.new(mixc(tt, 1., h.outputs[0], tint, 'MULTIPLY'), i)
def libs(f, sub, lod=''):
    with bpy.data.libraries.load(f'{A}/{f}/{f}.blend') as (a, b): b.objects = [n for n in a.objects if n.startswith(f) and sub in n and lod in n]
    out = [o for o in b.objects if o.type == 'MESH']
    for o in out: o.location = (0, 0, 0); o.modifiers.clear(); LIB.objects.link(o)
    return out
