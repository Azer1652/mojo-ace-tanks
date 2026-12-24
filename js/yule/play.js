// Yule Nukem on this device. Your own player walks, turns and shoots right here, without waiting for
// anybody; the referee hears about it and says what became of the toys. The toys themselves are shown
// a moment late, so that they glide from one message to the next, and what you see is what you hit.
import { $, el, clamp, EMOTES, Play } from '../play.js';
import { COLORS } from '../models.js';
import { sfx, buzz } from '../audio.js';
import { LEVEL as L, CELL } from './level.js';
import { cellAt, floorAt, ray, paths, onward } from './world.js';
import { KINDS, along, grazes, BEAT } from './foes.js';
import { ARMS, ORDER, GOODS, wants, take } from './arms.js';
import { stepHero, fire, target, other, loaded, hurt, strikes, turn, EYE } from './hero.js';
import { slim, thick, TURN, COUNT } from './host.js';
import { Pads } from './pads.js';
import { Bar } from './bar.js';
import { yule } from './sounds.js';

const LATE = 130; // ms: how far behind the toys and the others are shown
const TALK = 66; // ms between two messages about where I am
const RED = 0xd01818, GOLD = 0xf0c030, GREEN = 0x50e070, ANGRY = 0xff6a50;
/** What it says when you pick something up, as these games always did. */
const FOUND = { m: 'You eat a mince pie.', h: 'Hot chocolate! You feel warm all over.', w: 'You put on a woolly jumper.', a: 'You pick up a box of ice balls.', c: 'You pick up some candy canes.', p: 'You pick up some puddings.', S: 'You got the CANDY CANE SHOTGUN! Groovy.', L: 'You got the PUDDING LAUNCHER! Time for dessert.', K: 'You found the GOLDEN BAUBLE!', $: 'A present! 50 points.' };
const mix = (a, b, k) => a + (b - a) * k;

export class Shooter extends Play {
  constructor(view, send, on) {
    super(view, send, on); Object.assign(this, { S: null, h: null, men: [], foes: new Map(), near: [], shots: [], lobs: [], open: new Set(), t0: 0, best: 0, start: 0, seen: 0, synced: 0, fresh: 0, cam: null, way: null, learnt: { walk: 0, turn: 0, fire: 0 } });
    const b = (this.box = el('div', '')); b.id = 'yule'; b.hidden = true; this.deck = el('div', 'yu-deck'); this.pic = el('canvas', 'yu-bar'); this.bar = new Bar(this.pic); this.aim = el('i', 'yu-aim'); this.lines = el('div', 'yu-lines'); this.lines.setAttribute('role', 'status'); this.note_ = el('div', 'yu-note'); this.note_.hidden = true;
    this.arrow = el('div', 'yu-way'); this.arrow.hidden = true; this.needle = el('i', '', '➤'); this.goal = el('span', ''); this.arrow.append(this.needle, this.goal); b.append(this.deck, this.aim, this.lines, this.arrow, this.note_); this.pads = new Pads(b, this); b.append(this.pic); $('hud').append(b);
    window.addEventListener('resize', () => { if (this.active && this.S) this.arrange(); });
  }
  enter() { super.enter(); this.box.hidden = false; $('chips').replaceChildren(); this.chips = null; }
  leave() { super.leave(); this.S = this.h = null; this.box.hidden = true; this.pads.show(false); this.lines.replaceChildren(); this.note_.hidden = true; this.foes.clear(); this.near = []; $('clock').hidden = $('status').hidden = true; }
  speaker() { const S = this.S; return S && S.me >= 0 ? S.players[S.me].id : [...this.seats][0]; }

