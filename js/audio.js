// Everything that makes a sound, and the one place that decides how loud it is.
// The real sounds are files, see js/samples.js. Until they are there, or if they never
// come, the simple ones in here take over, made on the spot. Music is in js/music.js.
import { load, keep, play, hold, loaded, failed } from './samples.js';
import { compose, SETS } from './music.js';

let ctx = null, out = null, noise = null, musicOut = null, musicDuck = null, hall = null, musicTimer = 0, nextAt = 0, step = 0;
export const sound = { on: true, music: false, quiet: false };

/** From here on, sound comes out softly limited: ten explosions at once must not crackle. Also used by the tests, to measure. */
export function mixer(ctx) {
  const comp = ctx.createDynamicsCompressor(), end = ctx.createGain(), out = ctx.createGain(), musicOut = ctx.createGain(), musicDuck = ctx.createGain();
  comp.threshold.value = -12; comp.knee.value = 8; comp.ratio.value = 14; comp.attack.value = 0.002; comp.release.value = 0.16;
  end.gain.value = 0.85; // browsers make up for the limiter by turning everything up; this takes most of that back
  out.connect(comp); musicOut.connect(musicDuck); musicDuck.connect(comp); comp.connect(end); end.connect(ctx.destination);
  return { out, musicOut, musicDuck };
}
/** Browsers only allow audio after a tap, so call this from one. */
export function unlock() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC(); ({ out, musicOut, musicDuck } = mixer(ctx)); musicOut.gain.value = 0;
      noise = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); // older iPhones only wake up for a sound
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') Promise.resolve(ctx.suspend()).catch(() => {}); else wake(); });
      if (sound.music) setMusic(true);
    }
    wake(); fetchAll();
  } catch (e) { console.warn('no sound', e); }
}
/** Sound off is off at once, also for what is still ringing. */
export function setSound(on) { sound.on = on; if (ctx) { out.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.03); fetchAll(); } }
/** A phone call or another app can stop the sound. This starts it again, if the phone lets us. */
function wake() { if (ctx.state !== 'running' && document.visibilityState !== 'hidden') { const p = ctx.resume(); if (p) p.catch(() => {}); } }

// ---------- which files ----------
const FILES = { tanks: 'tanks', race: 'race', kart: 'race', rally: 'race', golf: 'golf', box: 'box', yule: 'yule', curl: 'curl', ice: 'ice', drop: 'drop', sled: 'sled', bomb: 'bomb', stack: 'stack', snow: 'snow' };
let game = null, also = null;
/** Which game is up: fetches its sounds and lets go of those of the others. */
export function pack(kind) { if (FILES[kind] === game) return; game = FILES[kind] || null; also = null; keep(files()); fetchAll(); }
/** One more file, for a way to play that has sounds of its own. */
export function packToo(file) { if (file === also) return; also = file; keep(files()); fetchAll(); }
const files = () => ['common', ...(game ? [game] : []), ...(also ? [also] : []), ...(sound.music ? ['orchestra'] : [])];
function fetchAll() { if (ctx && (sound.on || sound.music)) for (const f of files()) load(ctx, f); }

/** Games with sounds of their own build them from these. Always ask ready() first. */
export const ready = () => ctx && ctx.state === 'running' && sound.on && !sound.quiet;
/** Plays a ready-made sound: false if it is not there, and then something simple has to do. */
export const sample = (name, o) => play(ctx, out, name, o);
/** A ready-made sound that goes on for as long as this is called every frame. */
export const drone = (name, vol, rate) => !!ready() && hold(ctx, out, name, vol, rate);
/** The sounds of this game are still on their way. */
export const coming = () => !!game && !loaded(game) && !failed(game);
/** The music steps back for a moment. */
export function duck(secs = 0.6, to = 0.35) {
  if (!ctx || !sound.music) return; const g = musicDuck.gain, t = ctx.currentTime, until = Math.max(duck.until || 0, t + secs); duck.until = until;
  g.cancelScheduledValues(t); g.setTargetAtTime(to, t, 0.04); g.setTargetAtTime(1, until, 0.35); return true;
}

