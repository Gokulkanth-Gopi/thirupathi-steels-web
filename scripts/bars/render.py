"""Studio cut-outs of TMT steel for the site, path traced with a transparent background.
blender -b --factory-startup -P scripts/bars/render.py -- <out_dir> <names> [samples] [scale%]
names: comma list of 8,10,12,16,20,25 (single bars, one common scale), ends, face, loop, cage, cross"""
import math, random, sys, time
import bpy, numpy as np
from mathutils import Matrix, Vector
a = sys.argv[sys.argv.index('--') + 1:]
OUT, NAMES = a[0], a[1].split(','); SAMPLES = int(a[2]) if len(a) > 2 else 160; SCALE = int(a[3]) if len(a) > 3 else 100
random.seed(3)
ss = lambda lo, hi, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - lo) / (hi - lo), 0, 1))


def relief(turn, along):
    """Rib height 0-1. turn: 0-1 round the bar; along: distance in rib pitches."""
    turn = turn % 1; s = (turn * 2) % 1; lean = np.where(turn < .5, -1, 1)
    r = np.abs(((along + (s - .5) * .85 * lean) % 1) * 2 - 1)
    return np.maximum(ss(.56, .84, r) * ss(.03, .2, s) * ss(.97, .8, s), ss(.075, .035, np.minimum(s, 1 - s)) * .9)


def bar_mesh(name, path, d, sides=84, fine=13):
    """Ribbed bar of diameter d swept along path (N x 3 points)."""
    path = np.asarray(path, float); seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    pitch = d * .62; n = max(8, int(seg[-1] / pitch * fine)); q = np.linspace(0, seg[-1], n)
    c = np.stack([np.interp(q, seg, path[:, k]) for k in range(3)], 1)
    t = np.gradient(c, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]
    ref = np.array([0, 0, 1.]) if abs(t[:, 2]).max() < .9 else np.array([0, 1., 0])
    u = np.cross(t, ref); u /= np.linalg.norm(u, axis=1)[:, None]; w = np.cross(t, u)
    ang = np.arange(sides) / sides; r = d / 2 * (.955 + .115 * relief(ang[None], (q / pitch)[:, None]))
    v = c[:, None] + (u[:, None] * np.cos(ang * 2 * math.pi)[None, :, None] + w[:, None] * np.sin(ang * 2 * math.pi)[None, :, None]) * r[..., None]
    i = np.arange(sides); j = (i + 1) % sides
    f = (np.stack([i, j, j + sides, i + sides], 1)[None] + sides * np.arange(n - 1)[:, None, None]).reshape(-1, 4)
    me = bpy.data.meshes.new(name); me.from_pydata(v.reshape(-1, 3).tolist(), [], f.tolist() + [list(range(sides))[::-1], list(range((n - 1) * sides, n * sides))])
    me.shade_smooth(); me.polygons[-1].use_smooth = me.polygons[-2].use_smooth = False
    me.materials.append(STEEL); me.materials.append(CUT); me.polygons[-1].material_index = me.polygons[-2].material_index = 1
    return me


def put(me, m=Matrix()):
    o = bpy.data.objects.new(me.name, me); bpy.context.scene.collection.objects.link(o); o.matrix_world = m; return o


def material(name, ramp, rough, metal, scale):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    tc = nt.nodes.new('ShaderNodeTexCoord'); no = nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = scale; no.inputs['Detail'].default_value = 9
    inf = nt.nodes.new('ShaderNodeObjectInfo'); add = nt.nodes.new('ShaderNodeVectorMath'); nt.links.new(tc.outputs['Object'], add.inputs[0]); nt.links.new(inf.outputs['Random'], add.inputs[1]); nt.links.new(add.outputs[0], no.inputs['Vector'])
    cr = nt.nodes.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements
    e[0].position, e[0].color = ramp[0][0], (*ramp[0][1], 1); e[1].position, e[1].color = ramp[-1][0], (*ramp[-1][1], 1)
    for p, c in ramp[1:-1]: x = e.new(p); x.color = (*c, 1)
    nt.links.new(no.outputs[0], cr.inputs[0]); nt.links.new(cr.outputs[0], b.inputs['Base Color'])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = rough; nt.links.new(no.outputs[0], mr.inputs['Value']); nt.links.new(mr.outputs[0], b.inputs['Roughness'])
    bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = .12; bm.inputs['Distance'].default_value = .02; n2 = nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = scale * 9
    nt.links.new(tc.outputs['Object'], n2.inputs['Vector']); nt.links.new(n2.outputs[0], bm.inputs['Height']); nt.links.new(bm.outputs[0], b.inputs['Normal'])
    b.inputs['Metallic'].default_value = metal; return m


def flat(name, c, rough=.6):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough; return m


