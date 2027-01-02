"""Bakes the light stage: blender -b scene.blend --python bake.py -- <out> <main|mirror> [samples]
One render per light, all in linear light, so any sun, moon, sky or lamp state is an exact weighted sum at runtime."""
import bpy, sys, math, os, time
out, view, spp = (sys.argv[sys.argv.index('--') + 1:] + ['72'])[:3]; spp = int(spp); os.makedirs(out, exist_ok=True)
S = bpy.context.scene; R = S.render; R.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
for d in p.devices: d.use = d.type == 'OPTIX'
c = S.cycles; c.device = 'GPU'; c.use_denoising = True; c.denoiser = 'OPTIX'; c.max_bounces = 4; c.diffuse_bounces = 3; c.transparent_max_bounces = 14; c.sample_clamp_indirect = 6; c.adaptive_threshold = .02
R.film_transparent = True; LEAN = 'BAKE_LEAN' in os.environ; FRESH = not os.path.exists(f'{out}/sun_80_90.exr'); R.use_persistent_data = not LEAN; S.view_settings.view_transform = 'Raw'; VL = S.view_layers[0]
R.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; R.image_settings.color_depth = '16'; R.image_settings.exr_codec = 'DWAA'
mirror = view == 'mirror'; R.resolution_percentage = 50 if mirror else 100
if mirror:
    # The lake reflects what a camera mirrored through the waterline sees, once everything below the water is removed.
    cam = S.camera; cam.location.z *= -1; cam.scale = (1, 1, 1)  # same framing, so a point and its reflection sit equally far from the horizon
    for m in bpy.data.materials:
        if not m.use_nodes or m.get('whole'): continue  # 'whole': lower water, further down a hillside, mirrors this to its foot
        t = m.node_tree; o = next((n for n in t.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output), None)
        if not o or not o.inputs[0].links: continue
        src = o.inputs[0].links[0].from_socket; g = t.nodes.new('ShaderNodeNewGeometry'); x = t.nodes.new('ShaderNodeSeparateXYZ'); k = t.nodes.new('ShaderNodeMath'); k.operation = 'LESS_THAN'; k.inputs[1].default_value = 0.
        t.links.new(g.outputs['Position'], x.inputs[0]); t.links.new(x.outputs[2], k.inputs[0]); mx = t.nodes.new('ShaderNodeMixShader'); t.links.new(k.outputs[0], mx.inputs[0]); t.links.new(src, mx.inputs[1]); t.links.new(t.nodes.new('ShaderNodeBsdfTransparent').outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs[0])
pools = 'pools' in S  # no lake: the paving holds puddles, so its reflection is baked through it and its hollows are the water mask
if pools and mirror:
    for o in S.objects:
        if o.name.startswith(('lane_', 'terrace', 'fallen')): o.hide_render = True
lamps = [o for o in S.objects if o.type == 'LIGHT']; flames = [o for o in lamps if o.name.startswith('flame')]; w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; t = w.node_tree; bg = t.nodes['Background']; w.mist_settings.start = 0; w.mist_settings.depth = 30000; w.mist_settings.falloff = 'LINEAR'
g = t.nodes.new('ShaderNodeTexCoord'); x = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Generated'], x.inputs[0])
def dome(front):  # smooth front/back halves of an overcast-uniform upper hemisphere; they sum to 1
    r = t.nodes.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; r.inputs[1].default_value, r.inputs[2].default_value = (-.7, .7) if front else (.7, -.7); t.links.new(x.outputs[1], r.inputs[0])
    u = t.nodes.new('ShaderNodeMath'); u.operation = 'GREATER_THAN'; u.inputs[1].default_value = 0.; t.links.new(x.outputs[2], u.inputs[0]); m = t.nodes.new('ShaderNodeMath'); m.operation = 'MULTIPLY'; t.links.new(r.outputs[0], m.inputs[0]); t.links.new(u.outputs[0], m.inputs[1]); return m.outputs[0]
