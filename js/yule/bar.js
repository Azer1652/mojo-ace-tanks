// The status bar at the bottom of the picture, 320 dots wide as it should be, with your face in the middle.
import { Pic, dice, number, wide, face, dark, light, SMALL } from './paint.js';
import { ARMS, ORDER } from './arms.js';

const H = 36, GOOD = 0x2fae5a, WARN = 0xe0a020, BAD = 0xd82830, COOL = 0x3a88d8;
const icon = {
  light: () => { const p = new Pic(16, 20); for (let k = 0; k < 9; k++) p.rect(3 + ((k * 5) % 9), k * 2, 2, 3, 0x2a7a44); [0xff5040, 0xffd040, 0x50b0ff, 0x70e060, 0xff5040].forEach((c, k) => p.ball(4 + ((k * 7) % 9), 2.5 + k * 4, 2.6, c)); return p; },
  big: () => new Pic(20, 22).ball(10, 13, 8.6, 0x9a50e0).rect(8, 1, 4, 4, 0xe0a030).each((x, y) => (Math.hypot(x - 9.5, y - 12.5) < 8.4 && (y === 10 || y === 15) ? 0xffd860 : -1)),
  snow: () => SMALL.snow(), ice: () => SMALL.ice(), pud: () => SMALL.pud(), cane: () => { const p = new Pic(14, 22); for (let y = 0; y < 22; y++) { const x = y < 5 ? 0 : 3; if (y >= 5) p.rect(x, y, 4, 1, ((y >> 1) + 1) % 3 ? 0xffffff : BAD); } for (let a = 0; a <= 3.2; a += 0.12) p.rect(7 - Math.cos(a + 0) * 4 - 0, 5 - Math.sin(a) * 4, 3, 3, Math.floor(a * 3) % 2 ? 0xffffff : BAD); return p; },
};
export class Bar {
  constructor(canvas) { this.c = canvas; canvas.width = 320; canvas.height = H; this.g = canvas.getContext && canvas.getContext('2d'); this.was = ''; this.look = 0; this.mood = 'calm'; this.until = 0; this.eyes = 0; }
  /** For a moment he looks like this. */
  feel(mood, secs) { if (this.mood === 'ouch' && mood === 'mad') return; this.mood = mood; this.until = performance.now() + secs * 1000; }
  /** h: the hero. more: { color, keys, pts, down }. keys: the baubles that open gates: gold, red. Paints only if something has changed. */
  draw(h, { color, keys, pts, down }) {
    const now = performance.now(); if (now > this.until) this.mood = 'calm'; if (now > this.eyes) { this.eyes = now + 900 + Math.random() * 1500; this.look = [-1, 0, 0, 1][Math.floor(Math.random() * 4)]; }
    const hurt = down ? 4 : h.hp > 80 ? 0 : h.hp > 60 ? 1 : h.hp > 38 ? 2 : h.hp > 18 ? 3 : 4, mood = down ? 'out' : this.mood, iced = h.arm === 'snow' && h.ice > 0, W = ARMS[h.arm], left = iced ? h.ice : W.uses ? h[W.uses] : -1, key = [h.hp, h.wool, h.arm, left, keys.join('+'), pts, hurt, mood, mood === 'calm' ? this.look : 0, color, ...ORDER.map((k) => (h.have[k] ? (!ARMS[k].uses || h[ARMS[k].uses] > 0 ? 2 : 1) : 0))].join(); if (key === this.was || !this.g) return; this.was = key;
    const p = (this.back || (this.back = panel())), q = new Pic(320, H); q.d.set(p.d); const mid = (s, x, c) => number(q, s, Math.round(x - wide(s) / 2), 5, c);
    const pic = icon[iced ? 'ice' : h.arm](); q.put(pic, 15 - (pic.w >> 1), 14 - (pic.h >> 1)); if (left >= 0) mid(left, 45, left > 3 ? 0xf0b428 : BAD); else for (let a = 0; a < 6.283; a += 0.1) { const s = Math.sin(a), d = 1 + Math.cos(a) ** 2; q.rect(44 + (s * 13) / d, 12 + (s * Math.cos(a) * 14) / d, 3, 3, 0xf0b428); }
    mid(h.hp + '%', 88, h.hp > 50 ? GOOD : h.hp > 25 ? WARN : BAD); ORDER.forEach((k, i) => { const x = (i < 3 ? 118 : 122.5) + (i % 3) * 9 | 0, y = i < 3 ? 6 : 15, has = h.have[k], on = k === h.arm; q.rect(x, y, 8, 8, on ? 0xf0c040 : 0x20141c); digit(q, i + 1, x + 2, y + 1, on ? 0x40200c : has ? (!ARMS[k].uses || h[ARMS[k].uses] > 0 ? 0xf0e0c0 : 0x907060) : 0x4c3840); });
    q.put(face({ hurt, mood, look: mood === 'calm' ? this.look : 0, color }), 148, 2); mid(h.wool + '%', 206, h.wool ? COOL : 0x4a4858);
    for (const [k, x, c, d] of [['gold', 240, 0xf0b428, 0xb07818], ['red', 252, 0xe03040, 0x901828]]) if (keys.includes(k)) q.ball(x + 0.5, 14, 5.4, c).rect(x - 1, 7, 3, 2, d).px(x, 6, 0xf0d070).px(x, 5, 0xf0d070); else q.disc(x + 0.5, 14, 5, 0x20141c); mid(pts, 290, 0xf0e0c0); const im = this.g.createImageData(320, H); im.data.set(q.d); this.g.putImageData(im, 0, 0);
  }
}
const TINY = [0b010110010010111, 0b110001010100111, 0b110001010001110, 0b101101111001001, 0b111100110001110];
function digit(p, n, x, y, c) { const f = TINY[n - 1]; for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if ((f >> (14 - j * 3 - i)) & 1) p.px(x + i, y + j, c); }
/** The board behind the numbers: dark red leather with gold studs. */
function panel() {
  const p = new Pic(320, H), R = dice(3); p.each((x, y) => ((x * 5 + y * 3 + ((x * y) % 7)) % 13 < 2 ? 0x5a1420 : 0x4a1019)).grain(R, 0.12); p.rect(0, 0, 320, 1, 0xf0c860).rect(0, 1, 320, 1, 0xa87828);
  for (const [x, w, s] of [[2, 62, ''], [66, 48, 'HEALTH'], [116, 30, ''], [182, 48, 'WOOL'], [232, 28, ''], [262, 56, 'POINTS']]) { p.block(x, 3, w, 31, 0x2a1620, -0.35); const t = s || (x === 2 ? 'SHOTS' : x === 116 ? 'GUNS' : 'KEYS'); p.text(t, Math.round(x + w / 2 - t.length * 2), 26, 0xc8a878); } p.rect(147, 1, 34, 35, 0x18222c).rect(147, 1, 1, 35, dark(0xa87828, 0.2)).rect(180, 1, 1, 35, light(0xa87828, 0.2)); return p;
}
