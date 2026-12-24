// Silent Fight on this device: the buttons, the bars, and one film of the fight that is
// the same on every phone. Your own punch starts the moment you press; reel.js puts it in
// the right place when the referee has said when it counts.
import { $, el, clamp, EMOTES, Play } from '../play.js';
import { COLORS, css } from '../models.js';
import { sfx, buzz } from '../audio.js';
import { TPS, sees } from './sim.js';
import { TRICKS } from './tricks.js';
import { Reel, print } from './reel.js';
import { current } from './bouts.js';
import { MEN } from './men.js';
import { Corner } from './corner.js';
import { line, LOUD } from './lines.js';
import { box } from './sounds.js';

const TICK = 1000 / TPS, ALL = Object.keys(MEN);
const HOW = { ko: 'by knockout', cards: 'because the other one cheated once too often', bell: 'on points' };
const CROWD = [['snow0', '❄️'], ['snow1', '❄️'], ['fish', '🐟', 'Fish for the penguin'], ['tell', '📣', 'Referee, look!']];
const button = (cls, text, go) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = go; return b; };

export class Boxing extends Play {
  constructor(view, send, on) {
    super(view, send, on);
    Object.assign(this, { S: null, R: null, hands: [], seq: [0, 0], guard: [false, false], letGo: 0, t0: 0, best: 0, start: 0, fresh: 0, seen: 0, synced: 0, keys: new Map(), said: 0, cool: 0, learnt: 0, show: null, saw: '' });
    const b = (this.box = el('div', '')); b.id = 'box'; b.hidden = true; this.corners = [new Corner(this), new Corner(this)]; this.pick = el('div', 'bx-pick'); this.pick.hidden = true; this.jeers = el('div', 'bx-jeers'); this.jeers.hidden = true; b.append(...this.corners.map((c) => c.root), this.jeers, this.pick); $('hud').append(b);
    this.jeer = CROWD.map(([a, icon, text]) => { const k = button(`bx-j ${a}`, '', () => { const id = this.speaker(); if (id && this.S) { this.touched = true; this.send(id, { t: 'jeer', n: this.S.id, b: this.S.n, a }); } }); k.label = el('small', '', text || ''); k.append(el('span', '', icon), k.label); this.jeers.append(k); return k; });
    this.listen(); window.addEventListener('resize', () => { if (this.active && this.S) this.arrange(); });
  }
  enter() { super.enter(); this.box.hidden = false; $('chips').replaceChildren(); }
  leave() { super.leave(); this.S = this.R = null; this.box.hidden = true; this.pick.hidden = this.jeers.hidden = true; this.saw = ''; for (const c of this.corners) { c.quiet(); c.card.hidden = true; } $('hud').classList.remove('bx-flat', 'bx-fan'); $('clock').hidden = true; }
  speaker() { return [...this.seats].find((id) => this.S && this.S.players.some((p) => p.id === id)) || [...this.seats][0] || null; }
  who(id) { return this.S.players.find((p) => p.id === id); }

