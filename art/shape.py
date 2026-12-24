"""The workshop: shapes for the toys, made with Blender (pip install bpy).

Everything is built the way the game sees it: y is up, a toy faces -z.
A shape is a Shape: corners, faces and one colour name per face. toy() bakes
the shade into the corners and save() packs a set of toys for js/toys.js.
"""
import base64, json, math, os, random, struct
import bpy, bmesh, numpy as np
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree

PI = math.pi
# name: (colour, roughness, metal, glow). The first three are filled in by the game: the player's own colour.
PALETTE = {
    'paint': ('#ffffff', .26, 0, 0), 'paint2': ('#ffffff', .34, 0, 0), 'paint3': ('#ffffff', .24, 0, 0),
    'snow': ('#f7fbff', .82, 0, .05), 'icing': ('#fffaf0', .42, 0, .03), 'white': ('#fdfdfd', .3, 0, 0), 'cream': ('#ffeccb', .5, 0, 0), 'fur': ('#fbf8f4', .96, 0, .04),
    'red': ('#dd2a2c', .28, 0, 0), 'darkred': ('#9c1c22', .42, 0, 0), 'cloth': ('#d3262b', .9, 0, 0), 'green': ('#2b9d57', .3, 0, 0), 'felt': ('#248a4c', .92, 0, 0), 'blue': ('#3a78d8', .3, 0, 0), 'knit': ('#3a69cf', .92, 0, 0), 'pink': ('#ff77b0', .28, 0, 0), 'purple': ('#8d54d6', .3, 0, 0), 'yellow': ('#ffc933', .32, 0, 0), 'orange': ('#ff8a24', .42, 0, 0), 'mint': ('#48d3bf', .3, 0, 0),
    'gold': ('#ffbe3d', .24, .85, .05), 'brass': ('#d99a35', .32, .8, .03), 'silver': ('#d6dde8', .26, .85, 0), 'steel': ('#7d8596', .38, .75, 0), 'iron': ('#3a3b47', .45, .55, 0),
    'black': ('#1d1d26', .3, 0, 0), 'rubber': ('#2a2933', .82, 0, 0), 'coal': ('#25242c', .6, 0, 0), 'hatblack': ('#2a2a36', .75, 0, 0),
    'needle': ('#1d7347', .85, 0, 0), 'needle2': ('#2a8f58', .85, 0, 0), 'needle3': ('#155a3a', .88, 0, 0), 'bark': ('#6a4128', .9, 0, 0), 'wood': ('#a8703f', .7, 0, 0), 'wood2': ('#7c4d2a', .75, 0, 0), 'antler': ('#c79a68', .7, 0, 0),
    'ginger': ('#bd743a', .78, 0, 0), 'ginger2': ('#a05d2b', .8, 0, 0), 'dough': ('#d1905a', .72, 0, 0), 'choc': ('#5d3119', .4, 0, 0), 'choc2': ('#41200f', .45, 0, 0), 'fudge': ('#7a4324', .5, 0, 0), 'skin': ('#f4c4a0', .6, 0, 0),
    'deer': ('#a4693a', .85, 0, 0), 'deer2': ('#d9ab7a', .88, 0, 0), 'hoof': ('#3c2a22', .6, 0, 0), 'brick': ('#b4523c', .85, 0, 0), 'brick2': ('#94402f', .85, 0, 0), 'stone': ('#a9adc4', .85, 0, 0), 'stone2': ('#8388a6', .85, 0, 0),
    'ice': ('#b9e6fb', .08, 0, .08), 'glass': ('#bfe6ff', .06, .1, .1), 'window': ('#ffc65c', .35, 0, .95), 'lamp': ('#fff0b8', .3, 0, 1.0), 'nose': ('#ff2a22', .18, 0, .55), 'bulbr': ('#ff4a3c', .15, 0, .5), 'bulbg': ('#3fe07c', .15, 0, .45), 'bulbb': ('#4fb0ff', .15, 0, .5), 'bulby': ('#ffd84a', .15, 0, .55), 'holly': ('#1f8a4b', .35, 0, 0), 'berry': ('#e0242b', .16, 0, .08), 'eye': ('#14141c', .08, 0, 0), 'dark': ('#120c14', .9, 0, 0),
    'velvet': ('#a3172a', .95, 0, 0), 'paper': ('#fff6e2', .7, 0, 0), 'goose': ('#fbfbff', .8, 0, .04), 'sky': ('#6cc4ff', .3, 0, 0),
    'eyelid': ('#d8a483', .7, 0, 0), 'feather': ('#7a4a2c', .88, 0, 0), 'feather2': ('#9d6538', .88, 0, 0), 'turkeyred': ('#cf5560', .7, 0, 0), 'yeti': ('#eef6ff', .95, 0, .03), 'yeti2': ('#c2d9f0', .95, 0, 0), 'yetiblue': ('#7ea6de', .7, 0, 0), 'yetinose': ('#3a4674', .4, 0, 0), 'roast': ('#b9682a', .35, 0, 0),
}
NAMES = list(PALETTE)
_rnd = random.Random(7)


