# ---------- the tea house: veranda, posts, rafters, paper screens ----------
b = B(); L0, L1, WD, WX = -7.5, 7.9, 1.36, 1.45; EZ = VF + 2.72; OUTX = -.66; SLOPE = .30; soffit = lambda lx: EZ + (lx - OUTX) * SLOPE
k = 0; w = WD / 9
while k < 9:                                                                   # boards run the length of the house, in two staggered lengths
    y = L0 - rnd.uniform(0, 2)
    while y < L1:
        ln = min(rnd.choice((3.4, 3.9, 4.4)), L1 - y)
        if ln > .3: b.box('engawa', (k * w + w / 2, y + ln / 2, VF - .018 + rnd.uniform(-.0012, .0012)), (w - .0035, ln - .003, .036), Euler((0, rnd.uniform(-.002, .002), 0)), .0006)
        y += ln
    k += 1
b.box('sugi', (.71, (L0 + L1) / 2, VF - .055), (1.38, L1 - L0 - .02, .02)); b.box('sugi', (.045, (L0 + L1) / 2, VF - .115), (.09, L1 - L0, .16)); b.box('sugi', (.7, L1 - .04, VF - .115), (1.4, .08, .16)); b.box('sugi', (WX - .03, (L0 + L1) / 2, VF - .05), (.10, L1 - L0, .14))
for y in np.arange(L0 + .2, L1, 1.95): b.box('sugi', (.09, y, VF - .42), (.10, .10, .52)); b.box('granite', (.09, y, .50), (.28, .30, .16), Euler((0, 0, rnd.uniform(-.2, .2))), .02)
b.box('hollow', (.95, (L0 + L1) / 2, .50), (.02, L1 - L0, .8)); b.box('hollow', (.7, L1 - .45, .50), (1.4, .02, .8))
# roof: rafters, boards above them, the eave
for y in (4.05, L1 - .10): b.box('sugi', (.07, y, (VF + soffit(.07) - .2) / 2), (.125, .125, soffit(.07) - .2 - VF))
b.box('sugi', (.07, (L0 + L1 + .5) / 2, soffit(.07) - .135), (.13, L1 - L0 + .5, .21)); an = -math.atan(SLOPE); rl = (WX + .1 - OUTX) / math.cos(an)
for y in np.arange(L0, L1 + .55, .345): lx = (WX + .1 + OUTX) / 2; b.box('sugilight', (lx, y, soffit(lx) + .010), (rl, .052, .075), Euler((0, an, 0)), .001)
nb = 13
for i in range(nb): lx = OUTX - .02 + (i + .5) * (WX + .15 - OUTX) / nb; b.box('soffit', (lx, (L0 + L1 + .55) / 2, soffit(lx) + .058), ((WX + .15 - OUTX) / nb / math.cos(an) + .01, L1 - L0 + .6, .016), Euler((0, an, 0)))
b.box('sugi', (OUTX - .02, (L0 + L1 + .55) / 2, EZ + .035), (.035, L1 - L0 + .62, .11)); b.box('sugi', (.4, L1 + .56, soffit(.4) + .06), (rl, .035, .15), Euler((0, an, 0)))
th = np.linspace(0, math.pi, 9); V = [(OUTX - .085 + .058 * math.cos(q + math.pi), y, EZ + .055 + .058 * math.sin(q + math.pi)) for y in (L0, L1 + .6) for q in th]; b.add('copperpatina', V, [(i, i + 1, i + 10, i + 9) for i in range(8)], [[(0, 0)] * 4] * 8, True)
m, t, p = new('copperpatina'); g = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; t.links.new(ramp(t, noise(t, g, 6., 8, .7), [(.35, (.045, .036, .028)), (.6, (.10, .15, .12)), (.8, (.17, .25, .20))]), p.inputs['Base Color']); p.inputs['Roughness'].default_value = .7; M['copperpatina'] = m
b.box('rooftile', (.35, (L0 + L1 + .55) / 2, soffit(.35) + .15), (rl + .02, L1 - L0 + .62, .13), Euler((0, an, 0))); M['rooftile'] = flat('rooftile', (.055, .058, .062), .55)
for y in np.arange(L0, L1 + .6, .27): b.log('rooftile', (OUTX - .055, y, EZ + .155), (OUTX + .5, y, EZ + .155 + .555 * SLOPE), .062, 10, 'rooftile', 0.)
# screens between the posts of the wall
BAYS = [-5.9, -4., -2.1, -.2, 1.7, 3.6, 5.5, 7.35]; KH = VF + 1.80
b.box('sugi', (WX, (L0 + L1) / 2, KH + .03), (.13, L1 - L0, .075)); b.box('sugi', (WX, (L0 + L1) / 2, VF + .018), (.13, L1 - L0, .05)); b.box('sugi', (WX, (L0 + L1) / 2, KH + .62), (.12, L1 - L0, .10)); b.box('juraku', (WX + .02, (L0 + L1) / 2, KH + .34), (.05, L1 - L0, .52)); b.box('juraku', (WX + .02, (L0 + L1) / 2, KH + 1.25), (.05, L1 - L0, 1.18))
for y in BAYS: b.box('sugi', (WX, y, VF + 1.5), (.115, .115, 3.))
rooms = {}
def panel(lx, y0, y1, z0=VF + .045, z1=KH - .005, room=0):
    w, h, y, z = y1 - y0, z1 - z0, (y0 + y1) / 2, (z0 + z1) / 2; kz = z0 + .34
    for q in (y0 + .017, y1 - .017): b.box('sugilight', (lx, q, z), (.030, .034, h))
    for q in (z0 + .03, z1 - .022, kz): b.box('sugilight', (lx, y, q), (.030, w - .06, .045))
    b.box('koshi', (lx, y, (z0 + kz) / 2), (.012, w - .06, kz - z0 - .06)); ph = z1 - kz - .06
    for i in range(1, 4): b.box('sugilight', (lx - .006, y0 + i * w / 4, (kz + z1) / 2), (.014, .0075, ph))
    for i in range(1, 7): b.box('sugilight', (lx - .006, y, kz + .02 + i * ph / 7), (.014, w - .06, .0075))
    rooms.setdefault(room, []).append([(lx + .008, y0 + .03, kz), (lx + .008, y1 - .03, kz), (lx + .008, y1 - .03, z1 - .03), (lx + .008, y0 + .03, z1 - .03)])