  // ---------- what the referee says ----------
  handle(m) {
    if (m.t === 'start' || m.t === 'snap') return this.take(m); const S = this.S; if (!S) return;
    if (m.t === 'emote') { sfx.pop(); return this.view.say(m.id, EMOTES[m.k] || '', S.two ? S.two.findIndex((p) => p.id === m.id) : -1); }
    if (m.n !== S.n || !this.R) return;
    if (m.t === 'b') { this.R.add(m.e); if (m.e[1] < 0) this.heckled(m.e); } else if (m.t === 'at') this.timed(m);
  }
  /** What time it is, and up to where the fight is certain. */
  timed(m) {
    if (m.s !== this.start) this.setClock(m); else this.heard(m.clock); if (this.S.wait && m.clock > -9000) this.S.wait = null; if (this.S.phase !== 'intro' && this.S.phase !== 'fight') return;
    const F = this.R.settle(m.k); if (F.k !== m.k || print(F) === m.h) return;
    // Never seen, but if it happens: better a hiccup than two different fights.
    const now = performance.now(); if (now - (this.asked || -1e9) > 2000) { this.asked = now; console.warn('Silent Fight: out of step at tick', m.k); this.on.sync(); }
  }
  setClock(m) { this.t0 = this.best = performance.now() - m.clock; this.start = m.s; this.seen = this.synced = 0; }
  /** Everything there is to know. The whole screen follows from this. */
  take(m) {
    const M = JSON.parse(JSON.stringify(m.M)), old = this.S, same = old && old.id === M.id, bout = same && old.n === M.n && !!this.R && !!m.F; // a copy: on the referee's own phone these are the referee's notes
    const S = (this.S = Object.assign(M, { phase: m.phase, wait: m.wait ? m.wait.slice() : null, until: m.left === null ? 0 : performance.now() + m.left, two: null })); if (M.f) S.two = [M.f.a, M.f.b].map((id) => this.who(id));
    if (m.s !== this.start || !bout) this.setClock(m); else this.heard(m.clock);
    const shown = bout && this.R.shown; this.R = m.F ? new Reel(m.F, m.q) : null; if (shown) this.R.shown = shown; if (this.R) this.seq = m.F.men.map((f, w) => Math.max(bout ? this.seq[w] : 0, f.seq));
    if (!same) { this.cand = null; this.told = 0; } if (!bout) { this.fresh = 4; this.rung = this.clock() > 1500; this.beeps = 4; this.said = 0; this.cool = 0; this.hurried = false; $('pass').hidden = true; }
    this.hands = S.two && S.phase !== 'over' ? [0, 1].filter((w) => this.seats.has(S.two[w].id) && !S.two[w].bot) : []; if (document.visibilityState === 'hidden') this.here();
    this.stage(bout); this.arrange(); this.cards(); if (S.phase === 'over') { $('clock').hidden = true; if (!same || old.phase !== 'over') this.on.over(); }
  }
  /** Who stands in the ring? */
  stage(bout) {
    const S = this.S, v = this.view, look = (p) => ({ man: p.man, color: p.color });
    if (S.phase === 'pick') return this.admire(); if (S.phase === 'over') { const p = this.who(S.rank[0][0]); this.show = { t: 0, act: 'win' }; v.fight([look(p)]); return; }
    if (!bout || this.saw !== 'fight') v.fight(S.two.map(look), S.players.filter((p) => !S.two.includes(p)).map((p) => ({ id: p.id, name: p.name, ...look(p) }))); this.saw = 'fight'; this.show = null;
  }

  // ---------- the clock ----------
  clock() { return performance.now() - this.t0; }
  heard(at) { this.best = Math.min(this.best, performance.now() - at); }
  /** Whatever arrives has been on its way for a while, so the quickest message ever says best what time it is. */
  sync() { const p = performance.now(), gone = Math.min(1000, p - (this.synced || p)), late = this.t0 - this.best; this.synced = p; this.seen += gone; if (late > 0) this.t0 = this.clock() < 0 || this.seen < 1500 || late > 1500 ? this.best : Math.max(this.best, this.t0 - gone * Math.min(0.25, Math.max(0.06, late / 3000))); }
  /** This phone shows the ring: we can start. On a shared phone the boxers say so themselves. */
  here() { this.fresh = 0; const S = this.S; if (!S || !S.wait || S.phase !== 'intro' || this.demo) return; if (this.shared()) { if (this.hands.length === 1) { const p = S.two[this.hands[0]]; this.veil(p, p.name, () => this.ready(this.hands[0])); } return; } for (const w of this.hands) this.ready(w); }
  shared() { return this.S.wait && this.clock() < -60000; } // the referee has stopped the clock until everybody has tapped
  ready(w) { const p = this.S.two && this.S.two[w]; if (p) this.send(p.id, { t: 'here', n: this.S.id, b: this.S.n }); }

