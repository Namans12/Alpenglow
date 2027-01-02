# ---------- the tower, the keeper's cottage and its yard ----------
GZ_ = 11.35
def emit(t, p, col, power, sw='LAMP'): p.inputs['Emission Color'].default_value = (*col, 1); t.links.new(mth(t, 'MULTIPLY', value(t, sw), power), p.inputs['Emission Strength'])
m, t, p = new('harl'); g = pos(t); z = nd(t, 'ShaderNodeSeparateXYZ'); t.links.new(g, z.inputs[0]); n = noise(t, g, .8, 9, .7); st = noise(t, stretch(t, g, (2.6, 2.6, .22)), 1., 8, .7); gr = noise(t, g, 26., 6, .8)  # lime-washed roughcast: streaked by rain, green at the foot, rubbed through in places
c = mixc(t, n, (.60, .60, .565), (.74, .735, .70)); c = mixc(t, mth(t, 'MULTIPLY', smooth(t, st, .50, .72), .50), c, (.36, .345, .29)); c = mixc(t, mth(t, 'MULTIPLY', smooth(t, noise(t, g, 2.1, 9, .75), .63, .68), .6), c, (.30, .285, .25)); foot = ramp(t, mth(t, 'ADD', mth(t, 'SUBTRACT', z.outputs[2], GZ_), n), [(.35, .6), (1., 0.)]); c = mixc(t, foot, c, (.17, .175, .11)); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .93; p.inputs['Specular IOR Level'].default_value = .2
b_ = nd(t, 'ShaderNodeBump'); b_.inputs['Distance'].default_value = .035; t.links.new(mth(t, 'ADD', gr, mth(t, 'MULTIPLY', noise(t, g, 5., 5, .6), 1.6)), b_.inputs['Height']); t.links.new(b_.outputs[0], p.inputs['Normal']); M['harl'] = m
def paint(name, a, b2, rough, k=.5, metal=0.):
    m, t, p = new(name); g = pos(t); n = noise(t, g, 2.2, 9, .7); c = mixc(t, n, a, b2); c = mixc(t, mth(t, 'MULTIPLY', smooth(t, noise(t, stretch(t, g, (7., 7., 1.1)), 1., 8, .7), .55, .70), k), c, tuple(v * .55 for v in b2)); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal; M[name] = m
paint('ochre', (.47, .31, .135), (.58, .41, .20), .8); paint('blackiron', (.012, .013, .015), (.030, .031, .034), .38); paint('whiteiron', (.62, .62, .60), (.72, .72, .70), .5); paint('greenpaint', (.018, .070, .050), (.030, .095, .068), .5); paint('whitewood', (.60, .60, .57), (.72, .715, .68), .6); paint('lead', (.10, .105, .11), (.17, .175, .18), .55); paint('potclay', (.30, .20, .12), (.42, .30, .19), .9)
M['slate'] = surf('slate', 'slate_floor_02', .9, (.42, .44, .50), .5, var=.4, moss=.35, spec=.35)
m, t, p = new('lens'); emit(t, p, (1., .80, .52), 7.); p.inputs['Base Color'].default_value = (.30, .36, .33, 1); p.inputs['Roughness'].default_value = .12; M['lens'] = m; m, t, p = new('burner'); emit(t, p, (1., .86, .62), 60.); p.inputs['Base Color'].default_value = (.8, .8, .75, 1); M['burner'] = m; m, t, p = new('pane'); p.inputs['Base Color'].default_value = (.02, .025, .028, 1); p.inputs['Roughness'].default_value = .06; M['pane'] = m
# tower, on its own axis
b = Lane(); SEG = 48; sh = [(2.62, -.8), (2.62, .55), (2.52, .62)] + [(np.interp(q, [0, .25, 1], [2.34, 2.10, 1.72]), .62 + 9.2 * q) for q in np.linspace(0, 1, 14)]; lathe(b, 'harl', (0, 0, 0), sh, SEG)
lathe(b, 'ochre', (0, 0, 0), [(1.74, 9.80), (1.84, 9.84), (1.84, 9.98), (1.76, 10.02), (1.76, 10.34), (1.92, 10.52), (2.14, 10.66), (2.20, 10.72), (2.20, 10.90), (1.3, 10.91)], SEG); [b.box('ochre', (math.cos(a) * 1.90, math.sin(a) * 1.90, 10.44), (.34, .17, .34), Euler((0, 0, a)), .004) for a in np.arange(20) / 20 * 6.2832]
for k in range(24): a = k / 24 * 6.2832; x, y = math.cos(a) * 2.10, math.sin(a) * 2.10; tube(b, 'whiteiron', [(x, y, 10.9), (x, y, 11.98)], .017, 6); lathe(b, 'whiteiron', (x, y, 11.98), [(0, .055), (.032, .03), (.032, .005), (.012, -.01)], 8)
for z, rr in ((11.96, .021), (11.62, .012), (11.28, .012)): a = np.arange(56) / 56 * 6.2832; tube(b, 'whiteiron', np.stack([np.cos(a) * 2.10, np.sin(a) * 2.10, np.full(56, z)], 1), rr, 6, True)
lathe(b, 'whiteiron', (0, 0, 0), [(1.34, 10.90), (1.34, 11.72), (1.42, 11.76), (1.42, 11.84), (1.30, 11.86)], 32); NF = 16; GB, GT = 11.86, 13.86
for k in range(NF):  # glazing bars, upright and crossed
    a0, a1 = k / NF * 6.2832, (k + 1) / NF * 6.2832; q0, q1 = [np.array([math.cos(a) * 1.30, math.sin(a) * 1.30, 0]) for a in (a0, a1)]; Z_ = np.array([0, 0, 1.]); tube(b, 'whiteiron', [q0 + Z_ * GB, q0 + Z_ * GT], .024, 6); zm = (GB + GT) / 2
    for a, z0, c_, z1 in ((q0, GB, q1, zm), (q0, zm, q1, GT), (q1, GB, q0, zm), (q1, zm, q0, GT)): tube(b, 'whiteiron', [a + Z_ * z0, c_ + Z_ * z1], .011, 5)
