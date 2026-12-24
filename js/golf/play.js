// Mini golf on this device: aiming, the balls, and what the screen says.
// Your putt is on its way at once. The referee hears how you hit the ball, and
// answers with where it must end up, which is where this phone saw it end up too.
import { $, el, clamp, EMOTES, Play } from '../play.js';
import { COLORS, css } from '../models.js';
import { sfx, buzz } from '../audio.js';
import { hole } from './courses.js';
import { newBall, putt, step, height, cupOf, speedOf, ahead, moverAt, sailsAt, TPS, CUP } from './sim.js';
import { total, parOf, standings, aces, praise, versus, star } from './score.js';
import { golf } from './sounds.js';

const DEAD = 0.07; // a pull shorter than this is no putt
const GRAB = 52; // how close to the ball a finger has to land to pull it back, in pixels: a fingertip is much bigger than a ball
const REST = 0.9; // seconds between one player's ball coming to rest and the next one's turn; your own next putt can follow at once
const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

export class Golf extends Play {
  constructor(view, send, on) {
    super(view, send, on);
    Object.assign(this, { S: null, C: null, balls: new Map(), turn: null, aim: null, trail: null, whole: false, t0: 0, until: 0, acted: 0, pause: 0, ready: new Set(), learnt: false, ending: 0, tourTill: 0, said: '' });
    const box = (this.box = el('div', '')); box.id = 'golf'; box.hidden = true;
    this.ring = el('div', 'gf-ring'); this.knob = el('div', 'gf-knob'); this.band = el('div', 'gf-band'); this.hint = el('div', 'gf-hint'); this.card = el('div', 'gf-card'); this.power = el('div', 'gf-power'); this.bar = el('i', ''); this.power.append(this.bar); this.grab = el('div', 'gf-grab');
    this.hint.append(el('i', ''), el('b', '')); for (const e of [this.grab, this.ring, this.knob, this.band, this.hint, this.card, this.power]) { e.hidden = true; box.append(e); }
    $('hud').append(box);
    const b = (this.eyeBtn = el('button', 'round gf-eye')); b.type = 'button'; b.hidden = true; b.setAttribute('aria-label', 'See the whole hole'); b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M8 21V3l10 4.500L8 12"/><ellipse cx="9" cy="20" rx="6" ry="1.800"/></svg>'; b.onclick = () => { this.whole = !this.whole; sfx.tap(); this.drop(); this.status(); }; $('side').append(b);
    this.listen();
  }
  enter() { super.enter(); this.box.hidden = false; this.eyeBtn.hidden = false; }
  leave() { super.leave(); this.S = null; this.balls.clear(); this.drop(); this.box.hidden = this.eyeBtn.hidden = this.card.hidden = this.hint.hidden = this.grab.hidden = true; $('chips').replaceChildren(); $('status').hidden = true; $('clock').hidden = true; }
  speaker() { return [...this.seats].find((id) => this.S && this.S.players.some((p) => p.id === id)) || null; }

