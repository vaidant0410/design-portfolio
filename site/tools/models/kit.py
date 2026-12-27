"""Modelling kit for the intro's objects. Runs inside Blender in the background:
     blender -b -t 6 --python build.py -- zod ocs        (no names: everything)
Space is the site's own: x right, y up, z toward the viewer, the page at y = 0. Each model is a few named parts; its
soft shading (ambient occlusion) is baked into the vertices, and a page's models are packed into one small file."""
import bpy, bmesh, json, gzip, math, struct, random, os
import numpy as np
from mathutils import Vector as V, Matrix, Euler, noise, geometry
TAU, PI = math.tau, math.pi
KINDS = dict(plain=0, wood=1, brushed=2, cast=3, cloth=4, paper=5, stone=6, glaze=7, bark=8, leather=9, hammered=10, knurl=11, glass=12, felt=13)
R = random.Random(7)


# ---------- materials: a colour, how rough, how metallic, and which fine surface the site's shader draws on it ----------
def M(color, rough=.6, metal=0., kind='plain', glow=0.):
    key = f'{color}|{rough}|{metal}|{kind}|{glow}'
    m = bpy.data.materials.get(key)
    if not m:
        m = bpy.data.materials.new(key); m['c'] = [int(color[i:i + 2], 16) for i in (1, 3, 5)]; m['k'] = [rough, metal, KINDS[kind], glow]
    return m


brass = lambda r=.28: M('#c9974a', r, 1, 'cast'); dbrass = lambda: M('#8a6430', .42, 1, 'cast'); copper = lambda: M('#b8683f', .36, 1, 'hammered'); steel = lambda r=.3: M('#b9bdc4', r, 1, 'brushed'); pewter = lambda: M('#8f939a', .38, 1, 'cast'); black = lambda r=.45: M('#17171a', r, 0, 'plain'); iron = lambda: M('#3a3b40', .5, 1, 'cast')


# ---------- the model being made ----------
class S: name = ''; part = 'body'; objs = []; pivots = {}; meta = {}


def part(n, pivot=(0, 0, 0)): S.part = n; S.pivots.setdefault(n, pivot)


def put(me, mats, p=(0, 0, 0), r=(0, 0, 0), s=1, smooth=38, soft=False):
    o = bpy.data.objects.new('o', me); bpy.context.collection.objects.link(o)
    s = (s, s, s) if isinstance(s, (int, float)) else s
    o.matrix_world = Matrix.LocRotScale(V(p), Euler(r), V(s)); o['part'] = S.part; o['smooth'] = smooth; o['soft'] = soft
    if mats:
        for m in (mats if isinstance(mats, (list, tuple)) else [mats]): me.materials.append(m)
    S.objs.append(o); return o


def mod(o, kind, **k):
    m = o.modifiers.new(kind, kind)
    for a, b in k.items(): setattr(m, a, b)
    return o


def apply(o):
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me; return o


def bevel(o, w=.03, n=2, angle=35): return mod(o, 'BEVEL', width=w, segments=n, limit_method='ANGLE', angle_limit=math.radians(angle), harden_normals=False)


def frm(vs, fs, mi=None):
    me = bpy.data.meshes.new('m'); me.from_pydata([tuple(v) for v in vs], [], fs)
    if mi: me.polygons.foreach_set('material_index', mi)
    me.update(); return me


def recalc(me):
    b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free(); return me


# ---------- shapes ----------
def box(w, h, d, mat, p=(0, 0, 0), r=(0, 0, 0), b=.03, n=2, taper=1.):
    x, y, z = w / 2, h / 2, d / 2; t = taper
    vs = [(-x, -y, -z), (x, -y, -z), (x, -y, z), (-x, -y, z), (-x * t, y, -z * t), (x * t, y, -z * t), (x * t, y, z * t), (-x * t, y, z * t)]
    o = put(frm(vs, [(0, 1, 2, 3), (7, 6, 5, 4), (4, 5, 1, 0), (5, 6, 2, 1), (6, 7, 3, 2), (7, 4, 0, 3)]), mat, p, r)
    return bevel(o, min(b, w * .45, h * .45, d * .45), n) if b else o


def spline(pts, k=6, closed=False):
    """Catmull-Rom through points of any dimension."""
    P = [V(p) for p in pts]; n = len(P); out = []
    for i in range(n if closed else n - 1):
        a, b, c, d = (P[(i - 1) % n] if closed or i else P[0]), P[i], P[(i + 1) % n], (P[(i + 2) % n] if closed or i + 2 < n else P[-1])
        for j in range(k): t = j / k; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed: out.append(P[-1])
    return out


