# ---------- maples, cherries, pines ----------
m, t, p = new('bark'); co = nd(t, 'ShaderNodeTexCoord').outputs['Object']; n1 = noise(t, stretch(t, co, (11, 11, 4)), 1., 8, .7); c = ramp(t, n1, [(.3, (.040, .034, .028)), (.55, (.105, .092, .075)), (.78, (.20, .185, .155))]); c = mixc(t, ramp(t, noise(t, co, 2.6, 8, .7), [(.52, 0.), (.68, .75)]), c, (.060, .078, .024)); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .88; bp = nd(t, 'ShaderNodeBump'); bp.inputs['Distance'].default_value = .012; t.links.new(n1, bp.inputs['Height']); t.links.new(bp.outputs[0], p.inputs['Normal']); BARK = m
m, t, p = new('pinebark'); co = nd(t, 'ShaderNodeTexCoord').outputs['Object']; n1 = noise(t, stretch(t, co, (16, 16, 7)), 1., 8, .75); t.links.new(ramp(t, n1, [(.35, (.028, .022, .018)), (.55, (.105, .078, .060)), (.75, (.20, .16, .13))]), p.inputs['Base Color']); p.inputs['Roughness'].default_value = .95; bp = nd(t, 'ShaderNodeBump'); bp.inputs['Distance'].default_value = .03; t.links.new(n1, bp.inputs['Height']); t.links.new(bp.outputs[0], p.inputs['Normal']); PBARK = m
def maple_cluster(name, mat, seed, n=7, size=.05, spread=.075):
    """a spray of five-pointed leaves lying in one loose layer, as maples hold them to the light"""
    r = np.random.default_rng(seed); V, F = [], []
    for k in range(n):
        q = r.uniform(0, 6.28); c = np.array([*(np.array([math.cos(q), math.sin(q)]) * spread * math.sqrt(r.random())), r.normal(0, .016)]); N = unit3(np.array([*r.normal(0, .36, 2), 1.])); th = r.uniform(0, 6.28); u = unit3(np.cross(N, [math.cos(th), math.sin(th), .1])); w = np.cross(N, u); s = size * r.uniform(.72, 1.2); i = len(V); V.append(c); an = (-2.15, -1.12, 0., 1.12, 2.15); ln = (.58, .88, 1., .88, .58); va = (-2.8, -1.62, -.56, .56, 1.62, 2.8); vr = (.12, .34, .40, .40, .34, .12); cup = r.uniform(.05, .35)
        pt = lambda a, l: c + s * (u * math.cos(a) * l + w * math.sin(a) * l - N * cup * l * l * .5)
        V += [pt(a, l) for a, l in zip(va, vr)] + [pt(a, l) for a, l in zip(an, ln)]; F += [(i, i + 1 + j, i + 7 + j, i + 2 + j) for j in range(5)]
    return raw(name, V, F, mat, False)
PAL = dict(red=[(.34, .024, .014), (.47, .050, .018), (.56, .095, .022), (.28, .016, .014), (.42, .035, .015)], orange=[(.56, .15, .020), (.64, .23, .030), (.50, .095, .018), (.60, .29, .045), (.44, .06, .015)], gold=[(.62, .35, .045), (.58, .27, .035), (.50, .40, .06), (.42, .36, .055), (.60, .20, .03)], turning=[(.12, .17, .03), (.24, .22, .04), (.46, .24, .035), (.50, .12, .02), (.09, .13, .025)],
    fresh=[(.13, .21, .032), (.17, .25, .042), (.21, .27, .055), (.11, .18, .028)], flush=[(.17, .21, .04), (.24, .17, .05), (.28, .12, .05), (.15, .22, .04)], deep=[(.032, .072, .014), (.050, .100, .020), (.072, .130, .027), (.044, .088, .018)], mid=[(.045, .090, .018), (.068, .122, .026), (.09, .15, .034), (.055, .10, .02)])
CLU = {}
def clusters(pal, big=1.):
    key = (pal, big)
    if key not in CLU: mt = leaf_mat(f'sway_{pal}{int(big * 10)}', PAL[pal], .5, .46); CLU[key] = [maple_cluster(f'mp_{pal}{int(big * 10)}_{i}', mt, 300 + i, 7, .050 * big, .078 * big) for i in range(6)]
    return CLU[key]
