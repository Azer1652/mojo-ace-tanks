"""Makes the files in sounds/ and the list of what is where, js/soundlist.js.

    apt-get install fluidsynth fluid-soundfont-gm ffmpeg    (Ubuntu or Debian)
    pip install numpy scipy
    python3 art/sound/build.py            everything; takes about a minute
    python3 art/sound/build.py golf       only that file

Many sounds share one file. Players of MP3 disagree on how much silence comes first, so every
file begins with a click at exactly 0.1 s; js/samples.js listens for it to know where it is.
"""
import hashlib, json, os, pathlib, sys
os.environ.setdefault('OPENBLAS_NUM_THREADS', '1') # three makers at once is enough: more threads only get in each other's way
from concurrent.futures import ProcessPoolExecutor
from kit import *
import effects, notes

ROOT = pathlib.Path(__file__).resolve().parents[2]
CLICK, FIRST, GAP, BEFORE, AFTER = 0.1, 0.25, 0.07, 0.06, 0.12

def one(job):
    """→ (sheet, name, gain, sound, loop?)"""
    global rng
    kind, a, b = job; seed = sum(ord(c) * (i + 7) for i, c in enumerate(f'{kind}{a}{b}'))
    import kit; kit.rng = effects.rng = np.random.default_rng(seed) # the same file every time
    if kind == 'effect':
        sheet, name, level, n, loop, f = effects.ALL[a]; x = f(loop if loop else b)
        if not loop: x = trim(x)
        x = x / np.max(np.abs(x)) * 0.89; return sheet, name, db(level - loud(x)), x, bool(loop)
    x = notes.note(notes.ORCHESTRA[a][0], b, notes.ORCHESTRA[a][1]) if kind == 'note' else notes.hit(*notes.DRUMS[a])
    x = x / np.max(np.abs(x)) * 0.89; return 'orchestra', f'{a}{b}' if kind == 'note' else a, db(-20 - loud(x)), x, False

def write(sheet, sounds):
    t = np.arange(secs(0.002)) / SR; out = np.zeros(secs(FIRST)); out[secs(CLICK) - len(t) // 2:][:len(t)] = 0.9 * np.cos(2 * np.pi * 2500 * (t - 0.001)) * np.hanning(len(t)); table = {}; parts = [out]; at = len(out)
    for name, gain, x, loop in sounds:
        if loop: y = np.concatenate([x[-secs(BEFORE):], x, x[:secs(AFTER)]]); start = at + secs(BEFORE)
        else: y = x; start = at
        e = table.setdefault(name, [round(gain, 3)] if not loop else [round(gain, 3), 'loop']); e += [round(start / SR, 4), round(len(x) / SR, 4)]
        parts += [y, np.zeros(secs(GAP))]; at += len(y) + secs(GAP)
    x = np.concatenate(parts); p = ROOT / 'sounds' / f'{sheet}.mp3'; p.parent.mkdir(exist_ok=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-q:a', '5', '-compression_level', '0', str(p)], input=x.astype('<f4').tobytes(), check=True)
    back = np.frombuffer(subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', str(p), '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, '<f4')
    off = np.argmax(np.abs(back[:secs(0.24)])) - secs(CLICK); print(f'{sheet:10} {len(table):3} names {len(x) / SR:6.1f} s {p.stat().st_size / 1024:6.0f} KB, starts {off:+d} samples off, peak {np.max(np.abs(back)):.2f}'); return table

if __name__ == '__main__':
    only = sys.argv[1:]; jobs = [('effect', a, b) for a, e in enumerate(effects.ALL) for b in range(e[3]) if not only or e[0] in only]
    if not only or 'orchestra' in only: jobs += [('note', k, n) for k, (_, _, ns) in notes.ORCHESTRA.items() for n in ns] + [('hit', k, 0) for k in notes.DRUMS]
    lst = ROOT / 'js' / 'soundlist.js'; old = [json.loads(l.split(' = ', 1)[1].strip().rstrip(';')) for l in lst.read_text().split('\nexport const ')[1:]] if only and lst.exists() else [{}, {}]; made, done = old; sheets = {}
    with ProcessPoolExecutor(3) as pool:
        for sheet, *s in pool.map(one, jobs): sheets.setdefault(sheet, []).append(s)
    for k, s in sheets.items(): done[k] = write(k, s); made[k] = hashlib.sha1((ROOT / 'sounds' / f'{k}.mp3').read_bytes()).hexdigest()[:8]
    lst.write_text('// Made by art/sound/build.py. MADE: a mark that changes with the file, so that no phone plays an old one from\n// this list. SHEETS: per file: name: [how loud, ("loop",) start, seconds, and again for every other version].\nexport const MADE = ' + json.dumps(made) + ';\nexport const SHEETS = {\n' + ',\n'.join(f'  "{k}": {{\n' + ',\n'.join(f'    "{n}": {json.dumps(v)}' for n, v in t.items()) + '\n  }' for k, t in done.items()) + '\n};\n')
