// The snowball fight on this device. Hold a finger anywhere: you come up from behind your wall and aim. Let go: you throw, and duck. Two buttons run to
// the next place. All of that happens right here, in the very next picture; the referee hears about it. Whether a ball hits you is decided here as well.
import { $, el, clamp, EMOTES, Play } from '../play.js';
import { COLORS, css } from '../models.js';
import { sfx, buzz, setHurry, setMood, packToo } from '../audio.js';
import { TPS, DUCK, UP, THROW, RUN, SNOW, WIND, PACK, RELOAD, FOLLOW, DROP, BURIED, LEAST, TAP, SAFE, PLACES, KINDS, newMan, whereAt, running, spared, mends, sizeAt, launch, strike, crumble, goesOn, trace, sleighGone } from './sim.js';
import { thick, COUNT } from './host.js';
import { SIDES, table, winner, sum } from './score.js';
import { aimAt, foes } from './bot.js';
import { snow } from './sounds.js';
import { Seat, scoreOf } from './seat.js';
import { Storm } from './storm.js';
import { NAMES } from './fort.js';
import { fortTable } from './siege.js';

const BEAT = 1000 / TPS;
const HOPE = 70; // ticks: so long do we believe in a hole that the referee has not mentioned yet
const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

export class SnowFight extends Play {
  constructor(view, send, on) {
    super(view, send, on); Object.assign(this, { S: null, men: [], forts: [], at: [], balls: [], falls: [], sleigh: null, storm: null, k: 0, t0: 0, best: 0, start: 0, seen: 0, synced: 0, fresh: 0, gold: 0, me: [], learnt: { hold: 0, slide: 0, run: 0 }, ending: 0 });
    const b = (this.box = el('div', '')); b.id = 'snow'; b.hidden = true; this.pair = [new Seat(this), new Seat(this)]; this.card = el('div', 'sn-card'); this.card.hidden = true; b.append(...this.pair.map((s) => s.root), this.card); $('hud').append(b); this.keys();
    window.addEventListener('resize', () => { if (this.active && this.S) this.arrange(); });
  }
  enter() { super.enter(); this.box.hidden = false; $('chips').replaceChildren(); $('hud').classList.add('sn-hud'); }
  leave() { super.leave(); this.S = null; this.storm = null; setHurry(1); $('hud').classList.remove('sn-storm'); this.men = []; this.balls = []; this.box.hidden = true; for (const s of this.pair) s.drop(); $('hud').classList.remove('sn-hud', 'sn-flat', 'sn-two', 'sn-bell'); $('chips').replaceChildren(); $('status').hidden = $('clock').hidden = true; }
  speaker() { const S = this.S; return S && this.me.length ? S.players[this.me[0]].id : [...this.seats][0]; }

  // ---------- what the referee says ----------
  handle(m) {
    if (m.t === 'start' || m.t === 'snap' || m.t === 'round') return this.begin(m); const S = this.S; if (!S) return;
    if (m.t === 'emote') { this.view.say(m.id, EMOTES[m.k] || EMOTES[0]); sfx.bloop(); return; } if (m.n !== S.id || m.r !== S.r) return;
    if (m.t === 'go') this.timed(m); else if (m.t === 'ev') { this.heard(m.at); for (const e of m.l) if (HAPPENS[e.e]) HAPPENS[e.e].call(this, e, S); } else if (m.t === 'w') this.news(m);
  }
  /** Everything there is to know. What the referee says goes, also about ourselves: something we told him may never have arrived. */
  begin(m) {
    const q = JSON.parse(JSON.stringify(m)), old = this.S, S = (this.S = q.S), same = !!old && old.id === S.id && old.r === S.r && m.t !== 'start'; // a copy: on the host's own phone this is the referee's notebook
    S.phase = q.phase; S.base = q.base; S.hold = q.wait ? { at: q.clock, who: q.wait } : null; S.until = q.left === null || q.left === undefined ? 0 : performance.now() + q.left; if (m.t !== 'round') this.setClock(q);
    this.forts = q.forts; this.at = q.at; this.gold = q.gold; this.sleigh = q.sleigh; this.falls = q.falls; const was = same ? this.men : [];
    this.men = q.men.map((l, i) => { const o = was[i], n = l ? thick(l, newMan()) : { ...newMan(), out: true, now: 0 }; n.b = S.players[i].boost || 0; n.sure = n.wall.slice(); n.hopes = []; if (o && !o.out) { n.ready = o.ready || 0; n.yaw = this.me.includes(i) ? o.yaw : n.yaw; n.pitch = this.me.includes(i) ? o.pitch : n.pitch; } return n; });
    if (!S.fort) this.storm = null; else { if (!this.storm || !same) this.storm = new Storm(this); if (!this.demo) packToo('fort'); this.storm.begin(q, same); } $('hud').classList.toggle('sn-storm', !!S.fort); this.balls = q.balls.map((b) => ({ ...b, seen: b.k })); this.me = S.players.map((p, i) => i).filter((i) => this.seats.has(S.players[i].id) && !this.men[i].out && !S.players[i].bot); this.k = Math.ceil(this.clock() / BEAT); for (const b of this.balls) { while (b.seen < this.k && !b.done) { const h = strike(this.F, b, ++b.seen); if (h && !(h.what === 'block' && goesOn(b))) b.done = true; } } // where they are by now
    const on = !!S.fort && !!old && old.id === S.id && ['on', 'back'].includes(S.fort.why); /* the same people, a bit further on */ if (!same) { this.beeps = 4; for (const i of this.me) this.look(i); this.view.fresh(on); if (m.t === 'start') this.shown = null; }
    this.view.square(S, this.forts, this.at, this.men, this.me); this.arrange(); for (const s of this.pair) if (s.i >= 0) s.again();
    this.fresh = 3; if (typeof document !== 'undefined' && document.visibilityState === 'hidden') this.here(); $('banner').hidden = true; this.cards(m.t === 'round'); this.scores();
    if (m.t === 'round' && !this.demo) this.rung(); if (S.phase === 'over') { if (m.t === 'round') this.ending = S.fort ? (S.fort.won ? 9 : 6.5) : 4.2; else if (!same || !(old && old.phase === 'over')) this.on.over(); }
  }
  /** Look at the nearest of the others to begin with. */
  look(i) { if (this.storm) { this.men[i].yaw = 0; this.men[i].pitch = 0.2; return; } const list = foes(this.F, i), o = this.forts[i]; let best = null; for (const j of list) { const f = this.forts[j], a = aimAt(o, 0, f.x, 1.5, f.z); if (!best || Math.abs(a.yaw) + a.far * 0.02 < Math.abs(best.yaw) + best.far * 0.02) best = a; } if (best) { this.men[i].yaw = best.yaw; this.men[i].pitch = best.pitch + 0.05; } }
  /** This phone shows the square: we can start. */
  here() { this.fresh = 0; const S = this.S; if (!S || this.demo) return; if (S.phase === 'grid') for (const i of this.me) this.send(S.players[i].id, { t: 'here', n: S.id }); }
  get F() { const F = { forts: this.forts, men: this.men, sides: this.S.sides ? this.S.players.map((p) => p.t) : null, at: this.at, sleigh: this.sleigh, balls: this.balls, falls: this.falls }; return this.storm ? this.storm.more(F) : F; }
  get end() { return this.storm ? this.storm.end : this.S.secs * TPS; }
  /** Are we throwing? */
  live(k = this.k) { const S = this.S; return !!S && S.phase === 'play' && !S.hold && (k <= this.end || !!this.gold); }