def maple(seed, h=4.6, reach=3.6, limbs=6, lean=(0, 0)):
    """forks low, then lifts its limbs in flat, wide layers"""
    r = np.random.default_rng(seed); T_ = Tree([(.27, (.75, 1.75), 7, .92, -.10), (.19, (.30, .75), 5, .82, -.06), (.12, (.11, .28), 3, .8, 0.)], seed); fork = np.array([lean[0] * .35 + r.uniform(-.1, .1), lean[1] * .35, h * .20]); T_.grow(smooth_path([(0, 0, -.35), fork * [.35, .35, .5], fork], .12), .15 * h / 4.6, .115 * h / 4.6, 5)
    for q in range(limbs):
        a = q * 6.2832 / limbs + r.uniform(-.3, .3); u = np.array([math.cos(a), math.sin(a), 0]) ; hh = h * r.uniform(.60, 1.) if q % 2 else h * r.uniform(.42, .72); rr = reach * r.uniform(.75, 1.1) * (1.12 - .45 * hh / h); L_ = np.array([*lean, 0]); T_.grow(smooth_path([fork - [0, 0, .06], fork + u * rr * .16 + L_ * .15 + [0, 0, (hh - fork[2]) * .42], fork + u * rr * .42 + L_ * .4 + [0, 0, (hh - fork[2]) * .78], fork + u * rr * .75 + L_ * .8 + [0, 0, (hh - fork[2]) * .97], fork + u * rr + L_ + [0, 0, (hh - fork[2]) * .98]], .14), .062 * h / 4.6, .010, 0)
    T_.grow(smooth_path([fork - [0, 0, .06], fork + [.12, .1, h * .3], fork + [lean[0] * .5 - .1, lean[1] * .5, h * .56], fork + [lean[0] * .6 + .2, lean[1] * .6, h * .78]], .14), .06 * h / 4.6, .008, 0); return T_
def plant(T_, name, x, y, pal, gap=.055, big=1., rz=0., s=1., keep=1.):
    o = T_.mesh(name + '_wood', BARK); obs = [o]
    if pal:
        P = T_.buds(gap * big, .020, lambda p_: np.clip(.92 + .5 * vn(p_[:, 0] * 1.3 + 5, p_[:, 2] * 1.9 + p_[:, 1], 3), .35, 1) * keep); obs.append(scatter(name + '_leaves', P, rng.uniform(.8, 1.25, len(P)), clusters(pal, big), tilt=.22)); print(name, 'sprays', len(P))
    for q in obs: q.location = (x, y, float(gz(x, y)) - .02); q.rotation_euler = (0, 0, rz); q.scale = (s,) * 3
    return obs
# cherries: blossom in April, and among the first to turn
if SPRING: PM = leaf_mat('sway_petal', [(.90, .70, .77), (.93, .79, .84), (.94, .86, .88), (.91, .75, .81)], .6, .38); HMT = flat('sway_heart', (.55, .16, .22)); BLO = [flower_cluster(f'bloom{i}', PM, HMT, i, 7, .024) for i in range(5)]
def cherry(name, seed, x, y, h, reach, pal, weep=0., rz=0.):
    r = np.random.default_rng(seed); T_ = Tree([(.24, (.8, 1.9), 8, .85, -.15 - .55 * weep), (.16, (.35, .95), 6, .75, -.15 - .5 * weep), (.11, (.12, .34), 4, .7, -.25 * weep)], seed); fork = np.array([.05, .0, h * .26]); T_.grow(smooth_path([(0, 0, -.35), (.08, .03, h * .12), fork], .12), .20 * h / 5, .15 * h / 5, 5)
    for q in range(7): a = q * .8976 + r.uniform(-.25, .25); u = np.array([math.cos(a), math.sin(a), 0]); hh = h * r.uniform(.72, 1.) if q % 2 else h * r.uniform(.55, .8); rr = reach * r.uniform(.8, 1.1); T_.grow(smooth_path([fork - [0, 0, .05], fork + u * rr * .2 + [0, 0, (hh - fork[2]) * .5], fork + u * rr * .5 + [0, 0, (hh - fork[2]) * .9], fork + u * rr * .82 + [0, 0, (hh - fork[2]) * (1. - .10 * weep)], fork + u * rr + [0, 0, (hh - fork[2]) * (.95 - .38 * weep)]], .16), .075 * h / 5, .010, 0)
    if SPRING:
        o = T_.mesh(name + '_wood', BARK); P = T_.buds(.040, .016, lambda p_: np.clip(.95 + .4 * vn(p_[:, 0] * 1.7, p_[:, 2] * 1.7 + p_[:, 1], 3), .4, 1)); q = scatter(name + '_bloom', P, rng.uniform(1.0, 1.55, len(P)), BLO, tilt=1.2); print(name, 'blossom', len(P))
        for k in (o, q): k.location = (x, y, float(gz(x, y)) - .02); k.rotation_euler = (0, 0, rz)
    else: plant(T_, name, x, y, pal, .075, 1.25, rz)
