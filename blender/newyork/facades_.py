# ---------- real fronts for the buildings near enough to read: windows set back in the wall, sashes, sills, blinds, balconies ----------
def warmth(t, c): return ramp(t, c, [(0, (1., .50, .20)), (.45, (1., .60, .29)), (.75, (1., .70, .42)), (.93, (1., .82, .62)), (1, (.62, .78, 1.))])
def pane(name, tint, office, ior=2.0, rough=.03):
    """a window: dark room, blind or curtains by chance, a sheet of glass in front, and a lamp somewhere inside in the evening"""
    m, t, p = new(name); uv = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(nd(t, 'ShaderNodeTexCoord').outputs['UV'], uv.inputs[0]); x, y = uv.outputs[0], uv.outputs[1]
    s = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(nd(t, 'ShaderNodeAttribute', attribute_name='wa').outputs['Vector'], s.inputs[0]); a, b, c = s.outputs; on = at(t, 'lit'); rn = at(t, 'rnd')
    drop = mth(t, 'MULTIPLY', mth(t, 'SUBTRACT', b, .42), 1.5 if not office else 1.1); bl = mth(t, 'GREATER_THAN', y, mth(t, 'SUBTRACT', 1., drop))
    side = mth(t, 'MULTIPLY', mth(t, 'LESS_THAN', b, .30 if not office else 0.), mth(t, 'GREATER_THAN', mth(t, 'ABSOLUTE', mth(t, 'SUBTRACT', x, .5)), mth(t, 'ADD', .18, mth(t, 'MULTIPLY', c, .25)))); cloth = mth(t, 'MAXIMUM', bl, side)
    v = nd(t, 'ShaderNodeCombineXYZ'); t.links.new(mth(t, 'ADD', mth(t, 'MULTIPLY', x, 2.2), mth(t, 'MULTIPLY', a, 91.)), v.inputs[0]); t.links.new(mth(t, 'ADD', mth(t, 'MULTIPLY', y, 2.6), mth(t, 'MULTIPLY', c, 57.)), v.inputs[1]); things = noise(t, v.outputs[0], 1.3, 3, .6)
    fab = ramp(t, a, [(0, (.30, .275, .235)), (.5, (.42, .40, .36)), (.8, (.20, .19, .18)), (1, (.36, .29, .22))]); room = mixc(t, things, tuple(q * .35 for q in tint), tuple(q * 1.5 for q in tint))
    t.links.new(mixc(t, cloth, room, mixc(t, .45 if office else .12, fab, tint)), p.inputs['Base Color']); p.inputs['Roughness'].default_value = .6; p.inputs['Specular IOR Level'].default_value = .1; p.inputs['Coat Weight'].default_value = 1.; p.inputs['Coat Roughness'].default_value = rough; p.inputs['Coat IOR'].default_value = ior
    power = mth(t, 'ADD', .10, mth(t, 'MULTIPLY', mth(t, 'POWER', a, 2.6), 1.9)); glowy = mixc(t, cloth, mixc(t, 1., ramp(t, things, [(.32, .12), (.60, 1.)]), ramp(t, y, [(0, .35), (.7, .8), (1, 1.15)]), 'MULTIPLY'), (.42, .40, .36))
    e = mixc(t, 1., glowy, warmth(t, c) if not office else ramp(t, c, [(0, (1., .66, .36)), (.6, (1., .76, .50)), (1, (.95, .92, .85))]), 'MULTIPLY'); t.links.new(e, p.inputs['Emission Color']); t.links.new(mth(t, 'MULTIPLY', mth(t, 'MULTIPLY', switch(t, 'WINDOW'), on), power), p.inputs['Emission Strength'])
    w = nd(t, 'ShaderNodeCombineColor', name='WINID'); early = mth(t, 'ADD', mth(t, 'MULTIPLY', mth(t, 'FRACT', mth(t, 'MULTIPLY', rn, 23.3)), .30), mth(t, 'MULTIPLY', mth(t, 'FRACT', mth(t, 'MULTIPLY', b, 7.7)), .68)); t.links.new(mth(t, 'MULTIPLY', early, on), w.inputs[0])
    t.links.new(mth(t, 'MULTIPLY', on, ramp(t, c, [(0, .30 if office else .40), (.55, .28 if office else .36), (.93, .25 if office else .31), (1, .15)])), w.inputs[1]); t.links.new(on, w.inputs[2]); M[name] = m