  // ---------- buttons ----------
  live() { const S = this.S; return !!(S && this.R && !S.wait && (S.phase === 'intro' || S.phase === 'fight') && this.clock() >= 0 && !this.R.F.over); }
  /** Boxer w does this: at once here, and a moment later everywhere. */
  press(w, a) {
    this.touched = true; if (a === 'block' || a === 'free') this.guard[w] = a === 'block'; if (this.demo || !this.live() || !this.hands.includes(w)) return; const S = this.S, R = this.R, f = R.F.men[w];
    if (a === 'free') this.letGo = performance.now(); else if (f.act === 'down' || f.act === 'tied') { if (a !== 'block') a = 'tap'; box.tap(); } else if (a === 'dirty' && !f.trick) return;
    let n = Math.max(this.seq[w], f.seq); for (const e of R.q) if (e[1] === w) n = Math.max(n, e[3]); this.seq[w] = ++n; const e = R.add([Math.floor(this.clock() / TICK), w, a, n], true); this.send(S.two[w].id, { t: 'b', n: S.id, b: S.n, k: e[0], a, i: n }); if (a !== 'free') buzz(8);
  }
  /** Towards your opponent is a jab, away is a block. Two at one keyboard: WASD against the arrows. */
  listen() {
    const both = { KeyD: 'jab', KeyJ: 'jab', KeyA: 'block', KeyW: 'wallop', KeyK: 'wallop', KeyS: 'dirty', Space: 'dirty' }, one = { ArrowRight: 'jab', ArrowLeft: 'block', ArrowUp: 'wallop', ArrowDown: 'dirty' }, two = { ArrowLeft: 'jab', ArrowRight: 'block', ArrowUp: 'wallop', ArrowDown: 'dirty' };
    const free = (code) => { const w = this.keys.get(code); this.keys.delete(code); if (w !== undefined && w >= 0) this.press(w, 'free'); };
    window.addEventListener('keydown', (e) => {
      if (!this.active || this.demo || !this.hands.length || /INPUT/.test(e.target.tagName || '') || !this.live()) return; const pair = this.hands.length > 1, a = both[e.code] || (pair ? two : one)[e.code]; if (!a) return; e.preventDefault(); if (e.repeat || this.keys.has(e.code)) return;
      const w = pair && /^Arrow/.test(e.code) ? this.hands[1] : this.hands[0]; this.keys.set(e.code, a === 'block' ? w : -1); this.press(w, a);
    });
    window.addEventListener('keyup', (e) => free(e.code)); window.addEventListener('blur', () => { for (const c of [...this.keys.keys()]) free(c); for (const c of this.corners) for (const p of c.pads) p.release(); });
  }
  /** Somebody in the crowd did something. */
  heckled(e) {
    const p = e[4] && this.who(e[4]); if (this.seats.has(e[4])) this.cool = performance.now() + 9000; if (e[2] !== 'tell') box.throw(); if (!p || this.hands.length > 1) return;
    const at = this.S.two[e[2] === 'snow1' ? 1 : 0]; this.toast(e[2] === 'fish' ? `${p.name} throws the penguin a fish` : e[2] === 'tell' ? `${p.name}: "Referee! Look!"` : `${p.name} throws a snowball at ${at.name}`, p.color);
  }

