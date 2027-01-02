"""An Amsterdam canal in three seasons: blender -b --factory-startup --python amsterdam.py -- <assets> <out> <summer|autumn|winter> [quick]
Built in the canal's own frame: u runs across it (right is plus), v along it, z up with the water at 0; then turned by TURN to face the camera. The quay we stand on is built in the camera's frame. All of it is invented."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
for f in ('kit.py', 'tree.py'): exec(open(os.path.join(HERE, f), encoding='utf8').read())
exec(open(os.path.join(HERE, 'india.py'), encoding='utf8').read().split('# ---------- a house ----------')[0].split("exec(open(os.path.join(HERE, f), encoding='utf8').read())", 1)[1])
QUICK = sys.argv[-1] == 'quick'; SEASON = sys.argv[-2] if QUICK else sys.argv[-1]; IX = ('summer', 'autumn', 'winter').index(SEASON); by = lambda *v: v[IX]; SUMMER, AUTUMN, WINTER = (IX == k for k in range(3))
EYE, HF, HOR, A169 = 2.9, 64., .49, 16 / 9; TH = 2 * math.tan(math.radians(HF / 2)); Q = 1.15                # Q: height of the quays
TURN = math.radians(-17); GM = Matrix.Rotation(TURN, 4, 'Z'); cT, sT = math.cos(TURN), math.sin(TURN)
at = lambda n: nd(t, 'ShaderNodeAttribute', attribute_name=n).outputs['Fac']
seen = lambda u, v, m_=.6: np.abs(u * cT - v * sT) < (u * sT + v * cT) * TH / 2 + m_
UL, UR, FL, FR = -21., 7.5, -32., 17.8                                                                       # the two quay walls, the two rows of fronts
BEND0, BENDK = 128., .0019
bend = lambda v: -np.maximum(np.asarray(v, float) - BEND0, 0) ** 2 * BENDK                                    # the canal turns left in the distance
slant = lambda v: math.atan(2 * BENDK * max(0., v - BEND0))
def spot(u, v, z=0., rz=0.): return Matrix.Translation((u * math.cos(slant(v)) + float(bend(v)), v + u * math.sin(slant(v)), z)) @ Matrix.Rotation(slant(v) + rz, 4, 'Z')
def placed(mark, mw):
    bpy.context.view_layer.update()
    for o in C.objects:
        if o not in mark: o.matrix_world = mw @ o.matrix_world
def lamp(name, loc, e, col=(1., .62, .30), r=.06):
    l = bpy.data.lights.new(name, 'POINT'); l.energy = e; l.color = col; l.shadow_soft_size = r; o = bpy.data.objects.new(name, l); o.location = loc; C.objects.link(o); o.visible_camera = False; return o
def board(b, mat, p, q, w, h, up=(0, 0, 1)):
    p, q = Vector(p), Vector(q); d = (q - p); L = d.length; d /= L; s = d.cross(Vector(up)).normalized(); v = s.cross(d); R = Matrix((d, s, v)).transposed(); b.box(mat, (p + q) / 2, (L, w, h), R.to_euler())
mark = set(C.objects); MARKS = {}
for f in ('materials', 'houses', 'canal', 'trees', 'boats', 'dress'): exec(open(os.path.join(HERE, 'amsterdam', f + '_.py'), encoding='utf8').read())
placed(mark, GM)
exec(open(os.path.join(HERE, 'amsterdam', 'quay_.py'), encoding='utf8').read())
# ---------- camera, memory, save ----------
for me in [m for m in bpy.data.meshes if not m.users]: bpy.data.meshes.remove(me)
for im in [i for i in bpy.data.images if not i.users]: bpy.data.images.remove(im)
cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); C.objects.link(co); S.camera = co; S['wetdeck'] = 1; S['buried'] = 'deadleaf'
cam.angle = math.radians(HF); cam.clip_start = .3; cam.clip_end = 60000; co.location = (0, 0, EYE); co.rotation_euler = (math.pi / 2, 0, 0); cam.shift_y = (HOR - .5) / A169; S.render.resolution_x, S.render.resolution_y = 2560, 1440
S.render.threads_mode, S.render.threads = 'FIXED', 3; S.render.use_simplify = True; S.cycles.texture_limit_render = '1024'; bpy.context.preferences.filepaths.use_relative_paths = False; bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{SEASON}.blend', compress=True); print('SAVED', SEASON, sum(len(o.data.polygons) for o in C.objects if o.type == 'MESH'))