  // ---------- the clock ----------
  clock() { const S = this.S; return S.phase === 'pass' ? S.base * BEAT - COUNT : S.hold ? S.hold.at : performance.now() - this.t0; }
  setClock(m) { this.t0 = this.best = performance.now() - m.clock; this.start = m.s; this.seen = this.synced = 0; }
  heard(at) { this.best = Math.min(this.best, performance.now() - at); }
  /** Whatever arrives has been on its way for a while, so the quickest message ever says best what time it is. */
  sync() { const p = performance.now(), gone = Math.min(1000, p - (this.synced || p)), late = this.t0 - this.best; this.synced = p; this.seen += gone; if (late > 0) this.t0 = this.seen < 1500 || late > 1500 ? this.best : Math.max(this.best, this.t0 - gone * Math.min(0.25, Math.max(0.06, late / 3000))); }
  timed(m) {
    const S = this.S, was = S.phase; if (m.s !== this.start || S.hold) this.setClock(m); else this.heard(m.clock); S.phase = m.phase; S.base = m.base; S.hold = m.w ? { at: m.clock, who: m.w } : null; if (this.k > this.clock() / BEAT + 30) this.k = Math.ceil(this.clock() / BEAT); if (was !== m.phase || m.phase === 'pass') this.cards();
  }
  /** Twice a second: everything, in case something got lost. Of ourselves we know better what we are doing. */
  news(m) {
    this.heard(m.at); for (const [i, y, q] of m.a) { const o = this.men[i]; if (o && !this.me.includes(i)) { o.yaw = y / 1000; o.pitch = q / 1000; } } if (m.z && this.storm) this.storm.news(m.z); if (!m.m) return; if (m.g && !this.gold) HAPPENS.gold.call(this, { k: m.g }); let redo = false;
    m.m.forEach((l, i) => {
      const o = this.men[i]; if (!l || !o || o.out) return; const n = thick(l, { ...newMan(), n: 0 }); if (!o.hopes.length) o.sure = n.wall; o.tree = n.tree; o.pile = n.pile; o.away = n.away; if (n.now !== o.now) { o.now = n.now; redo = true; } if (!this.me.includes(i)) { if (n.act !== o.act || n.k !== o.k) { if (n.act === SNOW && o.act !== SNOW) this.view.buried(i, -1); else if (o.act === SNOW && n.act !== SNOW) this.view.freed(i); } Object.assign(o, { act: n.act, k: n.k, p: n.p, from: n.from, until: n.until, safe: n.safe, load: n.load }); } else if (!o.spent || this.k - o.spent > 90) o.load = n.load; this.wall(i);
    }); if (redo) this.scores();
  }

