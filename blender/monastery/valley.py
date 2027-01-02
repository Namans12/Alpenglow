"""The valley below the monastery: python -I valley.py <out dir>
An invented place, grown instead of drawn: a block of land is lifted while a river and its side streams cut down into it, until ridges, spurs and side valleys balance. Writes mtn.npz, a fan of ground centred on the eye, and shade.png to check it by."""
import sys, math, heapq, numpy as np
from numba import njit
from scipy.ndimage import map_coordinates, gaussian_filter, distance_transform_edt, zoom
OUT = sys.argv[1]; X0, X1, Y0, Y1, DROP = -11000., 11000., -2000., 24000., 270.
def noise(x, y, s): G = np.random.default_rng(s).random((512, 512), dtype='f4'); return map_coordinates(G, [y % 512, x % 512], order=3, mode='wrap') * 2 - 1
fb = lambda x, y, s, o=4: sum(noise(x * 2 ** k + 31 * k, y * 2 ** k, s + k) * .5 ** k for k in range(o)); sm = lambda a, b, x: (lambda q: q * q * (3 - 2 * q))(np.clip((x - a) / (b - a), 0, 1))
RV = np.array([(-1500, -2000), (-1150, -300), (-760, 900), (-430, 1750), (-760, 2650), (-330, 3700), (-760, 4900), (-260, 6300), (-620, 8000), (150, 9800), (-250, 11800), (500, 14200), (100, 17000), (900, 20500), (700, 24000)], float)
def spline(P, n=24):
    Q = np.concatenate([[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]]); o = []
    for i in range(1, len(Q) - 2): t = np.linspace(0, 1, n, endpoint=False)[:, None]; a, b, c, d = Q[i - 1:i + 3]; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.concatenate(o + [P[-1:]])
LINE = spline(RV); AL = np.r_[0, np.cumsum(np.hypot(*np.diff(LINE, axis=0).T))]
@njit(cache=False)
def carve(z, base, kf, lim, dx, its):
    """steady state of stream cutting against uplift: every cell drains to the river by the lowest way out, and its slope follows from the land it drains"""
    n, m = z.shape; N = n * m; par = np.full(N, -1, np.int64); order = np.empty(N, np.int64); dist = np.empty(N); area = np.empty(N)
    for it in range(its):
        seen = np.zeros(N, np.bool_); h = [(0., np.int64(0))]; h.pop(); c = 0
        for i in range(N):
            if base.flat[i]: seen[i] = True; par[i] = i; heapq.heappush(h, (z.flat[i], np.int64(i)))
        while h:
            e, i = heapq.heappop(h); order[c] = i; c += 1; a, b = i // m, i % m
            for da in (-1, 0, 1):
                for db in (-1, 0, 1):
                    p, q = a + da, b + db
                    if (da == 0 and db == 0) or p < 0 or q < 0 or p >= n or q >= m: continue
                    j = p * m + q
                    if seen[j]: continue
                    seen[j] = True; par[j] = i; dist[j] = dx * (1.41421356 if da and db else 1.); heapq.heappush(h, (max(z.flat[j], e + 1e-4), np.int64(j)))
        for i in range(N):                                                      # the steepest way down, where there is one
            if base.flat[i]: continue
            a, b = i // m, i % m; best = (z.flat[i] - z.flat[par[i]]) / dist[i]; 
            for da in (-1, 0, 1):
                for db in (-1, 0, 1):
                    p, q = a + da, b + db
                    if (da == 0 and db == 0) or p < 0 or q < 0 or p >= n or q >= m: continue
                    l = dx * (1.41421356 if da and db else 1.); s = (z[a, b] - z[p, q]) / l
                    if s > best and z[p, q] < z[a, b] and z.flat[par[i]] < z[a, b]: best = s; par[i] = p * m + q; dist[i] = l
        ix = np.argsort(z.ravel()) if False else order
        area[:] = dx * dx
        # order by height for the sum, since a parent is always lower or earlier
        ks = np.empty(N)
        for k in range(N): ks[order[k]] = k
        key = z.ravel().copy(); 
        for k in range(N):
            i = order[k]
            if par[i] != i and key[i] <= key[par[i]]: key[i] = key[par[i]] + 1e-5
        o2 = np.argsort(key)
        for k in range(N - 1, -1, -1):
            i = o2[k]
            if par[i] != i: area[par[i]] += area[i]
        for k in range(N):
            i = o2[k]
            if par[i] == i: continue
            s = kf.flat[i] * area[i] ** -.45; L = lim.flat[i]; s = L * s / (s ** 4 + L ** 4) ** .25; new = z.flat[par[i]] + dist[i] * s; z.flat[i] = new if it < its - 1 or its == 1 else .5 * z.flat[i] + .5 * new
    return z, area
