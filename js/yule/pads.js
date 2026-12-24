// Thumbs, keys and mouse. The left half of the screen walks: put your thumb down anywhere and push.
// The right half turns. The big button shoots, and you can go on turning with the thumb that holds it.
import { el } from '../play.js';

const FAR = 46, TURN = 0.0058; // pixels of push for full speed; radians for one pixel
export class Pads {
  constructor(root, game) {
    this.game = game; this.keys = new Set(); this.held = new Map(); this.turned = 0; this.fires = new Set(); this.on = false; this.walk = null;
    this.area = el('div', 'yu-area'); this.base = el('div', 'yu-stick'); this.nub = el('i'); this.base.append(this.nub); this.fire = el('button', 'yu-fire'); this.fire.type = 'button'; this.fire.setAttribute('aria-label', 'Shoot'); this.next = el('button', 'yu-next'); this.next.type = 'button'; this.next.setAttribute('aria-label', 'Next weapon'); root.append(this.area, this.base, this.fire, this.next); this.bind();
  }
  bind() {
    const a = this.area, grab = (e, o) => { this.held.set(e.pointerId, { x: e.clientX, y: e.clientY, ...o }); this.game.touched = true; try { e.target.setPointerCapture(e.pointerId); } catch { /* already gone */ } }, off = (e) => { const q = this.held.get(e.pointerId); if (!q) return; this.held.delete(e.pointerId); this.fires.delete(e.pointerId); if (this.walk === e.pointerId) { this.walk = null; this.rest(); } };
    a.addEventListener('pointerdown', (e) => {
      if (!this.on) return; e.preventDefault(); if (e.pointerType === 'mouse') { grab(e, { look: true }); if (e.button === 0) this.fires.add(e.pointerId); if (a.requestPointerLock && document.pointerLockElement !== a) { try { const p = a.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* then by dragging */ } } return; }
      if (e.clientX < window.innerWidth * 0.45 && this.walk === null) { this.walk = e.pointerId; grab(e, { walk: true, ox: e.clientX, oy: e.clientY }); this.push(e.clientX, e.clientY); } else grab(e, { look: true });
    });
    this.fire.addEventListener('pointerdown', (e) => { if (!this.on) return; e.preventDefault(); grab(e, { look: true }); this.fires.add(e.pointerId); });
    for (const t of [a, this.fire]) { t.addEventListener('pointermove', (e) => { const q = this.held.get(e.pointerId); if (!q) return; if (q.walk) this.push(e.clientX, e.clientY); else if (!(e.pointerType === 'mouse' && document.pointerLockElement === a)) this.turned += (e.clientX - q.x) * TURN * (e.pointerType === 'mouse' ? 0.6 : 1); q.x = e.clientX; q.y = e.clientY; }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) t.addEventListener(k, off); t.addEventListener('contextmenu', (e) => e.preventDefault()); }
    document.addEventListener('mousemove', (e) => { if (this.on && document.pointerLockElement === a) this.turned += Math.max(-120, Math.min(120, e.movementX || 0)) * 0.0026; }); a.addEventListener('wheel', (e) => { if (this.on) { e.preventDefault(); this.game.swap(e.deltaY > 0 ? 1 : -1); } }, { passive: false });
    this.next.addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.on) this.game.swap(1); });
    window.addEventListener('keydown', (e) => { if (!this.on || /INPUT/.test(e.target.tagName || '')) return; const c = e.code; if (/^(Arrow|Space|Control|Key[WASDQE]|Digit[123])/.test(c)) { if (!e.ctrlKey || c === 'ControlLeft') { this.keys.add(c); if (!/^(Key|Digit)/.test(c)) e.preventDefault(); } this.game.touched = true; if (e.repeat) return; if (/^Digit/.test(c)) this.game.choose(+c[5] - 1); else if (c === 'KeyQ') this.game.swap(-1); else if (c === 'KeyE') this.game.swap(1); } });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code)); window.addEventListener('blur', () => this.drop());
  }
  /** The thumb that walks. If it goes too far, the stick comes along. */
  push(x, y) { const q = this.held.get(this.walk); if (!q) return; let dx = x - q.ox, dy = y - q.oy; const l = Math.hypot(dx, dy); if (l > FAR * 1.35) { const k = (l - FAR * 1.35) / l; q.ox += dx * k; q.oy += dy * k; dx = x - q.ox; dy = y - q.oy; } q.dx = dx / FAR; q.dy = dy / FAR; this.base.style.left = q.ox + 'px'; this.base.style.top = q.oy + 'px'; this.base.style.bottom = 'auto'; const m = Math.min(1, FAR / Math.max(1, Math.hypot(dx, dy))); this.nub.style.transform = `translate(${dx * m}px,${dy * m}px)`; this.base.classList.add('on'); }
  rest() { this.base.classList.remove('on'); for (const k of ['left', 'top', 'bottom']) this.base.style[k] = ''; this.nub.style.transform = ''; }
  drop() { this.keys.clear(); this.held.clear(); this.fires.clear(); this.walk = null; this.turned = 0; this.rest(); }
  show(on) { if (this.on === on) return; this.on = on; this.area.hidden = this.fire.hidden = this.base.hidden = !on; if (!on) this.next.hidden = true; if (!on) { this.drop(); if (document.pointerLockElement === this.area && document.exitPointerLock) document.exitPointerLock(); } }
  /** What the hands say now. turn: radians since the last time. */
  read(dt) {
    const k = (...c) => (c.some((x) => this.keys.has(x)) ? 1 : 0), q = this.walk === null ? null : this.held.get(this.walk); let ahead = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'), side = k('KeyD') - k('KeyA'), turn = this.turned + (k('ArrowRight') - k('ArrowLeft')) * 2.7 * dt; this.turned = 0;
    if (q) { const l = Math.hypot(q.dx, q.dy), m = l < 0.16 ? 0 : Math.min(1, (l - 0.1) / 0.75) / l; ahead -= q.dy * m; side += q.dx * m; } const l = Math.hypot(ahead, side); if (l > 1) { ahead /= l; side /= l; }
    return { ahead, side, turn, fire: this.fires.size > 0 || !!k('Space', 'ControlLeft'), looks: [...this.held.values()].some((h) => h.look) || !!k('ArrowLeft', 'ArrowRight') };
  }
}
