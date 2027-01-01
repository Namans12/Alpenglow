"""A lake palace at Udaipur, seen from a bathing ghat: blender -b --factory-startup --python udaipur.py -- <assets> <out> <summer|winter> [quick]
World: x right, y into the picture, z up with the lake at 0. The ghat and its pavilion have their own frame, turned by TURN about P0: lx rises up the steps, ly runs along them."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
for f in ('kit.py', 'tree.py'): exec(open(os.path.join(HERE, f), encoding='utf8').read())
exec(open(os.path.join(HERE, 'india.py'), encoding='utf8').read().split('# ---------- a house ----------')[0].split("exec(open(os.path.join(HERE, f), encoding='utf8').read())", 1)[1])  # its plaster, timber, turned stone and clay
QUICK = sys.argv[-1] == 'quick'; SEASON = sys.argv[-2] if QUICK else sys.argv[-1]; MON = SEASON == 'summer'; by = lambda *v: v[0 if MON else 1]  # hills green after the rains, straw-coloured from November
EYE, HF, HOR, A169 = 3.75, 58., .5, 16 / 9; TH = 2 * math.tan(math.radians(HF / 2))
TURN = math.radians(25); P0 = Vector((4.1, 12., 0)); GM = Matrix.Translation(P0) @ Matrix.Rotation(-TURN, 4, 'Z'); G2 = lambda lx, ly, z=0.: GM @ Vector((lx, ly, z))
at = lambda n: nd(t, 'ShaderNodeAttribute', attribute_name=n).outputs['Fac']
def placed(mark, mw):
    """everything made since `mark` was built in its own frame: set it in the world"""
    bpy.context.view_layer.update()
    for o in C.objects:
        if o not in mark: o.matrix_world = mw @ o.matrix_world
for f in ('materials', 'land', 'palace', 'ghat', 'pavilion', 'dress'): exec(open(os.path.join(HERE, 'udaipur', f + '_.py'), encoding='utf8').read())
# ---------- camera, memory, save ----------
for me in [m for m in bpy.data.meshes if not m.users]: bpy.data.meshes.remove(me)
for im in [i for i in bpy.data.images if not i.users]: bpy.data.images.remove(im)
cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); C.objects.link(co); S.camera = co; S['nosnow'] = 1
cam.angle = math.radians(HF); cam.clip_start = .3; cam.clip_end = 60000; co.location = (0, 0, EYE); co.rotation_euler = (math.pi / 2, 0, 0); cam.shift_y = (HOR - .5) / A169; S.render.resolution_x, S.render.resolution_y = 2560, 1440
from bpy_extras.object_utils import world_to_camera_view
import json; bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); out_ = []
for x, y, z, s in FL_:                                                         # where the page draws each flame
    w_ = Vector((x, y, z)); d_ = w_ - co.location; hit = S.ray_cast(dg, co.location + d_.normalized() * .3, d_.normalized(), distance=d_.length - .35)
    if hit[0]: print('hidden flame', x, y); continue
    q = world_to_camera_view(S, co, w_); out_.append([round(q.x, 4), round(1 - q.y, 4), round(.030 * s / (q.z * TH), 5)])
json.dump([q for q in out_ if 0 < q[0] < 1 and 0 < q[1] < 1], open(f'{OUT}/flames.json', 'w')); print('flames', len(out_))
S.render.threads_mode, S.render.threads = 'FIXED', 3; S.render.use_simplify = True; S.cycles.texture_limit_render = '2048'; bpy.context.preferences.filepaths.use_relative_paths = False; bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{SEASON}.blend', compress=False); print('SAVED', SEASON, sum(len(o.data.polygons) for o in C.objects if o.type == 'MESH'))