def lathe(prof, mat, p=(0, 0, 0), r=(0, 0, 0), s=1, n=40, sm=0, smooth=38, wob=None, mats=None):
    """prof: (radius, y) from the bottom up. sm: rounds the profile. mats(y) picks a material by height."""
    P = [tuple(q) for q in spline([(a, b) for a, b in prof], sm)] if sm else prof; vs, fs, mi, rows = [], [], [], []
    for a, y in P:
        if a < 1e-4: rows.append([len(vs)]); vs.append((0, y, 0)); continue
        rows.append(list(range(len(vs), len(vs) + n)))
        for i in range(n):
            t = i / n * TAU; q = a * (wob(t, y) if wob else 1); vs.append((math.sin(t) * q, y, math.cos(t) * q))
    for k, (a, b) in enumerate(zip(rows, rows[1:])):
        m = mats((P[k][1] + P[k + 1][1]) / 2, (P[k][0] + P[k + 1][0]) / 2) if mats else 0
        for i in range(n):
            j = (i + 1) % n
            if len(a) == 1 and len(b) == 1: continue
            fs.append((a[0], b[j], b[i])[::-1] if len(a) == 1 else (a[i], a[j], b[0]) if len(b) == 1 else (a[i], a[j], b[j], b[i])); mi.append(m)
    return put(recalc(frm(vs, fs, mi)), mat, p, r, s, smooth)


def cyl(a, h, mat, p=(0, 0, 0), r=(0, 0, 0), b=.02, n=32, a2=None):
    """A turned cylinder from y = 0 to h with broken edges."""
    c = a if a2 is None else a2; b = min(b, h * .4, a * .4, c * .4); return lathe([(0, 0), (a - b, 0), (a - b * .3, b * .3), (a, b), (c, h - b), (c - b * .3, h - b * .3), (c - b, h), (0, h)], mat, p, r, 1, n)


def ball(a, mat, p=(0, 0, 0), s=1, r=(0, 0, 0), n=24):
    b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=n, v_segments=max(6, int(n * .6)), radius=a); me = bpy.data.meshes.new('m'); b.to_mesh(me); b.free(); return put(me, mat, p, r, s, 180)


def torus(a, t, mat, p=(0, 0, 0), r=(0, 0, 0), n=48, m=12, s=1): return lathe_ring(a, t, mat, p, r, n, m, s)


def lathe_ring(a, t, mat, p, r, n, m, s):
    vs = [(math.cos(i / n * TAU) * (a + t * math.cos(j / m * TAU)), math.sin(i / n * TAU) * (a + t * math.cos(j / m * TAU)), t * math.sin(j / m * TAU)) for i in range(n) for j in range(m)]
    return put(recalc(frm(vs, [(i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + (j + 1) % m, i * m + (j + 1) % m) for i in range(n) for j in range(m)])), mat, p, r, s, 180)


def tube(pts, rad, mat, k=8, m=10, closed=False, flat=1., p=(0, 0, 0), r=(0, 0, 0), smooth=60, cap=True):
    """Sweeps a circle along a smooth line. rad: a number, or a list spread along it."""
    P = spline(pts, k, closed) if k else [V(q) for q in pts]; n = len(P); rs = [rad] * n if isinstance(rad, (int, float)) else [np.interp(i / (n - 1), np.linspace(0, 1, len(rad)), rad) for i in range(n)]
    T = [((P[(i + 1) % n] if closed or i < n - 1 else P[i]) - (P[i - 1] if closed or i else P[i])).normalized() for i in range(n)]; N = T[0].orthogonal().normalized(); vs = []
    for i in range(n):
        N = (N - T[i] * N.dot(T[i])).normalized(); B = T[i].cross(N)
        for j in range(m): a = j / m * TAU; vs.append(P[i] + (N * math.cos(a) * flat + B * math.sin(a)) * rs[i])
    fs = [(i * m + j, i * m + (j + 1) % m, ((i + 1) % n) * m + (j + 1) % m, ((i + 1) % n) * m + j) for i in range(n if closed else n - 1) for j in range(m)]
    if cap and not closed: fs += [tuple(range(m))[::-1], tuple(range((n - 1) * m, n * m))]
    return put(recalc(frm(vs, fs)), mat, p, r, 1, smooth)


