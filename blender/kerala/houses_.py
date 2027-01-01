# ---------- homes by the water: lime wash, red oxide verandahs, one long tiled roof over both ----------
import bmesh
def cut(o, co_, no):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co_, plane_no=no, clear_inner=True); bm.to_mesh(o.data); bm.free()
def home(i, side, y, e, wall, shut, L):
    mark = set(C.objects); b = Lane(); zg = .85; zf = zg + .48; W = 6.; WH = 3.35; X0, X1, Y0, Y1 = -L / 2 - .75, L / 2 + .75, -2.35, W + .7; ze = zf + 2.12; half = (Y1 - Y0) / 2; pit = .62; cs = math.cos(math.atan(pit)); sn = pit * cs; top = ze + half * pit; yr = (Y0 + Y1) / 2
    # plinth and verandah
    rough_box(b, 'oxide', -L / 2 - .1, L / 2 + .1, -2.05, W, zg - 1.1, zf, .04, .006, .5); b.box('laterite', (0, -2.1, zg - .2), (L + .3, .14, .75), None, .01)
    for k in range(3): b.box('oxide', (0, -2.25 - .28 * k, zf - .16 * (k + 1)), (1.9, .30, .16), None, .006)
    n = max(4, int(L / 2.3)); xs = np.linspace(-L / 2 + .12, L / 2 - .12, n)
    for j, x in enumerate(xs): lathe(b, wall, (x, -1.92, zf), [(.17, 0), (.17, .22), (.115, .28), (.108, 1.85), (.15, 1.95), (.16, 2.12)], 14)
    b.box('wood', (0, -1.92, ze + .04 + .25), (L + .5, .14, .16))
    for x0, x1 in zip(xs, xs[1:]):
        if abs(x0 + x1) > 1.2: b.box(wall, ((x0 + x1) / 2, -1.92, zf + .24), (x1 - x0 - .28, .13, .48)); b.box('oxide', ((x0 + x1) / 2, -1.92, zf + .50), (x1 - x0 - .24, .24, .05))
    # walls
    u = L / 2; ops = [(u - .62, u + .62, zf, zf + 2.15), (1., 2.25, zf + .85, zf + 2.05), (L - 2.25, L - 1., zf + .85, zf + 2.05)] + ([(u - 2.55, u - 1.45, zf + .85, zf + 2.05), (u + 1.45, u + 2.55, zf + .85, zf + 2.05)] if L > 10.4 else []); w = Wall(b, wall, (-L / 2, 0), (L / 2, 0), zf, zf + WH, ops, foot=zf - 1.); w.door(*ops[0], 'door'); op_ = rnd.choice((.0, .6, .9))
    for q in ops[1:]: w.window(*q, shut, rnd.choice((.7, .95, 1.1)), True)
    for p0, p1 in (((L / 2, 0), (L / 2, W)), ((-L / 2, W), (-L / 2, 0))): w = Wall(b, wall, p0, p1, zg - .5, zf + 2.25, [(1.2, 2.3, zf + .85, zf + 2.05), (3.7, 4.8, zf + .85, zf + 2.05)], foot=zg); [w.window(a, c_, zf + .85, zf + 2.05, shut, .9, True) for a, c_ in ((1.2, 2.3), (3.7, 4.8))]
    Wall(b, wall, (L / 2, W), (-L / 2, W), zg - .5, zf + 2.25, foot=zg)
    # roof: four slopes of hand-laid tiles, cut along the hips
    sl = [tiles(f'rooff{i}', (X0, Y0, ze), (1, 0, 0), (0, cs, sn), X1 - X0, half / cs, 10 * i), tiles(f'roofl{i}', (X0, Y1, ze), (0, -1, 0), (cs, 0, sn), Y1 - Y0, half / cs, 10 * i + 1), tiles(f'roofr{i}', (X1, Y0, ze), (0, 1, 0), (-cs, 0, sn), Y1 - Y0, half / cs, 10 * i + 2)]; gh = .58
    cut(sl[0], (X0, Y0, 0), (1, -1, 0)); cut(sl[0], (X1, Y0, 0), (-1, -1, 0))
    for o, x, sg in ((sl[1], X0, 1), (sl[2], X1, -1)): cut(o, (x, Y0, 0), (-sg, 1, 0)); cut(o, (x, Y1, 0), (-sg, -1, 0))
    b.add('ridge', [(X1, Y1, ze), (X0, Y1, ze), (X0 + half, yr, top), (X1 - half, yr, top)], [(0, 1, 2, 3)], [[(0, 0), (L, 0), (L - 4, 5), (4, 5)]])
    def capline(p0, p1): p0, p1 = np.array(p0), np.array(p1); k = int(np.linalg.norm(p1 - p0) / .34); [b.log('ridge', p0 + (p1 - p0) * (j / k) + [0, 0, .02], p0 + (p1 - p0) * ((j + 1.12) / k) + [0, 0, .045], .095, 8, 'ridge', .02) for j in range(k)]
    capline((X0 + half, yr, top), (X1 - half, yr, top)); [capline((x, Y0, ze), (x + sg * half, yr, top)) for x, sg in ((X0, 1), (X1, -1))]
    b.box('wood', (0, Y0 + .06, ze - .05), (X1 - X0, .05, .15)); [b.box('wood', (x, yr, ze - .05), (.05, Y1 - Y0, .15)) for x in (X0 + .06, X1 - .06)]
    for x in np.arange(X0 + .4, X1 - .3, .55): b.box('wood', (x, Y0 + 1.15, ze + 1.15 * pit - .13), (.07, 2.3 / cs, .10), Euler((math.atan(pit), 0, 0)))
    # things people leave out
    b.box('wood', (-u + 2.9, -.42, zf + .44), (1.5, .42, .05)); [b.box('wood', (-u + 2.9 + sx * .62, -.42 + sy * .15, zf + .21), (.06, .06, .42)) for sx in (-1, 1) for sy in (-1, 1)]
    if i in (0, 4): 
        for k, (c_, wd) in enumerate((('sheet', 1.1), ('mustard', .9), ('sareeblue', 1.3))): x = -L / 2 - 4.2 + k * 1.5; b.add(c_, [(x, -1.2, zg + 1.75), (x + wd, -1.2, zg + 1.73), (x + wd + .03, -1.16, zg + .75), (x + .04, -1.16, zg + .78)], [(0, 1, 2, 3)], [[(0, 1), (1, 1), (1, 0), (0, 0)]])
        tube(b, 'coir', [(-L / 2 - 4.6, -1.2, zg + 1.8), (-L / 2 - 2., -1.2, zg + 1.73), (-L / 2, -1.2, zg + 1.85)], .008, 4); b.log('wood', (-L / 2 - 4.6, -1.2, zg - .3), (-L / 2 - 4.6, -1.2, zg + 1.9), .04)
    b.box('bulb', (.0 if i % 2 else 1.2, -1.05, zf + 2.42), (.09, .09, .12)); mw = Matrix.Translation((*HP[i][:2], 0)) @ Matrix.Rotation(-side * math.radians(62 if i < 5 else 52), 4, 'Z'); lamp(f'lampPorch{i}', mw @ Vector((.0 if i % 2 else 1.2, -1.05, zf + 2.28)), 75, (1., .62, .30), .06)
    b.make(f'home{i}'); placed(mark, mw)
