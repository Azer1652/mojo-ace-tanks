// One person's part of the screen: the finger that comes up, aims and throws, the two buttons to run, the score, and the snow on your nose.
// A phone that lies between two people has two of these, one upside down.
import { el, clamp } from '../play.js';
import { COLORS, css } from '../models.js';
import { DUCK, UP, SNOW, KINDS, PLACES, ROWS, cover } from './sim.js';

const show = (e, on) => { if (e.hidden === on) e.hidden = !on; };
const REACH = [0.72, 1.35, 1.2]; // how far you can turn: two teams, a whole circle, or a fort with everybody around it
const reach = (g) => REACH[g.storm ? 2 : g.S.sides ? 0 : 1];
/** The score as seat i sees it: [left, right], each { icon, name, n, mine, wins }. */
export function scoreOf(S, men, i, gold) {
  const need = S.sides && S.of > 1 && !S.heats ? Math.ceil(S.of / 2) : 0, sum = (t) => men.reduce((n, m, j) => n + (S.players[j] && S.players[j].t === t ? m.now || 0 : 0), 0);
  if (S.sides) { const t = i >= 0 ? S.players[i].t : 0; return { gold, need, l: [0, 1].map((q) => ({ icon: q ? '🧝' : '🎅', cls: 't' + q, n: sum(q), mine: i >= 0 && q === t, wins: S.wins[q] })) }; }
  const list = men.map((m, j) => ({ j, n: m.now || 0, out: m.out })).filter((q) => !q.out).sort((a, b) => b.n - a.n), me = list.find((q) => q.j === i), top = list.find((q) => q.j !== i), side = (q, icon, mine) => ({ icon, color: css(COLORS[S.players[q.j].color % 8].hex), n: q.n, mine, wins: 0 });
  return { gold, need: 0, l: me && top ? [side(me, '⛄', true), side(top, '👑', false)] : [] }; // the best of the others is the one to beat
}
const ARROW = '<svg viewBox="0 0 48 48"><path d="M30 8 12 24l18 16"/></svg>';

