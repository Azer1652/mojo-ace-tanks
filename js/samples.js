// Ready-made sounds: fetches the files in sounds/, cuts them up and plays them.
// Nothing in here waits or throws. What is not there, or not yet, answers false,
// and js/audio.js then makes a simple sound of its own.
import { SHEETS, MADE } from './soundlist.js';

const CLICK = 0.1; // every file starts with a click, here
const MOST = 26; // sounds at once; more is mud, and work for a slow phone
const got = new Map(); // file → { buf, off } once it is there, before that { busy } or { no, at }: how often it failed, and when
const at = {}; for (const [file, list] of Object.entries(SHEETS)) for (const [name, v] of Object.entries(list)) { const loop = v[1] === 'loop', t = v.slice(loop ? 2 : 1); at[name] = { file, gain: v[0], loop, cuts: Array.from({ length: t.length / 2 }, (_, k) => [t[k * 2], t[k * 2 + 1]]), last: -1 }; }

// Old iPhones answer through the two functions, newer ones through the promise as well.
const decode = (ctx, data) => new Promise((ok, no) => { const p = ctx.decodeAudioData(data, ok, no); if (p && p.then) p.then(ok, no); });
/** Browsers disagree on how much silence an MP3 starts with. The click tells. */
function listen(buf) {
  const d = buf.getChannelData(0), n = Math.min(d.length, Math.round(buf.sampleRate * 0.24)); let top = 0, where = 0;
  for (let i = 0; i < n; i++) { const v = Math.abs(d[i]); if (v > top) { top = v; where = i; } }
  return top > 0.3 ? where / buf.sampleRate - CLICK : 0;
}
/** Fetches a file, if it is not there already. After a failure it can be asked for again. */
export function load(ctx, file) {
  const was = got.get(file); if (was && (was.buf || was.busy || was.no > 4 || Date.now() - was.at < 12000)) return;
  const e = { busy: true, no: was ? was.no : 0, at: 0 }; got.set(file, e);
  fetch(new URL(`../sounds/${file}.mp3?v=${MADE[file]}`, import.meta.url)).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((d) => decode(ctx, d))
    .then((buf) => { e.off = listen(buf); e.buf = buf; e.busy = false; }).catch(() => { e.busy = false; e.no++; e.at = Date.now(); });
}
/** Lets go of the files of games that nobody is playing: decoded, they are large. */
export const keep = (files) => { for (const f of [...got.keys()]) if (!files.includes(f)) got.delete(f); };
export const loaded = (file) => !!(got.get(file) && got.get(file).buf);
export const failed = (file) => { const e = got.get(file); return !!e && !e.buf && !e.busy && e.no > 0; };
const find = (name) => { const s = at[name], e = s && got.get(s.file); return e && e.buf ? { s, e } : null; };

/** One sound, straight to `out`. The start is a time on the clock of `ctx`. Returns { src, g, end }, or null. */
export function strike(ctx, out, name, { start = ctx.currentTime, vol = 1, rate = 1, from = 0, secs = 0, fade = 0.04, cut } = {}) {
  const f = find(name); if (!f) return null;
  const { s, e } = f, n = s.cuts.length; let k = cut === undefined ? 0 : cut % n; if (n > 1 && cut === undefined) { k = Math.floor(Math.random() * (s.last < 0 ? n : n - 1)); if (s.last >= 0 && k >= s.last) k++; s.last = k; } // never the same one twice in a row
  const [t0, len] = s.cuts[k], src = ctx.createBufferSource(), g = ctx.createGain(), skip = Math.min(from, len - 0.01), dur = Math.min(len - skip, secs ? secs * rate : 1e9), end = start + dur / rate;
  src.buffer = e.buf; src.playbackRate.value = rate; g.gain.setValueAtTime(vol * s.gain, start);
  if (dur < len - skip - 0.01) { g.gain.setValueAtTime(vol * s.gain, Math.max(start, end - fade)); g.gain.linearRampToValueAtTime(0, end); }
  src.connect(g); g.connect(out); src.start(start, Math.max(0, t0 + e.off + skip), dur); src.onended = () => g.disconnect();
  return { src, g, end };
}

// ---------- not too much at once ----------
let live = [];
const hush = (v, t) => { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, 0.02); try { v.src.stop(t + 0.12); } catch { /* over already */ } };
/** As strike, but sensible in a crowd. group: sounds that count together. most: of those at once. gap: seconds between two.
    crowd: how much softer each further one gets. Answers false only if the sound is not there. */
export function play(ctx, out, name, { group = name, most = 4, gap = 0.03, crowd = 0, delay = 0, wiggle = 0, ...o } = {}) {
  if (!find(name)) return false;
  const now = ctx.currentTime, start = now + delay; live = live.filter((v) => v.end > now);
  const kin = live.filter((v) => v.group === group); if (gap && kin.some((v) => Math.abs(v.start - start) < gap)) return true;
  if (kin.length >= most) { hush(kin[0], now); live.splice(live.indexOf(kin[0]), 1); } const on = live.filter((v) => v.start <= now + 0.05); if (on.length >= MOST) { hush(on[0], now); live.splice(live.indexOf(on[0]), 1); } // what is only planned, such as the rest of a sentence, does not count
  if (crowd) o.vol = (o.vol === undefined ? 1 : o.vol) / (1 + crowd * kin.filter((v) => start - v.start < 0.25).length);
  const v = strike(ctx, out, name, { ...o, start, rate: (o.rate || 1) * (1 + (Math.random() * 2 - 1) * wiggle) }); live.push(Object.assign(v, { group, start })); return true;
}

// ---------- sounds that go on ----------
const humming = new Map(); let watch = 0;
/** Keeps a loop going at this volume and speed. Ask again every frame: it falls silent by itself once nobody does. */
export function hold(ctx, out, name, vol, rate = 1) {
  const f = find(name); if (!f) return false;
  let h = humming.get(name); if (h && h.ctx !== ctx) { humming.delete(name); h = null; }
  if (!h) {
    if (vol < 0.004) return true;
    const { s, e } = f, [t0, len] = s.cuts[0], src = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = 0; src.buffer = e.buf; src.loop = true; src.loopStart = t0 + e.off; src.loopEnd = t0 + e.off + len; src.connect(g); g.connect(out); src.start(0, src.loopStart + Math.random() * len * 0.9);
    humming.set(name, (h = { ctx, src, g, gain: s.gain, vol: 0, rate: 1 }));
    watch = watch || setInterval(() => { const now = performance.now(); for (const [n, q] of humming) if (now - q.asked > 250) { if (q.vol) { q.vol = 0; q.g.gain.setTargetAtTime(0, q.ctx.currentTime, 0.05); } if (now - q.asked > 4000) { q.src.stop(); q.g.disconnect(); humming.delete(n); } } if (!humming.size) { clearInterval(watch); watch = 0; } }, 120);
  }
  h.asked = performance.now(); const t = ctx.currentTime;
  if (Math.abs(vol - h.vol) > 0.004) { h.vol = vol; h.g.gain.setTargetAtTime(vol * h.gain, t, 0.05); } if (Math.abs(rate - h.rate) > 0.003) { h.rate = rate; h.src.playbackRate.setTargetAtTime(rate, t, 0.05); }
  return true;
}
/** Every name there is. */
export const names = () => at;
