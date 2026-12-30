"""An old lane in Ahmedabad, below a stone temple: blender -b --factory-startup --python india.py -- <assets> <out> [quick]
Built in the frame of the lane: x across it (right), y along it, z up, with the paving at z = 0. Everything is turned to face the camera at the end."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
for f in ('kit.py', 'tree.py'): exec(open(os.path.join(HERE, f), encoding='utf8').read())
EYE = 2.1; TURN = math.radians(9); TER = .45
sys.path  # kit has read the arguments
at_ = lambda t, n: nd(t, 'ShaderNodeAttribute', attribute_name=n).outputs['Fac']
def value(t, n):
    """a switch that bake.py turns on for one layer: LAMP for fixtures, WINDOW for lit rooms"""
    v = nd(t, 'ShaderNodeValue', name=n, label=n); v.outputs[0].default_value = 0.; return v.outputs[0]

# ---------- materials ----------
def stretch(t, v, s): m = nd(t, 'ShaderNodeMapping'); m.inputs['Scale'].default_value = s; t.links.new(v, m.inputs[0]); return m.outputs[0]
def smooth(t, x, a, b): r = nd(t, 'ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); r.inputs[1].default_value, r.inputs[2].default_value = a, b; t.links.new(x, r.inputs[0]); return r.outputs[0]
def plaster(name, tx, scale=.5, tint=(1, 1, 1), sat=1., patch=None, amount=.5, age=1., rough=.9, bump=1.):
    """Lime wash that has stood through many monsoons: patches gone, black streaks from the top, green damp at the foot."""
    m, t, p = new(name); uv = nd(t, 'ShaderNodeTexCoord').outputs['UV']; g = nd(t, 'ShaderNodeNewGeometry'); pos = g.outputs['Position']
    h = nd(t, 'ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = sat; t.links.new(tex(t, tx, 'Diffuse', uv, scale), h.inputs['Color']); c = mixc(t, 1., h.outputs[0], tint, 'MULTIPLY'); hgt = tex(t, tx, 'Displacement', uv, scale)
    c = mixc(t, 1., c, ramp(t, noise(t, pos, .45, 5, .6), [(.3, .72), (.7, 1.22)]), 'MULTIPLY')
    if patch:
        k = smooth(t, noise(t, pos, 1.1, 9, .68), .60 - .12 * amount, .64 - .12 * amount); c = mixc(t, k, c, mixc(t, 1., tex(t, patch, 'Diffuse', uv, .45), (.82, .78, .72), 'MULTIPLY')); hgt = mixc(t, k, hgt, mth(t, 'MULTIPLY', tex(t, patch, 'Displacement', uv, .45), .6))
    run = noise(t, stretch(t, pos, (2.6, 2.6, .16)), 1., 8, .62); fine = noise(t, pos, 3.4, 8, .7)
    top = smooth(t, mth(t, 'ADD', mth(t, 'MULTIPLY', at_(t, 'top'), -.62), mth(t, 'ADD', mth(t, 'MULTIPLY', run, 2.6), mth(t, 'MULTIPLY', fine, .7))), 1.28 - .22 * (age - 1), 2.05 - .30 * (age - 1))
    c = mixc(t, mth(t, 'MULTIPLY', top, min(1., .82 * age)), c, mixc(t, smooth(t, noise(t, pos, 1.5, 7, .66), .47, .62), mixc(t, fine, (.030, .030, .026), (.075, .07, .055)), (.058, .070, .026)))
    foot = smooth(t, mth(t, 'ADD', mth(t, 'MULTIPLY', at_(t, 'foot'), -1.25), mth(t, 'ADD', mth(t, 'MULTIPLY', fine, 1.5), mth(t, 'MULTIPLY', run, .5))), .55, 1.25)
    c = mixc(t, mth(t, 'MULTIPLY', foot, .72 * age), c, mixc(t, noise(t, pos, 1.3, 5), (.075, .066, .044), (.052, .064, .026)))
    nz = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Normal'], nz.inputs[0]); up = mth(t, 'MULTIPLY', smooth(t, nz.outputs[2], .45, .9), ramp(t, fine, [(.3, .95), (.68, .45)]))
    c = mixc(t, mth(t, 'MULTIPLY', up, .9 * age), c, mixc(t, smooth(t, noise(t, pos, 1.9, 7, .65), .46, .60), (.085, .078, .064), (.055, .070, .024)))
    t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = rough; p.inputs['Specular IOR Level'].default_value = .2
    b = nd(t, 'ShaderNodeBump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = .03; t.links.new(mth(t, 'ADD', hgt, mth(t, 'MULTIPLY', fine, .35)), b.inputs['Height']); t.links.new(b.outputs[0], p.inputs['Normal']); M[name] = m; return m
plaster('ochre', 'rough_plaster_broken', .42, (1.45, 1.27, 1.02), .74, 'concrete_wall_003', .6)
plaster('cream', 'concrete_wall_003', .4, (1.0, .90, .70), 1.1, 'rough_plaster_broken', .7, 1.4)
plaster('terra', 'red_plaster_weathered', .4, (1.32, 1.02, .78), .80, 'cracked_concrete_wall', .75, 1.5)
plaster('rose', 'peeling_painted_wall', .45, (1.10, .98, .90), .62, 'cracked_concrete_wall', .3)
plaster('blue', 'blue_plaster_weathered', .4, (.98, .84, .92), .42, 'concrete_wall_003', .8, 1.5)
plaster('white', 'concrete_wall_003', .4, (.95, .95, .92), .6, 'cracked_concrete_wall', .55, 1.5)
plaster('grey', 'cracked_concrete_wall', .4, (.8, .78, .72), .6, 'worn_mossy_plasterwall', .7, 1.5)
plaster('mossy', 'worn_mossy_plasterwall', .55, (1.0, .93, .78), .95, 'worn_mossy_plasterwall', .55, 1.5)
plaster('steps', 'cracked_concrete_wall', .6, (.62, .57, .49), .8, 'worn_mossy_plasterwall', .4, .9)
M['wood'] = surf('wood', 'old_planks_02', .7, (.42, .30, .21), .75, var=.22, spec=.2); M['woodlit'] = surf('woodlit', 'old_planks_02', .8, (.75, .52, .35), .8, var=.3, spec=.2); M['door'] = surf('door', 'weathered_peeling_timber', .8, (.80, .66, .50), .5, var=.2)
for n, c in (('shutgreen', (.62, .80, .66)), ('shutblue', (.55, .74, .92)), ('shutbrown', (.82, .58, .42))): M[n] = surf(n, 'weathered_peeling_timber', .9, c, .45, var=.2)
M['end'] = flat('end', (.10, .07, .05)); M['iron'] = flat('iron', (.035, .032, .03), .55, .4); M['black'] = flat('black', (.012, .012, .013), .45); M['rubber'] = flat('rubber', (.02, .02, .02), .8); M['steel'] = flat('steel', (.55, .55, .55), .3, .9); M['gold'] = flat('gold', (.80, .50, .10), .34, .25); M['hollow'] = flat('hollow', (.055, .030, .018), 1.); M['hollow'].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0; M['clay'] = flat('clay', (.33, .13, .065), .85); M['tin'] = surf('tin', 'worn_corrugated_iron', .8, (.55, .52, .5), .7); M['paintgreen'] = flat('paintgreen', (.025, .06, .035), .4)
# clay tiles: laid one by one below, so the colour is per tile
m, t, p = new('tile'); pos = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; r_ = at_(t, 'tr'); n1 = noise(t, pos, 5., 8, .7)
c = ramp(t, r_, [(0, (.085, .040, .028)), (.3, (.175, .066, .038)), (.65, (.25, .095, .050)), (.9, (.31, .135, .075)), (1, (.36, .20, .13))]); c = mixc(t, 1., c, ramp(t, n1, [(.25, .55), (.75, 1.3)]), 'MULTIPLY')
c = mixc(t, mth(t, 'MULTIPLY', smooth(t, noise(t, pos, .9, 8, .7), .50, .66), .75), c, (.040, .036, .028)); c = mixc(t, mth(t, 'MULTIPLY', smooth(t, noise(t, pos, 1.7, 8, .7), .60, .72), .6), c, (.06, .07, .025)); c = mixc(t, at_(t, 'gapdark'), c, (.012, .010, .008))
t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .82; b_ = nd(t, 'ShaderNodeBump'); b_.inputs['Distance'].default_value = .008; t.links.new(n1, b_.inputs['Height']); t.links.new(b_.outputs[0], p.inputs['Normal']); M['tile'] = m
# paving: every slab has its own colour and level; 'pool' is how low it lies, for the puddles
m, t, p = new('paving'); pos = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; r_ = at_(t, 'slab'); jt = at_(t, 'joint'); n1 = noise(t, pos, 7., 10, .7); n2 = noise(t, pos, 1.2, 8, .65)
c = tex(t, 'sandstone_cracks', 'Diffuse', pos, .55); h = nd(t, 'ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = .32; t.links.new(c, h.inputs['Color']); c = mixc(t, .55, h.outputs[0], tex(t, 'concrete_floor_worn_001', 'Diffuse', pos, .5))
c = mixc(t, 1., c, ramp(t, r_, [(0, (.44, .39, .33)), (.35, (.62, .57, .50)), (.7, (.74, .68, .59)), (1, (.60, .59, .56))]), 'MULTIPLY'); c = mixc(t, 1., c, ramp(t, n1, [(.25, .62), (.75, 1.28)]), 'MULTIPLY'); c = mixc(t, 1., c, ramp(t, n2, [(.3, .66), (.7, 1.2)]), 'MULTIPLY')
c = mixc(t, mth(t, 'MULTIPLY', jt, .92), c, mixc(t, smooth(t, n2, .48, .60), (.060, .050, .038), (.052, .060, .024))); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .8; p.inputs['Specular IOR Level'].default_value = .25
b_ = nd(t, 'ShaderNodeBump'); b_.inputs['Distance'].default_value = .012; t.links.new(mth(t, 'ADD', n1, tex(t, 'sandstone_cracks', 'Displacement', pos, .55)), b_.inputs['Height']); t.links.new(b_.outputs[0], p.inputs['Normal']); M['paving'] = m
# temple stone
m, t, p = new('sand'); g = nd(t, 'ShaderNodeNewGeometry'); pos = g.outputs['Position']; c = tex(t, 'sandstone_blocks_05', 'Diffuse', pos, .32, True); h = nd(t, 'ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = .75; t.links.new(c, h.inputs['Color']); c = mixc(t, 1., h.outputs[0], (1.18, .98, .76), 'MULTIPLY')
run = noise(t, stretch(t, pos, (1.6, 1.6, .10)), 1., 8, .65); c = mixc(t, mth(t, 'MULTIPLY', smooth(t, run, .50, .68), .62), c, (.055, .050, .042)); c = mixc(t, 1., c, ramp(t, noise(t, pos, .35, 6), [(.3, .75), (.7, 1.2)]), 'MULTIPLY')
t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .9; b_ = nd(t, 'ShaderNodeBump'); b_.inputs['Distance'].default_value = .06; t.links.new(mth(t, 'ADD', noise(t, pos, 6., 8, .7), tex(t, 'sandstone_blocks_05', 'Displacement', pos, .32, True)), b_.inputs['Height']); t.links.new(b_.outputs[0], p.inputs['Normal']); M['sand'] = m
# lit rooms: a warm wall behind a curtain. 'WINID' carries which room it is, so rooms light up and go dark one at a time
m, t, p = new('room'); uv = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(nd(t, 'ShaderNodeTexCoord').outputs['UV'], uv.inputs[0]); rn = at_(t, 'rnd'); p.inputs['Base Color'].default_value = (.022, .020, .018, 1); p.inputs['Roughness'].default_value = .35
fold = mth(t, 'ADD', .72, mth(t, 'MULTIPLY', mth(t, 'SINE', mth(t, 'ADD', mth(t, 'MULTIPLY', uv.outputs[0], 46.), mth(t, 'MULTIPLY', rn, 40.))), .16)); fall = mth(t, 'ADD', .55, mth(t, 'MULTIPLY', uv.outputs[1], .5)); half = ramp(t, mth(t, 'ABSOLUTE', mth(t, 'SUBTRACT', uv.outputs[0], .5)), [(.05, 1.35), (.16, .8), (.5, .62)])
p.inputs['Emission Color'].default_value = (1, 1, 1, 1); t.links.new(mth(t, 'MULTIPLY', value(t, 'WINDOW'), mth(t, 'MULTIPLY', mth(t, 'MULTIPLY', fold, fall), mth(t, 'MULTIPLY', half, 2.6))), p.inputs['Emission Strength'])
hs = lambda k: mth(t, 'FRACT', mth(t, 'MULTIPLY', mth(t, 'SINE', mth(t, 'MULTIPLY', rn, k)), 437.5)); wid = nd(t, 'ShaderNodeCombineColor', name='WINID'); t.links.new(hs(12.9), wid.inputs[0]); t.links.new(hs(78.2), wid.inputs[1]); wid.inputs[2].default_value = 1.; M['room'] = m
m, t, p = new('bulb'); p.inputs['Base Color'].default_value = (.7, .68, .6, 1); p.inputs['Emission Color'].default_value = (1., .62, .28, 1); t.links.new(mth(t, 'MULTIPLY', value(t, 'LAMP'), 34.), p.inputs['Emission Strength']); M['bulb'] = m
def cloth(name, col, col2=None, k=60.):
    m, t, p = new('sway_' + name); v = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(nd(t, 'ShaderNodeTexCoord').outputs['UV'], v.inputs[0]); c = mixc(t, mth(t, 'GREATER_THAN', v.outputs[1], .86) if col2 else 0., col, col2 or col); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .9
    tr = nd(t, 'ShaderNodeBsdfTranslucent'); t.links.new(c, tr.inputs[0]); mx = nd(t, 'ShaderNodeMixShader'); mx.inputs[0].default_value = .35; t.links.new(p.outputs[0], mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL').inputs[0]); M[name] = m
for q in (('saffron', (.72, .22, .02)), ('sareered', (.38, .035, .05), (.65, .40, .08)), ('sareeblue', (.05, .13, .28), (.62, .50, .20)), ('sareegreen', (.06, .20, .10), (.60, .42, .1)), ('sheet', (.62, .60, .55)), ('mustard', (.52, .32, .06), (.4, .05, .05)), ('pink', (.55, .22, .28))): cloth(*q)

# ---------- builders ----------
class Lane(B):
    """kit's builder, plus how far each corner is below the top and above the foot of its wall, for the weathering"""
    def add(s, mat, vs, fs, uvs, smooth=False, top=None, foot=None):
        super().add(mat, vs, fs, uvs, smooth); d = s.d[mat]; n = len(vs); d.setdefault('t', []).extend(top if top is not None else [9.] * n); d.setdefault('b', []).extend(foot if foot is not None else [9.] * n)
    def make(s, name, mw=Matrix.Identity(4)):
        obs = super().make(name, mw)
        for o, d in zip(obs, s.d.values()):
            for k, a in (('t', 'top'), ('b', 'foot')): o.data.attributes.new(a, 'FLOAT', 'POINT').data.foreach_set('value', np.array(d[k], 'f4'))
        return obs
