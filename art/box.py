"""Silent Fight: boxers of clay in loose pieces, the penguin who referees, the ring, and what they hit each other with. Run: python art/box.py"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shape import *
import common
from common import bow, holly, fluff, pompom, stripes, tophat, gem_star, carrot, icing, antler


# Everyone is built from the same pieces, each with its joint at the origin and its front towards -z:
#   body    stands on the hips        head    stands on the neck
#   arm     hangs from the shoulder   fore    hangs from the elbow, the glove goes at the end of it
#   leg     hangs from the hip, with its boot on
# js/box/men.js says where the joints are. Nothing is quite round or quite straight: thumbs made this.
def clay(s, k=.035, scale=2.6, seed=0): return wobble(s, k, scale, seed)
def egg(rx, ry, rz, colour, at=(0, 0, 0), n=16, m=11, k=.03, seed=1): return clay(ball(1, colour, n, m).put(size=(rx, ry, rz)), k, 2.6, seed).put(at)
def sausage(a, b, r, colour, n=9, mid=None):
    """A rolled piece of clay from a to b. r: how thick at the start, in the middle and at the end."""
    r = (r, r, r) if np.isscalar(r) else r; a, b = np.array(a, float), np.array(b, float); m = (a + b) / 2 if mid is None else np.array(mid, float); d = (b - a) / np.linalg.norm(b - a)
    return clay(tube([tuple(a), tuple((a + m) / 2), tuple(m), tuple((b + m) / 2), tuple(b)], [r[0], (r[0] + r[1]) / 2, r[1], (r[1] + r[2]) / 2, r[2]], colour, n, 2, sharp=180, caps=.9), .02, 4)
def trunks(rx, rz, h=.42, y=0, stripe='white', n=20):
    """Boxing shorts in the player's colour: around the hips, with a wide white band."""
    prof = [(.6, -h * .75), (1.0, -h * .8), (1.06, -h * .5), (1.05, 0), (1.03, h * .3)]
    s = lathe([(r, yy) for r, yy in prof], 'paint', n, 60).put(size=(rx, 1, rz)); b = lathe([(1.03, h * .28), (1.075, h * .34), (1.075, h * .62), (1.03, h * .7)], stripe, n, 60).put(size=(rx, 1, rz))
    return [clay(s, .02, 3).put((0, y, 0)), b.put((0, y, 0))]
def buttons(n, y0, dy, z, colour='gold', r=.06): return [ball(r, colour, 8, 5, (1, 1, .6)).put((0, y0 + k * dy, z(y0 + k * dy))) for k in range(n)]
def boot(r, colour='black', sole='rubber', trim=None):
    """A boot whose ankle is at the origin."""
    out = [clay(blob([(0, -.02, 0, r * .95), (0, -.1, -.1, r * 1.0, 1, .8, 1.1), (0, -.13, -.28, r * .95, 1.05, .72, 1)], colour, 170, .05), .01, 4), box(r * 1.95, .07, r * 3.1, sole, .03, 1).put((0, -.25, -.13))]
    if trim: out.append(fluff(r * .92, .075, trim, 2, 10).put((0, .08, 0)))
    return out
def leg(cloth, h, r=.19, shoe='black', trim=None, sole='rubber'): return [sausage((0, .05, 0), (0, -h + .3, .01), (r * 1.12, r, r * .92), cloth), *[p.put((0, -h + .285, 0)) for p in flat(boot(r * 1.08, shoe, sole, trim))]]


# ---------- faces: every head has room for the same eyes and mouths, so that they can change ----------
def eyes(kind, s=1):
    out = []
    for d in (-1, 1):
        x = d * .19
        if kind in ('open', 'mean', 'wide', 'dizzy'):
            r = .165 if kind == 'wide' else .145; out.append(ball(r, 'icing', 14, 9, (1, 1.16, .62)).put((x, 0, 0)))
            if kind == 'dizzy': out.append(tube([(x + .1 * k / 11 * math.cos(k * 1.15), .1 * k / 11 * math.sin(k * 1.15), -.1 + .035 * k / 11) for k in range(12)], .017, 'eye', 4, 0, sharp=180))
            else: p = .05 if kind == 'wide' else .072; out += [ball(p, 'eye', 9, 6, (1, 1.12, .6)).put((x - d * .03, -.005, -.082 if kind != 'wide' else -.1)), ball(.022, 'white', 5, 4).put((x - d * .03 + .025, .035, -.13))]
            if kind == 'mean': out.append(egg(.165, .075, .11, 'eyelid', (x, .115, -.035), 9, 5, .01).put((0, 0, 0)))
        else: # squeezed shut
            out += [tube([(x + d * .11, .1, -.02), (x - d * .07, 0, -.1), (x + d * .11, -.1, -.02)], .032, 'eye', 5, 0, caps=.6, sharp=180)]
    return out
def mouth(kind):
    if kind == 'grin': return [clay(plate([(.24 * math.cos(a), -.17 * math.sin(a) * (1 if a < PI else .12)) for a in np.linspace(0, 2 * PI, 18, endpoint=False)], .06, 'choc2', .02, 1), .008), box(.34, .055, .03, 'white', .012, 1).put((0, -.025, -.035))]
    if kind == 'ouch': return [ball(.15, 'choc2', 12, 7, (1, 1.15, .32)), box(.17, .06, .05, 'white', .015, 1).put((0, .105, -.035)), ball(.075, 'pink', 8, 5, (1.1, .6, .4)).put((0, -.09, -.035))]
    return [box(.36, .15, .05, 'white', .04, 1), *[box(.014, .15, .058, 'choc2', 0, 1).put((x, 0, -.001)) for x in (-.09, 0, .09)], box(.36, .014, .058, 'choc2', 0, 1).put((0, 0, -.001))] # clenched


# ---------- Santa ----------
def santa_body():
    belly = clay(lathe([(0, -.1), (.5, -.08), (.7, .12), (.77, .38), (.72, .68), (.56, .98), (.36, 1.2), (.2, 1.26), (0, 1.27)], 'cloth', 20, 180), .03).bend(lambda x, y, z: (x, y, z * .92 - .06 * max(0, 1 - (y - .4) ** 2 * 5)))
    front = lambda y: -.73 * math.sqrt(max(.05, 1 - ((y - .38) / 1.02) ** 2)) - .02
    return [belly, sausage((0, 1.12, -.34), (0, .3, -.79), .085, 'fur', 8, (0, .72, -.75)), *trunks(.68, .64, .4, -.02), lathe([(.745, .22), (.785, .24), (.785, .36), (.745, .38)], 'black', 20, 50).put((0, 0, -.03), size=(1, 1, .97)), plate([(-.13, -.11), (.13, -.11), (.13, .11), (-.13, .11)], .07, 'gold', .02, 1, holes=[[(-.07, -.05), (.07, -.05), (.07, .05), (-.07, .05)]]).put((0, .3, -.8)), fluff(.3, .12, 'fur', 1, 12).put((0, 1.16, 0))]