  // ---------- walls ----------
  /** What stands of wall i: what the referee says, less what we have just seen fall. Shows whatever changed. */
  wall(i, b = null) {
    const m = this.men[i]; m.hopes = m.hopes.filter((h) => this.k - h.k < HOPE); let w = m.sure; for (const h of m.hopes) w = crumble(w, h.b, h.c).wall; const old = m.wall; m.wall = w.slice();
    for (let c = 0; c < w.length; c++) if (w[c] < old[c]) this.view.fall(i, c, old[c] - w[c], b); else if (w[c] > old[c]) { this.view.mend(i, c); if (this.me.includes(i)) snow.pat(); }
  }

  // ---------- one tick ----------
  step(k) {
    const live = this.live(k); for (const i of this.me) this.act(i, k, live); if (this.storm) this.storm.step(k); const F = this.F;
    for (const b of this.balls) while (b.seen < k && !b.done) { const h = strike(F, b, ++b.seen); if (h) this.lands(b, h, b.seen); } if (this.balls.some((b) => b.done)) this.balls = this.balls.filter((b) => !b.done);
    for (const f of this.falls) if (f.at === k) { this.view.dropped(f.i); if (!this.demo) snow.flump(this.loud(f.i)); for (const i of this.me) if (f.i === i && this.men[i].p === this.at[i] && !running(this.men[i], k) && !spared(this.men[i], k)) this.ouch(i, f.by, null, k); } this.falls = this.falls.filter((f) => f.at > k - 60);
    if (this.sleigh && sleighGone(this.sleigh, k)) this.sleigh = null;
    if (k === this.end + 1 && !this.gold && !this.storm) { snow.bell(); for (const s of this.pair) s.tell(''); }
  }
  /** What our own people do by themselves: come up when a finger is waiting, throw as soon as the ball is ready, dig themselves out. */
  act(i, k, live) {
    const m = this.men[i], s = this.seatOf(i); if (!s) return;
    if (m.act === SNOW) { if (k >= m.until) { this.be(i, DUCK, k); m.safe = k + SAFE; this.view.freed(i); snow.free(); buzz(30); s.free(); } return; }
    if (m.act === THROW && k - m.k >= FOLLOW + DROP) { m.act = DUCK; m.k = k; } else if (m.act === RUN && !running(m, k)) { m.act = DUCK; m.k = k; }
    const c = mends(m, k); if (c >= 0) { m.sure[c]++; m.pile--; this.wall(i); }
    if (m.act === DUCK && live && (s.held || s.tapped)) { this.be(i, UP, k); snow.pop(); if (!s.held) m.want = true; s.tapped = false; }
    if (m.act === UP && m.want && k >= m.k + WIND && k >= m.ready) this.throw_(i, k);
    if (m.act === UP && !live) { this.be(i, DUCK, k); m.want = false; }
  }
  seatOf(i) { return this.pair.find((s) => s.i === i); }
  /** Somebody of ours does something else from now on, and the referee hears of it. */
  be(i, act, k, more = {}) { const S = this.S, m = this.men[i]; m.act = act; m.k = k; this.send(S.players[i].id, { t: 'p', n: S.id, r: S.r, l: [act, k, m.p, m.from, Math.round(m.yaw * 1000), Math.round(m.pitch * 1000)], ...more }); }
  throw_(i, k) {
    const m = this.men[i], S = this.S, p = S.players[i], kind = m.load || 'snow', a = this.aim(i), b = launch(this.forts[i], whereAt(m, k), a.yaw, a.pitch, kind, sizeAt(k - m.k), k, i, m.n); for (const x of b) x.b = p.boost || 0;
    m.want = false; m.n += b.length; m.ready = k + RELOAD; if (m.load) { m.load = null; m.spent = k; } this.be(i, THROW, k, { b }); for (const x of b) this.balls.push({ ...x, seen: x.k }); this.view.thrown(i, kind); snow[kind === 'snow' ? 'throw' : kind](1); buzz(kind === 'snow' ? 12 : 40); this.learnt.hold++; const s = this.seatOf(i); if (s) s.after(kind);
  }
  /** Which way somebody of ours really throws: those who asked for help are pulled towards the nearest of the others. */
  aim(i) {
    const m = this.men[i], S = this.S; if (this.storm) return this.storm.aim(i); if (!this.helper.has(S.players[i].id) || (m.load && KINDS[m.load].rolls)) return m; let best = null, near = 0.2; const F = this.F, u = whereAt(m, this.k), kind = m.load || 'snow';
    for (const j of foes(F, i)) { const q = F.men[j]; if (spared(q, this.k + 20)) continue; const w = this.forts[j], x = w.x + w.c * whereAt(q, this.k), z = w.z - w.s * whereAt(q, this.k), a = aimAt(this.forts[i], u, x, 1.5, z, kind), d = Math.hypot(a.yaw - m.yaw, (a.pitch - m.pitch) * 0.6) - (q.act === UP ? 0.05 : 0); if (d < near) { near = d; best = a; } } return best || m;
  }
  /** A ball has reached something. */
  lands(b, h, k) {
    if (this.storm && this.storm.lands(b, h, k)) return; const v = this.view, i = h.i, l = this.loud(i), mine = this.me.includes(b.i);
    if (h.what === 'block') { const m = this.men[i]; m.hopes.push({ b, c: h.c, k }); this.wall(i, b); v.splat(h, b, 'wall'); if (goesOn(b)) { (b.past = b.past || []).push(i); snow.smash(l); const more = strike(this.F, b, k); if (more && more.what !== 'block') this.lands(b, more, k); } else { b.done = true; snow.thud(l, b.r / 1000); } if (this.me.includes(i)) { v.jolt(i, 0.35); buzz(15); } return; }
    b.done = true;
    if (h.what === 'man') { v.splat(h, b, 'man'); if (this.me.includes(i)) return this.ouch(i, b.i, b, k); snow.splat(mine ? 1 : l * 0.7); return; }
    if (h.what === 'gift') { v.popped(h); snow.gift(); if (this.sleigh) this.sleigh.got = true; return; }
    if (h.what === 'tree') { v.splat(h, b, 'tree'); snow.thud(l * 0.7, 0.1); return; }
    if (h.what !== 'gone') { v.splat(h, b, h.what); if (h.what === 'heap' || Math.random() < 0.5) snow.thud(l * 0.4, 0.1); }
  }
  /** One of ours is hit. We say so ourselves. */
  ouch(i, by, b, k, z = '') {
    const m = this.men[i], S = this.S, s = this.seatOf(i); Object.assign(m, { act: SNOW, k, until: k + Math.round(BURIED / (1 + (m.b || 0) / 130)), want: false }); this.send(S.players[i].id, { t: 'ow', n: S.id, r: S.r, k, ...(z ? { z } : b ? { b: b.id } : { f: 1 }) }); this.view.buried(i, by); this.view.jolt(i, 1); snow.hit(); buzz([60, 40, 110]); if (s) s.splash(by >= 0 && S.players[by], this.storm ? LESSON[z] || LESSON.ball : '');
  }
  /** Tapping gets the snow off sooner. */
  shake(i) { const m = this.men[i]; if (!m || m.act !== SNOW) return; m.until = Math.max(m.k + LEAST, m.until - TAP); this.view.shaken(i); snow.shake(); buzz(8); }
  run(i, dir) {
    const m = this.men[i], k = this.k; if (!m || !this.live()) return; if (m.act === SNOW) return this.shake(i); const to = clamp(m.p + dir, 0, PLACES - 1); if (to === m.p || m.act === THROW && k - m.k < FOLLOW) { if (to !== m.p) m.next = dir; else this.view.bump(i, dir); return; }
    m.from = m.p; m.p = to; m.want = false; this.be(i, RUN, k); snow.run(); buzz(10); this.learnt.run++;
  }

