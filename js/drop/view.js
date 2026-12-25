// The picture of the chimney drop: one camera that flies along with everybody, over a village that wakes up house by house.
// Play says who is where; what a present does after it has landed is made up here.
import * as T from '../../vendor/three.min.js';
import { Scene3D, lerp } from '../scene.js';
import { haze } from '../sky.js';
import { COLORS, css, makeCrown, shared } from '../models.js';
import { LOOKS, LANE, makeSky, makeGlows, makeRibbons, makeSleigh, makeBird, makeHouse, makeShades, makeGround, makeSides, makeWash, makePlane, makeCloud, makeTreat, makeGift, makeCoal, makeFolk } from './models.js';
import { along, airAt, fallen, land, roofAt, sails, wider, TPS, TAIL, LOW } from './sim.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (t) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
const GOLD = [0xffe08a, 0xffbe3d, 0xfff3c4, 0xffffff], SOOT = [0x2a2633, 0x3a3646, 0x4a4558], SNOW = [0xffffff, 0xdbe8ff, 0xc2d6f8], PARTY = [0xffd23f, 0xe0342f, 0x35cfc0, 0xffffff, 0xff74b1, 0x3f9ff0];
const MAX = 8, DOTS = 15;

export class View extends Scene3D {
  constructor(canvas, tags) {
    super(canvas, tags, { reach: 19, near: 1, far: 260, fov: [50, 36] }); this.pace = 0.021; Object.assign(this, { men: [], houses: [], folk: [], wash: [], air: [], treats: [], gifts: [], loose: [], rings: [], flakes: 0, smoke: 0, mid: 9, back: 0, side: 0, leaders: new Set() });
    this.stage = new T.Group(); this.sky = makeSky(); this.glows = makeGlows(120); this.dust = makeRibbons(MAX); this.scene.add(this.sky.o, this.stage, this.sun.target, this.glows.o, this.dust.o); this.at = new T.Vector3(); this.at2 = new T.Vector3(); this.fwd = new T.Vector3(); this.rt = new T.Vector3(); this.up = new T.Vector3(); this.big = 1;
    const sc = this.sun.shadow; sc.bias = -0.0008; sc.normalBias = 0.06; sc.camera.near = 5; sc.camera.far = 110; sc.mapSize.set(1536, 1536);
  }
  strip(o) { o.traverse((m) => { if (m.geometry && !m.geometry.userData.keep) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); if (m.material && m.material !== shared && !m.material.userData.keep) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } }); }
  backdrop(l) { this.sky.set(l); if (this.scene.background && this.scene.background.dispose) this.scene.background.dispose(); this.scene.background = null; this.scene.fog = new T.Fog(haze(l.low), 34, 150); }
  soil(x, z) { return this.st && z < 1.9 && z > -1.9 ? Math.max(0, roofAt(this.st, x).y - Math.abs(z) * 0.95) : 0; }

  // ---------- a new flight ----------
  setStreet(M, st, own) {
    this.made = null; this.clearFloaters(); this.st = st; this.own = own; const look = (this.look = LOOKS[M.r % LOOKS.length]); this.strip(this.stage); this.stage.clear(); this.mood(look); this.sunDir = new T.Vector3(...look.dir);
    for (const l of [this.gifts, this.loose]) { for (const q of l) this.scene.remove(q.o); l.length = 0; } this.rings.length = 0; this.parts.length = 0; this.served = new Map(); this.beams = new Map();
    this.houses = st.houses.map((h) => { const o = makeHouse(h); this.stage.add(o.root); return o; }); this.stage.add(makeShades(st)); this.ground = makeGround(look); this.sides = makeSides(); this.stage.add(this.ground, this.sides.a, this.sides.b);
    this.folk = st.folk.map((f) => { const o = makeFolk(f.k); o.position.set(f.x, 0.1, 1.15); o.scale.setScalar(1.15); this.stage.add(o); return { f, o, hit: -9, joy: -9 }; }); this.wash = st.wash.map((w) => { const o = makeWash(w); this.stage.add(o); return { w, o }; });
    this.air = st.air.map((a) => { const b = a.k === 'geese' ? makeBird('goose', a.n) : a.k === 'crow' ? makeBird('crow') : { root: a.k === 'plane' ? makePlane(a.say) : makeCloud() }; b.a = a; b.hit = -9; this.stage.add(b.root); return b; }); this.treats = st.treats.map((t) => { const root = makeTreat(t.k); root.position.set(t.x, t.y, 0); this.stage.add(root); return { t, root, gone: 0 }; });
    this.setPeople(M, own); this.kick = 0; this.made = M.n; this.first = true;
  }
  setPeople(M, own) {
    for (const k of this.men) if (k) { this.scene.remove(k.root); this.strip(k.root); k.tag.remove(); } let z = 0, n = 0;
    this.men = M.players.map((p, i) => {
      const on = M.on.includes(i), tape = !on && M.groups.slice(0, M.h).flat().includes(i); if (!on && !tape) return null; const ink = COLORS[p.color % 8].hex, k = makeSleigh(ink, p.hat % 8, tape ? 0.42 : 1), mine = own.includes(i), t = document.createElement('div'), b = document.createElement('b'), em = document.createElement('em'); t.className = 'tag dr-tag' + (mine ? ' own' : '') + (tape ? ' was' : ''); t.style.setProperty('--c', css(ink)); b.textContent = p.name; t.append(b, em); this.tagBox.append(t);
      if (this.leaders.has(p.id)) { const c = makeCrown(); c.scale.setScalar(0.3); c.position.set(-0.7, 1.75, 0); k.body.add(c); } this.scene.add(k.root);
      return Object.assign(k, { i, ink, tag: t, em, mine, tape, slot: n++ % MAX, z: mine && own.length === 1 ? 0.12 : mine ? 0.12 - own.indexOf(i) * 0.9 : -0.9 - 0.42 * z++, spin: 0, joy: 0, kick: 0, line: [], step: i * 1.3, cold: 0, seen: 0, shut: 0 });
    });
  }
  /** What came down before we were looking: no fuss, but the lights are on. */
  know(falls) { for (const f of falls) if (f.l.k === 'in') this.serve(f, this.st.pots[f.l.p], true); }
  serve(f, pot, still) { if (pot.k === 'coal') return; const h = this.houses[pot.h], k = this.men[f.i], was = this.beams.get(pot.i); h.done = true; if (still) h.lit = 1; if (!was || (f.own && !was.own)) this.beams.set(pot.i, { pot, own: f.own, ink: k ? k.ink : 0xffd98a, t: still ? 9 : 0 }); }

  // ---------- things Play asks for ----------
  metres() { const m = (2 * this.back * Math.tan((this.camera.fov * Math.PI) / 360)) / this.h; return { x: m / Math.cos(this.side), y: m }; }
  say(i, face) { const k = this.men[i]; if (!k) return; k.em.textContent = face; k.em.classList.remove('on'); void k.em.offsetWidth; k.em.classList.add('on'); }
  letGo(i) { const k = this.men[i]; if (k) k.kick = 1; }
  stuck(i, frozen) { const k = this.men[i]; if (!k) return; k.shut = 1; const p = k.root.position; this.burst(p.x - 1.4, p.y + 0.5, p.z + 0.4, 8, 2, frozen ? [0xbfe9ff, 0xffffff] : [0x8a7a90, 0xb0a4b8], { size: 0.16, life: 0.4, g: 5 }); }
  skid(i) { const k = this.men[i]; if (!k) return; const p = k.root.position; for (let n = 0; n < 3; n++) this.puff(p.x - 1.2 + Math.random() * 1.6, p.y - 0.8, p.z + 0.5, 3 + Math.random() * 3, 1.5 + Math.random() * 2, 1 + Math.random() * 2, 0.5, 0.26, SNOW[n], { g: 9 }); }
  bump(i, e) { const k = this.men[i]; if (!k) return; if (k.mine) this.shake = Math.max(this.shake, 0.55); const p = k.root.position, x = (e.x + p.x) / 2 + 0.6, y = p.y; this.burst(x, y, 0.8, 22, 6, [0xfff3c4, 0xffd23f, 0xffffff], { size: 0.3, life: 0.5, glow: true }); this.rings.push({ x, y, t: 0, ink: 0xffffff, w: 2.6 });
    if (e.k === 'pot') this.burst(e.x, e.y, 0.7, 16, 4, [0xb4523c, 0x94402f, 0xffffff], { g: 12, up: 2, size: 0.22, life: 1 }); else if (e.k === 'goose') this.burst(e.x, e.y, 0.5, 22, 4, SNOW, { g: 1.4, drag: 2, size: 0.26, life: 1.4 }); else if (e.k === 'wash') this.burst(x, y, 0.6, 14, 3, [0xdd2a2c, 0x2b9d57, 0xffffff], { g: 6, size: 0.3, life: 1 }); else if (e.k === 'cloud') { const a = this.air[e.a]; if (a) a.hit = this.time; this.fireball(x, y, 0.5, 1.5, 0xcfe6ff, 0.3); } const a = e.a !== undefined && this.air[e.a]; if (a) a.hit = this.time; }
  robbed(i, e) { const k = this.men[i], a = this.air[e.a]; if (a) a.hit = this.time; if (k) this.burst(e.x, e.y, 0.5, 12, 3, [0x2a2a36, 0x44445a], { g: 1.5, drag: 2, size: 0.24, life: 1.2 }); const o = makeGift(0, k ? k.ink : 0xffffff); this.scene.add(o); this.loose.push({ o, crow: e.a, t: 0, x: 0, y: 0, z: 0 }); }
  freeze(i) { for (const k of this.men) if (k && k.i !== i && !k.tape) { const p = k.root.position; this.burst(p.x - 1.4, p.y + 0.6, p.z, 26, 2.4, [0xffffff, 0xbfe9ff, 0x8fd8ff], { size: 0.3, life: 0.9, drag: 1.5 }); } }
  pop(t, i) { const q = this.treats[t.i], k = this.men[i]; if (!q || q.gone) return; q.gone = 0.001; this.burst(t.x, t.y, 0.4, 34, 5, t.k === 'star' ? [0xffffff, 0xbfe9ff, 0x8fd8ff] : [0xdd2a2c, 0xffffff, 0xffd23f], { g: 3, size: 0.3, life: 1, glow: t.k === 'star' }); this.rings.push({ x: t.x, y: t.y, t: 0, ink: k ? k.ink : 0xffffff, w: 3.4 }); }
  cheer(i) { const k = this.men[i]; if (!k) return; k.joy = 2.6; const p = k.root.position; this.burst(p.x, p.y + 1, p.z, 50, 6, PARTY, { g: 6, up: 4, size: 0.28, life: 1.6 }); }
  party() { for (let k = 0; k < 9; k++) setTimeout(() => { if (!this.st) return; const x = this.at.x + 2 + ((k * 7.3) % 15), y = 13 + ((k * 3.1) % 6), z = -6; this.fireball(x, y, z, 1.4, PARTY[k % 6]); this.burst(x, y, z, 50, 9, [PARTY[k % 6], 0xffffff], { g: 4, size: 0.45, life: 1.5, glow: true }); }, 80 + k * 210); }
  /** A present is down. What happens now depends on where. */
  land(f, mk, pot) {
    const l = f.l, k = this.men[f.i], ink = k ? k.ink : 0xffffff, own = f.own, few = own ? 1 : 0.5, g = this.gifts.find((q) => q.f === f); if (g) { this.scene.remove(g.o); this.gifts.splice(this.gifts.indexOf(g), 1); } if (k && l.k === 'in' && pot.k !== 'coal') { k.joy = Math.max(k.joy, 0.75); }
    const loose = (o) => { const m = makeGift(f.e[1] % 3, ink); m.position.set(o.x, o.y, o.z || 0.1); m.rotation.set(0.4, f.e[1], 0.3); this.scene.add(m); this.loose.push({ o: m, t: 0, spin: 5, x: o.x, y: o.y, z: o.z || 0.1, vx: o.vx, vy: o.vy, vz: o.vz }); if (this.loose.length > 26) this.scene.remove(this.loose.shift().o); };
    if (l.k === 'in') {
      const h = this.houses[pot.h]; h.hop = 1; if (pot.k === 'coal') { h.grr = this.time; this.burst(pot.x, pot.y, 0.2, 20 * few, 3, SOOT, { up: 4, size: 0.7, grow: 1, life: 1.3, drag: 1.4 }); setTimeout(() => { if (this.st !== f.l.st && this.houses[pot.h] !== h) return; loose({ x: pot.x, y: pot.y + 0.4, vx: this.st.V * 0.72, vy: 9.5, vz: 1.6 }); for (let n = 0; n < 2; n++) { const c = makeCoal(); this.scene.add(c); this.loose.push({ o: c, t: 0, spin: 7, x: pot.x, y: pot.y + 0.3, z: 0.2, vx: this.st.V * (0.4 + n * 0.5), vy: 7 + n, vz: 1 + n }); } this.burst(pot.x, pot.y + 0.3, 0.2, 16, 4, SOOT, { up: 5, size: 0.6, grow: 1, life: 1, drag: 1.2 }); }, 260); return; }
      this.serve(f, pot, false); const gold = pot.k === 'gold'; this.burst(pot.x, pot.y + 0.1, 0.1, Math.round(14 * few), 3.4, SOOT, { up: 2.6, size: 0.34, grow: 0.8, life: 0.9, drag: 1.9, a: 0.55 }); this.burst(pot.x, pot.y + 0.3, 0.3, Math.round((gold ? 60 : 30) * few), gold ? 6 : 4.4, gold ? GOLD : [...GOLD, ink, ink], { up: 5, g: 9, size: gold ? 0.36 : 0.28, life: 1.2, glow: true }); this.rings.push({ x: pot.x, y: pot.y, t: 0, ink: gold ? 0xffd23f : ink, w: gold ? 4.4 : 3, flat: true });
      for (const q of this.folk) if (Math.abs(q.f.x - pot.x) < 7) q.joy = this.time; return;
    }
    if (l.k === 'roof') { this.burst(l.x, l.y + 0.1, 0.4, Math.round(14 * few), 2.6, SNOW, { up: 1.5, g: 9, size: 0.3, life: 0.7 }); loose({ x: l.x, y: l.y + 0.3, vx: l.rim ? -1.5 : this.st.V * 0.28, vy: l.rim ? 4.5 : 2.6, vz: 2.4 }); return; }
    if (l.k === 'head') { const q = this.folk[l.f]; if (q) q.hit = this.time; this.burst(l.x, 2.1, 1.3, 14, 3, [0xffe27a, 0xffffff], { up: 2, g: 5, size: 0.26, life: 0.8, glow: true }); loose({ x: l.x, y: 2.2, z: 1.15, vx: 1.2, vy: 5.5, vz: 1.6 }); return; }
    if (l.k === 'crow') { const a = this.air[l.a]; if (a) a.hit = this.time; this.burst(l.x, l.y, 0.4, 30, 4.4, [0x2a2a36, 0x44445a, 0x6a6a88], { g: 1.6, drag: 2, size: 0.28, life: 1.6 }); loose({ x: l.x, y: l.y, vx: 2, vy: 2, vz: 0.6 }); return; }
    this.burst(l.x, 0.2, 0.3, Math.round(16 * few), 3, SNOW, { up: 2, g: 9, size: 0.34, life: 0.8 }); loose({ x: l.x, y: 0.3, vx: this.st.V * 0.16, vy: 2, vz: 0.6 });
  }

  // ---------- every frame ----------
  frame(dt, g) {
    this.time += dt; const u = this.sky.u; u.t.value = this.time % 3600; u.size.value.set(this.w, this.h); if (!this.made || !g.S || this.made !== g.S.n) return this.draw();
    const x0 = along(this.st, g.tick); this.look3(dt, g, x0); this.glows.begin(); this.sleighs(dt, g); this.falling(dt, g); this.village(dt, g); this.flying(dt, g); this.guide(g); this.sparks(dt); this.glows.end(); this.dust.done();
    this.weather(dt); this.stepParticles(dt); this.draw(); this.labels(g); this.words(dt); this.placeFloaters(dt); this.adapt(dt); this.first = false;
  }
  /** One camera for everybody, looking a little ahead: whoever is alone on this screen is followed, for more it stands further back. */
  look3(dt, g, x0) {
    const tall = this.w < this.h, solo = g.own.length === 1, m = solo && g.men[g.own[0]], k = this.first ? 1 : 1 - Math.exp(-dt * 3.2), wantY = m ? clamp(m.y, 4, 15) : 8.6; this.mid = lerp(this.mid, wantY, k); this.fore = lerp(this.first ? (m ? m.x : 0) : this.fore, m ? m.x : 0.8, this.first ? 1 : 1 - Math.exp(-dt * 4));
    const lead = ease(g.lead), high = clamp((this.mid - 9) / 6, 0, 1), end = ease(g.end / 1.6), side = tall ? 0.6 : 0.24, tilt = tall ? 0.075 : 0.1, narrow = clamp((0.62 - this.w / this.h) * 1, 0, 0.2); this.back = (solo ? (tall ? 30.5 + narrow * 14 : 22) : tall ? 31 : 31.5) + high * (tall ? 2.6 : 4) + (1 - lead) * 9; this.side = side + (1 - lead) * 0.16;
    const nx = solo ? (tall ? -0.12 : -0.4) : tall ? -0.42 : -0.5, ny = tall ? -0.02 : 0.0, th = Math.tan((this.camera.fov * Math.PI) / 360), tw = th * this.camera.aspect, c = Math.cos(this.side), s = Math.sin(this.side), ct = Math.cos(tilt), st = Math.sin(tilt); this.fwd.set(s * ct, -st, -c * ct); this.rt.set(c, 0, s); this.up.set(s * st, ct, -c * st);
    this.at.set(x0 + (solo ? this.fore * 0.8 : 0.4), (tall ? (solo ? 7.4 : 7.9) : solo ? 7.7 : 9.6) + (this.mid - 8.6) * (solo ? (tall ? 0.42 : 0.6) : 0) + end * 2.4, 0); const p = this.camera.position; p.copy(this.at).addScaledVector(this.fwd, -this.back).addScaledVector(this.rt, -nx * this.back * tw).addScaledVector(this.up, -ny * this.back * th);
    this.shake = Math.max(0, this.shake - dt * 1.7); const j = this.shake * this.shake * 0.8; p.x += (Math.random() - 0.5) * j; p.y += (Math.random() - 0.5) * j; this.camera.up.set(0, 1, 0); this.look4 = (this.look4 || new T.Vector3()).copy(p).add(this.fwd); this.camera.lookAt(this.look4); this.camera.updateMatrixWorld();
    const u = this.sky.u; u.edge.value = 0.5 + Math.tan(tilt) / th / 2 - 0.004; u.px.value = p.x; this.ground.position.x = Math.floor(p.x / 40) * 40 + 60; this.sides.move(p.x);
    const mx = Math.round((this.at.x + (tall ? 5 : 9)) * 4) / 4; this.sun.target.position.set(mx, 5, 0); this.sun.position.copy(this.sunDir).add(this.sun.target.position); const reach = tall ? 15 : 21, sc = this.sun.shadow.camera; if (sc.right !== reach) { Object.assign(sc, { left: -reach, right: reach, top: 14, bottom: -14 }); sc.updateProjectionMatrix(); }
  }
  sleighs(dt, g) {
    const lead = ease(g.lead), end = g.end; for (const k of this.men) {
      if (!k) continue; const s = g.men[k.i]; k.root.visible = !!s; if (!s) { this.dust.put(k.slot, k.line, 0, 0, 0, 0, 0); continue; } const up = end * end * 1.5, x = s.wx - (1 - lead) * (9 + k.slot * 1.2) + end * end * 0.9, y = s.y + up + (1 - lead) * 3, z = k.z; k.root.position.set(x, y, z);
      const vy = this.first ? 0 : (y - (k.y0 === undefined ? y : k.y0)) / Math.max(dt, 0.004); k.y0 = y; k.tip = lerp(k.tip || 0, clamp(vy / this.st.V, -0.75, 0.75) * 0.72, 1 - Math.exp(-dt * 11)); k.spin = s.dizzy ? k.spin + dt * (6.6 - Math.min(3, k.spin * 0.45)) : k.spin > 0.02 ? (k.spin > 3.2 ? Math.min(6.2832, k.spin + dt * 8) % 6.2832 : k.spin * Math.exp(-dt * 6)) : 0;
      k.kick = Math.max(0, k.kick - dt * 5); k.shut = Math.max(0, k.shut - dt * 4); k.joy = Math.max(0, k.joy - dt); k.step += dt * (11 + this.st.V * 0.55) * (s.dizzy ? 1.7 : 1); k.root.rotation.set(Math.sin(this.time * 1.7 + k.i) * 0.05, 0, k.tip + (s.dizzy || k.spin ? -k.spin : 0) + k.kick * 0.09 + Math.sin(this.time * 2.3 + k.i * 2) * 0.02);
      k.body.position.set(k.shut ? Math.sin(this.time * 60) * 0.05 * k.shut : 0, Math.sin(this.time * 3.1 + k.i) * 0.05, 0); const q = k.u; q.run.value = k.step % 6.2832; q.swing.value = Math.sin(this.time * 4.4 + k.i) * 0.28 - k.tip * 1.1; q.nod.value = Math.sin(this.time * 3.1 + k.i) * 0.05 + (s.arm ? 0.16 : 0) - k.tip * 0.5; q.cheer.value = lerp(q.cheer.value, k.joy > 0 ? 1 + 0.12 * Math.sin(this.time * 16) : 0, 1 - Math.exp(-dt * 14));
      k.root.visible = !(s.safe && s.own && Math.sin(this.time * 38) > 0.45); if (s.dizzy) for (let n = 0; n < 3; n++) { const a = this.time * 6 + n * 2.1; this.glows.add(3, x - 0.6 + Math.cos(a) * 0.75, y + 1.5 + Math.sin(a * 0.5) * 0.1, z + Math.sin(a) * 0.6, 0.12, 0.12, 0xffe27a, 1); }
      if (s.cold) { this.glows.add(0, x - 1.5, y + 0.4, z + 0.5, 1.1, 1.1, 0x8fd8ff, 0.55); if (Math.random() < dt * 12) this.puff(x - 1.5 + Math.random(), y + 0.7, z + 0.5, 1, -0.6, 0.4, 0.7, 0.14, 0xe4f6ff, { drag: 0 }); }
      this.glows.add(0, x - 1.74, y + 0.86, z + 0.5, k.tape ? 0.5 : 0.95, k.tape ? 0.5 : 0.95, 0xffc86a, k.tape ? 0.25 : 0.62); this.glows.add(0, x + 2.08, y + 0.3, z + 0.3, 0.42, 0.42, 0xff5a4a, 0.6); this.ribbon(k, x - 1.9, y - 0.25, z, s, dt);
    }
  }
  /** Dust in the colour of whoever flies there, and gold when the series is long. */
  ribbon(k, x, y, z, s, dt) {
    const l = k.line, L = this.dust.len; if (this.first || (l.length && x - l[2] > 6)) l.length = 0; if (l.length < 4 || x - l[2] > 0.42) { l.unshift(x, y); if (l.length > L * 2) l.length = L * 2; } else { l[0] = x; l[1] = y; } const hot = s.row >= 3; this.dust.put(k.slot, l, l.length / 2, z - 0.1, k.ink, hot ? 0.6 : 0.42, k.tape ? 0.22 : k.mine ? 0.7 : 0.42);
    k.seen += dt * (k.tape ? 5 : k.mine ? 34 : 14) * (hot ? 1.5 : 1); while (k.seen > 1) { k.seen--; this.puff(x - Math.random() * 1.2, y + (Math.random() - 0.5) * 0.5, z + (Math.random() - 0.5) * 0.4, this.st.V * 0.25, (Math.random() - 0.5) * 1.2 - 0.3, 0, 0.5 + Math.random() * 0.6, 0.12 + Math.random() * 0.12, hot && Math.random() < 0.6 ? GOLD[k.seen > 0.5 ? 0 : 1] : Math.random() < 0.5 ? k.ink : 0xffffff, { glow: true, drag: 0.6, g: 0.8 }); }
  }
  /** Presents on their way down, and the ones that ended up somewhere they should not be. */
  falling(dt, g) {
    const live = this.gifts; for (const q of live) q.on = false; for (const f of g.falls) { if (f.done || f.now === undefined) continue; const s = f.now - f.e[1]; if (s < 0) continue; let q = live.find((o) => o.f === f); if (!q) { const k = this.men[f.i], o = makeGift(f.e[1] % 3, k ? k.ink : 0xffffff); q = { f, o, z: k ? k.z : 0, a: Math.random() * 6 }; this.scene.add(o); live.push(q); } q.on = true; const p = fallen(this.st, { x: f.e[2], y: f.e[3] }, s), far = clamp(s / 40, 0, 1); q.o.position.set(p.x, p.y, q.z * (1 - far)); q.o.rotation.set(s * 0.07, q.a + s * 0.05, s * 0.11); q.o.scale.setScalar(Math.min(1.25, 0.5 + s * 0.09)); this.glows.add(0, p.x, p.y, q.z * (1 - far) - 0.2, 0.85, 0.85, 0xffe9b0, 0.34); if (f.own && Math.random() < dt * 40) this.puff(p.x, p.y + 0.3, 0.1, this.st.V * 0.2, 0.4, 0, 0.5, 0.12, 0xffe9b0, { glow: true }); }
    for (let i = live.length - 1; i >= 0; i--) if (!live[i].on) { this.scene.remove(live[i].o); live.splice(i, 1); }
    const left = this.camera.position.x - 16; for (let i = this.loose.length - 1; i >= 0; i--) {
      const q = this.loose[i]; q.t += dt; if (q.crow !== undefined) { const a = this.air[q.crow]; if (!a || q.t > 4) { this.scene.remove(q.o); this.loose.splice(i, 1); continue; } q.o.position.set(a.root.position.x, a.root.position.y - 0.75, a.root.position.z); q.o.rotation.y += dt; continue; }
      if (q.x < left || q.t > 14) { this.scene.remove(q.o); this.loose.splice(i, 1); continue; } if (q.lie) continue; q.vy -= 15 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const s = this.soil(q.x, q.z) + 0.24; if (q.y < s) { const on = s > 0.3; q.y = s; q.vy = on ? 1.1 : Math.abs(q.vy) * 0.3; q.vx *= 0.72; if (on) q.vz += 5 * dt + 0.35; else q.vz *= 0.6; q.spin *= 0.8; if (!on && q.vy < 0.7) { q.lie = true; q.o.rotation.x = q.o.rotation.z = 0; } } q.o.position.set(q.x, q.y, q.z); if (!q.lie) { q.o.rotation.x += q.spin * dt; q.o.rotation.z += q.spin * 0.7 * dt; }
    }
  }
  village(dt, g) {
    const t = this.time, x0 = this.camera.position.x - 14, x1 = this.camera.position.x + 62, st = this.st, G = this.glows; for (const o of this.houses) {
      const h = o.h, on = h.x + h.w > x0 && h.x - h.w < x1; o.root.visible = on; if (!on) continue; o.lit = h.k === 'grump' ? 0.5 : lerp(o.lit, o.done ? 1 : 0, 1 - Math.exp(-dt * 5)); o.u.on.value = o.lit; o.u.t.value = t % 100; if (o.hop > 0) { o.hop = Math.max(0, o.hop - dt * 1.9); const a = 1 - o.hop, w = Math.sin(a * 15) * Math.exp(-a * 4.4); o.root.scale.set(1 - w * 0.05, 1 + w * 0.09, 1); } if (o.grr && t - o.grr < 1) o.root.rotation.z = Math.sin(t * 50) * 0.02 * (1 - t + o.grr); else o.root.rotation.z = 0;
      if (h.turn) o.root.userData.sails.rotation.z = (sails(h, g.tick) * Math.PI) / 180; if (o.lit > 0.05 && o.done) { G.add(2, h.x, 0.16, 3.4, h.w * 1.5, 2.7, 0xffb14a, 0.6 * o.lit); G.add(0, h.x, h.top * 0.4, 2.2, h.w * 1.5, h.top * 0.55, 0xffa040, 0.24 * o.lit); } if (h.stacks) for (const [a, b] of h.stacks) if (Math.random() < dt * 9) this.puff(a + (Math.random() - 0.5) * 0.6, b + 0.2, 0, 0.35, 2.7, 0, 2.1, 0.8, [0xfff1f4, 0xf3dfee, 0xe6d9f2][(Math.random() * 3) | 0], { grow: 0.9, drag: 0.25, a: 0.6 });
    }
    this.smoke += dt * 3.4; const puff = this.smoke > 1; if (puff) this.smoke--; for (const p of st.pots) {
      if (p.x < x0 || p.x > x1) continue; const b = this.beams.get(p.i); if (b) { b.t += dt; const e = Math.min(1, b.t * 6), wave = 0.85 + 0.15 * Math.sin(t * 3 + p.i); G.add(1, p.x, p.y - 0.35, 0.3, p.w * 1.5, (5.2 + Math.max(0, 1 - b.t * 1.6) * 5) * e, b.ink, 0.95 * e * wave); G.add(0, p.x, p.y + 0.1, 0.6, p.w * 2.1, p.w * 1.7, 0xffd98a, 0.75 * e); }
      else if (p.k === 'coal') { if (puff) this.puff(p.x, p.y + 0.1, 0, -0.5, 1.5, 0, 1.8, 0.5, 0x2c2838, { grow: 0.7, drag: 0.3, a: 0.75 }); } else { const beat = 0.5 + 0.5 * Math.sin(t * 3.4 + p.i * 1.7); G.add(0, p.x, p.y, 0.5, p.w * 1.7, p.w * 1.1, p.k === 'gold' ? 0xffc23d : 0xffa65a, (p.k === 'gold' ? 0.7 : 0.3) + 0.16 * beat); if (p.k === 'gold' && Math.random() < dt * 7) this.puff(p.x + (Math.random() - 0.5) * 2, p.y + Math.random() * 0.8, 0.9, 0, 0.7, 0, 0.8, 0.2, 0xffe08a, { glow: true }); if (puff) this.puff(p.x + (Math.random() - 0.5) * p.w, p.y + 0.1, -0.1, -0.35, 1.1, 0, 2, 0.34, 0xe9ecfb, { grow: 0.55, drag: 0.3, a: 0.5 }); }
    }
    for (const q of this.folk) { const on = q.f.x > x0 && q.f.x < x1; q.o.visible = on; if (!on) continue; const hit = t - q.hit, joy = t - q.joy; q.o.position.y = 0.1 + Math.abs(Math.sin(t * (joy < 2 ? 9 : 4) + q.f.i * 2)) * (joy < 2 ? 0.4 : 0.1); q.o.rotation.y = 0.2 + Math.sin(t * 2.2 + q.f.i) * 0.22; const w = hit < 0.5 ? Math.sin((hit / 0.5) * Math.PI) : 0; q.o.scale.set(1.15 * (1 + w * 0.3), 1.15 * (1 - w * 0.45), 1.15 * (1 + w * 0.3)); q.o.rotation.z = hit < 2 ? Math.sin(hit * 9) * 0.2 * (1 - hit / 2) : Math.sin(t * 5 + q.f.i) * 0.06; if (hit < 2) for (let n = 0; n < 3; n++) { const a = t * 7 + n * 2.1; G.add(3, q.f.x + Math.cos(a) * 0.55, 2.35, 1.2 + Math.sin(a) * 0.4, 0.1, 0.1, 0xffe27a, 1 - hit / 2); } }
    for (const { w, o } of this.wash) { o.visible = w.x1 > x0 && w.x0 < x1; if (o.visible) o.userData.cloth.rotation.x = Math.sin(t * 2.4 + w.x0) * 0.22 - 0.12; } const a0 = Math.floor(x0 / LANE); for (let k = a0; k < a0 + 4; k++) for (const l of this.sides.lamps) { const x = k * LANE + l; G.add(0, x, 3.05, 4, 1.5, 1.5, 0xffc46a, 0.7); G.add(2, x, 0.12, 4.5, 3.1, 2.4, 0xffb458, 0.42); }
    if (this.dom === undefined) this.dom = null;
  }
  flying(dt, g) {
    const t = this.time, x0 = this.camera.position.x - 14, x1 = this.camera.position.x + 62; for (const o of this.air) {
      const a = o.a, q = airAt(a, g.tick), r = o.root, on = q.x > x0 - 12 && q.x < x1 + 12; r.visible = on; if (!on) continue; const hit = t - o.hit; r.position.set(q.x, q.y, a.k === 'plane' ? -0.2 : 0);
      if (a.k === 'cloud') { const flick = hit < 0.5 ? Math.sin(t * 70) > 0 : Math.sin(t * 2.1 + a.i * 2) > 0.93; r.userData.bolt.visible = flick; r.position.y += Math.sin(t * 1.6 + a.i) * 0.12; const w = hit < 0.6 ? 1 + Math.sin((hit / 0.6) * Math.PI) * 0.16 : 1 + Math.sin(t * 2.4 + a.i) * 0.02; r.scale.set(w, w, w); r.rotation.x = 0.1; if (flick) this.glows.add(0, q.x, q.y - 1.1, 0.8, 3, 2.4, 0xbfd8ff, 0.8); if (Math.random() < dt * 9) this.puff(q.x + (Math.random() - 0.5) * 4, q.y - 0.8, 0.2, 0, -5, 0, 0.7, 0.1, 0xcfe0ff, { drag: 0, a: 0.8 }); }
      else if (a.k === 'plane') { r.userData.pr.rotation.x = t * 34; r.userData.t.value = t % 100; r.rotation.z = Math.sin(t * 1.7 + a.i) * 0.03 + (hit < 0.8 ? Math.sin(t * 24) * 0.12 * (1 - hit) : 0); } else { o.u.run.value = (t * (a.k === 'crow' ? 11 : 9)) % 6.2832; r.rotation.z = a.k === 'crow' && hit < 1 ? hit * 6.28 : Math.sin(t * 2 + a.i) * 0.06; r.rotation.y = a.k === 'crow' ? 0.35 : 0.12; }
    }
    for (const q of this.treats) { const { t: h, root } = q, gone = g.took.some((k) => k[0] === h.i); if (gone && !q.gone) q.gone = 1; const on = !q.gone && h.x > x0 && h.x < x1; root.visible = on; if (!on) continue; root.position.y = h.y + Math.sin(t * 1.9 + h.i) * 0.14; root.rotation.y = h.k === 'star' ? Math.sin(t * 1.4) * 0.6 : t * 0.5; this.glows.add(0, h.x, root.position.y, -0.6, 2.2, 2.2, h.k === 'star' ? 0x9fe4ff : 0xffb27a, 0.55 + 0.12 * Math.sin(t * 4)); if (Math.random() < dt * 8) this.puff(h.x + (Math.random() - 0.5) * 1.7, h.y + (Math.random() - 0.5) * 1.7, 0.6, 0, 0.4, 0, 0.8, 0.18, h.k === 'star' ? 0xffffff : 0xffe08a, { glow: true }); }
  }
  /** The dotted line: where the present would land if you let go of it now. Green when that is down a chimney. */
  guide(g) {
    for (const i of g.guides) { const s = g.men[i], st = this.st; if (!s) continue; const x = s.wx + TAIL, y = s.y - LOW, at = Math.floor(g.tick), l = land(st, at, x, y, wider(g.S.players[i].boost)), good = l.k === 'in' && st.pots[l.p].k !== 'coal', full = good && this.beams.has(l.p) && this.beams.get(l.p).own, ink = good && !full ? 0x6dff9a : 0xffffff, span = l.t - at, a = good && !full ? 1 : 0.5; for (let k = 1; k < DOTS; k++) { const p = fallen(st, { x, y }, (span * (k + ((this.time * 1.6) % 1))) / DOTS); this.glows.add(3, p.x, p.y, 0.25, 0.1, 0.1, ink, a * 0.85); } this.glows.add(4, l.x, l.y + 0.16, 0.2, good ? 1.45 : 0.8, good ? 1.1 : 0.6, ink, a * (0.8 + 0.2 * Math.sin(this.time * 12))); if (good && !full) this.glows.add(0, l.x, l.y + 0.2, 0.7, 2, 1.6, 0x5dff8a, 0.75); } }
  sparks(dt) { for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]; r.t += dt; if (r.t > 0.55) { this.rings.splice(i, 1); continue; } const f = r.t / 0.55, w = r.w * (0.25 + 0.75 * Math.sqrt(f)); this.glows.add(4, r.x, r.y + 0.1, 0.4, w, w * (r.flat ? 0.8 : 1), r.ink, (1 - f) * 1.1); } }
  weather(dt) { this.flakes += dt * (this.look === LOOKS[2] ? 26 : 13); const p = this.camera.position; while (this.flakes > 1) { this.flakes--; const d = 7 + Math.random() * 22, a = (Math.random() - 0.5) * 0.9 + this.side + 0.12; this.puff(p.x + Math.sin(a) * d + 2, p.y + (Math.random() - 0.15) * d * 0.5, p.z - Math.cos(a) * d, 2.2 - Math.random() * 2, -1.3 - Math.random(), 0, 4.5, 0.08 + Math.random() * 0.08, 0xffffff, { drag: 0, a: 0.85 }); } }
  /** What you earned comes along with you for a while, and stays on the screen. */
  words(dt) { const m = this.metres(); for (const f of this.floaters) { f.x += this.st.V * dt * 0.72; this.at2.set(f.x, f.y, f.z).project(this.camera); const x = ((this.at2.x + 1) * this.w) / 2, edge = f.el.classList.contains('dr-word') ? 116 : 34; if (x < edge) f.x += (edge - x) * m.x; } }
  /** Names of sleighs side by side go above each other, but not in a tower: ours first, and at most three. */
  labels(g) { const done = (this.lines = this.lines || []); done.length = 0; this.crowd = this.men.reduce((n, k) => n + (k && !k.tape ? 1 : 0), 0) > 4; for (const k of this.men) if (k && k.mine) this.label(k, g, done); for (const k of this.men) if (k && !k.mine) this.label(k, g, done); }
  label(k, g, done) {
    const s = g.men[k.i], own = k.mine && g.own.length === 1, rest = own && g.tick > 150 && !this.crowd, says = k.em.classList.contains('on'), p = k.root.position, hide = () => { k.tag.style.display = 'none'; }; if (this.hideTags || !s || (rest && !says)) return hide(); k.tag.classList.toggle('quiet', rest); k.tag.classList.toggle('me', own && this.crowd); // among many sleighs your own keeps its name, on a white label
    this.at2.set(p.x - 0.6, p.y + 2.05, p.z).project(this.camera); if ((1 - Math.abs(this.at2.x)) * this.w < 68) return hide(); let up = 2.05, sx = (this.at2.x * this.w) / 2, sy = (-this.at2.y * this.h) / 2, steps = 0; const m = this.metres().y, wide = 16 + k.tag.firstChild.textContent.length * 4.4;
    for (let n = 0; n < done.length; n += 3) if (Math.abs(done[n] - sx) < done[n + 2] + wide && Math.abs(done[n + 1] - sy) < 15) { if (++steps > 2 && !says) return hide(); up += (sy - done[n + 1] + 15.5) * m; sy = done[n + 1] - 15.5; n = -3; } if (this.h / 2 + sy < (this.bar || 0) + 10) return hide(); done.push(sx, sy, wide); this.place(k.tag, p.x - 0.6, p.y + up, p.z);
  }
}