@njit(cache=False)
def talus(z, lim, dx):
    """no slope steeper than lim in any direction. Stream cutting limits slopes along each stream only, and leaves walls and needles where two streams back on to each other"""
    n, m = z.shape
    for _ in range(3):
        for si, sj in ((1, 1), (-1, 1), (1, -1), (-1, -1)):
            for a in range(n):
                i = a if si > 0 else n - 1 - a
                for b in range(m):
                    j = b if sj > 0 else m - 1 - b; w = z[i, j]; l = lim[i, j] * dx
                    for p, q, k in ((i - si, j, 1.), (i, j - sj, 1.), (i - si, j - sj, 1.41421356), (i + si, j - sj, 1.41421356)):
                        if 0 <= p < n and 0 <= q < m: w = min(w, z[p, q] + l * k)
                    z[i, j] = w
    return z
def fields(dx):
    x, y = np.arange(X0, X1, dx), np.arange(Y0, Y1, dx); X, Y = np.meshgrid(x, y, indexing='ij'); on = np.zeros(X.shape, bool); i, j = np.round((LINE[:, 0] - X0) / dx).astype(int), np.round((LINE[:, 1] - Y0) / dx).astype(int)
    for (a, b), (c, d) in zip(zip(i, j), zip(i[1:], j[1:])):
        for q in np.linspace(0, 1, max(abs(c - a), abs(d - b)) * 2 + 1): on[min(len(x) - 1, max(0, int(round(a + (c - a) * q)))), min(len(y) - 1, max(0, int(round(b + (d - b) * q))))] = True
    D, (ii, jj) = distance_transform_edt(~on, return_indices=True); rz = -DROP + .0042 * np.clip(y, 0, None)[jj]; return X, Y, on, D * dx, rz
z = None
for dx, its in ((100., 60), (50., 16), (25., 8), (12.5, 4)):
    X, Y, on, D, rz = fields(dx); RR = np.hypot(X, Y); k_ = (1 - .72 * sm(3600, 1500, RR)) * (95 + 90 * sm(7000, 14000, Y) + 95 * sm(1500, 6000, -X) * sm(4000, 9000, Y)) * (1 + .5 * fb(X / 2600, Y / 2600, 5, 3)); lim_ = np.clip(.60 + .22 * fb(X / 700, Y / 700, 9) + .15 * sm(700, 1900, (z if z is not None and z.shape == X.shape else zoom(z, (X.shape[0] / z.shape[0], X.shape[1] / z.shape[1]), order=1) if z is not None else D * .3)), .36, .86)
    z = D * .25 + 60 * fb(X / 900, Y / 900, 2) + rz if z is None else zoom(z, (X.shape[0] / z.shape[0], X.shape[1] / z.shape[1]), order=1) + dx * .22 * fb(X / (dx * 5), Y / (dx * 5), 20 + int(dx), 2)
    z = np.ascontiguousarray(z); z[on] = rz[on]; z, area = carve(z, on, np.ascontiguousarray(k_), np.ascontiguousarray(lim_), dx, its); print('grid', z.shape, 'top', round(z.max()))
