"""The tanks, everything they fire, and the table the globe stands on. Run: python art/tanks.py"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shape import *
from common import pompom, fluff, holly, leaf, bow, carrot, tophat, stripes, gem_star, crown_band, icing, present, boughs, antler, HATS
S = lambda k: math.sin(k); C = lambda k: math.cos(k)


# ---------- the tank, facing -z ----------
def wheel(r, w):
    """A peppermint on a tyre, lying along x."""
    n = 12; mint = [lathe([(0, w * .5), (r * .62, w * .5), (r * .66, w * .42)], ['white'], n, 40).paint(lambda p, d, c: 'red' if int((math.atan2(p[0], p[2]) + PI) / (2 * PI) * n) % 4 < 2 else 'white')]
    return [q.put(rot=(0, 0, -PI / 2)) for q in [lathe([(r * .64, -w * .5), (r * .95, -w * .5), (r, -w * .38), (r, w * .38), (r * .95, w * .5), (r * .64, w * .52), (r * .62, w * .4)], 'rubber', n, 40), *mint, lathe([(r * .24, w * .48), (r * .2, w * .6), (0, w * .64)], 'gold', 8, 60)]]
def belt(x, w, front, back, y, r, cleats=18):
    """A track around its wheels."""
    pts = [(y - r, z) for z in np.linspace(front, back, 7)] + [(y + r * S(a), back + r * C(a)) for a in np.linspace(-PI / 2, PI / 2, 9)[1:-1]] + [(y + r, z) for z in np.linspace(back, front, 7)] + [(y - r * S(a), front - r * C(a)) for a in np.linspace(-PI / 2, PI / 2, 9)[1:-1]]
    v, f, n = [], [], len(pts)
    for u, (py, pz) in enumerate(pts):
        q, p = np.array(pts[u - 1]), np.array(pts[(u + 1) % n]); d = p - q; d /= np.linalg.norm(d) + 1e-9; m = (-d[1], d[0]); m = (m if (py - y) * m[0] + (pz - (front + back) / 2) * m[1] * .2 > 0 else (-m[0], -m[1]))
        for side, inn in ((-w / 2, 0), (w / 2, 0), (w / 2, .09), (-w / 2, .09)): v.append((x + side, py - m[0] * inn, pz - m[1] * inn))
    for u in range(n):
        a, b = u * 4, ((u + 1) % n) * 4
        for k in range(4): f.append((a + k, a + (k + 1) % 4, b + (k + 1) % 4, b + k))
    s = Shape(v, f, 'rubber', 40); mid = np.array([x, y, (front + back) / 2]); s = turned_out(s, mid); out = [s]
    P = [np.array((0, *p)) for p in pts] + [np.array((0, *pts[0]))]; L = np.cumsum([0] + [np.linalg.norm(P[i + 1] - P[i]) for i in range(n)])
    for k in range(cleats):
        t = L[-1] * (k + .5) / cleats; i = int(np.searchsorted(L, t)) - 1; u = (t - L[i]) / (L[i + 1] - L[i]); p = P[i] + (P[i + 1] - P[i]) * u; d = P[i + 1] - P[i]; a = math.atan2(d[1], d[2]); o = np.array((y, 0)); out.append(box(w + .05, .075, .16, 'iron', .02, 1).thin(28).put((x, p[1], p[2]), (-a, 0, 0)))
    return out
def turned_out(s, mid):
    """Makes every face look away from the middle line of a ring."""
    o = s.copy()
    for k, q in enumerate(o.f):
        p = o.v[q]; n = np.cross(p[1] - p[0], p[2] - p[0]); c = p.mean(0); out = c - mid; out[0] = 0 if abs(n[0]) < 1e-6 * np.linalg.norm(n) + 1e-9 else out[0]
        if k % 4 == 2: out = -out
        if np.dot(n, out) < 0: o.f[k] = q[::-1]
    return o
def lamp(r): return [q.put(rot=(-PI / 2, 0, 0)) for q in (lathe([(0, -r * 1.1), (r * .5, -r * 1.05), (r * .95, -r * .5), (r * 1.05, 0), (r * 1.12, r * .14), (r * .98, r * .2), (r * .92, r * .08)], 'gold', 12, 50), lathe([(r * .94, r * .06), (r * .6, r * .26), (0, r * .34)], 'lamp', 12, 180))]
def key(s=1):
    """A wind-up key, sticking out along +z."""
    wing = [(0, .16), (.35, .42), (.8, .42), (1, 0), (.8, -.42), (.35, -.42)]; edge = wing + [(-x, -y) for x, y in wing]; hole = [(.2, .2), (.28, 0), (.2, -.2), (-.16, -.2), (-.26, 0), (-.16, .2)]; k = s * .62
    return [tube([(0, 0, 0), (0, 0, .5 * s)], .07 * s, 'brass', 8, 1), plate([(x * k, y * k) for x, y in edge], .1 * s, 'gold', .03 * s, 2, [[(d * (x * k + s * .39), y * k) for x, y in hole] for d in (-1, 1)]).put((0, 0, .56 * s))]
def hull():
    out = [loft([(-1.66, 0, .70, .52, .1, 4), (-1.6, 0, .72, .7, .17, 4), (-1.38, 0, .77, .86, .25, 5), (-.9, 0, .83, .92, .31, 6), (.6, 0, .86, .93, .33, 7), (1.3, 0, .86, .9, .31, 6), (1.5, 0, .84, .8, .25, 5), (1.56, 0, .82, .66, .18, 4)][::-1], 'paint', 20, 50).paint(lambda p, n, c: 'paint2' if p[1] < .62 else c)]
    for s in (-1, 1):
        out += belt(s * 1.06, .5, -1.17, 1.17, .43, .4)
        for z, r in ((-1.17, .3), (-.42, .27), (.36, .27), (1.17, .3)): out += [q.put((s * 1.08, .43 if r == .3 else .37, z), size=(s, 1, 1)) for q in flat(wheel(r, .54))]
        # Mudguards that sweep down at both ends, with a golden line along the edge.
        path = [(s * 1.06, .6, -1.86), (s * 1.06, .82, -1.62), (s * 1.06, .935, -1.2), (s * 1.06, .95, 0), (s * 1.06, .935, 1.2), (s * 1.06, .84, 1.6), (s * 1.06, .66, 1.8)]
        out.append(loft([(z, x, y, .33, .045, 5) for x, y, z in curve(path, 2)][::-1], 'paint', 12, 50)); out.append(tube([(s * 1.385, y + .012, z) for x, y, z in path], .035, 'gold', 6, 2, sharp=180))
        out += [q.put((s * .98, 1.12, -1.3)) for q in flat(lamp(.17))]; out.append(tube([(s * .98, .92, -1.26), (s * .98, 1.04, -1.24)], .045, 'brass', 6, 1))
        out.append(tube([(s * .46, .78, 1.45), (s * .46, .8, 1.68), (s * .46, 1.02, 1.8), (s * .46, 1.3, 1.82)], [.085, .09, .09, .11], 'brass', 9, 2)); out.append(lathe([(.075, 0), (.12, .0), (.12, .05), (.075, .05)], 'dark', 9, 40).put((s * .46, 1.34, 1.82)))
        for z in (-1.0, -.35, .3, .95): out.append(ball(.045, 'gold', 6, 4).put((s * .9, .98, z)))
    # A wreath on the nose.
    out += [q.put((0, .8, -1.68), (-PI / 2 - .12, 0, 0)) for q in (fluff(.27, .105, 'needle2', 4, 18), *[ball(.05, 'berry', 6, 5).put((.27 * S(a), .09, .27 * C(a))) for a in (.6, 1.7, 2.8, 3.9, 5.2)])]
    out += [q.put((0, .55, -1.8), (-PI / 2, 0, 0), .5) for q in flat(bow(1, 'red'))]
    # The engine under its grille, and luggage.
    out += [box(1.15, .1, .5, 'iron', .03).put((0, 1.17, 1.08)), *[box(.09, .07, .46, 'silver', .02, 1).put((x, 1.22, 1.08)) for x in np.linspace(-.46, .46, 6)]]
    out += [q.put((0, .86, 1.52)) for q in flat(key(.62))]
    return out
def turret():
    dome = [(1.0, 0), (1.05, .06), (1.05, .16), (.98, .22), (.955, .26), (.95, .4), (.9, .62), (.78, .84), (.58, 1.0), (.42, 1.07), (0, 1.12)]
    out = [lathe(dome, ['paint2', 'gold', 'paint2', 'paint2', 'paint', 'paint', 'paint', 'paint', 'paint', 'paint'], 24, 40), lathe([(.5, 1.0), (.54, 1.06), (.5, 1.13), (.0, 1.15)], 'paint2', 18, 40)]
    out += [ball(.05, 'gold', 6, 4).put((1.02 * S(a), .3, 1.02 * C(a))) for a in np.linspace(0, 2 * PI, 14, endpoint=False) if C(a) > -.72]
    for s in (-1, 1): # eyes, with lids that are only a little sleepy
        out += [ball(.25, 'white', 14, 10, (1, 1.12, .8)).put((s * .31, .8, -.64)), ball(.145, 'eye', 12, 8, (1, 1.12, .55)).put((s * .285, .81, -.8)), ball(.048, 'white', 6, 5).put((s * .285 + .05, .88, -.87)), lathe([(.275, .1), (.262, .15), (.2, .235), (.1, .28), (0, .29)], 'paint2', 12, 180).put((s * .31, .8, -.63), (.25, 0, s * .16), (1, 1.08, .86))]
        out += [q.put((s * 1.0, .5, .12), (0, -s * .1, 0)) for q in (box(.12, .34, .5, 'paint2', .05), box(.05, .2, .34, 'gold', .02).put((s * .07, 0, 0)))]
    out += [lathe([(.34, 0), (.36, .06), (.33, .13), (.27, .16), (0, .17)], ['gold', 'paint', 'paint2', 'paint2'], 16, 45).put((0, .4, -.8), (-PI / 2, 0, 0))]
    return out
def barrel():
    return [stripes([(0, 0, -.6), (0, 0, -1.4), (0, 0, -2.3)], .2, 16, 7, 1.7), *[q.put(rot=(-PI / 2, 0, 0)) for q in (lathe([(.2, .9), (.27, .92), (.27, 1.04), (.2, 1.06)], 'gold', 16, 40), lathe([(.2, 2.18), (.27, 2.2), (.285, 2.3), (.3, 2.56), (.33, 2.62), (.3, 2.68), (.2, 2.66), (.185, 2.3)], 'gold', 18, 40), lathe([(.0, 2.42), (.195, 2.42)], 'dark', 14, 40))]]
def ghost():
    n = 28; hem = lambda a, k: 1 + (.0 if k < 6 else .05 * C(a * 7) * (k - 5))
    pr = [(0, 2.12), (.36, 2.06), (.68, 1.86), (.9, 1.5), (.97, 1.1), (1.0, .7), (1.05, .25), (1.13, -.15), (1.24, -.52), (1.14, -.5), (1.0, -.1), (.92, .5)]
    s = lathe(pr[::-1], 'paint', n, 180, wave=lambda a, k: hem(a, 11 - k)).bend(lambda x, y, z: (x, y - (.16 * C(math.atan2(x, z) * 7) if y < -.3 else 0), z + (.18 * max(0, .4 - y) ** 1.4)))
    out = [s, *[tube([(q * .82, 1.02, -.12), (q * 1.16, .92, -.34), (q * 1.34, 1.02, -.62)], [.24, .22, .15], 'paint', 10, 3, sharp=180) for q in (-1, 1)]]
    for q in (-1, 1): out += [ball(.17, 'eye', 12, 9, (1, 1.45, .5)).put((q * .32, 1.42, -.87), (.2, q * -.32, 0)), ball(.05, 'white', 6, 5).put((q * .32 + .05, 1.5, -.96)), ball(.13, 'pink', 9, 6, (1.2, .7, .3)).put((q * .55, 1.12, -.82), (0, q * -.6, 0))]
    out.append(ball(.17, 'eye', 12, 9, (1, 1.2, .4)).put((0, .95, -.97))); return out


# ---------- shots. Round ones about 1 from the middle; those that fly nose first point along +z ----------
def snowball(seed=0): return wobble(ball(1, 'snow', 16, 12), .13, 1.7, seed)
def cap(r=.28, h=.22): return [lathe([(r, 0), (r * 1.05, h * .15), (r, h * .3), (r * 1.05, h * .45), (r * .98, h), (0, h * 1.05)], 'gold', 12, 40), tube([(r * .34 * S(a), h * 1.5 + r * .34 * C(a), 0) for a in np.linspace(0, 2 * PI, 10, endpoint=False)], r * .1, 'gold', 5, 0, closed=True, sharp=180)]
def bauble(colour, band='white', deco='gold', n=20):
    s = ball(1, colour, n, 14).paint(lambda p, d, c: band if abs(p[1]) < .2 else c)
    return [s, *[ball(.1, deco, 7, 5, (1, 1, .5)).put((S(a), 0, C(a)), (0, a, 0)) for a in np.linspace(0, 2 * PI, 10, endpoint=False)], *[lathe([(1.0, 0), (1.03, .02), (1.0, .04)], deco, n, 40).put((0, y - .02, 0), size=(.98, 1, .98)) for y in (-.21, .21)], *[q.put((0, .96, 0)) for q in flat(cap())]]
def rock(colour, r=1, seed=0, sharp=12):
    rnd = random.Random(seed); bm = bmesh.new()
    for _ in range(26): z = rnd.uniform(-1, 1); a = rnd.uniform(0, 2 * PI); q = math.sqrt(1 - z * z); k = r * rnd.uniform(.86, 1.05); bm.verts.new((q * C(a) * k, z * k * .9, q * S(a) * k))
    bmesh.ops.convex_hull(bm, input=bm.verts[:]); me = bpy.data.meshes.new('r'); bm.to_mesh(me); bm.free(); from shape import _from; return _from(me, sharp, colour).bevel(.05, 1, 8).soft(20)
def rocket():
    out = [tube([(0, 0, -.9), (0, 0, .9)], .5, ['red'] * 4 + ['white'] * 4, 16, 8, twist=1.2, caps=.02), lathe([(.62, 0), (.6, .05), (.42, .5), (.2, .86), (0, 1.02)], 'blue', 16, 45).put((0, 0, .88), (PI / 2, 0, 0)), lathe([(.5, 0), (.56, .03), (.56, .13), (.5, .16)], 'gold', 16, 40).put((0, 0, .74), (PI / 2, 0, 0)), lathe([(.2, 0), (.34, -.24), (.26, -.24), (0, -.1)], 'iron', 12, 40).put((0, 0, -.9), (PI / 2, 0, 0))]
    out += [plate([(.44, -.95), (.98, -1.25), (.98, -.8), (.44, .0)], .08, 'yellow', .025, 1).put(rot=(PI / 2, 0, 0)).put(rot=(0, 0, a)) for a in (.3, .3 + 2.094, .3 + 4.189)]
    return [*out, tube([(-.5, -.1, .6), (-.52, -.1, -2.1)], .05, 'wood', 6, 1)]
def log():
    out = [*[lathe([(.67, 1.27), (.62, 1.3), (0, 1.31)], 'cream', 16, 30).put(rot=(a, 0, 0)) for a in (PI / 2, -PI / 2)]]
    for a in (PI / 2, -PI / 2): out += [lathe([(r + .05, 1.3), (r + .025, 1.325), (r, 1.3)], 'wood', 14, 180).put(rot=(a, 0, 0)) for r in (.14, .3, .46)]
    out += [lathe([(.66, -1.3), (.78, -1.26), (.8, -.6), (.77, 0), (.8, .6), (.78, 1.26), (.66, 1.3)], 'choc', 18, 180, wave=lambda a, k: 1 + .045 * S(a * 9 + k * .7)).put(rot=(PI / 2, 0, 0)), tube([(.55, .3, .4), (1.05, .6, .55)], [.22, .17], 'choc', 9, 2, caps=.1)]
    out += [wobble(lathe([(.79, -1.05), (.87, -.95), (.87, .95), (.79, 1.05)], 'icing', 12, 180, arc=PI * .85), .05, 2).put(rot=(PI / 2, 0, 0)).put(rot=(0, 0, PI * .42)).bend(lambda x, y, z: (x, y, z))]
    return [*out, *[q.put((0, .88, .2), (0, .6, 0), .9) for q in flat(holly())]]
def sprout():
    out = [ball(.78, 'green', 14, 10)]
    for k in range(9): a = k * 2.4; e = .5 + (k % 3) * .45; out.append(ball(.82, ['needle2', 'green', 'felt'][k % 3], 10, 7, (1, 1.08, .3)).put((0, .02, -.6)).put(rot=(-.3 + (k % 3) * .28, 0, 0)).put(rot=(0, a, 0)))
    return [*out, lathe([(.26, -1.05), (.3, -.95), (.24, -.6)], 'cream', 10, 40), lathe([(0, -1.05), (.26, -1.05)][::-1], 'cream', 10, 40)]
def rings_(): return [tube([(1.02 * S(a), 1.02 * C(a), 0) for a in np.linspace(0, 2 * PI, 26, endpoint=False)], .27, 'gold', 9, 0, closed=True, sharp=180), rock('glass', .36, 3).put((0, 1.42, 0)), lathe([(.2, 0), (.34, .16), (.3, .2)], 'gold', 8, 40).put((0, 1.18, 0))]
def flake(r=1.5):
    out = [lathe([(0, -.13), (.4, -.13), (.4, .13), (0, .13)], 'ice', 6, 20)]
    for k in range(6):
        arm = [box(.2, .22, r - .1, 'ice', .06, 1).put((0, 0, (r - .1) / 2 + .1)), ball(.16, 'ice', 6, 4).soft(20).put((0, 0, r + .05))]
        for z, l in ((.62, .5), (1.02, .36)): arm += [box(.14, .18, l, 'ice', .04, 1).put((s * l * .33, 0, z + l * .36), (0, s * .85, 0)) for s in (-1, 1)]
        out += [q.put(rot=(0, k * PI / 3, 0)) for q in arm]
    return out
def chestnut(): return [lathe([(0, -.7), (.55, -.68), (.9, -.42), (1.0, 0), (.84, .45), (.45, .8), (.12, 1.05), (0, 1.12)], ['cream', 'fudge', 'choc', 'choc', 'choc', 'choc', 'cream'], 16, 180, per=0)]
def gingerbrick():
    out = [box(2.3, 1.3, .62, 'ginger', .16, 3)]; wave = [(x, .5 + .07 * (1 if k % 2 else -1), 0) for k, x in enumerate(np.linspace(-.98, .98, 13))]; edge = wave + [(1.0, y, 0) for y in (.2, -.2)] + [(-x, -y, 0) for x, y, z in wave] + [(-1.0, y, 0) for y in (-.2, .2)]
    return [*out, *[tube([(x, y, s * .315) for x, y, z in edge], .055, 'icing', 6, 1, closed=True, sharp=180) for s in (-1, 1)], *[ball(.13, c, 9, 6, (1, 1, .6)).put((x, 0, s * .33)) for s in (-1, 1) for x, c in ((-.55, 'red'), (0, 'green'), (.55, 'yellow'))]]
def pudding(): return [ball(1, 'choc', 20, 13, (1, .93, 1)), icing(1.03, 7), *[ball(.08, 'choc2', 6, 4).put((.99 * S(a) * C(e), .92 * S(e), .99 * C(a) * C(e))) for a, e in [(.4, -.25), (1.5, -.5), (2.4, -.2), (3.3, -.45), (4.2, -.25), (5.2, -.5), (6, -.3)]], *[q.put((0, 1.03, 0), size=1.35) for q in flat(holly())]]
def drill():
    tip = lathe([(.62, -.7), (.66, -.5), (.5, .1), (.3, .8), (.1, 1.5), (0, 1.75)], 'ice', 12, 30).bend(lambda x, y, z: (x * C(y * 1.3) - z * S(y * 1.3), y, x * S(y * 1.3) + z * C(y * 1.3)))
    thread = tube([(r * S(a), y, r * C(a)) for a, y, r in [(t * 5.5 * PI, -.55 + t * 1.95, .68 * (1 - t) ** .9 + .06) for t in np.linspace(0, 1, 34)]], [.12 * (1 - t * .7) for t in np.linspace(0, 1, 34)], 'glass', 6, 0, sharp=60)
    return [q.put(rot=(PI / 2, 0, 0)) for q in (tip, thread, lathe([(0, -1.0), (.42, -1.0), (.5, -.94), (.74, -.78), (.76, -.6), (.6, -.5)], ['iron', 'iron', 'gold', 'gold', 'gold'], 16, 35))]
def robin(body='wood2', breast='cloth', wing='choc'):
    out = [blob([(0, 0, 0, .78, 1, .95, 1.12), (0, .5, .42, .56), (0, .1, -.65, .42, .8, .7, 1.2)], body, 520, .09).paint(lambda p, n, c: breast if p[2] > .1 and n[2] > .12 and p[1] < .68 else ('fur' if p[1] < -.42 else c)), lathe([(.13, 0), (.09, .16), (0, .34)], 'orange', 8, 50).put((0, .5, .93), (PI / 2, 0, 0)), tube([(0, .05, -.9), (0, .15, -1.55)], [.2, .3], wing, 8, 2, flat_=.25)]
    for s in (-1, 1): out += [ball(.09, 'eye', 9, 7).put((s * .27, .66, .85)), ball(.028, 'white', 5, 4).put((s * .27 + .03, .7, .925)), plate([(.0, .3), (.6, .42), (1.15, .2), (1.35, -.15), (.95, -.3), (.8, -.42), (.5, -.36), (.0, -.35)], .1, wing, .035, 1).put(rot=(PI / 2, 0, 0)).put((s * .6, .22, -.1), (.1, 0, s * .4), (s, 1, 1))]
    return out
def goose(small=False):
    out = [blob([(0, 0, 0, .7, .9, .85, 1.3), (0, .12, -.85, .4, .8, .6, 1.2), (0, .3, .75, .32), (0, .62, 1.0, .22), (0, .95, 1.12, .2), (0, 1.22, 1.22, .28, 1, 1, 1.15)], 'goose', 640, .08), lathe([(.15, 0), (.13, .2), (.0, .42)], 'orange', 8, 50).put((0, 1.18, 1.46), (PI / 2 + .12, 0, 0), (1, 1, .7)), *[ball(.06, 'eye', 8, 6).put((s * .2, 1.31, 1.36)) for s in (-1, 1)]]
    for s in (-1, 1): out += [plate([(.0, .42), (.7, .55), (1.5, .3), (1.85, -.05), (1.4, -.2), (1.25, -.38), (.9, -.36), (.7, -.52), (.0, -.5)], .1, 'goose', .035, 1).put(rot=(PI / 2, 0, 0)).put((s * .5, .25, 0), (0, 0, s * .32), (s, 1, 1)), tube([(s * .22, -.45, -.4), (s * .22, -.55, -.95)], [.06, .13], 'orange', 6, 1, flat_=.5)]
    return [*out, *[q.put((0, .55, .98), (.35, 0, 0), .62) for q in flat([fluff(.3, .1, 'cloth', 3, 14)])]]
def dove(): return [q.put(size=.92) for q in flat(robin('goose', 'goose', 'goose'))]
def egg(): return [lathe([(0, -1.0), (.5, -.86), (.82, -.4), (.86, .05), (.68, .62), (.36, 1.02), (0, 1.16)], 'cream', 16, 180, per=2), *[lathe([(r, y), (r + .04, y + .05), (r + .015, y + .1)], c, 16, 180) for r, y, c in ((.84, -.1, 'red'), (.77, .3, 'green'))]]
def train():
    """Toy engine, driving along +z."""
    out = [box(1.2, .22, 2.7, 'iron', .06).put((0, -.32, 0)), lathe([(0, -.75), (.5, -.75), (.56, -.7), (.56, .95), (.52, 1.02), (.3, 1.1), (0, 1.12)], 'red', 18, 40).put((0, .32, .28), (PI / 2, 0, 0)), *[lathe([(.56, 0), (.6, .02), (.6, .1), (.56, .12)], 'gold', 18, 40).put((0, .32, z), (PI / 2, 0, 0)) for z in (-.1, .45, 1.05)], lathe([(0, 0), (.34, 0), (.34, .05), (0, .08)], 'gold', 14, 40).put((0, .32, 1.38), (PI / 2, 0, 0))]
    out += [lathe([(.17, 0), (.17, .3), (.3, .52), (.34, .66), (.26, .7), (.2, .62)], ['iron', 'iron', 'red', 'gold', 'iron'], 14, 40).put((0, .82, .98)), lathe([(.2, 0), (.2, .12), (.13, .24), (0, .28)], 'gold', 12, 60).put((0, .84, .36)), *[q.put((0, .62, 1.42), (0, PI, 0)) for q in flat(lamp(.16))]]
    out += [box(1.24, .95, .1, 'green', .03).put((0, .22, -.42)), box(1.24, .95, .1, 'green', .03).put((0, .22, -1.25)), *[box(.1, .62, .85, 'green', .03).put((s * .57, .06, -.83)) for s in (-1, 1)], *[box(.1, .5, .1, 'green', .02, 1).put((s * .57, .9, z)) for s in (-1, 1) for z in (-.42, -1.25)], loft([(-1.45, 0, 1.16, .72, .1, 3), (-1.4, 0, 1.2, .8, .13, 3), (-.26, 0, 1.2, .8, .13, 3), (-.2, 0, 1.16, .72, .1, 3)][::-1], 'gold', 16, 40)]
    for s in (-1, 1):
        for z, r in ((-.82, .42), (.12, .34), (.86, .34)): out += [q.put((s * .68, -.42 + (r - .34), z), size=(s, 1, 1)) for q in (lathe([(0, -.06), (r, -.06), (r * 1.02, 0), (r, .06), (r * .8, .06), (r * .76, .02)], 'iron', 16, 40).put(rot=(0, 0, -PI / 2)), lathe([(r * .78, .02), (r * .3, .03), (r * .26, .1), (0, .12)], ['red', 'gold', 'gold'], 16, 40).put(rot=(0, 0, -PI / 2)))]
        out.append(tube([(s * .82, -.44, -.8), (s * .82, -.42, .86)], .05, 'silver', 6, 1))
    return [*out, *[box(.1, .08, .62, 'gold', .02, 1).put((x, -.52, 1.56), (.5, x * -.9, 0)) for x in (-.42, -.21, 0, .21, .42)], box(1.1, .12, .1, 'gold', .03).put((0, -.36, 1.36))]
def reindeer():
    """Galloping along +z."""
    body = blob([(0, .2, .55, .5, 1, 1, 1.1), (0, .2, -.1, .47, 1, 1, 1.3), (0, .22, -.62, .5), (0, .62, .92, .32), (0, .95, 1.12, .28), (0, 1.32, 1.32, .32, 1, 1, 1.1), (0, 1.2, 1.68, .23, 1, .95, 1.3)], 'deer', 900, .075).paint(lambda p, n, c: 'deer2' if (p[1] < .0 and n[1] < -.35) or (p[2] > .85 and p[1] < 1.0 and n[2] > .45) or (p[2] > 1.6 and p[1] < 1.22) else c)
    out = [body, ball(.17, 'nose', 12, 9).put((0, 1.27, 1.98)), ball(.2, 'fur', 9, 6, (1, 1.1, 1)).put((0, .52, -1.08)), fluff(.33, .1, 'cloth', 2, 16).put((0, .82, 1.02), (.75, 0, 0)), ball(.11, 'gold', 9, 7).put((0, .58, 1.34))]
    for s in (-1, 1):
        out += [ball(.075, 'eye', 9, 7).put((s * .25, 1.44, 1.52)), ball(.025, 'white', 5, 4).put((s * .28, 1.47, 1.58)), ball(.16, 'deer', 8, 6, (1.5, .5, .8)).put((s * .4, 1.5, 1.14), (0, s * -.3, s * .3))]
        out += [q.put((s * .0, 1.42, 1.18), (.35, 0, 0), .82) for q in flat(antler(s))]
        for z, knee, foot in ((.62, .5, .95), (-.6, -.4, -1.0)): out += [tube([(s * .27, .0, z), (s * .29, -.42, z + knee * .7), (s * .29, -.78, z + foot)], [.2, .125, .095], 'deer', 8, 3, sharp=180), lathe([(.09, 0), (.13, .04), (.11, .2)], 'hoof', 8, 50).put((s * .29, -.94, z + foot * 1.08), (-knee * .8, 0, 0)), ]
    return out
def lord():
    """A nutcracker with a spring in his step."""
    out = [lathe([(0, -.42), (.42, -.4), (.46, -.1), (.42, .28), (.24, .34)], 'purple', 14, 50), lathe([(.45, -.2), (.49, -.18), (.49, -.06), (.45, -.04)], 'gold', 14, 40), ball(.34, 'skin', 14, 10).put((0, .62, 0)), lathe([(.33, 0), (.36, .02), (.34, .62), (.38, .68), (0, .7)], 'hatblack', 14, 45).put((0, .74, 0)), lathe([(.35, 0), (.375, .02), (.37, .12), (.34, .14)], 'gold', 14, 40).put((0, .76, 0)), wobble(ball(.2, 'fur', 9, 7, (1.2, 1, .7)), .03, 6).put((0, .38, .27)), tube([(0, 1.1, .34), (0, 1.55, .34)], [.09, .05], 'red', 7, 1)]
    for s in (-1, 1): out += [ball(.05, 'eye', 7, 5).put((s * .12, .66, .31)), tube([(s * .42, .2, 0), (s * .8, .42, .12), (s * .72, .85, .2)], [.14, .12, .1], 'purple', 8, 2), ball(.13, 'white', 8, 6).put((s * .71, .92, .2)), ball(.16, 'gold', 9, 5, (1, .6, 1)).put((s * .42, .3, 0)), tube([(s * .2, -.4, 0), (s * .26, -.75, s * .28), (s * .24, -1.05, s * .1)], [.17, .14, .13], 'white', 8, 2), box(.24, .2, .42, 'hatblack', .07).put((s * .24, -1.12, s * .1 + .08)), ball(.045, 'gold', 6, 4).put((s * .12, .06, .43)), ball(.045, 'gold', 6, 4).put((s * .12, -.12, .45))]
    return out
def bottle(): return [lathe([(0, -1), (.52, -1), (.6, -.92), (.6, .1), (.5, .4), (.24, .66), (.22, 1.0), (.27, 1.02), (.27, 1.14), (.2, 1.16)], 'choc', 16, 45), lathe([(.605, -.65), (.625, -.63), (.625, .02), (.605, .04)], 'paper', 16, 40), lathe([(.63, -.42), (.64, -.4), (.64, -.2), (.63, -.18)], 'red', 16, 40), lathe([(.3, 1.05), (.36, 1.2), (.26, 1.5), (.12, 1.85), (0, 2.1)], ['bulby', 'orange', 'bulby', 'lamp'], 10, 180, wave=lambda a, k: 1 + .16 * S(a * 3 + k))]
def mistletoe(): return [tube([(0, 1.1, 0), (0, .3, 0)], .09, 'green', 7, 1), *[q.put((0, .75, .05), (-PI / 2 + .3, 0, 0), 1.2) for q in flat(bow(1, 'red'))], *[ball(.42, ['green', 'needle2', 'holly'][k % 3], 9, 6, (.62, 1.5, .2)).put((0, -.6, 0)).put(rot=(.35 + (k % 2) * .4, 0, 0)).put((0, .32, 0), (0, k * 1.05, 0)) for k in range(6)], *[ball(.17, 'white', 9, 7).put((.24 * S(k * 2.1), .06 - (k % 2) * .16, .24 * C(k * 2.1))) for k in range(4)]]
def frost(): return [rock('ice', .62, 5), *[lathe([(.0, 0), (.22, .1), (.26, .6), (0, 1.25)], 'ice', 5, 15).put(rot=(math.acos(1 - 2 * (k + .5) / 11), 0, 0)).put(rot=(0, k * 2.4, 0)) for k in range(11)]]
def sack(): return [blob([(0, -.3, 0, .82, 1, .85, 1), (.18, .2, 0, .55), (-.2, .25, .1, .5), (0, .62, 0, .3)], 'cloth', 460, .1), lathe([(.24, 0), (.27, .05), (.5, .38), (.42, .36), (.1, .2)], 'cloth', 12, 60, wave=lambda a, k: 1 + .12 * S(a * 5)).put((0, .78, 0)), fluff(.27, .085, 'gold', 1, 14).put((0, .8, 0)), *[q.put((0, .8, .26), (-PI / 2, 0, 0), .7) for q in flat(bow(1, 'gold'))], gem_star(.34, .15, .14).put((0, -.15, .84), (-.2, 0, 0))]
def shovel(): return [tube([(0, 0, -1.7), (0, 0, .3)], .1, 'wood', 8, 1), tube([(-.3, 0, -1.75), (.3, 0, -1.75)], .1, 'red', 8, 1), plate([(-.62, .2), (.62, .2), (.66, 1.0), (.4, 1.36), (0, 1.5), (-.4, 1.36), (-.66, 1.0)], .1, 'silver', .035, 2).put(rot=(PI / 2, 0, 0)).bend(lambda x, y, z: (x, y + abs(x) ** 2 * .45, z)), lathe([(.13, 0), (.16, .02), (.13, .4)], 'steel', 8, 40).put((0, 0, .05), (PI / 2, 0, 0))]
def cracker():
    """A Christmas cracker, along z."""
    crimp = lambda a, k: 1 + .07 * C(a * 9); body = lathe([(.3, -1.0), (.5, -.86), (.56, -.8), (.56, .8), (.5, .86), (.3, 1.0)], ['green', 'gold', 'red', 'gold', 'green'], 18, 50); out = [body]
    for s in (-1, 1): out += [lathe([(.3, 1.0), (.2, 1.08), (.34, 1.3), (.62, 1.66), (.56, 1.66), (.12, 1.2)], ['red', 'red', 'red', 'gold', 'red'], 18, 50, wave=crimp).put(size=(1, s, 1)), lathe([(.2, 0), (.27, .03), (.27, .1), (.2, .13)], 'gold', 12, 40).put((0, s * 1.09 - .065, 0))]
    out += [lathe([(.56, -.2), (.6, -.18), (.6, .18), (.56, .2)], 'white', 18, 40), *[q.put((0, 0, .62), (PI / 2, 0, 0), 1.2) for q in flat(holly())]]
    return [q.put(rot=(PI / 2, 0, 0)) for q in out]
def lights():
    rnd = random.Random(4); path = [(.72 * S(k * 2.6) * C(k * 1.3 + .4), .72 * C(k * 2.6), .72 * S(k * 2.6) * S(k * 1.3 + .4)) for k in range(16)]; out = [tube(path, .065, 'felt', 6, 4, sharp=180)]
    for k, p in enumerate(curve(path, 1)): d = np.array(p) / (np.linalg.norm(p) + 1e-6); a = math.acos(max(-1, min(1, d[1]))); b = math.atan2(d[0], d[2]); out += [q.put(rot=(a, 0, 0)).put(tuple(p), (0, b, 0)) for q in (lathe([(.1, 0), (.1, .14), (0, .15)], 'gold', 7, 40), lathe([(.09, .12), (.17, .26), (.13, .42), (0, .54)], ['bulbr', 'bulby', 'bulbg', 'bulbb'][k % 4], 8, 180))]
    return out
def bell():
    """Mouth first, along +z."""
    return [q.put(rot=(-PI / 2, 0, 0)) for q in (lathe([(1.02, -.95), (1.18, -.96), (1.2, -.84), (1.0, -.6), (.8, -.1), (.7, .4), (.5, .78), (.2, .92), (0, .95)], 'gold', 24, 50), lathe([(1.02, -.95), (.7, -.2), (.5, .5), (0, .7)][::-1], 'brass', 18, 180), lathe([(1.02, -.6), (1.05, -.57), (1.0, -.5)], 'red', 24, 40), lathe([(.82, .0), (.85, .03), (.8, .1)], 'red', 24, 40), ball(.24, 'iron', 10, 8).put((0, -.98, 0)), tube([(.0, -.8, 0), (0, 0, 0)], .07, 'iron', 6, 1), tube([(.2 * S(a), 1.08 + .2 * C(a), 0) for a in np.linspace(0, 2 * PI, 10, endpoint=False)], .07, 'gold', 6, 0, closed=True, sharp=180), *[p.put((0, .95, .1)) for p in flat(bow(1.1, 'red'))])]
def walnut(): return [wobble(ball(.95, 'wood', 14, 10, (1, .92, 1.1)), .16, 2.6, 6), tube([(1.0 * S(a), 0, 1.1 * C(a)) for a in np.linspace(0, 2 * PI, 18, endpoint=False)], .09, 'wood2', 5, 0, closed=True, sharp=180)]
def cake():
    out = [lathe([(0, -.55), (1.05, -.55), (1.1, -.48), (1.08, .3), (1.0, .36), (0, .36)], 'fudge', 22, 45), lathe([(1.07, .06), (1.14, .12), (1.14, .42), (1.04, .54), (.6, .58), (0, .58)], 'icing', 28, 180, wave=lambda a, k: 1).bend(lambda x, y, z: (x, y - (.2 * max(0, S(math.atan2(x, z) * 7)) + .06 * S(math.atan2(x, z) * 3) if y < .15 else 0), z)), lathe([(1.12, -.6), (1.35, -.58), (1.38, -.52), (1.1, -.52)], 'gold', 24, 40)]
    out += [ball(.13, ['red', 'holly', 'orange', 'yellow'][k % 4], 8, 6).put((1.08 * S(k * .7), -.32 + (k % 3) * .14, 1.08 * C(k * .7))) for k in range(9)]
    for k in range(6): a = k * PI / 3; out += [pompom(.16, 'icing', k).put((.78 * S(a), .64, .78 * C(a))), ball(.1, 'berry', 8, 6).put((.78 * S(a), .82, .78 * C(a)))]
    for x, z in ((0, 0), (.32, .16), (-.3, .2)): out += [stripes([(x, .55, z), (x, 1.12, z)], .065, 8, 3, 1.2, caps=.1), lathe([(0, 0), (.075, .07), (.06, .17), (0, .32)], 'bulby', 7, 180).put((x, 1.15, z))]
    return [*out, *[q.put((0, .6, -.36), (0, 1.0, 0), 1.0) for q in flat(holly())]]
def clementine(): return [wobble(ball(1, 'orange', 18, 12, (1, .9, 1)), .035, 5, 1), lathe([(.14, 0), (.12, .06), (0, .08)], 'green', 6, 40).put((0, .86, 0)), leaf(.7, 'green').put((0, .9, 0), (0, .5, .25), (1, 1, .8)), leaf(.55, 'green').put((0, .9, 0), (0, 2.6, .2), (1, 1, .8))]
def scroll(): return [*[lathe([(0, 0), (.27, 0), (.27, 2.0), (0, 2.0)], 'paper', 14, 40).put((s * .62, -1.0, 0)) for s in (-1, 1)], plate([(-.62, -.95), (.62, -.95), (.62, .95), (-.62, .95)], .05, 'paper', .01, 1).put((0, 0, .24)), *[box(.8 - (k % 2) * .25, .06, .03, 'coal', .01, 1).put((-.05, .6 - k * .28, .275)) for k in range(5)], *[lathe([(0, 0), (.13, .03), (.13, .16), (.06, .2), (.1, .3), (0, .34)], 'gold', 10, 40).put((s * .62, y, 0), (0 if y > 0 else PI, 0, 0)) for s in (-1, 1) for y in (1.0, -1.0)], ball(.16, 'red', 10, 5, (1, 1, .4)).put((.35, -.68, .29))]
def chimneypot(): return [*[box(.52, .36, .3, 'brick' if (k + j) % 2 else 'brick2', .04, 1).put((0, -.75 + j * .4, .62)).put(rot=(0, (k + (j % 2) * .5) * PI / 4, 0)) for j in range(4) for k in range(8)], lathe([(.62, -.9), (.62, .7), (.0, .72)], 'dark', 12, 40), wobble(tube([(.72 * S(a), .72, .72 * C(a)) for a in np.linspace(0, 2 * PI, 14, endpoint=False)], .17, 'snow', 8, 0, closed=True, sharp=180), .06, 3)]
def swirl(): return [ball(.42, 'ice', 12, 9), *[tube([(r * C(a + k * 2.094), .32 * S(a * 1.5), r * S(a + k * 2.094)) for a, r in [(t * 4.4, .36 + t * .82) for t in np.linspace(0, 1, 12)]], [.2, .25, .27, .27, .26, .24, .22, .2, .17, .13, .09, .04], ['sky', 'white', 'ice'][k], 7, 2, sharp=180) for k in range(3)]]
def hanky(): return [wobble(ball(.8, 'fur', 14, 10), .3, 2.2, 9), *[ball(.2, 'mint', 8, 6).put(p) for p in ((.5, .5, .3), (-.6, .1, .4), (.1, -.6, .5), (-.2, .6, -.4))], *[plate([(0, 0), (.7, .28), (.95, -.1), (.3, -.35)], .05, 'fur', .015, 1).put((.4 * S(k * 1.6), .3 * C(k * 2.1), .3), (k, k * 1.6, k * .7)) for k in range(5)]]
def flare(): return [stripes([(0, 0, -1.1), (0, 0, .8)], .34, 12, 6, 1.6, caps=.15), lathe([(.3, 0), (.42, .2), (.3, .6), (0, .95)], ['bulbr', 'nose', 'lamp'], 10, 180).put((0, 0, .8), (PI / 2, 0, 0))]
def northstar():
    out = []
    for k in range(4): out += [Shape([(0, 0, 0), (.24, .24, .0), (0, 1.75 if k % 2 == 0 else 1.75, 0), (-.24, .24, 0), (0, .24, .3), (0, .24, -.3)], [(4, 1, 2), (4, 2, 3), (5, 2, 1), (5, 3, 2)], 'lamp', 10).put(rot=(0, 0, k * PI / 2)), Shape([(0, 0, 0), (.16, .2, .0), (0, .95, 0), (-.16, .2, 0), (0, .2, .2), (0, .2, -.2)], [(4, 1, 2), (4, 2, 3), (5, 2, 1), (5, 3, 2)], 'bulby', 10).put(rot=(0, 0, PI / 4 + k * PI / 2))]
    return [*out, ball(.36, 'lamp', 10, 7, (1, 1, .9))]
def flame_():
    out = []
    for k, (r, h, x, z, c) in enumerate(((.62, 2.1, 0, 0, 'orange'), (.4, 1.35, .55, .2, 'nose'), (.42, 1.5, -.5, .28, 'nose'), (.36, 1.2, .05, -.55, 'orange'))): out += [lathe([(0, -.3), (r * .8, -.12), (r, .12 * h), (r * .72, .42 * h), (r * .3, .75 * h), (0, h)], ['bulbr', c, c, 'bulby', 'bulby'], 9, 180, wave=lambda a, j: 1 + .14 * S(a * 3 + j + k)).put((x, 0, z), (z * .4, 0, -x * .35))]
    return out
SHOTS = {
    'flame': flame_,
    'snowball': lambda: snowball(), 'boulder': lambda: snowball(4), 'mound': lambda: [snowball(2), *[snowball(k).put((.7 * S(k * 2.2), .5 * C(k * 1.7), .7 * C(k * 2.2)), size=.42) for k in range(5)]],
    'bauble': lambda: bauble('red'), 'ornament': lambda: bauble('purple', 'mint', 'silver'), 'canes': lambda: [q.put((-.25, -1.1, 0), size=.55) for q in [stripes([(0, 0, 0), (0, 2.2, 0), (.1, 3.0, 0), (.6, 3.4, 0), (1.1, 3.0, 0), (1.15, 2.5, 0)], .34, 12, 3, 2.4)]],
    'buckshot': lambda: gem_star(1.25, .55, .7, 'bulby'), 'rocket': rocket, 'log': log, 'sprout': sprout, 'coal': lambda: rock('coal', 1.08, 1), 'lump': lambda: rock('coal', 1.08, 2), 'rings': rings_, 'flake': flake,
    'lolly': lambda: [lathe([(0, -.24), (.6, -.24), (1.1, -.12), (1.2, 0), (1.1, .12), (.6, .24), (0, .24)], 'pink', 24, 180, per=0).bend(lambda x, y, z: (x * C(math.hypot(x, z) * 1.5) - z * S(math.hypot(x, z) * 1.5), y, x * S(math.hypot(x, z) * 1.5) + z * C(math.hypot(x, z) * 1.5))).paint(lambda p, n, c: ['pink', 'white', 'pink', 'white', 'yellow', 'white'][int(((math.atan2(p[0], p[2]) + math.hypot(p[0], p[2]) * 1.5) / (2 * PI) * 12) % 12) % 6]), tube([(0, 0, 1.1), (0, 0, 2.5)], .11, 'white', 7, 1)],
    'sneeze': hanky, 'chestnuts': lambda: [q.put((.5 * S(k * 2.1), .3 * C(k * 1.6), .5 * C(k * 2.1)), (k, k * .7, 0), .62) for k in range(4) for q in flat(chestnut())], 'chestnut': chestnut, 'wall': gingerbrick, 'pudding': pudding, 'berry': lambda: [ball(1, 'berry', 14, 10), lathe([(.16, 0), (.1, .1), (0, .1)], 'choc2', 6, 40).put((0, .96, 0))],
    'drill': drill, 'robin': robin, 'doves': dove, 'geese': goose, 'egg': egg, 'train': train, 'reindeer': reindeer, 'lord': lord, 'brandy': bottle, 'mistletoe': mistletoe, 'frost': frost, 'santa': sack, 'shovel': shovel, 'cracker': cracker, 'lights': lights, 'bell': bell, 'gatling': walnut, 'cake': cake, 'stampede': lambda: [q.put(size=.95) for q in flat([ball(.5, 'nose', 12, 9), antler(-1), antler(1)])],
    'clementine': clementine, 'naughty': scroll, 'chimney': chimneypot, 'vortex': swirl, 'sleigh': flare, 'silent': northstar,
    'icicle': lambda: lathe([(0, -1.5), (.12, -1.3), (.34, -.4), (.52, .5), (.42, .9), (0, 1.0)], 'ice', 8, 30).put(rot=(-PI / 2, 0, 0)), 'present': lambda: [q.put((0, -.85, 0), size=1.05) for q in flat(present(1.6, 1.4, 1.6, 'green', 'red'))],
}


# ---------- the rest ----------
def crate(): return present(1.85, 1.55, 1.85, 'red', 'gold', 1.35)
def crown(): return [crown_band(.86, .62, 7), ball(.78, 'velvet', 16, 8, (1, .72, 1)).put((0, .3, 0))]
def step(w, h, colour):
    out = [box(w - .15, h, 6, 'red', .12).put((0, h / 2, 0)), box(w + .12, .42, 6.35, colour, .14, 3).put((0, h - .18, 0)), box(w + .1, .34, 6.3, 'white', .1).put((0, .15, 0)), box(w * .5, .06, 6.42, 'velvet', .02).put((0, h + .02, 0))]
    n = 9; line = [(-w / 2 + w * k / (n - 1), h - .62 - .26 * abs(S(k * PI / 2 * .999)) if k % 2 else h - .45, 3.12) for k in range(n)]; out.append(tube(line, .1, 'needle2', 6, 3, sharp=180)); out += [ball(.14, ['bulby', 'bulbr', 'bulbb', 'bulbg'][k % 4], 8, 6).put((x, y - .02, z + .08)) for k, (x, y, z) in enumerate(line)]
    return out
def pole(): return [stripes([(0, 0, 0), (0, 8.5, 0), (0, 17, 0)], .45, 16, 10, 6), ball(.85, 'gold', 16, 11).put((0, 17.4, 0)), lathe([(.45, 0), (1.1, 0), (1.0, .5), (.5, .8)], 'gold', 16, 40), *[q.put((0, 13.6, .4), (-PI / 2, 0, 0), 2.4) for q in flat(bow(1, 'gold'))]]
def garland():
    """Fir, berries and bows once around the globe's stand."""
    out = []; n = 64
    for k in range(n): a = 2 * PI * k / n; sag = .9 * abs(S(a * 4)); out.append(boughs(0, 1.5, 2.6, 4, ['needle', 'needle2', 'needle3'][k % 3], turn=k).put(rot=(PI / 2 - .4 * (1 if k % 2 else -1), 0, 0), size=1.0).put((50.3 * S(a), -3.1 - sag, 50.3 * C(a)), (0, a + PI / 2, 0)))
    for k in range(48): a = 2 * PI * (k + .5) / 48; sag = .9 * abs(S(a * 4)); out.append(ball(.55 if k % 3 else .72, ['berry', 'gold', 'bulby'][k % 3], 8, 5).put((51.4 * S(a), -3.2 - sag, 51.4 * C(a))))
    for k in range(8): a = 2 * PI * k / 8; out += [q.put(rot=(PI / 2, 0, 0), size=5.2).thin(110).put((51.2 * S(a), -2.4, 51.2 * C(a)), (0, a, 0)) for q in flat(bow(1, 'red'))]
    return out
