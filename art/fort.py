"""Storm the fort: the giant snowman who has taken all the presents, his castle of ice, and what he has piled up behind him. Run: python art/fort.py
The giant comes in parts, each with its middle where it turns: js/snow/castle.js puts them on bones. Everything looks to -z. How big he is, is in GIANT in js/snow/fort.js."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shape import *
import shape
from common import *

H = PI / 2
_box = box
def box(w, h, d, colour, r=.06, seg=1): return _box(w, h, d, colour, r, seg)
def toy(name, *parts, step=.01, **o):
    """As in shape.py, but on a grid: that packs a lot smaller, and nobody sees it."""
    shape.toy(name, *parts, **o); P, N, I, sh = shape._toys[name]; shape._toys[name] = (np.round(P / step) * step, np.round(N * 20) / 20, I, np.round(sh * 18) / 18)
def group(parts, at=(0, 0, 0), rot=(0, 0, 0), size=1): return [p.put(at, rot, size) for p in flat([parts])]
def rod(a, b, r, colour, n=6): return tube([a, b], r, colour, n, 0, sharp=180)
def on(a, b, r, y=0): return (r * math.sin(a) * math.cos(b), y + r * math.sin(b), -r * math.cos(a) * math.cos(b)) # a place on a ball: a to the side, b up

# ---------- the giant ----------
def body(): # on the ground, 5 high without his head
    out = [blob([(0, 1.8, 0, 1.98, 1.03, .93, 1), (0, 3.5, 0, 1.52, 1.02, .95, 1)], 'yeti', 1500, .16)]
    out = [wobble(out[0], .05, 1.1, 3)]
    for s in (-1, 1): out += group([wobble(ball(.74, 'wood2', 14, 9, (1, .72, 1.45)), .03, 1.4).put((0, .42, -.32)), box(1.36, .2, 2.05, 'rubber', .09, 2).put((0, .06, -.32)), lathe([(.5, .55), (.6, .75), (.58, 1.05), (.46, 1.15)], 'wood2', 14, 60).put((0, 0, .1)), fluff(.55, .17, 'yeti2', 4, 14).put((0, 1.1, .1))], (s * .98, 0, -.95), (0, s * -.22, 0)) # felt boots
    for y, z, c, r in ((2.75, -1.71, 'red', .24), (3.55, -1.53, 'green', .22), (1.95, -1.98, 'gold', .25)): out += group([lathe([(0, 0), (r, 0), (r * 1.08, .04), (r * .95, .1), (r * .7, .07), (0, .07)], c, 14, 50), *[ball(.035, 'hatblack', 5, 4, (1, .5, 1)).put((x, .08, w)) for x in (-.07, .07) for w in (-.07, .07)]], (0, y, z), (-H - (.3 if y > 3 else .12 if y > 2.3 else -.1), 0, 0)) # buttons that do not match
    out += [box(.62, .5, .05, 'velvet', .02).put((1.22, 2.35, -1.47), (.0, -.72, .18)), *[box(.09, .02, .03, 'yellow', 0).put((1.22 + dx * .72, 2.35 + dy, -1.5 + dx * .7), (0, -.72, .9)) for dx, dy in ((-.36, .2), (-.36, -.15), (.36, .22), (.36, -.12))]] # a patch
    return out
def head(): # its middle is at 0
    out = [wobble(ball(1.4, 'yeti', 26, 18, (1.06, .97, 1)), .045, 1.2, 5)]
    out += [ball(.4, 'pink', 12, 7, (1.1, .8, .35)).put(on(s * .72, -.22, 1.31), (.1, s * -.72, 0)) for s in (-1, 1)] # cold cheeks
    out += [ball(.36, 'white', 16, 11, (1, 1.12, .55)).put(on(s * .34, .2, 1.27), (0, s * -.3, 0)) for s in (-1, 1)] # eyes
    # Somebody's Santa hat, far too small.
    out += [p.put((.42, 1.18, .05), (.05, 0, -.36)) for p in flat([lathe([(.74, .0), (.62, .3), (.38, .72), (.17, 1.05)], 'cloth', 16, 180), tube([(0, .95, 0), (.12, 1.22, 0), (.42, 1.28, 0), (.62, 1.0, 0)], [.2, .15, .11, .07], 'cloth', 9, 3, sharp=180), fluff(.72, .19, 'fur', 6, 18), pompom(.22, 'fur', 7).put((.66, .86, 0))])]
    return out + [wobble(ball(.5, 'snow', 10, 6, (1.3, .35, 1)), .04, 3).put((-.55, 1.2, .1), (0, 0, .3)), rod((-1.0, .95, .1), (-1.32, 1.42, .15), .035, 'bark', 5), rod((-1.18, 1.2, .12), (-1.12, 1.46, .1), .024, 'bark', 5)] # and twigs for hair
def pupils(): return [p for s in (-1, 1) for p in (ball(.17, 'eye', 12, 8, (1, 1.12, .5)).put(on(s * .32, .17, 1.45), (0, s * -.25, 0)), ball(.05, 'lamp', 6, 4).put(on(s * .32 + .035, .215, 1.535)))]
def lids(): return [lathe([(.0, .42), (.2, .37), (.34, .22), (.39, .0), (.36, -.02)], 'yeti2', 14, 180).put(on(s * .34, .24, 1.24), (-.25, s * -.3, s * .12)) for s in (-1, 1)] # half shut: he has had enough of all this singing
def brow(): return [tube([(-.42, -.1, .02), (-.15, .06, -.04), (.2, .07, -.02), (.44, -.04, .06)], [.07, .13, .12, .05], 'coal', 7, 2, sharp=180), ball(.1, 'snow', 7, 4, (1.6, .6, 1)).put((.05, .17, -.03))]
def nose(): return [carrot(.3, 1.35).put((0, 0, 0), (-H, 0, 0)), *[lathe([(.0, 0), (.02, .1), (0, .24)], 'needle2', 5, 60).put((x, .06, .02), (.6, 0, x * 3)) for x in (-.08, .02, .1)]]
def frown(): return [ball(.105, 'coal', 8, 6).put(on(a, -.52 - .3 * a * a, 1.4)) for a in (-.42, -.27, -.1, .1, .27, .42)]
def smile(): # a grin that is wider than his carrot
    return [ball(.44, 'dark', 16, 9, (1.35, .62, .4)).put(on(0, -.6, 1.25), (-.55, 0, 0)), ball(.27, 'pink', 10, 6, (1.3, .5, .4)).put(on(0, -.72, 1.34), (-.65, 0, 0)), *[ball(.12, 'coal', 8, 6).put(on(a, -.62 + .85 * a * a, 1.41)) for a in (-.66, -.54, .54, .66)], *[box(.17, .13, .1, 'white', .03).put(on(s * .2, -.45, 1.42), (-.35, s * -.15, 0)) for s in (-1, 1)]]
def ohh(): return [ball(.46, 'dark', 16, 11, (1, 1.1, .4)).put(on(0, -.46, 1.24), (-.45, 0, 0)), ball(.27, 'pink', 10, 6, (1.15, .55, .4)).put(on(0, -.62, 1.36), (-.55, 0, 0)), *[box(.17, .14, .1, 'white', .03).put(on(s * .08, -.21, 1.43), (-.25, 0, 0)) for s in (-1, 1)]]
def woozy(): return [tube([on(-.4, -.5, 1.4), on(-.24, -.42, 1.42), on(-.08, -.54, 1.42), on(.08, -.42, 1.42), on(.24, -.54, 1.42), on(.4, -.46, 1.4)], .065, 'coal', 7, 3, sharp=180), ball(.15, 'pink', 9, 6, (.9, 1.3, .5)).put(on(.12, -.6, 1.42), (-.4, 0, 0))]
def spirals(): # what his eyes look like when he sees stars
    return [tube([tuple(np.array(on(s * .32, .17, 1.475)) + np.array((s * -.0 + (.03 + .021 * k) * math.cos(k * .8 * s), (.03 + .021 * k) * 1.08 * math.sin(k * .8 * s), .0 + abs((.03 + .021 * k) * math.cos(k * .8 * s)) * .08))) for k in range(13)], .036, 'eye', 5, 2, sharp=180) for s in (-1, 1)]
def arm(): return [tube([(0, 0, 0), (0, -.5, .06), (0, -1.05, 0), (0, -1.5, 0)], [.2, .15, .15, .12], 'bark', 8, 2, sharp=180), rod((0, -.8, .02), (.34, -1.12, .1), .055, 'bark', 5), ball(.07, 'needle2', 6, 4, (1, 1.7, .6)).put((.38, -1.18, .1), (0, 0, .6))]
def fore(): return [tube([(0, 0, 0), (0, -.5, 0), (0, -1.0, 0)], [.13, .12, .13], 'bark', 8, 1, sharp=180), lathe([(.2, -.95), (.3, -.98), (.33, -1.12), (.27, -1.2)], 'fur', 13, 180), ball(.42, 'paint', 15, 10, (1, 1.15, .78)).put((0, -1.55, 0)), ball(.17, 'paint', 9, 6, (.9, 1.5, .9)).put((.38, -1.4, -.06), (0, 0, .7)), *[tube([(x, -1.72, -.31), (x * .9, -1.9, -.2)], .02, 'paint3', 4, 0) for x in (-.18, 0, .18)]]
def scarf(): # the very thing he always wanted
    around = [(1.33 * math.sin(a), .04 * math.sin(3 * a), -1.33 * math.cos(a)) for a in np.linspace(0, 2 * PI, 20, endpoint=False)]; s = tube(around, .3, 'red', 9, 0, closed=True, sharp=180); s = s.paint(lambda p, n, c: 'gold' if int((math.atan2(p[0], p[2]) + PI) / (2 * PI) * 20) % 3 == 0 else 'red')
    end = [box(.62, .32, .16, 'gold' if k % 2 else 'red', .06).put((.55 + .07 * k, -.35 - .3 * k, -1.42 - .13 * math.sin(k * .7) - .06 * k), (.22, -.25, .1)) for k in range(5)]
    return [s, ball(.34, 'red', 10, 7, (1.1, .9, .8)).put((.5, -.08, -1.4)), *end, *[rod((.7 + x, -1.72, -1.72), (.72 + x * 1.1, -1.95, -1.74), .025, 'gold', 4) for x in (-.2, 0, .2)]]
def tear(): return [lathe([(0, .3), (.05, .14), (.12, 0), (.1, -.1), (0, -.15)], 'ice', 9, 180)]

# ---------- his fort ----------
def block(): # one piece of the ring, 4.2 from the middle and .6 high: they fit next to each other
    a = 2.6 / 12; w = a * 4.2; s = _box(w * .985, .6, .74, 'yeti2', .07, 2)
    s = s.bend(lambda x, y, z: ((4.2 - z) * math.sin(x / 4.2), y + .3 + .012 * math.sin(7 * x + 5 * z), -(4.2 - z) * math.cos(x / 4.2) + 4.2)) # its front is at -z, its middle at 0
    return [s.soft(60), box(.5, .3, .03, 'ice', .012).put((0, .3, -.375))]
def cap(): return [wobble(_box(.95, .2, .82, 'snow', .09, 2), .035, 3, 4).put((0, .06, 0))]
def crenels(w, y, z, c, n): return [box(w / n * .56, .5, .6, c, .06).put((-w / 2 + w / n * (k + .5), y + .25, z)) for k in range(n)] + [wobble(box(w / n * .62, .14, .68, 'snow', .06), .03, 3, k).put((-w / 2 + w / n * (k + .5), y + .53, z)) for k in range(n)]
def bricks(w, h, z, n, seed, c='ice'): rnd = random.Random(seed); return [box(rnd.uniform(.4, .75), .26, .05, c if rnd.random() < .5 else 'white', .02).put((rnd.uniform(-w / 2 + .4, w / 2 - .4), rnd.uniform(.4, h - .3), z)) for _ in range(n)]
def rampart(): # 4 long, 3 high, one after the other
    return [box(4.02, 3.0, .9, 'yeti2', .05).put((0, 1.5, 0)), box(4.04, .22, 1.06, 'stone', .04).put((0, 2.98, 0)), *crenels(4, 3.08, -.12, 'yeti2', 4), *bricks(4, 3, -.46, 9, 3), wobble(box(4.1, .5, .9, 'snow', .2, 2), .08, 1.6, 2).put((0, .1, -.45))]
def cone(r, h, y, a='red', b='white', n=16): # a roof like a stick of candy, with snow on its brim
    s = lathe([(r, 0), (r * .52, h * .5), (0, h)], a, n, 30); s = s.paint(lambda p, q, c: b if int((math.atan2(p[0], p[2]) + PI) / (2 * PI) * n + p[1] / h * 5) % 4 < 2 else a)
    return [s.put((0, y, 0)), fluff(r * .97, .15, 'snow', 5, 16).put((0, y + .04, 0)), ball(.16, 'gold', 8, 6).put((0, y + h + .08, 0))]
def tower(): # 1.5 wide to all sides, 8 high
    out = [lathe([(1.62, -.1), (1.5, .3), (1.42, 4.3), (1.75, 4.7), (1.75, 5.1), (0, 5.1)], 'yeti2', 16, 45), wobble(lathe([(2.1, -.05), (1.75, .25), (1.45, .42)], 'snow', 14, 180), .07, 1.8)]
    for k in range(8): a = 2 * PI * k / 8; out.append(box(.62, .5, .3, 'yeti2', .05).put((1.6 * math.sin(a), 5.34, 1.6 * math.cos(a)), (0, a, 0)))
    for y, a in ((1.2, 2.6), (1.9, 3.6), (2.6, 2.9), (3.5, 3.5), (.8, 3.3), (2.2, 2.2), (3.2, 2.3), (1.5, 4.2), (3.0, 4.1)): r = 1.5 - y * .02; out.append(box(.6, .26, .06, 'ice' if y * 10 % 2 else 'white', .02).put((r * math.sin(a), y, r * math.cos(a)), (0, a, 0)))
    out += [lathe([(1.15, 5.0), (1.1, 6.0), (0, 6.0)], 'yeti2', 14, 45), *cone(1.5, 2.1, 5.95)]
    for a in (PI, PI - .9, PI + .9): out += [plate([(-.2, 0), (.2, 0), (.2, .5), (0, .74), (-.2, .5)], .1, 'window', .02, 1).put((1.13 * math.sin(a), 5.16, 1.13 * math.cos(a)), (0, a, 0))]
    out += [plate([(-.26, 0), (.26, 0), (.26, .7), (0, 1.0), (-.26, .7)], .12, 'window', .03, 1).put((0, 2.9, -1.45)), plate([(-.36, -.08), (.36, -.08), (.36, .76), (0, 1.16), (-.36, .76)], .1, 'white', .03, 1).put((0, 2.9, -1.41))]
    return out
def flag(): # flies from a tower: there is a snowman on it with an angry look
    cloth = plate([(0, .55), (.7, .6), (1.5, .5), (1.2, 0), (1.5, -.5), (.7, -.6), (0, -.55)], .05, 'purple', .0, 1).bend(lambda x, y, z: (x, y, z + .12 * math.sin(x * 4)))
    return [rod((0, -.9, 0), (0, 1.0, 0), .045, 'wood2', 6), cloth.put((.03, .4, 0)), *[ball(.24, 'white', 10, 6, (1, 1, .3)).put((.55, .4, .1 + s * .07)) for s in (-1, 1)], *[box(.17, .05, .03, 'coal', 0).put((.55 + q * .1, .5, .1 + s * .15), (0, 0, q * -.5)) for s in (-1, 1) for q in (-1, 1)], *[lathe([(.05, 0), (0, .2)], 'orange', 6, 60).put((.55, .4, .1 + s * .12), (s * H, 0, 0)) for s in (-1, 1)]]
def keep(): # the big house at the back, 16 wide
    out = [box(9, 6.2, 5, 'yeti2', .08).put((0, 3.1, 2.4)), box(9.3, .3, 5.3, 'stone', .05).put((0, 6.2, 2.4)), *[p.put((0, 6.25, 0)) for p in crenels(9, 0, .1, 'yeti2', 7)], *bricks(9, 6, -.12, 22, 5)]
    out += [box(3.2, 4.2, 3.2, 'yeti2', .06).put((0, 8.2, 2.8)), *[p.put((0, 0, 2.8)) for p in cone(2.6, 4.2, 10.3, 'purple', 'white', 16)]]
    arch = [(-.5, 0), (.5, 0), (.5, 1.1), (0, 1.75), (-.5, 1.1)]
    for x, y, s in ((-3.2, 2.2, 1), (3.2, 2.2, 1), (-1.7, 3.6, .8), (1.7, 3.6, .8), (0, 7.4, .9)): z = -.1 if y < 7 else 1.2; out += [plate([(a * s * 1.3, b * s * 1.16 - .12) for a, b in arch], .1, 'white', .03, 1).put((x, y, z)), plate([(a * s, b * s) for a, b in arch], .12, 'window', .02, 1).put((x, y, z - .04))]
    for x in (-5.4, 5.4): out += [lathe([(1.7, -.1), (1.55, 7.2), (1.9, 7.6), (1.9, 8.1), (0, 8.1)], 'yeti2', 14, 45).put((x, 0, 1.2)), *[p.put((x, 0, 1.2)) for p in cone(2.1, 3.6, 8.1)], plate([(a * .7, b * .7) for a, b in arch], .1, 'window', .02, 1).put((x, 5.6, -.42)), plate([(a * .7, b * .7) for a, b in arch], .1, 'window', .02, 1).put((x, 2.6, -.44))]
    return out + [wobble(box(17, .9, 2, 'snow', .4, 2), .2, .9).put((0, .2, -.6))]
def hoard(): # all the presents of the whole village
    rnd = random.Random(11); out = [wobble(lathe([(4.2, -.05), (3.4, .4), (1.9, 1.15), (.6, 1.6), (0, 1.7)], 'snow', 16, 180), .15, .9)]; colours = ['red', 'green', 'blue', 'yellow', 'purple', 'pink', 'mint', 'orange', 'white']; ribbons = ['yellow', 'white', 'red', 'white', 'yellow']
    for k in range(38):
        a = k * 2.4; q = (k / 38) ** .62; r = 3.6 * (1 - q) + .1; y = 1.75 * q ** 1.2 + .28; w, h, d = rnd.uniform(.6, 1.15), rnd.uniform(.5, .95), rnd.uniform(.6, 1.05); c = colours[k % 9]; b = ribbons[k % 5]; b = 'red' if b == c or c == 'white' else b
        out += group([box(w, h, d, c, .03), box(w * .22, h * 1.02, d * 1.02, b, 0), box(w * 1.02, h * 1.02, d * .22, b, 0), *[ball(.13, b, 6, 4, (1.5, .8, .8)).put((s * .14, h / 2 + .07, 0), (0, 0, s * .5)) for s in (-1, 1)]], (r * math.sin(a), y, r * math.cos(a) * .72), (rnd.uniform(-.25, .25), rnd.uniform(0, 6), rnd.uniform(-.25, .25)))
    return out + group([ball(.34, 'deer', 9, 6), ball(.24, 'deer', 8, 5).put((0, .44, 0)), *[ball(.09, 'deer', 6, 4).put((s * .17, .6, 0)) for s in (-1, 1)], ball(.09, 'deer2', 6, 4).put((0, .41, -.2)), *[ball(.12, 'deer', 6, 4).put((s * .28, .06, -.12)) for s in (-1, 1)]], (.3, 2.35, -.5)) # a teddy keeps watch
def parcel(): return [box(.62, .5, .62, 'paint', .03), box(.15, .51, .635, 'yellow', 0), box(.635, .51, .15, 'yellow', 0), *[ball(.12, 'yellow', 7, 5, (1.5, .8, .8)).put((s * .13, .31, 0), (0, 0, s * .5)) for s in (-1, 1)]]
def star5(): return [plate(star(5, 1, .48), .3, 'yellow', .09, 1), ball(.5, 'lamp', 8, 5, (1, 1, .42))]
def ruin(): # what is left of a wall once we are through
    rnd = random.Random(4); out = [wobble(lathe([(1.5, -.05), (1.1, .2), (.5, .42), (0, .5)], 'snow', 14, 180), .1, 1.5)]
    return out + [box(.7, .5, .6, 'yeti2', .07).put((rnd.uniform(-1.1, 1.1), rnd.uniform(.15, .45), rnd.uniform(-.8, .8)), (rnd.uniform(-.6, .6), rnd.uniform(0, 3), rnd.uniform(-.6, .6))) for _ in range(6)]
def sack(): return [wobble(lathe([(.0, 0), (.42, .02), (.55, .25), (.5, .6), (.28, .85), (.2, .92), (.34, 1.05), (0, .98)], 'cloth', 14, 180), .04, 2.5), tube([(.24 * math.sin(a), .91, .24 * math.cos(a)) for a in np.linspace(0, 2 * PI, 10, endpoint=False)], .04, 'yellow', 5, 0, closed=True, sharp=180)]


if __name__ == '__main__':
    toy('gi-body', body(), floor=0, deep=.4, rays=24); toy('gi-head', head(), deep=.35, rays=24)
    for n, make in dict(pupils=pupils, lids=lids, brow=brow, nose=nose, frown=frown, smile=smile, ohh=ohh, woozy=woozy, spirals=spirals, arm=arm, fore=fore, scarf=scarf, tear=tear).items(): toy('gi-' + n, make(), deep=.25, rays=16)
    toy('ft-block', block(), deep=.22, rays=12, step=.005); toy('ft-cap', cap(), deep=.2, rays=12); toy('ft-rampart', rampart(), floor=0, deep=.4, rays=16); toy('ft-tower', tower(), floor=0, deep=.45, rays=16); toy('ft-flag', flag(), deep=.2, rays=12)
    toy('ft-keep', keep(), floor=0, deep=.5, rays=16, step=.02); toy('ft-hoard', hoard(), floor=0, deep=.6, rays=24); toy('ft-parcel', parcel(), deep=.25, rays=12); toy('ft-star', star5(), deep=.15, rays=8); toy('ft-ruin', ruin(), floor=0, deep=.4, rays=12); toy('ft-sack', sack(), floor=0, deep=.4, rays=12)
    save('fort')