def lamp(name, p, e, col, r):
    l = bpy.data.lights.new(name, 'POINT'); l.energy = e; l.color = col; l.shadow_soft_size = r; o = bpy.data.objects.new(name, l); o.location = p; C.objects.link(o); return o
for i, h in enumerate(HOMES): home(i, *h)
# stone edging and steps down to the water in front of the nearer homes
b = Lane()
for i, (s_, y, e, *_r) in enumerate(HOMES[:6]):
    y0, y1 = y - 15, y + 5; yy = np.arange(y0, y1, .28); zz = np.r_[np.arange(-1.2, .8, .16), .84, .86]; Y, Z = np.meshgrid(yy, zz, indexing='ij'); x = edge(s_, Y) - s_ * (.52 + .05 * vn(Y * 2, Z * 3, 1) + .03 * vn(Y * 7, Z * 9, 4)) + s_ * .10 * sm(-1, 1, Z); x[:, -1] += s_ * .75; top = .10 * vn(Y * .7, 0 * Y, 3); grid(f'bankwall{i}', x, Y, Z + top * sm(0, .8, Z) - 1.1 * (1 - sm(y0, y0 + 3.2, Y) * (1 - sm(y1 - 3.2, y1, Y))), M['laterite'])
    ys_ = y - 7.; rz = Euler((0, 0, math.atan2(float(edge(s_, ys_ + 1) - edge(s_, ys_ - 1)), 2.) * -1))
    for k in range(6): b.box('laterite', (float(edge(s_, ys_)) - s_ * (.45 + .30 * k), ys_, .74 - .19 * k - .25), (.34, 2.1, .5), rz, .012)
b.make('landings')
def libs(f, sub, lod=''):
    with bpy.data.libraries.load(f'{A}/{f}/{f}.blend') as (a, b_): b_.objects = [n for n in a.objects if n.startswith(f) and sub in n and lod in n]
    out = [o for o in b_.objects if o.type == 'MESH']
    for o in out: o.location = (0, 0, 0); o.modifiers.clear(); LIB.objects.link(o)
    return out
