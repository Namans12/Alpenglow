"""A New England street in four seasons: blender -b --factory-startup --python street.py -- <assets> <out> <spring|summer|autumn|winter> [quick]
Built in the street's own frame: x runs across it (right is plus), y along it, z up with the gutter at 0; then turned by TURN to face the camera at the origin."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
for f in ('kit.py', 'tree.py'): exec(open(os.path.join(HERE, f), encoding='utf8').read())
exec(open(os.path.join(HERE, 'india.py'), encoding='utf8').read().split('# ---------- a house ----------')[0].split("exec(open(os.path.join(HERE, f), encoding='utf8').read())", 1)[1])
QUICK = sys.argv[-1] == 'quick'; SEASON = sys.argv[-2] if QUICK else sys.argv[-1]; IX = ('spring', 'summer', 'autumn', 'winter').index(SEASON); by = lambda *v: v[IX]; SPRING, SUMMER, AUTUMN, WINTER = (IX == k for k in range(4))
EYE, HF, HOR, A169 = 1.62, 58., .58, 16 / 9; TH = 2 * math.tan(math.radians(HF / 2)); TURN = math.radians(10.85); GM = Matrix.Rotation(TURN, 4, 'Z'); cT, sT = math.cos(TURN), math.sin(TURN)
at = lambda n: nd(t, 'ShaderNodeAttribute', attribute_name=n).outputs['Fac']
seen = lambda x, y, m_=.6: np.abs(x * cT - y * sT) < (x * sT + y * cT) * TH / 2 + m_          # can the camera see this far to the side?
CURL, CURR = -5.26, 2.95                                                                     # the two kerbs
bend = lambda y: np.where(np.asarray(y) > 120, (np.maximum(np.asarray(y, float), 120) - 120) ** 2 * .0040, 0.)     # the street leaves to the right in the distance
rise = lambda y: np.maximum(np.asarray(y, float) - 45, 0) ** 2 * .00016
def gz(x, y):
    """height of the ground"""
    x, y = np.asarray(x, float), np.asarray(y, float); u = x - bend(y); road = .055 * (1 - ((u + 1.15) / 4.1) ** 2) - .015 + .010 * fbm(x / 2.1, y / 3.3, 2, 3) - .013 * np.exp(-((u - .9) / .5) ** 2) * (1 + vn(y / 4, x * 0, 1)) - .010 * np.exp(-((u + 2.9) / .5) ** 2)
    r_, l_ = u - CURR, CURL - u; lawn = .145 + .02 * np.clip(r_ / 1.4, 0, 1) + .42 * sm(3.4, 11., r_) + .03 * fbm(x / 3, y / 3, 5, 3) * sm(3.2, 5, r_); lawl = .145 + .02 * np.clip(l_ / 1.6, 0, 1) + .55 * sm(3.6, 13., l_) + .03 * fbm(x / 3, y / 3, 6, 3) * sm(3.4, 5, l_)
    return np.where(r_ > 0, lawn, np.where(l_ > 0, lawl, road)) + rise(y)
def placed(mark, mw):
    bpy.context.view_layer.update()
    for o in C.objects:
        if o not in mark: o.matrix_world = mw @ o.matrix_world
mark = set(C.objects); CAR = (1.75, 62.)
for f in ('materials', 'ground', 'house', 'trees', 'dress'): exec(open(os.path.join(HERE, 'street', f + '_.py'), encoding='utf8').read())
placed(mark, GM)
# ---------- camera, memory, save ----------
for me in [m for m in bpy.data.meshes if not m.users]: bpy.data.meshes.remove(me)
for im in [i for i in bpy.data.images if not i.users]: bpy.data.images.remove(im)
cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); C.objects.link(co); S.camera = co; S['pools'] = 1; S['buried'] = 'deadleaf,grass_medium_01'
cam.angle = math.radians(HF); cam.clip_start = .3; cam.clip_end = 60000; co.location = (0, 0, EYE); co.rotation_euler = (math.pi / 2, 0, 0); cam.shift_y = (HOR - .5) / A169; S.render.resolution_x, S.render.resolution_y = 2560, 1440
from bpy_extras.object_utils import world_to_camera_view
bpy.context.view_layer.update()
for n_, p_ in MARKS.items(): q = world_to_camera_view(S, co, GM @ Vector(p_)); print('MARK', n_, round(q.x, 4), round(1 - q.y, 4))
S.render.threads_mode, S.render.threads = 'FIXED', 3; S.render.use_simplify = True; S.cycles.texture_limit_render = '2048'; bpy.context.preferences.filepaths.use_relative_paths = False; bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{SEASON}.blend', compress=False); print('SAVED', SEASON, sum(len(o.data.polygons) for o in C.objects if o.type == 'MESH'))