def tube(b, mat, pts, r, seg=6, closed=False):
    P = np.array(pts, float); n = len(P); T = unit3(np.roll(P, -1, 0) - np.roll(P, 1, 0)) if closed else unit3(np.gradient(P, axis=0)); a = np.array([.13, .31, .94]) if abs(T[:, 2]).mean() < .7 else np.array([.94, .31, .13]); U = unit3(np.cross(T, a)); Wd = np.cross(T, U); th = np.arange(seg) / seg * 6.2832; r = np.broadcast_to(r, n)
    V = (P[:, None] + r[:, None, None] * (np.cos(th)[None, :, None] * U[:, None] + np.sin(th)[None, :, None] * Wd[:, None])).reshape(-1, 3); F = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) % n * seg + (j + 1) % seg, (i + 1) % n * seg + j) for i in range(n if closed else n - 1) for j in range(seg)]
    b.add(mat, V, F, [[(j / seg * .2, i * .1) for i, j in ((0, 0), (0, 1), (1, 1), (1, 0))]] * len(F), True)
def lathe(b, mat, c, prof, seg=16, s=1., ribs=0, rib=.0):
    c = np.array(c, float); V = []; th = np.arange(seg) / seg * 6.2832
    for r, z in prof:
        k = 1 + rib * np.cos(th * ribs) if ribs else np.ones(seg); V += [(c[0] + r * s * q * math.cos(a), c[1] + r * s * q * math.sin(a), c[2] + z * s) for a, q in zip(th, k)]
    F = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(len(prof) - 1) for j in range(seg)]; b.add(mat, V, F, [[(V[k][0] + V[k][1], V[k][2]) for k in f] for f in F], True)
