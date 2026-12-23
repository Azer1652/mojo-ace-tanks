// The side view: the world cut open along the direction you are aiming, the way
// classic 2D tank games show it. Dragging in it pulls the shot like a slingshot.
import { heightAt, dsin, dcos, DOME_R, DOME_Y, landLimit, nextLand } from './sim.js';
import { COLORS, css } from './models.js';

const BACK = 7; // metres shown behind the tank
/** Pixels of arrow at full power, for a pad of this height. */
export const pullLength = (h) => h * 0.74;

/** Where a point sits relative to the aim: metres ahead, and metres to the right. */
export function relative(c, x, z) {
  const dx = dsin(c.yaw), dz = -dcos(c.yaw), rx = x - c.x, rz = z - c.z;
  return { ahead: rx * dx + rz * dz, side: rz * dx - rx * dz };
}

/** Distance from the tank to the glass along the aim. */
function toGlass(c) {
  const dx = dsin(c.yaw), dz = -dcos(c.yaw), b = c.x * dx + c.z * dz;
  return -b + Math.sqrt(Math.max(1, b * b - (c.x * c.x + c.z * c.z) + (DOME_R - 1) ** 2));
}

/** o: { S, cur, path, ghost, tanks: [{x,z,color,name,me}], view: {span}, hint } */
export function drawSlice(cv, o) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
  if (!w || !h) return;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const g = cv.getContext('2d'), { S, cur: c } = o, H = S.H;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); g.lineJoin = g.lineCap = 'round';

  const glass = toGlass(c), want = Math.max(46, glass + 3);
  o.view.span = o.view.span ? o.view.span + (want - o.view.span) * 0.25 : want; // ease, so the scale never jumps
  const k = w / (o.view.span + BACK), dx = dsin(c.yaw), dz = -dcos(c.yaw), base = heightAt(H, c.x, c.z);
  // Keep the tank a comfortable height up, whatever hill it stands on.
  const floor = h - Math.max(8, Math.min(h * 0.3, base * k + 4)), X = (m) => (m + BACK) * k, Y = (y) => floor - (y - base) * k;
  const at = (m) => heightAt(H, c.x + dx * m, c.z + dz * m);

  // The glass, then the ground in front of it.
  g.strokeStyle = 'rgba(190,230,255,.55)'; g.lineWidth = 2; g.beginPath();
  for (let a = 0; a <= 60; a++) {
    const m = -BACK + ((glass + BACK) * a) / 60, x = c.x + dx * m, z = c.z + dz * m, q = DOME_R * DOME_R - x * x - z * z;
    const y = DOME_Y + Math.sqrt(Math.max(0, q)); if (a) g.lineTo(X(m), Y(y)); else g.moveTo(X(m), Y(y));
  }
  g.lineTo(X(glass), Y(at(glass))); g.stroke();
  const ground = new Path2D(); ground.moveTo(0, h + 4);
  for (let px = 0; px <= w; px += 2) { const m = px / k - BACK; ground.lineTo(px, Y(at(Math.min(m, glass)))); }
  ground.lineTo(w, h + 4); ground.closePath();
  g.fillStyle = '#8f5229'; g.fill(ground); g.save(); g.clip(ground); g.strokeStyle = '#fffaf2'; g.lineWidth = 9; g.stroke(ground); g.restore();
  if (S.cfg.mode === 'royale' && nextLand(S) < S.land) { // ground about to break off
    const lim = landLimit(nextLand(S)); g.save(); g.clip(ground); g.fillStyle = 'rgba(255,60,45,.55)';
    for (let px = 0; px < w; px += 3) { const m = px / k - BACK; if (m < glass && Math.hypot(c.x + dx * m, c.z + dz * m) > lim) g.fillRect(px, 0, 3, h); }
    g.restore();
  }
  g.fillStyle = 'rgba(255,244,224,.75)'; g.font = '800 10px Nunito, sans-serif'; g.textAlign = 'center';
  for (let m = 20; m < o.view.span - 4; m += 20) { g.fillRect(X(m) - 0.5, h - 13, 1, 3); g.fillText(m + ' m', X(m), h - 2); }

  // Where the last shot went.
  if (o.ghost && o.ghost.length > 6) {
    g.fillStyle = '#ff86a8';
    for (let i = 0; i < o.ghost.length; i += 6) { const r = relative(c, o.ghost[i], o.ghost[i + 2]); if (Math.abs(r.side) < 14) { g.globalAlpha = 0.85 - Math.abs(r.side) * 0.045; g.beginPath(); g.arc(X(r.ahead), Y(o.ghost[i + 1]), 1.6, 0, 7); g.fill(); } }
    g.globalAlpha = 1;
  }

  // Tanks: solid when in line, hollow with an arrow showing which way to turn.
  for (const t of o.tanks) {
    const r = relative(c, t.x, t.z), off = Math.abs(r.side);
    if (r.ahead < 2 || off > Math.max(8, r.ahead * 0.75)) continue;
    const x = X(r.ahead), y = Y(heightAt(H, t.x, t.z)), on = off < 2.6, col = css(COLORS[t.color % 8].hex);
    g.globalAlpha = on ? 1 : 0.8; g.beginPath(); g.roundRect(x - 6, y - 5, 12, 5, 2); g.moveTo(x + 4, y - 5); g.arc(x, y - 5, 4, 0, Math.PI, true);
    if (on) { g.fillStyle = col; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); g.fill(); } else { g.strokeStyle = col; g.lineWidth = 2; g.stroke(); }
    g.font = '800 11px Nunito, sans-serif'; const text = on ? t.name : r.side > 0 ? t.name + ' ▸' : '◂ ' + t.name, half = g.measureText(text).width / 2 + 2;
    g.lineWidth = 3; g.strokeStyle = 'rgba(30,14,20,.85)'; g.fillStyle = on ? '#ffd23f' : '#fff4e0'; const tx = Math.max(half, Math.min(w - half, x)); g.strokeText(text, tx, y - 14); g.fillText(text, tx, y - 14);
    g.globalAlpha = 1;
  }

  // Me, and the arrow you pull.
  const mx = X(0), my = Y(base + 1.5), a = (c.pitch * Math.PI) / 180, len = (c.power / 100) * pullLength(h), ex = mx + Math.cos(a) * len, ey = my - Math.sin(a) * len;
  const hue = c.power < 50 ? '#4fd08a' : c.power < 78 ? '#f2b233' : '#ff5a45';
  g.fillStyle = css(COLORS[o.me % 8].hex); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(mx - 7, Y(base) - 6, 14, 6, 2); g.stroke(); g.fill();
  g.globalAlpha = 0.55; g.strokeStyle = hue; g.lineWidth = 7; g.beginPath(); g.moveTo(mx, my); g.lineTo(ex, ey); g.stroke(); g.globalAlpha = 1;
  // The start of this shot, on top of the arrow so you can see it bend away.
  if (o.path) {
    const p = o.path; g.strokeStyle = '#2a1016'; g.lineWidth = 4.5; g.beginPath();
    for (let i = 0; i < p.length; i += 3) { const r = relative(c, p[i], p[i + 2]); if (i) g.lineTo(X(r.ahead), Y(p[i + 1])); else g.moveTo(X(r.ahead), Y(p[i + 1])); }
    g.stroke(); g.strokeStyle = '#ffe680'; g.lineWidth = 2.5; g.stroke();
  }
 
  g.fillStyle = '#fff4e0'; g.strokeStyle = hue; g.lineWidth = 4; g.beginPath(); g.arc(ex, ey, 8, 0, 7); g.fill(); g.stroke();
  if (o.hint) { g.font = '800 12px Nunito, sans-serif'; g.textAlign = 'right'; g.lineWidth = 3; g.strokeStyle = 'rgba(30,14,20,.85)'; g.fillStyle = '#fff4e0'; g.strokeText('Pull the arrow', w - 9, 17); g.fillText('Pull the arrow', w - 9, 17); }
}
