// The gift tower on this device: the one thing you can do is let go, and that happens in the very next picture. The referee hears at which tick it
// was, and everybody works out the same fall from that. Here are also the words, the lives, and what comes next.
import { $, el, clamp, EMOTES, Play } from '../play.js';
import { COLORS, css } from '../models.js';
import { sfx, buzz } from '../audio.js';
import { KINDS, FULL, READY, TPS, wake, step, letGo, done, craneAt, heightOf, topOf } from './sim.js';
import { coming, ranking, mayReturn } from './score.js';
import { stack } from './sounds.js';

const metres = (h) => (Math.round(h * 10) / 10).toFixed(1) + ' m', many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`, hexOf = (p) => css(COLORS[p.color % 8].hex);
const BEST = 'mat-tower'; // the highest tower ever on this device
const best = () => { try { return Math.min(99, +localStorage.getItem(BEST) || 0); } catch { return 0; } }, setBest = (h) => { try { localStorage.setItem(BEST, String(Math.round(h * 100) / 100)); } catch { /* only a convenience */ } };
const ORDER = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'];
const svg = (box, inner, cls) => { const e = el('i', cls); e.innerHTML = `<svg viewBox="${box}">${inner}</svg>`; return e; };
const cane = (full) => svg('0 0 16 24', '<path class="b" d="M11.6 21V8.4a4.3 4.3 0 0 0-8.6 0v2.2"/><path class="s" d="M11.6 21V8.4a4.3 4.3 0 0 0-8.6 0v2.2"/>', 'st-cane' + (full ? '' : ' gone'));
/** What a present looks like from the front, for the list of what comes next. */
const icon = (k) => {
  const K = KINDS[k], u = 13, X = (x) => (x * u).toFixed(1), Y = (y) => (-y * u).toFixed(1), w = K.w, h = K.h, band = (x, b) => `<rect class="r" x="${X(x - b / 2)}" y="${Y(h)}" width="${X(b)}" height="${X(h)}"/>`, bow = (x) => `<path class="k" d="M${X(x)} ${Y(h)}c-9-9-11 1 0 0c11 1 9-9 0 0"/>`; let s = '';
  if (K.name === 'bauble') s = `<circle class="p" cx="0" cy="${Y(h / 2)}" r="${X(0.84)}"/><path class="r" d="M${X(-0.84)} ${Y(h / 2 + 0.17)}h${X(1.68)}v4.4h${X(-1.68)}z"/><rect class="k f" x="-2.6" y="${Y(h + 0.16)}" width="5.2" height="4"/>`;
  else if (K.name === 'pudding') s = `<path fill="#5d3119" d="M${X(-0.7)} 0H${X(0.7)}L${X(1)} ${Y(0.4)}V${Y(0.7)}L${X(0.5)} ${Y(1.2)}H${X(-0.5)}L${X(-1)} ${Y(0.7)}V${Y(0.4)}z"/><path fill="#fffaf0" d="M${X(-0.5)} ${Y(1.22)}H${X(0.5)}L${X(0.93)} ${Y(0.76)}q-3 4-5 0t-5 0t-5 0t-5 0z"/><circle cx="0" cy="${Y(1.32)}" r="2.6" fill="#e0242b"/><rect class="p" x="${X(-0.75)}" y="-2.4" width="${X(1.5)}" height="2.4"/>`;
  else if (K.name === 'house') s = `<path fill="#bd743a" d="M${X(-1)} 0H${X(1)}V${Y(0.55)}L${X(0.5)} ${Y(1.2)}H${X(-0.5)}L${X(-1)} ${Y(0.55)}z"/><path fill="none" stroke="#fffaf0" stroke-width="3" stroke-linejoin="round" d="M${X(-1.05)} ${Y(0.52)}L${X(-0.5)} ${Y(1.22)}H${X(0.5)}L${X(1.05)} ${Y(0.52)}"/><rect class="p" x="-2.6" y="-7" width="5.2" height="7"/>`;
  else s = `<rect class="p" x="${X(-w / 2)}" y="${Y(h)}" width="${X(w)}" height="${X(h)}" rx="${K.name === 'drum' ? 3 : 1.5}"/>` + (K.name === 'wide' ? band(-0.65, 0.24) + band(0.65, 0.24) : K.name === 'long' ? band(-1.32, 0.26) + band(-0.72, 0.2) + band(0.72, 0.2) + band(1.32, 0.26) : K.name === 'drum' ? `<path class="t" d="M${X(-0.9)} ${Y(0.72)}l4-8 4 8 4-8 4 8 4-8 4 8"/>` : band(0, 0.24)) + bow(K.name === 'wide' ? -0.65 : 0);
  return svg('-22 -31 44 33', s, 'st-gift');
};

export class Stack extends Play {
  constructor(view, send, on) {
    super(view, send, on); Object.assign(this, { S: null, L: null, t0: 0, late: [0, 0], after: null, sent: null, ending: 0, whole: false, learnt: false, said: '', heardN: 0, crackAt: 0, record: 0, broke: false, turnOf: null, hintAt: 0 });
    const box = (this.box = el('div', '')); box.id = 'stack'; box.hidden = true; this.next = el('div', 'st-next'); this.tall = el('div', 'st-tall'); this.high = el('b', '', '0.0 m'); this.bestAt = el('small', ''); this.tall.append(this.high, this.bestAt);
    this.hint = el('div', 'st-hint'); this.hint.append(el('i', ''), el('b', '')); this.hint.hidden = true; this.blow = el('div', 'st-blow'); this.blow.hidden = true; this.puffers = [-1, 1].map((dir) => { const b = el('button', 'st-puff'); b.type = 'button'; b.setAttribute('aria-label', dir < 0 ? 'Blow to the left' : 'Blow to the right'); b.append(svg('0 0 24 24', dir > 0 ? '<path d="M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7"/>' : '<path d="M21 9H10a3 3 0 1 1 3-3M21 13H6a3 3 0 1 0 3 3M21 17h-7"/>', '')); b.onclick = () => this.puff(dir); return b; }); this.blowText = el('span', ''); this.blow.append(this.puffers[0], this.blowText, this.puffers[1]);
    box.append(this.next, this.tall, this.hint, this.blow); $('hud').append(box); this.listen();
  }
  enter() { super.enter(); this.box.hidden = false; $('wind').hidden = true; }
  leave() { super.leave(); this.S = this.L = null; this.after = null; this.box.hidden = this.hint.hidden = this.blow.hidden = true; $('chips').replaceChildren(); $('chips').classList.remove('st-tight'); $('status').hidden = $('clock').hidden = true; }
  speaker() { return [...this.seats].find((id) => this.S && this.S.players.some((p) => p.id === id)) || null; }
  /** Those on this device who take part. */
  mine() { return this.S ? this.S.players.filter((p) => this.seats.has(p.id)) : []; }
  now() { return ((performance.now() - this.t0) * TPS) / 1000; }
  up() { return this.S.players[this.S.turn]; }

  // ---------- messages ----------
  handle(m) {
    switch (m.t) {
      case 'start': case 'snap': case 'turn': case 'end': this.take(m); break;
      case 'drop': this.heard(m); break;
      case 'wind': this.windy(m); break;
      case 'emote': this.view.say(m.id, EMOTES[m.k] || EMOTES[0]); if (!this.demo) sfx.bloop(); break;
    }
  }
  /** The whole state of the match. Everything on the screen follows from this. */
  take(m) {
    const M = JSON.parse(JSON.stringify(m.M)), was = this.S, same = was && was.id === M.id && m.t !== 'start'; // a copy: on the host's own phone this is the referee's notebook
    if (!same || Math.abs(this.now() - m.tick) > 20) this.t0 = performance.now() - (m.tick * 1000) / TPS;
    this.S = M; this.view.setMatch(M);
    if (!same) { this.record = this.demo ? 0 : best(); this.broke = false; this.sent = null; this.ending = 0; this.whole = false; this.turnOf = null; this.view.turned = 0; }
    if (m.t === 'end') { this.ending = 0.5; this.sent = null; this.chips(); this.status(); return; } // the last fall has been seen already
    const s = this.sent, still = same && was.n === M.n && was.phase === M.phase, keep = still && this.L && !!was.drop === !!M.drop && this.L.winds.length === M.winds.length && Math.abs(this.L.tick - this.now()) < 60;
    if (s && still && !M.drop) { // our drop never arrived, or did not fit. Once more; and if that does not help, the referee is right
      if (s.again < 2) { s.again++; this.send(s.id, s.m); if (keep) return this.chips(); } else this.sent = null;
    } else this.sent = null;
    if (!keep) this.build(!still);
    this.chips(); this.preview(); if (!still) this.begin(m, same ? was : null); this.status();
    if (M.phase === 'over') { this.ending = 0.05; this.closed = true; }
  }
  /** Sets the tower up as the referee has it, and catches up with the clock. fresh: something new, so nothing has to be smoothed over. */
  build(fresh) {
    const M = this.S, before = fresh ? null : this.spot(); this.L = wake(M.T, M.q, M.winds.slice()); this.after = null; if (fresh) this.view.stand(M.T.b.length);
    this.run(Math.ceil(this.now()), true); const now = before && this.spot(); if (now) { this.late = [clamp(before[0] - now[0], -3, 3), clamp(before[1] - now[1], -3, 3)]; }
  }
  /** Where the present is that hangs or falls. */
  spot() { const L = this.L; if (!L) return null; const d = L.drop || (L.newest && !L.fell && !done(L) ? L.newest : null); return L.phase === 'idle' ? [craneAt(L.q, L.tick), L.q.y] : d ? [d.x, d.y] : null; }
  /** A new turn. */
  begin(m, was) {
    const M = this.S, p = this.up(), mine = this.seats.has(p.id), some = this.mine(); this.late = [0, 0]; this.crackAt = 0; if (was) this.settled(was, M);
    if (M.phase !== 'play') return; const first = m.t === 'start' || !was;
    if (!this.demo && first && m.tick < 160) { sfx.turn(); this.banner('Gift Tower', `Drop your presents on the tray.\nDon't topple the tower!${this.note ? '\n' + this.note : ''}`); }
    else if (mine && !this.demo) { if (some.length > 1) this.banner(`${p.name}'s turn`, ''); sfx.turn(); buzz(25); }
    if (!this.demo) stack.arrive();
  }
  /** What the last turn changed: lives, records, and who is back. */
  settled(was, M) {
    const a = was.players[was.turn], b = M.players.find((p) => p.id === a.id); if (!b || was.n + 1 !== M.n) return;
    if (M.back && M.back.n === was.n) { const r = M.players.find((p) => p.id === M.back.id); if (!this.demo) stack.back(); this.view.cheer(false); if (this.seats.has(r.id)) this.banner('You are back!', this.mine().length > 1 ? r.name : 'With one candy cane'); else this.toast(`${r.name} is back in the game!`, r.color); }
    if (M.record.high > this.record && M.record.high >= 4 && !this.demo) { const old = this.record; this.record = M.record.high; if (this.seats.size) setBest(this.record); if (old && !this.broke) { this.broke = true; this.toast(`A new record: ${metres(this.record)}!`, 5); stack.cheer(); } }
  }
  /** Somebody let go, as the referee worked it out. Our own we know already. */
  heard({ n, w, drop }) {
    const M = this.S, L = this.L; if (!M || n !== M.n || !L) return; M.drop = drop; if (M.winds.length > w) M.winds.length = w; this.sent = null;
    if (drop.tick > this.now() + 90) this.t0 = performance.now() - (drop.tick * 1000) / TPS; // this phone has slept: its clock runs behind
    if (L.phase !== 'idle' && L.begun === drop.tick && L.winds.length === w) return;
    if (L.phase === 'idle' && L.tick <= drop.tick && L.winds.length === w) return; // still to come
    const seen = L.phase !== 'idle'; this.build(false); if (!seen && !this.demo) stack.release(); this.status();
  }
  windy({ n, wind }) { const M = this.S; if (!M || n !== M.n) return; M.winds.push(wind); const p = M.players.findIndex((q) => q.id === wind.id); if (p >= 0) { M.players[p].puffed = M.tower; this.view.inhale(p, wind.dir); if (!this.demo) stack.breath(); if (!this.seats.has(wind.id)) this.toast(`${M.players[p].name} takes a deep breath…`, M.players[p].color); } if (this.L.phase === 'idle') { if (wind.tick > this.L.tick) this.L.winds.push(wind); else this.build(false); } this.status(); }

  // ---------- every picture ----------
  frame(dt) {
    const M = this.S; if (!M || !this.L) return this.view.frame(dt, {});
    const tick = this.now(); this.run(Math.ceil(tick)); const L = this.L, key = `${M.id}:${M.n}`; if (L.phase === 'idle' && this.shown !== key) { this.shown = key; this.since = performance.now(); } const a = done(L) ? 1 : clamp(1 - (L.tick - tick), 0, 1), k = Math.exp(-9 * dt); this.late[0] *= k; this.late[1] *= k;
    if (done(L) && (L.fell || L.bodies.length >= FULL)) { const t = (tick - L.tick) / TPS; if (!this.after) this.over(L); this.after.t = Math.max(0.001, t); } else this.after = null;
    if (this.ending) { this.ending -= dt; if (this.ending <= 0) { this.ending = 0; this.finishUp(); } }
    const p = this.up(), mine = this.seats.has(p.id), guide = !this.demo && mine && this.helper.has(p.id) && M.phase === 'play'; if (!this.held) this.view.turned *= Math.exp(-(mine ? 5 : 1.2) * dt); this.crack(L);
    this.view.frame(dt, { L, a, M, tick, late: this.late, guide, after: this.after, whole: this.whole }); this.say(L, tick); this.point(L, tick, dt);
  }
  /** Works out the tower up to this tick. quiet: catching up, nobody needs to hear that. */
  run(tick, quiet) {
    const L = this.L, M = this.S, d = M.drop; for (let k = 0; L.tick < tick && !done(L) && k < 200000; k++) {
      if (d && L.phase === 'idle' && L.tick === d.tick) { letGo(L); if (!quiet && !this.demo) stack.release(); }
      const was = L.phase; step(L); if (was === 'idle' && L.phase === 'fall' && !d && !quiet && !this.demo) { stack.release(); this.status(); }
      if (L.ev.length) { if (!quiet) for (const e of L.ev) this.happened(L, e); L.ev = []; }
    }
  }
  happened(L, e) {
    const M = this.S, v = this.view, p = M.players[L.q.who], mine = this.seats.has(p.id), loud = !this.demo;
    if (e.e === 'land') {
      v.landed(L, e, mine); if (loud) stack.land(e.b.k, e.v); if (mine) buzz(e.perfect ? [15, 30, 30] : 15);
      if (e.perfect) { const row = p.row + 1; v.praise(L, e, row > 1 ? `Perfect ×${row}!` : 'Perfect!'); v.cheer(false); if (loud) { stack.perfect(row); if (row > 2) stack.cheer(); } } this.count(L);
    } else if (e.e === 'off') { if (L.bodies.filter((b) => b.off).length === 1) { v.gasp(); if (loud) { stack.gasp(); stack.off(); } if (mine) buzz([60, 40, 120]); this.chips(); this.status(); } } else if (e.e === 'thud') { v.thud(e); if (loud) stack.thud(e.v); } else if (e.e === 'gust') { v.gust(L, e.dir, M.players.findIndex((q) => q.id === (M.winds.find((g) => g.dir === e.dir && g.tick === L.tick) || {}).id)); if (loud) stack.gust(); }
  }
  /** Somebody toppled it, or finished it. */
  over(L) {
    const M = this.S, p = M.players[L.q.who], mine = this.seats.has(p.id), alone = M.players.length < 2; this.after = { fell: !!L.fell, full: !L.fell, t: 0 }; const loud = !this.demo;
    if (L.fell) {
      const left = p.canes - 1, tail = left > 0 ? many(left, 'candy cane') + ' left' : alone ? '' : 'Out of candy canes!'; if (loud) { setTimeout(() => this.S === M && stack.slide(), 500); setTimeout(() => this.S === M && stack.whee(), 1000); if (mine) stack.lost(); }
      if (mine) this.banner(left > 0 || alone ? 'Timber!' : this.mine().length > 1 ? `${p.name} is out!` : 'You are out!', this.mine().length > 1 && left > 0 ? `${p.name}: ${tail}` : left > 0 || !M.puffs || M.players.length < 3 ? tail : 'But you can still blow'); else this.toast(left > 0 ? `${p.name} toppled the tower` : `${p.name} toppled the tower and is out!`, p.color);
    } else { this.banner('Finished!', `${p.name} puts the last present on top`); this.view.cheer(true); if (loud) stack.finish(); }
    this.view.onThud = loud ? (v) => stack.thud(v) : null; this.chips(L); this.status();
  }
  /** Wood creaks when the tray leans. */
  crack(L) { if (this.demo || this.after) return; const v = clamp((Math.abs(L.om) - 0.05) * 5 + (Math.abs(L.th) - 0.06) * 3, 0, 1), now = performance.now(); if (v > 0.08 && now > this.crackAt) { this.crackAt = now + 900 - v * 480; stack.creak(v); } }

  // ---------- what the screen says ----------
  count(L) { const h = L ? topOf(L) : heightOf(this.S.T); this.high.textContent = metres(h); this.bestAt.textContent = this.record > 0 ? `Record ${metres(Math.max(this.record, L && !L.fell ? h : 0))}` : ''; this.bestAt.hidden = !this.record; }
  chips() {
    const M = this.S; if (!M) return; $('round').textContent = `Tower ${M.tower + 1}`; const box = $('chips'), fallen = this.L && this.L.fell && M.phase === 'play' ? this.L.q.who : -1; box.classList.toggle('st-tight', M.players.length > 4);
    box.replaceChildren(...M.players.map((p, i) => {
      const n = p.canes - (i === fallen && this.S.n === M.n ? 1 : 0), c = el('div', 'chip' + (this.seats.has(p.id) && this.mine().length < 2 ? ' me' : '') + (i === M.turn && M.phase === 'play' ? ' turn' : '') + (n <= 0 ? ' dead' : '')); c.style.setProperty('--c', hexOf(p)); c.style.setProperty('--hp', '100%'); c.style.setProperty('--sh', '0%');
      const lives = el('span', 'st-lives'); const each = M.players.length < 5; for (let k = 0; k < (each ? Math.max(M.canes, p.canes) : 1); k++) lives.append(cane(k < n)); if (!each && n > 1) lives.append(String(n)); lives.setAttribute('aria-label', many(Math.max(0, n), 'candy cane')); c.append(el('b', '', p.name), lives); return c;
    }));
    this.count(this.L); const sign = this.tall.getBoundingClientRect(); this.view.shy = [sign.top, sign.bottom]; this.view.setRecords([[M.record.high, 5], [this.record > M.record.high ? this.record : 0, 0]]);
  }
  /** The presents that come after this one, in the colours of whoever gets to drop them. */
  preview() { const M = this.S, list = M.phase === 'play' ? coming(M, 3) : []; this.next.hidden = !list.length; this.next.replaceChildren(el('small', '', 'Next'), ...list.map((c) => { const e = el('div', ''), p = M.players[c.who]; e.style.setProperty('--c', hexOf(p)); e.append(icon(c.kind)); if (this.seats.has(p.id)) e.className = 'mine'; return e; })); }
  status() {
    const e = $('status'), M = this.S; if (!M) return; const p = this.up(), L = this.L, mine = this.seats.has(p.id), some = this.mine(); let text = '';
    if (M.phase === 'play' && !this.demo && !this.after && L) { if (L.phase === 'idle') text = mine ? (some.length > 1 ? `${p.name}: tap to drop!` : this.learnt ? 'Your turn!' : 'Tap to drop!') : `${p.name}'s turn`; else if (L.fell) text = ''; }
    if (!some.length && this.seats.size && M.phase === 'play') text = 'You join in at the next turn';
    if (text !== this.said) { this.said = text; e.textContent = text; } e.hidden = !text; e.classList.toggle('st-mine', mine && L && L.phase === 'idle'); e.style.setProperty('--c', hexOf(p)); this.blowing();
  }
  /** The buttons for whoever is out. On a shared phone they belong to the one who has been out the longest and has not blown yet. */
  blowing() {
    const M = this.S, L = this.L, out = this.mine().filter((p) => p.out).sort((a, b) => a.out - b.out), p = out.find((q) => q.puffed !== M.tower) || out[0], on = !!p && M.puffs && M.phase === 'play' && !this.demo; this.blow.hidden = !on; this.box.classList.toggle('st-out', on); $('status').classList.toggle('st-up', on); if (!on) return;
    const ready = p.puffed !== M.tower && M.T.b.length >= 2 && L && L.phase === 'idle' && M.winds.length < 2; this.blower = ready ? p : null; for (const b of this.puffers) b.disabled = !ready; this.blow.style.setProperty('--c', hexOf(p));
    const name = this.mine().length > 1 ? p.name + ': ' : ''; this.blowText.textContent = p.puffed === M.tower ? name + 'Out of breath until the next tower' : M.T.b.length < 2 ? name + 'Wait until the tower is higher' : name + (mayReturn(M, p) ? 'Blow! If it falls now, you are back in' : 'Blow at the tower!');
  }
  puff(dir) { const p = this.blower; if (!p || !this.S) return; this.touched = true; buzz(20); this.blower = null; for (const b of this.puffers) b.disabled = true; this.send(p.id, { t: 'wind', n: this.S.n, dir }); }
  /** The clock, and everything else that changes by itself. */
  say(L, tick) {
    const c = $('clock'), on = L.phase === 'idle' && L.q.until > 0 && this.S.phase === 'play' && !this.demo && tick > L.q.from - 5; c.hidden = !on; if (on) { const s = clamp(Math.ceil((L.q.until - tick) / TPS), 0, this.S.secs); if (s !== this.sec) { this.sec = s; c.textContent = s; c.classList.toggle('hurry', s <= 3); if (s <= 3 && s > 0 && this.seats.has(this.up().id)) sfx.tick(); } } else this.sec = -1;
    if (L.phase !== this.phaseWas || this.after !== this.afterWas) { this.phaseWas = L.phase; this.afterWas = this.after; this.status(); }
  }
  /** A finger that taps just when the present is over the middle: until somebody here has done it. */
  point(L, tick) {
    const M = this.S, on = !this.learnt && !this.demo && this.can() && !this.held; this.hint.hidden = !on; if (!on) return; const b = L.bodies.at(-1), mid = b ? b.x : 0, x = craneAt(L.q, tick + 9) - mid, was = craneAt(L.q, tick + 8) - mid;
    if (x * was <= 0 && performance.now() > this.hintAt) { this.hintAt = performance.now() + 500; this.hint.classList.remove('go'); void this.hint.offsetWidth; this.hint.classList.add('go'); }
  }

  // ---------- the end ----------
  finishUp() {
    const M = this.S; if (M.phase !== 'over') return; if (this.closed) { this.closed = false; return this.on.over(); } // came back after it was all over
    const top = ranking(M)[0], alone = M.players.length < 2; this.banner(alone ? metres(M.record.high) : `${top.name} wins!`, alone ? 'was your highest tower' : many(top.canes, 'candy cane') + ' left'); if (!this.demo) sfx.win(); this.view.cheer(true); setTimeout(() => { if (this.S === M) this.on.over(); }, 1700);
  }
  summary() {
    const M = this.S, rows = ranking(M), alone = rows.length < 2, awards = [], most = (key, least = 1) => { const l = M.players.slice().sort((a, b) => b[key] - a[key]); return l[0][key] >= least && (!l[1] || l[0][key] > l[1][key]) ? l[0] : null; };
    const n = most('perfect'), h = most('high', 2), f = most('felled', 2), r = most('best', 3), w = most('puffs', 2); if (n) awards.push(['Neatest hands', n, many(n.perfect, 'star')]); if (r) awards.push(['On a roll', r, `${r.best} perfect in a row`]); if (h) awards.push(['Highest present', h, metres(h.high)]); if (f && !alone) awards.push(['Butterfingers', f, many(f.felled, 'tower') + ' toppled']); if (w) awards.push(['Big lungs', w, many(w.puffs, 'puff')]);
    const place = (p, k) => (p.out ? (p.back ? 'came back once' : `${ORDER[rows.length - 1 - k] || 'last'} out`) : many(p.canes, 'candy cane') + ' left');
    return { title: alone ? `${metres(M.record.high)} high!` : `${rows[0].name} wins!`, rows: rows.map((p, k) => ({ p, note: alone ? many(p.drops, 'present') : place(p, k), score: `${p.perfect} ⭐` })), awards: awards.slice(0, 4), again: null };
  }

  // ---------- letting go ----------
  /** May somebody on this device let go now? */
  can() { const L = this.L, M = this.S; return !!(M && L && M.phase === 'play' && !M.drop && !this.sent && L.phase === 'idle' && this.seats.has(this.up().id) && !this.demo && L.tick >= L.q.from + (this.mine().length > 1 ? 14 : READY) && !(L.q.until && L.tick >= L.q.until)); }
  /** One phone for several people: whoever keeps on tapping must not let go of the present of the next one. The first tap of a turn has to be a new one, and from after the next one could be seen: a phone that stood still for a moment hands over all taps at once. */
  hasty(e) { const t = performance.now(), soon = Math.abs(e.timeStamp - (this.tapped ?? -1e9)) < 450, M = this.S; this.tapped = e.timeStamp; /* when the finger came down, not when this phone got round to it */ return this.mine().length > 1 && !!this.L && this.L.phase === 'idle' && (soon || (this.seats.has(this.up().id) && (this.shown !== `${M.id}:${M.n}` || t - this.since < 230))); }
  drop() {
    if (!this.can()) return false; const L = this.L, M = this.S, id = this.up().id; letGo(L); stack.release(); buzz(12); this.learnt = this.touched = true; this.hint.hidden = true;
    const m = { t: 'drop', n: M.n, tick: L.tick, w: L.winds.length }; this.sent = { id, m, again: 0 }; this.send(id, m); this.status(); return true;
  }
  listen() {
    const cv = $('view'), live = () => this.active && !this.demo && this.S;
    // A finger anywhere lets go, at once. Only when there is nothing to let go of, it turns the view a little.
    cv.addEventListener('pointerdown', (e) => { if (!live()) return; $('emotes').hidden = true; if (this.hasty(e)) return; if (this.drop()) return; this.held = { id: e.pointerId, x: e.clientX }; try { cv.setPointerCapture(e.pointerId); } catch { /* it has already gone */ } });
    cv.addEventListener('pointermove', (e) => { const h = this.held; if (!h || h.id !== e.pointerId || !live()) return; this.view.turned = clamp(this.view.turned - (e.clientX - h.x) * 0.006, -0.75, 0.75); h.x = e.clientX; });
    const up = (e) => { if (this.held && this.held.id === e.pointerId) this.held = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', (e) => { if (live()) e.preventDefault(); });
    window.addEventListener('keydown', (e) => { if (!live() || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test((e.target && e.target.tagName) || '')) return; if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowDown') { e.preventDefault(); if (!e.repeat && !this.hasty(e)) this.drop(); } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { e.preventDefault(); if (!e.repeat) this.puff(e.code === 'ArrowLeft' ? -1 : 1); } });
    window.addEventListener('blur', () => { this.held = null; });
  }
}