  // ---------- where everything goes ----------
  /** One picture or two, and which part of the screen is free for it. */
  arrange() {
    const S = this.S, W = window.innerWidth, H = window.innerHeight, wide = W >= H, two = this.hands.length > 1, flat = two && !wide, h = this.hands, pick = S.phase === 'pick', ring = !!S.two && S.phase !== 'over';
    this.flat = flat; this.box.className = [flat && 'flat', wide && 'wide', two && !flat && 'pair', !h.length && 'crowd'].filter(Boolean).join(' '); $('hud').classList.toggle('bx-flat', flat && ring); $('hud').classList.toggle('bx-fan', !h.length);
    const [a, b] = this.corners; b.root.hidden = !flat || !ring; a.root.hidden = !ring; if (flat) { a.set(1, [0]); b.set(-1, [1]); } else a.set(h.length === 1 && h[0] ? -1 : 1, h);
    if (S.two) { for (const c of this.corners) c.names(S.two); CROWD.forEach(([k], i) => { if (i < 2) this.jeer[i].label.textContent = `At ${S.two[i].name}`; }); }
    this.jeers.hidden = !ring || h.length > 0 || !this.seats.size || !S.jeer || S.phase === 'after' || this.shared(); $('round').textContent = pick ? 'Silent Fight' : S.f ? S.f.name + (S.f.need > 1 ? `, bout ${S.f.won[0] + S.f.won[1] + (S.phase === 'after' ? 0 : 1)}` : '') : 'Silent Fight'; $('clock').hidden = !pick || !S.until;
    if (!ring) { const p = this.pick, t = pick ? p.offsetHeight || 0 : 0; this.view.layout([wide && pick ? { x: 0, y: 50, w: W * 0.42, h: H - 60, side: 1 } : { x: 0, y: 56, w: W, h: H - 66 - (pick ? t : 0), side: 1 }]); } else this.view.layout((flat ? this.corners : [a]).map((c) => c.room(wide)));
  }
  /** The cards over the picture: choosing, who against whom, and how it ended. */
  cards() {
    const S = this.S; this.choosing(); for (const c of this.corners) { c.card.hidden = true; c.card.replaceChildren(); } if (!S.two || S.phase === 'over') return;
    const list = this.flat ? this.corners : [this.corners[0]];
    if (S.phase === 'intro') for (const c of list) this.versus(c); else if (S.phase === 'after') for (const c of list) this.verdict(c);
  }
  versus(c) {
    const S = this.S, f = S.f, box_ = el('div', 'bx-sheet vs'), side = (p) => { const m = MEN[p.man], d = el('div', 'bx-who'); d.style.setProperty('--c', css(COLORS[p.color % 8].hex)); d.append(this.face(p.man, p.color), el('b', '', p.name), el('span', '', m.nick)); return d; };
    if (S.told.length && !f.won[0] && !f.won[1]) box_.append(el('p', 'bx-told', 'Backstage: ' + S.told.map(([a, b, w]) => `${this.who(w ? b : a).name} beat ${this.who(w ? a : b).name}`).join(', ') + '.'));
    const mid = el('div', 'bx-vs'), l = S.two[c.at(0)], r = S.two[c.at(1)]; mid.append(side(l), el('strong', '', 'v'), side(r)); box_.append(el('h3', '', f.name + (f.need > 1 ? `: first to ${f.need} bouts` : '')), mid); if (f.won[0] || f.won[1]) box_.append(el('p', 'bx-score', `${f.won[c.at(0)]} – ${f.won[c.at(1)]}`)); if (this.note && !this.told) box_.append(el('p', '', this.note));
    if (this.shared() && this.hands.length > 1) {
      if (this.flat) box_.append(el('p', '', `Lay the phone flat between you. ${S.two[c.hands[0]].name}, this is your side.`)); const row = el('div', 'bx-row');
      for (const w of c.hands) { const p = S.two[w], done = !S.wait.includes(p.id), b = button('big', done ? 'Waiting…' : c.hands.length > 1 ? `${p.name}: ready!` : "I'm ready!", () => { sfx.tap(); this.ready(w); }); b.disabled = done; b.onpointerdown = b.onclick; row.append(b); /* at once: the other one's tap redraws this card, and would take the button from under a finger */ } box_.append(row);
    }
    c.card.append(box_); c.card.hidden = false;
  }
  verdict(c) {
    const S = this.S, F = this.R.sure, w = F.over ? F.over.w : 0, W = S.two[w], f = S.f, mine = c.hands.length === 1 ? c.hands[0] : -1, s = el('div', 'bx-sheet end'), next = current(S.T); s.style.setProperty('--c', css(COLORS[W.color % 8].hex));
    s.append(el('h3', '', mine === w ? 'You win!' : `${W.name} wins!`), el('p', '', `${mine >= 0 && mine !== w && F.over.how === 'cards' ? 'You cheated once too often. The penguin says: out' : HOW[F.over ? F.over.how : 'bell'].replace(/^./, (x) => x.toUpperCase())}${f.need > 1 ? `. ${f.won[c.at(0)]} – ${f.won[c.at(1)]}` : ''}.`));
    if (next && (S.players.length > 2 || f.need > 1)) s.append(el('p', 'bx-next', next.a === f.a && next.b === f.b ? 'Ready for the next bout?' : `Next: ${this.who(next.a).name} against ${this.who(next.b).name}`));
    if (S.wait === null && this.local()) s.append(button('big', next ? 'Go on' : 'The result', () => { sfx.tap(); this.send(this.speaker(), { t: 'skip', n: S.id }); })); c.card.append(s); c.card.classList.add('late'); c.card.hidden = false; void c.card.offsetWidth;
  }
  /** Everybody plays on this device, so nobody else is waiting. */
  local() { return this.S.players.every((p) => p.bot || this.seats.has(p.id)); }