def santa_head():
    skull = egg(.52, .54, .5, 'skin', (0, .5, 0), 18, 12)
    beard = clay(blob([(0, .1, -.3, .34, 1.15, 1, .8), (-.3, .28, -.2, .25), (.3, .28, -.2, .25), (0, -.14, -.34, .24), (-.18, .02, -.38, .2), (.18, .02, -.38, .2), (-.43, .42, -.08, .16), (.43, .42, -.08, .16)], 'fur', 620, .06), .03, 5)
    tache = [clay(blob([(d * .1, .385, -.56, .1), (d * .22, .36, -.53, .09), (d * .32, .4, -.45, .06)], 'white', 90, .035), .01, 6) for d in (-1, 1)]
    return [skull, beard, *tache, egg(.12, .11, .11, 'pink', (0, .47, -.58), 10, 7, .01), *[egg(.1, .07, .05, 'pink', (d * .33, .47, -.4), 8, 5, .005) for d in (-1, 1)], *[sausage((d * .09, .82, -.45), (d * .32, .79, -.36), (.045, .06, .035), 'white', 6, (d * .21, .87, -.43)) for d in (-1, 1)], *[egg(.07, .11, .1, 'skin', (d * .52, .5, .02), 8, 6, .01) for d in (-1, 1)]]
def santa_hat(): return [p.put((0, 0, 0), size=.88) for p in flat(common.HATS['santa']())]


# ---------- Mrs. Claus ----------
def mrs_body():
    dress = clay(lathe([(0, -.1), (.52, -.1), (.66, .02), (.62, .3), (.47, .62), (.5, .85), (.42, 1.08), (.2, 1.2), (0, 1.22)], 'cloth', 20, 180), .025).bend(lambda x, y, z: (x, y, z * .88 - .1 * math.exp(-((y - .84) / .2) ** 2)))
    apron = lathe([(.7, -.18), (.68, .02), (.645, .3), (.5, .6)], 'icing', 9, 180, arc=PI * .8, per=0).put((0, 0, 0), (0, PI - PI * .4, 0), (1, 1, .93))
    return [dress, *trunks(.66, .58, .4, -.02), apron, *[ball(.055, 'berry', 6, 4, (1, 1, .5)).put((x, y, z)) for x, y, z in ((-.22, .2, -.62), (.2, .28, -.6), (0, .06, -.67))], fluff(.27, .1, 'icing', 2, 12).put((0, 1.1, 0)), ball(.08, 'gold', 8, 6).put((0, 1.02, -.42))]
def mrs_head():
    skull = egg(.5, .53, .48, 'skin', (0, .5, 0), 18, 12)
    hair = clay(blob([(0, .72, .1, .44, 1.08, .85, 1), (-.36, .56, .06, .22), (.36, .56, .06, .22), (0, .5, .24, .4), (-.2, .92, -.18, .2), (.2, .92, -.18, .2)], 'white', 520, .06), .035, 5); bun = clay(ball(.26, 'white', 12, 8), .05, 5).put((0, 1.17, .12))
    specs = [tube([(d * .2 + .165 * math.cos(a), .53 + .165 * math.sin(a), -.53 + .05 * abs(math.cos(a))) for a in np.linspace(0, 2 * PI, 14, endpoint=False)], .022, 'gold', 5, 0, closed=True, sharp=180) for d in (-1, 1)]
    return [skull, hair, bun, *[sausage((-.3, 1.32, .16), (.32, 1.06, .1), .03, 'wood', 6), *[ball(.055, 'berry', 7, 5).put(p) for p in ((-.32, 1.33, .16), (.34, 1.05, .1))]], *specs, tube([(-.04, .55, -.55), (0, .575, -.57), (.04, .55, -.55)], .02, 'gold', 4, 1, sharp=180), egg(.075, .07, .08, 'pink', (0, .42, -.52), 8, 6, .005), *[egg(.1, .07, .05, 'pink', (d * .31, .36, -.38), 8, 5, .005) for d in (-1, 1)], *[ball(.06, 'gold', 7, 5).put((d * .5, .34, 0)) for d in (-1, 1)]]


# ---------- the snowman: no legs, he hops ----------
def snowman_body():
    return [egg(.8, .72, .78, 'snow', (0, .02, 0), 20, 13, .04), egg(.58, .52, .56, 'snow', (0, .9, 0), 18, 12, .04, 3), *trunks(.795, .775, .4, .06), *[clay(ball(.075, 'coal', 7, 5), .015, 6).put((0, y, z)) for y, z in ((1.12, -.5), (.9, -.555), (.68, -.52))], clay(tube([(.36 * math.sin(a), 1.31 + .02 * math.sin(3 * a), .34 * math.cos(a)) for a in np.linspace(0, 2 * PI, 14, endpoint=False)], [.12, .135] * 7, 'paint', 8, 1, closed=True, sharp=180), .015, 5), sausage((.2, 1.26, -.34), (.34, .72, -.58), (.1, .13, .14), 'paint', 7, (.3, 1.02, -.54)), sausage((.12, 1.24, .3), (.1, .8, .62), (.1, .12, .13), 'paint', 7, (.1, 1.05, .58))]
def snowman_head(): return [egg(.5, .48, .48, 'snow', (0, .44, 0), 18, 12, .04, 5), carrot(.1, .62).put((0, .42, -.42), (.12, 0, .1)), *[clay(ball(.036, 'coal', 6, 4), .01, 9).put((.24 * math.sin(a), .33 - .13 * math.cos(a), -.45 + .06 * abs(math.sin(a)))) for a in ()], *[p.put((.03, .83, .02), (-.06, 0, -.1)) for p in flat(tophat(.31, .56, 'cloth'))], *[p.put((.22, .93, -.3), (-1.2, .3, 0), .42) for p in flat(holly())]]
def twig(L, seed=0, end=True):
    rnd = random.Random(seed); out = [tube([(0, .06, 0), (.03, -L * .33, .02), (-.025, -L * .66, -.02), (0, -L, 0)], [.062, .058, .055, .06], 'bark', 6, 2, sharp=60)]
    if end: out.append(tube([(-.01, -L * .5, 0), (.12, -L * .72, .09), (.15, -L * .86, .1)], [.03, .025, .015], 'bark', 5, 1, sharp=60))
    return out


