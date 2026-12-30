for m in bpy.data.materials:                                                   # plants this small or far need no maps of their roughness and relief: it halves the pictures in memory
    if m.use_nodes and any(k in m.name for k in ('fir_', 'grass_', 'shrub', 'fern', 'flower_', 'periwinkle', 'weed_', 'tree_small')):
        for tt in [m.node_tree] + [n.node_tree for n in m.node_tree.nodes if n.type == 'GROUP' and n.node_tree]:
            for n in tt.nodes:
                if n.type.startswith('BSDF'):
                    for k in ('Normal', 'Roughness'):
                        if k in n.inputs:
                            for l in list(n.inputs[k].links): tt.links.remove(l)
                    if 'Roughness' in n.inputs: n.inputs['Roughness'].default_value = .62
for me in [m for m in bpy.data.meshes if not m.users]: bpy.data.meshes.remove(me)
for im in [i for i in bpy.data.images if not i.users]: bpy.data.images.remove(im)
# ---------- the end of the walk, the camera, and what the page needs to know ----------
eb = Lane(); x, y = W2(AXIS, 121.); z = float(gz(x, y)); eb.box('stone', (x, y, z + .8), (1.5, 1.5, 1.7), Euler((0, 0, YAW)), .01); eb.box('coping', (x, y, z + 1.7), (1.8, 1.8, .16), Euler((0, 0, YAW)), .01); lathe(eb, 'stone', (x, y, z + 1.75), smoothprof([(.4, 0), (.4, .1), (.2, .2), (.2, .4), (.5, .7), (.7, 1.1), (.66, 1.4), (.8, 1.5), (.8, 1.6), (.3, 1.7), (.2, 2.1), (.02, 2.4)], 2), 24); eb.make('walkend')
HOR, A169 = .55, 16 / 9
cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); C.objects.link(co); S.camera = co
cam.angle = math.radians(HF); cam.clip_start = .5; cam.clip_end = 60000; co.location = (0, 0, EYE); co.rotation_euler = (math.pi / 2, 0, 0); cam.shift_y = (HOR - .5) / A169; S.render.resolution_x, S.render.resolution_y = 2560, 1440
S.render.threads_mode, S.render.threads = 'FIXED', 3; S.render.use_simplify = True; S.cycles.texture_limit_render = '1024'; bpy.context.preferences.filepaths.use_relative_paths = False; bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{SEASON}.blend', compress=False); print('SAVED', SEASON)