def printed(_):
    m = bpy.data.materials.new('tag'); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value = .5
    im = bpy.data.images.new('tag', 128, 200); px = np.ones((200, 128, 4), 'f4'); px[..., :3] = (1, .77, .05)
    px[140:] [..., :3] = (.78, .06, .07); px[158:178, 18:110, :3] = 1
    for k, w in ((112, 92), (92, 76), (72, 84), (40, 50)): px[k:k + 9, 18:18 + w, :3] = (.10, .09, .07)
    im.pixels.foreach_set(px.ravel()); t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; nt.links.new(t.outputs[0], b.inputs[0]); return m


def wire(pts, r, mat, closed=False):
    cu = bpy.data.curves.new('wire', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 4; sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1); sp.use_cyclic_u = closed
    for p, v in zip(sp.points, pts): p.co = (*v, 1)
    cu.materials.append(mat); o = bpy.data.objects.new('wire', cu); bpy.context.scene.collection.objects.link(o); return o


def setup(loc, target, w, h, lens=70, ortho=None, focus=None, fstop=2.8):
    global STEEL, CUT, TIE, TAG
    sc = bpy.context.scene
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = loc; cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens; cam.data.clip_start = .01
    if ortho: cam.data.type = 'ORTHO'; cam.data.ortho_scale = ortho
    if focus: cam.data.dof.use_dof = True; cam.data.dof.focus_distance = focus; cam.data.dof.aperture_fstop = fstop
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, SCALE


def light(loc, target, size, power, color=(1, 1, 1), sy=None):
    l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y, l.energy, l.color = size, sy or size, power, color
    o = bpy.data.objects.new('l', l); bpy.context.scene.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()


