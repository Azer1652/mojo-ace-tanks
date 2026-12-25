// Curling on this device: letting go of a stone, sweeping, and what the screen says.
// Your stone is on its way at once. The referee hears how you let it go, and tells everybody when it is swept.
import { $, el, clamp, EMOTES, Play } from '../play.js';
import { COLORS, css } from '../models.js';
import { sfx, buzz } from '../audio.js';
import { launch, step, finish, levelAt, copy, helped, speedOf, pullOf, speedFor, R, HACK, HOUSE, HALF, RINGS, GLIDE, TPS } from './sim.js';
import { SIDES, count, lying, ringOf, onButton, worth, table, total } from './score.js';
import { curl } from './sounds.js';

const DEAD = 0.06; // a pull shorter than this is no throw
const GRAB = 60; // how close to the stone a finger has to land to pull it back, in pixels
const NARROW = 0.3, MOST = 0.2; // the ice is long and narrow: the stone turns less than the finger does, and never further than this
export const TEAM = [0xe23a32, 0x43c878]; // what the stones of the two teams look like
const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
/** Where on the power bar the rings begin and end. */
const ZONE = [pullOf(speedFor(-HACK - HOUSE)), pullOf(speedFor(-HACK + HOUSE))];

export class Curling extends Play {
  constructor(view, send, on) {
    super(view, send, on);
    Object.assign(this, { S: null, L: null, turn: null, aim: null, pull: null, ghost: null, whole: false, t0: 0, until: 0, w: 0, bentFor: '', ready: new Set(), learnt: false, held: false, level: 0, who: [], last: null, ending: 0, said: '', theirs: null });
    const box = (this.box = el('div', '')); box.id = 'curl'; box.hidden = true;
    for (const k of ['ring', 'knob', 'band', 'hint', 'grab', 'power', 'card']) { this[k + 'El'] = el('div', 'cu-' + k); this[k + 'El'].hidden = true; box.append(this[k + 'El']); }
    this.hintEl.append(el('i', ''), el('b', '')); this.bar = el('i', ''); const zone = el('em', '', 'rings'); zone.style.left = `${ZONE[0] * 100}%`; zone.style.width = `${(ZONE[1] - ZONE[0]) * 100}%`; this.powerEl.append(this.bar, zone);
    // Which way the stone goes. One button: it says what is going to happen, and a tap changes it.
    const turn = (this.bendBtn = el('button', 'cu-bend')); turn.type = 'button'; turn.innerHTML = '<svg viewBox="0 0 48 48"><path class="ahead" d="M24 43V9M14 18 24 8l10 10"/><path class="aside" d="M34 43C35 27 30 16 15 11M23 4l-10 6 7 10"/></svg>'; turn.append((this.bendText = el('b', ''))); turn.onclick = () => { this.bend(this.w === 0 ? 1 : this.w === 1 ? -1 : 0); sfx.tap(); turn.blur(); }; /* the space bar throws, and does not press this again */ box.append(turn);
    // Sweeping: for as long as it is held down. A finger that slides off it still holds it.
    const broom = (this.broomBtn = el('button', 'cu-sweep')); broom.type = 'button'; broom.tabIndex = -1; broom.hidden = true; /* with a keyboard it is the space bar */ broom.innerHTML = '<svg viewBox="0 0 80 80"><path d="M58 8 38 46" /><path d="m22 44 28 14-5 10-28-14z"/></svg><span><b>Hold to sweep</b><small>It slides further</small></span>';
    broom.addEventListener('pointerdown', (e) => { e.preventDefault(); try { broom.setPointerCapture(e.pointerId); } catch { /* it has already gone */ } this.held = true; }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) broom.addEventListener(k, () => { this.held = false; }); broom.addEventListener('contextmenu', (e) => e.preventDefault()); box.append(broom);
    this.map = el('canvas', 'cu-map'); this.map.hidden = true; box.append(this.map); $('hud').append(box);
    const b = (this.eyeBtn = el('button', 'round cu-eye')); b.type = 'button'; b.hidden = true; b.setAttribute('aria-label', 'Look at the rings'); b.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.500"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.200"/></svg>'; b.onclick = () => { this.whole = !this.whole; sfx.tap(); this.drop(); this.status(); b.blur(); }; $('side').append(b);
    this.listen();
  }
  enter() { super.enter(); this.box.hidden = this.eyeBtn.hidden = false; }
  leave() { super.leave(); this.S = this.L = null; this.drop(); this.box.hidden = this.eyeBtn.hidden = this.cardEl.hidden = true; $('chips').replaceChildren(); $('status').hidden = $('clock').hidden = true; }
  speaker() { return [...this.seats].find((id) => this.S && this.S.players.some((p) => p.id === id)) || null; }

