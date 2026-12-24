// What one player sees around the ring: the health bars, what the penguin is up to, the
// commentators and the buttons. A phone lying flat between two players has two of these.
import { el } from '../play.js';
import { COLORS, css } from '../models.js';
import { MOVES, FULL, sees, wind, winding } from './sim.js';
import { TRICKS } from './tricks.js';
import { MEN } from './men.js';

/** What the penguin looks at instead: sim.js says which. */
export const BUSY = ['🧶', '🐟', '👋', '💤', '📖', '🔎', '🐟'];
const put = (e, what, v) => { const k = '_' + what; if (e[k] === v) return; e[k] = v; if (what === 'text') e.textContent = v; else if (what === 'hidden') e.hidden = v; else if (what[0] === '.') e.classList.toggle(what.slice(1), v); else e.style.setProperty(what, v); };

/** Four buttons for one boxer. */
class Pad {
  constructor(corner, press) {
    this.w = 0; this.held = false; const r = (this.root = el('div', 'bx-pad')), col = (this.cols = [el('div', 'bx-col'), el('div', 'bx-col')]); this.b = {};
    const make = (id, icon, label, c) => { const b = (this.b[id] = el('button', `bx-b ${id}`)); b.type = 'button'; b.icon = el('span', '', icon); b.name_ = el('small', '', label); b.append(b.icon, b.name_); col[c].append(b); return b; };
    make('dirty', '', 'Dirty trick', 0); make('block', '🛡️', 'Block', 0); make('wallop', '💥', 'Wallop', 1); make('jab', '👊', 'Jab', 1);
    for (const id of ['jab', 'wallop', 'dirty']) this.b[id].addEventListener('pointerdown', (e) => { e.preventDefault(); press(this.w, id); });
    const b = this.b.block, off = () => { if (this.held) { this.held = false; press(this.w, 'free'); } };
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* already gone */ } this.held = true; press(this.w, 'block'); }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(k, off);
    this.tap = el('button', 'bx-tap'); this.tap.type = 'button'; this.tapText = el('b', ''); this.meter = el('i', ''); const m = el('span', ''); m.append(this.meter); this.tap.append(this.tapText, m); this.tap.hidden = true; this.tap.addEventListener('pointerdown', (e) => { e.preventDefault(); press(this.w, 'tap'); });
    this.hint = el('div', 'bx-hint'); this.hint.hidden = true; r.append(this.hint, ...col, this.tap); r.addEventListener('contextmenu', (e) => e.preventDefault()); this.release = off;
  }
  /** live: the buttons do something. coach: tell them what to do. */
  draw(F, live, coach) {
    const f = F.men[this.w], o = F.men[1 - this.w], b = this.b, T = TRICKS[f.trick], low = live && (f.act === 'down' || f.act === 'tied');
    put(this.root, '.off', !live); put(b.block, '.on', live && f.act === 'block'); put(b.jab, '.tired', f.air < MOVES.jab.air); put(b.wallop, '.tired', f.air < MOVES.wallop.air); put(b.jab, '.sweet', f.loaded > 0); put(b.wallop, '.sweet', f.loaded > 0);
    put(b.dirty, 'hidden', !F.dirt); put(b.dirty.icon, 'text', T ? T.icon : '…'); put(b.dirty.name_, 'text', T ? T.name : 'Wait for it'); put(b.dirty, '.none', !T); put(b.dirty, '.ok', !!T && !sees(F)); put(b.dirty, '.no', !!T && sees(F));
    put(this.tap, 'hidden', !low); if (low) { put(this.tapText, 'text', f.act === 'down' ? 'TAP TAP TAP to get up!' : 'TAP TAP TAP to get loose!'); put(this.meter, 'width', `${Math.round(Math.min(100, f.act === 'down' ? f.meter : f.t / 1.1))}%`); }
    const say = live && coach && !low ? advice(F, f, o) : ''; put(this.hint, 'hidden', !say); if (say) put(this.hint, 'text', say); for (const id of ['jab', 'wallop', 'dirty', 'block']) put(b[id], '.bx-now', !!say && this.which === id && live); this.which = say ? advice.key : '';
  }
}
/** What to do now? Also says which button that is. */
function advice(F, f, o) {
  const is = (key, text) => { advice.key = key; return text; };
  if (o.act === 'down' || f.act === 'slap' || f.act === 'trip' || F.ref.s === 'count') return ''; if (f.sneeze) return is('', 'Achoo! You cannot block while you sneeze.');
  if (o.act === 'open') return is('jab', 'Wide open! Hit now!'); if (o.act === 'jab' && winding(o)) return is('block', 'Here comes a jab: BLOCK!'); if (o.act === 'wallop' && winding(o) && wind(o) - o.t > 16) return is('jab', 'Here comes a wallop: JAB first!');
  if (o.act === 'block') return is('wallop', 'Hiding behind gloves? WALLOP!'); if (f.air < 14) return is('', 'Out of puff. Take a breath.'); if (f.trick && F.ref.s === 'away' && F.ref.t > 50) return is('dirty', 'The penguin is not looking. Cheat!'); return '';
}