  // ---------- every picture ----------
  frame(dt) {
    const S = this.S; if (!S) return this.view.frame(dt, null); this.sync(); const now = this.clock() / BEAT, to = Math.ceil(now); if (S.phase === 'play' && !S.hold) { if (to - this.k > 400) this.k = to - 400; while (this.k < to) this.step(++this.k); } else if (S.phase === 'grid') this.k = Math.min(to, S.base);
    for (const i of this.me) { const m = this.men[i]; if (m.next && m.act !== THROW) { const d = m.next; m.next = 0; this.run(i, d); } }
    const p = performance.now(); if (this.fresh && this.view.waits !== true && --this.fresh === 0) this.here(); if (S.phase === 'play' && !this.demo) this.chat(p); if (this.ending) { this.ending -= dt; if (this.ending <= 0) { this.ending = 0; this.card.hidden = true; this.on.over(); } }
    const eyes = this.pair.filter((s) => s.i >= 0).map((s) => { const m = this.men[s.i], up = m.act === UP && this.live(), a = up ? this.aim(s.i) : m; let arc = null; if (up) { const b = launch(this.forts[s.i], whereAt(m, now), a.yaw, a.pitch, m.load || 'snow', sizeAt(now - m.k), Math.floor(now), s.i, 0); const F = this.F; arc = b.map((x) => { x.b = m.b || 0; const end = trace(F, x); if (this.storm) end.hot = this.storm.hot(end); return { b: x, end }; }); } return { i: s.i, rect: s.rect, arc, pack: up ? clamp((now - m.k - WIND) / (PACK - WIND), 0, 1) : 0, yaw: a.yaw, pitch: a.pitch, pal: m.pal !== undefined }; });
    this.view.frame(dt, { k: now, S, F: this.F, eyes, live: this.live(), rest: S.phase === 'rest' || S.phase === 'over', card: !this.card.hidden, gold: !!this.gold, left: this.storm ? this.storm.night(now) : 1 }); if (this.storm) this.storm.frame(now); for (const s of this.pair) if (s.i >= 0) s.frame(now, p); this.counting(now); this.timer(now);
  }
  /** Now and then a word to the referee: still here, and aiming that way. */
  chat(p) {
    const S = this.S; for (const i of this.me) { const m = this.men[i], id = S.players[i].id; if (m.act === UP && p - (m.told || 0) > 95) { m.told = p; const a = this.aim(i); this.send(id, { t: 'a', n: S.id, r: S.r, y: Math.round(a.yaw * 1000), q: Math.round(a.pitch * 1000) }, true); } if (p - (m.hi || 0) > 1000 || p < (m.hi || 0)) { m.hi = p; this.send(id, { t: 'hi', n: S.id, r: S.r }, true); } }
  }
  /** How loud something at wall i is here. */
  loud(i) { if (this.demo) return 0; if (!this.me.length) return 0.7; const o = this.forts[i], q = this.forts[this.me[0]]; if (!o || !q) return 0.5; return this.me.includes(i) ? 1 : clamp(1.05 - Math.hypot(o.x - q.x, o.z - q.z) / 26, 0.25, 1); }