def ext(outline, d, mat, p=(0, 0, 0), r=(0, 0, 0), b=.02, n=2, holes=(), s=1, side=None, smooth=38):
    """A flat shape in the xy plane, d thick, with a bevel. side: another material for its edge."""
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = max(1e-4, d / 2 - b); c.bevel_depth = b; c.bevel_resolution = n - 1; c.offset = -b
    for loop in (outline, *holes):
        q = c.splines.new('POLY'); q.points.add(len(loop) - 1); q.use_cyclic_u = True
        for i, a in enumerate(loop): q.points[i].co = (a[0], a[1], 0, 1)
    t = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(t); me = bpy.data.meshes.new_from_object(t); bpy.data.objects.remove(t)
    q = bmesh.new(); q.from_mesh(me); bmesh.ops.remove_doubles(q, verts=q.verts, dist=1e-5); bmesh.ops.recalc_face_normals(q, faces=q.faces); q.to_mesh(me); q.free(); me.materials.clear()
    o = put(me, [mat, side] if side else mat, p, r, s, smooth)
    if side:
        for f in me.polygons: f.material_index = 0 if abs(f.normal.z) > .9 else 1
    return o


def text(t, size, mat, p=(0, 0, 0), r=(0, 0, 0), d=.01, align='CENTER'):
    c = bpy.data.curves.new('f', 'FONT'); c.body = t; c.size = size; c.align_x = align; c.align_y = 'CENTER'; c.extrude = d / 2; c.resolution_u = 3
    o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o); bpy.data.objects.remove(o); me.materials.clear(); return put(me, mat, p, r)


circle = lambda a, x=0, y=0, n=32: [(x + math.cos(i / n * TAU) * a, y + math.sin(i / n * TAU) * a) for i in range(n)]


def rrect(w, h, a, n=6, x=0, y=0):
    out = []
    for cx, cy, t in ((1, -1, -PI / 2), (1, 1, 0), (-1, 1, PI / 2), (-1, -1, PI)):
        out += [(x + cx * (w / 2 - a) + a * math.cos(t + i / n * PI / 2), y + cy * (h / 2 - a) + a * math.sin(t + i / n * PI / 2)) for i in range(n + 1)]
    return out


def cut(o, *tools, op='DIFFERENCE'):
    for t in tools:
        apply(t); m = mod(o, 'BOOLEAN', operation=op, object=t, solver='EXACT').modifiers[-1]
        try: m.material_mode = 'TRANSFER'
        except Exception: pass
        apply(o); S.objs.remove(t); bpy.data.objects.remove(t)
    return o


def shape(o, fn):
    """Moves every vertex: fn(position, normal) -> position, in the object's own space."""
    apply(o); me = o.data; q = [(V(v.co), V(v.normal)) for v in me.vertices]
    for v, (c, n) in zip(me.vertices, q): v.co = fn(c, n)
    me.update(); return o


def bumps(o, amt, size, oct=3, seed=0): return shape(o, lambda c, n: c + n * noise.fractal(c / size + V((seed, 0, 0)), 1, 2, oct) * amt)


def fuse(objs, voxel, smooth=2, thin=1.):
    """Melts parts into one skin."""
    for o in objs: apply(o)
    a = objs[0]; bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = a; bpy.ops.object.join()
    for o in objs[1:]: S.objs.remove(o)
    mod(a, 'REMESH', mode='VOXEL', voxel_size=voxel); mod(a, 'SMOOTH', factor=.6, iterations=smooth)
    if thin < 1: mod(a, 'DECIMATE', ratio=thin)
    a['smooth'] = 180; return apply(a)


def tint(o, fn):
    """Paints an object vertex by vertex: fn(position) -> (r, g, b), 0..255."""
    apply(o); a = o.data.color_attributes.new('tint', 'FLOAT_COLOR', 'POINT')
    for v, d in zip(o.data.vertices, a.data): r, g, b = fn(v.co); d.color = (r / 255, g / 255, b / 255, 1)
    return o


def mixc(a, b, t): t = min(1, max(0, t)); p = lambda c: [int(c[i:i + 2], 16) for i in (1, 3, 5)]; return [x + (y - x) * t for x, y in zip(p(a), p(b))]


def around(n, a, fn, y=0, t0=0):
    for i in range(n): t = t0 + i / n * TAU; fn(math.sin(t) * a, y, math.cos(t) * a, t)


def fine(o, L):
    """Splits long edges, so the baked shading has somewhere to live."""
    apply(o); b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.triangulate(b, faces=b.faces)
    for _ in range(4):
        e = [e for e in b.edges if e.calc_length() > L]
        if not e: break
        bmesh.ops.subdivide_edges(b, edges=e, cuts=1); bmesh.ops.triangulate(b, faces=[f for f in b.faces if len(f.verts) > 3])
    b.to_mesh(o.data); b.free(); return o


# ---------- finishing: join the parts, bake the shading, read the mesh out ----------
def begin(name):
    bpy.ops.wm.read_factory_settings(use_empty=True); S.name = name; S.part = 'body'; S.objs = []; S.pivots = {'body': (0, 0, 0)}; S.meta = {}; R.seed(name)