for i, (a, c) in enumerate(zip(BAYS, BAYS[1:])):
    a, c = a + .058, c - .058; h_ = (c - a) / 2; r_ = 1 if i == 5 else 0
    if i == 4: continue                                                       # taken out for the day: the room shows
    else: panel(WX + .010, a, a + h_ + .02, room=r_); panel(WX + .045, a + h_ - .02, c, room=r_)
cross = [[(WX + .10 + k * .92, 5.47, VF + .39), (WX + .10 + k * .92 + .90, 5.47, VF + .39), (WX + .10 + k * .92 + .90, 5.47, KH - .03), (WX + .10 + k * .92, 5.47, KH - .03)] for k in range(4)]
for q in cross:                                                                # the screens at the end of the room face the garden's visitor
    x0, x1 = q[0][0], q[1][0]; w, xm = x1 - x0, (x0 + x1) / 2; z0, z1 = VF + .045, KH - .005; kz = VF + .385; ph = z1 - kz - .06
    for x in (x0 + .017, x1 - .017): b.box('sugilight', (x, 5.46, (z0 + z1) / 2), (.034, .030, z1 - z0))
    for z in (z0 + .03, z1 - .022, kz): b.box('sugilight', (xm, 5.46, z), (w - .06, .030, .045))
    b.box('koshi', (xm, 5.46, (z0 + kz) / 2), (w - .06, .012, kz - z0 - .06))
    for i in range(1, 4): b.box('sugilight', (x0 + i * w / 4, 5.452, (kz + z1) / 2), (.0075, .014, ph))
    for i in range(1, 7): b.box('sugilight', (xm, 5.452, kz + .02 + i * ph / 7), (w - .06, .014, .0075))
rooms[0] += cross
for r_, qs in rooms.items():
    me = bpy.data.meshes.new(f'shoji{r_}'); V = [v for q in qs for v in q]; me.from_pydata(V, [], [tuple(range(i, i + 4)) for i in range(0, len(V), 4)]); me.materials.append(M['washi']); me.attributes.new('room', 'FLOAT', 'POINT').data.foreach_set('value', np.full(len(V), (.10, .30)[r_], 'f4')); o = bpy.data.objects.new(me.name, me); o.matrix_world = HM; C.objects.link(o)
