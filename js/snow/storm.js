// "Storm the fort" on this device. It hangs on the game (play.js), which does everything that has to do with throwing, ducking, running and our own walls. In here: what the
// giant is up to and whether that gets one of ours, balls that hit his fort, his elves or a friend under the snow, and what the screen says about it all.
import { el, clamp } from '../play.js';
import { buzz, setHurry } from '../audio.js';
import { TPS, DUCK, UP, SNOW, RUN, strike, goesOn, whereAt, out } from './sim.js';
import { DOWN, LATE, STAGES, resting, meets, isOpen, inhales, noseAt, caught, blown, foeAt, foeUp } from './fort.js';
import { thickFoe } from './siege.js';
import { aimAt } from './bot.js';
import { snow } from './sounds.js';

const HOPE = 70, N = {}; // ticks: so long do we believe that an elf fell over whom the referee has not mentioned yet
const names = (l) => (l.length > 2 ? `${l.length} of you` : l.join(' and ')), show = (e, on) => { if (e.hidden === on) e.hidden = !on; };

export class Storm {
  constructor(game) { Object.assign(this, { game, g: resting(), foes: [], wall: [], left: 1, all: 0, sips: 0, of: 0, hints: { shut: 0 }, praise: {} }); }
  get T() { return this.game.S.fort; }
  get Z() { const Z = this.z_ || (this.z_ = {}); return Object.assign(Z, { stage: this.T.stage, level: this.T.level, wall: this.wall, foes: this.foes, g: this.g }); }
  /** For strike(): what there is to hit. */
  more(F) { const Z = this.Z; F.z = Z; F.at = null; F.sides = this.game.S.players.map(() => 0); F.more = (b, k, p, q, hit) => meets(Z, F, b, k, p, q, hit); return F; }
  /** When does this leg end? In ticks. */
  get end() { const T = this.T, left = T.limit - T.used; return T.deal ? Math.min(left, T.deal - T.spent) : left; }
  /** How much of the night is left: 1 to 0. */
  night(k) { const T = this.T; return clamp((T.limit - T.used - Math.max(0, T.won === null ? k : 0)) / T.limit, 0, 1); }
  play(name, ...a) { if (!this.game.demo) snow[name](...a); }