def mug():
    out = [lathe([(0, -9), (5.6, -9), (6.4, -8.4), (7, -4), (7.2, 5.6), (7.5, 6.2), (7.0, 6.4), (6.6, 5.6), (6.5, 3.6)], ['red', 'red', 'red', 'white', 'red', 'red', 'red', 'red'], 28, 45), lathe([(6.55, 4.2), (0, 4.3)], 'fudge', 24, 30), tube([(6.9, 3.6, 0), (10.6, 3.4, 0), (11.6, -1, 0), (9.6, -5, 0), (6.6, -5.2, 0)], [1.0, 1.1, 1.1, 1.1, 1.0], 'red', 10, 3, sharp=180)]
    out += [box(2.6, 2.1, 2.6, 'fur', .8, 3).put((x, 5.0, z), (x, z, x * z)) for x, z in ((-2, 1), (1.4, 2.4), (.6, -2.6), (3.6, -.8))]; out.append(stripes([(-3.4, 3, -3), (-5.4, 13, -4.4), (-6.6, 16, -5.2), (-9, 16.4, -6.6), (-10, 13.6, -7.2)], .75, 12, 4, 3)); return out
def biscuits():
    plate_ = lathe([(0, -9), (8, -9), (13, -7.4), (13.4, -7.0), (12.8, -6.9), (8, -8.3), (0, -8.3)], ['white', 'white', 'red', 'white', 'white', 'white'], 30, 45); star_ = [(x * 4.2, y * 4.2) for x, y in star(5, 1.15, .62)]; round_ = [(4.3 * S(a), 4.3 * C(a)) for a in np.linspace(0, 2 * PI, 18, endpoint=False)]
    out = [plate_]
    for k, (x, y, z, a, o) in enumerate([(-4, -7.4, 2, .3, star_), (4.4, -7.4, 3, 1.2, round_), (.4, -7.4, -5, 2.0, star_), (1, -6.2, .6, .8, round_), (-4.6, -6.4, -3, 2.8, round_)]):
        out += [plate(o, 1.0, 'ginger', .3, 2).put((x, y, z), (PI / 2, 0, a)), *[ball(.42, ['red', 'green', 'yellow', 'pink'][(i + k) % 4], 7, 5).put((x + 2 * S(i * 1.26 + a), y + .6, z + 2 * C(i * 1.26 + a))) for i in range(5)]]
    return out