  // ---------- what the referee says ----------
  handle(m) {
    if (m.t === 'start' || m.t === 'snap') return this.begin(m); const S = this.S; if (!S) return;
    if (m.t === 'emote') { const i = S.players.findIndex((p) => p.id === m.id), k = this.men[i], face = EMOTES[m.k] || ''; if (!k) return; sfx.pop(); if (i === S.me) this.line(face, GOLD); else this.view.float(k.x, k.z + 2.1, k.y, face, 'yu-face'); return; }
    if (m.n !== S.id) return;
    if (m.t === 'w') this.news(m); else if (m.t === 'ev') { for (const e of m.l) if (HAPPENS[e.e]) HAPPENS[e.e].call(this, e, S, m); }
    else if (m.t === 'go') this.timed(m); else if (m.t === 'lob') { if (m.i !== S.me) this.lob(m.i, thick(m.l), m.l[3] / 1000, m.l[13] / 1000); }
    else if (m.t === 'over') { S.over = m; S.phase = 'over'; this.pads.show(false); this.on.over(); }
  }
  /** Everything there is to know: at the start, when somebody joins, and when the shared phone goes round. */
  begin(m) {
    const old = this.S, same = !!old && old.id === m.S.id, { id, mood, from, players, heats } = m.S, S = (this.S = { id, mood, from, heats, players: players.map((p) => ({ ...p })), phase: m.phase, base: m.base, turn: m.turn, gold: m.gold, check: m.check, hold: null, over: m.over || null });
    S.me = S.players.findIndex((p) => (S.turn ? p.id === S.turn : true) && this.seats.has(p.id)); this.setClock(m); if (m.wait) S.hold = { at: m.clock, who: m.wait.map((q) => S.players.findIndex((p) => p.id === q)) };
    // My own player: after a hiccup in the line I know better than the referee where I am.
    const mine = m.men[S.me], keep = same && old.me === S.me && this.h && mine && !mine.down === !this.h.down && m.phase !== 'pass' ? this.h : null, had = keep ? this.men[S.me] : null;
    this.men = m.men.map((q, i) => { const h = thick(q.l); return { h, x: h.x, y: h.y, z: h.z, a: h.a, news: [], walked: i, flash: 0, shots: q.l[11], busy: q.l[12], p: q.l[13] / 1000, out: q.out, down: q.down, away: q.away && i !== S.me, help: 0, pts: q.pts, pops: q.pops, falls: q.falls, gifts: q.gifts, taken: new Set(q.taken) }; });
    if (S.me >= 0) { const k = this.men[S.me]; if (keep) { k.h = keep; k.shots = had.shots; for (const t of had.taken) k.taken.add(t); } this.h = k.h; this.h.down = !!k.down; if (!keep) { this.ez = this.h.z + EYE; this.pitch = 0; this.safe = 0; this.cam = null; } } else this.h = null;
    this.open = new Set(m.W.open); const was = same ? this.foes : new Map(); this.foes = new Map(m.W.foes.filter((f) => f.act !== 'gone').map((f) => [f.id, was.get(f.id) || this.toy(f)])); this.shots = m.W.shots.map((s) => ({ ...s })); this.lobs = []; this.felt = Math.floor(this.clock() / BEAT); this.sent = 0; if (!same) { this.lines.replaceChildren(); this.useful = performance.now(); this.told = {}; this.part = -1; }
    this.view.heroes(S.players.map((p) => ({ color: COLORS[p.color % 8].hex, hat: p.hat, name: p.name }))); this.pads.drop(); this.pads.show(S.me >= 0 && !this.demo && m.phase !== 'over'); this.arrange(); this.chips = null;
    this.beeps = 4; this.fresh = 4; if (document.visibilityState === 'hidden') this.here(); const p = S.players[S.me]; $('banner').hidden = true;
    if (m.phase === 'pass' && p && !this.demo) this.veil(p, p.name, () => this.send(p.id, { t: 'ready', n: S.id })); else $('pass').hidden = true;
    if (m.t === 'start' && m.phase === 'grid' && !this.demo) this.hello(); if (S.over && !(same && old.over)) this.on.over();
  }
  hello() { const king = this.S.from === 'king'; this.banner('Yule Nukem', [king ? 'The Nutcracker King is behind the golden gate.' : 'The toys have gone mad. Get into the workshop!', this.note].filter(Boolean).join(' ')); }
  toy(f) { const K = KINDS[f.kind]; return { id: f.id, kind: f.kind, x: f.x, y: f.y, z: f.z, a: f.a, act: f.act, t: f.t, hp: f.hp, max: f.max, r: K.r, h: K.h, walked: f.id, lit: 0, news: [] }; }
  /** This phone shows the workshop: we can start. */
  here() { this.fresh = 0; const S = this.S, p = S && S.players[S.me]; if (p && !this.demo && S.phase === 'grid') this.send(p.id, { t: 'here', n: S.id }); }

  // ---------- the clock ----------
  clock() { const S = this.S; return S.phase === 'pass' ? S.base * BEAT - COUNT : S.hold ? S.hold.at : performance.now() - this.t0; }
  setClock(m) { this.t0 = this.best = performance.now() - m.clock; this.start = m.s; this.seen = this.synced = 0; }
  heard(at) { this.best = Math.min(this.best, performance.now() - at); }
  /** Whatever arrives has been on its way for a while, so the quickest message ever says best what time it is. */
  sync() { const p = performance.now(), gone = Math.min(1000, p - (this.synced || p)), late = this.t0 - this.best; this.synced = p; this.seen += gone; if (late > 0) this.t0 = this.seen < 1500 || late > 1500 ? this.best : Math.max(this.best, this.t0 - gone * Math.min(0.25, Math.max(0.06, late / 3000))); }
  timed(m) {
    const S = this.S, was = S.phase; if (m.s !== this.start || S.hold) this.setClock(m); else this.heard(m.clock); S.phase = m.phase; S.base = m.base; S.hold = m.w ? { at: m.clock, who: m.w } : null; if (was === 'pass' && m.phase !== 'pass') { $('pass').hidden = true; this.beeps = 4; if (!S.base) this.hello(); }
  }