def slab_poly(b, mat, pts, o, u, v, w):
    """a cut-out board: outline pts in the plane (u, v) from o, thickness along w"""
    o, u, v, w = (Vector(q) for q in (o, u, v, w)); n = len(pts); A_ = [o + u * x + v * y for x, y in pts]; V = A_ + [q + w for q in A_]; F = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    uv = lambda i: (pts[i % n][1], pts[i % n][0] + (i >= n) * .05); b.add(mat, V, F, [[uv(i) for i in f] for f in F])
FACES = {'-y': lambda x0, x1, y0, y1: ((x0, y0), (x1, y0)), '+x': lambda x0, x1, y0, y1: ((x1, y0), (x1, y1)), '-x': lambda x0, x1, y0, y1: ((x0, y1), (x0, y0)), '+y': lambda x0, x1, y0, y1: ((x1, y1), (x0, y1))}
class Wall:
    """A wall with real openings. u runs along it, z is height; put() places boxes on it by (u, out, z)."""
    def __init__(s, b, mat, p0, p1, z0, z1, ops=(), depth=.2, foot=None, gable=0.):
        s.b = b; s.p0 = Vector((*p0, 0)); d = Vector((*p1, 0)) - s.p0; s.L = d.length; s.d = d / s.L; s.n = Vector((s.d.y, -s.d.x, 0)); s.rot = Euler((0, 0, math.atan2(s.d.y, s.d.x))); off = rnd.random() * 9; foot = z0 if foot is None else foot; s.z1 = z1
        us = sorted({0., s.L, *[q for o in ops for q in o[:2]]}); zs = sorted({z0, z1, *[q for o in ops for q in o[2:4]]}); pt = lambda u, z, k=0.: s.p0 + s.d * u - s.n * k + Vector((0, 0, z))
        def quad(q, uv, zz): b.add(mat, q, [(0, 1, 2, 3)], [uv], top=[z1 - z + (2.2 if gable else 0) for z in zz], foot=[z - foot for z in zz])
        for u0, u1 in zip(us, us[1:]):
            for a, c in zip(zs, zs[1:]):
                um, zm = (u0 + u1) / 2, (a + c) / 2
                if any(o[0] < um < o[1] and o[2] < zm < o[3] for o in ops): continue
                quad([pt(u0, a), pt(u1, a), pt(u1, c), pt(u0, c)], [(u0 + off, a), (u1 + off, a), (u1 + off, c), (u0 + off, c)], (a, a, c, c))
        for u0, u1, a, c in [o[:4] for o in ops]:
            for q, l in ((((u0, a), (u0, c)), 1), (((u1, c), (u1, a)), 1), (((u0, c), (u1, c)), 0), (((u1, a), (u0, a)), 0)):
                (ua, za), (ub, zb) = q; quad([pt(ua, za), pt(ub, zb), pt(ub, zb, depth), pt(ua, za, depth)], [(za if l else ua, 0), (zb if l else ub, 0), (zb if l else ub, depth), (za if l else ua, depth)], (za, zb, zb, za))
        if gable: b.add(mat, [pt(0, z1), pt(s.L, z1), pt(s.L / 2, z1 + gable)], [(0, 1, 2)], [[(off, z1), (s.L + off, z1), (s.L / 2 + off, z1 + gable)]], top=[2.2, 2.2, .3])
    def at(s, u, out, z): return s.p0 + s.d * u + s.n * out + Vector((0, 0, z))
    def put(s, mat, u, out, z, size, jit=0.): s.b.box(mat, s.at(u, out, z), size, s.rot, jit)
    def room(s, u0, u1, a, c, out=-.19):
        s.b.add('room', [s.at(u0, out, a), s.at(u1, out, a), s.at(u1, out, c), s.at(u0, out, c)], [(0, 1, 2, 3)], [[(0, 0), (1, 0), (1, 1), (0, 1)]])
    def window(s, u0, u1, a, c, shut='shutbrown', open_=.0, bars=True, shade=None):
        w, h, u, z = u1 - u0, c - a, (u0 + u1) / 2, (a + c) / 2; s.room(u0, u1, a, c)
        for q in (u0 + .035, u1 - .035): s.put('wood', q, -.12, z, (.07, .08, h))
        for q in (a + .035, c - .035): s.put('wood', u, -.12, q, (w - .14, .08, .07))
        s.put('wood', u, -.13, z, (.05, .05, h - .14)); s.put('steps', u, .03, a - .035, (w + .16, .16, .07), .004)
        if bars:
            for k in range(1, int(w / .13)): s.put('iron', u0 + k * w / int(w / .13), -.07, z, (.014, .014, h - .1))
        if shut:
            for sg in (-1, 1):
                an = (1 - open_) * 0 + open_ * 1.9 * rnd.uniform(.8, 1.1); ww = w / 2 - .04; hx = u + sg * (w / 2 - .02); e = Euler((0, 0, s.rot.z + sg * an if open_ else s.rot.z)); R = e.to_matrix(); base = s.at(hx, .0 if open_ else -.05, z); s.b.box(shut, base + R @ Vector((-sg * ww / 2, 0, 0)), (ww, .035, h - .06), e)
                for k in range(3): s.b.box(shut, base + R @ Vector((-sg * ww / 2, -.024, -h / 2 + .12 + k * (h - .24) / 2)), (ww - .02, .02, .09), e)
        if shade:
            q0, q1 = s.at(u0 - .2, 0, c + .28), s.at(u1 + .2, 0, c + .28); o0, o1 = s.at(u0 - .2, .55, c + .12), s.at(u1 + .2, .55, c + .12); up = Vector((0, 0, .06)); V = [q0, q1, o1, o0] + [k + up for k in (q0, q1, o1, o0)]; b_ = [(0, 1, 2, 3), (7, 6, 5, 4), (3, 2, 6, 7), (0, 3, 7, 4), (2, 1, 5, 6)]; s.b.add(shade, V, b_, [[(0, 0), (w, 0), (w, .5), (0, .5)]] * 5, top=[.1] * 8)
    def door(s, u0, u1, a, c, mat='door', lit=False):
        w, h, u, z = u1 - u0, c - a, (u0 + u1) / 2, (a + c) / 2
        for q in (u0 + .06, u1 - .06): s.put('wood', q, -.05, z, (.12, .14, h))
        s.put('wood', u, -.05, c - .07, (w, .16, .14)); s.put('wood', u, .02, c + .06, (w + .3, .12, .1))
        for sg in (-1, 1):
            x = u + sg * (w - .24) / 4; ww = (w - .24) / 2 - .01; s.put(mat, x, -.14, z - .06, (ww, .05, h - .14))
            for k in range(3): s.put(mat, x, -.108, a + (k + .5) * (h - .2) / 3 + .02, (ww - .14, .02, (h - .2) / 3 - .13))
            s.put('gold', u + sg * .06, -.09, a + h * .48, (.02, .03, .12))