hero = maple(11, 4.7, 3.5, 7, (-1.0, -.5)); plant(hero, 'hero', 2.35, 13.6, by('fresh', 'deep', 'red', None))
left = maple(12, 4.0, 3.3, 6, (.9, -.5)); plant(left, 'left', -8.3, 16.4, by('flush', 'mid', 'orange', None))
for nm, sd, x, y, h, rc, pl in (('b1', 13, -10.6, 27.5, 5.2, 4., by('fresh', 'deep', 'red', None)), ('b2', 14, .6, 27.2, 4.6, 3.6, by('fresh', 'mid', 'gold', None)), ('b3', 15, 5.4, 28.6, 5.4, 4.2, by('flush', 'deep', 'orange', None)), ('b4', 16, -14.8, 33.5, 5.6, 4.3, by('fresh', 'deep', 'turning', None)), ('b5', 17, -5.0, 34.0, 3.9, 3.8, by('fresh', 'mid', 'red', None)), ('b6', 18, 9.4, 19.6, 5., 3.8, by('fresh', 'deep', 'gold', None))): plant(maple(sd, h, rc, 6), nm, x, y, pl, .085, 1.35, sd * 1.3)
cherry('ch1', 21, -7.6, 27.4, 4.4, 3.5, by('', 'deep', 'orange', None), .9); cherry('ch2', 22, -12.6, 21.4, 5., 3.9, by('', 'mid', 'red', None), .15, 1.)
# black pines, trained for generations into layers of cloud
NEED = leaf_mat('sway_needle', [(.034, .072, .022), (.050, .098, .030), (.072, .128, .040), (.10, .155, .052)], .5, .25)
def tuft(name, seed, n=46, ln=.075):
    r = np.random.default_rng(seed); V, F = [], []
    for k in range(n): D = unit3(np.array([*r.normal(0, .62, 2), r.uniform(.25, 1.)])); w = unit3(np.cross(D, r.normal(0, 1, 3))) * .0017; l = ln * r.uniform(.7, 1.1); b0 = np.array([0, 0, r.uniform(-.02, .015)]); i = len(V); V += [b0 - w, b0 + w, b0 + D * l + w * .3, b0 + D * l - w * .3]; F.append((i, i + 1, i + 2, i + 3))
    return raw(name, V, F, NEED, False)