  /** Where everybody and everything is. */
  news(m) {
    const S = this.S; if (S.hold || S.phase === 'pass') return; this.heard(m.at); const at = m.k * BEAT, put = (l, q) => { const p = l[l.length - 1]; if (p && p.at >= at) return false; l.push(q); if (l.length > 6) l.shift(); return true; };
    m.p.forEach((q, i) => {
      const k = this.men[i]; if (!k) return; if (!q) { k.out = true; return; } k.help = q[15]; k.pts = q[17]; if (i === S.me) return; k.out = false; k.away = !!q[16];
      if (!put(k.news, { at, x: q[0] / 100, y: q[1] / 100, z: q[2] / 100, a: q[3] / 1000 })) return; const h = k.h; h.hp = q[4]; h.arm = ORDER[q[6]] || 'snow'; k.busy = q[12]; k.p = q[13] / 1000; if (q[11] !== k.shots) { if (q[11] > k.shots) { k.flash = 0.1; if (!this.demo) yule[h.arm](this.loud(k.x, k.y) * 0.6); this.view.lamp(k.x, k.y, k.z + 1.2, 4, 0xffd080, 0.1); } k.shots = q[11]; }
    });
    for (const [id, x, y, z, a, act, t, hp] of m.f) { const f = this.foes.get(id); if (!f || !put(f.news, { at, x: x / 100, y: y / 100, z: z / 100, a: a / 100, act, t })) continue; const now = (hp / 100) * f.max; if (now < f.hp - 0.5 && f.lit <= 0) f.lit = 0.08; f.hp = Math.max(0.1, now); }
  }
  /** Something gliding between two messages. Moves o there, and gives back the older of the two. */
  slide(o, at) {
    const l = o.news; if (!l.length) return null; while (l.length > 1 && l[1].at <= at) l.shift(); const a = l[0], b = l[1], k = b && at > a.at ? clamp((at - a.at) / (b.at - a.at), 0, 1) : 0, x = b ? mix(a.x, b.x, k) : a.x, y = b ? mix(a.y, b.y, k) : a.y, d = Math.hypot(x - o.x, y - o.y); o.walked += d > 3 ? 0 : d; o.x = x; o.y = y; o.z = b ? mix(a.z, b.z, k) : a.z; o.a = b ? a.a + turn(b.a - a.a) * k : a.a; return a;
  }
  /** How loud something over there is here. */
  loud(x, y) { const e = this.ear; if (!e) return 0.5; return clamp(1.1 - Math.hypot(x - e.x, y - e.y) / 26, 0, 1) ** 1.5; }