# the end wall, plastered, with a round window
b.box('juraku', (WX + 2., L1 - .12, VF + .95), (4., .10, 2.1)); b.box('sugi', (WX + .02, L1 - .12, VF + 1.4), (.13, .13, 3.))
# the room behind: mats, a far wall with a scroll, a paper lamp on the floor
RX = WX + 3.7
for i in range(2):
    for j in range(12): b.box('tatami', (WX + .12 + .91 + i * 1.82, -5.6 + j * .92 + .45, VF - .002), (1.80, .90, .04)); b.box('heri', (WX + .12 + .91 + i * 1.82, -5.6 + j * .92, VF + .0195), (1.80, .05, .003))
b.box('juraku', (RX, .5, VF + 1.3), (.08, 13., 2.6)); b.box('juraku', (WX + 1.9, 5.47, VF + 2.25), (3.7, .05, .8)); b.box('sugi', (WX + 1.9, 5.44, VF + .02), (3.7, .10, .05)); b.box('juraku', (WX + 1.9, -5.8, VF + 1.3), (3.7, .05, 2.6)); b.box('sugilight', (WX + 1.9, .5, VF + 2.62), (3.9, 13., .04)); b.box('sugi', (WX + 1.9, 5.40, VF + 1.83), (3.7, .04, .07))
b.box('scroll', (RX - .05, 1.9, VF + 1.25), (.006, .42, 1.25)); M['scroll'] = flat('scroll', (.62, .58, .48), .9); b.box('heri', (RX - .055, 1.9, VF + 1.25), (.004, .52, 1.45))
LA = Vector((WX + .52, 4.55, VF + .02))
for sx in (-1, 1):
    for sy in (-1, 1): b.box('koshi', LA + Vector((sx * .13, sy * .13, .33)), (.018, .018, .66))
