"""A villa garden above an Italian lake: blender -b --factory-startup --python villa.py -- <assets> <out> <summer|autumn|winter>
World: x right, y into the picture, z up with the lake at 0. The garden has its own frame (gx, gy), turned a little to the left, with the terrace floor at T."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
for f in ('kit.py', 'tree.py'): exec(open(os.path.join(HERE, f), encoding='utf8').read())
exec(open(os.path.join(HERE, 'india.py'), encoding='utf8').read().split('# ---------- a house ----------')[0].split("exec(open(os.path.join(HERE, f), encoding='utf8').read())", 1)[1])  # its plaster, timber, tiles, walls and turned stone
SEASON = sys.argv[-1]; WIN, AUT = SEASON == 'winter', SEASON == 'autumn'; by = lambda s_, w_, a_=None: w_ if WIN else a_ if AUT and a_ is not None else s_; T = 12.; UPE = 2.7; EYE = T + UPE; HF = 58.; YAW = math.radians(6.); AXIS = -.9
ca, sa = math.cos(YAW), math.sin(YAW)
def W2(gx, gy): return gx * ca - gy * sa, gx * sa + gy * ca
def L2(x, y): return x * ca + y * sa, -x * sa + y * ca
GM = Matrix.Translation((0, 0, T)) @ Matrix.Rotation(YAW, 4, 'Z')          # garden to world
at = lambda n: nd(t, 'ShaderNodeAttribute', attribute_name=n).outputs['Fac']
def attr(o, **kw):
    for k, v in kw.items(): o.data.attributes.new(k, 'FLOAT', 'POINT').data.foreach_set('value', np.asarray(v, 'f4').ravel())
for f in ('materials', 'land', 'house', 'garden', 'plants', 'finish'): exec(open(os.path.join(HERE, 'villa', f + '_.py'), encoding='utf8').read())