export class Corner {
  constructor(play) {
    this.play = play; const r = (this.root = el('div', 'bx-corner')); this.bars = el('div', 'bx-bars');
    this.men = [0, 1].map((k) => { const m = el('div', `bx-man ${k ? 'r' : 'l'}`), top = el('div', 'bx-name'), face = el('span', ''), b = el('b', ''), marks = el('em', ''), hp = el('div', 'bx-hp'), lag = el('u', ''), i = el('i', ''), air = el('div', 'bx-air'), a = el('i', ''); top.append(face, b, marks); hp.append(lag, i); air.append(a); m.append(top, hp, air); return { m, face, b, marks, hp, lag, i, air: a }; });
    this.ref = el('div', 'bx-ref'); this.time = el('strong', ''); this.eye = el('span', '👀'); this.ref.append(this.time, el('i', '', '🐧'), this.eye); this.bars.append(this.men[0].m, this.ref, this.men[1].m);
    this.say = el('div', 'bx-say'); this.who = el('b', ''); this.words = el('span', ''); this.say.append(this.who, this.words); this.say.hidden = true;
    this.pads = [0, 1].map(() => new Pad(this, (w, a) => play.press(w, a))); this.card = el('div', 'bx-card'); this.card.hidden = true;
    r.append(this.bars, this.say, ...this.pads.map((p) => p.root), this.card);
  }
  /** side: whose boxer is on the left (1: the first one). hands: for whom there are buttons. */
  set(side, hands) { this.side = side; this.hands = hands; this.pads.forEach((p, i) => { p.root.hidden = i >= hands.length; if (i < hands.length) p.w = hands[i]; }); }
  /** Which of the two boxers is shown at place k (0: left). */
  at(k) { return this.side > 0 ? k : 1 - k; }
  names(two) { this.men.forEach((m, k) => { const p = two[this.at(k)]; if (!p) return; m.m.style.setProperty('--c', css(COLORS[p.color % 8].hex)); put(m.face, 'text', (MEN[p.man] || MEN.santa).icon); put(m.b, 'text', p.name); }); }
  draw(F, live, coach) {
    this.men.forEach((m, k) => { const f = F.men[this.at(k)], hp = `${Math.max(0, (f.hp / FULL) * 100).toFixed(1)}%`; put(m.i, 'width', hp); put(m.lag, 'width', hp); put(m.hp, '.low', f.hp < FULL * 0.25); put(m.air, 'width', `${Math.round(f.air)}%`); put(m.marks, 'text', '💫'.repeat(f.downs) + '🟨'.repeat(f.cards)); put(m.m, '.hit', f.act === 'hurt' && f.t < 8); });
    const r = F.ref, away = r.s === 'away'; put(this.eye, 'text', away ? BUSY[r.why] : r.s === 'count' ? '☝️' : r.s === 'back' ? '❗' : '👀'); put(this.ref, '.bx-away', away); put(this.ref, '.bx-back', r.s === 'back'); const s = Math.max(0, Math.ceil(F.left / 60)); put(this.time, 'text', String(s)); put(this.time, '.hurry', s <= 10);
    this.pads.forEach((p, i) => { if (i < this.hands.length) p.draw(F, live, coach(p.w)); });
  }
  talk([who, text]) { put(this.who, 'text', who); put(this.words, 'text', text); this.say.hidden = false; put(this.say, '.dong', who === 'Dong'); this.say.classList.remove('on'); void this.say.offsetWidth; this.say.classList.add('on'); }
  quiet() { this.say.hidden = true; for (const p of this.pads) { p.held = false; p.tap.hidden = p.hint.hidden = true; p.tap._hidden = p.hint._hidden = true; } }
  /** The part of this corner that belongs to the picture. */
  room(wide) {
    const W = this.root.offsetWidth, H = this.root.offsetHeight, top = this.bars.offsetTop + this.bars.offsetHeight + 4, pad = this.hands.length && this.pads[0].root, col = pad ? this.pads[0].cols[0].offsetWidth + 12 : 0;
    if (wide) { const l = this.hands.length > 1 ? col * 2 : col; return { x: l, y: top, w: W - 2 * l, h: H - top - 8, side: this.side }; }
    return { x: 0, y: top, w: W, h: (pad ? pad.offsetTop : H - 90) - top, side: this.side };
  }
}
