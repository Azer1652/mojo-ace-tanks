// Bauble Bombers on this device: arrows to walk with (or, on a shared phone, a thumb that you drag), a button (or a tap, or a second finger) that lays a bauble, and what the screen says.
// The round is a film that this phone makes for itself, as in sled bumping: what you do is in the very next picture, whoever is the host.
import { $, el, clamp } from '../play.js';
import { COLORS, css } from '../models.js';
import { sfx, buzz, setHurry } from '../audio.js';
import { Bump } from '../sled/play.js';
import { Tape } from '../sled/tape.js';
import { board, thumb, cell, blast, left, bombAt, falling, RULES, GIFTS, MOST, KINDS, DASH, TPS, FUSE, LONG, SHORT, KICK, BELT, DX, DZ, BOX, WALL, WARN } from './sim.js';
import { THROW } from './host.js';
import { bomb } from './sounds.js';
import { wide, newThumb, feel } from './pad.js';

const DEAD = 6, REACH = 16, TURN = 1.25, SIDE = 0.35; // a thumb that you drag: how far before you walk, how far the middle stays behind, how much further it has to go the other way to turn, and from when on the other way is your second choice
const HOT = 46; // so many ticks before a bauble bursts you see on the floor how far it reaches
const ONCE = { lay: 30, boom: 40, box: 40, show: 60, burn: 40, got: 40, save: 60, fell: 90, kick: 12, thud: 12, hop: 20, pop: 20, land: 90, toss: 40, fizz: 40 };
const LOOK = '<svg viewBox="0 0 48 48"><path class="s" d="M29 11c3-5 7-6 11-5"/><path class="f" d="m40 1 1.4 3.4L45 5.5l-3.6 1.3L40 10l-1.4-3.2L35 5.5l3.6-1.1Z"/><rect class="c" x="18" y="9" width="11" height="7" rx="2"/><circle class="b" cx="23" cy="29" r="15"/><path class="w" d="M12.5 26a11 11 0 0 1 7-7"/></svg>';
const ARROWS = `<svg viewBox="0 0 150 150">${[90, 270, 180, 0].map((r) => `<g transform="rotate(${r} 75 75)"><path class="arm" d="M50 50V17a15 15 0 0 1 15-15h20a15 15 0 0 1 15 15v33L75 75Z"/><path class="tip" d="M75 15 91 37H59Z"/></g>`).join('')}</svg>`; // right, left, down, up: the ways 1 to 4
/** What you have found: what to call it above your head, and what it does, for whoever finds one for the first time. */
export const GOOD = {
  big: ['Bigger baubles!', 'Bigger: the blast reaches one square further'], more: ['One more bauble!', 'One more: lay another bauble at the same time'], skates: ['Faster!', 'Skates: you go faster'], boots: ['Boots!', 'Boots: walk into a bauble to kick it away'],
  wool: ['A warm jumper!', 'Jumper: the first blast does nothing to you'], star: ['Star baubles!', 'Star: your blasts go right through presents'], giant: ['A GIANT bauble!', 'Giant: your next bauble is enormous. Run!'], sprouts: ['Yuck, sprouts!', 'Sprouts! For five seconds you drop baubles'],
};

export class Bomber extends Bump {
  static box = 'bomb'; static sounds = bomb; static button = ['Lay a bauble', LOOK]; static rest = THROW; static stick = 2;
  static words = { go: 'Go!', king: 'is the last one standing', still: 'Still standing!', gone: 'Everybody is out!' };