  // ---------- choosing a boxer ----------
  chooser() { const S = this.S, l = S.players.filter((p) => this.seats.has(p.id) && !p.bot); return l.find((p) => !S.chosen.includes(p.id)) || null; }
  taken(k) { const S = this.S; return S.players.find((p) => p.man === k && S.chosen.includes(p.id)); }
  face(man, color) { const c = el('canvas', 'bx-face'); c.width = c.height = 144; const from = this.view.portrait && this.view.portrait(man, color), g = from && c.getContext && c.getContext('2d'); if (g) g.drawImage(from, 0, 0); return c; }
  choosing() {
    const S = this.S, on = S.phase === 'pick' && !this.demo, p = on && this.chooser(); this.pick.hidden = !on; if (!on) return;
    if (p) { if (!this.cand || this.cand.id !== p.id || (this.taken(this.cand.k) && this.taken(this.cand.k) !== p)) this.cand = { id: p.id, k: p.man && !this.taken(p.man) ? p.man : ALL.find((k) => !this.taken(k)) }; } else this.cand = null;
    const waiting = S.players.filter((q) => !S.chosen.includes(q.id)).map((q) => q.name), k = p ? this.cand.k : null, m = k && MEN[k], color = p ? p.color : 0;
    const head = el('div', 'bx-head'); if (p) { head.style.setProperty('--c', css(COLORS[color % 8].hex)); head.append(el('h2', '', this.seats.size > 1 ? `${p.name}, choose your boxer` : 'Choose your boxer'), el('b', '', `${m.name}, “${m.nick}”`), el('p', '', m.brag)); } else head.append(el('h2', '', 'Ready to rumble'), el('p', '', waiting.length ? `Waiting for ${waiting.join(', ')}` : ''));
    const grid = el('div', 'bx-grid'); for (const q of ALL) { const t = this.taken(q), b = button(q === k ? 'on' : '', '', () => { if (!this.cand) return; /* time is up, and the choice is on its way */ sfx.tap(); this.cand.k = q; this.touched = true; this.choosing(); this.admire(true); this.arrange(); }); b.disabled = !p || !!t; b.setAttribute('aria-label', MEN[q].name); b.dataset.man = q; b.append(this.face(q, t ? t.color : color)); if (t) { b.style.setProperty('--c', css(COLORS[t.color % 8].hex)); b.append(el('small', '', t.name)); } grid.append(b); }
    const go = button('big', p ? 'This is me!' : 'Waiting…', () => { sfx.tap(); this.chose(); }); go.disabled = !p; this.pick.replaceChildren(head, grid, go);
  }
  chose() { const c = this.cand; if (c && this.S && this.S.phase === 'pick') { this.touched = true; this.send(c.id, { t: 'man', n: this.S.id, k: c.k }); } }
  admire(again) { const p = this.chooser() || this.S.players.find((q) => this.seats.has(q.id)) || this.S.players[0], k = this.cand ? this.cand.k : p.man || 'santa', key = k + p.color; if (!again && this.saw === key) return; this.show = { t: again ? 1 : 0 }; this.view.fight([{ man: k, color: p.color }]); this.saw = key; }

