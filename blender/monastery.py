"""A Himalayan monastery above a dry valley: blender -b --factory-startup --python monastery.py -- <assets> <out> [quick]
x right, y into the picture, z up; the terrace we stand on is z = 0. First run monastery/valley.py for <out>/mtn.npz. The place is invented."""
import os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__))
for f in ('kit.py', 'tree.py'): exec(open(os.path.join(HERE, f), encoding='utf8').read())
exec(open(os.path.join(HERE, 'india.py'), encoding='utf8').read().split('# ---------- a house ----------')[0].split("exec(open(os.path.join(HERE, f), encoding='utf8').read())", 1)[1])
QUICK = sys.argv[-1] == 'quick'; EYE, HF, HOR, A169 = 1.75, 64., .50, 16 / 9; TH = 2 * math.tan(math.radians(HF / 2)); at = lambda n: nd(t, 'ShaderNodeAttribute', attribute_name=n).outputs['Fac']; FLAMES, STRINGS = [], []
def lamp(name, loc, e, col=(1., .62, .30), r=.06):
    l = bpy.data.lights.new(name, 'POINT'); l.energy = e; l.color = col; l.shadow_soft_size = r; o = bpy.data.objects.new(name, l); o.location = loc; C.objects.link(o); o.visible_camera = o.visible_glossy = False; return o
def board(b, mat, p, q, w, h, up=(0, 0, 1)):
    p, q = Vector(p), Vector(q); d = (q - p); L = d.length; d /= L; s = d.cross(Vector(up)).normalized(); v = s.cross(d); R = Matrix((d, s, v)).transposed(); b.box(mat, (p + q) / 2, (L, w, h), R.to_euler())
for f in ('materials', 'stone', 'hill', 'gompa', 'dress'): exec(open(os.path.join(HERE, 'monastery', f + '_.py'), encoding='utf8').read())
# ---------- camera, memory, save ----------
for me in [m for m in bpy.data.meshes if not m.users]: bpy.data.meshes.remove(me)
for im in [i for i in bpy.data.images if not i.users]: bpy.data.images.remove(im)
cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); C.objects.link(co); S.camera = co; S['pools'] = 1; S['snowall'] = 1
cam.angle = math.radians(HF); cam.clip_start = .3; cam.clip_end = 60000; co.location = (0, 0, EYE); co.rotation_euler = (math.pi / 2, 0, 0); cam.shift_y = (HOR - .5) / A169; S.render.resolution_x, S.render.resolution_y = 2560, 1440
# where the page draws the butter flames and the prayer flags: x and y in the picture, sizes in picture widths
pic = lambda p: (.5 + p[0] / p[1] / TH, HOR - (p[2] - EYE) / p[1] / TH * A169, 1 / (p[1] * TH))
json.dump([[round(x, 4), round(y, 4), round(.022 * s, 5)] for x, y, s in map(pic, FLAMES)], open(f'{OUT}/flames.json', 'w')); rows = []; r = np.random.default_rng(5)
for pts, size, gap, k in STRINGS:
    P = np.array(pts); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; u = gap
    while u + size < L[-1] - gap: a, c_ = [[np.interp(v, L, P[:, j]) for j in range(3)] for v in (u, u + size)]; (xa, ya, _), (xc, yc, s) = pic(a), pic(c_); rows.append([round(v, 5) for v in (xa, ya, xc, yc, size * 1.22 * s * r.uniform(.94, 1.06))] + [k % 5, round(float(r.uniform(0, 6.28)), 2), round(a[1], 1)]); k += 1; u += size + gap
json.dump(rows, open(f'{OUT}/flags.json', 'w')); print('flames', len(FLAMES), 'flags', len(rows))
S.render.threads_mode, S.render.threads = 'FIXED', 3; S.render.use_simplify = True; S.cycles.texture_limit_render = '2048'; bpy.context.preferences.filepaths.use_relative_paths = False; bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/monastery.blend', compress=True); print('SAVED', sum(len(o.data.polygons) for o in C.objects if o.type == 'MESH'))