def rough_box(b, mat, x0, x1, y0, y1, z0, z1, rad=.05, amp=.014, res=.09, foot=None, sides='xXyYZ', wob=0.):
    """masonry with worn, rounded edges and an uneven face"""
    foot = z0 if foot is None else foot; lo, hi = np.array([x0, y0, z0]), np.array([x1, y1, z1]); rad = min(rad, *((hi - lo) / 2.01)); off = rnd.random() * 9
    def axis(a, c): n = max(1, int((c - a) / res)); e = np.array([0, .25, .6, 1.]) * rad; return np.unique(np.round(np.r_[a + e, np.linspace(a + rad, c - rad, n + 1), c - e], 5))
    ax = [axis(lo[k], hi[k]) for k in range(3)]
    for f in sides:
        k = 'xyz'.index(f.lower()); up = f.isupper(); i, j = [(1, 2), (0, 2), (0, 1)][k]; U, V = np.meshgrid(ax[i], ax[j], indexing='ij'); P = np.zeros((*U.shape, 3)); P[..., i] = U; P[..., j] = V; P[..., k] = hi[k] if up else lo[k]
        In = np.clip(P, lo + rad, hi - rad); In[..., 2] = np.clip(P[..., 2], lo[2], hi[2] - rad); N = unit3(P - In); q = In + N * rad; s1 = q[..., 0] + q[..., 1] * .73; w = amp * (fbm(s1 * 1.4 + off, q[..., 2] * 1.4 + q[..., 0], 1) + .35 * vn(s1 * 9 + off, q[..., 2] * 9 + q[..., 1] * 3, 5)); q = q + N * w[..., None]
        if wob: q[..., 2] += wob * vn(s1 * .5 + off, .3, 2) * (q[..., 2] - lo[2]) / (hi[2] - lo[2])
        a, c = U.shape; idx = np.arange(a * c).reshape(a, c); F = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)
        if (k == 0) != up: F = F[:, ::-1]
        if k == 1: pass
        Q = q.reshape(-1, 3); uv = np.stack([Q[:, i] + off, Q[:, j]], 1); b.add(mat, Q, F.tolist(), [[tuple(uv[m_]) for m_ in g_] for g_ in F], True, (hi[2] - Q[:, 2]).tolist(), (Q[:, 2] - foot).tolist())