a = np.arange(32) / 32 * 6.2832; [tube(b, 'whiteiron', np.stack([np.cos(a) * 1.30, np.sin(a) * 1.30, np.full(32, z)], 1), .024, 6, True) for z in (GB + .02, (GB + GT) / 2, GT - .02)]
lathe(b, 'lens', (0, 0, 12.02), [(.30, 0)] + [(.34 + .26 * math.sin(math.pi * q) + .028 * (i % 2), 1.62 * q) for i, q in enumerate(np.linspace(.02, .98, 25))] + [(.28, 1.62)], 32); lathe(b, 'blackiron', (0, 0, 10.9), [(.5, 0), (.40, .5), (.42, 1.08), (.1, 1.12)], 20)
lathe(b, 'blackiron', (0, 0, 0), [(1.30, 13.80), (1.52, 13.84), (1.54, 13.94), (1.46, 14.02)] + [(1.44 * math.cos(q) ** .85, 14.02 + 1.22 * math.sin(q)) for q in np.linspace(.03, 1.40, 14)] + [(.16, 15.26), (.15, 15.40), (.30, 15.50), (.33, 15.68), (.22, 15.84), (.05, 15.92), (.02, 15.98)], 32)
for k in range(16): a = k / 16 * 6.2832; tube(b, 'blackiron', [(1.455 * math.cos(q) ** .85 * math.cos(a), 1.455 * math.cos(q) ** .85 * math.sin(a), 14.02 + 1.235 * math.sin(q)) for q in np.linspace(.03, 1.40, 10)], .016, 5)
tube(b, 'blackiron', [(0, 0, 15.9), (0, 0, 16.9)], .018, 6); b.box('blackiron', (.16, 0, 16.55), (.55, .012, .16), Euler((0, 0, .5))); tube(b, 'blackiron', [(1.3, .5, 13.9), (1.32, .5, 16.4)], .012, 5)
TA = -2.15  # towards the viewer and the cottage
for z, w, h in ((3.1, .46, .80), (6.9, .44, .76)):
    for a in (-1.42, TA - .35 if z > 5 else -1.42):
        rr = float(np.interp(z + h / 2, [q[1] for q in sh], [q[0] for q in sh])); R_ = Euler((0, 0, a)); at_w = lambda d, v, zz: (math.cos(a) * d - math.sin(a) * v, math.sin(a) * d + math.cos(a) * v, zz); b.box('pane', at_w(rr - .03, 0, z + h / 2), (.06, w, h), R_); [b.box('whitewood', at_w(rr + .005, v, z + h / 2), (.06, .05, h + .06), R_) for v in (-w / 2, 0, w / 2)]; [b.box('whitewood', at_w(rr + .005, 0, zz), (.06, w, .05), R_) for zz in (z, z + h / 2, z + h)]; b.box('ochre', at_w(rr + .03, 0, z - .08), (.16, w + .26, .10), R_, .003)