for name in NAMES:
    t0 = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    STEEL = material('steel', [(.3, (.045, .052, .062)), (.52, (.105, .115, .13)), (.66, (.17, .175, .185)), (.76, (.20, .145, .105))], (.28, .58), .82, 1.6)
    CUT = material('cut', [(.35, (.36, .37, .385)), (.65, (.62, .63, .65))], (.22, .42), .95, 6)
    TIE = flat('tie', (.02, .022, .025), .5); TAG = printed(sys.argv[0])
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.72, .80, .90, 1); bg.inputs[1].default_value = .28
    if name.isdigit():  # single bar, cm; every size framed alike so they compare truly
        d = int(name) / 10; put(bar_mesh('bar', [(0, 0, -1), (0, 0, 21)], d), Matrix.Rotation(math.radians(28), 4, 'Z'))
        setup((0, -60, 10), (0, 0, 10), 330, 2000, ortho=20); light((-9, -9, 14), (0, 0, 10), 5, 1500, (1, .96, .9), 24); light((11, 3, 8), (0, 0, 10), 3, 1300, (.75, .87, 1), 24); light((2, -14, 24), (0, 0, 12), 8, 500)
    elif name == 'ends':
        d, L = 1.0, 70; me = [bar_mesh('b%d' % k, [(0, 0, 0), (0, L, 0)], d, 60, 9) for k in range(3)]
        for bx, bz in ((0, 0), (7.25, 0), (-7.25, 0), (3.62, 6.3), (-3.62, 6.3)):
            for q in range(-3, 4):
                for k in range(max(-3, -q - 3), min(3, -q + 3) + 1):
                    put(random.choice(me), Matrix.Translation((bx + (q + k / 2) * d * 1.035, random.uniform(-.55, .55), bz + k * .866 * d * 1.035)) @ Matrix.Rotation(random.uniform(0, 6.28), 4, 'Y'))
            for y in (5.5, 17, 32): wire([(bx + 3.72 * math.cos(g), y + random.uniform(-.1, .1), bz + 3.72 * math.sin(g)) for g in np.arange(6) * math.pi / 3], .09, TIE, True)
        setup((25, -29, 11.5), (4.6, 4.0, 3.0), 2400, 1500, 50, focus=36, fstop=1.4)
        light((26, -26, 24), (0, 0, 3), 18, 15000, (1, .95, .88)); light((-26, -4, 14), (0, 4, 2), 12, 6500, (.72, .85, 1)); light((30, 30, 26), (0, 26, 4), 26, 16000, (.9, .94, 1)); light((4, -36, 6), (0, 0, 3), 16, 7000)
    elif name == 'face':  # one cut end, seen straight on, for the loading screen
        put(bar_mesh('f', [(0, 0, 0), (0, 3, 0)], 2.0, 120, 30))
        setup((0, -40, 0), (0, 0, 0), 320, 320, 640, focus=40, fstop=22)
        light((-9, -14, 12), (0, 0, 0), 8, 5200, (1, .95, .88)); light((12, -10, -6), (0, 0, 0), 8, 1500, (.72, .85, 1))
    elif name == 'loop':
        for n in range(30):
            b, l = n % 6, n // 6; r = 1.9 + b * 1.12 + random.uniform(-.12, .12); z = l * 1.08 + random.uniform(-.1, .1); sag = random.uniform(.2, 1.3)
            th = np.linspace(-math.pi / 2, math.pi / 2, 40); p = [(-r * 1.0 + random.uniform(-.1, .1), 80, z)] + [(-r, y, z + .12 * math.sin(y * .3 + n)) for y in np.linspace(74, 1, 20)]
            p += [(r * math.sin(x), -r * 1.35 * math.cos(x), z - sag * math.cos(x)) for x in th] + [(r, y, z + .12 * math.sin(y * .33 + n * 2)) for y in np.linspace(1, 74, 20)] + [(r, 80, z)]
            put(bar_mesh('u%d' % n, p, .98, 56, 9))
        for y in (10, 27, 48):
            for x0, x1 in ((-8.15, -1.2), (1.2, 8.15)): wire([(x0, y, -.65), (x0, y, 5.0), (x1, y, 5.0), (x1, y, -.65)], .1, TIE, True)
        for x, y, z, rz in ((-2.6, -10.9, 1.9, .5), (4.2, -10.3, 2.5, .8), (8.3, -4.4, 1.8, 1.05)):
            bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.object; o.data.materials.append(TAG); o.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(1.35, 4, 'X') @ Matrix.Diagonal((2.0, 3.1, 1, 1))
        setup((33, -30, 22), (3.4, 5.6, 1.6), 2400, 1500, 45, focus=43, fstop=1.8)
        light((30, -26, 30), (0, 0, 2), 20, 21000, (1, .95, .88)); light((-28, 2, 16), (0, 4, 2), 14, 9000, (.72, .85, 1)); light((34, 34, 30), (0, 28, 2), 28, 22000, (.9, .94, 1)); light((0, -36, 8), (0, 0, 2), 16, 3600)
    elif name == 'cage':
        main = bar_mesh('m', [(0, 0, -4), (0, 0, 62)], 1.6, 72, 11)
        for x in (-6, 0, 6):
            for y in (-6, 0, 6):
                if x or y: put(main, Matrix.Translation((x, y, random.uniform(-1.5, 1.5))) @ Matrix.Rotation(random.uniform(0, 6), 4, 'Z'))
        for z in np.arange(1, 54, 6.4):
            s = 7.2; c = []
            for cx, cy, st in ((s, s, 0), (-s, s, 90), (-s, -s, 180), (s, -s, 270)):
                for g in np.radians(np.linspace(st, st + 90, 8)): c.append((cx - math.copysign(1.2, cx) + 1.2 * math.cos(g), cy - math.copysign(1.2, cy) + 1.2 * math.sin(g), z))
            c.append(c[0]); o = put(bar_mesh('s', c, .8, 40, 9)); o.location.z = random.uniform(-.15, .15)
            for x in (-6, 0, 6): wire([(x + 1.0 * math.cos(g), -6.9 + 1.0 * math.sin(g) * .8, z + .5 * math.sin(g * 2)) for g in np.linspace(0, 6.28, 14)], .07, TIE, True)
        setup((-30, -52, 34), (0, 0, 27), 1100, 1700, 50, focus=60, fstop=2); light((-34, -30, 50), (0, 0, 28), 26, 30000, (1, .95, .88), 60); light((40, 14, 30), (0, 0, 28), 16, 26000, (.72, .85, 1), 60); light((4, -60, 20), (0, 0, 26), 26, 8000)
    elif name == 'cross':  # four sizes lying level, one above the other
        for n, (z, d, start) in enumerate(((6.6, 1.2, -9), (2.9, 2.5, -13), (-1.5, 1.6, -10), (-5.0, 1.0, -14))):
            put(bar_mesh('c%d' % n, [(start, 0, 0), (70, 0, 0)], d, 84, 12), Matrix.Translation((0, 0, z)) @ Matrix.Rotation(n * 1.3 + .6, 4, 'X'))
        setup((4, -60, .8), (4, 0, .8), 2400, 1300, 62, focus=60, fstop=8)
        light((-20, -34, 26), (0, 0, 0), 20, 24000, (1, .95, .88)); light((16, -20, -22), (4, 0, 0), 16, 9000, (.72, .85, 1)); light((30, -40, 22), (20, 0, 0), 24, 18000)
    sc.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
    for x in pr.devices: x.use = x.type == 'OPTIX'
    c = sc.cycles; c.device = 'GPU'; c.samples = SAMPLES; c.use_denoising = True; c.max_bounces = 6
    sc.render.film_transparent = True; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.view_settings.view_transform = 'Khronos PBR Neutral'; sc.view_settings.exposure = .15
    sc.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True); print(f'DONE {name} {time.time() - t0:.0f}s')
