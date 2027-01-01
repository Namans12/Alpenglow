# ---------- the pond, the moss and the hill behind ----------
SHORE = np.array([(-12, 9.6), (-9, 8.1), (-5.4, 7.7), (-3.1, 8.0), (-1.5, 8.9), (-.55, 10.2), (-.5, 11.8), (.25, 13.4), (1.5, 15.0), (2.5, 17.0), (3.4, 19.2), (5.6, 21.6), (9., 24.4), (8.2, 26.2), (4.4, 24.4), (1.9, 22.6), (-.4, 22.9), (-3.4, 24.0), (-6.6, 23.2), (-8.4, 20.8), (-7.6, 18.6), (-6.3, 16.7), (-6.2, 14.9), (-7.4, 13.7), (-9.4, 13.2), (-12, 12.4)])
def smoothloop(P, n=7):
    Q = []; m_ = len(P)
    for i in range(m_):
        a, b_, c, d_ = P[i - 1], P[i], P[(i + 1) % m_], P[(i + 2) % m_]
        for q in np.arange(n) / n: Q.append(.5 * (2 * b_ + (c - a) * q + (2 * a - 5 * b_ + 4 * c - d_) * q * q + (3 * b_ - a - 3 * c + d_) * q ** 3))
    return np.array(Q)
SL = smoothloop(SHORE)
def wet(x, y):
    """metres from the shore, positive in the water"""
    x, y = np.asarray(x, float), np.asarray(y, float); sh = x.shape; X_, Y_ = x.ravel(), y.ravel(); D = np.full(len(X_), 1e9); inn = np.zeros(len(X_), bool)
    for a, b_ in zip(SL, np.roll(SL, -1, 0)):
        e = b_ - a; u = np.clip(((X_ - a[0]) * e[0] + (Y_ - a[1]) * e[1]) / (e @ e), 0, 1); D = np.minimum(D, np.hypot(X_ - a[0] - u * e[0], Y_ - a[1] - u * e[1])); c = (a[1] > Y_) != (b_[1] > Y_); inn ^= c & (X_ < (b_[0] - a[0]) * (Y_ - a[1]) / ((b_[1] - a[1]) or 1e-9) + a[0])
    D = np.where(inn, D, -D); return (D + .10 * vn(X_ / .7, Y_ / .7, 1) + .04 * vn(X_ / .23, Y_ / .23, 2)).reshape(sh)
ISLE = (-2.9, 17.6)
def ground_z(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float); q = wet(x, y); q = np.minimum(q, np.hypot((x - ISLE[0]) / 1.25, (y - ISLE[1]) / .85) - 1.); L = np.clip(-q, 0, None); u, v = inhouse(x, y)
    hill = 1.55 * sm(23.5, 34, y) + 1.1 * sm(-6.2, -13, x) * sm(13, 18, y) + .55 * np.exp(-((x - 1.6) / 1.5) ** 2 - ((y - 12.6) / 1.6) ** 2)
    z = .40 * (1 - np.exp(-L / .28)) + .05 * np.minimum(L, 3) + (hill + .10 * fbm(x / 1.9, y / 1.9, 0)) * sm(0, 2.2, L) + .018 * fbm(x / .33, y / .33, 3) * sm(0, .3, L); flat_ = sm(-2.0, -.6, u) * sm(13, 9, v); z = np.where(q < 0, z * (1 - flat_) + np.minimum(z, .52) * flat_, z)
    return np.where(q > 0, -.75 * sm(0, 1.3, q) - .03, z)