# ---------- the nutcracker ----------
def nut_body():
    coat = loft([(-1.24, 0, 0, .3, .24, 3), (-1.18, 0, 0, .44, .33, 3.4), (-.8, 0, 0, .5, .38, 3.6), (-.3, 0, 0, .47, .37, 3.4), (.08, 0, 0, .5, .4, 3.2)], 'red', 20, 50).put(rot=(PI / 2, 0, 0)); coat = clay(coat, .015)
    braid = [tube([(-.34, y, -.36), (0, y - .05, -.42), (.34, y, -.36)], .032, 'gold', 5, 2, sharp=180) for y in (.96, .74, .52)]
    return [coat, *braid, *[ball(.055, 'gold', 8, 5).put((d * x, y, -.39)) for y in (.96, .74, .52) for d, x in ((-1, .33), (1, .33), (1, 0))], *trunks(.5, .41, .38, .0), *[lathe([(.23, -.03), (.25, .02), (.2, .08), (.0, .09)], 'gold', 14, 45).put((d * .44, 1.14, 0)) for d in (-1, 1)], *[tube([(d * .44 + .22 * math.cos(a), 1.12, .22 * math.sin(a)), (d * .44 + .25 * math.cos(a), 1.0, .25 * math.sin(a))], .022, 'gold', 4, 0) for d in (-1, 1) for a in np.linspace(0, 2 * PI, 9, endpoint=False)], lathe([(.24, 1.2), (.27, 1.22), (.27, 1.3), (.22, 1.32)], 'gold', 14, 45)]
def nut_head():
    face = clay(loft([(-1.0, 0, 0, .4, .38, 3), (-.6, 0, 0, .43, .41, 2.8), (-.22, 0, 0, .43, .41, 2.8)], 'skin', 18, 50).put(rot=(PI / 2, 0, 0)), .012)
    hat = [lathe([(.45, .84), (.47, .9), (.44, 1.25), (.47, 1.52), (.5, 1.56), (.46, 1.62), (0, 1.63)], 'hatblack', 20, 45), lathe([(.455, .84), (.5, .86), (.5, .95), (.45, .97)], 'gold', 20, 45), plate([(.44 * math.cos(a), .3 * math.sin(a)) for a in np.linspace(0, PI, 9)], .05, 'black', .015, 1).put((0, .87, -.4), (-PI / 2 + .28, 0, 0)), *[p.put((0, 1.24, -.47)) for p in flat([gem_star(.15, .07, .06)])], sausage((0, 1.55, -.42), (0, 1.98, -.34), (.05, .1, .05), 'cloth', 7), tube([(-.42, .95, -.1), (-.44, .5, -.12), (-.36, .24, -.26)], .025, 'gold', 5, 2), tube([(.42, .95, -.1), (.44, .5, -.12), (.36, .24, -.26)], .025, 'gold', 5, 2)]
    hair = clay(blob([(-.4, .5, .12, .2), (.4, .5, .12, .2), (0, .5, .3, .3), (-.36, .24, .1, .16), (.36, .24, .1, .16), (0, .2, .26, .24)], 'fur', 330, .06), .03, 5)
    tache = [sausage((d * .02, .42, -.44), (d * .4, .5, -.4), (.07, .075, .02), 'hatblack', 6, (d * .22, .36, -.47)) for d in (-1, 1)]
    return [face, *hat, hair, *tache, egg(.075, .1, .1, 'skin', (0, .52, -.45), 8, 6, .005), *[egg(.075, .055, .04, 'pink', (d * .3, .5, -.38), 8, 5, .004) for d in (-1, 1)], *[sausage((d * .1, .83, -.4), (d * .3, .81, -.37), .034, 'hatblack', 5, (d * .2, .87, -.4)) for d in (-1, 1)], box(.44, .08, .06, 'white', .02, 1).put((0, .27, -.4)), *[box(.016, .08, .066, 'choc2', 0, 1).put((x, .27, -.4)) for x in (-.14, -.07, 0, .07, .14)]]
def nut_jaw(): return [box(.46, .24, .34, 'skin', .05, 2).put((0, -.12, -.17)), box(.4, .07, .06, 'white', .02, 1).put((0, .025, -.31)), *[box(.016, .07, .066, 'choc2', 0, 1).put((x, .025, -.31)) for x in (-.12, -.06, 0, .06, .12)], clay(blob([(0, -.26, -.27, .15), (-.13, -.2, -.24, .13), (.13, -.2, -.24, .13), (0, -.4, -.27, .09)], 'fur', 170, .045), .02, 6)]


# ---------- the gingerbread man ----------
def zig(pts, r=.03, colour='icing'): return tube(pts, r, colour, 5, 0, sharp=180, caps=.6)
def ginger_body():
    dough = clay(blob([(0, .1, 0, .42, 1.1, .9, .62), (0, .45, 0, .44, 1.12, 1, .62), (0, .85, 0, .4, 1.15, .95, .62), (-.34, .95, 0, .19, 1, 1, .9), (.34, .95, 0, .19, 1, 1, .9), (0, 1.12, 0, .2)], 'ginger', 760, .06), .02, 5)
    face = lambda x, y: -.27 - .02 * math.cos(x * 3)
    return [dough, *[clay(ball(.085, c, 10, 6, (1, 1, .7)), .01, 9).put((0, y, -.29)) for c, y in (('red', .95), ('green', .72), ('berry', .49))], *trunks(.5, .31, .36, .04), zig([(-.42 + k * .07, 1.0 + (.035 if k % 2 else -.035) - .1 * abs(k - 6) / 6, -.24 + .02 * abs(k - 6) / 6) for k in range(13)], .024)]
def ginger_head():
    dough = clay(ball(1, 'ginger', 20, 12).put(size=(.6, .57, .36)), .025).put((0, .5, 0)); on = lambda x, y: -.36 * math.sqrt(max(.03, 1 - (x / .6) ** 2 - ((y - .5) / .57) ** 2))
    hair = zig([(x, .93 - .12 * (x / .34) ** 2 + (.05 if k % 2 else -.05), on(x, .9 - .12 * (x / .34) ** 2) - .01) for k, x in enumerate(np.linspace(-.34, .34, 9))], .032)
    return [dough, hair, *[ball(.085, 'pink', 8, 5, (1.2, .85, .4)).put((d * .36, .36, on(d * .36, .36) - .0), (0, -d * .5, 0)) for d in (-1, 1)], ball(.06, 'berry', 8, 6).put((0, .46, on(0, .46) - .03)), *[p.put((0, .03, -.27), size=.52) for p in flat(bow(1, 'paint'))]]
def ginger_limb(a, b, r):
    s = sausage(a, b, (r, r * .95, r), 'ginger', 10); y = b[1]; return [s, zig([(r * 1.02 * math.sin(t), y + .1 + (.03 if k % 2 else -.03), -r * 1.02 * math.cos(t)) for k, t in enumerate(np.linspace(-1.5, 1.5, 9))], .022)]
def ginger_leg(h): return [*ginger_limb((0, .06, 0), (0, -h + .22, 0), .2), clay(blob([(0, -h + .19, -.02, .2), (0, -h + .15, -.16, .17, 1, .85, 1)], 'ginger2', 150, .045), .01), box(.36, .05, .5, 'icing', .02, 1).put((0, -h + .025, -.07))]


