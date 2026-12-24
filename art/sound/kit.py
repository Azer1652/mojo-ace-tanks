"""Tools to make sounds with: noise, filters, things that ring, rooms, and real instruments.

The instruments come from FluidR3 (by Frank Wen and others, MIT licence), played by fluidsynth.
"""
import os, struct, subprocess, tempfile, functools
import warnings
import numpy as np
from scipy import signal
from scipy.io import wavfile

warnings.filterwarnings('ignore', message='Chunk')
SR = 44100
FONT = os.environ.get('SOUNDFONT', '/usr/share/sounds/sf2/FluidR3_GM.sf2')
rng = np.random.default_rng(1224)


def secs(t): return int(round(t * SR))
def T(d): return np.arange(secs(d)) / SR
def db(x): return 10 ** (x / 20)


def mix(*layers):
    """Each layer: (sound, start in seconds, how loud its peak must be)."""
    out = np.zeros(max(len(a) + secs(at) for a, at, _ in layers))
    for a, at, g in layers: out[secs(at):secs(at) + len(a)] += a * g / (np.max(np.abs(a)) + 1e-9)
    return out
def trim(x, below=-52, out=0.03):
    """Cuts off what nobody hears at the end."""
    e = np.sqrt(np.convolve(x ** 2, np.ones(441) / 441, 'same')); on = np.nonzero(e > e.max() * db(below))[0]
    return fade(x[:min(len(x), on[-1] + secs(out))], out)


# ---------- envelopes ----------
def decay(d, tau, attack=0.001):
    t = T(d); e = np.exp(-t / tau); n = max(2, secs(attack)); e[:n] *= np.sin(np.linspace(0, np.pi / 2, n)) ** 2
    return e
def points(d, pts):
    """Straight lines between (time, level)."""
    return np.interp(T(d), [p[0] for p in pts], [p[1] for p in pts])
