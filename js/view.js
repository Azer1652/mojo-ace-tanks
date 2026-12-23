// Everything you see: the globe, terrain, tanks, effects and camera.
// Reads the simulation state, never changes it.
import * as T from '../vendor/three.min.js';
import { N, CELL, HALF, DOME_R, DOME_Y, heightAt, gradAt, makeTerrain, dsin, dcos, landLimit, nextLand, MAX_SHIELD } from './sim.js';
import { WEAPONS } from './weapons.js';
import { COLORS, css, shotModels, makeCrown, makeGhost, makeTank, makeCrate, makeStand, props, toyMaterial } from './models.js';

const EDGE = 50.5, RAD = Math.PI / 180;
const THEMES = {
  hills: { snow: 0xfff7ee, low: 0xe9e4f2, sun: 0xffd9a0, sunI: 2.9, sky: 0xcdd8ff, ground: 0x937a6c, hemi: 1.6, dir: [30, 55, 22], bg: ['#2a120d', '#0f0a12'], glow: ['#ffb04a', '#ff6b3d', '#ffd98a'] },
  peaks: { snow: 0xffffff, low: 0xd5e6f7, sun: 0xfff1dc, sunI: 2.9, sky: 0xcfe8ff, ground: 0x7d869c, hemi: 1.6, dir: [-28, 50, 30], bg: ['#0e2530', '#081018'], glow: ['#8fd8ff', '#ffd98a', '#7fe0c0'] },
  lake: { snow: 0xeef3ff, low: 0xb9cdf2, sun: 0xa9c4ff, sunI: 2.4, sky: 0xb3c5ff, ground: 0x6a6c9a, hemi: 1.65, dir: [22, 60, -28], bg: ['#141338', '#07071a'], glow: ['#8a7bff', '#ffcf7a', '#5cc8ff'] },
  canyon: { snow: 0xfffaf8, low: 0xf6dfe6, sun: 0xffd2b0, sunI: 3.1, sky: 0xffdbe8, ground: 0x9a7484, hemi: 1.7, dir: [-40, 38, -14], bg: ['#331024', '#120714'], glow: ['#ff7aa8', '#ffc36b', '#ff9a6b'] },
};
const C = (h) => new T.Color(h);
const lerp = (a, b, t) => a + (b - a) * t;
const angLerp = (a, b, t) => { let d = b - a; d -= Math.round(d / 360) * 360; return a + d * t; };
const MAXP = 1800, SNOW = 1100;

// Shots that are not simply round, and which ones stretch along their path.
const LONG = { log: 2.1, drill: 2.1, rocket: 2.1, cracker: 2.1, train: 1, icicle: 2.2, bell: 1, doves: 1, geese: 1, reindeer: 1 };
const GLOW = new Set(['rocket', 'buckshot', 'brandy', 'lights', 'rings']);
const S0 = (v) => (Math.random() - 0.5) * 2 * v;
const shapes = {};
function shotShape(w) {
  const make = {
    rings: () => new T.TorusGeometry(1.1, 0.36, 10, 20), santa: () => new T.BoxGeometry(1.7, 1.7, 1.7), wall: () => new T.BoxGeometry(2.4, 1.3, 1.1),
    icicle: () => new T.ConeGeometry(0.8, 2, 7).rotateX(Math.PI / 2), bell: () => new T.CylinderGeometry(0.45, 1.15, 1.9, 14).rotateX(-Math.PI / 2),
    flake: () => new T.CylinderGeometry(1.5, 1.5, 0.3, 6), lump: () => new T.DodecahedronGeometry(1.1, 0), coal: () => new T.DodecahedronGeometry(1.1, 0), lolly: () => new T.CylinderGeometry(1.2, 1.2, 0.5, 18),
  }[w] || shotModels[w];
  return make && (shapes[w] || (shapes[w] = make()));
}