def table_bauble(colour, band, deco): return [q.put((0, -1.2, 0), (.9, .3, .2), 7.8) for q in flat(bauble(colour, band, deco, 28))]
def twig():
    out = [tube([(-16, -8.2, 0), (0, -7.6, 1.5), (16, -8.3, 0)], [.7, .8, .4], 'bark', 7, 3)]; rnd = random.Random(2)
    for k in range(18): x = -14 + k * 1.7; s = 1 if k % 2 else -1; out.append(boughs(0, 2.3, 7, 6, ['needle', 'needle2', 'needle3'][k % 3], turn=k).put(rot=(s * PI / 2 * .93, 0, -.35)).put((x, -7.4, 1.2)))
    return [*out, *[ball(1.15, 'berry', 10, 7).put(p) for p in ((-3, -6, 1), (-1.2, -6.2, 3), (-1.6, -5.4, .6))]]
def cone_():
    """A fir cone."""
    out = [ball(3.4, 'choc2', 10, 8, (1, 1.4, 1))]
    for j in range(7):
        for k in range(8): e = -1.05 + j * .33; r = 3.8 * math.cos(e) ** .8; out.append(plate([(-1.0, 0), (1.0, 0), (1.2, .9), (0, 1.7), (-1.2, .9)], .35, 'wood2', .1, 1).put(rot=(PI / 2 - .75, 0, 0)).put((0, 5 * S(e), r * .8)).put(rot=(0, (k + (j % 2) * .5) * PI / 4, 0)))
    return [q.put(rot=(0, 0, 1.25)).put((0, -5, 0)) for q in out]