b.box('greenpaint', (math.cos(-1.9) * 2.60, math.sin(-1.9) * 2.60, 1.15), (.10, .95, 2.0), Euler((0, 0, -1.9))); mark = set(C.objects); b.make('tower'); TWR = (-12.3, 90.); mw = Matrix.Translation((*TWR, GZ_)); placed(mark, mw); lamp('lampBeacon', mw @ Vector((0, 0, 12.9)), 900, (1., .82, .56), .35); BEACON = mw @ Vector((0, 0, 12.84))
# cottage
def sash(w, u, z, ww, hh, lit=True):
    u0, u1 = u - ww / 2, u + ww / 2; (w.room(u0, u1, z, z + hh, -.12) if lit else b.add('pane', [w.at(u0, -.12, z), w.at(u1, -.12, z), w.at(u1, -.12, z + hh), w.at(u0, -.12, z + hh)], [(0, 1, 2, 3)], [[(0, 0), (1, 0), (1, 1), (0, 1)]]))
    for q in (u0 + .03, u1 - .03): w.put('whitewood', q, -.09, z + hh / 2, (.06, .06, hh))
    for q in (z + .03, z + hh / 2, z + hh - .03): w.put('whitewood', u, -.09, q, (ww, .06, .05))
    for k in (-1, 1): w.put('whitewood', u + k * ww / 6, -.09, z + hh / 2, (.024, .045, hh))
    w.put('greenpaint', u, .04, z - .05, (ww + .22, .20, .09), .003)
def slates(p0, u, v, L, H_, nm):
    """courses of slate, each a little out of line"""
    o, u, v = (np.array(q, float) for q in (p0, u, v)); n = np.cross(u, v); n *= np.sign(n[2]); pt = lambda a, s, d: o + u * a + v * s + n * d; s = -.06; b.add('lead', [pt(0, 0, -.03), pt(L, 0, -.03), pt(L, H_, -.03), pt(0, H_, -.03)], [(0, 1, 2, 3)], [[(0, 0), (1, 0), (1, 1), (0, 1)]])
    while s < H_:
        a = r.uniform(-.2, 0)
        while a < L: w_ = r.uniform(.22, .36); a1 = min(a + w_, L + .02); a0_ = max(a, -.02); h0 = .030 + r.uniform(0, .010); e = min(s + .44, H_ + .02); b.add('slate', [pt(a0_ + .004, s + r.normal(0, .006), h0), pt(a1 - .004, s + r.normal(0, .006), h0), pt(a1 - .004, e, .006), pt(a0_ + .004, e, .006), pt(a0_, s, 0), pt(a1, s, 0)], [(0, 1, 2, 3), (4, 5, 1, 0)], [[(a0_ + s * 7, s), (a1 + s * 7, s), (a1 + s * 7, e), (a0_ + s * 7, e)], [(0, 0), (.3, 0), (.3, .02), (0, .02)]]); a = a1 if a1 < L else L + 1
        s += .22
def block(x0, x1, y0, y1, h, rise, gable_front=True, wins=(), ov=.16):
    """a gabled block: gables at y0 and y1, eaves along y"""
    W_ = x1 - x0; L = y1 - y0; out = []
    for p0, p1, gb, key in (((x0, y0), (x1, y0), rise, 'f'), ((x1, y0), (x1, y1), 0, 'r'), ((x1, y1), (x0, y1), rise, 'b'), ((x0, y1), (x0, y0), 0, 'l')):
        ops = [(u - a / 2, u + a / 2, z, z + c_) for k, u, z, a, c_, lit in wins if k == key and z + c_ < h]; w = Wall(b, 'harl', p0, p1, -.7, h, ops, gable=gb, depth=.16); [sash(w, u, z, a, c_, lit) for k, u, z, a, c_, lit in wins if k == key and z + c_ < h]; out.append(w)
    cs = math.hypot(W_ / 2, rise); S_ = cs + ov
    for sg, x in ((1, x0), (-1, x1)): d = np.array([sg * W_ / 2, 0, rise]) / cs; slates(np.array([x, y0 - .10, h + .06]) - d * ov, (0, 1, 0), d, L + .2, S_ + .02, 's')
    for k in range(int(L / .45) + 1): b.box('lead', ((x0 + x1) / 2, y0 - .05 + k * .45, h + rise + .11), (.20, .44, .07), None, .004)
    for y in (y0 - .13, y1 + .13):  # skews: a raised stone edge on each gable
        for sg in (-1, 1): a = Vector(((x0 + x1) / 2 + sg * (W_ / 2 + .10), y, h + .02)); c_ = Vector(((x0 + x1) / 2, y, h + rise + .15)); q = (c_ - a).to_track_quat('X', 'Z'); b.box('harl', (a + c_) / 2 + Vector((0, 0, .07)), ((c_ - a).length + .05, .28, .14), q.to_euler())
    return out
