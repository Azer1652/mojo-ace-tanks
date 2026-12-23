// One device's side of a game, whichever game it is: who plays on this screen,
// short messages over the picture, and handing over a shared phone.
import { COLORS, css } from './models.js';

export const $ = (id) => document.getElementById(id);
export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const EMOTES = ['😂', '🎉', '😱', '😡', '🎯', '❤️', '🙈', '🎅'];

export class Play {
  /** view: this game's picture. send(id, msg) reaches the host.
      on: { over(), sync(), skip() }: the match has ended here; fetch it afresh; no need to wait. */
  constructor(view, send, on) {
    Object.assign(this, { view, send, on, active: false, demo: false, chatty: true, note: '', touched: false, film: null, seats: new Set(), helper: new Set() }); // seats: ids of whoever plays on this device; helper: those who want help
  }
  /** This game takes over the screen, or makes way for another. */
  enter() { this.active = true; this.view.enter(); }
  leave() { this.active = false; clearTimeout(this.bt); $('banner').hidden = true; $('toasts').replaceChildren(); this.view.leave(); }

  // Each game adds:
  /** A message from the host. The first one is 'start' or, for someone coming in halfway, 'snap'. */
  handle() {}
  frame() {}
  /** For the results: { title, rows: [{ p, note, score }], awards: [[what, p, how]], again: function or null }. */
  summary() { return { title: '', rows: [], awards: [], again: null }; }
  /** Whatever comes between the end of a match and the results. */
  finale(done) { done(); }
  /** Who a reaction comes from. */
  speaker() { return [...this.seats][0]; }

  toast(text, color) {
    if (this.demo || this.film) return;
    const t = el('div', 'toast', text); t.style.setProperty('--c', css(COLORS[color % 8].hex)); $('toasts').append(t);
    while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
    setTimeout(() => t.remove(), 3200);
  }
  banner(a, b) { if (this.film) return; const e = $('banner'); e.replaceChildren(el('b', '', a), el('span', '', b)); e.hidden = false; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); clearTimeout(this.bt); this.bt = setTimeout(() => { e.hidden = true; }, 2600); }
  /** Covers the screen until the next person has the phone in their hands. */
  veil(p, name, go) {
    const box = $('pass');
    box.style.setProperty('--c', css(COLORS[p.color % 8].hex)); $('pass-name').textContent = name; box.hidden = false;
    $('pass-go').onclick = () => { box.hidden = true; go(); };
  }
}