if __name__ == '__main__':
    body, top, gun = list(flat(hull())), list(flat(turret())), list(flat(barrel()))
    toy('tank-hull', body, floor=0, others=[q.put((0, 1.05, 0)) for q in top], keep=.62, far=.2, drop=.06); toy('tank-turret', top, others=[q.put((0, -1.05, 0)) for q in body] + [q.put((0, .42, 0)) for q in gun], keep=.8, far=.25); toy('tank-barrel', gun, deep=.5, far=.25); toy('ghost', ghost(), deep=.45)
    for k, make in SHOTS.items(): toy('shot-' + k, make(), rays=32, deep=.5, keep=1 if k in ('pudding', 'cake') else .7)
    toy('crate', crate(), floor=0, far=.25); toy('crown', crown()); toy('pole', pole(), rays=24, deep=.4)
    for rank, h, c in ((1, 5, 'gold'), (2, 3.4, 'silver'), (3, 2, 'brass')): toy(f'step{rank}', step(6.4, h, c), rays=32, floor=0, far=.2)
    save('tanks')
    toy('garland', garland(), rays=16, reach=.12, deep=.5, keep=.6); toy('mug', mug(), rays=32, floor=-9, keep=.65); toy('biscuits', biscuits(), rays=32, floor=-9, keep=.65); toy('ball1', table_bauble('blue', 'white', 'silver'), rays=24, floor=-9); toy('ball2', table_bauble('red', 'gold', 'white'), rays=24, floor=-9); toy('twig', twig(), rays=24, floor=-9, reach=.8, keep=.65); toy('fircone', cone_(), rays=24, floor=-9, keep=.65)
    save('table')