export function tone(freq, to, dur, vol, type = 'sine', delay = 0, dest = out) {
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
}
export function hiss(dur, vol, from, to, delay = 0) {
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = 'lowpass'; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.4); s.stop(t + dur + 0.02);
}
/** For sounds that go on and on, such as an engine: { ctx, out, noise }, or null. */
export const speaker = () => (ready() ? { ctx, out, noise } : null);
let lastBoom = 0;
// ---------- the simple sounds ----------
const simple = {
  fire: () => ready() && (tone(190, 55, 0.22, 0.5, 'triangle'), hiss(0.16, 0.35, 2600, 300)),
  boom: (r = 4) => {
    if (!ready()) return;
    const crowd = ctx.currentTime - lastBoom < 0.08 ? 0.45 : 1; lastBoom = ctx.currentTime;
    const v = Math.min(1, 0.35 + r * 0.09) * crowd;
    tone(130 - r * 6, 28, 0.35 + r * 0.06, v, 'sine'); hiss(0.35 + r * 0.09, v * 0.75, 1800, 90);
  },
  glass: () => ready() && [2093, 3136, 4699].forEach((f, k) => tone(f, f * 0.995, 0.9 - k * 0.2, 0.13, 'sine', k * 0.012)),
  crate: () => ready() && [523, 659, 784, 1047].forEach((f, k) => tone(f, f, 0.22, 0.2, 'triangle', k * 0.07)),
  pop: () => ready() && (tone(320, 120, 0.07, 0.28, 'square'), hiss(0.05, 0.2, 3000, 700)),
  // The first notes of the carol. Then the bang.
  hush: () => ready() && [[784, 0, 0.75], [880, 0.62, 0.3], [784, 0.86, 0.5], [659, 1.3, 1.4]].forEach(([f, d, l]) => { tone(f, f, l, 0.2, 'sine', d); tone(f * 4, f * 4, 0.2, 0.04, 'sine', d); }),
  gallop: () => ready() && Array.from({ length: 27 }, (_, k) => k).forEach((k) => tone(k % 3 === 2 ? 150 : 110, 45, 0.09, 0.4, 'triangle', Math.floor(k / 3) * 0.3 + (k % 3) * 0.085)),
  overkill: () => ready() && [[392, 0], [392, 0.12], [392, 0.24], [523, 0.36]].forEach(([f, d], k) => { tone(f, f, k === 3 ? 0.7 : 0.1, 0.2, 'sawtooth', d); tone(f * 1.5, f * 1.5, k === 3 ? 0.7 : 0.1, 0.12, 'square', d); }),
  creak: () => ready() && [0, 0.2, 0.4, 0.6].forEach((d, k) => tone(150 + k * 40, 210 + k * 50, 0.16, 0.12, 'sawtooth', d)),
  snap: () => ready() && (hiss(0.05, 1, 9000, 3000), hiss(0.5, 0.35, 4000, 300, 0.03), [1047, 1319, 1568, 2093].forEach((f, k) => tone(f, f, 0.3, 0.12, 'triangle', 0.1 + k * 0.06))),
  rimshot: () => ready() && (tone(180, 120, 0.12, 0.5, 'triangle'), tone(130, 85, 0.14, 0.5, 'triangle', 0.16), hiss(0.08, 0.5, 6000, 2000, 0.36), hiss(0.9, 0.35, 11000, 5000, 0.36)),
  /** Squeaky nonsense in time with the words. voice 0..1 sets the pitch. */
  talk: (text, voice = 0.5) => {
    if (!ready()) return;
    const base = 380 * 2 ** (voice * 1.2), ask = text.endsWith('?'), loud = text.endsWith('!') ? 0.13 : 0.09;
    let t = 0, k = 0;
    for (const ch of text.toLowerCase()) {
      if (t > 1.8) break;
      if (!/[a-z]/.test(ch)) { t += ch === ' ' ? 0.035 : 0.07; continue; }
      if (k++ % 2) continue;
      const f = base * ('aeiou'.includes(ch) ? 1.2 : 0.92) * (1 + (((ch.charCodeAt(0) * 7) % 9) - 4) * 0.04) * (ask ? 1 + t * 0.22 : 1.08 - t * 0.08);
      tone(f, f * 1.14, 0.075, loud, 'square', t); tone(f * 2.5, f * 2.2, 0.06, loud * 0.5, 'sine', t); t += 0.072;
    }
  },
  ghost: () => ready() && (tone(330, 700, 0.5, 0.16, 'sine'), tone(700, 280, 0.8, 0.16, 'sine', 0.48), tone(334, 708, 0.5, 0.08, 'triangle'), tone(708, 284, 0.8, 0.08, 'triangle', 0.48)),
  splat: () => ready() && (hiss(0.14, 0.7, 3200, 500), tone(240, 90, 0.12, 0.3, 'triangle')),
  gust: () => ready() && (hiss(1.4, 0.5, 400, 2600), hiss(0.8, 0.35, 2600, 300, 1.0)),
  shield: () => ready() && [330, 494, 740].forEach((f, k) => tone(f, f * 1.01, 0.5, 0.16, 'triangle', k * 0.06)),
  soak: () => ready() && (tone(980, 640, 0.18, 0.2, 'triangle'), tone(1470, 1200, 0.12, 0.1)),
  freeze: () => ready() && [1760, 2217, 2637, 3520].forEach((f, k) => tone(f, f * 1.02, 0.4, 0.09, 'sine', k * 0.05)),
  zap: () => ready() && (tone(1500, 90, 0.22, 0.22, 'sawtooth'), hiss(0.16, 0.35, 8000, 1200)),
  swap: () => ready() && (tone(300, 1200, 0.25, 0.2), tone(1200, 300, 0.25, 0.2, 'sine', 0.2)),
  leap: () => ready() && tone(260, 620, 0.2, 0.22, 'triangle'),
  lay: () => ready() && tone(620, 380, 0.09, 0.16, 'square'),
  sneeze: () => ready() && (hiss(0.18, 0.12, 700, 3000), hiss(0.5, 0.8, 5200, 500, 0.12)),
  bell: () => ready() && [220, 440, 528, 660, 1108].forEach((f, k) => tone(f, f * 0.998, 2.4 - k * 0.35, 0.26 - k * 0.04)),
  heal: () => ready() && [392, 494, 587].forEach((f, k) => tone(f, f, 0.35, 0.18, 'sine', k * 0.1)),
  hop: () => ready() && tone(220, 1400, 0.35, 0.22, 'sine'),
  vortex: () => ready() && (tone(90, 340, 1.3, 0.25, 'sawtooth'), hiss(1.3, 0.3, 300, 3000)),
  dig: () => ready() && hiss(0.09, 0.25, 500, 150),
  crack: () => ready() && (hiss(1.6, 0.8, 900, 60), tone(70, 26, 1.5, 0.6), [0, 0.12, 0.3, 0.55].forEach((d) => hiss(0.07, 0.6, 7000, 1500, d))),
  splash: () => ready() && (hiss(0.6, 0.5, 5000, 400), tone(300, 90, 0.3, 0.2)),
  ko: () => ready() && [784, 622, 523, 392].forEach((f, k) => tone(f, f * 0.97, 0.25, 0.22, 'square', 0.1 + k * 0.12)),
  tap: () => ready() && tone(700, 900, 0.05, 0.12, 'triangle'),
  lock: () => ready() && [659, 988].forEach((f, k) => tone(f, f, 0.12, 0.2, 'triangle', k * 0.07)),
  tick: () => ready() && tone(1200, 1200, 0.05, 0.12, 'square'),
  turn: () => ready() && [784, 988, 1175].forEach((f, k) => tone(f, f, 0.18, 0.16, 'triangle', k * 0.08)),
  drum: (secs) => { if (ready()) for (let t = 0; t < secs; t += 0.055) hiss(0.07, 0.07 + 0.2 * (t / secs), 5200, 1600, t); },
  slow: () => ready() && (tone(420, 60, 1.3, 0.3, 'sawtooth'), hiss(1.5, 0.35, 2600, 120)),
  tada: () => ready() && [[523, 0, 0.12], [659, 0, 0.12], [523, 0.16, 0.8], [659, 0.16, 0.8], [784, 0.16, 0.8], [1047, 0.16, 0.8]].forEach(([f, d, l]) => tone(f, f, l, 0.15, 'sawtooth', d)),
  fanfare: () => ready() && [[523, 0, 0.14], [523, 0.15, 0.14], [523, 0.3, 0.14], [523, 0.45, 0.4], [415, 0.9, 0.35], [466, 1.3, 0.35], [523, 1.7, 0.2], [466, 1.95, 0.16], [523, 2.12, 1.2]].forEach(([f, d, l]) => { tone(f, f, l, 0.16, 'sawtooth', d); tone(f * 1.25, f * 1.25, l, 0.1, 'sawtooth', d); tone(f * 1.5, f * 1.5, l, 0.1, 'square', d); }),
  firework: () => ready() && (tone(500, 1500, 0.25, 0.05, 'sine'), hiss(0.5, 0.22, 2500, 200, 0.22), [0.4, 0.48, 0.55, 0.65].forEach((d) => hiss(0.03, 0.14, 9000, 4000, d))),
  win: () => ready() && [523, 659, 784, 1047, 784, 1047].forEach((f, k) => tone(f, f, 0.3, 0.22, 'triangle', k * 0.13)),
};

