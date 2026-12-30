"""Builds the Alpenglow lake scene. Run by Blender: blender -b --factory-startup --python scene.py -- <assets> <out>"""
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kit.py'), encoding='utf8').read())

M.update(
    log=surf('log', 'brown_planks_09', (.9, .35, 1), (.60, .43, .31), .95, var=.34),
    trim=surf('trim', 'old_planks_02', .7, (.62, .5, .4), .9),
    plank=surf('plank', 'weathered_brown_planks', .5, (.9, .8, .7), .9),
    deck=surf('deck', 'wood_planks_grey', .6, (.85, .78, .7), .9),
    shingle=surf('shingle', 'roof_planks', .8, (.62, .56, .52), .7, var=.42, moss=.55),
    stone=surf('stone', 'rustic_stone_wall', .55, (.85, .83, .8), .75, box=True, bump=1.),
    bark=surf('bark', 'pine_bark', (1.2, .7, 1), (.95, .9, .85)))
m, t, p = new('endgrain'); uv = nd(t, 'ShaderNodeTexCoord').outputs['UV']; w = nd(t, 'ShaderNodeTexWave', wave_type='RINGS', rings_direction='SPHERICAL'); w.inputs['Scale'].default_value = 22; w.inputs['Distortion'].default_value = 1.5; t.links.new(uv, w.inputs[0])
t.links.new(ramp(t, w.outputs[0], [(0, (.17, .1, .05)), (1, (.36, .24, .13))]), p.inputs['Base Color']); p.inputs['Roughness'].default_value = .9; M['end'] = m
M['iron'] = flat('iron', (.03, .03, .032), .5); M['dark'] = flat('dark', (.025, .02, .016)); M['inwall'] = flat('inwall', (.42, .27, .15)); M['frame'] = flat('frame', (.60, .55, .46), .55)
M['door'] = surf('door', 'old_planks_02', .8, (.30, .42, .38), .7); M['cloth'] = flat('cloth', (.62, .45, .3)); M['red'] = flat('red', (.3, .05, .035)); M['booksA'] = flat('booksA', (.1, .16, .2))
m = bpy.data.materials.new('glass'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = nd(t, 'ShaderNodeOutputMaterial'); mx = nd(t, 'ShaderNodeMixShader'); mx.inputs[0].default_value = .12
gl = nd(t, 'ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .03; t.links.new(nd(t, 'ShaderNodeBsdfTransparent').outputs[0], mx.inputs[1]); t.links.new(gl.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs[0]); M['glass'] = m

CAB = (11.5, 34.6); CROT = math.radians(27); FLOOR = 2.35
def shore(x, y):
    """metres inland from the waterline (negative = in the lake)"""
    ys = 14.7 + 1.4 * np.sin(x * .21 + 1) + 1.2 * vn(x / 5, 3.3, 1); xs = 5.1 + 2. * np.sin(y * .085) + 1.1 * vn(y / 7, 1.7, 2) + np.clip(y - 60, 0, None) * .12
    a, b = ys - y, x - xs; k = 6.; return np.logaddexp(a / k, b / k) * k + .35 * fbm(x / 1.7, y / 1.7, 3)
def height(x, y):
    d = shore(x, y); land = 1.75 * (1 - np.exp(-np.clip(d, 0, None) / 7.5)) + .045 * np.clip(d - 9, 0, None) + .16 * fbm(x / 6, y / 6, 0) * np.clip(d / 4, 0, 1) + .035 * fbm(x / .8, y / .8, 4) * np.clip(d + .5, 0, 1)
    h = np.where(d > 0, land, d * .13 - .02 * np.clip(-d - 6, 0, None) ** 1.3)
    r = np.hypot(x - CAB[0], y - CAB[1]); k = (1 - sm(5.2, 9.5, r)) * sm(-.1, 1.9, d); return h * (1 - k) + (FLOOR - .32) * k
def path(x, y):
    """worn footpath from the camera side to the porch and down to the dock"""
    P = np.array([(3.4, 5), (5.2, 12), (6.6, 19), (8.4, 25), (9.6, 28)], float); Q = np.array([(8.4, 25), (7.4, 25.9), (6.2, 26.3)], float); d = np.full(np.shape(x), 99.)
    for L in (P, Q):
        for a, b in zip(L[:-1], L[1:]):
            t = np.clip(((x - a[0]) * (b - a)[0] + (y - a[1]) * (b - a)[1]) / ((b - a) ** 2).sum(), 0, 1); d = np.minimum(d, np.hypot(x - a[0] - t * (b - a)[0], y - a[1] - t * (b - a)[1]))
    return 1 - sm(.35, .95, d + .25 * vn(x * 1.3, y * 1.3, 5))

# foreground ground
gx = np.concatenate([np.linspace(-46, -14, 160), np.linspace(-13.9, 26, 640), np.linspace(26.3, 110, 200)]); gy = np.concatenate([np.linspace(1, 45, 640), np.linspace(45.2, 230, 420)])
X, Y = np.meshgrid(gx, gy, indexing='ij'); Z = height(X, Y); m, t, p = new('ground'); g = nd(t, 'ShaderNodeNewGeometry').outputs['Position']
at = lambda n: nd(t, 'ShaderNodeAttribute', attribute_name=n).outputs['Fac']
c = mixc(t, ramp(t, noise(t, g, .5), [(.4, 0.), (.6, 1.)]), tex(t, 'leafy_grass', 'Diffuse', g, .45), tex(t, 'forest_floor', 'Diffuse', g, .4)); c = mixc(t, 1., c, (.8, .8, .62), 'MULTIPLY')
c = mixc(t, at('path'), c, mixc(t, 1., tex(t, 'rocky_trail', 'Diffuse', g, .4), (.42, .37, .31), 'MULTIPLY')); peb = tex(t, 'river_small_rocks', 'Diffuse', g, .42); c = mixc(t, at('beach'), c, mixc(t, 1., peb, (.5, .48, .45), 'MULTIPLY'))
t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .92; b = nd(t, 'ShaderNodeBump'); b.inputs['Distance'].default_value = .06
hh = mixc(t, at('beach'), tex(t, 'forest_floor', 'Displacement', g, .4), tex(t, 'river_small_rocks', 'Displacement', g, .42)); t.links.new(hh, b.inputs['Height']); t.links.new(b.outputs[0], p.inputs['Normal'])
dS = shore(X, Y); beach = 1 - sm(.1, .34, Z + .1 * vn(X / 1.3, Y / 1.3, 6)); grid('ground', X, Y, Z, m, dict(path=path(X, Y), beach=beach))

# mountains (real terrain: Teton Range over Jackson Lake)
d = np.load(f'{OUT}/mtn.npz'); m, t, p = new('mountain'); g = nd(t, 'ShaderNodeNewGeometry'); pos = g.outputs['Position']; el = at('elev'); nz = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Normal'], nz.inputs[0]); nz = nz.outputs[2]
n1 = noise(t, pos, .004, 9, .62); n2 = noise(t, pos, .025, 8, .65)
rock = mixc(t, .5, tex(t, 'cliff_side', 'Diffuse', pos, .0045, True), tex(t, 'rock_face_03', 'Diffuse', pos, .013, True)); hs = nd(t, 'ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = .22; hs.inputs['Value'].default_value = .74; t.links.new(rock, hs.inputs['Color']); rock = mixc(t, 1., hs.outputs[0], (.98, .97, 1.), 'MULTIPLY')
rock = mixc(t, .75, rock, ramp(t, n1, [(.3, .5), (.7, 1.35)]), 'MULTIPLY')
scree = mixc(t, n2, (.15, .142, .13), (.24, .23, .21)); mead = mixc(t, n1, (.055, .07, .025), (.13, .125, .05)); forest = mixc(t, n2, (.018, .028, .014), (.04, .052, .022))
elj = mth(t, 'ADD', el, mth(t, 'MULTIPLY', mth(t, 'SUBTRACT', n1, .5), 700.)); c = mixc(t, ramp(t, mth(t, 'DIVIDE', elj, 2000.), [(.33, 0.), (.5, 1.)]), mead, scree); c = mixc(t, ramp(t, mth(t, 'DIVIDE', elj, 2000.), [(.18, 0.), (.4, 1.)]), forest, c)
c = mixc(t, ramp(t, mth(t, 'ADD', nz, mth(t, 'MULTIPLY', mth(t, 'SUBTRACT', n2, .5), .22)), [(.7, 1.), (.82, 0.)]), c, rock)
snow = mth(t, 'ADD', mth(t, 'ADD', mth(t, 'DIVIDE', mth(t, 'SUBTRACT', elj, 1080.), 850.), mth(t, 'MULTIPLY', at('conc'), .035)), mth(t, 'MULTIPLY', mth(t, 'SUBTRACT', nz, .74), 2.6)); snow = mth(t, 'ADD', snow, mth(t, 'MULTIPLY', mth(t, 'SUBTRACT', n2, .5), 1.2))
c = mixc(t, ramp(t, snow, [(.48, 0.), (.62, 1.)]), c, (.84, .87, .92)); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .95; p.inputs['Specular IOR Level'].default_value = .1
b = nd(t, 'ShaderNodeBump'); b.inputs['Distance'].default_value = 7.; b.inputs['Strength'].default_value = .8; t.links.new(tex(t, 'rock_face_03', 'Displacement', pos, .013, True), b.inputs['Height']); t.links.new(b.outputs[0], p.inputs['Normal'])
grid('mountain', d['X'], d['Y'], d['Z'], m, dict(elev=d['elev'], conc=d['conc']))

fir2 = lib('fir_tree_01', [f'fir_tree_01_{k}_LOD2' for k in 'abc']); fir1 = lib('fir_tree_01', [f'fir_tree_01_{k}_LOD1' for k in 'abc']); sap = lib('fir_sapling_medium', [f'fir_sapling_medium_{k}_LOD1' for k in 'abc'])
gr = lib('grass_medium_01', [f'grass_medium_01_{k}_LOD1' for k in ('large_a', 'large_b', 'large_c', 'mid_a', 'mid_b', 'tall_a', 'tall_b', 'tall_c')]); g2 = lib('grass_medium_02', [f'grass_medium_02_{k}' for k in 'abcde'])
shr = lib('shrub_02', [f'shrub_02_{k}_LOD1' for k in 'abcd']); fern = lib('fern_02', [f'fern_02_{k}' for k in 'abcd']); dan = lib('dandelion_01', [f'dandelion_01_{k}_LOD1' for k in 'ab']); cel = lib('celandine_01', [f'celandine_01_{k}_LOD0' for k in 'abcde'])
rk = lib('rock_moss_set_01', [f'rock_moss_set_01_rock0{i}' for i in range(1, 7)]); rk2 = lib('rock_moss_set_02', [f'rock_moss_set_02_rock{i:02d}' for i in (8, 9, 10, 12)]); bo = lib('boulder_01', ['boulder_01_LOD1'])
pier = {o.name: o for o in lib('modular_wooden_pier', [f'modular_wooden_pier_section_0{i}' for i in (1, 2, 3)])}; trunk = lib('dead_tree_trunk', ['dead_tree_trunk'])[0]; stump = lib('tree_stump_01', ['tree_stump_01'])[0]; chair = lib('Rockingchair_01', ['Rockingchair_01'])[0]
buck = lib('wooden_bucket_01', ['wooden_bucket_01', 'wooden_bucket_01_handle']); lant = lib('wooden_lantern_01', ['wooden_lantern_01', 'wooden_lantern_01_door', 'wooden_lantern_01_handle'])

f = np.load(f'{OUT}/forest.npz'); FP, FS = f['P'], f['S']; scatter('forest', FP, FS, fir2, tilt=.03)
def field(n, x0, x1, y0, y1, ok):
    x, y = rng.uniform(x0, x1, n), rng.uniform(y0, y1, n); k = rng.random(n) < ok(x, y); x, y = x[k], y[k]; return np.stack([x, y, height(x, y)], 1)
cabd = lambda x, y: np.hypot(x - CAB[0], y - CAB[1])
dens = lambda x, y: sm(.08, .32, height(x, y) + .1 * vn(x / 1.3, y / 1.3, 6)) * (1 - path(x, y) * .97) * sm(4.3, 5.4, cabd(x, y))
# keep vegetation in the camera's cone; density falls with distance as blades shrink below a pixel
cone = lambda x, y: (np.abs(x) < y * .72 + 1.5)
P = np.concatenate([field(230000, -14, 16, 3.5, 20, lambda x, y: dens(x, y) * cone(x, y) * (.45 + .55 * sm(-.5, .4, fbm(x / 2.2, y / 2.2, 2)))), field(190000, 1, 36, 20, 48, lambda x, y: dens(x, y) * cone(x, y) * .8), field(60000, 4, 60, 48, 100, lambda x, y: dens(x, y) * cone(x, y) * .7)])
s = rng.uniform(.75, 1.5, len(P)) * (1 + .25 * vn(P[:, 0] / 3, P[:, 1] / 3, 3)) * (1 + sm(20, 60, P[:, 1]) * .8); P[:, 2] -= .01; scatter('grass', P, s, gr, tilt=.12)
P = field(16000, -14, 30, 3.5, 45, lambda x, y: dens(x, y) * cone(x, y) * sm(.05, .45, vn(x / 2.5, y / 2.5, 5))); scatter('grass2', P, rng.uniform(.7, 1.5, len(P)), g2, tilt=.12)
P = field(4600, -14, 24, 4, 32, lambda x, y: dens(x, y) * cone(x, y) * sm(.15, .5, vn(x / 3 + 9, y / 3, 7))); scatter('flowers', P, rng.uniform(1.2, 2., len(P)), dan + cel, tilt=.1)
P = field(1100, 4, 60, 14, 80, lambda x, y: dens(x, y) * cone(x, y) * sm(.0, .5, vn(x / 5, y / 5, 1)) * sm(5.6, 7, cabd(x, y)) * np.where((y < 41) & (x > 5) & (x < 17), .15, 1)); scatter('shrubs', P, rng.uniform(.5, 1.15, len(P)), shr + fern, tilt=.1)
P = field(5200, -22, 18, 6, 60, lambda x, y: cone(x, y) * np.exp(-((height(x, y) - .04) / .13) ** 2)); P[:, 2] -= .02; scatter('stones', P, rng.uniform(.05, .22, len(P)) ** 1.15, rk + rk2, tilt=.5)
for x, y, s, r in ((-7.6, 15.2, .62, .4), (-5.9, 16.6, .4, 2.), (-9.6, 16.4, .85, 4.), (1.9, 19.2, .5, 1.), (3.2, 21.6, .36, 3.), (4.6, 41, .7, 2.), (5.6, 46, .9, 5.), (4.4, 52, .7, .2), (17.6, 24.5, .7, 1.4), (-2.2, 17.6, .3, 5.)):
    put(rnd.choice(rk), (x, y, float(height(x, y)) - .22 * s), r, s)
put(trunk, (-3.7, 13.2, float(height(-3.7, 13.2)) + .02), .5, 1.25, 0, 0)
# near forest: deliberately composed behind and right of the cabin, thinning toward the shore
P = []
for x, y, s in ((21.5, 41, 1.25), (18.4, 45.5, 1.4), (13.6, 47.5, 1.3), (9.8, 50, 1.12), (24.5, 35.5, 1.35), (20.6, 26.2, 1.18), (27, 47, 1.45), (16, 54, 1.5), (6.8, 57, .95), (11.5, 58, 1.3), (22, 56, 1.5)): P.append((x, y, s))
while len(P) < 520:
    x, y = rnd.uniform(6, 105), rnd.uniform(42, 225)
    if shore(x, y) > 3.5 and x < y * .75 + 6 and all((x - a) ** 2 + (y - b) ** 2 > 7 for a, b, _ in P[-160:]): P.append((x, y, rnd.uniform(.7, 1.5)))
P = np.array(P); scatter('nearfir', np.stack([P[:, 0], P[:, 1], height(P[:, 0], P[:, 1]) - .15], 1), P[:, 2], fir1, tilt=.025)
P = field(420, 5, 60, 22, 90, lambda x, y: (shore(x, y) > 2) * (cabd(x, y) > 9) * (y > 41 - .3 * np.clip(x - 22, 0, 40)) * .9); scatter('saplings', P, rng.uniform(.25, .75, len(P)), sap, tilt=.05)

# ---------- cabin ----------
W, D, H, R = 7.2, 5.4, 2.55, .135; b = B(); hx, hy = W / 2, D / 2
def wall(axis, fixed, openings, z0, z1, off):
    z = z0 + off
    while z < z1:
        half = (hx if axis == 'x' else hy) + .32 + rnd.uniform(-.05, .05); cuts = sorted((a, e) for a, e, lo, hi in openings if lo - .02 < z < hi + .02); s = -half
        for a, e in cuts + [(half, None)]:
            if a - s > .1:
                p0, p1 = ((s, fixed, z), (a, fixed, z)) if axis == 'x' else ((fixed, s, z), (fixed, a, z)); b.log('log', p0, p1, R * rnd.uniform(.97, 1.07))
            s = e
        z += .245
WIN = [(-2.75, -1.35, .92, 2.0), (1.75, 2.95, .92, 2.0)]; DOOR = (-.35, .65, 0, 2.05); GW = (-.75, .65, .95, 2.0)
wall('x', -hy, WIN + [DOOR], .12, H, 0); wall('x', hy, [], .12, H, 0); wall('y', -hx, [GW], .12, H, .12); wall('y', hx, [], .12, H, .12)
b.box('stone', (0, 0, -.25), (W + .25, D + .25, .62)); b.box('plank', (0, 0, .03), (W - .1, D - .1, .06)); b.box('inwall', (0, hy - .2, 1.4), (W - .3, .03, 2.8)); b.box('inwall', (hx - .2, 0, 1.4), (.03, D - .3, 2.8)); b.box('inwall', (-hx + .17, 1.75, 1.4), (.02, 1.6, 2.8)); b.box('inwall', (0, 0, H + .1), (W - .2, D - .2, .03))
def window(x0, x1, z0, z1, at, n=3):  # at(u,d,z) maps along-wall, outward, up
    cx, cz, w, h = (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0
    def bx(m, u, d, z, su, sd, sz):
        c = at(u, d, z); e = at(u + 1, d, z); al = abs(e[0] - c[0]) > .5; b.box(m, c, (su, sd, sz) if al else (sd, su, sz))
    for z in (z0 - .05, z1 + .06): bx('trim', cx, .16, z, w + .36, .11, .13)
    bx('trim', cx, .21, z0 - .1, w + .42, .2, .05)
    for u in (x0 - .06, x1 + .06): bx('trim', u, .16, cz, .12, .1, h + .1)
    for u in (x0 + .03, x1 - .03): bx('frame', u, .07, cz, .06, .06, h)
    for z in (z0 + .03, z1 - .03): bx('frame', cx, .07, z, w, .06, .06)
    for i in range(1, n): bx('frame', x0 + w * i / n, .07, cz, .028, .035, h)
    bx('frame', cx, .07, cz + .05, w, .035, .028); bx('glass', cx, .06, cz, w - .06, .006, h - .06)
    for u, s in ((x0 + .1, 1), (x1 - .1, -1)):
        for i in range(5): bx('cloth', u + s * i * .055, -.17 - .03 * (i % 2), cz, .06, .02, h + .1)
fr = lambda u, d, z: (u, -hy - d, z); lf = lambda u, d, z: (-hx - d, u, z)
for w in WIN: window(*w, fr)
window(*GW, lf)
for i in range(5): b.box('door', (DOOR[0] + .1 + i * .2, -hy - .03, 1.02), (.192, .05, 2.0))
for z in (.4, 1.65): b.box('door', (.15, -hy - .07, z), (.92, .03, .14)); b.box('iron', (-.1, -hy - .09, z), (.5, .012, .05))
b.box('iron', (.52, -hy - .1, 1.02), (.03, .08, .14)); b.box('trim', (.15, -hy - .16, 2.13), (1.4, .12, .16))
for u in (DOOR[0] - .07, DOOR[1] + .07): b.box('trim', (u, -hy - .16, 1.03), (.14, .11, 2.06))
# furniture seen through the glass
b.box('plank', (-2.0, .6, .75), (1.4, .8, .05)); b.box('trim', (2.4, 2.3, 1.1), (1.5, .3, 2.1)); b.box('red', (-2.9, 1.9, 1.5), (.7, .04, .5))
for z in (.6, 1.1, 1.6):
    x = 1.8
    while x < 3.0: w = rnd.uniform(.04, .09); b.box(rnd.choice(['red', 'booksA', 'cloth', 'dark']), (x, 2.12, z + .13), (w, .16, rnd.uniform(.2, .3))); x += w + .01
# roof
PIT = math.radians(37); OV = .55; RX = hx + .75; ridge = H + .1 + (hy + OV) * math.tan(PIT); eave = H + .1; SL = (hy + OV) / math.cos(PIT)
def slope(sgn, pit, y_e, z_e, L, x0, x1):
    up = Vector((0, -sgn * math.cos(pit), math.sin(pit))); n = Vector((0, sgn * math.sin(pit), math.cos(pit))); e = Euler((-sgn * pit, 0, 0)); mid = Vector((0, y_e, z_e)) + up * L / 2
    b.box('dark', ((x0 + x1) / 2, mid.y, mid.z), (x1 - x0 - .06, L, .06), e); r = 0; ex = .185
    while r * ex < L - .02:
        x = x0 + rnd.uniform(-.1, 0); s = r * ex
        while x < x1:
            w = rnd.uniform(.1, .25); q = Vector((0, y_e, z_e)) + up * (s + .19 + rnd.uniform(-.022, .022)) + n * (.055 + rnd.uniform(0, .014)); b.box('shingle', (x + w / 2, q.y, q.z), (w - .008, .42, rnd.uniform(.014, .026)), Euler((e.x + sgn * .058, rnd.uniform(-.012, .012), rnd.uniform(-.02, .02))), .003); x += w
        r += 1
slope(-1, PIT, -hy - OV, eave, SL, -RX, RX); slope(1, PIT, hy + OV, eave, SL, -RX, RX)
for s in (-1, 1): b.box('shingle', (0, s * .1, ridge + .085), (2 * RX + .06, .24, .03), Euler((-s * PIT, 0, 0)))
for x in (-RX - .02, RX + .02):
    for s in (-1, 1): b.box('trim', (x, s * (hy + OV) / 2, (eave + ridge) / 2 - .06), (.05, SL + .02, .22), Euler((-s * PIT, 0, 0)))
for y, z in ((0, ridge - .2), (-1.6, ridge - .2 - 1.6 * math.tan(PIT)), (1.6, ridge - .2 - 1.6 * math.tan(PIT))): b.log('log', (-RX + .06, y, z), (RX - .06, y, z), .1)
i = -hy + .08
while i < hy:
    h = (hy - abs(i)) * math.tan(PIT) + .4
    for s in (-1, 1): b.box('plank', (s * (hx + .02), i, H + h / 2), (.045, .168, h))
    i += .178
for s in (-1, 1): b.box('trim', (s * (hx + .06), 0, H + .02), (.09, D + .3, .16))
b.box('frame', (-hx - .06, 0, H + .95), (.05, .62, .62)); b.box('glass', (-hx - .09, 0, H + .95), (.01, .5, .5)); b.box('dark', (-hx - .085, 0, H + .95), (.01, .5, .5)); b.box('frame', (-hx - .1, 0, H + .95), (.02, .03, .5)); b.box('frame', (-hx - .1, 0, H + .95), (.02, .5, .03))
# porch
PD = 2.3; b.box('stone', (0, -hy - PD + .1, -.3), (W + .5, .22, .45)); n = int((W + .7) / .15)
for k in range(n): b.box('deck', (-hx - .35 + .15 * k + .075, -hy - PD / 2 - .05, .0 + rnd.uniform(-.004, .004)), (.142, PD + rnd.uniform(-.02, .03), .04))
PP = math.radians(17); py = -hy - PD - .15; pz = eave + .28 - (PD + .15 - OV + .35) * math.tan(PP); slope(-1, PP, py - .2, pz, (PD + .1) / math.cos(PP), -RX + .1, RX - .1); xs = (-hx - .15, -1.15, 1.05, hx + .15)
for x in xs:
    b.log('log', (x, py + .22, 0), (x, py + .22, pz - .03), .095, wob=.08)
    for s in (-1, 1): b.log('log', (x, py + .22, pz - .62), (x + s * .5, py + .22, pz - .1), .045, 8)
b.log('log', (-RX + .2, py + .22, pz + .0), (RX - .2, py + .22, pz + .0), .1); x = -RX + .4
while x < RX - .3: b.log('log', (x, py - .1, pz - .02), (x, -hy - .1, pz - .02 + (PD - .05) * math.tan(PP)), .045, 8); x += .62
for x0, x1 in ((xs[0], xs[1]), (xs[2], xs[3])):
    for z in (.88, .16): b.log('log', (x0, py + .22, z), (x1, py + .22, z), .048, 10)
    x = x0 + .2
    while x < x1 - .1: b.log('log', (x, py + .22, .16), (x + rnd.uniform(-.02, .02), py + .22, .88), .022, 7, wob=.15); x += .165
for x in (xs[0], xs[3]):
    for z in (.88, .16): b.log('log', (x, py + .22, z), (x, -hy - .1, z), .045, 10)
    y = py + .42
    while y < -hy - .2: b.log('log', (x, y, .16), (x, y, .88), .022, 7, wob=.15); y += .165
for k in range(3): b.box('deck', (-.05, py - .02 - .29 * k, -.12 - .15 * k), (1.7, .31, .05)); b.box('trim', (-.05, py + .1 - .29 * k, -.2 - .15 * k), (1.6, .04, .13))
# chimney
b.box('stone', (2.15, 1.0, 1.9), (1.0, .8, 7.7)); b.box('stone', (2.15, 1.0, 5.78), (1.16, .96, .16)); b.box('dark', (2.15, 1.0, 5.9), (.55, .4, .12))
# firewood under the gable window
for r in range(6):
    for k in range(13 - r % 2):
        y = -1.2 + k * .185 + (r % 2) * .09; b.log(rnd.choice(['bark', 'bark', 'log']), (-hx - .75 + rnd.uniform(-.03, .03), y, -.18 + r * .162), (-hx - .3 + rnd.uniform(-.03, .03), y + rnd.uniform(-.01, .01), -.18 + r * .162), rnd.uniform(.07, .092), 9)
CM = Matrix.Translation((CAB[0], CAB[1], FLOOR)) @ Matrix.Rotation(CROT, 4, 'Z'); b.make('cabin', CM)
def cput(o, l, rz=0, s=1.):
    q = put(o, CM @ Vector(l), CROT + rz, s); return q
cput(chair, (2.3, -hy - 1.0, .02), .35, 1.05)
for o in lant: cput(o, (1.28, -hy - .42, 1.62), .3, 1.).visible_shadow = False
for o in lant: put(o, (1.2, 28.9, .64), .4, 1.).visible_shadow = False
for o in buck: cput(o, (-3.0, -hy - .55, .02), .4)
put(stump, (6.3, 30.4, float(height(6.3, 30.4)) - .05), 1, .62)

# dock
b = B(); a0, a1 = Vector((6.3, 26.0)), Vector((-3.2, 31.4)); L = (a1 - a0).length; u = (a1 - a0) / L; v = Vector((-u.y, u.x)); ang = math.atan2(u.y, u.x); k = .08
while k < L: q = a0 + u * k; b.box('deck', (q.x, q.y, .6 + rnd.uniform(-.006, .006)), (.142, 1.7 + rnd.uniform(-.05, .05), .045), Euler((rnd.uniform(-.006, .006), 0, ang + rnd.uniform(-.008, .008)))); k += .154
for s in (-.62, .62): p0, p1 = a0 + v * s, a1 + v * s; b.box('trim', ((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, .5), (L, .09, .16), Euler((0, 0, ang)))
k = 1.6
while k < L + .1:
    for s in (-.92, .92): q = a0 + u * min(k, L - .15) + v * s; b.log('bark', (q.x, q.y, -2.2), (q.x + rnd.uniform(-.03, .03), q.y, .98 + rnd.uniform(-.12, .12)), rnd.uniform(.085, .105), 12)
    q = a0 + u * min(k, L - .15); b.box('trim', (q.x, q.y, .4), (.09, 1.95, .13), Euler((0, 0, ang))); k += 2.35
# rowing boat moored on the near side of the dock
def boat(cx, cy, rz, L=3.7, Wd=1.32):
    n, m = 22, 12; T = Matrix.Translation((cx, cy, .02)) @ Matrix.Rotation(rz, 4, 'Z')
    def pt(i, j, e=0.):
        u = i / n * 2 - 1; bw = max(.0, 1 - abs(u) ** 2.6) ** .75 if u > 0 else (1 - .42 * abs(u) ** 2.2); w = Wd / 2 * bw + .004; a = (j / m - .5) * math.pi; sheer = .42 + .16 * u * u + (.1 if u > 0 else 0) * u ** 3; dep = .3 * (1 - max(0, u) ** 4 * .75)
        y = math.sin(a) * (abs(math.sin(a)) ** -.35 if abs(math.sin(a)) > 1e-6 else 1) * w; z = -dep + (sheer + dep) * (1 - math.cos(a)) ** 1.25; sc = 1 - e / max(w, .05) if w > .06 else .3; return T @ Vector((u * L / 2 * (1 - e * .4), y * max(sc, .0), z + e * (1.1 if abs(a) < 1.4 else 0)))
    for e, mt in ((0., 'door'), (.035, 'trim')):
        V = [pt(i, j, e) for i in range(n + 1) for j in range(m + 1)]; F = [(i * (m + 1) + j, (i + 1) * (m + 1) + j, (i + 1) * (m + 1) + j + 1, i * (m + 1) + j + 1) for i in range(n) for j in range(m)]
        b.add(mt, V, F, [[(j * .12, i * .17), (j * .12, i * .17 + .17), (j * .12 + .12, i * .17 + .17), (j * .12 + .12, i * .17)] for i in range(n) for j in range(m)], True)
    for j in (0, m):
        for i in range(n): b.log('trim', pt(i, j), pt(i + 1, j), .026, 8, wob=0)
    V = [pt(0, j) for j in range(m + 1)]; b.add('trim', V, [list(range(m + 1))], [[(x * .1, 0) for x in range(m + 1)]])
    for u, w in ((-.62, 1.02), (-.05, 1.2), (.52, .92)): c = T @ Vector((u * L / 2, 0, .26)); b.box('trim', c, (.24, w, .035), Euler((0, 0, rz)))
    for s in (-1, 1): p0 = T @ Vector((-1.1, s * .2, .32)); p1 = T @ Vector((1.0, s * .34, .42)); b.log('trim', p0, p1, .02, 8, wob=0); c = T @ Vector((-1.25, s * .19, .31)); b.box('trim', c, (.42, .13, .018), Euler((0, 0, rz)))
boat(-1.35, 27.75, ang + math.pi + .06); b.make('dock')

# ---------- lamps ----------
def lamp(n, loc, w, r, col=(1, .56, .22)):
    l = bpy.data.lights.new(n, 'POINT'); l.energy = w; l.shadow_soft_size = r; l.color = col; o = bpy.data.objects.new(n, l); o.location = loc; C.objects.link(o)
for i, (l, w) in enumerate((((-1.9, .3, 1.95), 95), ((2.2, .2, 1.95), 80), ((-.2, -.9, 2.2), 40))): lamp(f'lamp{i}', CM @ Vector(l), w, .13)
lamp('lampPorch', CM @ Vector((1.28, -hy - .42, 1.84)), 60, .05); lamp('lampDock', (1.2, 28.9, .84), 34, .05)

# ---------- camera & render ----------
cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); C.objects.link(co); S.camera = co; EYE = 3.55; HF = 58.
cam.angle = math.radians(HF); cam.clip_start = .5; cam.clip_end = 60000; co.location = (0, 0, EYE); co.rotation_euler = (math.pi / 2, 0, 0); cam.shift_y = .055
S.render.resolution_x, S.render.resolution_y = 2560, 1440
bpy.context.preferences.filepaths.use_relative_paths = False
bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/scene.blend', compress=False); print('SAVED', len(FP))
