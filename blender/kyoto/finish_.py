# ---------- camera, memory, save ----------
for m in bpy.data.materials:                                                   # plants this small need no maps of their roughness and relief
    if m.use_nodes and any(k in m.name for k in ('fir_', 'grass_', 'shrub', 'fern', 'tree_small')):
        for tt in [m.node_tree] + [n.node_tree for n in m.node_tree.nodes if n.type == 'GROUP' and n.node_tree]:
            for n in tt.nodes:
                if n.type.startswith('BSDF'):
                    for k in ('Normal', 'Roughness'):
                        if k in n.inputs:
                            for l in list(n.inputs[k].links): tt.links.remove(l)
                    if 'Roughness' in n.inputs: n.inputs['Roughness'].default_value = .62
for me in [m for m in bpy.data.meshes if not m.users]: bpy.data.meshes.remove(me)
for im in [i for i in bpy.data.images if not i.users]: bpy.data.images.remove(im)
cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); C.objects.link(co); S.camera = co
cam.angle = math.radians(HF); cam.clip_start = .3; cam.clip_end = 60000; co.location = (0, 0, EYE); co.rotation_euler = (math.pi / 2, 0, 0); cam.shift_y = (HOR - .5) / A169; S.render.resolution_x, S.render.resolution_y = 2560, 1440
S.render.threads_mode, S.render.threads = 'FIXED', 3; S.render.use_simplify = True; S.cycles.texture_limit_render = '1024'; bpy.context.preferences.filepaths.use_relative_paths = False; bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{SEASON}.blend', compress=False); print('SAVED', SEASON)
open(f'{OUT}/grade.json', 'w').write('{"green": 0.68, "dark": 0.55}')  # read by pack.py: moss and dark lacquer keep this much of their colour, and lamps shine through paper