  // ---------- every frame ----------
  frame(dt) {
    const S = this.S, v = this.view; if (!S) return v.frame(dt, { F: null, solo: true, tick: 0 }); if (this.fresh && !--this.fresh) { v.settle(); this.here(); } this.sync();
    if (S.phase === 'pick' || S.phase === 'over' || !this.R) return this.alone(dt); const now = this.clock(), R = this.R, k = Math.max(R.sure.k, Math.floor(now / TICK)), F = R.to(k), next = this.even + dt * 1000, even = (this.even = Math.abs(now - next) < 50 ? next + (now - next) * 0.08 : now); // the pictures go by the steady beat of the screen, not by a clock that is read a bit sooner or later every time
    if (now >= 0 && !S.wait) { if (!this.rung) { this.rung = true; if (now < 1500) { box.bell(); v.popAt('FIGHT!', '#ff5a36', 0, 3.6, 1.5); } for (const c of this.corners) if (S.phase === 'intro') c.card.hidden = true; } } else if (!S.wait) this.countDown(now);
    for (const e of R.news()) { v.news(e); this.felt(e, F); } if (F.over && !v.done) v.over(F.over); else if (!F.over && v.done) v.undo();
    if (now - (this.hi || 0) > 1000 || now < (this.hi || 0)) { this.hi = now; if (this.live() && !this.demo) for (const w of this.hands) this.send(S.two[w].id, { t: 'hi', n: S.id, b: S.n }); }
    // The gloves are up and no finger holds them there: an elf stood in for a moment, or this page was loaded again. Down they go.
    if (performance.now() - this.letGo > 400) for (const w of this.hands) if (F.men[w].hold && !this.guard[w]) this.press(w, 'free');
    if (!this.hurried && F.left < 10 * TPS && !F.over) { this.hurried = true; this.comment('hurry', 0); }
    const live = this.live(), coach = (w) => this.helper.has(S.two[w].id) || this.learnt < 1; for (const c of this.flat ? this.corners : [this.corners[0]]) c.draw(F, live, coach);
    if (!this.jeers.hidden) { const left = Math.ceil((this.cool - performance.now()) / 1000), off = left > 0 || !live; if (this.jeers._off !== off) { this.jeers._off = off; this.jeers.classList.toggle('off', off); } }
    v.frame(dt, { F, tick: even / TICK, enter: now < 0 ? (S.wait ? 0 : clamp((even + 3300) / 2300, 0, 1)) : 1, belt: S.phase === 'after' && !current(S.T), throws: R.q.filter((e) => e[1] < 0) });
  }
  countDown(now) { const n = Math.ceil(-now / 1000); if (n < this.beeps && n <= 3 && n > 0) { this.beeps = n; for (const c of this.corners) c.card.hidden = true; this.view.popAt(String(n), '#ffd23f', 0, 3.6, 1.4, 0.8); box.count(0); if (n === 3) this.comment('start', 0); } }
  /** One boxer to admire: while choosing, and at the very end. */
  alone(dt) {
    const S = this.S, s = this.show || (this.show = { t: 0 }); s.t += dt; let act = s.act || 'idle', t = 0; if (!s.act) { const c = s.t % 5; if (c > 1 && c < 1.65) { act = 'jab'; t = (c - 1) * TPS; } else if (c > 2.6 && c < 4) { act = 'wallop'; t = (c - 2.6) * TPS; } }
    if (S.phase === 'pick' && S.until) { const left = (S.until - performance.now()) / 1000, n = Math.max(0, Math.ceil(left)); if (this.sec !== n) { this.sec = n; $('clock').textContent = String(n); $('clock').classList.toggle('hurry', n <= 5); } if (left < 0.7 && this.cand && this.chooser()) { this.chose(); this.cand = null; } }
    this.view.frame(dt, { F: null, solo: true, act, t, tick: 0, belt: S.phase === 'over' });
  }
  /** What it sounds like, what the commentators make of it, and what it does to your hands. */
  felt(e, F) {
    const mine = (w) => this.hands.includes(w), o = 1 - e.w;
    switch (e.e) {
      case 'wallop': box.wind(); break; case 'jab': box.miss(); break;
      case 'hit': box[e.how === 'weak' ? 'weak' : e.how === 'smash' ? 'smash' : e.a](); if (e.pudding) box.pudding(); if (e.a === 'wallop' && e.how !== 'weak') box.ooh(); if (mine(o)) buzz(e.a === 'wallop' ? 60 : 25); this.comment(e.how === 'weak' ? 'weak' : e.how === 'smash' || e.how === 'counter' || e.how === 'open' ? e.how : e.a, e.w); break;
      case 'blocked': box.blocked(); this.comment('blocked', e.w); break; case 'miss': this.comment('miss', e.w); break;
      case 'trick': box[TRICKS[e.trick] ? e.trick : 'poke'](); box.giggle(); if (mine(o)) buzz([30, 30, 60]); this.comment(e.trick, e.w); break;
      case 'caught': box.caught(); setTimeout(() => box.slap(), 380); if (mine(e.w)) buzz([80, 40, 80]); this.comment('caught', e.w); break;
      case 'pocket': if (mine(e.w)) box.pocket(); break; case 'achoo': box.achoo(); break; case 'snow': box.snow(); this.comment('snow', 1 - e.w); break; case 'fish': box.fish(); this.comment('fish', 0); break; case 'tell': box.tell(); this.comment('tell', 0); break;
      case 'away': this.comment('away', 0); break; case 'down': box.down(); box.roar(); if (mine(e.w)) buzz([120, 50, 120]); this.comment('down', o); break; case 'count': if (e.n < 10) box.count(e.n); break; case 'rise': box.rise(); this.comment('rise', e.w); break; case 'box': box.bell(); break;
      case 'end': this.learnt++; box.end(); if (e.how === 'ko') { box.boom(); box.roar(); } else if (e.how === 'cards') box.aww(); this.said = performance.now() + 1500; /* first it has to sink in */ setTimeout(() => { if (this.active && this.S && this.S.two) this.comment(e.how, e.w); }, 1400); if (!this.demo) setTimeout(() => { if (this.active) box.fanfare(); }, 1900); break;
    }
  }
  /** Ding and Dong. They let each other finish, unless something really happens. */
  comment(what, w) { const now = performance.now(), S = this.S; if (!S.two || this.demo || (!LOUD.has(what) && (now < this.said || Math.random() < 0.35))) return; const l = line(what, S.two[w].name, S.two[1 - w].name); if (!l) return; this.said = now + 2600; for (const c of this.corners) c.talk(l); }