def fade(x, out=0.02, into=0.0):
    x = x.copy(); n = min(len(x), secs(out)); x[len(x) - n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 2
    if into: n = min(len(x), secs(into)); x[:n] *= np.sin(np.linspace(0, np.pi / 2, n)) ** 2
    return x


# ---------- raw material ----------
def white(d): return rng.standard_normal(secs(d))
def coloured(d, slope):
    """slope -1: pink. -2: brown. 0: white."""
    n = secs(d); f = np.fft.rfftfreq(n, 1 / SR); f[0] = f[1]; s = np.fft.rfft(rng.standard_normal(n)) * (f / 1000) ** (slope / 2)
    s[f < 25] = 0; x = np.fft.irfft(s, n); return x / (np.std(x) + 1e-9)
def sweep(f, d, shape='sine'):
    """A tone whose pitch follows f: a number, or a list of (time, hertz) joined smoothly."""
    t = T(d); hz = np.full(len(t), float(f)) if np.isscalar(f) else np.exp(np.interp(t, [p[0] for p in f], [np.log(p[1]) for p in f]))
    ph = 2 * np.pi * np.cumsum(hz) / SR
    if shape == 'sine': return np.sin(ph)
    out = np.zeros(len(t)); top = np.max(hz)
    for k in range(1, 40): # without the harmonics that would fold back
        if k * top > 15000: break
        if shape == 'saw': out += np.sin(k * ph) / k
        elif shape == 'square' and k % 2: out += np.sin(k * ph) / k
        elif shape == 'tri' and k % 2: out += np.cos(k * ph) / k ** 2
    return out * (0.6 if shape != 'tri' else 0.8)


# ---------- filters ----------
def lp(x, f, order=2): return signal.sosfilt(signal.butter(order, min(f, SR * 0.49), 'low', fs=SR, output='sos'), x)
def hp(x, f, order=2): return signal.sosfilt(signal.butter(order, f, 'high', fs=SR, output='sos'), x)
def bp(x, a, b, order=2): return signal.sosfilt(signal.butter(order, [a, min(b, SR * 0.49)], 'band', fs=SR, output='sos'), x)
def ring(x, f, q):
    b, a = signal.iirpeak(f, q, fs=SR); return signal.lfilter(b, a, x)
def moving(x, freqs, kind='low', q=0.8):
    """A filter that moves. freqs: a list of (time, hertz)."""
    n, hop = len(x), 64; f = np.exp(np.interp(np.arange(0, n, hop) / SR, [p[0] for p in freqs], [np.log(p[1]) for p in freqs])); out = np.zeros(n); z = np.zeros(2)
    for i, fc in enumerate(f):
        w = 2 * np.pi * min(fc, SR * 0.45) / SR; al = np.sin(w) / (2 * q); c = np.cos(w); a0 = 1 + al
        b = {'low': [(1 - c) / 2, 1 - c, (1 - c) / 2], 'high': [(1 + c) / 2, -1 - c, (1 + c) / 2], 'band': [al, 0, -al]}[kind]
        s = slice(i * hop, (i + 1) * hop); out[s], z = signal.lfilter(np.array(b) / a0, [1, -2 * c / a0, (1 - al) / a0], x[s], zi=z)
    return out
def drive(x, amount=2.0): return np.tanh(x * amount) / np.tanh(amount)


# ---------- things that ring ----------
def modal(d, modes, hard=6000, beat=0.0):
    """Something struck. modes: (hertz, level, time to fade). hard: how hard the hammer is."""
    t = T(d); out = np.zeros(len(t))
    for f, a, tau in modes:
        if f > 17000: continue
        soft = 1 / (1 + (f / hard) ** 2); ph = rng.uniform(0, 0.6)
        out += a * soft * np.exp(-t / tau) * np.sin(2 * np.pi * f * t + ph)
        if beat: out += 0.6 * a * soft * np.exp(-t / tau) * np.sin(2 * np.pi * f * (1 + beat * rng.uniform(0.5, 1)) * t + ph)
    n = secs(0.0006); out[:n] *= np.linspace(0, 1, n); return out
def glass(f, d=1.0, tau=0.4): return modal(d, [(f, 1, tau), (f * 2.32, 0.7, tau * 0.7), (f * 4.25, 0.45, tau * 0.45), (f * 6.63, 0.3, tau * 0.3), (f * 9.38, 0.18, tau * 0.2)], 9000, 0.004)
def bar(f, d=0.8, tau=0.3, hard=5000): return modal(d, [(f, 1, tau), (f * 3.93, 0.32, tau * 0.4), (f * 9.1, 0.12, tau * 0.16)], hard)
def wood(f, d=0.25, tau=0.03, hard=3500): return modal(d, [(f, 1, tau), (f * 1.62, 0.6, tau * 0.8), (f * 2.41, 0.5, tau * 0.6), (f * 3.7, 0.3, tau * 0.4)], hard) + 0.25 * lp(white(d), 3000) * decay(d, 0.004)
def tin(f, d=0.5, tau=0.12): return modal(d, [(f * r, a, tau * k) for r, a, k in [(1, 1, 1), (1.51, 0.8, 0.8), (2.14, 0.7, 0.9), (2.83, 0.6, 0.6), (3.97, 0.5, 0.5), (5.2, 0.35, 0.4), (6.9, 0.2, 0.3)]], 5000, 0.006)
def grains(d, rate, make, shape=lambda u: 1.0):
    """Many small sounds at random moments: rate per second, times shape(0..1)."""
    out = np.zeros(secs(d + 0.4)); t = 0
    while True:
        t += rng.exponential(1 / rate)
        if t >= d: break
        g = shape(t / d)
        if g > 0.01: a = make() * g * rng.uniform(0.35, 1); i = secs(t); a = a[:len(out) - i]; out[i:i + len(a)] += a
    return out


# ---------- rooms ----------
@functools.lru_cache(None)
def _room(size, dark, seed):
    r = np.random.default_rng(seed); d = size * 1.3; n = secs(d); t = np.arange(n) / SR; x = r.standard_normal(n) * np.exp(-t * 6.9 / size)
    lo = lp(x, dark); hi = x - lo; x = lo + hi * np.exp(-t * 14 / size); x[:secs(0.006)] = 0
    for k in range(9): x[secs(r.uniform(0.004, 0.045))] += r.choice([-1, 1]) * 9 * (0.8 ** k)
    x = hp(x, 160); return x / np.sqrt(np.sum(x ** 2))
def room(x, wet=0.2, size=0.8, dark=3500, seed=3, tail=True):
    ir = _room(size, dark, seed); y = signal.fftconvolve(x, ir); out = y * wet; out[:len(x)] += x
    return out if tail else out[:len(x)]


# ---------- real instruments ----------
def _var(n):
    b = [n & 127]; n >>= 7
    while n: b.insert(0, 128 | (n & 127)); n >>= 7
    return bytes(b)
def play(parts, d, gain=0.7, wet=False):
    """parts: [(instrument 0..127 or 'drums', [(start, note, length, loudness 0..1)])]. Returns left and right."""
    tracks = []
    for k, (prog, notes) in enumerate(parts):
        ch = 9 if prog == 'drums' else (k if k < 9 else k + 1); ev = []
        for at, n, l, v in notes: ev += [(at, 1, bytes([0x90 | ch, n, max(1, min(127, int(v * 127)))])), (at + l, 0, bytes([0x80 | ch, n, 0]))]
        ev.sort(key=lambda e: (e[0], e[1])); data = b'' if prog == 'drums' else b'\0' + bytes([0xC0 | ch, prog]); last = 0
        data += b'\0' + bytes([0xB0 | ch, 91, 40 if wet else 0]) + b'\0' + bytes([0xB0 | ch, 93, 0])
        for at, _, msg in ev: tick = int(round(at * 960)); data += _var(tick - last) + msg; last = tick
        data += b'\0\xff\x2f\0'; tracks.append(b'MTrk' + struct.pack('>I', len(data)) + data)
    tempo = b'\0\xff\x51\x03' + (1000000).to_bytes(3, 'big') + b'\0\xff\x2f\0'
    midi = b'MThd' + struct.pack('>IHHH', 6, 1, len(tracks) + 1, 960) + b'MTrk' + struct.pack('>I', len(tempo)) + tempo + b''.join(tracks)
    with tempfile.TemporaryDirectory() as tmp:
        open(tmp + '/a.mid', 'wb').write(midi)
        subprocess.run(['fluidsynth', '-ni', '-q', '-g', str(gain), '-r', str(SR), '-o', f'synth.reverb.active={int(wet)}', '-o', 'synth.chorus.active=0', '-O', 'float', '-T', 'wav', '-F', tmp + '/a.wav', FONT, tmp + '/a.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        _, x = wavfile.read(tmp + '/a.wav')
    x = x.astype(float).T; n = secs(d); return np.pad(x, ((0, 0), (0, max(0, n - x.shape[1]))))[:, :n]
def inst(prog, notes, d, gain=0.7, wet=False): return fade(play([(prog, notes)], d, gain, wet).mean(0), min(0.2, d / 3)) # what still rings must not stop dead
def band(parts, d, gain=0.7): return play(parts, d, gain, True).mean(0)


# ---------- measuring ----------
def loud(x):
    """How loud the loudest 0.4 seconds are, the way ears hear it (LUFS, as in EBU R128)."""
    y = np.concatenate([x, np.zeros(max(0, secs(0.4) - len(x)))])
    y = signal.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585], y)
    y = signal.lfilter([1, -2, 1], [1, -1.99004745483398, 0.99007225036621], y)
    p = np.convolve(y ** 2, np.ones(secs(0.4)) / secs(0.4), 'valid'); return -0.691 + 10 * np.log10(p.max() + 1e-12)
def peak(x): return 20 * np.log10(np.max(np.abs(x)) + 1e-9)