  // ---------- my own player ----------
  mate(i) { const p = this.S.players[i]; return p ? p.name : 'Somebody'; }
  helped() { const p = this.S.players[this.S.me]; return !!p && this.helper.has(p.id); }
  live() { const S = this.S; return !!S && !!this.h && (S.phase === 'play' || S.phase === 'won') && !S.hold; }
  swap(d) { const h = this.h; if (!h || h.down || this.demo) return; const to = other(h, d); if (to !== h.arm) { h.arm = to; yule.swap(); } }
  choose(i) { const h = this.h, k = ORDER[i]; if (h && !h.down && k && k !== h.arm && loaded(h, k)) { h.arm = k; yule.swap(); } }
  mine(dt, now) {
    const S = this.S, h = this.h, inp = this.pads.read(dt), help = this.helped(), me = S.players[S.me], T = h.down ? null : target(L, h, this.near, this.open, help); if (h.down) { this.aimed = null; return; }
    // With a toy close to the crosshair a thumb turns a little slower, so that you do not shoot past it.
    const slow = T && inp.turn && Math.abs(turn(T.a - h.a)) < 0.14 ? 0.62 : 1; h.a = turn(h.a + inp.turn * slow); this.learnt.turn += Math.abs(inp.turn); this.aimed = T; if (!this.live()) return;
    const was = [h.x, h.y]; for (let k = 0, n = Math.max(1, Math.ceil(dt / 0.034)); k < n; k++) stepHero(L, h, inp.ahead, inp.side, dt / n, this.open);
    const k = this.men[S.me], d = Math.hypot(h.x - was[0], h.y - was[1]); k.walked += d; this.learnt.walk += d; k.busy = d > dt ? 1 : 0; const feet = Math.floor(k.walked / 2.1); if (feet !== this.feet) { this.feet = feet; if (h.z <= floorAt(L, h.x, h.y) + 0.1) yule.step(0.5); }
    if (help && T && h.wait <= 0) h.arm = loaded(h, 'pud') && T.d > 6 && T.foe.kind === 'B' ? 'pud' : loaded(h, 'cane') && T.d < 9 ? 'cane' : 'snow';
    if (inp.fire || (help && T && T.d < 17)) this.shoot(me, help, now); this.gather(h, k); if (S.phase === 'play') this.dodge(h, now);
    if (now - this.sent > TALK || now < this.sent) { this.sent = now; this.send(me.id, { t: 'me', n: S.id, up: k.falls, l: slim(h, k.shots, k.busy, this.pitch) }, true); }
  }
  shoot(me, help, now) {
    const S = this.S, h = this.h, v = this.view, arm = h.arm, s = fire(L, h, this.near, this.open, { help, boost: me.boost || 0 }); if (h.arm !== arm) yule.swap(); if (!s) return; const k = this.men[S.me]; k.shots++; this.learnt.fire++; v.shoot(s.arm, s.iced); yule[s.iced ? 'ice' : s.arm](); if (s.arm === 'cane') { yule.pump(); buzz(30); v.shake = Math.max(v.shake, 0.55); v.lamp(h.x, h.y, h.z + 1.2, 7, 0xffc060, 0.12); } else buzz(8);
    if (s.arm === 'pud') { v.shake = Math.max(v.shake, 0.4); this.lob(S.me, h, s.a, s.p); this.send(me.id, { t: 'lob', n: S.id, l: slim({ ...h, a: s.a }, k.shots, 0, s.p) }); return; }
    const kind = s.iced ? 'ice' : s.arm; s.rays.forEach((r, q) => { if (!r.hit && !r.foe) return; const m = Math.max(0, r.d - 0.12), x = h.x + r.dx * m, y = h.y + r.dy * m, z = h.z + EYE + r.dz * m; if (r.foe) { r.foe.lit = 0.09; if (q % 3 === 0) { v.bang('splat', x, y, z, 0.45, 0.16); v.paper(x, y, z, 3, 2); } } else v.chip(x, y, z, kind); if (!q) yule[r.foe ? 'hit' : 'chip'](this.loud(x, y) * 0.7); });
    if (s.hits.size) { this.useful = performance.now(); this.send(me.id, { t: 'hits', n: S.id, l: [...s.hits].map(([f, n]) => [f.id, Math.round(n * 10) / 10]) }); }
  }
  /** A pudding on its way, mine or somebody else's. */
  lob(i, h, a, p) { const c = Math.cos(p), k = this.clock() / BEAT; this.lobs.push({ x: h.x, y: h.y, z: h.z + EYE - 0.2, dx: Math.cos(a) * c, dy: Math.sin(a) * c, dz: Math.sin(p), v: ARMS.pud.speed, k, last: 0, mine: i === this.S.me, wall: 60 }); if (i !== this.S.me) yule.pud(this.loud(h.x, h.y)); }
  fly(now) {
    const S = this.S, kk = now / BEAT; this.lobs = this.lobs.filter((q) => {
      const b = along(q, kk), step = b.m - q.last; if (step < 0) return b.m > -5; const a = { x: q.x + q.dx * q.last, y: q.y + q.dy * q.last, z: q.z + q.dz * q.last }, w = ray(L, a.x, a.y, a.z, q.dx, q.dy, q.dz, step, this.open); let to = w.hit ? w.d - 0.15 : -1;
      for (const f of this.near) { const t = strikes(a.x, a.y, a.z, q.dx, q.dy, q.dz, { ...f, r: f.r + 0.2 }, w.hit ? w.d : step); if (t >= 0 && (to < 0 || t < to)) to = t; } q.last = b.m; q.at = b; if (to < 0 && b.m < 60) return true; to = Math.max(-0.2, to < 0 ? step : to);
      if (q.mine) { const x = a.x + q.dx * to, y = a.y + q.dy * to, z = Math.max(0.1, a.z + q.dz * to); this.burst(x, y, z); if (S.me >= 0) this.send(S.players[S.me].id, { t: 'blast', n: S.id, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, z: Math.round(z * 100) / 100 }); } return false;
    });
  }
  burst(x, y, z) { const v = this.view, l = this.loud(x, y); v.bang('custard', x, y, z + 0.3, 4.2, 0.5); v.bang('fire', x, y, z + 0.2, 2, 0.3); v.paper(x, y, z, 22, 6, [0xffe070, 0xb06a28, 0x7a4420, 0xffffff, 0xe83840]); v.shake = Math.max(v.shake, l); yule.boom(0.3 + l * 0.7); }
  /** Whatever lies at my feet, if it is of any use. */
  gather(h, k) {
    const S = this.S; for (const t of L.things) {
      if (KINDS[t.kind] || Math.abs(t.x - h.x) > 0.95 || Math.abs(t.y - h.y) > 0.95 || k.taken.has(t.id) || (t.kind === 'K' && S.gold) || !wants(h, t.kind)) continue; const G = GOODS[t.kind], fresh = take(h, t.kind), big = fresh || G.key; k.taken.add(t.id); this.useful = performance.now(); if (G.key) S.gold = true;
      this.send(S.players[S.me].id, { t: 'take', n: S.id, k: t.id }); this.line(FOUND[t.kind], big ? GOLD : null); this.view.splashOf(GOLD, big ? 0.5 : 0.25); (G.key ? yule.key : fresh ? yule.arm : G.points ? yule.gift : yule.take)(); if (big) { this.bar.feel('grin', 1.8); buzz([20, 40, 60]); } else if (G.points) this.bar.feel('grin', 0.9);
    }
  }
  /** Do any of the corks and nuts in the air touch me? */
  dodge(h, now) { const k1 = now / BEAT, k0 = Math.min(k1, this.felt); this.felt = k1; for (const s of this.shots) { if (s.done || !grazes(s, k0, k1, h)) continue; s.done = true; this.send(this.S.players[this.S.me].id, { t: 'ow', n: this.S.id, s: s.id }); this.ouch(s.hurt); } }
  ouch(n) {
    const S = this.S, h = this.h, p = S.players[S.me]; if (!h || h.down || S.phase !== 'play' || performance.now() < this.safe) return; const got = hurt(h, (n * (this.helped() ? 0.7 : 1)) / (1 + (p.boost || 0) / 125)), v = this.view;
    v.splashOf(got ? RED : 0x3a88d8, clamp(got / 28, 0.25, 0.75)); v.shake = Math.max(v.shake, clamp(n / 26, 0.3, 0.8)); this.bar.feel('ouch', 0.7); yule.ow(); buzz(clamp(n * 3, 25, 90)); if (h.hp <= 0) this.wrapped();
  }
  wrapped() { const S = this.S, h = this.h, k = this.men[S.me]; h.down = true; h.hp = 0; k.down = k.down || 1; k.fell = performance.now(); this.pads.drop(); yule.down(); buzz([120, 60, 120]); this.view.paper(h.x, h.y, h.z + 1, 30, 3); this.send(S.players[S.me].id, { t: 'down', n: S.id, up: k.falls }); }

