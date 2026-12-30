"""Where the fountain's water runs in the picture: blender -b <season>.blend --python fountain.py -- <out.json>
Each fall is [u0, v0, u1, v1, bow, seconds, distance, from, to]: a parabola from one point of the picture to another, and the part of it that nothing hides."""
import bpy, sys, json, math
from mathutils import Vector, Matrix
S = bpy.context.scene; cam = S.camera.location.copy(); TH = 2 * math.tan(S.camera.data.angle / 2); ASP = 16 / 9; HOR = .55
T, FC, WZ = 12., (-.9, 15.2), (.52, 1.615, 2.235); GM = Matrix.Translation((0, 0, T)) @ Matrix.Rotation(math.radians(6), 4, 'Z')  # as in villa.py and garden_.py
at = lambda r, q, z: GM @ Vector((FC[0] + r * math.cos(q), FC[1] + r * math.sin(q), z))
def uv(P): return (P.x - cam.x) / (P.y * TH) + .5, HOR - (P.z - cam.z) / (P.y * TH) * ASP
from mathutils.bvhtree import BVHTree
me = bpy.data.objects['garden_basin']; mw = me.matrix_world; stone = BVHTree.FromPolygons([mw @ v.co for v in me.data.vertices], [p.vertices[:] for p in me.data.polygons])  # only its own stone stands in the way
def seen(P): d = P - cam; L = d.length; hit = stone.ray_cast(cam, d / L); return hit[0] is None or hit[3] > L - .035
falls = []
def fall(a, b, rise, n=40):
    """rise: how far it climbs above the straight line at the middle, metres; a quarter of the drop, downwards curve, for water that just runs over a rim"""
    pt = lambda s: a.lerp(b, s) + Vector((0, 0, 4 * rise * s * (1 - s))); see = [seen(pt((i + .5) / n)) for i in range(n)]; best = (0, 0); i = 0
    while i < n:
        j = i
        while j < n and see[j]: j += 1
        if j - i > best[1] - best[0]: best = (i, j)
        i = j + 1
    if best[1] - best[0] < 4: return
    (u0, v0), (u1, v1), m = uv(a), uv(b), uv(pt(.5)); g = 9.81; secs = math.sqrt(8 * rise / g); falls.append([round(x, 5) for x in (u0, v0, u1, v1, m[1] - (v0 + v1) / 2, secs, (a - cam).length, best[0] / n, best[1] / n)])
for n, r0, r1, z0, z1, q0 in ((9, .505, .60, 2.258, WZ[1], .2), (15, .975, 1.13, 1.648, WZ[0], .1)):
    for k in range(n): q = q0 + k / n * 6.28319; fall(at(r0, q, z0), at(r1, q, z1), (z0 - z1) / 4)
for k in range(8): q = .3 + k * .7854; fall(at(.01, q, 2.53), at(.25 + .06 * (k % 3), q, WZ[2]), .24 + .05 * (k % 2))   # the little jet on top
pools = []
for r, z in zip((1.63, .865, .415), WZ): c = at(0, 0, z); u, v = uv(c); pools.append([round(x, 5) for x in (u, v, r, cam.z - c.z)])
json.dump(dict(falls=falls, pools=pools), open(sys.argv[-1], 'w')); print('FALLS', len(falls), pools)