TUF = [tuft(f'tuft{i}', 400 + i) for i in range(6)]
def pine(name, x, y, h, seed, pads, bend=.5, rz=0., s=1.):
    r = np.random.default_rng(seed); z0 = float(gz(x, y)) - .05; T_ = Tree([], seed); tr = smooth_path([(0, 0, -.2), (bend * .5, .05, h * .22), (bend * .25, -.1, h * .45), (-bend * .45, 0, h * .68), (-bend * .1, .05, h * .90)], .1); T_.tube(tr, np.linspace(.115, .035, len(tr)) * h / 3., 9); P = []
    for i, (f_, a, d_, rad) in enumerate(pads):
        j = int(min(.985, f_) * (len(tr) - 1)); c0 = tr[j]; u = np.array([math.cos(a), math.sin(a), 0]); c1 = c0 + u * d_ + [0, 0, .06 * h * r.uniform(.4, 1.)]; T_.tube(smooth_path([c0, c0 + u * d_ * .4 + [0, 0, -.03 * h], c0 + u * d_ * .8 + [0, 0, .02 * h], c1], .08), np.linspace(.036, .012, len(smooth_path([c0, c0 + u * d_ * .4 + [0, 0, -.03 * h], c0 + u * d_ * .8 + [0, 0, .02 * h], c1], .08))) * h / 3., 6)
        for k in range(5): q = r.uniform(0, 6.28); e_ = c1 + np.array([math.cos(q), math.sin(q), .04]) * rad * .75; w_ = smooth_path([c1 - u * d_ * .15 - [0, 0, .03], (c1 + e_) / 2 - [0, 0, .02], e_], .08); T_.tube(w_, np.linspace(.013, .005, len(w_)) * h / 3., 5)
        n = int(620 * rad ** 1.6 * 3.2); q = r.uniform(0, 6.28, n); rr = rad * np.sqrt(r.random(n)) * (1 + .16 * np.sin(q * 3 + i) + .10 * np.sin(q * 7 + 2 * i)); dome_ = .36 * rad * np.sqrt(np.clip(1 - (rr / rad / 1.2) ** 2, 0, 1)); P.append(np.stack([c1[0] + rr * np.cos(q), c1[1] + rr * np.sin(q), c1[2] + dome_ * r.uniform(.55, 1., n) + .03 * vn(rr * np.cos(q) * 6, rr * np.sin(q) * 6, 2)], 1))
    P = np.concatenate(P); o = T_.mesh(name + '_wood', PBARK); q = scatter(name + '_needles', P, r.uniform(.85, 1.3, len(P)), TUF, tilt=.25); print(name, 'tufts', len(P))
    for k in (o, q): k.location = (x, y, z0); k.rotation_euler = (0, 0, rz); k.scale = (s,) * 3
pine('pineisle', ISLE[0] - .1, ISLE[1] + .1, 2.5, 1, [(.42, 2.9, .95, .60), (.56, .2, .95, .62), (.72, 3.4, .75, .52), (.84, .6, .55, .46), (1., 0, .02, .54)], .75, .3)
pine('pineback', -2.3, 28.6, 6.6, 2, [(.34, 3.3, 1.9, 1.15), (.46, .1, 2.0, 1.25), (.57, 2.5, 1.7, 1.05), (.67, -.6, 1.6, 1.10), (.77, 3.6, 1.2, .95), (.86, .5, 1.1, .90), (.93, 2.6, .7, .8), (1., 0, .02, .9)], 1.1)
pine('pineright', 3.9, 22.9, 3.1, 3, [(.38, 3.0, 1., .66), (.52, -.3, .9, .66), (.66, 3.7, .8, .56), (.80, .6, .6, .50), (1., 0, .02, .56)], .6, 2.)
pine('pineleft', -8.8, 23.8, 3.4, 4, [(.36, 0., 1.1, .72), (.5, 2.8, 1., .70), (.64, .5, .85, .60), (.78, 3.8, .7, .54), (1., 0, .02, .60)], -.7, .6)
# the wood behind the garden: evergreen oak and cedar, darker than anything in front
if True:
    OAK = libs('tree_small_02', '_LOD1'); OAK = [o for o in OAK if 'leaves_' not in o.name]; recolour(OAK, .5, .8, 1., by((.30, .46, .36), (.24, .42, .32), (.30, .38, .24), (.26, .34, .26))); P = field(2600, -30, 26, 35.5, 64, lambda x, y, z: np.ones(len(x)), 4.); keep = []
    for q in P:
        if all((q[0] - a[0]) ** 2 + (q[1] - a[1]) ** 2 > 3.0 ** 2 for a in keep): keep.append(q)
    P = np.array(keep); low = np.exp(-((P[:, 0] / P[:, 1] / TH + .16) / .12) ** 2); scatter('wood_oak', P - [0, 0, .3], rng.uniform(1.45, 2.2, len(P)) * (1 - .50 * low), OAK, tilt=.05); print('oaks', len(P))
    FIR = lib('fir_tree_01', [f'fir_tree_01_{k}_LOD2' for k in 'abc']); P = field(420, -44, 30, 48, 90, lambda x, y, z: sm(.30, .10, np.abs(x / y / TH + .22) * -1 + .3), 4.); keep = []
    for q in P:
        if all((q[0] - a[0]) ** 2 + (q[1] - a[1]) ** 2 > 4.2 ** 2 for a in keep) and abs(q[0] / q[1] / TH + .22) > .12: keep.append(q)
    P = np.array(keep) if keep else P[:1]; scatter('wood_cedar', P - [0, 0, .4], rng.uniform(.62, .98, len(P)), FIR, tilt=.03); print('cedars', len(P))