  // ---------- messages ----------
  handle(m) {
    switch (m.t) {
      case 'start': case 'snap': case 'clean': case 'card': case 'end': this.take(m); break;
      case 'throw': this.thrown(m); break;
      case 'sweep': this.brushed(m); break;
      case 'rest': if (this.S && m.e === this.S.e) this.lies = m; break; // shown as soon as it lies still here, too
      case 'aim': if (this.S && m.k === this.S.k && !this.seats.has(m.id) && !this.S.run) this.theirs = m; break;
      case 'ready': this.ready = new Set(m.ids); this.cardFoot(); break;
      case 'emote': this.view.say(m.id, EMOTES[m.k] || EMOTES[0]); sfx.bloop(); break;
    }
  }
  /** The whole state of the match. Everything on the screen follows from this. */
  take(m) {
    const M = JSON.parse(JSON.stringify(m.M)), was = this.S, same = !!was && was.id === M.id && was.e === M.e && m.t !== 'start', sent = this.sent; // a copy: on the host's own phone this is the referee's notebook
    if (same && (m.t === 'card' || m.t === 'end')) { this.lies = null; this.S = M; this.L = null; this.last = count(M.stones); this.ending = 2.1; this.drop(); this.chips(); this.status(); this.tally(); this.closed = m.t; return; } // a look at the ice first
    const aiming = same && !M.run && was.k === M.k && !was.run && this.pull; this.S = M; this.ready = new Set(m.ready); this.until = m.left ? performance.now() + m.left * 1000 : 0; this.lastSec = 0; this.lies = null; this.theirs = null;
    if (!same || Math.abs(this.now() - m.tick) > 20) this.t0 = performance.now() - (m.tick * 1000) / TPS;
    this.L = null; if (M.run) { this.L = launch(M.stones, M.run); this.follow(Math.floor(this.now())); }
    if (!same || this.view.set !== `${M.id}:${M.e}`) { /* also when something broke halfway through the building */ this.view.setRink(M, this.mine().length > 1); this.last = null; this.whole = false; }
    if (!aiming) { this.turn = null; this.drop(); } this.ending = 0; this.cardEl.hidden = true; this.level = 0;
    // A throw that never arrived, because the connection fell away, goes once more.
    this.sent = null; if (sent && same && M.phase === 'play' && !M.run && sent.m.k === M.k && M.order[M.k] === sent.id && sent.again < 3) { this.sent = { ...sent, again: sent.again + 1 }; this.send(sent.id, sent.m); this.mineAway(sent.id, sent.m); }
    this.fresh = m.tick < 90 && M.phase === 'play'; this.view.tour = this.fresh ? 0 : 1; this.chips(); this.status();
    if (M.phase === 'card') this.showCard(); else if (M.phase === 'over') { this.closed = m.t === 'end' ? 'end' : null; this.ending = 0.6; }
    else if (this.fresh) { sfx.turn(); this.banner(M.extra && M.e === M.ends - 1 ? 'One more end!' : `End ${M.e + 1} of ${M.ends}`, m.t === 'start' ? `${M.sides ? 'Closest to the middle scores' : 'The middle is worth the most'}${this.note ? '\n' + this.note : ''}` : M.sides ? `The ${SIDES[1 - M.first]} have the last stone` : ''); }
  }
  /** Seats on this device that take part. */
  mine() { return this.S ? this.S.players.filter((p) => this.seats.has(p.id)) : []; }
  now() { return ((performance.now() - this.t0) * TPS) / 1000; }
  man(id) { return this.S.players.find((p) => p.id === id); }
  ink(p) { return this.S.sides ? TEAM[p.t] : COLORS[p.color % 8].hex; }
  thrown({ e, k, run }) {
    const S = this.S; if (!S || S.phase !== 'play' || e !== S.e) return; if (this.lies && this.lies.k === k) this.settleDown(true); if (k !== S.k) return; const own = this.L && S.run && S.run.id === run.id ? S.run : null; this.sent = null; this.theirs = null;
    if (run.tick > this.now() + 90) this.t0 = performance.now() - (run.tick * 1000) / TPS; // this phone has slept: its clock runs behind
    S.run = JSON.parse(JSON.stringify(run)); if (own && own.tick === run.tick && own.vx === run.vx && own.vz === run.vz && own.w === run.w) return; // as we saw it already
    this.L = launch(S.stones, S.run); this.away(run.id); if (own) this.follow(Math.floor(this.now()));
  }
  away(id) { this.turn = null; this.drop(); this.whole = false; this.level = 0; this.held = false; this.who = []; this.ghost = null; this.until = 0; if (!this.demo) curl.push(); this.view.released(this.man(id)); this.chips(); this.status(); }
  /** Somebody sweeps harder, or less hard. That may have begun a moment ago. */
  brushed({ e, k, at, who }) {
    const S = this.S, r = S && S.run; if (!r || e !== S.e || k !== S.k) return; this.who = who; if (!at) return; r.sweeps.push(at); if (!this.L || at[0] >= this.L.tick) return;
    const to = this.L.tick; this.L = launch(S.stones, r); this.follow(to); // the view smooths out the difference
  }
  /** Catches up without a sound. */
  follow(tick) { const L = this.L, r = this.S.run; for (let k = 0; !L.over && L.tick < tick && k < 3000; k++) step(L, levelAt(r.sweeps, L.tick)); }
  /** All lies still: this is how, says the referee. */
  settleDown(quick) {
    const m = this.lies, S = this.S, r = S.run, L = this.L; this.lies = null; const was = r && L && L.stones[L.cur]; S.stones = m.stones; S.k = m.k; S.run = null; S.stats = m.stats; S.open = m.open; this.L = null; this.until = m.left ? performance.now() + m.left * 1000 : 0; this.lastSec = 0; this.level = 0; this.held = false; this.ghost = null; this.who = []; this.last = count(S.stones); this.chips(); this.status(); if (quick || !was) return;
    const p = this.man(r.id), own = this.seats.has(r.id), now = m.stones.find((s) => s.n === r.n), k = now ? ringOf(now) : 4; this.linger = performance.now() + 900;
    if (was.out === 2) this.toast(`${p.name}: too short! It has to pass the red line.`, p.color); else if (now && onButton(now)) { this.banner(S.sides ? 'On the button!' : 'Bull’s-eye!', p.name); curl.cheer(1); this.view.cheer(now.x, now.z); if (own) buzz([40, 60, 40, 60, 160]); } else if (now && k < 4 && (S.sides ? this.last.ids.some((i) => S.stones[i].n === r.n) : k < 2)) { curl.cheer(0.5); this.view.nod(); }
  }