sun = bpy.data.lights.new('sun', 'SUN'); so = bpy.data.objects.new('sun', sun); S.collection.objects.link(so); sun.energy = math.pi; sun.angle = math.radians(1.6); so.rotation_mode = 'QUATERNION'
def go(n, samples=spp):
    f = f'{out}/{n}.exr'
    if os.path.exists(f): return
    a = time.time(); c.samples = samples; R.filepath = f'{out}/part_{n}.exr'; bpy.ops.render.render(write_still=True); os.replace(R.filepath, f); print('BAKED', n, round(time.time() - a, 1), flush=True)
    if LEAN: os._exit(0)  # little memory: one picture per run, started again until ALLDONE
def mode(sunon=False, lampon=False, sky=None, flame=False, window=False):
    so.hide_render = not sunon
    if 'clearglass' in S: next(n for n in bpy.data.materials['glass'].node_tree.nodes if n.type == 'MIX_SHADER' and n.inputs[2].links[0].from_node.type == 'BSDF_GLOSSY').inputs[0].default_value = 0. if lampon else S['clearglass']  # no mirror image of the lit terrace over the view
    for l in lamps: l.hide_render = not (flame if l in flames else lampon)
    for m in bpy.data.materials:
        if m.use_nodes and 'LAMP' in m.node_tree.nodes: m.node_tree.nodes['LAMP'].outputs[0].default_value = float(lampon) * S.get('lampgain', 1.)
        if m.use_nodes and 'WINDOW' in m.node_tree.nodes: m.node_tree.nodes['WINDOW'].outputs[0].default_value = float(window)
    for l in list(bg.inputs[0].links): t.links.remove(l)
    bg.inputs[0].default_value = (0, 0, 0, 1)
    if sky is not None: t.links.new(sky, bg.inputs[0])
if 'lampgain' in S:  # a city: streets, walls and windows glow by the million; they are seen glowing, but only true lamps are searched for light
    import numpy as np; faces = {}
    cp, cd = np.array(S.camera.matrix_world.translation), np.array(S.camera.matrix_world.to_3x3() @ __import__('mathutils').Vector((0, 0, -1))); yaw = math.atan2(cd[0], cd[1])
    for g in [o for o in S.objects if o.name in ('ground_a', 'ground_b')]:  # two million squares of street: keep those in sight, and a margin for bounced light
        me = g.data; co = np.zeros(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); q = np.zeros(len(me.polygons) * 4, 'i4'); me.loops.foreach_get('vertex_index', q); q = q.reshape(-1, 4)
        d = co[:, :2] - cp[:2]; off = np.abs((np.arctan2(d[:, 0], d[:, 1]) - yaw + math.pi) % (2 * math.pi) - math.pi); ok = (off < math.radians(35)) | (np.hypot(d[:, 0], d[:, 1]) < 400); q = q[ok[q].any(1)]
        used, idx = np.unique(q, return_inverse=True); new = bpy.data.meshes.new(g.name + '_seen'); new.from_pydata(co[used], [], idx.reshape(-1, 4), shade_flat='sharp_face' in me.attributes); new.materials.append(me.materials[0]); print('TRIM', g.name, len(me.polygons), len(q), flush=True); g.data = new; bpy.data.meshes.remove(me)
    for me in bpy.data.meshes:
        at = np.zeros(len(me.polygons), int); me.polygons.foreach_get('material_index', at)
        for i, m in enumerate(me.materials):
            if m: faces[m] = faces.get(m, 0) + int((at == i).sum())
    for m, n in faces.items():
        if n > 5000 and m.name != 'sodium' or m.name.startswith(('w_', 'pane_', 'tower_')): m.cycles.emission_sampling = 'NONE'
from mathutils import Vector
F, K = dome(True), dome(False)
VL.use_pass_diffuse_color = VL.use_pass_normal = VL.use_pass_mist = True; mode(sky=F); go('sky_f', spp + 40)
VL.use_pass_diffuse_color = VL.use_pass_normal = VL.use_pass_mist = False; mode(sky=K); go('sky_b', spp + 24); mode(lampon=True); go('lamps', spp * 3)
if flames: mode(flame=True); go('flames', spp * 3)
if any(m.use_nodes and 'WINDOW' in m.node_tree.nodes for m in bpy.data.materials): mode(window=True); go('windows', spp * 2)
GRID = [(4, a) for a in (0, -45, -90, -135, -180, -225)] + [(18, a) for a in (0, -45, -90, -135, -180, -225)] + [(42, a) for a in (0, -60, -120, -180, -240)] + [(80, -90)]
for el, az in GRID:
    e, a = math.radians(el), math.radians(az) + S.get('turn', 0.); v = Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e))); so.rotation_quaternion = v.to_track_quat('Z', 'Y'); mode(sunon=True); go(f'sun_{el}_{-az}')