  // ---------- what the screen says ----------
  /** One person: the whole screen. Two: half each. A phone that is held upright lies flat between them then, and the far half is upside down. */
  arrange() {
    const W = window.innerWidth, H = window.innerHeight, wide = W >= H, two = this.me.length > 1, flat = two && !wide, [a, b] = this.pair; this.flat = flat; $('hud').classList.toggle('sn-flat', flat); $('hud').classList.toggle('sn-two', two);
    a.sit(this.me.length ? this.me[0] : -1, !two ? { x: 0, y: 0, w: W, h: H } : flat ? { x: 0, y: H / 2, w: W, h: H / 2 } : { x: 0, y: 0, w: W / 2, h: H }, two); b.sit(two ? this.me[1] : -1, flat ? { x: 0, y: 0, w: W, h: H / 2, turn: true } : { x: W / 2, y: 0, w: W / 2, h: H }, two); this.scores();
  }
  scores() { const S = this.S; if (!S) return; if (this.storm) return this.chips(); const list = this.pair.filter((s) => s.i >= 0); for (const s of list.length ? list : [this.pair[0]]) s.score(scoreOf(S, this.men, s.i, this.gold)); this.chips(); }
  /** Everybody's points, for whoever has room for that: those who only watch, and those who play on their own. */
  chips() {
    const S = this.S, box = $('chips'), show = this.storm ? !this.me.length : this.me.length < 2 && (!S.sides || !this.me.length); if (!show) { if (box.children.length) box.replaceChildren(); return; }
    const list = S.players.map((p, i) => ({ p, i, n: this.men[i].now })).filter((q) => !this.men[q.i].out); if (!S.sides) list.sort((a, b) => b.n - a.n || a.i - b.i); box.classList.toggle('sn-tight', list.length > 4);
    box.replaceChildren(...list.map(({ p, i, n }) => { const c = el('div', 'chip' + (this.me.includes(i) ? ' me' : '')); c.style.setProperty('--c', css(COLORS[p.color % 8].hex)); c.style.setProperty('--hp', '100%'); c.style.setProperty('--sh', '0%'); c.append(el('b', '', p.name), el('span', '', String(n))); return c; }));
  }
  timer(now) { if (this.storm) return; const S = this.S, on = S.phase === 'play' || S.phase === 'grid', left = this.gold ? 0 : clamp(Math.ceil(S.secs - now / TPS), 0, S.secs), t = !on ? '' : this.gold ? 'Gold!' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; if (t === this.saysT) return; this.saysT = t; for (const s of this.pair) s.time(t, left <= 10 && S.phase === 'play' && !this.gold); if (S.phase === 'play' && left <= 5 && left > 0 && !this.demo) sfx.tick(); }
  counting(now) {
    const S = this.S, on = S.phase === 'grid' && !this.demo, show = (t, c) => { for (const s of this.pair) if (s.i >= 0 || s === this.pair[0]) s.count(t, c); }; if (!on) { if (S.phase === 'play' && this.beeps > 0) { this.beeps = 0; if (this.demo) return; if (this.storm && S.fort.why !== 'start' && S.fort.why !== 'turn') { snow.go(); return; } snow.go(); show('Go!', 'go'); setTimeout(() => { if (this.beeps === 0) show(''); }, 750); } else if (S.phase !== 'play' && this.beeps < 4) { this.beeps = 4; show(''); } return; }
    if (S.hold) { const wait = S.hold.who.filter((id) => !this.seats.has(id)).map((id) => (S.players.find((p) => p.id === id) || {}).name).filter(Boolean); this.pair[0].tell(wait.length ? `Waiting for ${wait.slice(0, 2).join(' and ')}…` : ''); return; }
    const n = Math.ceil((S.base - now) / TPS); if (n >= this.beeps || n < 1 || n > 3 || (this.storm && ['on', 'back'].includes(S.fort.why))) return; this.beeps = n; $('banner').hidden = true; this.pair[0].tell(''); snow.count(); show(String(n));
  }
  /** The cards: before a round on a shared phone, and between two rounds. */
  cards(rung = false) {
    const S = this.S; for (const s of this.pair) s.ask(null); this.away(); this.card.replaceChildren(); if (this.demo) return;
    if (S.phase === 'pass') { for (const s of this.pair) if (s.i >= 0) { const p = S.players[s.i], ready = !(S.hold && S.hold.who.includes(p.id)); s.ask({ p, ready, two: this.me.length > 1, flat: this.flat, round: S.fort ? `Next: ${NAMES[S.fort.stage - 1].toLowerCase()}` : S.heats ? `Turn ${S.r + 1} of ${S.of}` : S.of > 1 ? `Round ${S.r + 1}` : '', go: () => { sfx.tap(); this.send(p.id, { t: 'here', n: S.id }); } }); } return; }
    if (this.storm) return this.storms(rung); if (S.phase === 'rest' || (S.phase === 'over' && rung)) this.tally(); else if (S.phase === 'grid' && !S.base && !this.told_ && this.me.length < 2) { this.told_ = true; }
    if (S.phase === 'grid' && !S.base && this.shown !== S.id + ':' + S.r) { this.shown = S.id + ':' + S.r; const p = this.me.length ? S.players[this.me[0]] : null, last = S.of > 1 && S.r > 0; if (this.me.length < 2) this.banner(last ? (S.sides && !S.heats && S.wins[0] === S.wins[1] && S.r === S.of - 1 ? 'Last round!' : `Round ${S.r + 1}`) : 'Snowball fight!', [last || !p ? '' : S.sides ? `You are with the ${SIDES[p.t]}` : 'Everybody for themselves', !last && this.note].filter(Boolean).join('\n')); }
  }
  /** Storming the fort: a word at the start, and whenever we get further, or are blown back. */
  storms(rung) {
    const S = this.S, T = S.fort, at = S.id + ':' + S.r; setMood(T.stage === 3 ? 'fort' : 'snow'); if (S.phase === 'over') { if (rung) $('hud').classList.add('sn-bell'); return; } if (S.phase !== 'grid' || S.base || this.shown === at) return; this.shown = at; setHurry(1);
    if (T.why === 'on') { this.banner(T.stage === 2 ? 'Through the wall!' : 'There he is!', T.stage === 2 ? 'Run into the courtyard' : 'Get the presents back'); this.storm.play('breach'); } else if (T.why === 'back') { this.banner('Blown away!', 'He mends his fort a little. Try again!'); this.storm.play('laugh'); this.storm.play('blow'); } else if (this.me.length < 2) this.banner(T.used ? NAMES[T.stage - 1] : 'Storm the fort!', T.used ? '' : 'The giant took all the presents. Get them back!');
  }
  away() { this.card.hidden = true; $('hud').classList.remove('sn-bell'); }
  /** What a round has brought: a card out of the way of whoever is cheering. */
  tally() {
    const S = this.S, l = S.log.at(-1), c = this.card, sheet = el('div', 'sheet'); if (!l) return; const who = (id) => S.players.find((p) => p.id === id), top = Object.entries(l.by).filter(([id]) => who(id)).sort((a, b) => b[1] - a[1])[0];
    sheet.append(el('h2', '', S.sides ? (l.w === 'draw' ? 'A draw!' : `The ${SIDES[l.w]} win ${S.of > 1 ? 'the round' : ''}!`.replace(' !', '!')) : l.w === 'draw' ? 'Neck and neck!' : `${who(l.w) ? who(l.w).name : 'Somebody'} was best!`));
    if (S.sides) { const row = el('div', 'sn-big'); row.append(el('i', 't0', '🎅'), el('b', '', String(l.s[0])), el('u', '', '–'), el('b', '', String(l.s[1])), el('i', 't1', '🧝')); sheet.append(row); if (S.of > 1 && !S.heats) { const pips = el('div', 'sn-pips'); for (const t of [0, 1]) { const q = el('span', 't' + t); for (let k = 0; k < Math.ceil(S.of / 2); k++) q.append(el('i', k < S.wins[t] ? 'on' : '')); pips.append(q); } sheet.append(pips); } }
    else { const ul = el('ol', 'sn-list'); for (const r of table(S).filter((r) => r.p.id in l.by || r.pts).slice(0, this.flat ? 3 : 5)) { const li = el('li', ''); li.style.setProperty('--c', css(COLORS[r.p.color % 8].hex)); li.append(el('b', '', r.p.name), el('small', '', l.by[r.p.id] ? `+${l.by[r.p.id]}` : ''), el('strong', '', String(r.pts))); ul.append(li); } sheet.append(ul); }
    if (S.sides && top && top[1]) sheet.append(el('p', '', `Best thrower: ${who(top[0]).name}, ${many(top[1], 'hit')}`));
    if (S.phase === 'rest') { const next = S.heats && S.heats[S.r + 1]; if (next) sheet.append(el('p', 'sn-next', `Next: ${next.filter(Boolean).map((id) => who(id).name).join(' and ')}`)); if (this.me.length && this.seats.size > 1 && !this.demo) { const b = el('button', 'big', 'Next round'); b.type = 'button'; b.onclick = () => { sfx.tap(); this.send(S.players[this.me[0]].id, { t: 'on', n: S.id }); }; sheet.append(b); } }
    c.append(sheet); c.hidden = false; $('hud').classList.add('sn-bell'); for (const s of this.pair) s.lens.replaceChildren();
  }
  /** The bell has rung: cheers for whoever won it. */
  rung() { const S = this.S, l = S.log.at(-1); if (this.storm) return this.over(); if (!l) return; this.men.forEach((m, i) => { if (m.act === SNOW) { m.act = DUCK; m.k = this.k; this.view.freed(i); } }); // nobody misses the party
    const mine = this.me.map((i) => S.players[i]), won = S.sides ? mine.some((p) => p.t === l.w) : mine.some((p) => p.id === l.w); snow.bell(); setTimeout(() => { if (this.S === S) snow[won || !mine.length ? 'cheer' : l.w === 'draw' ? 'cheer' : 'aww'](); }, 350); this.view.cheer(S.sides ? (l.w === 'draw' ? [0, 1] : [l.w]) : null, l.w); }