  // ---------- every frame ----------
  frame(dt) {
    const S = this.S, v = this.view; if (!S) return; if (this.fresh && !--this.fresh) { v.settle(); this.here(); } this.sync(); const now = this.clock(), at = now - LATE, tk = now / BEAT; this.count(now);
    for (const f of this.foes.values()) { const q = this.slide(f, at); if (q) { f.act = q.act; f.t = q.t + Math.max(0, (at - q.at) / BEAT); } else f.t += (dt * 1000) / BEAT; } this.near = [...this.foes.values()];
    this.men.forEach((k, i) => { if (i !== S.me) { this.slide(k, at); return; } const h = k.h; k.x = h.x; k.y = h.y; k.z = h.z; k.a = h.a; });
    if (this.h && !this.demo && S.phase !== 'over') this.mine(dt, now); this.fly(now); this.shots = this.shots.filter((s) => !s.done && (s.left -= dt) > 0);
    if (S.phase === 'won' && Math.random() < dt * 3 && this.ear) { const a = Math.random() * 6.28; v.paper(this.ear.x + Math.cos(a) * 4, this.ear.y + Math.sin(a) * 4, 3.4, 22, 2.5); }
    const eye = this.look(dt), out = !this.h || this.h.down || S.phase === 'over', me = this.men[S.me], sway = me ? me.walked * 1.5 : 0; this.ear = eye; this.signs(dt, now, eye);
    v.frame(dt, { eye, me: S.me, arm: this.h ? this.h.arm : 'snow', hand: !out, outside: out, sway, dip: 0, open: this.open, foes: this.near, men: this.men, lobs: this.lobs.filter((q) => q.at).map((q) => q.at), shots: this.shots.map((s) => ({ what: s.what, ...along(s, Math.max(s.k, tk)) })), things: this.goods() });
  }
  goods() { const S = this.S, k = this.men[S.me >= 0 ? S.me : this.star || 0], got = k ? k.taken : new Set(); return L.things.filter((t) => !KINDS[t.kind] && !got.has(t.id) && !(t.kind === 'K' && S.gold)).map((t) => ({ kind: t.kind, x: t.x, y: t.y, z: L.floor[cellAt(L, t.x, t.y)] })); }
  /** Where the camera is: in my head, or behind somebody while I am wrapped up or only watching. */
  look(dt) {
    const S = this.S, h = this.h, k = 1 - Math.exp(-9 * dt);
    if (h && !h.down && S.phase !== 'over') { this.cam = null; const to = h.z + EYE; this.ez = Math.abs(to - this.ez) > 2 ? to : mix(this.ez, to, 1 - Math.exp(-13 * dt)); const T = this.aimed, up = T ? clamp(T.p * 0.7, -0.22, 0.42) : 0; this.pitch = mix(this.pitch || 0, up, 1 - Math.exp(-5 * dt)); const w = this.men[S.me].walked * 1.5; return { x: h.x, y: h.y, z: this.ez + Math.abs(Math.sin(w)) * 0.05, a: h.a, p: this.pitch, roll: 0 }; }
    const i = this.follow(), m = this.men[i] || this.men[0], far = h ? 2.7 : 3.1, c = this.cam && this.cam.i === i ? this.cam : (this.cam = { i, x: m.x, y: m.y, z: m.z, a: m.a }); c.x = mix(c.x, m.x, k); c.y = mix(c.y, m.y, k); c.z = mix(c.z, m.z, k); if (h && h.down) c.a = turn(c.a + this.pads.read(dt).turn + dt * 0.1); else c.a += turn(m.a - c.a) * (1 - Math.exp(-3 * dt));
    const b = c.a + Math.PI, w = ray(L, c.x, c.y, c.z + 1.6, Math.cos(b), Math.sin(b), 0.12, far, this.open), d = Math.max(0.3, w.d - 0.35); return { x: c.x + Math.cos(b) * d, y: c.y + Math.sin(b) * d, z: c.z + 1.6 + d * 0.16, a: c.a, p: h ? -0.42 : -0.1, roll: 0 };
  }
  /** Without a player of our own: everybody in turn, as on television. */
  follow() { const S = this.S; if (S.me >= 0) return S.me; const p = performance.now(), ok = (i) => this.men[i] && !this.men[i].out && !this.men[i].away, people = S.players.map((_, i) => i).filter((i) => ok(i) && !S.players[i].bot), l = people.length ? people : S.players.map((_, i) => i).filter(ok); if (!l.length) return 0; if (!l.includes(this.star) || p > (this.until || 0)) { this.until = p + 14000; this.star = l[(l.indexOf(this.star) + 1) % l.length]; } return this.star; }
  count(now) {
    const S = this.S, left = S.base * BEAT - now; if (S.phase !== 'grid' || S.hold) { if (S.phase === 'play' && this.beeps) { this.beeps = 0; if (now - S.base * BEAT < 1500 && !this.demo) { this.banner('Go!', ''); yule.go(); } } return; }
    const n = Math.ceil(left / 1000); if (this.beeps && n < this.beeps && n > 0) { this.beeps = n; if (!this.demo) { this.banner(String(n), ''); yule.count(); } }
  }