if not mirror and not pools:  # water coverage: the lake plane emits, everything else holds out
    if 'watersheets' in S.objects: o = S.objects['watersheets']; me = o.data; o.hide_render = False  # flooded fields: a sheet at every level
    else: me = bpy.data.meshes.new('water'); me.from_pydata([(-3e4, -10, 0), (3e4, -10, 0), (3e4, 4e4, 0), (-3e4, 4e4, 0)], [], [(0, 1, 2, 3)]); o = bpy.data.objects.new('water', me); S.collection.objects.link(o)
    m = bpy.data.materials.new('w'); m.use_nodes = True; tt = m.node_tree; e = tt.nodes.new('ShaderNodeEmission'); tt.links.new(e.outputs[0], tt.nodes['Material Output'].inputs[0]); me.materials.append(m); mode(); c.use_denoising = False; go('water', 48)
    if o.name == 'watersheets': # which step each field lies on, counted from 12 below the nearest
        g_ = tt.nodes.new('ShaderNodeNewGeometry'); x_ = tt.nodes.new('ShaderNodeSeparateXYZ'); tt.links.new(g_.outputs['Position'], x_.inputs[0]); k_ = tt.nodes.new('ShaderNodeMath'); k_.operation = 'MULTIPLY_ADD'; k_.inputs[1].default_value = 1 / .7 / 16; k_.inputs[2].default_value = 12 / 16; tt.links.new(x_.outputs[2], k_.inputs[0]); tt.links.new(k_.outputs[0], e.inputs['Color']); go('level', 48)
    me.materials.clear(); bpy.data.objects.remove(o); c.use_denoising = True
def principled(kinds=('BSDF_PRINCIPLED',)):  # every surface shader, including those inside node groups (grass, flowers, shrubs)
    seen = set()
    for m in bpy.data.materials:
        if not m.use_nodes or m.name == 'glass': continue
        for tt in [m.node_tree] + [n.node_tree for n in m.node_tree.nodes if n.type == 'GROUP' and n.node_tree]:
            if tt in seen: continue
            seen.add(tt)
            for b in [n for n in tt.nodes if n.type in kinds]: yield m, tt, b
