// Thin ice on this device: a thumb that runs, a tap that hops, and what the screen says.
// Whoever plays here is moved here, at once. The referee hears where they are and what they stepped on, and says what the others do.
import { $, el, clamp, EMOTES, Play } from '../play.js';
import { COLORS, css } from '../models.js';
import { sfx, buzz, setHurry } from '../audio.js';
import { lake, newRunner, run, nudge, careful, holds, pack, unpack, WHOLE, TPS, COCOA, LIGHT } from './sim.js';
import { NEAR } from './host.js';
import { ice } from './sounds.js';

const TICK = 1000 / TPS, DEAD = 7, FULL = 44, TRAIL = 62; // the thumb: how far before anything happens, how far for full speed, and when the middle comes along
const TAP = 230, SLOP = 13, THROW = 150; // a touch that is short and still is a hop; ticks between two snowballs
const NTH = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'], G = 19.5;
const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`, names = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
const lerp = (a, b, t) => a + (b - a) * t, bend = (a, b, t) => a + (((((b - a + Math.PI) % 6.28318) + 6.28318) % 6.28318) - Math.PI) * t;
const GOOD = { cocoa: ['Hot cocoa!', 'faster'], feather: ['Light as a feather!', 'the ice holds under you'], frost: ['Frost!', 'fresh ice all around'] };

export class Skate extends Play {
  constructor(view, send, on) {
    super(view, send, on); Object.assign(this, { S: null, L: null, men: [], own: [], gone: [], gifts: [], balls: [], fell: [], fingers: new Map(), keys: new Set(), hops: new Map(), ready: new Set(), ran: 0, ending: 0, closed: null, ranOnce: false, hopped: false, said: '' });
    const box = (this.box = el('div', '')); box.id = 'ice'; box.hidden = true; $('hud').append(box);
    const b = (this.hopEl = el('button', 'ic-hop')); b.type = 'button'; b.innerHTML = '<svg viewBox="0 0 48 48"><path d="M8 36C12 10 32 8 38 28"/><path d="m29 25 9 6 5-10"/></svg><span>Hop</span>'; b.setAttribute('aria-label', 'Hop'); b.hidden = true; box.append(b);
    this.pads = [0, 1, 2, 3].map(() => { const p = el('div', 'ic-pad'), k = el('i', ''), n = el('b', ''); p.append(k, n); p.hidden = true; box.append(p); return { p, k, n }; });
    this.cardEl = el('div', 'ic-card'); this.cardEl.hidden = true; box.append(this.cardEl); this.bind();
  }
  enter() { super.enter(); this.box.hidden = false; }
  leave() { super.leave(); this.S = null; this.fingers.clear(); this.keys.clear(); setHurry(1); this.box.hidden = this.cardEl.hidden = true; for (const { p } of this.pads) p.hidden = true; $('chips').replaceChildren(); $('status').hidden = $('clock').hidden = true; }
  speaker() { return [...this.seats].find((id) => this.S && this.S.players.some((p) => p.id === id)) || null; }

  // ---------- what the referee says ----------
  handle(m) {
    if (m.t === 'start' || m.t === 'snap' || m.t === 'card' || m.t === 'over') return this.take(m);
    const S = this.S; if (!S) return; if (m.t === 'emote') { const i = S.players.findIndex((p) => p.id === m.id); if (i >= 0) { sfx.bloop(); this.view.say(i, EMOTES[m.k] || ''); } return; }
    if (m.n !== S.n) return;
    if (m.t === 'men') { this.heard(m.at); for (let k = 0; k < m.l.length; k++) this.news(m.l[k][0], m.l[k].slice(1)); }
    else if (m.t === 'ice') { for (let k = 0; k < m.l.length; k += 2) this.gone[m.l[k]] = m.l[k + 1]; }
    else if (m.t === 'go') { if (this.wait || m.s !== this.start) { this.t0 = this.best = performance.now() - m.clock; this.start = m.s; this.ran = Math.max(0, Math.floor(m.clock / TICK)); /* also when the clock was turned back: otherwise our own people wait until it is there again */ this.beeps = Math.max(this.beeps, Math.ceil(-m.clock / 1000)); } else this.heard(m.clock); this.hold = m.w ? { at: m.clock, who: m.w } : null; this.wait = false; this.status(); }
    else if (m.t === 'gift') { this.gifts = this.gifts.filter((g) => g.id !== m.g.id).concat(m.g); }
    else if (m.t === 'took') this.took(m);
    else if (m.t === 'ball') { this.balls = this.balls.filter((b) => this.now() - b.at < 40).concat({ i: m.i, tile: m.tile, at: m.at }).slice(-8); this.view.thrown(m.i, m.tile, m.at); if (!this.own.includes(m.i)) ice.throw(); }
    else if (m.t === 'wet') { const k = this.men[m.i]; if (k && !k.wet) { k.wet = m.at; k.sink = !this.own.includes(m.i) || !k.p.wet; } this.wetNow(m.i, m.left); }
    else if (m.t === 'melt') this.melting(true);
    else if (m.t === 'ready') { this.ready = new Set(m.ids); this.foot(); }
  }
  /** Everything about this moment: a new round, or the same one after a hiccup. */
  take(m) {
    const M = m.M, was = this.S, same = was && was.n === M.n, seen = same && this.view.made === M.n; this.until = m.left ? performance.now() + m.left : 0; this.ready = new Set(m.ready);
    if (seen && (m.t === 'card' || m.t === 'over')) { const ended = was.phase === 'card' || was.phase === 'over'; this.S = M; m.wet.forEach((w, i) => { if (w && this.men[i] && !this.men[i].wet) { this.men[i].wet = w; this.men[i].sink = !this.men[i].p.wet; } }); this.closed = m.t; this.hold = null; this.fingers.clear(); if (ended) return this.finishUp(); this.ending = 1.5; this.praise(); this.chips(); this.status(); return; }
    this.S = M; const L = (this.L = lake(M.lake, M.on.length)); this.t0 = this.best = performance.now() - m.clock; this.start = m.s; this.synced = this.seen = 0; this.hold = null; this.wait = m.t === 'start';
    this.gone = L.tiles.map(() => WHOLE); for (let k = 0; k < m.ice.length; k += 2) this.gone[m.ice[k]] = m.ice[k + 1]; this.gifts = m.gifts.slice(); this.asked = new Set(); this.own = this.demo ? [] : M.on.filter((i) => this.seats.has(M.players[i].id));
    const old = this.men, now = this.now(); this.men = M.players.map((_, i) => {
      const l = m.men.find((q) => q[0] === i); if (!l) return null; const p = newRunner(L, M.spots[i]), mine = this.own.includes(i); unpack(p, l.slice(1)); p.wet = m.wet[i];
      // After a hiccup we are where we were, unless the computer has gone on without us.
      const k = old[i], keep = same && mine && k && !m.here[i] && !p.wet && !k.p.wet && Math.hypot(k.p.x - p.x, k.p.z - p.z) < 2.5 && k.p.f === p.f; return { p: keep ? k.p : p, s: {}, news: [l.slice(1)], lag: 9, rt: -1e9, wet: m.wet[i], sink: false };
    }); this.ran = Math.max(0, Math.floor(now)); this.steps = []; this.hops.clear(); if (!same) { this.balls = []; this.threw = -THROW; this.warned = false; this.fingers.clear(); this.told = 0; }
    if (!seen) { this.view.setLake(M, this.own); this.fresh = 4; if (document.visibilityState === 'hidden') this.here(); }
    this.beeps = now < 0 ? Math.ceil(-this.clock() / 1000) : 0; this.ending = 0; this.closed = null; this.cardEl.hidden = true; this.melting(m.melt, true); this.layout(); this.chips(); this.status();
    if (!same && now < -200 && !this.demo) this.banner(L.name, [M.groups.length > 1 ? names(this.own.map((i) => M.players[i].name)) : `Round ${M.r + 1} of ${M.rounds}`, this.note].filter(Boolean).join('. ')); this.note = '';
    if (M.phase === 'card') { this.closed = 'card'; this.showCard(); } else if (M.phase === 'over') { this.closed = null; this.on.over(); }
  }
  clock() { return this.wait ? -5000 : this.hold ? this.hold.at : performance.now() - this.t0; }
  now() { return this.clock() / TICK; }
  /** The countdown starts once everybody sees the lake. */
  here() { this.fresh = 0; const S = this.S; for (const p of S.players) if (this.seats.has(p.id) && !this.demo) this.send(p.id, { t: 'here', n: S.n }); }
  heard(at) { if (!this.wait) this.best = Math.min(this.best, performance.now() - at); }
  /** Whatever says what time it is has been on its way for a while: the quickest message is the best one. A slow clock is put right gently, except before the start. */
  sync() { const p = performance.now(), gone = Math.min(1000, p - (this.synced || p)), late = this.t0 - this.best; this.synced = p; this.seen += gone; if (late <= 0) return; this.t0 = this.clock() < 0 || this.seen < 1500 || late > 1500 ? this.best : Math.max(this.best, this.t0 - gone * Math.min(0.25, Math.max(0.05, late / 3000))); }
  news(i, p) { const k = this.men[i]; if (!k || this.own.includes(i)) return; const n = k.news; if (n.length && p[0] <= n[n.length - 1][0]) return; n.push(p); if (n.length > 9) n.shift(); const late = clamp(this.now() - p[0] + 2.5, 3, 45); k.lag += (late - k.lag) * (late > k.lag ? 0.5 : 0.03); }
  /** Where somebody else was, a very short while ago: between two messages, so that it never jerks. */
  shown(k, now) {
    const n = k.news, rt = (k.rt = Math.max(k.rt, now - k.lag)), z = n[n.length - 1], s = k.s; let a = z, b = z; for (let j = n.length - 1; j >= 0; j--) if (n[j][0] <= rt) { a = n[j]; b = n[j + 1] || a; break; } else { a = b = n[j]; }
    if (a !== b) { const t = (rt - a[0]) / (b[0] - a[0]); s.x = lerp(a[1], b[1], t); s.z = lerp(a[2], b[2], t); s.y = lerp(a[3], b[3], t); s.vx = lerp(a[4], b[4], t); s.vz = lerp(a[5], b[5], t); s.vy = a[6]; s.h = bend(a[8], b[8], t); if (t > 0.5) a = b; }
    else { const d = clamp((rt - a[0]) / TPS, 0, 0.35), on = a[9] & 1; s.x = a[1] + a[4] * d; s.z = a[2] + a[5] * d; s.y = on ? a[3] : Math.max(0, a[3] + a[6] * d - (G * d * d) / 2); s.vx = a[4]; s.vz = a[5]; s.vy = a[6] - (on ? 0 : G * d); s.h = a[8]; }
    s.f = a[7]; s.on = !!(a[9] & 1); s.fast = !!(a[9] & 4); s.light = !!(a[9] & 8); s.hops = a[10]; s.off = 0; return s;
  }
  took(m) {
    const g = this.gifts.find((q) => q.id === m.id), S = this.S; this.gifts = this.gifts.filter((q) => q.id !== m.id); if (!g) return; const t = this.L.tiles[g.tile], y = this.L.high(t.f); if (m.i < 0) return this.view.gone1(t.x, y, t.z);
    this.view.got(g.kind, t.x, y, t.z); const mine = this.own.includes(m.i), k = this.men[m.i]; if (mine && k) { if (g.kind === 'cocoa') k.p.fast = m.at + COCOA; else if (g.kind === 'feather') k.p.light = m.at + LIGHT; buzz(20); } if (mine || g.kind === 'frost') ice[g.kind](); if (this.demo) return;
    if (mine && this.own.length === 1) this.banner(...GOOD[g.kind]); else if (mine || g.kind === 'frost') this.toast(`${S.players[m.i].name}: ${GOOD[g.kind][0].replace('!', '')}, ${GOOD[g.kind][1]}`, S.players[m.i].color);
  }
  /** Somebody is out. Everybody who is still dry gets a point. */
  wetNow(i, left) {
    const S = this.S, p = S.players[i]; this.chips(); this.status(); if (this.demo) return; if (left > 0) for (const j of this.own) { const k = this.men[j]; if (j !== i && k && !k.wet) { this.view.float(k.s.x, k.s.y + 1.5, k.s.z, '+1'); } }
    if (this.own.includes(i) && this.own.length === 1) { $('toasts').replaceChildren(); /* this news comes first */ const place = left + 1; if (S.on.length > 2 && left > 0) this.banner('Splash!', `${NTH[place]} of ${S.on.length}`); } else this.toast(`${p.name} fell in`, p.color);
  }
  melting(on, quiet) { const was = this.warm; this.warm = !!on; if (!on) { if (was) setHurry(1); return; } if (was) return; setHurry(1.14); if (!quiet) { ice.melt(); this.view.shake = Math.max(this.view.shake, 0.6); this.banner('The ice is melting!', 'From the outside in'); } }

  // ---------- thumbs and keys ----------
  /** Which of ours a place on the screen belongs to. */
  zone(x, y) { const n = this.own.length, w = window.innerWidth, h = window.innerHeight; if (n < 2) return this.own[0]; if (n === 2) return this.own[(w > h ? x > w / 2 : y < h / 2) ? 1 : 0]; if (n === 3 && y < h / 2) return this.own[2]; return this.own[(x > w / 2 ? 1 : 0) + (y < h / 2 ? 2 : 0)]; }
  /** Where the pads wait when nobody touches them. */
  rest(k) { const n = this.own.length, w = window.innerWidth, h = window.innerHeight, m = 74; if (n === 2) return w > h ? [k ? w - m - 14 : m + 14, h - m - 8] : k ? [w / 2, m + 118] : [w / 2, h - m - 12]; const top = w > h ? m + 62 : m + 112; return [n === 3 && k === 2 ? w / 2 : k % 2 ? w - m : m, k < 2 ? h - m - 10 : top]; }
  hop(i) { if (i === undefined || !this.playing(i)) return; this.hops.set(i, 0); this.hopped = true; }
  playing(i) { const k = this.men[i]; return !!k && !k.p.wet && !this.closed && !this.demo; }
  bind() {
    const cv = this.view.canvas, live = () => this.active && !this.demo && this.S && !this.closed, up = (e, off) => { const q = this.fingers.get(e.pointerId); if (!q) return; this.fingers.delete(e.pointerId); if (!off && !q.done && q.far < SLOP && performance.now() - q.t < TAP) this.hop(q.i); };
    cv.addEventListener('pointerdown', (e) => {
      if (!live()) return; $('emotes').hidden = true; try { cv.setPointerCapture(e.pointerId); } catch { /* it has already gone */ } const i = this.zone(e.clientX, e.clientY), k = this.men[i]; if (this.own.length === 1 && k && k.p.wet) return this.lob(e.clientX, e.clientY); if (i === undefined) return;
      const second = [...this.fingers.values()].some((q) => q.i === i && !q.done); this.fingers.set(e.pointerId, { i, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), far: 0, done: second }); if (second) this.hop(i); // one thumb runs already: the other one hops at once
    });
    cv.addEventListener('pointermove', (e) => { const q = this.fingers.get(e.pointerId); if (!q || q.done) return; q.x = e.clientX; q.y = e.clientY; const dx = q.x - q.ox, dy = q.y - q.oy, d = Math.hypot(dx, dy); q.far = Math.max(q.far, d); if (d > TRAIL) { q.ox = q.x - (dx / d) * TRAIL; q.oy = q.y - (dy / d) * TRAIL; } });
    cv.addEventListener('pointerup', (e) => up(e)); for (const n of ['pointercancel', 'lostpointercapture']) cv.addEventListener(n, (e) => up(e, true));
    this.hopEl.addEventListener('pointerdown', (e) => { e.preventDefault(); if (live()) { this.hop(this.own[0]); this.hopEl.classList.add('on'); } }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) this.hopEl.addEventListener(n, () => this.hopEl.classList.remove('on')); this.hopEl.addEventListener('click', (e) => { if (!e.detail && live()) this.hop(this.own[0]); this.hopEl.blur(); });
    window.addEventListener('keydown', (e) => { if (!live() || /INPUT/.test(e.target.tagName || '') || !/^(Arrow|Space|Enter|Shift|Key[WASD])/.test(e.code)) return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.repeat) return; this.keys.add(e.code); const two = this.own.length > 1; if (e.code === 'Space') this.hop(this.own[two ? 1 : 0]); else if (two && /^(Enter|ShiftRight)$/.test(e.code)) this.hop(this.own[0]); });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code)); window.addEventListener('blur', () => { this.keys.clear(); this.fingers.clear(); });
    window.addEventListener('resize', () => { if (this.active && this.S) this.layout(); });
  }
  /** What one of ours wants: how hard and where to. Up on the screen is away from the camera, and right is where x gets smaller. */
  want(i, at) {
    let x = 0, y = 0; for (const q of this.fingers.values()) if (q.i === i && !q.done) { const dx = q.x - q.ox, dy = q.y - q.oy, d = Math.hypot(dx, dy); if (d > DEAD) { const v = Math.min(1, (d - DEAD) / (FULL - DEAD)); x = (dx / d) * v; y = (dy / d) * v; } }
    if (!x && !y) { const n = this.own.indexOf(i), two = this.own.length > 1, on = (a, b) => (n === 0 && this.keys.has(a)) || ((two ? n === 1 : true) && this.keys.has(b)); x = (on('ArrowRight', 'KeyD') ? 1 : 0) - (on('ArrowLeft', 'KeyA') ? 1 : 0); y = (on('ArrowDown', 'KeyS') ? 1 : 0) - (on('ArrowUp', 'KeyW') ? 1 : 0); const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } }
    if (x || y) this.ranOnce = true; let h = this.hops.get(i); const p = this.men[i].p; let hop = false; if (h !== undefined) { if (!h) this.hops.set(i, (h = at + 9)); /* a little too early in the air is just in time */ if (at > h) this.hops.delete(i); else if (p.on && !p.rest) { hop = true; this.hops.delete(i); } } return { x: -x, z: -y, hop };
  }
  /** Out, but not out of the game: a snowball at the ice. */
  lob(x, y) { const i = this.own[0], at = this.now(); if (at < this.threw + THROW) return sfx.tick(); const tile = this.view.pick(x, y); if (tile < 0 || this.gone[tile] !== WHOLE) return; this.threw = at; const t = this.L.tiles[tile]; this.view.ring(t.x, this.L.high(t.f) + 0.05, t.z, 0xffe05a, 2); ice.throw(); this.send(this.S.players[i].id, { t: 'ball', n: this.S.n, tile }); this.status(); }

  // ---------- every frame ----------
  frame(dt) {
    const S = this.S; if (!S) return this.view.frame(dt, {}); if (this.fresh && !--this.fresh) { this.view.settle(); this.here(); } this.sync(); const now = this.now(), ms = this.clock();
    if (this.beeps && ms < 0 && Math.ceil(-ms / 1000) < this.beeps) { this.beeps = Math.ceil(-ms / 1000); if (this.beeps <= 3 && this.beeps > 0) { this.banner(String(this.beeps), ''); ice.count(); } } if (this.beeps && ms >= 0 && !this.fresh) { this.beeps = 0; if (ms < 1500) { this.banner('Run!', ''); ice.go(); } this.status(); }
    if (now >= 0 && !this.closed) this.move(now); const part = clamp(now - this.ran, 0, 1.5) / TPS, men = [];
    this.men.forEach((k, i) => {
      if (!k) return; const mine = this.own.includes(i); let s = k.s; if (mine) { const p = k.p, f = now >= 0 && !this.closed && !p.wet ? part : 0; Object.assign(s, { x: p.x + p.vx * f, z: p.z + p.vz * f, y: p.on ? p.y : Math.max(0, p.y + p.vy * f), vx: this.closed ? 0 : p.vx, vz: this.closed ? 0 : p.vz, vy: p.vy, h: p.h, f: p.f, on: p.on, off: p.off, fast: p.fast > now, light: p.light > now, hops: p.hops, wet: p.wet || k.wet }); }
      else { s = this.shown(k, now); s.wet = k.wet && (!k.sink || k.rt >= k.wet || this.closed) ? k.wet : 0; this.overheard(k, s, i); }
      if (k.sink && s.wet) { k.sink = false; this.view.splash(i, mine); ice.splash(this.loud(s, true)); if (!mine) ice.yelp(0.5 * this.loud(s, true)); } men[i] = s;
    });
    const crowd = this.own.length > 1, me = this.own.length === 1 ? this.own[0] : -1, m = me >= 0 ? men[me] : null, watch = m && (!m.wet || now - m.wet < 1.5 * TPS) && !(this.closed && m.wet) ? me : -1; const lead = clamp((ms + 3600) / 2600, 0, 1);
    this.fell.length = 0; /* the view says which tiles break in this picture */ this.view.frame(dt, { S, tick: now, gone: this.gone, men, watch, gifts: this.gifts, balls: this.balls, lead, crowd: crowd || me < 0, fell: this.fell });
    this.balls = this.balls.filter((b) => { if (now < b.at + 36) return true; this.view.splat(b.tile); sfx.splat(); return false; });
    let n = 0; for (const i of this.fell) { const t = this.L.tiles[i], v = this.loud({ x: t.x, z: t.z, y: this.L.high(t.f) }); if (v > 0.1 && n++ < 3) ice.snap(v * (this.warm ? 0.5 : 0.8)); } this.crackle(now); this.sticks();
    if (this.ending > 0 && (this.ending -= dt) <= 0) this.finishUp(); if (this.told !== undefined && performance.now() - this.told > 250) { this.told = performance.now(); this.status(); if (!this.cardEl.hidden) this.foot(true); }
  }
  /** How loud something is here. */
  loud(s, far) { if (this.demo) return 0.35; const l = this.own.map((i) => this.men[i]).filter((k) => k && !k.p.wet); if (!l.length) return 0.55; const d = Math.min(...l.map((k) => Math.hypot(k.p.x - s.x, k.p.z - s.z) + Math.abs(k.p.y - s.y) * 0.7)); return Math.max(far ? 0.4 : 0, 1 - d / 13); }
  crackle(now) { if (!this.cracked || this.cracked.n !== this.S.n) this.cracked = { n: this.S.n, l: this.gone.map((g) => g !== WHOLE) }; const c = this.cracked.l; for (let i = 0; i < c.length; i++) { const on = this.gone[i] !== WHOLE; if (on === c[i]) continue; c[i] = on; if (on && this.gone[i] > now) { const t = this.L.tiles[i], v = this.loud({ x: t.x, z: t.z, y: this.L.high(t.f) }); if (v > 0.15 && !this.warm) ice.crack(v * 0.8); } } }
  /** What the others do, as far as you can hear it. */
  overheard(k, s, i) { const w = k.was || (k.was = { on: s.on, f: s.f, hops: s.hops }), v = this.loud(s) * 0.6; if (!s.wet) { if (s.hops > w.hops && !s.on) { if (v > 0.1) ice.hop(v); this.view.hop(i); } if (s.on && !w.on) { const deep = s.f > w.f; if (v > 0.1) ice[deep ? 'floor' : 'land'](v); this.view.land(s.x, s.y, s.z, deep); } } w.on = s.on; w.f = s.f; w.hops = s.hops; }
  /** Our own people, tick by tick, up to now. */
  move(now) {
    const S = this.S, L = this.L, to = Math.floor(now), t = performance.now(); if (to - this.ran > 4 * TPS && t - (this.woke = this.woke || t) < 60) return; this.woke = 0; // after a sleep the referee turns back the clock, if this is his phone: wait for that, or we fall through ice that is still there
    if (to - this.ran > 45) this.ran = to - 45; // the phone was busy with something else: the clock did not wait
    const all = this.men.filter(Boolean).map((k) => (this.own.includes(this.men.indexOf(k)) ? k.p : k.s)).filter((s) => s.x !== undefined); while (this.ran < to) {
      const at = ++this.ran; for (const i of this.own) {
        const k = this.men[i], p = k.p, q = S.players[i]; if (p.wet || k.wet) continue; let w = this.want(i, at); const hop = w.hop; if (this.helper.has(q.id) || q.assist) { w = careful(p, w, L, this.gone, at); w.hop = hop; } const ev = run(p, w, L, this.gone, at); nudge(p, all.filter((o) => o !== p));
        if (p.tile >= 0 && !(p.light > at) && this.gone[p.tile] === WHOLE) { this.gone[p.tile] = at + holds(S.hold, at, q.boost); this.steps.push([i, p.tile, at]); }
        for (const e of ev) this.felt(e, p, i, at); if (p.on) for (const g of this.gifts) { const t = L.tiles[g.tile]; if (t.f === p.f && !this.asked.has(g.id + '.' + i) && Math.hypot(t.x - p.x, t.z - p.z) < NEAR) { this.asked.add(g.id + '.' + i); this.send(q.id, { t: 'take', n: S.n, id: g.id }); } }
      }
    }
    // First where they are, then what they stepped on: an elf who ran on for us lets go when he hears where we are.
    if (now - (this.sent > now ? -9 : this.sent || -9) >= 2.8) { this.sent = now; for (const i of this.own) this.send(S.players[i].id, { t: 'pos', n: S.n, p: pack(this.men[i].p, this.ran) }, true); }
    const steps = this.steps; if (steps.length) { this.steps = []; for (const i of this.own) { const l = steps.filter((s) => s[0] === i).map((s) => [s[1], s[2]]); if (l.length) this.send(S.players[i].id, { t: 'step', n: S.n, l }); } }
  }
  felt(e, p, i, at) {
    const solo = this.own.length === 1; if (e === 'hop') { ice.hop(0.9); this.view.hop(i); } else if (e === 'land') { ice.land(1); this.view.land(p.x, p.y, p.z, false); } else if (e === 'fall') ice.yelp(0.8);
    else if (e === 'floor') { ice.floor(1); buzz(35); this.view.land(p.x, p.y, p.z, true); if (solo && p.f === this.L.n - 1 && !this.warned) { this.warned = true; this.banner('Last layer!', 'Under it is only water'); } }
    else if (e === 'splash') { ice.splash(1); buzz([60, 40, 90]); this.men[i].wet = at; this.view.splash(i, true); this.fingers.forEach((q, id) => { if (q.i === i) this.fingers.delete(id); }); this.send(this.S.players[i].id, { t: 'wet', n: this.S.n, at }); this.layout(); this.status(); }
  }

  // ---------- on the screen ----------
  layout() {
    const S = this.S, n = this.own.length, solo = n === 1, alive = solo && this.playing(this.own[0]); this.hopEl.hidden = !alive; $('clock').hidden = true; $('round').textContent = `Round ${S.r + 1}/${S.rounds}`;
    this.pads.forEach(({ p, n: name }, k) => { const i = this.own[k], on = i !== undefined && this.playing(i); p.hidden = !on; if (!on) return; const q = S.players[i]; p.style.setProperty('--c', css(COLORS[q.color % 8].hex)); name.textContent = solo ? '' : q.name; p.classList.toggle('solo', solo); });
  }
  /** The ring under your thumb. */
  sticks() {
    this.pads.forEach(({ p, k }, n) => { const i = this.own[n]; if (p.hidden) return; if (i === undefined || !this.playing(i)) { p.hidden = true; return; } let f = null; for (const q of this.fingers.values()) if (q.i === i && !q.done) f = q; const on = !!f && (f.far > DEAD || performance.now() - f.t > 120), solo = this.own.length === 1, at = f && on ? [f.ox, f.oy] : solo ? null : this.rest(n); p.classList.toggle('on', on); p.style.visibility = at ? '' : 'hidden'; if (!at) return; p.style.transform = `translate(${at[0].toFixed(1)}px,${at[1].toFixed(1)}px)`; let x = 0, y = 0; if (on) { const d = Math.hypot(f.x - f.ox, f.y - f.oy) || 1, v = Math.min(FULL, d); x = ((f.x - f.ox) / d) * v; y = ((f.y - f.oy) / d) * v; } k.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; });
  }
  chips() {
    const S = this.S; if (this.demo) return; const l = S.on.slice().sort((a, b) => S.scores[b] - S.scores[a] || a - b), box = $('chips'); box.replaceChildren(...l.map((i) => { const p = S.players[i], k = this.men[i], c = el('div', 'chip' + (this.own.includes(i) ? ' me' : '') + (k && k.wet ? ' dead' : '')); c.style.setProperty('--c', css(COLORS[p.color % 8].hex)); c.style.setProperty('--hp', '100%'); c.append(el('span', '', S.scores[i]), el('b', '', p.name)); return c; }));
  }
  status() {
    const S = this.S, e = $('status'); if (!S || this.demo) { e.hidden = true; return; } const solo = this.own.length === 1, k = solo ? this.men[this.own[0]] : null, dry = this.own.some((i) => this.playing(i)), left = Math.ceil((this.threw + THROW - this.now()) / TPS); let text = '';
    if (this.closed || !this.cardEl.hidden) text = ''; else if (this.hold && this.hold.who.length) text = `Waiting for ${names(this.hold.who.map((i) => S.players[i].name))}`; else if (dry && !this.ranOnce) text = this.own.length > 1 ? 'Drag in your corner to run, tap to hop' : matchMedia('(pointer: fine)').matches ? 'Arrow keys run, space hops' : 'Drag anywhere to run'; else if (dry && !this.hopped && this.now() > 6 * TPS) text = this.own.length > 1 ? 'Tap in your corner to hop over a hole' : 'Hop over a hole with the button';
    else if (k && k.p.wet && this.now() - k.p.wet > 1.6 * TPS) text = left > 0 ? 'Rolling a new snowball…' : 'Tap the ice to throw a snowball at it'; else if (!this.own.length && this.seats.size) text = S.players.some((p) => this.seats.has(p.id)) ? `Now: ${names(S.on.filter((i) => !S.players[i].bot).map((i) => S.players[i].name))}` : 'You are in the next round';
    if (text !== this.said) { this.said = text; e.textContent = text; } e.hidden = !text; e.classList.toggle('ic-high', solo ? !this.hopEl.hidden : dry && window.innerHeight > window.innerWidth);
  }
  /** Who stayed dry. */
  praise() {
    const S = this.S, l = S.last, most = Math.max(...l.on.map((i) => S.got[i])), best = l.on.filter((i) => S.got[i] === most); if (this.demo) { for (const i of best) if (!this.men[i].wet) this.view.cheer(i); return; } const dry = best.filter((i) => !l.wet[i]);
    if (dry.length) { this.banner(`${names(dry.map((i) => S.players[i].name))} stay${dry.length > 1 ? '' : 's'} dry!`, ''); for (const i of dry) this.view.cheer(i); } else this.banner('Everybody is wet!', best.length < l.on.length ? `${names(best.map((i) => S.players[i].name))} held out the longest` : ''); if (best.some((i) => this.own.includes(i)) || !this.own.length) sfx.tada(); else sfx.lock(); this.layout();
  }
  finishUp() {
    const S = this.S; if (!S) return; if (this.closed === 'card') return this.showCard(); if (this.closed !== 'over') return; this.closed = 'done'; const best = Math.max(...S.scores), top = S.players.filter((_, i) => S.scores[i] === best); this.banner(top.length > 1 ? 'A tie!' : `${top[0].name} wins!`, many(best, 'point')); if (!this.demo) sfx.win(); this.view.party(); setTimeout(() => { if (this.S === S) this.on.over(); }, 1700);
  }
  showCard() {
    if (this.demo) return; $('banner').hidden = true; const S = this.S, l = S.last, sheet = el('div', 'sheet'), t = el('table', ''), order = S.players.map((_, i) => i).sort((a, b) => S.scores[b] - S.scores[a] || a - b), most = Math.max(...l.on.map((i) => S.got[i])), best = l.on.filter((i) => S.got[i] === most); this.status();
    for (const i of order) { const p = S.players[i], r = el('tr', this.seats.has(p.id) ? 'mine' : ''), th = el('th', '', p.name), was = l.on.includes(i); r.style.setProperty('--c', css(COLORS[p.color % 8].hex)); r.append(th, el('td', 'why', !was ? '' : l.wet[i] ? `${Math.max(1, Math.round(l.wet[i] / TPS))} s` : 'dry!'), el('td', 'got', was && S.got[i] ? `+${S.got[i]}` : ''), el('td', 'sum', String(S.scores[i]))); t.append(r); }
    sheet.append(el('h2', '', best.length === l.on.length ? 'All in at once!' : best.length === 1 ? `${S.players[best[0]].name} ${l.wet[best[0]] ? 'held out the longest' : 'stayed dry'}` : `${names(best.map((i) => S.players[i].name))} share it`), t); this.footEl = el('div', 'ic-foot'); sheet.append(this.footEl); this.cardEl.replaceChildren(sheet); this.cardEl.hidden = false; this.footed = ''; this.foot();
  }
  foot(tick) {
    if (this.cardEl.hidden || !this.footEl) return; const S = this.S, ids = S.players.filter((p) => this.seats.has(p.id)).map((p) => p.id), left = this.until ? Math.max(0, Math.ceil((this.until - performance.now()) / 1000)) : 0, done = ids.length > 0 && ids.every((id) => this.ready.has(id)), last = S.h + 1 >= S.groups.length, next = last ? (S.groups.length > 1 ? `Round ${S.r + 2}` : 'Next round') : `Next: ${names(S.groups[S.h + 1].filter((i) => !S.players[i].bot).map((i) => S.players[i].name))}`, key = `${done}${ids.length}${next}`;
    if (key !== this.footed) { this.footed = key; this.secs = el('small', ''); if (!ids.length) this.footEl.replaceChildren(this.secs); else if (done) this.footEl.replaceChildren(el('p', '', 'Waiting for the others…'), this.secs); else { const b = el('button', 'big green', next); b.type = 'button'; b.onclick = () => { sfx.tap(); for (const id of ids) this.send(id, { t: 'ready', n: S.n }); this.ready = new Set([...this.ready, ...ids]); this.foot(); }; this.footEl.replaceChildren(b, this.secs); } } else if (!tick) return; this.secs.textContent = left ? `goes on in ${left} s` : '';
  }
  summary() {
    const S = this.S, l = S.players.map((p, i) => ({ p, i, score: S.scores[i], note: S.wins[i] ? `${many(S.wins[i], 'round')} won` : '' })).sort((a, b) => b.score - a.score), top = l.filter((r) => r.score === l[0].score), aw = [], most = (key) => { const q = S.players.map((p, i) => [S[key][i], p]).sort((a, b) => b[0] - a[0]); return q[0][0] > 0 && (!q[1] || q[0][0] > q[1][0]) ? q[0] : null; }; const t = most('time'), h = most('hops'), w = most('wins');
    if (t) aw.push(['Longest on the ice', t[1], `${Math.round(t[0] / TPS)} seconds`]); if (w && w[0] > 1) aw.push(['Dry socks', w[1], `won ${many(w[0], 'round')}`]); if (h && h[0] > 4) aw.push(['Jumping bean', h[1], many(h[0], 'hop')]);
    return { title: top.length > 1 ? (top.length === l.length ? 'A tie!' : `${names(top.map((r) => r.p.name))} share it!`) : `${top[0].p.name} wins!`, rows: l.map(({ p, note, score }) => ({ p, note, score })), awards: aw, again: null };
  }
}
