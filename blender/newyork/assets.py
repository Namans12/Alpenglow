"""Downloads the scanned models and textures New York uses, from Poly Haven: python -I blender/newyork/assets.py <assets>"""
import json, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
A = sys.argv[1]; H = {'User-Agent': 'asset-lookup/1.0'}
g = lambda u: json.load(urllib.request.urlopen(urllib.request.Request('https://api.polyhaven.com/' + u, headers=H), timeout=30)); jobs = []
def add(url, path, size):
    assert url.startswith('https://dl.polyhaven.org/'), url
    p = os.path.normpath(path); assert p.startswith(os.path.normpath(A)), p
    if not (os.path.exists(p) and os.path.getsize(p) == size): jobs.append((url, p, size))
for n in 'modular_urban_apartments_facade outdoor_table_chair_set_01 exterior_aircon_unit planter_box_01 planter_box_02 potted_plant_01 shrub_03 flower_empodium flower_heliophila'.split():
    b = g('files/' + n)['blend']['2k']['blend']; add(b['url'], f'{A}/{n}/{n}.blend', b['size'])
    for k, x in b.get('include', {}).items(): add(x['url'], f'{A}/{n}/{k}', x['size'])
for n in 'slate_floor_02 teak_veneer terrazzo_tiles granite_wall bitumen tarred_gravel red_brick_03 brown_brick_02 dark_brick_wall yellow_brick white_bricks brick_wall_006 concrete_tile_facade concrete_panels asphalt_02'.split():
    f = g('files/' + n)
    for m, s in (('Diffuse', 'diff'), ('nor_gl', 'nor_gl'), ('Rough', 'rough')):
        if m in f: x = f[m]['2k']['jpg']; add(x['url'], f'{A}/tex/{n}/{n}_{s}_2k.jpg', x['size'])
def get(j):
    u, p, s = j; os.makedirs(os.path.dirname(p), exist_ok=True); d = urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=90).read(); assert len(d) == s, (p, len(d), s); open(p, 'wb').write(d); return s
with ThreadPoolExecutor(8) as ex: print(len(jobs), 'files', round(sum(ex.map(get, jobs)) / 1e6), 'MB done')
