# ---------- the terraces, the valley they step down into, and the ridges beyond ----------
_y = np.arange(-40., 260., 1.); _sm = lambda a, k=7: np.convolve(np.pad(a, k, mode='edge'), np.hanning(2 * k + 1) / np.hanning(2 * k + 1).sum(), 'valid')
_X0 = _sm(np.interp(_y, [-40, 0, 8, 20, 34, 50, 70, 100, 150, 260], [24, 15, 12.2, 7.4, 3.4, 1.4, -3., -13, -30, -60])); _X1 = _sm(np.interp(_y, [-40, 6, 16, 26, 36, 50, 70, 100, 260], [-9, -7, -5.4, -5.6, -7.6, -11., -18, -31, -90]))
def Uz(x, y):
    """height in STEPs, before it is cut into fields; whole numbers are the edges between them"""
    x, y = np.asarray(x, float), np.asarray(y, float); q = x - np.interp(y, _y, _X0) + 2.9 * vn(x / 21. + .4, y / 17. + .2, 3) + .9 * vn(x / 8., y / 8., 6) + .22 * vn(x / 3.1, y / 3.1, 5); w = np.interp(y, _y, _X0) - np.interp(y, _y, _X1)
    return np.where(q > 0, -q / 6.4, np.where(q > -w, -q / w, 1 - (q + w) / 4.4))
LO, HI = -11, 9
def ridge(r, a, d, w, prof, seed, rough):
    az = np.linspace(-60, 60, 601); p = np.convolve(np.pad(np.interp(az, *prof), 60, mode='edge'), np.hanning(121) / np.hanning(121).sum(), 'valid'); x, y = r * np.sin(np.radians(a)) / d, r * np.cos(np.radians(a)) / d
    spur = 1 - 2 * np.abs(fbm(x * 3.1 + seed, y * 3.1, seed, 4)); k = (r / d - 1 - .09 * vn(x * 2.2, seed * 3.3, seed)) * d / w; return np.interp(a, az, p) * (1 + rough * (spur - .5) + .5 * rough * fbm(x * 9, y * 9 + seed, seed + 2, 4)) * np.exp(-np.abs(k) ** 1.6 * np.where(k > 0, .5, 1.))
def wild(x, y):
    """the ground where nobody farms"""
    x, y = np.asarray(x, float), np.asarray(y, float); r, a = np.hypot(x, y), np.degrees(np.arctan2(x, y)); u = Uz(x, y); near = np.where(u < LO, STEP * LO + (u - LO) * 1.9, np.where(u > HI - 4, STEP * (HI - 4) + (u - HI + 4) * .9, STEP * u))
    far = -30 + 6 * fbm(x / 90., y / 90., 1, 3); k = sm(70, 190, r); z = np.maximum(near, -30 + 4 * fbm(x / 60, y / 60, 2, 3)) * (1 - k) + far * k
    for q in ((210, 75, ([-40, -24, -14, -7, 1], [43, 40, 33, 15, 0]), 1, .16), (330, 120, ([-4, 8, 16, 26, 40], [0, 9, 32, 46, 58]), 2, .16), (980, 330, ([-40, -12, 0, 9, 20, 40], [66, 58, 50, 56, 74, 90]), 3, .22), (2500, 800, ([-40, -14, -3, 8, 22, 40], [150, 120, 92, 100, 112, 190]), 4, .24), (5600, 1700, ([-40, -16, -6, 6, 16, 40], [380, 330, 260, 210, 230, 400]), 5, .24)): z = np.maximum(z, -30 + ridge(r, a, *q))
    return z - r ** 2 / 1.5e7
def fields(x, y):
    """height of farmed ground and what it is there: field number, distance to its outer bund, distance to the bank above, how steep, how wet"""
    u = Uz(x, y); e = .06; g = np.hypot((Uz(x + e, y) - Uz(x - e, y)) / (2 * e), (Uz(x, y + e) - Uz(x, y - e)) / (2 * e)); g = np.clip(g, .03, 2.); k = np.floor(u); f = u - k; din, dout = f / g, (1 - f) / g; crest = .15 + .035 * vn(x / 1.7, y / 1.7, 2) + .02 * vn(x * 1.4, y * 1.4, 6); bw = .40 + .08 * vn(x / 2.3, y / 2.3, 7)
    low = k * STEP + crest * sm(bw + .26, bw, din) - .07 * sm(bw + .12, bw + .34, din); up = sm(.40, .03, dout + .07 * vn(x * 1.9, y * 1.9, 4)); z = low + ((k + 1) * STEP + crest - low) * up; return z, k, din, dout, np.clip(1 - np.abs(2 * up - 1), 0, 1) ** .6, sm(.13, .02, z - k * STEP) * (1 - sm(.4, .9, up))
