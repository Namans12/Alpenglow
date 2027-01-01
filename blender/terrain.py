"""Real elevation -> camera-centred polar mesh with rock detail, plus forest points: python -I terrain.py <teton|ersfjord|fuji|villa|udaipur> <dem.npz> <out dir>
'villa' looks the other way across the lake in the Fuji survey, over the hills that stand in for an Italian lake."""
import sys, math, numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
# standing point, compass bearing of the view, nearest ring (m), height stretch, forest
PLACES = dict(teton=(43.89, -110.68, 249., 900, 1.12, True), ersfjord=(69.7010, 18.5850, 277., 260, 1.0, False), fuji=(35.5232, 138.7465, 176.6, 420, 1.0, True), villa=(35.5225, 138.7520, 231., 520, 1.3, True),
    udaipur=(24.5700, 73.6830, 238., 700, 1.25, True))  # from the south-east shore of Lake Pichola, over the Aravalli hills
NAME, SRC, OUT = sys.argv[1:4]; LA, LO, AZ, R0, UP, WOODS = PLACES[NAME]; VILLA = NAME == 'villa'; PICHOLA = NAME == 'udaipur'; EYE = 14.7 if VILLA else 3.4; NAME = 'fuji' if VILLA else NAME  # same survey, same kind of shore
d = np.load(SRC); H = d['H'].astype(np.float32); n = 2 ** int(d['Z'])
def px(lat, lon): return ((lon + 180) / 360 * n - d['x0']) * 256, ((1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * n - d['y0']) * 256
cx, cy = px(LA, LO); lake = float(np.median(H[int(cy) - 20:int(cy) + 20, int(cx) - 20:int(cx) + 20])) if NAME == 'teton' else 0.
if NAME == 'fuji': qx, qy = px(LA - 700 / 111320, LO - (900 / 90600 if VILLA else 0)); lake = float(np.median(H[int(qy) - 8:int(qy) + 8, int(qx) - 8:int(qx) + 8]))
if PICHOLA: lake = 591.
print('water level', lake)
NA, NR = 2600, 1100; FAR = dict(teton=24000, ersfjord=19000, fuji=26000, udaipur=15000)[NAME]
th = np.radians(np.linspace(-41, 41, NA)); r = np.geomspace(R0, FAR, NR)
R, T = np.meshgrid(r, th); X = np.sin(T) * R; Y = np.cos(T) * R
a = math.radians(AZ); E = np.sin(a) * Y + np.cos(a) * X; N = np.cos(a) * Y - np.sin(a) * X
gx, gy = px(LA + N / 111320, LO + E / (111320 * math.cos(math.radians(LA)))); inside = (gx > 1) & (gy > 1) & (gx < H.shape[1] - 2) & (gy < H.shape[0] - 2)
at = lambda A: map_coordinates(A, [gy, gx], order=1)
h = np.where(inside, map_coordinates(H, [gy, gx], order=3, mode='nearest') - lake, -5)
conc = at(gaussian_filter(H, 3) - H)
if NAME == 'fuji':  # the survey's grid shows as steps along a flat shore: soften the low ground only
    soft = np.where(inside, at(gaussian_filter(H, 2.2)) - lake, -5); k = np.clip((h - 5) / 25, 0, 1); h = soft * (1 - k) + h * k
if PICHOLA:  # shallow bays, islands and roofs blur the survey near the water: give the far shore one clean line, and let the land rise behind it
    deg = np.degrees(T); shore = np.interp(deg, [-41, -28, -18, -8, 2, 10, 16, 22, 30, 41], [1150, 1250, 1500, 1750, 1700, 1500, 1150, 820, 760, 740]); shore += 60 * np.sin(deg * .9 + 1) + 32 * np.sin(deg * 2.3) + 14 * np.sin(deg * 7.1)
    soft = np.where(inside, at(gaussian_filter(H, 2.5)) - lake, 0); k = np.clip((h - 14) / 30, 0, 1); h = soft * (1 - k) + h * k; q = R - shore; h = np.where(q < 0, q * .05 - .5, np.maximum(h, 1.6 + 3.2 * (1 - np.exp(-np.clip(q, 0, None) / 90)))); conc = np.where(q < 60, 0, conc)
rng = np.random.default_rng(4)
def noise(x, y, seed):
    G = np.random.default_rng(seed).random((512, 512), dtype=np.float32); return map_coordinates(G, [y % 512, x % 512], order=3, mode='wrap') * 2 - 1
gyy, gxx = np.gradient(gaussian_filter(H, 1.0)); mpp = 156543 * math.cos(math.radians(LA)) / n * 1.; sl = at(np.hypot(gxx, gyy) / mpp)
# ridged detail finer than the survey, strongest on steep ground
det = np.zeros_like(h); w = np.ones_like(h); amp = 5. if NAME == 'fuji' else 11. if PICHOLA else 17.; wx = X + 25 * noise(X / 90, Y / 90, 90); wy = Y + 25 * noise(X / 90, Y / 90, 91)
for o, L in enumerate([190, 95, 48, 25, 13]):
    k = 1 - np.abs(noise(wx / L, wy / L, 10 + o)); k = k * k; det += amp * w * (k - .5); w = np.clip(k * 1.6, 0, 1); amp *= .52
near = 1. if NAME != 'ersfjord' else np.clip(R / 1800, .12, 1)
land = np.clip((h - 1.5) / 12, 0, 1); h2 = h + (det * np.clip((sl - .18) / .6, 0, 1.25) + noise(X / 60, Y / 60, 40)) * land * near
h2 = (np.where(h < 1.5, -6, h2) if NAME != 'fuji' else np.where(h < 1.2, (h - 1.2) * .8, h2 - 1.2 + .25 * np.clip(noise(X / 14, Y / 14, 44) * (1 - np.clip(h / 12, 0, 1)), -1, 1))) * UP - (R ** 2) / (2 * 6.37e6 * 1.15)
np.savez(f'{OUT}/mtn.npz', X=X.astype('f4'), Y=Y.astype('f4'), Z=h2.astype('f4'), elev=h.astype('f4'), slope=sl.astype('f4'), conc=conc.astype('f4'), NA=NA, NR=NR)
print('mesh', h2.shape, 'highest', float(h2.max()), 'inside', float(inside.mean()))
if WOODS:
    M = 2600000; t = np.radians(rng.uniform(-40, 40, M)); rr = np.sqrt(rng.uniform((900 if NAME == 'teton' else 600) ** 2, (10500 if NAME == 'teton' else 9000) ** 2, M))
    u = (np.degrees(t) + 41) / 82 * (NA - 1); v = np.log(rr / R0) / np.log(FAR / R0) * (NR - 1); s = lambda A: map_coordinates(A, [u, v], order=1)
    el, ss, zz = s(h), s(sl), s(h2); x = np.sin(t) * rr; y = np.cos(t) * rr; patch = noise(x / 420, y / 420, 70) * .6 + noise(x / 130, y / 130, 71) * .4
    p = np.clip((930 - el + patch * 260) / 220, 0, 1) * np.clip((.95 - ss) / .3, 0, 1) * np.clip((patch + .62) * 2.4, .02, 1) * (el > 2.5) * np.clip(1.25 - rr / 14000, .35, 1)
    if NAME == 'fuji':  # wooded slopes to the tree line; fields, gardens and the town on the flat by the water
        flat = np.clip((.10 - ss) / .05, 0, 1) * np.clip((75 - el) / 30, 0, 1); p = np.clip((1450 - el + patch * 300) / 250, 0, 1) * np.clip((1.1 - ss) / .3, 0, 1) * np.clip((patch + .75) * 2.2, .1, 1) * (el > 2.2) * np.clip(1.2 - rr / 11000, .3, 1) * (1 - .62 * flat)
    if PICHOLA:  # dry scrub, thicker in the folds, and gardens along the water
        fold = at(gaussian_filter(H, 5) - gaussian_filter(H, 1)); cf = s(fold); p = np.clip((patch + .55 + cf / 14) * 1.3, .05, 1) * np.clip((1.3 - ss) / .4, 0, 1) * (el > 1.8) * np.clip(1.1 - rr / 11000, .15, 1)
    ang = (h2 - EYE) / R; cum = np.maximum.accumulate(ang, 1); vis = (zz + 30 - EYE) / rr >= map_coordinates(cum, [u, np.maximum(v - 1, 0)], order=1)  # only points the eye can see
    k = (rng.random(M) < p) & vis; print('trees', k.sum()); sc = rng.uniform(.65, 1.25, k.sum()) * np.clip(1.15 - el[k] / 2200, .55, 1.1) * np.clip(rr[k] / 6000, 1, 1.5) ** .4
    np.savez(f'{OUT}/forest.npz', P=np.stack([x[k], y[k], zz[k] - .6], 1).astype('f4'), S=sc.astype('f4'), A=rng.uniform(0, 6.28, k.sum()).astype('f4'))
    if NAME == 'fuji' or PICHOLA:
        q = (el > 2.2) & (el < 75) & (ss < .13) & (rr < (3600 if PICHOLA else 5200)) & vis & (rng.random(M) < .012 * np.clip(1.5 - el / 50, .1, 1.4) * np.clip(noise(x / 260, y / 260, 77) * 1.6 + .7, .05, 1.4)); i = np.flatnonzero(q); keep = []
        for a in i[:9000]:  # no two houses on the same plot
            if all((x[a] - x[b]) ** 2 + (y[a] - y[b]) ** 2 > 17 ** 2 for b in keep[-1400:]): keep.append(a)
        print('houses', len(keep)); np.savez(f'{OUT}/town.npz', P=np.stack([x[keep], y[keep], zz[keep]], 1).astype('f4'))
