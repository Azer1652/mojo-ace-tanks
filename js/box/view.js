// The picture of Silent Fight: a ring on the table in a full hall, two boxers of clay and
// a penguin. On a phone that lies flat between two players it is drawn twice, once for
// each of them, the right way up and with their own boxer on the left.
import * as T from '../../vendor/three.min.js';
import { Scene3D, lerp } from '../scene.js';
import { COLORS, css, bake, shared, shotModel } from '../models.js';
import { toy } from '../toys.js';
import { Figure, posed, mix, piece, shape, clay } from './figure.js';
import { MEN } from './men.js';
import { MOVES, wind, paused } from './sim.js';

const FAR = 15, TURN = 0.5, GAP = 1.42; // how far away the camera is; how much boxers turn towards it; half the distance between them
const HIGH = 4.5, WIDE = 5.6; // what must fit in the picture
const REACH = 3.1; // how far from the middle a boxer can be driven
const SOFT = { idle: 0.07, rise: 0.06, win: 0.09 }; // how fast the last pose melts into this one, in seconds; whatever a button does, or a glove, is quicker
const BANGS = { jab: ['BIFF!', 'POW!', 'TOK!', 'BAM!'], wallop: ['KAPOW!', 'WALLOP!', 'BONK!'] }, RED = '#ff5a36', YELLOW = '#ffc53a', BLUE = '#7fd0ff', LILAC = '#c77dff';
const RZ = 4;
const rnd = (a, b) => a + Math.random() * (b - a), v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const part = (dt, soft) => 1 - Math.exp(-dt / soft); // of the way to go, however many pictures a second this phone draws
const HANDY = [['cane', 'cane', 0.62, [0, -0.3, -0.1], [Math.PI, 0, 0]], ['rock', 'rock', 1.2, [0, -0.45, -0.1], null], ['tinsel', 'tinselwrap', 0.45, [0, -0.45, 0], null], ['pepper', 'shaker', 1.1, [0, -0.5, -0.1], [Math.PI, 0, 0]], ['lights', 'lightwrap', 0.45, [0, -0.45, 0], null]]; // what they hold behind their back
const CRUMBS = { santa: ['#ffffff', '#dd2a2c'], mrs: ['#c98a4b', '#e0a868', '#fff6e2'], snowman: ['#ffffff', '#dcecff'], nut: ['#a8703f', '#ffbe3d'], ginger: ['#bd743a', '#a05d2b', '#fffaf0'], turkey: ['#7a4a2c', '#9d6538', '#e8c896'], deer: ['#a4693a', '#d9ab7a'], yeti: ['#eef6ff', '#c2d9f0'] };