_S = np.array([(-6, 7.), (2.5, 4.9), (5., 3.9), (7.4, 2.6), (9.4, 1.4), (11.3, .1), (13.5, -1.3), (15.5, -3.9), (17., -7.5), (18., -14.), (19, -40)]); shelf = lambda x, y: (np.interp(y, _S[:, 0], _S[:, 1]) - x) * .78 + .22 * vn(x * .9, y * .9, 3)  # metres inside the garden around the pavilion
GZ = 2.35
def land(x, y):
    """the whole ground near us: (height, bed, face, damp, field number, how farmed)"""
    z, k, din, dout, face, damp = fields(x, y); d = shelf(x, y); farm = sm(LO - .2, LO + .3, k) * (1 - sm(HI - 4.4, HI - 3.6, k)) * (1 - sm(86, 100, y)); z = z * farm + wild(x, y) * (1 - farm); g = (GZ + .05 * fbm(x / 2, y / 2, 4, 3)) * sm(-.35, 1.0, d) - .6 * sm(.0, -.5, d) - 9 * (d < -.6); bed = sm(.45, .75, din) * sm(.36, .55, dout) * farm
    on = g > z; return np.where(on, g, z), np.where(on, 0, bed), np.where(on, np.clip(1 - np.abs(2 * sm(0., .95, d) - 1), 0, 1) * .55, face * farm), np.where(on, sm(.16, .03, g), damp * farm), k, farm * ~on
# one fan-shaped mesh from our feet to where the jungle closes; finer near, so that each bund keeps its shape
NA, NR = (520, 560) if QUICK else (1150, 1250); a_ = np.radians(np.linspace(-37, 37, NA)); r_ = np.geomspace(3.6, 135, NR); A2, R2 = np.meshgrid(a_, r_, indexing='ij'); X, Y = np.sin(A2) * R2, np.cos(A2) * R2; Z, BED, FACE, DAMP, KF, FARM = land(X, Y)
grid('terraces', X, Y, Z, M['terrace'], dict(bed=BED, face=FACE, damp=DAMP)); X3, Y3 = np.meshgrid(np.linspace(-60, 60, 40), np.linspace(-60, 3.9, 30), indexing='ij'); o = grid('behind', X3, Y3, np.full(X3.shape, .55), M['terrace'], dict(bed=0 * X3, face=0 * X3, damp=0 * X3))
na, nr = (300, 420) if QUICK else (700, 900); A3, R3 = np.meshgrid(np.radians(np.linspace(-38, 38, na)), np.geomspace(126, 9000, nr), indexing='ij'); X3, Y3 = np.sin(A3) * R3, np.cos(A3) * R3; crowns = 5.5 * np.abs(vn(X3 / 9, Y3 / 9, 1)) + 3 * vn(X3 / 4, Y3 / 4, 2); grid('slopes', X3, Y3, wild(X3, Y3) - 2 + crowns * sm(700, 1500, R3) * np.clip(R3 / 2500, .7, 2.2), M['jungle'])
# Mount Agung: a worn cone with gullies, a notch in its rim
A4, R4 = np.meshgrid(np.linspace(0, 2 * np.pi, 420), np.r_[0, np.geomspace(150, 15000, 200)], indexing='ij'); cx, cy = np.cos(A4) * R4, np.sin(A4) * R4; gl = np.abs(fbm(np.cos(A4) * 3.3 + R4 / 9000, np.sin(A4) * 3.3 + 5, 2, 4)); h = 3500 * np.exp(-(R4 / 4300.) ** .80) - 190 * gl * sm(300, 3000, R4) * np.exp(-R4 / 7000.) + 60 * fbm(cx / 900, cy / 900, 4, 4); h = np.where(R4 < 330, h[:, [int(np.argmin(np.abs(R4[0] - 330)))]] + 50 * np.cos(A4 - 2.4) - 60 * sm(330, 60, R4), h); vx, vy = 27000 * math.sin(math.radians(13.5)), 27000 * math.cos(math.radians(13.5)); grid('agung', vx + R4 * np.cos(A4), vy + R4 * np.sin(A4), h - 60., M['volcano'])
# the sheets of water, one per field: hidden, and lit only to find out where water shows. Fields full of young rice have none to see
GREEN = {-3, -5, 2, 4}; kk = KF[:-1, :-1]; ok = (KF[1:, :-1] == kk) & (KF[:-1, 1:] == kk) & (KF[1:, 1:] == kk) & (FARM[:-1, :-1] > .9) & (FARM[1:, 1:] > .9) & ((BED[:-1, :-1] > .01) | (BED[1:, 1:] > .01)) & ~np.isin(kk, list(GREEN)); i, j = np.nonzero(ok); q = i * NR + j
F = np.stack([q, q + NR, q + NR + 1, q + 1], 1); used, idx = np.unique(F, return_inverse=True); W = np.stack([X, Y, KF * STEP], -1).reshape(-1, 3)[used]; me = bpy.data.meshes.new('watersheets'); me.from_pydata(W, [], idx.reshape(-1, 4)); o = bpy.data.objects.new('watersheets', me); C.objects.link(o); o.hide_render = True; print('water', len(F), 'levels', sorted(set(kk[ok].astype(int))))
