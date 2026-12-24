// The referee of Yule Nukem. The toys live here, and so do the elves, the doors and the points.
// Everyone's own phone walks and shoots for its own player, decides whether something hit them,
// and says so. That way a slow line never costs anybody a shot, or a life.
import { Room } from '../room.js';
import { LEVEL, CELL } from './level.js';
import { cellAt, sees } from './world.js';
import { newToys, add, step, wake, harm, splash, burst, doors, pack, grazes, along, KINDS, MOODS, BEAT, DT } from './foes.js';
import { ARMS, ORDER, GOODS, wants, take } from './arms.js';
import { newHero, stepHero, fire, hurt, strikes, EYE, FULL } from './hero.js';
import { newMind, think } from './bot.js';

export const COUNT = 5200; const HOLD = 3300, PATIENCE = 12000; // ms: the countdown; how long it still takes once the last phone is ready; how long we wait for that phone
const SILENT = 4000; // so long without news from a phone, and the toys leave its player alone
export const TURN = 100000; // on a shared phone, for one player
const ALONE = 3.2, WAIT = 11, HELP = 1.4, SAFE = 2.5; // seconds: back on your feet without friends, with friends, with a friend next to you; and left in peace after that
/** The first to pick one of these up wakes somebody: [who, where]. */
export const TRAPS = {
  S: [['d', 10, 37], ['d', 13, 37], ['d', 16, 36], ['s', 10, 30], ['j', 26, 29]],
  L: [['s', 28, 20], ['s', 28, 22], ['j', 30, 24], ['j', 30, 16]],
  K: [['s', 15, 22], ['s', 24, 22], ['s', 17, 26], ['j', 19, 24], ['j', 14, 17], ['d', 14, 26], ['d', 24, 26], ['d', 17, 16], ['d', 22, 16]],
};
export const PRIZE = { secret: 100, help: 40, fall: -25 };

/** A hero in as few numbers as possible, and back. */
export const slim = (h, shots = 0, busy = 0, p = 0) => [Math.round(h.x * 100), Math.round(h.y * 100), Math.round(h.z * 100), Math.round(h.a * 1000), h.hp, h.wool, ORDER.indexOf(h.arm), (h.have.cane ? 1 : 0) + (h.have.pud ? 2 : 0), h.ice, h.canes, h.puds, shots, busy, Math.round(p * 1000)];
export const thick = (l, h = newHero(0, 0)) => Object.assign(h, { x: l[0] / 100, y: l[1] / 100, z: l[2] / 100, a: l[3] / 1000, hp: l[4], wool: l[5], arm: ORDER[l[6]] || 'snow', have: { snow: true, cane: !!(l[7] & 1), pud: !!(l[7] & 2) }, ice: l[8], canes: l[9], puds: l[10] });
const fine = (l) => Array.isArray(l) && l.length === 14 && l.every(Number.isFinite) && l[0] > 0 && l[1] > 0 && l[0] < LEVEL.w * CELL * 100 && l[1] < LEVEL.h * CELL * 100;

export class Yule extends Room {
  static kind = 'yule'; static least = 1; static beat = BEAT;
  static defaults = { mood: 'lively', from: 'yard' };

  setUp() { this.S = null; this.W = null; this.men = []; this.busy = new Set(); this.goAt = 0; this.until = 0; this.puds = []; this.ev = []; }