  // ---------- every frame ----------
  frame(dt) {
    const S = this.S; if (!S) return this.view.frame(dt, { stones: [] });
    const tick = this.now(), L = this.L; let part = 0;
    if (L) {
      const ev = []; for (let k = 0; !L.over && L.tick + 1 <= tick && k < 3000; k++) step(L, levelAt(S.run.sweeps, L.tick), ev); part = L.over ? 0 : clamp(tick - L.tick, 0, 1);
      if (tick - L.tick < 20 || L.over) for (const e of ev) this.happened(e);
      const s = L.stones[L.cur]; if (!this.demo && s.go && !s.out) curl.sliding(Math.sqrt(s.vx * s.vx + s.vz * s.vz)); this.sweep(); this.guess();
      if (this.lies && (L.over || tick > this.lies.open + 40)) this.settleDown();
    } else if (this.lies) this.settleDown(true);
    if (this.ending) { this.ending -= dt; if (this.ending <= 0) { this.ending = 0; this.finishUp(); } }
    this.takeTurns(); this.clock(); this.steer(dt); this.report(); if (this.stale) this.preview();
    const p = this.turn && this.man(this.turn), run = this.L, up = !run && S.phase === 'play' && S.k < S.order.length ? this.man(S.order[S.k]) : null, aim = this.aim || (this.theirs && !this.turn ? this.theirs : null), may = this.may();
    this.view.frame(dt, { S, L: run, part, stones: run ? run.stones : S.stones, up, aim, ghost: this.ghost, bend: this.turn ? this.w : aim ? aim.w : null, level: run ? Math.max(levelAt(S.run.sweeps, run.tick), may ? this.level : 0) : 0, who: this.who.filter((id) => !this.seats.has(id)), whole: this.whole || S.phase !== 'play' || (S.k >= S.order.length && !run) || (this.linger > performance.now() && !this.aim), counts: this.last && !run ? this.last.ids.map((i) => S.stones[i]).filter(Boolean) : [] });
    // The ring around the stone that says: this is what you pull.
    const at = p && !this.aim && !this.whole && this.can() && this.view.spot(); this.grabEl.hidden = !at; if (at) this.grabEl.style.transform = this.hintEl.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px)`;
    this.hintEl.hidden = !at || this.learnt; if (!this.hintEl.hidden) this.hintEl.style.setProperty('--l', `${Math.round(clamp(this.reach(at.y) * 0.55, 50, 110))}px`);
    this.bendBtn.hidden = !this.turn || this.whole || !this.can(); this.drawMap(run, aim);
  }
  /** One of us who may sweep the stone that is on its way. */
  may() { const r = this.S && this.S.run, L = this.L; if (!r || !L || L.over || L.stones[L.cur].out || this.demo) return null; return this.mine().find((p) => (this.S.sides ? p.t === r.t : p.id === r.id)) || null; }
  /** Whoever holds the button sweeps with all they have. */
  sweep() {
    const p = this.may(), L = this.L, on = !!p && L.k > GLIDE - 30 && L.stones[L.cur].z < HOUSE, now = performance.now();
    if (on && this.held) { this.level = 3; this.wane = now + 200; } else if (!on || now > this.wane) this.level = 0; // not off and on again with every tap
    if (p && (this.level !== this.told || (this.level && now - this.toldAt > 450))) { this.told = this.level; this.toldAt = now; this.send(p.id, { t: 'sweep', e: this.S.e, k: this.S.k, lv: this.level }); }
    if (this.level && !this.demo) curl.brush(this.level); if (this.broomBtn.hidden === on) { this.broomBtn.hidden = !on; if (!on) this.held = false; } this.broomBtn.classList.toggle('on', !!this.level);
  }
  /** Where will it stop if nobody sweeps any more? The ring on the ice that you push along. */
  guess() {
    const L = this.L; if (!L || L.over || L.k < GLIDE || L.stones[L.cur].out) { if (L) this.ghost = null; return; } if ((this.beat = (this.beat || 0) + 1) % 5 && this.ghost) return;
    const r = this.S.run, s = finish(copy(L), r.sweeps.filter((q) => q[0] <= L.tick + 9).concat([[L.tick + 10, 0]])).stones[L.cur]; this.ghost = { x: s.x, z: s.z, out: s.out };
  }
  happened(e) {
    if (e.e === 'hit') { curl.knock(e.v); this.view.hitAt(e.x, e.z, e.v); if (this.may() || this.mine().length) buzz(e.v > 2 ? 25 : 10); } else if (e.e === 'out') { curl.poof(); this.view.gone(e.x, e.z); } else if (e.e === 'short') { curl.aww(); this.view.gone(e.x, e.z); }
  }
  /** Whose turn is it here? */
  takeTurns() {
    const S = this.S, id = S.phase === 'play' && !S.run && !this.lies && S.k < S.order.length && this.now() >= S.open - 12 ? S.order[S.k] : null, mine = id && this.seats.has(id) && !this.demo ? id : null; if (mine === this.turn) return;
    this.turn = mine; this.whole = false; this.stale = true; this.chips(); this.status(); if (!mine) return; const p = this.man(mine); this.view.straight(); const k = `${S.id}:${S.e}:${S.k}`; if (this.bentFor !== k) { this.bentFor = k; this.bend(0); } /* a stone only bends when somebody has just asked for it */ if (this.mine().length > 1 || S.players.length > 2) { sfx.turn(); this.banner(this.mine().length > 1 ? `${p.name}'s turn` : 'Your turn!', S.k === S.order.length - 1 ? 'The very last stone!' : ''); } else sfx.turn();
  }
  clock() {
    const c = $('clock'), on = this.until && this.S.phase === 'play' && !this.S.run && !this.lies, s = on ? Math.max(0, Math.ceil((this.until - performance.now()) / 1000)) : 0, show = on && s <= 20; c.hidden = !show; if (!show || s === this.lastSec) return;
    this.lastSec = s; c.textContent = s; c.classList.toggle('hurry', s <= 10); if (s <= 5 && s > 0 && this.turn) sfx.tick(); if (!s) this.drop();
  }

  // ---------- what the screen says ----------
  chips() {
    const S = this.S; if (!S) return; $('round').textContent = `End ${S.e + 1}/${S.ends}`; const now = lying(S), box = $('chips'), left = S.order.slice(S.k + (S.run ? 1 : 0)), up = S.run ? S.run.id : S.order[S.k]; box.classList.toggle('cu-tight', !S.sides && S.players.length > 4);
    const chip = (name, ink, key, who, me) => { const c = el('div', 'chip' + (me ? ' me' : '') + (S.phase === 'play' && who.some((p) => p.id === up) ? ' turn' : '')), dots = el('small', ''); c.style.setProperty('--c', css(ink)); c.style.setProperty('--hp', '100%'); c.style.setProperty('--sh', '0%'); c.append(el('b', '', name), el('span', '', String(total(S, key)))); if (S.phase === 'play' && now[key]) c.append(el('em', '', `+${now[key]}`)); for (let k = left.filter((id) => who.some((p) => p.id === id)).length; k > 0; k--) dots.append(el('i', '')); if (S.phase === 'play') c.append(dots); return c; };
    box.replaceChildren(...(S.sides ? [0, 1].map((t) => chip(SIDES[t], TEAM[t], 't' + t, S.players.filter((p) => p.t === t), this.mine().some((p) => p.t === t))) : S.players.map((p) => chip(p.name, this.ink(p), p.id, [p], this.seats.has(p.id) && this.mine().length < 2))));
  }
  status() {
    const e = $('status'), S = this.S; if (!S) return; const p = this.turn && this.man(this.turn), mine = this.mine(); let text = '';
    if (S.phase === 'play') {
      if (this.aim) text = this.aim.pull < DEAD ? 'Let go here to cancel' : ''; else if (this.whole && p) text = 'Tap to go back';
      else if (p) text = mine.length > 1 ? `${p.name}: pull back` : this.learnt ? '' : 'Pull back, let go';
      else if (!S.run && S.k < S.order.length && !this.lies) { const q = this.man(S.order[S.k]); text = !mine.length && this.seats.size ? 'You are in from the next end' : `${q.name} is aiming`; }
    }
    if (text !== this.said) { this.said = text; e.textContent = text; } e.hidden = !text; const t = p || null; e.classList.toggle('cu-turn', !!t && mine.length > 1 && !this.aim); if (t) e.style.setProperty('--c', css(this.ink(t)));
  }
  /** The points of this end float up from the stones that earned them. */
  tally() {
    const S = this.S; if (S.sides) { const c = this.last; if (!c.n) this.banner('No points', 'Nobody touches the rings'); else { this.banner(`${many(c.n, 'point')} for the ${SIDES[c.t]}!`, ''); curl.cheer(0.4 + c.n * 0.2); } c.ids.forEach((i) => this.view.float(S.stones[i].x, 1.4, S.stones[i].z, '+1', '')); } else { let n = 0; for (const s of S.stones) if (worth(s)) { n++; this.view.float(s.x, 1.4, s.z, '+' + worth(s), ''); } if (n) curl.cheer(0.5); }
  }
  /** The score between two ends. */
  showCard() {
    $('banner').hidden = true;
    const S = this.S, rows = table(S), sheet = el('div', 'sheet'), t = el('table', ''), head = el('tr', ''); this.turn = null; this.drop(); this.status(); this.chips(); head.append(el('th', '', 'End')); for (let k = 0; k < S.ends; k++) head.append(el('td', k === S.e ? 'now' : '', String(k + 1))); head.append(el('td', 'sum', 'All')); t.append(head);
    for (const r of rows) { const l = el('tr', r.players.some((p) => this.seats.has(p.id)) ? 'mine' : ''), th = el('th', '', r.name); if (S.sides) th.append(el('small', '', r.players.map((p) => p.name).join(', '))); l.style.setProperty('--c', css(S.sides ? TEAM[r.t] : COLORS[r.players[0].color % 8].hex)); l.append(th); for (let k = 0; k < S.ends; k++) { const n = S.scores[r.key][k]; l.append(el('td', (k === S.e ? 'now ' : '') + (n ? 'good' : ''), n === undefined ? '·' : String(n))); } l.append(el('td', 'sum', String(r.sum))); t.append(l); }
    const best = rows.filter((r) => r.place === 1), title = best.length === rows.length ? 'All level!' : best.length > 1 ? `${best.length} players share the lead` : S.sides ? `The ${best[0].name} lead` : `${best[0].name} leads`; sheet.append(el('h2', '', title), t); if (S.extra && S.e === S.ends - 2) sheet.append(el('p', 'cu-note', 'Level after the last end: one more decides it!')); this.foot = el('div', 'cu-foot'); sheet.append(this.foot); this.cardEl.replaceChildren(sheet); this.cardEl.hidden = false; this.cardFoot(); sfx.lock();
  }
  cardFoot() {
    if (this.cardEl.hidden || !this.foot) return; if (!this.seats.size) return this.foot.replaceChildren(); if ([...this.seats].every((id) => this.ready.has(id))) return this.foot.replaceChildren(el('p', '', 'Waiting for the others…'));
    const b = el('button', 'big green', 'Next end'); b.type = 'button'; b.onclick = () => { sfx.tap(); for (const id of this.seats) this.send(id, { t: 'next' }); }; this.foot.replaceChildren(b);
  }
  finishUp() {
    const S = this.S; if (S.phase === 'card') return this.showCard(); if (S.phase !== 'over') return; if (this.closed !== 'end') return this.on.over(); // came back after it was all over
    this.closed = null; const top = table(S).filter((r) => r.place === 1); this.banner(top.length > 1 ? 'A tie!' : S.sides ? `The ${top[0].name} win!` : `${top[0].name} wins!`, many(top[0].sum, 'point')); sfx.win(); this.view.party(); setTimeout(() => { if (this.S === S) this.on.over(); }, 1500);
  }
  summary() {
    const S = this.S, rows = table(S), top = rows.filter((r) => r.place === 1), awards = [], most = (key, least = 1) => { const l = S.players.map((p) => [S.stats[p.id][key], p]).sort((a, b) => b[0] - a[0]); return l[0][0] >= least && (!l[1] || l[0][0] > l[1][0]) ? l[0] : null; };
    if (S.best) awards.push(['Closest stone', this.man(S.best.id), S.best.d < 0.12 ? 'dead centre!' : `${Math.round(S.best.d * 100)} cm from the middle`]); const b = most('bumps', 2), w = most('sweep', 3), s = most('short', 2), k = most('bull', 2); if (k) awards.push(['On the button', k[1], many(k[0], 'time')]); if (b) awards.push(['Bouncer', b[1], `threw out ${many(b[0], 'stone')}`]); if (w) awards.push(['Cleanest ice', w[1], `${Math.round(w[0])} seconds of sweeping`]); if (s) awards.push(['Shy thrower', s[1], `${many(s[0], 'stone')} too short`]);
    return { title: top.length > 1 ? (top.length === rows.length ? 'A tie!' : `${top.map((r) => r.name).join(' and ')} share it!`) : S.sides ? `The ${top[0].name} win!` : `${top[0].name} wins!`, rows: rows.flatMap((r) => r.players.map((p) => ({ p, note: S.sides ? SIDES[p.t] : many(S.stats[p.id].kept, 'stone') + ' in the rings', score: r.sum }))), awards: awards.slice(0, 4), again: null };
  }
  /** The rings from above, while the camera is far away from them. */
  drawMap(run, aim) {
    const cv = this.map, S = this.S, v = this.view, show = S.phase === 'play' && v.near < 0.55 && !this.whole && this.cardEl.hidden; if (cv.hidden === show) cv.hidden = !show; if (!show) return;
    const g = this.ghost, stones = run ? run.stones : S.stones, key = `${S.e}:${S.k}:${g ? `${g.x.toFixed(1)},${g.z.toFixed(1)}` : ''}:${run ? Math.floor(run.stones[run.cur].z * 3) : ''}`; if (key === this.drawn) return; this.drawn = key;
    const W = 200, H = 236, q = W / (2 * HALF), c = cv.getContext('2d'), at = (x, z) => [W / 2 - x * q, H - 24 - (z + 5.4) * q]; if (cv.width !== W) { cv.width = W; cv.height = H; } // away from the thrower is up
    c.fillStyle = '#e9f6ff'; c.fillRect(0, 0, W, H); const [mx, my] = at(0, 0); [['#2f9f5c', RINGS[3]], ['#ffffff', RINGS[2]], ['#d8322e', RINGS[1]], ['#ffffff', RINGS[0]]].forEach(([ink, r]) => { c.fillStyle = ink; c.beginPath(); c.arc(mx, my, r * q, 0, 7); c.fill(); }); c.strokeStyle = 'rgba(40,70,110,.45)'; c.lineWidth = 2; c.beginPath(); c.moveTo(mx, 0); c.lineTo(mx, H); c.moveTo(0, my); c.lineTo(W, my); c.stroke();
    for (const s of stones) { if (s.out) continue; const [x, y] = at(s.x, s.z), p = this.man(s.id); if (y > H + 10) continue; c.fillStyle = 'rgba(10,30,60,.35)'; c.beginPath(); c.arc(x + 2, y + 3, R * q + 1, 0, 7); c.fill(); c.fillStyle = css(p ? this.ink(p) : TEAM[s.t]); c.strokeStyle = '#33404f'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, R * q, 0, 7); c.fill(); c.stroke(); if (S.sides && !s.t) { c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, R * q * 0.35, 0, 7); c.fill(); } } // the Santas have a white dot: not everybody can tell red from green
    if (g && !g.out) { const [x, y] = at(g.x, clamp(g.z, -6.2, 9)); c.setLineDash([7, 5]); c.strokeStyle = '#16324f'; c.lineWidth = 4; c.beginPath(); c.arc(x, y, R * q + 3, 0, 7); c.stroke(); c.setLineDash([]); }
  }

  // ---------- aiming ----------
  can() { return !!(this.turn && this.S.phase === 'play' && !this.S.run && !this.demo && !(this.until && performance.now() > this.until)); }
  /** How far to pull for a full throw, starting this high on the screen: there has to be room for it below. */
  reach(y) { return clamp(Math.min(innerWidth, innerHeight) * 0.46, 90, Math.max(90, Math.min(230, innerHeight - y - 14))); }
  drop() { this.aim = this.pull = null; if (!this.L) this.ghost = null; this.trail = null; for (const k of ['ring', 'knob', 'band', 'power']) this[k + 'El'].hidden = true; if (this.S) this.status(); }
  /** w: 1 bends to the left, -1 to the right, and 0 goes straight on. */
  bend(w) { this.w = w; const b = this.bendBtn, does = w ? `Bends ${w > 0 ? 'left' : 'right'}` : 'Straight'; b.dataset.w = w; this.bendText.textContent = does; b.setAttribute('aria-label', `${does}. Tap to change`); if (this.aim) this.aiming(this.aim.yaw, this.aim.pull); }
  aiming(yaw, pull) {
    const was = this.aim ? this.aim.pull : 0; yaw = clamp(yaw, -MOST, MOST); this.aim = { yaw, pull, w: this.w }; if (Math.floor(was * 14) !== Math.floor(pull * 14)) curl.creak(pull); this.stale = true; this.powerEl.hidden = false; this.bar.style.width = `${Math.round(pull * 100)}%`; this.bar.style.background = pull < ZONE[0] ? '#8fd0ff' : pull < ZONE[1] ? '#3fd36b' : '#ffb03a'; if (was < DEAD !== pull < DEAD || !was) this.status();
  }
  shot() { const a = this.aim, v = speedOf(a.pull), [vx, vz] = helped(Math.sin(a.yaw) * v, Math.cos(a.yaw) * v, a.w, this.man(this.turn).boost); return { n: this.S.k, id: this.turn, t: this.man(this.turn).t, vx, vz, w: a.w, tick: Math.ceil(this.now()), sweeps: [] }; }
  /** Where would it go? Only for those who like some help. */
  preview() {
    this.stale = false; const a = this.aim; if (!this.L) this.ghost = null; if (!a || a.pull < DEAD || !this.turn || !this.helper.has(this.turn)) { this.trail = null; if (a) a.trail = null; return; }
    const L = launch(this.S.stones, this.shot()), pts = []; while (!L.over && L.k < 1400) { step(L, 0); const s = L.stones[L.cur]; if (L.k % 14 === 0 && !s.out && pts.length < 60) pts.push([s.x, s.z]); if (s.out) break; } const s = L.stones[L.cur]; a.trail = pts; this.ghost = { x: s.x, z: s.z, out: s.out };
  }
  /** Everybody else sees the arrow move, too. */
  report() { const a = this.aim, now = performance.now(); if (!a || !this.turn || this.S.players.length === this.mine().length || now - (this.reported || 0) < 130) return; this.reported = now; this.send(this.turn, { t: 'aim', yaw: +a.yaw.toFixed(3), pull: +a.pull.toFixed(2), w: a.w }, true); }
  steer(dt) {
    const k = this.keys; if (!k.size || !this.can()) return; const t = (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0) - (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0), u = (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0) - (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0);
    if (t || u) { const a = this.aim || { yaw: 0, pull: 0.4 }; this.aiming(a.yaw + t * dt * 0.09, clamp(a.pull + u * dt * 0.35, DEAD, 1)); }
  }
  shoot() {
    const a = this.aim, id = this.turn; if (!a || a.pull < DEAD || !this.can()) return this.drop(); const v = speedOf(a.pull), m = { t: 'throw', e: this.S.e, k: this.S.k, vx: Math.sin(a.yaw) * v, vz: Math.cos(a.yaw) * v, w: a.w, tick: Math.ceil(this.now()) };
    this.learnt = this.touched = true; this.sent = { id, m, again: 0 }; this.mineAway(id, m); buzz(20); this.send(id, m);
  }
  /** It leaves at once; the referee will say the same in a moment. */
  mineAway(id, m) { const S = this.S, p = this.man(id), [vx, vz] = helped(m.vx, m.vz, m.w, p.boost); S.run = { n: S.k, id, t: p.t, vx, vz, w: m.w, tick: Math.max(m.tick, S.open - 40), sweeps: [] }; this.L = launch(S.stones, S.run); this.away(id); }
  listen() {
    const cv = $('view'), pts = new Map(); this.keys = new Set(); const live = () => this.active && !this.demo && this.S;
    const show = () => { const p = this.pull; if (!p) return; const L = Math.hypot(p.dx, p.dy); this.ringEl.hidden = this.knobEl.hidden = this.bandEl.hidden = false; this.ringEl.style.transform = `translate(${p.x}px,${p.y}px)`; this.knobEl.style.transform = `translate(${p.x + p.dx}px,${p.y + p.dy}px)`; this.bandEl.style.transform = `translate(${p.x}px,${p.y}px) rotate(${Math.atan2(p.dy, p.dx)}rad)`; this.bandEl.style.width = `${L}px`; };
    // A finger that lands on your stone pulls it back. Anywhere else it looks around.
    cv.addEventListener('pointerdown', (e) => {
      if (!live()) return; $('emotes').hidden = true; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { cv.setPointerCapture(e.pointerId); } catch { /* it has already gone */ } this.view.tour = 1; if (pts.size > 1) return this.drop(); if (!this.can()) return; if (this.whole) { this.whole = false; return this.status(); }
      const at = this.view.spot(); if (at && Math.hypot(at.x - e.clientX, at.y - e.clientY) < Math.max(e.pointerType === 'mouse' ? 34 : GRAB, at.r * 1.4)) { this.view.straight(); this.pull = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, full: this.reach(e.clientY) }; }
    });
    cv.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId); if (!p || !live()) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (this.L) return;
      const q = this.pull; if (!q) { if (pts.size < 2) this.view.swing(dx * 0.006); return; } if (q.id !== e.pointerId) return; if (!this.can()) return this.drop(); q.dx = e.clientX - q.x; q.dy = e.clientY - q.y; const L = Math.hypot(q.dx, q.dy), pull = clamp((L - 10) / (q.full - 10), 0, 1); if (L < 4 && !this.aim) return;
      this.aiming((L > 3 ? Math.atan2(q.dx, Math.max(q.dy, Math.abs(q.dx) * 0.3)) : 0) * NARROW, pull); show(); // back on the screen is back on the ice; a pull straight up the screen is still a pull
    });
    const up = (e, cancel) => { const mine = this.pull && this.pull.id === e.pointerId; pts.delete(e.pointerId); if (!mine) return; if (cancel || !live()) this.drop(); else this.shoot(); };
    cv.addEventListener('pointerup', (e) => up(e)); cv.addEventListener('pointercancel', (e) => up(e, true)); cv.addEventListener('contextmenu', (e) => { if (live()) e.preventDefault(); });
    window.addEventListener('keydown', (e) => {
      if (!live() || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test((e.target && e.target.tagName) || '')) return;
      if (/^Arrow|^Key[WASD]$/.test(e.code)) { if (/^Arrow/.test(e.code)) e.preventDefault(); if (this.can()) this.keys.add(e.code); } else if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (e.repeat) return; if (this.L) this.held = !!this.may(); else if (this.aim) this.shoot(); } else if (e.code === 'Escape') this.drop(); else if (e.code === 'KeyV') this.eyeBtn.onclick(); else if (e.code === 'KeyQ' || e.code === 'KeyE') { const w = e.code === 'KeyQ' ? 1 : -1; this.bend(this.w === w ? 0 : w); }
    });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); if (e.code === 'Space' || e.code === 'Enter') this.held = false; }); window.addEventListener('blur', () => { this.keys.clear(); this.held = false; }); this.bend(0);
  }
}