# ---------- the turkey ----------
def turkey_body():
    body = clay(blob([(0, .35, .05, .66, 1, .95, .98), (0, .8, -.08, .48), (0, 1.12, -.12, .27), (0, .5, .42, .36)], 'feather', 720, .07), .03, 4); out = [body, clay(egg(.46, .5, .3, 'feather2', (0, .55, -.38), 14, 9, .02))]
    # The tail: a fan that opens when he is cross, which is always.
    for row, (n, L, w, c1, c2) in enumerate([(9, 1.35, .2, 'feather', 'cream'), (8, 1.02, .19, 'feather2', 'brick')]):
        for k in range(n):
            a = (k - (n - 1) / 2) * (2.5 / n); f = plate([(-.05, 0), (.05, 0), (w * .82, L * .62), (w * .7, L * .9), (0, L), (-w * .7, L * .9), (-w * .82, L * .62)], .05, c1, .015, 1).paint(lambda p, n_, c, L=L, c2=c2: c2 if p[1] > L * .8 else ('hatblack' if p[1] > L * .7 else c)); out.append(f.put((0, 0, 0), (.12 + row * .05, 0, 0)).put((.0, .38, .6 - row * .1), (0, 0, -a)))
    return [*out, *trunks(.62, .62, .4, .02), *[clay(ball(.13, 'feather2', 8, 5, (1, .5, 1)), .02).put((x, y, z), (.6, 0, 0)) for x, y, z in ((-.2, .95, -.45), (.2, .95, -.45), (0, .8, -.6), (-.24, .68, -.6), (.24, .68, -.6))]]
def turkey_head():
    neck = clay(blob([(0, .05, 0, .2), (0, .25, 0, .19), (0, .55, -.02, .36, 1, 1.02, 1)], 'turkeyred', 420, .055), .025, 5)
    beak = [lathe([(.15, 0), (.14, .08), (.09, .24), (.02, .36), (0, .37)], 'orange', 10, 60).put((0, .54, -.33), (-PI / 2 - .12, 0, 0), (1, 1, .8)), lathe([(.11, 0), (.09, .1), (.02, .22), (0, .23)], 'orange', 9, 60).put((0, .43, -.31), (-PI / 2 - .3, 0, 0), (1, 1, .7))]
    snood = sausage((0, .64, -.42), (.16, .2, -.5), (.055, .075, .09), 'cloth', 7, (.13, .5, -.62)); wattle = clay(blob([(0, .3, -.3, .12), (0, .14, -.32, .14), (-.05, -.02, -.3, .11), (.07, -.03, -.29, .1)], 'cloth', 170, .045), .02, 6)
    return [neck, *beak, snood, wattle, *[sausage((d * .04, .76, -.34), (d * .33, .9, -.24), (.05, .07, .045), 'hatblack', 6, (d * .19, .8, -.34)) for d in (-1, 1)], *[sausage((x, .85, .04), (x * 1.7, 1.06 + .05 * (x == 0), .14), (.05, .05, .02), 'turkeyred', 5) for x in (-.12, 0, .12)]]
def turkey_wing(a, b, r): return [sausage(a, b, (r * 1.15, r, r * .8), 'feather', 9), *[clay(ball(1, 'feather2' if k % 2 else 'feather', 7, 5), .02).put(size=(.05, .16, .1)).put((.02, a[1] - .1 - k * .11, .1), (-.5, 0, 0)) for k in range(4)]]
def turkey_leg(h): return [sausage((0, .06, 0), (0, -h * .5, 0), (.21, .17, .11), 'feather', 9), sausage((0, -h * .42, 0), (0, -h + .08, 0), .07, 'orange', 7), *[sausage((0, -h + .06, 0), (x, -h + .035, z), (.06, .055, .03), 'orange', 6) for x, z in ((-.2, -.28), (0, -.36), (.2, -.28), (0, .2))]]


# ---------- the reindeer ----------
def deer_body(): return [clay(lathe([(0, -.1), (.42, -.08), (.56, .15), (.53, .5), (.44, .85), (.3, 1.14), (.19, 1.28), (0, 1.3)], 'deer', 18, 180), .03).bend(lambda x, y, z: (x, y, z * .92)), egg(.36, .5, .22, 'deer2', (0, .52, -.37), 14, 9, .02), *trunks(.545, .51, .4, .0), clay(blob([(0, 1.02, -.3, .2), (0, .84, -.4, .14), (-.13, .98, -.28, .15), (.13, .98, -.28, .15)], 'deer2', 190, .05), .03, 6), sausage((0, .12, .48), (0, .26, .66), (.09, .12, .05), 'deer2', 7), clay(tube([(.25 * math.sin(a), 1.17, .24 * math.cos(a)) for a in np.linspace(0, 2 * PI, 12, endpoint=False)], .06, 'velvet', 6, 1, closed=True, sharp=180), .01), ball(.1, 'gold', 9, 6).put((0, 1.07, -.31))]
def deer_head():
    skull = clay(blob([(0, .6, .02, .42, 1, 1.05, 1), (0, .38, -.28, .3, 1.1, .9, 1.05), (0, .15, .02, .24)], 'deer', 560, .06), .025, 5)
    return [skull, clay(blob([(0, .31, -.4, .25, 1.12, .8, .9)], 'deer2', 150, .05), .015), *[p.put((d * .02, .88, .06), size=.82) for d in (-1, 1) for p in flat(antler(d))], *[egg(.1, .27, .07, 'deer', (0, 0, 0), 10, 7, .01).put((d * .52, .78, .06), (.1, 0, -d * 1.15)) for d in (-1, 1)], *[egg(.06, .19, .05, 'deer2', (0, 0, -.04), 8, 5, .01).put((d * .52, .78, .06), (.1, 0, -d * 1.15)) for d in (-1, 1)], clay(blob([(0, 1.02, -.12, .14), (-.08, .97, -.22, .1), (.1, .98, -.2, .1)], 'deer2', 110, .045), .03, 7), *[sausage((d * .08, .9, -.36), (d * .29, .9, -.3), .04, 'hoof', 5, (d * .19, .96, -.36)) for d in (-1, 1)]]
def deer_nose(): return [ball(.17, 'nose', 14, 10)]


# ---------- the yeti ----------
def shag(rows, colours, seed=0):
    """Tufts of fur, in rings: (height, half width, half depth, how many, how long)."""
    rnd = random.Random(seed); out = []
    for j, (y, rx, rz, n, L) in enumerate(rows):
        for k in range(n):
            a = 2 * PI * (k + (j % 2) * .5) / n + rnd.uniform(-.1, .1); q = L * rnd.uniform(.8, 1.2)
            out.append(lathe([(0, -q), (.075, -q * .72), (.15, -q * .32), (.14, .02), (0, .13)], rnd.choice(colours), 6, 180).put((0, 0, 0), (-.34, rnd.uniform(-.3, .3), 0), (1.15, 1, .72)).put((rx * math.sin(a), y, rz * math.cos(a)), (0, a, 0)))
    return out
