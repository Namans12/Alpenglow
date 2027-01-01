"""A tea-house garden in Kyoto: blender -b --factory-startup --python kyoto.py -- <assets> <out> <spring|summer|autumn|winter>
World: x right, y into the picture, z up with the pond at 0. The house has its own frame: lx across the veranda from its outer edge, ly along it, z as in the world."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
for f in ('kit.py', 'tree.py'): exec(open(os.path.join(HERE, f), encoding='utf8').read())
exec(open(os.path.join(HERE, 'india.py'), encoding='utf8').read().split('# ---------- a house ----------')[0].split("exec(open(os.path.join(HERE, f), encoding='utf8').read())", 1)[1])  # its plaster, timber and turned stone
SEASON = sys.argv[-1]; IX = ('spring', 'summer', 'autumn', 'winter').index(SEASON); by = lambda *v: v[IX]; SPRING, WIN = IX == 0, IX == 3
EYE, VF, HF, HOR, A169 = 2.45, 1.0, 58., .44, 16 / 9; TH = 2 * math.tan(math.radians(HF / 2))
TURN = math.atan(.25); HO = Vector((.62, 3., 0)); HM = Matrix.Translation(HO) @ Matrix.Rotation(-TURN, 4, 'Z')   # house to world
def H2(lx, ly): c, s = math.cos(TURN), math.sin(TURN); return HO.x + lx * c + ly * s, HO.y - lx * s + ly * c
def inhouse(x, y): c, s = math.cos(TURN), math.sin(TURN); u, v = x - HO.x, y - HO.y; return u * c - v * s, u * s + v * c
at = lambda n: nd(t, 'ShaderNodeAttribute', attribute_name=n).outputs['Fac']
def dry(*names):
    for n in names: M[n]['dry'] = 1                                            # under the roof: bake.py lets no snow lie on it
for f in ('materials', 'land', 'house', 'trees', 'garden', 'finish'): exec(open(os.path.join(HERE, 'kyoto', f + '_.py'), encoding='utf8').read())