  // ---------- what the referee says ----------
  begin(q, same) { const z = q.z; this.g = z.g; this.wall = z.wall.slice(); this.foes = z.foes.map(thickFoe); this.left = z.left; this.all = z.all; if (!same) this.sips = this.of = 0; }
  news(z) {
    this.left = z.left; if (!z.g) return; this.all = z.all; if (z.g.k !== this.g.k || z.g.choke !== this.g.choke) this.plan(z.g); this.breaks(z.wall);
    z.foes.forEach((l, j) => this.foe(j, thickFoe(l)));
  }
  foe(j, f) { const o = this.foes[j], k = this.game.k; if (o && o.act === DOWN && o.hope && k - o.hope < HOPE && f.act !== DOWN) return; if (o && f.act === DOWN && o.act !== DOWN) this.falls(j, false); this.foes[j] = f; }
  falls(j, own) { this.game.view.castled('tumble', j, own); this.play('elfdown', own ? 1 : 0.55); }
  /** The giant has something in mind. */
  plan(g) { const old = this.g; this.g = g; if (g.choke && !old.choke) this.mark('choke'); else if (g.kind && (g.k !== old.k || !old.kind)) { this.sips = 0; if (this.game.k >= g.k) this.mark('warn'); } }
  breaks(w) { let n = 0; w.forEach((q, c) => { if (q < this.wall[c]) { n += this.wall[c] - q; this.game.view.castled('crumble', c, q, this.wall[c] - q); } }); this.wall = w.slice(); if (n) this.play('icefall'); }
  hears(e) {
    const G = this.game, S = G.S, mine = (i) => G.me.includes(i); if (e.e === 'foe') this.foe(e.j, thickFoe(e.l)); else if (e.e === 'g') this.plan(e.g); else if (e.e === 'fort') { this.left = e.left; this.breaks(e.w); }
    else if (e.e === 'fell') { const o = this.foes[e.j], m = G.men[e.i]; if (o && o.act !== DOWN) this.falls(e.j, mine(e.i)); this.foes[e.j] = { ...(o || { c: 0 }), act: DOWN, k: o && o.act === DOWN ? o.k : e.k, until: e.until, gift: 0 }; if (m) m.now = e.now; G.balls = G.balls.filter((b) => b.id !== e.b); if (mine(e.i)) { this.play('point'); buzz([20, 30, 40]); } G.scores(); }
    else if (e.e === 'dug') { const m = G.men[e.i], by = S.players[e.by]; if (!m || m.act !== SNOW) return; m.until = Math.min(m.until, e.until); G.view.shaken(e.i); if (mine(e.i)) { this.play('shake'); buzz(12); const s = G.seatOf(e.i); if (s && by && !m.thanks) { m.thanks = true; s.shout(`${by.name} digs you out!`, 'good'); } } else if (mine(e.by) && e.until <= G.k + 12) { const s = G.seatOf(e.by); if (s) s.shout(`${S.players[e.i].name} is free!`, 'good'); this.play('point'); } }
    else if (e.e === 'snowed') { const m = G.men[e.i]; if (!m || m.out || mine(e.i)) return; if (m.act !== SNOW) { G.view.buried(e.i, -1); this.play('splat', G.loud(e.i) * 0.7); } Object.assign(m, { act: SNOW, k: e.k, until: e.until }); }
    else if (e.e === 'gulp') { this.sips = e.n; this.of = e.of; this.game.view.castled('gulp'); this.play('gulp'); if (mine(e.i)) { const s = G.seatOf(e.i); if (s) s.shout('Yum!', 'good'); buzz([15, 20, 15]); } }
    else if (e.e === 'bonk') { const m = G.men[e.i]; if (m) m.now = e.now; G.scores(); }
  }

  // ---------- one tick ----------
  step(k) {
    const G = this.game, g = this.g; for (const f of this.foes) if (f.hope && k - f.hope >= HOPE) { f.hope = 0; f.act = DUCK; f.k = k; } // the referee has not seen that: there he is again
    for (const i of G.me) { const m = G.men[i]; if (m.home && m.act !== UP && k > m.home.k + 20) { m.yaw = m.home.yaw; m.pitch = m.home.pitch; m.home = null; m.pal = undefined; } if (m.act !== SNOW) m.thanks = false; }
    if (!g.kind) return; if (k === g.k) this.mark('warn'); if (!g.choke) {
      if (k === g.k + g.warn) this.mark('go'); if (k === g.hit) { this.mark('hit'); for (const i of G.S.players.keys()) { const m = G.men[i]; if (m.out || !G.forts[i]) continue; const w = blown(g, i, m.sure); if (w !== m.sure) { m.sure = w; G.wall(i); } } }
      for (const i of G.me) { const m = G.men[i]; if (m.act !== SNOW && caught(g, m, i, k)) { G.ouch(i, -1, null, k, g.kind); m.hurt = g.k; } else if (k === g.hit + 8 && m.hurt !== g.k && m.act !== SNOW && (g.kind !== 'boulder' || g.to.some(([j]) => j === i))) this.well(i, g.kind); }
    }
    if (k === g.from) this.mark('open'); if (k === g.till + 1) this.mark('shut');
  }
  /** Well done: only for the first few times, after that everybody knows. */
  well(i, kind) { const n = (this.praise[kind] = (this.praise[kind] || 0) + 1), s = this.game.seatOf(i); if (s && n < 4) s.shout(kind === 'boulder' ? 'Dodged!' : 'Missed you!', 'good'); }
  /** A moment in what the giant does: something to see and to hear. */
  mark(what) {
    const g = this.g, G = this.game; G.view.castled('mark', what, g); if (what === 'warn') { this.play({ boulder: 'lift', stomp: 'grumble', breath: 'inhale' }[g.kind]); if (G.me.some((i) => g.kind !== 'boulder' || g.to.some(([j]) => j === i))) buzz([30, 60, 30]); }
    else if (what === 'go') { this.play({ boulder: 'heave', stomp: 'stomp', breath: 'blow' }[g.kind]); if (g.kind === 'stomp') buzz(90); } else if (what === 'hit') { if (g.kind === 'boulder') this.play('boom'); if (g.kind !== 'boulder') this.play('slide', 0.7); } else if (what === 'open') this.play('dizzy'); else if (what === 'choke') this.play('choke');
  }