export class View {
  constructor(canvas, tags) {
    this.canvas = canvas; this.tagBox = tags;
    const r = (this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }));
    r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
    this.ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(55, 1, 0.5, 900);
    this.time = 0; this.tanks = []; this.floaters = []; this.shake = 0; this.slow = 0;
    this.orbit = { yaw: 25, pitch: 24, zoom: 1, tx: 0, ty: 5, tz: 0 };
    this.zoom = 1; this.pos = new T.Vector3(0, 60, 150); this.look = new T.Vector3(0, 5, 0);
    this.mode = 'orbit'; this.leaders = new Set(); // ids wearing the Family Cup crown
    this.frac = 0; this.calm = 0; this.rate = 1; // slow motion: progress between two ticks, softer following, thinner trails

    this.sun = new T.DirectionalLight(0xffffff, 2);
    this.sun.castShadow = true;
    const sc = this.sun.shadow; sc.mapSize.set(2048, 2048); sc.bias = -0.0006; sc.normalBias = 0.12;
    Object.assign(sc.camera, { left: -54, right: 54, top: 54, bottom: -54, near: 5, far: 170 });
    this.hemi = new T.HemisphereLight(0xffffff, 0x888888, 1);
    this.flash = new T.PointLight(0xffa040, 0, 45, 1.4);
    this.scene.add(this.sun, this.hemi, this.flash);

    this.buildTerrain(); this.buildGlass(); this.buildSnow(); this.buildParticles(); this.buildHelpers();
    this.scene.add(makeStand());
    const table = new T.Mesh(new T.CircleGeometry(420, 48), new T.MeshStandardMaterial({ color: 0x3a1d12, roughness: 0.6 }));
    table.rotation.x = -Math.PI / 2; table.position.y = -14; this.scene.add(table);
    this.world = new T.Group(); this.scene.add(this.world);
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.r.setPixelRatio(this.ratio); this.r.setSize(w, h, false);
    this.w = w; this.h = h;
    this.camera.aspect = w / h; this.camera.fov = w < h ? 66 : 52; this.camera.updateProjectionMatrix();
  }

  // ---------- terrain ----------
  buildTerrain() {
    // The square grid is trimmed to a disc: corners just outside slide onto the rim.
    const vx = (this.vx = new Float32Array(N * N)), vz = (this.vz = new Float32Array(N * N)), inside = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, x = i * CELL - HALF, z = j * CELL - HALF, r = Math.hypot(x, z);
      inside[k] = r <= EDGE ? 1 : 0;
      vx[k] = inside[k] ? x : (x / r) * EDGE; vz[k] = inside[k] ? z : (z / r) * EDGE;
    }
    const idx = [];
    for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
      const a = j * N + i, b = a + 1, c = a + N, d = c + 1;
      if (inside[a] + inside[b] + inside[c] + inside[d] > 0) idx.push(a, c, b, b, c, d);
    }
    const g = (this.tg = new T.BufferGeometry());
    for (const k of ['position', 'normal', 'color']) g.setAttribute(k, new T.BufferAttribute(new Float32Array(N * N * 3), 3).setUsage(T.DynamicDrawUsage));
    g.setIndex(idx); g.boundingSphere = new T.Sphere(new T.Vector3(0, 8, 0), 80);
    this.ground = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
    this.ground.receiveShadow = true; this.ground.castShadow = true;
    const K = 160, sg = (this.sg = new T.BufferGeometry()), si = [];
    sg.setAttribute('position', new T.BufferAttribute(new Float32Array((K + 1) * 6), 3));
    for (let k = 0; k < K; k++) { const a = k * 2; si.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    sg.setIndex(si); this.K = K;
    this.skirt = new T.Mesh(sg, new T.MeshBasicMaterial({ color: 0x6d3f22, side: T.DoubleSide }));
    this.skirt.frustumCulled = false;
    this.scene.add(this.ground, this.skirt);
  }
  /** Re-reads terrain height around a point (or everywhere) into the mesh. */
  touch(x = 0, z = 0, r = 200) {
    const H = this.S.H, P = this.tg.attributes.position.array, Q = this.tg.attributes.normal.array, L = this.tg.attributes.color.array, th = this.theme;
    const lo = (v) => Math.max(0, Math.floor((v - r + HALF) / CELL) - 1), hi = (v) => Math.min(N - 1, Math.ceil((v + r + HALF) / CELL) + 1);
    const c = this.tmpC || (this.tmpC = C(0)), snow = C(th.snow), low = C(th.low), cake = C(0x9a5a2c), dark = C(0x5a2e16), ice = C(0x9fdcf5), rock = C(0x8d86a8), sea = C(0x2b6f9e), red = C(0xff5a4a);
    const royale = this.S.cfg.mode === 'royale', land = this.S.land, doomed = royale && nextLand(this.S) < land ? landLimit(nextLand(this.S)) : 999;
    for (let j = lo(z); j <= hi(z); j++) for (let i = lo(x); i <= hi(x); i++) {
      const k = j * N + i, vx = this.vx[k], vz = this.vz[k], h = heightAt(H, vx, vz), [gx, gz] = gradAt(H, vx, vz), l = Math.hypot(gx, 1, gz);
      P[k * 3] = vx; P[k * 3 + 1] = h; P[k * 3 + 2] = vz;
      Q[k * 3] = -gx / l; Q[k * 3 + 1] = 1 / l; Q[k * 3 + 2] = -gz / l;
      const dug = this.H0[k] - H[k], steep = 1 - 1 / l, grain = ((k * 7919) % 97) / 97;
      c.copy(low).lerp(snow, Math.min(1, h / 9 + 0.35)).lerp(rock, Math.max(0, Math.min(0.5, (steep - 0.3) * 1.6)));
      if (dug > 0.12) c.lerp(cake, Math.min(1, dug * 1.6)).lerp(dark, Math.min(0.75, dug / 11 + grain * 0.18));
      if (h < 0.62 || (th === THEMES.lake && this.H0[k] < 1.95 && dug < 0.12 && dug > -0.12)) c.copy(ice).lerp(snow, grain * 0.22);
      if (royale) { const r = Math.hypot(vx, vz); if (h < 0.62 && r > land - 1) c.copy(sea).lerp(ice, grain * 0.3); else if (r > doomed) c.lerp(red, 0.3); }
      L[k * 3] = c.r; L[k * 3 + 1] = c.g; L[k * 3 + 2] = c.b;
    }
    for (const a of ['position', 'normal', 'color']) this.tg.attributes[a].needsUpdate = true;
    if (Math.hypot(x, z) + r > EDGE - 2) {
      const s = this.sg.attributes.position.array;
      for (let k = 0; k <= this.K; k++) {
        const a = (k / this.K) * Math.PI * 2, px = Math.sin(a) * EDGE, pz = Math.cos(a) * EDGE;
        s.set([px, heightAt(H, px, pz) - 0.05, pz, px, -0.6, pz], k * 6);
      }
      this.sg.attributes.position.needsUpdate = true;
    }
    const next = landLimit(nextLand(this.S));
    this.circle(this.brink, 0, 0, royale && nextLand(this.S) < land ? next : 0, 0.5);
    this.settleProps();
  }

  // ---------- glass ----------
  buildGlass() {
    this.hits = Array.from({ length: 5 }, () => new T.Vector4(0, 0, 0, -99)); this.hitAt = 0;
    const mat = (side, power) => new T.ShaderMaterial({
      transparent: true, depthWrite: false, side,
      uniforms: { hits: { value: this.hits }, time: { value: 0 }, tint: { value: C(0xcfeaff) }, power: { value: power } },
      vertexShader: 'varying vec3 vN,vP,vW;void main(){vW=position;vN=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*p;}',
      fragmentShader: `varying vec3 vN,vP,vW;uniform vec4 hits[5];uniform float time,power;uniform vec3 tint;
        void main(){vec3 n=normalize(vN),v=normalize(-vP);float f=pow(1.-abs(dot(n,v)),2.6)*power;
        vec3 w=normalize(vW-vec3(0.,${DOME_Y}.,0.));
        float win=smoothstep(.93,.95,dot(w,normalize(vec3(-.55,.62,.56))))*.32+smoothstep(.985,.99,dot(w,normalize(vec3(-.3,.8,.5))))*.3;
        float a=f+win*power;vec3 c=tint;
        for(int i=0;i<5;i++){float t=time-hits[i].w;if(t<1.4){float d=distance(vW,hits[i].xyz);float ring=smoothstep(2.2,0.,abs(d-t*26.))*(1.-t/1.4)+smoothstep(5.,0.,d)*max(0.,1.-t*2.);a+=ring*.75;c=mix(c,vec3(1.,.93,.7),ring);}}
        gl_FragColor=vec4(c,min(a,.85));}`,
    });
    const geo = new T.SphereGeometry(DOME_R, 72, 48, 0, Math.PI * 2, 0, Math.acos((0 - DOME_Y) / DOME_R));
    geo.translate(0, DOME_Y, 0);
    const back = new T.Mesh(geo, mat(T.BackSide, 0.5)), front = new T.Mesh(geo, mat(T.FrontSide, 0.75));
    back.renderOrder = 1; front.renderOrder = 6;
    this.glass = [back, front]; this.scene.add(back, front);
  }
  buildSnow() {
    const g = new T.BufferGeometry(), p = new Float32Array(SNOW * 3);
    for (let i = 0; i < p.length; i++) p[i] = Math.random() * 104;
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    this.drift = new T.Vector3();
    this.snowMat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { off: { value: this.drift }, time: { value: 0 }, px: { value: 1 } },
      vertexShader: `uniform vec3 off;uniform float time,px;varying float vA;void main(){vec3 q=mod(position+off+vec3(sin(time*.7+position.y)*1.2,0.,cos(time*.6+position.x)*1.2),104.)-vec3(52.,40.,52.);
        float d=distance(q,vec3(0.,${DOME_Y}.,0.));vA=d<50.5&&q.y>0.?.85:0.;vec4 m=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*m;gl_PointSize=vA>0.?clamp(px*170./-m.z,1.5,9.*px):0.;}`,
      fragmentShader: 'varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,1.,1.,smoothstep(.5,.2,d)*vA);}',
    });
    this.snow = new T.Points(g, this.snowMat); this.snow.frustumCulled = false; this.snow.renderOrder = 3;
    this.scene.add(this.snow);
  }

  // ---------- particles ----------
  buildParticles() {
    const g = (this.pg = new T.BufferGeometry());
    this.pp = new Float32Array(MAXP * 3); this.pc = new Float32Array(MAXP * 4); this.ps = new Float32Array(MAXP);
    g.setAttribute('position', new T.BufferAttribute(this.pp, 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('col', new T.BufferAttribute(this.pc, 4).setUsage(T.DynamicDrawUsage));
    g.setAttribute('size', new T.BufferAttribute(this.ps, 1).setUsage(T.DynamicDrawUsage));
    this.partMat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: { px: { value: 1 } },
      vertexShader: 'attribute vec4 col;attribute float size;uniform float px;varying vec4 vC;void main(){vC=col;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(px*size*620./max(1.,-m.z),220.*px);}',
      // Negative alpha marks glowing particles, which add light instead of covering.
      fragmentShader: 'varying vec4 vC;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.32,d)*abs(vC.a);gl_FragColor=vec4(vC.rgb*a,vC.a<0.?0.:a);}',
    });
    this.parts = []; this.partMesh = new T.Points(g, this.partMat); this.partMesh.frustumCulled = false; this.partMesh.renderOrder = 4;
    this.scene.add(this.partMesh);
    this.balls = Array.from({ length: 10 }, () => { const m = new T.Mesh(new T.IcosahedronGeometry(1, 2), new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false })); m.visible = false; m.renderOrder = 5; this.scene.add(m); return { m, t: 9, r: 1 }; });
    this.ballAt = 0;
  }
  puff(x, y, z, vx, vy, vz, life, size, color, o = {}) {
    if (this.parts.length >= MAXP) this.parts.shift();
    this.parts.push({ x, y, z, vx, vy, vz, life, max: life, size, c: C(color), glow: !!o.glow, g: o.g === undefined ? 0 : o.g, grow: o.grow || 0, drag: o.drag || 0.4, a: o.a || 1 });
  }
  burst(x, y, z, n, speed, colors, o = {}) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, u = Math.random() * 1.6 - 0.6, s = Math.sqrt(Math.max(0, 1 - u * u)), v = speed * (0.35 + Math.random() * 0.65);
      this.puff(x, y, z, Math.cos(a) * s * v, u * v + (o.up || 0), Math.sin(a) * s * v, (o.life || 0.9) * (0.6 + Math.random() * 0.7), (o.size || 0.5) * (0.6 + Math.random() * 0.8), colors[(Math.random() * colors.length) | 0], o);
    }
  }
  stepParticles(dt) {
    let k = 0;
    const live = [];
    for (const p of this.parts) {
      p.life -= dt; if (p.life <= 0) continue;
      const d = Math.max(0, 1 - p.drag * dt);
      p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.size += p.grow * dt;
      if (p.g > 5 && this.S) { const h = heightAt(this.S.H, p.x, p.z); if (p.y < h) { p.y = h; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; } }
      const f = Math.min(1, (p.life / p.max) * 1.8) * p.a;
      this.pp.set([p.x, p.y, p.z], k * 3); this.pc.set([p.c.r, p.c.g, p.c.b, p.glow ? -f : f], k * 4); this.ps[k] = p.size; k++;
      live.push(p);
    }
    this.parts = live;
    this.pg.setDrawRange(0, k);
    for (const a of ['position', 'col', 'size']) this.pg.attributes[a].needsUpdate = true;
    for (const b of this.balls) {
      if (!b.m.visible) continue;
      b.t += dt / b.life; if (b.t >= 1) { b.m.visible = false; continue; }
      b.m.scale.setScalar(b.r * (0.3 + 0.8 * Math.sqrt(b.t))); b.m.material.opacity = (1 - b.t) * (1 - b.t) * 0.9;
    }
    this.flash.intensity *= Math.max(0, 1 - 7 * dt);
  }
  fireball(x, y, z, r, color, life = 0.45) {
    const b = this.balls[this.ballAt++ % this.balls.length];
    b.t = 0; b.r = r; b.life = life; b.m.position.set(x, y, z); b.m.material.color.set(color); b.m.visible = true;
    this.flash.position.set(x, y + 2, z); this.flash.color.set(color); this.flash.intensity = Math.min(900, r * r * 22);
  }

  // ---------- aiming helpers ----------
  buildHelpers() {
    const dots = (n, size, color, opacity) => {
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage));
      const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#2a1016'; x.beginPath(); x.arc(16, 16, 15, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(16, 16, 10.5, 0, 7); x.fill();
      const m = new T.Points(g, new T.PointsMaterial({ size, color, opacity, transparent: true, map: new T.CanvasTexture(c), alphaTest: 0.3, depthWrite: false }));
      m.frustumCulled = false; m.visible = false; m.renderOrder = 7; this.scene.add(m); return m;
    };
    this.aimDots = dots(260, 0.7, 0xffd23f, 1); this.ghost = dots(420, 0.46, 0xff86a8, 0.85);
    this.range = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ color: 0x57d7a0, transparent: true, opacity: 0.8, depthWrite: false, side: T.DoubleSide }));
    this.range.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(73 * 6), 3));
    const ri = []; for (let k = 0; k < 72; k++) { const a = k * 2; ri.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    this.range.geometry.setIndex(ri); this.range.frustumCulled = false; this.range.visible = false; this.scene.add(this.range);
    this.brink = new T.Mesh(this.range.geometry.clone(), new T.MeshBasicMaterial({ color: 0xff2f22, transparent: true, depthWrite: false, side: T.DoubleSide }));
    this.brink.frustumCulled = false; this.brink.visible = false; this.scene.add(this.brink);
    // Curtain under the arc and a dashed line along the ground: together they
    // show which way, how high and how far a shot is heading.
    const strip = (n, color, opacity, skip) => {
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 6), 3).setUsage(T.DynamicDrawUsage));
      const ix = []; for (let q = 0; q < n - 1; q++) if (!skip || q % 3 !== 2) { const a = q * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      geo.setIndex(ix); const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, side: T.DoubleSide }));
      m.frustumCulled = false; m.visible = false; m.renderOrder = 6; m.per = skip ? 4 : 6; this.scene.add(m); return m;
    };
    this.curtain = strip(180, 0xffc21f, 0.26); this.bearing = strip(150, 0xe8590c, 0.85, true);
    this.marks = new T.Mesh(new T.BufferGeometry(), this.bearing.material); this.marks.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(10 * 18), 3).setUsage(T.DynamicDrawUsage));
    this.marks.frustumCulled = false; this.marks.visible = false; this.marks.renderOrder = 6; this.scene.add(this.marks);
    this.shotPool = []; this.shots = new Map(); this.crates = new Map();
    this.shadeGeo = new T.CircleGeometry(1, 20); this.shadeGeo.rotateX(-Math.PI / 2);
  }
  setDots(m, pts) {
    if (!pts || pts.length < 6) { m.visible = false; return; }
    const a = m.geometry.attributes.position, n = Math.min(pts.length, a.array.length);
    a.array.set(n < pts.length ? pts.slice(0, n) : pts); a.needsUpdate = true; m.geometry.setDrawRange(0, n / 3); m.visible = true;
  }
  setAim(pts) {
    this.setDots(this.aimDots, pts);
    this.curtain.visible = !!pts;
    if (pts) {
      const a = this.curtain.geometry.attributes.position, n = Math.min(pts.length / 3, 180);
      for (let k = 0; k < n; k++) { const x = pts[k * 3], y = pts[k * 3 + 1], z = pts[k * 3 + 2]; a.array.set([x, y, z, x, Math.min(y, heightAt(this.S.H, x, z) + 0.1), z], k * 6); }
      a.needsUpdate = true; this.curtain.geometry.setDrawRange(0, Math.max(0, n - 1) * 6);
    }
  }
  /** Dashed line on the ground along the aim, with a bar every 10 m. */
  setBearing(c) {
    this.bearing.visible = this.marks.visible = !!c;
    if (!c) return;
    const H = this.S.H, dx = dsin(c.yaw), dz = -dcos(c.yaw), a = this.bearing.geometry.attributes.position, b = this.marks.geometry.attributes.position;
    const P = (m, s) => { const x = c.x + dx * m - dz * s, z = c.z + dz * m + dx * s; return [x, heightAt(H, x, z) + 0.22, z]; };
    let n = 0;
    for (let m = 3; n < 150; m += 0.7, n++) { if (Math.hypot(c.x + dx * m, c.z + dz * m) > EDGE - 0.5) break; const s = 0.12 + m * 0.004; a.array.set([...P(m, -s), ...P(m, s)], n * 6); }
    let count = 0; for (let q = 0; q < n - 1; q++) if (q % 3 !== 2) count += 6;
    this.bearing.geometry.setDrawRange(0, count);
    let k = 0;
    for (let m = 10; m < 3 + n * 0.7 && k < 10; m += 10, k++) { const s = 0.9 + m * 0.012, t = 0.16 + m * 0.004, A = P(m - t, -s), B = P(m - t, s), D = P(m + t, -s), E = P(m + t, s); b.array.set([...A, ...B, ...D, ...B, ...E, ...D], k * 18); }
    this.marks.geometry.setDrawRange(0, k * 6);
    a.needsUpdate = b.needsUpdate = true;
  }
  setGhost(pts) { this.setDots(this.ghost, pts); }
  /** Circle on the ground showing how far this tank may drive. */
  setRange(x, z, r) { this.circle(this.range, x, z, r, 0.22); }
  circle(mesh, x, z, r, w) {
    mesh.visible = r > 0;
    if (!(r > 0)) return;
    const a = mesh.geometry.attributes.position;
    for (let k = 0; k <= 72; k++) for (let s = 0; s < 2; s++) {
      const t = (k / 72) * Math.PI * 2, q = r - s * w, px = x + Math.sin(t) * q, pz = z + Math.cos(t) * q;
      a.array.set([px, heightAt(this.S.H, px, pz) + (Math.hypot(px, pz) > EDGE ? -50 : 0.18), pz], (k * 2 + s) * 3);
    }
    a.needsUpdate = true;
  }

  // ---------- loading a match ----------
  load(S, mine = new Set()) {
    this.S = S; this.mine = mine;
    this.theme = THEMES[S.cfg.map] || THEMES.hills;
    this.H0 = makeTerrain(S.cfg.map, S.cfg.seed);
    const t = this.theme;
    this.sun.color.set(t.sun); this.sun.intensity = t.sunI; this.sun.position.set(...t.dir).multiplyScalar(1.4);
    this.hemi.color.set(t.sky); this.hemi.groundColor.set(t.ground); this.hemi.intensity = t.hemi;
    this.backdrop(t);
    for (const k of this.tanks) { this.world.remove(k.root); if (k.ghost) { this.world.remove(k.ghost); k.ghost.geometry.dispose(); } k.tag.remove(); k.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    for (const [, m] of this.crates) this.world.remove(m);
    for (const [, s] of this.shots) this.freeShot(s);
    this.fall = null; this.shots.clear(); this.crates.clear(); this.tanks = []; this.parts = [];
    this.floaters.forEach((f) => f.el.remove()); this.floaters = [];
    this.setAim(null); this.setGhost(null); this.setBearing(null); this.setRange(0, 0, 0); this.from = null; this.lined = -1;
    this.scatter(S);
    this.touch();
    this.syncPlayers();
  }
  syncPlayers() {
    const S = this.S;
    while (this.tanks.length < S.players.length) {
      const p = S.players[this.tanks.length], k = makeTank(p.color, p.hat);
      Object.assign(k, { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, hy: p.hull, tilt: new T.Quaternion(), kick: 0 });
      const tag = (k.tag = document.createElement('div')); tag.className = 'tag'; tag.style.setProperty('--c', css(COLORS[p.color % 8].hex));
      const nm = document.createElement('b'); nm.textContent = p.name;
      const hp = document.createElement('i'); hp.append(document.createElement('s')); k.bar = hp.firstChild; k.say = document.createElement('em'); k.far = document.createElement('u'); nm.append(k.far);
      const sh = document.createElement('i'); sh.className = 'sh'; sh.append(document.createElement('s')); k.shBar = sh.firstChild; k.shBox = sh;
      tag.append(k.say, nm, hp, sh); this.tagBox.append(tag);
      k.bubble = new T.Mesh(this.bubbleGeo || (this.bubbleGeo = new T.SphereGeometry(2.75, 28, 18)), new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { a: { value: 0 }, hit: { value: 0 } },
        vertexShader: 'varying vec3 vN,vP;void main(){vN=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*p;}',
        fragmentShader: 'varying vec3 vN,vP;uniform float a,hit;void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(vP))),2.2);gl_FragColor=vec4(mix(vec3(.12,.5,1.),vec3(.75,.93,1.),hit*.6+f*.25),min(.92,(f*1.1+.13+hit*.4)*a));}',
      }));
      k.bubble.position.y = 1.1; k.bubble.renderOrder = 3; k.bubble.visible = false; k.sh = 0; k.hit = 0;
      k.ice = new T.Mesh(this.iceGeo || (this.iceGeo = new T.IcosahedronGeometry(2.35, 0)), new T.MeshStandardMaterial({ color: 0xbfeaff, emissive: 0x2a6f9a, roughness: 0.08, transparent: true, opacity: 0.55, depthWrite: false, flatShading: true }));
      k.ice.position.y = 1; k.ice.scale.y = 0.85; k.ice.visible = false; k.root.add(k.bubble, k.ice);
      if (S.cfg.teams) {
        const m = new T.Mesh(new T.RingGeometry(1.9, 2.3, 28), new T.MeshBasicMaterial({ color: p.team ? 0x3fd07a : 0xff5148, transparent: true, opacity: 0.85, side: T.DoubleSide }));
        m.rotation.x = -Math.PI / 2; m.position.y = 0.3; k.root.add(m); tag.classList.add(p.team ? 'elves' : 'santas');
      }
      this.world.add(k.root); this.tanks.push(k);
    }
    for (const [id, m] of this.crates) if (!S.crates.some((c) => c.id === id)) { this.world.remove(m); this.crates.delete(id); }
    for (const c of S.crates) if (!this.crates.has(c.id)) { const m = makeCrate(); m.position.set(c.x, heightAt(S.H, c.x, c.z) + 40, c.z); this.world.add(m); this.crates.set(c.id, m); }
  }
  refresh() { this.touch(); this.syncPlayers(); }
  /** The rim breaks away: remember where it was so it can sink into place. */
  breakRim(to) {
    const P = this.tg.attributes.position.array, from = new Float32Array(N * N);
    for (let k = 0; k < from.length; k++) from[k] = P[k * 3 + 1];
    this.fall = { from, to, t: 0 };
    let puffs = 0;
    for (const p of this.props) {
      if (!p.alive || Math.hypot(p.x, p.z) < to - 0.5) continue;
      p.alive = false;
      if (puffs++ < 16) this.burst(p.x, heightAt(this.S.H, p.x, p.z) + 3, p.z, 8, 7, [0x257a51, 0xf2f8ff], { g: 16, life: 1.3, size: 0.6 });
    }
    for (let k = 0; k < 60; k++) { const a = (k / 60) * 6.283, x = Math.sin(a) * (to + 0.5), z = Math.cos(a) * (to + 0.5); this.burst(x, 4, z, 5, 6, [0xffffff, 0x9a5a2c, 0xdff4ff], { g: 14, life: 1.5, size: 0.8, up: 5 }); }
    this.shake = 1.3;
  }
  sink(dt) {
    const f = this.fall, P = this.tg.attributes.position.array;
    f.t += dt / 1.5;
    for (let k = 0; k < N * N; k++) {
      if (Math.hypot(this.vx[k], this.vz[k]) < f.to - 0.6) continue;
      // Chunks let go at slightly different moments.
      const lag = (((k % N) >> 3) * 5 + (((k / N) | 0) >> 3) * 11) % 7 / 16, t = Math.max(0, Math.min(1, (f.t - lag) / 0.6)), end = heightAt(this.S.H, this.vx[k], this.vz[k]);
      P[k * 3 + 1] = f.from[k] + (end - f.from[k]) * t * t;
    }
    this.tg.attributes.position.needsUpdate = true;
    if (f.t >= 1.05) this.fall = null;
  }

  backdrop(t) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, t.bg[1]); gr.addColorStop(0.5, t.bg[0]); gr.addColorStop(1, t.bg[1]); g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
    g.globalCompositeOperation = 'lighter';
    // Strings of out-of-focus fairy lights around the room.
    for (let k = 0; k < 120; k++) {
      const row = k % 3, x = (k / 120) * 1024 + Math.random() * 14, y = 150 + row * 52 + Math.sin(k * 0.33 + row * 2) * 22 + Math.random() * 10, r = 5 + Math.random() * 13;
      const col = t.glow[(Math.random() * t.glow.length) | 0];
      g.globalAlpha = 0.12 + Math.random() * 0.3; g.fillStyle = col;
      for (const ox of [-1024, 0, 1024]) { g.beginPath(); g.arc(x + ox, y, r, 0, 7); g.fill(); }
    }
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.mapping = T.EquirectangularReflectionMapping;
    if (this.scene.background && this.scene.background.dispose) this.scene.background.dispose();
    this.scene.background = tex;
  }

  // ---------- scenery ----------
  scatter(S) {
    if (!this.propMeshes) {
      this.propMeshes = {}; const mat = toyMaterial();
      for (const [k, n] of [['tree', 84], ['xmas', 5], ['house', 6], ['snowman', 6], ['cane', 14]]) {
        const m = new T.InstancedMesh(props[k](), mat, n); m.castShadow = true; m.receiveShadow = k === 'house'; m.frustumCulled = false;
        this.propMeshes[k] = m; this.scene.add(m);
      }
    }
    let seed = S.cfg.seed ^ 0x1234567;
    const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    this.props = [];
    for (const [kind, m] of Object.entries(this.propMeshes)) for (let i = 0; i < m.count; i++) {
      const p = { kind, i, alive: false, s: 1, a: rnd() * 6.28, y: 0, x: 0, z: 0 };
      for (let tries = 0; tries < 12 && !p.alive; tries++) {
        const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 47, x = Math.sin(a) * r, z = Math.cos(a) * r, [gx, gz] = gradAt(this.H0, x, z), h = heightAt(this.H0, x, z);
        if (Math.hypot(gx, gz) > (kind === 'house' ? 0.35 : 0.8) || (S.cfg.map === 'lake' && h < 2.1)) continue;
        if (S.players.some((q) => Math.hypot(q.x - x, q.z - z) < 6) || this.props.some((q) => q.alive && Math.hypot(q.x - x, q.z - z) < (kind === 'tree' ? 2.4 : 4))) continue;
        Object.assign(p, { alive: true, x, z, s: kind === 'tree' ? 0.65 + rnd() * 0.6 : 0.95 });
        // Already blown up before we (re)joined the match.
        if (Math.abs(heightAt(S.H, x, z) - h) > 0.4) p.alive = false;
      }
      this.props.push(p);
    }
    this.settleProps();
  }
  /** Skips gifts floating down, for a scene that starts halfway. */
  settle() { for (const c of this.S.crates) { const m = this.crates.get(c.id); if (m) m.position.y = heightAt(this.S.H, c.x, c.z); } }
  settleProps() {
    if (!this.props) return;
    const m = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), v = new T.Vector3(), s = new T.Vector3();
    for (const p of this.props) {
      const y = p.alive && !p.near ? heightAt(this.S.H, p.x, p.z) - 0.15 : -100;
      if (y === p.y) continue;
      p.y = y;
      this.propMeshes[p.kind].setMatrixAt(p.i, m.compose(v.set(p.x, y, p.z), q.setFromAxisAngle(up, p.a), s.setScalar(y > -100 ? p.s : 0.001)));
      this.propMeshes[p.kind].instanceMatrix.needsUpdate = true;
    }
  }
  /** Hides scenery standing between the camera and what it is looking at. */
  clearSight() {
    if (!this.props) return;
    const close = this.cam && this.cam.mode !== 'orbit', c = this.pos, t = this.cam || c;
    const dx = t.x - c.x, dz = t.z - c.z, l2 = dx * dx + dz * dz || 1;
    let changed = false;
    for (const p of this.props) {
      let near = false;
      if (close && p.alive) {
        const u = Math.max(0, Math.min(0.85, ((p.x - c.x) * dx + (p.z - c.z) * dz) / l2));
        near = Math.hypot(p.x - c.x, p.z - c.z) < 8.5 || Math.hypot(p.x - c.x - dx * u, p.z - c.z - dz * u) < 2.6;
      }
      if (near !== !!p.near) { p.near = near; changed = true; }
    }
    if (changed) this.settleProps();
  }
  smash(x, y, z, r) {
    for (const p of this.props) {
      if (!p.alive || Math.hypot(p.x - x, p.z - z) > r + 0.6 || Math.abs(heightAt(this.S.H, p.x, p.z) + 1.5 - y) > r + 2.5) continue;
      p.alive = false;
      const col = { tree: [0x257a51, 0xf2f8ff, 0x6b4226], xmas: [0x219252, 0xffd23f, 0xe0342f], house: [0xb5713a, 0xfdfbf6, 0xd8232a], snowman: [0xffffff, 0xff8a1f], cane: [0xe0342f, 0xffffff] }[p.kind];
      this.burst(p.x, heightAt(this.S.H, p.x, p.z) + 2, p.z, 14, 11, col, { g: 18, life: 1.4, size: 0.5, up: 5 });
    }
  }

  // ---------- simulation events ----------
  event(ev) {
    const { x, y, z } = ev, W = ev.w ? WEAPONS[ev.w] : null;
    switch (ev.e) {
      case 'fire': {
        this.tanks[ev.i].kick = 1; if (ev.last) this.burst(x, y, z, 26, 9, [0x5a5566, 0xffb347, 0xffffff], { g: 10, life: 1.2, size: 0.8, up: 4 }); this.burst(x, y, z, 9, 5, [0xffe2a8, 0xffffff, 0xd9d9e8], { life: 0.5, size: 0.7, grow: 1.5 }); this.fireball(x, y, z, 1.5, 0xffc060, 0.18); this.addShake(x, y, z, 0.25); break;
      }
      case 'boom': {
        this.fireball(x, y, z, W.dig === 0 ? 2.2 : ev.r * 1.05, W.color === 0xffffff ? 0xffd9a0 : W.color, ev.r > 12 ? 1.1 : 0.45);
        if (ev.r > 12) { this.shake = 2.6; this.fireball(x, y + 4, z, ev.r * 0.7, 0xffffff, 0.7); this.burst(x, y + 4, z, 120, 34, [0xffffff, 0x9a5a2c, 0xffd23f, 0x6d3f22], { g: 17, life: 2.6, size: 1, up: 14 }); this.burst(x, y, z, 40, 9, [0xd8d2dd, 0xf4f1f5], { life: 3, size: 5, grow: 3, a: 0.5, drag: 1, up: 6 }); }
        const n = Math.min(70, 12 + ev.r * 8);
        if (W.dig === 0) { // a gust or a ring of sound, not an explosion
          for (let k = 0; k < 44; k++) { const a = (k / 44) * 6.283, v = ev.r * 2.6; this.puff(x, y + 0.6, z, Math.cos(a) * v, 1, Math.sin(a) * v, 0.7, 1.1, k % 2 ? W.color : 0xffffff, { a: 0.7, grow: 1.5, drag: 1.6 }); }
          this.smash(x, y, z, ev.r * 0.6); this.touch(x, z, ev.r + 2); this.addShake(x, y, z, ev.r * 0.14); break;
        }
        this.burst(x, y, z, n, 4 + ev.r * 2, [0xffb347, 0xff7a3d, 0xffe08a], { glow: true, life: 0.55, size: 0.5 + ev.r * 0.12, drag: 2 });
        this.burst(x, y, z, n, 6 + ev.r * 1.7, [0xffffff, 0xf3e6d8, 0x9a5a2c, 0x6d3f22], { g: 19, life: 1.3, size: 0.42, up: 5 });
        this.burst(x, y, z, 10, 3 + ev.r * 0.5, [0xd8d2dd, 0xf4f1f5], { life: 1.5, size: 1 + ev.r * 0.35, grow: 1.4, a: 0.45, drag: 1.5, up: 1.5 });
        this.smash(x, y, z, ev.r); this.touch(x, z, ev.r + 2); this.addShake(x, y, z, ev.r * 0.3); break;
      }
      case 'glass': this.hits[this.hitAt++ % 5].set(x, y, z, this.time); this.burst(x, y, z, 8, 7, [0xffffff, 0xfff0b0], { glow: true, life: 0.5, size: 0.4 }); break;
      case 'dig': this.burst(x, y, z, 4, 5, [0x9a5a2c, 0xffffff], { g: 16, life: 0.7, size: 0.4, up: 4 }); break;
      case 'thud': this.burst(x, y, z, 8, 5, [0xffffff], { g: 14, life: 0.6, up: 3 }); break;
      case 'split': this.burst(x, y, z, 18, 8, [0xfff6e6, 0xd8232a, 0xffd23f], { life: 0.7, size: 0.5 }); break;
      case 'mound': this.touch(x, z, 12); this.burst(x, y + 3, z, 40, 9, [0xffffff, 0xdff4ff], { g: 12, life: 1.3, size: 0.7, up: 6 }); break;
      case 'vortex': this.fireball(x, y, z, 4, 0x5cc8ff, 0.8); break;
      case 'flare': this.burst(x, y, z, 26, 4, [0xff3b3b, 0xff8a6a], { glow: true, life: 1.4, size: 0.8, up: 9 }); break;
      case 'hop': for (const [a, b, c] of [[x, y, z], [ev.x2, ev.y2, ev.z2]]) this.burst(a, b + 1, c, 26, 6, [0x44405c, 0xb98cff, 0xffffff], { life: 0.9, size: 0.9, grow: 1 }); this.tanks[ev.i].warp = true; break;
      case 'crate': this.burst(x, heightAt(this.S.H, x, z) + 1, z, 34, 10, [0xffd23f, 0xe0342f, 0xffffff, 0x35cfc0], { g: 14, life: 1.4, size: 0.45, up: 6 }); { const m = this.crates.get(ev.id); if (m) this.world.remove(m); this.crates.delete(ev.id); } break;
      case 'ko': this.fireball(x, y + 1, z, 5, 0xffd23f, 0.6); this.burst(x, y + 1, z, 60, 15, [0xe0342f, 0xffd23f, 0x35cfc0, 0xffffff, 0x9a5be0], { g: 14, life: 2, size: 0.5, up: 7 }); this.addShake(x, y, z, 1.6); break;
      case 'shrink': this.breakRim(ev.to); break;
      case 'plunge': this.burst(x, 1, z, 40, 9, [0x9fdcf5, 0xffffff, 0x2b6f9e], { g: 16, life: 1.2, size: 0.6, up: 9 }); this.tanks[ev.i].warp = true; break;
      case 'dmg': if (ev.soak) { const t = this.tanks[ev.i]; t.hit = 1; if (!this.S.players[ev.i].shield) this.burst(t.x, t.y + 1.3, t.z, 26, 9, [0x9fdcff, 0xffffff], { glow: true, life: 0.7, size: 0.5 }); } break;
      case 'shield': { const t = this.tanks[ev.i]; t.hit = 1; this.burst(t.x, t.y + 1.3, t.z, 20, 4, [0x6cc4ff, 0xffffff], { glow: true, life: 0.9, size: 0.5, up: 2 }); break; }
      case 'freeze': this.burst(x, y + 1, z, 34, 8, [0xbfeaff, 0xffffff, 0x7fc8f0], { g: 10, life: 1.1, size: 0.5, up: 4 }); break;
      case 'drain': { // hearts fly from the victim to the shooter
        const t = this.tanks[ev.i];
        for (let k = 0; k < 26; k++) { const l = 0.7 + Math.random() * 0.6; this.puff(x, y + 1, z, (t.x - x) / l + Math.random() * 4 - 2, (t.y + 1 - y) / l + 3, (t.z - z) / l + Math.random() * 4 - 2, l, 0.7, k % 2 ? 0xff6b8a : 0x7ff0b0, { glow: true, drag: 0 }); }
        break;
      }
      case 'zap': {
        const n = 22; let ox = 0, oy = 0, oz = 0;
        for (let k = 0; k <= n; k++) {
          const u = k / n, w = Math.sin(u * Math.PI) * 1.1; ox = (ox + Math.random() - 0.5) * 0.8; oy = (oy + Math.random() - 0.5) * 0.8; oz = (oz + Math.random() - 0.5) * 0.8;
          this.puff(x + (ev.x2 - x) * u + ox * w, y + (ev.y2 - y) * u + oy * w + w, z + (ev.z2 - z) * u + oz * w, 0, 0, 0, 0.55, 1.1, k % 3 ? 0xfff6b0 : [0xff5a5a, 0x5affa0, 0x6cc4ff][(k / 3 | 0) % 3], { glow: true });
        }
        this.fireball(ev.x2, ev.y2, ev.z2, 2.4, 0xfff27a, 0.3); this.addShake(ev.x2, ev.y2, ev.z2, 0.5); break;
      }
      case 'swap': for (const [a, b, c] of [[x, y, z], [ev.x2, ev.y2, ev.z2]]) this.burst(a, b + 1, c, 30, 7, [0xe23b32, 0xffffff, 0xffd23f], { life: 1, size: 0.8, grow: 1 }); this.tanks[ev.i].warp = this.tanks[ev.j].warp = true; break;
      case 'pop': this.tanks[ev.i].kick = 0.7; this.fireball(x, y, z, 0.9, 0xffc060, 0.09); break;
      case 'hush': this.fireball(x, y, z, 3, 0xfff0a8, 1.4); break;
      case 'gallop': this.burst(x, y, z, 30, 12, [0xffffff], { life: 1.2, size: 1.2, grow: 1.5, a: 0.6 }); this.addShake(x, y, z, 1.2); break;
      case 'leap': this.burst(x, y, z, 10, 5, [0xffffff, 0x7a4fd0], { g: 14, life: 0.6, up: 3 }); break;
      case 'heal': { const t = this.tanks[ev.i]; this.burst(t.x, t.y + 1.5, t.z, 24, 3, [0xff8a9a, 0xffd9a0], { glow: true, life: 1.3, size: 0.6, up: 4 }); break; }
    }
  }
  addShake(x, y, z, a) { this.shake = Math.min(1.6, this.shake + a / (1 + Math.hypot(this.pos.x - x, this.pos.y - y, this.pos.z - z) / 60)); }
  floater(i, amt, cls) {
    const t = this.tanks[i], sign = cls === 'heal' || cls === 'guard' ? '+' : '-';
    // Rapid hits add up in one number instead of piling on top of each other.
    const old = this.floaters.find((f) => f.i === i && f.cls === cls && f.t < 0.7);
    if (old) { old.amt += amt; old.t = 0; old.el.textContent = sign + old.amt; return; }
    const el = document.createElement('div'); el.className = 'floater ' + cls; el.textContent = sign + amt; this.tagBox.append(el);
    this.floaters.push({ el, amt, cls, x: t.x, y: t.y + (cls === 'guard' || cls === 'soak' ? 6.6 : 4.6), z: t.z, t: 0, i });
  }
  say(i, text) { const t = this.tanks[i]; if (!t) return; t.say.textContent = text; t.say.classList.remove('on'); void t.say.offsetWidth; t.say.classList.add('on'); }

  // ---------- projectiles ----------
  freeShot(s) { s.m.visible = s.sh.visible = false; this.shotPool.push(s); }
  syncShots() {
    const now = new Set();
    for (const b of this.S.proj) {
      if (b.wait > 0) continue;
      now.add(b.id);
      const W = WEAPONS[b.w];
      let s = this.shots.get(b.id);
      if (!s) {
        s = this.shotPool.pop();
        if (!s) {
          s = { m: new T.Mesh(this.shotGeo || (this.shotGeo = new T.IcosahedronGeometry(1, 2)), new T.MeshStandardMaterial({ roughness: 0.3 })), sh: new T.Mesh(this.shadeGeo, new T.MeshBasicMaterial({ color: 0x1a1030, transparent: true, opacity: 0.4, depthWrite: false })) };
          s.mat = s.m.material; s.m.castShadow = false; this.scene.add(s.m, s.sh);
        }
        s.m.material = shotModels[b.w] ? this.toyMat || (this.toyMat = toyMaterial()) : s.mat; s.mat.color.set(W.color); s.mat.emissive.set(W.color).multiplyScalar(0.35);
        const long = LONG[b.w];
        s.long = !!long; s.m.geometry = shotShape(b.w) || this.shotGeo; s.m.scale.set(W.size, W.size, W.size * (long || 1)); s.m.visible = s.sh.visible = true;
        this.shots.set(b.id, s);
      }
      const u = b.st === 0 ? this.frac / 60 : 0; s.m.position.set(b.x + b.vx * u, b.y + b.vy * u, b.z + b.vz * u);
      if (s.long && (b.st === 0 || W.kind === 'train')) s.m.lookAt(b.x + b.vx, b.y + b.vy, b.z + b.vz); else if (b.w === 'log') s.m.rotation.set(0, Math.atan2(b.vx, b.vz) + Math.PI / 2, 0); else s.m.rotation.set(this.time * 6, this.time * 4, 0);
      if (W.kind === 'vortex' && b.st === 1) {
        s.m.scale.setScalar(1.2 + Math.sin(this.time * 20) * 0.2);
        for (let k = 0; k < 3; k++) { const a = Math.random() * 6.28, r = 4 + Math.random() * 9; this.puff(b.x + Math.cos(a) * r, b.y + Math.random() * 3, b.z + Math.sin(a) * r, -Math.cos(a) * r * 1.8 - Math.sin(a) * 9, 1, -Math.sin(a) * r * 1.8 + Math.cos(a) * 9, 0.55, 0.6, 0xaee4ff, { glow: true }); }
      }
      if (b.w === 'reindeer') { // galloping
        s.m.position.y += 0.5 + Math.abs(Math.sin(this.time * 11 + b.id * 1.7)) * 1.1; s.m.rotateX(Math.sin(this.time * 11 + b.id * 1.7) * 0.18);
        if (Math.random() < 0.35) this.puff(b.x, b.y - 0.3, b.z, S0(1.5), 1.5, S0(1.5), 0.6, 0.8, 0xffffff, { a: 0.6, grow: 1 });
      } else if (W.kind === 'smasher') s.m.rotation.set(0, this.time * 2, 0);
      else if (W.kind === 'fuse' && b.st === 1) {
        const u = b.b / W.fuse; // all is calm, all is bright
        s.m.scale.setScalar(W.size * (1 + u * 1.6 + Math.sin(this.time * (4 + u * 26)) * 0.12)); this.flash.position.set(b.x, b.y + 4, b.z); this.flash.color.set(0xfff0a8); this.flash.intensity = 60 + u * 700;
        if (Math.random() < 0.5) this.puff(b.x + S0(5), b.y + Math.random() * 7, b.z + S0(5), 0, 1, 0, 1, 0.5, 0xfff0a8, { glow: true });
      }
      if (W.kind === 'flame') {
        s.m.visible = false;
        for (let k = 0; k < 2; k++) this.puff(b.x + Math.random() * 1.6 - 0.8, b.y - 0.2, b.z + Math.random() * 1.6 - 0.8, S0(1), 2.5 + Math.random() * 2.5, S0(1), 0.5, 0.9, [0xff7a1f, 0xffb347, 0xff4a2a][(Math.random() * 3) | 0], { glow: true, grow: -0.8 });
      } else if (b.w === 'train' && b.st === 1) this.puff(b.x, b.y + 0.9, b.z, S0(0.6), 2.6, S0(0.6), 0.9, 0.6, 0xe8e4ee, { a: 0.7, grow: 1.4 });
      const h = heightAt(this.S.H, b.x, b.z);
      s.sh.position.set(b.x, h + 0.2, b.z); s.sh.scale.setScalar(W.size * 1.2 + Math.max(0, b.y - h) * 0.02); s.sh.visible = b.y > h;
      if (b.st === 0 && (this.rate === 1 || Math.random() < this.rate)) this.puff(b.x, b.y, b.z, 0, 0.3, 0, 0.65, W.size * 0.95, b.w === 'snowball' ? 0xdfeeff : W.color, { a: 0.6, glow: GLOW.has(b.w), drag: 0 });
    }
    for (const [id, s] of this.shots) if (!now.has(id)) { this.freeShot(s); this.shots.delete(id); }
  }

  // ---------- per frame ----------
  /** poses: optional overrides { playerIndex: {x,z,yaw,pitch,hull} } while aiming. */
  /** dt drives the scene; `real` the camera and labels, which never slow down. */
  update(dt, poses = {}, fast = false, real = dt) {
    this.time += dt;
    const S = this.S;
    if (S) {
      const up = new T.Vector3(0, 1, 0), q = this.qa || (this.qa = new T.Quaternion()), nrm = this.na || (this.na = new T.Vector3());
      this.tanks.forEach((k, i) => {
        const p = S.players[i], o = poses[i];
        k.root.visible = p.alive || S.queue.some((q) => q.i === i); // wrecks stay for their last shot
        this.floatGhost(k, p, i, dt, S.cfg.mode !== 'party' && !k.root.visible);
        if (!k.root.visible) { k.wasDead = true; return; }
        const x = o ? o.x : p.x, z = o ? o.z : p.z, y = o ? heightAt(S.H, x, z) : p.y;
        const f = k.warp || k.wasDead ? 1 : fast ? this.calm || 0.6 : o && o.mine ? 1 : 1 - Math.exp(-9 * dt), fa = o && o.mine ? 1 : 1 - Math.exp(-12 * dt);
        k.warp = k.wasDead = false;
        // Shield bubble (brighter the stronger it is) and a block of ice.
        k.sh = lerp(k.sh, p.shield ? 0.55 + p.shield / 130 : 0, 1 - Math.exp(-6 * dt)); k.hit *= Math.exp(-5 * dt);
        k.bubble.visible = p.alive && (k.sh > 0.02 || k.hit > 0.05);
        k.bubble.material.uniforms.a.value = Math.max(k.sh, k.hit); k.bubble.material.uniforms.hit.value = k.hit; k.bubble.scale.setScalar(1 + k.hit * 0.12 + Math.sin(this.time * 2.4 + i) * 0.012);
        k.ice.visible = p.alive && p.frozen;
        const king = p.alive && this.leaders.has(p.id);
        if (king && !k.crown) { k.crown = makeCrown(); k.root.add(k.crown); }
        if (k.crown) { k.crown.visible = king; k.crown.position.y = 4.15 + Math.sin(this.time * 2 + i) * 0.14; k.crown.rotation.y = this.time * 0.9; }
        if (fast || f === 1) { k.x = lerp(k.x, x, f); k.y = lerp(k.y, y, f); k.z = lerp(k.z, z, f); } else {
          // Between volleys, others drive to their spot instead of sliding there.
          const dx = x - k.x, dz = z - k.z, d = Math.hypot(dx, dz), s = d > 0.01 ? Math.min(f, (13 * dt) / d) : 1;
          k.x += dx * s; k.z += dz * s; k.y = lerp(k.y, heightAt(S.H, k.x, k.z), Math.min(1, 20 * dt));
        }
        k.yaw = angLerp(k.yaw, o ? o.yaw : p.yaw, fa); k.pitch = lerp(k.pitch, o ? o.pitch : p.pitch, fa); k.hy = angLerp(k.hy, o ? o.hull : p.hull, 1 - Math.exp(-10 * dt));
        k.root.position.set(k.x, k.y, k.z);
        const [gx, gz] = gradAt(S.H, k.x, k.z);
        q.setFromUnitVectors(up, nrm.set(-gx, 1.15, -gz).normalize()); k.tilt.slerp(q, 1 - Math.exp(-10 * dt));
        k.hull.quaternion.copy(k.tilt).multiply(q.setFromAxisAngle(up, -k.hy * RAD));
        k.turret.rotation.y = -k.yaw * RAD; k.kick *= Math.exp(-9 * dt);
        k.barrel.rotation.x = k.pitch * RAD; k.barrel.position.z = k.kick * 0.5; k.barrel.position.y = 0.42;
      });
      for (const c of S.crates) { const m = this.crates.get(c.id); if (m) { const h = heightAt(S.H, c.x, c.z); m.position.y = Math.max(h, m.position.y - 22 * dt); m.rotation.y = Math.sin(this.time * 1.5 + c.id) * 0.25; } }
      this.syncShots();
      this.drift.x += S.wind[0] * 3.2 * dt; this.drift.z += S.wind[1] * 3.2 * dt; this.drift.y -= 5 * dt;
    }
    if (this.fall) this.sink(dt);
    this.brink.material.opacity = 0.65 + Math.sin(this.time * 4) * 0.3;
    this.stepParticles(dt);
    this.moveCamera(real);
    this.clearSight();
    for (const g of this.glass) g.material.uniforms.time.value = this.time;
    this.snowMat.uniforms.time.value = this.time; this.snowMat.uniforms.px.value = this.partMat.uniforms.px.value = this.ratio * (this.h / 900 + 0.25);
    this.r.render(this.scene, this.camera);
    this.placeTags(real);
    this.adapt(real);
  }
  /** Ghosts bob about where they fell, and swoop when they are up to something. */
  floatGhost(k, p, i, dt, on) {
    if (!on) { if (k.ghost) k.ghost.visible = false; return; }
    if (!k.ghost) { k.ghost = makeGhost(p.color, p.hat); this.world.add(k.ghost); k.ghost.visible = false; }
    const g = k.ghost.position, a = this.time * 0.5 + i * 2.1, late = !p.x && !p.z ? 9 : 2.6; // latecomers never had a tank
    const w = k.swoop && this.time < k.swoop.until ? k.swoop : null;
    const x = w ? w.x : p.x + Math.sin(a) * late, z = w ? w.z : p.z + Math.cos(a) * late, y = (w ? w.y : heightAt(this.S.H, x, z) + 5.5) + Math.sin(this.time * 2.2 + i) * 0.5;
    if (!k.ghost.visible) { if (!k.haunting) g.set(p.x, heightAt(this.S.H, p.x, p.z) + 0.5, p.z); k.haunting = true; }
    const f = 1 - Math.exp(-(w ? 6 : 1.6) * dt); g.x += (x - g.x) * f; g.y += (y - g.y) * f; g.z += (z - g.z) * f;
    k.ghost.rotation.set(Math.sin(this.time * 1.7 + i) * 0.1, Math.atan2(this.pos.x - g.x, this.pos.z - g.z) + Math.PI, Math.sin(this.time * 1.3 + i) * 0.12);
    k.ghost.visible = Math.hypot(this.pos.x - g.x, this.pos.y - g.y, this.pos.z - g.z) > 7; // never in your face
  }
  /** Sends ghost i to hover beside a spot for a moment. */
  swoop(i, x, y, z, secs) { const k = this.tanks[i]; if (k) k.swoop = { x: x + 1.8, y: y + 6.5, z: z + 1.8, until: this.time + secs }; }
  /** A snowball dropped from a ghost's hands, and the splat. */
  toss(x, y, z, secs) { for (let k = 0; k < 14; k++) this.puff(x + 1.4 - (k % 3) * 0.12, y + 6.2 + k * 0.09, z + 1.4 - (k % 2) * 0.12, -1.4 / secs, -5.2 / secs, -1.4 / secs, secs, 1.1 - k * 0.05, 0xf4faff, { drag: 0 }); }
  splat(x, y, z) { this.burst(x, y + 1.4, z, 34, 8, [0xffffff, 0xdff1ff], { g: 14, life: 0.9, size: 0.6, up: 3 }); }
  whirl() { for (let k = 0; k < 130; k++) { const a = Math.random() * 6.283, r = 8 + Math.random() * 34; this.puff(Math.sin(a) * r, 8 + Math.random() * 14, Math.cos(a) * r, Math.cos(a) * 26, Math.random() * 3, -Math.sin(a) * 26, 1.5, 0.7, 0xeaf6ff, { drag: 0.1 }); } }

  /** A speech bubble. It stays put if its tank is gone. */
  talk(i, text, ghost) {
    const k = this.tanks[i]; if (!k) return;
    this.hush(i);
    const el = document.createElement('div'), s = document.createElement('span'); el.className = 'bubble' + (ghost ? ' boo' : ''); s.textContent = text; el.append(s); this.tagBox.append(el);
    const at = ghost && k.ghost ? k.ghost.position : k;
    (this.bubbles || (this.bubbles = [])).push({ el, i, ghost, x: at.x, y: at.y, z: at.z, t: 0, life: 2.3 + text.length * 0.03 });
  }
  /** Removes what tank i, or everyone, is saying. */
  /** Has the phone taken the graphics chip away? */
  lost() { return this.r.getContext().isContextLost(); }
  hush(i) { this.bubbles = (this.bubbles || []).filter((b) => { if (i !== undefined && b.i !== i) return true; b.el.remove(); return false; }); }
  placeBubbles(dt) {
    this.bubbles = (this.bubbles || []).filter((b) => {
      b.t += dt; if (b.t > b.life) { b.el.remove(); return false; }
      const k = this.tanks[b.i], alive = this.S.players[b.i].alive;
      if (b.ghost ? k.ghost : alive) { const p = b.ghost ? k.ghost.position : k; b.x = p.x; b.y = p.y; b.z = p.z; }
      const v = (this.tv || (this.tv = new T.Vector3())).set(b.x, b.y + (b.ghost ? 3.6 : this.leaders.has(this.S.players[b.i].id) ? 7.4 : 5.6), b.z).project(this.camera), ok = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.2;
      b.el.style.display = ok ? '' : 'none'; if (!ok) return true;
      const half = b.half || (b.half = b.el.firstChild.offsetWidth / 2 + 6), x = ((v.x + 1) / 2) * this.w, at = Math.max(half, Math.min(this.w - half, x)), high = b.el.firstChild.offsetHeight + (this.hudBottom || 0) + 12;
      b.el.style.transform = `translate(${at.toFixed(1)}px,${Math.max(high, ((1 - v.y) / 2) * this.h).toFixed(1)}px)`; b.el.style.setProperty('--tip', Math.max(-half + 22, Math.min(half - 22, x - at)).toFixed(0) + 'px'); b.el.style.opacity = Math.min(1, (b.life - b.t) * 4);
      return true;
    });
  }
  /** Lower the resolution if this phone cannot keep up. */
  adapt(dt) {
    if (dt > 0.09) return;
    this.slow = lerp(this.slow, dt, 0.03); this.settled = (this.settled || 0) + dt;
    if (this.settled < 3 || this.slow < 0.027) return;
    if (this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.35); this.resize(); } else if (this.sun.castShadow) this.sun.castShadow = false; else if (this.ratio > 0.7) { this.ratio = 0.7; this.resize(); }
    this.settled = 0;
  }

  // ---------- camera ----------
  // cam: { mode:'aim', x,z,yaw,pitch } | { mode:'orbit' } | { mode:'chase', x,y,z,vx,vz } | { mode:'spot', x,y,z }
  setCam(cam) { this.cam = cam; }
  /** How high a camera must be to see a spot over the hills in between. */
  rise(at, a, d, h) {
    const sx = Math.sin(a * RAD) * d, sz = Math.cos(a * RAD) * d, y = at.y + 1.2; let need = at.y + h;
    for (let u = 0.12; u <= 1; u += 0.08) need = Math.max(need, y + (heightAt(this.S.H, at.x + sx * u, at.z + sz * u) + 0.9 - y) / u);
    return Math.min(need, at.y + h + 18);
  }
  moveCamera(dt) {
    const c = this.cam || { mode: 'orbit' }, P = this.goalP || (this.goalP = new T.Vector3()), L = this.goalL || (this.goalL = new T.Vector3());
    let k = 3.2;
    const fit = this.w < this.h ? 1.32 : 1;
    if (c.mode === 'aim') {
      // `eye` places the camera independently of the barrel; without one it sits behind.
      const dx = dsin(c.yaw), dz = -dcos(c.yaw), y = heightAt(this.S.H, c.x, c.z), eye = c.eye || { yaw: c.yaw, tilt: 26 }, d = (c.eye ? (this.w < this.h ? 19 : 17) : 14) * this.zoom;
      // Seen from the side, look nearer the tank so it stays on a narrow screen.
      const along = Math.max(0, dcos(eye.yaw - c.yaw)), tall = this.w < this.h, flat = dcos(eye.tilt) * d, ahead = c.eye ? (tall ? 1 : 5) + (tall ? 10 : 6) * along * along : 13;
      P.set(c.x - dsin(eye.yaw) * flat, y + 0.8 + dsin(eye.tilt) * d, c.z + dcos(eye.yaw) * flat);
      L.set(c.x + dx * ahead, y + 2.4 + c.pitch * 0.05, c.z + dz * ahead);
      P.y = Math.max(P.y, heightAt(this.S.H, P.x, P.z) + 2.5);
      // Rise until no hill stands between the camera and the tank.
      let need = P.y;
      const wx = dcos(eye.yaw) * 1.7, wz = dsin(eye.yaw) * 1.7; // half a tank to either side
      for (let u = 0.15; u < 1; u += 0.1) { const qx = c.x + (P.x - c.x) * u, qz = c.z + (P.z - c.z) * u, h = Math.max(heightAt(this.S.H, qx, qz) + 0.8, heightAt(this.S.H, qx + wx * (1 - u), qz + wz * (1 - u)), heightAt(this.S.H, qx - wx * (1 - u), qz - wz * (1 - u))); need = Math.max(need, y + 1.2 + (h - y - 1.2) / u); }
      P.y = Math.min(need, P.y + 16);
      k = 9;
    } else if (c.mode === 'chase') {
      const s = Math.hypot(c.vx, c.vz) || 1;
      P.set(c.x - (c.vx / s) * 15, c.y + 8, c.z - (c.vz / s) * 15); L.set(c.x, c.y - 1, c.z);
      P.y = Math.max(P.y, heightAt(this.S.H, P.x, P.z) + 3); k = 4.5;
    } else if (c.mode === 'spot') {
      const a = Math.atan2(this.pos.x - c.x, this.pos.z - c.z), far = c.far || 1, d = 21 * fit * far;
      P.set(c.x + Math.sin(a) * d, c.y + 14 * far, c.z + Math.cos(a) * d); L.set(c.x, c.y, c.z);
      P.y = Math.max(P.y, heightAt(this.S.H, P.x, P.z) + 3); k = 3.5;
    } else if (c.mode === 'cine') { // a camera on a tripod: `a` is where it stands
      const d = c.d * fit; P.set(c.x + Math.sin(c.a * RAD) * d, this.rise(c, c.a, d, c.h * fit), c.z + Math.cos(c.a * RAD) * d); L.set(c.x, c.y + c.ly, c.z); k = c.k || 6;
    } else {
      const o = this.orbit, d = (this.w < this.h ? 118 : 100) * fit * o.zoom * (this.shrink || 1) * (this.S ? 0.62 + 0.38 * (this.S.land / 46) : 1), a = o.yaw * RAD, e = o.pitch * RAD;
      if (c.spin) o.yaw += dt * c.spin;
      const tx = c.tx || 0, tz = c.tz || 0, ty = c.ty === undefined ? 6 : c.ty;
      P.set(tx + Math.sin(a) * Math.cos(e) * d, ty + Math.sin(e) * d, tz + Math.cos(a) * Math.cos(e) * d); L.set(tx, ty, tz);
      k = 4;
    }
    const f = this.cut ? 1 : 1 - Math.exp(-k * dt); this.cut = false;
    if (!this.lookAt) this.lookAt = L.clone();
    this.pos.lerp(P, f); this.lookAt.lerp(L, f);
    if (this.S && Math.hypot(this.pos.x, this.pos.z) < EDGE) this.pos.y = Math.max(this.pos.y, heightAt(this.S.H, this.pos.x, this.pos.z) + 1.2);
    this.shake *= Math.exp(-4.5 * dt);
    const s = this.shake * 0.7;
    this.camera.position.set(this.pos.x + (Math.random() - 0.5) * s, this.pos.y + (Math.random() - 0.5) * s, this.pos.z + (Math.random() - 0.5) * s);
    this.camera.lookAt(this.lookAt);
    // Leave room for the bottom controls on phones.
    const lift = this.lift || 0, side = this.side || 0;
    if (lift || side) this.camera.setViewOffset(this.w, this.h, side, lift, this.w, this.h); else this.camera.clearViewOffset();
  }
  heading() { return (Math.atan2(this.lookAt.x - this.pos.x, -(this.lookAt.z - this.pos.z)) * 180) / Math.PI; }
  place(el, x, y, z) {
    const v = (this.tv || (this.tv = new T.Vector3())).set(x, y, z).project(this.camera);
    const ok = v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.15, py = ((1 - v.y) / 2) * this.h;
    el.style.display = ok ? '' : 'none';
    if (ok) el.style.transform = `translate(${(((v.x + 1) / 2) * this.w).toFixed(1)}px,${py.toFixed(1)}px)`;
    return ok ? py : -1;
  }
  placeTags(dt) {
    if (!this.S) return;
    this.placeBubbles(dt);
    this.tanks.forEach((k, i) => {
      const p = this.S.players[i];
      const boo = !p.alive && k.ghost && k.ghost.visible;
      if ((!p.alive && !boo) || this.hideTags) { k.tag.style.display = 'none'; return; }
      k.tag.classList.toggle('boo', !!boo);
      if (boo) { const g = k.ghost.position; k.tag.classList.remove('self', 'under', 'lined'); if (k.ft) { k.ft = ''; k.far.textContent = ''; } this.place(k.tag, g.x, g.y + 3.6, g.z); return; }
      k.tag.classList.toggle('self', !!(this.cam && this.cam.mode === 'aim' && Math.hypot(this.cam.x - k.x, this.cam.z - k.z) < 0.5));
      const king = this.leaders.has(p.id); k.tag.classList.toggle('king', king);
      const py = this.place(k.tag, k.x, k.y + (king ? 6 : 4.1), k.z), top = this.hudBottom || 0;
      k.tag.classList.toggle('under', py - 22 < top && py + 44 > top); // name below the tank when the top bar would hide it
      const far = this.from && this.from.i !== i ? ` ${Math.round(Math.hypot(k.x - this.from.x, k.z - this.from.z))} m` : '';
      if (k.ft !== far) { k.ft = far; k.far.textContent = far; }
      k.tag.classList.toggle('lined', this.lined === i);
      if (k.shown !== p.shield) { k.shown = p.shield; k.shBar.style.width = (p.shield / MAX_SHIELD) * 100 + '%'; k.shBox.hidden = !p.shield; }
      if (k.hp !== p.hp) { k.hp = p.hp; k.bar.style.width = (p.hp / p.max) * 100 + '%'; k.bar.className = p.hp < p.max * 0.35 ? 'low' : ''; }
    });
    this.floaters = this.floaters.filter((f) => {
      f.t += dt; if (f.t > 1.7) { f.el.remove(); return false; }
      f.y += dt * 2.2; this.place(f.el, f.x, f.y, f.z); f.el.style.opacity = Math.min(1, (1.7 - f.t) * 2); return true;
    });
  }
}