  // ---------- on top of the picture ----------
  line(text, c) { if (this.demo) return; const d = el('div', c ? 'loud' : '', text); if (c) d.style.color = '#' + c.toString(16).padStart(6, '0'); this.lines.append(d); while (this.lines.children.length > 3) this.lines.children[0].remove(); setTimeout(() => d.remove(), c ? 5000 : 3200); }
  /** Which part of the screen is for what. Upright: the picture above, the thumbs below. Sideways: the picture everywhere, and the bar in the middle. */
  arrange() {
    const S = this.S, W = window.innerWidth, H = window.innerHeight, wide = W >= H, on = !!this.h && !this.demo, c = this.box.classList; c.toggle('wide', wide); c.toggle('watch', !on); if (!on) { this.view.layout({ x: 0, y: 0, w: W, h: H, lift: 0 }); return; }
    const top = this.pic.offsetTop || H; this.view.layout(wide ? { x: 0, y: 0, w: W, h: H, lift: Math.max(0, H - top) } : { x: 0, y: 0, w: W, h: Math.max(120, top), lift: 0 }); this.box.style.setProperty('--mid', (wide ? H : top) / 2 + 'px');
  }
  signs(dt, now, eye) {
    const S = this.S, h = this.h, on = !!h && !this.demo, p = performance.now(), v = this.view, gone = (e, x) => { if (e.hidden !== x) e.hidden = x; };
    const i = cellAt(L, eye.x, eye.y), part = i >= 0 ? L.part[i] : 0; if (part !== this.part) { this.part = part; $('round').textContent = L.parts[part].name; }
    const ends = S.heats ? S.base * BEAT + TURN - now : 0, clock = S.heats && S.phase === 'play'; if ($('clock').hidden === !!clock) $('clock').hidden = !clock; if (clock) { const n = String(Math.max(0, Math.ceil(ends / 1000))); if ($('clock').textContent !== n) { $('clock').textContent = n; $('clock').classList.toggle('hurry', +n <= 10); } }
    const wait = S.hold && S.hold.who.length && p - (this.waits || (this.waits = p)) > 1200 && !this.demo; if (!S.hold) this.waits = 0; if ($('status').hidden === !!wait) $('status').hidden = !wait; if (wait) $('status').textContent = `Waiting for ${S.hold.who.map((q) => this.mate(q)).join(', ')}`;
    if (p - (this.drawn || 0) > 250) { this.drawn = p; this.mates(); } if (!on) { gone(this.aim, true); gone(this.arrow, true); gone(this.note_, true); return; }
    const k = this.men[S.me]; this.bar.draw(h, { color: COLORS[S.players[S.me].color % 8].hex, gold: S.gold, pts: k.pts, down: h.down });
    const T = this.aimed, q = !h.down && S.phase !== 'over' && v.spot(eye.x + Math.cos(h.a) * 9, eye.y + Math.sin(h.a) * 9, eye.z + (T ? Math.tan(T.p) : 0) * 9); gone(this.aim, !q); if (q) { this.ay = Math.abs((this.ay || 0) - q[1]) > 90 ? q[1] : mix(this.ay, q[1], 1 - Math.exp(-14 * dt)); this.aim.style.transform = `translate(${q[0].toFixed(1)}px,${this.ay.toFixed(1)}px)`; this.aim.classList.toggle('on', !!T); }
    const next = other(h), icon = (a) => (a === 'snow' && h.ice > 0 ? '🧊' : ARMS[a].icon), say = (e, t) => { if (e.textContent !== t) e.textContent = t; }; say(this.pads.fire, icon(h.arm)); say(this.pads.next, icon(next)); gone(this.pads.next, next === h.arm || !this.pads.on);
    this.teach(p); this.wrap(h, k, p); if (p - (this.asked || 0) > 400) { this.asked = p; this.compass(h, p); }
    gone(this.arrow, !this.way || h.down || S.phase !== 'play'); if (this.way && !this.arrow.hidden) { const a = turn(Math.atan2(this.way.y - h.y, this.way.x - h.x) - h.a); this.needle.style.transform = `rotate(${((a * 180) / Math.PI - 90).toFixed(0)}deg)`; if (this.goal.textContent !== this.way.name) this.goal.textContent = this.way.name; }
  }
  /** Wrapped up as a present: how long still, and is anybody coming? */
  wrap(h, k, p) {
    const S = this.S, on = h.down && S.phase !== 'over'; if (this.flat !== on) { this.flat = on; this.box.classList.toggle('down', on); } if (this.note_.hidden === on) this.note_.hidden = !on; if (!on) return; const friends = this.men.some((o, i) => i !== S.me && !o.out && !o.down && !o.away), left = Math.max(0, Math.ceil((friends ? 11 : 3.2) - (p - (k.fell || p)) / 1000)), text = S.heats ? 'You are gift-wrapped! Next one, please.' : k.help > 4 ? `Being unwrapped… ${k.help}%` : friends ? `You are gift-wrapped! A friend can free you. Or wait: ${left}` : `You are gift-wrapped! Back in ${left}`; if (this.note_.textContent !== text) this.note_.textContent = text;
  }
  /** Beginners see the way all the time. Others only when nothing useful has happened for a while. */
  compass(h, p) {
    const S = this.S; this.way = null; if (S.phase !== 'play' || (!this.helped() && p - this.useful < 22000)) return; const got = this.men[S.me].taken, find = (k) => L.things.find((t) => t.kind === k), S1 = find('S'), K = find('K'), king = this.near.find((f) => f.kind === 'B'); if (!this.helped() && this.near.some((f) => f.act !== 'sleep' && f.kind !== 'B' && Math.hypot(f.x - h.x, f.y - h.y) < 13)) return;
    const to = !h.have.cane && !got.has(S1.id) ? { ...S1, name: 'Candy cane shotgun' } : !S.gold ? { ...K, name: 'Golden bauble' } : king ? { x: king.x, y: king.y, name: 'Nutcracker King' } : null; if (!to) return; const may = new Set([...this.open, ...L.doors.filter((d) => d.kind === 'door' || (d.kind === 'gold' && S.gold)).map((d) => d.id)]), field = (this.field = paths(L, [to], may, this.field)); let b = { x: h.x, y: h.y, z: h.z }; if (field[cellAt(L, h.x, h.y)] === 255) return;
    for (let k = 0; k < 4; k++) { const n = onward(L, field, b, may); if (!n) break; b = { x: n.x, y: n.y, z: floorAt(L, n.x, n.y) }; } this.way = { x: b.x, y: b.y, name: to.name };
  }
  /** The first time: what your thumbs are for. */
  teach(p) { const l = this.learnt, c = this.box.classList, on = this.S.phase !== 'won' && this.S.phase !== 'over', w = on && l.walk < 4, t = on && l.turn < 1.6, f = on && l.fire < 3; if (this.shown_ === `${w}${t}${f}`) return; this.shown_ = `${w}${t}${f}`; c.toggle('t-walk', w); c.toggle('t-turn', t); c.toggle('t-fire', f); }
  /** Who is with me, and how they are doing. */
  mates() {
    const S = this.S, l = S.players.map((p, i) => i).filter((i) => i !== S.me && this.men[i] && !this.men[i].out); if (!this.chips || this.chips.key !== l.join()) { this.chips = { key: l.join(), l: l.map((i) => { const p = S.players[i], d = el('div', 'chip'), b = el('b', '', p.name), s = el('span', ''); d.style.setProperty('--c', '#' + COLORS[p.color % 8].hex.toString(16).padStart(6, '0')); d.append(b, s); return { i, d, s }; }) }; $('chips').replaceChildren(...this.chips.l.map((c) => c.d)); }
    for (const c of this.chips.l) { const k = this.men[c.i], hp = k.down ? 0 : k.h.hp, text = k.down ? '🎁' : k.away ? '💤' : String(k.pts), key = hp + text; if (c.key === key) continue; c.key = key; c.d.style.setProperty('--hp', hp + '%'); c.s.textContent = text; c.d.classList.toggle('dead', !!k.away); c.d.classList.toggle('locked', !!k.down); }
  }