  // ---------- balls ----------
  /** A ball has reached something that only exists in this way to play. Gives true when it was that. */
  lands(b, h, k) {
    const G = this.game, v = G.view, mine = G.me.includes(b.i), vol = mine ? 1 : 0.45; if (h.what === 'brick') { v.splat(h, b, 'ice'); v.castled('hit', h.c); this.play(b.kind === 'snow' ? 'icehit' : 'smash', vol); if (!goesOn(b)) { b.done = true; return true; } (b.past = b.past || []).push(-1); const more = strike(G.F, b, k); if (more && more.what !== 'brick') G.lands(b, more, k); return true; }
    if (!['elf', 'pal', 'nose', 'giant'].includes(h.what)) return false; b.done = true; v.splat(h, b, h.what);
    if (h.what === 'elf') { const f = this.foes[h.i]; if (mine && f && f.act !== DOWN) { Object.assign(f, { act: DOWN, k, hope: k, until: k + 999 }); this.falls(h.i, true); G.send(G.S.players[b.i].id, { t: 'hit', n: G.S.id, r: G.S.r, b: b.id, j: h.i, k }); } return true; }
    if (h.what === 'pal') { v.shaken(h.i); this.play('dugout', vol); return true; }
    const open = isOpen(this.g, k, LATE); v.castled('bonk', h, open, h.what === 'nose'); this.play(open ? (h.what === 'nose' ? 'nose' : 'bonk') : 'pfff', vol); if (mine && open) buzz(h.what === 'nose' ? 35 : 15);
    if (mine && !open && !inhales(this.g, k) && this.T.stage === STAGES && this.hints.shut < 3 && k - (this.hints.at || -999) > 420) { this.hints.shut++; this.hints.at = k; const s = G.seatOf(b.i); if (s) s.shout('Wait until he sees stars!'); } return true;
  }
  /** Is it worth letting go now? */
  hot(end) { return end.what === 'elf' || end.what === 'pal' || ((end.what === 'nose' || end.what === 'giant') && isOpen(this.g, end.k, LATE)) || (end.what === 'nose' && inhales(this.g, end.k)); }
  /** Which way somebody of ours throws: to the friend whose button they pressed, and those who asked for help are pulled towards something good. */
  aim(i) {
    const G = this.game, m = G.men[i], F = G.F, o = G.forts[i], u = whereAt(m, G.k), kind = m.load || 'snow'; if (m.pal !== undefined) { const q = G.men[m.pal], w = G.forts[m.pal]; if (w && q) { const s = out(w, whereAt(q, G.k), 0); return aimAt(o, u, s.x, 0.95, s.z, kind); } }
    if (!G.helper.has(G.S.players[i].id) || kind === 'giant') return m; const Z = F.z, list = []; let best = null, near = 0.22; if (isOpen(Z.g, G.k + 40) || inhales(Z.g, G.k + 30)) { const n = noseAt(Z.g, G.k + 45, N); list.push([n.x, n.y, n.z, 0.08]); }
    Z.foes.forEach((f) => { if (f.act === DOWN) return; const s = foeAt(f, Z.stage), up = foeUp(f, G.k) > 0.3; if (up) list.push([s.x, s.y + 1.4, s.z, f.gift ? 0.08 : 0.04]); });
    for (const [x, y, z, plus] of list) { const a = aimAt(o, u, x, y, z, kind), d = Math.hypot(a.yaw - m.yaw, (a.pitch - m.pitch) * 0.6) - plus; if (d < near) { near = d; best = a; } } return best || m;
  }
  /** Player i wants to help player j out of the snow: comes up, turns that way and throws, all by one tap. */
  help(i, j) {
    const G = this.game, m = G.men[i], k = G.k, q = G.men[j]; if (!m || !q || !G.live() || q.act !== SNOW) return; if (m.act === SNOW) return G.shake(i); if (m.act === RUN || (m.act !== UP && m.act !== DUCK)) { m.after = j; return; } G.touched = true;
    m.home = m.home || { yaw: m.yaw, pitch: m.pitch }; m.home.k = k; m.pal = j; const a = this.aim(i); m.yaw = a.yaw; m.pitch = a.pitch; if (m.act === DUCK) { G.be(i, UP, k); this.play('pop'); } m.want = true; G.learnt.pal = 1;
  }