  // ---------- one night in the workshop ----------
  start() {
    if (this.roster.length < this.constructor.least) return; this.openCup(); const people = this.roster.filter((r) => !r.bot);
    this.S = { id: Math.floor(Math.random() * 2 ** 31), mood: MOODS[this.set.mood] ? this.set.mood : 'lively', from: this.set.from === 'king' ? 'king' : 'yard', players: this.roster.map((r) => this.seat(r)),
      heats: !this.net && people.length > 1 ? people.map((r) => r.id) : null }; // several people on one phone play in turns
    const S = this.S, n = S.heats ? S.players.length - S.heats.length + 1 : S.players.length;
    this.W = newToys(LEVEL, n, S.mood); this.check = 0; this.gold = false; this.turn = 0; this.puds = []; this.ev = []; this.base = 0; this.won = false; this.sprung = []; this.ends = null;
    if (S.from === 'king') { this.check = LEVEL.checks.length - 1; this.gold = true; for (const f of this.W.foes) if (f.kind !== 'B') f.act = 'gone'; }
    this.men = S.players.map((p, i) => this.body(p, i)); this.lobby(); this.line('start');
  }
  seat(r) { return { id: r.id, name: r.name, color: r.color, hat: r.hat, bot: r.bot || null, boost: r.boost, assist: r.assist }; }
  body(p, i) {
    const at = this.spot(i), h = newHero(at.x, at.y); if (this.S.from === 'king') { Object.assign(h, { wool: 60, ice: 60, canes: 30, puds: 12, arm: 'cane' }); h.have.cane = h.have.pud = true; }
    return { h, mind: newMind(p.bot || 'normal'), heard: Date.now(), away: false, out: !!this.S.heats && !p.bot && p.id !== this.S.heats[this.turn], down: 0, help: 0, safe: 0, shots: 0, pitch: 0, busy: 0, pts: 0, pops: 0, falls: 0, gifts: 0, saves: 0, taken: new Set() };
  }
  /** Where player i begins: in the yard, or round the last checkpoint. */
  spot(i) { if (!this.check) { const s = LEVEL.starts[(i * 3 + 1) % LEVEL.starts.length]; return { x: s[0], y: s[1] }; } const c = LEVEL.checks[this.check], a = i * 2.4; return i ? { x: c.x + Math.cos(a) * 1.1, y: c.y + Math.sin(a) * 1.1 } : { x: c.x, y: c.y }; }
  /** Everybody ready? On a shared phone, first the right person has to take it. */
  line(t = 'snap') {
    const S = this.S, now = Date.now(); this.base = this.W.k; this.phase = S.heats ? 'pass' : 'grid'; this.goAt = now + COUNT - this.W.k * BEAT; this.lined = now; this.held = false;
    this.busy = new Set(S.heats || this.demo ? [] : S.players.filter((p) => !p.bot && this.present(p.id)).map((p) => p.id)); this.send({ ...this.word(), t }); this.save();
  }
  present(id) { return this.roster.some((r) => r.id === id && r.on); }
  /** Milliseconds in the workshop. In the countdown it is still before `base`. */
  clock() { return this.phase === 'pass' ? this.base * BEAT - COUNT : Date.now() - this.goAt; }
  word() {
    return { t: 'snap', game: 'yule', S: this.S, phase: this.phase, clock: this.clock(), s: this.goAt, base: this.base, turn: this.S.heats ? this.S.heats[this.turn] : null, left: this.turnEnds ? Math.max(0, this.turnEnds - this.W.k * BEAT) : null, W: pack(this.W), gold: this.gold, check: this.check, wait: this.held ? [...this.busy] : null, over: this.phase === 'over' ? this.ends : null,
      men: this.men.map((m) => ({ l: slim(m.h, m.shots, m.busy, m.pitch), out: m.out, down: m.down, away: m.away, pts: m.pts, pops: m.pops, falls: m.falls, gifts: m.gifts, saves: m.saves, taken: [...m.taken] })) };
  }
  catchUp(link) { link.send(this.word()); }
  /** Somebody comes in halfway: the more the merrier. */
  late(r) { const S = this.S; if (!S || S.heats || this.phase === 'over' || S.players.some((p) => p.id === r.id)) return; const p = this.seat(r); S.players.push(p); this.men.push(this.body(p, S.players.length - 1)); this.send(this.word()); this.save(); }
  /** Only for phones that already have the whole picture. */
  report(m, quick) { this.deliver(m); for (const l of this.links.keys()) l.send(m, quick); }

