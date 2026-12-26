"""Every effect in the game, one function each. See build.py for how to turn them into files.

@sound(sheet, name, level, n): which file it goes in, what the game calls it, how loud it should
be (LUFS at its loudest), and how many versions to make of a sound that is heard often.
"""
from kit import *

ALL = []
def sound(sheet, name, level, n=1, loop=None):
    def keep(f): ALL.append((sheet, name, level, n, loop, f)); return f
    return keep
def pick(a, b): return rng.uniform(a, b)

SLEIGH, SNARE, KICK, CRASH, SPLASH, TRI = 83, 38, 36, 49, 55, 81
CELESTA, GLOCK, VIBES, MARIMBA, TUBULAR, HARP, TIMPANI, STRINGS, CHOIR, TRUMPET, TROMBONE, HORNS, BRASS, PICCOLO = 8, 9, 11, 12, 14, 46, 47, 48, 52, 56, 57, 60, 61, 72
def drum(notes, d): return inst('drums', notes, d)
def chord(at, notes, l, v=0.8): return [(at, n, l, v) for n in notes]
def tune(notes, step, at=0.0, v=0.85, hold=1.0):
    """[(note, beats)] as something to play."""
    out = []
    for n, b in notes:
        for q in (n if isinstance(n, (list, tuple)) else [n]):
            if q: out.append((at, q, b * step * hold, v))
        at += b * step
    return out


# ============================================================ building blocks
def snow(d=0.45, heavy=1.0):
    """A load of snow landing: a soft thump and the crunch of the crust."""
    puff = moving(coloured(d, -0.6), [(0, 2600), (0.06, 1200), (d, 260)]) * decay(d, 0.07 * heavy, 0.002)
    crunch = grains(d * 0.8, 170, _crumb, lambda u: (1 - u) ** 2.2)
    thump = sweep([(0, 170), (0.05, 95), (d, 60)], d) * decay(d, 0.05 * heavy)
    return mix((puff, 0, 0.9), (bp(white(d), 300, 1100) * decay(d, 0.035 * heavy, 0.002), 0, 0.6), (crunch, 0.004, 0.4), (thump, 0, 0.55 * heavy))
def _crumb():
    d = pick(0.004, 0.012); return bp(white(d + 0.004), pick(900, 2200), pick(3200, 6500)) * np.hanning(secs(d + 0.004))
def shards(d, rate, lo=2200, hi=7000, power=2.0): return grains(d, rate, lambda: glass(pick(lo, hi), 0.28, pick(0.03, 0.11)) * 0.6, lambda u: (1 - u) ** power)
def blast(size):
    """size 1: a snowball. 3: the big one."""
    d = 0.55 + 0.42 * size
    crack = hp(white(d), 1400) * decay(d, 0.01)
    body = moving(coloured(d, -0.8), [(0, 5200), (0.05, 2400), (0.12 + 0.08 * size, 700), (d, 130)]) * decay(d, 0.07 + 0.065 * size, 0.002)
    mid = bp(white(d), 260, 1000) * decay(d, 0.04 + 0.03 * size)
    low = sweep([(0, 190 - 20 * size), (0.04, 105 - 8 * size), (0.16 + 0.05 * size, 52), (d, 36)], d) * decay(d, 0.09 + 0.07 * size, 0.003)
    clods = grains(d * 0.9, 34 + 14 * size, lambda: lp(white(0.02), pick(500, 1900)) * np.hanning(secs(0.02)) * 1.6, lambda u: (u > 0.12) * (1 - u) ** 1.4)
    x = drive(mix((crack, 0, 0.5), (body, 0, 1.05), (mid, 0, 1.0), (low, 0, 0.8)), 2.2)
    return fade(room(mix((x, 0, 1), (clods, 0.05, 0.3)), 0.32, 0.5 + 0.35 * size, 1500, 5), 0.25)
def whoosh(d, a, b, c, q=1.2, peak_at=0.45):
    return moving(white(d), [(0, a), (d * peak_at, b), (d, c)], 'band', q) * np.sin(np.pi * np.linspace(0, 1, secs(d)) ** (np.log(0.5) / np.log(peak_at))) ** 1.5
def sleigh(times, d, v=0.8): return drum([(t, SLEIGH, 0.3, v * pick(0.8, 1)) for t in times], d)
def slide(a, b, d, wob=0.0):
    """A slide whistle."""
    t = T(d); hz = a * (b / a) ** (t / d) * (1 + wob * np.sin(2 * np.pi * 9 * t)); ph = 2 * np.pi * np.cumsum(hz) / SR
    x = np.sin(ph) + 0.22 * np.sin(2 * ph) + 0.1 * np.sin(3 * ph) + 0.05 * bp(white(d), 1500, 5000); return fade(x, 0.05, 0.015)
def hoof(k): return mix((wood(pick(300, 350) * (1 if k % 3 < 2 else 1.28), 0.16, 0.022, 1800), 0, 0.9), (lp(white(0.12), 900) * decay(0.12, 0.022), 0, 0.7), (_crumb(), 0.01, 0.3))
def tear(d):
    """Wrapping paper."""
    t = T(d); rip = np.abs(lp(white(d), 90, 1)); return bp(white(d), 1600, 7500) * (0.25 + rip / rip.max()) * points(d, [(0, 0.2), (0.05, 1), (d * 0.7, 0.8), (d, 0)])
def voice(d, f0, vowels, breath=0.03, rough=0.0):
    """A throat with formants. f0 and vowels: lists of (time, value); vowels are 'a', 'e', 'i', 'o' or 'u'."""
    F = {'a': (850, 1350, 2700), 'e': (520, 1850, 2600), 'i': (320, 2300, 3100), 'o': (500, 900, 2600), 'u': (340, 760, 2500), 'm': (260, 1000, 2100)}
    src = sweep(f0, d, 'saw') * (1 + rough * lp(white(d), 60)) + breath * white(d); out = np.zeros(secs(d))
    for k, (g, q) in enumerate([(1, 5), (0.6, 8), (0.28, 10)]): out += g * moving(src, [(t, F[v][k]) for t, v in vowels], 'band', q)
    return hp(out, 180)


# ============================================================ shared by all games, loaded first
@sound('common', 'tap', -30, 3)
def tap(k): return mix((bar([830, 900, 965][k], 0.16, 0.035, 2600), 0, 1), (wood(1500, 0.05, 0.006), 0, 0.25))
@sound('common', 'lock', -27)
def lock(k): return fade(room(mix((inst(MARIMBA, [(0, 79, 0.3, 0.9), (0.085, 86, 0.5, 0.95)], 0.7), 0, 1), (inst(GLOCK, [(0.085, 86, 0.5, 0.5)], 0.7), 0, 0.5)), 0.12, 0.5), 0.2)
@sound('common', 'tick', -28, 2)
def tick(k): return wood([1180, 1010][k], 0.09, 0.014, 5000)
@sound('common', 'turn', -26)
def turn(k): return fade(room(mix((inst(CELESTA, [(0, 79, 0.5, 0.9), (0.085, 83, 0.5, 0.9), (0.17, 86, 0.8, 1)], 1.1), 0, 1), (inst(VIBES, [(0, 67, 0.5, 0.6), (0.17, 74, 0.8, 0.6)], 1.1), 0, 0.6), (sleigh([0.17], 1.1), 0, 0.25)), 0.18, 0.7), 0.3)
@sound('common', 'join', -27)
def join(k): return fade(room(mix((inst(VIBES, [(0, 72, 0.4, 0.9), (0.13, 79, 0.9, 0.95)], 1.0), 0, 1), (sleigh([0.0, 0.13], 1.0), 0, 0.4)), 0.15, 0.6), 0.3)
@sound('common', 'bloop', -26)
def bloop(k): return mix((sweep([(0, 380), (0.07, 880)], 0.09) * decay(0.09, 0.05, 0.006), 0, 1), (sweep([(0, 620), (0.06, 1350)], 0.09) * decay(0.09, 0.04, 0.006), 0.075, 0.8))
@sound('common', 'tada', -19)
def tada(k):
    hit = [(0, 0.13), (0.17, 1.15)]; up = lambda ns: [n for at, l in hit for n in chord(at, ns, l, 0.95)]
    return fade(band([(TRUMPET, up([67, 72, 76, 79])), (BRASS, up([60, 64, 67])), (TROMBONE, up([48, 55])), (STRINGS, up([72, 76, 84])), (TIMPANI, up([36, 43])), (GLOCK, [(0.17, 84, 1, 0.7), (0.17, 91, 1, 0.6)]), ('drums', [(0, SNARE, 0.1, 0.7), (0.17, CRASH, 1.2, 0.75), (0.17, KICK, 0.2, 0.9)])], 1.9), 0.4)
@sound('common', 'fanfare', -18)
def fanfare(k):
    s = 0.27; mel = [(84, 2), (83, 1.5), (81, 0.5), (79, 3), (77, 1), (76, 2), (74, 2), (72, 4)]; th = [(76, 2), (74, 1.5), (72, 0.5), (71, 3), (69, 1), (67, 2), (65, 2), (64, 4)]; ba = [(48, 2), (48, 2), (43, 3), (41, 1), (43, 2), (43, 2), (48, 4)]
    end = 16 * s; hits = [(0, 48), (2 * s, 48), (4 * s, 43), (8 * s, 48), (10 * s, 43), (12 * s, 48)]
    roll = [(12 * s + j * 0.055, 48 if j % 2 else 36, 0.1, 0.45 + 0.03 * min(j, 16)) for j in range(17)]
    return fade(band([(TRUMPET, tune(mel, s, 0, 1, 0.95) + tune([(n - 12, b) for n, b in mel], s, 0, 0.7, 0.95)), (BRASS, tune(th, s, 0, 0.85, 0.95)), (HORNS, tune([(n - 12, b) for n, b in th], s, 0, 0.8)), (TROMBONE, tune(ba, s, 0, 0.9, 0.95)), (STRINGS, chord(end, [60, 64, 67, 72, 76, 84], 1.2, 0.8)), (TIMPANI, [(t, n, 0.5, 0.95) for t, n in hits] + roll + [(end, 36, 1, 1)]), (TUBULAR, tune([(72, 4), (67, 4), (72, 4), (72, 4)], s, 0, 0.6)), (TRUMPET, chord(end, [72, 76, 79, 84], 1.2, 1)), (GLOCK, tune([(n + 12 if n < 80 else n, b) for n, b in mel], s, 0, 0.55)), ('drums', [(0, CRASH, 1, 0.7), (end, CRASH, 1.5, 0.95), (end, KICK, 0.3, 1)] + [(j * s, SLEIGH, 0.2, 0.55) for j in range(0, 16)])], 6.4), 0.8)
@sound('common', 'win', -19)
def win(k):
    s = 0.155; mel = [(86, 1), (88, 1), (89, 1), (86, 1), (88, 3), (86, 1), (84, 2), (83, 2), (84, 4)]; end = 12 * s
    lo = [(77, 1), (79, 1), (81, 1), (77, 1), (79, 3), (77, 1), (76, 2), (74, 2), (76, 4)]
    return fade(band([(TRUMPET, tune([(n - 12, b) for n, b in mel], s, 0, 0.95, 0.85)), (PICCOLO, tune(mel, s, 0, 0.6, 0.9)), (BRASS, tune([(n - 12, b) for n, b in lo], s, 0, 0.8, 0.85)), (TROMBONE, tune([(55, 4), (48, 4), (55, 4), (48, 4)], s, 0, 0.9, 0.7)), (GLOCK, tune(mel, s, 0, 0.7)), (TIMPANI, [(0, 43, 0.3, 0.7), (4 * s, 36, 0.3, 0.7), (8 * s, 43, 0.3, 0.8), (end, 36, 1, 1)]), (STRINGS, chord(end, [60, 67, 72, 76, 84], 1.0, 0.8)), ('drums', [(j * s * 2, SNARE, 0.1, 0.45) for j in range(6)] + [(end, CRASH, 1.2, 0.85), (end, KICK, 0.2, 1)] + [(j * s, SLEIGH, 0.2, 0.55) for j in range(12)])], 3.4), 0.6)
@sound('common', 'drumroll', -21)
def roll(k):
    t, hits = 0.0, []
    while t < 2.95: u = t / 2.95; hits.append((t, 38 if len(hits) % 2 else 40, 0.06, 0.16 + 0.62 * u ** 1.5 + pick(-0.05, 0.05))); t += 0.043 + pick(-0.004, 0.004)
    return fade(room(drum(hits, 3.0), 0.16, 0.6), 0.02, 0.05)[:secs(3.0)]
@sound('common', 'slow', -22)
def slow(k):
    d = 1.7; return fade(room(mix((lp(sweep([(0, 420), (0.5, 210), (d, 62)], d, 'saw'), 1500) * points(d, [(0, 0), (0.05, 1), (1.0, 0.7), (d, 0)]), 0, 0.55), (moving(white(d), [(0, 4200), (0.6, 1100), (d, 160)], 'low') * points(d, [(0, 0), (0.12, 1), (d, 0)]), 0, 0.35), (sweep([(0, 150), (d, 60)], d, 'tri') * points(d, [(0, 0), (0.1, 1), (d, 0)]), 0, 0.4)), 0.3, 1.2, 2200), 0.4)
@sound('common', 'firework', -20, 2)
def firework(k):
    up = 0.42 + 0.08 * k; t = T(up); climb = np.sin(2 * np.pi * np.cumsum(np.interp(t, [0, up], [900, 2500 + 300 * k]) * (1 + 0.012 * np.sin(2 * np.pi * 31 * t))) / SR) * points(up, [(0, 0), (0.1, 0.5), (up, 0.12)])
    stars = grains(1.1, 60, lambda: hp(white(0.006), 2500) * np.hanning(secs(0.006)) * 1.5, lambda u: (u > 0.06) * (1 - u) ** 1.3)
    return fade(mix((climb, 0, 0.16), (blast(1.5) * 0.9, up, 1), (stars, up + 0.08, 0.4), (shards(0.9, 26, 2500, 6000), up + 0.1, 0.12)), 0.3)
@sound('common', 'applause', -21)
def applause(k): x = inst(126, [(0, 60, 3.6, 0.9), (0.2, 64, 3.4, 0.7)], 3.8); return fade(hp(x, 150), 1.6, 0.12)
@sound('common', 'ko', -21)
def ko(k):
    x = band([(TROMBONE, [(0.02, 67, 0.17, 0.9), (0.22, 66, 0.17, 0.9), (0.42, 65, 0.17, 0.9), (0.62, 64, 0.55, 1)]), (58, [(0.02, 55, 0.17, 0.7), (0.22, 54, 0.17, 0.7), (0.42, 53, 0.17, 0.7), (0.62, 52, 0.55, 0.8)])], 1.5)
    n = np.arange(len(x)) / SR; w = np.maximum(0, n - 0.66); warp = n - 0.0035 * np.sin(2 * np.pi * 6 * w) * (w > 0) * np.minimum(1, w * 6) # the last note wobbles
    return fade(np.interp(warp, n, x), 0.35)
@sound('common', 'snow', -22, 3)
def snowfall(k): return fade(room(snow(0.42 + 0.06 * k, 1 + 0.15 * k), 0.1, 0.4, 2000), 0.1)
@sound('common', 'smash', -22, 2)
def smash(k): return fade(room(mix((hp(white(0.05), 2500) * decay(0.05, 0.006), 0, 0.6), (glass(1900 + 500 * k, 0.6, 0.09), 0, 0.8), (shards(0.75, 85), 0.004, 0.55)), 0.18, 0.7, 6000), 0.25)
@sound('common', 'splat', -23, 2)
def splat(k):
    d = 0.42; return fade(mix((moving(white(d), [(0, 2600), (0.05, 1100), (d, 300)], 'band', 1.1) * decay(d, 0.045, 0.002), 0, 1.5), (sweep([(0, 420 + 80 * k), (0.07, 150), (d, 90)], d) * decay(d, 0.045), 0, 0.8), (grains(0.26, 34, lambda: sweep([(0, pick(500, 900)), (0.03, pick(900, 1600))], 0.035) * np.hanning(secs(0.035)), lambda u: (1 - u) ** 1.5), 0.05, 0.2)), 0.08)
@sound('common', 'shield', -24)
def shield(k): return fade(room(mix((inst(CELESTA, [(0, 64, 0.6, 0.8), (0.06, 71, 0.6, 0.85), (0.12, 78, 0.8, 0.9), (0.18, 83, 0.8, 0.8)], 1.2), 0, 1), (inst(CHOIR, chord(0, [64, 71, 76], 0.45, 0.6), 1.2), 0, 0.35), (whoosh(0.5, 1500, 5200, 7000, 2), 0, 0.12)), 0.25, 0.9), 0.4)
@sound('common', 'gust', -23)
def gust(k):
    d = 2.3; e = points(d, [(0, 0), (0.35, 0.7), (0.75, 1), (1.2, 0.55), (1.55, 0.85), (d, 0)]); w = [(0, 420), (0.7, 1500), (1.2, 700), (1.6, 1250), (d, 380)]
    return mix((moving(white(d), w, 'band', 1.1) * e, 0, 1), (moving(white(d), [(t, f * 1.45) for t, f in w], 'band', 16) * e ** 2, 0, 0.75), (moving(white(d), [(t, f * 0.83) for t, f in w], 'band', 22) * e ** 2, 0, 0.6), (lp(white(d), 260) * e, 0, 0.7))
