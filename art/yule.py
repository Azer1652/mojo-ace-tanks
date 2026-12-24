"""Yule Nukem: toys that have gone mad, what you shoot them with, and what lies on the floor. Run: python art/yule.py
The game photographs these from eight sides and only shows the tiny pictures, so big shapes and strong colours count, and details do not."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shape import *
import common
from common import bow, holly, fluff, pompom, stripes, gem_star, icing, crown_band


def egg(rx, ry, rz, colour, at=(0, 0, 0), n=14, m=9): return ball(1, colour, n, m).put(size=(rx, ry, rz)).put(at)
def rod(a, b, r, colour, n=8): return tube([a, tuple((np.array(a) + np.array(b)) / 2), b], r, colour, n, 2, sharp=180, caps=.6)
def key(s=1):
    """The key in the back of everything that has to be wound up. It sticks out along +z."""
    loop = lambda d: tube([(d * (.17 + .15 * math.cos(a)), .13 * math.sin(a), .3) for a in np.linspace(0, 2 * PI, 11, endpoint=False)], .045, 'gold', 5, 0, closed=True, sharp=180)
    return [p.put(size=s) for p in (rod((0, 0, 0), (0, 0, .3), .05, 'brass', 6), loop(-1), loop(1))]
def glare(x, y, z, r, tilt=.45, colour='white', pupil='eye', size=.42):
    """Two eyes that do not like you, with eyebrows to match."""
    out = []
    for d in (-1, 1): out += [egg(r, r * 1.1, r * .6, colour, (d * x, y, z), 10, 7), ball(r * size, pupil, 7, 5, (1, 1, .6)).put((d * (x - r * .2), y - r * .1, z - r * .5)), box(r * 2.5, r * .6, r * .7, 'black', r * .15, 1).put((d * x, y + r * 1.0, z - r * .28), (0, 0, d * tilt))]
    return out
def teeth(w, h, n, at, gap=.018, colour='white'):
    """A row of big square teeth."""
    k = w / n; return [box(w + .05, h + .05, .05, 'choc2', .015, 1).put((at[0], at[1], at[2] + .02)), *[box(k - gap, h, .05, colour, .012, 1).put((at[0] - w / 2 + (i + .5) * k, at[1], at[2] - .015)) for i in range(n)]]


# ---------- the wind-up soldier ----------
def soldier_body():
    coat = lathe([(0, -.04), (.3, -.04), (.33, .0), (.27, .16), (.29, .38), (.27, .52), (.12, .6), (0, .6)], 'red', 14, 50).put(size=(1, 1, .82))
    belts = [plate([(-.045, -.3), (.045, -.3), (.045, .3), (-.045, .3)], .04, 'white', .01, 1).put((0, .3, -.235), (0, 0, d * .62)) for d in (-1, 1)]
    return [coat, *belts, ball(.06, 'gold', 8, 5).put((0, .3, -.27)), lathe([(.3, .0), (.335, .02), (.335, .1), (.3, .12)], 'white', 14, 50).put(size=(1, 1, .84)), box(.13, .1, .05, 'gold', .015, 1).put((0, .06, -.29)), *[lathe([(.15, -.03), (.16, .02), (.1, .08), (0, .09)], 'gold', 10, 50).put((d * .3, .5, 0)) for d in (-1, 1)], *[k.put((0, .32, .22)) for k in key(1.05)]]
def soldier_head():
    hat = blob([(0, .42, .02, .27, 1, 1, .95), (0, .6, .02, .28, 1, .9, .95), (0, .74, .03, .24, 1, .7, .95)], 'hatblack', 260, .06)
    return [lathe([(0, 0), (.2, 0), (.25, .08), (.25, .28), (.2, .34), (0, .35)], 'skin', 14, 60), hat, box(.24, .16, .04, 'gold', .03, 1).put((0, .5, -.27), (.05, 0, 0)), tube([(-.24, .34, -.06), (-.2, .1, -.2), (0, .02, -.25), (.2, .1, -.2), (.24, .34, -.06)], .02, 'gold', 5, 2), rod((.2, .55, 0), (.27, .95, .04), .055, 'bulbr', 6), *glare(.1, .24, -.2, .07, .5), *teeth(.24, .075, 5, (0, .1, -.225)), *[ball(.05, 'pink', 7, 4, (1, .8, .4)).put((d * .19, .15, -.17)) for d in (-1, 1)], ball(.035, 'berry', 6, 4).put((0, .18, -.25))]
def soldier_leg(): return [rod((0, .03, 0), (0, -.34, 0), .115, 'blue', 9), box(.022, .34, .03, 'gold', .005, 1).put((.115, -.17, 0)), lathe([(.13, -.36), (.14, -.2), (.13, -.18)], 'black', 9, 50), box(.23, .15, .37, 'black', .05, 1).put((0, -.43, -.06))]
def soldier_arm(): return [rod((0, .02, 0), (0, -.3, 0), .09, 'red', 8), lathe([(.1, -.34), (.125, -.32), (.125, -.24), (.1, -.22)], 'white', 9, 50), ball(.09, 'white', 8, 6).put((0, -.4, 0))]
def popgun(): # held at the origin, pointing at -z
    return [rod((0, 0, .32), (0, .02, -.12), .055, 'wood', 7), box(.1, .2, .14, 'wood', .03, 1).put((0, -.05, .36)), lathe([(0, 0), (.06, 0), (.06, .5), (.1, .62), (.075, .63), (.045, .55), (0, .5)], 'steel', 10, 40).put((0, .03, -.05), (-PI / 2, 0, 0)), *[lathe([(.065, k), (.085, k + .01), (.085, k + .05), (.065, k + .06)], 'gold', 9, 50).put((0, .03, -.05), (-PI / 2, 0, 0)) for k in (.08, .36)], ball(.062, 'wood2', 7, 5).put((0, .03, -.66))]


# ---------- the jack-in-the-box ----------
def jack_box():
    s = .46; sides = []
    for k in range(4): sides += [p.put((0, 0, 0), (0, k * PI / 2, 0)) for p in (box(.78, .7, .05, ('purple', 'mint')[k % 2], .03, 1).put((0, .42, -s + .05)), plate(star(5, .25, .11), .05, 'yellow', .012, 1).put((0, .42, -s + .0)))]
    edges = [box(.09, .86, .09, 'gold', .025, 1).put((x * s, .43, z * s)) for x in (-1, 1) for z in (-1, 1)] + [q for y in (.045, .82) for q in (*[box(.92, .09, .09, 'gold', .025, 1).put((0, y, z * s)) for z in (-1, 1)], *[box(.09, .09, .92, 'gold', .025, 1).put((x * s, y, 0)) for x in (-1, 1)])]
    return [*sides, *edges, box(.84, .06, .84, 'dark', .01, 1).put((0, .06, 0)), rod((s, .45, 0), (.66, .45, 0), .04, 'brass', 6), rod((.64, .45, 0), (.64, .22, 0), .035, 'brass', 6), ball(.075, 'red', 8, 5).put((.68, .22, 0))]
def jack_lid(): return [box(1.0, .1, 1.0, 'purple', .03, 1).put((0, .04, -.5)), plate(star(5, .26, .12), .05, 'yellow', .012, 1).put((0, .1, -.5), (-PI / 2, 0, 0))] # hinged at the back, at the origin
def jack_spring(): # one metre high; the game stretches it
    return [lathe([(0, 0)] + [((.27 if k % 2 else .2), k / 12) for k in range(13)] + [(0, 1)], 'orange', 12, 40, per=0).paint(lambda p, n, c: 'yellow' if int(p[1] * 6) % 2 else 'red')]
def jack_head():
    horns = []
    for a, c in ((-1.15, 'red'), (1.15, 'green'), (0, 'purple')):
        q = [(0, .5, 0), (math.sin(a) * .28, .78 - .06 * abs(a), .06), (math.sin(a) * .56, .74 - .1 * abs(a), .1), (math.sin(a) * .68, .48 + (.2 if a == 0 else 0), .12)] if a else [(0, .5, .05), (0, .8, .16), (0, .86, .42), (0, .66, .56)]
        horns += [tube(q, [.24, .2, .13, .06], c, 9, 3, sharp=180), ball(.09, 'gold', 8, 5).put(q[-1])]
    collar = [plate([(.0, 0), (.13, -.12), (0, -.34), (-.13, -.12)], .05, ('yellow', 'green')[k % 2], .015, 1).put((0, 0, -.2), (-.75, 0, 0)).put(rot=(0, k * PI / 4, 0)) for k in range(8)]
    grin = tube([(-.27, .24, -.27), (-.17, .11, -.38), (0, .07, -.42), (.17, .11, -.38), (.27, .24, -.27)], [.03, .065, .08, .065, .03], 'choc2', 7, 2, sharp=180)
    fangs = [box(.062, .085, .05, 'white', .012, 1).put((x, .1 + abs(x) * .35, -.455 + abs(x) * .32), (0, -x * 1.2, 0)) for x in (-.18, -.108, -.036, .036, .108, .18)]
    return [ball(.36, 'icing', 16, 11, (1, 1.05, .98)).put((0, .32, 0)), *horns, *collar, grin, *fangs, *glare(.14, .4, -.3, .1, .5, 'yellow'), ball(.095, 'nose', 10, 7).put((0, .29, -.4)), *[ball(.08, 'pink', 8, 5, (1, .8, .4)).put((d * .25, .24, -.24)) for d in (-1, 1)]]
def jack_hand(): return [lathe([(.09, -.02), (.13, 0), (.13, .08), (.09, .1)], 'gold', 9, 50), ball(.14, 'white', 9, 7, (1, 1, .8)).put((0, -.14, 0)), *[rod((d * .07, -.18, 0), (d * .1, -.32, -.08), .05, 'white', 6) for d in (-1, 0, 1)], rod((.1, -.1, 0), (.2, -.16, -.08), .045, 'white', 6)]


# ---------- the rubber duck ----------
def duck():
    body = blob([(0, .2, .06, .24, 1, .85, 1.15), (0, .16, -.08, .2, 1.05, .8, 1), (0, .3, .3, .1, .9, 1, 1), (0, .38, .37, .06), (0, .47, -.14, .175)], 'yellow', 420, .05)
    wings = [egg(.05, .1, .15, 'orange', (d * .23, .22, .08), 8, 6).put((0, 0, 0)) for d in (-1, 1)]
    return [body, *wings, *[p.put((0, .28, .24), (.5, 0, 0)) for p in key(.55)], *glare(.075, .53, -.27, .055, .55), plate([(-.1, 0), (.1, 0), (.07, .14), (0, .19), (-.07, .14)], .045, 'orange', .015, 1).put((0, .455, -.27), (-PI / 2 - .1, 0, 0)), rod((0, .63, -.12), (.02, .73, -.09), .02, 'rubber', 5)]
def duck_beak(): return [plate([(-.085, 0), (.085, 0), (.055, .12), (0, .155), (-.055, .12)], .035, 'nose', .012, 1).put((0, 0, 0), (-PI / 2 + .1, 0, 0))]


# ---------- the Nutcracker King. In metres: more than four of them ----------
def king_body():
    coat = loft([(-1.5, 0, 0, .62, .5, 3), (-1.42, 0, 0, .78, .6, 3.2), (-.95, 0, 0, .84, .66, 3.4), (-.35, 0, 0, .78, .62, 3.2), (.12, 0, 0, .86, .7, 3)], 'velvet', 18, 50).put(rot=(PI / 2, 0, 0))
    cape = lathe([(.98, 1.42), (1.02, 1.1), (1.12, .3), (1.26, -.75)], 'cloth', 11, 180, arc=PI * 1.08, per=0).put((0, 0, .06), (0, PI * 1.5 - .12, 0), (1, 1, .82)); hem = tube([(1.27 * math.sin(a), -.75, .06 + 1.06 * math.cos(a)) for a in np.linspace(-1.68, 1.68, 13)], .13, 'fur', 6, 1, sharp=180)
    braid = [tube([(-.52, y, -.6), (0, y - .09, -.71), (.52, y, -.6)], .055, 'gold', 5, 2, sharp=180) for y in (1.12, .84, .56)]
    return [coat, cape, hem, wobble(tube([(.72 * math.sin(a), 1.4, .6 * math.cos(a)) for a in np.linspace(0, 2 * PI, 14, endpoint=False)], .19, 'fur', 7, 0, closed=True, sharp=180), .06, 3), *braid, *[ball(.09, 'gold', 7, 5).put((d * x, y, -.66)) for y in (1.12, .84, .56) for d, x in ((-1, .5), (1, .5))], lathe([(.84, .02), (.93, .05), (.93, .27), (.84, .3)], 'black', 18, 50).put(size=(1, 1, .82)), box(.42, .34, .1, 'gold', .04, 1).put((0, .16, -.75)), box(.24, .17, .12, 'black', .03, 1).put((0, .16, -.755)), *[lathe([(.34, -.07), (.38, .02), (.28, .17), (0, .2)], 'gold', 11, 50).put((d * .86, 1.24, 0)) for d in (-1, 1)]]
def king_head():
    face = loft([(-1.35, 0, 0, .58, .54, 3), (-.7, 0, 0, .64, .6, 2.8), (-.42, 0, 0, .64, .6, 2.8)], 'skin', 16, 50).put(rot=(PI / 2, 0, 0))
    hair = wobble(blob([(-.6, .7, .1, .28), (.6, .7, .1, .28), (0, .7, .42, .44), (-.55, .32, .14, .24), (.55, .32, .14, .24), (0, .3, .4, .36)], 'fur', 340, .09), .07, 3)
    tache = [tube([(d * .03, .62, -.66), (d * .3, .5, -.7), (d * .6, .62, -.6), (d * .78, .92, -.52)], [.09, .15, .1, .03], 'hatblack', 7, 2, sharp=180) for d in (-1, 1)]
    crown = [p.put((0, 1.3, 0), size=1.12) for p in flat(crown_band(.62, .52, 7))]
    return [face, hair, *tache, *crown, *glare(.25, 1.02, -.58, .15, .5, 'yellow', 'nose', .5), egg(.13, .2, .2, 'skin', (0, .8, -.7), 8, 6), ball(.09, 'nose', 7, 5).put((0, .72, -.87)), *teeth(.8, .16, 7, (0, .4, -.6), .025)]
def king_jaw(): return [box(.86, .36, .56, 'skin', .07, 1).put((0, -.2, -.3)), *teeth(.74, .15, 6, (0, -.02, -.57), .025), wobble(blob([(0, -.36, -.48, .26), (-.26, -.28, -.42, .22), (.26, -.28, -.42, .22), (0, -.68, -.5, .18), (0, -.95, -.5, .1)], 'fur', 240, .08), .05, 4)]
def king_arm(): return [rod((0, .06, 0), (0, -.86, 0), .23, 'velvet', 10), lathe([(.24, -.98), (.33, -.94), (.33, -.72), (.24, -.68)], 'gold', 11, 50), blob([(0, -1.12, -.02, .25, 1, 1.05, 1.05), (0, -1.26, -.1, .2)], 'white', 150, .07)]
def king_mace(): return [p.put((0, 0, 0)) for p in flat([stripes([(0, 0, .5), (0, 0, -.3), (0, 0, -1.0)], .1, 9, 3, 2.4), *[ball(.36, 'red', 14, 9).put((0, 0, -1.2))], *[lathe([(0, .16), (.09, 0), (0, -.02)], 'gold', 6, 50).put((0, 0, 0)).put((.36 * math.sin(a) * math.cos(b), .36 * math.sin(b), -1.2 + .36 * math.cos(a) * math.cos(b)), (PI / 2 - b, a, 0)) for a in np.linspace(0, 2 * PI, 6, endpoint=False) for b in (-.6, .6)]])]
def king_leg(): return [rod((0, .06, 0), (0, -.62, 0), .29, 'white', 10), lathe([(.3, -.98), (.33, -.9), (.36, -.42), (.33, -.38)], 'black', 11, 50), lathe([(.35, -.5), (.39, -.47), (.39, -.37), (.35, -.34)], 'gold', 11, 50), box(.6, .3, .95, 'black', .1, 1).put((0, -1.0, -.16))]


# ---------- the players: every one of them a Santa, each in their own colour ----------
def hero_body():
    coat = lathe([(0, -.1), (.3, -.1), (.4, .02), (.42, .2), (.36, .42), (.25, .6), (.1, .66), (0, .66)], 'paint', 16, 70).put(size=(1, 1, .9))
    return [coat, wobble(tube([(.4 * math.sin(a), -.09, .36 * math.cos(a)) for a in np.linspace(0, 2 * PI, 14, endpoint=False)], .075, 'fur', 6, 0, closed=True, sharp=180), .03, 4), lathe([(.41, .13), (.445, .15), (.445, .25), (.41, .27)], 'black', 16, 50).put(size=(1, 1, .91)), box(.17, .15, .06, 'gold', .02, 1).put((0, .2, -.4)), box(.09, .07, .07, 'black', .01, 1).put((0, .2, -.405)), tube([(0, .6, -.2), (0, .42, -.36), (0, .28, -.4)], .045, 'fur', 6, 2, sharp=180), box(.4, .44, .2, 'wood2', .06, 2).put((0, .36, .4)), *[ball(.11, 'snow', 8, 6).put(p) for p in ((-.1, .62, .4), (.09, .62, .42), (0, .7, .38))]]
def hero_head(): return [ball(.25, 'skin', 14, 10).put((0, .24, 0)), blob([(0, .12, -.12, .2, 1.1, 1, .8), (-.16, .2, -.06, .13), (.16, .2, -.06, .13), (0, -.04, -.17, .12), (0, .2, .12, .2)], 'fur', 260, .045), ball(.055, 'nose', 8, 6).put((0, .27, -.27)), *[ball(.034, 'eye', 6, 4).put((d * .09, .32, -.225)) for d in (-1, 1)], *[box(.1, .03, .04, 'white', .012, 1).put((d * .095, .385, -.225), (0, 0, d * -.15)) for d in (-1, 1)]]
def hero_leg(): return [rod((0, .03, 0), (0, -.3, 0), .13, 'paint2', 9), wobble(tube([(.13 * math.sin(a), -.24, .13 * math.cos(a)) for a in np.linspace(0, 2 * PI, 8, endpoint=False)], .05, 'fur', 5, 0, closed=True, sharp=180), .02, 5), box(.24, .2, .4, 'black', .07, 1).put((0, -.4, -.06))]
def hero_arm(): return [rod((0, .02, 0), (0, -.32, 0), .105, 'paint', 9), wobble(tube([(.1 * math.sin(a), -.34, .1 * math.cos(a)) for a in np.linspace(0, 2 * PI, 8, endpoint=False)], .045, 'fur', 5, 0, closed=True, sharp=180), .02, 5), ball(.1, 'paint2', 8, 6).put((0, -.43, 0))]
def parcel(): # whoever is knocked over gets wrapped up, boots and all
    return [*[p.put((0, 0, 0)) for p in flat([common.present(.95, .62, .75, 'paint', 'icing')])], *[q.put((d * .18, .3, -.38), (PI / 2, 0, d * .25)) for d in (-1, 1) for q in hero_leg()]]


# ---------- what you shoot with. The barrel points at -z, and the hand holds it at the origin ----------
def snowgun():
    tank = lathe([(0, -.3), (.1, -.28), (.15, -.16), (.15, .16), (.1, .28), (0, .3)], 'sky', 14, 60).put((0, .1, .02), (PI / 2, 0, 0)); barrel = lathe([(0, .0), (.09, .0), (.09, .5), (.15, .62), (.15, .7), (.1, .7), (.075, .55), (0, .52)], 'white', 14, 45).put((0, .1, -.24), (-PI / 2, 0, 0))
    funnel = lathe([(.05, 0), (.065, .05), (.15, .14), (.17, .17), (.14, .17), (.05, .08), (0, .07)], 'red', 14, 45).put((0, .22, .02)); balls = [ball(.07, 'snow', 9, 6).put(p) for p in ((-.06, .385, .05), (.07, .385, .0), (0, .385, -.06), (.01, .45, .02), (.03, .39, .1))]
    return [tank, barrel, funnel, *balls, *[lathe([(.152, k), (.175, k + .01), (.175, k + .05), (.152, k + .06)], 'gold', 14, 50).put((0, .1, .02), (PI / 2, 0, 0)) for k in (-.16, .1)], box(.1, .26, .13, 'red', .03, 1).put((0, -.1, .1), (.3, 0, 0)), ball(.05, 'bulbb', 7, 5).put((0, .27, .22)), rod((.15, .12, .1), (.2, .02, -.3), .03, 'brass', 6)]
def canegun():
    cane = lambda x: stripes([(x, .1, .3), (x, .1, -.2), (x, .1, -.95)], .085, 11, 3, 3.6)
    return [*flat([cane(-.09), cane(.09)]), *[lathe([(.0, 0), (.1, 0), (.1, .05), (.0, .05)], 'gold', 12, 50).put((x, .1, z), (-PI / 2, 0, 0)) for x in (-.09, .09) for z in (.3, -.88)], *[ball(.055, 'dark', 9, 4, (1, 1, .3)).put((x, .1, -.955)) for x in (-.09, .09)], box(.34, .16, .3, 'steel', .04, 1).put((0, .09, .32)), tube([(0, .06, .44), (0, -.02, .62), (0, -.16, .92)], [.09, .1, .14], 'wood', 9, 2, sharp=180), *[p.put((0, .21, .25), (-.2, 0, 0), .3) for p in flat(bow(1, 'green'))]]
def canepump(): return [lathe([(.15, 0), (.19, .02), (.19, .26), (.15, .28)], 'wood2', 12, 50).put((0, 0, 0), (-PI / 2, 0, 0), (1.15, .8, 1)), *[lathe([(.19, k), (.205, k + .01), (.19, k + .02)], 'wood', 12, 50).put((0, 0, 0), (-PI / 2, 0, 0), (1.15, .8, 1)) for k in (.06, .12, .18)]]
def pudgun():
    pipe = lathe([(.14, -.3), (.2, -.28), (.2, .45), (.27, .62), (.3, .78), (.26, .8), (.2, .6), (.16, .4), (0, .38)], 'brass', 16, 45).put((0, .16, 0), (-PI / 2, 0, 0)); rings = [lathe([(.2, k), (.235, k + .015), (.235, k + .07), (.2, k + .085)], 'gold', 16, 50).put((0, .16, 0), (-PI / 2, 0, 0)) for k in (-.18, .1, .34)]
    pud = lambda at, s: [p.put(at, size=s) for p in flat([ball(1, 'choc', 12, 8), icing(1.02, 6), holly(.9)])]
    return [pipe, *rings, *pud((0, .16, -.68), .2), box(.1, .3, .15, 'wood', .03, 1).put((0, -.12, .06), (.25, 0, 0)), box(.09, .26, .12, 'wood', .03, 1).put((0, -.1, -.3)), lathe([(.24, 0), (.26, .02), (.26, .2), (.24, .22), (0, .22)], 'copper' if 'copper' in PALETTE else 'steel', 12, 50).put((.24, .16, .1), (0, 0, -PI / 2)), *[ball(.075, 'choc', 7, 5).put((.47, .16 + .15 * math.sin(a), .1 + .15 * math.cos(a))) for a in np.linspace(0, 2 * PI, 5, endpoint=False)], box(.03, .16, .03, 'steel', .008, 1).put((0, .44, -.3))]
def mitt(): return [blob([(0, -.02, 0, .13, 1, 1.1, 1.1), (0, -.0, -.1, .11, 1, 1, 1), (.1, .06, -.03, .055, .8, 1.4, 1)], 'paint', 200, .04), lathe([(.1, 0), (.15, .02), (.16, .12), (.12, .15)], 'fur', 12, 180).put((0, -.06, .06), (PI / 2 - .35, 0, 0)), tube([(0, -.1, .17), (0, -.2, .42), (0, -.3, .8)], [.12, .15, .19], 'cloth', 11, 2, sharp=180)]


# ---------- what lies on the floor ----------
def pie(): return [lathe([(0, 0), (.24, 0), (.32, .14), (.3, .16), (0, .16)], 'dough', 16, 40), lathe([(.3, .12), (.35, .15), (.33, .2), (0, .25)], 'ginger', 16, 60), plate(star(5, .19, .09), .05, 'cream', .015, 1).put((0, .26, 0), (-PI / 2, 0, 0))]
def cocoa(): return [lathe([(0, 0), (.2, 0), (.23, .05), (.23, .4), (.19, .4), (.19, .33), (0, .33)], 'red', 16, 45), lathe([(0, .34), (.19, .34)], 'choc', 14, 50), tube([(.21, .32, 0), (.36, .3, 0), (.36, .12, 0), (.21, .09, 0)], .035, 'red', 6, 2), *[box(.1, .08, .1, 'white', .025, 1).put(p, (0, a, .2)) for p, a in (((-.06, .37, .03), .4), ((.07, .37, -.05), 1.1), ((.0, .4, .09), 2))], box(.24, .1, .02, 'white', .01, 1).put((0, .2, -.23))]
def jumper():
    torso = plate([(-.24, -.3), (.24, -.3), (.24, .22), (.14, .28), (-.14, .28), (-.24, .22)], .22, 'knit', .05, 2); arms = [rod((d * .25, .17, 0), (d * .43, -.18, 0), .09, 'knit', 8) for d in (-1, 1)]
    return [p.put((0, .36, 0)) for p in (torso, *arms, tube([(.13 * math.sin(a), .29, .08 * math.cos(a)) for a in np.linspace(0, 2 * PI, 10, endpoint=False)], .04, 'white', 6, 0, closed=True, sharp=180), *[box(.46, .035, .24, 'white', .01, 1).put((0, y, 0)) for y in (-.2, -.1)], plate([(0, .13), (.1, -.03), (.04, -.03), (.13, -.09), (-.13, -.09), (-.04, -.03), (-.1, -.03)], .26, 'green', .01, 1).put((0, .1, 0)))]
def icebox(): return [box(.5, .28, .4, 'blue', .04, 1).put((0, .15, 0)), box(.52, .06, .42, 'white', .02, 1).put((0, .28, 0)), *[ball(.105, 'ice', 8, 6).put(p) for p in ((-.14, .35, -.07), (.03, .36, -.08), (.16, .34, .05), (-.07, .35, .09), (.02, .45, 0))], plate(star(6, .11, .05), .03, 'white', .008, 1).put((0, .14, -.21))]
def canes():
    one = lambda x, r: [p.put((x, .3, 0), (0, 0, r)) for p in flat([stripes([(0, -.28, 0), (0, .2, 0), (.03, .31, 0), (.12, .33, 0), (.17, .24, 0)], .045, 8, 4, 2.6)])]
    return [*one(-.12, .22), *one(0, 0), *one(.12, -.22), *[p.put((0, .22, -.07), size=.34) for p in flat(bow(1, 'green'))]]
def puds(): return [p.put(at, size=s) for at, s in (((-.17, .16, 0), .17), ((.17, .16, .03), .17), ((0, .42, .0), .17)) for p in flat([ball(1, 'choc', 11, 8, (1, .92, 1)), icing(1.02, 6, seed=int(at[0] * 10)), holly(.9)])]
def gold(): return [ball(.27, 'gold', 16, 11).put((0, .32, 0)), lathe([(.09, .55), (.1, .57), (.09, .66), (0, .67)], 'brass', 10, 50), tube([(.05 * math.cos(a), .71 + .05 * math.sin(a), 0) for a in np.linspace(0, 2 * PI, 9, endpoint=False)], .018, 'brass', 5, 0, closed=True), *[lathe([(.262, y), (.275, y + .02), (.262, y + .04)], 'white', 16, 50) for y in (.27, .34)]]


if __name__ == '__main__':
    R = dict(rays=32, deep=.5); L = dict(rays=24, deep=.4)
    def one(name, parts, tris=None, sharp=55, **o): s = join(*flat(parts), sharp=sharp); toy('yu-' + name, s.thin(tris) if tris else s, **(o or R))
    for name, make, n in (('sol-body', soldier_body, 900), ('sol-head', soldier_head, 1000), ('sol-leg', soldier_leg, None), ('sol-arm', soldier_arm, None), ('sol-gun', popgun, None), ('jack-box', jack_box, 1100), ('jack-lid', jack_lid, None), ('jack-spring', jack_spring, None), ('jack-head', jack_head, 1500), ('jack-hand', jack_hand, 400), ('hero-body', hero_body, 800), ('hero-head', hero_head, 700), ('hero-leg', hero_leg, None), ('hero-arm', hero_arm, None), ('parcel', parcel, 900), ('duck', duck, 1000), ('duck-beak', duck_beak, None),
                          ('king-body', king_body, 1300), ('king-head', king_head, 1700), ('king-jaw', king_jaw, 500), ('king-arm', king_arm, None), ('king-mace', king_mace, 600), ('king-leg', king_leg, None),
                          ('snow', snowgun, 1300), ('cane', canegun, 1500), ('pump', canepump, None), ('pud', pudgun, 1500), ('mitt', mitt, None), ('pie', pie, None), ('cocoa', cocoa, None), ('jumper', jumper, 500), ('ice', icebox, 600), ('canes', canes, 700), ('puds', puds, 900), ('gold', gold, None)): one(name, make(), n)
    save('yule', steps=1023, turns=3); palette()
