// What the pictures of all games share: one graphics context, the light, the
// particles, the labels floating over things, and coping with slower phones.
import * as T from '../vendor/three.min.js';

export const C = (h) => new T.Color(h);
export const lerp = (a, b, t) => a + (b - a) * t;
export const angLerp = (a, b, t) => { let d = b - a; d -= Math.round(d / 360) * 360; return a + d * t; };
const MAXP = 1800;

// One context for every game: phones allow only a few, and each takes memory.
let gfx = null;
function graphics(canvas) {
  if (gfx) return gfx;
  const r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
  return (gfx = { r, ratio: Math.min(window.devicePixelRatio || 1, 2), shadows: true, mirrors: new Map() });
}
/** What shiny things reflect: the sky and ground of this mood, a tall window and strings of lights. */
function mirror(t) {
  const key = [t.sky, t.ground, t.sun, t.glow].join(); if (gfx.mirrors.has(key)) return gfx.mirrors.get(key);
  let env = null;
  try {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), hex = (h, k) => '#' + C(h).multiplyScalar(k).getHexString(), gr = g.createLinearGradient(0, 0, 0, 256);
    for (const [at, col] of [[0, hex(t.sky, 0.5)], [0.4, hex(t.sky, 0.34)], [0.5, hex(t.sky, 0.55)], [0.53, hex(t.ground, 0.5)], [1, hex(t.ground, 0.22)]]) gr.addColorStop(at, col); g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
    g.filter = 'none'; const glow = (x, y, w, h, col, a) => { for (const o of [-512, 0, 512]) { const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, col); q.addColorStop(0.55, col); q.addColorStop(1, 'rgba(255,255,255,0)'); g.save(); g.globalAlpha = a; g.translate(x + o, y); g.scale(w, h); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); } };
    g.globalCompositeOperation = 'lighter'; const a = (Math.atan2(t.dir[2], t.dir[0]) / 6.2832 + 0.5) * 512;
    glow(a, 62, 34, 40, '#fff6e4', 1); glow(a + 230, 70, 60, 22, hex(t.sky, 0.9), 0.8); glow(a + 120, 40, 40, 14, '#ffffff', 0.35);
    for (let k = 0; k < 34; k++) glow((k * 512) / 34, 100 + Math.sin(k * 1.3) * 9, 3.4, 3.4, hex(t.glow[k % t.glow.length], 1), 0.95);
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.mapping = T.EquirectangularReflectionMapping;
    const p = new T.PMREMGenerator(gfx.r); env = p.fromEquirectangular(tex).texture; p.dispose(); tex.dispose();
  } catch (e) { console.warn('no reflections', e.message); } // it all works without, only less shiny
  gfx.mirrors.set(key, env); return env;
}