  constructor(view, send, on) { super(view, send, on); this.row = el('div', 'bb-row'); this.row.hidden = true; this.cross = el('div', 'bb-pad'); this.cross.innerHTML = ARROWS; this.cross.hidden = true; this.box.append(this.cross, this.row); this.dashEl.append(this.nameEl = el('span', '', 'Bauble'), this.leftEl = el('b', 'n')); this.hot = new Float32Array(200); this.seen = new Map(); this.found = new Set(); this.thrown = {}; this.bombs = []; }
  leave() { super.leave(); this.row.hidden = this.cross.hidden = true; }
  hush() { bomb.fuse(0); }
  land(M) { return board(M.top, M.on.length, M.seed, M.secs); }
  reel(M) { this.seen.clear(); this.thrown = {}; return new Tape(this.L, M.spots, M.players.map((p) => ({ boost: p.boost, assist: p.assist })), 0, RULES); }
  /** Somebody who is out has thrown a small bauble: everybody sees where it is going to land. */
  coming(b, quiet) { const F = this.F; F.T.roll(b); if (this.balls.some((q) => q.at === b.at && q.i === b.i)) return; this.balls = this.balls.filter((q) => q.at > b.at - 500).concat(b).slice(-9); if (!quiet) bomb.toss(this.own.includes(b.i) ? 1 : 0.6); }
  /** Somebody is really out. Everybody who is still in gets a point, and so does whoever did it. */
  gone(m) {
    const S = this.S, p = S.players[m.i], by = m.by >= 0 && m.by !== m.i ? S.players[m.by] : null; if (this.outs.has(m.i)) return; this.outs.add(m.i); this.chips(); this.status(); if (this.demo) return; for (const j of this.own) if (j !== m.i && !this.outs.has(j)) this.view.plus(j, m.by === j ? '+2' : '+1', m.by === j); else if (j === m.by) this.view.plus(j, '+1', true);
    if (this.own.includes(m.i)) { buzz([50, 40, 80]); this.fingers.forEach((q, id) => { if (q.i === m.i) this.fingers.delete(id); }); this.layout(); }
    if (this.own.includes(m.i) && this.own.length === 1) { $('toasts').replaceChildren(); if (m.left > 0 || S.on.length < 3) this.banner(by ? `${by.name} got you!` : this.ice(m.i) ? 'Buried in snow!' : 'Your own bauble!', S.on.length > 2 ? `${['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][m.left + 1]} of ${S.on.length}` : ''); } else this.toast(by ? `${by.name} got ${p.name}` : this.ice(m.i) ? `${p.name} is buried in snow` : `${p.name} got caught in their own blast`, by ? by.color : p.color);
  }
  /** Was it the snow that got somebody? */
  ice(i) { const p = this.F.T.now.s[i]; return this.F.T.now.c[cell(this.L, p)] === WALL; }