# the ridge: the same oaks and cedars full grown, no two the same green, some of them turning
def varied(objs, tag, cols):
    """copies whose leaves take one of these tints each"""
    out = []; done = {}
    for o in objs:
        q = o.copy(); q.data = o.data.copy(); LIB.objects.link(q); out.append(q)
        for i, mm in enumerate(q.data.materials):
            if not mm: continue
            if mm not in done:
                c = mm.copy(); c.name = f'ridge{tag}_{mm.name}'; done[mm] = c
                if not any(k in mm.name for k in ('bark', 'trunk')):
                    for tt in [c.node_tree] + [n.node_tree for n in c.node_tree.nodes if n.type == 'GROUP' and n.node_tree and False]:
                        shades = [n for n in tt.nodes if n.type == 'TEX_IMAGE' and n.image and n.image.colorspace_settings.name == 'sRGB'] if any(n.type == 'GROUP' for n in tt.nodes) else []
                        r_ = nd(tt, 'ShaderNodeObjectInfo').outputs['Random']; tint = ramp(tt, r_, [(k / max(1, len(cols) - 1), q_) for k, q_ in enumerate(cols)])
                        for bs in [n for n in tt.nodes if n.type in ('BSDF_PRINCIPLED', 'BSDF_TRANSLUCENT')]:
                            i_ = bs.inputs['Base Color' if bs.type == 'BSDF_PRINCIPLED' else 'Color']
                            if i_.links: tt.links.new(mixc(tt, 1., i_.links[0].from_socket, tint, 'MULTIPLY'), i_)
                        for n in shades:                                         # leaves whose shader sits in a group: tint their picture
                            ends = [l.to_socket for l in n.outputs[0].links]; new_ = mixc(tt, 1., n.outputs[0], tint, 'MULTIPLY')
                            for q_ in ends: tt.links.new(new_, q_)
            q.data.materials[i] = done[mm]
    return out
RO = varied(OAK, 'oak', by([(.7, .8, .6), (1.5, 1.5, .9), (.9, 1., .8), (1.9, 1.7, .9), (3.4, 2.1, 3.2), (1.1, 1.2, .9)], [(.7, .8, .7), (1.3, 1.3, .9), (.9, 1., .8), (1.5, 1.4, 1.), (.8, .9, .8), (1.2, 1.2, .9)], [(.8, .85, .7), (3.2, 1.2, .5), (1.1, 1.1, .8), (1.0, .95, .8), (3.8, 1.9, .6), (.9, .95, .8)], [(.8, .8, .8), (1.3, 1., .9), (.9, .9, .9), (1.5, 1.2, 1.1), (.8, .85, .8), (1.1, 1., .9)])); RF = varied(FIR, 'fir', [(.6, .7, .6), (1., 1., .9), (.8, .9, .8), (1.2, 1.2, 1.)])
n = 52000; x, y = rng.uniform(-1100, 950, n), rng.uniform(520, 1500, n); k = np.abs(x) < y * TH / 2 + 30; x, y = x[k], y[k]; z = hill_z(x, y); k = z > 3; x, y, z = x[k], y[k], z[k]; e_ = sm(.05, .35, vn(x / 90., y / 90., 4)) * .75 > rng.random(len(x)); P = np.stack([x, y, z - 1.], 1)
scatter('ridge_oak', P[~e_], rng.uniform(2.0, 3.4, (~e_).sum()), RO, tilt=.08); scatter('ridge_cedar', P[e_], rng.uniform(.75, 1.15, e_.sum()), RF, tilt=.03); print('ridge trees', (~e_).sum(), e_.sum())