class Shape:
    """Corners (n×3), faces (lists of corners) and a colour name for each face."""
    def __init__(s, v, f, c, sharp=35):
        s.v = np.array(v, float).reshape(-1, 3); s.f = [list(q) for q in f]; s.c = [c] * len(s.f) if isinstance(c, str) else list(c); s.sharp = sharp

    def copy(s): return Shape(s.v.copy(), s.f, s.c, s.sharp)

    def put(s, at=(0, 0, 0), rot=(0, 0, 0), size=1):
        """A copy, made bigger, turned (radians, x then y then z like the game does) and moved."""
        o = s.copy(); size = (size,) * 3 if np.isscalar(size) else size
        m = np.array(Euler(rot, 'XYZ').to_matrix()) if False else _euler(*rot)
        o.v = (o.v * np.array(size, float)) @ m.T + np.array(at, float)
        if np.prod(size) < 0: o.f = [q[::-1] for q in o.f]
        return o

    def mirror(s): return s.put(size=(-1, 1, 1))
    def both(s): return [s, s.mirror()]

    def bend(s, fn):
        """fn(x, y, z) -> (x, y, z) for every corner."""
        o = s.copy(); o.v = np.array([fn(*p) for p in o.v], float); return o

    def paint(s, fn):
        """fn(middle, direction, colour) -> colour for every face."""
        o = s.copy()
        for k, q in enumerate(o.f):
            p = o.v[q]; n = np.zeros(3)
            for i in range(len(q)): n += np.cross(p[i] - p[0], p[(i + 1) % len(q)] - p[0])
            o.c[k] = fn(p.mean(0), n / (np.linalg.norm(n) + 1e-9), o.c[k]) or o.c[k]
        return o

    def soft(s, angle): o = s.copy(); o.sharp = angle; return o

    # ---- by way of Blender ----
    def _mesh(s):
        me = bpy.data.meshes.new('m'); me.from_pydata([tuple(p) for p in s.v], [], s.f); a = me.attributes.new('ink', 'INT', 'FACE'); a.data.foreach_set('value', [NAMES.index(c) for c in s.c]); me.validate(); return me

    def through(s, *mods):
        """Runs Blender modifiers over the shape: ('BEVEL', {'width': .1, 'segments': 2}), ..."""
        o = bpy.data.objects.new('o', s._mesh()); bpy.context.scene.collection.objects.link(o)
        for kind, opts in mods:
            m = o.modifiers.new(kind, kind)
            for k, v in opts.items(): setattr(m, k, v)
        dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); out = _from(me, s.sharp, s.c[0]); bpy.data.objects.remove(o); return out

    def bevel(s, w, seg=2, angle=30): return s.through(('BEVEL', dict(width=w, segments=seg, limit_method='ANGLE', angle_limit=math.radians(angle), harden_normals=False)))
    def round(s, n=1): return s.through(('SUBSURF', dict(levels=n, render_levels=n)))
    def smooth(s, n=4, k=.5): return s.through(('SMOOTH', dict(iterations=n, factor=k)))
    def thin(s, tris):
        """Fewer triangles, same shape."""
        now = sum(len(q) - 2 for q in s.f); return s if now <= tris else s.through(('TRIANGULATE', {}), ('DECIMATE', dict(ratio=tris / now)))
    def cut(s, other, how='DIFFERENCE'):
        o = bpy.data.objects.new('c', other._mesh()); bpy.context.scene.collection.objects.link(o); out = s.through(('BOOLEAN', dict(object=o, operation=how, solver='EXACT'))); bpy.data.objects.remove(o); return out
    def fuse(s, voxel=.06, tris=800, colour=None):
        """Melts everything in the shape together into one skin."""
        o = s.through(('REMESH', dict(mode='VOXEL', voxel_size=voxel))); o = o.smooth(5).thin(tris); o.c = [colour or s.c[0]] * len(o.f); o.sharp = 180; return o