  // ---------- the result ----------
  summary() {
    const S = this.S, o = S.over || { rank: S.players.map((_, i) => i), men: this.men, secs: 0 }, awards = [], best = (key, least = 1) => { const l = o.men.map((m, i) => [m[key], i]).sort((a, b) => b[0] - a[0]); return l[0][0] >= least && (!l[1] || l[0][0] > l[1][0]) ? l[0] : null; }, n = (k, one, many) => `${k} ${k === 1 ? one : many}`, add = (title, x, text) => x && awards.push([title, S.players[x[1]], text(x[0])]);
    add('Toy popper 💥', best('pops'), (k) => n(k, 'toy popped', 'toys popped')); add('Treasure hunter 🎁', best('gifts'), (k) => n(k, 'secret or present', 'secrets and presents')); add('Guardian angel 😇', best('saves'), (k) => `freed ${n(k, 'friend', 'friends')}`); add('Best wrapped', best('falls', 2), (k) => `gift-wrapped ${k} times`); const none = o.men.findIndex((m, i) => !m.falls && !S.players[i].bot); if (awards.length < 4 && none >= 0) awards.push(['Not a scratch', S.players[none], 'never gift-wrapped']);
    return { title: 'Christmas is saved!', rows: o.rank.map((i) => { const m = o.men[i]; return { p: S.players[i], note: n(m.pops, 'toy', 'toys') + (m.gifts ? `, ${m.gifts} 🎁` : ''), score: m.pts }; }), awards: awards.slice(0, 4), again: null };
  }
}