  /** The fort: we have the presents, or the children are awake. */
  over() {
    const S = this.S, won = S.fort.won; this.men.forEach((m, i) => { if (m.act === SNOW) { m.act = DUCK; m.k = this.k; this.view.freed(i); } }); setHurry(1); this.view.castled('finish', won); this.view.cheer(won ? [0] : [], won ? 'draw' : ''); for (const s of this.pair) s.lens.replaceChildren(); this.banner(won ? 'You did it!' : 'Too late!', won ? 'The presents are free' : 'The children are waking up'); const later = (ms, f) => setTimeout(() => { if (this.S === S) f(); }, ms);
    if (won) { snow.melts(); later(700, () => snow.cheer()); later(3300, () => { snow.hug(); this.banner('Poor giant!', 'Nobody ever gave him a present. Here, a scarf!'); }); later(5200, () => snow.cheer()); } else { snow.rooster(); later(900, () => snow.laugh()); later(1800, () => snow.aww()); }
  }

  // ---------- the end ----------
  summary() {
    if (this.S.fort) return this.told();
    const S = this.S, rows = table(S), w = S.sides ? winner(S) : null, awards = [], people = S.players.filter((p) => !p.help && S.stats[p.id]), most = (key, least = 1) => { const l = people.map((p) => [typeof key === 'function' ? key(S.stats[p.id]) : S.stats[p.id][key], p]).sort((a, b) => b[0] - a[0]); return l.length && l[0][0] >= least && (!l[1] || l[0][0] > l[1][0]) ? l[0] : null; };
    const sharp = most((s) => (s.balls > 7 ? Math.round((s.hits / s.balls) * 100) : 0), 15), hit = most('got', 3), wreck = most('blocks', 8), gift = most('gifts', 2), tree = most('trees', 1), far = most('far', 11); if (sharp) awards.push(['Sharpest eye', sharp[1], `${sharp[0]}% of the balls hit`]); if (wreck) awards.push(['Wrecking ball', wreck[1], many(wreck[0], 'block') + ' gone']); if (hit) awards.push(['Favourite snowman', hit[1], `buried ${many(hit[0], 'time')}`]); if (tree) awards.push(['Look out above!', tree[1], many(tree[0], 'load') + ' of snow from a tree']); if (gift) awards.push(['Friend of the sleigh', gift[1], many(gift[0], 'surprise')]); if (far) awards.push(['Longest throw', far[1], `${far[0].toFixed(1)} m`]);
    const top = rows.filter((r) => r.place === 1), title = S.sides ? (w === 'draw' ? 'A draw!' : `The ${SIDES[w]} win!`) : top.length > 1 ? `${top.slice(0, 3).map((r) => r.p.name).join(' and ')} share it!` : `${top[0].p.name} wins!`;
    return { title, note: S.sides && S.of > 1 && !S.heats ? `${S.wins[0]} – ${S.wins[1]} in rounds, ${sum(S, 0)} – ${sum(S, 1)} in hits` : S.sides ? `${sum(S, 0)} – ${sum(S, 1)}` : '', rows: rows.map((r) => ({ p: r.p, note: S.sides ? SIDES[r.p.t] : '', score: many(r.pts, 'hit') })), awards: awards.slice(0, 4), again: null };
  }