  // ---------- thumbs and keys ----------
  /** Everybody on a shared phone gets the corner that is closest to where they start. */
  layout() {
    const n = this.own.length; if (n > 1 && this.S && this.view.G && this.view.L === this.L) {
      const w = window.innerWidth, h = window.innerHeight, G = this.view.G, at = n === 2 ? (w > h ? [[0.2, 0.5], [0.8, 0.5]] : [[0.5, 0.8], [0.5, 0.2]]) : n === 3 ? [[0.2, 0.8], [0.8, 0.8], [0.5, 0.2]] : [[0.2, 0.8], [0.8, 0.8], [0.2, 0.2], [0.8, 0.2]], from = this.own.map((i) => { const p = this.S.spots[i], [u, v] = G.uv(p.x, p.z); return [(u + 0.5) / G.U, (v + 0.5) / G.V]; }); let best = null, much = 1e9;
      const go = (l, rest, sum) => { if (sum >= much) return; if (!rest.length) { much = sum; best = l; return; } for (const k of rest) go([...l, k], rest.filter((q) => q !== k), sum + Math.hypot(from[k][0] - at[l.length][0], from[k][1] - at[l.length][1])); }; go([], this.own.map((_, k) => k), 0); this.own = best.map((k) => this.own[k]);
    }
    super.layout(); this.cross.hidden = n !== 1; if (n === 1) this.pads[0].p.hidden = true; this.goods(true); this.brim(); this.pads.forEach(({ p }, k) => { const [x, y] = this.rest(k); p.classList.toggle('up', window.innerWidth < window.innerHeight && y < window.innerHeight / 2); p.classList.toggle('east', x > window.innerWidth * 0.6); });
  }
  /** Where the thumbs begin on a shared phone: upright the upper ones are right below the names, and the board fits between them. */
  rest(k) { const n = this.own.length, w = window.innerWidth, h = window.innerHeight, top = (this.over || 92) + 78; if (w > h) return super.rest(k); return [n === 2 || (n === 3 && k === 2) ? w / 2 : k % 2 ? w - 54 : 54, (n === 2 ? k < 1 : k < 2) ? h - 66 : top]; }
  /** Where the names at the top of the screen end: the board begins below them. */
  brim() { const e = $('chips').getBoundingClientRect(); this.over = Math.round(Math.max(window.innerWidth > window.innerHeight ? 47 : 70, e.height ? e.bottom : 0)); $('hud').style.setProperty('--over', this.over + 'px'); $('hud').style.setProperty('--pad', wide(window.innerWidth, window.innerHeight) + 'px'); this.at = null; }
  chips() { super.chips(); this.brim(); }
  /** On the screen: 1 to the right, 2 to the left, 3 down, 4 up. On a board that lies on its side that is another way. */
  way(d) { return this.view.quarter ? [0, 4, 3, 1, 2][d] : d; }
  /** Where the arrows are: their middle and how wide they are. They keep their place when you are out, so that the board does too. */
  arrows() { if (!this.at) { const e = this.cross.getBoundingClientRect(); if (!e.width) return null; this.at = { x: e.left + e.width / 2, y: e.top + e.height / 2, wide: e.width }; } return this.at; }
  /** A phone of your own: a thumb on the arrows, or not far from them, walks. Another finger anywhere else lays a bauble at once, and without a thumb on the arrows a short tap does. */
  second(q) {
    if (this.own.length !== 1) return super.second(q); const m = this.arrows(); if (m && q.x < m.x + m.wide * 0.7 && q.y > m.y - m.wide * 0.7) { q.pad = newThumb(); q.far = 99; /* never a tap */ this.trail(q); return false; } return [...this.fingers.values()].some((f) => f.pad);
  }
  /** On a shared phone the middle of the thumb stays close behind, so that a small move is enough to turn. */
  trail(q, dx, dy) {
    if (q.pad) { const m = this.arrows(); if (m) feel(q.pad, (q.x - m.x) / m.wide, (q.y - m.y) / m.wide); return; } if (this.own.length === 1) return;
    const mx = Math.abs(q.x - (q.px === undefined ? q.x : q.px)), my = Math.abs(q.y - (q.py === undefined ? q.y : q.py)); if (q.flat !== undefined) { /* straight back, but a little askew: that is not a turn */ if (q.flat && (q.x - q.px) * dx < 0 && mx > my) { q.oy += q.y - q.py; dy = q.y - q.oy; } else if (!q.flat && (q.y - q.py) * dy < 0 && my > mx) { q.ox += q.x - q.px; dx = q.x - q.ox; } } q.px = q.x; q.py = q.y; if (Math.hypot(dx, dy) <= DEAD) return; const a = Math.abs(dx), b = Math.abs(dy), flat = (q.flat = q.flat === undefined ? a >= b : q.flat ? a * TURN >= b : a > b * TURN);
    if (flat) { if (a > REACH) q.ox = q.x - Math.sign(dx) * REACH; q.oy += dy * Math.min(1, mx / 34); if (Math.abs(q.y - q.oy) > REACH * 1.4) q.oy = q.y - Math.sign(dy) * REACH * 1.4; } else { if (b > REACH) q.oy = q.y - Math.sign(dy) * REACH; q.ox += dx * Math.min(1, my / 34); if (Math.abs(q.x - q.ox) > REACH * 1.4) q.ox = q.x - Math.sign(dx) * REACH * 1.4; }
  }
  /** Which way one of ours wants to go, on the screen, and which way if that is closed. */
  asks(i) {
    let a = 0, b = 0; for (const q of this.fingers.values()) if (q.i === i && !q.done) { if (this.own.length === 1) { if (q.pad && q.pad.a) ({ a, b } = q.pad); continue; } const dx = q.x - q.ox, dy = q.y - q.oy; if (Math.hypot(dx, dy) <= DEAD) continue; const x = dx > 0 ? 1 : 2, y = dy > 0 ? 3 : 4, flat = q.flat === undefined ? Math.abs(dx) >= Math.abs(dy) : q.flat, u = Math.abs(flat ? dx : dy), v = Math.abs(flat ? dy : dx); a = flat ? x : y; b = v > u * SIDE && v > DEAD * 0.7 ? (flat ? y : x) : 0; }
    if (!a) { // the key that was pressed last goes first
      const n = this.own.indexOf(i), two = this.own.length > 1, keys = [...this.keys].reverse(), of = (k) => { const m = /^(Arrow|Key)(.+)$/.exec(k); if (!m || (m[1] === 'Arrow' ? n !== 0 : n !== (two ? 1 : 0))) return 0; return { Right: 1, Left: 2, Down: 3, Up: 4, D: 1, A: 2, S: 3, W: 4 }[m[2]] || 0; }; for (const k of keys) { const d = of(k); if (!d) continue; if (!a) a = d; else if (!b && d < 3 !== a < 3) b = d; }
    }
    return [a, b];
  }
  steer(i) { const [a, b] = this.asks(i); if (a) this.slid = true; return thumb(this.way(a), b ? this.way(b) : 0); }
  dash(i) {
    if (i === undefined || !this.playing(i) || this.now() < -12) return; const S = this.F.T.now, p = S.s[i]; let n = 0; for (const b of S.b) if (b.by === i && b.kind !== KINDS.SMALL) n++; if (n >= p.more || bombAt(this.L, S, cell(this.L, p))) { sfx.tick(); this.view.nope(i); } this.dashes.set(i, true); this.dashed = true;
  }
  press(i, t, late = false) { const p = this.F.T.now.s[i]; if (!p || p.fell || this.outs.has(i)) return; if (this.want) return this.F.press(i, t, this.want(i, t)); let w = this.steer(i); if (!late && this.dashes.delete(i)) { w += DASH; this.now1 = true; } this.F.press(i, t, w); }
  /** Out, but not out of the game: a small bauble, onto the square you tap. On a shared phone a tap in your corner is enough: it lands close to somebody. */
  lobs() { return !!this.S.ghosts; }
  lob(x, y, i = this.own[0]) {
    const at = this.now(), S = this.F.T.now, L = this.L, ok = (c) => !L.pillar[c] && S.c[c] !== BOX && S.c[c] !== WALL && L.pipe[c] < 0 && !bombAt(L, S, c); if (at < (this.thrown[i] === undefined ? -THROW : this.thrown[i]) + THROW || at - S.s[i].fell < 40 || left(S) < 2) return sfx.tick(); let c = -1;
    if (this.own.length === 1) { const p = this.view.pick(x, y); if (p) { c = p.z * L.W + p.x; if (!ok(c)) { sfx.tick(); return this.view.puffAt(c, 4); } } } else { const l = this.S.on.filter((j) => !S.s[j].fell); for (let k = 0; k < 40 && c < 0 && l.length; k++) { const v = S.s[l[k % l.length]], a = Math.round(v.x) + Math.floor(Math.random() * 5) - 2, b = Math.round(v.z) + Math.floor(Math.random() * 5) - 2; if (a >= 0 && b >= 0 && a < L.W && b < L.H && ok(b * L.W + a)) c = b * L.W + a; } }
    if (c < 0) return; this.thrown[i] = at; if (i === this.own[0]) this.threw = at; this.view.mark(c % L.W, Math.floor(c / L.W)); this.send(this.S.players[i].id, { t: 'roll', n: this.S.n, c }); this.status();
  }