const TOLD = { cane: 'HOOKED!', poke: 'POKE!', rock: 'CLONK!', tinsel: 'GIFT WRAPPED!', pepper: 'PEPPER!', pudding: 'LOADED!', wedgie: 'WEDGIE!', lights: 'BZZZZT!' };
/** Words that burst out of a punch, as in a comic. */
const words = new Map();
function word(text, fill, edge = '#2b1220') {
  const k = text + fill; if (words.has(k)) return words.get(k); const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 512; c.height = 256; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  let size = 150; const face = () => { g.font = `${size}px Lilita, "Arial Black", sans-serif`; }; face(); while (g.measureText(text).width > 440 && size > 40) { size -= 8; face(); }
  g.translate(256, 132); g.rotate(-0.07); g.lineWidth = 34; g.strokeStyle = edge; g.strokeText(text, 0, 0); g.lineWidth = 14; g.strokeStyle = '#fff8ea'; g.strokeText(text, 0, 0); const q = g.createLinearGradient(0, -60, 0, 60); q.addColorStop(0, '#fff3b0'); q.addColorStop(0.45, fill); q.addColorStop(1, fill); g.fillStyle = q; g.fillText(text, 0, 0);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; words.set(k, t); return t;
}
function canvas(size) {
  const c = document.createElement('canvas'); c.width = size; c.height = Math.round(size * 0.68); const g = c.getContext('2d'), w = c.width, h = c.height, gr = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * 0.6); gr.addColorStop(0, '#f3e6cc'); gr.addColorStop(1, '#cdb48f'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.07; for (let k = 0; k < 900; k++) { g.fillStyle = k % 2 ? '#5b3a1e' : '#ffffff'; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 26, 1); } g.globalAlpha = 0.1; g.fillStyle = '#7a4a2a'; for (let k = 0; k < 14; k++) { g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 10 + Math.random() * 40, 6 + Math.random() * 16, Math.random() * 3, 0, 7); g.fill(); }
  g.globalAlpha = 1; g.strokeStyle = '#b3282d'; g.lineWidth = w * 0.012; g.strokeRect(w * 0.035, h * 0.05, w * 0.93, h * 0.9); g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.27, h * 0.36, 0, 0, 7); g.stroke();
  g.fillStyle = '#b3282d'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${Math.round(w * 0.105)}px Lilita, sans-serif`; g.fillText('SILENT', w / 2, h * 0.41); g.fillText('FIGHT', w / 2, h * 0.59); g.font = `${Math.round(w * 0.04)}px serif`; g.fillText('❄', w / 2, h * 0.24); g.fillText('❄', w / 2, h * 0.76);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}

export class View extends Scene3D {
  constructor(canvasEl, tags) {
    super(canvasEl, tags, { reach: 9, near: 1, far: 120 }); this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.normalBias = 0.05; Object.assign(this.sun.shadow.camera, { near: 1, far: 60 });
    this.mine = new Set(); this.leaders = new Set(); this.men = []; this.loose = []; this.pops = []; this.air = new Map(); this.halves = [{ x: 0, y: 0, w: 1, h: 1 }]; this.age = 0; this.zoom = 1; this.soon = []; this.pace = 0.0185; this.nose = v3(); this.at = 0; this.held = 0;
    this.stage = new T.Group(); this.hall = new T.Group(); this.scene.add(this.stage, this.hall, this.sun.target); this.partMesh.removeFromParent(); this.stage.add(this.partMesh);
    this.mood({ sun: 0xffe9c8, sunI: 3.1, sky: 0xffdcc0, ground: 0x6a4058, hemi: 1.15, dir: [-5, 17, 12], bg: ['#5b2f43', '#1f1024'], glow: ['#ffb04a', '#ff6b3d', '#ffd98a', '#7fd0ff', '#8dff9a'], lamp: ['#ffe2a8'] }); this.bright = { sun: this.sun.intensity, hemi: this.hemi.intensity };
    this.build();
  }
  soil() { return 0.02; }
  build() {
    const add = (m, x, y, z, turn = 0, shade = true) => { m.position.set(x, y, z); m.rotation.y = turn; m.castShadow = shade; m.receiveShadow = true; this.hall.add(m); return m; }, toyed = (n, hex) => new T.Mesh(toy(n, hex), shared);
    add(toyed('ring-base'), 0, 0, 0, 0, false); const floor = add(new T.Mesh(new T.PlaneGeometry(12.6, 8.6).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: canvas(1024), roughness: 0.85 })), 0, 0.004, 0, 0, false); floor.receiveShadow = true; this.floor = floor;
    add(toyed('ring-post', 0xe0342f), -6, 0, -RZ, Math.PI); add(toyed('ring-post', 0x3f9ff0), 6, 0, -RZ, Math.PI / 2); add(toyed('ring-long'), 0, 0, -RZ); add(toyed('ring-short'), -6, 0, 0, Math.PI / 2); add(toyed('ring-short'), 6, 0, 0, Math.PI / 2);
    // The hall: a floor, and rows of fans who cannot sit still.
    add(new T.Mesh(new T.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: 0x4a2738 })), 0, -1.46, -6, 0, false); for (let r = 0; r < 6; r++) add(new T.Mesh(new T.BoxGeometry(34, 0.9, 1.7), new T.MeshLambertMaterial({ color: r % 2 ? 0x5a2f40 : 0x6b3a48 })), 0, -1.35 + r * 0.62, -7.6 - r * 1.7, 0, false);
    const kinds = ['elf', 'penguin', 'snow', 'bear'], seats = []; for (let r = 0; r < 6; r++) for (let k = 0; k < 15; k++) seats.push([-13 + k * 1.86 + (r % 2) * 0.9 + rnd(-0.15, 0.15), -0.9 + r * 0.62, -7.5 - r * 1.7, Math.random() * 6]);
    this.fans = []; const paints = [0xe0342f, 0x2fa35a, 0xf5b52a, 0x3f9ff0, 0x9a5be0, 0xff7d2b, 0x35cfc0, 0xff74b1]; seats.sort(() => Math.random() - 0.5);
    for (let j = 0; j < 8; j++) { const own = seats.filter((_, k) => k % 8 === j), m = new T.InstancedMesh(toy('crowd-' + kinds[j % 4], paints[j]), shared, own.length); m.frustumCulled = false; this.hall.add(m); this.fans.push({ m, own }); }
    this.wild = 0; this.cheerUp(0); this.trim(add, toyed);
    // The penguin.
    const p = (this.ref = { g: new T.Group(), head: new T.Group(), wings: [], x: 0, yaw: 0, prop: null }), part = (n) => piece(n, 0xffffff); p.body = part('ref-body'); p.head.position.y = 1.16; p.head.add(part('ref-head')); p.g.add(p.body, p.head); p.g.scale.setScalar(1.12); this.stage.add(p.g); p.stand = new T.Mesh(toy('present2', 0x2fa35a), shared); p.stand.scale.set(0.82, 0.42, 0.82); p.high = 0.52; p.stand.castShadow = p.stand.receiveShadow = true; this.stage.add(p.stand);
    for (const d of [-1, 1]) { const w = part('ref-wing'), s = new T.Group(); s.position.set(d * 0.52, 0.95, 0); s.add(w); p.g.add(s); p.wings.push(s); }
    this.spots = Array.from({ length: 5 }, () => { const m = new T.Mesh(new T.SphereGeometry(0.09, 8, 6), new T.MeshBasicMaterial({ color: 0xffe27a })); m.visible = false; this.stage.add(m); return m; }); // stars around a sore head
  }

  /** What hangs and stands at the back of the hall. */
  trim(add, toyed) {
    for (const d of [-1, 1]) { const t = add(toyed('xmas'), d * 9.5, 1.6, -18, d); t.scale.setScalar(1.5); t.castShadow = false; }
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1024; c.height = 256; const f = g.createLinearGradient(0, 0, 0, 256); f.addColorStop(0, '#c9302b'); f.addColorStop(1, '#7d1518'); g.fillStyle = f; g.fillRect(0, 0, 1024, 256); g.strokeStyle = '#ffd98a'; g.lineWidth = 14; g.strokeRect(16, 16, 992, 224); g.font = '128px Lilita, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff6e2'; g.fillText('SILENT FIGHT', 512, 136);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const s = new T.Mesh(new T.PlaneGeometry(11, 2.75), new T.MeshBasicMaterial({ map: t, color: 0xd8c8c8 })); s.position.set(0, 9.4, -16); this.hall.add(s);
    // Strings of lamps from side to side, and two beams of light on the ring.
    const at = []; for (const [y, z, sag] of [[8.4, -9, 2.4], [12.9, -10, 2.2]]) for (let k = -14; k <= 14; k++) at.push([k * 0.95, y - sag * (1 - (k / 14) ** 2), z]);
    for (let k = 0; k < 40; k++) { const q = (k / 40) * 27.5, [x, y] = q < 11 ? [q - 5.5, 10.8] : q < 13.75 ? [5.5, 10.8 - (q - 11)] : q < 24.75 ? [5.5 - (q - 13.75), 8.05] : [-5.5, 8.05 + (q - 24.75)]; at.push([x, y, -15.9]); }
    const m = new T.InstancedMesh(new T.SphereGeometry(0.16, 7, 5), new T.MeshBasicMaterial({ color: 0xffffff }), at.length), o = new T.Object3D(), hues = ['#ffd98a', '#ff6b4a', '#8dff9a', '#7fd0ff', '#ff9ad0']; at.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, new T.Color(hues[i % 5])); }); m.frustumCulled = false; this.hall.add(m); this.lamps = m;
    const beam = new T.CylinderGeometry(0.35, 3.4, 13, 24, 1, true).translate(0, -6.5, 0), glow = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying float h;varying float e;void main(){h=-position.y/13.;vec3 n=normalize(normalMatrix*normal);e=abs(n.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float h;varying float e;void main(){gl_FragColor=vec4(vec3(1.,.9,.68)*pow(1.-h,1.4)*e*e*.34,1.);}' });
    this.beams = [-1, 1].map((d) => { const b = new T.Mesh(beam, glow); b.position.set(d * 5.2, 13, -3.4); b.rotation.z = -d * 0.38; b.renderOrder = 6; this.hall.add(b); return b; });
  }

  // ---------- who is in the ring ----------
  /** two: [{ man, color }, ...]: the boxers, or only one who is being admired. seats: [{ id, man, color, name }]: who is watching. */
  fight(two, seats = []) {
    for (const k of this.men) k.fig.dispose(); for (const l of this.loose.splice(0)) l.m.removeFromParent(); for (const p of this.pops.splice(0)) p.s.removeFromParent(); for (const a of this.air.values()) a.m.removeFromParent(); this.air.clear(); this.parts = [];
    this.men = two.map((p) => { const fig = new Figure(p.man, p.color); this.stage.add(fig.root); return { fig, man: fig.man, color: COLORS[p.color % 8].hex, act: '', since: 0, yaw: 0, spin: 0, lift: 0, x: 0, extra: {}, trick: '', gone: false }; });
    this.done = null; this.dark = 0; this.held = 0; this.zoom = 1; this.at = 0; this.mid = undefined; if (two.length > 1) this.prepare(two); this.ref.prop && this.ref.prop.removeFromParent(); this.ref.prop = null; this.ref.what = '';
    for (const s of this.seats || []) { s.m.removeFromParent(); s.sign.material.dispose(); }
    // Whoever is waiting sits right behind the ropes.
    this.seats = seats.slice(0, 6).map((p, i) => {
      const m = MEN[p.man] || MEN.santa, hex = COLORS[p.color % 8].hex, at = [0, m.neck, 0], parts = [[shape(`${p.man}-body`, hex), hex], [shape(`${p.man}-head`, hex), hex, at], [shape('eyes-open', hex, m.lid), hex, [0, m.neck + m.eyes[0], -m.eyes[1]], undefined, m.eyes[2]]];
      if (m.mouth) parts.push([shape('mouth-grin', hex), hex, [0, m.neck + m.mouth[0], -m.mouth[1]], undefined, m.mouth[2]]); if (p.man === 'santa') parts.push([shape('santa-hat', hex), hex, [0, m.neck + 0.8, 0.03], [0.12, 0.4, 0]]); if (m.nose) parts.push([shape('deer-nose', hex), hex, [0, m.neck + m.nose[0], -m.nose[1]]]); if (m.jaw) parts.push([shape('nut-jaw', hex), hex, [0, m.neck + m.jaw[0], m.jaw[1]]]);
      const mesh = new T.Mesh(bake(parts), clay), n = Math.min(6, seats.length); mesh.scale.setScalar(0.82); const x = n < 4 ? [[2.7], [-2.7, 2.7], [-2.9, 2.9, 0]][n - 1][i] : (i - (n - 1) / 2) * 1.75; mesh.position.set(x, -0.5, -5.7); mesh.rotation.y = Math.PI - x * 0.05; this.hall.add(mesh); const sign = new T.Sprite(new T.SpriteMaterial({ map: word(p.name, css(COLORS[p.color % 8].hex)), transparent: true })); sign.scale.set(2.3, 1.15, 1); sign.position.y = m.neck + 2.15; mesh.add(sign); return { m: mesh, sign, id: p.id, y: -0.5 };
    });
  }

  // ---------- things that happen ----------
  /** A word next to boxer w. */
  pop(text, color, w, big = 1, up = 3.1) { const k = this.men[w], x = k ? k.x : 0; this.popAt(text, color, x + (w ? 0.35 : -0.35), up + rnd(-0.2, 0.3), big); }
  popAt(text, color, x, y, big = 1, life = 0.95) { if (this.hideTags) return; const s = new T.Sprite(new T.SpriteMaterial({ map: word(text, color), transparent: true, depthTest: false })); s.renderOrder = 8; if (this.halves.length > 1) { y = Math.min(y, 3.1); big *= 0.8; } s.position.set(x, y, 0.4); s.scale.set(0.01, 0.01, 1); this.stage.add(s); this.pops.push({ s, t: 0, life, big, x, y }); while (this.pops.length > 6) this.pops.shift().s.removeFromParent(); }
  /** No more words, for the next one matters. */
  wipe() { for (const p of this.pops.splice(0)) p.s.removeFromParent(); }
  jolt(size) { this.shake = Math.max(this.shake, size); this.held = Math.max(this.held, size * 0.22); }
  /** Bits of clay, snow, stuffing or fur fly off boxer w. */
  crumbs(w, n, speed, up = 2.1) { const k = this.men[w]; if (k) this.burst(k.x, up, 0, n, speed, CRUMBS[k.man], { size: 0.13, g: 14, life: 1.1, up: 1.5, drag: 0.6 }); }
  /** The fight has news. e: what sim.js says. */
  news(e) {
    const w = e.w, o = 1 - w, K = this.men[w], O = this.men[o]; if (this.men.length < 2) return;
    const face = O ? O.x : 0, star = (n, s) => this.burst(face, 2.35, 0.2, n, s, ['#fff3b0', '#ffd23f', '#ffffff'], { size: 0.16, glow: true, life: 0.35, drag: 3 });
    switch (e.e) {
      case 'hit': {
        const strong = e.a === 'wallop' || e.pudding; star(strong ? 16 : 7, strong ? 11 : 7); this.crumbs(o, strong ? 16 : 5, strong ? 6 : 3.5); this.jolt(strong ? 0.5 : 0.16); this.wild = Math.min(1, this.wild + (strong ? 0.4 : 0.12)); O.extra = {};
        const t = e.pudding ? 'SPLAT!' : e.how === 'counter' ? 'GOTCHA!' : e.how === 'smash' ? 'CRUNCH!' : e.how === 'weak' ? 'puff' : e.how === 'open' ? 'SMACK!' : strong ? BANGS.wallop[e.k % 3] : BANGS.jab[e.k % 4]; this.pop(t, strong ? RED : e.how === 'weak' ? '#b8c4d8' : YELLOW, o, strong ? 1.25 : e.how === 'weak' ? 0.6 : 0.85);
        if (e.pudding) this.burst(face, 2.4, 0.2, 22, 6, ['#5d3119', '#41200f', '#fffaf0'], { size: 0.2, g: 14, life: 1.2 }); break;
      }
      case 'blocked': star(5, 4); this.popAt('BLOCKED', BLUE, (K.x + O.x) / 2, 3.2, 0.75); this.jolt(0.08); break;
      case 'miss': this.pop('WHOOSH', '#cfd8ea', w, 0.65); break;
      case 'trick': this.trick(e, w, o); break;
      case 'caught': this.wipe(); if (e.n < 3) this.popAt(['', 'CHEATER!', 'LAST WARNING!', 'OUT!'][Math.min(3, e.n)], '#ff4a3c', K.x, 3.5, 1.15, 1.4); this.ref.slap = { w, t: 0 }; this.wild = 1; break;
      case 'snow': this.burst(K.x, 2.5, 0.2, 16, 4, ['#ffffff', '#dcecff'], { size: 0.2, g: 12, life: 0.8 }); this.pop('SPLOSH!', '#bfe6ff', w, 0.7); break;
      case 'achoo': this.pop('ACHOO!', '#ffd23f', w, 0.95); this.burst(K.x + (w ? -0.6 : 0.6), 2.2, 0.2, 10, 3, ['#d43a2a', '#fff6e2'], { size: 0.1, g: 3, life: 0.7 }); break;
      case 'down': { const k = this.men[w]; this.jolt(0.7); this.wild = 1; if (e.n < 3) { this.wipe(); this.pop(['', 'DOWN!', 'DOWN AGAIN!'][e.n], '#ff5a36', w, 1.3, 3.4); } this.crumbs(w, 26, 7); this.comeApart(k, w, false); break; }
      case 'rise': this.wipe(); this.together(this.men[w]); this.zoom = 1; this.pop('UP AGAIN!', '#8dff9a', w, 1); break;
      case 'count': if (e.n < 10) this.popAt(String(e.n), '#fff3b0', this.ref.x, 3.5, 1.1, 0.7); break;
      case 'box': this.popAt('BOX!', '#8dff9a', 0, 3.4, 1.1); break;
      case 'end': this.over(e); break;
    }
  }
  trick(e, w, o) {
    const K = this.men[w], O = this.men[o], side = w ? -1 : 1; O.trick = e.trick; this.wild = Math.min(1, this.wild + 0.6); this.jolt(0.4);
    this.pop(TOLD[e.trick], LILAC, e.trick === 'pudding' ? w : o, 1.25);
    if (e.trick === 'pepper') this.burst(O.x - side * 0.3, 2.5, 0.2, 40, 2.6, ['#d43a2a', '#5b2b20', '#e8c896'], { size: 0.09, g: 1.5, life: 1.5, drag: 1.5 }); else if (e.trick === 'rock') { this.burst(O.x, 2.5, 0.2, 26, 6, ['#ffffff', '#dcecff', '#8388a6'], { size: 0.17, g: 14, life: 1 }); this.throwOff('rock', O.x, 2.6, side * 3, 5); } else if (e.trick === 'lights') this.zap = { w: o, t: 0.75 }; else if (e.trick === 'pudding') this.burst(K.x, 1.9, 0.3, 12, 2, ['#5d3119', '#fffaf0'], { size: 0.12, g: 8 }); else this.crumbs(o, 12, 5);
  }
  /** Something small that flies off and rolls away. */
  throwOff(name, x, y, vx, vy) { const m = piece(name, 0xffffff); m.position.set(x, y, 0.2); this.stage.add(m); this.loose.push({ m, vx, vy, vz: rnd(-1, 1), rx: rnd(-6, 6), rz: rnd(-8, 8), r: 0.2, die: 4 }); }

  // ---------- falling to pieces ----------
  /** Takes a piece off a figure and lets it fly. home: it can be put back later. */
  off(k, m, vx, vy, r, home = true) { if (k.fig.gone && k.fig.gone.has(m)) return; (k.fig.gone || (k.fig.gone = new Map())).set(m, { parent: m.parent, p: m.position.clone(), q: m.quaternion.clone(), s: m.scale.clone() }); this.stage.updateMatrixWorld(true); this.stage.attach(m); const l = { m, k, vx, vy, vz: rnd(-0.6, 1.2), rx: rnd(-7, 7), rz: rnd(-9, 9), r, home }; this.loose.push(l); return l; }
  /** Puts everything back where it belongs. Snowmen and gingerbread are used to it. */
  together(k) { if (!k || !k.fig.gone) return; for (const [m, h] of k.fig.gone) { h.parent.add(m); m.position.copy(h.p); m.quaternion.copy(h.q); m.scale.copy(h.s); } this.loose = this.loose.filter((l) => l.k !== k); k.fig.gone = null; this.burst(k.x, 2, 0.2, 14, 3, ['#ffffff', '#ffe27a'], { size: 0.14, glow: true, life: 0.5 }); }
  comeApart(k, w, all) {
    const f = k.fig, d = w ? 1 : -1; // away from the other one
    if (k.man === 'snowman') this.off(k, f.head, d * 2.2, 8.5, 0.45); else if (k.man === 'ginger') { this.off(k, f.arms[0].s, d * 3, 7, 0.2); if (all) { this.off(k, f.arms[1].s, -d * 2.4, 8, 0.2); this.off(k, f.head, d * 1.2, 9.5, 0.4); for (const [i, q] of f.legs.entries()) this.off(k, q, d * (i ? 3.4 : -1.6), 5, 0.2); } } else if (k.man === 'santa') { if (f.hat) this.off(k, f.hat, d * 1.4, 7, 0.2); } else if (k.man === 'nut') { if (all) this.off(k, f.jaw, d * 1.8, 6.5, 0.15); } else if (k.man === 'turkey') this.burst(k.x, 1.8, 0.2, 40, 6, ['#7a4a2c', '#9d6538', '#fffaf0', '#e8c896'], { size: 0.2, g: 5, life: 2, drag: 1.6 });
  }
  /** The end of a bout: { w, how }. Everyone goes in their own way. */
  over({ w, how }) {
    if (this.done) return; const L = this.men[1 - w]; this.done = { w, how, t: 0, step: 0 }; this.wild = 1; if (how === 'bell') { this.popAt('DING DING!', '#ffd23f', 0, 3.6, 1.2, 1.5); return; }
    this.jolt(1); if (how === 'cards') { this.popAt('DISQUALIFIED!', '#ff4a3c', 0, 3.8, 1.4, 2.4); return; }
    this.wipe(); this.popAt('K.O.!', '#ff5a36', this.at, 3.7, 1.6, 1.5); this.burst(L.x, 2.2, 0.2, 36, 11, ['#fff3b0', '#ffd23f', '#ffffff'], { size: 0.2, glow: true, life: 0.6, drag: 2 }); this.crumbs(1 - w, 40, 9); if (L.man !== 'yeti' && L.man !== 'turkey') this.comeApart(L, 1 - w, true);
  }
  /** How the loser goes, t seconds after the last punch. → a pose, or null to leave it to the usual one */
  exit(k, w, t) {
    const d = w ? 1 : -1, D = this.done, once = (n, at) => D.step < n && t >= at && (D.step = n), flat = (o = {}) => mix(posed({ act: 'down', t: 33, meter: 0 }, 33, 0), { ...k.fig.now, ...o }, 0); let p = null;
    if (D.how === 'cards') { // over the ropes, by order of the penguin
      const q = clamp((t - 0.9) / 1.1, 0, 1); p = posed({ act: 'slap' }, 20, t); if (t > 0.9) { k.spin = q * 14; k.lift = Math.sin(q * 2.2) * 5.5; k.away = d * q * 9; if (once(1, 1.95)) this.gone(k); } return p;
    }
    if (D.how === 'bell') { p = posed({ act: 'idle' }, 0, t, { tired: true }); p.hx = 0.6; return p; }
    switch (k.man) {
      case 'santa': { // up through the roof, and back again some time later
        if (t < 0.35) return null; const q = clamp((t - 0.35) / 2, 0, 1); k.lift = q < 1 ? Math.sin(q * Math.PI) * 13 : Math.abs(Math.sin((t - 2.35) * 7)) * Math.max(0, 0.9 - (t - 2.35) * 0.9); p = flat({}); if (q < 1) { p = { ...p, fall: 0.2, l: 2.4 + Math.sin(t * 22), r: 2.4 - Math.sin(t * 22), a: Math.sin(t * 20), b: -Math.sin(t * 20) }; k.spin = q * Math.PI * 4; } else { k.spin = 0; p.sq = 1 - k.lift * 0.1; } if (once(1, 2.35)) { this.jolt(0.9); this.popAt('BOING!', '#ffd23f', k.x, 2.4, 1.2); this.burst(k.x, 0.3, 0.2, 24, 5, ['#f3e6cc', '#ffffff'], { size: 0.24, life: 0.8 }); } return p;
      }
      case 'mrs': { const q = clamp(t / 2.3, 0, 1); k.spin = (1 - (1 - q) * (1 - q)) * Math.PI * 12; if (q < 1) { if (Math.random() < this.dt * 8) this.burst(k.x, 1.9, 0, 2, 6, CRUMBS.mrs, { size: 0.17, g: 13, life: 1.3 }); p = posed({ act: 'win' }, 0, t); p.l = p.r = 1.6; p.lo = p.ro = 1.5; p.up = 0; p.tilt = Math.sin(t * 11) * 0.12; return p; } k.spin = 0; return flat({}); }
      case 'snowman': { p = posed({ act: 'idle' }, 0, t); const h = k.fig.head, arms = (up, out) => { p.l = p.r = up; p.lo = p.ro = out; p.le = p.re = 0.35; p.twist = 0; };
        if (t < 1.9) { arms(1.3, 0.6); p.l += Math.sin(t * 6) * 0.5; p.r -= Math.sin(t * 6) * 0.5; p.twist = Math.sin(t * 3) * 0.7; } else if (t < 3.3) { // he feels around for his head, finds it, and puts it on. Backwards.
          if (once(1, 1.9)) { this.loose = this.loose.filter((l) => l.m !== h); this.from = { p: h.position.clone(), q: h.quaternion.clone() }; } const q = clamp((t - 2) / 1.1, 0, 1), up = q * q * (3 - 2 * q), f = this.from; arms(lerp(0.4, 2.7, up), 0.25); p.lean = 0.9 * (1 - up) * Math.min(1, (t - 1.9) * 6);
          if (f && k.fig.gone) { const y = MEN.snowman.hip + MEN.snowman.neck; h.position.set(lerp(f.p.x, k.x, up), lerp(f.p.y, y + 0.35, up) - Math.max(0, q - 0.9) * 3.5, lerp(f.p.z, 0, up)); h.quaternion.slerpQuaternions(f.q, new T.Quaternion().setFromEuler(new T.Euler(0, this.facing(w) + Math.PI, 0)), up); }
        } else { if (once(2, 3.3)) { k.fig.backwards = true; this.together(k); this.popAt('PLOP', '#bfe6ff', k.x, 3.3, 0.9); } arms(0.7, 1.1); p.le = p.re = 1.2; p.hz = Math.sin(t * 3) * 0.25; p.hy = 0; } return p; }
      case 'nut': { p = posed({ act: 'tied' }, 0, 0); p.tilt = p.hy = p.up = 0; if (t < 1.3) { p.tilt = Math.sin(t * 30) * 0.06 * (1 + t); return p; } const q = clamp((t - 1.3) / 0.6, 0, 1); p.fall = q * q; if (once(1, 1.9)) { this.jolt(0.8); this.popAt('CRACK!', '#ffbe3d', k.x, 2.2, 1.1); this.crumbs(w, 26, 6, 0.6); } return p; } // like a plank
      case 'ginger': return t < 0.5 ? null : flat({});
      case 'turkey': { if (once(1, 0.75)) { this.gone(k); this.burst(k.x, 1.6, 0.2, 90, 8, ['#7a4a2c', '#9d6538', '#fffaf0', '#e8c896', '#fff6e2'], { size: 0.26, g: 4, life: 2.4, drag: 1.8 }); this.fireball(k.x, 1.4, 0.3, 1.9, 0xffb040, 0.6); this.jolt(1); this.popAt('DINNER!', '#ffc53a', k.x, 3.2, 1.3, 1.8); const m = new T.Mesh(toy('turkey-roast'), shared); m.position.set(k.x, 3, 0); m.castShadow = true; m.scale.setScalar(0.95); this.stage.add(m); this.loose.push({ m, vx: 0, vy: 2, vz: 0, rx: 0, rz: 0, r: 0.02, still: true }); } return t < 0.75 ? posed({ act: 'tied' }, 0, t * 3) : null; }
      case 'deer': { this.dark = t > 0.3 && t < 2.2 ? 1 : 0; if (k.fig.nose) { const on = t < 0.3 || (t < 2.4 ? Math.sin(t * 40) * Math.sin(t * 7) > 0.1 : false); k.fig.nose.scale.setScalar(on ? 1.15 : 0.9); k.fig.nose.material = on ? clay : (this.soot || (this.soot = new T.MeshStandardMaterial({ color: 0x4a1512, roughness: 0.5 }))); } if (once(1, 0.35)) this.popAt('PLINK', '#ff8a7a', k.x, 3, 0.8); if (t < 1.7) { p = posed({ act: 'idle' }, 0, t, { tired: true }); p.tilt = Math.sin(t * 5) * 0.2; return p; } if (once(2, 2.0)) this.jolt(0.7); return mix(posed({ act: 'idle' }, 0, t, { tired: true }), posed({ act: 'down', meter: 0 }, 33, 0), clamp((t - 1.7) / 0.3, 0, 1)); }
      case 'yeti': { if (once(1, 0.7)) { this.gone(k); this.burst(k.x, 1.8, 0.2, 90, 9, CRUMBS.yeti, { size: 0.3, g: 5, life: 2, drag: 1.6 }); this.jolt(0.9); this.popAt('POOF!', '#bfe6ff', k.x, 3.3, 1.3, 1.6); const b = (this.bare = piece('yeti-bare', k.color)), h = piece('yeti-heap', k.color); b.position.set(k.x, 0, 0); h.position.set(k.x, 0, -0.7); b.scale.setScalar(1.15); this.stage.add(b, h); this.loose.push({ m: h, still: true, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, r: 0 }, { m: b, own: (dt, l) => { l.t = (l.t || 0) + dt; b.rotation.y = this.facing(w, 0.9) + Math.sin(l.t * 2.6) * 0.5; if (l.t > 2.3) { b.position.x += d * dt * 3.2; b.position.y = Math.abs(Math.sin(l.t * 16)) * 0.14; b.rotation.y = d > 0 ? -Math.PI / 2 : Math.PI / 2; } } }); if (once(2, 1.6)) this.popAt('OH DEAR', '#cfd8ea', k.x, 3.3, 0.7); } return t < 0.7 ? posed({ act: 'tied' }, 0, t * 3) : null; }
      default: return null;
    }
  }
  /** A late button has stopped the last punch after all. */
  undo() { this.done = null; this.dark = 0; for (const k of this.men) { k.gone = false; k.away = 0; k.fig.root.visible = true; this.together(k); } }
  gone(k) { k.gone = true; k.fig.root.visible = false; }

  // ---------- one picture ----------
  /** Which way boxer w faces, turned a little towards whoever is watching. */
  facing(w, turn = TURN) { return w ? Math.PI / 2 + turn * this.side : -Math.PI / 2 - turn * this.side; }
  /** s: { F, tick, solo (one boxer to admire), enter (0 to 1: on their way to the middle), belt (this is the last bout), throws: buttons of the crowd still in the air, slow } */
  frame(dt, s) {
    this.time += dt; this.dt = dt; this.adapt(dt); if (this.soon.length) this.soon.shift()(); const F = s.F; if (this.done) this.done.t += dt * (this.done.t < 0.5 && this.done.how === 'ko' ? 0.45 : 1);
    this.act(F, s, dt); if (this.held > 0) this.held -= dt; else this.age += dt;
    this.fly(dt, s); this.effects(dt, F);
    this.wild = Math.max(0.08, this.wild - dt * 0.22); this.cheerUp(dt); this.shake = Math.max(0, this.shake - dt * 2.6); this.stepParticles(dt);
    // The camera goes along with the two of them, and comes closer when it gets exciting.
    const [a, b] = this.men, flat = this.men.findIndex((k) => !k.gone && k.fig.now.fall > 0.4), mid = !a ? 0 : !b ? a.x : this.done && this.done.how === 'cards' && this.done.t > 0.9 ? this.men[this.done.w].x * 0.6 : (a.x + b.x) / 2 + (flat < 0 ? 0 : flat ? 0.75 : -0.75); if (flat >= 0 && !this.zap) this.zoom = 0.84; else if (this.done) this.zoom = 0.95; this.at = lerp(this.at, clamp(mid, -3, 3), 1 - Math.exp(-3.5 * dt)); this.near = lerp(this.near || 1, this.zoom, 1 - Math.exp(-4 * dt));
    this.draw();
  }
  /** The boxers move, in every picture, also between two ticks of the fight. When a punch lands both of them stand still for a moment, so that
      you feel it. But whoever does something else in the meantime is not kept waiting. */
  act(F, s, dt) {
    const calm = !F, bit = calm ? 0 : clamp(s.tick - F.k, -1, 2), still = this.held > 0 && this.icy; this.icy = this.held > 0; this.mid = calm ? 0 : lerp(this.mid === undefined ? F.mid : this.mid, F.mid, part(dt, 0.07));
    this.men.forEach((k, w) => {
      if (k.gone) return; const f = calm ? { act: s.act || 'idle', t: s.t || 0, stun: 13, meter: 0 } : F.men[w], fig = k.fig, d = w ? 1 : -1, D = this.done, same = k.was === f.act, now = Math.max(0, f.t + bit + (D ? D.t * 60 : 0)), wait = still && same && now > k.t - 3, t = wait ? k.t : now;
      const fresh = !same || (!wait && Math.abs(t - k.t - dt * 60) > 3); k.was = f.act; k.t = t; k.meter = f.act === 'down' ? lerp(k.meter || 0, f.meter, part(dt, 0.06)) : 0;
      let p, eyes = 'open', mouth = 'grin'; k.spin = k.lift = 0;
      if (D && w === 1 - D.w) { p = this.exit(k, w, D.t) || posed({ act: 'down', meter: 0 }, Math.min(33, D.t * 60), this.age); if (D.how === 'ko' && D.t < 0.35 && !['santa', 'ginger'].includes(k.man)) p = mix(p, posed({ act: 'hurt', stun: 13 }, 0, 0), 1 - D.t / 0.35); eyes = 'dizzy'; mouth = 'ouch'; if (k.gone) return; } else if (D) { p = D.t > 0.8 ? posed({ act: 'win' }, 0, this.age + w) : posed(f, t, this.age + w * 1.7); this.belt(k, s.belt && D.t > 1.4); } else p = posed(f.act === 'down' ? { act: 'down', meter: k.meter } : f, t, this.age + w * 1.7, { wind: calm ? 0 : wind(f), tired: !calm && (f.air < 22 || f.hp < 130) });
      if (!D && !calm) {
        if (f.act === 'down') { eyes = f.meter > 60 ? 'open' : 'dizzy'; mouth = 'ouch'; } else if (f.act === 'hurt' || f.act === 'trip') { eyes = 'shut'; mouth = 'ouch'; } else if (f.act === 'slap' || f.act === 'rise') { eyes = 'dizzy'; mouth = 'ouch'; } else if (f.act === 'open' || f.act === 'tied') { eyes = 'wide'; mouth = 'ouch'; } else if (f.act === 'achoo') { eyes = 'shut'; mouth = f.t < 10 ? 'ouch' : 'teeth'; } else if (MOVES[f.act] || f.act === 'block') { eyes = 'mean'; mouth = 'teeth'; } else if (f.hp < 350) { eyes = 'wide'; mouth = 'teeth'; } else if (Math.floor(this.age * 14) % 41 < 2) eyes = 'shut';
        if (f.blind && f.act !== 'down') eyes = 'shut'; if (f.act !== 'down' && !F.over) this.whole(k, f);
      }
      if (calm) this.belt(k, s.belt); if (calm && s.act && MOVES[s.act]) { eyes = 'mean'; mouth = 'teeth'; }
      fig.flow(p, dt, fresh, D ? 0.05 : SOFT[f.act], !!D); fig.face(eyes, mouth);
      // From their corner to the middle, and where the fight has driven them.
      const mid = (this.mid / 100) * (REACH - 0.6), out = s.enter === undefined ? 0 : (1 - s.enter) * 3.2; k.home = s.solo ? 0 : mid + d * (GAP + out); k.x = k.home - d * fig.now.step * 0.95 + (k.away || 0);
      this.dress(k, w, calm ? null : f, F);
    });
    this.penguin(F, s, dt);
  }
  /** A late button may have undone what broke somebody. */
  whole(k, f) { if (k.fig.gone && f.act !== 'rise') this.together(k); }
  /** What sticks to somebody after a dirty trick, and what they hold behind their back. */
  dress(k, w, f, F) {
    const on = (name, yes, make) => { let m = k.extra[name]; if (yes && !m) m = k.extra[name] = make(); if (m) m.visible = !!yes; return m; }, fig = k.fig, hips = (n, y, s) => () => { const m = piece(n, k.color); m.position.y = y; m.scale.setScalar(s); fig.hips.add(m); return m; };
    const zap = this.zap && this.zap.w === w; on('tied', f && f.act === 'tied', hips('tinselwrap', 0.62, 1.05)); on('lights', f && f.act === 'hurt' && k.trick === 'lights', hips('lightwrap', 0.62, 1.1)); if (zap) fig.hips.rotation.z = Math.sin(this.age * 60) * 0.12;
    on('pants', f && f.blind > 0 && k.trick === 'wedgie' && f.act !== 'down', () => { const m = piece('pants', k.color); m.position.set(0, 0.32, 0); m.scale.set(1.3, 1.35, 1.3); fig.head.add(m); return m; });
    on('pudding', f && f.loaded > 0, () => { const m = new T.Mesh(toy('hat-pudding'), shared); m.scale.setScalar(0.42); m.position.set(0, -0.36, -0.12); m.rotation.x = Math.PI; fig.arms[1].g.add(m); return m; });
    const has = f && f.act === 'dirty' && f.trick ? f.trick : '';
    for (const [id, name, size, at, turn] of HANDY) on('has-' + id, has === id, () => { const m = name === 'cane' ? new T.Mesh(toy('cane'), shared) : piece(name, k.color); m.scale.setScalar(size); m.position.set(...at); if (turn) m.rotation.set(...turn); fig.arms[1].g.add(m); return m; });
  }
  belt(k, yes) { if (!yes || k.extra.belt) return; const m = (k.extra.belt = piece('belt', 0xffffff)); m.position.set(0, 0.3, -(MEN[k.man].thick + 0.24)); m.rotation.x = -0.08; m.scale.setScalar(0.85); k.fig.hips.add(m); this.burst(k.x, 4, 0.2, 40, 5, ['#ffd23f', '#ff5a36', '#7fd0ff', '#8dff9a', '#ffffff'], { size: 0.14, g: 5, life: 2.4, drag: 1.2 }); }

  /** The referee: strict, but easily distracted. */
  penguin(F, s, dt) {
    const r = this.ref, t = this.age, R = F ? F.ref : { s: 'watch', why: 0, t: 99 }, away = R.s === 'away', D = this.done, down = F && F.men.findIndex((f) => f.act === 'down');
    r.g.visible = !s.solo; let x = this.at * 0.5, look = 0, turn = 0, w0 = 0.15 + Math.sin(t * 3) * 0.06, w1 = w0, up = Math.abs(Math.sin(t * 7)) * 0.04;
    if (r.slap) { const k = this.men[r.slap.w]; r.slap.t += dt; const q = r.slap.t; x = k.x + (r.slap.w ? -1.05 : 1.05); w1 = q < 0.3 ? 2.4 : 1.2 + Math.sin(q * 26) * 0.9; look = r.slap.w ? -0.9 : 0.9; if (q > 0.22 && !r.slap.hit) { r.slap.hit = true; this.jolt(0.3); if (!this.done) this.pop('FLOP!', '#7fd0ff', this.men.indexOf(k), 0.9); } if (q > 0.95) r.slap = null; } else if (D && D.t > 0.8) { const k = this.men[D.w]; x = k.x + (D.w ? -1.2 : 1.2); w0 = w1 = D.t < 4 ? 2.6 : 0.3; look = 0; } else if (F && down >= 0) { x = this.men[down].x * 0.8; w1 = 1.2 + (F.men[down].t % 45 < 14 ? 1.2 : 0); look = down ? -0.5 : 0.5; } else if (away) { turn = Math.PI * 0.82; look = Math.sin(t * 1.7) * 0.25; if (R.why === 3) { look = 0.5; up = 0; } w0 = w1 = 1.1; } else if (R.s === 'turn') { look = 1.3; turn = 0.5; } else if (R.s === 'back') { look = -0.9 * this.side; turn = Math.PI * 0.4; w0 = w1 = 0.6; } else look = Math.sin(t * 1.9) * 0.55;
    const go = (key, v, soft) => (r[key] = lerp(r[key] || 0, v, part(dt, soft))), a = away ? 1 : 0.2, b = away ? 0.2 : 1, c = away || r.slap ? 1 : 0.2, e = away || r.slap ? 0.2 : 1, h = r.g.position, H = r.head.rotation, W = r.wings;
    go('x', x, r.slap ? 0.05 : 0.16); go('yaw', turn, 0.08); go('up', r.slap ? 0 : r.high, 0.06); h.y = r.up + go('hop', up, 0.04); r.stand.visible = !s.solo; H.set(go('nod', away && R.why === 3 ? -0.5 : away ? -0.35 : 0, 0.07), go('look', look, 0.06), 0);
    W[0].rotation.set(go('w0x', w0 * a, 0.05), 0, go('w0z', -w0 * b, 0.05)); W[1].rotation.set(go('w1x', w1 * c, 0.03), 0, go('w1z', w1 * e, 0.03));
    // What is so interesting over there?
    const what = r.slap ? 'herring' : away ? ['knitting', 'herring', '', '', 'book', '', 'herring'][R.why] : ''; if (what !== r.what) { r.what = what; if (r.prop) r.prop.removeFromParent(); r.prop = null; if (what) { r.prop = piece(what, 0xffffff); if (r.slap) { r.prop.position.set(0, -0.75, -0.5); r.prop.scale.setScalar(1.25); r.wings[1].add(r.prop); } else { r.prop.position.set(0, 0.95, -0.75); r.prop.rotation.set(what === 'book' ? 0.7 : 0, what === 'herring' ? Math.PI / 2 : 0, 0); r.g.add(r.prop); } } }
    if (away && R.why === 3 && Math.random() < dt * 1.7) this.popAt('z', '#cfd8ea', r.x + rnd(-0.3, 0.5), 2.9, 0.5, 1.4);
  }

  /** Loose pieces, and what the crowd throws. */
  fly(dt, s) {
    this.loose = this.loose.filter((l) => {
      if (l.own) { l.own(dt, l); return true; } if (l.still && l.vy === 0 && l.m.position.y <= l.r) return true;
      l.vy -= 20 * dt; const p = l.m.position; p.x = clamp(p.x + l.vx * dt, -5.6, 5.6); p.y += l.vy * dt; p.z = clamp(p.z + l.vz * dt, -2, 2.2); if (p.y < l.r) { p.y = l.r; l.vy = Math.abs(l.vy) > 1.5 && !l.still ? -l.vy * 0.45 : 0; l.vx *= 0.7; l.vz *= 0.6; l.rx *= 0.6; l.rz *= 0.6; } l.m.rotation.x += l.rx * dt; l.m.rotation.z += l.rz * dt; if (l.die && (l.die -= dt) < 0) { l.m.removeFromParent(); return false; } return true;
    });
    const seen = new Set(), sd = this.side;
    for (const e of s.throws || []) { if (e[2] === 'tell' || e[0] < s.tick) continue; const id = e[0] + ' ' + e[3]; seen.add(id); let a = this.air.get(id); if (!a) { const from = (this.seats || []).find((q) => q.id === e[4]), m = e[2] === 'fish' ? piece('herring', 0xffffff) : new T.Mesh(shotModel('snowball'), shared); if (e[2] !== 'fish') m.scale.setScalar(0.42); this.stage.add(m); const h = from ? from.m.position : v3(rnd(-6, 6), 1, -8); this.air.set(id, (a = { m, x: h.x * sd, y: h.y + 1.4, z: h.z * sd, from: s.tick, to: e[0] })); if (from) from.jump = 1; }
      const q = clamp((s.tick - a.from) / Math.max(1, a.to - a.from), 0, 1), k = e[2] === 'fish' ? null : this.men[e[2] === 'snow1' ? 1 : 0], tx = k ? k.x : this.ref.x, ty = k ? 2.4 : 1.6, tz = k ? 0 : -1.6 * sd; a.m.position.set(lerp(a.x, tx, q), lerp(a.y, ty, q) + Math.sin(q * Math.PI) * 2.4, lerp(a.z, tz, q)); a.m.rotation.set(q * 9, q * 5, 0); }
    for (const [id, a] of this.air) if (!seen.has(id)) { a.m.removeFromParent(); this.air.delete(id); }
  }
  effects(dt, F) {
    this.pops = this.pops.filter((p) => { p.t += dt; if (p.t > p.life) { p.s.removeFromParent(); p.s.material.dispose(); return false; } const q = p.t / p.life, k = p.big * 1.5 * (q < 0.14 ? (q / 0.14) * 1.25 : 1 + 0.25 * Math.max(0, 1 - (q - 0.14) * 9)); const room = Math.max(0, (this.broad || 9) - p.big * 1.65), at = this.at; p.s.scale.set(k * 2, k, 1); p.s.position.set(clamp(p.x, at - room, at + room), p.y + q * 0.45, 0.4 * this.side); p.s.material.opacity = Math.min(1, (1 - q) * 4); return true; });
    if (this.zap) { const k = this.men[this.zap.w]; this.zap.t -= dt; if (k && Math.random() < 0.6) this.burst(k.x, rnd(1, 3), 0.3, 3, 6, ['#fff7b0', '#7fd0ff'], { size: 0.14, glow: true, life: 0.25 }); if (this.zap.t < 0) this.zap = null; }
    const flick = this.zap && Math.sin(this.time * 50) > 0 ? 0.45 : 1; this.gloom = lerp(this.gloom || 0, this.dark, 1 - Math.exp(-14 * dt)); this.sun.intensity = this.bright.sun * (1 - this.gloom * 0.93) * flick; this.hemi.intensity = this.bright.hemi * (1 - this.gloom * 0.85); if (this.scene.environmentIntensity !== undefined) { if (this.bright.env === undefined) this.bright.env = this.scene.environmentIntensity; this.scene.environmentIntensity = this.bright.env * (1 - this.gloom * 0.85); }
    // Stars go round the head of whoever is on the floor.
    const w = this.done && this.done.how === 'ko' && !this.men[1 - this.done.w].gone ? 1 - this.done.w : F && !this.done ? F.men.findIndex((f) => f.act === 'down' && f.t > 20) : -1, k = this.men[w]; if (k && k.fig.head) this.spots.forEach((m, i) => { const h = k.fig.head.getWorldPosition(this.tmp || (this.tmp = v3())), a = this.time * 5 + i * 1.257; m.visible = h.y < 3; this.stage.worldToLocal(h); m.position.set(h.x + Math.cos(a) * 0.75, h.y + 0.75 + Math.sin(a * 2) * 0.08, h.z + Math.sin(a) * 0.4); }); else for (const m of this.spots) m.visible = false;
  }
  /** Fans hop, higher when it gets wild. */
  cheerUp(dt) {
    const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), one = v3(1, 1, 1), p = v3();
    for (const f of this.fans) { f.own.forEach(([x, y, z, o], i) => { const a = this.time * (5 + (o % 3)) + o * 3; m.compose(p.set(x, y + Math.abs(Math.sin(a)) * this.wild * 0.55, z), q.setFromEuler(e.set(0, Math.PI + Math.sin(o * 9) * 0.35 - x * 0.03, Math.sin(a) * 0.09 * (0.4 + this.wild))), one); f.m.setMatrixAt(i, m); }); f.m.instanceMatrix.needsUpdate = true; }
    if (this.beams) this.beams.forEach((b, i) => { b.rotation.z = (i ? -1 : 1) * (0.38 + Math.sin(this.time * 0.8 + i * 2) * 0.07 * (1 + this.wild)); b.visible = !this.dark; });
    for (const s of this.seats || []) { s.jump = Math.max(0, (s.jump || 0) - dt * 1.7); s.m.position.y = s.y + Math.abs(Math.sin(this.time * 6 + s.m.position.x)) * this.wild * 0.3 + s.jump * 0.5; }
  }

  // ---------- the camera, once or twice ----------
  /** halves: for each player looking at this screen { x, y, w, h: the free part, inside W by H, side: whose boxer is on the left, flip }. */
  layout(halves) { this.halves = halves; }
  dot() { return (this.ratio * this.unit) / 620; }
  /** Everything as seen from side 1 (the first boxer on the left) or -1. */
  aim(side) {
    this.side = side; this.stage.rotation.y = side > 0 ? 0 : Math.PI;
    this.men.forEach((k, w) => {
      const n = k.fig.now, d = w ? 1 : -1, o = this.men[1 - w], all = d * side * TURN + n.twist, open = all - clamp(all, -0.9, 0.9), g = k.fig.root; // open: with this punch they would turn too far from each other
      g.rotation.y = this.facing(w, TURN - 0.15 * clamp(n.fall, 0, 1)) - open * Math.min(1, Math.max(n.al, n.ar)) + k.spin; g.position.set(k.x, k.lift, 0); if (!k.gone) k.fig.aim(this.stage.localToWorld(this.nose.set(o ? o.home : k.home - d * GAP * 2, o ? o.fig.m.hip + o.fig.m.neck + 0.45 : 2.45, 0)), d);
    });
    const r = this.ref; r.g.position.x = r.x; r.g.position.z = (r.slap ? 0.5 : -2) * side; r.stand.position.set(r.x, r.slap ? -0.02 : 0, -2 * side); r.g.rotation.y = (side > 0 ? Math.PI : 0) + r.yaw * side; this.sun.target.position.set(this.at * side, 0, 0); const q = this.sun.position; q.set(-7 + this.at * side, 23, 16);
  }
  see(half, W, H, flip) {
    const c = this.camera, u = Math.max(HIGH / half.h, WIDE / half.w) / this.near, sh = this.shake * this.shake * 0.35; this.unit = H / 2 / ((H * u) / 2 / FAR); this.broad = (half.w * u) / 2;
    c.position.set(this.at * this.side + Math.sin(this.time * 83) * sh, 3.7 + Math.sin(this.time * 97 + 1) * sh, FAR); c.lookAt(this.at * this.side, 1.78, 0); c.aspect = W / H; c.fov = (2 * Math.atan((H * u) / 2 / FAR) * 180) / Math.PI; c.setViewOffset(W, H, W / 2 - (half.x + half.w / 2), H / 2 - (half.y + half.h / 2), W, H);
    if (flip) { const f = this.flipped || (this.flipped = new T.Matrix4().makeScale(-1, -1, 1)); c.projectionMatrix.premultiply(f); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); }
  }
  resize() { super.resize(); this.camera.clearViewOffset(); }
  draw() {
    const l = this.halves, r = this.r, two = l.length > 1, W = this.w, H = two ? this.h / 2 : this.h; r.setScissorTest(two);
    l.forEach((half, i) => { this.aim(half.side || 1); this.see(half, W, H, i === 1); if (two) { const y = i ? H : 0; r.setViewport(0, y, W, H); r.setScissor(0, y, W, H); } else r.setViewport(0, 0, W, H); this.partMat.uniforms.px.value = this.dot(); r.render(this.scene, this.camera); });
    if (two) { r.setScissorTest(false); r.setViewport(0, 0, this.w, this.h); }
  }
  /** Whatever takes a moment to make is made before the bell, a bit in every picture. Otherwise the first punch of every kind would stutter. */
  prepare(two) {
    const say = (l, c) => l.map((t) => () => this.r.initTexture(word(t, c)));
    this.soon = [...say([...BANGS.jab, 'SMACK!'], YELLOW), ...say([...BANGS.wallop, 'GOTCHA!', 'CRUNCH!', 'DOWN!', 'K.O.!', 'FIGHT!'], RED), ...say(['BLOCKED', 'FLOP!'], BLUE), ...say(['WHOOSH'], '#cfd8ea'), ...say(['puff'], '#b8c4d8'), ...say(['3', '2', '1'], '#ffd23f'), ...say(['CHEATER!', 'LAST WARNING!'], '#ff4a3c'), ...say(Object.values(TOLD), LILAC),
      ...two.flatMap((p) => ['tinselwrap', 'lightwrap', 'pants', 'rock', 'shaker', 'eyes-mean', 'eyes-shut', 'eyes-wide', 'eyes-dizzy', 'mouth-teeth', 'mouth-ouch'].map((n) => () => shape(n, COLORS[p.color % 8].hex, n.startsWith('eyes') ? (MEN[p.man] || MEN.santa).lid : undefined))), ...['herring', 'knitting', 'book'].map((n) => () => shape(n, 0xffffff))];
  }
  enter() { super.enter(); this.sun.shadow.needsUpdate = true; }
  leave() { super.leave(); this.r.setScissorTest(false); this.r.setViewport(0, 0, this.w, this.h); this.fight([]); }
  /** A picture of a boxer, for on a button. Drawn once with the big camera's own brush. */
  portrait(man, color) {
    const key = man + (color % 8), all = this.faces || (this.faces = new Map()); if (all.has(key)) return all.get(key); if (this.lost() || !this.w) return null; const N = 144, c = document.createElement('canvas'); c.width = c.height = N;
    if (!this.studio) { const s = (this.studio = new T.Scene()), sun = new T.DirectionalLight(0xfff0d8, 3); sun.position.set(-3, 5, -6); s.add(sun, new T.HemisphereLight(0xffe6d0, 0x6a4058, 1.7)); this.lens = new T.PerspectiveCamera(24, 1, 0.1, 40); }
    const f = new Figure(man, color), s = this.studio, p = posed({ act: 'idle' }, 0, 0), y = f.m.hip + f.m.neck + 0.62; p.l = 0.7; p.r = 0.5; f.bend(p); s.add(f.root); this.lens.position.set(-1.5, y + 0.25, -5.1); this.lens.lookAt(0, y, 0);
    const r = this.r, k = r.getPixelRatio(), n = N / k, auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setScissorTest(true); r.setViewport(0, 0, n, n); r.setScissor(0, 0, n, n); const tone = r.getClearAlpha(); r.setClearColor(0x3a2030, 1); r.render(s, this.lens); const H = r.domElement.height; c.getContext('2d').drawImage(r.domElement, 0, H - N, N, N, 0, 0, N, N); r.setClearColor(0x000000, tone); r.shadowMap.autoUpdate = auto; r.setScissorTest(false); r.setViewport(0, 0, this.w, this.h); f.dispose(); all.set(key, c); return c;
  }
  /** Somebody on this or another phone feels something. */
  say(id, face, w) { if (w >= 0 && this.men[w]) this.popAt(face, '#ffffff', this.men[w].x, 3.7, 0.8, 1.6); else { const s = (this.seats || []).find((q) => q.id === id); if (s) { s.jump = 1; this.popAt(face, '#ffffff', s.m.position.x * this.side, 3.2, 0.7, 1.6); } } }
}
