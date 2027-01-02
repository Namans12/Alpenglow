"""Packs baked EXR layers into small web textures: blender -b --python pack.py -- <bakes> <dest>"""
import sys, os, json, glob, subprocess
import numpy as np
import OpenImageIO as oiio
from concurrent.futures import ThreadPoolExecutor
args = sys.argv[sys.argv.index('--') + 1:]; src, dest = args[:2]; only = args[2:]  # optionally just 'main' or 'mirror', so both can run at once
os.makedirs(dest, exist_ok=True); L = np.array([.2126, .7152, .0722], 'f4'); SUN, SKY = 1.6, 1.25
def read(f):
    b = oiio.ImageBuf(f); s = b.spec(); a = b.get_pixels(oiio.FLOAT); n = list(s.channelnames)
    def g(p, cs):
        i = [next((k for k, x in enumerate(n) if x.endswith(f'{p}.{c}')), None) for c in cs]; return None if None in i else a[..., i]
    return g
def save(name, a, q):
    a = (np.clip(a, 0, 1) * 255 + (.5 if name.endswith(('windows', 'surf')) and q == 100 else np.random.default_rng(1).random(a.shape[:2])[..., None] * .999)).astype('u1')
    if a.shape[2] == 1: a = np.repeat(a, 3, 2)
    a = np.ascontiguousarray(a); s = oiio.ImageSpec(a.shape[1], a.shape[0], 3, 'uint8'); t = f'{dest}/{name}.png'; o = oiio.ImageBuf(s); o.set_pixels(oiio.ROI(), a); o.write(t); subprocess.run(['magick', t, '-quality', str(q), '-define', 'webp:method=5', '-define', 'webp:use-sharp-yuv=true', *(('-define', 'webp:lossless=true') if q == 100 else ()), f'{dest}/{name}.webp'], check=True); os.remove(t)
def grade(a, v):
    """Colour of the surfaces only; the light layers are ratios, so this is the same as repainting the scene before the bake."""
    kind = os.path.basename(src.rstrip('/'))
    if v == 'main' and kind == 'winter':  # no snow on the seabed
        w = np.clip((read(f'{src}/main/water.exr')('Combined', 'RGB')[..., :1] - .08) / .88, 0, 1); a = a * (1 - w) + w * np.minimum(a, .12) * np.array([.42, .44, .42], 'f4')
    if kind == 'summer':  # mustard soil and lime turf to olive; flowers stay bright
        hi, lo = a.max(-1, keepdims=True), a.min(-1, keepdims=True); sat = (hi - lo) / np.maximum(hi, 1e-4); warm = np.clip((np.minimum(a[..., :1], a[..., 1:2]) - a[..., 2:]) / np.maximum(hi, 1e-4) * 1.6 - .5, 0, 1) * np.clip((.42 - hi) / .12, 0, 1)
        y = (a @ L)[..., None]; k = warm * np.clip(sat * 1.6 - .5, 0, 1) * .5; a = (y + (a - y) * (1 - k)) * (1 - .22 * k)
        r = np.clip(a[..., 0] - a[..., 1] * .92, 0, 1) * warm[..., 0]; a = np.stack([a[..., 0] - r * .5, a[..., 1], a[..., 2]], -1)
    if os.path.exists(f'{src}/../grade.json'):  # how much of their colour moss-green and near-black paint keep: light layers are ratios, so a shine on dark lacquer would come out as bright red
        g = json.load(open(f'{src}/../grade.json')); y = (a @ L)[..., None]; hi = a.max(-1, keepdims=True); green = np.clip((a[..., 1:2] - np.maximum(a[..., :1], a[..., 2:])) / np.maximum(hi, 1e-4) * 4, 0, 1); dark = np.clip((.07 - y) / .05, 0, 1) * (1 - green); a = y + (a - y) * (1 - green * (1 - g['green'])) * (1 - dark * (1 - g['dark']))
    return a
