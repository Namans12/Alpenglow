"""New York from a terrace: blender -b --factory-startup --python newyork.py -- <assets> <out> <summer|winter>. Needs city.npz and ground_*.png from newyork/city.py in <out>."""
import os, sys
for f in ('kit.py', 'tree.py'): exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), f), encoding='utf8').read())
SEASON = sys.argv[-1]; WINTER = SEASON == 'winter'
D = np.load(f'{OUT}/city.npz'); EYE, DECK = 162., 159.6; AVE = np.array(D['ave']); ST = np.array([AVE[1], -AVE[0]])
at = lambda t, n: nd(t, 'ShaderNodeAttribute', attribute_name=n).outputs['Fac']
def loc(lat, lon):
    y = math.radians(214); e, n = (lon + 73.9560) * 84300, (lat - 40.7640) * 111200; return np.array([-(e * math.cos(y) - n * math.sin(y)), e * math.sin(y) + n * math.cos(y)])
def switch(t, name):
    v = nd(t, 'ShaderNodeValue', name=name, label=name); v.outputs[0].default_value = 0.; return v.outputs[0]
def glow(t, p, col, power):
    """light that bake.py turns on only for the lamp layer"""
    if isinstance(col, tuple): p.inputs['Emission Color'].default_value = (*col, 1)
    else: t.links.new(col, p.inputs['Emission Color'])
    t.links.new(mth(t, 'MULTIPLY', switch(t, 'LAMP'), power), p.inputs['Emission Strength'])
YAW = math.radians(4)                                                               # the view is turned this far towards the river, terrace and all
for f in ('materials', 'facades', 'city', 'landmarks', 'bridge', 'terrace'):
    if f == 'terrace': before = set(S.objects)
    exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'newyork', f + '_.py'), encoding='utf8').read())
hub = bpy.data.objects.new('terrace_turn', None); C.objects.link(hub)
for o in set(S.objects) - before - {hub}: o.parent = hub
hub.rotation_euler = (0, 0, -YAW)

# ---------- camera ----------
cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); C.objects.link(co); S.camera = co
cam.angle = math.radians(58); cam.clip_start = .5; cam.clip_end = 60000; co.location = (0, 0, EYE); co.rotation_euler = (math.pi / 2, 0, -YAW); cam.shift_y = -.06 * 9 / 16; S.render.resolution_x, S.render.resolution_y = 2560, 1440
S['lampgain'] = .16; S['turn'] = YAW; bpy.context.preferences.filepaths.use_relative_paths = False; bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{SEASON}.blend', compress=False); print('SAVED', sum(len(o.data.polygons) for o in S.objects if o.type == 'MESH'))