  // ---------- what the players say ----------
  hear(id, m, link) {
    const S = this.S; if (!S || this.phase === 'over' || m.n !== S.id) return;
    if (m.t === 'ready' && this.phase === 'pass') { this.phase = 'grid'; this.goAt = Date.now() + 3300 - this.base * BEAT; this.tellTime(); return; }
    if (m.t === 'here') { if (this.busy.delete(id) && this.phase === 'grid' && this.clock() - this.base * BEAT > -HOLD) { this.goAt = Date.now() + HOLD - this.base * BEAT; this.tellTime(); } return; }
    const i = S.players.findIndex((p) => p.id === id), k = this.men[i]; if (!k || k.out || S.players[i].bot) return; k.heard = Date.now(); k.away = false;
    if (m.t === 'me') { if (!fine(m.l) || k.down || m.up !== k.falls) return; thick(m.l, k.h); k.shots = m.l[11]; k.busy = m.l[12]; k.pitch = m.l[13] / 1000; if (this.phase === 'grid' || k.h.hp > 0) return; this.fell(i); return; }
    if (this.phase !== 'play' && this.phase !== 'won') return;
    if (m.t === 'hits' && Array.isArray(m.l)) for (const q of m.l.slice(0, 40)) { const f = this.foe(q[0]); if (f && q[1] > 0) harm(LEVEL, this.W, f, Math.min(260, q[1]), i, this.ev); }
    else if (m.t === 'lob' && fine(m.l)) this.report({ t: 'lob', n: S.id, i, l: m.l });
    else if (m.t === 'blast' && [m.x, m.y, m.z].every(Number.isFinite)) this.boom(m.x, m.y, m.z, i);
    else if (m.t === 'take') this.takes(i, m.k); else if (m.t === 'ow') this.ev.push({ e: 'ow', s: m.s, i }); else if (m.t === 'down' && m.up === k.falls && !k.down) this.fell(i);
    this.flush();
  }
  foe(id) { return this.W.foes.find((f) => f.id === id); }
  boom(x, y, z, i) { const [r, n] = ARMS.pud.blast, p = this.S.players[i]; this.ev.push({ e: 'boom', x, y, z, r, i }); splash(LEVEL, this.W, x, y, z, r, n * (1 + (p.boost || 0) / 100), i, this.ev); }
  takes(i, id) {
    const t = LEVEL.things.find((q) => q.id === id), k = this.men[i]; if (!t || KINDS[t.kind] || k.taken.has(id) || (t.kind === 'K' && this.gold)) return; k.taken.add(id); const G = GOODS[t.kind];
    if (G.points) { k.pts += G.points; k.gifts++; } if (G.key) { this.gold = true; k.pts += 50; } if (TRAPS[t.kind] && !this.sprung.includes(t.kind)) { this.sprung.push(t.kind); this.trap(TRAPS[t.kind]); } this.ev.push({ e: 'took', i, k: id }); this.save();
  }
  trap(list) { const W = this.W, L = LEVEL; for (const [kind, x, y] of list) { const f = add(W, kind, (x + 0.5) * CELL, (y + 0.5) * CELL, L.floor[y * L.w + x], 0); this.ev.push({ e: 'new', f: f.id }); f.act = 'walk'; } }

  // ---------- falling over and getting up ----------
  fell(i) { const k = this.men[i]; if (k.down) return; k.down = this.W.k || 1; k.help = 0; k.falls++; k.h.hp = 0; k.pts = Math.max(0, k.pts + PRIZE.fall); this.ev.push({ e: 'down', i, n: k.falls }); }
  up(i, by) {
    const k = this.men[i], at = by === undefined ? this.spot(i) : k.h; Object.assign(k.h, { x: at.x, y: at.y, vx: 0, vy: 0, hp: by === undefined ? FULL : 50, down: false }); if (by === undefined) k.h.z = 0; k.down = 0; k.safe = this.W.k + SAFE / DT; k.heard = Date.now(); if (by !== undefined) { this.men[by].saves++; this.men[by].pts += PRIZE.help; }
    this.ev.push({ e: 'up', i, l: slim(k.h), by: by ?? null });
  }
  floor(i) {
    const k = this.men[i], S = this.S, near = this.men.findIndex((o, j) => j !== i && !o.down && !o.out && !o.away && Math.hypot(o.h.x - k.h.x, o.h.y - k.h.y) < 1.8), gone = (this.W.k - k.down) * DT;
    k.help = near >= 0 ? k.help + DT : Math.max(0, k.help - DT); if (k.help >= HELP) return this.up(i, near);
    if (S.heats && !S.players[i].bot) { if (gone > 2) this.pass(); return; } if (gone > (this.men.some((o) => !o.down && !o.out && !o.away) ? WAIT : ALONE)) this.up(i);
  }
  /** The shared phone goes to the next in line, who carries on where this one stopped. */
  pass() {
    this.flush(); if (this.phase !== 'play') return; /* the King fell at the very last moment */ const S = this.S, was = this.men[S.players.findIndex((p) => p.id === S.heats[this.turn])]; this.turn = (this.turn + 1) % S.heats.length; const i = S.players.findIndex((p) => p.id === S.heats[this.turn]), k = this.men[i], at = was.down ? this.spot(0) : was.h;
    k.h = { ...was.h, have: { ...was.h.have }, x: at.x, y: at.y, z: was.down ? 0 : was.h.z, vx: 0, vy: 0, hp: was.down ? FULL : Math.max(60, was.h.hp), down: false }; k.taken = new Set([...was.taken]); was.out = true; was.down = 0; Object.assign(k, { out: false, down: 0, safe: this.W.k + 60, heard: Date.now() }); this.line();
  }