  // ---------- messages ----------
  handle(m) {
    switch (m.t) {
      case 'start': case 'snap': case 'hole': case 'card': case 'end': this.take(m); break;
      case 'putt': this.heard(m); break;
      case 'ready': this.ready = new Set(m.ids); this.cardFoot(); break;
      case 'emote': this.view.say(m.id, EMOTES[m.k] || EMOTES[0]); sfx.bloop(); break;
    }
  }
  /** The whole state of the match. Everything on the screen follows from this. */
  take(m) {
    const M = JSON.parse(JSON.stringify(m.M)), was = this.S && this.S.h, // a copy: on the host's own phone this is the referee's notebook
      same = this.S && this.S.id === M.id && was === M.h && m.t !== 'start',
      keep = same && this.S.phase === 'play' && M.phase === 'play' && (this.aim || this.pull) ? this.turn : null, had = same ? new Map(this.balls) : new Map(), old = had.get(keep), sent = this.sent;
    this.S = M; this.C = hole(M.holes[M.h]); this.ready = new Set(m.ready); this.until = m.left ? performance.now() + m.left * 1000 : 0; this.lastSec = 0;
    if (!same || Math.abs(this.now() - m.tick) > 20) this.t0 = performance.now() - (m.tick * 1000) / TPS;
    if (same && (m.t === 'card' || m.t === 'end')) { this.closing(m); return; } // let the last ball drop first
    this.balls.clear();
    for (const p of M.players) {
      const s = M.balls[p.id], b = newBall(this.C); if (!s) continue;
      const o = had.get(p.id), seen = o && !o.roll && o.n === s.n && Math.abs(o.x - s.x) + Math.abs(o.z - s.z) < 0.01; // it already lies still here: no need to see that putt again
      if (s.was && m.tick < s.rest && !seen) { [b.x, b.z, , , , b.n, b.putts] = s.was; putt(b, s.was[2], s.was[3], s.was[4]); b.to = [s.x, s.z, s.n, s.in, s.done]; } else { Object.assign(b, { x: s.x, z: s.z, n: s.n, putts: s.putts, in: s.in, done: s.done, gone: s.done }); }
      this.balls.set(p.id, b);
    }
    const mine = this.balls.get(keep); this.pause = 0; this.ending = 0; this.whole = false; this.card.hidden = true;
    if (mine && old && !mine.roll && !mine.done && mine.putts === old.putts && Math.abs(mine.x - old.x) + Math.abs(mine.z - old.z) < 0.01) this.stale = true; // you were just aiming, and may go on
    else { this.turn = null; this.drop(); }
    // A putt that never arrived, because the connection fell away, goes once more.
    const s = sent && same && sent.m.h === M.h && M.phase === 'play' && M.balls[sent.id]; this.sent = null;
    if (s && !s.done && s.n === sent.m.n && Math.abs(s.x - sent.m.x) + Math.abs(s.z - sent.m.z) < 0.01 && sent.again < 3) { this.sent = { ...sent, again: sent.again + 1 }; this.send(sent.id, sent.m); }
    if (!same || !this.view.whole) this.view.setHole(this.C, M.players, this.mine().length > 1);
    this.fresh = m.tick < 90 && M.phase === 'play'; if (!this.fresh) this.view.tour = 1;
    this.tourTill = this.fresh ? performance.now() + 3400 : 0;
    this.head(); this.chips(); this.status();
    if (M.phase === 'card') this.showCard(); else if (M.phase === 'over') this.ending = 0.6;
    else if (this.fresh) { sfx.turn(); this.banner(this.C.name, `Hole ${M.h + 1} of ${M.holes.length}. Par ${this.C.par}${m.t === 'start' && this.note ? '\n' + this.note : ''}`); }
  }
  /** Seats on this device that take part. */
  mine() { return this.S ? this.S.players.filter((p) => this.seats.has(p.id)) : []; }
  now() { return ((performance.now() - this.t0) * TPS) / 1000; }
  who(id) { return this.S.players.find((p) => p.id === id); }
  /** A putt, as the referee worked it out. Our own we know already. */
  heard({ h, id, was, to }) {
    if (!this.S || h !== this.S.h || this.S.phase !== 'play') return;
    const b = this.balls.get(id); if (!b) return; if (this.sent && this.sent.id === id) this.sent = null;
    if (was[4] > this.now() + 90) this.t0 = performance.now() - (was[4] * 1000) / TPS; // this phone has slept: its clock runs behind
    if (b.putts <= was[6]) { // new to us
      [b.x, b.z, , , , b.n, b.putts] = was; b.in = b.done = b.gone = false; putt(b, was[2], was[3], was[4]);
      if (!this.demo) golf.putt(0.3); this.chips();
    }
    b.to = to; if (!b.roll) this.correct(b);
  }
  correct(b) { if (!b.to) return; [b.x, b.z, b.n, b.in, b.done] = b.to; b.to = null; }
  /** The hole, or the match, is over: show the card once every ball lies still. */
  closing(m) { this.closed = m.t; this.ending = m.t === 'end' ? 0.8 : 1.2; this.drop(); this.chips(); this.status(); }