def _euler(x, y, z):  # three.js order XYZ
    a, b, c, d, e, f = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z)
    return np.array([[c * e, -c * f, d], [a * f + b * e * d, a * e - b * f * d, -b * c], [b * f - a * e * d, b * e + a * f * d, a * c]])


def _from(me, sharp, colour):
    v = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', v); f = [list(p.vertices) for p in me.polygons]; a = me.attributes.get('ink')
    if a and a.domain == 'FACE': ink = np.zeros(len(f), int); a.data.foreach_get('value', ink); c = [NAMES[max(0, min(len(NAMES) - 1, k))] for k in ink]
    else: c = [colour] * len(f)
    bpy.data.meshes.remove(me); return Shape(v, f, c, sharp)


def join(*parts, sharp=None):
    v, f, c, n = [], [], [], 0
    for p in flat(parts): v.append(p.v); f += [[i + n for i in q] for q in p.f]; c += p.c; n += len(p.v)
    return Shape(np.concatenate(v), f, c, sharp or 35)


def flat(parts):
    for p in parts:
        if isinstance(p, Shape): yield p
        elif p is not None: yield from flat(p)


# ---------- shapes to start from ----------
def box(w, h, d, colour, r=.06, seg=2):
    """A block with rounded edges, around the origin."""
    x, y, z = w / 2, h / 2, d / 2; s = Shape([(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)], [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (3, 7, 6, 2), (0, 4, 7, 3), (1, 2, 6, 5)], colour)
    return s.bevel(min(r, w * .49, h * .49, d * .49), seg) if r else s


def ball(r, colour, n=12, m=8, size=(1, 1, 1)):
    v = [(0, r, 0)]; f = []
    for j in range(1, m):
        a = PI * j / m
        for i in range(n): b = 2 * PI * i / n; v.append((r * math.sin(a) * math.sin(b), r * math.cos(a), r * math.sin(a) * math.cos(b)))
    v.append((0, -r, 0)); e = len(v) - 1
    for i in range(n):
        f.append((0, 1 + i, 1 + (i + 1) % n)); f.append((e, 1 + (m - 2) * n + (i + 1) % n, 1 + (m - 2) * n + i))
        for j in range(m - 2): a, b = 1 + j * n + i, 1 + j * n + (i + 1) % n; f.append((a, a + n, b + n, b))
    s = Shape(v, f, colour, 180); s.v = s.v * np.array(size, float); return s


def curve(pts, per=4, closed=False):
    """A smooth line through points (any number of dimensions)."""
    p = [np.array(q, float) for q in pts]; n = len(p); out = []
    for i in range(n if closed else n - 1):
        a, b, c, d = (p[(i + k) % n] if closed else p[min(max(i + k, 0), n - 1)] for k in (-1, 0, 1, 2))
        for k in range(per): t = k / per; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed: out.append(p[-1])
    return out


