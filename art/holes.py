"""The bigger toys on the mini golf holes: a loop, swinging baubles, snowballs, steps and a snow cannon. Run: python art/holes.py
What balls bounce off has to look exactly as big as js/golf/courses.js says it is."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shape import *
import shape
from common import *

H = PI / 2
_box = box
def box(w, h, d, colour, r=.06, seg=1): return _box(w, h, d, colour, r, seg)
def toy(name, *parts, step=.007, **o):
    """As in golf.py: on a grid, which packs a lot smaller."""
    shape.toy(name, *parts, **o); P, N, I, sh = shape._toys[name]; shape._toys[name] = (np.round(P / step) * step, np.round(N * 20) / 20, I, np.round(sh * 18) / 18)
def group(parts, at=(0, 0, 0), rot=(0, 0, 0), size=1): return [p.put(at, rot, size) for p in flat([parts])]


def bauble():
    """A glass bauble of 1.15, its middle at the origin. The rope is tied to the ring on top, at 1.62."""
    n = 28; lat = [(90, 0), (74, 0), (56, 0), (50, 0), (30, 1), (22, 1), (0, 0), (-22, 1), (-30, 1), (-50, 0), (-56, 0), (-74, 0), (-90, 0)]; inks = ['paint', 'paint', 'gold', 'paint', 'gold', 'white', 'white', 'gold', 'paint', 'gold', 'paint', 'paint']; v, f, c = [], [], []
    for t, w in lat:
        for i in range(n): e = math.radians(t) + w * .1 * (abs((i % 4) - 2) - 1); a = 2 * PI * i / n; v.append((1.15 * math.cos(e) * math.sin(a), 1.15 * math.sin(e), 1.15 * math.cos(e) * math.cos(a)))
    for k in range(len(lat) - 1):
        for i in range(n): j = (i + 1) % n; f.append((k * n + i, (k + 1) * n + i, (k + 1) * n + j, k * n + j)); c.append(inks[k])
    out = [Shape(v, f, c, 180).through(('WELD', dict(merge_threshold=.0005)))]
    for k in range(7): a = 2 * PI * k / 7; out.append(gem_star(.2, .09, .07).put((1.15 * math.sin(a), 0, 1.15 * math.cos(a)), (0, a, 0)))
    out += [lathe([(.36, 1.06), (.38, 1.12), (.34, 1.3), (.2, 1.36), (0, 1.37)], 'gold', 14, 40), tube([(.15 * math.sin(a), 1.47 + .15 * math.cos(a), 0) for a in np.linspace(0, 2 * PI, 10, endpoint=False)], .035, 'gold', 6, 1, closed=True), group(bow(.8, 'red', False), (0, 1.36, 0))]
    return out
def goal():
    """The frame a bauble hangs from, over a lane that is 10 wide. The rope goes up to y = 7."""
    out = []
    for s in (-1, 1):
        out += [stripes([(s * 5.55, -.3, 0), (s * 5.55, 3.4, 0), (s * 5.55, 6.6, 0)], .27, 12, 12, 2.4, caps=False), lathe([(.62, -.2), (.66, .1), (.5, .3), (.34, .42)], 'gold', 14, 40).put((s * 5.55, .55, 0)), wobble(ball(.75, 'snow', 12, 6, (1, .45, 1)), .06, 2).put((s * 5.55, .3, 0))]
        out += [ball(.42, 'gold', 14, 9).put((s * 5.55, 6.95, 0)), wobble(ball(.36, 'snow', 10, 5, (1, .5, 1)), .03, 3).put((s * 5.55, 7.25, 0)), group(holly(2.2), (s * 5.55, 5.7, -.3), (-H, 0, 0))]
    out += [tube([(-5.4, 6.8, 0), (-2.7, 7.12, 0), (0, 7.22, 0), (2.7, 7.12, 0), (5.4, 6.8, 0)], .2, 'wood', 8, 3), wobble(tube([(-4.6, 7.08, 0), (-2.4, 7.32, 0), (0, 7.42, 0), (2.4, 7.32, 0), (4.6, 7.08, 0)], [.08, .2, .22, .2, .08], 'snow', 8, 3, sharp=180), .05, 2)]
    # A garland of needles wound around the beam, with lights in it.
    out.append(wobble(tube([(x, 7.12 - .013 * x * x + .24 * math.cos(x * 3.1), .24 * math.sin(x * 3.1)) for x in np.linspace(-4.9, 4.9, 34)], .11, ['needle', 'needle2', 'needle3'], 6, 1, sharp=60), .05, 7))
    for k in range(13): x = -4.6 + k * .766; out.append(ball(.1, ['bulbr', 'bulby', 'bulbg', 'bulbb'][k % 4], 7, 5).put((x, 7.12 - .013 * x * x + .34 * math.cos(x * 3.1), .34 * math.sin(x * 3.1))))
    return out + [lathe([(.1, 0), (.24, .04), (.24, .16), (.1, .2)], 'gold', 12, 40).put((0, 6.92, 0))]
def snowball():
    """1.3 big. Twigs and a lost mitten show it rolling."""
    out = [wobble(ball(1.28, 'snow', 20, 13), .09, 1.6), *[wobble(ball(.42, 'snow', 9, 6, (1, 1, .5)), .06, 3).put((1.12 * math.cos(e) * math.sin(a), 1.12 * math.sin(e), 1.12 * math.cos(e) * math.cos(a)), (-e, a, 0)) for a, e in ((.4, .3), (2.2, -.5), (3.9, .7), (5.2, -.2), (1.2, 1.1))]]
    for a, e, l in ((1.0, .2, .7), (3.2, -.2, .6), (4.6, .9, .5)):
        d = np.array([math.cos(e) * math.sin(a), math.sin(e), math.cos(e) * math.cos(a)]); up = np.array([.3, .5, -.2]); out += [tube([tuple(d * 1.1), tuple(d * 1.38 + up * .1), tuple(d * (1.3 + l * .35) + up * l * .6)], [.06, .05, .03], 'bark', 5, 2), tube([tuple(d * 1.38 + up * .1), tuple(d * 1.6 - up * .3)], [.035, .02], 'bark', 5, 1)]
    out += [ball(.24, 'cloth', 9, 7, (1, 1.25, .6)).put((.2, -.35, -1.28)), ball(.11, 'cloth', 7, 5, (1, 1.5, .8)).put((.44, -.3, -1.27), (0, 0, -.6)), lathe([(.2, 0), (.24, .03), (.24, .14), (.2, .17)], 'fur', 10, 180).put((.2, -.72, -1.18), (.25, 0, 0)), lathe([(0, -.05), (.12, 0), (.1, .5), (.0, .62)], 'orange', 8, 40).put((-1.05, .5, .6), (0, 0, .9))]; return out

RL, SIDE = 2.1, 1.3 # as in courses.js
def loop():
    """The lane is 8 wide; the ball comes in at x = -1.3, z = 0 and leaves at x = 1.3."""
    at = lambda a, lift=0: (SIDE * (a / PI - 1), RL - (RL - lift) * math.cos(a), (RL - lift) * math.sin(a)); N = 44; A = [2 * PI * k / N for k in range(N + 1)]; W = 1.05; v, f, c = [], [], []
    for a in A:
        for x, lift in ((-W, .02), (-W * .34, .0), (W * .34, .0), (W, .02), (W, -.14), (-W, -.14)): p = at(a, lift); v.append((p[0] + x, p[1], p[2]))
    ink = ['red', 'white', 'red', 'gold', 'gold', 'gold']
    for k in range(N):
        for i in range(6): j = (i + 1) % 6; f.append((k * 6 + i, (k + 1) * 6 + i, (k + 1) * 6 + j, k * 6 + j)); c.append(ink[i] if i != 1 else ('icing' if k % 4 < 2 else 'cream'))
    f += [tuple(range(6)), tuple(N * 6 + i for i in range(6))[::-1]]; c += ['gold', 'gold']
    band = Shape(v, f, c, 30); out = [band]
    for s in (-1, 1): out += [tube([(at(a, .1)[0] + s * W, *at(a, .1)[1:]) for a in A], .1, ['red', 'red', 'white', 'white'], 8, 0, twist=15, caps=True), *[ball(.085, ['bulby', 'bulbr', 'bulbg', 'bulbb'][k % 4], 7, 5).put((at(A[k * 2 + 5], -.02)[0] + s * (W + .12), *at(A[k * 2 + 5], -.02)[1:])) for k in range(18)]]
    # What the loop leans on: gingerbread, cut to fit under it on the way up and on the way down.
    for s in (-1, 1):
        arc = [(q, RL - math.sqrt(max(0, (RL + .14) ** 2 - q * q))) for q in np.linspace(.62, 1.9, 9)]
        p = plate([(q, y) for q, y in arc] + [(2.4, arc[-1][1]), (2.4, -.1), (.62, -.1)], 2.6, 'ginger', .03, 1).put(rot=(0, -H, 0)) # its x is now our z
        out += [p.put((-1.3, 0, 0)) if s < 0 else p.put(rot=(0, PI, 0)).put((1.3, 0, 0))]
    # The walls beside it.
    def wall(x0, x1, z0, z1): w, d = x1 - x0, z1 - z0; o = [box(w, 1, d, 'ginger', .06).put((0, .45, 0)), box(w + .1, .24, d + .14, 'icing', .1, 2).put((0, .98, 0))]; n = max(1, round(w / .8)); return group(o + [lathe([(0, 0), (.16, 0), (.17, .09), (.12, .19), (0, .23)], ['red', 'green', 'yellow', 'pink', 'mint'][k % 5], 9, 180).put((-w / 2 + w * (k + .5) / n, 1.08, 0)) for k in range(n)], ((x0 + x1) / 2, 0, (z0 + z1) / 2))
    out += [wall(-4, -2.6, -2.4, -.6), wall(2.6, 4, -2.4, -.6), wall(-4, -2.6, .6, 2.4), wall(2.6, 4, .6, 2.4)]
    out.append(gem_star(.62, .28, .3).put((0, 2 * RL + .62, 0))); out.append(tube([(0, 2 * RL + .1, 0), (0, 2 * RL + .5, 0)], .06, 'gold', 6, 0)); return out
def ledge():
    """A step down, 2 wide and 1 high, seen from below: it faces +z, and the felt above it ends at z = 0."""
    out = [box(2.0, 1.1, .5, 'stone2', .02).put((0, -.6, -.27))]
    rnd = random.Random(4)
    for j, cut in enumerate(([0, .34, .7, 1], [0, .18, .52, .85, 1], [0, .4, .68, 1])):
        for a, b in zip(cut, cut[1:]): out.append(box((b - a) * 2 - .035, .3, .2, rnd.choice(['stone', 'stone2', 'stone']), .04).put((-1 + a + b, -.86 + j * .32, -.09)))
    out += [tube([(-1, .015, -.07), (-.5, .03, -.05), (0, .02, -.08), (.5, .035, -.05), (1, .015, -.07)], .1, 'icing', 8, 3, sharp=180, caps=False)]
    for k in range(9): x = -.9 + k * .225; l = .16 + .3 * abs(math.sin(k * 2.3 + 1)); out.append(lathe([(0, -l), (.03, -l * .45), (.075, .02)], 'ice', 6, 180).put((x, -.02, .0)))
    return out
def cannon():
    """A snow cannon that blows towards +x. The wind of the hole comes out of it."""
    q = lambda parts: group(parts, (0, 1.75, 0), (0, 0, -H)) # built upright, then laid on its side
    out = [q([lathe([(.62, -.9), (.78, -.86), (.84, -.4), (.8, .5), (.9, .98), (.98, 1.02), (.98, 1.12), (.86, 1.12), (.74, .5), (.7, -.2), (0, -.2)], ['iron', 'red', 'red', 'red', 'white', 'white', 'white', 'steel', 'steel', 'dark'], 22, 30), lathe([(.8, -.02), (.86, -.02), (.86, .16), (.81, .16)], 'white', 22, 30)]), q([lathe([(0, .62), (.2, .5), (.22, 0)], 'gold', 12, 60), *[box(.2, .05, .62, 'silver', .01).put((0, .25, .42), (0, 0, .5)).put(rot=(0, 2 * PI * k / 5, 0)) for k in range(5)], *[ball(.05, 'lamp', 5, 4).put((.92 * math.sin(a), 1.13, .92 * math.cos(a))) for a in np.linspace(0, 2 * PI, 12, endpoint=False)]])]
    for s in (-1, 1): out += [tube([(0, 1.75, s * .92), (0, 1.1, s * .98), (-.1, .1, s * .8)], .1, 'steel', 8, 3), lathe([(0, -.08), (.2, -.08), (.2, .08), (0, .08)], 'gold', 10, 30).put(rot=(H, 0, 0)).put((0, 1.75, s * .92))]
    out += [box(1.7, .22, 1.9, 'wood', .06).put((-.05, .1, 0)), wobble(ball(.95, 'snow', 14, 6, (1, .22, 1.1)), .05, 2).put((-.1, .22, 0)), wobble(tube([(-.7, 2.6, 0), (0, 2.66, 0), (.75, 2.72, 0)], [.1, .3, .12], 'snow', 8, 3, sharp=180), .05, 3)]
    for s in (-1, 1): out.append(tube([(-1.15, -.06, s * .8), (-.9, .02, s * .8), (.8, .02, s * .8), (1.2, .3, s * .8)], .07, 'steel', 6, 3))
    return out


if __name__ == '__main__':
    toy('bauble', bauble(), deep=.25); toy('goal', goal(), floor=0, reach=.4, step=.012); toy('snowball', snowball(), deep=.4, step=.012); toy('loop', loop(), floor=0, reach=.7, step=.01); toy('ledge', ledge(), reach=.5, deep=.5); toy('cannon', cannon(), floor=0, reach=.8)
    save('holes')