gz = lambda x, y: ground_z(np.asarray(x, float), np.asarray(y, float))
PATH = np.array([H2(-.55, 2.1), H2(-1.15, 2.9), (.02, 7.6), (.12, 8.55), (.55, 9.4), (.62, 10.4), (1.35, 11.1), (1.7, 12.2), (2.3, 13.2)])      # stepping stones from the veranda
def nearpath(x, y): return np.min([np.hypot(x - a, y - b_) for a, b_ in smoothloop(PATH, 5)[:len(PATH) * 5 - 5]], 0)
gx = np.concatenate([np.linspace(-60, -13.4, 60), np.linspace(-13.2, 7.2, 420), np.linspace(7.5, 60, 60)]); gy = np.concatenate([np.linspace(-6, 3.4, 40), np.linspace(3.5, 28, 520), np.linspace(28.3, 120, 130)]); X, Y = np.meshgrid(gx, gy, indexing='ij'); Z = ground_z(X, Y)
m, t, p = new('ground'); g = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; n1 = noise(t, g, .8, 8, .65); n2 = noise(t, g, 5.5, 9, .7); n3 = noise(t, g, 34., 6, .7)
mossy = mixc(t, n2, by((.040, .070, .012), (.032, .058, .010), (.048, .064, .013), (.044, .050, .016)), by((.105, .150, .026), (.082, .124, .022), (.118, .128, .030), (.100, .100, .036))); mossy = mixc(t, 1., mossy, ramp(t, n3, [(.3, .38), (.7, .95)]), 'MULTIPLY')
h = nd(t, 'ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = .4; t.links.new(tex(t, 'forest_floor', 'Diffuse', g, .55), h.inputs['Color']); soil = mixc(t, 1., h.outputs[0], (.30, .27, .21), 'MULTIPLY'); c = mixc(t, ramp(t, mth(t, 'ADD', n1, mth(t, 'MULTIPLY', n2, .35)), [(.68, 0.), (.82, .7)]), mossy, soil); c = mixc(t, at('path'), c, mixc(t, n3, (.075, .062, .048), (.17, .145, .115)))
c = mixc(t, at('bed'), c, mixc(t, 1., tex(t, 'river_small_rocks', 'Diffuse', g, .8), (.20, .21, .16), 'MULTIPLY')); t.links.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .95; p.inputs['Specular IOR Level'].default_value = .12; bp = nd(t, 'ShaderNodeBump'); bp.inputs['Distance'].default_value = .035; t.links.new(mth(t, 'ADD', n2, mth(t, 'MULTIPLY', n3, .5)), bp.inputs['Height']); t.links.new(bp.outputs[0], p.inputs['Normal'])
grid('ground', X, Y, Z, m, dict(bed=sm(.05, -.10, Z), path=sm(.62, .28, nearpath(X, Y) + .10 * vn(X / .3, Y / .3, 4)) * .8))
# Higashiyama: a wooded ridge a kilometre off, all trees
hx, hy = np.meshgrid(np.linspace(-1500, 1300, 220), np.linspace(420, 1900, 130), indexing='ij'); ridge = lambda x, y: 255 * np.exp(-((x + 430) / 430) ** 2 - ((y - 1330) / 420) ** 2) + 175 * np.exp(-((x - 260) / 520) ** 2 - ((y - 1450) / 420) ** 2) + 95 * np.exp(-((x + 1050) / 380) ** 2 - ((y - 1050) / 330) ** 2); hz = ridge(hx, hy) * (1 + .22 * fbm(hx / 210, hy / 210, 2)) + 9 * fbm(hx / 60, hy / 60, 5) - 14
m, t, p = new('hills'); g = nd(t, 'ShaderNodeNewGeometry').outputs['Position']; t.links.new(mixc(t, noise(t, g, .03, 8, .7), (.018, .030, .012), (.045, .060, .022)), p.inputs['Base Color']); p.inputs['Roughness'].default_value = 1.; grid('hills', hx, hy, hz, m)
def hill_z(x, y):
    i, j = np.clip((x + 1500) / 2800 * 219, 0, 218.99), np.clip((y - 420) / 1480 * 129, 0, 128.99); a, b_ = i.astype(int), j.astype(int); u, v = i - a, j - b_; return (hz[a, b_] * (1 - u) + hz[a + 1, b_] * u) * (1 - v) + (hz[a, b_ + 1] * (1 - u) + hz[a + 1, b_ + 1] * u) * v
def field(n, x0, x1, y0, y1, ok, edge=.6):
    """random places in the garden that the camera can see, off the house, kept with probability ok"""
    x, y = rng.uniform(x0, x1, n), rng.uniform(y0, y1, n); u, v = inhouse(x, y); k = (np.abs(x) < y * TH / 2 + edge) & ~((u > -.12) & (v < 9.3)); x, y = x[k], y[k]; z = gz(x, y); k = rng.random(len(x)) < ok(x, y, z); return np.stack([x[k], y[k], z[k]], 1)