def lathe(profile, colour, n=16, sharp=35, arc=2 * PI, per=0, wave=None):
    """Turns a line of (radius, height), from the bottom up, around the y axis. colour: one name, or one for each step."""
    pr = [tuple(q) for q in (curve(profile, per) if per else profile)]; v, f, c, full = [], [], [], arc > 6.28; cols = n if full else n + 1; rings = []
    for k, (r, y) in enumerate(pr):
        if r < 1e-6: rings.append([len(v)] * cols); v.append((0, y, 0)); continue
        rings.append(list(range(len(v), len(v) + cols)))
        for i in range(cols): a = arc * i / n; q = r * (wave(a, k) if wave else 1); v.append((q * math.sin(a), y, q * math.cos(a)))
    for k in range(len(pr) - 1):
        ink = colour if isinstance(colour, str) else colour[min(len(colour) - 1, k // max(1, per))]
        for i in range(n):
            j = (i + 1) % cols; q = [rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]]; q = [x for t, x in enumerate(q) if x != q[t - 1]]
            if len(q) > 2: f.append(q); c.append(ink)
    return Shape(v, f, c, sharp)


def tube(path, r, colour, n=8, per=4, twist=0, caps=True, closed=False, flat_=1, sharp=60):
    """Follows a smooth line. r: a number, or one for each point. colour may be a list, one for each side: with twist (turns) that gives candy stripes."""
    rs = [r] * len(path) if np.isscalar(r) else list(r); pts = curve([tuple(p) + (q,) for p, q in zip(path, rs)], per, closed) if per else [np.array(tuple(p) + (q,), float) for p, q in zip(path, rs)]
    P = [q[:3] for q in pts]; R = [q[3] for q in pts]; L = len(P); T = []
    for k in range(L):
        d = (P[(k + 1) % L] - P[k - 1]) if closed else P[min(k + 1, L - 1)] - P[max(k - 1, 0)]; T.append(d / (np.linalg.norm(d) + 1e-9))
    u = np.cross(T[0], (0, 1, 0)); u = np.array((1., 0, 0)) if np.linalg.norm(u) < .05 else u / np.linalg.norm(u); v, f, c, length = [], [], [], 0
    total = sum(np.linalg.norm(P[k + 1] - P[k]) for k in range(L - 1)) or 1
    ink = colour if isinstance(colour, list) else [colour]
    for k in range(L):
        u = u - T[k] * np.dot(u, T[k]); u /= np.linalg.norm(u); w = np.cross(T[k], u)
        if k: length += np.linalg.norm(P[k] - P[k - 1])
        for i in range(n): a = 2 * PI * (i / n + twist * length / total); v.append(P[k] + (u * math.cos(a) + w * math.sin(a) * flat_) * R[k])
    for k in range(L if closed else L - 1):
        for i in range(n): a, b = k * n, ((k + 1) % L) * n; f.append((a + i, a + (i + 1) % n, b + (i + 1) % n, b + i)); c.append(ink[i % len(ink)])
    if caps and not closed:
        for k, s in ((0, -1), (L - 1, 1)):
            at = len(v); bulge = .55 if caps is True else caps
            for i in range(n): v.append(P[k] + (v[k * n + i] - P[k]) * .7 + T[k] * s * R[k] * bulge * .72)
            v.append(P[k] + T[k] * s * R[k] * bulge)
            for i in range(n):
                j = (i + 1) % n; q = [k * n + i, k * n + j, at + j, at + i]; f.append(q[::-1] if s < 0 else q); c.append(ink[i % len(ink)]); q = [at + i, at + j, at + n]; f.append(q[::-1] if s < 0 else q); c.append(ink[i % len(ink)])
    return Shape(v, f, c, sharp)


def loft(rings, colour, n=16, sharp=40, caps=True):
    """A body along z. rings: (z, middle x, middle y, half width, half height, squareness 2 (round) and up)."""
    v, f = [], []
    for z, x, y, w, h, e in rings:
        for i in range(n): a = 2 * PI * (i + .5) / n; c, s = math.cos(a), math.sin(a); v.append((x + w * math.copysign(abs(c) ** (2 / e), c), y + h * math.copysign(abs(s) ** (2 / e), s), z))
    for k in range(len(rings) - 1):
        for i in range(n): j = (i + 1) % n; f.append((k * n + i, (k + 1) * n + i, (k + 1) * n + j, k * n + j))
    if caps: f.append(list(range(n))); f.append(list(range((len(rings) - 1) * n, len(rings) * n))[::-1])
    return Shape(v, f, colour, sharp)


def plate(outline, thick, colour, r=.03, seg=2, holes=()):
    """A flat shape in the x-y plane with rounded edges, `thick` deep around z = 0."""
    bm = bmesh.new(); loops = [outline, *holes]; edges = []
    for lp in loops: vs = [bm.verts.new((x, y, -thick / 2)) for x, y in lp]; edges += [bm.edges.new((vs[i], vs[(i + 1) % len(vs)])) for i in range(len(vs))]
    if holes: bmesh.ops.triangle_fill(bm, edges=edges, use_beauty=True); faces = bm.faces[:]
    else: faces = [bm.faces.new(bm.verts[:])]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.normal_update()
    if sum(q.normal.z for q in bm.faces) > 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    got = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:]); bmesh.ops.translate(bm, vec=(0, 0, thick), verts=[g for g in got['geom'] if isinstance(g, bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bmesh.ops.dissolve_limit(bm, angle_limit=.01, verts=bm.verts[:], edges=bm.edges[:]) if holes else None
    me = bpy.data.meshes.new('p'); bm.to_mesh(me); bm.free(); s = _from(me, 35, colour); return s.bevel(r, seg) if r else s


def blob(balls, colour, tris=600, voxel=.07, sharp=180):
    """Balls (x, y, z, r[, stretch x, y, z]) melted into one soft shape."""
    return join(*[ball(b[3], colour, 14, 10, b[4:] or (1, 1, 1)).put(b[:3]) for b in balls]).fuse(voxel, tris, colour).soft(sharp)


def letters(text, size, deep, colour, r=.02, font=None):
    c = bpy.data.curves.new('t', 'FONT'); c.body = text; c.size = size; c.extrude = deep / 2; c.bevel_depth = r; c.bevel_resolution = 1; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.resolution_u = 3
    o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); return _from(me, 35, colour)


def star(points, r1, r2): return [((r1 if k % 2 == 0 else r2) * math.sin(PI * k / points), (r1 if k % 2 == 0 else r2) * math.cos(PI * k / points)) for k in range(points * 2)]
def ring(n, r, y=0, start=0): return [(r * math.sin(2 * PI * k / n + start), y, r * math.cos(2 * PI * k / n + start), 2 * PI * k / n + start) for k in range(n)]
def wobble(s, amount, scale=2.0, seed=0):
    """Pushes corners about a little, so that snow and dough do not look machined."""
    from mathutils import noise
    def f(x, y, z): d = noise.noise_vector(Vector((x * scale + seed, y * scale, z * scale))); return x + d.x * amount, y + d.y * amount, z + d.z * amount
    return s.bend(f)


# ---------- finishing ----------
_toys = {}


def _corners(s):
    """Splits the shape into triangles with a normal for every corner; flat faces stay flat next to round edges."""
    me = s._mesh(); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(s.sharp))
    o = bpy.data.objects.new('n', me); bpy.context.scene.collection.objects.link(o); m = o.modifiers.new('w', 'WEIGHTED_NORMAL'); m.keep_sharp = True; m.weight = 60
    dg = bpy.context.evaluated_depsgraph_get(); ev = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); ev.calc_loop_triangles()
    n = np.zeros(len(ev.loops) * 3); ev.corner_normals.foreach_get('vector', n); n = n.reshape(-1, 3); v = np.zeros(len(ev.vertices) * 3); ev.vertices.foreach_get('co', v); v = v.reshape(-1, 3); ink = np.zeros(len(ev.polygons), int); ev.attributes['ink'].data.foreach_get('value', ink)
    out = [(ev.loops[l].vertex_index, l, ink[t.polygon_index]) for t in ev.loop_triangles for l in t.loops]; vi = np.array([q[0] for q in out]); li = np.array([q[1] for q in out]); r = v[vi], n[li], np.array([q[2] for q in out]); bpy.data.objects.remove(o); bpy.data.meshes.remove(ev); return r


