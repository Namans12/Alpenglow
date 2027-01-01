"""Downloads elevation tiles: python -I dem.py <new empty dir> <teton|ersfjord|fuji|udaipur>"""
import numpy as np, math, os, urllib.request, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
BOX = dict(teton=(44.06, -111.08, 43.60, -110.45), ersfjord=(69.80, 18.12, 69.60, 18.72), fuji=(35.56, 138.52, 35.27, 138.97), udaipur=(24.72, 73.45, 24.45, 73.75))  # north, west, south, east
D, NAME = sys.argv[1:3]; Z = 13; os.makedirs(D, exist_ok=True)
def tile(lat, lon):
    n = 2 ** Z; return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
a, b, c, d = BOX[NAME]; x0, y0 = map(int, tile(a, b)); x1, y1 = map(int, tile(c, d))
def get(p):
    f = f"{D}/{p[0]}_{p[1]}.png"
    if not os.path.exists(f): urllib.request.urlretrieve(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{p[0]}/{p[1]}.png", f)
    a = np.asarray(Image.open(f).convert('RGB')).astype(np.float64); return p, a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
ps = [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]; print(len(ps), 'tiles')
H = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32)
with ThreadPoolExecutor(12) as ex:
    for (x, y), a in ex.map(get, ps): H[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = a
np.savez(f"{D}/{NAME}.npz", H=H, x0=x0, y0=y0, Z=Z); print(H.shape, H.min(), H.max())