FUR = ['yeti', 'yeti', 'yeti2']
def yeti_body(): return [clay(lathe([(0, -.1), (.5, -.08), (.68, .15), (.68, .55), (.6, .95), (.4, 1.24), (.2, 1.32), (0, 1.33)], 'yeti2', 16, 180), .03), *shag([(1.22, .3, .27, 7, .36), (1.02, .47, .43, 9, .38), (.78, .58, .54, 10, .38), (.52, .65, .61, 11, .4)], FUR, 4), *trunks(.7, .68, .4, .0)]
def yeti_head():
    face = clay(egg(.4, .4, .25, 'yetiblue', (0, .48, -.31), 14, 10, .02)); skull = clay(ball(1, 'yeti2', 16, 10), .02).put((0, .5, .03), size=(.55, .55, .5))
    tufts = shag([(1.02, .15, .15, 5, .32), (.9, .35, .33, 8, .34), (.68, .5, .47, 10, .36)], FUR, 9); tufts = [t for t in tufts if not (abs(t.v[:, 0].mean()) < .36 and t.v[:, 2].mean() < -.25 and t.v[:, 1].mean() < .72)]; low = [t for t in shag([(.42, .52, .46, 10, .36), (.2, .42, .4, 8, .34)], FUR, 11) if t.v[:, 2].mean() > -.18]
    return [skull, face, *tufts, *low, *[lathe([(.09, 0), (.075, .14), (.03, .3), (0, .33)], 'cream', 8, 60).put((d * .3, .92, .0), (0, 0, -d * .5)) for d in (-1, 1)], egg(.11, .075, .08, 'yetinose', (0, .47, -.56), 9, 6, .006), *[lathe([(.045, 0), (.03, .09), (0, .13)], 'white', 6, 60).put((d * .15, .27, -.5)) for d in (-1, 1)], sausage((-.3, .76, -.46), (.3, .76, -.46), (.06, .09, .06), 'yeti', 7, (0, .73, -.56))]
def yeti_limb(a, b, r, n, seed): L = a[1] - b[1]; return [sausage(a, b, (r * .8, r * .8, r * .7), 'yeti2', 7), *shag([(a[1] - .02 - L * k / n * .85, r * .66, r * .66, 5, .3) for k in range(n)], FUR, seed)]
def yeti_leg(h): return [*yeti_limb((0, .05, 0), (0, -h + .25, 0), .23, 2, 5), clay(blob([(0, -h + .13, .02, .19, 1, .7, 1), (0, -h + .1, -.17, .18, 1.1, .6, 1.1)], 'yetiblue', 150, .05), .01), *[ball(.075, 'yetiblue', 7, 5, (1, .8, 1.1)).put((x, -h + .07, -.36)) for x in (-.13, 0, .13)]]
def yeti_bare():
    """What is left when a hit has knocked the fur off him. He would rather you did not look."""
    b = clay(blob([(0, .95, 0, .3, 1, 1.1, .8), (0, 1.35, 0, .26, 1.1, 1, .8), (0, 1.68, 0, .1), (0, 2.08, -.02, .38, 1, 1.05, .95)], 'yetiblue', 620, .055), .02, 5); hearts = [(-.2, .78, -.27), (.13, .86, -.3), (.24, .68, -.24), (-.02, .66, -.3)]
    out = [b, *trunks(.33, .3, .42, .82, 'white'), *[ball(.05, 'berry', 6, 4, (1, 1, .5)).put(p) for p in hearts], egg(.1, .07, .08, 'yetinose', (0, 2.03, -.38), 9, 6, .006), *[sausage((d * .16, .6, 0), (d * .19, .06, 0), .085, 'yetiblue', 7, (d * .15, .33, -.03)) for d in (-1, 1)], *[egg(.13, .07, .2, 'yetiblue', (d * .2, .06, -.08), 9, 6, .008) for d in (-1, 1)], *[lathe([(.07, 0), (.05, .12), (0, .24)], 'cream', 7, 60).put((d * .24, 2.36, 0), (0, 0, -d * .5)) for d in (-1, 1)]]
    return out + [sausage((-.3, 1.42, 0), (.12, .92, -.36), (.09, .085, .08), 'yetiblue', 7, (-.46, 1.02, -.18)), sausage((.3, 1.42, 0), (-.1, 1.36, -.36), (.09, .085, .08), 'yetiblue', 7, (.46, 1.06, -.2)), *[p.put((0, 2.12, -.37)) for p in flat(eyes('wide'))]]
def yeti_heap(): return [*shag([(.24, .62, .5, 11, .42), (.36, .42, .36, 8, .4), (.46, .18, .16, 5, .36)], FUR, 21), egg(.6, .3, .5, 'yeti2', (0, .05, 0), 12, 7, .04)]


# ---------- gloves, and other things in people's hands ----------
def glove(): return [clay(blob([(0, -.2, -.02, .27, 1, 1.05, 1.05), (0, -.34, -.08, .22, 1.05, .9, 1), (.17, -.13, -.17, .13, .8, 1.3, .9)], 'paint', 420, .045), .012, 4), clay(lathe([(.19, -.06), (.205, .0), (.19, .09), (.15, .1)], 'white', 14, 60), .008), sausage((.1, -.04, -.3), (.13, -.24, -.33), .018, 'paint2', 4)]
def herring():
    body = loft([(-.75, 0, 0, .015, .02, 2), (-.6, 0, 0, .06, .11, 2), (-.3, 0, 0, .1, .19, 2), (.1, 0, 0, .1, .2, 2), (.5, 0, 0, .05, .1, 2), (.68, 0, 0, .025, .05, 2)], 'silver', 12, 180).paint(lambda p, n, c: 'steel' if n[1] > .45 else c); tail = plate([(0, 0), (.3, .24), (.2, 0), (.3, -.24)], .035, 'steel', .01, 1).put((0, 0, .62), (0, -PI / 2, 0))
    return [clay(body, .01, 5), tail, *[ball(.045, 'white', 7, 5, (.5, 1, 1)).put((d * .075, .03, -.55)) for d in (-1, 1)], *[ball(.022, 'eye', 5, 4, (.5, 1, 1)).put((d * .092, .03, -.56)) for d in (-1, 1)], plate([(-.1, 0), (.12, 0), (.16, .13)], .03, 'steel', .008, 1).put((0, .18, 0), (0, -PI / 2, 0))]