def slim(parts, keep, drop=0, least=40):
    """The same parts with fewer triangles, and without the ones smaller than `drop` of the whole."""
    parts = list(flat(parts)); lo, hi = np.min([p.v.min(0) for p in parts], 0), np.max([p.v.max(0) for p in parts], 0); size = max(hi - lo); out = []
    for p in parts:
        n = sum(len(q) - 2 for q in p.f); big = np.sort(np.ptp(p.v, 0))[1]
        if big >= drop * size: out.append(p if n <= least else p.thin(max(least, n * keep)))
    return out
def toy(name, *parts, floor=None, reach=1.6, deep=.62, rays=48, others=(), keep=1, far=0, drop=.09):
    """Finishes a toy: normals, and shade where light has trouble getting in. floor: height of the ground it stands on.
    others: shapes that throw shade on it but are toys of their own (a turret on a hull).
    keep: how much of its triangles to keep. far: the same for the simple version that shadows and distant toys use."""
    if far: toy(name + '~', slim(parts, far, drop, 10), floor=floor, reach=reach, deep=deep, rays=16, others=others)
    if keep < 1: parts = slim(parts, keep)
    P, N, I = [], [], []
    for s in flat(parts): p, n, i = _corners(s); P.append(p); N.append(n); I.append(i)
    P, N, I = np.concatenate(P), np.concatenate(N), np.concatenate(I)
    keep = np.linalg.norm(np.cross(P[1::3] - P[::3], P[2::3] - P[::3]), axis=1) > 1e-7; k3 = np.repeat(keep, 3); P, N, I = P[k3], N[k3], I[k3]
    tris = [(k, k + 1, k + 2) for k in range(0, len(P), 3)]; W = [tuple(p) for p in P]
    for s in flat(others): p, _, _ = _corners(s); at = len(W); W += [tuple(q) for q in p]; tris += [(at + k, at + k + 1, at + k + 2) for k in range(0, len(p), 3)]
    if floor is not None: at = len(W); W += [(-60, floor, -60), (-60, floor, 60), (60, floor, 60), (60, floor, -60)]; tris += [(at, at + 1, at + 2), (at, at + 2, at + 3)]
    tree = BVHTree.FromPolygons(W, tris, all_triangles=True); size = max(P.max(0) - P.min(0)); far = reach * size * .3
    dirs = []; g = PI * (3 - 5 ** .5)
    for k in range(rays): z = 1 - (k + .5) / rays; r = math.sqrt(1 - z * z); dirs.append((r * math.cos(g * k), r * math.sin(g * k), z))
    dirs = np.array(dirs); w = dirs[:, 2]; memo = {}; shade = np.zeros(len(P))
    for k in range(len(P)):
        key = tuple(np.round(P[k], 3)) + tuple(np.round(N[k], 1))
        if key not in memo:
            n = N[k]; t = np.cross(n, (0, 1, 0) if abs(n[1]) < .9 else (1, 0, 0)); t /= np.linalg.norm(t) + 1e-9; b = np.cross(n, t); D = dirs @ np.array([t, b, n]); o = Vector(P[k] + n * size * .004); dark = 0
            for d, c in zip(D, w):
                hit = tree.ray_cast(o, Vector(d), far)
                if hit[0] is not None: dark += c * (1 - hit[3] / far) ** .7
            memo[key] = 1 - deep * (dark / w.sum())
        shade[k] = memo[key]
    # Tops catch a little more light than bellies, as with paint done by hand.
    shade = np.clip(shade * (1 + .07 * N[:, 1]), .15, 1.1)
    _toys[name] = (P, N, I, shade); print(f'{name:14} {len(P) // 3:6} triangles  {np.round(P.min(0), 2)} {np.round(P.max(0), 2)}'); return name