@sound('common', 'gallop', -21)
def gallop(k):
    d = 2.75; x = np.zeros(secs(d + 0.3))
    for j in range(27): i = secs(j // 3 * 0.3 + (j % 3) * 0.085 + pick(0, 0.008)); h = hoof(j) * pick(0.75, 1); x[i:i + len(h)] += h
    return fade(room(mix((x, 0, 1), (sleigh([q * 0.15 for q in range(18)], d, 0.75), 0, 0.22)), 0.1, 0.5, 2200), 0.25)[:secs(d + 0.2)]
@sound('common', 'splash', -21)
def splash(k):
    d = 1.15; bubbles = grains(0.8, 40, lambda: sweep([(0, pick(350, 900)), (0.05, pick(700, 2000))], 0.055) * np.hanning(secs(0.055)), lambda u: (u > 0.1) * (1 - u))
    return fade(room(mix((moving(white(d), [(0, 1200), (0.05, 5200), (0.3, 1900), (d, 500)], 'low') * points(d, [(0, 0), (0.012, 1), (0.12, 0.5), (0.4, 0.16), (d, 0)]), 0, 0.75), (sweep([(0, 260), (0.12, 80)], 0.2) * decay(0.2, 0.05), 0, 0.8), (bubbles, 0.06, 0.24)), 0.15, 0.7), 0.3)
@sound('common', 'pop', -25, 2)
def pop(k): return mix((sweep([(0, 240 + 60 * k), (0.035, 920)], 0.05) * np.hanning(secs(0.05)), 0, 1), (hp(white(0.02), 1800) * decay(0.02, 0.003), 0.012, 0.5))
@sound('common', 'whoosh', -26)
def swish(k): return whoosh(0.4, 600, 2600, 900, 1.3)
@sound('common', 'paper', -26, 2)
def paper(k): return fade(tear(0.42 + 0.08 * k), 0.08)


# ============================================================ tanks
@sound('tanks', 'fire', -20, 3)
def fire(k):
    d = 0.6; tube = [300, 330, 275][k]
    x = drive(mix((hp(white(d), 1500) * decay(d, 0.006), 0, 0.5), (moving(coloured(d, -0.6), [(0, 4200), (0.05, 1500), (d, 220)]) * decay(d, 0.06, 0.002), 0, 0.9), (sweep([(0, 260), (0.03, 140), (0.15, 70), (d, 48)], d) * decay(d, 0.075), 0, 0.9), (modal(d, [(tube, 1, 0.05), (tube * 2.05, 0.6, 0.04), (tube * 3.1, 0.4, 0.03)], 3000), 0, 0.75)), 2.2)
    return fade(room(x, 0.2, 0.7, 1600, 7), 0.2)
@sound('tanks', 'firebig', -17)
def firebig(k):
    d = 1.0; x = drive(mix((hp(white(d), 1200) * decay(d, 0.01), 0, 0.5), (moving(coloured(d, -0.8), [(0, 4600), (0.08, 1500), (d, 160)]) * decay(d, 0.13, 0.002), 0, 1.0), (sweep([(0, 200), (0.05, 98), (0.25, 50), (d, 36)], d) * decay(d, 0.15), 0, 0.9), (modal(d, [(190, 1, 0.09), (395, 0.6, 0.06), (640, 0.5, 0.05)], 2500), 0, 0.85)), 2.4)
    return fade(room(x, 0.3, 1.1, 1400, 7), 0.3)
@sound('tanks', 'launch', -21)
def launch(k):
    d = 1.05; e = points(d, [(0, 0.2), (0.04, 1), (0.3, 0.8), (d, 0)])
    return fade(mix((moving(white(d), [(0, 500), (0.25, 1900), (d, 3400)], 'band', 0.9) * e, 0, 1), (grains(d * 0.9, 70, _crumb, lambda u: 1 - u), 0, 0.35), (sweep([(0, 160), (0.1, 70)], 0.2) * decay(0.2, 0.05), 0, 0.9), (sweep([(0, 700), (d, 1900)], d) * e, 0, 0.05)), 0.2)
@sound('tanks', 'shot', -24, 3)
def shot(k): return mix((wood([620, 700, 780][k], 0.14, 0.018, 4500), 0, 0.9), (sweep([(0, 210), (0.06, 80)], 0.14) * decay(0.14, 0.025), 0, 0.9), (hp(white(0.05), 2200) * decay(0.05, 0.006), 0, 0.45))
@sound('tanks', 'boom1', -18, 3)
def boom1(k): return blast(0.9 + 0.1 * k)
@sound('tanks', 'boom2', -15, 3)
def boom2(k): return blast(1.8 + 0.12 * k)
@sound('tanks', 'boom3', -12, 1)
def boom3(k): return blast(3.2)
@sound('tanks', 'glass', -25, 3)
def ping(k): f = [1240, 1480, 1660][k]; return fade(room(mix((glass(f, 0.9, 0.24), 0, 1), (wood(900, 0.05, 0.006), 0, 0.3)), 0.22, 0.9, 7000), 0.3)
@sound('tanks', 'candy', -24, 2)
def candy(k): return grains(0.26, 48, lambda: wood(pick(1700, 3600), 0.05, 0.006, 8000), lambda u: (1 - u) ** 1.3)
@sound('tanks', 'knock', -22, 2)
def knock(k): return mix((wood(210 + 50 * k, 0.3, 0.05, 1600), 0, 1), (wood(390, 0.2, 0.03), 0.055, 0.5), (sweep([(0, 130), (0.1, 60)], 0.2) * decay(0.2, 0.04), 0, 0.6))
@sound('tanks', 'ring', -24)
def ringing(k): return fade(mix((tin(1310, 0.9, 0.22), 0, 0.6), (glass(2350, 0.9, 0.26), 0.02, 0.6)), 0.2)
@sound('tanks', 'flame', -22)
def flame(k):
    d = 1.1; return fade(mix((moving(coloured(d, -0.5), [(0, 300), (0.12, 1500), (0.5, 700), (d, 260)]) * points(d, [(0, 0), (0.07, 1), (0.4, 0.55), (d, 0)]) * (1 + 0.4 * lp(white(d), 18) * 6), 0, 0.7), (grains(d, 38, _crumb, lambda u: 1 - u * 0.8), 0, 0.5)), 0.3)
@sound('tanks', 'crate', -21)
def crate(k): return fade(room(mix((tear(0.36), 0, 0.5), (inst(CELESTA, [(0.12 + j * 0.06, n, 0.5, 0.85) for j, n in enumerate([72, 76, 79, 84, 88])], 1.3), 0, 1), (inst(HARP, [(0.12 + j * 0.03, n, 0.6, 0.6) for j, n in enumerate([60, 64, 67, 72, 76, 79, 84])], 1.3), 0, 0.5), (sleigh([0.12, 0.27, 0.42], 1.3, 0.7), 0, 0.35)), 0.15, 0.7), 0.35)
@sound('tanks', 'hush', -22)
def hush(k):
    n = [(0, 79, 0.7, 0.8), (0.62, 81, 0.3, 0.75), (0.86, 79, 0.5, 0.75), (1.3, 76, 1.5, 0.8)]
    return fade(band([(10, n), (CELESTA, [(a, b, c, v * 0.7) for a, b, c, v in n]), (CHOIR, chord(0, [60, 64, 67], 1.25, 0.4) + chord(1.3, [60, 64, 67, 72], 1.3, 0.45)), (STRINGS, chord(0, [48, 55], 2.6, 0.3))], 3.3), 0.9)
@sound('tanks', 'overkill', -17)
def overkill(k):
    s = 0.125; m = [(67, 1), (67, 1), (67, 1), (63, 7)]; dn = lambda o: tune([(n - o, b) for n, b in m], s, 0, 1, 0.9)
    return fade(band([(STRINGS, dn(0) + dn(12) + dn(24)), (BRASS, dn(0) + dn(12)), (TROMBONE, dn(12) + dn(24)), (HORNS, dn(12)), (TIMPANI, [(0, 43, 0.1, 0.8), (s, 43, 0.1, 0.8), (2 * s, 43, 0.1, 0.9), (3 * s, 39, 1, 1)]), ('drums', [(3 * s, CRASH, 1, 0.7), (3 * s, KICK, 0.3, 1)])], 1.7), 0.4)
@sound('tanks', 'creak', -25)
def creak(k):
    d = 0.85; t = T(d); hz = np.interp(t, [0, 0.3, 0.38, d], [26, 58, 30, 88]) * (1 + 0.1 * lp(white(d), 14) * 9); ph = np.cumsum(hz) / SR; pulses = np.diff(np.floor(ph), prepend=0) * rng.uniform(0.5, 1, len(t))
    x = sum(g * ring(pulses, f, q) for f, q, g in [(420, 14, 1), (910, 18, 0.9), (1650, 22, 0.7), (2700, 20, 0.35)]); return fade(x * points(d, [(0, 0.3), (0.28, 1), (0.36, 0.3), (0.8, 1), (d, 0)]), 0.04)
@sound('tanks', 'snap', -17)
def snap(k):
    bang = drive(mix((hp(white(0.2), 1200) * decay(0.2, 0.012), 0, 1), (bp(white(0.2), 400, 2500) * decay(0.2, 0.025), 0, 0.9), (sweep([(0, 260), (0.05, 90)], 0.2) * decay(0.2, 0.04), 0, 0.8)), 2)
    return fade(room(mix((bang, 0, 1), (tear(0.5) * 0.6, 0.08, 0.25), (inst(GLOCK, [(0.12 + j * 0.055, n, 0.5, 0.8) for j, n in enumerate([84, 88, 91, 96])], 1.2), 0, 0.5)), 0.22, 0.8, 4500), 0.3)
@sound('tanks', 'rimshot', -20)
def rimshot(k): return fade(room(drum([(0, 38, 0.1, 0.85), (0.15, 45, 0.2, 0.95), (0.3, 43, 0.2, 0.9), (0.5, KICK, 0.2, 0.9), (0.5, SPLASH, 1.0, 0.95), (0.5, 37, 0.1, 0.8)], 1.7), 0.12, 0.5), 0.5)
@sound('tanks', 'ghost', -23)
def ghost(k):
    d = 1.6; f = lambda m: [(0, 300 * m), (0.4, 560 * m), (0.75, 520 * m), (1.2, 330 * m), (d, 250 * m)]; e = points(d, [(0, 0), (0.25, 1), (1.0, 0.8), (d, 0)]); t = T(d); vib = 1 + 0.006 * np.sin(2 * np.pi * 5.5 * t)
    return fade(room(mix((voice(d, f(1), [(0, 'u'), (0.45, 'o'), (d, 'u')], 0.12) * e, 0, 1), (voice(d, f(1.012), [(0, 'u'), (0.45, 'o'), (d, 'u')], 0.1) * e, 0.03, 0.8), (np.interp(t * vib, t, sweep(f(1), d)) * e, 0, 0.12)), 0.6, 1.8, 2500), 0.7)[:secs(2.4)]
@sound('tanks', 'soak', -25, 2)
def soak(k): return fade(mix((glass(760 + 130 * k, 0.4, 0.09), 0, 1), (sweep([(0, 300), (0.08, 140)], 0.15) * decay(0.15, 0.03), 0, 0.7), (whoosh(0.2, 3000, 5000, 6000, 2, 0.2), 0, 0.12)), 0.1)
@sound('tanks', 'freeze', -23)
def freeze(k): d = 1.0; return fade(room(mix((grains(0.5, 60, lambda: glass(pick(1800, 6500), 0.25, 0.05), lambda u: u ** 0.7), 0, 0.5), (inst(CELESTA, [(0.05 * j, n, 0.6, 0.7) for j, n in enumerate([81, 85, 88, 93])], d), 0, 0.8), (grains(0.5, 50, lambda: wood(pick(1400, 3000), 0.04, 0.004, 9000), lambda u: 1 - u), 0.1, 0.35)), 0.25, 0.9, 7000), 0.35)
@sound('tanks', 'zap', -23, 2)
def zap(k):
    d = 0.45; t = T(d); hz = np.interp(t, [0, 0.06, d], [1700, 700 + 200 * k, 130]) * (1 + 0.5 * lp(white(d), 700) * 2.2); buzz = np.sign(np.sin(2 * np.pi * np.cumsum(np.abs(hz)) / SR)); gate = 0.35 + 0.65 * (np.sin(2 * np.pi * 105 * t) > -0.2)
    return fade(mix((lp(buzz, 5200) * gate * decay(d, 0.13), 0, 0.5), (hp(white(d), 3000) * gate * decay(d, 0.08), 0, 0.3), (hp(white(0.02), 1500) * decay(0.02, 0.003), 0, 0.8)), 0.08)
@sound('tanks', 'swap', -24)
def swap(k): return fade(room(mix((slide(380, 1300, 0.28), 0, 0.4), (slide(1300, 380, 0.28), 0.2, 0.4), (whoosh(0.45, 700, 3000, 900), 0, 0.5), (inst(GLOCK, [(0.02, 84, 0.4, 0.5), (0.3, 91, 0.5, 0.6)], 0.8), 0, 0.4)), 0.2, 0.7), 0.25)
@sound('tanks', 'hop', -24)
def hop(k): return fade(room(mix((slide(260, 1500, 0.34), 0, 0.5), (moving(white(0.45), [(0, 2600), (0.45, 400)], 'low') * decay(0.45, 0.1, 0.01), 0.28, 0.6)), 0.15, 0.6), 0.15)
@sound('tanks', 'leap', -25)
def leap(k): d = 0.36; t = T(d); return fade(mix((np.sin(2 * np.pi * np.cumsum(260 * 2 ** (t / d * 1.3) * (1 + 0.09 * np.sin(2 * np.pi * 24 * t))) / SR) * decay(d, 0.16, 0.005), 0, 1), (whoosh(d, 700, 1900, 900), 0, 0.3)), 0.06)
@sound('tanks', 'lay', -27)
def lay(k): return mix((sweep([(0, 760), (0.05, 330)], 0.07) * np.hanning(secs(0.07)), 0, 1), (sweep([(0, 300), (0.03, 700)], 0.04) * np.hanning(secs(0.04)), 0.06, 0.7))
@sound('tanks', 'sneeze', -20)
def sneeze(k):
    a = 0.42; b = 0.75; inhale = moving(white(a), [(0, 900), (a, 2600)], 'band', 1.6) * points(a, [(0, 0), (0.3, 1), (a, 0)]); ah = voice(a, [(0, 260), (a, 420)], [(0, 'a'), (a, 'a')], 0.1) * points(a, [(0, 0), (0.25, 0.7), (a, 0.1)])
    choo = moving(white(b), [(0, 5600), (0.12, 3000), (b, 700)], 'band', 0.8) * points(b, [(0, 0), (0.012, 1), (0.15, 0.6), (b, 0)]); oo = voice(b, [(0, 480), (b, 210)], [(0, 'u'), (0.2, 'u')], 0.1) * points(b, [(0, 0), (0.05, 1), (0.35, 0.4), (b, 0)])
    return fade(room(mix((inhale, 0, 0.3), (ah, 0, 0.35), (choo, a, 1.3), (oo, a + 0.02, 0.8), (sweep([(0, 170), (0.1, 60)], 0.2) * decay(0.2, 0.06), a, 0.7)), 0.2, 0.9), 0.3)
@sound('tanks', 'bell', -15)
def bell(k):
    f = 196; m = [(0.5, 0.55, 2.4), (1, 0.9, 1.7), (1.19, 0.75, 1.3), (1.5, 0.4, 1.0), (2, 1.0, 1.1), (2.51, 0.5, 0.7), (2.66, 0.45, 0.6), (3.01, 0.5, 0.5), (4.17, 0.4, 0.35), (5.43, 0.28, 0.25), (6.8, 0.2, 0.17), (8.2, 0.12, 0.12)]
    return fade(room(mix((modal(3.3, [(f * r, a, q) for r, a, q in m], 6000, 0.0025), 0, 1), (tin(900, 0.2, 0.03), 0, 0.35), (wood(260, 0.15, 0.03), 0, 0.5)), 0.25, 1.6, 3000), 1.2)[:secs(3.4)]
@sound('tanks', 'heal', -25)
def heal(k): return fade(room(mix((inst(HARP, [(j * 0.045, n, 0.8, 0.75) for j, n in enumerate([60, 64, 67, 71, 74, 79])], 1.3), 0, 1), (inst(CHOIR, chord(0.05, [60, 67, 71, 76], 0.6, 0.5), 1.3), 0, 0.5)), 0.2, 0.9), 0.4)
@sound('tanks', 'vortex', -22)
def vortex(k):
    d = 1.6; t = T(d); spin = 0.55 + 0.45 * np.sin(2 * np.pi * np.cumsum(np.interp(t, [0, d], [3, 15])) / SR); e = points(d, [(0, 0), (0.3, 0.7), (1.4, 1), (d, 0)])
    return mix((moving(white(d), [(0, 300), (d, 2300)], 'band', 3) * spin * e, 0, 1.4), (moving(white(d), [(0, 460), (d, 3700)], 'band', 12) * spin * e, 0, 0.7), (sweep([(0, 60), (d, 190)], d, 'tri') * e, 0, 0.5))
@sound('tanks', 'dig', -26, 2)
def dig(k): return grains(0.17, 95, lambda: mix((_crumb(), 0, 1), (lp(white(0.02), 700) * np.hanning(secs(0.02)), 0, 1.2)), lambda u: 1 - u * 0.6)[:secs(0.24)]
@sound('tanks', 'crack', -15)
def crack(k):
    d = 2.3; x = np.zeros(secs(d))
    for at, g in [(0, 1), (0.13, 0.7), (0.31, 0.85), (0.38, 0.5), (0.62, 0.6), (0.95, 0.35)]: c = mix((hp(white(0.25), 900) * decay(0.25, 0.01), 0, 0.9), (modal(0.25, [(pick(500, 900), 1, 0.03), (pick(1500, 2500), 0.7, 0.02)], 7000), 0, 0.8), (sweep([(0, 180), (0.2, 50)], 0.25) * decay(0.25, 0.06), 0, 1)); i = secs(at); x[i:i + len(c)] += c * g
    return fade(room(mix((x, 0, 1), (lp(coloured(d, -1), 240) * points(d, [(0, 0.4), (0.5, 1), (d, 0)]), 0, 0.5), (grains(d * 0.8, 40, lambda: glass(pick(1300, 4200), 0.2, 0.03), lambda u: (1 - u)), 0.05, 0.2)), 0.35, 1.5, 2600), 0.6)[:secs(2.6)]
@sound('tanks', 'split', -24)
def split(k): return fade(mix((pop(0), 0, 1), (snow(0.2, 0.6), 0.01, 0.6), (shards(0.35, 40, 3000, 7000), 0.02, 0.25)), 0.1)
@sound('tanks', 'mound', -20)
def mound(k): d = 1.0; return fade(mix((lp(coloured(d, -1), 420) * points(d, [(0, 0), (0.2, 1), (0.6, 0.6), (d, 0)]), 0, 0.7), (grains(0.8, 130, _crumb, lambda u: np.sin(np.pi * min(1, u * 1.4)) ** 0.7), 0, 0.35), (snow(0.4, 1.3), 0, 0.5)), 0.2)
@sound('tanks', 'flare', -26)
def flare(k): d = 0.9; return fade(moving(white(d), [(0, 1500), (0.1, 4500), (d, 2600)], 'band', 1.0) * points(d, [(0, 0), (0.03, 1), (0.3, 0.45), (d, 0)]) * (1 + 1.5 * np.abs(lp(white(d), 45)) * 5), 0.2)
@sound('tanks', 'toot', -23)
def toot(k):
    d = 0.75; e = lambda a, l: points(d, [(0, 0), (a, 0), (a + 0.03, 1), (a + l, 0.9), (a + l + 0.05, 0), (d, 0)] if a else [(0, 0), (0.03, 1), (l, 0.9), (l + 0.05, 0), (d, 0)]); reed = sum(sweep([(0, f * 0.96), (0.05, f), (d, f)], d) + 0.35 * sweep([(0, f * 1.92), (0.05, 2 * f), (d, 2 * f)], d) for f in (466, 587, 698)) / 3 + 0.1 * bp(white(d), 900, 4000)
    return fade(room(reed * (e(0, 0.13) + e(0.22, 0.35)), 0.25, 0.8, 4000), 0.2)
@sound('tanks', 'honk', -25)
def honk(k):
    def one(d, f): return voice(d, [(0, f * 0.85), (0.04, f * 1.1), (d, f * 0.9)], [(0, 'e'), (d, 'a')], 0.05, 1.0) * points(d, [(0, 0), (0.02, 1), (d * 0.7, 0.8), (d, 0)])
    return mix((one(0.14, 400), 0, 1), (one(0.2, 440), 0.19, 1))
@sound('tanks', 'chirp', -27)
def chirp(k): return mix(*[(sweep([(0, a), (l * 0.5, b), (l, c)], l) * np.hanning(secs(l)), at, g) for at, l, a, b, c, g in [(0, 0.07, 3200, 4300, 3500, 0.8), (0.09, 0.05, 3900, 4600, 4000, 0.7), (0.16, 0.09, 3000, 4700, 3300, 1), (0.28, 0.12, 4200, 3500, 4500, 0.8)]])
SYL = [('m', 'a'), ('b', 'o'), ('d', 'i'), ('n', 'e'), ('w', 'a'), ('p', 'u'), ('l', 'a'), ('g', 'o')]
@sound('tanks', 'say', -25, 8)
def say(k):
    c, v = SYL[k]; d = 0.135; onset = {'m': 0.045, 'n': 0.04, 'l': 0.03, 'w': 0.05}.get(c, 0.012); start = {'m': 'm', 'n': 'm', 'w': 'u', 'l': 'e'}.get(c, 'u' if c in 'bpg' else 'i')
    x = voice(d, [(0, 430), (0.05, 470), (d, 400)], [(0, start), (onset, start), (onset + 0.03, v), (d, v)], 0.04) * points(d, [(0, 0), (0.008, 0.45 if c in 'mnlw' else 0.05), (onset, 0.5), (onset + 0.015, 1), (d * 0.7, 0.85), (d, 0)])
    return mix((x, 0, 1), (bp(white(0.012), 800, 4000) * np.hanning(secs(0.012)), 0, 0.35 if c in 'bpdg' else 0))
@sound('tanks', 'treads', -27, 1, loop=1.0)
def treads(P):
    n = secs(P); x = np.zeros(3 * n)
    for j in range(3 * 22): i = j * n // 22; r = np.random.default_rng(j % 22); p = modal(0.09, [(118 + r.uniform(-6, 6), 1, 0.02), (240, 0.6, 0.014), (520, 0.35, 0.009)], 1800) * r.uniform(0.7, 1); p = p[:3 * n - i]; x[i:i + len(p)] += p
    for j in range(3 * 11): i = j * n // 11 + 700; r = np.random.default_rng(50 + j % 11); c = np.asarray(modal(0.05, [(1500 + 500 * r.uniform(), 0.5, 0.006), (2900, 0.3, 0.004)], 9000)) * r.uniform(0.3, 1); c = c[:max(0, 3 * n - i)]; x[i:i + len(c)] += c * 0.5
    return hp(lp(drive(np.tile(x[n:2 * n], 3), 1.6), 5000), 150)[n:2 * n]


# ============================================================ race and kart race
def motor(P, pulses, tone, bright, whine):
    """A toy two-stroke. The same `pulses` puffs in every P seconds."""
    n = secs(P); f0 = pulses / P; x = np.zeros(3 * n)
    for j in range(3 * pulses):
        i = int(j * n / pulses); r = np.random.default_rng(j % pulses + pulses); d = min(0.05, 2.2 / f0); t = np.arange(secs(d)) / SR
        p = sum(a * np.exp(-t / q) * np.sin(2 * np.pi * f * (1 + 0.02 * r.standard_normal()) * t) for f, a, q in [(tone, 1, 0.011), (tone * 2.3, 0.6, 0.007), (tone * 4.6, 0.35 * bright, 0.004), (tone * 8.2, 0.2 * bright, 0.002)]) + 0.25 * bright * r.standard_normal(len(t)) * np.exp(-t / 0.0022)
        p = p[:3 * n - i]; x[i:i + len(p)] += p * r.uniform(0.82, 1.0) * (1.12 if j % 2 else 1)
    t = np.arange(3 * n) / SR; w = round(f0 * 8.5 * P) / P; x += whine * (np.sin(2 * np.pi * w * t + 1.5 * np.sin(2 * np.pi * f0 / 2 * t)) + 0.4 * np.sin(2 * np.pi * 2 * w * t))
    y = np.tile(x[n:2 * n], 3); return lp(hp(drive(y, 1.8), 130), 6500)[n:2 * n] # a phone cannot play what is lower
@sound('race', 'motor1', -24, 1, loop=0.8)
def motor1(P): return motor(P, 44, 165, 0.5, 0.03)
@sound('race', 'motor2', -24, 1, loop=0.8)
def motor2(P): return motor(P, 80, 215, 0.8, 0.06)
@sound('race', 'motor3', -24, 1, loop=0.8)
def motor3(P): return motor(P, 128, 290, 1.0, 0.09)
def texture(P, seed, f):
    n = secs(P); r = np.random.default_rng(seed).standard_normal(n); return f(np.tile(r, 3))[n:2 * n]
@sound('race', 'skid', -27, 1, loop=1.0)
def skid(P):
    n = secs(P); t = np.arange(n) / SR; am = 0.75 + 0.25 * texture(P, 5, lambda x: lp(x, 14)) / 0.02 * 0.4
    return texture(P, 4, lambda x: bp(x, 1300, 3600)) * am + 0.9 * texture(P, 6, lambda x: ring(x, 1180, 28)) + 0.6 * texture(P, 7, lambda x: ring(x, 1570, 30))
@sound('race', 'deep', -26, 1, loop=1.0)
def deep(P):
    n = secs(P); x = np.zeros(3 * n); r = np.random.default_rng(11); spots = [(int(r.uniform(0, n)), r.uniform(0.3, 1), r.uniform(0.006, 0.014), r.uniform(700, 2200)) for _ in range(120)]
    for i, g, d, f in spots:
        c = np.random.default_rng(i).standard_normal(secs(d)) * np.hanning(secs(d)) * g; c = bp(c, f, 4200, 1)
        for q in range(3): a = i + q * n; b = c[:max(0, 3 * n - a)]; x[a:a + len(b)] += b
    x = x[n:2 * n]; y = texture(P, 12, lambda y: lp(y, 700)); return x / np.abs(x).max() + 0.5 * y / np.abs(y).max()
@sound('race', 'count', -22)
def count(k): return fade(room(mix((inst(VIBES, [(0, 69, 0.3, 1)], 0.6), 0, 1), (inst(TIMPANI, [(0, 45, 0.3, 0.9)], 0.6), 0, 1.6), (drum([(0, SNARE, 0.1, 0.6)], 0.6), 0, 0.5)), 0.12, 0.5), 0.2)
@sound('race', 'go', -18)
def go(k): return fade(band([(TRUMPET, chord(0, [69, 73, 76, 81], 0.6, 1)), (BRASS, chord(0, [57, 64, 69], 0.6, 0.9)), (TROMBONE, chord(0, [45, 52], 0.6, 0.9)), (GLOCK, chord(0, [81, 88], 0.8, 0.8)), (TIMPANI, [(0, 45, 0.6, 1)]), ('drums', [(0, CRASH, 1, 0.8), (0, KICK, 0.3, 1), (0, SLEIGH, 0.3, 0.8), (0.12, SLEIGH, 0.3, 0.8), (0.24, SLEIGH, 0.3, 0.8)])], 1.3), 0.4)
@sound('race', 'spark', -26)
def spark(k): return fade(mix((grains(0.3, 90, _crumb, lambda u: 1 - u), 0, 0.5), (glass(1750, 0.4, 0.09), 0, 0.6), (glass(2350, 0.4, 0.09), 0.05, 0.6)), 0.1)
@sound('race', 'gold', -24)
def gold(k): return fade(mix((grains(0.4, 110, _crumb, lambda u: 1 - u), 0, 0.5), *[(glass(f, 0.5, 0.13), j * 0.045, 0.55) for j, f in enumerate([1570, 1975, 2350, 3140])]), 0.15)
@sound('race', 'turbo', -19)
def turbo(k):
    d = 1.0; e = points(d, [(0, 0), (0.03, 1), (0.35, 0.75), (d, 0)])
    return fade(mix((moving(white(d), [(0, 600), (0.15, 2400), (d, 900)], 'band', 0.8) * e, 0, 1.2), (lp(sweep([(0, 95), (0.3, 260), (d, 150)], d, 'saw'), 1800) * e, 0, 0.45), (sweep([(0, 190), (0.12, 60)], 0.25) * decay(0.25, 0.07), 0, 1), (grains(d * 0.8, 60, _crumb, lambda u: 1 - u), 0, 0.3)), 0.25)
@sound('race', 'pad', -21)
def pad(k): d = 0.7; return fade(mix((whoosh(d, 700, 4200, 1500, 1.0, 0.25), 0, 1), (inst(GLOCK, [(j * 0.04, n, 0.3, 0.8) for j, n in enumerate([76, 81, 85, 88])], d), 0, 0.8), (sweep([(0, 160), (0.25, 520)], 0.3, 'tri') * decay(0.3, 0.12, 0.01), 0, 0.5)), 0.2)
@sound('race', 'wall', -19, 2)
def wall(k): return fade(mix((snow(0.5, 1.3), 0, 1), (tin(330 + 60 * k, 0.45, 0.06), 0, 0.5), (tin(820, 0.3, 0.05), 0.06, 0.25)), 0.12)
@sound('race', 'lap', -22)
def lap(k): return fade(room(mix((inst(TUBULAR, [(0, 79, 0.4, 0.9), (0.12, 84, 0.9, 1)], 1.2), 0, 1), (inst(GLOCK, [(0, 91, 0.3, 0.6), (0.12, 96, 0.8, 0.7)], 1.2), 0, 0.25), (sleigh([0, 0.12, 0.24], 1.2), 0, 0.2)), 0.12, 0.6), 0.4)
@sound('race', 'last', -19)
def last(k):
    s = 0.105; m = [(76, 1), (76, 1), (76, 2), (76, 1), (76, 1), (76, 2), (76, 1), (79, 1), (84, 4)]; end = 10 * s
    return fade(band([(TRUMPET, tune(m, s, 0, 0.95, 0.8)), (BRASS, tune([(n - 4, b) for n, b in m[:-1]] + [([72, 76], 4)], s, 0, 0.8, 0.8)), (TROMBONE, tune([(48, 4), (48, 4), (55, 2), (48, 4)], s, 0, 0.9, 0.5)), (GLOCK, tune([(n + 12, b) for n, b in m], s, 0, 0.8)), ('drums', [(j * s, SLEIGH, 0.2, 0.8) for j in range(0, 14)] + [(j * 2 * s, SNARE, 0.1, 0.5) for j in range(5)] + [(end, CRASH, 0.8, 0.8), (end, KICK, 0.3, 1)])], 2.1), 0.45)
@sound('race', 'home', -18)
def home(k):
    s = 0.15; m = [(79, 1), (79, 1), (77, 1), (74, 1), (72, 2), (79, 1), (84, 4)]; end = 7 * s; lo = [(76, 1), (76, 1), (74, 1), (71, 1), (67, 2), (76, 1), ([76, 79], 4)]
    return fade(band([(TRUMPET, tune(m, s, 0, 1, 0.85)), (BRASS, tune(lo, s, 0, 0.85, 0.85)), (TROMBONE, tune([(55, 2), (43, 2), (48, 2), (55, 1), (48, 4)], s, 0, 0.95, 0.8)), (GLOCK, tune([(n + 12, b) for n, b in m], s, 0, 0.8)), (STRINGS, chord(end, [60, 67, 72, 76, 84], 1.1, 0.8)), (TIMPANI, [(0, 43, 0.3, 0.8), (4 * s, 36, 0.3, 0.8), (end, 36, 1, 1)]), ('drums', [(j * s, SLEIGH, 0.2, 0.85) for j in range(12)] + [(j * s, SNARE, 0.1, 0.5) for j in range(4)] + [(end, CRASH, 1.3, 0.9), (end, KICK, 0.3, 1)])], 2.7), 0.6)
@sound('race', 'other', -27)
def other(k): return fade(room(inst(CELESTA, [(0, 76, 0.3, 0.8), (0.09, 79, 0.6, 0.9)], 0.8), 0.15, 0.6), 0.3)
@sound('race', 'drum', -23)
def roulette(k): return fade(mix((inst(MARIMBA, [(j * 0.095, [72, 76, 79, 74, 77, 81, 76, 79, 83][j], 0.12, 0.6 + 0.04 * j) for j in range(9)], 1.35), 0, 1), (inst(GLOCK, [(0.87, 84, 0.4, 0.9), (0.87, 91, 0.4, 0.8)], 1.35), 0, 0.8), (sleigh([0.87], 1.35), 0, 0.4)), 0.25)
@sound('race', 'box', -23)
def box(k): return fade(mix((tear(0.3), 0, 0.5), (pop(0), 0, 0.9), (inst(CELESTA, [(0.02, 84, 0.3, 0.7), (0.07, 91, 0.4, 0.7)], 0.6), 0, 0.6)), 0.12)
@sound('race', 'toss', -23)
def toss(k): return fade(mix((whoosh(0.38, 500, 2400, 1000, 1.2, 0.35), 0, 1), (sweep([(0, 230), (0.2, 520)], 0.24) * decay(0.24, 0.08, 0.01), 0, 0.4)), 0.08)
@sound('race', 'plop', -23)
def plop(k): d = 0.45; t = T(d); return fade(mix((sweep([(0, 520), (0.06, 170), (0.14, 260)], 0.16) * decay(0.16, 0.05, 0.004), 0, 1), (np.sin(2 * np.pi * np.cumsum(150 * (1 + 0.25 * np.sin(2 * np.pi * 13 * t))) / SR) * decay(d, 0.1, 0.01), 0.05, 0.6), (splat(0), 0, 0.35)), 0.08)
@sound('race', 'star', -23, 1, loop=2.4)
def star(P):
    s = P / 32; arp = [72, 76, 79, 84, 79, 76, 72, 79, 74, 77, 81, 86, 81, 77, 74, 81, 71, 74, 79, 83, 79, 74, 71, 79, 72, 76, 79, 84, 88, 84, 79, 76]; n = secs(P)
    notes = lambda o, v: [(q * P + j * s, a + o, s * 1.2, v * (1 if j % 4 == 0 else 0.75)) for q in range(3) for j, a in enumerate(arp)]
    beat = [(q * P + j * s, KICK if j % 8 == 0 else SNARE, 0.1, 0.8 if j % 8 == 0 else 0.5) for q in range(3) for j in range(0, 32, 4)] + [(q * P + j * s, SLEIGH, 0.1, 0.55) for q in range(3) for j in range(0, 32, 2)]
    bass = [(q * P + j * s, b, s * 1.6, 0.9) for q in range(3) for j, b in zip(range(0, 32, 4), [48, 55, 50, 57, 43, 55, 48, 52])]
    return play([(GLOCK, notes(12, 0.6)), (MARIMBA, notes(0, 0.8)), (TRUMPET, [(q * P + j * s, a, s * 1.5, 0.5) for q in range(3) for j, a in zip(range(0, 32, 4), [76, 79, 77, 81, 74, 79, 76, 84])]), (34, bass), ('drums', beat)], 3 * P).mean(0)[n:2 * n]
@sound('race', 'bump', -20, 3)
def bump(k): f = [190, 230, 165][k]; return mix((modal(0.26, [(f, 1, 0.035), (f * 1.7, 0.7, 0.025), (f * 2.9, 0.5, 0.018), (f * 5.1, 0.3, 0.01)], 2600), 0, 1), (tin(f * 4.2, 0.2, 0.025), 0.008, 0.3), (lp(white(0.1), 2200) * decay(0.1, 0.012), 0, 0.5))
@sound('race', 'hit', -19)
def hit(k): return fade(mix((snow(0.5, 1.4), 0, 1), (slide(1050, 260, 0.6, 0.05), 0.08, 0.28), (inst(GLOCK, [(0.12 + j * 0.09, n, 0.2, 0.6) for j, n in enumerate([91, 88, 92, 87, 90])], 0.9), 0, 0.3)), 0.15)
@sound('race', 'slip', -20)
def slip(k): return fade(mix((splat(1), 0, 1), (voice(0.35, [(0, 210), (0.2, 480)], [(0, 'u'), (0.2, 'a')], 0.3) * points(0.35, [(0, 0), (0.05, 1), (0.35, 0)]), 0.02, 0.5), (slide(480, 1350, 0.22), 0.12, 0.3), (slide(1350, 240, 0.55, 0.06), 0.34, 0.32)), 0.15)
@sound('race', 'trample', -19)
def trample(k): return fade(mix(*[(hoof(j), j * 0.075, 1) for j in range(6)], (wood(330, 0.3, 0.05, 1500), 0.12, 1.1), (sleigh([0, 0.15, 0.3, 0.45], 1.0, 0.9), 0, 0.6), (slide(900, 260, 0.45, 0.05), 0.25, 0.28)), 0.15)
@sound('race', 'bonk', -19)
def bonk(k): return fade(mix((modal(0.4, [(420, 1, 0.06), (930, 0.8, 0.045), (1510, 0.5, 0.03)], 3500), 0, 1), (sweep([(0, 260), (0.08, 90)], 0.15) * decay(0.15, 0.04), 0, 0.9), (slide(1200, 300, 0.45, 0.06), 0.1, 0.26)), 0.12)
@sound('race', 'yes', -23)
def yes(k): return fade(room(inst(GLOCK, [(0, 74, 0.3, 0.9), (0.07, 79, 0.3, 0.9), (0.14, 86, 0.6, 1)], 0.8), 0.12, 0.5), 0.25)
@sound('race', 'warn', -20)
def warn(k): return fade(band([(BRASS, [(0, 70, 0.14, 0.95), (0, 64, 0.14, 0.9), (0.18, 70, 0.3, 1), (0.18, 64, 0.3, 1)]), (TROMBONE, [(0, 52, 0.14, 0.9), (0.18, 52, 0.3, 1)])], 0.9), 0.25)
@sound('race', 'munch', -24)
def munch(k): return mix((candy(0), 0, 1), (candy(1), 0.16, 0.8))


# ============================================================ mini golf
def club(f, soft): return mix((modal(0.16, [(f, 1, 0.016), (f * 1.9, 0.8, 0.011), (f * 3.3, 0.6, 0.007), (f * 5.6, 0.3, 0.004)], 3000 if soft else 7000), 0, 1), (sweep([(0, 260), (0.04, 120)], 0.1) * decay(0.1, 0.014), 0, 0.4), (hp(white(0.02), 2500) * decay(0.02, 0.002), 0, 0.12 if soft else 0.4))
@sound('golf', 'putt', -28, 2)
def putt(k): return club(980 + 70 * k, True)
@sound('golf', 'chip', -22, 2)
def driver(k): return mix((club(1120 + 90 * k, False), 0, 1), (whoosh(0.3, 900, 2200, 900, 1.2, 0.3), 0.01, 0.2))
@sound('golf', 'plank', -24, 4)
def wooden(k): return mix((wood([430, 480, 385, 520][k], 0.2, 0.03, 3000), 0, 1), (modal(0.08, [(2100, 0.5, 0.006), (3300, 0.3, 0.004)], 7000), 0, 0.5))
@sound('golf', 'boing', -22, 2)
def boing(k):
    d = 0.55; t = T(d); f = (190 + 30 * k) * (1 + 0.55 * np.exp(-t * 7) * np.sin(2 * np.pi * 17 * t + 1.2)); x = np.sin(2 * np.pi * np.cumsum(f) / SR); return fade(mix(((x + 0.7 * np.sin(4 * np.pi * np.cumsum(f) / SR) + 0.4 * np.sin(6 * np.pi * np.cumsum(f) / SR)) * decay(d, 0.15, 0.003), 0, 1), (splat(k), 0, 0.4)), 0.08)
@sound('golf', 'drop', -21, 2)
def drop(k):
    x = [(modal(0.18, [(pick(560, 700), 1, 0.02), (pick(1250, 1500), 0.7, 0.014), (pick(2400, 2900), 0.4, 0.008)], 5000), at + pick(0, 0.006), g) for at, g in [(0, 1), (0.085, 0.72), (0.15, 0.5), (0.2, 0.36), (0.238, 0.26), (0.268, 0.18), (0.29, 0.12)]]
    return fade(room(mix(*x, (sweep([(0, 200), (0.08, 90)], 0.15) * decay(0.15, 0.04), 0, 0.6)), 0.2, 0.3, 3000), 0.12)
@sound('golf', 'suck', -23)
def suck(k): d = 0.75; e = points(d, [(0, 0), (0.1, 1), (0.5, 0.7), (d, 0)]); return fade(room(mix((moving(white(d), [(0, 500), (d, 2700)], 'band', 4) * e, 0, 1.3), (sweep([(0, 220), (d, 820)], d) * e, 0, 0.4), (wood(260, 0.1, 0.02), 0, 0.7)), 0.3, 0.5, 2500), 0.15)
@sound('golf', 'cork', -21)
def cork(k): return fade(room(mix((sweep([(0, 180), (0.05, 760)], 0.075) * np.hanning(secs(0.075)), 0, 1.2), (lp(white(0.12), 1800) * decay(0.12, 0.02), 0.03, 0.5)), 0.25, 0.4, 3000), 0.1)
@sound('golf', 'fall', -23)
def tumble(k): d = 0.95; return fade(room(mix((slide(1150, 170, d, 0.012) * points(d, [(0, 0), (0.05, 1), (d * 0.75, 0.75), (d, 0)]), 0, 0.8), (snow(0.45, 0.8), d + 0.02, 0.5)), 0.4, 0.9, 2200), 0.3) # down a pit, and a puff of snow far below
@sound('golf', 'thud', -25, 3)
def thud(k): return fade(mix((sweep([(0, 230 - 20 * k), (0.05, 110), (0.16, 70)], 0.16) * decay(0.16, 0.035), 0, 1), (lp(white(0.12), 1500 + 250 * k) * decay(0.12, 0.018), 0, 0.7), (wood([330, 300, 360][k], 0.12, 0.016, 1600), 0, 0.35)), 0.04) # a ball that comes down on felt
@sound('golf', 'whirl', -25)
def whirl(k): d = 0.8; return fade(mix((slide(330, 1250, d * 0.8, 0.02) * points(d * 0.8, [(0, 0), (0.08, 0.8), (d * 0.6, 1), (d * 0.8, 0)]), 0, 0.5), (whoosh(d, 500, 2600, 900, 1.4, 0.55), 0, 0.9)), 0.12)
@sound('golf', 'sway', -31, 2)
def swinging(k): return fade(mix((creak(k)[:secs(0.34)], 0, 0.8), (glass(1900 + 260 * k, 0.4, 0.09), 0.12, 0.3)), 0.12)
@sound('golf', 'crunch', -28, 3)
def crunching(k): return fade(mix((grains(0.2, 260, _crumb, lambda u: (1 - u) ** 1.2), 0, 1), (coloured(0.2, -0.6) * decay(0.2, 0.05, 0.01), 0, 0.5)), 0.05)
@sound('golf', 'stretch', -32, 3)
def stretch(k): d = 0.07; return fade(ring(np.diff(np.floor(np.arange(secs(d)) / SR * (110 + 30 * k)), prepend=0) * 1.0, 520 + 130 * k, 6), 0.02)
@sound('golf', 'good', -22)
def good(k): return fade(room(mix((inst(CELESTA, [(0.05 + j * 0.07, n, 0.6, 0.85) for j, n in enumerate([76, 79, 83, 88])], 1.3), 0, 1), (inst(HARP, [(0.05 + j * 0.07, n, 0.6, 0.6) for j, n in enumerate([64, 67, 71, 76])], 1.3), 0, 0.6)), 0.15, 0.6), 0.35)
@sound('golf', 'ace', -18)
def ace(k):
    up = [60, 64, 67, 72, 76, 79, 84, 88]; at = len(up) * 0.045
    return fade(band([(HARP, [(j * 0.045, n, 0.6, 0.9) for j, n in enumerate(up)]), (GLOCK, [(j * 0.045, n + 12 if n < 85 else n, 0.4, 0.8) for j, n in enumerate(up)] + chord(at, [84, 91, 96], 1, 0.8)), (TRUMPET, chord(at, [72, 76, 79, 84], 0.18, 0.95) + chord(at + 0.24, [72, 77, 81, 84], 0.18, 0.95) + chord(at + 0.48, [72, 76, 79, 88], 1.0, 1)), (BRASS, chord(at, [60, 64, 67], 0.18, 0.85) + chord(at + 0.24, [60, 65, 69], 0.18, 0.85) + chord(at + 0.48, [60, 64, 67], 1.0, 0.95)), (TIMPANI, [(at, 48, 0.2, 0.9), (at + 0.24, 41, 0.2, 0.9), (at + 0.48, 36, 1, 1)]), ('drums', [(at + 0.48, CRASH, 1.2, 0.85)] + [(at + j * 0.12, SLEIGH, 0.2, 0.8) for j in range(9)])], 2.5), 0.6)
@sound('golf', 'mill', -27, 2)
def mill(k): return fade(mix((creak(0)[:secs(0.3)], 0, 0.35), (wood(240 + 30 * k, 0.2, 0.03, 1500), 0.1, 1), (whoosh(0.45, 300, 800, 300, 1), 0, 0.4)), 0.1)
@sound('golf', 'whistle', -25)
def tooting(k): return toot(0)
@sound('golf', 'chuff', -26, 2)
def chuff(k): d = 0.24; return fade(mix((moving(white(d), [(0, 1500 + 400 * k), (d, 500)], 'band', 1.1) * points(d, [(0, 0), (0.03, 1), (0.1, 0.4), (d, 0)]), 0, 1), (tin(700, 0.1, 0.012), 0, 0.12)), 0.05)
@sound('golf', 'rolling', -34, 1, loop=1.0)
def rolling(P):
    n = secs(P); t = np.arange(n) / SR; return (texture(P, 21, lambda x: bp(x, 180, 900)) + 0.35 * texture(P, 22, lambda x: bp(x, 1500, 3800))) * (1 + 0.35 * np.sin(2 * np.pi * 9 * t))
@sound('golf', 'pick', -28)
def pickup(k): return fade(inst(MARIMBA, [(0, 67, 0.2, 0.7), (0.1, 64, 0.2, 0.7), (0.2, 60, 0.3, 0.7)], 0.7), 0.2)


# ============================================================ Silent Fight
def leather(d, low, bright=2600): return mix((sweep([(0, low * 1.9), (0.03, low), (d, low * 0.6)], d) * decay(d, d * 0.2), 0, 1), (lp(white(d), bright) * decay(d, 0.012), 0, 0.8), (bp(white(d), 500, 1500) * decay(d, 0.022), 0, 0.7))
def many(d, n, f, vowels, spread=0.25, shape=None):
    """A crowd: n throats that do not begin together."""
    out = np.zeros(secs(d + 0.3))
    for _ in range(n): h = pick(0.75, 1.5); x = voice(d, [(t, v * h) for t, v in f], vowels, 0.12) * points(d, shape or [(0, 0), (d * 0.2, 1), (d * 0.6, 0.8), (d, 0)]); i = secs(pick(0, spread)); x = x[:len(out) - i]; out[i:i + len(x)] += x * pick(0.5, 1)
    return room(out, 0.35, 1.2, 2600)[:secs(d + 0.6)]
@sound('box', 'jab', -21, 3)
def jab(k): return fade(mix((leather(0.2, [150, 172, 135][k]), 0, 1), (hp(white(0.05), 2200) * decay(0.05, 0.005), 0, 0.5)), 0.05)
@sound('box', 'wallop', -17, 2)
def wallop(k): return fade(mix((leather(0.42, [92, 80][k], 3600), 0, 1.2), (hp(white(0.1), 1500) * decay(0.1, 0.012), 0, 0.8), (modal(0.3, [(210, 1, 0.05), (470, 0.6, 0.03), (1100, 0.4, 0.015)], 3500), 0.004, 0.5), (inst(GLOCK, [(0.1 + j * 0.06, n, 0.2, 0.5) for j, n in enumerate([[88, 93, 91], [91, 86, 95]][k])], 0.55), 0, 0.2)), 0.12)
@sound('box', 'smashed', -18)
def smashed(k): return fade(mix((leather(0.4, 84, 4200), 0, 1.2), (tear(0.14), 0, 0.5), (wood(240, 0.3, 0.05, 2400), 0.01, 0.8), (wood(330, 0.2, 0.03, 2400), 0.05, 0.5)), 0.12)
@sound('box', 'weakly', -27)
def weakly(k): return fade(mix((leather(0.12, 210, 1200), 0, 0.7), (ring(np.diff(np.floor(T(0.22) * 24), prepend=0) * 1.0, 1150, 7), 0.03, 0.2), (slide(620, 420, 0.2), 0.03, 0.25)), 0.06)
@sound('box', 'guard', -23, 2)
def guard(k): return fade(mix((leather(0.18, [118, 132][k], 1100), 0, 1), (wood([260, 290][k], 0.12, 0.018, 1400), 0, 0.5)), 0.05)
@sound('box', 'swing', -29, 2)
def swing(k): return whoosh(0.24, 380, [1900, 2400][k], 700, 1.3, 0.55)
@sound('box', 'windup', -27)
def windup(k):
    d = 0.8; t = T(d); turns = np.sin(np.pi * np.cumsum(np.interp(t, [0, d], [3, 15])) / SR) ** 2; return fade(mix((moving(white(d), [(0, 400), (d, 2100)], 'band', 1.6) * turns * points(d, [(0, 0.2), (d * 0.9, 1), (d, 0)]), 0, 1), (slide(210, 640, d) * points(d, [(0, 0), (0.1, 0.5), (d * 0.9, 1), (d, 0)]), 0, 0.12)), 0.04)
@sound('box', 'hooked', -21)
def hooked(k): return fade(mix((whoosh(0.22, 600, 2600, 900, 1.4, 0.5), 0, 0.7), (slide(1250, 240, 0.4, 0.03), 0.1, 0.5), (leather(0.3, 88, 1400), 0.44, 1.2)), 0.08)
@sound('box', 'poke', -22)
def poked(k): return fade(mix((sweep([(0, 420), (0.05, 1500), (0.12, 900)], 0.14) * decay(0.14, 0.05, 0.004), 0, 1), (sweep([(0, 420), (0.05, 1700), (0.12, 1000)], 0.14) * decay(0.14, 0.05, 0.004), 0.09, 1), (many(0.3, 2, [(0, 420), (0.3, 300)], [(0, 'a'), (0.3, 'u')], 0.02), 0.16, 0.3)), 0.08)
@sound('box', 'clonk', -19)
def clonk(k): return fade(mix((modal(0.5, [(760, 1, 0.09), (1530, 0.7, 0.06), (2480, 0.4, 0.04)], 6000), 0, 1), (snow(0.35, 1.2), 0, 0.7), (inst(GLOCK, [(0.12 + j * 0.08, n, 0.2, 0.5) for j, n in enumerate([95, 91, 96])], 0.6), 0, 0.25)), 0.12)
@sound('box', 'tied', -24)
def tied(k): return fade(mix((grains(0.5, 150, lambda: glass(pick(3000, 7500), 0.1, 0.02) * 0.5, lambda u: np.sin(np.pi * u) ** 0.6), 0, 1), (whoosh(0.5, 700, 2200, 900, 1.6, 0.5), 0, 0.6), (inst(CELESTA, [(0.36, 84, 0.3, 0.9), (0.42, 91, 0.4, 0.9)], 0.75), 0, 0.5)), 0.12)
@sound('box', 'pepper', -26)
def peppered(k): return grains(0.42, 260, lambda: hp(white(0.006), 3000) * np.hanning(secs(0.006)), lambda u: abs(np.sin(u * 3 * np.pi)) ** 0.5)
@sound('box', 'squelch', -22)
def squelch(k): return fade(mix((sweep([(0, 300), (0.06, 120), (0.16, 340)], 0.2) * decay(0.2, 0.07, 0.01), 0, 0.9), (moving(white(0.3), [(0, 1300), (0.12, 380), (0.3, 1500)], 'band', 3) * decay(0.3, 0.09, 0.02), 0, 1)), 0.08)
@sound('box', 'wedgie', -23)
def wedgied(k): d = 0.34; return fade(mix((ring(np.diff(np.floor(T(d) * np.linspace(60, 190, secs(d))), prepend=0) * 1.0, 700, 4), 0, 0.6), (slide(330, 1250, d), 0, 0.3), (sweep([(0, 190), (0.05, 700), (0.1, 260)], 0.18) * decay(0.18, 0.05), d, 1), (many(0.4, 1, [(0, 300), (0.2, 620), (0.4, 500)], [(0, 'o'), (0.2, 'i'), (0.4, 'i')], 0.01), d * 0.7, 0.4)), 0.1)
@sound('box', 'bzzt', -22)
def zapped(k): d = 0.65; t = T(d); on = (np.sin(2 * np.pi * 11 * t + 3 * np.sin(2 * np.pi * 3.7 * t)) > -0.35) * 1.0; return fade(mix((lp(sweep([(0, 100), (d, 100)], d, 'saw') * on, 3800), 0, 0.8), (hp(white(d), 3200) * on * np.abs(lp(white(d), 60)) * 8, 0, 0.7), (glass(2900, 0.3, 0.05), d - 0.06, 0.6)), 0.08)
@sound('box', 'foul', -20)
def foul(k): d = 0.55; t = T(d); f = 2350 + 120 * np.sign(np.sin(2 * np.pi * 34 * t)); return fade(room(mix((np.sin(2 * np.pi * np.cumsum(f) / SR) * points(d, [(0, 0), (0.02, 1), (0.42, 0.9), (d, 0)]), 0, 0.7), (bp(white(d), 2000, 3200) * points(d, [(0, 0), (0.02, 1), (0.42, 0.7), (d, 0)]), 0, 0.5)), 0.15, 0.6), 0.1)
@sound('box', 'herring', -20, 2)
def herring(k): return fade(mix((hp(white(0.2), 700) * decay(0.2, 0.016), 0, 1), (lp(white(0.2), 900) * decay(0.2, 0.03), 0, 0.9), (splat(k), 0.01, 0.6)), 0.06)
@sound('box', 'achoo', -21, 2)
def sneeze(k): h = [1, 1.35][k]; return fade(mix((voice(0.24, [(0, 230 * h), (0.24, 380 * h)], [(0, 'a'), (0.24, 'a')], 0.4) * points(0.24, [(0, 0), (0.2, 1), (0.24, 0)]), 0, 0.6), (hp(white(0.09), 2600) * decay(0.09, 0.04, 0.006), 0.27, 0.7), (voice(0.26, [(0, 420 * h), (0.26, 190 * h)], [(0, 'u'), (0.26, 'u')], 0.5) * decay(0.26, 0.1, 0.01), 0.33, 1.1)), 0.06)
@sound('box', 'pocket', -28)
def pocketed(k): return fade(inst(CELESTA, [(0, 81, 0.2, 0.8), (0.06, 88, 0.3, 0.9)], 0.5), 0.15)
@sound('box', 'thump', -17)
def thump(k): return fade(mix((sweep([(0, 130), (0.05, 70), (0.4, 42)], 0.45) * decay(0.45, 0.1), 0, 1.2), (lp(white(0.4), 900) * decay(0.4, 0.04), 0, 0.9), (wood(150, 0.4, 0.07, 900), 0, 0.9), (wood(170, 0.25, 0.04, 900), 0.17, 0.35)), 0.12)
@sound('box', 'gavel', -23)
def gavel(k): return fade(mix((wood(520, 0.16, 0.026, 3400), 0, 1), (wood(210, 0.18, 0.04, 1300), 0, 0.8)), 0.04)
@sound('box', 'upagain', -21)
def upagain(k): return fade(band([(TRUMPET, tune([(67, 1), (72, 1), (76, 1), (79, 3)], 0.075, 0, 0.95)), (BRASS, tune([(64, 1), (67, 1), (72, 1), (76, 3)], 0.075, 0, 0.8)), (GLOCK, tune([(79, 1), (84, 1), (88, 1), (91, 3)], 0.075, 0, 0.7))], 0.85), 0.25)
def gong(d=0.9): return modal(d, [(1040, 1, 0.42), (2090, 0.8, 0.3), (2790, 0.7, 0.22), (4180, 0.5, 0.14), (5620, 0.3, 0.08)], 12000, 0.003)
@sound('box', 'gong', -21)
def gong1(k): return fade(gong(0.9), 0.4)
@sound('box', 'gongs', -20)
def gong3(k): return fade(mix((gong(0.5), 0, 1), (gong(0.5), 0.19, 1), (gong(1.1), 0.38, 1)), 0.5)
@sound('box', 'flump', -22, 2)
def flump(k): return fade(snow(0.36, [0.9, 1.2][k]), 0.1)
@sound('box', 'horn', -23)
def horned(k): return toot(0)[:secs(0.7)]
@sound('box', 'kaboom', -16)
def kaboom(k): return fade(blast(1.7)[:secs(1.0)], 0.4)
@sound('box', 'spring', -21)
def spring(k): return boing(0)
@sound('box', 'ooh', -25, 2)
def ooh(k): return fade(many(0.7, 9, [(0, 190), (0.25, 250), (0.7, 170)], [(0, 'u'), (0.7, 'u')] if k else [(0, 'o'), (0.7, 'u')], 0.12), 0.35)
@sound('box', 'roar', -22)
def roared(k): a = applause(0)[:secs(1.7)]; return fade(mix((many(1.2, 14, [(0, 230), (0.3, 340), (1.2, 260)], [(0, 'e'), (0.3, 'a'), (1.2, 'a')], 0.3, [(0, 0), (0.15, 1), (0.7, 0.9), (1.2, 0)]), 0, 1), (a / np.abs(a).max(), 0, 0.5)), 0.7)
@sound('box', 'aww', -24)
def aww(k): return fade(many(1.0, 10, [(0, 250), (0.3, 230), (1.0, 150)], [(0, 'a'), (0.6, 'o'), (1.0, 'u')], 0.15), 0.4)
@sound('box', 'giggle', -26)
def giggle(k): return fade(mix(*[(many(0.09, 4, [(0, 420 - 14 * j), (0.09, 330 - 14 * j)], [(0, 'e'), (0.09, 'a')], 0.03)[:secs(0.16)], j * 0.115, 1 - j * 0.13) for j in range(6)]), 0.15)


# ============================================================ Yule Nukem
def old(x, wet=0.6):
    """As from a sound card of 1994: eleven thousand steps a second, and coarse ones."""
    y = lp(x / (np.max(np.abs(x)) + 1e-9), 5200, 4); y = np.repeat(y[::4], 4)[:len(x)]; y = np.round(y * 40) / 40; return (1 - wet) * x / (np.max(np.abs(x)) + 1e-9) + wet * lp(y, 9500)
@sound('yule', 'snowgun', -23, 3)
def snowgun(k): return old(fade(mix((lp(white(0.16), 2600 + 500 * k) * decay(0.16, 0.022), 0, 1), (sweep([(0, 520 + 40 * k), (0.05, 190), (0.12, 120)], 0.13) * decay(0.13, 0.035), 0, 0.9), (tin(1150 + 90 * k, 0.12, 0.018), 0.012, 0.25)), 0.04))
@sound('yule', 'icegun', -25, 3)
def icegun(k): return old(fade(mix((hp(white(0.06), 2600) * decay(0.06, 0.008), 0, 0.8), (sweep([(0, 1700 + 160 * k), (0.07, 620)], 0.09) * decay(0.09, 0.028), 0, 0.8), (glass(2500 + 260 * k, 0.16, 0.03), 0.004, 0.4)), 0.04), 0.5)
@sound('yule', 'canegun', -16, 2)
def canegun(k): return old(fade(room(mix((blast(0.62 + 0.05 * k)[:secs(0.55)], 0, 1), (hp(white(0.09), 1500) * decay(0.09, 0.012), 0, 0.8), (sweep([(0, 210), (0.07, 66), (0.3, 44)], 0.3) * decay(0.3, 0.08), 0, 1)), 0.16, 0.6, 2600), 0.2)[:secs(0.8)])
@sound('yule', 'canepump', -25)
def canepump(k): return old(mix((wood(430, 0.12, 0.018, 4200), 0, 1), (bp(white(0.09), 900, 3200) * np.hanning(secs(0.09)), 0.01, 0.5), (wood(560, 0.12, 0.018, 4200), 0.17, 1), (tin(1700, 0.1, 0.014), 0.172, 0.3), (bp(white(0.08), 1200, 4000) * np.hanning(secs(0.08)), 0.13, 0.4)))
@sound('yule', 'pudgun', -20, 2)
def pudgun(k): return old(fade(mix((sweep([(0, 150), (0.05, 300 + 30 * k), (0.22, 80)], 0.3) * decay(0.3, 0.075, 0.004), 0, 1.2), (pop(k), 0, 0.6), (whoosh(0.34, 300, 1500, 500, 1.2, 0.3), 0.01, 0.6)), 0.08))
@sound('yule', 'dryfire', -30)
def dryfire(k): return mix((tin(2100, 0.07, 0.01), 0, 1), (wood(900, 0.05, 0.007, 5000), 0.035, 0.8))
@sound('yule', 'swapgun', -29)
def swapgun(k): return mix((bp(white(0.12), 700, 2600) * np.hanning(secs(0.12)), 0, 0.5), (wood(620, 0.1, 0.014, 4200), 0.1, 1), (tin(1500, 0.12, 0.02), 0.105, 0.35))
@sound('yule', 'snowhit', -30, 3)
def snowhit(k): return fade(mix((grains(0.07, 300, _crumb, lambda u: 1 - u), 0, 0.8), (lp(white(0.08), 1900 + 400 * k) * decay(0.08, 0.014), 0, 1)), 0.03)
@sound('yule', 'toyhit', -25, 3)
def toyhit(k): f = [760, 880, 690][k]; return old(mix((wood(f, 0.12, 0.02, 4600), 0, 1), (tin(f * 2.3, 0.14, 0.025), 0.004, 0.5), (lp(white(0.05), 2600) * decay(0.05, 0.008), 0, 0.5)), 0.5)
@sound('yule', 'pudboom', -15, 2)
def pudboom(k): return old(fade(mix((blast(1.25 + 0.15 * k)[:secs(0.95)], 0, 1.2), (splat(k), 0.02, 0.5)), 0.4), 0.45)
@sound('yule', 'duckbang', -18, 2)
def duckbang(k): return old(fade(mix((blast(0.7)[:secs(0.55)], 0, 1), (tin(520 + 80 * k, 0.4, 0.07), 0, 0.4), (voice(0.16, [(0, 620), (0.16, 260)], [(0, 'e'), (0.16, 'a')], 0.05, 1.0) * decay(0.16, 0.07, 0.004), 0, 0.4)), 0.2), 0.5)
@sound('yule', 'toypop', -21, 3)
def toypop(k): return old(fade(mix((pop(k), 0, 1), (hp(white(0.14), 900) * decay(0.14, 0.02), 0, 0.8), (tear(0.2), 0.02, 0.35), (boing(0)[:secs(0.3)], 0.05, 0.3), (inst(GLOCK, [(0.05 + j * 0.05, n, 0.2, 0.7) for j, n in enumerate([[84, 88, 91], [86, 91, 95], [81, 88, 93]][k])], 0.5), 0, 0.35)), 0.12), 0.45)
@sound('yule', 'windup2', -28, 2)
def windup2(k): return old(mix(*[(wood(1500 + 60 * j + 200 * k, 0.05, 0.007, 7000), 0.052 * j, 0.7 + 0.05 * j) for j in range(6)]), 0.5)
@sound('yule', 'corkpop', -24, 2)
def corkpop(k): return old(mix((sweep([(0, 300 + 50 * k), (0.03, 1050)], 0.05) * np.hanning(secs(0.05)), 0, 1), (hp(white(0.04), 1300) * decay(0.04, 0.006), 0.018, 0.6)), 0.5)
@sound('yule', 'jackboing', -24, 2)
def jackboing(k): return old(fade(boing(0)[:secs(0.42)], 0.1), 0.5)
@sound('yule', 'jacklaugh', -25, 2)
def jacklaugh(k): return old(room(mix(*[(voice(0.1, [(0, (640 - 46 * j) * [1, 0.8][k]), (0.1, (480 - 40 * j) * [1, 0.8][k])], [(0, 'e'), (0.1, 'a')], 0.12, 0.8) * points(0.1, [(0, 0), (0.012, 1), (0.07, 0.8), (0.1, 0)]), 0.125 * j, 1 - 0.09 * j) for j in range(5)]), 0.2, 0.6), 0.6)
@sound('yule', 'madquack', -26, 2)
def madquack(k): return old(mix(*[(voice(0.1, [(0, 520 + 70 * k), (0.03, 600 + 70 * k), (0.1, 430)], [(0, 'e'), (0.1, 'a')], 0.05, 1.0) * points(0.1, [(0, 0), (0.012, 1), (0.07, 0.8), (0.1, 0)]), 0.13 * j, 1) for j in range(2)]), 0.5)
@sound('yule', 'kingroar', -17)
def kingroar(k):
    d = 1.5; f = lambda m: [(0, 78 * m), (0.35, 128 * m), (1.0, 104 * m), (d, 60 * m)]; e = points(d, [(0, 0), (0.12, 1), (1.0, 0.85), (d, 0)])
    return old(fade(room(mix((drive(voice(d, f(1), [(0, 'o'), (0.35, 'a'), (d, 'o')], 0.25, 1.0), 2.2) * e, 0, 1), (drive(voice(d, f(1.49), [(0, 'o'), (0.35, 'a'), (d, 'o')], 0.2, 1.0), 2) * e, 0.02, 0.5), (grains(1.2, 26, lambda: wood(pick(260, 480), 0.12, 0.02, 2600), lambda u: np.sin(np.pi * u)), 0.05, 0.35)), 0.35, 1.3, 2200), 0.6)[:secs(2.0)], 0.45)
@sound('yule', 'nutcrack', -19, 2)
def nutcrack(k): return old(fade(room(mix((hp(white(0.12), 1200) * decay(0.12, 0.009), 0, 1), (wood(300 + 40 * k, 0.25, 0.04, 2600), 0, 1), (wood(210, 0.25, 0.05, 1800), 0.07, 0.8), (grains(0.25, 60, lambda: wood(pick(900, 2200), 0.05, 0.008, 6000), lambda u: 1 - u), 0.05, 0.4)), 0.2, 0.7), 0.15), 0.5)
@sound('yule', 'kingstomp', -21, 2)
def kingstomp(k): return fade(mix((sweep([(0, 120), (0.05, 62), (0.3, 40)], 0.34) * decay(0.34, 0.075), 0, 1.2), (wood(140 + 18 * k, 0.3, 0.05, 1100), 0, 0.9), (lp(white(0.25), 1000) * decay(0.25, 0.03), 0, 0.7)), 0.1)
@sound('yule', 'santaow', -23, 3)
def santaow(k):
    h = [1, 1.14, 0.9][k]; d = [0.24, 0.2, 0.28][k]; return old(fade(mix((voice(d, [(0, 175 * h), (0.05, 265 * h), (d, 130 * h)], [(0, 'o'), (0.08, 'a'), (d, 'u')], 0.12, 0.4) * points(d, [(0, 0), (0.015, 1), (d * 0.6, 0.8), (d, 0)]), 0, 1), (leather(0.14, 130, 1500), 0, 0.5)), 0.05), 0.45)
@sound('yule', 'wrapped', -22)
def wrapped(k): return fade(mix((tear(0.5), 0, 0.6), (slide(900, 210, 0.7, 0.03), 0.05, 0.4), (voice(0.6, [(0, 240), (0.15, 210), (0.6, 105)], [(0, 'o'), (0.6, 'u')], 0.2) * points(0.6, [(0, 0), (0.05, 1), (0.6, 0)]), 0.05, 0.5), (tear(0.24), 0.62, 0.5), (inst(CELESTA, [(0.8, 72, 0.3, 0.8), (0.9, 67, 0.4, 0.8)], 1.3), 0, 0.5)), 0.2)
@sound('yule', 'unwrapped', -21)
def unwrapped(k): return fade(mix((tear(0.26), 0, 0.8), (pop(0), 0.2, 0.7), (inst(GLOCK, [(0.2 + j * 0.06, n, 0.4, 0.8) for j, n in enumerate([79, 84, 88, 91])], 0.9), 0, 0.7), (inst(TRUMPET, [(0.2, 72, 0.08, 0.7), (0.29, 76, 0.3, 0.8)], 0.9), 0, 0.5)), 0.2)
@sound('yule', 'gobble', -26, 3)
def gobble(k): return old(mix((grains(0.08, 240, _crumb, lambda u: np.sin(np.pi * u)), 0, 1), (grains(0.08, 240, _crumb, lambda u: np.sin(np.pi * u)), 0.14, 0.8), (sweep([(0, 520 + 80 * k), (0.06, 860 + 80 * k)], 0.07) * np.hanning(secs(0.07)), 0.02, 0.35)), 0.5)
@sound('yule', 'newgun', -20)
def newgun(k): return old(fade(mix((canepump(0), 0, 0.8), (band([(BRASS, chord(0.3, [55, 62, 67], 0.1, 0.9) + chord(0.42, [58, 65, 70], 0.1, 0.9) + chord(0.54, [60, 67, 72], 0.5, 1)), (GLOCK, [(0.54, 84, 0.4, 0.8), (0.6, 91, 0.4, 0.8)])], 1.3), 0, 1)), 0.3), 0.3)
@sound('yule', 'goldkey', -20)
def goldkey(k): return fade(room(mix(*[(glass(f, 0.7, 0.2), j * 0.07, 0.6) for j, f in enumerate([1046, 1318, 1568, 2093, 2637])], (inst(CHOIR, chord(0.05, [72, 76, 79, 84], 0.7, 0.6), 1.3), 0, 0.5)), 0.2, 0.9), 0.4)[:secs(1.6)]
@sound('yule', 'giftget', -25, 2)
def giftget(k): return fade(mix((tear(0.12), 0, 0.5), (inst(GLOCK, [(0.03, [84, 86][k], 0.2, 0.8), (0.09, [91, 93][k], 0.3, 0.9)], 0.45), 0, 1)), 0.12)
@sound('yule', 'slidedoor', -26)
def slidedoor(k): d = 0.62; return old(fade(mix((bp(white(d), 160, 900) * points(d, [(0, 0), (0.05, 1), (0.5, 0.8), (d, 0)]), 0, 1), (grains(0.5, 34, lambda: wood(pick(300, 420), 0.06, 0.01, 2000)), 0, 0.5), (wood(190, 0.2, 0.04, 1400), 0.5, 1)), 0.08), 0.5)
@sound('yule', 'bigdoor', -21)
def bigdoor(k): d = 1.7; return old(fade(room(mix((lp(coloured(d, -1), 700) * points(d, [(0, 0), (0.15, 1), (1.4, 0.9), (d, 0)]), 0, 1), (creak(0)[:secs(0.5)], 0.1, 0.3), (creak(1)[:secs(0.5)], 0.8, 0.3), (modal(0.8, [(98, 1, 0.3), (196, 0.6, 0.2), (311, 0.4, 0.12)], 1800), 1.45, 1.2)), 0.25, 1.2, 2400), 0.5)[:secs(2.3)], 0.4)
@sound('yule', 'secretdoor', -23)
def secretdoor(k): return fade(room(mix((inst(CELESTA, [(j * 0.075, n, 0.3, 0.85) for j, n in enumerate([79, 78, 75, 69, 68, 76, 80, 84])], 1.2), 0, 1), (bp(white(0.6), 160, 800) * points(0.6, [(0, 0), (0.05, 1), (0.6, 0)]), 0.1, 0.25)), 0.2, 0.9), 0.35)[:secs(1.4)]
@sound('yule', 'lockeddoor', -24)
def lockeddoor(k): return old(mix((wood(210, 0.16, 0.03, 2000), 0, 1), (tin(620, 0.16, 0.03), 0.01, 0.6), (wood(195, 0.16, 0.03, 2000), 0.15, 0.9), (tin(600, 0.16, 0.03), 0.16, 0.5)), 0.5)
@sound('yule', 'checkbell', -23)
def checkbell(k): return fade(room(inst(TUBULAR, [(0, 76, 0.4, 0.9), (0.16, 84, 0.7, 1)], 1.2), 0.15, 0.8), 0.4)[:secs(1.3)]
@sound('yule', 'footstep', -36, 3)
def footstep(k): return mix((wood([150, 168, 138][k], 0.09, 0.016, 1000), 0, 1), (lp(white(0.06), 1300) * decay(0.06, 0.01), 0, 0.6))
@sound('yule', 'retrobeep', -24)
def retrobeep(k): return old(sweep(523, 0.13, 'square') * points(0.13, [(0, 0), (0.004, 1), (0.1, 0.8), (0.13, 0)]), 0.6)
@sound('yule', 'retrogo', -20)
def retrogo(k): return old(fade(mix((sweep(1046, 0.4, 'square') * decay(0.4, 0.16, 0.004), 0, 0.5), (sweep(784, 0.4, 'square') * decay(0.4, 0.16, 0.004), 0, 0.4), (canegun(0)[:secs(0.4)], 0, 0.7)), 0.1), 0.4)
@sound('yule', 'lightgun', -27, 2)
def lightgun(k): return old(fade(mix((drive(sweep([(0, 880 + 170 * k), (0.03, 1400 + 200 * k), (0.12, 520)], 0.13, 'square'), 2) * decay(0.13, 0.04), 0, 0.55), (grains(0.12, 260, lambda: glass(pick(2600, 6200), 0.05, 0.008), lambda u: 1 - u), 0, 0.6), (hp(white(0.05), 3200) * decay(0.05, 0.008), 0, 0.5)), 0.04), 0.5)
@sound('yule', 'biggun', -17)
def biggun(k): return old(fade(room(mix((sweep([(0, 90), (0.08, 240), (0.5, 55)], 0.6) * decay(0.6, 0.16, 0.01), 0, 1.2), (blast(0.8)[:secs(0.6)], 0, 0.7), (whoosh(0.8, 260, 1900, 300, 1.2, 0.3), 0.02, 0.6), (tin(740, 0.7, 0.16), 0, 0.3)), 0.2, 0.8), 0.25)[:secs(1.1)], 0.45)
@sound('yule', 'bigbang', -13)
def bigbang(k): return old(fade(room(mix((blast(3.0), 0, 1.2), (shards(1.3, 60), 0.02, 0.4), (inst(TUBULAR, [(0.05, 60, 0.8, 1), (0.05, 67, 0.8, 0.8), (0.12, 79, 0.8, 0.8)], 1.8), 0, 0.5), (sweep([(0, 160), (0.3, 42), (1.4, 28)], 1.5) * decay(1.5, 0.45), 0, 1)), 0.3, 1.2, 3000), 0.7)[:secs(1.9)], 0.35)
@sound('yule', 'cocoaburn', -25, 2)
def cocoaburn(k): return old(fade(mix((hp(white(0.6), 2400) * points(0.6, [(0, 0), (0.02, 1), (0.15, 0.6), (0.6, 0)]), 0, 0.7), (grains(0.55, 60, lambda: sweep([(0, pick(180, 320)), (0.05, pick(420, 700))], 0.06) * np.hanning(secs(0.06)), lambda u: 1 - u * 0.6), 0, 0.8), (santaow(k), 0.03, 0.5)), 0.12), 0.35)
@sound('yule', 'snowthrow', -27, 2)
def snowthrow(k): return old(fade(mix((whoosh(0.3, 420, 2200 + 300 * k, 700, 1.4, 0.35), 0, 1), (leather(0.1, 170, 1200), 0.02, 0.4), (_crumb(), 0.05, 0.4)), 0.06), 0.5)
@sound('yule', 'crackerfly', -19)
def crackerfly(k): d = 0.8; return old(fade(mix((blast(0.5)[:secs(0.4)], 0, 0.8), (bp(white(d), 500, 3400) * points(d, [(0, 0), (0.05, 1), (d, 0)]), 0, 0.7), (sweep([(0, 700 + 90 * k), (0.25, 1500 + 90 * k), (d, 900)], d) * points(d, [(0, 0), (0.08, 1), (d, 0)]), 0.02, 0.35)), 0.2), 0.5)
@sound('yule', 'dartgun', -27, 2)
def dartgun(k): return old(mix((sweep([(0, 420 + 60 * k), (0.02, 1250 + 90 * k), (0.06, 700)], 0.07) * decay(0.07, 0.02), 0, 1), (hp(white(0.04), 2200) * decay(0.04, 0.006), 0, 0.6), (wood(1300 + 90 * k, 0.05, 0.007, 6000), 0.004, 0.5)), 0.5)
@sound('yule', 'gingerbite', -24, 2)
def gingerbite(k): return old(mix((grains(0.07, 420, _crumb, lambda u: 1 - u), 0, 1), (wood(820 + 90 * k, 0.06, 0.009, 5000), 0, 0.7), (grains(0.07, 420, _crumb, lambda u: 1 - u), 0.09, 0.9), (wood(700 + 90 * k, 0.06, 0.009, 5000), 0.09, 0.6)), 0.4)
@sound('yule', 'bearslap', -19, 2)
def bearslap(k): return old(fade(mix((leather(0.3, 80 + 10 * k, 1300), 0, 1.2), (sweep([(0, 160), (0.05, 70), (0.25, 44)], 0.28) * decay(0.28, 0.06), 0, 1.1), (whoosh(0.22, 300, 1500, 500, 1.2, 0.7), 0, 0.4)), 0.08), 0.45)
@sound('yule', 'shieldclang', -22, 2)
def shieldclang(k): f = [980, 1120, 860][k]; return old(fade(mix((tin(f, 0.55, 0.11), 0, 1), (tin(f * 1.52, 0.4, 0.07), 0.003, 0.6), (hp(white(0.05), 2600) * decay(0.05, 0.007), 0, 0.5)), 0.12), 0.4)
@sound('yule', 'gingergiggle', -27, 2)
def gingergiggle(k): return old(mix(*[(voice(0.075, [(0, (980 - 50 * j) * [1, 1.12, 0.9][k]), (0.075, (760 - 40 * j) * [1, 1.12, 0.9][k])], [(0, 'i'), (0.075, 'e')], 0.14, 0.4) * points(0.075, [(0, 0), (0.01, 1), (0.05, 0.8), (0.075, 0)]), 0.095 * j, 1 - 0.1 * j) for j in range(5)]), 0.5)
@sound('yule', 'snowmanbrr', -23)
def snowmanbrr(k): d = 0.75; w = 0.55 + 0.45 * np.sign(np.sin(2 * np.pi * (17 + 3 * k) * np.arange(secs(d)) / secs(1.0))); return old(fade(mix((voice(d, [(0, 150 - 14 * k), (0.2, 190 - 14 * k), (d, 96)], [(0, 'u'), (0.3, 'o'), (d, 'u')], 0.2, 0.7) * lp(w, 300) * points(d, [(0, 0), (0.05, 1), (0.6, 0.7), (d, 0)]), 0, 1), (grains(0.6, 60, _crumb, lambda u: 0.5), 0, 0.35)), 0.12), 0.5)
@sound('yule', 'beargrowl', -20)
def beargrowl(k): d = 0.95; m = [1, 0.84][k]; return old(fade(room(mix((drive(voice(d, [(0, 92 * m), (0.25, 132 * m), (d, 70 * m)], [(0, 'u'), (0.3, 'o'), (d, 'u')], 0.3, 1.0), 2.2) * points(d, [(0, 0), (0.1, 1), (0.6, 0.85), (d, 0)]), 0, 1), (lp(coloured(d, -1), 500) * points(d, [(0, 0), (0.2, 1), (d, 0)]), 0, 0.4)), 0.2, 0.8, 2200), 0.3)[:secs(1.2)], 0.5)
@sound('yule', 'chopperup', -25)
def chopperup(k): return old(fade(mix(*[(lp(white(0.05), 1500 + 90 * j) * decay(0.05, 0.012), 0.6 * (1 - (1 - j / 14) ** 1.6), 0.4 + 0.045 * j) for j in range(14)], (sweep([(0, 170), (0.7, 420 + 60 * k)], 0.75, 'square') * points(0.75, [(0, 0), (0.2, 0.5), (0.6, 1), (0.75, 0)]), 0, 0.16)), 0.1), 0.5)
@sound('yule', 'knightup', -24)
def knightup(k): return old(fade(room(mix((tin(640 + 60 * k, 0.2, 0.03), 0, 0.8), (tin(520 + 60 * k, 0.2, 0.03), 0.13, 0.8), (creak(k)[:secs(0.3)], 0.05, 0.3), (bp(white(0.3), 2600, 7000) * points(0.3, [(0, 0), (0.05, 0.6), (0.25, 1), (0.3, 0)]), 0.24, 0.4), (glass(3100, 0.5, 0.12), 0.45, 0.4)), 0.18, 0.6), 0.2)[:secs(1.0)], 0.4)
@sound('yule', 'wallbutton', -21)
def wallbutton(k): return old(fade(room(mix((wood(260, 0.12, 0.02, 2600), 0, 1), (tin(1500, 0.1, 0.014), 0.004, 0.5), (sweep([(0, 90), (0.5, 170)], 0.6, 'square') * points(0.6, [(0, 0), (0.1, 0.8), (0.5, 0.6), (0.6, 0)]), 0.12, 0.25), (sweep(988, 0.14, 'square') * decay(0.14, 0.05, 0.004), 0.1, 0.3)), 0.18, 0.7), 0.2)[:secs(1.1)], 0.4)
@sound('yule', 'yulewin', -18)
def yulewin(k):
    s = 0.13; m = [(67, 1), (67, 1), (67, 1), (72, 3), (71, 1), (72, 1), (74, 1), (76, 5)]; end = 9 * s
    return fade(band([(TRUMPET, tune(m, s, 0, 1, 0.85)), (BRASS, tune([(n - 5, b) for n, b in m[:-1]] + [([67, 72], 5)], s, 0, 0.85, 0.85)), (TROMBONE, tune([(48, 3), (55, 3), (53, 1), (55, 2), (48, 5)], s, 0, 0.95, 0.8)), (GLOCK, tune([(n + 12, b) for n, b in m], s, 0, 0.8)), (TUBULAR, [(end, 72, 1, 0.9), (end + 0.26, 79, 1, 0.9)]), ('drums', [(j * s, SNARE, 0.1, 0.5 + 0.04 * j) for j in range(9)] + [(end, KICK, 0.2, 1), (end, SLEIGH, 0.2, 0.9)])], 2.5), 0.7)


# ---------- curling ----------
@sound('curl', 'clack', -18, 4)
def stones(k):
    """Granite on granite: a hard, dry clack with a low body."""
    f = [980, 1060, 910, 1140][k]; return fade(room(mix((modal(0.3, [(f, 1, 0.024), (f * 1.53, 0.8, 0.017), (f * 2.31, 0.6, 0.011), (f * 3.4, 0.35, 0.007), (f * 5.1, 0.2, 0.004)], 9000), 0, 1), (sweep([(0, 260), (0.04, 120)], 0.12) * decay(0.12, 0.022), 0, 0.7), (hp(white(0.02), 3000) * decay(0.02, 0.003), 0, 0.5)), 0.24, 0.7, 4200), 0.12)
@sound('curl', 'push', -26, 2)
def pushed(k): d = 0.7; return fade(mix((moving(white(d), [(0, 260), (0.2, 900 + 120 * k), (d, 420)], 'band', 0.9) * points(d, [(0, 0), (0.12, 1), (0.4, 0.5), (d, 0)]), 0, 1), (whoosh(0.5, 400, 1300, 500, 1.1, 0.35), 0.02, 0.4)), 0.2)
@sound('curl', 'granite', -30, 1, loop=2.0)
def gliding(P):
    """A stone over pebbled ice: a deep roar with a fine grain on top."""
    n = secs(P); t = np.arange(n) / SR; return texture(P, 51, lambda x: bp(x, 90, 420)) * (1 + 0.22 * np.sin(2 * np.pi * 3 * t)) + 0.5 * texture(P, 52, lambda x: bp(x, 700, 1900)) + 0.16 * texture(P, 53, lambda x: bp(x, 3000, 7000)) * (1 + 0.5 * np.sin(2 * np.pi * 13 * t))
@sound('curl', 'brush', -25, 1, loop=1.0)
def brushing(P):
    """Two brooms that scrub back and forth, not quite together."""
    n = secs(P); t = np.arange(n) / SR; stroke = lambda f, at: np.abs(np.sin(np.pi * f * t + at)) ** 1.6
    return texture(P, 61, lambda x: bp(x, 1500, 5200)) * stroke(8, 0) + 0.7 * texture(P, 62, lambda x: bp(x, 1000, 3600)) * stroke(8, 1.2)
@sound('curl', 'poof', -23, 2)
def intosnow(k): return fade(mix((snow(0.5 + 0.1 * k, 1.3), 0, 1), (sweep([(0, 170), (0.12, 60)], 0.2) * decay(0.2, 0.05), 0, 0.7)), 0.12)
@sound('curl', 'cheer', -23, 2)
def cheering(k): a = applause(0)[:secs(1.8)]; return fade(mix((many(1.1, 12, [(0, 240 + 20 * k), (0.3, 350), (1.1, 270)], [(0, 'e'), (0.3, 'a'), (1.1, 'a')], 0.3, [(0, 0), (0.12, 1), (0.6, 0.8), (1.1, 0)]), 0, 0.8), (a / np.abs(a).max(), 0.05, 0.8)), 0.8)
@sound('curl', 'pity', -26)
def pity(k): return fade(many(0.9, 9, [(0, 260), (0.3, 235), (0.9, 160)], [(0, 'a'), (0.5, 'o'), (0.9, 'u')], 0.15), 0.4)
@sound('curl', 'lean', -33, 2)
def leaning(k): return fade(mix((lp(white(0.09), 900) * decay(0.09, 0.02, 0.01), 0, 1), (wood(300 + 60 * k, 0.08, 0.01, 1400), 0, 0.5)), 0.03)


# ---------- thin ice ----------
def _split(f, d): return mix((hp(white(0.012), 3200) * decay(0.012, 0.002), 0, 0.8), (modal(d, [(f, 1, d * 0.12), (f * 1.72, 0.7, d * 0.08), (f * 2.9, 0.5, d * 0.05), (f * 4.6, 0.3, d * 0.03)], 9000), 0, 1))
@sound('ice', 'icecrack', -27, 5)
def icecrack(k):
    """A tile that has been stood on: a few quick ticks, running outwards."""
    f = [1750, 1980, 1560, 2150, 1830][k]; at = 0; parts = []
    for j in range(5 + k % 3): parts.append((_split(f * pick(0.8, 1.35), 0.16), at, 0.95 * 0.78 ** j)); at += pick(0.012, 0.045)
    return fade(room(mix(*parts, (sweep([(0, 520), (0.05, 180)], 0.08) * decay(0.08, 0.016), 0, 0.35)), 0.2, 0.7, 6000), 0.1)[:secs(0.45)]
@sound('ice', 'icesnap', -21, 4)
def icesnap(k):
    """It gives way."""
    f = [620, 700, 560, 760][k]; return fade(room(mix((_split(f, 0.4), 0, 1), (_split(f * 2.3, 0.2), 0.018, 0.6), (sweep([(0, 210), (0.1, 62)], 0.24) * decay(0.24, 0.06), 0, 0.8), (shards(0.5, 60, 2400, 6500), 0.03, 0.55)), 0.24, 0.8, 5200), 0.2)[:secs(0.9)]
@sound('ice', 'icehop', -27, 3)
def icehop(k): return mix((sweep([(0, 300 + 30 * k), (0.12, 720 + 60 * k)], 0.15) * decay(0.15, 0.06, 0.008), 0, 0.8), (whoosh(0.16, 700, 2200, 1100, 1.0, 0.3), 0, 0.5))
@sound('ice', 'iceland', -28, 4)
def iceland(k): return fade(mix((wood([420, 460, 390, 440][k], 0.12, 0.016, 2600), 0, 1), (snow(0.12, 0.5), 0.004, 0.4), (sweep([(0, 190), (0.05, 90)], 0.08) * decay(0.08, 0.02), 0, 0.6)), 0.04)
@sound('ice', 'icefloor', -20, 3)
def icefloor(k):
    """Down on the next layer, flat on the biscuit."""
    return fade(room(mix((sweep([(0, 170 + 12 * k), (0.12, 52)], 0.3) * decay(0.3, 0.08), 0, 1), (wood(330 + 30 * k, 0.18, 0.025, 2400), 0, 0.7), (snow(0.3, 0.9), 0.01, 0.5), (_split(1300 + 150 * k, 0.2), 0.02, 0.4)), 0.2, 0.7, 4200), 0.15)[:secs(0.8)]
@sound('ice', 'yelp', -23, 4)
def yelp(k):
    """A biscuit that misses the floor."""
    f = [520, 600, 470, 660][k]; d = 0.62; return fade(mix((voice(d, [(0, f * 0.9), (0.08, f * 1.5), (0.3, f * 1.3), (d, f * 0.62)], [(0, 'i'), (0.12, 'a'), (d, 'a')], 0.04, 0.12) * points(d, [(0, 0), (0.03, 1), (0.35, 0.8), (d, 0)]), 0, 1)), 0.1)
@sound('ice', 'slurp', -21)
def slurp(k): return fade(mix((moving(white(0.42), [(0, 500), (0.3, 2600), (0.42, 3400)], 'band', 3.0) * points(0.42, [(0, 0), (0.05, 0.6), (0.34, 1), (0.42, 0)]) * (1 + 0.8 * np.sign(np.sin(2 * np.pi * 34 * T(0.42)))), 0, 0.8), (sweep([(0, 240), (0.4, 760)], 0.42) * points(0.42, [(0, 0), (0.1, 0.4), (0.4, 0.5), (0.42, 0)]), 0, 0.4), (inst(MARIMBA, [(0, 72, 0.3, 0.9), (0.07, 76, 0.3, 0.9), (0.14, 79, 0.3, 0.9), (0.21, 84, 0.6, 1)], 0.8), 0.42, 0.8)), 0.2)
@sound('ice', 'plume', -22)
def plume(k): return fade(room(mix((inst(CELESTA, [(j * 0.045, n, 0.5, 0.7 + 0.03 * j) for j, n in enumerate([76, 79, 83, 86, 88, 91])], 1.1), 0, 1), (whoosh(0.5, 900, 3600, 1800, 1.0, 0.5), 0, 0.25)), 0.25, 0.9), 0.4)
@sound('ice', 'refreeze', -20)
def refreeze(k): return fade(room(mix((shards(0.55, 70, 3000, 8000, 0.4)[::-1].copy(), 0, 0.7), (inst(VIBES, [(0, 72, 0.6, 0.8), (0.1, 79, 0.6, 0.85), (0.2, 84, 1.0, 0.95)], 1.3), 0.3, 0.8), (glass(2300, 0.9, 0.25), 0.52, 0.5)), 0.28, 0.9), 0.4)
@sound('ice', 'groan', -19, 2)
def groan(k):
    """The whole lake, far away and deep: it is melting."""
    d = 1.7; return fade(room(mix((drive(sweep([(0, 74 + 8 * k), (0.5, 58), (0.9, 96), (d, 44)], d, 'saw') * points(d, [(0, 0), (0.2, 1), (0.8, 0.7), (d, 0)]), 1.6), 0, 0.6), (moving(white(d), [(0, 200), (0.7, 520), (d, 160)], 'band', 3.0) * points(d, [(0, 0), (0.3, 1), (d, 0)]), 0, 0.8), (_split(420, 0.5), 0.35, 0.6), (_split(900, 0.3), 0.8, 0.5), (_split(640, 0.3), 1.05, 0.5)), 0.35, 1.0, 2600), 0.6)
@sound('ice', 'icecount', -22)
def icecount(k): return fade(room(mix((glass(1320, 0.5, 0.12), 0, 0.7), (inst(MARIMBA, [(0, 76, 0.4, 1)], 0.5), 0, 1)), 0.15, 0.6), 0.15)
@sound('ice', 'icego', -18)
def icego(k): return fade(room(mix((inst(MARIMBA, [(0, 81, 0.6, 1), (0, 88, 0.6, 0.9)], 0.8), 0, 1), (inst(BRASS, chord(0, [69, 73, 76], 0.45, 0.9), 0.7), 0, 0.7), (glass(1760, 0.8, 0.25), 0, 0.5), (sleigh([0, 0.1, 0.2], 0.6), 0, 0.3)), 0.2, 0.7), 0.3)

# ============================================================ Gift Tower
def parcel(low, d=0.24, soft=1.0): return mix((leather(d, low, 1500), 0, 1), (wood(low * 2.1, d, 0.026, 1700), 0.002, 0.8), (tear(0.16) * decay(0.16, 0.05), 0.004, 0.16 * soft), (lp(white(0.1), 900) * decay(0.1, 0.02), 0, 0.5)) # cardboard, and paper around it
@sound('stack', 'burner', -29)
def burner(k): d = 0.85 + 0.15 * k; return fade(mix((moving(coloured(d, -0.5), [(0, 500), (0.12, 1700), (d * 0.7, 1200), (d, 400)], 'low', 0.9) * points(d, [(0, 0), (0.07, 1), (d * 0.65, 0.8), (d, 0)]), 0, 1), (lp(coloured(d, -1), 160) * points(d, [(0, 0), (0.1, 1), (d, 0)]), 0, 0.7), (tin(2300, 0.08, 0.01), 0, 0.12)), 0.15) # the flame under the balloon
@sound('stack', 'letgo', -25)
def letgo(k): return fade(mix((tin(1650 + 180 * k, 0.12, 0.016), 0, 0.7), (wood(720 + 60 * k, 0.1, 0.012, 4200), 0.012, 0.8), (whoosh(0.3, 2100, 1100, 420, 1.3, 0.25), 0.02, 0.55)), 0.06)
@sound('stack', 'parcel', -22, 3)
def parcelland(k): return fade(room(parcel([118, 132, 108, 125][k]), 0.1, 0.35, 1800), 0.08)
@sound('stack', 'longparcel', -22, 2)
def longparcel(k): return fade(room(mix((parcel(142 + 14 * k), 0, 1), (wood(330 + 30 * k, 0.22, 0.03, 2200), 0.022, 0.8)), 0.1, 0.35, 2000), 0.08)
@sound('stack', 'bigparcel', -20, 2)
def bigparcel(k): return fade(room(mix((parcel(84 + 8 * k, 0.36), 0, 1), (sweep([(0, 130), (0.06, 62), (0.3, 44)], 0.32) * decay(0.32, 0.07), 0, 0.9)), 0.14, 0.5, 1500), 0.12)
@sound('stack', 'toydrum', -22, 2)
def toydrum(k): return fade(room(mix((modal(0.4, [(168 + 12 * k, 1, 0.09), (268 + 16 * k, 0.7, 0.06), (352, 0.4, 0.04)], 1900), 0, 1), (hp(white(0.3), 2400) * decay(0.3, 0.045) * (1 + np.sign(np.sin(2 * np.pi * 95 * T(0.3)))), 0.004, 0.22), (parcel(120, 0.2), 0, 0.4)), 0.12, 0.4, 3000), 0.1)
@sound('stack', 'baubleland', -23, 2)
def baubleland(k): f = [1420, 1610][k]; return fade(room(mix((glass(f, 0.7, 0.16), 0, 0.9), (glass(f * 1.5, 0.5, 0.09), 0.004, 0.4), (parcel(150, 0.18), 0, 0.5)), 0.2, 0.7, 6000), 0.25)
@sound('stack', 'puddingland', -21, 2)
def puddingland(k): return fade(mix((splat(k), 0, 0.8), (sweep([(0, 260 - 30 * k), (0.08, 82), (0.2, 120), (0.32, 74)], 0.34) * decay(0.34, 0.11), 0, 0.9), (leather(0.2, 95, 900), 0, 0.6)), 0.1) # it wobbles after it has landed
@sound('stack', 'biscuitland', -22, 2)
def biscuitland(k): return fade(room(mix((wood(610 + 70 * k, 0.14, 0.017, 4200), 0, 0.9), (parcel(135, 0.2), 0, 0.7), (grains(0.16, 210, _crumb, lambda u: (1 - u) ** 2), 0.006, 0.7)), 0.1, 0.35, 3000), 0.08)
@sound('stack', 'perfectdrop', -22)
def perfectdrop(k): return fade(room(mix((inst(CELESTA, [(0.02 + j * 0.065, n, 0.6, 0.9) for j, n in enumerate([79, 83, 86, 91])], 1.2), 0, 1), (inst(GLOCK, [(0.215, 91, 0.6, 0.6)], 1.2), 0, 0.45), (inst(HARP, [(0.02 + j * 0.065, n, 0.6, 0.6) for j, n in enumerate([67, 71, 74, 79])], 1.2), 0, 0.5), (sleigh([0.02, 0.21], 1.0), 0, 0.35)), 0.16, 0.7), 0.35)
@sound('stack', 'towercreak', -30, 3)
def towercreak(k):
    d = [0.6, 0.75, 0.5][k]; t = T(d); hz = np.interp(t, [0, d * 0.45, d], [[18, 46, 24], [15, 34, 52], [26, 60, 34]][k]) * (1 + 0.8 * lp(white(d), 14)); x = np.diff(np.floor(np.cumsum(hz) / SR), prepend=0) * rng.uniform(0.5, 1, len(t))
    return fade(sum(g * ring(x, f * [1, 0.86, 1.13][k], q) for f, q, g in [(310, 13, 1), (690, 18, 0.8), (1240, 22, 0.45)]) * points(d, [(0, 0), (d * 0.3, 1), (d * 0.75, 0.8), (d, 0)]), 0.05)
@sound('stack', 'slipoff', -26)
def slipoff(k): d = 0.7; return fade(room(mix((slide(980, 240, d, 0.02) * points(d, [(0, 0), (0.05, 1), (d * 0.7, 0.8), (d, 0)]), 0, 1)), 0.2, 0.6, 2600), 0.2)
@sound('stack', 'snowthud', -23, 3)
def snowthud(k): return fade(mix((snow(0.36, 0.85 + 0.1 * k), 0, 1), (parcel([112, 128, 98, 140][k], 0.2), 0, 0.7)), 0.08)
@sound('stack', 'avalanche', -17)
def avalanche(k):
    d = 2.2; e = points(d, [(0, 0), (0.25, 0.55), (0.65, 1), (1.25, 0.75), (d, 0)])
    return fade(room(mix((moving(coloured(d, -0.7), [(0, 300), (0.7, 1500), (1.5, 900), (d, 220)]) * e, 0, 1.1), (lp(coloured(d, -1.2), 130) * e * (1 + 0.6 * np.sin(2 * np.pi * 11 * T(d)) * lp(white(d), 3) * 8), 0, 1), (grains(d * 0.9, 90, lambda: lp(white(0.03), pick(400, 1700)) * np.hanning(secs(0.03)) * 1.5, lambda u: np.sin(np.pi * min(1, u * 1.1)) ** 1.2), 0.05, 0.5), *[(parcel(pick(90, 150), 0.2), pick(0.35, 1.5), pick(0.2, 0.5)) for _ in range(9)], (sleigh([0.5, 0.72, 0.9, 1.15, 1.32], d, 0.6), 0, 0.3)), 0.2, 0.8, 1500), 0.6)
@sound('stack', 'deepbreath', -27)
def deepbreath(k): d = 0.62; return fade(moving(white(d), [(0, 500), (d * 0.8, 2300), (d, 1500)], 'band', 1.8) * points(d, [(0, 0), (0.12, 0.35), (d * 0.8, 1), (d, 0)]) + 0.25 * voice(d, [(0, 170), (d, 330)], [(0, 'u'), (d, 'o')], 0.8) * points(d, [(0, 0), (d * 0.8, 0.6), (d, 0)]), 0.05)
@sound('stack', 'cloudpuff', -20)
def cloudpuff(k): d = 0.95; e = points(d, [(0, 0), (0.05, 1), (0.4, 0.7), (d, 0)]); return fade(mix((moving(white(d), [(0, 900), (0.1, 2000), (d, 330)], 'band', 0.9) * e, 0, 1), (moving(white(d), [(0, 640), (0.12, 1250), (d, 380)], 'band', 14) * e ** 2, 0, 0.7), (lp(white(d), 240) * e, 0, 0.8)), 0.2)
@sound('stack', 'towerdone', -18)
def towerdone(k):
    s = 0.12; m = [(72, 1), (74, 1), (76, 2), (79, 1), (81, 1), (83, 1), (84, 5)]; end = 7 * s
    return fade(band([(TRUMPET, tune(m, s, 0, 1, 0.9)), (BRASS, tune([(60, 2), (64, 2), (65, 1), (67, 2), ([67, 72], 5)], s, 0, 0.85, 0.85)), (GLOCK, tune([(n + 12 if n < 85 else n, b) for n, b in m], s, 0, 0.8)), (HARP, [(end + j * 0.035, n, 0.8, 0.8) for j, n in enumerate([60, 64, 67, 72, 76, 79, 84, 88])]), (TUBULAR, [(end, 72, 1, 0.8), (end + 0.24, 79, 1, 0.8)]), ('drums', [(j * s, SNARE, 0.1, 0.5 + 0.05 * j) for j in range(7)] + [(end, KICK, 0.2, 1), (end, SPLASH, 1, 0.6), (end, SLEIGH, 0.2, 0.9)])], 2.3), 0.7)
@sound('stack', 'backagain', -21)
def backagain(k): return fade(room(mix((slide(420, 1500, 0.32), 0, 0.35), (inst(CELESTA, [(0.2, 72, 0.4, 0.9), (0.29, 76, 0.4, 0.9), (0.38, 84, 0.8, 1)], 1.2), 0, 1), (inst(TRUMPET, [(0.2, 67, 0.09, 0.7), (0.29, 72, 0.09, 0.75), (0.38, 76, 0.4, 0.8)], 1.2), 0, 0.5)), 0.15, 0.6), 0.35)
@sound('stack', 'canelost', -23)
def canelost(k): return fade(room(mix((wood(1900, 0.06, 0.008, 9000), 0, 0.8), (shards(0.2, 60, 3000, 7000), 0.01, 0.3), (inst(TROMBONE, [(0.16, 60, 0.16, 0.8), (0.34, 57, 0.16, 0.8), (0.52, 53, 0.55, 0.85)], 1.4), 0, 0.8), (inst(MARIMBA, [(0.16, 72, 0.2, 0.7), (0.34, 69, 0.2, 0.7), (0.52, 65, 0.4, 0.7)], 1.4), 0, 0.5)), 0.12, 0.6), 0.3)
@sound('stack', 'crowdgasp', -27)
def crowdgasp(k): return fade(many(0.55 + 0.2 * k, 9, [(0, 210), (0.18, 330), (0.6, 250)], [(0, 'o'), (0.5, 'u')], 0.09, [(0, 0), (0.08, 1), (0.3, 0.7), (0.55 + 0.2 * k, 0)]), 0.25)
@sound('stack', 'crowdcheer', -23)
def crowdcheer(k): return fade(mix((many(0.85, 12, [(0, 230), (0.25, 390), (0.85, 300)], [(0, 'e'), (0.2, 'a'), (0.85, 'e')], 0.16), 0, 1), (inst(126, [(0, 60, 1.2, 0.7)], 1.4), 0, 0.5)), 0.4)
@sound('stack', 'penguinwhee', -25)
def penguinwhee(k): d = 0.9; return fade(room(voice(d, [(0, 420), (0.2, 720), (0.6, 880), (d, 620)], [(0, 'u'), (0.15, 'i'), (d, 'i')], 0.08, 0.2) * points(d, [(0, 0), (0.08, 1), (0.7, 0.8), (d, 0)]), 0.25, 0.7, 4000), 0.2)


# ============================================================ the snowball fight
def flake(k, big=1.0):
    """Packed snow that breaks: a soft knock, and crumbs of crust that patter down."""
    d = 0.3 * big; return mix((lp(coloured(d, -0.5), 1500 - 160 * k) * decay(d, 0.035 * big, 0.002), 0, 1), (sweep([(0, 210 - 14 * k), (0.05, 96), (d, 62)], d) * decay(d, 0.045 * big), 0, 0.8), (grains(d, 150, _crumb, lambda u: (1 - u) ** 1.8), 0.006, 0.55))
def squeak(d, a, b):
    """Snow under a boot, or between two mittens: it creaks while it is pressed together."""
    t = T(d); hz = np.interp(t, [0, d * 0.4, d], [a, b, a * 0.8]) * (1 + 0.5 * lp(white(d), 30)); x = np.diff(np.floor(np.cumsum(hz) / SR), prepend=0) * rng.uniform(0.4, 1, len(t)); return (ring(x, 900, 5) + 0.6 * ring(x, 1700, 7)) * np.sin(np.pi * t / d) ** 0.7
def bootstep(k): return mix((squeak(0.085, 130 + 16 * k, 210), 0, 0.55), (grains(0.08, 420, _crumb, lambda u: np.sin(np.pi * min(1, u + 0.1))), 0, 0.8), (lp(white(0.07), 420) * decay(0.07, 0.016), 0, 0.9))
@sound('snow', 'comeup', -30, 2)
def comeup(k): return lp(fade(mix((whoosh(0.2, 700, 1500 + 160 * k, 2300, 1.1, 0.5), 0, 0.8), (squeak(0.14, 150 + 20 * k, 260), 0.02, 0.4), (sweep([(0, 260 + 30 * k), (0.14, 520 + 40 * k)], 0.16) * np.hanning(secs(0.16)), 0.01, 0.25)), 0.05), 8500)
@sound('snow', 'snowsteps', -26, 2)
def snowsteps(k): return fade(mix(*[(bootstep(k + j), 0.005 + j * 0.085, 1 - 0.12 * j) for j in range(3)]), 0.05)
@sound('snow', 'throwball', -25, 3)
def throwball(k): return lp(fade(mix((whoosh(0.26, 520 + 50 * k, 1750 + 130 * k, 900, 1.5, 0.35), 0, 1), (lp(white(0.09), 700) * decay(0.09, 0.02), 0.01, 0.4), (grains(0.12, 90, _crumb, lambda u: 1 - u), 0.04, 0.25)), 0.07), 8500)
@sound('snow', 'icethrow', -23)
def icethrow(k): return fade(room(mix((whoosh(0.4, 900, 3600, 1700, 1.8, 0.3), 0, 0.8), *[(glass(f, 0.6, 0.12), 0.02 + j * 0.045, 0.45) for j, f in enumerate([1760, 2217, 2637, 3520])], (shards(0.3, 50, 3200, 7000), 0.05, 0.25)), 0.18, 0.45, 7000), 0.25)
@sound('snow', 'roller', -20)
def roller(k):
    d = 1.25; e = points(d, [(0, 0), (0.12, 0.9), (0.6, 1), (d, 0)]); t = T(d); turn = 0.6 + 0.4 * np.abs(np.sin(np.pi * np.cumsum(np.interp(t, [0, d], [3.2, 5.5])) / SR))
    return lp(fade(room(mix((lp(coloured(d, -1.1), 190) * e * turn, 0, 1.2), (moving(coloured(d, -0.5), [(0, 420), (0.7, 1050), (d, 380)]) * e * turn, 0, 0.8), (grains(d * 0.92, 210, _crumb, lambda u: np.sin(np.pi * min(1, u * 1.1))), 0.03, 0.5), (sweep([(0, 95), (d, 48)], d) * e * turn, 0, 0.7)), 0.12, 0.5, 1800), 0.3), 7500)
@sound('snow', 'blower', -22)
def blower(k):
    d = 0.75; t = T(d); hz = np.interp(t, [0, 0.12, 0.5, d], [38, 88, 96, 52]); ph = np.cumsum(hz) / SR; motor = lp(2 * (ph % 1) - 1, 900) * points(d, [(0, 0), (0.05, 1), (0.52, 0.9), (d, 0)])
    return lp(fade(mix((drive(motor, 1.6), 0, 0.5), (white(d) * 0 + bp(white(d), 700, 3400) * points(d, [(0, 0), (0.08, 1), (0.5, 0.75), (d, 0)]), 0, 0.5), *[(whoosh(0.2, 700, 2100 + 150 * j, 1100, 1.6, 0.35), 0.06 + j * 0.06, 0.8) for j in range(5)]), 0.12), 7500)
@sound('snow', 'wallhit', -24, 3)
def wallhit(k): return lp(fade(room(flake(k), 0.08, 0.3, 1800), 0.07), 8500)
@sound('snow', 'icesmash', -20)
def icesmash(k): return lp(fade(room(mix((flake(0, 1.6), 0, 1), (shards(0.5, 95), 0, 0.55), (glass(1480, 0.4, 0.07), 0, 0.4), (glass(2350, 0.3, 0.05), 0.02, 0.3)), 0.18, 0.6, 5000), 0.25), 8500)
@sound('snow', 'snowsplat', -22, 3)
def snowsplat(k): return lp(fade(room(mix((snow(0.34, 0.75 + 0.08 * k), 0, 1), (lp(white(0.06), 1900 - 200 * k) * decay(0.06, 0.012, 0.001), 0, 0.9)), 0.1, 0.35, 2600), 0.08), 8500)
@sound('snow', 'facefull', -18)
def facefull(k): return lp(fade(mix((snow(0.55, 1.35), 0, 1), (lp(white(0.08), 1500) * decay(0.08, 0.016, 0.001), 0, 1), (grains(0.45, 120, _crumb, lambda u: (1 - u) ** 1.2), 0.08, 0.5), (voice(0.34, [(0, 330 + 50 * k), (0.1, 250), (0.34, 170)], [(0, 'a'), (0.12, 'u'), (0.34, 'u')], 0.2) * points(0.34, [(0, 0), (0.03, 1), (0.34, 0)]), 0.05, 0.3)), 0.15), 8500)
@sound('snow', 'gotone', -23)
def gotone(k): return fade(room(mix((inst(GLOCK, [(0.0, 84, 0.12, 0.8), (0.085, 91, 0.4, 0.95)], 0.9), 0, 1), (inst(MARIMBA, [(0.0, 72, 0.12, 0.8), (0.085, 79, 0.3, 0.9)], 0.7), 0, 0.7), (sleigh([0.085], 0.6), 0, 0.3)), 0.12, 0.5), 0.3)
@sound('snow', 'shakeoff', -28, 3)
def shakeoff(k): return fade(mix((moving(white(0.13), [(0, 1500 + 250 * k), (0.05, 2600 + 200 * k), (0.13, 1100)], 'band', 1.0) * np.hanning(secs(0.13)), 0, 1), (grains(0.12, 260, _crumb, lambda u: 1 - u), 0.01, 0.6)), 0.04)
@sound('snow', 'burstout', -21)
def burstout(k): return lp(fade(room(mix((snow(0.45, 0.8), 0, 0.9), (whoosh(0.4, 600, 2600, 1500, 1.1, 0.3), 0, 0.8), (grains(0.55, 110, _crumb, lambda u: (1 - u) ** 1.2), 0.06, 0.6), (inst(HARP, [(0.03 + j * 0.04, n, 0.4, 0.8) for j, n in enumerate([67, 71, 74, 79])], 0.9), 0, 0.6)), 0.12, 0.45), 0.2), 7500)
@sound('snow', 'patpat', -29)
def patpat(k): return fade(mix(*[(mix((lp(white(0.07), 620 + 60 * k) * decay(0.07, 0.014, 0.002), 0, 1), (squeak(0.06, 170, 240), 0.004, 0.35)), 0.004 + j * 0.13, 1 - 0.2 * j) for j in range(2)]), 0.05)
@sound('snow', 'sleighpass', -29)
def sleighpass(k): d = 1.25; return lp(fade(room(sleigh([0.02 + j * 0.155 for j in range(7)], d, 0.9) * points(d, [(0, 0.25), (0.5, 1), (d, 0.1)]), 0.15, 0.4), 0.4), 9000)
@sound('snow', 'giftpop', -21)
def giftpop(k): return fade(room(mix((lp(white(0.05), 3000) * decay(0.05, 0.008, 0.001), 0, 0.8), (sweep([(0, 700), (0.05, 260)], 0.09) * decay(0.09, 0.025), 0, 0.7), (tear(0.24), 0.02, 0.4), (inst(CELESTA, [(0.05 + j * 0.05, n, 0.4, 0.9) for j, n in enumerate([76, 79, 84, 88])], 1.1), 0, 0.9), (sleigh([0.05, 0.2], 0.8), 0, 0.35)), 0.15, 0.6), 0.3)
@sound('snow', 'powerup', -22)
def powerup(k): return fade(room(mix((inst(HARP, [(j * 0.045, n, 0.6, 0.8) for j, n in enumerate([60, 64, 67, 72, 76, 79, 84])], 1.4), 0, 0.8), (inst(TRUMPET, [(0.2, 72, 0.09, 0.7), (0.3, 76, 0.09, 0.75), (0.4, 79, 0.35, 0.85)], 1.4), 0, 0.6), (inst(GLOCK, [(0.4, 91, 0.6, 0.8)], 1.4), 0, 0.5), (whoosh(0.5, 400, 1900, 2600, 1.3, 0.7), 0, 0.3)), 0.14, 0.6), 0.35)
@sound('snow', 'treeslide', -26)
def treeslide(k): d = 0.75; return lp(fade(mix((moving(coloured(d, -0.3), [(0, 2400), (0.3, 1500), (d, 700)], 'band', 0.8) * points(d, [(0, 0), (0.3, 0.6), (0.62, 1), (d, 0)]), 0, 1), (grains(d, 90, lambda: bp(white(0.02), 2200, 6000) * np.hanning(secs(0.02)), lambda u: u), 0, 0.4), (wood(420, 0.12, 0.02, 1800), 0, 0.3)), 0.08), 7500)
@sound('snow', 'treeload', -19)
def treeload(k): return fade(room(mix((snow(0.75, 1.9 + 0.2 * k), 0, 1), (sweep([(0, 120 - 10 * k), (0.08, 62), (0.5, 40)], 0.55) * decay(0.55, 0.13), 0, 0.9), (lp(coloured(0.7, -0.8), 700) * points(0.7, [(0, 0), (0.03, 1), (0.7, 0)]), 0.02, 0.6)), 0.12, 0.5, 1500), 0.2)
@sound('snow', 'countdown', -24)
def countdown(k): return fade(room(mix((wood(980, 0.12, 0.02, 5200), 0, 0.7), (inst(MARIMBA, [(0, 76, 0.2, 0.9)], 0.6), 0, 1), (inst(GLOCK, [(0, 88, 0.2, 0.6)], 0.6), 0, 0.4)), 0.1, 0.4), 0.2)
@sound('snow', 'gowhistle', -21)
def gowhistle(k):
    d = 0.5; t = T(d); pea = 1 + 0.045 * np.sign(np.sin(2 * np.pi * 27 * t)); ph = 2 * np.pi * np.cumsum(2350 * pea * np.interp(t, [0, 0.04, d], [0.9, 1, 0.985])) / SR
    return fade(room(mix((lp(np.sin(ph) + 0.35 * np.sin(1.32 * ph), 6500) * (0.75 + 0.25 * np.sin(2 * np.pi * 27 * t)) * points(d, [(0, 0), (0.02, 1), (0.4, 0.9), (d, 0)]), 0, 0.7), (bp(white(d), 1800, 5200) * points(d, [(0, 0), (0.02, 1), (d, 0)]), 0, 0.2)), 0.15, 0.4, 5000), 0.2)
@sound('snow', 'roundbell', -20)
def roundbell(k): return fade(room(mix(*[(modal(0.95, [(784, 1, 0.34), (1568, 0.6, 0.24), (2110, 0.45, 0.22), (3150, 0.3, 0.12)], 6500), j * 0.2, 1) for j in range(3)]), 0.14, 0.7), 0.6)
@sound('snow', 'goldball', -19)
def goldball(k): return fade(room(mix((inst(HARP, [(j * 0.05, n, 0.8, 0.8) for j, n in enumerate([55, 59, 62, 67, 71, 74, 79, 83])], 1.95), 0, 0.7), (inst(TRUMPET, [(0.42, 74, 0.12, 0.8), (0.56, 74, 0.12, 0.8), (0.7, 79, 0.8, 0.95)], 1.95), 0, 0.8), (inst(BRASS, chord(0.7, [55, 62, 67, 71], 0.8, 0.8), 1.95), 0, 0.6), (inst(TIMPANI, [(0.42, 43, 0.2, 0.7), (0.56, 43, 0.2, 0.75), (0.7, 43, 0.8, 0.95)], 1.95), 0, 0.7), (inst(GLOCK, [(0.7, 91, 0.8, 0.8)], 1.95), 0, 0.5), (sleigh([0.7, 0.85, 1.0], 1.95), 0, 0.3)), 0.16, 0.8), 0.6)
@sound('snow', 'snowcheer', -19)
def snowcheer(k):
    s = 0.13; m = [(67, 1), (72, 1), (76, 1), (79, 2), (76, 1), (79, 4)]; end = 6 * s
    return fade(mix((inst(TRUMPET, tune(m, s, 0, 0.9, 0.9), 1.95), 0, 0.9), (inst(BRASS, tune([([48, 55, 64], 3), ([55, 62, 67], 3), ([48, 60, 64, 67], 4)], s, 0, 0.8, 0.9), 1.95), 0, 0.7), (inst(GLOCK, tune([(n + 12, b) for n, b in m], s, 0, 0.7), 1.95), 0, 0.45), (inst('drums', [(j * s, SNARE, 0.1, 0.5 + 0.06 * j) for j in range(6)] + [(end, CRASH, 1, 0.7), (end, KICK, 0.3, 0.8)], 1.95), 0, 0.6), (many(1.15, 12, [(0, 230), (0.3, 390), (1.15, 290)], [(0, 'e'), (0.25, 'a'), (1.15, 'e')], 0.16), end - 0.1, 0.55)), 0.6)
@sound('snow', 'snowaww', -23)
def snowaww(k): return fade(room(mix((inst(TROMBONE, [(0, 60, 0.2, 0.8), (0.24, 57, 0.2, 0.8), (0.48, 53, 0.6, 0.85)], 1.5), 0, 0.8), (inst(MARIMBA, [(0, 72, 0.2, 0.7), (0.24, 69, 0.2, 0.7), (0.48, 65, 0.4, 0.7)], 1.5), 0, 0.5), (many(0.8, 8, [(0, 260), (0.8, 170)], [(0, 'a'), (0.8, 'o')], 0.12), 0.2, 0.35)), 0.12, 0.6), 0.35)


# ============================================================ Storm the fort: the giant snowman, who is big and grumpy but not frightening
def _giant(d, f0, vowels, env, rough=0.5, breath=0.06):
    """His voice: a deep throat in a large belly."""
    x = voice(d, f0, vowels, breath, rough); belly = lp(sweep(f0, d, 'saw'), 260) * (1 + 0.25 * lp(white(d), 30)); return room(mix((x, 0, 1), (belly, 0, 0.55)) * points(d, env), 0.12, 0.5, 1800)
@sound('fort', 'gigrumble', -21)
def gigrumble(k): d = 0.95; return fade(_giant(d, [(0, 74), (0.25, 92), (0.6, 84), (d, 62)], [(0, 'm'), (0.2, 'o'), (0.55, 'a'), (d, 'u')], [(0, 0), (0.08, 0.9), (0.6, 1), (d, 0)], 0.9), 0.12)
@sound('fort', 'gilift', -22)
def gilift(k): d = 1.15; return fade(mix((_giant(d, [(0, 70), (0.7, 118), (d, 140)], [(0, 'm'), (0.5, 'u'), (d, 'e')], [(0, 0), (0.1, 0.7), (0.9, 1), (d, 0)], 0.7), 0, 1), (squeak(0.8, 60, 130), 0.1, 0.4), (grains(1.0, 140, _crumb, lambda u: u), 0.05, 0.45)), 0.12)
@sound('fort', 'giheave', -20)
def giheave(k): d = 0.5; return fade(mix((_giant(d, [(0, 150), (0.08, 190), (d, 95)], [(0, 'u'), (0.1, 'a'), (d, 'a')], [(0, 0), (0.03, 1), (0.25, 0.8), (d, 0)], 0.6), 0, 1), (whoosh(0.7, 300, 1400, 500, 1.1, 0.35), 0.05, 0.9)), 0.12)
@sound('fort', 'giinhale', -23)
def giinhale(k): d = 1.8; return fade(mix((moving(white(d), [(0, 420), (d * 0.8, 2300), (d, 3000)], 'band', 1.4) * points(d, [(0, 0), (0.3, 0.45), (d * 0.9, 1), (d, 0)]), 0, 1), (_giant(d, [(0, 80), (d, 175)], [(0, 'u'), (d, 'u')], [(0, 0), (0.4, 0.5), (d * 0.9, 0.7), (d, 0)], 0.4, 0.4), 0, 0.35), (grains(d, 90, _crumb, lambda u: u * u), 0, 0.3)), 0.06)
@sound('fort', 'giblow', -18)
def giblow(k): d = 1.35; return fade(room(mix((moving(white(d), [(0, 2600), (0.15, 1500), (d, 420)], 'band', 0.9) * points(d, [(0, 0), (0.05, 1), (0.8, 0.75), (d, 0)]), 0, 1), (_giant(d, [(0, 165), (0.2, 120), (d, 78)], [(0, 'o'), (0.3, 'u'), (d, 'u')], [(0, 0), (0.04, 1), (0.8, 0.7), (d, 0)], 0.6, 0.5), 0, 0.5), (sweep([(0, 520), (0.3, 780), (d, 380)], d) * points(d, [(0, 0), (0.1, 0.5), (0.8, 0.3), (d, 0)]), 0, 0.12)), 0.15, 0.6, 2500), 0.3)
@sound('fort', 'gistomp', -17)
def gistomp(k): return fade(room(mix((sweep([(0, 120), (0.07, 62), (0.5, 34)], 0.8) * decay(0.8, 0.2, 0.002), 0, 1.2), (snow(0.8, 2.2), 0, 0.9), (lp(white(0.12), 900) * decay(0.12, 0.03, 0.001), 0, 0.7), (grains(1.1, 80, _crumb, lambda u: (u > 0.15) * (1 - u)), 0.1, 0.6)), 0.18, 0.7, 1500), 0.3)
@sound('fort', 'giboom', -18)
def giboom(k): return fade(room(mix((snow(0.9, 2.4), 0, 1), (sweep([(0, 150), (0.06, 70), (0.45, 38)], 0.6) * decay(0.6, 0.14), 0, 1), (grains(0.9, 60, lambda: lp(white(0.03), pick(500, 1500)) * np.hanning(secs(0.03)) * 1.4, lambda u: (u > 0.1) * (1 - u) ** 1.3), 0.06, 0.6)), 0.14, 0.6, 1600), 0.25)
@sound('fort', 'gidizzy', -23)
def gidizzy(k): d = 1.5; return fade(room(mix((slide(900, 520, 0.5, 0.05), 0, 0.25), (inst(CELESTA, [(0.1 + j * 0.13, n, 0.3, 0.75) for j, n in enumerate([88, 91, 86, 91, 88, 93, 86, 91])], d), 0, 0.9), (_giant(0.9, [(0, 110), (0.3, 84), (0.6, 104), (0.9, 72)], [(0, 'u'), (0.3, 'o'), (0.6, 'u'), (0.9, 'o')], [(0, 0), (0.08, 0.8), (0.6, 0.7), (0.9, 0)], 0.4), 0.15, 0.7)), 0.16, 0.6), 0.35)
@sound('fort', 'gibonk', -21, 3)
def gibonk(k): return fade(room(mix((snow(0.3, 0.8), 0, 0.9), (wood(210 + 24 * k, 0.25, 0.05, 1400), 0, 0.9), (_giant(0.2, [(0, 150 + 15 * k), (0.2, 100)], [(0, 'u'), (0.2, 'o')], [(0, 0), (0.02, 1), (0.2, 0)], 0.5), 0.02, 0.55)), 0.08, 0.35, 2200), 0.08)
@sound('fort', 'ginose', -20, 2)
def ginose(k): return fade(room(mix((sweep([(0, 340 + 40 * k), (0.05, 880 + 60 * k), (0.12, 620), (0.2, 780 + 60 * k), (0.32, 660)], 0.34) * decay(0.34, 0.12, 0.003), 0, 0.7), (wood(520 + 50 * k, 0.2, 0.03, 3000), 0, 0.7), (_giant(0.32, [(0, 230), (0.1, 260), (0.32, 130)], [(0, 'a'), (0.32, 'u')], [(0, 0), (0.02, 1), (0.32, 0)], 0.5), 0.03, 0.8), (inst(GLOCK, [(0.02, 91, 0.3, 0.7)], 0.6), 0, 0.35)), 0.1, 0.4), 0.15)
@sound('fort', 'gipfff', -28, 2)
def gipfff(k): return fade(mix((lp(white(0.16), 700 - 80 * k) * decay(0.16, 0.03, 0.004), 0, 1), (grains(0.12, 90, _crumb, lambda u: 1 - u), 0.01, 0.25)), 0.05)
@sound('fort', 'gigulp', -21, 2)
def gigulp(k): return fade(room(mix((sweep([(0, 330 - 30 * k), (0.09, 140), (0.16, 260), (0.24, 110)], 0.26) * decay(0.26, 0.11, 0.004), 0, 1), (_giant(0.22, [(0, 120), (0.22, 80)], [(0, 'o'), (0.22, 'm')], [(0, 0), (0.03, 1), (0.22, 0)], 0.3), 0.02, 0.7)), 0.08, 0.3, 1600), 0.08)
@sound('fort', 'gichoke', -19)
def gichoke(k): return fade(room(mix(*[(mix((_giant(0.2, [(0, 190 - 14 * j), (0.2, 110)], [(0, 'a'), (0.2, 'e')], [(0, 0), (0.015, 1), (0.2, 0)], 1.6, 0.35), 0, 1), (snow(0.25, 0.6), 0, 0.6)), 0.21 * j, 1 - 0.12 * j) for j in range(4)], (whoosh(0.5, 500, 2000, 900, 1.2, 0.3), 0.05, 0.5)), 0.12, 0.45, 2400), 0.2)
@sound('fort', 'gilaugh', -20)
def gilaugh(k): return fade(room(mix(*[(_giant(0.24, [(0, 142 - 9 * j), (0.05, 158 - 9 * j), (0.24, 100 - 6 * j)], [(0, 'o'), (0.08, 'o'), (0.24, 'u')], [(0, 0), (0.03, 1), (0.14, 0.7), (0.24, 0)], 0.45, 0.2), 0.27 * j, 1 - 0.06 * j) for j in range(5)]), 0.12, 0.6, 2200), 0.2)
@sound('fort', 'gimelts', -21)
def gimelts(k): d = 1.7; return fade(room(mix((_giant(d, [(0, 190), (0.3, 150), (0.7, 165), (1.1, 120), (d, 88)], [(0, 'u'), (0.4, 'o'), (0.8, 'u'), (d, 'm')], [(0, 0), (0.06, 1), (0.42, 0.45), (0.6, 0.9), (1.05, 0.4), (1.2, 0.7), (d, 0)], 0.5, 0.1), 0, 1), (inst(MARIMBA, [(0.5, 84, 0.2, 0.6), (0.95, 79, 0.2, 0.6), (1.35, 88, 0.3, 0.6)], d), 0, 0.35)), 0.15, 0.6), 0.3)
@sound('fort', 'gihug', -19)
def gihug(k): d = 2.0; return fade(room(mix((inst(HARP, [(j * 0.07, n, 0.9, 0.8) for j, n in enumerate([53, 57, 60, 65, 69, 72, 77, 81])], d), 0, 0.8), (inst(STRINGS, chord(0.45, [53, 60, 65, 69], 1.2, 0.7), d), 0, 0.6), (inst(GLOCK, [(0.5, 89, 0.4, 0.7), (0.7, 93, 0.6, 0.8)], d), 0, 0.45), (_giant(1.0, [(0, 110), (0.3, 135), (1.0, 105)], [(0, 'm'), (0.25, 'a'), (1.0, 'o')], [(0, 0), (0.15, 0.9), (0.6, 0.8), (1.0, 0)], 0.25), 0.55, 0.7)), 0.16, 0.7), 0.45)
@sound('fort', 'icehit', -25, 3)
def icehit(k): return fade(room(mix((wood(760 + 90 * k, 0.12, 0.02, 4200), 0, 0.6), (flake(k, 0.8), 0, 0.9), (glass(1900 + 240 * k, 0.25, 0.035), 0, 0.3)), 0.09, 0.35, 4000), 0.08)
@sound('fort', 'icefall', -21, 2)
def icefall(k): return fade(room(mix((flake(k, 1.9), 0, 1), *[(mix((wood(540 - 70 * j, 0.16, 0.03, 3000), 0, 0.7), (snow(0.2, 0.5), 0, 0.6)), 0.1 + 0.11 * j + 0.02 * k, 0.8 - 0.15 * j) for j in range(4)], (shards(0.5, 60), 0.03, 0.4)), 0.14, 0.5, 4000), 0.2)
@sound('fort', 'breach', -17)
def breach(k):
    d = 1.8; return fade(room(mix((snow(1.0, 2.6), 0, 1), (sweep([(0, 110), (0.1, 58), (d, 34)], d) * decay(d, 0.4, 0.003), 0, 0.9), (moving(coloured(d, -0.6), [(0, 2200), (0.6, 900), (d, 250)]) * points(d, [(0, 0), (0.04, 1), (0.9, 0.55), (d, 0)]), 0, 0.9), (shards(1.1, 80), 0.05, 0.4), *[(wood(pick(260, 620), 0.18, 0.035, 2600), 0.12 + j * 0.11, 0.6 - 0.05 * j) for j in range(8)]), 0.18, 0.8, 2600), 0.45)
@sound('fort', 'elfdown', -23, 3)
def elfdown(k): return fade(room(mix((slide(1050 + 130 * k, 380, 0.36, 0.03), 0, 0.3), (voice(0.36, [(0, 520 + 60 * k), (0.08, 640 + 60 * k), (0.36, 290)], [(0, 'u'), (0.1, 'a'), (0.36, 'u')], 0.05) * points(0.36, [(0, 0), (0.03, 1), (0.36, 0)]), 0, 0.6), (snow(0.25, 0.7), 0.34, 0.9), (sleigh([0.35, 0.42], 0.7), 0, 0.3)), 0.1, 0.4), 0.12)
@sound('fort', 'dugout', -24, 2)
def dugout(k): return fade(mix((flake(k, 0.9), 0, 0.9), (inst(MARIMBA, [(0.01, 74 + 3 * k, 0.12, 0.8), (0.07, 79 + 3 * k, 0.2, 0.85)], 0.45), 0, 0.7)), 0.1)
@sound('fort', 'rooster', -21)
def rooster(k):
    p = [(0.0, 0.16, 560, 660, 'u', 'o'), (0.19, 0.12, 700, 740, 'o', 'o'), (0.33, 0.14, 760, 820, 'o', 'a'), (0.49, 0.72, 960, 560, 'a', 'u')]; return fade(room(mix(*[(voice(l, [(0, a * 0.9), (l * 0.2, a * 1.05), (l * 0.6, (a + b) / 2), (l, b)], [(0, v), (l, w)], 0.06, 0.8) * points(l, [(0, 0), (0.02, 1), (l * 0.7, 0.8), (l, 0)]), at, 1) for at, l, a, b, v, w in p]), 0.2, 0.7), 0.3)

# ============================================================ Chimney drop
def _caw(d, f): return drive(voice(d, [(0, f * 0.8), (0.05, f * 1.12), (d, f * 0.72)], [(0, 'e'), (0.06, 'a'), (d, 'o')], 0.22, 2.6) * points(d, [(0, 0), (0.02, 1), (d * 0.7, 0.75), (d, 0)]), 2.4)
def _honk(d, f): return voice(d, [(0, f * 0.8), (0.04, f * 1.12), (d, f * 0.88)], [(0, 'o'), (0.05, 'a'), (d, 'e')], 0.07, 1.4) * points(d, [(0, 0), (0.02, 1), (d * 0.65, 0.85), (d, 0)])
@sound('drop', 'parcelgo', -27, 2)
def parcelgo(k): return fade(mix((wood(560 + 70 * k, 0.09, 0.012, 3600), 0, 0.6), (slide(980 + 80 * k, 430, 0.34, 0.02), 0.01, 0.3), (whoosh(0.3, 1700, 900, 380, 1.2, 0.25), 0.01, 0.6)), 0.08)
@sound('drop', 'chimney', -20)
def chimney(k):
    """Down it goes: a hollow pipe, a puff of soot and a little bell. The game plays it higher with every one in a row."""
    return fade(room(mix((ring(white(0.2) * decay(0.2, 0.03), 240, 9), 0, 0.8), (lp(white(0.16), 1100) * decay(0.16, 0.04), 0.01, 0.4), (inst(CELESTA, [(0.05, 72, 0.5, 0.95), (0.12, 79, 0.6, 1)], 0.9), 0, 1), (inst(MARIMBA, [(0.05, 60, 0.3, 0.9)], 0.5), 0, 0.6)), 0.2, 0.7), 0.25)[:secs(1.0)]
@sound('drop', 'goldpot', -21)
def goldpot(k): return fade(room(mix((inst(GLOCK, [(j * 0.055, n, 0.6, 0.8 + 0.02 * j) for j, n in enumerate([79, 84, 88, 91, 96, 100])], 1.2), 0, 1), (shards(0.7, 40, 4000, 9000, 1.2), 0.08, 0.3), (sleigh([0.05, 0.15, 0.25, 0.35], 0.7), 0, 0.35)), 0.25, 0.9), 0.3)[:secs(1.05)]
@sound('drop', 'inarow', -20)
def inarow(k): return fade(room(mix((inst(BRASS, [(0, 67, 0.1, 0.9), (0.11, 72, 0.1, 0.95), *chord(0.22, [72, 76, 79], 0.4, 1)], 0.8), 0, 1), (inst(GLOCK, [(0.22, 91, 0.6, 0.9), (0.28, 96, 0.6, 0.9)], 1.0), 0, 0.5)), 0.2, 0.7), 0.3)[:secs(1.1)]
@sound('drop', 'roofslide', -25, 2)
def roofslide(k):
    """It bumps on the tiles, slides off and takes some snow along."""
    return fade(mix((parcel([150, 175, 130][k], 0.2), 0, 0.9), (snow(0.24, 0.5), 0.01, 0.4), (moving(white(0.42), [(0, 900), (0.3, 2100), (0.42, 700)], 'band', 1.1) * points(0.42, [(0, 0), (0.1, 0.8), (0.32, 0.6), (0.42, 0)]), 0.09, 0.4)), 0.08)
@sound('drop', 'brickclonk', -23, 2)
def brickclonk(k): return fade(mix((wood([460, 520, 410][k], 0.2, 0.03, 4200), 0, 1), (bar([690, 770, 610][k], 0.3, 0.05), 0, 0.35), (parcel(170, 0.16), 0.004, 0.5)), 0.08)
@sound('drop', 'snowplop', -26, 2)
def snowplop(k): return fade(mix((snow(0.26, 0.7 + 0.12 * k), 0, 1), (parcel([140, 120][k], 0.18), 0, 0.5)), 0.08)
@sound('drop', 'headbonk', -22, 2)
def headbonk(k):
    """On somebody's head: a coconut, and what they have to say about it."""
    f = [300, 210, 430][k]; return fade(room(mix((wood(620 + 60 * k, 0.2, 0.035, 2600), 0, 1), (slide(500, 900 + 80 * k, 0.16), 0.03, 0.25), (voice(0.42, [(0, f), (0.09, f * 1.6), (0.42, f * 0.8)], [(0, 'o'), (0.12, 'o'), (0.42, 'u')], 0.05, 0.2) * points(0.42, [(0, 0), (0.03, 1), (0.25, 0.7), (0.42, 0)]), 0.13, 0.7)), 0.15, 0.6), 0.12)[:secs(0.8)]
@sound('drop', 'grump', -20, 2)
def grump(k):
    """The house that wants nothing: a growl from the chimney, and out comes the present."""
    f = 92 - 12 * k; d = 0.5; return fade(room(mix((voice(d, [(0, f), (0.12, f * 1.35), (d, f * 0.75)], [(0, 'u'), (0.15, 'a'), (d, 'o')], 0.14, 1.9) * points(d, [(0, 0), (0.05, 1), (0.36, 0.9), (d, 0)]), 0, 1), (blast(0.7), 0.24, 0.6), (slide(300, 1150, 0.3), 0.26, 0.2)), 0.2, 0.7), 0.2)[:secs(1.2)]
@sound('drop', 'tumble', -19)
def tumble(k): return fade(room(mix((parcel(96 + 14 * k, 0.3), 0, 1), (snow(0.3, 0.9), 0, 0.5), (sleigh([0, 0.05, 0.11, 0.19, 0.3, 0.43], 0.9), 0, 0.6), (slide(980 + 100 * k, 260, 0.6, 0.1), 0.06, 0.3), (wood(280, 0.2, 0.03), 0.13, 0.4)), 0.15, 0.6), 0.2)[:secs(1.1)]
@sound('drop', 'thunder', -19)
def thunder(k): d = 1.3; return fade(room(mix((hp(white(0.07), 1800) * decay(0.07, 0.014), 0, 0.7), (moving(coloured(d, -1), [(0, 2400), (0.1, 700), (d, 110)]) * points(d, [(0, 0), (0.02, 1), (0.25, 0.55), (0.4, 0.8), (d, 0)]), 0.02, 1), (sweep([(0, 90), (d, 36)], d) * decay(d, 0.35, 0.01), 0.02, 0.6)), 0.3, 1.1, 2200), 0.4)[:secs(1.2)]
@sound('drop', 'goosehonk', -26, 2)
def goosehonk(k): f = [380, 430, 340][k]; return fade(room(mix((_honk(0.13, f), 0, 1), (_honk(0.19, f * 1.13), 0.17, 0.9)), 0.2, 0.9, 3800), 0.12)[:secs(0.6)]
@sound('drop', 'crowcaw', -25)
def crowcaw(k): f = [410, 470][k]; return fade(room(mix((_caw(0.24, f), 0, 1), (_caw(0.3, f * 0.95), 0.31, 0.9)), 0.2, 0.9, 4200), 0.15)[:secs(0.9)]
@sound('drop', 'propeller', -27)
def propeller(k):
    """An old aeroplane passes."""
    d = 1.3; t = T(d); f = [(0, 118), (0.5, 112), (0.75, 92), (d, 88)]; return fade(mix((drive(sweep(f, d, 'saw') * (0.6 + 0.4 * np.sin(2 * np.pi * 23 * t)), 1.6), 0, 0.8), (lp(white(d), 900) * (0.5 + 0.5 * np.sin(2 * np.pi * 23 * t)), 0, 0.4)) * points(d, [(0, 0), (0.55, 1), (0.75, 0.85), (d, 0)]), 0.3, 0.1)
@sound('drop', 'sleighskid', -27)
def sleighskid(k): return fade(mix((moving(white(0.34), [(0, 1200), (0.12, 3000), (0.34, 1500)], 'band', 1.3) * points(0.34, [(0, 0), (0.05, 1), (0.22, 0.7), (0.34, 0)]), 0, 0.8), (snow(0.24, 0.5), 0, 0.5), (sleigh([0, 0.08], 0.4), 0, 0.35)), 0.08)
@sound('drop', 'emptysack', -25)
def emptysack(k): return fade(mix((leather(0.14, 150, 1500), 0, 0.8), (wood(290, 0.12, 0.02, 1700), 0, 0.7), (wood(240, 0.12, 0.02, 1700), 0.1, 0.7)), 0.06)
@sound('drop', 'frozensack', -24)
def frozensack(k): return fade(mix((glass(2100, 0.3, 0.06), 0, 1), (_split(1700, 0.16), 0, 0.6), (glass(1750, 0.3, 0.06), 0.07, 0.7)), 0.1)
@sound('drop', 'icespell', -20)
def icespell(k): return fade(room(mix((shards(0.7, 60, 2800, 8000, 0.5)[::-1].copy(), 0, 0.7), (whoosh(0.7, 900, 4800, 2400, 1.4, 0.7), 0, 0.35), (inst(VIBES, [(0, 76, 0.5, 0.8), (0.09, 83, 0.5, 0.85), (0.18, 88, 0.5, 0.9), (0.27, 95, 1.0, 0.95)], 1.4), 0.2, 0.9)), 0.28, 0.9), 0.4)[:secs(1.25)]
@sound('drop', 'balloonpop', -22)
def balloonpop(k): return fade(room(mix((hp(white(0.05), 700) * decay(0.05, 0.007, 0.0005), 0, 1), (sweep([(0, 420), (0.04, 140)], 0.1) * decay(0.1, 0.02), 0, 0.7), (inst(CELESTA, [(0.05, 79, 0.4, 0.9), (0.11, 84, 0.4, 0.9), (0.17, 88, 0.6, 0.95)], 0.9), 0, 0.6)), 0.2, 0.7), 0.3)[:secs(1.0)]
@sound('drop', 'dropcount', -22)
def dropcount(k): return fade(room(mix((inst(TUBULAR, [(0, 72, 0.3, 0.7)], 0.5), 0, 0.5), (inst(MARIMBA, [(0, 72, 0.4, 1)], 0.5), 0, 1), (sleigh([0, 0.12], 0.5), 0, 0.4)), 0.15, 0.6), 0.15)[:secs(0.6)]
@sound('drop', 'hohoho', -18)
def hohoho(k):
    """Off they go."""
    d = 0.26; ho = lambda f, l=d: voice(l, [(0, f * 1.12), (0.08, f), (l, f * 0.8)], [(0, 'o'), (l, 'o')], 0.12, 0.35) * points(l, [(0, 0), (0.03, 1), (l * 0.6, 0.8), (l, 0)])
    return fade(room(mix((ho(150), 0, 1), (ho(140), 0.27, 1), (ho(126, 0.42), 0.54, 1), (inst(BRASS, chord(0, [67, 72, 76], 0.5, 0.8), 0.8), 0, 0.35), (sleigh([0, 0.14, 0.27, 0.41, 0.54, 0.68, 0.82], 1.0), 0, 0.5)), 0.22, 0.8), 0.3)[:secs(1.4)]
@sound('drop', 'sleighbells', -30, 1, loop=1.2)
def sleighbells(P): return drum([(j * P / 6, SLEIGH, 0.12, 0.95 if j % 2 == 0 else 0.55) for j in range(18)], 3 * P + 0.4)[secs(P):2 * secs(P)]

# ============================================================ Sled bumping
def rubber(low, d=0.26): return mix((sweep([(0, low * 2.3), (0.03, low * 1.1), (0.09, low * 1.35), (d, low * 0.85)], d) * decay(d, d * 0.26, 0.002), 0, 1), (leather(d * 0.7, low * 1.2, 1300), 0, 0.7), (lp(white(0.06), 1500) * decay(0.06, 0.012), 0, 0.5)) # a fat rubber ring that is squeezed and jumps back
@sound('sled', 'sledbump', -25, 4)
def sledbump(k): return fade(room(mix((rubber([112, 126, 104, 135, 118][k]), 0, 1), (tin([2100, 2350, 1950, 2500, 2230][k], 0.12, 0.014), 0.002, 0.16), (snow(0.16, 0.5), 0.012, 0.22)), 0.1, 0.35, 2600), 0.08)
@sound('sled', 'sledcrash', -18, 3)
def sledcrash(k):
    """A dash that hits: the ring, the wood behind it, bells, and snow all over the place."""
    return fade(room(mix((drive(rubber([84, 92, 78, 98][k], 0.4), 1.8), 0, 1), (wood([270, 300, 250, 330][k], 0.22, 0.03, 2600), 0.004, 0.8), (sweep([(0, 190), (0.05, 74), (0.34, 42)], 0.36) * decay(0.36, 0.08), 0, 0.9), (tin(1500 + 170 * k, 0.4, 0.05), 0.006, 0.3), (drum([(0, SLEIGH, 0.3, 0.9), (0.09, SLEIGH, 0.3, 0.6)], 0.5), 0.02, 0.35), (snow(0.4, 1.1), 0.02, 0.55)), 0.2, 0.7, 3600), 0.16)
@sound('sled', 'sledduck', -29, 3)
def sledduck(k): return fade(mix((sweep([(0, 330 + 25 * k), (0.07, 170)], 0.1) * decay(0.1, 0.04, 0.004), 0, 0.8), (hp(white(0.07), 2600) * points(0.07, [(0, 0), (0.05, 1), (0.07, 0)]), 0.02, 0.4)), 0.03) # knees down, and the fuse hisses
@sound('sled', 'sleddash', -22, 3)
def sleddash(k):
    """Two firework rockets on the back of a sled."""
    d = 0.62; f = [1, 1.08, 0.94, 1.14][k]; jet = moving(coloured(d, -0.4), [(0, 900 * f), (0.05, 4200 * f), (0.26, 2400 * f), (d, 500)], 'low', 0.9) * points(d, [(0, 0), (0.012, 1), (0.2, 0.7), (d, 0)]) * (1 + 0.35 * np.sin(2 * np.pi * 47 * T(d)))
    return fade(room(mix((drive(jet, 1.7), 0, 0.9), (sweep([(0, 210 * f), (0.18, 620 * f), (0.4, 480 * f)], 0.42, 'saw') * decay(0.42, 0.12, 0.004), 0, 0.14), (sweep([(0, 160), (0.06, 70)], 0.16) * decay(0.16, 0.04), 0, 0.8), (whoosh(0.55, 600, 2600, 800, 1.1, 0.25), 0.02, 0.5)), 0.14, 0.5, 5200), 0.18)
@sound('sled', 'sledboing', -21, 2)
def sledboing(k):
    """A snowman on a spring."""
    d = 0.85; t = T(d); f = [150, 172, 136][k]; hz = f * (1.9 - 0.75 * np.exp(-t * 9)) * (1 + 0.32 * np.exp(-t * 3.4) * np.sin(2 * np.pi * 11 * t)); ph = 2 * np.pi * np.cumsum(hz) / SR; x = np.sin(ph) + 0.5 * np.sin(2.01 * ph) + 0.3 * np.sin(3.98 * ph) + 0.14 * np.sin(6.9 * ph)
    return fade(room(mix((x * decay(d, 0.24, 0.003), 0, 0.8), (snow(0.24, 0.8), 0, 0.7), (tin(900 + 80 * k, 0.4, 0.06), 0, 0.2)), 0.16, 0.6, 5000), 0.2)
@sound('sled', 'sledfall', -23, 3)
def sledfall(k):
    """A teddy bear that goes over the edge, further and further down."""
    d = 1.05; f = [430, 500, 385, 560][k]; return fade(room(mix((voice(d, [(0, f), (0.1, f * 1.55), (0.3, f * 1.45), (d, f * 0.55)], [(0, 'u'), (0.12, 'a'), (0.55, 'a'), (d, 'u')], 0.05, 0.12) * points(d, [(0, 0), (0.04, 1), (0.4, 0.75), (d, 0)]), 0, 1), (whoosh(0.9, 1500, 900, 300, 1.0, 0.3), 0.1, 0.2)), 0.3, 1.1, 3800), 0.3)
@sound('sled', 'sledpoof', -25, 2)
def sledpoof(k): return fade(room(mix((moving(coloured(0.4, -0.5), [(0, 300), (0.05, 1900 + 250 * k), (0.4, 260)]) * decay(0.4, 0.09, 0.012), 0, 1), (sweep([(0, 95), (0.07, 175), (0.24, 90)], 0.26) * decay(0.26, 0.07, 0.006), 0, 0.8), (tear(0.1) * 0.6, 0.02, 0.25)), 0.16, 0.6, 2600), 0.14)
@sound('sled', 'sledheavy', -20)
def sledheavy(k): return fade(room(mix((splat(0), 0, 0.7), (sweep([(0, 190), (0.1, 66), (0.24, 98), (0.42, 58)], 0.46) * decay(0.46, 0.15), 0, 1), (inst(TIMPANI, [(0.02, 41, 0.7, 0.9)], 0.9), 0, 0.6)), 0.14, 0.5, 2600), 0.2)
@sound('sled', 'sledspikes', -23)
def sledspikes(k): return fade(room(mix(*[(tin(f, 0.3, 0.05), j * 0.055, 0.9) for j, f in enumerate([2300, 2750, 3300, 4100])], (_split(1500, 0.16), 0.21, 0.6)), 0.18, 0.6), 0.2)
@sound('sled', 'sledglove', -22)
def sledglove(k): return fade(room(mix((slide(260, 980, 0.2, 0.03), 0, 0.5), (rubber(170, 0.2), 0.16, 0.9), (rubber(205, 0.18), 0.3, 0.6)), 0.12, 0.45), 0.1)
@sound('sled', 'sledgust', -19)
def sledgust(k): d = 1.25; return fade(room(mix((moving(white(d), [(0, 260), (0.12, 2100), (0.5, 900), (d, 240)], 'band', 1.5) * points(d, [(0, 0), (0.05, 1), (0.4, 0.6), (d, 0)]), 0, 1), (whoosh(0.9, 420, 1500, 300, 3.5, 0.3), 0.03, 0.7), (lp(coloured(d, -1), 200) * points(d, [(0, 0), (0.05, 1), (d, 0)]), 0, 0.7)), 0.24, 0.9, 5200), 0.4)
@sound('sled', 'sledcreak', -30, 2)
def sledcreak(k): f = [1250, 1480, 1120][k]; return fade(room(mix(*[(_split(f * pick(0.7, 1.3), 0.14), j * 0.06 + pick(0, 0.03), 0.9 - 0.12 * j) for j in range(5)], (drive(sweep([(0, 96), (0.24, 128), (0.42, 84)], 0.44, 'saw') * points(0.44, [(0, 0), (0.1, 1), (0.44, 0)]), 1.4), 0, 0.22)), 0.2, 0.7, 4600), 0.14)
@sound('sled', 'sledcrumble', -21, 2)
def sledcrumble(k):
    """A block of ice as big as a car breaks off, and is gone."""
    f = [330, 380, 300][k]; return fade(room(mix((_split(f, 0.34), 0, 1), (_split(f * 2.1, 0.2), 0.02, 0.55), (sweep([(0, 150), (0.12, 58), (0.6, 36)], 0.62) * decay(0.62, 0.17), 0, 0.9), (grains(0.7, 60, lambda: lp(white(0.022), pick(500, 2200)) * np.hanning(secs(0.022)) * 1.5, lambda u: (1 - u) ** 1.5), 0.04, 0.55), (shards(0.45, 34, 2000, 5200), 0.05, 0.3)), 0.28, 0.9, 3000), 0.25)
@sound('sled', 'sledrumble', -20)
def sledrumble(k): d = 1.35; return fade(room(mix((texture(d, 71 + k, lambda x: bp(x, 45, 170)) * points(d, [(0, 0), (0.2, 0.7), (d * 0.7, 1), (d, 0)]), 0, 1), (texture(d, 75 + k, lambda x: bp(x, 200, 700)) * points(d, [(0, 0), (d * 0.6, 0.8), (d, 0)]) * (1 + 0.4 * np.sin(2 * np.pi * 9 * T(d))), 0, 0.4)), 0.15, 0.6, 1600), 0.3)
@sound('sled', 'sledcount', -22)
def sledcount(k): return fade(room(mix((inst(MARIMBA, [(0, 74, 0.4, 1)], 0.5), 0, 1), (wood(980, 0.12, 0.014, 5000), 0, 0.5), (sleigh([0], 0.3, 0.7), 0, 0.4)), 0.15, 0.5), 0.15)
@sound('sled', 'sledgo', -18)
def sledgo(k): return fade(room(mix((inst(HORNS, chord(0, [62, 69, 74], 0.6, 0.95), 0.9), 0, 0.9), (inst(TRUMPET, chord(0, [74, 78], 0.55, 0.9), 0.8), 0, 0.6), (sleigh([0, 0.1, 0.2, 0.3], 0.7), 0, 0.4), (whoosh(0.5, 500, 2600, 900, 1.1, 0.3), 0.05, 0.3)), 0.2, 0.8), 0.3)
@sound('sled', 'sledslide', -31, 1, loop=1.6)
def sledslide(P):
    """Steel runners on hard ice."""
    n = secs(P); t = np.arange(n) / SR; return texture(P, 81, lambda x: bp(x, 1500, 5200)) * (1 + 0.25 * np.sin(2 * np.pi * 5 * t / P * round(P))) + 0.6 * texture(P, 82, lambda x: bp(x, 380, 1100)) + 0.35 * texture(P, 83, lambda x: bp(x, 110, 300))


# ============================================================ bauble bombers
# A bauble is made of glass, so everything it does tinkles; what it does to the board is a firework in a snowdrift.
def _fuse(d, k=0): return hp(white(d), 3800) * (0.35 + 0.65 * np.abs(lp(white(d), 60, 1)) / 0.09).clip(0, 1.4) * 0.5
@sound('bomb', 'bombcount', -22)
def bombcount(k): return fade(room(mix((inst(MARIMBA, [(0, 76, 0.4, 1)], 0.5), 0, 1), (glass(1650, 0.3, 0.06), 0, 0.4), (sleigh([0], 0.3, 0.7), 0, 0.4)), 0.15, 0.5), 0.1)
@sound('bomb', 'bombgo', -18)
def bombgo(k): return fade(room(mix((inst(TRUMPET, chord(0, [72, 76, 79], 0.5, 0.95), 0.8), 0, 0.8), (inst(TROMBONE, chord(0, [48, 60, 64], 0.5, 0.9), 0.8), 0, 0.7), (inst(TIMPANI, [(0, 48, 0.4, 1)], 0.7), 0, 0.8), (sleigh([0, 0.1, 0.2], 0.6), 0, 0.5)), 0.2, 0.7), 0.25)
@sound('bomb', 'bomblay', -26, 3)
def bomblay(k): return fade(room(mix((glass([1480, 1620, 1390][k], 0.32, 0.07), 0, 0.55), (wood([330, 300, 360][k], 0.16, 0.02, 2200), 0, 0.8), (_fuse(0.3) * points(0.3, [(0, 0), (0.05, 1), (0.3, 0)]), 0.03, 0.55)), 0.12, 0.4), 0.08)
@sound('bomb', 'bombgiant', -20)
def bombgiant(k): return fade(room(mix((inst(TIMPANI, [(0, 40, 0.7, 1), (0.16, 36, 0.8, 1)], 1.2), 0, 0.9), (tin(420, 0.9, 0.3), 0, 0.5), (glass(620, 1.0, 0.35), 0.02, 0.45), (_fuse(1.0) * points(1.0, [(0, 0), (0.1, 1), (1.0, 0)]), 0.1, 0.6)), 0.25, 0.8), 0.25)
@sound('bomb', 'bombboom', -18, 3)
def bombboom(k): return fade(mix((blast([0.9, 1.05, 0.8, 1.15][k]), 0, 1), (shards(0.7, 38, 2400, 6800), 0.05, 0.34), (inst(GLOCK, [(0.04, [91, 88, 95, 86][k], 0.3, 0.8), (0.12, [96, 93, 98, 91][k], 0.3, 0.6)], 0.8), 0, 0.22)), 0.25)
@sound('bomb', 'bombblast', -14)
def bombblast(k): return fade(mix((blast(3.0), 0, 1), (drum([(0, CRASH, 1.4, 0.9)], 1.6), 0, 0.4), (shards(1.5, 46, 1800, 6400, 1.6), 0.08, 0.36), (inst(TIMPANI, [(0, 36, 1.2, 1)], 1.6), 0, 0.5)), 0.5)
@sound('bomb', 'bombbox', -25, 3)
def bombbox(k): return fade(room(mix((tear([0.26, 0.22, 0.3][k]), 0, 0.9), (parcel([120, 135, 110][k], 0.24, 0.9), 0, 0.7), (grains(0.4, 60, _crumb, lambda u: (1 - u) ** 2), 0.05, 0.5)), 0.12, 0.5), 0.1)
@sound('bomb', 'bombshow', -27)
def bombshow(k): return fade(room(inst(CELESTA, [(0, [88, 86][k], 0.2, 0.9), (0.07, [95, 93][k], 0.3, 0.9)], 0.6), 0.25, 0.6), 0.15)
@sound('bomb', 'bombgot', -20, 2)
def bombgot(k): return fade(room(mix((inst(CELESTA, [(j * 0.055, n, 0.25, 0.95) for j, n in enumerate([[76, 79, 84, 88], [77, 81, 84, 89]][k])], 0.8), 0, 1), (inst(PICCOLO, [(0.165, [88, 89][k], 0.22, 0.6)], 0.6), 0, 0.3), (sleigh([0.16], 0.4, 0.6), 0, 0.4)), 0.22, 0.6), 0.2)
@sound('bomb', 'bombtreasure', -18)
def bombtreasure(k): return fade(room(mix((inst(BRASS, [(0, 60, 0.12, 0.9), (0.12, 64, 0.12, 0.9), (0.24, 67, 0.12, 0.95), *chord(0.36, [60, 64, 67, 72], 0.6, 1)], 1.2), 0, 0.9), (inst(TIMPANI, [(0.36, 36, 0.6, 1)], 1.1), 0, 0.7), (drum([(0.36, SPLASH, 0.8, 0.8)], 1.2), 0, 0.3)), 0.25, 0.8), 0.3)
@sound('bomb', 'bombyuck', -20)
def bombyuck(k): return fade(room(mix((voice(0.55, [(0, 210), (0.12, 165), (0.55, 95)], [(0, 'i'), (0.14, 'e'), (0.55, 'a')], 0.12, 2.2) * points(0.55, [(0, 0), (0.05, 1), (0.35, 0.8), (0.55, 0)]), 0, 0.9), (splat(0), 0.02, 0.6), (inst(TROMBONE, [(0.05, 50, 0.18, 0.8), (0.25, 44, 0.4, 0.8)], 0.8), 0, 0.5)), 0.15, 0.5), 0.15)
@sound('bomb', 'bombsave', -19)
def bombsave(k): return fade(room(mix((rubber(140, 0.3), 0, 0.8), (inst(HARP, [(0.05 + j * 0.035, n, 0.5, 0.8) for j, n in enumerate([60, 64, 67, 72, 76, 79, 84])], 1.1), 0, 0.8), (coloured(0.3, -0.6) * decay(0.3, 0.08, 0.01), 0, 0.5)), 0.2, 0.6), 0.25)
@sound('bomb', 'bombout', -20, 3)
def bombout(k): return fade(room(mix((slide([980, 1120, 900][k], [240, 280, 220][k], 0.5, 0.04), 0, 0.45), (voice(0.42, [(0, [420, 520, 360][k]), (0.1, [560, 660, 470][k]), (0.42, [260, 330, 220][k])], [(0, 'a'), (0.42, 'o')], 0.05, 0.6) * points(0.42, [(0, 0), (0.03, 1), (0.42, 0)]), 0.02, 0.5), (rubber([150, 170, 135][k], 0.22), 0.52, 0.8), (coloured(0.35, -0.5) * decay(0.35, 0.08, 0.02), 0.56, 0.4)), 0.18, 0.6), 0.12)
@sound('bomb', 'bombkick', -23, 3)
def bombkick(k): return fade(room(mix((leather(0.16, [150, 170, 135][k]), 0, 0.9), (glass([980, 1090, 900][k], 0.4, 0.1), 0.005, 0.45), (bp(white(0.45), 500, 2200) * points(0.45, [(0, 0), (0.05, 1), (0.45, 0)]) * (1 + 0.8 * np.sin(2 * np.pi * 21 * T(0.45))), 0.03, 0.3)), 0.14, 0.5), 0.12)
@sound('bomb', 'bombthud', -25, 3)
def bombthud(k): return fade(room(mix((glass([1180, 1040, 1300][k], 0.4, 0.09), 0, 0.5), (wood([240, 215, 262][k], 0.18, 0.026, 1800), 0, 1)), 0.14, 0.5), 0.1)
@sound('bomb', 'bombhop', -22)
def bombhop(k): return fade(room(mix((slide(920, 210, 0.3), 0, 0.5), (whoosh(0.36, 1500, 700, 180, 1.4, 0.3), 0, 0.8), (modal(0.4, [(140, 1, 0.1), (282, 0.5, 0.07)], 900), 0.26, 0.8)), 0.3, 0.7), 0.15)
@sound('bomb', 'bombpop', -22)
def bombpop(k): return fade(room(mix((slide(220, 980, 0.2), 0, 0.5), (rubber(260, 0.2), 0.17, 0.9), (grains(0.35, 70, _crumb, lambda u: (1 - u) ** 2), 0.18, 0.5)), 0.24, 0.6), 0.12)
@sound('bomb', 'bombland', -20, 3)
def bombland(k): return fade(room(mix((snow([0.46, 0.5, 0.42][k], 1.7), 0, 1), (sweep([(0, 120), (0.05, 62), (0.35, 40)], 0.35) * decay(0.35, 0.09, 0.002), 0, 0.9)), 0.16, 0.6), 0.15)
@sound('bomb', 'bombtoss', -24)
def bombtoss(k): return fade(room(mix((whoosh(0.5, 500, [1700, 1950][k], 700, 1.3, 0.35), 0, 0.8), (slide([420, 470][k], [980, 1080][k], 0.45, 0.02), 0, 0.28)), 0.16, 0.6), 0.12)
@sound('bomb', 'bombfizz', -28, 2)
def bombfizz(k): return fade(moving(hp(white(0.5), 1500), [(0, 7000), (0.1, 4500), (0.5, 1400 + 300 * k)]) * decay(0.5, 0.12, 0.006), 0.1)
@sound('bomb', 'bombalarm', -17)
def bombalarm(k): return fade(room(mix((inst(TUBULAR, [(0, 69, 0.6, 1), (0.34, 65, 0.6, 1), (0.68, 69, 0.6, 1), (1.02, 65, 0.9, 1)], 2.0), 0, 1), (inst(TIMPANI, [(0, 41, 0.4, 0.8), (0.34, 41, 0.4, 0.8), (0.68, 41, 0.4, 0.9), (1.02, 41, 0.6, 1)], 1.8), 0, 0.7)), 0.28, 0.9), 0.5)
@sound('bomb', 'bombfuse', -30, 1, loop=1.4)
def bombfuse(P): return texture(P, 91, lambda x: hp(x, 3600)) * (0.6 + 0.8 * np.abs(texture(P, 92, lambda x: bp(x, 6, 40))).clip(0, 1)) + 0.4 * texture(P, 93, lambda x: bp(x, 1800, 3600))


# ============================================================ sleigh rally
# Wood, tin and bells, on a road of snow. Nothing here is an engine: what you hear all the time are the runners.
def _jingle(times, d, v=0.8): return mix((sleigh(times, d, v), 0, 1), *[(glass(pick(3100, 4300), 0.25, 0.05), t, 0.12) for t in times if t < d - 0.25])
@sound('rally', 'rallyglide', -31, 1, loop=1.6)
def rallyglide(P):
    """Two wooden runners over packed snow: soft, and a little crunchy."""
    return texture(P, 101, lambda x: bp(x, 700, 2600)) * (0.8 + 0.5 * np.abs(texture(P, 102, lambda x: bp(x, 5, 24))) / 0.05).clip(0, 2) + 0.8 * texture(P, 103, lambda x: bp(x, 160, 520)) + 0.25 * texture(P, 104, lambda x: bp(x, 3600, 7000))
@sound('rally', 'rallybells', -33, 1, loop=1.2)
def rallybells(P):
    """The bells on the harness, four to the round."""
    n = secs(P); out = np.zeros(n)
    for j in range(8):
        x = _jingle([0.0], 0.55, 0.95 if j % 2 == 0 else 0.55); i = secs(j * P / 8)
        for q in range(0, len(x), n): c = x[q:q + n]; out[(i + np.arange(len(c))) % n] += c
    return out
@sound('rally', 'rallytoss', -24, 3)
def rallytoss(k): return fade(mix((whoosh(0.3, 600, [2300, 2700, 2050][k], 1000, 1.3, 0.3), 0, 1), (pop(k), 0, 0.5), (sweep([(0, 240), (0.15, 500)], 0.2) * decay(0.2, 0.06, 0.008), 0, 0.3)), 0.07)
@sound('rally', 'rallysplat', -21, 4)
def rallysplat(k): return fade(mix((snow(0.3 + 0.03 * k, 1.3), 0, 1), (lp(white(0.1), 2600) * decay(0.1, 0.012), 0, 0.8), (sweep([(0, 260 + 25 * k), (0.08, 90)], 0.14) * decay(0.14, 0.03), 0, 0.7)), 0.08)
@sound('rally', 'rallygot', -23)
def rallygot(k): return fade(room(mix((inst(GLOCK, [(0, 79, 0.25, 0.9), (0.075, 86, 0.5, 1)], 0.7), 0, 1), (sleigh([0, 0.075], 0.6), 0, 0.35)), 0.12, 0.5), 0.2)
@sound('rally', 'rallyram', -20, 4)
def rallyram(k): f = [150, 178, 132, 165][k]; return fade(mix((wood(f * 1.8, 0.3, 0.045, 1900), 0, 1), (sweep([(0, f), (0.1, f * 0.45)], 0.2) * decay(0.2, 0.045), 0, 0.9), (tin(f * 4.6, 0.3, 0.035), 0.006, 0.28), (_jingle([0.02, 0.09], 0.5, 0.9), 0, 0.4), (lp(white(0.1), 1800) * decay(0.1, 0.014), 0, 0.5)), 0.12)
@sound('rally', 'rallywreck', -17, 2)
def rallywreck(k): return fade(room(mix((sweep([(0, 170), (0.08, 72), (0.4, 44)], 0.4) * decay(0.4, 0.09, 0.002), 0, 1), (tear(0.5 + 0.08 * k), 0.02, 0.8), *[(wood(pick(260, 620), 0.25, 0.035, 2600), 0.03 + j * 0.075 + pick(0, 0.03), 0.6 * 0.85 ** j) for j in range(7)], (snow(0.5, 1.5), 0.05, 0.6), (_jingle([0.12, 0.27, 0.41, 0.6, 0.72], 1.2, 0.95), 0, 0.5), (tin(620, 0.6, 0.12), 0.34, 0.25)), 0.2, 0.7), 0.3)
@sound('rally', 'rallydrop', -25, 2)
def rallydrop(k): return fade(mix((glass(1250 + 170 * k, 0.4, 0.08), 0.02, 0.6), (sweep([(0, 520), (0.12, 210)], 0.16) * decay(0.16, 0.05, 0.005), 0, 0.8), (snow(0.16, 0.6), 0.05, 0.4)), 0.1)
@sound('rally', 'rallybang', -17, 3)
def rallybang(k): return fade(room(mix((sweep([(0, 190), (0.05, 80), (0.4, 40)], 0.42) * decay(0.42, 0.1, 0.002), 0, 1.1), (lp(white(0.4), [2600, 3100, 2300][k]) * decay(0.4, 0.06), 0, 0.9), (shards(0.7, 90), 0.01, 0.6), (glass(1700 + 240 * k, 0.5, 0.09), 0, 0.4), (snow(0.4, 1.2), 0.08, 0.4)), 0.18, 0.7), 0.25)
@sound('rally', 'rallycane', -27)
def rallycane(k): return fade(mix((inst(CELESTA, [(0, 79, 0.2, 0.95)], 0.4), 0, 1), (wood(2500, 0.05, 0.006, 9000), 0, 0.35), (glass(3136, 0.2, 0.04), 0, 0.2)), 0.12)
@sound('rally', 'rallysnow', -22)
def rallysnow(k): return fade(mix(*[(snow(0.2, 0.7), j * 0.085, 0.5 + 0.12 * j) for j in range(4)], (inst(MARIMBA, [(j * 0.085, n, 0.2, 0.85) for j, n in enumerate([67, 71, 74, 79])], 0.75), 0, 1)), 0.15)
@sound('rally', 'rallyheal', -22)
def rallyheal(k): return fade(room(mix((inst(HARP, [(j * 0.05, n, 0.7, 0.85) for j, n in enumerate([60, 64, 67, 72, 76, 79])], 1.1), 0, 1), (inst(CELESTA, [(0.3, 84, 0.6, 0.8), (0.3, 88, 0.6, 0.6)], 1.1), 0, 0.6), (wood(520, 0.1, 0.014), 0, 0.4), (wood(560, 0.1, 0.014), 0.11, 0.4)), 0.16, 0.7), 0.35)
@sound('rally', 'rallyfuel', -22)
def rallyfuel(k): return fade(mix((slide(240, 1250, 0.4), 0, 0.5), (moving(white(0.42), [(0, 500), (0.42, 4200)], 'band', 2.0) * points(0.42, [(0, 0), (0.36, 1), (0.42, 0)]), 0, 0.7), (inst(GLOCK, [(0.36, 88, 0.3, 0.95), (0.42, 95, 0.4, 0.8)], 0.8), 0, 0.9)), 0.2)
@sound('rally', 'rallyboost', -19, 2)
def rallyboost(k):
    d = 1.0; e = points(d, [(0, 0), (0.03, 1), (0.4, 0.7), (d, 0)])
    return fade(mix((moving(white(d), [(0, 700), (0.18, 3000 + 300 * k), (d, 1100)], 'band', 0.8) * e, 0, 1.1), (sweep([(0, 200), (0.14, 60)], 0.28) * decay(0.28, 0.08), 0, 1), (_jingle([0, 0.07, 0.14, 0.21, 0.3, 0.42], 0.9, 0.95), 0, 0.55), (grains(d * 0.8, 70, lambda: glass(pick(2600, 5600), 0.1, 0.02) * 0.4, lambda u: 1 - u), 0, 0.2)), 0.25)
@sound('rally', 'rallyempty', -25)
def rallyempty(k): return fade(mix((moving(white(0.34), [(0, 1500), (0.34, 260)], 'band', 1.6) * points(0.34, [(0, 0), (0.02, 1), (0.2, 0.4), (0.34, 0)]), 0, 1), (sweep([(0, 300), (0.16, 130)], 0.2) * decay(0.2, 0.06, 0.005), 0, 0.8), (sweep([(0, 230), (0.14, 105)], 0.18) * decay(0.18, 0.05, 0.005), 0.17, 0.6)), 0.08)
@sound('rally', 'rallyback', -23)
def rallyback(k): return fade(room(mix((slide(260, 900, 0.25), 0, 0.35), (inst(GLOCK, [(0.12, 76, 0.3, 0.8), (0.2, 83, 0.5, 0.9)], 0.8), 0, 0.9), (_jingle([0.12, 0.24], 0.7), 0, 0.5)), 0.12, 0.5), 0.2)
@sound('rally', 'rallybuy', -20)
def rallybuy(k): return fade(room(mix((modal(0.3, [(980, 1, 0.05), (2350, 0.6, 0.035), (3900, 0.35, 0.02)], 7000), 0, 0.8), (modal(0.3, [(980, 1, 0.05), (2350, 0.6, 0.035)], 7000), 0.14, 0.7), (inst(CELESTA, [(0.27 + j * 0.06, n, 0.5, 0.9) for j, n in enumerate([72, 79, 84])], 1.2), 0, 1), (inst(GLOCK, [(0.39, 91, 0.6, 0.8)], 1.2), 0, 0.5)), 0.14, 0.6), 0.3)
@sound('rally', 'rallyother', -28, 2)
def rallyother(k): return fade(mix((modal(0.25, [(880 + 90 * k, 1, 0.04), (2150, 0.5, 0.03)], 6000), 0, 1), (wood(420, 0.1, 0.014), 0, 0.4)), 0.08)
@sound('rally', 'rallycard', -18)
def rallycard(k): return fade(band([(TRUMPET, tune([(67, 1), (72, 1), (76, 1), ((72, 79), 3)], 0.13)), (HORNS, tune([((60, 64), 3), ((60, 67), 3)], 0.13, v=0.7)), (GLOCK, tune([(0, 3), (91, 3)], 0.13)), (TIMPANI, [(0, 48, 0.3, 0.8), (0.39, 48, 0.6, 1)]), ('drums', [(j * 0.13, SLEIGH, 0.2, 0.7) for j in range(6)])], 1.7), 0.45)