for z in (.08, .62): b.box('koshi', LA + Vector((0, 0, z)), (.28, .28, .016))
a0 = B(); 
for s_ in (-1, 1): a0.box('andon', LA + Vector((s_ * .12, 0, .35)), (.003, .24, .52)); a0.box('andon', LA + Vector((0, s_ * .12, .35)), (.24, .003, .52))
for o in a0.make('andonpaper', HM): attr_ = o.data.attributes.new('room', 'FLOAT', 'POINT'); attr_.data.foreach_set('value', np.full(len(o.data.vertices), .10, 'f4'))
# on the boards: a low lacquered table with matcha, the kettle on its stand, a cushion
TX, TY = .58, 1.98; tz = VF + .27; e = Euler((0, 0, .06)); R = e.to_matrix(); tp = lambda x, y, z: Vector((TX, TY, 0)) + R @ Vector((x, y, 0)) + Vector((0, 0, z))
b.box('lacquer', tp(0, 0, tz - .011), (.50, .84, .022), e, .001)
for sx in (-1, 1): b.box('lacquer', tp(sx * .244, 0, tz + .006), (.012, .84, .016), e)
for sy in (-1, 1): b.box('lacquer', tp(0, sy * .414, tz + .006), (.50, .012, .016), e); b.box('lacquer', tp(0, sy * .36, VF + .125), (.42, .020, .24), e); b.box('lacquer', tp(0, sy * .36, VF + .014), (.48, .032, .026), e)
b.box('lacquer', tp(0, 0, VF + .13), (.022, .70, .03), e)
bowl = tp(-.075, -.17, tz); lathe(b, 'raku', bowl, [(0, .004), (.034, .004), (.034, .012), (.050, .020), (.063, .045), (.066, .078), (.0625, .081), (.059, .076), (.054, .045), (.03, .024), (0, .022)], 30); lathe(b, 'matcha', bowl, [(.0, .050), (.056, .050)], 30)
wh = tp(.075, -.06, tz); lathe(b, 'bamboodry', wh, [(0, 0), (.0135, 0), (.0135, .042), (.012, .05), (.0, .05)], 14)
for i in range(56): q = i * .1122; r_ = .0125 if i % 2 else .008; tube(b, 'bamboodry', [wh + Vector((r_ * math.cos(q) * s_, r_ * math.sin(q) * s_, z_)) for s_, z_ in ((1., .046), (1.75, .072), (2.0, .092), (1.72, .108), (1.45, .112))], .0007, 3)
cd = tp(.155, .045, tz); lathe(b, 'lacquer', cd, [(0, 0), (.029, 0), (.034, .012), (.035, .040), (.0352, .041), (.034, .052), (.026, .066), (.012, .070), (0, .071)], 26)
tube(b, 'bamboodry', [tp(-.13, .00, tz + .009), tp(-.125, .08, tz + .010), tp(-.12, .155, tz + .013), tp(-.119, .172, tz + .022)], [.0035, .003, .0035, .0045], 6)
KE = tp(.03, .245, tz); lathe(b, 'basket', KE, [(0, .0), (.105, .0), (.115, .014), (.100, .026), (0, .026)], 26); lathe(b, 'castiron', KE + Vector((0, 0, .026)), [(0, 0), (.062, 0), (.088, .018), (.104, .050), (.103, .080), (.086, .106), (.052, .121), (.046, .122), (.045, .128), (.020, .133), (.012, .137), (.011, .147), (.0135, .154), (.0, .160)], 34, ribs=34, rib=.006)
tube(b, 'castiron', [KE + Vector(q) for q in ((-.085, -.02, .085), (-.125, -.032, .105), (-.146, -.038, .142))], [.017, .0125, .0095], 12); tube(b, 'castiron', [KE + Vector((.020 * math.sin(q) * 0 + .003, -.088 * math.cos(q), .122 + .125 * math.sin(q))) for q in np.linspace(.05, 3.09, 17)], .0052, 8)
CU = Vector((1.10, TY + .12, VF)); u_ = np.linspace(-1, 1, 21); X_, Y_ = np.meshgrid(u_, u_, indexing='ij'); f_ = (1 - np.abs(X_) ** 3.2) * (1 - np.abs(Y_) ** 3.2); zc = .010 + .045 * f_ ** .45 - .010 * np.exp(-(X_ ** 2 + Y_ ** 2) * 9); q_ = np.stack([.29 * X_ * (1 - .05 * Y_ ** 2), .29 * Y_ * (1 - .05 * X_ ** 2), zc], -1).reshape(-1, 3); b.add('cushion', [CU + Vector(v) for v in q_], [(i * 21 + j, i * 21 + 21 + j, i * 21 + 22 + j, i * 21 + 1 + j) for i in range(20) for j in range(20)], [[(0, 0)] * 4] * 400, True)
# a bronze lantern hangs from the eave
HL = Vector((-.40, 5.6, 0)); hz_ = soffit(HL.x) - .02
tube(b, 'bronze', [HL + Vector((0, 0, hz_)), HL + Vector((0, 0, hz_ - .30))], .005, 6); LB = HL + Vector((0, 0, hz_ - .72))
lathe(b, 'bronze', LB, [(0, .43), (.012, .42), (.022, .39), (.012, .37), (.03, .355), (.09, .33), (.155, .295), (.185, .272), (.182, .262), (.10, .272), (0, .275)], 6); lathe(b, 'bronze', LB, [(0, 0), (.09, 0), (.12, .02), (.12, .035), (.105, .04), (0, .04)], 6); lathe(b, 'lampglass', LB, [(.094, .045), (.094, .262)], 6)
for i in range(6): q = i * 1.0472; b.log('bronze', LB + Vector((.104 * math.cos(q), .104 * math.sin(q), .035)), LB + Vector((.104 * math.cos(q), .104 * math.sin(q), .27)), .007, 6, 'bronze', 0.)
for i in range(6):
    q0, q1 = i * 1.0472, (i + 1) * 1.0472; p0, p1 = np.array([math.cos(q0), math.sin(q0)]) * .101, np.array([math.cos(q1), math.sin(q1)]) * .101
    for s_ in (.25, .5, .75): x_, y_ = p0 + (p1 - p0) * s_; b.box('bronze', LB + Vector((x_, y_, .155)), (.004, .004, .22))
    x_, y_ = (p0 + p1) / 2; b.box('bronze', LB + Vector((x_, y_, .155)), (.004, .10, .006), Euler((0, 0, (q0 + q1) / 2)))
for o in b.make('house', HM):
    if o.name.startswith('house_lampglass'): o.visible_shadow = False
def lamp(name, w_, energy, size, col=(1, .55, .22)):
    l = bpy.data.lights.new(name, 'POINT'); l.energy = energy; l.shadow_soft_size = size; l.color = col; o = bpy.data.objects.new(name, l); o.location = w_; C.objects.link(o); return o
lamp('lampHang', HM @ (LB + Vector((0, 0, .15))), 30, .07)
dry('engawa', 'soffit', 'hollow', 'bamboodry', 'koshi', 'sugi', 'sugilight', 'juraku', 'tatami', 'heri', 'scroll', 'lacquer', 'raku', 'matcha', 'castiron', 'cushion', 'basket', 'washi', 'andon')