  // ---------- every frame ----------
  /** Who and what is where in this picture. */
  picture(dt, now, at) {
    const S = this.S, F = this.F, T = F.T, L = this.L, N = T.now, off = !!this.closed, show = off ? N.t : clamp(now, 0, F.ran), f = off ? 1 : F.part(at), hot = this.hot.fill(0);
    for (const b of N.b) if (b.fuse < HOT && !off) { const v = 1 - b.fuse / HOT; blast(L, N, cell(L, b), b.reach, b.kind, b.star, (c) => { if (v > hot[c]) hot[c] = v; }); }
    for (const m of this.men) {
      if (!m) continue; const p = N.s[m.i], q = T.was.s[m.i], o = F.off[m.i], jump = Math.abs(p.x - q.x) + Math.abs(p.z - q.z) > 0.9; m.x = (jump ? p.x : q.x + (p.x - q.x) * f) + o.x; m.z = (jump ? p.z : q.z + (p.z - q.z) * f) + o.z; m.d = p.d; m.dir = off ? 0 : p.m; m.hop = p.hop; m.inv = off ? 0 : p.inv; m.jam = off ? 0 : p.jam; m.fell = p.fell && show >= p.fell ? p.fell : 0; m.scare = !off && !p.fell && !p.hop && hot[cell(L, p)] > 0.2;
    }
    const l = this.bombs; l.length = N.b.length; N.b.forEach((b, k) => {
      const whole = b.kind === KINDS.GIANT ? LONG : b.kind === KINDS.SMALL ? SHORT : FUSE, old = whole - b.fuse, key = `${b.by},${N.t - old}`; let s = this.seen.get(key); if (s === undefined) { s = old > 40 ? N.t - old : N.t; this.seen.set(key, s); if (this.seen.size > 90) this.seen.delete(this.seen.keys().next().value); } const v = b.dir ? (b.roll === 2 ? BELT : KICK) * (1 - f) : 0; l[k] = Object.assign(l[k] || {}, { x: b.x - DX[b.dir] * v, z: b.z - DZ[b.dir] * v, by: b.by, fuse: b.fuse + 1 - f, reach: b.reach, kind: b.kind, star: b.star, dir: b.dir, roll: b.roll, age: N.t - s + f });
    });
    const g = this.g || (this.g = {}); return Object.assign(g, { S, L, st: N, hot, bombs: l, tick: show, time: off ? (this.shut = Math.max(this.shut || 0, N.t) + dt * TPS) : show, men: this.men, balls: this.balls, over: this.over || 70, low: this.own.length === 1 && window.innerWidth < window.innerHeight && this.arrows() ? Math.round(window.innerHeight - this.at.y + this.at.wide / 2 + 8) : 0, lead: clamp((this.clock() + 4300) / 3000, 0, 1), crowd: this.own.length !== 1, pads: this.own.length > 1 ? this.own.length : 0, under: this.own.length > 1 && window.innerWidth < window.innerHeight ? (this.over || 92) + 132 : 0, closed: off });
  }
  /** What happened in the film since the last picture, once each: it is made again and again. */
  events(now) {
    const F = this.F; if (!F.ev.length) return; const v = this.view, L = this.L; for (const e of F.ev.splice(0)) {
      const [what, t, a, b, c] = e, key = `${what},${a},${what === 'fell' || what === 'save' ? '' : b}${what === 'got' ? ',' + c : ''}`, was = this.heardOf.get(key); if (t < now - 24 || (was !== undefined && Math.abs(t - was) < ONCE[what])) continue; this.heardOf.set(key, t); const mine = this.own.includes(a), near = (sq) => this.loud({ x: sq % L.W, z: Math.floor(sq / L.W) });
      if (what === 'lay') { v.lay(a, b, c); if (c) bomb.giant(mine ? 1 : 0.7); else bomb.lay(mine ? 1 : 0.4 * near(b)); if (mine) buzz(c ? [20, 30, 40] : 12); }
      else if (what === 'boom') { const big = e[5] === KINDS.GIANT, n = near(b); v.boom(b, e[4], e[5], a, n > 0.85); if (big) bomb.blast(0.6 + 0.4 * n); else bomb.boom((0.45 + 0.55 * n) * (0.62 + e[4] * 0.042), e[4]); if (this.own.length && !this.demo) buzz(big ? 90 : n > 0.85 ? 35 : 12); }
      else if (what === 'box') { v.box(a); bomb.box(0.55 * near(a)); } else if (what === 'show') { v.show(a); bomb.show(0.6 * near(a)); } else if (what === 'burn') { v.burn(a); bomb.fizz(0.35 * near(a)); }
      else if (what === 'got') { const kind = GIFTS[b], bad = kind === 'sprouts'; v.got(a, c, bad); if (mine || !this.own.length) (bad ? bomb.yuck : kind === 'giant' ? bomb.treasure : bomb.got)(mine ? 1 : 0.4); else bomb.show(0.35 * near(c)); if (mine && !this.demo) { buzz(20); v.word(c, GOOD[kind][0], bad ? 'bad' : ''); if (this.own.length === 1 && !this.found.has(kind)) { this.found.add(kind); this.toast(GOOD[kind][1], this.S.players[a].color); } this.goods(); } }
      else if (what === 'save') { v.save(a, mine); bomb.save(mine ? 1 : 0.5); if (mine) { buzz(60); v.word(cell(L, F.T.now.s[a]), 'Saved by the jumper!'); this.goods(); } }
      else if (what === 'fell') { v.out(a, mine); bomb.out(mine ? 1 : 0.7); }
      else if (what === 'kick') { v.kick(a, b); bomb.kick(mine ? 1 : 0.5 * near(b)); if (mine) buzz(15); } else if (what === 'thud') { v.puffAt(a, 6); bomb.thud(0.6 * near(a)); }
      else if (what === 'hop') { v.puffAt(b); bomb.hop(mine ? 1 : 0.5 * near(b)); } else if (what === 'pop') { v.puffAt(b, 16); bomb.pop(mine ? 1 : 0.5 * near(b)); }
      else if (what === 'land') { v.land(a); bomb.land(0.4 + 0.4 * near(a)); } else if (what === 'toss') { v.puffAt(b, 8); bomb.thud(0.7); } else if (what === 'fizz') { v.puffAt(b, 14); bomb.fizz(0.6); }
    }
  }
  /** What goes on all the time: fuses that hiss, and the snow at the end. */
  noise(g, now) {
    let v = 0; if (!this.closed && now > 0) for (const b of g.bombs) v = Math.max(v, 0.35 + 0.65 * (1 - b.fuse / FUSE)); bomb.fuse(this.demo ? 0 : v); if (now < 0 || this.closed || this.warned || now < falling(this.L)[this.L.falls[0]] - WARN) return; this.warned = true; setHurry(1.1); if (this.demo) return; bomb.alarm(); this.banner('Snow is falling!', 'go to the middle');
  }