def tiles(name, o, u, v, L, H, seed=0, tw=.235, th=.30, sag=.03):
    """country tiles: o eave corner, u along the eave, v up the slope (unit vectors). Rounded rolls in overlapping rows, none quite level."""
    r = np.random.default_rng(seed + 1000); o, u, v = (np.array(q, float) for q in (o, u, v)); n = np.cross(u, v); n = n if n[2] > 0 else -n; nu, nv = int(L / tw) + 1, int(H / th) + 1; a = (np.arange(nu * 8 + 1) / 8).clip(0, nu - 1e-4); fr = np.array([0, .04, .5, .96]); c = np.r_[(np.arange(nv)[:, None] + fr).ravel(), nv - 1e-4]
    Uu, Vv = np.meshgrid(a, c, indexing='ij'); iu, iv = np.floor(Uu).astype(int), np.floor(Vv).astype(int); fu, fv = Uu - iu, Vv - iv; lift = r.normal(0, .006, (nu + 1, nv + 1)); skew = r.normal(0, .012, (nu + 1, nv + 1)); z = .045 * np.sin(np.pi * np.clip(fu * 1.12 - .06, 0, 1)) ** .7 + .038 * (1 - fv) + lift[iu, iv]; z = np.where((fv <= 0) & (iv > 0), .045 * np.sin(np.pi * np.clip(fu * 1.12 - .06, 0, 1)) ** .7 + lift[iu, iv - 1], z)
    uu, vv = Uu * tw + skew[iu, iv] * fv, Vv * th; dip = -sag * np.sin(np.pi * np.clip(uu / L, 0, 1)) * np.sin(np.pi * np.clip(vv / H, 0, 1)) + .02 * vn(uu * .8 + seed, vv * .8, 2); P = o + uu[..., None] * u + vv[..., None] * v + (z + dip)[..., None] * n
    tr = np.clip(r.beta(2.2, 2.4, (nu + 1, nv + 1)) + .12 * r.normal(0, 1, (nu + 1, 1)), 0, 1)[iu, iv]; gap = np.clip(1 - np.minimum(fu, 1 - fu) / .06, 0, 1) * .8; return grid(name, P[..., 0], P[..., 1], P[..., 2], M['tile'], dict(tr=tr, gapdark=gap))