if 'BAKE_PAUSE' in os.environ and not os.path.exists(f'{out}/guide.exr') and FRESH: print('PAUSED', flush=True); os._exit(0)  # from here on the layers change every material, which needs a clean start when memory is short
# winter: snow settles on upward faces, never on the lakebed; meadow plants frost over evenly
if 'nosnow' not in S and not os.path.exists(f'{out}/snow.exr'):
    for m, tt, b in principled(('BSDF_PRINCIPLED', 'BSDF_TRANSLUCENT')):
        plant = any(k in m.name for k in ('grass_', 'dandelion', 'celandine', 'shrub', 'fern', 'mosstuft'))
        if b.type == 'BSDF_TRANSLUCENT' and not plant or m.get('dry'): continue  # 'dry': it stands under a roof
        mx = tt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[7].default_value = (.82, .85, .9, 1); i = b.inputs['Base Color' if b.type == 'BSDF_PRINCIPLED' else 'Color']
        if m.name.split('.')[0] in S.get('buried', '').split(','): mx.inputs[0].default_value = .97; mx.inputs[7].default_value = (1., 1., 1., 1)  # litter and short grass vanish under it; white, for the shade between them is already in the light
        elif plant: mx.inputs[0].default_value = .86 if m.name != 'mosstuft' else .97  # snow lies over moss, not on it
        else:
            g = tt.nodes.new('ShaderNodeNewGeometry'); x = tt.nodes.new('ShaderNodeSeparateXYZ'); tt.links.new(g.outputs['Normal'], x.inputs[0]); n = tt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = .02 if m.name == 'mountain' else 3.; n.inputs['Detail'].default_value = 8; tt.links.new(g.outputs['Position'], n.inputs['Vector'])
            q = tt.nodes.new('ShaderNodeMath'); q.operation = 'MULTIPLY_ADD'; q.inputs[1].default_value = .5; tt.links.new(n.outputs[0], q.inputs[0]); tt.links.new(x.outputs[2], q.inputs[2]); r = tt.nodes.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'
            lo = {'mountain': .78, 'ground': .5}.get(m.name, .32 if 'twig' in m.name else .55); r.inputs[1].default_value = lo; r.inputs[2].default_value = lo + .3; tt.links.new(q.outputs[0], r.inputs[0])
            z = tt.nodes.new('ShaderNodeSeparateXYZ'); tt.links.new(g.outputs['Position'], z.inputs[0]); dry = tt.nodes.new('ShaderNodeMapRange'); dry.inputs[1].default_value = S.get('snowline', 0.); dry.inputs[2].default_value = .06 + 1.8 * S.get('snowline', 0.); tt.links.new(z.outputs[2], dry.inputs[0])
            if 'snowall' in S: dry.inputs[1].default_value, dry.inputs[2].default_value = -1e5, -9e4  # no water here: snow lies in the valley below us as well
            if m.get('tread'):  # a road: wheels have worn two pairs of tracks through the snow, with slush along their edges. Its hollows lie below 0, so height says nothing here
                def op(kind, a, b_=0., c_=0.):
                    o_ = tt.nodes.new('ShaderNodeMath'); o_.operation = kind
                    for s_, v_ in zip(o_.inputs, (a, b_, c_)):
                        if isinstance(v_, float): s_.default_value = v_
                        else: tt.links.new(v_, s_)
                    return o_.outputs[0]
                def fleck(sc, along, rough):
                    mp = tt.nodes.new('ShaderNodeVectorMath'); mp.operation = 'MULTIPLY'; mp.inputs[1].default_value = (1., along, 1.); tt.links.new(g.outputs['Position'], mp.inputs[0]); t_ = tt.nodes.new('ShaderNodeTexNoise'); t_.inputs['Scale'].default_value = sc; t_.inputs['Detail'].default_value = 9; t_.inputs['Roughness'].default_value = rough; tt.links.new(mp.outputs[0], t_.inputs['Vector']); return t_.outputs[0]
                at = tt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'tread'; wheels = op('POWER', at.outputs['Fac'], 1.5); wheels = op('MULTIPLY', wheels, op('MULTIPLY_ADD', fleck(.35, .12, .5), 1.1, .35))
                fine = op('SUBTRACT', fleck(7., .30, .78), .5); broad = op('SUBTRACT', fleck(1.3, .22, .6), .5); deep = op('ADD', op('MULTIPLY_ADD', wheels, -1.05, .92), op('ADD', op('MULTIPLY', fine, 1.9), op('MULTIPLY', broad, 1.1)))
                tt.links.new(deep, r.inputs[0]); r.inputs[1].default_value = .0; r.inputs[2].default_value = .85; mx.inputs[7].default_value = (.72, .75, .80, 1); dry.inputs[1].default_value = -1.; dry.inputs[2].default_value = -.9
            k = tt.nodes.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; tt.links.new(r.outputs[0], k.inputs[0]); tt.links.new(dry.outputs[0], k.inputs[1]); tt.links.new(k.outputs[0], mx.inputs[0])
        if i.links: tt.links.new(i.links[0].from_socket, mx.inputs[6])
        else: mx.inputs[6].default_value = i.default_value
        tt.links.new(mx.outputs[2], i)
    VL.use_pass_diffuse_color = True; mode(sky=F); go('snow', 48); VL.use_pass_diffuse_color = False