// Ripples (red, green), glitter (blue) and patches (alpha), tiled over all snow.
let grain = null;
function grains() {
  if (grain) return grain;
  const n = 128, a = new Uint8Array(n * n * 4), h = new Float32Array(n * n); let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const [step, high] of [[32, 1], [16, 0.6], [8, 0.4], [4, 0.24]]) { const k = n / step, q = Array.from({ length: k * k }, rnd), e = (t) => t * t * (3 - 2 * t); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = Math.floor(x / step), j = Math.floor(y / step), u = e(x / step - i), v = e(y / step - j), g = (i, j) => q[(j % k) * k + (i % k)]; h[y * n + x] += high * lerp(lerp(g(i, j), g(i + 1, j), u), lerp(g(i, j + 1), g(i + 1, j + 1), u), v); } }
  const at = (x, y) => h[((y + n) % n) * n + ((x + n) % n)], b = (v) => Math.max(0, Math.min(255, Math.round(v)));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) a.set([b(128 + (at(x - 1, y) - at(x + 1, y)) * 620), b(128 + (at(x, y - 1) - at(x, y + 1)) * 620), b(rnd() * 255), b((at(x, y) / 2.24) * 255)], (y * n + x) * 4);
  grain = new T.DataTexture(a, n, n); grain.wrapS = grain.wrapT = T.RepeatWrapping; grain.magFilter = T.LinearFilter; grain.minFilter = T.LinearMipmapLinearFilter; grain.generateMipmaps = true; grain.anisotropy = 4; grain.needsUpdate = true; return grain;
}
/** Snow and other rough ground: ripples, and glitter wherever it is white. Cheaper to draw than a shiny material. size: how large the ripples are. */
export function snowy(o = {}, size = 9, glitter = 1) {
  const m = new T.MeshLambertMaterial({ vertexColors: true, ...o });
  m.onBeforeCompile = (s) => {
    s.uniforms.grain = { value: grains() };
    s.vertexShader = 'varying vec3 vWorld;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nvWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = 'varying vec3 vWorld;uniform sampler2D grain;\n' + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec4 grA=texture2D(grain,vWorld.xz/${(size * 1).toFixed(2)}),grB=texture2D(grain,vWorld.zx/${(size * 0.27).toFixed(2)});diffuseColor.rgb*=.93+.14*grA.a;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4((grA.r-.5)*.5+(grB.r-.5)*.34,0.,(grA.g-.5)*.5+(grB.g-.5)*.34,0.)).xyz);')
      .replace('#include <opaque_fragment>', `vec3 toEye=cameraPosition-vWorld;float farOff=length(toEye);vec4 gl=texture2D(grain,vWorld.xz*.43);float white=smoothstep(.45,.75,min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)));
        outgoingLight+=white*smoothstep(.9,1.,fract(gl.b*5.+dot(toEye/farOff,vec3(2.3,3.7,2.9))))*step(.86,gl.b)*smoothstep(70.,8.,farOff)*${(glitter * 0.9).toFixed(2)};\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `snow${size},${glitter}`; return m;
}

export class Scene3D {
  /** reach: how far from its target the sun casts shadows. fov: [upright, sideways]. */
  constructor(canvas, tags, { reach = 50, near = 0.5, far = 900, fov = [66, 52] } = {}) {
    this.canvas = canvas; this.r = graphics(canvas).r; this.fov = fov;
    this.tagBox = document.createElement('div'); tags.append(this.tagBox);
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(55, 1, near, far);
    this.time = 0; this.floaters = []; this.shake = 0; this.slow = 0;
    this.sun = new T.DirectionalLight(0xffffff, 2);
    this.sun.castShadow = gfx.shadows;
    const sc = this.sun.shadow; sc.mapSize.set(2048, 2048); sc.bias = -0.0006; sc.normalBias = 0.12;
    Object.assign(sc.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 5, far: 170 });
    this.hemi = new T.HemisphereLight(0xffffff, 0x888888, 1);
    this.flash = new T.PointLight(0xffa040, 0, 45, 1.4);
    this.scene.add(this.sun, this.hemi, this.flash);
    this.buildParticles();
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }
  get ratio() { return gfx.ratio; }
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.r.setPixelRatio(gfx.ratio); this.r.setSize(w, h, false);
    this.w = w; this.h = h;
    this.camera.aspect = w / h; this.camera.fov = this.fov[w < h ? 0 : 1]; this.camera.updateProjectionMatrix();
  }
  /** Another game was on this screen; now it is ours, or the other way round. */
  enter() { this.tagBox.hidden = false; this.sun.castShadow = gfx.shadows; this.resize(); }
  leave() { this.tagBox.hidden = true; }
  /** Has the phone taken the graphics chip away? */
  lost() { return this.r.getContext().isContextLost(); }
  /** Height of the ground, for things that fall and bounce. */
  soil() { return -1e9; }
  /** How big a dot on the screen is, for sizing particles. */
  dot() { return gfx.ratio * (this.h / 900 + 0.25); }
  draw() { this.partMat.uniforms.px.value = this.dot(); this.r.render(this.scene, this.camera); }
  /** Lower the resolution if this phone cannot keep up. */
  adapt(dt) {
    if (dt > 0.09) return;
    this.slow = lerp(this.slow, dt, 0.03); this.settled = (this.settled || 0) + dt;
    if (this.settled < 3 || this.slow < 0.027) return;
    if (gfx.ratio > 1) { gfx.ratio = Math.max(1, gfx.ratio - 0.35); this.resize(); } else if (gfx.shadows) this.sun.castShadow = gfx.shadows = false; else if (gfx.ratio > 0.7) { gfx.ratio = 0.7; this.resize(); }
    this.settled = 0;
  }

  // ---------- light and surroundings ----------
  // t: { sun, sunI, dir, sky, ground, hemi, bg: [middle, edge], glow: [colours of the lights] }
  mood(t) {
    this.sun.color.set(t.sun); this.sun.intensity = t.sunI; this.sun.position.set(...t.dir).multiplyScalar(1.4);
    this.hemi.color.set(t.sky); this.hemi.groundColor.set(t.ground); this.hemi.intensity = t.hemi;
    this.scene.environment = mirror({ glow: t.lamp || [], ...t }); this.scene.environmentIntensity = t.shine || 0.85; if (this.scene.environment) this.hemi.intensity *= 0.62;
    this.backdrop(t);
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
      if (p.g > 5) { const h = this.soil(p.x, p.z); if (p.y < h) { p.y = h; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; } }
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

  // ---------- labels ----------
  place(el, x, y, z) {
    const v = (this.tv || (this.tv = new T.Vector3())).set(x, y, z).project(this.camera);
    const ok = v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.15, py = ((1 - v.y) / 2) * this.h;
    el.style.display = ok ? '' : 'none';
    if (ok) el.style.transform = `translate(${(((v.x + 1) / 2) * this.w).toFixed(1)}px,${py.toFixed(1)}px)`;
    return ok ? py : -1;
  }
  /** A number that drifts up and fades. */
  float(x, y, z, text, cls = '') {
    const el = document.createElement('div'); el.className = 'floater ' + cls; el.textContent = text; this.tagBox.append(el);
    this.floaters.push({ el, x, y, z, t: 0 });
  }
  placeFloaters(dt) {
    this.floaters = this.floaters.filter((f) => {
      f.t += dt; if (f.t > 1.7) { f.el.remove(); return false; }
      f.y += dt * 2.2; this.place(f.el, f.x, f.y, f.z); f.el.style.opacity = Math.min(1, (1.7 - f.t) * 2); return true;
    });
  }
  clearFloaters() { this.floaters.forEach((f) => f.el.remove()); this.floaters = []; }
}
