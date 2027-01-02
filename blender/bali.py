"""Flooded rice terraces in Bali, seen past an open pavilion: blender -b --factory-startup --python bali.py -- <assets> <out> [quick]
World: x right, y into the picture, z up; z = 0 is the water of the nearest field. Every further field lies a whole number of STEPs above or below it, which is how the page knows what each one mirrors.
The pavilion has its own frame (PM). Everything here is invented and grown or built from scratch; palms, leaves and timber come from the Kerala scene."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
for f in ('kit.py', 'tree.py'): exec(open(os.path.join(HERE, f), encoding='utf8').read())
exec(open(os.path.join(HERE, 'india.py'), encoding='utf8').read().split('# ---------- a house ----------')[0].split("exec(open(os.path.join(HERE, f), encoding='utf8').read())", 1)[1])
QUICK = sys.argv[-1] == 'quick'; EYE, HF, HOR, A169 = 4.5, 64., .46, 16 / 9; TH = 2 * math.tan(math.radians(HF / 2)); STEP = .7; DECK = 2.9
PM = Matrix.Translation((-1.7, 8.8, DECK)) @ Matrix.Rotation(math.radians(63.43), 4, 'Z')
def placed(mark, mw):
    """everything made since `mark` was built in its own frame: set it in the world"""
    bpy.context.view_layer.update()
    for o in C.objects:
        if o not in mark: o.matrix_world = mw @ o.matrix_world
def lamp(name, p, e, col, r):
    l = bpy.data.lights.new(name, 'POINT'); l.energy = e; l.color = col; l.shadow_soft_size = r; o = bpy.data.objects.new(name, l); o.location = p; C.objects.link(o); return o
def part(d, f): exec(compile(open(os.path.join(HERE, d, f + '_.py'), encoding='utf8').read(), f'{d}/{f}', 'exec'), globals())
for d, f in (('kerala', 'materials'), ('kerala', 'plants'), ('bali', 'materials'), ('bali', 'land'), ('bali', 'growth'), ('bali', 'pavilion'), ('bali', 'dress')):
    if os.path.exists(os.path.join(HERE, d, f + '_.py')): part(d, f)
# ---------- camera, memory, save ----------
for me in [m for m in bpy.data.meshes if not m.users]: bpy.data.meshes.remove(me)
for im in [i for i in bpy.data.images if not i.users]: bpy.data.images.remove(im)
for m in bpy.data.materials:
    if m.name.startswith(('sway_palm', 'sway_broad', 'sway_banana', 'palmtrunk', 'bark', 'bananastem', 'husk', 'nut', 'jungle', 'volcano')): m['whole'] = 1  # the mirror keeps the part of these below the nearest field: lower fields reflect it
cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); C.objects.link(co); S.camera = co; S['nosnow'] = 1; S['wetdeck'] = 1
cam.angle = math.radians(HF); cam.clip_start = .2; cam.clip_end = 60000; co.location = (0, 0, EYE); co.rotation_euler = (math.pi / 2, 0, 0); cam.shift_y = (HOR - .5) / A169; S.render.resolution_x, S.render.resolution_y = 2560, 1440
from bpy_extras.object_utils import world_to_camera_view
bpy.context.view_layer.update()
if 'STEAM' in globals(): q = world_to_camera_view(S, co, STEAM); print('steam', round(q.x, 4), round(1 - q.y, 4))
S.render.threads_mode, S.render.threads = 'FIXED', 3; S.render.use_simplify = True; S.cycles.texture_limit_render = '2048'; bpy.context.preferences.filepaths.use_relative_paths = False
bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/bali.blend', compress=False); print('SAVED bali', sum(len(o.data.polygons) for o in C.objects if o.type == 'MESH'))
