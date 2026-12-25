"""The snowball fight: who throws, what they hide behind, what flies through the air, and the square around it. Run: python art/snow.py
Those who throw come in parts, each with its middle where it turns: js/snow/models.js puts them together and moves them. Everything looks to -z."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shape import *
import shape
from common import *

H = PI / 2
_box = box
def box(w, h, d, colour, r=.06, seg=1): return _box(w, h, d, colour, r, seg)
def toy(name, *parts, step=.004, **o):
    """As in shape.py, but on a grid: that packs a lot smaller, and nobody sees it."""
    shape.toy(name, *parts, **o); P, N, I, sh = shape._toys[name]; shape._toys[name] = (np.round(P / step) * step, np.round(N * 20) / 20, I, np.round(sh * 18) / 18)
def group(parts, at=(0, 0, 0), rot=(0, 0, 0), size=1): return [p.put(at, rot, size) for p in flat([parts])]
def rod(a, b, r, colour, n=6): return tube([a, b], r, colour, n, 0, sharp=180)
def around(r, n=14, wave=0, y=0, times=2): return [(r * math.sin(a), y + wave * math.sin(times * a), r * math.cos(a)) for a in np.linspace(0, 2 * PI, n, endpoint=False)]

# ---------- those who throw ----------
def coat(): # hips at 0, neck at .68
    out = [lathe([(.0, -.1), (.27, -.1), (.325, -.06), (.33, .02), (.3, .2), (.262, .42), (.215, .58), (.14, .67), (0, .69)], 'paint', 18, 180)]
    out += [fluff(.315, .058, 'fur', 2, 20).put((0, -.05, 0)), lathe([(.296, .125), (.318, .13), (.311, .205), (.286, .21)], 'hatblack', 18, 50), _box(.13, .11, .04, 'gold', .015, 2).put((0, .168, -.312)), box(.07, .055, .05, 'hatblack', .008).put((0, .168, -.316))]
    return out + [tube([(0, .6, -.2), (0, .42, -.262), (0, .23, -.3)], .042, 'fur', 7, 2, sharp=180), tube([(0, .11, -.314), (0, -.04, -.33)], .042, 'fur', 7, 1, sharp=180)]
def tunic(): # the one of the elves, with points at its hem
    out = [lathe([(.0, -.04), (.27, -.04), (.31, .02), (.295, .2), (.258, .42), (.212, .58), (.14, .67), (0, .69)], 'paint', 18, 180)]
    for x, y, z, a in ring(8, .29, -.0): out.append(plate([(-.115, .06), (.115, .06), (0, -.16)], .05, 'paint' if round(a * 8 / (2 * PI)) % 2 else 'paint3', .015, 1).put((x, y, z), (0, a, 0)))
    out += [lathe([(.288, .125), (.315, .13), (.308, .2), (.28, .205)], 'choc2', 18, 50), _box(.13, .11, .04, 'gold', .015, 2).put((0, .165, -.308)), box(.07, .055, .05, 'choc2', .008).put((0, .165, -.312))]
    return out + [ball(.034, 'gold', 8, 6, (1, 1, .6)).put((0, y, z)) for y, z in ((.3, -.29), (.42, -.268), (.53, -.235))]
def scarf(): # around the neck, in the colour of whoever wears it
    return [tube(around(.185, 14, .022), .078, 'paint', 8, 0, closed=True, sharp=180), ball(.075, 'paint2', 9, 6, (1.1, 1, .8)).put((.1, -.04, -.215)), tube([(.1, -.06, -.225), (.135, -.17, -.29), (.13, -.29, -.315)], [.05, .07, .078], 'paint', 7, 2, flat_=.42, sharp=60), box(.15, .035, .062, 'paint3', .01).put((.132, -.27, -.312), (.15, 0, 0))]
def tail(): # the end that flutters behind: it hangs from its own joint
    return [tube([(0, 0, 0), (0, -.02, .12), (0, -.035, .26), (0, -.03, .4)], [.045, .066, .075, .08], 'paint', 7, 2, flat_=.42, sharp=60)] + [box(.155, .06, .036, 'paint3', .01).put((0, -.034, z), (.05, 0, 0)) for z in (.3, .365)] + [rod((x, -.03, .4), (x * 1.2, -.034, .47), .012, 'paint3', 4) for x in (-.06, -.02, .02, .06)]
def head(): # the neck is at 0
    y = .235; out = [ball(.27, 'skin', 20, 14, (1.03, .97, .97)).put((0, y, 0)), ball(.052, 'red', 9, 7).put((0, y - .03, -.268)), *[ball(.056, 'pink', 9, 5, (1.2, .8, .35)).put((s * .165, y - .075, -.208), (0, s * -.62, 0)) for s in (-1, 1)]]
    out += [ball(.045, 'eye', 10, 8, (1, 1.3, .55)).put((s * .1, y + .045, -.243), (0, s * -.4, 0)) for s in (-1, 1)] + [ball(.015, 'lamp', 5, 4).put((s * .1 + .014, y + .068, -.265)) for s in (-1, 1)]
    out += [box(.085, .022, .025, 'wood2', .008).put((s * .102, y + .13, -.225), (.2, s * -.4, s * .14)) for s in (-1, 1)]
    return out + [ball(.265, 'wood2', 14, 9, (1.03, .85, .86)).put((0, y + .035, .05))] # hair at the back
def grin(): y = .235; return [ball(.066, 'dark', 11, 7, (1.25, .85, .3)).put((0, y - .125, -.232), (-.25, 0, 0)), box(.1, .026, .02, 'white', .006).put((0, y - .098, -.251), (-.25, 0, 0)), ball(.035, 'pink', 8, 5, (1.2, .6, .35)).put((0, y - .155, -.234))]
def beard(): # a false one, of cotton wool
    y = .235; return [blob([(0, y - .2, -.17, .13, 1.2, 1, .8), (-.12, y - .13, -.17, .1), (.12, y - .13, -.17, .1), (-.2, y - .04, -.11, .075), (.2, y - .04, -.11, .075), (0, y - .31, -.18, .085), (-.07, y - .26, -.18, .09), (.07, y - .26, -.18, .09)], 'fur', 420, .03), *[tube([(s * .01, y - .078, -.285), (s * .08, y - .07, -.285), (s * .15, y - .03, -.24)], [.036, .034, .012], 'fur', 6, 2, sharp=180) for s in (-1, 1)]]
def ears(): return [plate([(0, -.06), (.05, -.055), (.2, .1), (.03, .065), (0, .05)], .05, 'skin', .018, 2).put((s * .25, .24, .01), (0, 0 if s > 0 else PI, 0)) if s > 0 else plate([(0, .05), (-.03, .065), (-.2, .1), (-.05, -.055), (0, -.06)], .05, 'skin', .018, 2).put((-.25, .24, .01)) for s in (-1, 1)]
def arm(): return [tube([(0, .02, 0), (.0, -.16, 0), (.0, -.35, 0)], [.108, .1, .088], 'paint', 9, 2, sharp=180), fluff(.088, .034, 'fur', 5, 12).put((0, -.35, 0))]
def mitt(): return [ball(.092, 'paint', 11, 8, (1, 1.18, .8)).put((0, -.45, 0)), ball(.042, 'paint', 7, 5, (.9, 1.4, .9)).put((.08, -.42, -.02), (0, 0, .6)), lathe([(.078, -.405), (.092, -.385), (.08, -.365)], 'paint3', 11, 60)]
def leg(): return [tube([(0, .04, 0), (0, -.2, 0)], [.115, .105], 'knit', 9, 1, sharp=180), lathe([(.1, -.24), (.122, -.22), (.12, -.17), (.1, -.15)], 'fur', 11, 180), ball(.12, 'hatblack', 11, 7, (.95, .8, 1.4)).put((0, -.31, -.045)), lathe([(.105, -.31), (.11, -.2)], 'hatblack', 11, 60), box(.19, .035, .31, 'rubber', .015).put((0, -.385, -.05))]
def mound(): # what is left of somebody who was hit: a snowman with eyes
    out = [wobble(lathe([(.62, -.03), (.6, .06), (.55, .22), (.5, .42), (.4, .6), (.3, .7), (0, .74)], 'snow', 20, 180), .06, 2.6, 3), wobble(ball(.36, 'snow', 18, 12, (1.04, .95, 1)), .035, 3.2, 8).put((0, .94, 0))]
    out += [p.put((0, 0, 0)) for s in (-1, 1) for p in (ball(.088, 'white', 12, 8, (1, 1.12, .5)).put((s * .12, 1.0, -.315), (0, s * -.3, 0)), lathe([(.098, -.015), (.112, 0), (.1, .02)], 'snow', 12, 180).put((s * .12, 1.0, -.32), (-H, 0, s * -.0)))]
    for s in (-1, 1): out += [rod((s * .42, .5, -.1), (s * .66, .74, -.18), .03, 'bark', 6), rod((s * .6, .68, -.16), (s * .7, .68, -.24), .018, 'bark', 5)]
    return out + [tube([(-.075, .8, -.325), (0, .825, -.342), (.075, .8, -.325)], .016, 'coal', 6, 3), *[ball(.04, 'coal', 8, 6).put((0, y, z)) for y, z in ((.55, -.44), (.36, -.52))]]
def pupils(): return [ball(.045, 'eye', 10, 7, (1, 1.12, .5)).put((s * .115, 1.0, -.362), (0, s * -.3, 0)) for s in (-1, 1)] + [ball(.015, 'lamp', 5, 4).put((s * .115 + .015, 1.022, -.383)) for s in (-1, 1)]
def blower(): # what they get from the sleigh sometimes: blows a whole heap of snow
    out = [lathe([(.0, 0), (.13, .0), (.15, .04), (.15, .2), (.11, .28), (.1, .34)], 'red', 14, 50).put((0, 0, .1), (-H, 0, 0)), lathe([(.1, .3), (.105, .42), (.19, .62), (.2, .64), (.165, .62), (.09, .44)], 'yellow', 16, 60).put((0, 0, .1), (-H, 0, 0)), wobble(ball(.15, 'snow', 10, 7, (1, 1, .4)), .03, 5).put((0, 0, -.5))]
    return out + [box(.09, .16, .12, 'hatblack', .02).put((0, -.16, .0), (.2, 0, 0)), tube([(0, .13, .05), (0, .22, 0), (0, .22, -.12), (0, .12, -.17)], .024, 'hatblack', 7, 2, sharp=180), lathe([(.156, .1), (.16, .12), (.156, .14)], 'silver', 14, 40).put((0, 0, .1), (-H, 0, 0))]

# ---------- walls and what flies ----------
def brick(): return [_box(.5, .42, .5, 'snow', .075, 2).bend(lambda x, y, z: (x + .012 * math.sin(9 * y + 5 * z), y + .012 * math.sin(8 * x + 3 * z), z + .014 * math.sin(7 * y + 6 * x))).put((0, .21, 0)).soft(70)]
def cap(): return [wobble(ball(.31, 'snow', 12, 7, (.93, .26, .95)), .03, 5, 4).put((0, .02, 0))]
def crumb(): return [wobble(box(1, .85, .9, 'snow', .16, 1), .16, 1.7, 3).soft(40)]
def snowball(): return [wobble(ball(1, 'snow', 16, 11), .09, 2.4, 6)]
def iceball(): # like a cut gem, with frost inside
    g = ball(1, 'ice', 9, 6); g.sharp = 5; return [wobble(g, .1, 1.4, 2), ball(.55, 'white', 7, 5).put((.05, .05, 0)), *[lathe([(.14, 0), (.09, .2), (0, .42)], 'ice', 5, 10).put((.86 * math.sin(a) * math.cos(b), .86 * math.sin(b), .86 * math.cos(a) * math.cos(b)), (H - b, a, 0)) for a, b in ((.4, .2), (2.2, -.5), (3.9, .5), (5.2, -.2), (1.4, 1.0))]]
def giant(): # rolled through half the village
    out = [wobble(ball(1, 'snow', 26, 18), .11, 1.7, 9)]
    def stuck(p, a, b, r=.93): return group(p, (r * math.sin(a) * math.cos(b), r * math.sin(b), r * math.cos(a) * math.cos(b)), (H - b, a, 0))
    out += stuck([carrot(.1, .5)], PI, .3) + stuck(holly(.45), 1.2, .5) + stuck([rod((0, 0, 0), (.05, .42, 0), .035, 'bark'), rod((.03, .22, 0), (.2, .4, .05), .02, 'bark', 5)], 4.6, .2) + stuck([rod((0, 0, 0), (-.06, .34, .03), .03, 'bark')], .1, -.3)
    out += stuck([ball(.17, 'cloth', 9, 6, (1, 1.3, .6)), lathe([(.13, -.2), (.16, -.16), (.13, -.1)], 'fur', 9, 180)], 2.6, .75) + stuck([ball(.09, 'coal', 7, 5)], 2.9, -.35, .97) + stuck([ball(.09, 'coal', 7, 5)], 3.6, .45, .97) + stuck([lathe([(.12, 0), (.14, .1), (.06, .22), (0, .24)], 'wood2', 8, 40)], 5.6, .7)
    return out
def splat(): # stays where a ball has burst
    rnd = random.Random(8); out = [wobble(ball(.2, 'snow', 14, 7, (1, 1, .34)), .05, 6, 2)]
    for k in range(9): a = k * 2 * PI / 9 + rnd.uniform(-.2, .2); r = rnd.uniform(.2, .33); s = rnd.uniform(.04, .085); out.append(ball(s, 'snow', 7, 4, (1.5, 1, .45)).put((r * math.cos(a), r * math.sin(a), 0), (0, 0, a)))
    return out
def heap(): # at both ends of a wall, and what you mend it with
    return [wobble(lathe([(1.0, -.05), (.9, .06), (.72, .2), (.45, .37), (.2, .47), (0, .5)], 'snow', 20, 180), .09, 2, 5)]
def stash(): # a heap of spare snow, with a shovel in it
    out = [wobble(lathe([(.5, -.03), (.44, .05), (.33, .17), (.18, .28), (0, .33)], 'snow', 14, 180), .05, 4, 2)]
    return out + [ball(.12, 'snow', 10, 7).put(p) for p in ((.36, .1, -.2), (.44, .1, .06), (.24, .1, -.36))]
def shovel(): return [rod((0, .18, 0), (0, .98, 0), .024, 'wood', 6), tube([(-.09, 1.02, 0), (.09, 1.02, 0)], .026, 'red', 6, 0, sharp=180), rod((0, .9, 0), (0, 1.02, 0), .03, 'red', 6), plate([(-.13, .24), (.13, .24), (.13, -.02), (.08, -.12), (-.08, -.12), (-.13, -.02)], .03, 'red', .012, 1)]
def banner(): # whose wall this is
    out = [rod((0, 0, 0), (0, 1.95, 0), .032, 'wood', 7), ball(.065, 'gold', 9, 6).put((0, 1.98, 0))]
    cloth = plate([(.0, .26), (.36, .27), (.72, .24), (.6, 0), (.72, -.24), (.36, -.27), (0, -.26)], .035, 'paint', .012, 1).bend(lambda x, y, z: (x, y, z + .05 * math.sin(x * 8))).put((.03, 1.62, 0))
    return out + [cloth, *[ball(.022, 'gold', 6, 4).put((.0, y, -.035)) for y in (1.84, 1.4)]]
def badge_santa(): return [q.put((.36, 1.6, s * .05 - .02), (0, 0 if s < 0 else PI, 0)) for s in (-1, 1) for q in (plate([(-.17, -.08), (.17, -.08), (.08, .1), (-.09, .17), (-.15, .08), (-.09, .07)], .03, 'red', .01, 1), box(.4, .075, .05, 'fur', .02).put((0, -.1, 0)), ball(.045, 'fur', 7, 5).put((-.15, .06, -.01)))]
def badge_elf(): return [q.put((.36, 1.6, s * .05 - .02), (0, 0 if s < 0 else PI, 0)) for s in (-1, 1) for q in (plate([(-.17, -.08), (.17, -.08), (.05, .2), (-.02, .21)], .03, 'yellow', .01, 1), plate([(-.2, -.06), (.2, -.06), (.13, -.15), (.05, -.08), (0, -.15), (-.05, -.08), (-.13, -.15)], .045, 'red', .01, 1), ball(.042, 'gold', 7, 5).put((.015, .22, -.01)))]

# ---------- trees ----------
def fir(): # bends under its snow
    lean = lambda s: s.bend(lambda x, y, z: (x, y, z - .035 * y * y))
    out = [tube([(0, -.1, 0), (0, 1.0, -.03), (0, 2.6, -.2)], [.17, .13, .07], 'bark', 8, 2, sharp=60)]
    for y, r, h, n, c in ((.85, 1.02, 1.05, 8, 'needle3'), (1.55, .86, 1.0, 7, 'needle'), (2.2, .66, .9, 7, 'needle2'), (2.8, .45, .8, 6, 'needle')): out += [lean(p) for p in flat([boughs(y, r, h, n, c, turn=y)])]
    return out + [lean(p) for p in flat([snowed(.85, 1.02, 1.05, 8, .85, .5)])]
def load(): # all the snow that slides off it: its middle is where it lies
    lean = lambda s: s.bend(lambda x, y, z: (x, y, z - .035 * y * y)); out = []
    for y, r, h, n in ((1.55, .86, 1.0, 7), (2.2, .66, .9, 7), (2.8, .45, .8, 6)): out += [lean(p) for p in flat([snowed(y, r * 1.04, h, n, y, .95)])]
    return [p.put((0, -2.6, 0)) for p in out + [wobble(ball(.3, 'snow', 12, 8, (1, .8, 1)), .05, 4).put((0, 3.5, -.42)), wobble(ball(.4, 'snow', 12, 8, (1.1, .6, .9)), .06, 3).put((.1, 2.75, -.62)), wobble(ball(.36, 'snow', 12, 8, (1.1, .6, .9)), .06, 3, 4).put((-.3, 2.25, -.62))]]

# ---------- the sleigh ----------
def sleigh(): # flies to -z, 2.2 long; a penguin holds the reins
    side = lambda s: plate([(-1.0, .2), (-1.12, .72), (-.86, .8), (-.55, .5), (.25, .46), (.62, .85), (.95, .92), (.98, .62), (.7, .16), (-.6, .1)], .09, 'red', .03, 2).put((s * .44, 0, 0), (0, H, 0))
    out = [side(-1), side(1), box(.86, .08, 1.7, 'darkred', .03).put((0, .18, 0)), box(.84, .62, .08, 'red', .03).put((0, .6, .85), (.25, 0, 0)), box(.84, .5, .08, 'red', .03).put((0, .45, -.95), (-.2, 0, 0)), box(.8, .1, .36, 'velvet', .04, 2).put((0, .42, -.35))]
    for s in (-1, 1): out += [tube([(s * .4, -.14, .95), (s * .4, -.16, -.6), (s * .4, -.1, -1.1), (s * .4, .16, -1.35), (s * .4, .36, -1.25)], .035, 'gold', 6, 3, sharp=180), *[rod((s * .4, -.14, z), (s * .42, .16, z), .026, 'gold', 5) for z in (-.6, 0, .6)], tube([(s * .49, .84, -.98), (s * .49, .5, -.5), (s * .49, .48, .3), (s * .49, .9, .72), (s * .49, .95, .98)], .03, 'gold', 6, 3, sharp=180)]
    for k in range(9): out.append(ball(.045, ['bulbr', 'bulby', 'bulbg', 'bulbb'][k % 4], 6, 4).put((.5 if k % 2 else -.5, .33, -.85 + k * .2)))
    p = [lathe([(.16, .0), (.24, .06), (.3, .25), (.28, .45), (.2, .62)], 'black', 12, 180), ball(.21, 'black', 12, 9).put((0, .76, 0)), ball(.27, 'white', 10, 7, (.84, 1.1, .5)).put((0, .32, -.19)), *[ball(.1, 'white', 8, 5, (1, 1.15, .5)).put((s * .08, .77, -.155), (0, s * .35, 0)) for s in (-1, 1)], *[ball(.03, 'eye', 6, 5).put((s * .07, .79, -.205)) for s in (-1, 1)], lathe([(.055, 0), (.04, .06), (0, .13)], 'orange', 7, 50).put((0, .72, -.19), (-H, 0, 0)), tube(around(.2, 12, .015, .6), .06, 'green', 7, 0, closed=True, sharp=180)]
    p += [tube([(s * .26, .5, 0), (s * .3, .42, -.16), (s * .2, .4, -.32)], [.05, .075, .035], 'black', 6, 2, flat_=.45, sharp=180) for s in (-1, 1)] + [lathe([(.17, .0), (.13, .1), (.07, .2), (0, .27)], 'cloth', 10, 60).put((0, .92, 0), (0, 0, .15)), fluff(.17, .045, 'fur', 3, 14).put((0, .92, 0), (0, 0, .15)), ball(.055, 'fur', 7, 5).put((-.05, 1.2, 0))]
    out += group(p, (0, .42, -.4)); out += [tube([(s * .18, .82, -.72), (s * .2, .7, -1.4), (s * .16, .72, -2.0)], .012, 'choc2', 4, 2) for s in (-1, 1)]
    return out
def deer(): # in full gallop, in front of the sleigh
    out = [loft([((0, .62, z), r, r * k) for z, r, k in ((.42, .1, 1), (.34, .2, 1.05), (0, .21, 1.0), (-.3, .23, 1.1), (-.42, .15, 1))], 'deer', 12)] if False else [ball(.25, 'deer', 14, 9, (.86, .92, 1.75)).put((0, .66, 0)), ball(.18, 'deer2', 10, 6, (.85, .75, 1.7)).put((0, .55, -.02))]
    out += [tube([(0, .74, -.33), (0, 1.0, -.46), (0, 1.16, -.5)], [.15, .11, .1], 'deer', 9, 2, sharp=180), ball(.15, 'deer', 12, 8, (.92, .95, 1.15)).put((0, 1.24, -.55)), ball(.1, 'deer2', 10, 7, (1, .85, 1.2)).put((0, 1.18, -.7)), ball(.055, 'nose', 9, 7).put((0, 1.22, -.82))]
    out += [ball(.026, 'eye', 6, 5, (1, 1.3, 1)).put((s * .115, 1.29, -.63)) for s in (-1, 1)] + [ball(.07, 'deer2', 7, 4, (1.4, .7, .4)).put((s * .17, 1.31, -.48), (0, 0, s * .4)) for s in (-1, 1)]
    for s in (-1, 1): out += [p.put((s * .06, 1.36, -.5), (0, 0, 0), .42) for p in flat([antler(s)])]
    for s in (-1, 1): out += [tube([(s * .13, .58, -.3), (s * .14, .34, -.52), (s * .14, .24, -.78)], [.07, .05, .036], 'deer', 7, 2, sharp=180), tube([(s * .13, .58, .32), (s * .14, .36, .58), (s * .14, .3, .84)], [.085, .05, .036], 'deer', 7, 2, sharp=180), ball(.05, 'hoof', 6, 4, (1, .8, 1.3)).put((s * .14, .22, -.82)), ball(.05, 'hoof', 6, 4, (1, .8, 1.3)).put((s * .14, .29, .88))]
    return out + [ball(.07, 'white', 7, 5).put((0, .76, .46)), lathe([(.225, -.03), (.245, 0), (.225, .03)], 'red', 14, 180).put((0, .67, -.2), (H, 0, 0)), *[ball(.03, 'gold', 6, 4).put((.225 * math.sin(a) * 1.02, .67 + .24 * math.cos(a), -.2)) for a in (-1.2, -.6, .6, 1.2)]]
def gift(): # hangs under the sleigh; hit it
    return [_box(.92, .74, .92, 'paint', .05, 2).put((0, -.37, 0)), _box(1.0, .2, 1.0, 'paint3', .05, 2).put((0, -.06, 0)), box(.2, .8, .96, 'yellow', .02).put((0, -.38, 0)), box(.96, .8, .2, 'yellow', .02).put((0, -.38, 0)), box(.21, .215, 1.03, 'yellow', .02).put((0, -.055, 0)), box(1.03, .215, .21, 'yellow', .02).put((0, -.055, 0)), *group(bow(.95, 'yellow'), (0, .04, 0), (0, .3, 0))]

# ---------- the square ----------
def fountain(): # frozen over, with icicles
    out = [lathe([(1.75, -.1), (1.72, .1), (1.62, .16), (1.62, .5), (1.75, .54), (1.75, .66), (1.42, .66), (1.4, .4), (0, .4)], 'stone', 24, 45), lathe([(1.4, .47), (.9, .5), (0, .5)], 'ice', 22, 180), lathe([(.34, .4), (.26, .55), (.2, 1.2), (.3, 1.32), (.78, 1.5), (.84, 1.62), (.7, 1.6), (0, 1.52)], 'stone', 16, 45), lathe([(.16, 1.5), (.12, 1.9), (.2, 2.0), (.42, 2.12), (.45, 2.2), (0, 2.16)], 'stone2', 14, 45)]
    out += [lathe([(1.77, .64), (1.74, .76), (1.58, .8), (1.42, .75), (1.4, .64)], 'snow', 24, 180), wobble(lathe([(.86, 1.6), (.78, 1.72), (.4, 1.8), (.1, 1.82)], 'snow', 16, 180), .04, 3), wobble(ball(.42, 'snow', 14, 8, (1.05, .62, 1.05)), .04, 4).put((0, 2.3, 0))]
    rnd = random.Random(3)
    for k in range(20): a = 2 * PI * k / 20 + rnd.uniform(-.08, .08); L = rnd.uniform(.28, .85); out.append(lathe([(.05, 0), (.036, -L * .5), (0, -L)], 'ice', 6, 60).put((.8 * math.sin(a), 1.56, .8 * math.cos(a))))
    for k in range(10): a = 2 * PI * k / 10; L = rnd.uniform(.2, .42); out.append(lathe([(.035, 0), (.02, -L * .5), (0, -L)], 'ice', 5, 60).put((.42 * math.sin(a), 2.16, .42 * math.cos(a))))
    return out
def lamp():
    out = [lathe([(.24, -.05), (.2, .14), (.1, .28), (.075, 1.2), (.11, 1.26), (.075, 1.34), (.06, 2.95), (.13, 3.05)], 'iron', 8, 45), *group(bow(.7, 'red'), (0, 2.35, -.07), (-H, 0, 0)), wobble(lathe([(.44, -.05), (.36, .08), (.18, .15)], 'snow', 10, 180), .03, 4)]
    return out + [box(.36, .46, .36, 'lamp', .04).put((0, 3.28, 0)), *[box(.04, .48, .04, 'iron', 0).put((x * .185, 3.28, z * .185)) for x in (-1, 1) for z in (-1, 1)], lathe([(.34, 3.5), (.27, 3.6), (.07, 3.76), (0, 3.8)], 'iron', 8, 40), wobble(ball(.28, 'snow', 9, 6, (1, .5, 1)), .02, 4).put((0, 3.66, 0))]
def stall(): # hot chestnuts
    out = [box(2.6, .9, 1.3, 'wood', .04).put((0, .45, 0)), box(2.8, .1, 1.55, 'wood2', .03).put((0, .93, 0)), *[box(.36, .78, .04, 'wood2', .01).put((x, .44, -.67)) for x in (-1.05, -.63, -.21, .21, .63, 1.05)]]
    out += [rod((x, .9, z), (x, 2.3, z), .045, 'wood2', 6) for x in (-1.25, 1.25) for z in (-.6, .6)]
    for k in range(7): x = -1.35 + .45 * k; out.append(plate([(-.225, 0), (.225, 0), (.225, 1.75), (-.225, 1.75)], .06, 'red' if k % 2 else 'white', .01, 1).put((x, 2.12, -1.02), (H - .42, 0, 0))); out.append(plate([(-.225, .02), (.225, .02), (.225, -.14), (0, -.26), (-.225, -.14)], .05, 'red' if k % 2 else 'white', .01, 1).put((x, 2.14, -1.0)))
    out += [wobble(box(3.2, .16, 1.25, 'snow', .07, 2), .05, 1.6).put((0, 2.72, .28), (-.42, 0, 0)), box(2.5, 1.3, .06, 'wood', .01).put((0, 1.6, .62)), ball(.13, 'lamp', 8, 6).put((0, 2.02, -.3))]
    out += [lathe([(.3, 0), (.34, .16), (.3, .18), (.0, .12)], 'iron', 14, 50).put((-.7, .98, -.2)), *[ball(.07, 'choc', 7, 5).put((-.7 + .16 * math.sin(k * 2.4) * (k % 3) / 2, 1.13, -.2 + .16 * math.cos(k * 2.4) * (k % 3) / 2)) for k in range(9)]]
    return out + [_box(.34, .3, .34, 'green', .03, 1).put((.75, 1.13, -.25), (0, .4, 0)), *[p for x, c in ((.2, 'red'), (.38, 'blue'), (.02, 'yellow')) for p in (lathe([(.06, 0), (.075, .15), (.065, .15), (.0, .13)], c, 9, 50).put((x, .98, -.42)),)]]
def church(): # far away, and higher than everything else
    out = [box(4.2, 3.6, 6.5, 'cream', .08).put((0, 1.8, 2.2)), plate([(-2.4, 0), (2.4, 0), (0, 2.6)], 6.8, 'brick2', .05, 1).put((0, 3.55, 2.2)), *[box(3.55, .28, 7.0, 'snow', .1, 2).put((s * 1.24, 4.98, 2.2), (0, 0, -s * .825)) for s in (-1, 1)]]
    out += [box(2.6, 7.4, 2.6, 'cream', .08).put((0, 3.7, -1.7)), box(2.9, .3, 2.9, 'stone', .06).put((0, 7.4, -1.7)), box(2.8, .24, 2.8, 'stone', .05).put((0, 5.1, -1.7)), lathe([(2.0, 0), (1.3, 1.2), (.55, 3.6), (0, 5.4)], 'needle3', 4, 20).put((0, 7.5, -1.7), (0, PI / 4, 0)), lathe([(1.12, 1.8), (1.0, 2.0), (.55, 3.75), (0, 5.55)], 'snow', 4, 20).put((.0, 7.52, -1.7), (0, PI / 4, 0), (1.04, 1, 1.04)), plate(star(5, .5, .22), .14, 'gold', .04, 1).put((0, 13.2, -1.7))]
    arch = [(-.42, 0), (.42, 0), (.42, 1.0), (.25, 1.35), (0, 1.5), (-.25, 1.35), (-.42, 1.0)]
    out += [plate(arch, .12, 'window', .02, 1).put((0, 5.5, z)) for z in (-3.02, -.38)] + [plate([(x * 1.9, y * 1.5) for x, y in arch], .12, 'wood2', .03, 1).put((0, 0, -3.02)), lathe([(0, 0), (.62, 0), (.7, .06), (.6, .1), (0, .1)], 'white', 20, 40).put((0, 4.2, -3.0), (-H, 0, 0)), box(.06, .42, .06, 'black', 0).put((0, 4.36, -3.13)), box(.3, .06, .06, 'black', 0).put((.12, 4.2, -3.13))]
    return out + [plate(arch, .12, 'window', .02, 1).put((s * 2.12, 1.2, z), (0, H, 0)) for s in (-1, 1) for z in (.6, 2.4, 4.2)]
def penguin(): # they watch, and hop when something happens
    out = [lathe([(.16, .04), (.26, .09), (.33, .28), (.31, .5), (.23, .68)], 'black', 13, 180), ball(.24, 'black', 13, 9).put((0, .86, 0)), ball(.3, 'white', 11, 8, (.84, 1.12, .5)).put((0, .37, -.21)), *[ball(.115, 'white', 9, 6, (1, 1.15, .5)).put((s * .09, .87, -.18), (0, s * .35, 0)) for s in (-1, 1)], *[ball(.034, 'eye', 7, 5).put((s * .08, .895, -.235)) for s in (-1, 1)], lathe([(.06, 0), (.045, .07), (0, .14)], 'orange', 8, 50).put((0, .82, -.21), (-H, 0, 0))]
    for s in (-1, 1): out += [tube([(s * .3, .6, 0), (s * .44, .5, -.05), (s * .5, .34, -.08)], [.05, .085, .04], 'black', 7, 2, flat_=.4, sharp=180), ball(.12, 'orange', 8, 5, (.8, .35, 1.25)).put((s * .13, .04, -.12))]
    return out + [tube(around(.235, 12, .018, .68), .068, 'paint', 7, 0, closed=True, sharp=180), tube([(.14, .66, -.2), (.2, .52, -.3), (.19, .38, -.33)], [.045, .062, .065], 'paint', 6, 2, flat_=.4, sharp=60), lathe([(.2, .0), (.17, .1), (.1, .17), (0, .19)], 'paint2', 12, 180).put((0, 1.0, 0)), fluff(.2, .045, 'fur', 3, 14).put((0, 1.0, 0)), pompom(.075, 'fur', 5).put((0, 1.23, 0))]
def bench(): return [*[box(1.7, .07, .16, 'wood', .02).put((0, .46, z)) for z in (-.2, 0, .2)], *[box(1.7, .16, .06, 'wood', .02).put((0, y, .33), (.18, 0, 0)) for y in (.66, .88)], *[tube([(x, 0, -.26), (x, .42, -.24), (x, .44, .26), (x, .98, .38)], .035, 'iron', 6, 0, sharp=60) for x in (-.7, .7)], rod((-.7, .42, .26), (-.72, 0, .32), .035, 'iron'), rod((.7, .42, .26), (.72, 0, .32), .035, 'iron'), wobble(box(1.5, .14, .5, 'snow', .06, 2), .04, 3).put((0, .55, 0))]


if __name__ == '__main__':
    for n, make in dict(coat=coat, tunic=tunic, scarf=scarf, tail=tail, head=head, grin=grin, beard=beard, ears=ears, arm=arm, mitt=mitt, leg=leg, pupils=pupils).items(): toy('sn-' + n, make(), deep=.3, rays=24, reach=.6)
    toy('sn-mound', mound(), floor=0, deep=.45); toy('sn-blower', blower(), deep=.35, rays=24)
    toy('sn-brick', brick(), deep=.18, rays=12, others=()); toy('sn-cap', cap(), deep=.15, rays=12); toy('sn-crumb', crumb(), deep=.25, rays=12); toy('sn-ball', snowball(), deep=.25, rays=12, step=.01); toy('sn-ice', iceball(), deep=.2, rays=12, step=.01); toy('sn-giant', giant(), deep=.4, rays=24, step=.01); toy('sn-splat', splat(), deep=.25, rays=12)
    toy('sn-heap', heap(), deep=.3, rays=16, floor=0); toy('sn-stash', stash(), deep=.4, floor=0); toy('sn-shovel', shovel(), deep=.3, rays=12); toy('sn-banner', banner(), deep=.3, rays=16); toy('sn-santa', badge_santa(), deep=.2, rays=12); toy('sn-elf', badge_elf(), deep=.2, rays=12)
    toy('sn-fir', fir(), floor=0, deep=.6, step=.008); toy('sn-load', load(), deep=.4, step=.008); toy('sn-sleigh', sleigh(), deep=.45, step=.006); toy('sn-deer', deer(), deep=.45); toy('sn-gift', gift(), deep=.35)
    toy('sn-fountain', fountain(), floor=0, deep=.5, step=.008); toy('sn-lamp', lamp(), floor=0, deep=.4, rays=24, reach=.8); toy('sn-stall', stall(), floor=0, deep=.5, step=.008); toy('sn-church', church(), floor=0, deep=.5, step=.02); toy('sn-penguin', penguin(), floor=0, deep=.45, keep=.6); toy('sn-bench', bench(), floor=0, deep=.45)
    save('snow')
