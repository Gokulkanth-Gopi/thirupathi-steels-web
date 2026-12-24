"""Bakes sky, sun and bounce light onto the yard vertices (path traced in Cycles).
Run through bake.sh. Output: one RGB byte triple per vertex, sqrt(light / 4)."""
import json, sys, time
import bpy, numpy as np
d, tex, out = sys.argv[sys.argv.index('--') + 1:][:3]
samples = int(sys.argv[-1]) if sys.argv[-1].isdigit() else 512
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
P = np.fromfile(d + '/pos.f32', 'f4').reshape(-1, 3); UV = np.fromfile(d + '/uv.f32', 'f4').reshape(-1, 2); I = np.fromfile(d + '/idx.u32', 'u4').reshape(-1, 3)
P = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1)
v = i = 0; obs = []
for p in json.load(open(d + '/parts.json')):
    vs, idx = P[v:v + p['nv']], I[i:i + p['ni'] // 3]
    me = bpy.data.meshes.new(p['name']); me.from_pydata(vs.tolist(), [], idx.tolist())
    uv = me.uv_layers.new(); uv.data.foreach_set('uv', UV[v:v + p['nv']][idx.reshape(-1)].reshape(-1))
    me.shade_smooth(); me.color_attributes.new('light', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color_index = 0
    m = bpy.data.materials.new(p['name']); m.use_nodes = True; nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*p['color'], 1); b.inputs['Roughness'].default_value = .9; b.inputs['Specular IOR Level'].default_value = 0
    if p['tex']:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f"{tex}/{p['tex']}.webp"); nt.links.new(t.outputs[0], b.inputs[0])
    me.materials.append(m); o = bpy.data.objects.new(p['name'], me); sc.collection.objects.link(o); obs.append(o)
    v += p['nv']; i += p['ni'] // 3
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.62, .72, 1, 1); bg.inputs[1].default_value = .8
from mathutils import Vector
s = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); s.data.energy = 6.4; s.data.angle = .03; s.data.color = (1, .70, .42)
s.rotation_euler = Vector((.55, .72, -.42)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(s)
sc.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
for x in pr.devices: x.use = x.type == 'OPTIX'
sc.cycles.device = 'GPU'; sc.cycles.samples = samples; sc.cycles.max_bounces = 8; sc.cycles.diffuse_bounces = 6
bk = sc.render.bake; bk.target = 'VERTEX_COLORS'; bk.use_pass_color = False; bk.use_pass_direct = bk.use_pass_indirect = True
t0 = time.time(); res = []
for o in obs:
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type='DIFFUSE')
    a = np.empty(len(o.data.vertices) * 4, 'f4'); o.data.color_attributes['light'].data.foreach_get('color', a); a = a.reshape(-1, 4)[:, :3]
    print('BAKED', o.name, len(a), 'mean', a.mean(0).round(2), 'max', a.max().round(1), f'{time.time() - t0:.0f}s'); res.append(a)
(np.sqrt(np.clip(np.concatenate(res) / 4, 0, 1)) * 255).round().astype('u1').tofile(out)