meta = dict(sunScale=SUN, skyScale=SKY)
def view(v):
    p = '' if v == 'main' else 'mirror_'; q = 90 if v == 'main' else 84; g = read(f'{src}/{v}/sky_f.exr'); alb = g('DiffCol', 'RGB'); al = np.maximum(alb @ L, .012)[..., None]; c = g('Combined', 'RGBA')
    city = any(os.path.exists(f'{src}/{x}/city.npz') for x in ('..', '../..')); lift = 0.
    if city:  # window glass is nearly black but mirrors the sky: give it that much paint, or the mirrored part is cut off
        full = (c[..., :3] + read(f'{src}/{v}/sky_b.exr')('Combined', 'RGB')) @ L; lift = np.maximum(full[..., None] / SKY * .98 - al, 0) * (read(f'{src}/{v}/guide.exr')('Combined', 'RGB')[..., 2:] < .05); alb = alb + lift; al = np.maximum(alb @ L, .012)[..., None]
    u = read(f'{src}/{v}/guide.exr')('Combined', 'RGB'); k = u[..., 1:2]; ld = np.where(k > .02, u[..., :1] / np.maximum(k, .02), 1.)
    if v == 'main' and any(os.path.exists(f'{src}/{x}/city.npz') for x in ('..', '../..')):  # flowers against a city miles away: the fog must see the flower, not the mean of both
        near = ld[..., 0].copy()
        for ax in (0, 1): near = np.min([np.roll(near, i, ax) for i in (-2, -1, 0, 1, 2)], 0)
        ld = np.where((u[..., 2:] > .08) & (near[..., None] < .25), near[..., None], ld)
    if v == 'mirror':  # where the mirror looks under a bank there may be no distance at all; take the nearest neighbour's, or the page sees blue air many miles deep
        hole = (k[..., 0] <= .02) & (c[..., 3] > .5); ld = np.where(hole[..., None], 9., ld)
        for _ in range(60):
            if not (ld > 8).any(): break
            m = np.min([np.roll(ld, i, ax) for ax in (0, 1) for i in (-1, 1)], 0); ld = np.where(ld > 8, m, ld)
        ld = np.minimum(ld, 1.)
    jobs = [('albedo', np.sqrt(np.clip(grade(alb, v), 0, None)), q), ('alpha', c[..., 3:], 92), ('depth', ld, 95)] + ([('veg', u[..., 2:] / np.maximum(k, .02) * (k > .02), 92)] if v == 'main' else [])
    if v == 'main' and os.path.exists(f'{src}/main/marks.exr'): n_, a_, q_ = jobs.pop(); m_ = read(f'{src}/main/marks.exr')('Combined', 'RGB'); jobs.append((n_, np.concatenate([a_, m_[..., 1:2], m_[..., 2:]], -1), 94))  # wind, fountain water and wet paving share one picture
    jobs.append(('sky_f', np.sqrt((c[..., :3] @ L)[..., None] / al / SKY), q))
    def layer(f):
        n = os.path.basename(f)[:-4]
        if n in ('sky_f', 'veg', 'guide', 'winid', 'marks'): return None
        h = read(f); x = h('Combined', 'RGB')
        if n == 'level':  # the step of each flooded field, spread over the banks between them so that no pixel mixes two
            a_ = read(f'{src}/main/water.exr')('Combined', 'RGB')[..., 0]; v_ = np.where(a_ > .25, np.clip(np.round(x[..., 0] / np.maximum(a_, .25) * 16), 0, 15), -1)
            for _ in range(40):
                if not (v_ < 0).any(): break
                for ax in (0, 1):
                    for i in (-1, 1): r_ = np.roll(v_, i, ax); v_ = np.where((v_ < 0) & (r_ >= 0), r_, v_)
            return 'surf', (np.maximum(v_, 12) if (v_ < 0).all() else np.where(v_ < 0, 12, v_))[..., None] / 16, 100
        if n == 'surf':  # height of the rocks near the sea; a pixel on an edge belongs to one rock or the other, never to a height between them
            a_ = h('Combined', 'RGBA')[..., 3]; k_ = np.clip(x[..., 0] / np.maximum(a_, .02), 0, 1); bad = a_ < .9
            lo, hi = np.where(bad, 9., k_), np.where(bad, -9., k_)
            for ax in (0, 1): lo = np.minimum(lo, np.minimum(np.roll(lo, 1, ax), np.roll(lo, -1, ax))); hi = np.maximum(hi, np.maximum(np.roll(hi, 1, ax), np.roll(hi, -1, ax)))
            edge = (hi - lo > .06) & (hi > -1); k_ = np.where(edge, np.where(k_ - lo < hi - k_, lo, hi), k_); v_ = np.where(bad & ~edge, -1., k_)
            for _ in range(6):  # a few pixels out past each edge
                for ax in (0, 1):
                    for i in (-1, 1): r_ = np.roll(v_, i, ax); v_ = np.where((v_ < 0) & (r_ >= 0), r_, v_)
            return n, np.where(v_ < 0, 1., v_)[..., None], 100
        if n == 'pools': return 'water', x[..., :1] * (u[..., 2:] < .1), 92  # how low the stone lies; the page decides how much of it is under water
        if n == 'flames': ref = read(f'{src}/main/flames.exr')('Combined', 'RGB') @ L; return n, np.sqrt((x @ L)[..., None] / np.percentile(ref[ref > .002], 97)), q
        if n == 'windows':  # red: light, green: when this room lights up, blue: how warm its lamp is
            ref = read(f'{src}/main/windows.exr')('Combined', 'RGB') @ L; w = read(f'{src}/{v}/winid.exr')('Combined', 'RGB'); paper = os.path.exists(f'{src}/../grade.json'); num, den = w[..., :2] * w[..., 2:], w[..., 2:] ** 2 + 1e-9; least = .06 if os.path.exists(f'{src}/../city.npz') or os.path.exists(f'{src}/../../city.npz') else .3 if paper else .9 if os.path.exists(f'{src}/../fountain.json') else .5; solid = w[..., 2:] > least;  # far city windows are smaller than a pixel
            fill = np.zeros_like(num); got = np.zeros(num.shape[:2] + (1,), 'f4')
            for s in (1, 3, 9, 27, 81, 243):  # spill on the frame and sill belongs to the nearest room
                def soft(a, r=s):
                    for ax in (0, 1): c = np.cumsum(np.pad(a, [(r + 1, r) if k == ax else (0, 0) for k in range(3)], mode='edge'), ax, 'f8'); i = [slice(None)] * 3; j = [slice(None)] * 3; i[ax] = slice(2 * r + 1, None); j[ax] = slice(None, -(2 * r + 1)); a = ((c[tuple(i)] - c[tuple(j)]) / (2 * r + 1)).astype('f4')
                    return a
                a, d = soft(w[..., :2] * solid), soft(w[..., 2:] * solid); k = (got < .5) & (d > 1e-4); fill = np.where(k, a / np.maximum(d, 1e-4), fill); got = np.where(k, 1., got)
            if os.path.exists(f'{src}/../sea.json') or os.path.exists(f'{src}/../flags.json'): fill[..., 1] = np.maximum(fill[..., 1], .5); w[..., 1] = np.maximum(w[..., 1], .5 * w[..., 2])  # a keeper's cottage, a monastery: no cold tubes
            fill = np.where(solid, w[..., :2] / np.maximum(w[..., 2:], least), fill); fill = fill + (np.array([0, .035], 'f4') * (fill > .2) if city else 0)  # a city's white tubes are a little warmer
            return n, np.concatenate([np.sqrt(np.clip((x @ L)[..., None] / np.percentile(ref[ref > .05], 90), 0, 1)), np.where(got > .5, fill, 1.)], -1), 100 if least < .5 or os.path.exists(f'{src}/../fountain.json') else 93  # colour is stored at half size otherwise, and small windows get lit outlines
        if n == 'water': return n, np.minimum((x[..., :1] - .08) / .88, 1 - u[..., 2:]), 92  # wet-looking hulls and posts mirror a little of the marker light, and petals glow with it; drop both
        if n == 'snow' and v == 'mirror': return None
        if n == 'snow' and city:  # deep snow fills the joints of the paving: spread it over the floor, but not over what stands on it
            z = np.maximum(h('DiffCol', 'RGB'), alb); H, W_ = z.shape[:2]; t = np.tan(np.radians(29)); down = ((np.arange(H) + .5) / H - .44)[:, None] * 2 * t * H / W_; side = (((np.arange(W_) + .5) / W_ - .5) * 2 * t)[None]
            floor = 2.4 / np.maximum(down, 1e-4) * np.sqrt(1 + side ** 2 + down ** 2); on = (down > .22) & (2 * 15000. ** ld[..., 0] > floor * .985); m = np.where(on[..., None], z, 0)
            for ax in (0, 1): m = np.max([np.roll(m, i, ax) for i in range(-4, 5)], 0)
            k = on.astype('f4')
            for ax in (0, 1): k = np.mean([np.roll(k, i, ax) for i in range(-3, 4)], 0)
            for ax in (0, 1): m = np.mean([np.roll(m, i, ax) for i in range(-2, 3)], 0)
            k = np.clip(k * 2 - 1, 0, 1)[..., None]; z = z + (np.maximum(z, m * .97) - z) * k; return n, np.sqrt(np.clip(grade(z, v), 0, None)), q
        if n == 'snow': return n, np.sqrt(np.clip(grade(np.maximum(h('DiffCol', 'RGB'), alb) if city else h('DiffCol', 'RGB'), v), 0, None)), q
        if n == 'lamps':
            ref = read(f'{src}/main/lamps.exr')('Combined', 'RGB').max(-1); meta['lampScale'] = float(np.percentile(ref[ref > .002], 99.85 if city else 98.5))
            if os.path.exists(f'{src}/../lamps.json'): meta['lampScale'] = json.load(open(f'{src}/../lamps.json'))['scale']  # street lamps must outshine the walls they light
            if v == 'main' and os.path.exists(f'{src}/../lamps.json') and json.load(open(f'{src}/../lamps.json')).get('murky'): x = x * (1 - np.clip(read(f'{src}/main/water.exr')('Combined', 'RGB')[..., :1], 0, 1))  # silty water: no lamp reaches its bed
            y = x / meta['lampScale']; y = y / np.maximum(y.max(-1, keepdims=True), 1)  # a bulb too bright to show keeps its colour
            if v == 'main':
                z = np.minimum(y, 2)[:y.shape[0] // 8 * 8].reshape(y.shape[0] // 8, 8, y.shape[1] // 8, 8, 3).mean((1, 3)); out = np.zeros_like(z)
                for s, k in ((2, .5), (6, .3), (16, .2)):
                    r = np.arange(-3 * s, 3 * s + 1); w = np.exp(-(r / s) ** 2 / 2); w /= w.sum(); b = z
                    for ax in (0, 1): b = np.apply_along_axis(lambda t: np.convolve(np.pad(t, 3 * s), w, 'valid'), ax, b)
                    out += b * k
                jobs.append(('glow', np.sqrt(out / 2), 100))  # dark and smooth: any loss shows as contour lines in a night sky
            return n, np.sqrt(y), q
        return n, np.sqrt((x @ L)[..., None] / al / (SKY if n == 'sky_b' else SUN)), q
    for f in sorted(glob.glob(f'{src}/{v}/*.exr')):
        j = layer(f)
        if j: jobs.append(j)
        if len(jobs) >= 6: flush(jobs, p)
    flush(jobs, p)
def flush(jobs, p):
    with ThreadPoolExecutor(6) as ex: list(ex.map(lambda j: save(p + j[0], j[1], j[2]), jobs))
    jobs.clear()
for v in only or ('main', 'mirror'): view(v)
fl = f'{src}/../flames.json'
if os.path.exists(fl): meta['flames'] = json.load(open(fl))  # where each open flame stands in the picture: [x, y, size]
fo = f'{src}/../fountain.json'
if os.path.exists(fo): meta['fountain'] = json.load(open(fo))  # its falling water and its pools
fg = f'{src}/../flag.json'
if os.path.exists(fg): meta['flag'] = json.load(open(fg))  # where the flag hangs: x, y, height, length
fs = f'{src}/../flags.json'
if os.path.exists(fs): meta['flags'] = json.load(open(fs))  # prayer flags: ends of the top edge, length, colour, phase, metres away
fk = f'{src}/../sparks.json'
if os.path.exists(fk): meta['sparks'] = json.load(open(fk))  # flash lamps on the tower
sj = f'{src}/../sea.json'
if os.path.exists(sj): meta['sea'] = json.load(open(sj)); __import__('shutil').copy(f'{src}/../sea.bin', f'{dest}/sea.bin')  # how the swell comes in
if only != ['mirror']: json.dump(meta, open(f'{dest}/meta.json', 'w')); print('PACKED', meta, sum(os.path.getsize(x) for x in glob.glob(dest + '/*')) / 1e6, 'MB')