def rock(): return [clay(ball(.24, 'snow', 12, 8), .05, 5), clay(ball(.13, 'stone2', 6, 4), .05, 4).put((.13, .1, -.12)), clay(ball(.09, 'stone', 5, 4), .04, 4).put((-.15, -.05, -.14))]
def shaker(): return [lathe([(0, -.28), (.16, -.28), (.17, -.2), (.12, 0), (.13, .16), (0, .17)], 'white', 12, 45), lathe([(.135, .14), (.15, .16), (.13, .28), (.06, .34), (0, .35)], 'silver', 12, 50), *[ball(.014, 'black', 4, 3).put((.05 * math.cos(a), .345, .05 * math.sin(a))) for a in (0, 2.1, 4.2)], plate(star(5, .1, .045), .02, 'red', .004, 1).put((0, -.09, -.15), (.12, 0, 0))]
def pants(): return [clay(lathe([(.44, .0), (.46, .2), (.42, .4), (.34, .55)], 'white', 18, 180), .02), lathe([(.35, .52), (.375, .54), (.36, .6), (.33, .6)], 'paint', 18, 60), *[ball(.05, 'berry', 6, 4, (1, 1, .5)).put((.43 * math.sin(a), y, -.43 * math.cos(a)), (0, -a, 0)) for a, y in ((-.7, .25), (0, .34), (.6, .2), (1.4, .3), (-1.5, .32), (2.6, .28))]]
def tinselwrap(): return [clay(tube([(.68 * math.sin(k * .52) * (1 - .1 * abs(k - 14) / 14), -.3 + k * .042, .6 * math.cos(k * .52)) for k in range(29)], .07, ['gold', 'bulbr', 'gold', 'silver'], 6, 1, sharp=25), .075, 9)]
def lightwrap(): return [tube([(.66 * math.sin(k * .55), -.25 + k * .045, .58 * math.cos(k * .55)) for k in range(26)], .022, 'needle3', 5, 1, sharp=180), *[ball(.075, ['bulbr', 'bulbg', 'bulbb', 'bulby'][k % 4], 8, 6, (1, 1.3, 1)).put((.71 * math.sin(k * 1.1), -.25 + k * .09, .63 * math.cos(k * 1.1))) for k in range(13)]]
def book(): return [*[box(.42, .035, .54, 'velvet', .015, 1).put((d * .2, 0, 0), (0, 0, d * .3)) for d in (-1, 1)], *[box(.38, .06, .5, 'paper', .02, 1).put((d * .19, .055, 0), (0, 0, d * .3)) for d in (-1, 1)]]
def knitting(): return [*[box(.46, .11, .07, ['knit', 'red', 'cream'][k % 3], .03, 1).put((0, -.05 - k * .1, 0)) for k in range(5)], *[tube([(-.3 * d, -.04, -.02 * d), (.4 * d, .34, -.05)], .022, 'wood', 5, 0) for d in (-1, 1)], *[ball(.04, 'gold', 6, 4).put((.41 * d, .35, -.05)) for d in (-1, 1)]]
def belt(): return [plate([(1.05 * math.cos(a) * 1.0, .24 * math.sin(a)) for a in np.linspace(0, 2 * PI, 22, endpoint=False)], .06, 'velvet', .02, 1), lathe([(.36, -.03), (.38, 0), (.34, .05), (.2, .09), (0, .1)], 'gold', 24, 40, wave=lambda a, k: 1 + .05 * math.cos(a * 12)).put((0, 0, -.03), (-PI / 2, 0, 0)), *[lathe([(.16, 0), (.12, .05), (0, .07)], 'gold', 14, 40).put((d * .62, 0, -.03), (-PI / 2, 0, 0)) for d in (-1, 1)], gem_star(.2, .09, .08, 'red').put((0, 0, -.14)), *[ball(.05, c, 8, 5).put((d * .62, 0, -.11)) for d, c in ((-1, 'bulbb'), (1, 'bulbg'))]]
def bell(): return [lathe([(.42, 0), (.44, .04), (.36, .12), (.28, .4), (.2, .56), (.08, .62), (0, .63)], 'gold', 20, 45), ball(.1, 'brass', 10, 7).put((0, -.02, 0)), *[p.put((0, .6, 0), (0, 0, 0), .55) for p in flat(bow(1, 'red'))]]
def roast():
    """The end of a grumpy turkey."""
    r = clay(blob([(0, .55, 0, .62, 1, .8, 1.1), (0, .6, -.4, .42, 1.1, .85, 1), (-.45, .5, .45, .26), (.45, .5, .45, .26), (-.52, .78, .62, .15), (.52, .78, .62, .15), (-.55, .55, -.3, .2), (.55, .55, -.3, .2)], 'roast', 800, .07), .02, 4)
    return [lathe([(0, 0), (.9, 0), (1.25, .1), (1.3, .15), (1.22, .15), (.9, .07), (0, .06)], 'silver', 26, 45), r, *[lathe([(.09, 0), (.13, .05), (.1, .12), (.14, .2), (.06, .26)], 'icing', 10, 60).put((d * .55, .86, .7), (.7, 0, -d * .2)) for d in (-1, 1)], *[p.put((d * .95, .12, z), (0, d * z, 0), .6) for d in (-1, 1) for z in (-.3, .5) for p in flat(holly())], *[egg(.16, .14, .16, 'dough', (.78 * math.cos(a), .18, .95 * math.sin(a)), 8, 5, .02) for a in (1.1, 1.9, 2.5, 3.9, 4.7, 5.4)]]


# ---------- the penguin ----------
def ref_body():
    b = clay(lathe([(0, 0), (.4, .02), (.56, .22), (.6, .55), (.5, .95), (.32, 1.18), (.2, 1.24), (0, 1.25)], 'black', 18, 180), .015); shirt = b.copy()
    shirt = shirt.paint(lambda p, n, c: ('white' if int((p[0] + 5) / .105) % 2 else 'black') if n[2] < -.12 and abs(p[0]) < .44 and p[1] > .15 else c)
    return [shirt, egg(.4, .46, .2, 'icing', (0, .52, -.42), 14, 10, .01), *[p.put((0, 1.08, -.36), (-PI / 2 + .3, 0, 0), .42) for p in flat(bow(1, 'red', False))], *[clay(blob([(d * .24, .04, -.2, .16, 1.1, .4, 1.4), (d * .3, .03, -.36, .1, 1, .4, 1), (d * .18, .03, -.36, .1, 1, .4, 1)], 'orange', 110, .04), .008) for d in (-1, 1)], tube([(-.22, 1.14, -.2), (-.1, .8, -.6), (.02, .66, -.64)], .015, 'gold', 4, 2), clay(ball(.075, 'gold', 8, 6, (1, 1, .8)), .005).put((.03, .62, -.65)), lathe([(.12, 0), (.05, .16), (0, .3)], 'black', 8, 60).put((0, .12, .52), (PI / 2 + .3, 0, 0))]