pane('pane_home', (.026, .030, .034), False); pane('pane_blue', (.030, .046, .056), True, 2.35, .02); pane('pane_green', (.034, .046, .042), True, 2.3, .02); pane('pane_bronze', (.034, .026, .019), True, 2.2, .025); pane('pane_dark', (.014, .016, .019), True, 2.1, .02)
def masonry(name, cols, tx, k, tone, vary=.55):
    """walls: colour by building, a scanned surface on top, soot and rain streaks running down"""
    m, t, p = new(name); co = nd(t, 'ShaderNodeTexCoord').outputs['UV']; pos = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; h = mth(t, 'FRACT', mth(t, 'MULTIPLY', at(t, 'rnd'), 37.7)); c = ramp(t, h, [(i / max(1, len(cols) - 1), q) for i, q in enumerate(cols)])
    s = mixc(t, 1., tex(t, tx, 'Diffuse', co, k), tone, 'MULTIPLY'); c = mixc(t, vary, c, mixc(t, 1., c, s, 'MULTIPLY'))
    mp = nd(t, 'ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.85, .85, .05); t.links.new(pos, mp.inputs[0]); streak = noise(t, mp.outputs[0], 1., 6, .7); c = mixc(t, .75, c, ramp(t, streak, [(.32, .55), (.52, 1.), (.72, 1.18)]), 'MULTIPLY'); c = mixc(t, .6, c, ramp(t, noise(t, pos, .045, 5, .6), [(.3, .70), (.7, 1.22)]), 'MULTIPLY')
    t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .88; p.inputs['Specular IOR Level'].default_value = .3
    st = mth(t, 'EXPONENT', mth(t, 'MULTIPLY', nd_z(t), -.075)); t.links.new(mixc(t, 1., c, (1.15, .60, .27), 'MULTIPLY'), p.inputs['Emission Color']); t.links.new(mth(t, 'MULTIPLY', switch(t, 'LAMP'), mth(t, 'MULTIPLY', st, 1.7)), p.inputs['Emission Strength']); M[name] = m
def nd_z(t): s = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(nd(t, 'ShaderNodeNewGeometry').outputs['Position'], s.inputs[0]); return mth(t, 'MAXIMUM', mth(t, 'SUBTRACT', s.outputs[2], 10.), 0.)
masonry('w_brick', [(.150, .078, .054), (.115, .064, .047), (.200, .112, .076), (.090, .058, .046), (.175, .095, .068), (.235, .150, .104), (.130, .085, .066)], 'red_brick_03', .5, (4.6, 7.0, 7.4)); masonry('w_tan', [(.33, .265, .19), (.39, .335, .26), (.27, .21, .15), (.42, .375, .31), (.30, .25, .20), (.36, .29, .205)], 'yellow_brick', .5, (2.9, 3.7, 5.2)); masonry('w_white', [(.46, .42, .355), (.36, .325, .275), (.49, .46, .41), (.30, .25, .20), (.41, .355, .285), (.24, .195, .155), (.44, .42, .39)], 'concrete_panels', .22, (2.5, 2.8, 3.2)); masonry('w_dark', [(.045, .042, .040), (.065, .055, .047), (.038, .042, .048)], 'concrete_floor_worn_001', .3, (2., 2., 2.), .3)
masonry('w_lime', [(.50, .435, .345), (.50, .435, .345)], 'concrete_floor_worn_001', .3, (2., 2., 2.), .3); masonry('w_trim', [(.40, .365, .31), (.33, .295, .245), (.46, .43, .38)], 'concrete_floor_worn_001', .3, (2., 2., 2.), .3)
for n_, c_, r_, mt in (('f_white', (.40, .39, .37), .6, 0.), ('f_dark', (.030, .030, .032), .5, .2), ('f_bronze', (.075, .050, .032), .45, .6), ('f_alu', (.36, .37, .38), .4, .7), ('acbox', (.34, .33, .31), .6, .2), ('louvre', (.055, .055, .058), .7, .3), ('spandrel_blue', (.055, .080, .095), .12, 0.), ('spandrel_green', (.060, .080, .072), .12, 0.), ('spandrel_bronze', (.050, .034, .022), .2, .2), ('spandrel_dark', (.020, .021, .024), .15, 0.), ('greenery', (.045, .075, .025), .9, 0.)): M[n_] = flat(n_, c_, r_, mt)

class Quads:
    """every quad of one material, kept as arrays"""
    def __init__(s): s.P, s.U, s.R, s.W, s.L = [], [], [], [], []
QS = {}
class Face:
    """one wall seen from outside: u along it, v up, d outwards"""
    def __init__(s, p0, p1, z0, r, eye):
        s.p0 = np.array([*p0, z0]); e = np.asarray(p1) - p0; s.L = float(np.hypot(*e)); e = e / max(s.L, 1e-6); n = np.array([e[1], -e[0]])
        if n @ (eye - p0) < 0: n = -n
        s.e, s.n, s.r = np.array([*e, 0]), np.array([*n, 0]), r
    def quad(s, mat, a, b, c, d, uv=None, wa=None, lit=0.):
        """four corners, each (u, v, d); any part may be an array"""
        N = max(np.size(k) for q in (a, b, c, d) for k in q); N = max(N, np.size(lit)); C_ = np.empty((N, 4, 3)); U_ = np.empty((N, 4, 2))
        for i, q in enumerate((a, b, c, d)):
            u, v, w = (np.broadcast_to(np.asarray(k, float), N) for k in q); C_[:, i] = s.p0 + u[:, None] * s.e + w[:, None] * s.n; C_[:, i, 2] += v
            U_[:, i, 0], U_[:, i, 1] = (u + w, v) if uv is None else (np.broadcast_to(uv[i][0], N), np.broadcast_to(uv[i][1], N))
        k = QS.setdefault(mat, Quads()); k.P.append(C_.astype('f4')); k.U.append(U_.astype('f4')); k.R.append(np.full(N, s.r, 'f4')); k.W.append(np.zeros((N, 3), 'f4') if wa is None else wa.astype('f4')); k.L.append(np.broadcast_to(np.asarray(lit, 'f4'), N))
    def front(s, mat, u0, u1, v0, v1, d=0., **k): s.quad(mat, (u0, v0, d), (u1, v0, d), (u1, v1, d), (u0, v1, d), **k)
    def box(s, mat, u0, u1, v0, v1, d0, d1):
        s.front(mat, u0, u1, v0, v1, d1); s.quad(mat, (u0, v1, d1), (u1, v1, d1), (u1, v1, d0), (u0, v1, d0)); s.quad(mat, (u0, v0, d0), (u1, v0, d0), (u1, v0, d1), (u0, v0, d1)); s.quad(mat, (u0, v0, d0), (u0, v0, d1), (u0, v1, d1), (u0, v1, d0)); s.quad(mat, (u1, v0, d1), (u1, v0, d0), (u1, v1, d0), (u1, v1, d1))
nr = np.random.default_rng(21)
def lights(I, J, share, wide):
    """rooms are lit in groups, and some floors are busier than others"""
    g = np.random.default_rng(int(nr.integers(1 << 30))); a = g.random((I.max() // wide + 2, J.max() + 2)); fl = .45 + 1.1 * g.random(J.max() + 2); return ((a[I // wide, J] < share * fl[J]) & (g.random(len(I)) < .85)).astype(float)
def punched(f, H, y, vis, full):
    """windows cut into a masonry wall. vis: height below which nothing is seen; full: every small part"""
    fh, nb = y['fh'], max(1, round(f.L / y['bay'])); bw = f.L / nb; nf = int((H - 1.3) / fh); j0 = min(nf, max(0, int(vis / fh))); wl = y['wall']; S0_, WH = y['sill'], y['h']; dep = y['dep']
    if nf - j0 < 1 or f.L < 2.4: f.front(wl, 0, f.L, 0, H); return
    f.front(wl, 0, f.L, 0, j0 * fh + S0_); js = np.arange(j0, nf); f.front(wl, 0, f.L, js * fh + S0_ + WH, np.where(js == nf - 1, H, (js + 1) * fh + S0_)); I, J = (q.ravel() for q in np.meshgrid(np.arange(nb), js, indexing='ij')); ed = [0.]
    wins = [(c * bw, min(w, bw * .92 / len(y['wins']))) for c, w in y['wins']]
    for c, w in wins: ed += [c - w / 2, c + w / 2]
    ed.append(bw); v0 = J * fh + S0_; v1 = v0 + WH; n = len(I)
    for a, b_ in zip(ed[::2], ed[1::2]): f.front(wl, I * bw + a, I * bw + b_, v0, v1)
    on = lights(I, J, y['lit'], y.get('room', 1)); bal = np.isin(I % y.get('bmod', 99), y.get('bal', ())) if full else np.zeros(n, bool)
    for k, (c, w) in enumerate(wins):
        u0, u1 = I * bw + c - w / 2, I * bw + c + w / 2; g = nr.random((n, 3)); fr = y['frame']; f.front(fr, u0, u1, v0, v1, -dep)
        f.quad(wl, (u0, v1, -dep), (u1, v1, -dep), (u1, v1, 0), (u0, v1, 0)); f.quad(y['trim'], (u0, v0, 0), (u1, v0, 0), (u1, v0, -dep), (u0, v0, -dep)); f.quad(wl, (u0, v0, -dep), (u0, v0, 0), (u0, v1, 0), (u0, v1, -dep)); f.quad(wl, (u1, v0, 0), (u1, v0, -dep), (u1, v1, -dep), (u1, v1, 0))
        cut = y['cut'](w); e = .055
        for x0, x1, y0, y1, dd in cut: f.front('pane_home', u0 + x0 * w + e, u0 + x1 * w - e, v0 + y0 * WH + e, v0 + y1 * WH - e, -dep + .02 + dd, uv=[(x0, y0), (x1, y0), (x1, y1), (x0, y1)], wa=g, lit=on)
        if not full: continue
        f.box(y['trim'], u0 - .10, u1 + .10, v0 - .14, v0, 0., .10)
        if y.get('lintel'): f.front(y['trim'], u0 - .12, u1 + .12, v1, v1 + y['lintel'], .015)
        ac = (nr.random(n) < y.get('ac', 0.)) & ~bal
        if ac.any(): m_ = (u0 + u1)[ac] / 2; f.box('acbox', m_ - .33, m_ + .33, v0[ac] + .02, v0[ac] + .45, -dep, .30)
        if y.get('grille'): m_ = (u0 + u1) / 2; f.front('louvre', m_ - .55, m_ + .55, v0 - .58, v0 - .16, .012)
    if bal.any():
        a, b_, z = I[bal] * bw + .25, (I[bal] + 1) * bw - .25, J[bal] * fh; f.box(y['trim'], a, b_, z - .10, z + .10, 0, 1.45)
        if y.get('solid'): f.box(wl, a, b_, z + .1, z + 1.05, 1.36, 1.45)
        else:
            f.box('f_dark', a, b_, z + 1.05, z + 1.12, 1.38, 1.45)
            for q in np.linspace(0, 1, 9): f.front('f_dark', a + (b_ - a) * q - .025, a + (b_ - a) * q + .025, z + .1, z + 1.05, 1.42)
            use = nr.random(len(a)) < .3
            if use.any(): q = a[use] + nr.random(use.sum()) * 1.5; f.box('greenery', q, q + .7, z[use] + .1, z[use] + 1.35, .9, 1.35)
    if y.get('escape') and full and nb > 1 and H < 34:                               # iron fire escape zigzagging down the front
        i = int(nr.integers(0, nb)); a, b_ = i * bw + bw / 2 - 1.5, i * bw + bw / 2 + 1.5; js = np.arange(max(1, j0), nf); z = js * fh + S0_ - .35
        if len(js):
            f.box('f_dark', a, b_, z - .05, z + .05, 0, 1.05); f.box('f_dark', a, b_, z + .92, z + .99, 1.0, 1.05); f.box('f_dark', a, b_, z + .46, z + .50, 1.0, 1.04)
            for q in np.linspace(0, 1, 7): f.front('f_dark', a + 3. * q - .03, a + 3. * q + .03, z, z + .95, 1.03)
            s = np.where(js % 2 == 0, 1., -1.); c = (a + b_) / 2
            for d_ in (.35, .85): f.quad('f_dark', (c - s * 1.1, z - fh, d_), (c - s * .95, z - fh, d_), (c + s * 1.1, z, d_), (c + s * .95, z, d_))
    if y.get('bands'):
        for j in y['bands'](nf):
            if j0 < j < nf: f.box(y['trim'], -.18, f.L + .18, j * fh - .02, j * fh + .34, 0, .20)
    if y.get('piers') and full:
        for i in range(0, nb + 1, y['piers']): f.box(y.get('pier', wl), i * bw - .32, i * bw + .32, max(0, j0 * fh), H, 0, .24)
def curtain(f, H, y, vis, full):
    """glass hung on a frame, every sheet a hair out of line so reflections break up"""
    fh, nb = y['fh'], max(1, round(f.L / y['bay'])); bw = f.L / nb; nf = max(1, int(H / fh)); fh = H / nf; j0 = min(nf - 1, max(0, int(vis / fh)))
    if f.L < 1.2: f.front(y['sp'], 0, f.L, 0, H); return
    if j0: f.front(y['sp'], 0, f.L, 0, j0 * fh)
    I, J = (q.ravel() for q in np.meshgrid(np.arange(nb), np.arange(j0, nf), indexing='ij')); plant = np.isin(J, y['plant'](nf)); sh = y['span']; pj = np.unique(J[plant])
    for j in pj: f.front('louvre', 0, f.L, j * fh, (j + 1) * fh, -.05)
    I, J = I[~plant], J[~plant]; n = len(I)
    if not n: return
    g = nr.random((n, 3)); g[:, 1] = np.random.default_rng(int(nr.integers(1 << 30))).random((nb // 3 + 1, nf + 1))[I // 3, J] * .75 + g[:, 1] * .25; on = lights(I, J, y['lit'], y.get('room', 5)); tx, ty = nr.normal(0, y['wob'], n) * bw / 2, nr.normal(0, y['wob'], n) * fh / 2; u0, u1, v0, vs, v1 = I * bw, (I + 1) * bw, J * fh, J * fh + sh, (J + 1) * fh
    f.quad(y['pane'], (u0, vs, -tx - ty), (u1, vs, tx - ty), (u1, v1, tx + ty), (u0, v1, -tx + ty), uv=[(0, 0), (1, 0), (1, 1), (0, 1)], wa=g, lit=on)
    if sh > 0: f.front(y['sp'], u0, u1, v0, vs, 0.)
    i = np.arange(0, nb + 1, y.get('every', 1)); fw, fd = y['fin']; f.box(y['mull'], i * bw - fw / 2, i * bw + fw / 2, j0 * fh, H, 0, fd)
    if full: js = np.unique(J); f.box(y['mull'], 0, f.L, js * fh + sh - .05, js * fh + sh + .05, 0, min(.06, fd)); f.box(y['mull'], 0, f.L, js * fh - .05, js * fh + .05, 0, min(.06, fd))
sash = lambda w: [(0, 1, 0, .5, .05), (0, 1, .5, 1, 0.)]
def split(w): k = max(1, round(w / .95)); return [(i / k, (i + 1) / k, 0, 1, 0.) for i in range(k)]
def picture(w): return [(0, .25, 0, 1, 0.), (.25, .75, 0, 1, 0.), (.75, 1, 0, 1, 0.)] if w > 1.8 else sash(w)
def style(mat, h, yr, r):
    """how one building is put together"""
    q = random.Random(int(r * 1e7)); u = q.uniform
    if mat in ('brick', 'tan') and (yr < 1946 or mat == 'tan'):
        two = q.random() < .55; b_ = u(4.6, 5.6) if two else u(2.7, 3.3); w = u(1.05, 1.3); bs = q.choice([lambda n: (2, n - 2), lambda n: (3, n - 3, n - 1), lambda n: (3, n // 2, n - 2), lambda n: (n - 2,)])
        return dict(kind=punched, fh=u(3.0, 3.35), bay=b_, wins=[(.29, w), (.71, w)] if two else [(.5, w)], sill=.85, h=u(1.65, 1.95), dep=u(.20, .32), wall='w_' + mat, trim='w_trim', frame=q.choice(('f_white', 'f_dark', 'f_white')), cut=sash, lit=.24, room=2, ac=u(.05, .22), lintel=q.choice((0, .22, .3)), bands=bs, cornice=q.random() < .7, piers=q.choice((0, 0, 1, 2)) if h > 60 else 0, escape=h < 32 and q.random() < .6)
    if mat in ('brick', 'white'):
        b_ = u(4.2, 5.6); k = q.random(); w = u(2.2, 2.9); y = dict(kind=punched, fh=u(2.82, 3.0), bay=b_, wins=[(.5, w)] if k < .6 else [(.32, w * .8), (.80, 1.05)], sill=.80, h=u(1.5, 1.75), dep=u(.12, .2), wall='w_' + mat, trim='w_' + mat if mat == 'white' else 'w_trim', frame=q.choice(('f_alu', 'f_dark', 'f_white')), cut=picture, lit=.22, room=1, ac=0., grille=q.random() < .7, cornice=False)
        if q.random() < .55: y.update(bal=(1,) if q.random() < .5 else (1, 2), bmod=q.choice((4, 5)), solid=q.random() < .4)
        if q.random() < .3: y.update(bands=lambda n: range(1, n))
        return y
    c = {'glass': q.choice(('blue', 'green', 'blue')), 'dark': q.choice(('bronze', 'dark'))}[mat]
    return dict(kind=curtain, fh=u(3.6, 3.95) if h > 110 else u(3.1, 3.4), bay=u(1.4, 1.65), span=u(.75, 1.25), sp='spandrel_' + c, pane='pane_' + c, mull={'blue': 'f_alu', 'green': 'f_alu', 'bronze': 'f_bronze', 'dark': 'f_dark'}[c], fin=q.choice(((.07, .07), (.09, .20), (.06, .05))) if mat == 'glass' else q.choice(((.14, .28), (.10, .16))), wob=.0035, plant=lambda n: (n - 1, n // 2) if n > 24 else (n - 1,), lit=.16 if h > 110 else .20, room=q.choice((4, 6, 9)))
LIME = dict(kind=curtain, fh=3.7, bay=2.9, span=1.35, sp='f_bronze', pane='pane_stone', mull='w_lime', fin=(1.5, .55), wob=.002, plant=lambda n: (), lit=.24, room=2)      # stone piers with windows between, as on the towers of 1930
SUTTON = dict(kind=punched, fh=3.35, bay=4.1, wins=[(.5, 2.75)], sill=.45, h=2.45, dep=.42, wall='w_lime', trim='w_lime', frame='f_bronze', cut=split, lit=.24, room=2)
pane('pane_stone', (.030, .032, .034), False)
HZ = np.full(1600, -9.); col_ = lambda x, y: np.clip(((x / np.maximum(y, 1.)) / 1.40 + .5) * 1600, 0, 1599).astype(int); EY = np.zeros(2)
def horizon(q):
    """lowest height still in sight behind everything nearer"""
    if q[:, 1].min() < 60: return 0.
    k = col_(q[:, 0], q[:, 1]); s = HZ[k.min():k.max() + 1].min(); return max(-50., EYE + s * q[:, 1].min()) if s > -8 else -50.
def hide(q, top):
    if q[:, 1].min() < 60: return
    k = col_(q[:, 0], q[:, 1]); s = max((top - EYE) / q[:, 1].min(), (top - EYE) / q[:, 1].max()); HZ[k.min():k.max() + 1] = np.maximum(HZ[k.min():k.max() + 1], s)
def body(mat, q, z0, z1, r, y, zv, dist):
    """walls of one storey block: full detail towards us, plain behind"""
    a = np.array(q); b_ = np.roll(a, -1, 0); area = (a[:, 0] * b_[:, 1] - a[:, 1] * b_[:, 0]).sum(); full = dist < 1250; H = z1 - z0; back = Walls()
    for p0, p1 in zip(a, b_):
        e = p1 - p0; L_ = np.hypot(*e)
        if L_ < .05: continue
        n = np.array([e[1], -e[0]]) * np.sign(area)
        if n @ (EY - (p0 + p1) / 2) <= 0:
            f = Face(p0, p1, z0, r, EY); f.n = np.array([*(n / L_), 0]); f.front(y.get('wall', y.get('sp')), 0, f.L, 0, H); continue
        f = Face(p0, p1, z0, r, EY); y['kind'](f, H, y, zv - z0, full)
        if y.get('cornice') and full: f.box(y['trim'], -.35, f.L + .35, H - 1.5, H - 1.0, 0, .38); f.box(y['trim'], -.65, f.L + .65, H - 1.0, H - .6, 0, .68)
        c_ = y.get('trim', y.get('mull')); f.box(c_, -.05, f.L + .05, H, H + .14, -.38, .06); f.front(y.get('wall', 'w_dark'), .3, f.L - .3, H - 1.2, H, -.34)
def finish():
    for k, d in QS.items():
        P, U, R, W3, L_ = (np.concatenate(x) for x in (d.P, d.U, d.R, d.W, d.L)); n = len(P); me = bpy.data.meshes.new('near_' + k); me.vertices.add(n * 4); me.vertices.foreach_set('co', P.ravel()); me.loops.add(n * 4); me.loops.foreach_set('vertex_index', np.arange(n * 4, dtype='i4')); me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(0, n * 4, 4, dtype='i4')); me.uv_layers.new(name='UVMap').data.foreach_set('uv', U.ravel())
        me.attributes.new('rnd', 'FLOAT', 'POINT').data.foreach_set('value', np.repeat(R, 4))
        if k.startswith('pane'): me.attributes.new('wa', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.repeat(W3, 4, 0).ravel()); me.attributes.new('lit', 'FLOAT', 'POINT').data.foreach_set('value', np.repeat(L_, 4))
        me.materials.append(M[k]); me.update(calc_edges=False); o = bpy.data.objects.new('near_' + k, me); C.objects.link(o); print('near', k, n)
    QS.clear()