// ---------- the real sounds ----------
// What else you hear when it lands, and when it leaves the barrel.
const LANDS = {}; for (const [name, list] of Object.entries({
  snow: 'snowball flake boulder shovel mound frost', smash: 'bauble ornament icicle drill', candy: 'canes lolly cracker buckshot', knock: 'log gatling chestnut chestnuts coal lump wall lord chimney reindeer train',
  splat: 'sprout pudding berry egg cocoa cake clementine clementines', ring: 'rings', flame: 'brandy', paper: 'present santa', chirp: 'robin doves', honk: 'geese',
})) for (const w of list.split(' ')) LANDS[w] = name;
const LEAVES = { train: 'toot', robin: 'chirp', doves: 'chirp', geese: 'honk', rocket: 'launch', santa: 'whoosh' };
const FEW = { most: 3, gap: 0.05, crowd: 0.3 }, S = sample;
const real = {
  fire: (id, W = {}) => { const big = W.tier >= 3, w = LEAVES[id], ok = id === 'buckshot' || W.rate ? S('shot', { wiggle: 0.05 }) : S(big ? 'firebig' : 'fire', { wiggle: 0.05, ...FEW }); if (ok && w) S(w, { delay: w === 'launch' ? 0 : 0.12 }); return ok; },
  // How big it sounds goes with how big it is. Many at once each get softer, and the smallest only knock.
  boom: (r = 4, w) => {
    const size = r >= 6.5 ? 3 : r >= 3.9 ? 2 : 1; if (r >= 5) duck(0.4 + r * 0.06, 0.3);
    const ok = S('boom' + size, { group: 'boom', most: 5, gap: 0.045, crowd: 0.55, vol: size === 1 ? Math.min(1, 0.35 + r * 0.19) : 0.75 + (r - (size === 2 ? 3.9 : 6.5)) * 0.06, rate: size === 3 ? 1 : 1.12 - r * 0.02, wiggle: 0.05 });
    if (ok && LANDS[w]) S(LANDS[w], { group: 'lands', most: 4, gap: 0.05, crowd: 0.4, wiggle: 0.08, delay: 0.01 }); return ok;
  },
  glass: () => S('glass', { ...FEW, wiggle: 0.03 }), pop: () => S('shot', { most: 5, gap: 0.05, vol: 0.8, wiggle: 0.08 }),
  hush: () => S('hush') && (duck(4, 0.08), true), overkill: () => S('overkill') && (duck(1.8), true),
  talk: (text, voice = 0.5) => {
    if (!loaded('tanks')) return false;
    const base = 0.8 * 2 ** (voice * 0.95), ask = text.endsWith('?'), vol = text.endsWith('!') ? 1.25 : 0.9; let t = 0, k = 0;
    for (const ch of text.toLowerCase()) {
      if (t > 2) break; if (!/[a-z]/.test(ch)) { t += ch === ' ' ? 0.04 : 0.09; continue; } if (k++ % 2) continue;
      const c = ch.charCodeAt(0); S('say', { group: 'talk' + voice, most: 40, gap: 0, delay: t, vol, cut: c % 8, rate: base * (1 + (((c * 7) % 9) - 4) * 0.03) * (ask ? 1 + t * 0.2 : 1.07 - t * 0.07) }); t += 0.098;
    }
    return true;
  },
  soak: () => S('soak', FEW), zap: () => S('zap', FEW), dig: () => S('dig', { most: 2, gap: 0.07, wiggle: 0.1 }), flare: () => S('flare', { most: 2, gap: 0.12, wiggle: 0.12 }), thud: () => S('snow', FEW), split: () => S('split', FEW), mound: () => S('mound', FEW), lay: () => S('lay', { wiggle: 0.12 }), leap: () => S('leap', { ...FEW, wiggle: 0.08 }), splat: () => S('splat', FEW),
  bell: () => S('bell', { most: 2 }) && (duck(2.4), true), crack: () => S('crack', { most: 1 }) && (duck(2), true), gallop: () => S('gallop', { most: 1 }), gust: () => S('gust', { most: 1 }), sneeze: () => S('sneeze', { most: 2 }), ghost: () => S('ghost', { most: 2 }),
  tap: () => S('tap', { most: 2 }), tick: () => S('tick', { most: 2 }), ko: () => S('ko', { most: 2, gap: 0.2 }) && (duck(1), true), firework: () => S('firework', { most: 4, gap: 0.08, crowd: 0.2, wiggle: 0.08 }),
  // However long the wait is, the roll ends when it ends.
  drum: (secs) => S('drumroll', { most: 1, from: Math.max(0, 3 - secs), delay: Math.max(0, secs - 3) }) && (duck(secs, 0.15), true),
  tada: () => S('tada', { most: 1 }) && (duck(2, 0.2), true), slow: () => S('slow', { most: 1 }) && (duck(1.8, 0.15), true), win: () => S('win', { most: 1 }) && (duck(3.4, 0), true),
  fanfare: () => S('fanfare', { most: 1 }) && (S('applause', { delay: 3.4 }), duck(6.6, 0), true),
};
/** All sounds by name. Safe to call at any time: without sound, nothing happens. */
export const sfx = {};
for (const n of new Set([...Object.keys(simple), ...Object.keys(real), 'join', 'bloop', 'paper'])) sfx[n] = (...a) => { if (!ready()) return; if (!(real[n] ? real[n](...a) : S(n)) && simple[n]) simple[n](...a); };
/** The sounds of buttons and menus. They also work while the demo behind the menus is silent. */
export const ui = {};
for (const n of ['tap', 'lock', 'join', 'bloop', 'paper', 'tada']) ui[n] = () => { if (!ctx || ctx.state !== 'running' || !sound.on) return; const q = sound.quiet; sound.quiet = false; try { sfx[n](); } finally { sound.quiet = q; } };