def chimney(x, y, z0, z1, pots=2): rough_box(b, 'harl', x - .62, x + .62, y - .36, y + .36, z0, z1, .03, .01, .12); rough_box(b, 'ochre', x - .70, x + .70, y - .44, y + .44, z1, z1 + .15, .02, .006, .12); [lathe(b, 'potclay', (x + (k - (pots - 1) / 2) * .58, y, z1 + .15), [(.15, 0), (.13, .08), (.115, .42), (.14, .46), (.14, .52), (.10, .52)], 14) for k in range(pots)]
b = Lane(); block(-3.6, 3.6, 0, 12.5, 3.0, 2.9, wins=[('f', 2.0, 1.0, .95, 1.35, False), ('f', 5.3, 1.0, .95, 1.35, True), ('r', 1.6, 1.0, .9, 1.3, True), ('r', 9.6, 1.0, .9, 1.3, False), ('r', 11.3, 1.0, .9, 1.3, True)]); chimney(0, .45, 4.9, 7.1); chimney(0, 12.05, 4.9, 7.1)
block(3.3, 6.4, 3.6, 7.6, 2.5, 1.5, wins=[('f', 1.55, .95, .9, 1.25, True), ('r', 2., .95, .9, 1.2, False)]); block(-6.8, -3.4, 1.0, 5.4, 1.9, 1.3, wins=[('f', 2.4, .9, .7, .8, False)]); b.box('greenpaint', (-5.9, .97, .75), (.85, .08, 1.9)); b.box('greenpaint', (5.9, 3.55, .95), (.05, .1, .1))
for z in (1.5,): tube(b, 'lead', [(3.68, .1, 2.95), (3.68, .1, -.3)], .045, 7); tube(b, 'lead', [(3.72, 0, 2.98), (3.72, 12.5, 2.94)], .06, 7)
lathe(b, 'whiteiron', (3.9, 7.9, 1.0), [(.0, 0), (.05, .02), (.06, .14), (0, .2)], 8); mark = set(C.objects); b.make('cottage'); CT = (-26.0, 89.5); mc = Matrix.Translation((*CT, GZ_ + .55)) @ Matrix.Rotation(math.radians(-17), 4, 'Z'); placed(mark, mc)
# white walls round the yard, a store against the tower, an oil tank, a flagpole, a bench
b = Lane(); Y0 = 84.6
def yard(x0, y0, x1, y1, h=1.35): a = Vector((x0, y0, 0)); c_ = Vector((x1, y1, 0)); L = (c_ - a).length; mk = set(C.objects); bb = Lane(); rough_box(bb, 'harl', 0, L, -.22, .22, -1.2, h, .05, .02, .2); rough_box(bb, 'ochre', -.04, L + .04, -.28, .28, h, h + .11, .03, .012, .2); bb.make('yard'); placed(mk, Matrix.Translation((x0, y0, GZ_ - .1)) @ Matrix.Rotation(math.atan2(y1 - y0, x1 - x0), 4, 'Z'))
yard(-9.4, 87.2, -4.4, 88.6); yard(-4.4, 88.6, -5.2, 96.); yard(-15.5, 86.4, -17.6, 86.2); b2 = b; b = Lane(); block(0, 2.9, 0, 3.2, 2.0, .9, wins=[('f', 2.1, .9, .6, .7, True)]); b.box('greenpaint', (.85, -.03, .9), (.85, .08, 1.9)); mk = set(C.objects); b.make('store'); placed(mk, Matrix.Translation((-16.6, 86.8, GZ_ + .1)) @ Matrix.Rotation(-.10, 4, 'Z')); b = b2
tube(b, 'whiteiron', [(-5.6, 91., GZ_), (-5.6, 91., GZ_ + 5.6)], .035, 7); b.make('pole')
from bpy_extras.object_utils import world_to_camera_view
