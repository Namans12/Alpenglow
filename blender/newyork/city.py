"""New York's public building map, turned into this scene's own metres: python -I city.py <buildings.geojson> <out>
x is to the right of the picture, y away from the terrace, z above the river. The city is mirrored left to right.
Writes city.npz (building outlines, cars, trees, street lamps) and ground_a/b.png (red road, green planting, blue pavement; black is water)."""
import json, sys
import numpy as np
from math import radians, sin, cos
from PIL import Image, ImageDraw
from scipy import ndimage as nd
src, out = sys.argv[1:3]
LA, LO, YAW, EYE = 40.7640, -73.9560, radians(214), 162.
rng = np.random.default_rng(11)
def loc(lon, lat):
    e, n = (np.asarray(lon) - LO) * 84300, (np.asarray(lat) - LA) * 111200
    return np.stack([-(e * cos(YAW) - n * sin(YAW)), e * sin(YAW) + n * cos(YAW)], -1)
AVE = np.array([-sin(radians(29 + 180) - YAW), cos(radians(209) - YAW)]); ST = np.array([AVE[1], -AVE[0]])   # directions of avenues and cross streets

# ---------- buildings ----------
P, H, G, Y, N = [], [], [], [], []
for f in json.load(open(src, encoding='utf8'))['features']:
    p = f['properties']; h = float(p.get('height_roof') or 0) * .3048
    if h < 2.5: continue
    for poly in f['geometry']['coordinates']:
        q = loc(*np.array(poly[0], float)[:-1].T); keep = [0]
        for i in range(1, len(q)):       # drop points that add nothing at this distance
            if np.hypot(*(q[i] - q[keep[-1]])) > .5: keep.append(i)
        q = q[keep]
        if len(q) > 3:
            a, b = np.roll(q, 1, 0) - q, np.roll(q, -1, 0) - q; k = np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]) > np.maximum(.5, .00035 * np.hypot(*q.mean(0))) * np.maximum(np.hypot(*a.T), np.hypot(*b.T)) * .5
            if k.sum() >= 3: q = q[k]
        if len(q) < 3: continue
        if (q[:, 0] * np.roll(q[:, 1], -1) - q[:, 1] * np.roll(q[:, 0], -1)).sum() < 0: q = q[::-1]
        P.append(q); H.append(h); G.append(max(2.4, float(p.get('ground_elevation') or 0) * .3048)); Y.append(int(p.get('construction_year') or 0)); N.append((p.get('name') or '')[:40])
M = np.array([q.mean(0) for q in P]); H, G, Y = map(np.array, (H, G, Y)); print('buildings', len(P))

# ---------- ground ----------
def raster(x0, x1, y1, s):
    w, h = int((x1 - x0) / s), int(y1 / s); im = Image.new('1', (w, h)); d = ImageDraw.Draw(im)
    for q in P: d.polygon([((x - x0) / s, y / s) for x, y in q], fill=1, outline=1)
    b = np.array(im); far = nd.distance_transform_edt(~b) * s
    isl = Image.new('1', (w, h)); a, c = loc(-73.9613, 40.7499), loc(-73.9520, 40.7603); t = (c - a) / np.hypot(*(c - a)); n = np.array([-t[1], t[0]])
    ImageDraw.Draw(isl).polygon([tuple((v - [x0, 0]) / s) for v in (a - n * 14, a + t * 90 - n * 52, c - n * 70, c + n * 70, a + t * 90 + n * 52, a + n * 14)], fill=1)
    wet = (far > 44) & ~np.array(isl); lab, _ = nd.label(wet); r = loc(-73.9566, 40.7574); i, j = int(r[1] / s), int((r[0] - x0) / s); river = lab == lab[i, j]
    land = ~nd.binary_dilation(river, iterations=max(1, int(6 / s)))
    land = nd.distance_transform_edt(nd.distance_transform_edt(~land) * s < 55) * s > 55; land = nd.gaussian_filter(land.astype('f4'), 14 / s) > .5   # fill notches between piers, then straighten
    shore = nd.distance_transform_edt(land) * s                                       # metres in from the bulkhead
    block = nd.binary_erosion(nd.binary_dilation(b, iterations=round(5.5 / s)), iterations=round(5.5 / s), border_value=1)
    edge = nd.distance_transform_edt(~block) * s; road = land & (edge > 4.2) & (shore > 7)
    wide = nd.distance_transform_edt(edge > 4.2) * s; park = land & (edge > 26) & (shore > 40)      # open ground too wide for a street
    park |= np.array(isl) & land & (edge > 9) & (shore > 7); park = nd.binary_opening(park, iterations=2); pave = land & ~road & ~park & ~b
    yard = block & ~b & (nd.distance_transform_edt(block) * s > 11); road &= ~park
    Image.fromarray(np.stack([road * 255, (park | yard) * 255, pave * 200 + b * 120], -1).astype('u1')).save(f'{out}/ground_{"a" if s < 2 else "b"}.png')
    return dict(x0=x0, s=s, land=land, road=road, park=park, shore=shore, edge=edge, b=b, yard=yard)