export const buzz = (p) => { try { if (sound.on && !sound.quiet && navigator.vibrate) navigator.vibrate(p); } catch { /* unsupported */ } };

// Music box: traditional carols (public domain), as [midi note, beats].
const TUNES = [
  // Jingle Bells, chorus
  [[76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2], [76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4], [77, 1], [77, 1], [77, 1.5], [77, 0.5], [77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5], [76, 1], [74, 1], [74, 1], [76, 1], [74, 2], [79, 2],
    [76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2], [76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4], [77, 1], [77, 1], [77, 1.5], [77, 0.5], [77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5], [79, 1], [79, 1], [77, 1], [74, 1], [72, 4], [0, 2]],
  // Deck the Halls
  [[79, 1.5], [77, 0.5], [76, 1], [74, 1], [72, 1], [74, 1], [76, 1], [72, 1], [74, 0.5], [76, 0.5], [77, 0.5], [74, 0.5], [76, 1.5], [74, 0.5], [72, 1], [71, 1], [72, 2],
    [79, 1.5], [77, 0.5], [76, 1], [74, 1], [72, 1], [74, 1], [76, 1], [72, 1], [74, 0.5], [76, 0.5], [77, 0.5], [74, 0.5], [76, 1.5], [74, 0.5], [72, 1], [71, 1], [72, 2], [0, 2]],
];
let tune = 0, piece = null, hurry = 1, mood = 'home';
// How loud the music is: it has the menus to itself, but in a game it stays in the background.
export const LOUD = { home: 0.8, game: 0.5 };
/** What is going on: 'home', a kind of game, or null for silence, such as during a ceremony. */
export function setMood(m) { if (m === mood) return; mood = m; hurry = 1; if (sound.music) { piece = null; tune = 0; fadeMusic(); } }
/** The last lap: everything a little faster. */
export function setHurry(k = 1.12) { hurry = k; }
/** What was planned already goes silent, and the next piece starts with a clean slate. */
function fadeMusic() {
  if (!ctx) return; const t = ctx.currentTime, old = musicOut; old.gain.cancelScheduledValues(t); old.gain.setTargetAtTime(0, t, 0.12); setTimeout(() => old.disconnect(), 1500);
  musicOut = ctx.createGain(); musicOut.gain.value = sound.music && mood ? LOUD[mood] || LOUD.game : 0; musicOut.connect(musicDuck); hall = null; nextAt = t + 0.35;
}
export function setMusic(on) {
  sound.music = on; clearInterval(musicTimer); musicTimer = 0; keep(files());
  if (!ctx) return;
  fadeMusic(); piece = null; tune = step = 0; if (!on) return;
  fetchAll(); musicTimer = setInterval(playOn, 150);
}
function playOn() {
  const now = ctx.currentTime;
  if (!sound.on || !mood || ctx.state !== 'running') { if (piece || step) { fadeMusic(); piece = null; step = 0; } nextAt = now + 0.2; return; }
  if (!loaded('orchestra')) { fetchAll(); if (failed('orchestra')) musicBox(now); else nextAt = now + 0.2; return; }
  if (nextAt < now) nextAt = now + 0.1; // the phone was busy: go on from here instead of catching up
  if (!hall) hall = compose.stage(ctx, musicOut);
  while (nextAt < now + 0.7) {
    if (!piece) { const set = SETS[mood] || SETS.home; piece = { ...compose(set[tune % set.length]), at: 0 }; tune++; }
    // One beat at a time, so that the speed can change on the way.
    const beat = piece.beat / hurry; for (const n of piece.beats[piece.at] || []) compose.note(ctx, hall, n, nextAt + n.at * beat, beat);
    nextAt += beat; if (++piece.at >= piece.beats.length) piece = null;
  }
}
/** Without the orchestra: just the tune, as it was. */
function musicBox(now) {
  while (nextAt < now + 0.4) {
    const [n, b] = TUNES[tune % TUNES.length][step], d = b * 0.36;
    if (n) { const f = 440 * 2 ** ((n - 69) / 12), at = Math.max(0, nextAt - ctx.currentTime); tone(f, f, 0.7 + d * 0.5, 0.12, 'sine', at, musicOut); tone(f * 4, f * 4, 0.25, 0.024, 'sine', at, musicOut); tone(f / 2, f / 2, 0.6, 0.045, 'triangle', at, musicOut); }
    nextAt += d; if (++step >= TUNES[tune % TUNES.length].length) { step = 0; tune++; }
  }
}
