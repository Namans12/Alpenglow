"""Where the water of the bamboo spout runs in the picture: blender -b <season>.blend --python fountain.py -- <out.json>
Falls as in villa/fountain.py. The page looks for three pools; here there is one basin, given three times."""
import bpy, sys, json, math
S = bpy.context.scene; cam = S.camera.location.copy(); TH = 2 * math.tan(S.camera.data.angle / 2); HOR = .44; bx, by, bz, br, sx, sy, sz = S['spring']
uv = lambda x, y, z: (x / (y * TH) + .5, HOR - (z - cam.z) / (y * TH) * 16 / 9); a, b = uv(sx, sy, sz), uv(bx + .012, by - .012, bz); d = sz - bz
u, v = uv(bx, by, bz); json.dump(dict(falls=[[round(q, 5) for q in (*a, *b, -d / 4 / (by * TH) * 16 / 9 * .55, math.sqrt(2 * d / 9.81), by, 0, 1)]], pools=[[round(q, 5) for q in (u, v, br, cam.z - bz)]] * 3), open(sys.argv[-1], 'w')); print('SPOUT', a, b)