  // ---------- what the screen says ----------
  /** Has this one to run right now? */
  flees(i) { const g = this.g, G = this.game, t = g.kind === 'boulder' && G.k < g.hit && g.to.find(([j]) => j === i); return !!t && G.men[i].p === t[1] && G.men[i].act !== SNOW; }
  /** The one thing that matters now, for whoever sits at i (-1: somebody who only watches). Gives { cls, icon, text, left }. */
  says(i, now) {
    const G = this.game, g = this.g, S = G.S, m = i >= 0 ? G.men[i] : null; if (S.phase !== 'play') return null; const on = G.men.filter((q) => !q.out); if (on.length > 1 && on.every((q) => q.act === SNOW)) return { cls: 'bad', icon: '⛄', text: 'All of you are stuck!', left: 1 };
    if (!g.kind || now < g.k) return null; if (isOpen(g, now)) return { cls: 'good', icon: '⭐', text: m && m.act === SNOW ? 'He sees stars!' : 'Hit his nose!', left: clamp((g.till - now) / (g.till - g.from), 0, 1) }; if (g.choke || now > g.hit + 40) return null; const left = clamp((g.hit - now) / (g.hit - g.k), 0, 1);
    if (g.kind === 'boulder') { if (now > g.hit + 10) return null; const own = m && g.to.find(([j]) => j === i); if (own) return m.act === SNOW ? null : m.p === own[1] ? { cls: 'bad', icon: '🏃', text: 'Run!', left } : { cls: 'calm', icon: '👍', text: 'Stay there!', left }; const who = g.to.map(([j]) => S.players[j].name); return who.length ? { cls: 'calm', icon: '👀', text: who.length > 1 && who.length === on.length ? 'Run, all of you!' : `Look out, ${names(who)}!`, left } : null; }
    if (g.kind === 'breath' && g.hit - now > 42) return { cls: 'aim', icon: '🎯', text: this.of && this.sips ? `Into his mouth! ${this.sips} of ${this.of}` : 'Into his mouth!', left }; if (now > g.hit + (g.kind === 'stomp' ? 8 : 40)) return null; return m && m.act === SNOW ? null : { cls: 'bad', icon: '⬇️', text: m && m.act === DUCK ? 'Stay down!' : 'Duck!', left };
  }
  /** The friends under the snow, one at each side at most: [left, right], as numbers of players or -1. */
  pals(i) { const G = this.game, o = G.forts[i], best = [-1, -1], far = [1e9, 1e9]; if (!o || G.men[i].act === SNOW || !G.live()) return best; G.men.forEach((m, j) => { const w = G.forts[j]; if (j === i || m.out || !w || m.act !== SNOW || m.until - G.k < 45) return; const side = o.c * (w.x - o.x) - o.s * (w.z - o.z) < 0 ? 0 : 1, d = Math.hypot(w.x - o.x, w.z - o.z); if (d < far[side]) { far[side] = d; best[side] = j; } }); return best; }
  frame(now) {
    const G = this.game; if (!this.angry && this.T.stage === STAGES && this.left < 0.35 && this.T.won === null && !G.demo) { this.angry = true; setHurry(1.12); } for (const s of G.pair) { if (s.root.hidden) continue; if (!s.board) s.board = new Board(s, this); s.board.frame(this, now); } for (const i of G.me) { const m = G.men[i]; if (m.after !== undefined && m.act === DUCK) { const j = m.after; m.after = undefined; this.help(i, j); } }
  }
}