export class Seat {
  constructor(game) {
    Object.assign(this, { game, i: -1, rect: { x: 0, y: 0, w: 1, h: 1 }, held: false, tapped: false, finger: null, key: '', quiet: 0 }); const r = (this.root = el('div', 'sn-seat')), box = (n, tag = 'div') => { const e = el(tag, 'sn-' + n); r.append(e); return e; }; r.hidden = true;
    this.pad = box('pad'); this.lens = box('lens'); this.big = box('count'); this.big.hidden = true; this.scoreEl = box('score'); this.tip = box('tip'); this.tip.setAttribute('role', 'status'); this.shoutEl = box('shout'); this.load = box('load'); this.hint = box('hint'); this.hint.append(el('i', ''), el('b', '')); this.askEl = box('ask'); this.tip.hidden = this.shoutEl.hidden = this.load.hidden = this.hint.hidden = this.askEl.hidden = true;
    this.runs = [-1, 1].map((d) => { const b = box('run ' + (d < 0 ? 'left' : 'right'), 'button'); b.type = 'button'; b.setAttribute('aria-label', d < 0 ? 'Run to the left' : 'Run to the right'); b.innerHTML = ARROW; b.onpointerdown = (e) => { e.preventDefault(); this.game.touched = true; b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 130); this.game.run(this.i, d); }; b.onclick = (e) => { if (e.detail === 0) this.game.run(this.i, d); }; /* a keyboard, or somebody who cannot see the screen */ return b; });
    this.scoreEl.innerHTML = ''; this.sideEls = [0, 1].map(() => { const e = el('span', 'sn-s'), q = { root: e, icon: el('i', ''), n: el('b', ''), wins: el('u', '') }; e.append(q.icon, q.n, q.wins); return q; }); this.clock = el('strong', ''); this.scoreEl.append(this.sideEls[0].root, this.clock, this.sideEls[1].root);
    this.listen();
  }
  /** Player i sits here, in this part of the screen. */
  sit(i, rect, two) {
    if (this.i !== i) this.drop(); this.i = i; this.rect = rect; const r = this.root, on = i >= 0 || !!(this.game.pair[0] === this && this.game.S); r.hidden = !on; if (!on) return; Object.assign(r.style, { left: rect.x + 'px', top: rect.y + 'px', width: rect.w + 'px', height: rect.h + 'px', transform: rect.turn ? 'rotate(180deg)' : '' });
    r.classList.toggle('two', !!two); r.classList.toggle('turn', !!rect.turn); r.classList.toggle('low', rect.h < 330); r.classList.toggle('watch', i < 0); this.edges();
  }
  drop() { this.held = this.tapped = false; this.finger = null; this.key = ''; this.lens.replaceChildren(); this.shoutEl.hidden = this.load.hidden = this.hint.hidden = this.askEl.hidden = this.tip.hidden = this.big.hidden = true; this.kind = null; this.tipT = ''; }
  /** The referee has told everything afresh. A finger that is down comes up again. */
  again() { const m = this.man(); this.kind = null; this.badge(m && m.load); this.edges(); }
  man() { return this.game.men[this.i]; }

  // ---------- the finger ----------
  press(at) {
    const g = this.game, m = this.man(); if (!m || !g.live(g.k)) { this.held = !!at; return; } g.touched = true; if (m.act === SNOW) { this.held = true; g.shake(this.i); return; } this.held = true; this.tapped = true; m.want = false;
    if (m.act === DUCK) g.act(this.i, g.k, true); // at once, not in the next tick
  }
  release() {
    const g = this.game, m = this.man(); if (!this.held) return; this.held = false; if (!m) return; if (m.act === UP) { m.want = true; g.act(this.i, g.k, g.live(g.k)); }
  }
  /** The phone took the finger away: duck, without a throw. */
  lost() { const g = this.game, m = this.man(); this.finger = null; this.held = this.tapped = false; if (m && m.act === UP) { m.want = false; g.be(this.i, DUCK, g.k); } }
  /** The finger has moved so many pixels: the aim moves along, as evenly as the finger. */
  slide(dx, dy) {
    const g = this.game, m = this.man(); if (!m || m.act === SNOW) return; const s = this.rect.turn ? -1 : 1, one = clamp(Math.min(this.rect.w, this.rect.h * 1.25), 280, 560), most = reach(g); if (m.pal !== undefined) return;
    m.yaw = clamp(m.yaw - (dx * s * (g.S.sides || g.storm ? 1.2 : 1.7)) / one, -most, most); m.pitch = clamp(m.pitch - (dy * s * 0.95) / one, -0.12, 0.98); g.learnt.slide += Math.abs(dx) + Math.abs(dy);
  }
  listen() {
    const p = this.pad, g = this.game, live = () => g.active && !g.demo && g.S && this.i >= 0;
    p.addEventListener('pointerdown', (e) => { if (!live()) return; const pick = typeof document !== 'undefined' && document.getElementById('emotes'); if (pick) pick.hidden = true; if (this.finger) return this.man() && this.man().act === SNOW ? this.press({}) : undefined; this.finger = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { p.setPointerCapture(e.pointerId); } catch { /* it has already gone */ } this.press(this.finger); });
    p.addEventListener('pointermove', (e) => { const f = this.finger; if (!f || f.id !== e.pointerId || !live()) return; this.slide(e.clientX - f.x, e.clientY - f.y); f.x = e.clientX; f.y = e.clientY; });
    p.addEventListener('pointerup', (e) => { if (!this.finger || this.finger.id !== e.pointerId) return; this.finger = null; this.release({}); }); p.addEventListener('pointercancel', (e) => { if (this.finger && this.finger.id === e.pointerId) this.lost(); }); p.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // ---------- every picture ----------
  frame(now, t) {
    const g = this.game, m = this.man(), S = g.S; if (!m) return; const live = g.live(); // keys aim, too
    if (this === g.pair[0] && g.down.has('Space')) { const d = g.down, x = (d.has('ArrowRight') ? 1 : 0) - (d.has('ArrowLeft') ? 1 : 0), y = (d.has('ArrowUp') ? 1 : 0) - (d.has('ArrowDown') ? 1 : 0), dt = Math.min(0.05, (t - (this.keyAt || t)) / 1000); if (x || y) { m.yaw = clamp(m.yaw - x * dt * 0.55, -reach(g), reach(g)); m.pitch = clamp(m.pitch + y * dt * 0.35, -0.12, 0.98); g.learnt.slide += 200 * dt; } } this.keyAt = t;
    const key = `${t < this.quiet ? 1 : 0}${m.act === SNOW ? 1 : 0}${live ? 1 : 0}${m.p}${m.act === UP ? 1 : 0}${g.learnt.hold > 1 ? 2 : g.learnt.hold}${g.learnt.slide > 60 ? 1 : 0}${m.wall[cover(m.p)] < ROWS - 1 && !g.learnt.run ? 1 : 0}${m.load || ''}${S.phase}${g.storm && g.storm.flees(this.i) ? 'r' : ''}`; if (key !== this.key) { this.key = key; this.edges(); }
  }
  /** What the buttons and the words have to say. Only when something changed. */
  edges() {
    const g = this.game, m = this.man(), S = g.S; if (!S || !m) { show(this.hint, false); for (const b of this.runs) show(b, false); this.tell(''); return; } const live = g.live(), snowed = m.act === SNOW, play = S.phase === 'play' || S.phase === 'grid', learn = !g.demo && live && performance.now() >= this.quiet && /* one thing at a time: first "Go!" */ g.learnt.hold < 1 && !snowed;
    const flee = !!g.storm && g.storm.flees(this.i); this.runs.forEach((b, k) => { show(b, play && !g.demo); b.classList.toggle('flee', flee && !(k ? m.p >= PLACES - 1 : m.p <= 0)); b.classList.toggle('off', k ? m.p >= PLACES - 1 : m.p <= 0); b.classList.toggle('call', live && !snowed && m.wall[cover(m.p)] < ROWS - 1 && !g.learnt.run && !(k ? m.p >= PLACES - 1 : m.p <= 0)); });
    this.root.classList.toggle('snowed', snowed && play); show(this.hint, learn && m.act === DUCK); if (snowed && play) this.tell('Tap, tap, tap!'); else if (learn) this.tell(m.act === UP ? (g.learnt.slide > 60 ? 'Let go to throw!' : 'Slide to aim') : 'Hold to come up'); else if (live && g.learnt.hold < 2 && m.act === UP) this.tell('Let go to throw!'); else this.tell(''); this.badge(m.load);
  }
  /** 3, 2, 1, go! Everybody reads it the right way up. */
  count(text, cls = '') { const b = this.big; b.hidden = !text; if (!text) return; b.textContent = text; b.className = 'sn-count'; void b.offsetWidth; b.className = 'sn-count on ' + cls; this.quiet = performance.now() + 700; }
  tell(text) { if (text === this.tipT) return; this.tipT = text; this.tip.textContent = text; show(this.tip, !!text); }
  /** A special ball in your hands. */
  badge(kind) { if (kind === this.kind) return; this.kind = kind; show(this.load, !!kind); if (!kind) return; const K = KINDS[kind]; this.load.replaceChildren(el('i', '', K.icon), el('b', '', K.name), el('small', '', K.does)); }
  loaded(kind) { this.kind = null; this.badge(kind); }
  after() { this.badge(null); }
  /** Something short that everybody at this side has to see at once. */
  shout(text, cls = '') { const e = this.shoutEl; e.textContent = text; e.className = 'sn-shout'; void e.offsetWidth; e.className = 'sn-shout go ' + cls; e.hidden = false; clearTimeout(this.st); this.st = setTimeout(() => { e.hidden = true; }, 1500); }
  got(p, kind) { this.shout(kind === 'tree' ? `Snowed in ${p.name}!` : `Got ${p.name}!`, 'good'); }
  /** Snow in your face, that slides down the glass. */
  splash(by, lesson = '') {
    const l = this.lens; l.replaceChildren(); for (let k = 0; k < 9; k++) { const e = el('i', ''), s = k ? 12 + Math.random() * 26 : 58; Object.assign(e.style, { left: (k ? Math.random() * 100 : 50) + '%', top: (k ? Math.random() * 78 : 34) + '%', width: s + 'vmin', height: s * (0.8 + Math.random() * 0.4) + 'vmin' }); e.style.setProperty('--r', Math.round(Math.random() * 360) + 'deg'); e.style.setProperty('--d', (Math.random() * 0.25).toFixed(2) + 's'); l.append(e); }
    clearTimeout(this.lt); this.lt = setTimeout(() => l.replaceChildren(), 2600); if (by || lesson) this.shout(by ? `${by.name} got you!` : lesson, 'ouch'); this.edges();
  }
  free() { this.edges(); }
  /** Ready? For people who share a phone. */
  ask(o) {
    const a = this.askEl; a.replaceChildren(); show(a, !!o); if (!o) return; const sheet = el('div', 'sheet'), b = el('button', 'big', o.ready ? 'Waiting…' : 'Ready!'); a.style.setProperty('--c', css(COLORS[o.p.color % 8].hex)); sheet.append(el('h2', '', o.p.name)); if (o.round) sheet.append(el('small', '', o.round)); if (o.two && !o.ready) sheet.append(el('p', '', o.flat ? 'This is your side. Lay the phone flat between you.' : 'This half is yours.')); b.type = 'button'; b.disabled = o.ready; b.onclick = o.go; sheet.append(b); a.append(sheet);
  }

  // ---------- the score ----------
  score(o) {
    this.sideEls.forEach((e, k) => show(e.root, !!o.l[k])); o.l.forEach((q, k) => { const e = this.sideEls[k]; e.root.className = 'sn-s ' + (q.cls || '') + (q.mine ? ' mine' : ''); if (q.color) e.root.style.setProperty('--c', q.color); e.icon.textContent = q.icon; const n = String(q.n); if (e.n.textContent !== n) { e.n.textContent = n; e.n.classList.remove('up'); void e.n.offsetWidth; if (q.n) e.n.classList.add('up'); } const w = o.need ? '●'.repeat(q.wins) + '○'.repeat(Math.max(0, o.need - q.wins)) : ''; if (e.wins.textContent !== w) e.wins.textContent = w; });
    this.scoreEl.classList.toggle('gold', !!o.gold);
  }
  time(t, hurry) { this.clock.textContent = t; this.clock.classList.toggle('hurry', hurry); show(this.clock, !!t); }
}