def _bytes(a): a = np.asarray(a).astype('<u2'); return (a & 255).astype('u1').tobytes() + (a >> 8).astype('u1').tobytes()
def _zig(d): d = np.asarray(d, 'i8'); return ((d << 1) ^ (d >> 63)) & 65535


def _tidy(t, rows):
    """Triangles in the order one would walk over them, and corners in the order they are met: that packs far smaller."""
    at = {}; left = set(range(len(t))); out = []; pos = {}
    same = [pos.setdefault(r[:3], len(pos)) for r in rows]
    for k, q in enumerate(t):
        for c in q: at.setdefault(same[c], []).append(k)
    for first in range(len(t)):
        if first not in left: continue
        left.discard(first); walk = [first]
        while walk:
            k = walk.pop(); out.append(k); score = {}
            for c in t[k]:
                for j in at[same[c]]:
                    if j in left: score[j] = score.get(j, 0) + 1
            for j in sorted(score, key=lambda j: (score[j], -j)):
                if score[j] > 1: left.discard(j); walk.append(j)
    new, order, tri = {}, [], []
    for k in out:
        q = [int(c) for c in t[k]]; q = min((q, q[1:] + q[:1], q[2:] + q[:2]), key=lambda q: [new.get(c, 1 << 30) for c in q][::-1]) # start where the last one ended
        for c in q:
            if c not in new: new[c] = len(order); order.append(rows[c])
        tri.append([new[c] for c in q])
    return np.array(tri), order
