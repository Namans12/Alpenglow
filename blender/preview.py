"""Quick look: blender -b scene.blend --python preview.py -- out.png pct samples az el [lamps|crop x0 x1 y0 y1]"""
import bpy, sys, math
a = sys.argv[sys.argv.index('--') + 1:]; S = bpy.context.scene; S.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
for d in p.devices: d.use = d.type == 'OPTIX'
S.cycles.device = 'GPU'; S.cycles.samples = int(a[2]); S.cycles.use_denoising = True; S.cycles.denoiser = 'OPTIX'; S.cycles.transparent_max_bounces = 12; S.cycles.max_bounces = 4; S.render.resolution_percentage = int(a[1])
az, el = math.radians(float(a[3])), math.radians(float(a[4])); w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; t = w.node_tree; lamps = 'lamps' in a
sky = t.nodes.new('ShaderNodeTexSky'); sky.sky_type = 'NISHITA'; sky.sun_elevation = el; sky.sun_rotation = az; sky.sun_size = math.radians(1); t.links.new(sky.outputs[0], t.nodes['Background'].inputs[0]); t.nodes['Background'].inputs[1].default_value = .012 if lamps else .09
for m in bpy.data.materials:
    if m.use_nodes and True:
        for q in ('LAMP', 'WINDOW'):
            if q in m.node_tree.nodes: m.node_tree.nodes[q].outputs[0].default_value = float(lamps)
if not lamps:
    for o in S.objects:
        if o.type == 'LIGHT': o.hide_render = True
if 'pools' in S: a.append('nowater')
if 'watersheets' in S.objects: me = S.objects['watersheets'].data; S.objects['watersheets'].hide_render = False  # many levels instead of one lake
elif 'nowater' not in a: import bpy as _; me = bpy.data.meshes.new('water'); me.from_pydata([(-9e3, -10, 0), (9e3, -10, 0), (9e3, 12e3, 0), (-9e3, 12e3, 0)], [], [(0, 1, 2, 3)]); o = bpy.data.objects.new('water', me); S.collection.objects.link(o)
if 'nowater' not in a: m = bpy.data.materials.new('w'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.01, .025, .03, 1); b.inputs['Roughness'].default_value = .08; me.materials.append(m)
if 'crop' in a:
    i = a.index('crop'); x0, x1, y0, y1 = map(float, a[i + 1:i + 5]); r = S.render; r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0, x1, y0, y1
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.render.filepath = a[0]; bpy.ops.render.render(write_still=True)