  // ---------- the result ----------
  summary() {
    const S = this.S, rank = S.rank || S.ids.map((id) => [id, 0, '']), first = this.who(rank[0][0]), awards = [], most = (key, least = 1) => { const l = S.players.map((p) => [S.stats[p.id][key], p]).sort((a, b) => b[0] - a[0]); return l[0][0] >= least && (!l[1] || l[0][0] > l[1][0]) ? l[0] : null; }, add = (title, x, text) => x && awards.push([title, x[1], text(x[0])]), n = (k, one, many) => `${k} ${k === 1 ? one : many}`;
    add('Dirtiest fighter 😈', most('dirty'), (k) => n(k, 'dirty trick', 'dirty tricks')); add('Hardest punch', most('best'), (k) => `${k} points of ouch`); add('Naughty list', most('caught'), (k) => `caught ${n(k, 'time', 'times')}`); add('Iron guard', most('blocked', 3), (k) => `${k} jabs blocked`); add('Loudest fan', most('threw'), (k) => n(k, 'thing thrown', 'things thrown')); add('Hard to keep down', most('downs', 2), (k) => `on the floor ${k} times`);
    return { title: S.players.length > 2 ? `${first.name} is the champion!` : `${first.name} wins!`, rows: rank.map(([id, , note], i) => ({ p: this.who(id), note, score: ['🥇', '🥈', '🥉'][i] || String(i + 1) })), awards: awards.slice(0, 4), again: null };
  }
}
