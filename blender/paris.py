"""A sixth-floor balcony in Paris: blender -b --factory-startup --python paris.py -- <assets> <out> <summer|winter> [quick]
x right, y into the picture, z up; the balcony floor is z = 0 and the street 19 m below. The balcony has its own frame (u across, v along), turned by TURN. The houses are invented; the tower has its true shape and size."""
import os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__))
for f in ('kit.py', 'tree.py'): exec(open(os.path.join(HERE, f), encoding='utf8').read())
exec(open(os.path.join(HERE, 'india.py'), encoding='utf8').read().split('# ---------- a house ----------')[0].split("exec(open(os.path.join(HERE, f), encoding='utf8').read())", 1)[1])
QUICK = sys.argv[-1] == 'quick'; SEASON = sys.argv[-2] if QUICK else sys.argv[-1]; WINTER = SEASON == 'winter'; by = lambda a, b: b if WINTER else a
EYE, HF, HOR, A169 = 1.62, 64., .50, 16 / 9; TH = 2 * math.tan(math.radians(HF / 2)); TURN = math.radians(-24.8); BM = Matrix.Rotation(TURN, 4, 'Z'); STREET = -19.; at = lambda n: nd(t, 'ShaderNodeAttribute', attribute_name=n).outputs['Fac']; SPARK = []
def lamp(name, loc, e, col=(1., .62, .30), r=.06):
    l = bpy.data.lights.new(name, 'POINT'); l.energy = e; l.color = col; l.shadow_soft_size = r; o = bpy.data.objects.new(name, l); o.location = loc; C.objects.link(o); o.visible_camera = o.visible_glossy = False; return o
def board(b, mat, p, q, w, h, up=(0, 0, 1)):
    p, q = Vector(p), Vector(q); d = (q - p); L = d.length; d /= L; s = d.cross(Vector(up)); s = s.normalized() if s.length > 1e-4 else Vector((1, 0, 0)); v = s.cross(d); R = Matrix((d, s, v)).transposed(); b.box(mat, (p + q) / 2, (L, w, h), R.to_euler())
for f in ('materials', 'houses', 'city', 'tower', 'balcony'): exec(open(os.path.join(HERE, 'paris', f + '_.py'), encoding='utf8').read())
# ---------- camera, memory, save ----------
for me in [m for m in bpy.data.meshes if not m.users]: bpy.data.meshes.remove(me)
for im in [i for i in bpy.data.images if not i.users]: bpy.data.images.remove(im)
cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); C.objects.link(co); S.camera = co; S['pools'] = 1; S['snowall'] = 1
cam.angle = math.radians(HF); cam.clip_start = .2; cam.clip_end = 60000; co.location = (0, 0, EYE); co.rotation_euler = (math.pi / 2, 0, 0); cam.shift_y = (HOR - .5) / A169; S.render.resolution_x, S.render.resolution_y = 2560, 1440
r = np.random.default_rng(5); P = np.array(SPARK)[r.permutation(len(SPARK))[:1000]]; json.dump([[round(float(.5 + p[0] / p[1] / TH), 5), round(float(HOR - (p[2] - EYE) / p[1] / TH * A169), 5)] for p in P], open(f'{OUT}/sparks.json', 'w')); print('sparks', len(P))
S.render.threads_mode, S.render.threads = 'FIXED', 3; S.render.use_simplify = True; S.cycles.texture_limit_render = '2048'; bpy.context.preferences.filepaths.use_relative_paths = False; bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{SEASON}.blend', compress=True); print('SAVED', SEASON, sum(len(o.data.polygons) for o in C.objects if o.type == 'MESH'))
