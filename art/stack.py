"""The gift tower: what is stacked, who holds it up, and who brings it. Run: python art/stack.py
Seen from the front the presents have to be exactly as big as KINDS in js/stack/sim.js says. Whatever sticks out on top (bows, holly) is pressed flat
by js/stack/models.js as soon as something stands on it."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shape import *
import shape
from common import *

H = PI / 2
_box = box
def box(w, h, d, colour, r=.06, seg=1): return _box(w, h, d, colour, r, seg)
def toy(name, *parts, step=.006, **o):
    """As in shape.py, but on a grid: that packs a lot smaller, and nobody sees it."""
    shape.toy(name, *parts, **o); P, N, I, sh = shape._toys[name]; shape._toys[name] = (np.round(P / step) * step, np.round(N * 20) / 20, I, np.round(sh * 18) / 18)
def group(parts, at=(0, 0, 0), rot=(0, 0, 0), size=1): return [p.put(at, rot, size) for p in flat([parts])]

# ---------- presents ----------
def wrapped(w, h, d, ribbon, cross=(0,), band=False, tie=.9, lid=.3, paint='paint', cap='paint3', seg=2):
    """A box with a lid. cross: where the ribbons run over it, as parts of its width. band: one round its middle, too."""
    out = [_box(w - .1, h * (1 - lid) + .04, d - .1, paint, .05, seg).put((0, (h * (1 - lid) + .04) / 2, 0)), _box(w, h * lid, d, cap, .055, seg).put((0, h * (1 - lid / 2), 0))]
    t = .2 if w < 2 else .24
    for x in cross: out += [box(t, h * (1 - lid) + .02, d - .06, ribbon, .02).put((x * w, (h * (1 - lid)) / 2 + .02, 0)), box(t, h * lid + .025, d + .045, ribbon, .02).put((x * w, h * (1 - lid / 2) + .005, 0))]
    out.append(box(w + .03, h * lid + .025, t, ribbon, .02).put((0, h * (1 - lid / 2) + .005, 0)))
    if band: out.append(box(w - .06, .17, d - .06, ribbon, .02).put((0, h * (1 - lid) * .45, 0)))
    if tie: out += group(bow(tie, ribbon), (cross[len(cross) // 2] * w, h + .005, 0), (0, .25, 0))
    return out
def on_front(shape_, w, h, d, spots, size=1, lift=.0):
    """Little things stuck on the front and the back."""
    return [q.put((x * w, y * h, s * (d / 2 - .05 + lift)), (0, 0 if s < 0 else PI, turn), size) for s in (-1, 1) for x, y, turn in spots for q in flat([shape_])]
def dot(r, colour='white'): return ball(r, colour, 9, 5, (1, 1, .3))
def tiny_star(r, colour='gold'): return plate(star(5, r, r * .48), .05, colour, .012, 1)
def flake(r, colour='white'): return [box(r * 2, r * .26, .05, colour, 0).put(rot=(0, 0, k * PI / 3)) for k in range(3)]

def cube(): return [*wrapped(1.7, 1.5, 1.6, 'gold', tie=1), *on_front(tiny_star(.17, 'white'), 1.7, 1.5, 1.6, ((-.29, .42, .2), (.29, .42, -.3), (-.29, .16, .6), (.29, .16, 0)))]
def wide(): return [*wrapped(2.4, 1.1, 1.6, 'white', cross=(-.27, .27), tie=0), *group(bow(.8, 'white'), (-.27 * 2.4, 1.105, 0), (0, .2, 0)), *group(bow(.8, 'white'), (.27 * 2.4, 1.105, 0), (0, -.3, 0)), *on_front(flake(.2), 2.4, 1.1, 1.6, ((0, .36, .1), (-.42, .36, .4), (.42, .36, .3)), .8)]
def tall(): return [*wrapped(1.4, 1.9, 1.4, 'red', tie=.9, band=True, lid=.24), *on_front(dot(.09), 1.4, 1.9, 1.4, ((-.32, .55, 0), (.32, .55, 0), (-.32, .14, 0), (.32, .14, 0)))]
def long_():
    w, h, d = 3.1, .75, 1.3; out = [_box(w, h, d, 'paint', .09, 2).put((0, h / 2, 0))]
    for k, x in enumerate((-1.32, -.72, 0, .72, 1.32)): out.append(box(.26 if x else .32, h + .02, d + .03, ['white', 'red', 'gold', 'red', 'white'][k], .02).put((x, h / 2, 0)))
    return out + group(bow(.95, 'gold'), (0, h + .005, 0), (0, .15, 0))
def small(): return [*wrapped(1.4, 1.05, 1.35, 'mint', tie=.85, lid=.32), *on_front(dot(.075), 1.4, 1.05, 1.35, ((-.35, .5, 0), (-.22, .22, 0), (.35, .22, 0), (.22, .5, 0)))]
def big():
    out = wrapped(2.3, 1.6, 1.7, 'gold', tie=1.15, lid=.26, band=False); w, h, d = 2.3, 1.6, 1.7
    for s in (-1, 1): # a tree stitched on either side of the ribbon
        for z in (-1, 1): out += [plate([(-.3, 0), (.3, 0), (0, .36)], .05, 'holly', .012, 1).put((s * .62, .2 + .2 * k, z * (d / 2 - .045)), (0, 0, 0), 1 - .2 * k) for k in range(3)] + [ball(.055, 'gold', 6, 4).put((s * .62, .88, z * (d / 2 - .02)))]
    return out
def drum():
    w, h = 1.9, 1.15; r = w / 2; out = [lathe([(0, .0), (r - .07, 0), (r - .05, .03), (r - .05, h * .72)], 'paint', 28, 40), lathe([(r - .05, h * .66), (r, h * .67), (r, h - .04), (r - .04, h), (0, h)], 'paint3', 28, 40)]
    out += [tube([((r - .03) * math.sin(a), h * (.62 if k % 2 else .06), (r - .03) * math.cos(a)) for k, a in enumerate(np.linspace(0, 2 * PI, 20, endpoint=False))], .028, 'gold', 5, 0, closed=True, sharp=180)] # laced up like a drum
    out += [lathe([(r - .02, h * y - .05), (r + .015, h * y - .04), (r + .015, h * y + .04), (r - .02, h * y + .05)], 'white', 28, 40) for y in (.84,)] + [lathe([(r - .06, 0), (r - .01, .01), (r - .01, .1), (r - .06, .11)], 'white', 28, 40)]
    return out + group(bow(1, 'red'), (0, h + .005, 0), (0, .3, 0))
def bauble():
    r = .855; mid = r * .985; q = lambda a: (r * math.sin(a), mid + r * math.cos(a))
    out = [lathe([q(a) for a in np.linspace(PI, 0, 17)], 'paint', 30, 180)]
    for y, k in ((.3, 1), (-.3, 1)): c = math.sqrt(r * r - y * y); out.append(lathe([(c - .03, mid + y - .055), (c + .012, mid + y - .045), (c + .012, mid + y + .045), (c - .03, mid + y + .055)], 'gold', 30, 40))
    for k in range(9): a = 2 * PI * k / 9; out += [p.put((r * 1.0 * math.sin(a), mid, r * 1.0 * math.cos(a)), (0, a, 0), .85) for p in flat([flake(.2)])]
    return out + [lathe([(.2, 2 * r - .06), (.2, 2 * r + .05), (.12, 2 * r + .08), (0, 2 * r + .08)], 'gold', 12, 40), tube([(.1 * math.sin(a), 2 * r + .17 - .1 * math.cos(a), 0) for a in np.linspace(0, 2 * PI, 9, endpoint=False)], .025, 'gold', 5, 0, closed=True)]
def pudding():
    out = [lathe([(0, 0), (.68, 0), (.84, .14), (.985, .36), (.97, .62), (.8, .86), (.5, 1.02), (.2, 1.08)], 'choc', 22, 180), icing(1.0, 9, low=.8, seed=2).bend(lambda x, y, z: (x * .985, y * .9, z * .985)).put((0, .36, 0))]
    out.append(lathe([(.75, -.0), (.79, .02), (.79, .1), (.72, .13)], 'paint', 22, 60)) # the plate it stands on, in the colour of whoever dropped it
    for k in range(13): a = k * 2.399; y = .22 + (k * .37 % .3); out.append(ball(.07, ['choc2', 'berry', 'orange'][k % 3], 6, 4).put((.95 * math.sin(a), y, .95 * math.cos(a))))
    for s in (-1, 1): out += [ball(.14, 'white', 10, 7, (1, 1.18, .5)).put((s * .27, .56, -.93), (0, s * -.3, 0)), ball(.08, 'eye', 8, 6, (1, 1.1, .6)).put((s * .255, .55, -1.0), (0, s * -.3, 0)), ball(.09, 'pink', 7, 4, (1.2, .8, .4)).put((s * .5, .36, -.84), (0, s * -.5, 0))]
    out += [tube([(-.14, .35, -.97), (0, .28, -.985), (.14, .35, -.97)], .03, 'choc2', 5, 3), group(holly(1.1), (0, 1.25, 0), (0, .4, 0))]; return out
def ginger_house():
    d = 1.5; wall = plate([(-1.02, 0), (1.02, 0), (1.02, .56), (.46, 1.2), (-.46, 1.2), (-1.02, .56)], d - .16, 'ginger', .03, 1); out = [wall, box(2.2, .1, d, 'paint', .03).put((0, .05, 0))]
    L = math.hypot(.6, .75); tilt = math.atan2(.75, .6)
    for s in (-1, 1): out += [box(L, .13, d, 'icing', .05, 2).put((s * .775, .905, 0), (0, 0, -s * tilt)), *[ball(.075, ['berry', 'bulbg', 'bulby', 'bulbb'][k % 4], 7, 4).put((s * (.98 - .105 * (k // 2) * 1.6), .74 + .13 * (k // 2) * 1.6, (-.42 if k % 2 else .3) + .12 * (k // 2))) for k in range(6)]]
    out.append(box(1.04, .1, d, 'icing', .045, 2).put((0, 1.25, 0)))
    for z in (-1, 1): out += [plate([(-.17, 0), (.17, 0), (.17, .42), (.09, .53), (-.09, .53), (-.17, .42)], .06, 'paint', .015, 1).put((0, .1, z * (d / 2 - .07))), ball(.028, 'gold', 5, 4).put((.1, .32, z * (d / 2 - .03)))] + [p.put((s * .6, .4, z * (d / 2 - .1)), (0, 0 if z < 0 else PI, 0), 1) for s in (-1, 1) for p in (box(.34, .3, .08, 'icing', .03), box(.24, .2, .1, 'window', .02), box(.03, .2, .12, 'icing', 0), box(.24, .03, .12, 'icing', 0))] + [tube([(-1.0, .5, z * (d / 2 - .06)), (-.9, .62, z * (d / 2 - .05)), (-.5, 1.12, z * (d / 2 - .05)), (0, 1.14, z * (d / 2 - .05)), (.5, 1.12, z * (d / 2 - .05)), (.9, .62, z * (d / 2 - .05)), (1.0, .5, z * (d / 2 - .06))], .035, 'icing', 5, 0, sharp=180), *on_heart(z * (d / 2 - .05))]
    return out + [box(.22, .26, .22, 'brick', .02).put((.28, 1.4, .3)), box(.28, .09, .28, 'icing', .03).put((.28, 1.54, .3))]
def on_heart(z): return [ball(.06, 'red', 7, 5, (1, 1, .5)).put((s * .042, .95, z)) for s in (-1, 1)] + [plate([(-.095, .01), (.095, .01), (0, -.11)], .05, 'red', .01, 1).put((0, .93, z))]

# ---------- the waiter ----------
def tray():
    k = 1.5 / 2.6; oval = lambda s: s.put(size=(1, 1, k)); r = 2.6
    out = [oval(lathe([(0, -.2), (1.2, -.2), (2.2, -.16), (r - .06, -.06), (r, .0), (r - .02, .06), (r - .1, .05), (r - .2, -.015), (0, -.015)], 'silver', 44, 40)), oval(lathe([(r - .34, -.02), (r - .36, .004), (0, .004)], 'velvet', 44, 60)), oval(lathe([(r - .5, .0), (r - .5, .012), (r - .56, .012), (r - .56, .0)], 'gold', 44, 60))]
    out += [plate(star(5, .42, .2), .03, 'gold', .008, 1).put((0, .008, -.62), (H, 0, 0)), box(.09, .02, 1.7, 'gold', 0).put((0, .004, .1)), lathe([(0, -.42), (.34, -.4), (.5, -.3), (.62, -.2)], 'brass', 16, 60)]
    # At the front edge a notch of gold says where the middle is.
    return out + [plate([(-.16, .06), (.16, .06), (0, -.22)], .08, 'gold', .015, 1).put((0, 0, -1.52))]
def man():
    out = [wobble(ball(1.14, 'snow', 22, 14, (1.04, .92, 1)), .05, 1.4, 2).put((0, .86, 0)), wobble(ball(.82, 'snow', 18, 12), .04, 1.8, 5).put((0, 2.02, 0)), lathe([(1.7, -.3), (1.55, 0), (1.1, .16), (0, .2)], 'snow', 18, 180)]
    # A waiter needs a waistcoat and a bow tie.
    vest = ball(.85, 'velvet', 44, 26).put((0, 2.02, 0)); keep = [k for k, q in enumerate(vest.f) if (lambda p: p[1] < 2.52 and p[1] > 1.5 and not (p[2] < 0 and abs(p[0]) < .1 + max(0, p[1] - 1.75) * .55))(vest.v[q].mean(0))]; vest = Shape(vest.v, [vest.f[k] for k in keep], 'velvet', 180)
    out += [vest, *[ball(.062, 'gold', 8, 6, (1, 1, .6)).put((0, y, z)) for y, z in ((1.62, -.76), (1.84, -.83))], *[ball(.08, 'coal', 8, 6).put((0, y, z)) for y, z in ((1.12, -1.08), (.78, -1.13), (.44, -1.05))]]
    for s in (-1, 1): out.append(loft_bow(s))
    out += [ball(.1, 'red', 9, 6).put((0, 2.66, -.6)), box(.5, .06, .42, 'white', .02).put((-.96, 1.62, -.3), (0, .3, .25)), ]
    return out
def loft_bow(s): return plate([(0, -.05), (s * .4, -.2), (s * .44, 0), (s * .4, .2), (0, .05)] if s > 0 else [(0, .05), (-.4, .2), (-.44, 0), (-.4, -.2), (0, -.05)], .14, 'red', .04, 2).put((0, 2.66, -.6), (.1, 0, 0))
def man_head(): return [wobble(ball(.6, 'snow', 20, 14, (1.04, .96, 1)), .025, 2, 7), carrot(.12, .72).put((0, -.02, -.54)), *[ball(.12, 'pink', 8, 5, (1.2, .8, .35)).put((s * .34, -.17, -.47), (0, s * -.6, 0)) for s in (-1, 1)]]
def eye(s, white, dark, up=0): return [ball(white, 'white', 12, 8, (1, 1.12, .45)).put((s * .22, .15, -.515), (.05, s * -.36, 0)), ball(dark, 'eye', 9, 7, (1, 1.1, .5)).put((s * .205, .15 + up, -.515 - white * .4), (0, s * -.3, 0)), ball(dark * .33, 'lamp', 5, 4).put((s * .205 + .03, .15 + up + dark * .5, -.515 - white * .4 - dark * .42))]
def smile(w, y, bend_, r=.03, colour='coal'): return tube([(w * x, y + bend_ * (x * x), -.575 + .12 * x * x) for x in np.linspace(-1, 1, 7)], r, colour, 6, 0, sharp=180)
def brow(s, y, tilt): return box(.24, .055, .06, 'coal', .02).put((s * .23, y, -.55), (0, s * -.36, s * tilt))
def face_calm(): return [*eye(-1, .125, .08, .03), *eye(1, .125, .08, .03), smile(.2, -.27, .1), brow(-1, .37, -.12), brow(1, .37, -.12)]
def face_worry(): return [*eye(-1, .15, .07, .05), *eye(1, .15, .07, .05), tube([(x * .19, -.28 + .03 * (1 if k % 2 else -1), -.575 + .1 * x * x) for k, x in enumerate(np.linspace(-1, 1, 7))], .028, 'coal', 6, 1, sharp=180), brow(-1, .38, -.35), brow(1, .38, -.35), *drop(.48, .2)]
def face_panic(): return [*eye(-1, .19, .055, .06), *eye(1, .19, .055, .06), ball(.17, 'dark', 14, 9, (1, 1.05, .3)).put((0, -.33, -.5)), ball(.1, 'pink', 9, 6, (1, .55, .4)).put((0, -.42, -.535)), brow(-1, .46, -.5), brow(1, .46, -.5), *drop(.52, .26), *drop(-.5, .05)]
def drop(x, y): return [ball(.06, 'sky', 8, 6).put((x, y, -.34)), lathe([(.056, 0), (.03, .09), (0, .16)], 'sky', 8, 180).put((x, y + .02, -.34))]
def arm(): # one unit long, along y; the game stretches it from the shoulder to the tray
    return [tube([(0, 0, 0), (.03, .35, .02), (-.02, .7, 0), (0, .96, 0)], [.075, .06, .055, .05], 'bark', 7, 2, sharp=180), tube([(.0, .55, 0), (.1, .66, -.03), (.12, .8, -.04)], [.035, .03, .015], 'bark', 5, 1)]
def glove(): return [ball(.17, 'white', 12, 8, (1.15, .8, 1)).put((0, .02, 0)), *[tube([(x, .02, -.06), (x * 1.15, .08, -.2), (x * 1.1, .2, -.22)], .055, 'white', 6, 1, sharp=180) for x in (-.13, 0, .13)], lathe([(.12, -.16), (.15, -.13), (.13, -.08)], 'white', 10, 60)]

# ---------- who brings the presents ----------
def balloon():
    prof = [(.34, 0), (.42, .06), (.8, .62), (1.3, 1.24), (1.62, 1.9), (1.7, 2.5), (1.55, 3.1), (1.12, 3.62), (.5, 3.94), (0, 4.0)]
    skin = lathe(prof, 'paint', 32, 180, per=1, wave=lambda a, k: 1 + .035 * abs(math.sin(a * 4)))
    skin = skin.paint(lambda p, n, c: 'paint3' if int((math.atan2(p[0], p[2]) / (2 * PI) * 8 + 8.001) % 8) % 2 else 'paint')
    at = lambda y: float(np.interp(y, [q[1] for q in prof], [q[0] for q in prof]))
    out = [skin, lathe([(.34, 0), (.46, -.02), (.5, .08), (.44, .14)], 'gold', 24, 50), *[lathe([(at(y) - .0, y - .09), (at(y) + .07, y - .07), (at(y) + .07, y + .07), (at(y) - .0, y + .09)], 'white', 32, 50) for y in (1.36, 2.95)]]
    for k in range(8): a = 2 * PI * k / 8 + PI / 8; r = at(2.15) * 1.035 + .03; out += [p.put((r * math.sin(a), 2.15, r * math.cos(a)), (0, a + PI, 0)) for p in flat([tiny_star(.27, 'gold')])]
    for k in range(16): # a garland, with lights
        a = 2 * PI * k / 16; y = 1.02 + (.0 if k % 2 else -.16); r = at(y) + .07; out.append(ball(.075, ['bulbr', 'bulby', 'bulbg', 'bulbb'][k % 4], 7, 5).put((r * math.sin(a), y, r * math.cos(a))))
    out.append(tube([((at(1.0 + (0 if k % 2 else -.16)) + .05) * math.sin(2 * PI * k / 16), 1.05 + (0 if k % 2 else -.16), (at(1.0) + .02) * math.cos(2 * PI * k / 16)) for k in range(16)], .04, 'needle2', 5, 1, closed=True, sharp=180))
    return out + [ball(.12, 'gold', 10, 7).put((0, 4.05, 0))]
def basket(): # its floor is at y = 0, the balloon hangs 2.45 above that
    r = .62; out = [lathe([(0, 0), (r * .86, 0), (r * .92, .06), (r, .72), (r * .92, .72), (r * .8, .1), (0, .1)], 'wood', 20, 50), tube([(r * .97 * math.sin(a), .74, r * .97 * math.cos(a)) for a in np.linspace(0, 2 * PI, 14, endpoint=False)], .075, 'paint', 8, 0, closed=True, sharp=180)]
    out += [lathe([(r * (.9 + .11 * y) - .01, y - .045), (r * (.91 + .13 * y) + .028, y), (r * (.9 + .11 * y) - .01, y + .045)], 'wood2', 20, 180) for y in (.14, .28, .42, .56)]
    out += [rod((r * .92 * math.sin(a), .74, r * .92 * math.cos(a)), (.42 * math.sin(a), 2.48, .42 * math.cos(a)), .018, 'paper', 4) for a in (PI / 4, 3 * PI / 4, 5 * PI / 4, 7 * PI / 4)]
    out += [lathe([(.05, 1.95), (.13, 1.98), (.15, 2.16), (.1, 2.18)], 'brass', 10, 40), rod((-.4, 2.2, 0), (.4, 2.2, 0), .02, 'iron', 4), rod((0, 2.2, -.4), (0, 2.2, .4), .02, 'iron', 4)]
    for s in (-1, 1): out += [p.put((s * .5, .5, -.5), (0, -s * .7, 0), .4) for p in flat([pompom(.3, 'snow', 3)])]
    return out + [lathe([(0, -.22), (.07, -.2), (.09, -.05), (.05, 0)], 'iron', 8, 40)]
def rod(a, b, r, colour, n=6): return tube([a, b], r, colour, n, 0, sharp=180)
def kid(): # waist to nose, for the basket; the hat goes on at y = 1.62
    out = [lathe([(.4, .0), (.44, .1), (.4, .5), (.22, .82), (.1, .86)], 'paint', 16, 180), ball(.46, 'skin', 18, 12, (1.03, .97, .96)).put((0, 1.2, 0)), tube([(.26 * math.sin(a), .8 + .02 * math.sin(2 * a), .26 * math.cos(a)) for a in np.linspace(0, 2 * PI, 12, endpoint=False)], .11, 'white', 8, 0, closed=True, sharp=180)]
    out += [ball(.075, 'red', 8, 6).put((0, 1.16, -.46)), *[ball(.085, 'pink', 8, 4, (1.2, .8, .35)).put((s * .27, 1.07, -.36), (0, s * -.6, 0)) for s in (-1, 1)], *[ball(.062, 'eye', 9, 7, (1, 1.25, .6)).put((s * .16, 1.28, -.405)) for s in (-1, 1)], *[ball(.022, 'lamp', 4, 3).put((s * .16 + .02, 1.315, -.44)) for s in (-1, 1)], tube([(-.13, 1.03, -.415), (0, .975, -.43), (.13, 1.03, -.415)], .022, 'darkred', 6, 3)]
    out += [ball(.055, 'gold', 6, 5, (1, 1, .6)).put((0, y, z)) for y, z in ((.6, -.35), (.4, -.42))]
    return out
def kid_arm(): return [tube([(0, 0, 0), (.05, -.2, -.05), (.02, -.4, -.14)], [.12, .13, .11], 'paint', 8, 2, sharp=180), ball(.13, 'white', 9, 6).put((.02, -.45, -.16)), lathe([(.12, -.05), (.14, 0), (.12, .05)], 'fur', 9, 180).put((.02, -.36, -.12), (.3, 0, 0))]
def kid_legs(): return [*[tube([(s * .18, .5, 0), (s * .19, .16, 0)], .13, 'paint2', 8, 1, sharp=180) for s in (-1, 1)], *[ball(.17, 'hatblack', 10, 6, (.95, .7, 1.35)).put((s * .2, .1, -.07)) for s in (-1, 1)]]
def hook(): return [tube([(0, .34, 0), (0, .12, 0), (.1, .02, 0), (0, -.1, 0), (-.1, -.02, 0)], .035, 'brass', 6, 3, sharp=180), lathe([(0, .3), (.09, .34), (.09, .5), (0, .54)], 'red', 10, 50)]

# ---------- the wind, the wave and the rest ----------
def cloud():
    out = [blob([(0, 0, 0, .8, 1.1, .85, .7), (-.85, -.12, .05, .55), (.85, -.14, .05, .58), (-.4, .42, .08, .55), (.38, .48, .08, .6), (1.3, -.3, .1, .32), (-1.3, -.28, .1, .34)], 'snow', 900, .08)]
    out += [ball(.2, 'pink', 10, 6, (1.15, .9, .35)).put((s * .5, -.16, -.55), (0, s * -.5, 0)) for s in (-1, 1)] + [tube([(s * .36, .2, -.62), (s * .25, .14, -.66), (s * .13, .2, -.66)], .035, 'eye', 6, 3, sharp=180) for s in (-1, 1)]
    return out + [lathe([(.15, 0), (.2, -.03), (.15, -.1), (.1, -.06)], 'paint', 14, 180).put((0, -.2, -.58), (H, 0, 0)), ball(.13, 'dark', 9, 6, (1, 1, .3)).put((0, -.2, -.58))]
def wave(): # a slice of the avalanche; it rolls to +x
    rnd = random.Random(4); return [blob([(-1.7, .5, 0, 1.2, 1.3, .7, 1.5), (-.5, 1.1, 0, 1.15, 1, 1, 1.5), (.35, 1.95, 0, .85, 1, .8, 1.5), (1.0, 2.0, 0, .5, 1, .7, 1.8), (.5, .5, 0, .9, 1, .7, 1.5), (1.35, 1.65, 0, .28, 1, 1, 3)], 'snow', 900, .13), *[wobble(ball(rnd.uniform(.16, .4), 'snow', 8, 5), .04, 3, k).put((rnd.uniform(.4, 2.2), rnd.uniform(.1, 1.6), rnd.uniform(-1.5, 1.2))) for k in range(12)]]
def penguin():
    out = [lathe([(.26, .08), (.44, .16), (.56, .48), (.54, .82), (.4, 1.14), (.36, 1.3)], 'black', 14, 180, per=2), ball(.4, 'black', 14, 10, (1, .95, 1)).put((0, 1.5, 0)), ball(.5, 'white', 12, 8, (.84, 1.14, .54)).put((0, .63, -.37)), *[ball(.2, 'white', 9, 6, (1, 1.15, .5)).put((s * .15, 1.52, -.3), (0, s * .35, 0)) for s in (-1, 1)], *[ball(.055, 'eye', 7, 5).put((s * .13, 1.56, -.395)) for s in (-1, 1)], lathe([(.1, 0), (.07, .1), (0, .22)], 'orange', 8, 50).put((0, 1.42, -.36), (-H, 0, 0), (1.3, .8, 1))]
    for s in (-1, 1): out += [tube([(s * .5, 1.02, 0), (s * .84, 1.1, -.03), (s * 1.08, 1.32, -.06)], [.09, .15, .07], 'black', 7, 2, flat_=.4, sharp=180), ball(.2, 'orange', 8, 5, (.8, .35, 1.25)).put((s * .22, .06, -.2))]
    return out + [tube([(.4 * math.sin(a), 1.2 + .03 * math.sin(a * 2), .4 * math.cos(a)) for a in np.linspace(0, 2 * PI, 12, endpoint=False)], .11, 'cloth', 7, 0, closed=True, sharp=180), tube([(-.2, 1.18, .36), (-.5, 1.2, .5), (-.95, 1.3, .55)], [.1, .13, .14], 'cloth', 6, 2, flat_=.35, sharp=60), plate([(1.1, .1), (.95, .2), (-.95, .2), (-1.15, .02), (-.95, -.12), (.9, -.12)], .1, 'mint', .04, 1).put((0, -.1, -.05), (H, 0, 0), (1.1, 1.6, 1))]
def stick(): # five high: candy canes on top of each other are the measure of the tower
    out = [stripes([(0, 0, 0), (0, 5, 0)], .2, 12, 20, 2.5, caps=False), lathe([(.2, -.12), (.31, -.08), (.31, .08), (.2, .12)], 'gold', 16, 40)]
    return out + [box(.34, .05, .1, 'white', .01).put((.26, k, 0)) for k in (1, 2, 3, 4)]
def crook(): return [stripes([(0, 0, 0), (0, .6, 0), (.13, 1.2, 0), (.62, 1.56, 0), (1.12, 1.26, 0), (1.26, .75, 0)], .2, 12, 3, 1.1), lathe([(.2, -.12), (.31, -.08), (.31, .08), (.2, .12)], 'gold', 16, 40)]
def flag(): return [rod((0, 0, 0), (1.35, 0, 0), .04, 'gold', 6), ball(.09, 'gold', 8, 6).put((1.38, 0, 0)), plate([(.25, -.03), (1.25, -.03), (1.25, -.72), (.75, -.5), (.25, -.72)], .06, 'paint', .015, 1), *[p.put((.75, -.27, s * .045)) for s in (-1, 1) for p in flat([tiny_star(.17, 'gold')])]]
def top_star():
    out = [plate(star(5, .78, .38), .22, 'gold', .06, 2).put((0, .84, 0)), lathe([(.26, 0), (.2, .12), (.1, .2)], 'gold', 12, 50)]
    return out + [ball(.07, 'eye', 8, 6, (1, 1.3, .5)).put((s * .14, .92, -.125)) for s in (-1, 1)] + [tube([(-.13, .74, -.125), (0, .67, -.13), (.13, .74, -.125)], .024, 'choc2', 5, 3)] + [ball(.055, 'pink', 6, 4, (1.2, .8, .4)).put((s * .26, .8, -.115)) for s in (-1, 1)]
def lamp():
    out = [lathe([(.26, .06), (.2, .16), (.1, .3), (.085, 1.2), (.12, 1.26), (.085, 1.34), (.07, 3.1), (.14, 3.2)], 'iron', 7, 45), group(bow(.75, 'red'), (0, 2.42, -.08), (-H, 0, 0)), lathe([(.5, -.3), (.42, .04), (.2, .12)], 'snow', 9, 180)]
    return out + [box(.42, .5, .42, 'lamp', .04).put((0, 3.46, 0)), *[box(.05, .52, .05, 'iron', 0).put((x * .21, 3.46, z * .21)) for x in (-1, 1) for z in (-1, 1)], lathe([(.38, 3.7), (.3, 3.8), (.08, 3.98), (0, 4.02)], 'iron', 8, 40), wobble(ball(.3, 'snow', 8, 5, (1, .5, 1)), .02, 4).put((0, 3.86, 0))]
def puffy(): return [blob([(0, 0, 0, 1.2, 1.3, .7, .9), (-1.4, -.2, .1, .9, 1.2, .7, 1), (1.5, -.22, -.1, 1.0, 1.2, .65, 1), (-.5, .55, 0, .9), (.7, .5, .1, .8), (2.5, -.4, 0, .5, 1.3, .7, 1), (-2.4, -.4, 0, .5, 1.3, .7, 1)], 'snow', 420, .16)]


if __name__ == '__main__':
    for n, make in dict(cube=cube, wide=wide, tall=tall, long=long_, small=small, big=big, drum=drum, bauble=bauble, pudding=pudding, house=ginger_house).items(): toy('st-' + n, make(), deep=.45, rays=32, reach=1, keep=1 if n == 'pudding' else .75 if n in ('house', 'wide', 'cube') else .9)
    toy('st-tray', tray(), deep=.45, rays=32); toy('st-man', man(), floor=0, deep=.5); toy('st-head', man_head(), deep=.4); toy('st-calm', face_calm(), deep=.2, rays=12); toy('st-worry', face_worry(), deep=.2, rays=12); toy('st-panic', face_panic(), deep=.2, rays=12)
    toy('st-arm', arm(), deep=.2, rays=12); toy('st-glove', glove(), deep=.35, rays=24); toy('st-balloon', balloon(), deep=.4, step=.01); toy('st-basket', basket(), deep=.45, keep=.85); toy('st-kid', kid(), deep=.45); toy('st-kidarm', kid_arm(), deep=.35, rays=16); toy('st-legs', kid_legs(), floor=0, deep=.4, rays=24); toy('st-hook', hook(), deep=.3, rays=12)
    toy('st-cloud', cloud(), deep=.45, keep=.8); toy('st-wave', wave(), deep=.5, step=.018); toy('st-penguin', penguin(), deep=.45, keep=.7); toy('st-stick', stick(), deep=.25, rays=16, keep=.85); toy('st-crook', crook(), deep=.3, rays=16); toy('st-flag', flag(), deep=.2, rays=12); toy('st-star', top_star(), deep=.3, rays=24); toy('st-lamp', lamp(), floor=0, keep=.85, reach=.8, deep=.4, rays=24); toy('st-puff', puffy(), deep=.5, rays=24, step=.02)
    save('stack')