hi = sm(700, 1700, z - rz); wx, wy = X + 240 * fb(X / 900, Y / 900, 71, 3), Y + 240 * fb(X / 900, Y / 900, 75, 3); w_ = np.ones_like(z); am = 130.
for o, L in enumerate((900, 430, 210, 100)): q = (1 - np.abs(noise(wx / L, wy / L, 80 + o))) ** 2; z = z + hi * am * w_ * (q - .55); w_ = np.clip(q * 1.5, 0, 1); am *= .55   # buttresses and gullies on the high peaks
z = talus(np.ascontiguousarray(z), np.ascontiguousarray(.80 + .10 * fb(X / 500, Y / 500, 61, 3) + .50 * hi * sm(-.1, .5, fb(X / 1100, Y / 1100, 62, 3))), 12.5)
RR = np.hypot(X, Y); cap = rz + 26 + .10 * D + 14 * fb(X / 260, Y / 260, 51, 4) + 2600 * sm(1500, 4300, RR + 420 * fb(X / 900, Y / 900, 52, 3)) ** 1.6; d_ = z - cap; z = cap + np.where(d_ < -60, d_, np.where(d_ > 60, d_ * .0 + 0, -(60 - d_) ** 2 / 240)); z = gaussian_filter(z, .8); big = gaussian_filter(np.clip((np.log10(area) - 5.9) / 1.2, 0, 1), 1.2)
# the floor: gravel the river has laid down, and the older terraces it has since cut through
wob = 130 * fb(X / 420, Y / 420, 31, 3); fill = rz + 3 + .012 * D; z1 = np.maximum(z, np.where(D < 1500, fill, -9e9)); edge = D + wob - np.interp(Y, [0, 2500, 6000, 12000], [170, 210, 260, 320]); ter = rz + 38 + .045 * D + 5 * fb(X / 300, Y / 300, 33); up = sm(0, 42, edge); z1 = np.maximum(z1, np.where(D < 1400, fill * (1 - up) + np.minimum(ter, fill + 200) * up, -9e9)); soft = gaussian_filter(z1, 2.); k = sm(6, 0, z1 - z - 1); z1 = z1 * k + soft * (1 - k) * .5 + z1 * (1 - k) * .5
braid = fb(X / 150 + 2 * noise(X / 300, Y / 300, 41), Y / 420, 40, 3); rv = np.clip(np.maximum(sm(34, 20, D + wob * .15), sm(.30, .44, braid) * sm(150, 90, D + wob * .5)), 0, 1); flat_ = sm(4, 22, z1 - z) * sm(.16, .08, np.hypot(*np.gradient(gaussian_filter(z1, 1.5), 12.5)))
NA, NR, R0, FAR = 2400, 1500, 330., 23500.; th = np.radians(np.linspace(-38, 38, NA)); r = np.geomspace(R0, FAR, NR); R, T = np.meshgrid(r, th); PX, PY = np.sin(T) * R, np.cos(T) * R; gx, gy = (PX - X0) / 12.5, (PY - Y0) / 12.5; at = lambda F, o=1: map_coordinates(F, [gx, gy], order=o, mode='nearest')
h = at(z1, 3); sl = at(np.hypot(*np.gradient(gaussian_filter(z1, 1.), 12.5))); fl, river = at(flat_), at(rv); det = np.zeros_like(h); w = np.ones_like(h); amp = 15.; wx, wy = PX + 18 * noise(PX / 70, PY / 70, 90), PY + 18 * noise(PX / 70, PY / 70, 91)
for o, L in enumerate([70, 34, 17, 8]): q = (1 - np.abs(noise(wx / L, wy / L, 10 + o))) ** 2; det += amp * w * (q - .5); w = np.clip(q * 1.6, 0, 1); amp *= .52
h2 = h + det * np.clip((sl - .25) / .5, .04, 1.2) * (1 - fl) - 2.5 * river; near = np.interp(np.degrees(T), [-38, 4, 14, 38], [-64, -64, -40, -30]); k = sm(1100, 380, R); h2 = np.minimum(h2, near * k + (1 - k) * 9e3 * np.clip((R - 380) / 700, 0, 1) + 0 * h2); h2 = h2 - R ** 2 / (2 * 6.37e6 * 1.15)
gxx, gyy = np.gradient(gaussian_filter(z1, 1.), 12.5); conc = at(gaussian_filter(z1, 6) - z1); elev = h + DROP + 1900.
np.savez(OUT + '/mtn.npz', X=PX.astype('f4'), Y=PY.astype('f4'), Z=h2.astype('f4'), elev=elev.astype('f4'), slope=sl.astype('f4'), conc=conc.astype('f4'), river=river.astype('f4'), floor=fl.astype('f4')); print('mesh', h2.shape, 'top', h2.max(), 'low', h2.min())
from PIL import Image                                                           # the view, roughly
W, H_ = 1200, 675; im = np.ones((H_, W, 3)) * (.55, .68, .85); cols = np.arctan((np.arange(W) / W - .5) * 1.2497); ci = ((np.degrees(cols) + 38) / 76 * (NA - 1)).astype(int); top = np.full(W, H_); n_ = np.sqrt(gxx ** 2 + gyy ** 2 + 1); sh = np.clip((gxx * .55 + gyy * .25 + .55) / n_, 0, 1); S_ = at(sh)[ci]; HH, EL, FL, RI, SL = h2[ci], elev[ci], fl[ci], river[ci], sl[ci]
for k in range(NR):
    y = np.clip((.5 - (HH[:, k] - 1.75) / (r[k] * np.cos(cols)) / 1.2497 * 16 / 9) * H_, 0, H_).astype(int); sn = np.clip((EL[:, k] - 3050 - 400 * (SL[:, k] - .6)) / 200, 0, 1)[:, None]; c = np.array([.42, .31, .22]) * (1 - sn) + .95 * sn; c = np.where(FL[:, k, None] > .5, (.42, .38, .27), c); c = np.where(RI[:, k, None] > .5, (.5, .58, .62), c); c = c * (.25 + .95 * S_[:, k, None]); hz = 1 - math.exp(-r[k] / 30000); c = c * (1 - hz) + np.array([.55, .66, .8]) * hz
    for x in np.flatnonzero(y < top): im[y[x]:top[x], x] = c[x]; top[x] = y[x]
Image.fromarray((np.clip(im, 0, 1) ** .8 * 255).astype('u1')).save(OUT + '/shade.png')
