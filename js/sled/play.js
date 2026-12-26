// Sled bumping on this device: a thumb that leans, a tap that dashes, and what the screen says. The round is a film that this
// phone makes for itself (tape.js), so your own sled does what you want in the very next picture, and so does whoever you bump into.
import { $, el, clamp, EMOTES, Play } from '../play.js';
import { COLORS, css } from '../models.js';
import { sfx, buzz, setHurry } from '../audio.js';
import { mountain, massOf, thumb, left, ground, TPS, DASH, COOL, SHAKE } from './sim.js';
import { Tape, Phone } from './tape.js';
import { THROW } from './host.js';
import { sled } from './sounds.js';

const DEAD = 6, FULL = 46, TRAIL = 64; // the thumb: how far before anything happens, how far for full speed, and when the middle comes along
const TAP = 240, SLOP = 13, EARLY = 14; // a touch that is short and still is a dash; a dash that comes this many ticks too early still counts
const SEND = 28, NTH = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`, names = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
export const GOOD = { pudding: ['Heavy pudding!', 'nobody pushes you around'], spikes: ['Spikes!', 'no more slipping'], glove: ['Boxing glove!', 'your next bump sends them flying'], gust: ['Whoosh!', 'everybody else is blown away'] };
const LOOK = '<svg viewBox="0 0 48 48"><path class="f" d="M9 39c1-6 3-9 7-11l5 5c-2 4-6 5-12 6Z"/><path class="b" d="M15 27C18 14 27 7 41 7c0 14-7 23-20 26Z"/><circle class="w" cx="30" cy="18" r="3.6"/><path class="b" d="m16 26-8-1 7-8 7 1M22 32l1 8 8-7-1-7"/></svg><span>Dash</span>';
const ONCE = { bump: 14, duck: 40, launch: 40, fell: 90, gift: 60, man: 12, ball: 24 }; // the film is made again and again: what happened in it is only heard once

/** Bauble Bombers (js/bomb/play.js) is played on the same film with the same thumbs, and changes what is different there. */
export class Bump extends Play {
  static box = 'sled'; static sounds = sled; static button = ['Dash', LOOK]; static rest = THROW; static stick = 1;
  static words = { go: 'Bump!', king: 'is king of the hill', still: 'Still standing!', gone: 'Everybody is off!' };
  constructor(view, send, on) {
    super(view, send, on); Object.assign(this, { S: null, L: null, F: null, men: [], own: [], fingers: new Map(), keys: new Set(), dashes: new Map(), ready: new Set(), heardOf: new Map(), shut: 0, ending: 0, closed: null, slid: false, dashed: false, said: '', slow: 0 });
    const box = (this.box = el('div', '')); box.id = this.constructor.box; box.hidden = true; $('hud').append(box);
    const b = (this.dashEl = el('button', 'sl-dash')); b.type = 'button'; b.innerHTML = this.constructor.button[1]; b.setAttribute('aria-label', this.constructor.button[0]); b.hidden = true; box.append(b);
    this.pads = [0, 1, 2, 3].map(() => { const p = el('div', 'sl-pad'), k = el('i', ''), n = el('b', ''); p.append(k, n); p.hidden = true; box.append(p); return { p, k, n }; });
    this.hint = el('div', 'sl-hint'); this.hint.append(el('u', ''), el('i', '')); this.hint.hidden = true; box.append(this.hint);
    this.cardEl = el('div', 'sl-card'); this.cardEl.hidden = true; box.append(this.cardEl); this.bind();
  }
  enter() { super.enter(); this.box.hidden = false; }
  leave() { super.leave(); this.S = this.F = null; this.fingers.clear(); this.keys.clear(); setHurry(1); this.hush(); this.box.hidden = this.cardEl.hidden = this.hint.hidden = true; for (const { p } of this.pads) p.hidden = true; $('chips').replaceChildren(); $('status').hidden = $('clock').hidden = true; }
  hush() { sled.slide(0); }
  /** The mountain of this round, and its film. */
  land(M) { return mountain(M.top, M.on.length, M.seed); }
  reel(M) { return new Tape(this.L, M.spots, M.players.map((p) => ({ mass: massOf(p.boost), assist: p.assist })), M.slip / 1000); }
  speaker() { return [...this.seats].find((id) => this.S && this.S.players.some((p) => p.id === id)) || null; }

  // ---------- what the referee says ----------
  handle(m) {
    if (m.t === 'start' || m.t === 'snap' || m.t === 'card' || m.t === 'over') return this.take(m);
    const S = this.S, F = this.F, at = performance.now(); if (!S) return; if (m.t === 'emote') { const i = S.players.findIndex((p) => p.id === m.id); if (i >= 0) { sfx.bloop(); this.view.say(i, EMOTES[m.k] || ''); } return; }
    if (m.n !== S.n) return; const late = m.l && this.own.length ? m.l[this.own[0]] : null;
    if (m.t === 'men') { if (this.closed) return; if (m.s === this.start) F.time(m.at, late, at); F.hear(m, at); }
    else if (m.t === 'go') { if (this.wait || m.s !== this.start) { this.set(m.clock, m.s); this.beeps = Math.max(this.beeps, Math.ceil(-m.clock / 1000)); } else F.time(m.clock, late, at); this.hold = m.w ? { at: m.clock, who: m.w } : null; this.wait = false; this.status(); }
    else if (m.t === 'ball') this.coming(m.b);
    else if (m.t === 'out') this.gone(m);
    else if (m.t === 'ready') { this.ready = new Set(m.ids); this.foot(); }
  }
  set(clock, s) { const F = this.F; F.t0 = performance.now() - clock; F.down = []; F.late = []; F.synced = 0; this.start = s; }
  /** Everything about this moment: a new round, or the same one after a hiccup. */
  take(m) {
    const M = JSON.parse(JSON.stringify(m.M)) /* on the referee's own phone this would otherwise change by itself */, was = this.S, same = was && was.n === M.n && !!this.F, seen = same && this.view.made === M.n, at = performance.now(); this.until = m.left ? at + m.left : 0; this.ready = new Set(m.ready); this.S = M; this.hold = m.w ? { at: m.clock, who: m.w } : null;
    if (seen && (m.t === 'card' || m.t === 'over')) { const ended = was.phase === 'card' || was.phase === 'over'; this.closed = m.t; this.hold = null; this.fingers.clear(); this.final(m); if (ended) return this.finishUp(); this.ending = 1.7; this.praise(); this.chips(); this.status(); this.layout(); return; }
    this.own = this.demo ? [] : M.on.filter((i) => this.seats.has(M.players[i].id)); this.wait = m.t === 'start';
    if (!same) { this.L = this.land(M); this.F = new Phone(this.reel(M), this.own, { clock: m.clock, at }); this.men = M.players.map((p, i) => (M.spots[i] ? { i, x: 0, z: 0, vx: 0, vz: 0 } : null)); this.heardOf.clear(); this.fingers.clear(); this.dashes.clear(); this.balls = []; this.threw = -this.constructor.rest; this.slow = 0; this.warned = false; this.outs = new Set(); this.told = 0; this.fell = new Set(); }
    const F = this.F; if (!same || m.s !== this.start) this.set(m.clock, m.s); for (const b of m.balls) if (!F.T.balls.some((q) => q.at === b.at && q.i === b.i)) this.coming(b, true);
    if (M.phase === 'card' || M.phase === 'over') this.final(m); else { F.fresh = -1; F.T.base.t = -1; F.ran = Math.max(m.b[0], Math.min(F.ran, m.b[0] + 90)); F.hear(m, at); F.ev.length = 0; } // believe the referee, whatever we thought
    F.T.base.s.forEach((p, i) => { if (p && p.fell) this.outs.add(i); });
    if (!seen) { this.view.setTop(M, this.own, this.L); this.fresh = 4; if (document.visibilityState === 'hidden') this.here(); }
    const now = this.now(); this.beeps = now < 0 ? Math.ceil(-this.clock() / 1000) : 0; this.ending = 0; this.closed = null; this.cardEl.hidden = true; this.layout(); this.chips(); this.status();
    if (!same && now < -12 && !this.demo) this.banner(this.L.name, (M.groups.length > 1 && this.own.length ? names(this.own.map((i) => M.players[i].name)) : [M.r + 1 >= M.rounds && M.rounds > 1 ? 'The last round' : `Round ${M.r + 1} of ${M.rounds}`, this.note || this.L.text].filter(Boolean).join('. '))); this.note = '';
    if (M.phase === 'card') { this.closed = 'card'; this.showCard(); } else if (M.phase === 'over') { this.closed = null; this.on.over(); }
  }
  /** The round is over: this is the last picture. */
  final(m) { this.F.close(m.b, performance.now()); this.shut = this.g && this.g.S && this.g.S.n === m.M.n ? this.g.time : m.b[0]; }
  clock() { return this.wait ? -5000 : this.hold ? this.hold.at : performance.now() - this.F.t0; }
  now() { return (this.clock() * TPS) / 1000; }
  /** The countdown starts once everybody sees the mountain. */
  here() { this.fresh = 0; const S = this.S; for (const p of S.players) if (this.seats.has(p.id) && !this.demo) this.send(p.id, { t: 'here', n: S.n }); }
  /** A big snowball: everybody sees it coming. */
  coming(b, quiet) { const F = this.F; F.T.roll(b); if (this.balls.some((q) => q.at === b.at && q.i === b.i)) return; this.balls = this.balls.filter((q) => q.at > b.at - 500).concat(b).slice(-6); if (!quiet) { sled.rumble(0.8); if (!this.own.includes(b.i) && !this.demo) this.toast(`${this.S.players[b.i].name} rolls a snowball!`, this.S.players[b.i].color); } }
  /** Somebody has really fallen off. Everybody who is still there gets a point, and so does whoever did it. */
  gone(m) {
    const S = this.S, p = S.players[m.i], by = m.by >= 0 && m.by !== m.i ? S.players[m.by] : null; if (this.outs.has(m.i)) return; this.outs.add(m.i); this.chips(); this.status(); if (this.demo) return; for (const j of this.own) if (j !== m.i && !this.outs.has(j)) this.view.plus(j, m.by === j ? '+2' : '+1', m.by === j); else if (j === m.by) this.view.plus(j, '+1', true);
    if (this.own.includes(m.i)) { buzz([50, 40, 80]); this.fingers.forEach((q, id) => { if (q.i === m.i) this.fingers.delete(id); }); this.layout(); }
    if (this.own.includes(m.i) && this.own.length === 1) { $('toasts').replaceChildren(); const place = m.left + 1; if (m.left > 0 || S.on.length < 3) this.banner(by ? `${by.name} got you!` : 'Whoops!', S.on.length > 2 ? `${NTH[place]} of ${S.on.length}` : ''); } else this.toast(by ? `${by.name} bumped ${p.name} off` : `${p.name} slid off`, by ? by.color : p.color);
  }

  // ---------- thumbs and keys ----------
  /** Which of ours a place on the screen belongs to. */
  zone(x, y) { const n = this.own.length, w = window.innerWidth, h = window.innerHeight; if (n < 2) return this.own[0]; if (n === 2) return this.own[(w > h ? x > w / 2 : y < h / 2) ? 1 : 0]; if (n === 3 && y < h / 2) return this.own[2]; return this.own[(x > w / 2 ? 1 : 0) + (y < h / 2 ? 2 : 0)]; }
  /** Where the pads wait when nobody touches them. */
  rest(k) { const n = this.own.length, w = window.innerWidth, h = window.innerHeight, m = 74; if (n === 2) return w > h ? [k ? w - m - 14 : m + 14, h - m - 8] : k ? [w / 2, m + 118] : [w / 2, h - m - 12]; const top = w > h ? m + 62 : m + 112; return [n === 3 && k === 2 && w <= h ? w / 2 : k % 2 ? w - m : m, k < 2 ? h - m - 10 : top]; }
  /** On the screen to the right and down: which way is that on the mountain? */
  turn(x, y) { return this.view.quarter ? { x: -y, z: x } : { x: -x, z: -y }; }
  dash(i, to = null) { if (i === undefined || !this.playing(i)) return; const p = this.F.T.now.s[i]; if (p.cool > EARLY) { sfx.tick(); this.view.nope(i); return; } this.dashes.set(i, { till: 0, to }); this.dashed = true; }
  playing(i) { const F = this.F, p = F && F.T.now.s[i]; return !!p && !p.fell && !this.outs.has(i) && !this.closed && !this.demo; }
  bind() {
    const cv = this.view.canvas, live = () => this.active && !this.demo && this.S && !this.closed, up = (e, off) => { const q = this.fingers.get(e.pointerId); if (!q) return; this.fingers.delete(e.pointerId); if (off || q.done || q.far >= SLOP || e.timeStamp - q.t > TAP) return; let to = null; if (this.own.length === 1) { const a = this.view.pick(e.clientX, e.clientY), m = this.men[q.i]; if (a && m && Math.hypot(a.x - m.x, a.z - m.z) > 0.8) to = [a.x - m.x, a.z - m.z]; } this.dash(q.i, to); };
    cv.addEventListener('pointerdown', (e) => {
      if (!live()) return; $('emotes').hidden = true; try { cv.setPointerCapture(e.pointerId); } catch { /* it has already gone */ } const i = this.zone(e.clientX, e.clientY); if (i === undefined) return; if (this.outs.has(i) && this.lobs(i)) return this.lob(e.clientX, e.clientY, i);
      const q = { i, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY, t: e.timeStamp, at: performance.now(), far: 0, done: false }; q.done = this.second(q); this.fingers.set(e.pointerId, q); if (q.done) this.dash(i);
    });
    cv.addEventListener('pointermove', (e) => { const q = this.fingers.get(e.pointerId); if (!q || q.done) return; q.x = e.clientX; q.y = e.clientY; const dx = q.x - q.ox, dy = q.y - q.oy, d = Math.hypot(dx, dy); q.far = Math.max(q.far, d); this.trail(q, dx, dy, d); });
    cv.addEventListener('pointerup', (e) => up(e)); for (const n of ['pointercancel', 'lostpointercapture']) cv.addEventListener(n, (e) => up(e, true));
    this.dashEl.addEventListener('pointerdown', (e) => { e.preventDefault(); if (live()) { this.dash(this.own[0]); this.dashEl.classList.add('on'); } }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) this.dashEl.addEventListener(n, () => this.dashEl.classList.remove('on')); this.dashEl.addEventListener('click', (e) => { if (!e.detail && live()) this.dash(this.own[0]); this.dashEl.blur(); });
    window.addEventListener('keydown', (e) => { if (!live() || /INPUT/.test(e.target.tagName || '') || !/^(Arrow|Space|Enter|Shift|Key[WASD])/.test(e.code)) return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.repeat) return; this.keys.add(e.code); const two = this.own.length > 1; if (e.code === 'Space') this.dash(this.own[two ? 1 : 0]); else if (two && /^(Enter|ShiftRight)$/.test(e.code)) this.dash(this.own[0]); });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code)); window.addEventListener('blur', () => { this.keys.clear(); this.fingers.clear(); });
    window.addEventListener('resize', () => { if (this.active && this.S) { this.view.face(this.L); this.layout(); } });
  }
  /** A finger comes down: does one thumb steer already? Then this one dashes at once. */
  second(q) { return [...this.fingers.values()].some((f) => f.i === q.i && !f.done); }
  /** Whoever is out throws something at the place that is tapped, unless the phone is shared: then everybody taps everywhere. */
  lobs() { return this.own.length === 1; }
  /** The middle of the thumb comes along when the thumb goes far. */
  trail(q, dx, dy, d) { if (d > TRAIL) { q.ox = q.x - (dx / d) * TRAIL; q.oy = q.y - (dy / d) * TRAIL; } }
  /** Which way one of ours leans, and how hard. */
  lean(i) {
    let x = 0, y = 0; for (const q of this.fingers.values()) if (q.i === i && !q.done) { const dx = q.x - q.ox, dy = q.y - q.oy, d = Math.hypot(dx, dy); if (d > DEAD) { const v = Math.min(1, 0.15 + (0.85 * (d - DEAD)) / (FULL - DEAD)); x = (dx / d) * v; y = (dy / d) * v; } }
    if (!x && !y) { const n = this.own.indexOf(i), two = this.own.length > 1, on = (a, b) => (n === 0 && this.keys.has(a)) || ((two ? n === 1 : true) && this.keys.has(b)); x = (on('ArrowRight', 'KeyD') ? 1 : 0) - (on('ArrowLeft', 'KeyA') ? 1 : 0); y = (on('ArrowDown', 'KeyS') ? 1 : 0) - (on('ArrowUp', 'KeyW') ? 1 : 0); const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } }
    if (x || y) this.slid = true; return this.turn(x, y);
  }
  /** The thumb of one of ours at tick t, as the film wants it. */
  press(i, t, late = false) {
    const p = this.F.T.now.s[i]; if (!p || p.fell || this.outs.has(i)) return; if (this.want) return this.F.press(i, t, this.want(i, t)); const a = this.lean(i); let w = thumb(a.x, a.z); const d = this.dashes.get(i);
    if (d && !late) { /* or on a slow phone the dash is over before you have seen it */ if (!d.till) d.till = t + EARLY + 4; if (t > d.till) this.dashes.delete(i); else if (p.cool <= 1 && !p.wind) { if (d.to) { const l = Math.hypot(...d.to); w = thumb(d.to[0] / l, d.to[1] / l); } w += DASH; this.dashes.delete(i); this.now1 = true; } }
    this.F.press(i, t, w);
  }
  /** Out, but not out of the game: a big snowball, over the place you tap. */
  lob(x, y) { const i = this.own[0], at = this.now(); if (at < this.threw + THROW || left(this.F.T.now) < 2) return sfx.tick(); const p = this.view.pick(x, y); if (!p) return; const from = this.view.seat(i); this.threw = at; this.view.mark(p.x, p.z); this.send(this.S.players[i].id, { t: 'roll', n: this.S.n, x: p.x, z: p.z, fx: from.x, fz: from.z }); this.status(); }

  // ---------- every frame ----------
  frame(dt) {
    const S = this.S; if (!S) return this.view.frame(dt, {}); if (this.fresh && !--this.fresh) { this.view.settle(); this.here(); } const F = this.F, at = performance.now(); if (!this.closed && !this.hold && !this.wait) F.sync(at, F.tick(at) < -30); const now = this.now(), ms = this.clock();
    if (this.beeps && ms < 0 && Math.ceil(-ms / 1000) < this.beeps) { this.beeps = Math.ceil(-ms / 1000); if (this.beeps <= 3 && this.beeps > 0) { this.banner(String(this.beeps), ''); this.constructor.sounds.count(); } } if (this.beeps && ms >= 0 && !this.fresh) { this.beeps = 0; if (ms < 1500) { this.banner(this.constructor.words.go, ''); this.constructor.sounds.go(); } this.status(); }
    if (now >= 0 && !this.closed) F.run(at, (i, t, late) => this.press(i, t, late)); F.ease(dt); if (!this.closed) this.speak(at);
    this.events(now); const g = this.picture(dt, now, at); this.view.frame(dt, g); this.sticks(); this.noise(g, now);
    if (this.ending > 0 && (this.ending -= dt) <= 0) this.finishUp(); if (this.told !== undefined && at - this.told > 200) { this.told = at; this.status(); if (!this.cardEl.hidden) this.foot(true); }
  }
  /** Who is where in this picture: where the film has them, and a little beside that when it has just been corrected. */
  picture(dt, now, at) {
    const S = this.S, F = this.F, T = F.T; let show = this.closed ? T.now.t : clamp(now, 0, F.ran), f = this.closed ? 1 : F.part(at), past = null, next = null;
    // The last bump of a round, slowly. Only the picture: the clock goes on, and the picture catches up.
    if (this.slow) { const k = this.slow; k.t += dt; if (k.t < 0.75) k.behind = Math.min(26, k.behind + dt * TPS * 0.68); else k.behind -= dt * TPS * 0.9; if (k.behind <= 0 || this.closed) this.slow = 0; else { show = now - k.behind; past = T.back(Math.floor(show)); next = T.back(Math.floor(show) + 1); f = show - Math.floor(show); } }
    const n = T.now.s, w = T.was.s; for (const m of this.men) {
      if (!m) continue; const p = n[m.i], q = w[m.i], o = F.off[m.i], j = m.i * 4; if (past && next) { m.x = past[j] + (next[j] - past[j]) * f; m.z = past[j + 1] + (next[j + 1] - past[j + 1]) * f; m.vx = next[j + 2]; m.vz = next[j + 3]; } else { m.x = q.x + (p.x - q.x) * f + o.x; m.z = q.z + (p.z - q.z) * f + o.z; m.vx = this.closed ? 0 : p.vx; m.vz = this.closed ? 0 : p.vz; }
      const mine = this.own.includes(m.i) && !this.closed && now >= -200 && !p.fell; let l = null; if (mine) l = this.lean(m.i); m.lx = l ? l.x : p.w && !this.closed ? this.aim(p, 0) : 0; m.lz = l ? l.z : p.w && !this.closed ? this.aim(p, 1) : 0; m.d = p.d; m.wind = p.wind; m.hot = p.hot; m.cool = p.cool; m.stun = this.closed ? 0 : p.stun; m.heavy = p.heavy; m.grip = p.grip; m.glove = p.glove; m.fell = p.fell && show >= p.fell ? p.fell : 0; m.sure = this.outs.has(m.i) || !!this.closed; if (m.sure && !p.fell) m.sure = false;
    }
    const solo = this.own.length === 1 ? this.own[0] : -1, me = solo >= 0 ? this.men[solo] : null, g = this.g || (this.g = {}); return Object.assign(g, { S, L: this.L, tick: show, time: this.closed ? (this.shut = Math.max(this.shut || 0, T.now.t) + dt * TPS) : show, men: this.men, got: T.now.got, balls: this.balls, tx: T.now.tx, tz: T.now.tz, lead: clamp((this.clock() + 4300) / 3000, 0, 1), watch: me && !(this.closed && me.fell) && !(me.fell && show - me.fell > 1.6 * TPS) ? solo : -1, crowd: this.own.length !== 1, pads: this.own.length > 1 ? this.own.length : 0, slow: this.slow ? 1 : 0, closed: !!this.closed });
  }
  aim(p, z) { const a = ((p.d * 2 * Math.PI) / 64), v = (((p.w - 1) >> 6) + 1) / 8; return (z ? Math.cos(a) : Math.sin(a)) * v; }
  /** Tells the referee about our thumbs: at once when something changed, and now and then because he wants to know that we are still here. */
  speak(at) {
    const F = this.F, S = this.S; if (!this.own.length || this.wait) return; const t = F.tick(at); let news = this.now1; for (const i of this.own) { const l = F.out[i], q = l[l.length - 1]; if (q && q[0] !== F.sent[i]) news = true; } const gap = at - (this.sent || 0); if (gap < (news ? (this.now1 ? 0 : SEND) : t < 0 ? 150 : 100) && gap >= 0) return;
    this.sent = at; this.now1 = false; for (const i of this.own) { const l = F.out[i], q = l[l.length - 1]; F.sent[i] = q && q[0]; this.send(S.players[i].id, { t: 'th', n: S.n, s: this.start, at: Math.round(t * 10) / 10, l: F.word(i, F.ran) }, true); }
  }
  /** What happened in the film since the last picture, once each. */
  events(now) {
    const F = this.F; if (!F.ev.length) return; for (const e of F.ev.splice(0)) {
      const [what, t, a, b] = e, key = what + a + (what === 'bump' ? ',' + b : ''), was = this.heardOf.get(key); if (t < now - 24 || (was !== undefined && Math.abs(t - was) < ONCE[what])) continue; this.heardOf.set(key, t); const v = this.view, mine = this.own.includes(a), m = this.men[a], near = this.loud(m);
      if (what === 'duck') { v.duck(a); sled.duck(mine ? 1 : 0.35 * near); } else if (what === 'launch') { v.launch(a); sled.dash(mine ? 1 : 0.5 * near); if (mine) buzz(15); }
      else if (what === 'bump') { const hard = clamp((e[4] - 0.8) / 9, 0, 1), us = mine || this.own.includes(b); v.bump(a, b, hard, e[5], e[6], us); if (hard > 0.42) sled.crash((us ? 0.55 : 0.3 * near) + hard * 0.5 * (us ? 1 : near)); else if (hard > 0.03) sled.bump((us ? 0.3 : 0.12 * near) + hard); if (us && hard > 0.15) buzz(Math.round(20 + hard * 50)); if (hard > 0.3) this.lastBump(t, a, b); }
      else if (what === 'man') { v.boing(b, a, mine); sled.boing(mine ? 1 : 0.5 * near); if (mine) buzz(30); }
      else if (what === 'ball') { v.hit(a, mine); sled.crash(mine ? 1 : 0.5 * near); if (mine) buzz(60); }
      else if (what === 'gift') { const kind = b; v.gift(kind, a, e[4], e[5], mine); sled[kind](mine ? 1 : kind === 'gust' ? 0.8 : 0.4); if (mine) buzz(20); if (this.demo) continue; if (mine && this.own.length === 1) this.banner(...GOOD[kind]); else if (mine || kind === 'gust') this.toast(`${this.S.players[a].name}: ${GOOD[kind][0].replace('!', '')}`, this.S.players[a].color); }
      else if (what === 'fell') { v.over(a, mine); sled.fall(mine ? 1 : 0.6); }
    }
  }
  /** Two left, a hard bump, and one of them is not going to stop in time: that deserves a good look. */
  lastBump(t, a, b) {
    const T = this.F.T, S = T.now; if (this.slow || this.demo || left(S) !== 2 || S.s[a].fell || S.s[b].fell) return; for (const i of [a, b]) { const p = S.s[i], v = Math.hypot(p.vx, p.vz); if (v > 5.2 && !ground(this.L, p.x + p.vx * 0.42, p.z + p.vz * 0.42, t + 30)) { this.slow = { t: 0, behind: 0.01 }; this.view.zoom = 1; return; } }
  }
  /** How loud something is here. */
  loud(s) { if (this.demo) return 0.35; if (!s) return 0.5; const l = this.own.map((i) => this.men[i]).filter((k) => k && !k.fell); if (!l.length) return 0.6; const d = Math.min(...l.map((k) => Math.hypot(k.x - s.x, k.z - s.z))); return clamp(1.15 - d / 13, 0.2, 1); }
  /** What goes on all the time: runners on the ice, and pieces that rumble and fall. */
  noise(g, now) {
    let v = 0; for (const i of this.own) { const m = this.men[i]; if (m && !m.fell && !this.closed) v = Math.max(v, Math.hypot(m.vx, m.vz)); } sled.slide(now > 0 && !this.demo ? clamp(v / 7, 0, 1) : 0); if (now < 0 || this.closed) return;
    for (const m of this.men) if (m && m.fell && now - m.fell > 52 && !this.fell.has(m.i)) { this.fell.add(m.i); if (now - m.fell < 90) sled.poof(this.own.includes(m.i) ? 1 : 0.45); }
    let shaking = 0, drop = 0; for (const p of this.L.pieces) { const k = p.fall - now; if (k > SHAKE - 4 && k <= SHAKE) shaking++; if (k > -4 && k <= 0) drop++; } const t = performance.now(); if (shaking && t - (this.shook || 0) > 500) { this.shook = t; sled.creak(0.5); } if (drop && t - (this.dropped || 0) > 300) { this.dropped = t; sled.crumble(Math.min(1, 0.4 + drop * 0.12)); }
    if (!this.warned && now > this.L.pieces.reduce((a, p) => Math.min(a, p.fall), 1e9) - SHAKE) { this.warned = true; setHurry(1.08); if (!this.demo && this.S.r < 1) this.toast('The edge is crumbling!', 3); }
  }

  // ---------- on the screen ----------
  layout() {
    const S = this.S, solo = this.own.length === 1, alive = solo && this.playing(this.own[0]); this.dashEl.hidden = !alive; this.box.classList.toggle('many', this.own.length > 1); $('clock').hidden = true; $('round').textContent = `Round ${S.r + 1}/${S.rounds}`;
    this.pads.forEach(({ p, n: name }, k) => { const i = this.own[k], on = i !== undefined && this.playing(i); p.hidden = !on; if (!on) return; const q = S.players[i]; p.style.setProperty('--c', css(COLORS[q.color % 8].hex)); name.textContent = solo ? '' : q.name; p.classList.toggle('solo', solo); });
  }
  /** How long until the next dash. */
  gauge() { const c = this.F.T.now.s[this.own[0]].cool, k = c <= 0 ? 1 : 1 - Math.min(c, COOL) / COOL, s = k.toFixed(2); if (s !== this.filled) { this.filled = s; this.dashEl.style.setProperty('--k', s); this.dashEl.classList.toggle('full', k >= 1); } }
  /** The ring under your thumb. */
  sticks() {
    const solo = this.own.length === 1, alive = solo && this.playing(this.own[0]), z = this.constructor.stick; if (alive === this.dashEl.hidden) this.dashEl.hidden = !alive; if (alive) this.gauge();
    this.pads.forEach(({ p, k }, n) => { const i = this.own[n]; if (p.hidden) return; if (i === undefined || !this.playing(i)) { p.hidden = true; return; } let f = null; for (const q of this.fingers.values()) if (q.i === i && !q.done) f = q; const on = !!f && (f.far > DEAD || performance.now() - f.at > 120), at = f && on ? [f.ox, f.oy] : solo ? null : this.rest(n); p.classList.toggle('on', on); p.style.visibility = at ? '' : 'hidden'; if (!at) return; p.style.transform = `translate(${at[0].toFixed(1)}px,${at[1].toFixed(1)}px)`; let x = 0, y = 0; if (on) { const d = Math.hypot(f.x - f.ox, f.y - f.oy) || 1, v = Math.min(FULL, d * z); x = ((f.x - f.ox) / d) * v; y = ((f.y - f.oy) / d) * v; } k.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; });
    const show = alive && !this.slid && !this.fingers.size && !matchMedia('(pointer: fine)').matches && this.now() > -170; if (this.hint.hidden === show) this.hint.hidden = !show;
  }
  chips() {
    const S = this.S; if (this.demo) return; const l = S.on.slice().sort((a, b) => S.scores[b] - S.scores[a] || a - b), box = $('chips'); box.replaceChildren(...l.map((i) => { const p = S.players[i], c = el('div', 'chip' + (this.own.includes(i) ? ' me' : '') + (this.outs.has(i) ? ' dead' : '')); c.style.setProperty('--c', css(COLORS[p.color % 8].hex)); c.style.setProperty('--hp', '100%'); c.append(el('span', '', S.scores[i]), el('b', '', p.name)); return c; }));
  }
  status() {
    const S = this.S, e = $('status'); if (!S || this.demo) { e.hidden = true; return; } const solo = this.own.length === 1, me = solo ? this.own[0] : -1, on = this.own.some((i) => this.playing(i)), now = this.now(), wait = Math.ceil((this.threw + this.constructor.rest - now) / TPS); let text = '';
    if (this.closed || !this.cardEl.hidden) text = ''; else if (this.hold && this.hold.who.length) text = `Waiting for ${names(this.hold.who.map((i) => S.players[i].name))}`; else if (on) text = this.teach(now);
    else if (solo && this.outs.has(me) && now - this.F.T.now.s[me].fell > 1.8 * TPS && left(this.F.T.now) > 1) text = this.idle(wait); else if (!this.own.length && this.seats.size) text = S.players.some((p) => this.seats.has(p.id)) ? `Now: ${names(S.on.filter((i) => !S.players[i].bot).map((i) => S.players[i].name))}` : 'You are in the next round';
    if (text !== this.said) { this.said = text; e.textContent = text; } e.hidden = !text; e.classList.toggle('sl-high', solo ? !this.dashEl.hidden : on && window.innerHeight > window.innerWidth); this.dashEl.classList.toggle('try', on && !this.dashed && this.slid && now > 3 * TPS);
  }
  /** What somebody who has not done it yet should know, and what whoever is out can do. */
  teach(now) { const two = this.own.length > 1, keys = matchMedia('(pointer: fine)').matches; if (!this.slid) return two ? 'Drag in your corner to slide, tap to dash' : keys ? 'Arrow keys slide, space dashes' : 'Drag anywhere to slide'; return !this.dashed && now > 3 * TPS ? (two ? 'Tap in your corner to dash' : 'Dash! Bump them off the mountain') : ''; }
  idle(wait) { return wait > 0 ? 'Making a new snowball…' : 'Tap the mountain to roll a snowball over it'; }
  /** Who is still up there. */
  praise() {
    const S = this.S, l = S.last, most = Math.max(...l.on.map((i) => S.got[i])), best = l.on.filter((i) => S.got[i] === most), up = l.on.filter((i) => !l.fell[i]), W = this.constructor.words; for (const i of up) this.view.cheer(i); if (this.demo) return; setHurry(1);
    if (up.length === 1) this.banner(`${S.players[up[0]].name} ${W.king}!`, ''); else if (up.length) this.banner(W.still, names(up.map((i) => S.players[i].name))); else this.banner(W.gone, best.length < l.on.length ? `${names(best.map((i) => S.players[i].name))} did best` : ''); if (up.some((i) => this.own.includes(i)) || !this.own.length) sfx.tada(); else sfx.lock(); this.layout();
  }
  finishUp() {
    const S = this.S; if (!S) return; if (this.closed === 'card') return this.showCard(); if (this.closed !== 'over') return; this.closed = 'done'; const best = Math.max(...S.scores), top = S.players.filter((_, i) => S.scores[i] === best); this.banner(top.length > 1 ? 'A tie!' : `${top[0].name} wins!`, many(best, 'point')); if (!this.demo) sfx.win(); this.view.party(); setTimeout(() => { if (this.S === S) this.on.over(); }, 1700);
  }
  showCard() {
    if (this.demo) return; $('banner').hidden = true; $('toasts').replaceChildren(); const S = this.S, l = S.last, sheet = el('div', 'sheet'), t = el('table', ''), order = S.players.map((_, i) => i).sort((a, b) => S.scores[b] - S.scores[a] || a - b), up = l.on.filter((i) => !l.fell[i]), most = Math.max(...l.on.map((i) => S.got[i])), best = up.length === 1 ? up : l.on.filter((i) => S.got[i] === most); this.status();
    for (const i of order) { const p = S.players[i], r = el('tr', this.seats.has(p.id) ? 'mine' : ''), th = el('th', '', p.name), was = l.on.includes(i); r.style.setProperty('--c', css(COLORS[p.color % 8].hex)); r.append(th, el('td', 'why', !was ? '' : (l.ko[i] ? '💥'.repeat(Math.min(3, l.ko[i])) + (l.ko[i] > 3 ? l.ko[i] : '') : '') + (l.fell[i] ? '' : '👑')), el('td', 'got', was && S.got[i] ? `+${S.got[i]}` : ''), el('td', 'sum', String(S.scores[i]))); t.append(r); }
    sheet.append(el('h2', '', best.length === l.on.length ? 'All at once!' : best.length === 1 ? `${S.players[best[0]].name} ${l.fell[best[0]] ? 'did best' : this.constructor.words.king}` : `${names(best.map((i) => S.players[i].name))} share it`), t); this.footEl = el('div', 'sl-foot'); sheet.append(this.footEl); this.cardEl.replaceChildren(sheet); if (this.cardEl.hidden) this.cardAt = performance.now(); this.cardEl.hidden = false; this.footed = ''; this.foot();
  }
  foot(tick) {
    if (this.cardEl.hidden || !this.footEl) return; const S = this.S, ids = S.players.filter((p) => this.seats.has(p.id)).map((p) => p.id), left1 = this.until ? Math.max(0, Math.ceil((this.until - performance.now()) / 1000)) : 0, done = ids.length > 0 && ids.every((id) => this.ready.has(id)), last = S.h + 1 >= S.groups.length, next = last ? (S.groups.length > 1 ? `Round ${S.r + 2}` : 'Next round') : `Next: ${names(S.groups[S.h + 1].filter((i) => !S.players[i].bot).map((i) => S.players[i].name))}`, key = `${done}${ids.length}${next}`;
    if (key !== this.footed) { this.footed = key; this.secs = el('small', ''); if (!ids.length) this.footEl.replaceChildren(this.secs); else if (done) this.footEl.replaceChildren(el('p', '', 'Waiting for the others…'), this.secs); else { const b = el('button', 'big green', next); b.type = 'button'; b.onclick = (e) => { if (e.timeStamp - this.cardAt < 400) return; /* that was still meant for the sled */ sfx.tap(); for (const id of ids) this.send(id, { t: 'ready', n: S.n }); this.ready = new Set([...this.ready, ...ids]); this.foot(); }; this.footEl.replaceChildren(b, this.secs); } } else if (!tick) return; this.secs.textContent = left1 ? `goes on in ${left1} s` : '';
  }
  /** For the results: who got the most of what. */
  awards(k, t, h) { const aw = []; if (k) aw.push(['Best bumper', k[1], `bumped off ${k[0]}`]); if (t) aw.push(['Longest on top', t[1], `${Math.round(t[0] / TPS)} seconds`]); if (h && h[0] > 9) aw.push(['Bumper car', h[1], many(h[0], 'bump')]); return aw; }
  summary() {
    const S = this.S, l = S.players.map((p, i) => ({ p, i, score: S.scores[i], note: S.wins[i] ? `${many(S.wins[i], 'round')} won` : '' })).sort((a, b) => b.score - a.score), top = l.filter((r) => r.score === l[0].score), most = (key) => { const q = S.players.map((p, i) => [S[key][i], p]).sort((a, b) => b[0] - a[0]); return q[0][0] > 0 && (!q[1] || q[0][0] > q[1][0]) ? q[0] : null; };
    return { title: top.length > 1 ? (top.length === l.length ? 'A tie!' : `${names(top.map((r) => r.p.name))} share it!`) : `${top[0].p.name} wins!`, rows: l.map(({ p, note, score }) => ({ p, note, score })), awards: this.awards(most('kos'), most('time'), most('hits')), again: null };
  }
}