/** What somebody sees of all this: how far we are, how late it is, what the giant is up to, and who needs help. */
class Board {
  constructor(seat, storm) {
    this.seat = seat; this.storm = storm; const r = seat.root, b = (this.bar = el('div', 'sn-way')); this.parts = Array.from({ length: STAGES }, (_, k) => { const p = el('span', ''), f = el('i', ''); p.append(f, el('b', '', ['🧱', '🧝', '⛄'][k])); b.append(p); return { p, f, w: '' }; }); b.append(el('em', '', '🎁')); this.clock = el('strong', ''); b.append(this.clock);
    this.warn = el('div', 'sn-warn'); this.warn.setAttribute('role', 'status'); this.icon = el('i', ''); this.text = el('b', ''); this.fuse = el('u', ''); this.warn.append(this.icon, this.text, this.fuse); this.warn.hidden = true;
    this.pals = [0, 1].map((k) => { const p = el('button', 'sn-pal ' + (k ? 'right' : 'left')); p.type = 'button'; p.name_ = el('b', ''); p.append(el('i', '', '⛄'), p.name_); p.hidden = true; p.onpointerdown = (e) => { e.preventDefault(); if (p.who >= 0) this.storm.help(this.seat.i, p.who); }; p.onclick = (e) => { if (e.detail === 0 && p.who >= 0) this.storm.help(this.seat.i, p.who); }; return p; });
    r.append(b, this.warn, ...this.pals); this.key = this.t = '';
  }
  frame(S, now) {
    this.storm = S; const G = S.game, i = this.seat.i, T = S.T; this.parts.forEach((q, k) => { const w = (k + 1 < T.stage || T.won ? 100 : k + 1 > T.stage ? 0 : Math.round((1 - S.left) * 1000) / 10) + '%'; if (w !== q.w) { q.w = w; q.f.style.width = w; q.p.className = w === '100%' ? 'done' : k + 1 === T.stage ? 'now' : ''; } });
    const secs = Math.ceil(S.night(now) * T.limit / TPS), t = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`; if (t !== this.t) { this.t = t; this.clock.textContent = t; this.clock.classList.toggle('hurry', secs <= 30 && secs > 0); if (secs <= 5 && secs > 0 && G.S.phase === 'play' && this.seat === G.pair[0]) S.play('count'); }
    const w = G.demo ? null : S.says(i, now), key = w ? w.cls + w.text : ''; if (key !== this.key) { const was = this.key; this.key = key; show(this.warn, !!w); if (w) { this.icon.textContent = w.icon; this.text.textContent = w.text; this.warn.className = 'sn-warn ' + w.cls + (was && was.startsWith(w.cls) ? '' : ' pop'); } this.seat.root.classList.toggle('danger', !!w && w.cls === 'bad'); /* no "Hold to come up" while he stamps */ } if (w) this.fuse.style.transform = `scaleX(${w.left.toFixed(3)})`;
    const l = i >= 0 && !G.demo ? S.pals(i) : [-1, -1]; this.pals.forEach((p, k) => { const j = l[k]; if (j !== p.who) { p.who = j; show(p, j >= 0); if (j >= 0) p.name_.textContent = `Help ${G.S.players[j].name}`; } });
  }
}