  // ---------- on the screen ----------
  /** The arrows light up: the way you go, and a little the one next to it that you will take when you can. */
  sticks() {
    super.sticks(); const c = this.cross; if (c.hidden) return; const on = this.playing(this.own[0]), [a, b] = on ? this.asks(this.own[0]) : [0, 0], key = `${on},${a},${b},${this.slid || this.now() < -170}`; if (key === this.lit) return; this.lit = key;
    c.classList.toggle('off', !on); c.classList.toggle('try', on && !this.slid && this.now() > -170 && !matchMedia('(pointer: fine)').matches); [...c.firstChild.children].forEach((g, k) => { g.classList.toggle('go', a === k + 1); g.classList.toggle('next', b === k + 1); });
  }
  /** How many baubles you still have, and whether the next one is a giant. */
  gauge() {
    const i = this.own[0], S = this.F.T.now, p = S.s[i]; let n = p.more; for (const b of S.b) if (b.by === i && b.kind !== KINDS.SMALL) n--; n = Math.max(0, n); const key = `${n},${p.more},${p.giant},${this.S.players[i].color}`; if (key === this.filled) return; this.filled = key;
    const e = this.dashEl; e.style.setProperty('--k', (n / p.more).toFixed(2)); e.style.setProperty('--c', css(COLORS[this.S.players[i].color % 8].hex)); e.classList.toggle('full', n > 0); e.classList.toggle('giant', p.giant > 0); this.nameEl.textContent = p.giant ? 'Giant!' : 'Bauble'; this.leftEl.textContent = n; this.leftEl.hidden = p.more < 2; this.goods();
  }
  /** What you have found so far, in a row of small pictures. */
  goods(again) {
    const i = this.own.length === 1 ? this.own[0] : -1, p = i >= 0 && this.F ? this.F.T.now.s[i] : null, show = !!p && this.playing(i); this.row.hidden = !show; if (!show) return; const l = [['big', p.big], ['more', p.more], ['skates', p.skates], ['boots', p.boots], ['wool', p.wool], ['star', p.star], ['giant', p.giant]].filter(([k, n]) => n && (k in { big: 1, more: 1 } || n > 0)), key = l.flat().join(); if (key === this.rowed && !again) return; const old = this.rowed ? this.rowed.split(',') : []; this.rowed = key;
    this.row.replaceChildren(...l.map(([k, n]) => { const d = el('div', 'bb-good' + (n >= (MOST[k] || 9) ? ' top' : '')), at = old.indexOf(k), pic = this.view.icons && this.view.icons[k]; if (!again && (at < 0 || +old[at + 1] < n)) d.classList.add('new'); d.title = GOOD[k][1]; if (pic) { const m = el('img', ''); m.src = pic; m.alt = GOOD[k][0]; d.append(m); } if (k === 'big' || k === 'more' || n > 1) d.append(el('b', '', n)); return d; }));
  }
  teach(now) { const two = this.own.length > 1, keys = matchMedia('(pointer: fine)').matches; if (!this.slid) return two ? 'Drag in your corner to walk, tap to lay a bauble' : keys ? 'Arrow keys walk, space lays a bauble' : 'Walk with the arrows'; return !this.dashed && now > 3 * TPS ? (two ? 'Tap in your corner to lay a bauble, then run' : 'Lay a bauble next to a present, then run!') : ''; }
  idle(wait) { return !this.S.ghosts ? '' : wait > 0 ? 'Decorating a new bauble…' : this.own.length > 1 ? 'Tap in your corner to throw a bauble' : 'Tap the board to throw a bauble'; }
  awards(k, t, h) { const aw = []; if (k) aw.push(['Best bomber', k[1], `got ${k[0]}`]); if (t) aw.push(['Longest in', t[1], `${Math.round(t[0] / TPS)} seconds`]); if (h) aw.push(['Best at unwrapping', h[1], `${h[0]} present${h[0] === 1 ? '' : 's'}`]); return aw; }
}