  // ---------- the clock ----------
  tick() {
    const S = this.S, now = Date.now(); if (!S) return;
    if (this.phase === 'grid') {
      const was = this.held, left = () => this.clock() - this.base * BEAT; for (const id of this.busy) if (now - this.lined > PATIENCE || !this.present(id)) this.busy.delete(id);
      this.held = this.busy.size > 0 && (was || left() > -HOLD); if (this.held) this.goAt = now + HOLD - this.base * BEAT; if (this.held !== was || (left() < -300 && now - (this.told || 0) > 450)) this.tellTime();
      if (left() >= 0) { this.phase = 'play'; this.turnEnds = S.heats ? this.base * BEAT + TURN : 0; for (const k of this.men) k.heard = Math.max(k.heard, now); this.tellTime(); }
    }
    if (this.phase === 'won' && now > this.until) return this.finish(); if (this.phase !== 'play' && this.phase !== 'won') return;
    let to = Math.floor(this.clock() / BEAT); if (to - this.W.k > 50) { this.goAt = now - (this.W.k + 1) * BEAT; to = this.W.k + 1; this.tellTime(); } // this phone was asleep, and so was the workshop
    while (this.W.k < to && (this.phase === 'play' || this.phase === 'won')) this.beat(now);
    if (this.phase !== 'play' && this.phase !== 'won') return; this.flush(); if (now - (this.cast_ || 0) > 95) { this.cast_ = now; this.news(); } if (now - (this.kept || 0) > 1500) { this.kept = now; this.save(); }
  }
  tellTime() { this.told = Date.now(); this.report({ t: 'go', n: this.S.id, phase: this.phase, clock: this.clock(), s: this.goAt, base: this.base, w: this.held ? this.S.players.map((p, i) => (this.busy.has(p.id) ? i : -1)).filter((i) => i >= 0) : null }); }
  flush() { for (const e of this.ev) if (e.e === 'gone') this.popped(this.foe(e.id)); /* which may add to the list */ else if (e.e === 'new') { const f = this.foe(e.f); Object.assign(e, { kind: f.kind, x: f.x, y: f.y, z: f.z, a: f.a, hp: f.max }); } if (this.ev.length) this.report({ t: 'ev', n: this.S.id, k: this.W.k, l: this.ev.splice(0) }); }
  /** Where everybody and everything is. Old news in a moment. */
  news() {
    const f = this.W.foes.filter((q) => q.act !== 'gone' && q.act !== 'sleep').map((q) => [q.id, Math.round(q.x * 100), Math.round(q.y * 100), Math.round(q.z * 100), Math.round((q.a % 6.2832) * 100), q.act, q.t, Math.round((q.hp / q.max) * 100)]);
    this.report({ t: 'w', n: this.S.id, at: this.clock(), k: this.W.k, p: this.men.map((m) => (m.out ? null : [...slim(m.h, m.shots, m.busy, m.pitch), m.down, Math.round((m.help / HELP) * 100), m.away ? 1 : 0, m.pts])), f }, true);
  }
  beat(now) {
    const S = this.S, W = this.W, L = LEVEL, open = doors(W), ev = this.ev, from = ev.length, king = W.foes.find((f) => f.kind === 'B');
    if (king && king.act === 'gone' && this.phase === 'play' && !ev.length) { this.popped(king); this.flush(); return; } // this phone went out just as he fell
    this.men.forEach((k, i) => { if (S.players[i].bot || k.out) return; if (this.phase === 'play' && !k.away && now - k.heard > SILENT) k.away = true; });
    if (!this.demo && this.men.every((k, i) => S.players[i].bot || k.out || k.away)) { W.k++; return; } // nobody is watching
    this.elves(open, ev); step(L, W, this.men.map((k, i) => ({ i, x: k.h.x, y: k.h.y, z: k.h.z, ok: !k.out && !k.down && !k.away && k.safe < W.k && this.phase === 'play' })), ev); this.lobs(open, ev);
    for (const s of W.shots) this.men.forEach((k, i) => { if (S.players[i].bot && !k.down && s.left > 0 && grazes(s, W.k - 1, W.k, k.h)) { s.left = 0; ev.push({ e: 'ow', s: s.id, i }); this.ouch(i, s.hurt); } });
    this.men.forEach((k, i) => { if (k.out) return; if (k.down) this.floor(i); else if (!k.away) this.around(i, k, open, ev); }); if (this.phase !== 'play' && this.phase !== 'won') return;
    for (const e of ev.slice(from)) { if (e.e === 'bite' && S.players[e.i].bot) this.ouch(e.i, e.hurt); }
    if (this.turnEnds && W.k * BEAT > this.turnEnds && this.phase === 'play' && !W.foes.some((f) => f.act === 'aim' || f.act === 'fuse' || f.act === 'bite')) this.pass();
  }
  /** Hurts an elf. */
  ouch(i, n) { const k = this.men[i]; if (k.down || k.safe > this.W.k) return; hurt(k.h, n / (1 + (this.S.players[i].boost || 0) / 125)); if (k.h.hp <= 0) this.fell(i); }
  popped(f) {
    const K = KINDS[f.kind], all = Object.values(f.by).reduce((a, b) => a + b, 0); let best = -1; for (const [i, n] of Object.entries(f.by)) { const k = this.men[i]; if (!k) continue; k.pts += Math.round((K.points * n) / all); if (best < 0 || n > f.by[best]) best = i; } if (best >= 0) this.men[best].pops++;
    if (f.kind !== 'B' || this.won) return; this.won = true; this.phase = 'won'; this.until = Date.now() + 8000; this.turnEnds = 0; for (const o of this.W.foes) if (o.act !== 'gone') burst(LEVEL, this.W, o, null, []); this.ev.push({ e: 'won', x: f.x, y: f.y }); this.save();
  }
  /** What somebody walks into: doors, checkpoints, and for elves whatever lies on the floor. */
  around(i, k, open, ev) {
    const L = LEVEL, h = k.h, bot = this.S.players[i].bot, cx = Math.floor(h.x / CELL), cy = Math.floor(h.y / CELL);
    for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) {
      const id = x < 0 || y < 0 || x >= L.w || y >= L.h ? -1 : L.door[y * L.w + x]; if (id < 0 || this.W.open.includes(id)) continue; const D = L.doors[id], reach = D.kind === 'secret' ? 0.42 : 1.1, dx = Math.max(0, Math.abs(h.x - (x + 0.5) * CELL) - CELL / 2), dy = Math.max(0, Math.abs(h.y - (y + 0.5) * CELL) - CELL / 2); if (dx > reach || dy > reach || (D.kind === 'secret' && bot)) continue;
      if (D.kind === 'gold' && !this.gold) { if (!bot && !(this.W.k < (k.said || 0))) { k.said = this.W.k + 80; ev.push({ e: 'locked', i }); } continue; }
      this.W.open.push(id); doors(this.W); ev.push({ e: 'open', d: id, i }); if (D.kind === 'secret') { k.pts += PRIZE.secret; k.gifts++; }
      if (D.kind === 'gold') for (const f of this.W.foes) if (f.kind === 'B') wake(L, this.W, f, ev);
    }
    for (const c of L.checks) if (c.id > this.check && Math.hypot(c.x - h.x, c.y - h.y) < 3.2 && Math.abs(c.y - h.y) < 2.2) { this.check = c.id; ev.push({ e: 'check', id: c.id, i }); }
    if (bot) for (const t of L.things) if (!KINDS[t.kind] && t.kind !== '$' && !k.taken.has(t.id) && Math.hypot(t.x - h.x, t.y - h.y) < 0.9 && !(t.kind === 'K' && this.gold) && wants(h, t.kind)) { take(h, t.kind); this.takes(i, t.id); }
  }
  elves(open, ev) {
    const S = this.S, W = this.W, L = LEVEL; if (!S.players.some((p) => p.bot)) return; if (!this.may || this.may.gold !== this.gold) { this.may = new Set(L.doors.filter((d) => d.kind === 'door' || (d.kind === 'gold' && this.gold)).map((d) => d.id)); this.may.gold = this.gold; }
    const T = { L, W, open, may: new Set([...this.may, ...open]), men: this.men.map((k, i) => ({ h: k.h, down: k.down, out: k.out, away: k.away, bot: S.players[i].bot })), gold: this.gold, taken: this.men.map((k) => k.taken), reach: (t) => W.field && W.field[cellAt(L, t.x, t.y)] < 14 };
    this.men.forEach((k, i) => {
      const p = S.players[i], h = k.h; if (!p.bot || k.down || k.out) return; const d = think(T, i, k.mind, DT); stepHero(L, h, d.ahead, d.side, DT, open); k.busy = Math.hypot(h.vx, h.vy) > 1 ? 1 : 0; if (!d.fire) return;
      const s = fire(L, h, W.foes, open, { boost: p.boost, help: true }); if (!s) return; k.shots++; k.pitch = s.p; if (s.arm === 'pud') { const c = Math.cos(s.p), q = { x: h.x, y: h.y, z: h.z + EYE - 0.2, dx: Math.cos(s.a) * c, dy: Math.sin(s.a) * c, dz: Math.sin(s.p), v: ARMS.pud.speed, k: W.k, by: i, end: W.k + 60 }; this.puds.push(q); this.report({ t: 'lob', n: S.id, i, l: slim(h, k.shots, 0, s.p) }); } else for (const [f, n] of s.hits) harm(L, W, f, n * 0.8, i, ev);
    });
  }
  /** The elves' puddings in the air. */
  lobs(open, ev) {
    const W = this.W, L = LEVEL; if (!this.puds.length) return; const left = [];
    for (const q of this.puds) { const a = along(q, W.k - 1), b = along(q, W.k), f = W.foes.find((o) => o.act !== 'gone' && strikes(a.x, a.y, a.z, q.dx, q.dy, q.dz, { ...o, r: o.r + 0.2 }, b.m - a.m) >= 0), clear = sees(L, a, b, open); if (!f && clear && W.k < q.end) { left.push(q); continue; } const at = f || !clear ? a : b; this.boom(at.x, at.y, at.z, q.by); }
    this.puds = left;
  }

  // ---------- the result ----------
  finish() {
    const S = this.S; this.phase = 'over'; this.turnEnds = 0; const rank = this.men.map((_, i) => i).sort((a, b) => this.men[b].pts - this.men[a].pts); this.ends = { rank, men: this.men.map((k) => ({ pts: k.pts, pops: k.pops, falls: k.falls, gifts: k.gifts, saves: k.saves })), secs: Math.round((this.W.k * BEAT) / 1000) }; this.send({ t: 'over', n: S.id, ...this.ends }); this.save();
    this.settle({ rows: rank.map((i) => { const p = S.players[i]; return { id: p.id, name: p.name, color: p.color, hat: p.hat, bot: p.bot, team: 0, key: this.men[i].pts }; }), star: this.star() });
  }
  /** Two extra points in the Family Cup for whoever found the most presents. */
  star() { const l = this.men.map((k, i) => [k.gifts, this.S.players[i]]).filter((q) => !q[1].bot).sort((a, b) => b[0] - a[0]); return l.length && l[0][0] && (!l[1] || l[0][0] > l[1][0]) ? { id: l[0][1].id, icon: '🎁' } : null; }

  // ---------- surviving a reload ----------
  keeps() { return this.S && { snap: { S: this.S, W: pack(this.W), phase: this.phase, base: this.base, turn: this.turn, turnEnds: this.turnEnds, gold: this.gold, check: this.check, won: this.won, sprung: this.sprung, ends: this.ends, men: this.men.map(({ mind, ...k }) => ({ ...k, taken: [...k.taken] })) } }; }
  restore({ snap }) {
    const now = Date.now(); Object.assign(this, { S: snap.S, W: snap.W, phase: snap.phase, base: snap.base, turn: snap.turn, turnEnds: snap.turnEnds, gold: snap.gold, check: snap.check, won: snap.won, sprung: snap.sprung, ends: snap.ends, puds: [], ev: [], held: false, until: now + 5000, lined: now });
    this.men = snap.men.map((k, i) => ({ ...k, taken: new Set(k.taken), mind: newMind(this.S.players[i].bot || 'normal'), heard: now + 6000, away: false })); this.goAt = now + 2600 - this.W.k * BEAT;
    if (this.phase === 'play' || this.phase === 'grid') { if (this.S.heats) this.phase = 'pass'; else this.phase = 'grid'; this.base = this.W.k; this.goAt = now + COUNT - this.base * BEAT; } // a moment to get your thumbs back in place
  }
}