def ref_head():
    h = clay(ball(1, 'black', 18, 12), .012).put((0, .38, 0), size=(.42, .42, .41)).paint(lambda p, n, c: 'icing' if p[2] < -.12 and ((abs(p[0]) - .16) / .19) ** 2 + ((p[1] - .4) / .24) ** 2 < 1 else c)
    return [h, lathe([(.12, 0), (.105, .08), (.05, .24), (0, .3)], 'orange', 10, 60).put((0, .33, -.36), (-PI / 2 - .1, 0, 0), (1.1, 1, .75)), lathe([(.4, .0), (.43, .03), (.42, .1), (.38, .11)], 'black', 18, 50).put((0, .62, .0)), lathe([(.4, .08), (.41, .14), (.34, .3), (.14, .38), (0, .39)], 'white', 18, 180).paint(lambda p, n, c: 'black' if int((math.atan2(p[0], p[2]) + PI) / (PI / 4)) % 2 else c).put((0, .62, 0)), plate([(.3 * math.cos(a), .24 * math.sin(a)) for a in np.linspace(0, PI, 9)], .035, 'black', .01, 1).put((0, .68, -.34), (-PI / 2 + .15, 0, 0)), ball(.045, 'red', 7, 5).put((0, 1.02, 0))]
def ref_wing(): return [clay(plate([(-.12, .08), (.12, .08), (.17, -.3), (.1, -.68), (0, -.78), (-.1, -.68), (-.17, -.3)], .1, 'black', .04, 2), .012).put(rot=(0, PI / 2, 0))]


# ---------- the ring: 12 long, 8 deep, its floor at y = 0 ----------
RX, RZ, POST = 6.0, 4.0, 2.75
def ring_base():
    skirt = box(RX * 2 + 1.5, 1.35, RZ * 2 + 1.5, 'velvet', .08, 1).put((0, -.78, 0)); out = [skirt, box(RX * 2 + 1.7, .2, RZ * 2 + 1.7, 'wood', .06, 2).put((0, -.11, 0))]
    for z, turn in ((-RZ - .78, 0), (RZ + .78, PI)):
        for k in range(8): x = -RX + 1 + k * (RX * 2 - 2) / 7; out.append(tube([(x - .82, -.24, z), (x - .4, -.52, z), (x, -.62, z), (x + .4, -.52, z), (x + .82, -.24, z)], .075, 'needle' if k % 2 else 'needle2', 6, 2, sharp=25)); out += [ball(.085, ['bulby', 'bulbr', 'bulbg', 'bulbb'][(k + j) % 4], 7, 5).put((x + (j - 1) * .5, -.66 + .16 * abs(j - 1), z - (.05 if turn == 0 else -.05))) for j in range(3)]
        out += [p.put((x, -.2, z), (-PI / 2 if turn == 0 else PI / 2, 0, 0) if False else (0, 0, 0), .55) for x in (-RX - .5, RX + .5) for p in flat(bow(1, 'gold'))]
    for d in (-1, 1): out += [box(.5, .5, 1.6, 'wood2', .05, 1).put((d * (RX + 1.05), -1.2, 0)), box(.5, .9, 1.6, 'wood2', .05, 1).put((d * (RX + .72), -1.0, 0))]
    return out
def ring_post():
    out = [stripes([(0, -.02, 0), (0, POST * .5, 0), (0, POST, 0)], .16, 14, 8, 3.2), lathe([(0, 0), (.36, 0), (.36, .1), (.24, .18), (.17, .2)], 'gold', 16, 45), ball(.27, 'bulby', 14, 10).put((0, POST + .22, 0)), lathe([(.15, POST - .02), (.24, POST + .02), (.2, POST + .09)], 'gold', 14, 45)]
    return out + [box(.5, 1.9, .24, 'paint', .1, 2).put((-.24, 1.35, -.24), (0, PI / 4, 0))] # the padding, towards the middle of the ring
def ring_rope(L):
    """Three ropes of tinsel between two posts, along x."""
    out = []
    for h, c in ((.85, 'silver'), (1.5, 'gold'), (2.15, 'silver')): sag = lambda x: -.07 * (1 - (2 * x / L) ** 2); out.append(wobble(tube([(x, h + sag(x), 0) for x in np.linspace(-L / 2, L / 2, int(L * 2.2))], .052, [c, 'red'], 6, 1, twist=L * 1.1, sharp=30), .018, 11))
    return out


# ---------- the crowd: seen from a distance, and there are many ----------
def crowd(kind):
    if kind == 'elf': return [lathe([(0, 0), (.42, 0), (.4, .5), (.24, .8), (0, .82)], 'paint', 9, 180), ball(.34, 'skin', 10, 7).put((0, 1.08, 0)), lathe([(.37, 0), (.33, .2), (.16, .52), (0, .86)], 'paint2', 9, 180).put((0, 1.22, .03), (.1, 0, 0)), ball(.09, 'gold', 6, 4).put((0, 2.06, .14)), *[lathe([(.09, 0), (0, .26)], 'skin', 5, 60).put((d * .3, 1.08, 0), (0, 0, -d * 1.3)) for d in (-1, 1)], *[ball(.045, 'eye', 5, 4).put((d * .12, 1.12, -.3)) for d in (-1, 1)], ball(.055, 'pink', 5, 4).put((0, 1.03, -.34)), *[sausage((d * .34, .66, 0), (d * .56, 1.2, -.1), .09, 'paint', 5) for d in (-1, 1)]]
    if kind == 'snow': return [ball(.5, 'snow', 10, 7).put((0, .4, 0)), ball(.36, 'snow', 10, 7).put((0, 1.08, 0)), carrot(.07, .36).put((0, 1.06, -.32)), *[ball(.045, 'coal', 5, 4).put((d * .13, 1.18, -.31)) for d in (-1, 1)], tube([(.3 * math.sin(a), .8, .3 * math.cos(a)) for a in np.linspace(0, 2 * PI, 9, endpoint=False)], .09, 'paint', 5, 0, closed=True, sharp=180), lathe([(0, 0), (.36, 0), (.36, .05), (.22, .07), (.22, .4), (0, .41)], 'hatblack', 9, 45).put((0, 1.36, 0)), *[tube([(d * .4, .66, 0), (d * .72, 1.12, -.06)], .035, 'bark', 4, 0) for d in (-1, 1)]]
    if kind == 'bear': return [lathe([(0, 0), (.44, 0), (.46, .4), (.3, .8), (0, .84)], 'deer', 9, 180), ball(.4, 'deer', 10, 7).put((0, 1.1, 0)), ball(.18, 'deer2', 8, 5, (1.1, .8, .8)).put((0, 1.0, -.32)), ball(.06, 'eye', 5, 4).put((0, 1.06, -.46)), *[ball(.13, 'deer', 6, 4, (1, 1, .5)).put((d * .3, 1.42, 0)) for d in (-1, 1)], *[ball(.045, 'eye', 5, 4).put((d * .14, 1.2, -.35)) for d in (-1, 1)], box(.62, .16, .5, 'paint', .05, 1).put((0, .74, 0)), *[sausage((d * .36, .62, 0), (d * .6, 1.12, -.1), .11, 'deer', 5) for d in (-1, 1)]]
    return [lathe([(0, 0), (.38, 0), (.44, .4), (.3, .9), (.3, 1.1), (.22, 1.36), (0, 1.45)], 'black', 10, 180).paint(lambda p, n, c: 'icing' if n[2] < -.5 and p[1] < 1 else c), lathe([(.09, 0), (0, .24)], 'orange', 6, 60).put((0, 1.12, -.27), (-PI / 2, 0, 0)), *[ball(.075, 'icing', 6, 4).put((d * .12, 1.24, -.24)) for d in (-1, 1)], *[ball(.036, 'eye', 4, 3).put((d * .12, 1.24, -.31)) for d in (-1, 1)], tube([(.31 * math.sin(a), .96, .31 * math.cos(a)) for a in np.linspace(0, 2 * PI, 9, endpoint=False)], .08, 'paint', 5, 0, closed=True, sharp=180), *[plate([(-.05, 0), (.05, 0), (.07, .3), (0, .5), (-.07, .3)], .05, 'black', 0, 1).put((d * .4, .8, 0), (0, 0, -d * .7)) for d in (-1, 1)]]