def finish(dist=.9, ground=True):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 40; sc.cycles.device = 'CPU'; w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = dist; parts = {}
    for o in S.objs:
        apply(o); me = o.data; me.transform(o.matrix_world); flip = o.matrix_world.determinant() < 0; o.matrix_world = Matrix()
        if flip: me.flip_normals()
        me.shade_smooth()
        if o['smooth'] < 180: me.set_sharp_from_angle(angle=math.radians(o['smooth'])); mod(o, 'WEIGHTED_NORMAL', mode='FACE_AREA', weight=80, keep_sharp=True); o['wn'] = 1
        parts.setdefault(o['part'], []).append(o)
    whole = {}
    for n, os_ in parts.items():
        for o in os_:
            if o.get('wn'): apply(o)
        bpy.ops.object.select_all(action='DESELECT')
        for o in os_: o.select_set(True)
        bpy.context.view_layer.objects.active = os_[0]; len(os_) > 1 and bpy.ops.object.join(); whole[n] = os_[0]
    if ground: bpy.ops.mesh.primitive_plane_add(size=40, rotation=(-PI / 2, 0, 0)); bpy.context.object.data.materials.append(M('#ffffff'))
    for n, o in whole.items(): o.hide_render = n.startswith('glass')
    out = {}
    for n, o in whole.items():
        me = o.data; a = me.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = a
        if not n.startswith('glass'):
            bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        me.calc_loop_triangles(); nl = len(me.loops); lv = np.empty(nl, 'i4'); me.loops.foreach_get('vertex_index', lv); co = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
        no = np.empty(nl * 3, 'f4'); me.corner_normals.foreach_get('vector', no); no = no.reshape(-1, 3); ao = np.empty(len(me.vertices) * 4, 'f4'); a.data.foreach_get('color', ao); ao = ao.reshape(-1, 4)[:, 0] if not n.startswith('glass') else np.ones(len(me.vertices))
        nt = len(me.loop_triangles); tl = np.empty(nt * 3, 'i4'); me.loop_triangles.foreach_get('loops', tl); tm = np.empty(nt, 'i4'); me.loop_triangles.foreach_get('material_index', tm); tm = np.repeat(tm, 3); v = lv[tl]
        pv = np.array(S.pivots.get(n, (0, 0, 0))); P = co[v] - pv; lo = P.min(0); sz = np.maximum(P.max(0) - lo, 1e-5); mats = [(m['c'], m['k']) for m in me.materials]
        q = np.round((P - lo) / sz * 65535).astype('u2'); nn = np.round(np.clip(no[tl], -1, 1) * 127).astype('i1'); C = np.array([m[0] for m in mats], 'u1')[tm]; tn = me.color_attributes.get('tint')
        if tn: tc = np.empty(len(me.vertices) * 4, 'f4'); tn.data.foreach_get('color', tc); tc = tc.reshape(-1, 4)[v]; on = tc[:, 3] > .5; C = C.copy(); C[on] = np.round(np.clip(tc[on, :3], 0, 1) * 255).astype('u1')
        K = np.array([[int(m[1][0] * 255), int(m[1][2]) * 16 + int(round(m[1][1] * 15)), int(m[1][3] * 255)] for m in mats], 'u1')[tm]
        A = np.round(np.clip(ao[v], 0, 1) * 255).astype('u1')[:, None]; row = np.concatenate([q.view('u1').reshape(-1, 6), nn.view('u1'), C, A, K], 1); u, inv = np.unique(row, axis=0, return_inverse=True); inv = inv.reshape(-1)
        out[n] = dict(v=len(u), i=len(inv), lo=[round(float(x), 5) for x in lo], sz=[round(float(x), 5) for x in sz], at=[round(float(x), 5) for x in pv], rows=u, ix=inv)
    return dict(parts=out, meta=S.meta)


def pack(path, models):
    """[u32 header length][json][per part: positions u16x3, normals i8x3, colour u8x3, shade+material u8x4, indices], gzipped."""
    blob, head, at = [], {}, 0
    for name, m in models.items():
        ps = {}
        for n, q in m['parts'].items():
            u, wide = q.pop('rows'), q['v'] > 65535; ix = q.pop('ix').astype('u4' if wide else 'u2'); data = u[:, :6].tobytes() + u[:, 6:9].tobytes() + u[:, 9:12].tobytes() + u[:, 12:].tobytes() + ix.tobytes()
            data += b'\0' * (-len(data) % 4); q['o'] = at; at += len(data); blob.append(data); ps[n] = q
        head[name] = dict(parts=ps, **({'meta': m['meta']} if m['meta'] else {}))
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); raw = struct.pack('<I', len(h)) + h + b''.join(blob)
    os.makedirs(os.path.dirname(path), exist_ok=True); open(path, 'wb').write(gzip.compress(raw, 9, mtime=0)); return len(raw), os.path.getsize(path)
