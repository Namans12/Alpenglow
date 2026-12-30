"""Builds the Nordic fjord scene: blender -b --factory-startup --python nordic.py -- <assets> <out> <winter|summer>"""
import os, sys; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kit.py'), encoding='utf8').read())
WINTER = sys.argv[-1] == 'winter'; dg = lambda: bpy.context.evaluated_depsgraph_get()

# ---------- materials ----------
M.update(
    board=surf('board', 'black_painted_planks', (.5, .35, 1), (.55, .5, .46), .7, var=.35),
    deck=surf('deck', 'wood_floor_deck', .5, (.62, .56, .5), .7, var=.3),
    pine=surf('pine', 'oak_veneer_01', .7, (1.05, .92, .74), .9, var=.12, bump=.2),
    floor=surf('floor', 'dark_wooden_planks', .5, (1.5, 1.3, 1.1), .8, var=.1, bump=.4),
    roof=surf('roof', 'roof_planks', .6, (.24, .24, .25), .4, var=.3),
    found=surf('found', 'rustic_stone_wall', .5, (.6, .6, .62), .5, box=True),
    log=surf('log', 'pine_bark', (1.2, .7, 1), (1., .95, .9)))
m, t, p = new('endgrain'); uv = nd(t, 'ShaderNodeTexCoord').outputs['UV']; w = nd(t, 'ShaderNodeTexWave', wave_type='RINGS', rings_direction='SPHERICAL'); w.inputs['Scale'].default_value = 22; w.inputs['Distortion'].default_value = 1.5; t.links.new(uv, w.inputs[0])
t.links.new(ramp(t, w.outputs[0], [(0, (.24, .15, .08)), (1, (.46, .33, .2))]), p.inputs['Base Color']); p.inputs['Roughness'].default_value = .9; M['end'] = m
for n, c, r, k in (('steel', (.02, .02, .022), .45, .6), ('dark', (.02, .018, .016), .8, 0), ('frame', (.035, .033, .032), .5, 0), ('wool', (.62, .57, .5), 1, 0), ('rust', (.42, .16, .07), 1, 0), ('blue', (.07, .13, .2), 1, 0), ('cream', (.75, .7, .6), .8, 0), ('green', (.08, .14, .09), .9, 0), ('red', (.38, .05, .035), .6, 0), ('paper', (.8, .77, .7), .8, 0), ('skiA', (.55, .08, .05), .35, 0)): M[n] = flat(n, c, r, k)
m = bpy.data.materials.new('glass'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = nd(t, 'ShaderNodeOutputMaterial'); mx = nd(t, 'ShaderNodeMixShader'); mx.inputs[0].default_value = .1
gl = nd(t, 'ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .02; t.links.new(nd(t, 'ShaderNodeBsdfTransparent').outputs[0], mx.inputs[1]); t.links.new(gl.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs[0]); M['glass'] = m
def snowmat(name):
    m, t, p = new(name); g = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; n1 = noise(t, g, .7, 5); p.inputs['Roughness'].default_value = .6; p.inputs['Specular IOR Level'].default_value = .3
    t.links.new(ramp(t, n1, [(.3, (.80, .84, .90)), (.7, (.90, .92, .95))]), p.inputs['Base Color']); b = nd(t, 'ShaderNodeBump'); b.inputs['Distance'].default_value = .025; b.inputs['Strength'].default_value = .55
    t.links.new(mth(t, 'ADD', tex(t, 'snow_02', 'Displacement', g, .5), mth(t, 'MULTIPLY', noise(t, g, 9., 6, .65), .8)), b.inputs['Height']); t.links.new(b.outputs[0], p.inputs['Normal']); M[name] = m; return m
snowmat('snowcap')

# ---------- lie of the land ----------
CAB = (8.7, 33.6); CROT = math.radians(38); FLOOR = 2.75
def shore(x, y):
    """metres inland from the waterline (negative = in the fjord)"""
    ys = 13.2 + 2.6 * sm(-9, 5, x) * 1.5 + 1.1 * vn(x / 4.2, 3.3, 1); xs = 2.2 + 1.6 * np.sin(y * .13 + 1.2) + 1.2 * vn(y / 6, 1.7, 2) + np.clip(y - 42, 0, None) * .34
    k = 3.5; return np.logaddexp((ys - y) / k, (x - xs) / k) * k + .5 * fbm(x / 2.1, y / 2.1, 3)
def height(x, y):
    d = shore(x, y); c = np.clip(d, 0, None); land = 1.75 * (1 - np.exp(-c / 4.6)) + .075 * np.clip(d - 9, 0, None) + .0016 * np.clip(d - 20, 0, None) ** 2 + .24 * fbm(x / 5, y / 5, 0) * np.clip(d / 4, 0, 1) + .06 * fbm(x / 1.1, y / 1.1, 4) * np.clip(d + .5, 0, 1)
    h = np.where(d > 0, land, d * .32 - .02 * np.clip(-d - 5, 0, None) ** 1.3)
    r = np.hypot((x - CAB[0]), (y - CAB[1])); k = (1 - sm(5.4, 10, r)) * sm(-.1, 2.2, d); return h * (1 - k) + (FLOOR - .75) * k
def path(x, y):
    """trodden way from the viewer round to the deck steps"""
    P = np.array([(4.9, 4), (6., 10), (6.4, 16), (7.6, 21.5), (9.0, 25.9)], float); d = np.full(np.shape(x), 99.)
    for a, b in zip(P[:-1], P[1:]):
        t = np.clip(((x - a[0]) * (b - a)[0] + (y - a[1]) * (b - a)[1]) / ((b - a) ** 2).sum(), 0, 1); d = np.minimum(d, np.hypot(x - a[0] - t * (b - a)[0], y - a[1] - t * (b - a)[1]))
    return d + .18 * vn(x * 1.1, y * 1.1, 5)
at = lambda n: nd(t, 'ShaderNodeAttribute', attribute_name=n).outputs['Fac']
def ground():
    global t
    gx = np.concatenate([np.linspace(-60, -17, 160), np.linspace(-16.9, 28, 640), np.linspace(28.4, 210, 260)]); gy = np.concatenate([np.linspace(1, 48, 640), np.linspace(48.3, 330, 420)]); X, Y = np.meshgrid(gx, gy, indexing='ij'); Z = height(X, Y)
    m, t, p = new('ground'); g = nd(t, 'ShaderNodeNewGeometry').outputs['Position']
    if WINTER: M['ground'] = m; bpy.data.materials.remove(m); m = snowmat('ground'); Z = Z + .22 * sm(.15, .6, Z + .12 * vn(X / 1.6, Y / 1.6, 6)); near = (X > -17.5) & (X < 27.5) & (Y > 2.6) & (Y < 51.5); Z[near] -= .5
    else:
        c = mixc(t, ramp(t, noise(t, g, .35), [(.38, 0.), (.62, 1.)]), tex(t, 'leafy_grass', 'Diffuse', g, .45), tex(t, 'aerial_grass_rock', 'Diffuse', g, .16)); c = mixc(t, 1., c, (.5, .55, .4), 'MULTIPLY')
        c = mixc(t, at('path'), c, mixc(t, 1., tex(t, 'rocky_trail', 'Diffuse', g, .4), (.42, .39, .34), 'MULTIPLY')); c = mixc(t, at('beach'), c, mixc(t, 1., tex(t, 'seaside_rock', 'Diffuse', g, .3), (.5, .5, .5), 'MULTIPLY'))
        t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .92; b = nd(t, 'ShaderNodeBump'); b.inputs['Distance'].default_value = .06
        t.links.new(mixc(t, at('beach'), tex(t, 'forest_floor', 'Displacement', g, .4), tex(t, 'seaside_rock', 'Displacement', g, .3)), b.inputs['Height']); t.links.new(b.outputs[0], p.inputs['Normal'])
    grid('ground', X, Y, Z, m, dict(path=1 - sm(.4, .95, path(X, Y)), beach=1 - sm(.3, .75, Z + .15 * vn(X / 1.3, Y / 1.3, 6))))
ground()

# ---------- fjord walls (real terrain: Ersfjord, Kvaloya) ----------
d = np.load(f'{OUT}/mtn.npz'); m, t, p = new('mountain'); g = nd(t, 'ShaderNodeNewGeometry'); pos = g.outputs['Position']; el = at('elev'); nz = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Normal'], nz.inputs[0]); nz = nz.outputs[2]
n1 = noise(t, pos, .004, 9, .62); n2 = noise(t, pos, .025, 8, .65); n3 = noise(t, pos, .12, 6, .65)
rock = mixc(t, .5, tex(t, 'cliff_side', 'Diffuse', pos, .0045, True), tex(t, 'rock_face_03', 'Diffuse', pos, .013, True)); hs = nd(t, 'ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = .18; hs.inputs['Value'].default_value = .5; t.links.new(rock, hs.inputs['Color']); rock = mixc(t, 1., hs.outputs[0], (.95, .97, 1.), 'MULTIPLY')
rock = mixc(t, .75, rock, ramp(t, n1, [(.3, .5), (.7, 1.35)]), 'MULTIPLY'); jit = mth(t, 'ADD', mth(t, 'MULTIPLY', mth(t, 'SUBTRACT', n2, .5), .34), mth(t, 'MULTIPLY', mth(t, 'SUBTRACT', n3, .5), .22))
if WINTER:
    # wind-packed snow holds on everything but the steep faces, and thins out above the tideline
    s = mth(t, 'ADD', mth(t, 'ADD', nz, jit), mth(t, 'MULTIPLY', at('conc'), .02)); c = mixc(t, ramp(t, s, [(.66, 0.), (.80, 1.)]), rock, mixc(t, n1, (.76, .80, .87), (.88, .90, .94)))
    scrub = mth(t, 'MULTIPLY', ramp(t, mth(t, 'DIVIDE', mth(t, 'ADD', el, mth(t, 'MULTIPLY', mth(t, 'SUBTRACT', n1, .5), 260.)), 400.), [(.3, 1.), (.75, 0.)]), ramp(t, n3, [(.46, 0.), (.6, .55)])); c = mixc(t, scrub, c, (.13, .115, .1))  # bare birch
    c = mixc(t, ramp(t, mth(t, 'DIVIDE', el, 30.), [(.12, 1.), (.4, 0.)]), c, (.05, .052, .055))
else:
    grass = mixc(t, n2, (.05, .075, .02), (.11, .125, .04)); heath = mixc(t, n2, (.10, .10, .05), (.17, .155, .09)); elj = mth(t, 'DIVIDE', mth(t, 'ADD', el, mth(t, 'MULTIPLY', mth(t, 'SUBTRACT', n1, .5), 420.)), 1000.)
    c = mixc(t, ramp(t, elj, [(.22, 0.), (.5, 1.)]), grass, heath); c = mixc(t, ramp(t, elj, [(.5, 0.), (.85, 1.)]), c, rock); c = mixc(t, ramp(t, mth(t, 'ADD', nz, jit), [(.68, 1.), (.84, 0.)]), c, rock)
    sn = mth(t, 'ADD', mth(t, 'ADD', mth(t, 'MULTIPLY', elj, .7), mth(t, 'MULTIPLY', at('conc'), .05)), mth(t, 'MULTIPLY', jit, 1.4)); c = mixc(t, ramp(t, sn, [(.82, 0.), (.9, 1.)]), c, (.8, .84, .9)); c = mixc(t, ramp(t, mth(t, 'DIVIDE', el, 30.), [(.12, 1.), (.4, 0.)]), c, (.07, .07, .065))
t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .95; p.inputs['Specular IOR Level'].default_value = .1
b = nd(t, 'ShaderNodeBump'); b.inputs['Distance'].default_value = 5.; b.inputs['Strength'].default_value = .7; t.links.new(tex(t, 'rock_face_03', 'Displacement', pos, .013, True), b.inputs['Height']); t.links.new(b.outputs[0], p.inputs['Normal'])
grid('mountain', d['X'], d['Y'], d['Z'], m, dict(elev=d['elev'], conc=d['conc']))

# ---------- shore rocks ----------
big = lib('coast_rocks_03', ['coast_rocks_03_LOD1'])[0]; slab = lib('coast_land_rocks_03', ['coast_land_rocks_03_LOD2'])[0]; c5 = lib('coast_rocks_05', ['coast_rocks_05_LOD2'])[0]; n2b = lib('namaqualand_boulder_02', ['namaqualand_boulder_02_LOD1'])[0]; n5b = lib('namaqualand_boulder_05', ['namaqualand_boulder_05_LOD1'])[0]; bo = lib('boulder_01', ['boulder_01_LOD0'])[0]
for o in (big, slab, c5, n2b, n5b, bo):  # cold grey granite, dark and wet along the tideline
    mt = o.data.materials[0]; tt = mt.node_tree; bs = next(n for n in tt.nodes if n.type == 'BSDF_PRINCIPLED'); i = bs.inputs['Base Color']; src = i.links[0].from_socket
    h = nd(tt, 'ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = .4; h.inputs['Value'].default_value = .72; tt.links.new(src, h.inputs['Color']); z = nd(tt, 'ShaderNodeSeparateXYZ'); gg = nd(tt, 'ShaderNodeNewGeometry').outputs['Position']; tt.links.new(gg, z.inputs[0])
    k = ramp(tt, mth(tt, 'ADD', z.outputs[2], mth(tt, 'MULTIPLY', mth(tt, 'SUBTRACT', noise(tt, gg, 1.3), .5), .5)), [(.18, (.26, .27, .27)), (.55, (1., 1., 1.))]); tt.links.new(mixc(tt, 1., h.outputs[0], k, 'MULTIPLY'), i)
H = lambda x, y: float(height(np.float64(x), np.float64(y)))
put(big, (-3.6, 17.6, -.25), 1.1, .42); put(slab, (-7.6, 13.9, -.02), 2.5, .95); put(slab, (1.7, 24.2, .05), .5, .9); put(slab, (3.4, 38.6, .2), 2.0, 1.1); put(c5, (-1.2, 13.6, .55), .8, 1.05); put(c5, (1.9, 18.6, .75), 3.6, .9)
for x, y, s, r, q, z in ((-10.8, 15.4, 1.3, .4, bo, -.45), (-5.2, 12., .85, 2., n2b, -.1), (.2, 21.3, 1.15, 4., bo, -.35), (3.3, 14.6, .8, 1., n2b, -.12), (2.9, 28.6, 1.2, 3., bo, -.4), (.6, 27.2, .9, 2.4, n2b, -.35), (4.6, 34.8, 1.3, .2, n2b, -.15), (-2.6, 21.6, .7, 1.4, bo, -.3), (6.8, 44, 1.4, 5., bo, -.4), (17.5, 22.5, 1.1, 2., n2b, -.12), (13.6, 17.4, .8, .3, bo, -.3), (-7.8, 10.6, .7, 2.7, n5b, -.08), (8.7, 14.2, .8, 1.2, n5b, -.1), (-9.2, 17.6, .9, 5.1, n5b, -.2), (-1.4, 24.8, .8, 3., n5b, -.15)):
    put(q, (x, y, max(H(x, y), -.25) + z * s), r, s)
P = []
for _ in range(900):
    x, y = rnd.uniform(-16, 12), rnd.uniform(8, 60); h = H(x, y)
    if -.35 < h < .75: P.append((x, y, h - .03))
scatter('stones', np.array(P), rng.uniform(.1, .5, len(P)) ** 1.3, [n5b, n2b], tilt=.35)

# ---------- snow that lies on the real shapes under it ----------
def blur(a, s):
    n = max(1, int(s * 3)); k = np.exp(-(np.arange(-n, n + 1) / s) ** 2 / 2); k /= k.sum()
    for ax in (0, 1): a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, n, mode='edge'), k, 'valid'), ax, a)
    return a
def low(a, n):  # lowest value within n cells
    for ax in (0, 1): a = np.min([np.roll(a, i, ax) for i in range(-n, n + 1)], 0)
    return a
if WINTER:
    st = .065; X, Y = np.meshgrid(np.arange(-18, 28, st), np.arange(2.2, 52, st), indexing='ij'); Z = np.empty(X.shape); G0 = bpy.data.objects['ground']; G0.hide_set(True); G0.hide_viewport = True; bpy.data.objects['mountain'].hide_viewport = True; D = dg(); ray = S.ray_cast; dn = Vector((0, 0, -1)); base = height(X, Y)
    for i, (x, y) in enumerate(zip(X.ravel(), Y.ravel())):
        hit, loc, *_ = ray(D, (x, y, 9.), dn, distance=10.); Z.flat[i] = loc[2] if hit else -9
    G0.hide_viewport = False; G0.hide_set(False); bpy.data.objects['mountain'].hide_viewport = False
    top = np.maximum(Z, base); rough_ = blur(top, .8); gx, gy = np.gradient(rough_, st); steep = np.hypot(gx, gy); lie = (1 - sm(.8, 1.35, steep)) * sm(.3, .62, top + .14 * vn(X / 1.4, Y / 1.4, 6)); lie = np.minimum(lie, low(lie, 1)); hold = sm(.3, .8, blur(lie, 1.3))
    soft = blur(top, 3.); wide = blur(top, 9.); fill = np.clip(wide - soft, 0, .3)  # drifts fill the hollows between rocks
    taper = sm(.45, 1., blur(lie, 5.)); depth = (.05 + .17 * taper) * (1 + .35 * fbm(X / 3.2, Y / 3.2, 2)) + .8 * fill * taper; S1 = hold * (np.maximum(soft, top - .03) + depth) + (1 - hold) * (low(top, 5) - .22); S1 = S1 * .75 + blur(S1, .9) * .25
    pd = path(X, Y); S1 -= .2 * (1 - sm(.28, .62, pd)) * sm(.5, 1, top); foot = np.zeros_like(S1)  # a trodden trench with single prints in it
    for k, y in enumerate(np.arange(4.4, 25.9, .36)):
        xs = np.interp(y, [4, 10, 16, 21.5, 25.9], [4.9, 6., 6.4, 7.6, 9.0]) + (.13 if k % 2 else -.13) + rnd.uniform(-.04, .04); foot = np.maximum(foot, np.exp(-((X - xs) / .075) ** 4 - ((Y - y) / .15) ** 4))
    S1 -= .07 * foot; wx = (X * .8 + Y * .6); wy = (-X * .6 + Y * .8); S1 += hold * (.022 * fbm(X * 1.4, Y * 1.4, 7, 3) + .02 * np.abs(vn(wx * .55 + 1.5 * vn(wy * .8, wx * .3, 3), wy * 2.6, 4))); me = grid('snowfield', X, Y, S1, M['ground'])

if WINTER:
    dry = lib('grass_medium_02', [f'grass_medium_02_{k}' for k in 'abcde']); mt = {o.data.materials[0] for o in dry}
    for mm in mt:
        for tt in [mm.node_tree] + [n.node_tree for n in mm.node_tree.nodes if n.type == 'GROUP' and n.node_tree]:
            for bs in [n for n in tt.nodes if n.type in ('BSDF_PRINCIPLED', 'BSDF_TRANSLUCENT')]:
                i = bs.inputs['Base Color' if bs.type == 'BSDF_PRINCIPLED' else 'Color']; h = nd(tt, 'ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = .55; h.inputs['Hue'].default_value = .44
                if i.links: tt.links.new(i.links[0].from_socket, h.inputs['Color'])
                else: h.inputs['Color'].default_value = i.default_value
                tt.links.new(h.outputs[0], i)
    x, y = rng.uniform(-15, 26, 5200), rng.uniform(5, 48, 5200); q = (sm(.12, .5, vn(x / 2.6, y / 2.6, 5)) > rng.random(5200)) & (path(x, y) > .7) & (np.hypot(x - CAB[0], y - CAB[1]) > 7.5); x, y = x[q], y[q]; ii, jj = np.clip(((x + 18) / st).astype(int), 0, X.shape[0] - 1), np.clip(((y - 2.2) / st).astype(int), 0, X.shape[1] - 1); q = hold[ii, jj] > .8
    P = np.stack([x, y, S1[ii, jj] - .1], 1)[q]; scatter('tufts', P, rng.uniform(1., 2.1, len(P)), dry, tilt=.25)

# ---------- cabin ----------
W, DD, HW = 8.8, 5.8, 2.7; b = B(); hx, hy = W / 2, DD / 2; PIT = math.radians(41); OV = .5; ridge = HW + (hy) * math.tan(PIT); rz = lambda y: ridge - abs(y) * math.tan(PIT)
def boards(axis, fixed, a0, a1, zt, holes=()):
    u = a0
    while u < a1 - .02:
        w = min(.145, a1 - u); m_ = u + w / 2; top = zt(m_); segs = [(-.35, top)]
        for h0, h1, l, h in holes:
            if h0 - .02 < m_ < h1 + .02: segs = [q for lo, hi in segs for q in ((lo, min(hi, l)), (max(lo, h), hi)) if q[1] - q[0] > .05]
        for lo, hi in segs:
            c = (m_, fixed, (lo + hi) / 2) if axis == 'x' else (fixed, m_, (lo + hi) / 2); s = (w - .008, .035 + rnd.uniform(0, .01), hi - lo) if axis == 'x' else (.035 + rnd.uniform(0, .01), w - .008, hi - lo); b.box('board', c, s)
        u += .145
FW = [(-3.9, -1.2, .28, 2.35), (.15, 1.15, 0, 2.12), (2.1, 3.5, .95, 2.2)]  # long picture window, door, kitchen window
flat_ = lambda u: HW; boards('x', -hy, -hx, hx, flat_, FW); boards('x', hy, -hx, hx, flat_); boards('y', hx, -hy, hy, lambda y: rz(y) - .02)
b.box('found', (0, 0, -.55), (W - .1, DD - .1, .9)); b.box('floor', (0, 0, .0), (W - .08, DD - .08, .06))
for y, s in ((-hy + .06, 1), (hy - .06, 1)):
    if y > 0: b.box('pine', (0, y, HW / 2), (W - .1, .03, HW))
    else:
        for x0, x1, z0, z1 in ((-hx, -3.9, 0, HW), (-1.2, .15, 0, HW), (1.15, 2.1, 0, HW), (3.5, hx, 0, HW), (-3.9, -1.2, 2.35, HW), (-3.9, -1.2, 0, .28), (.15, 1.15, 2.12, HW), (2.1, 3.5, 0, .95), (2.1, 3.5, 2.2, HW)): b.box('pine', ((x0 + x1) / 2, y, (z0 + z1) / 2), (x1 - x0, .03, z1 - z0))
i = -hy + .1
while i < hy: b.box('pine', (hx - .08, i, rz(i) / 2), (.03, .19, rz(i))); b.box('pine', (.9, i, rz(i) / 2), (.05, .19, rz(i))) if abs(i - .9) > .55 else b.box('pine', (.9, i, (rz(i) + 2.1) / 2), (.05, .19, rz(i) - 2.1)); i += .195
SL = (hy + OV) / math.cos(PIT); RX0, RX1 = -hx - .95, hx + .45
for s in (-1, 1):
    e = Euler((-s * PIT, 0, 0)); mid = Vector((0, s * (hy + OV) / 2, ridge - (hy + OV) / 2 * math.tan(PIT))); n = Vector((0, s * math.sin(PIT), math.cos(PIT)))
    b.box('pine', mid + Vector(((RX0 + RX1) / 2, 0, 0)) + n * .02, (RX1 - RX0, SL, .03), e); b.box('dark', mid + Vector(((RX0 + RX1) / 2, 0, 0)) + n * .13, (RX1 - RX0, SL + .02, .18), e)
    up = Vector((0, -s * math.cos(PIT), math.sin(PIT))); low = Vector((0, s * (hy + OV), ridge - (hy + OV) * math.tan(PIT))); r = 0
    while r * .24 < SL - .05:
        x = RX0 + rnd.uniform(-.1, 0)
        while x < RX1: w = rnd.uniform(.14, .26); q = low + up * (r * .24 + .2) + n * (.245 + rnd.uniform(0, .01)); b.box('roof', (x + w / 2, q.y, q.z), (w - .006, .5, .02), Euler((-s * PIT + s * .04, 0, rnd.uniform(-.01, .01))), .002); x += w
        r += 1
    for x in (RX0 - .012, RX1 + .012): b.box('board', Vector((x, mid.y, mid.z)) + n * .12, (.04, SL + .04, .26), e)
    b.box('board', low + Vector(((RX0 + RX1) / 2, s * .02, 0)) + n * .1, (RX1 - RX0, .04, .22), Euler((0, 0, 0)))
    for x in np.arange(RX0 + .3, hx, 1.25): b.box('pine', Vector((x, mid.y, mid.z)) - n * .07, (.07, SL - .1, .16), e)
b.box('pine', ((RX0 + hx) / 2, 0, ridge - .16), (hx - RX0, .12, .26))
# glazed gable: posts and transoms, with panes running up under the roof
GX = -hx; pts = [-hy + .06, -hy / 2, 0, hy / 2, hy - .06]
for y in pts: b.box('frame', (GX, y, rz(y) / 2 - .05), (.12, .09, rz(y) - .1))
for z in (.04, 2.28): b.box('frame', (GX, 0, z), (.12, DD, .09))
for s in (-1, 1): b.box('frame', (GX, s * hy / 2, ridge - hy / 2 * math.tan(PIT) - .1), (.12, hy / math.cos(PIT), .1), Euler((-s * PIT, 0, 0)))
for y0, y1 in zip(pts[:-1], pts[1:]): b.box('glass', (GX, (y0 + y1) / 2, 1.16), (.012, y1 - y0 - .08, 2.16)); b.add('glass', [(GX, y0, 2.3), (GX, y1, 2.3), (GX, y1, rz(y1) - .12), (GX, y0, rz(y0) - .12)], [(0, 1, 2, 3)], [[(0, 0), (1, 0), (1, 1), (0, 1)]])
def window(x0, x1, z0, z1, n):
    y = -hy; cx, cz, w, h = (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0
    for u in (x0 + .03, x1 - .03): b.box('frame', (u, y, cz), (.07, .12, h))
    for z in (z0 + .03, z1 - .03): b.box('frame', (cx, y, z), (w, .12, .07))
    for i in range(1, n): b.box('frame', (x0 + w * i / n, y, cz), (.05, .08, h))
    b.box('glass', (cx, y, cz), (w - .08, .012, h - .08)); b.box('board', (cx, y - .06, z0 - .04), (w + .16, .14, .04))
window(*FW[0], 3); window(*FW[2], 2)
b.box('pine', (.65, -hy + .02, 1.06), (.96, .05, 2.08))
for i in range(7): b.box('green', (.22 + i * .143, -hy - .02, 1.06), (.138, .03, 2.06))
b.box('glass', (.65, -hy - .04, 1.5), (.3, .01, .62)); b.box('cream', (.65, -hy - .037, 1.5), (.3, .004, .62)); b.box('steel', (1.05, -hy - .08, 1.02), (.03, .07, .2))
# deck round the glass end and along the front, with steps
DZ = -.06; x0d, y0d = -hx - 3.0, -hy - 2.3; k = y0d
while k < hy + .1: L = (hx + .3) - x0d if k < -hy - .05 else -hx - x0d - .06; b.box('deck', (x0d + L / 2, k + .07, DZ + rnd.uniform(-.003, .003)), (L + rnd.uniform(-.02, .02), .138, .045)); k += .146
for x in np.arange(x0d + .15, hx + .4, 1.55):
    for y in (y0d + .15, -hy - .35) + ((0., hy - .1) if x < -hx else ()): b.box('board', (x, y, -.75), (.12, .12, 1.36))
b.box('board', ((x0d + hx + .3) / 2, y0d - .02, -.16), (hx + .3 - x0d, .04, .2)); b.box('board', (x0d - .02, (y0d + hy) / 2, -.16), (.04, hy - y0d, .2))
for i in range(3): b.box('deck', (1.6, y0d - .18 - .3 * i, -.24 - .18 * i), (1.9, .32, .05))
for x, y in [(x0d + .06, y) for y in np.linspace(y0d + .06, hy, 5)] + [(x, y0d + .06) for x in np.linspace(x0d + .06, .4, 5)[1:]]: b.box('board', (x, y, .42), (.07, .07, .95))
b.box('board', (x0d + .06, (y0d + hy) / 2, .91), (.1, hy - y0d, .045)); b.box('board', ((x0d + .4) / 2, y0d + .06, .91), (.4 - x0d, .1, .045))
for z in (.2, .43, .66): b.log('steel', (x0d + .06, y0d, z), (x0d + .06, hy, z), .006, 6, 'steel', 0); b.log('steel', (x0d, y0d + .06, z), (.4, y0d + .06, z), .006, 6, 'steel', 0)
# porch canopy on posts
PP = math.radians(13); PL = 2.2; pc = Vector((1.95, -hy - PL / 2, HW - .12 - PL / 2 * math.tan(PP))); e = Euler((PP, 0, 0)); b.box('pine', pc, (4.9, PL / math.cos(PP), .04), e); b.box('dark', pc + Vector((0, 0, .1)), (4.96, PL / math.cos(PP) + .04, .14), e); b.box('board', (1.95, -hy - PL - .02, HW - .1 - PL * math.tan(PP)), (4.98, .05, .24))
for x in (-.35, 1.95, 4.2): b.box('board', (x, -hy - PL + .1, 1.03), (.13, .13, 2.16))
# flue
b.log('steel', (-1.2, 1.15, 3.2), (-1.2, 1.15, 6.15), .11, 16, 'steel', 0); b.log('steel', (-1.2, 1.15, 6.2), (-1.2, 1.15, 6.3), .19, 16, 'steel', 0)
# firewood stacked under the canopy
for r in range(9):
    for k in range(9 - r % 2): x = 3.62 + k * .0; b.log(rnd.choice(['log', 'log', 'end']), (2.75 + k * .17 + (r % 2) * .085, -hy - .5, .1 + r * .148), (2.75 + k * .17 + (r % 2) * .085, -hy - .1, .1 + r * .148), rnd.uniform(.062, .084), 9)
for x, l in ((-.72, .06), (-.86, -.05)) if WINTER else (): b.box('skiA' if l > 0 else 'blue', (x, -hy - .2, .98), (.075, .018, 1.95), Euler((-.15, l, 0)))
# inside
b.box('wool', (-2.9, -.2, .045), (2.6, 2.9, .025)); b.box('pine', (.78, 1.95, 1.05), (.34, 1.5, 2.1)); b.box('pine', (-.2, hy - .25, .45), (1.6, .38, .06)); b.box('rust', (-3.35, 1.62, .62), (.45, .14, .42), Euler((.35, 0, .1))); b.box('cream', (-2.55, 1.66, .62), (.42, .14, .4), Euler((.35, 0, -.08)))
for z in (.35, .8, 1.25, 1.7):
    y = 1.28
    while y < 2.6: w = rnd.uniform(.025, .06); b.box(rnd.choice(['rust', 'blue', 'cream', 'green', 'dark', 'red']), (.62, y, z + .13), (.2, w * .92, rnd.uniform(.18, .27))); y += w + (.0 if rnd.random() < .93 else .2)
for z in (.21, .66, 1.11, 1.56, 2.0): b.box('dark', (.6, 1.95, z), (.3, 1.44, .025))
b.box('paper', (-.3, hy - .1, 1.65), (.7, .02, .95)); b.box('dark', (-.3, hy - .095, 1.65), (.76, .02, 1.01)); b.box('blue', (-.3, hy - .115, 1.5), (.5, .01, .4))
b.log('steel', (-1.2, 1.15, .9), (-1.2, 1.15, 3.4), .075, 14, 'steel', 0)
CM = Matrix.Translation((CAB[0], CAB[1], FLOOR)) @ Matrix.Rotation(CROT, 4, 'Z'); b.make('cabin', CM)
def cput(o, l, r=0, s=1.): return put(o, CM @ Vector(l), CROT + r, s)
for o in lib('sofa_02', ['sofa_02_Seat', 'sofa_02_Base']): cput(o, (-2.9, 1.75, .04), math.pi, 1.1)
cput(lib('mid_century_lounge_chair', ['mid_century_lounge_chair'])[0], (-1.75, -1.35, .04), -2.2, .95)
for o in lib('round_wooden_table_01', ['round_wooden_table_01', 'round_wooden_table_01_bolts']): cput(o, (-2.95, .1, .04), 0, .5)
cput(lib('barrel_stove', ['barrel_stove'])[0], (-1.2, 1.15, .04), -1.2, 1.1); cput(lib('wicker_basket_01', ['wicker_basket_01'])[0], (-.4, 1.4, .04), .4, 1.5)
pend = lib('modern_ceiling_lamp_01', ['modern_ceiling_lamp_01'])[0]; cput(pend, (-2.95, .1, 1.95), 0, 1.1); lant = lib('Lantern_01', ['Lantern_01', 'Lantern_01_glass'])
LAN = [(-hx - 1.3, -hy + .3, .03), (2.75, y0d + .3, .03), (-2.85, .2, .56)]
for l in LAN:
    for o in lant: cput(o, l, .5, 1.35).visible_shadow = False
# snow on the roof, canopy, rails and steps; icicles along the eaves
if WINTER:
    def slab_(x0, x1, y0, y1, zf, T, name, res=.05, lip=.0, seed=0):
        X, Y = np.meshgrid(np.arange(x0, x1 + res, res), np.arange(y0, y1 + res, res), indexing='ij'); wob = .045 * vn(X * 1.7 + seed, Y * 1.7, seed); e = np.minimum(np.minimum(X - x0, x1 - X), np.minimum(Y - y0, y1 - Y)) + wob * (np.minimum(np.minimum(X - x0, x1 - X), np.minimum(Y - y0, y1 - Y)) > .04)
        R_ = min(T * .9, .24); q = np.clip(1 - e / R_, 0, 1); th_ = T * np.sqrt(np.clip(1 - q * q, 0, 1)) * (1 + .22 * fbm(X / 1.3, Y / 1.3, seed)); Z = zf(X, Y) + th_ - .02; o = grid(name, X, Y, Z, M['snowcap']); o.matrix_world = CM
    slab_(RX0 - .06, RX1 + .06, -hy - OV - .12, hy + OV + .12, lambda X, Y: ridge + .3 - np.sqrt(Y * Y + .05) * math.tan(PIT), .36, 'roofsnow')
    slab_(-.58, 4.5, -hy - PL - .1, -hy + .02, lambda X, Y: HW + .08 + (Y + hy) * math.tan(PP), .27, 'porchsnow', seed=2); slab_(x0d + .02, x0d + 1.7, y0d + .1, hy - .05, lambda X, Y: DZ + .02 + 0 * X, .2, 'decksnow', seed=3); slab_(x0d + 1.4, .3, y0d + .1, y0d + 1.05, lambda X, Y: DZ + .02 + 0 * X, .17, 'decksnow2', seed=4)
    slab_(x0d + .0, x0d + .12, y0d, hy, lambda X, Y: .93 + 0 * X, .075, 'railsnow', .02, seed=5); slab_(x0d, .42, y0d + .0, y0d + .12, lambda X, Y: .93 + 0 * X, .075, 'railsnow2', .02, seed=6)
    m, t, p = new('ice'); p.inputs['Base Color'].default_value = (.72, .82, .88, 1); p.inputs['Roughness'].default_value = .12; p.inputs['Transmission Weight'].default_value = .75; p.inputs['IOR'].default_value = 1.2; M['ice'] = m; q = B()
    def icicles(x0, x1, y, z):
        x = x0
        while x < x1:
            L = rnd.uniform(.05, .34) * (1 if rnd.random() < .75 else 1.6); r = .009 + L * .04; V = [(x + r * math.cos(a), y + r * math.sin(a), z) for a in np.linspace(0, 6.283, 7)[:-1]] + [(x, y, z - L)]; q.add('ice', V, [(i, 6, (i + 1) % 6) for i in range(6)], [[(0, 0)] * 3] * 6, True); x += rnd.uniform(.05, .3)
    icicles(RX0 + .1, RX1 - .1, -hy - OV - .06, ridge + .1 - (hy + OV) * math.tan(PIT)); icicles(-.4, 4.4, -hy - PL - .05, HW - .02 - PL * math.tan(PP)); q.make('ice', CM)
else:
    gr = lib('grass_medium_01', [f'grass_medium_01_{k}_LOD1' for k in ('large_a', 'large_b', 'large_c', 'mid_a', 'mid_b', 'tall_a', 'tall_b', 'tall_c')]); g2 = lib('grass_medium_02', [f'grass_medium_02_{k}' for k in 'abcde']); shr = lib('shrub_02', [f'shrub_02_{k}_LOD1' for k in 'abcd']); fern = lib('fern_02', [f'fern_02_{k}' for k in 'abcd']); dan = lib('dandelion_01', [f'dandelion_01_{k}_LOD1' for k in 'ab']); cel = lib('celandine_01', [f'celandine_01_{k}_LOD0' for k in 'abcde'])
    ci, si = math.cos(CROT), math.sin(CROT)
    def clear(x, y):  # keep plants off the house and deck, and off bare rock
        u, v = (x - CAB[0]) * ci + (y - CAB[1]) * si, -(x - CAB[0]) * si + (y - CAB[1]) * ci; return ~((u > x0d - .1) & (u < hx + .4) & (v > y0d - .1) & (v < hy + .15))
    rocks = [o for o in S.objects if o.name.split('.')[0] in (big.name, slab.name, c5.name, bo.name, n2b.name, n5b.name)]; bpy.data.objects['mountain'].hide_viewport = True; bpy.data.objects['ground'].hide_viewport = True; Dg = dg()
    def field(n, x0, x1, y0, y1, ok):
        x, y = rng.uniform(x0, x1, n), rng.uniform(y0, y1, n); k = (rng.random(n) < ok(x, y)) & (np.abs(x) < y * .72 + 1.5) & clear(x, y); x, y = x[k], y[k]; z = height(x, y); keep = np.array([not S.ray_cast(Dg, (a, b, 9.), Vector((0, 0, -1)), distance=9. - c - .03)[0] for a, b, c in zip(x, y, z)], bool); return np.stack([x, y, z], 1)[keep]
    dens = lambda x, y: sm(.5, 1., height(x, y) + .2 * vn(x / 1.3, y / 1.3, 6)) * sm(.3, .8, path(x, y))
    P = np.concatenate([field(210000, -14, 18, 3., 20, lambda x, y: dens(x, y) * (.35 + .65 * sm(-.5, .4, fbm(x / 2.2, y / 2.2, 2)))), field(150000, 1, 36, 20, 52, lambda x, y: dens(x, y) * .75), field(60000, 4, 80, 52, 130, lambda x, y: dens(x, y) * .7)]); s = rng.uniform(.5, 1.1, len(P)) * (1 + .3 * vn(P[:, 0] / 3, P[:, 1] / 3, 3)) * (1 + sm(20, 60, P[:, 1])); P[:, 2] -= .01; scatter('grass', P, s, gr, tilt=.14)
    P = field(20000, -14, 30, 3, 50, lambda x, y: dens(x, y) * sm(-.1, .4, vn(x / 2.5, y / 2.5, 5))); scatter('grass2', P, rng.uniform(.6, 1.3, len(P)), g2, tilt=.14); P = field(9000, -14, 24, 3.5, 34, lambda x, y: dens(x, y) * sm(.0, .5, vn(x / 3 + 9, y / 3, 7))); scatter('flowers', P, rng.uniform(1., 1.8, len(P)), dan + cel, tilt=.1)
    P = field(900, 3, 70, 24, 110, lambda x, y: dens(x, y) * sm(.0, .5, vn(x / 5, y / 5, 1)) * np.where((x > 1) & (x < 20) & (y < 38), .08, 1)); scatter('shrubs', P, rng.uniform(.4, 1., len(P)), shr + fern, tilt=.1); bpy.data.objects['mountain'].hide_viewport = False; bpy.data.objects['ground'].hide_viewport = False

# ---------- lamps ----------
def lamp(n, loc, w, r, col=(1, .57, .24)):
    l = bpy.data.lights.new(n, 'POINT'); l.energy = w; l.shadow_soft_size = r; l.color = col; o = bpy.data.objects.new(n, l); o.location = loc; C.objects.link(o)
for n, l, w, r in (('lampPendant', (-2.95, .1, 1.85), 110, .12), ('lampReading', (-.5, -1.9, 1.5), 45, .1), ('lampKitchen', (2.8, .3, 2.0), 75, .12), ('lampBack', (-1.0, 2.2, 2.4), 40, .15)): lamp(n, CM @ Vector(l), w, r)
lamp('lampStove', CM @ Vector((-1.5, .75, .45)), 16, .08, (1, .36, .1)); lamp('lampPorch', CM @ Vector((1.4, -hy - .35, 2.15)), 62, .05)
for i, l in enumerate(LAN): lamp(f'lampLantern{i}', CM @ (Vector(l) + Vector((0, 0, .13))), 11, .03, (1, .5, .18))

# ---------- camera & render ----------
cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); C.objects.link(co); S.camera = co; EYE = 3.75; HF = 58.
cam.angle = math.radians(HF); cam.clip_start = .5; cam.clip_end = 60000; co.location = (0, 0, EYE); co.rotation_euler = (math.pi / 2, 0, 0); cam.shift_y = .055
S.render.resolution_x, S.render.resolution_y = 2560, 1440
from bpy_extras.object_utils import world_to_camera_view as wv
bpy.context.view_layer.update()
for n, l in (('flue', (-1.2, 1.15, 6.32)), ('cabin base', (0, 0, 0)), ('deck corner', (x0d, y0d, 0))): v = wv(S, co, CM @ Vector(l)); print('AT', n, round(v.x, 4), round(1 - v.y, 4))
bpy.context.preferences.filepaths.use_relative_paths = False; bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{"winter" if WINTER else "summer"}.blend', compress=False); print('SAVED', 'winter' if WINTER else 'summer')