def floor(name, x0, x1, y0, y1, z0, res, seed, wx=(.42, .66), wy=(.34, .52), low=None, tilt=1., drop=None):
    """flagstones in courses across the lane; low(x, y) is the lie of the ground"""
    r = np.random.default_rng(seed); x, y = np.arange(x0, x1 + res, res), np.arange(y0, y1 + res, res); X, Y = np.meshgrid(x, y, indexing='ij'); Xw = X + .03 * vn(X * 2.1, Y * 2.1, 1) + .008 * vn(X * 11, Y * 11, 3); Yw = Y + .035 * vn(X * 1.6 + 9, Y * 1.6, 2) + .008 * vn(X * 12 + 5, Y * 12, 4)
    ys = [y0 - .3]
    while ys[-1] < y1 + .5: ys.append(ys[-1] + r.uniform(*wy))
    ys = np.array(ys); row = np.clip(np.searchsorted(ys, Yw) - 1, 0, len(ys) - 2); dy = np.minimum(Yw - ys[row], ys[row + 1] - Yw); col = np.zeros_like(row); dx = np.zeros_like(X); fx = np.zeros_like(X); base = 0; sid = np.zeros_like(row)
    for k in range(len(ys) - 1):
        m_ = row == k; xs = [x0 - r.uniform(.1, .7)]
        while xs[-1] < x1 + .5: xs.append(xs[-1] + r.uniform(*wx))
        xs = np.array(xs); c = np.clip(np.searchsorted(xs, Xw[m_]) - 1, 0, len(xs) - 2); dx[m_] = np.minimum(Xw[m_] - xs[c], xs[c + 1] - Xw[m_]); sid[m_] = base + c; fx[m_] = (Xw[m_] - xs[c]) / (xs[c + 1] - xs[c]) - .5; base += len(xs)
    rr = r.random(base); hh = r.normal(0, .0045, base) * tilt; tx, ty = r.normal(0, .006, base) * tilt, r.normal(0, .005, base) * tilt; e = np.minimum(np.maximum(dx, 0), np.maximum(dy, 0)); fy = (Yw - ys[row]) / (ys[row + 1] - ys[row]) - .5; lie = low(X, Y) if low else 0. * X
    z = hh[sid] + tx[sid] * fx + ty[sid] * fy - .016 * np.exp(-e / .013) + .0035 * fbm(X * 4, Y * 4, 5) + lie; pool = np.clip(.5 - (z + .004) / .06, .02, 1)
    if drop: z = z + drop(Y + .02 * vn(X * 1.7, Y * 0, 8)); pool = np.where(Y > SLANT, np.minimum(pool, .11), pool)  # water runs off the slope
    return grid(name, X, Y, z0 + z, M['paving'], dict(slab=rr[sid], joint=np.exp(-(e / .013) ** 1.5) * (.8 + .2 * vn(X * .9, Y * .9, 6)), pool=pool))