# guide: red = log distance, green = coverage, blue = moves in the wind. Written as light, so see-through leaf cards blend correctly.
for m, tt, b in principled():
    v = 1. if any(k in m.name for k in ('fir_', 'grass_', 'shrub', 'fern', 'dandelion', 'celandine', 'sway_')) and 'trunk' not in m.name else 0.
    for n in ('Base Color', 'Emission Color', 'Emission Strength'):
        for l in list(b.inputs[n].links): tt.links.remove(l)
    d = tt.nodes.new('ShaderNodeCameraData'); a = tt.nodes.new('ShaderNodeMath'); a.operation = 'MULTIPLY'; a.inputs[1].default_value = .5; e = tt.nodes.new('ShaderNodeMath'); e.operation = 'LOGARITHM'; e.inputs[1].default_value = 15000.; h = tt.nodes.new('ShaderNodeCombineColor'); h.inputs[1].default_value = 1.; h.inputs[2].default_value = v
    tt.links.new(d.outputs['View Distance'], a.inputs[0]); tt.links.new(a.outputs[0], e.inputs[0]); tt.links.new(e.outputs[0], h.inputs[0]); tt.links.new(h.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.
if 'glass' in bpy.data.materials: next(n for n in bpy.data.materials['glass'].node_tree.nodes if n.type == 'MIX_SHADER').inputs[0].default_value = 0.
c.use_light_tree = False
for m in bpy.data.materials: m.cycles.emission_sampling = 'NONE'  # every surface now glows: seen, never searched for light, or the search tree alone takes 10 GB
mode(); c.use_denoising = False; c.max_bounces = 0; c.use_adaptive_sampling = False; go('guide', 40)
# which room each lit window belongs to, and how low each paving stone lies
def show(pick):
    for m, tt, b in principled():
        for k in ('Emission Color', 'Base Color', 'Metallic', 'Specular IOR Level'):
            for l in list(b.inputs[k].links): tt.links.remove(l)
        b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Metallic'].default_value = b.inputs['Specular IOR Level'].default_value = 0  # nothing may catch light from its neighbours
        s = pick(m, tt); b.inputs['Emission Color'].default_value = (0, 0, 0, 1)
        if s: tt.links.new(s, b.inputs['Emission Color'])
if any(m.use_nodes and 'WINID' in m.node_tree.nodes for m in bpy.data.materials): show(lambda m, tt: tt.nodes['WINID'].outputs[0] if 'WINID' in tt.nodes else None); go('winid', 40)
if not mirror and ('wetdeck' in S or any(m.use_nodes and 'SPRING' in m.node_tree.nodes for m in bpy.data.materials)):  # green: water in a fountain; blue: paving that rain leaves wet, more where the stone lies low
    def marks(m, tt):
        h = tt.nodes.new('ShaderNodeCombineColor')
        for i in (0, 1, 2): h.inputs[i].default_value = 0.
        if 'SPRING' in tt.nodes: h.inputs[1].default_value = 1.
        elif m.name.startswith('paving'): n = tt.nodes.new('ShaderNodeAttribute'); n.attribute_name = 'pool'; k = tt.nodes.new('ShaderNodeMath'); k.operation = 'MULTIPLY_ADD'; k.inputs[1].default_value = .75; k.inputs[2].default_value = .25; tt.links.new(n.outputs[2], k.inputs[0]); tt.links.new(k.outputs[0], h.inputs[2])
        else: return None
        return h.outputs[0]
    show(marks); go('marks', 40)
if 'surf' in S and not mirror:  # the height of every rock near the sea, to a few centimetres: waves climb it
    def level(m, tt): g = tt.nodes.new('ShaderNodeNewGeometry'); x = tt.nodes.new('ShaderNodeSeparateXYZ'); tt.links.new(g.outputs['Position'], x.inputs[0]); k = tt.nodes.new('ShaderNodeMapRange'); k.inputs[1].default_value = -4.; k.inputs[2].default_value = 4.; tt.links.new(x.outputs[2], k.inputs[0]); return k.outputs[0]
    show(level); go('surf', 40)
if pools and not mirror: 
    def low(m, tt): n = tt.nodes.new('ShaderNodeAttribute'); n.attribute_name = 'pool'; return n.outputs[0]
    show(low); go('pools', 40)
print('ALLDONE', flush=True)