  /** Everybody wins or loses together, and everybody was good at something. */
  told() {
    const S = this.S, T = S.fort, D = (p) => (S.stats[p.id] && S.stats[p.id].deeds) || {}, rows = fortTable(S), people = S.players.filter((p) => S.stats[p.id]), awards = [], had = new Set(), mins = Math.floor(T.used / TPS / 60), secs = Math.floor(T.used / TPS) % 60;
    const LIST = [['Nose hunter', (p) => D(p).noses, 2, (n) => `${many(n, 'hit')} on the carrot`], ['Best friend', (p) => D(p).digs, 2, (n) => `dug friends out with ${many(n, 'ball')}`], ['Snow lunch', (p) => D(p).mouth, 1, (n) => `threw ${many(n, 'ball')} into his mouth`], ['Elf tipper', (p) => D(p).elves, 3, (n) => `${n} elves fell over`], ['Quick feet', (p) => D(p).dodged, 2, (n) => `got away from the giant ${many(n, 'time')}`], ['Wall breaker', (p) => Math.round(D(p).bricks || 0), 12, () => 'took the most ice away'], ['Bravest snowman', (p) => S.stats[p.id].got, 3, (n) => `buried ${many(n, 'time')}, and never gave up`], ['Strong arm', (p) => S.stats[p.id].balls, 1, (n) => many(n, 'ball') + ' thrown']];
    for (const [what, f, least, how] of LIST) { const l = people.filter((p) => !had.has(p.id)).map((p) => [f(p) || 0, p]).sort((a, b) => b[0] - a[0]); if (l.length && l[0][0] >= least && awards.length < 5) { awards.push([what, l[0][1], how(l[0][0])]); if (people.length > 1) had.add(l[0][1].id); } }
    return { title: T.won ? 'The presents are free!' : 'The giant kept the presents', note: T.won ? `In ${mins}:${String(secs).padStart(2, '0')}. And you made a friend` : (T.stage === 3 ? `So close! The giant had ${Math.max(1, Math.round(T.left * 100))}% left` : `You got as far as ${NAMES[T.stage - 1].toLowerCase()}`), rows: rows.map((r) => ({ p: r.p, note: '', score: many(r.pts, 'hit') })), awards, again: null };
  }