H = .82 # how high the hips are
if __name__ == '__main__':
    R = dict(rays=40, deep=.5); L = dict(rays=28, deep=.4); D = dict(rays=32, deep=.45, reach=1.1)
    def melt(parts, tris=None, sharp=60): s = join(*flat(parts), sharp=sharp); return [s.thin(tris) if tris else s]
    def man(name, body, head, arm, fore, leg_, nb=1000, nh=1300):
        toy(name + '-body', melt(body, nb), **R); toy(name + '-head', melt(head, nh), **R); toy(name + '-arm', melt(arm, 320 if name == 'yeti' else 170), **L); toy(name + '-fore', melt(fore, 280 if name == 'yeti' else 150), **L)
        if leg_: toy(name + '-leg', melt(leg_, 460 if name == 'yeti' else 330), **L)
    A, B = ((0, .05, 0), (0, -.5, 0)), ((0, .05, 0), (0, -.42, 0)) # upper arm, forearm
    man('santa', santa_body(), santa_head(), [sausage(*A, (.21, .2, .17), 'cloth')], [sausage(*B, (.17, .15, .12), 'cloth'), fluff(.13, .07, 'fur', 3, 9).put((0, -.36, 0))], leg('cloth', H, .2, 'black', 'fur')); toy('santa-hat', melt(santa_hat(), 520), **R)
    man('mrs', mrs_body(), mrs_head(), [sausage((0, .05, 0), (0, -.48, 0), (.15, .13, .12), 'skin'), clay(ball(.21, 'cloth', 11, 7), .02).put((0, -.02, 0)), fluff(.15, .045, 'icing', 5, 9).put((0, -.17, 0))], [sausage(*B, (.125, .13, .1), 'skin')], [sausage((0, .05, 0), (0, -H + .3, 0), (.16, .14, .13), 'white').paint(lambda p, n, c: 'red' if int((p[1] + 3) / .1) % 2 else c), *[p.put((0, -H + .285, 0)) for p in flat(boot(.18, 'darkred', 'black', 'icing'))]])
    man('snowman', snowman_body(), snowman_head(), twig(.5, 1, False), twig(.42, 2), None, 1150, 1100)
    man('nut', nut_body(), nut_head(), [sausage((0, .06, 0), (0, -.46, 0), .15, 'red', 10), ball(.13, 'wood', 9, 6).put((0, -.5, 0))], [sausage((0, .02, 0), (0, -.36, 0), .135, 'red', 10), lathe([(.13, -.4), (.165, -.38), (.165, -.27), (.14, -.25)], 'gold', 12, 50)], [sausage((0, .05, 0), (0, -H + .42, 0), .18, 'white', 10), clay(lathe([(.17, -H + .22), (.21, -H + .24), (.2, -H + .52), (.23, -H + .55), (.18, -H + .56)], 'black', 12, 50), .005), *[p.put((0, -H + .285, 0)) for p in flat(boot(.19, 'black'))]], 1050, 1250); toy('nut-jaw', melt(nut_jaw(), 330), **R)
    man('ginger', ginger_body(), ginger_head(), ginger_limb((0, .05, 0), (0, -.44, 0), .185)[:1], ginger_limb((0, .05, 0), (0, -.36, 0), .165), ginger_leg(H))
    man('turkey', turkey_body(), turkey_head(), turkey_wing((0, .06, 0), (0, -.48, 0), .2), [sausage(*B, (.15, .13, .11), 'feather'), *[clay(ball(1, 'feather2', 7, 5), .02).put(size=(.05, .14, .09)).put((.02, -.1 - k * .11, .1), (-.5, 0, 0)) for k in range(3)]], turkey_leg(H), 1500, 1000)
    man('deer', deer_body(), deer_head(), [sausage(*A, (.18, .16, .14), 'deer')], [sausage(*B, (.145, .135, .11), 'deer')], leg('deer', H, .17, 'hoof', None, 'black'), 950, 1500); toy('deer-nose', deer_nose(), **L)
    man('yeti', yeti_body(), yeti_head(), yeti_limb((0, .05, 0), (0, -.48, 0), .23, 3, 6), yeti_limb((0, .04, 0), (0, -.34, 0), .2, 2, 8), yeti_leg(H), 1900, 2000)
    toy('yeti-bare', melt(yeti_bare(), 1100), **R); toy('yeti-heap', melt(yeti_heap(), 900), rays=32, floor=0, deep=.5); toy('turkey-roast', melt(roast(), 1250), rays=32, floor=0, deep=.5)
    for k in ('open', 'mean', 'wide', 'dizzy', 'shut'): toy('eyes-' + k, melt(eyes(k), sharp=180), rays=16, deep=.25)
    for k in ('grin', 'ouch', 'teeth'): toy('mouth-' + k, melt(mouth(k)), rays=16, deep=.25)
    toy('glove', melt(glove(), 330), **L); toy('herring', melt(herring(), 300), **L)
    for name, make, n in (('rock', rock, None), ('shaker', shaker, 300), ('pants', pants, 420), ('tinselwrap', tinselwrap, 700), ('lightwrap', lightwrap, 760), ('book', book, None), ('knitting', knitting, 340), ('belt', belt, 900), ('bell', bell, 700)): toy(name, melt(make(), n), **L)
    toy('ref-body', melt(ref_body(), 900, 60), **R); toy('ref-head', melt(ref_head(), 850), **R); toy('ref-wing', melt(ref_wing(), 120), **L)
    toy('ring-base', melt(ring_base(), 3000, 50), rays=24, floor=-1.45, deep=.5, reach=.6); toy('ring-post', melt(ring_post(), 700), **L); toy('ring-long', melt(ring_rope(RX * 2), 1500), rays=8, deep=.15); toy('ring-short', melt(ring_rope(RZ * 2), 1000), rays=8, deep=.15)
    for k in ('elf', 'snow', 'bear', 'penguin'): toy('crowd-' + k, melt(crowd(k), 420), **D)
    save('box', steps=1365, turns=5); palette()