A = raster(-2000, 2000, 3200, 1.25); B = raster(-7500, 7500, 10500, 5.)
gy, gx = np.meshgrid(np.arange(0, 10500, 60.), np.arange(-7500, 7500, 60.), indexing='ij'); num = np.zeros(gx.shape); den = num + 1e-6; ii, jj = (M[:, 1] // 60).astype(int), ((M[:, 0] + 7500) // 60).astype(int); ok = (ii >= 0) & (ii < gx.shape[0]) & (jj >= 0) & (jj < gx.shape[1])
np.add.at(num, (ii[ok], jj[ok]), G[ok]); np.add.at(den, (ii[ok], jj[ok]), 1.); EL = np.maximum(2.4, nd.gaussian_filter(num, 2.2) / nd.gaussian_filter(den, 2.2)); EL[nd.gaussian_filter(den, 2.2) < .01] = 2.4
elev = lambda xy: nd.map_coordinates(EL, [xy[:, 1] / 60 - .5, (xy[:, 0] + 7500) / 60 - .5], order=1, mode='nearest')
at = lambda m, xy, g=A: m[np.clip((xy[:, 1] / g['s']).astype(int), 0, m.shape[0] - 1), np.clip(((xy[:, 0] - g['x0']) / g['s']).astype(int), 0, m.shape[1] - 1)]
see = lambda xy: (np.abs(xy[:, 0]) < xy[:, 1] * .62 + 40) & (xy[:, 1] > 330)

# ---------- cars, lamps and trees, placed by what the streets are ----------
def run(xy, d, n=16, st=5.):                                                           # how far the road goes on in a direction
    r = np.zeros(len(xy)); go = np.ones(len(xy), bool)
    for k in range(1, n):
        go &= at(A['road'], xy + d * k * st); r += go * st
    return r
xy = np.stack([rng.uniform(-1900, 1900, 420000), rng.uniform(330, 3150, 420000)], 1); xy = xy[see(xy) & at(A['road'], xy)]
al, ac = run(xy, AVE) + run(xy, -AVE), run(xy, ST) + run(xy, -ST); ave = al > ac; D = np.where(ave[:, None], AVE, ST); S_ = np.stack([D[:, 1], -D[:, 0]], 1)
def side(sg, n=16):                                                                     # metres of road left on one side
    r = np.zeros(len(xy)); go = np.ones(len(xy), bool)
    for k in range(1, n): go &= at(A['road'], xy + S_ * sg * k * 1.25); r += go * 1.25
    return r
R_, L_ = side(1), side(-1); W = R_ + L_; ok = (np.maximum(al, ac) > 70) & (W > 4.5) & (W < 36) & (R_ > .8) & (L_ > .8); xy, D, S_, R_, L_, W, ave = (v[ok] for v in (xy, D, S_, R_, L_, W, ave))
lanes = np.maximum(1, (W / 3.4).astype(int)); u = L_ / W * lanes; xy = xy + S_ * ((np.floor(u) + .5 - u) * W / lanes)[:, None]                     # into the middle of a lane
away = np.where(lanes > 1, np.floor(u) >= lanes / 2, rng.random(len(u)) < .5); parked = (np.floor(u) == 0) | (np.floor(u) == lanes - 1); D = np.where(away[:, None], D, -D)
keep, cell = [], {}
for i in rng.permutation(len(xy)):                                                      # no two closer than a car and a gap
    k = (int(xy[i, 0] // 3), int(xy[i, 1] // 3))
    if any(np.hypot(*(xy[i] - xy[j])) < (6.2 if parked[i] else 9.5) and abs((xy[i] - xy[j]) @ S_[i]) < 1.6 for a in range(-4, 5) for b in range(-4, 5) for j in cell.get((k[0] + a, k[1] + b), ())): continue
    cell.setdefault(k, []).append(i); keep.append(i)
    if len(keep) > 9000: break
keep = np.array(keep); cars = np.column_stack([xy[keep], elev(xy[keep]), np.arctan2(D[keep, 1], D[keep, 0]), parked[keep] & (lanes[keep] > 1), ave[keep]]); print('cars', len(cars), 'parked', int(cars[:, 4].sum()))
def spaced(q, gap):
    seen, k = set(), []
    for i, c in enumerate(map(tuple, (q // gap).astype(int))):
        if not any((c[0] + a, c[1] + b) in seen for a in (0, -1, 1) for b in (0, -1, 1)): seen.add(c); k.append(i)
    return q[k]
q = np.stack([rng.uniform(-1900, 1900, 900000), rng.uniform(330, 3150, 900000)], 1); q = q[see(q)]; e = at(A['edge'], q); s = at(A['shore'], q); ln = at(A['land'], q)
lamps = spaced(q[ln & (e > 3.4) & (e < 4.4) & (s > 7)], 16.); walk = spaced(q[ln & (s > 1) & (s < 3.5)], 18.)
street = spaced(q[ln & (e > 2.6) & (e < 4.2) & (s > 6) & (rng.random(len(q)) < .5)], 6.); green = spaced(q[at(A['park'], q) | (at(A['yard'], q) & (rng.random(len(q)) < .5)) | (ln & (s > 2) & (s < 9) & (q[:, 0] > 150) & (rng.random(len(q)) < .6))], 4.6)
trees = np.concatenate([street, green]); trees = np.column_stack([trees, elev(trees)]); lamps = np.concatenate([lamps, walk]); lamps = np.column_stack([lamps, elev(lamps)]); print('trees', len(trees), 'lamps', len(lamps))

# ---------- what the picture can see ----------
near = np.hypot(*M.T); vis = (M[:, 1] > 200) & (np.abs(M[:, 0]) < M[:, 1] * .66 + 60) & (G + H > EYE - .30 * M[:, 1]); far = M[:, 1] > 4200; vis &= ~far | (H > 9)
k = np.flatnonzero(vis); n = np.array([len(P[i]) for i in k]); print('kept', len(k), 'points', n.sum())
np.savez_compressed(f'{out}/city.npz', pts=np.concatenate([P[i] for i in k]).astype('f4'), n=n, h=H[k].astype('f4'), g=G[k].astype('f4'), year=Y[k], name=np.array([N[i] for i in k]), cars=cars.astype('f4'), trees=trees.astype('f4'), lamps=lamps.astype('f4'), ave=AVE,
    land_a=nd.zoom(A['land'].astype('f4'), .25, order=1) > .5, land_b=B['land'][::2, ::2], el=EL.astype('f4'))
for nme, (a, b) in dict(bridge0=(-73.9600, 40.7587), bridge1=(-73.9583, 40.7580), bridge2=(-73.9546, 40.7567), bridge3=(-73.9529, 40.7560), bridge4=(-73.9490, 40.7545), esb=(-73.9857, 40.7484), un=(-73.9681, 40.7489), sutton=(-73.9617, 40.7585)).items(): print(nme, loc(a, b).round())