def save(name, only=None, steps=4095, turns=3):
    """Writes js/toys/<name>.js with every toy made since the last save. More steps over the size of a toy, and finer turns, make it smoother and the file bigger."""
    head, blob_ = {}, b''
    for key, (P, N, I, sh) in _toys.items():
        lo, hi = P.min(0), P.max(0); s = max(hi - lo) / steps or 1; q = np.round((P - lo) / s).astype(int); n = np.round(N * 120 / turns).astype(int) * turns; a = np.round(np.clip(sh / 1.1, 0, 1) * 31.5).astype(int) * 2
        seen, idx, rows = {}, [], []
        for k in range(len(P)):
            r = (*q[k], *n[k], I[k], a[k]); j = seen.get(r)
            if j is None: j = seen[r] = len(rows); rows.append(r)
            idx.append(j)
        t = np.array(idx).reshape(-1, 3); t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; t, rows = _tidy(t, [tuple(int(x) for x in r) for r in rows]); R = np.array(rows); assert len(R) < 65536
        d = lambda c: _zig(np.diff(c, prepend=0)); body = b''.join(_bytes(d(R[:, c])) for c in range(3)) + b''.join((R[:, c] + 128).astype('u1').tobytes() for c in range(3, 6)) + R[:, 6].astype('u1').tobytes() + R[:, 7].astype('u1').tobytes() + _bytes(d(t.reshape(-1)))
        head[key] = [len(blob_), len(R), len(t) * 3, *[round(float(x), 4) for x in lo], float(f'{s:.8g}')]; blob_ += body
    here = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'js', 'toys'); os.makedirs(here, exist_ok=True); p = os.path.join(here, name + '.js')
    with open(p, 'w') as o: o.write(f'// Made by art/{name}.py. Do not edit: change that and run it again.\nimport {{ unpack }} from \'../toys.js\';\nunpack({json.dumps(head, separators=(",", ":"))},\n\'{base64.b64encode(blob_).decode()}\');\n')
    import gzip; print(f'{p}: {len(_toys)} toys, {sum(len(t[0]) for t in _toys.values()) // 3} triangles, {os.path.getsize(p) // 1024} kB, {len(gzip.compress(open(p, "rb").read())) // 1024} kB over the line'); _toys.clear()


def palette():
    """Writes the colours for the game."""
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'js', 'toys', 'palette.js'); os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w') as o: o.write('// Made by art/shape.py: [colour, roughness, metal, glow] of every material.\nexport const PALETTE = ' + json.dumps([[int(c[1:], 16), a, b, g] for c, a, b, g in PALETTE.values()], separators=(',', ':')) + ';\nexport const NAMES = ' + json.dumps(NAMES, separators=(',', ':')) + ';\n')