/** What happens in the workshop, and what you see and hear of it. this: the Shooter above. */
const HAPPENS = {
  wake(e) { const f = this.foes.get(e.id); if (!f) return; if (!f.news.length) { f.act = f.kind === 'B' ? 'roar' : f.kind === 'j' ? 'pop' : 'walk'; f.t = 0; } const l = this.loud(f.x, f.y); if (f.kind === 'B') { yule.roar(); this.line('“WHO DARES TO WAKE THE KING?”', ANGRY); this.view.shake = 0.8; } else if (f.kind === 's') yule.wind(l); else if (f.kind === 'j') { yule.boing(l); yule.laugh(l); } else yule.quack(l); },
  shot(e) { this.shots.push({ ...e.s }); yule[e.s.what === 'nut' ? 'crack' : 'cork'](this.loud(e.s.x, e.s.y)); },
  bite(e, S) { const f = this.foes.get(e.id); if (f && f.kind === 'j') yule.boing(this.loud(e.x, e.y)); if (e.i === S.me) this.ouch(e.hurt); },
  gone(e, S) {
    const f = this.foes.get(e.id); if (!f) return; this.foes.delete(e.id); this.view.pop(f); yule.pop(0.25 + this.loud(f.x, f.y) * 0.75); if (f.kind === 'B') { yule.boom(); this.view.shake = 1; }
    if (e.by === S.me && S.me >= 0) { this.useful = performance.now(); this.view.float(f.x, f.z + f.h, f.y, '+' + KINDS[f.kind].points, 'yu-plus'); if (Math.random() < 0.4) this.bar.feel('mad', 0.8); }
  },
  bang(e) { const l = this.loud(e.x, e.y); this.view.bang('fire', e.x, e.y, e.z + 0.5, 2.6, 0.4); this.view.shake = Math.max(this.view.shake, l * 0.7); yule.bang(l); },
  boom(e, S) { if (e.i !== undefined) { if (e.i !== S.me) this.burst(e.x, e.y, e.z); return; } this.view.shake = Math.max(this.view.shake, 0.4 + this.loud(e.x, e.y) * 0.6); yule.stomp(0.4 + this.loud(e.x, e.y) * 0.6); for (let k = 0; k < 14; k++) { const a = (k / 14) * 6.2832; this.view.bang('puff', e.x + Math.cos(a) * e.r * 0.62, e.y + Math.sin(a) * e.r * 0.62, 0.35, 1.4, 0.5); } },
  new(e) { if (!e.kind || this.foes.has(e.f)) return; const f = this.toy({ id: e.f, kind: e.kind, x: e.x, y: e.y, z: e.z, a: e.a, act: 'walk', t: 0, hp: e.hp, max: e.hp }); this.foes.set(e.f, f); this.view.bang('puff', f.x, f.y, f.z + 0.6, 1.6, 0.4); (f.kind === 'j' ? yule.laugh : f.kind === 's' ? yule.wind : yule.quack)(this.loud(f.x, f.y)); },
  call() { yule.roar(); this.line('The King calls his rubber ducks!', ANGRY); }, angry() { yule.roar(); this.line('Now the King is really angry!', ANGRY); this.view.shake = 0.7; },
  took(e, S) { const t = L.things[e.k]; if (this.men[e.i]) this.men[e.i].taken.add(e.k); if (!t || t.kind !== 'K') return; S.gold = true; this.useful = performance.now(); if (e.i !== S.me) { this.line(`${this.mate(e.i)} found the GOLDEN BAUBLE!`, GOLD); yule.key(); } this.line('The golden gate in the storeroom will open now.'); },
  ow(e) { const s = this.shots.find((q) => q.id === e.s), k = this.men[e.i]; if (s) s.done = true; if (k) this.view.chip(k.x, k.y, k.z + 1, 'cane'); },
  down(e, S) { const k = this.men[e.i]; if (!k) return; k.down = 1; k.falls = e.n; if (e.i === S.me) { if (!this.h.down) { this.h.down = true; this.h.hp = 0; k.fell = performance.now(); } return; } yule.down(this.loud(k.x, k.y)); if (!S.heats) this.line(`${this.mate(e.i)} is gift-wrapped! Stand close to free them.`); },
  up(e, S) { const k = this.men[e.i]; if (!k) return; k.down = 0; k.help = 0; k.news = []; const h = k.h; if (e.i === S.me) { thick(e.l, h); Object.assign(h, { down: false, vx: 0, vy: 0, vz: 0, wait: 200 }); this.ez = h.z + EYE; this.safe = performance.now() + 2500; this.shots = this.shots.filter((s) => s.left > 0); yule.up(); this.view.splashOf(GREEN, 0.4); if (e.by !== null) this.line(`${this.mate(e.by)} freed you!`, GREEN); } else { k.x = e.l[0] / 100; k.y = e.l[1] / 100; k.z = e.l[2] / 100; h.hp = e.l[4]; if (e.by === S.me && S.me >= 0) { this.line(`You freed ${this.mate(e.i)}! 40 points.`, GREEN); yule.up(); this.bar.feel('grin', 1.2); } } },
  locked(e, S) { if (e.i === S.me) { this.line('Locked! You need the GOLDEN BAUBLE.', GOLD); yule.locked(); this.useful = 0; } },
  open(e, S) { if (this.open.has(e.d)) return; this.open.add(e.d); this.useful = performance.now(); const D = L.doors[e.d], x = (D.cells[0][0] + 0.5) * CELL, y = (D.cells[0][1] + 0.5) * CELL, l = this.loud(x, y); if (D.kind === 'secret') { yule.secret(Math.max(0.5, l)); this.line(e.i === S.me ? 'You found a SECRET! 100 points.' : `${this.mate(e.i)} found a secret.`, e.i === S.me ? GOLD : null); if (e.i === S.me) this.bar.feel('grin', 1.5); } else if (D.kind === 'gold') { yule.gate(); this.line('The golden gate opens…', GOLD); } else yule.door(l); },
  check(e, S) { if (e.id <= S.check) return; S.check = e.id; this.useful = performance.now(); yule.check(); this.line('Checkpoint! From here on you start again here.', GREEN); },
  won(e, S) { S.phase = 'won'; this.pads.drop(); for (const f of this.foes.values()) if (f.kind !== 'B') this.view.pop(f); this.foes.clear(); this.shots = []; if (this.h && this.h.down) { this.h.down = false; this.h.hp = 50; } for (const k of this.men) k.down = 0; if (!this.demo) this.banner('He’s cracked!', 'The toys are themselves again. Merry Christmas!'); this.bar.feel('grin', 9); yule.win(); buzz([60, 60, 60, 60, 200]); },
};