  // ---------- every frame ----------
  frame(dt) {
    const S = this.S; if (!S) return this.view.frame(dt, { balls: this.balls, tick: 0 });
    const tick = this.now(); let rolling = false;
    for (const [id, b] of this.balls) {
      if (!b.roll) continue;
      const ev = [], cup = cupOf(this.who(id).boost); for (let k = 0; b.roll && b.tick < tick && k < 1500; k++) step(this.C, b, cup, ev);
      for (const e of ev) this.happened(id, b, e);
      if (b.roll) rolling = true; else this.landed(id, b);
    }
    if (this.ending && !rolling) { this.ending -= dt; if (this.ending <= 0) { this.ending = 0; this.finishUp(); } }
    this.takeTurns(dt); this.clock();
    if (this.steer(dt)) this.preview();
    const p = this.turn && this.who(this.turn), watch = this.watching(); this.around(tick, watch || this.turn);
    this.view.frame(dt, { balls: this.balls, tick, turn: this.turn, watch, aim: this.aim, trail: this.trail, whole: this.whole || (!this.turn && !watch), tour: !!this.tourTill && performance.now() < this.tourTill, cup: p ? cupOf(p.boost) : CUP });
    // The ring around the ball that says: this is what you pull. It sits still while the view turns around it.
    const b = p && !this.aim && !this.whole && this.can() && this.balls.get(p.id), at = b && this.view.spot(b.x, b.z); this.grab.hidden = !at; if (at) this.grab.style.transform = this.hint.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px)`;
    this.hint.hidden = !at || this.learnt; if (!this.hint.hidden) this.hint.style.setProperty('--l', `${Math.round(clamp(this.reach(at.y) * 0.6, 50, 92))}px`);
  }
  /** Is this place on the screen on, or next to, the ball that may be putted now? */
  onBall(x, y, near) { const b = this.turn && this.balls.get(this.turn), at = b && this.view.spot(b.x, b.z); return !!at && Math.hypot(at.x - x, at.y - y) < Math.max(near, at.r * 1.5); }
  /** How far to pull for a full putt, starting this high on the screen: there has to be room for it below. */
  reach(y) { return clamp(Math.min(innerWidth, innerHeight) * 0.42, 90, Math.max(90, Math.min(210, innerHeight - y - 16))); }
  /** The ball rolling, and the windmill and the train, louder from close by. */
  around(tick, id) {
    const b = this.balls.get(id), was = this.heardAt || 0; this.heardAt = tick; if (!b || this.demo || tick <= was || tick - was > 60) return;
    if (b.roll && !b.pipe && !b.air) golf.rolling(Math.hypot(b.vx, b.vz));
    const near = (x, z) => Math.max(0, 1 - Math.hypot(b.x - x, b.z - z) / 16), nth = (k) => Math.floor(k);
    for (const g of this.C.gates) { const v = near((g.ax + g.bx) / 2, (g.az + g.bz) / 2); if (v > 0.1 && nth(sailsAt(g, tick) / 90) !== nth(sailsAt(g, was) / 90)) golf.mill(v); }
    for (const m of this.C.movers) {
      if (m.k === 'spin') { const v = near(m.x, m.z), at = (t) => nth((Math.abs(m.turn) * t) / TPS / 180); if (v > 0.1 && at(tick) !== at(was)) golf.mill(v * 0.7); continue; }
      // A bauble creaks at each end of its swing, and a snowball crunches along.
      if (m.k === 'swing') { const v = near(m.x, m.z), at = (t) => nth(((t / TPS) * 2) / m.secs + (m.from || 0) / 180 + 0.5); if (v > 0.1 && at(tick) !== at(was)) golf.creak(v); continue; }
      if (m.look === 'snowball') { const a = moverAt(m, tick), o = moverAt(m, was), v = near(a.x, a.z); if (v > 0.1 && Math.abs(a.x - o.x) > 0.001 && nth(tick / 17) !== nth(was / 17)) golf.crunch(v); continue; }
      const a = moverAt(m, tick), o = moverAt(m, was), v = near(a.x, a.z), go = Math.hypot(a.x - o.x, a.z - o.z) > 0.001; if (v > 0.1 && go && !this.trainWent) golf.toot(v); if (v > 0.1 && go && nth(tick / 13) !== nth(was / 13)) golf.chuff(v); this.trainWent = go;
    }
  }
  /** Nobody's turn here? Then watch a ball from this phone, on its way or still on the tee; or else, null: everybody. */
  watching() { if (this.tourTill && this.mine().length) return this.mine()[0].id; for (const p of this.mine()) { const b = this.balls.get(p.id); if (b && (b.roll || (b.in && this.pause > 0))) return p.id; } return null; }
  happened(id, b, e) {
    const mine = this.seats.has(id), v = e.v || 0;
    if (e.e === 'wall' || e.e === 'knock') { golf.wall(mine ? v : v * 0.5); this.view.hitAt(e.x, e.z, v, 'wall'); } else if (e.e === 'bump') { golf.bump(); this.view.hitAt(e.x, e.z, v, 'bump'); if (mine) buzz(15); } else if (e.e === 'splash') { golf.splash(); this.view.splash(e.x, e.z); if (mine) { this.view.float(e.x, 1.5, e.z, '+1', 'ouch'); buzz(60); } } else if (e.e === 'fall') { golf.fall(); this.view.abyss(e.x, e.z); if (mine) { this.view.float(e.x, 1.5 + this.view.soil(e.x, e.z), e.z, '+1', 'ouch'); buzz(60); } } else if (e.e === 'land') { golf.thud(mine ? v : v * 0.5); this.view.thump(e.x, e.z, v); if (mine && v > 6) buzz(12); } else if (e.e === 'loop') { if (mine) golf.whirl(v); } else if (e.e === 'looped') { if (mine) { golf.good(); this.view.float(e.x, 2 + this.view.soil(e.x, e.z), e.z, 'Wheee!'); } } else if (e.e === 'pipe') { golf.suck(); this.view.smoke(e.x, e.z); } else if (e.e === 'pop') { golf.pop(); this.view.smoke(e.x, e.z); } else if (e.e === 'in') { golf.drop(); this.holed(id, b); }
  }
  landed(id, b) {
    if (this.seats.has(id)) { this.pause = b.in ? 1.7 : this.mine().length > 1 ? REST : 0.25; if (b.wet && b.wet !== b.wasWet) { b.wasWet = b.wet; this.toast(`${this.C.pits.length ? 'Into the pit!' : 'Splash!'} One extra stroke, and back you go.`, this.who(id).color); } if (b.done && !b.in) { this.toast(`${this.who(id).name} picks up the ball: ${many(this.C.limit, 'stroke')}`, this.who(id).color); golf.pick(); b.gone = true; } } else if (b.done && !b.in) b.gone = true;
    this.correct(b); this.chips(); this.status();
  }
  holed(id, b) {
    const p = this.who(id), n = b.n, big = n === 1, mine = this.seats.has(id), text = praise(n, this.C.par);
    this.view.cheer(big); if (big) golf.ace(); else if (mine) golf.good();
    if (mine || big) { this.banner(text, this.mine().length > 1 || !mine ? `${p.name}, ${many(n, 'stroke')}` : many(n, 'stroke')); if (mine) buzz(big ? [40, 60, 40, 60, 160] : [30, 40, 60]); } else this.toast(`${p.name} is in: ${many(n, 'stroke')}`, p.color);
  }
  /** Whose turn is it here? On a shared phone everyone putts once, then the next. */
  takeTurns(dt) {
    if (this.S.phase !== 'play') { this.turn = null; return; }
    const mine = this.mine(); if (mine.some((p) => this.balls.get(p.id).roll)) return;
    if (this.pause > 0) { this.pause -= dt; if (this.pause > 0) return; }
    if (this.tourTill && performance.now() < this.tourTill) return;
    this.tourTill = 0;
    const left = mine.filter((p) => !this.balls.get(p.id).done); let next = null;
    // Whoever has putted least; who begins changes from hole to hole.
    for (let k = 0; k < mine.length; k++) { const p = mine[(k + this.S.h) % mine.length]; if (left.includes(p) && (!next || this.balls.get(p.id).putts < this.balls.get(next.id).putts)) next = p; }
    const id = next ? next.id : null, b = next && this.balls.get(id); if (id === this.turn && (!b || b.putts === this.seen)) return;
    const other = id !== this.turn; this.turn = id; this.seen = b ? b.putts : 0; if (id) this.whole = false; this.chips(); this.status();
    if (!next) return;
    const [tx, tz] = ahead(this.C, b.x, b.z); this.view.face(Math.atan2(tx - b.x, tz - b.z)); this.view.zoom = 1;
    if (other && mine.length > 1) { sfx.turn(); this.banner(`${next.name}'s turn`, ''); }
  }
  clock() {
    const c = $('clock'), on = this.until && this.S.phase === 'play'; c.hidden = !on; if (!on) return;
    const s = Math.max(0, Math.ceil((this.until - performance.now()) / 1000)); if (s === this.lastSec) return;
    this.lastSec = s; c.textContent = s; c.classList.toggle('hurry', s <= 10); if (s <= 5 && s > 0 && this.turn) sfx.tick(); if (!s) this.drop();
  }

  // ---------- what the screen says ----------
  head() { $('round').textContent = `Hole ${this.S.h + 1}/${this.S.holes.length} · Par ${this.C.par}`; }
  chips() {
    if (!this.S) return;
    const all = this.S.players, crowd = all.length > 4, box = $('chips'); box.classList.toggle('gf-tight', crowd);
    box.replaceChildren(...all.map((p) => {
      const b = this.balls.get(p.id), done = b && b.done && !b.roll, c = el('div', 'chip' + (this.seats.has(p.id) && this.mine().length < 2 ? ' me' : '') + (p.id === this.turn && this.mine().length > 1 ? ' turn' : '') + (done ? (b.in ? ' locked' : ' dead') : ''));
      c.style.setProperty('--c', css(COLORS[p.color % 8].hex)); c.style.setProperty('--hp', '100%'); c.style.setProperty('--sh', '0%');
      c.append(el('b', '', p.name), el('span', '', String(b ? b.n : 0))); return c;
    }));
  }
  status() {
    const e = $('status'), S = this.S; if (!S) return;
    const mine = this.mine(), p = this.turn && this.who(this.turn), b = p && this.balls.get(p.id); let text = '';
    if (S.phase === 'play' && !this.aim) {
      if (p && !b.roll) text = this.whole ? 'Tap to go back' : b.n >= this.C.limit - 1 ? 'Last stroke! Make it count' : mine.length > 1 ? `${p.name}: pull the ball` : this.learnt ? '' : 'Pull the ball, let go';
      else if (!mine.length) text = this.seats.size ? 'You join in at the next hole' : '';
      else if (mine.every((q) => this.balls.get(q.id).done && !this.balls.get(q.id).roll)) { const n = S.players.filter((q) => !this.balls.get(q.id).done || this.balls.get(q.id).roll).length; text = n ? `Waiting for ${many(n, 'player')}` : ''; }
    }
    if (this.aim) text = this.aim.pull < DEAD ? 'Let go here to cancel' : '';
    if (text !== this.said) { this.said = text; e.textContent = text; } e.hidden = !text; e.classList.toggle('gf-turn', !!p && mine.length > 1 && !this.aim); if (p) e.style.setProperty('--c', css(COLORS[p.color % 8].hex));
  }
  /** The scorecard between two holes. */
  showCard() {
    const S = this.S, n = S.h + 1, rows = standings(S), sheet = el('div', 'sheet'), t = el('table', ''), head = el('tr', ''), par = el('tr', 'par');
    this.turn = null; this.drop(); this.status(); this.balls.forEach((b) => { b.gone = b.done; });
    head.append(el('th', '', 'Hole')); par.append(el('th', '', 'Par')); S.holes.forEach((id, k) => { head.append(el('td', k === S.h ? 'now' : '', String(k + 1))); par.append(el('td', k === S.h ? 'now' : '', String(hole(id).par))); }); head.append(el('td', 'sum', 'All')); par.append(el('td', 'sum', String(parOf(S, n))));
    t.append(head, par);
    for (const { p, sum } of rows) {
      const r = el('tr', this.seats.has(p.id) ? 'mine' : ''), name = el('th', '', p.name); r.style.setProperty('--c', css(COLORS[p.color % 8].hex)); r.append(name);
      S.holes.forEach((id, k) => { const s = S.scores[p.id][k], d = s - hole(id).par; r.append(el('td', (k === S.h ? 'now ' : '') + (s === undefined ? '' : s === 1 ? 'ace' : d < 0 ? 'good' : d > 1 ? 'bad' : ''), s === undefined ? '·' : String(s))); });
      r.append(el('td', 'sum', String(sum))); t.append(r);
    }
    const best = rows.filter((r) => r.place === 1), lead = best.length > 1 ? `${best.length} players share the lead` : `${best[0].p.name} ${S.players.length > 1 ? 'leads' : ''}`;
    sheet.append(el('h2', '', S.players.length > 1 ? lead : versus(rows[0].sum - parOf(S, n)).replace(/^./, (c) => c.toUpperCase())), t); this.foot = el('div', 'gf-foot'); sheet.append(this.foot); this.card.replaceChildren(sheet); this.card.hidden = false; this.cardFoot(); sfx.lock();
  }
  cardFoot() {
    if (this.card.hidden || !this.foot) return;
    if (!this.seats.size) { this.foot.replaceChildren(); return; }
    if ([...this.seats].every((id) => this.ready.has(id))) { this.foot.replaceChildren(el('p', '', 'Waiting for the others…')); return; }
    const b = el('button', 'big green', 'Next hole'); b.type = 'button'; b.onclick = () => { sfx.tap(); for (const id of this.seats) this.send(id, { t: 'next' }); }; this.foot.replaceChildren(b);
  }
  finishUp() {
    if (this.S.phase === 'card') return this.showCard();
    if (this.S.phase !== 'over') return;
    if (this.closed !== 'end') return this.on.over(); // came back after it was all over
    this.closed = null; const top = standings(this.S).filter((r) => r.place === 1);
    if (this.S.players.length > 1) this.banner(top.length > 1 ? 'A tie!' : `${top[0].p.name} wins!`, many(top[0].sum, 'stroke')); else this.banner('Finished!', versus(top[0].sum - parOf(this.S)));
    sfx.win(); this.view.cheer(true); this.whole = true; this.ending = 0; const S = this.S; setTimeout(() => { if (this.S === S) this.on.over(); }, 1500);
  }
  summary() {
    const S = this.S, rows = standings(S), top = rows.filter((r) => r.place === 1), par = parOf(S), awards = [], s = S.star || star(S), most = (key) => { const l = S.players.map((p) => [S.stats[p.id][key], p]).sort((a, b) => b[0] - a[0]); return l[0][0] && (!l[1] || l[0][0] > l[1][0]) ? l[0] : null; };
    const one = S.players.filter((p) => aces(S, p.id)); for (const p of one.slice(0, 2)) awards.push(['Hole in one', p, aces(S, p.id) > 1 ? `${aces(S, p.id)} times!` : hole(S.holes[S.scores[p.id].indexOf(1)]).name]);
    if (s && s.n > 1) awards.push(['Best hole', this.who(s.id), `${s.n} on ${hole(S.holes[s.h]).name}`]);
    const w = most('wet'), k = most('walls'), u = most('bumps'); const f = most('falls'); if (f) awards.push(['Pit inspector', f[1], many(f[0], 'fall')]); if (w) awards.push(['Wettest ball', w[1], many(w[0], 'splash').replace('splashs', 'splashes')]); if (k && k[0] > 5) awards.push(['Bank expert', k[1], many(k[0], 'bounce')]); if (u && u[0] > 2) awards.push(['Pudding lover', u[1], many(u[0], 'bump')]);
    return { title: S.players.length < 2 ? versus(rows[0].sum - par).replace(/^./, (c) => c.toUpperCase()) : top.length > 1 ? (top.length === rows.length ? 'A tie!' : `${top.map((r) => r.p.name).join(' and ')} share it!`) : `${top[0].p.name} wins!`, rows: rows.map(({ p, sum }) => ({ p, note: versus(sum - par), score: sum })), awards: awards.slice(0, 4), again: null };
  }

  // ---------- aiming ----------
  can() { const b = this.turn && this.balls.get(this.turn); return !!(b && !b.roll && !b.done && b.putts === this.seen && this.pause <= 0 && this.S.phase === 'play' && !this.demo && !(this.until && performance.now() > this.until)); }
  /** Forget the putt being prepared. */
  drop() { this.aim = this.trail = null; this.pull = null; this.ring.hidden = this.knob.hidden = this.band.hidden = this.power.hidden = true; if (this.S) this.status(); }
  aiming(yaw, pull) {
    const was = this.aim ? this.aim.pull : 0; this.aim = { yaw, pull }; if (Math.floor(was * 14) !== Math.floor(pull * 14)) golf.stretch(pull);
    this.stale = true; this.power.hidden = false; this.bar.style.width = `${Math.round(pull * 100)}%`; this.bar.style.background = pull < 0.5 ? '#3fd36b' : pull < 0.8 ? '#ffd23f' : '#f0352b';
    if (was < DEAD !== pull < DEAD || !was) this.status();
  }
  /** Where would it roll? Only for those who like some help. */
  preview() {
    this.stale = false; const a = this.aim, from = this.balls.get(this.turn); this.trail = null; if (!a || a.pull < DEAD || !from || !this.helper.has(this.turn)) return;
    const b = { ...newBall(this.C), x: from.x, z: from.z }, v = speedOf(a.pull), cup = cupOf(this.who(this.turn).boost), pts = [], ev = []; putt(b, Math.sin(a.yaw) * v, Math.cos(a.yaw) * v, Math.ceil(this.now()));
    for (let k = 1; k < 420 && b.roll && ev.filter((e) => e.e !== 'land').length < 4 && pts.length < 69; k++) { step(this.C, b, cup, ev); if (b.wet) break; if (!b.pipe && (!pts.length || Math.hypot(b.x - pts.at(-1)[0], b.z - pts.at(-1)[1]) > 0.75)) pts.push([b.x, b.z, b.air || b.loop ? b.y : undefined]); if (ev.some((e) => e.e === 'pipe' || e.e === 'loop') || (b.air && b.y < height(this.C, b.x, b.z) - 0.5)) break; }
    if (!b.roll && !b.wet) pts.push([b.x, b.z]); this.trail = pts;
  }
  steer(dt) {
    const k = this.keys; if (k.size && this.can()) {
      const t = (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0) - (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0), u = (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0) - (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0);
      if (t || u) { const a = this.aim || { yaw: this.view.yaw, pull: 0.4 }; this.aiming(a.yaw + t * dt * 1.1, clamp(a.pull + u * dt * 0.6, DEAD, 1)); }
    }
    // With something moving on the course, the prediction changes while you wait.
    return this.stale || (this.aim && this.helper.has(this.turn) && this.C.movers.length + this.C.gates.length && (this.beat = (this.beat || 0) + 1) % 4 === 0);
  }
  shoot() {
    const a = this.aim, id = this.turn, b = this.balls.get(id); this.drop(); if (!a || a.pull < DEAD || !this.can()) return;
    const v = speedOf(a.pull), vx = Math.sin(a.yaw) * v, vz = Math.cos(a.yaw) * v, tick = Math.ceil(this.now()), m = { t: 'putt', h: this.S.h, n: b.n, x: b.x, z: b.z, vx, vz, tick };
    putt(b, vx, vz, tick); this.learnt = this.touched = true; this.whole = false; golf.putt(a.pull); buzz(20); this.chips(); this.status(); this.sent = { id, m, again: 0 }; this.send(id, m);
  }
  listen() {
    const cv = $('view'), pts = new Map(); let apart = 0; this.keys = new Set(); // apart: how far two fingers were from each other
    const live = () => this.active && !this.demo && this.S;
    const show = () => { const p = this.pull; if (!p) return; const L = Math.hypot(p.dx, p.dy); this.ring.hidden = this.knob.hidden = this.band.hidden = false; this.ring.style.transform = `translate(${p.x}px,${p.y}px)`; this.knob.style.transform = `translate(${p.x + p.dx}px,${p.y + p.dy}px)`; this.band.style.transform = `translate(${p.x}px,${p.y}px) rotate(${Math.atan2(p.dy, p.dx)}rad)`; this.band.style.width = `${L}px`; };
    // A finger that lands on your ball pulls it back. A finger anywhere else turns the view, always. Two fingers only bring it closer.
    cv.addEventListener('pointerdown', (e) => {
      if (!live()) return; $('emotes').hidden = true;
      if (this.tourTill) { this.tourTill = 0; this.view.tour = 1; } // seen enough
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { cv.setPointerCapture(e.pointerId); } catch { /* it has already gone */ }
      if (pts.size > 1) { apart = 0; return this.drop(); }
      if (!this.can()) return; if (this.whole) { this.whole = false; return this.status(); }
      if (e.button !== 2 && !e.shiftKey && this.onBall(e.clientX, e.clientY, e.pointerType === 'mouse' ? 30 : GRAB)) this.pull = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, full: this.reach(e.clientY) };
    });
    cv.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId); if (!p || !live()) return; const dx = e.clientX - p.x; p.x = e.clientX; p.y = e.clientY;
      if (pts.size > 1) { const [a, b] = [...pts.values()], d = Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)); if (apart) this.view.zoom = clamp((this.view.zoom * apart) / d, 0.6, 2.2); apart = d; return; }
      const q = this.pull; if (!q) { if (!this.whole) this.view.swing(dx * 0.008); return; } if (q.id !== e.pointerId) return; if (!this.can()) return this.drop();
      q.dx = e.clientX - q.x; q.dy = e.clientY - q.y; const L = Math.hypot(q.dx, q.dy), pull = clamp((L - 10) / (q.full - 10), 0, 1); if (L < 4 && !this.aim) return;
      // Back on the screen is back on the grass, as seen from behind the ball.
      const y = this.view.yaw + (L > 3 ? Math.atan2(q.dx, q.dy) : 0); this.aiming(y, pull); show();
    });
    const up = (e, cancel) => { const mine = this.pull && this.pull.id === e.pointerId; pts.delete(e.pointerId); apart = 0; if (!mine) return; if (cancel || !live()) this.drop(); else this.shoot(); };
    cv.addEventListener('pointerup', (e) => up(e)); cv.addEventListener('pointercancel', (e) => up(e, true));
    cv.addEventListener('contextmenu', (e) => { if (live()) e.preventDefault(); });
    cv.addEventListener('wheel', (e) => { if (live()) this.view.zoom = clamp(this.view.zoom * (1 + e.deltaY * 0.001), 0.6, 2.2); }, { passive: true });
    window.addEventListener('keydown', (e) => {
      if (!live() || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test((e.target && e.target.tagName) || '')) return;
      if (/^Arrow|^Key[WASD]$/.test(e.code)) { if (/^Arrow/.test(e.code)) e.preventDefault(); if (this.can()) this.keys.add(e.code); } else if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat && this.aim) this.shoot(); } else if (e.code === 'Escape') this.drop(); else if (e.code === 'KeyV') this.eyeBtn.onclick();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code)); window.addEventListener('blur', () => this.keys.clear());
  }
}