# ---------- a house ----------
SHUT = ('shutgreen', 'shutblue', 'shutbrown', 'shutbrown')
def house(b, x0, x1, y0, y1, z0, h, mat, roof='flat', faces=('-y',), fl=2.9, seed=0, plan=None, par=.75, rise=1.6, door=None, over=.45, shade=True, detail=True):
    """roof: 'flat' with a parapet, 'x' or 'y' for tiles with the ridge along that axis"""
    global rnd
    keep = rnd; rnd = random.Random(900 + seed); z1 = z0 + h; W = {}
    for f in ('-y', '+x', '-x', '+y'):
        p0, p1 = FACES[f](x0, x1, y0, y1); L = math.dist(p0, p1); ops = []; kinds = []; gable = rise if (roof == 'x' and f in ('+x', '-x')) or (roof == 'y' and f in ('-y', '+y')) else 0
        if f in faces:
            for k in range(max(1, int(h / fl + .25))):
                a = z0 + k * fl; n = max(1, int(L / rnd.uniform(1.9, 2.5))); s = L / n
                for q in range(n):
                    uc = (q + .5) * s + rnd.uniform(-.12, .12); w = rnd.choice((.8, .95, 1.1)); is_door = k == 0 and door == f and q == n // 2
                    if not is_door and rnd.random() < .08: continue
                    if is_door: ops.append((uc - .6, uc + .6, a + .3, a + 2.45)); kinds.append('door')
                    elif a + 2.35 < z1 - .1: ops.append((uc - w / 2, uc + w / 2, a + .95, a + 2.3)); kinds.append('win')
        wl = W[f] = Wall(b, mat, p0, p1, z0, z1, ops, gable=gable)
        for o, k in zip(ops, kinds):
            if k == 'door': wl.door(*o)
            else: wl.window(*o, shut=rnd.choice(SHUT), open_=rnd.choice((0, 0, 1, 1, .6)), bars=detail, shade=rnd.choice((mat, 'steps', 'tin')) if shade and rnd.random() < .6 else None)
        if f in faces and h > fl * 1.5: wl.put('steps', L / 2, .04, z0 + fl - .05, (L + .08, .10, .10), .004)
    if roof == 'flat':
        t_ = .16
        for q in ((x0 - .05, x1 + .05, y0 - .05, y0 + t_), (x0 - .05, x1 + .05, y1 - t_, y1 + .05), (x0 - .05, x0 + t_, y0 + t_, y1 - t_), (x1 - t_, x1 + .05, y0 + t_, y1 - t_)): rough_box(b, mat if par < 1 else 'grey', *q, z1 - .02, z1 + par, .035, .010, .25, wob=.03)
        b.add('steps', [(x0, y0, z1 + .02), (x1, y0, z1 + .02), (x1, y1, z1 + .02), (x0, y1, z1 + .02)], [(0, 1, 2, 3)], [[(0, 0), (4, 0), (4, 4), (0, 4)]])
    else:
        ax = 0 if roof == 'x' else 1; w = ((y1 - y0) if ax == 0 else (x1 - x0)) / 2; L = ((x1 - x0) if ax == 0 else (y1 - y0)) + 2 * over; sl = math.hypot(w, rise); H = sl * (1 + over / w); cs, sn = w / sl, rise / sl; drop = over * rise / w
        for k, sg in enumerate((1, -1)):
            if ax == 0: o = (x0 - over, (y0 - over) if sg > 0 else (y1 + over), z1 - drop + .05); u = (1, 0, 0); v = (0, sg * cs, sn)
            else: o = ((x0 - over) if sg > 0 else (x1 + over), y0 - over, z1 - drop + .05); u = (0, 1, 0); v = (sg * cs, 0, sn)
            tiles(f'roof{seed}_{k}', o, u, v, L, H, seed * 2 + k); O, U_, V_ = Vector(o), Vector(u), Vector(v); dn = Vector((0, 0, -.06)); q = [O + dn, O + U_ * L + dn, O + U_ * L + V_ * H + dn, O + V_ * H + dn]; b.add('wood', q, [(0, 1, 2, 3)], [[(0, 0), (L, 0), (L, H), (0, H)]])
            for i in range(int(L / .6) + 1): e = O + U_ * min(L - .04, i * .6 + .04) + dn * 1.8; b.log('wood', e, e + V_ * min(H, 1.2), .035, 6, 'end', .02)
        mid = ((y0 + y1) if ax == 0 else (x0 + x1)) / 2; a0 = (x0 if ax == 0 else y0) - over; n = int(L / .38)
        for i in range(n): c0 = a0 + i * L / n; q = lambda s: ((s, mid, z1 + rise + .05 + .015 * (i % 2)) if ax == 0 else (mid, s, z1 + rise + .05 + .015 * (i % 2))); tube(b, 'clay', [q(c0), q(c0 + L / n + .03)], .115, 10)
    rnd = keep; return W
def balustrade(b, mat, x0, x1, y, z, h=.62, axis='x'):
    """moulded parapet balusters between two rails"""
    L = x1 - x0; p = lambda s, o_, zz: (x0 + s, y + o_, zz) if axis == 'x' else (y + o_, x0 + s, zz); sz = lambda a, w_, hh: (a, w_, hh) if axis == 'x' else (w_, a, hh)
    b.box(mat, p(L / 2, 0, z + .04), sz(L, .20, .08), None, .003); b.box(mat, p(L / 2, 0, z + h - .05), sz(L, .24, .10), None, .004); n = max(2, int(L / .24))
    for i in range(n): lathe(b, mat, p((i + .5) * L / n, 0, z + .08), [(.055, 0), (.04, .03), (.065, .12), (.075, .2), (.045, .30), (.035, .36), (.055, .40), (.06, h - .18)], 10)
exec(open(os.path.join(HERE, 'india_scene.py'), encoding='utf8').read())