  // ---------- keys ----------
  keys() {
    const down = new Set(), on = () => this.active && !this.demo && this.S && this.me.length && this.pair[0].i >= 0, skip = (e) => /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test((e.target && e.target.tagName) || ''); this.down = down;
    window.addEventListener('keydown', (e) => { if (!on() || skip(e)) return; const s = this.pair[0], c = e.code; if (!/^(Space|Arrow(Left|Right|Up|Down)|Key[AD])$/.test(c)) return; e.preventDefault(); if (e.repeat) return; down.add(c); this.touched = true; const up = down.has('Space'); if (c === 'Space') s.press(null); else if (c === 'KeyA' || (c === 'ArrowLeft' && !up)) this.run(s.i, -1); else if (c === 'KeyD' || (c === 'ArrowRight' && !up)) this.run(s.i, 1); });
    window.addEventListener('keyup', (e) => { if (!down.delete(e.code) || !on()) return; if (e.code === 'Space') this.pair[0].release(null); }); window.addEventListener('blur', () => { down.clear(); for (const s of this.pair) s.lost(); });
  }
}

/** Hit? Then this is how to do better next time. */
const LESSON = { boulder: 'Run away from the boulder!', stomp: 'Duck when he stamps!', breath: 'Duck when he blows!', ball: 'An elf got you!' };

/** What the referee tells. */
const HAPPENS = {
  /** Somebody else comes up, throws, ducks or runs. */
  p(e) { const m = this.men[e.i]; if (!m || m.out || this.me.includes(e.i)) return; const [act, k, p, from, y, q] = e.l; if (m.act === SNOW && act !== SNOW) { m.safe = k + SAFE; this.view.freed(e.i); } Object.assign(m, { act, k, p, from, yaw: y / 1000, pitch: q / 1000 }); },
  b(e) { if (e.l[0] && e.l[0].i < 0) { for (const b of e.l) if (!this.balls.some((q) => q.id === b.id)) this.balls.push({ ...b, seen: b.k }); snow.throw(this.demo ? 0 : 0.3); return; } for (const b of e.l) { if (this.me.includes(b.i) || this.balls.some((q) => q.id === b.id)) continue; this.balls.push({ ...b, seen: b.k }); } const b = e.l[0]; if (b && !this.me.includes(b.i)) { this.men[b.i].load = null; this.view.thrown(b.i, b.kind); snow[b.kind === 'snow' ? 'throw' : b.kind](this.loud(b.i) * 0.55); } },
  wall(e) { const m = this.men[e.i]; if (!m || m.out) return; let w = e.w; const s = m.sure.slice(); for (let c = s.length - 1; c >= 0; c--) { s[c] = w % 4; w = Math.floor(w / 4); } m.sure = s; m.hopes = m.hopes.filter((h) => h.b.id !== e.b); this.wall(e.i); },
  mend(e) { const m = this.men[e.i]; if (!m || m.out || this.me.includes(e.i)) return; m.sure[e.c] = Math.min(3, m.sure[e.c] + 1); this.wall(e.i); },
  hit(e, S) {
    const m = this.men[e.i], o = this.men[e.by], mine = this.me.includes(e.by); if (!m) return; if (!this.me.includes(e.i)) { Object.assign(m, { act: SNOW, k: e.k, until: e.until }); this.view.buried(e.i, e.by); if (!mine) snow.splat(this.loud(e.i) * 0.6); } if (o) o.now = e.now; this.balls = this.balls.filter((b) => b.id !== e.b);
    if (mine) { this.view.plus(e.i); snow.point(); buzz([20, 30, 40]); const s = this.seatOf(e.by); if (s) s.got(S.players[e.i], e.kind); } this.scores();
  },
  tree(e) { const m = this.men[e.i]; if (!m) return; m.tree = e.tree; if (!this.falls.some((f) => f.i === e.i && f.at === e.at)) this.falls.push({ i: e.i, by: e.by, at: Math.max(e.at, this.k + 1) }); this.view.loosen(e.i, e.at); snow.slide(this.loud(e.i)); const s = this.seatOf(e.i); if (s && m.p === this.at[e.i]) s.shout('Look out above!'); },
  sleigh(e) { this.sleigh = e.s; snow.bells(); if (!this.saidS && this.me.length) { this.saidS = true; for (const s of this.pair) if (s.i >= 0) s.shout('Hit the present!'); } },
  got(e, S) { const K = KINDS[e.kind], m = this.men[e.i], s = this.seatOf(e.i); if (this.sleigh && this.sleigh.id === e.s) this.sleigh.got = true; if (!m) return; m.load = e.kind; m.spent = 0; if (s) { snow.special(); s.loaded(e.kind); } else this.toast(`${K.icon} ${S.players[e.i].name} has ${e.kind === 'ice' ? 'an ice ball' : e.kind === 'giant' ? 'a giant snowball' : 'the snow blower'}!`, S.players[e.i].color); },
  ...Object.fromEntries(['foe', 'g', 'fort', 'fell', 'dug', 'snowed', 'gulp', 'bonk'].map((n) => [n, function (e) { if (this.storm) this.storm.hears(e); }])),
  gold(e) { this.gold = e.k; this.balls = []; snow.gold(); if (!this.demo) this.banner('Golden snowball!', 'The next hit wins the round'); this.scores(); },
};
