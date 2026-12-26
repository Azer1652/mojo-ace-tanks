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
    const s = document.createElement('canvas'); s.width = 256; s.height = 128; s.getContext('2d').drawImage(c, 0, 0, 256, 128); tex.image = s; // small: it is blurred anyway, and a big one takes a slow phone a second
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
    s.vertexShader = 'varying vec3 vWorld;varying float vFlat;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nvWorld=(modelMatrix*vec4(transformed,1.)).xyz;vFlat=smoothstep(.5,.92,objectNormal.y);'); // the grain lies flat, so it fades on steep slopes
    s.fragmentShader = 'varying vec3 vWorld;varying float vFlat;uniform sampler2D grain;\n' + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec4 grA=texture2D(grain,vWorld.xz/${(size * 1).toFixed(2)}),grB=texture2D(grain,vWorld.zx/${(size * 0.27).toFixed(2)});diffuseColor.rgb*=.93+.14*mix(.5,grA.a,vFlat);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+vFlat*(viewMatrix*vec4((grA.r-.5)*.5+(grB.r-.5)*.34,0.,(grA.g-.5)*.5+(grB.g-.5)*.34,0.)).xyz);')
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
  enter() { this.thrift(this.took); this.took = null; this.tagBox.hidden = false; this.sun.castShadow = gfx.shadows; this.resize(); }
  leave() { if (this.had) { this.took = { ...gfx }; Object.assign(gfx, this.had); this.had = null; } this.tagBox.hidden = true; }
  /** This game wants to be quicker than the others. What it gives up for that, it gives back when it leaves the screen. */
  thrift(t) { if (!t) return; this.had = this.had || { ratio: gfx.ratio, shadows: gfx.shadows }; gfx.ratio = Math.min(gfx.ratio, t.ratio); gfx.shadows = gfx.shadows && t.shadows; }
  /** Has the phone taken the graphics chip away? */
  lost() { return this.r.getContext().isContextLost(); }
  /** Height of the ground, for things that fall and bounce. */
  soil() { return -1e9; }
  /** How big a dot on the screen is, for sizing particles. */
  dot() { return gfx.ratio * (this.h / 900 + 0.25); }
  draw() { this.partMat.uniforms.px.value = this.dot(); this.r.render(this.scene, this.camera); }
  /** Waits until the graphics chip has really finished what it was asked to draw. */
  settle() { const gl = this.r.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }
  /** Another resolution. That wipes the picture that was just made, so make it again at once: otherwise the screen would be black for a moment. */
  redo() { this.resize(); this.draw(); }
  /** Lower the resolution if this phone cannot keep up. */
  adapt(dt) {
    this.jolts = dt > 0.09 ? (this.jolts || 0) + 1 : 0; if (this.jolts && this.jolts < 10) return; // one long wait says nothing, ten in a row do
    this.slow = lerp(this.slow, dt, this.jolts ? 0.3 : 0.03); this.settled = (this.settled || 0) + dt;
    const fine = this.slow < 0.027; if (this.settled < (this.jolts ? 1.2 : 3) || (fine && this.slow < (this.pace || 0.027))) return; // pace: a game that has to be quicker than that gives up sharpness and shadows sooner
    if (fine) this.thrift(gfx); else this.had = null;
    if (gfx.ratio > 1) { gfx.ratio = Math.max(1, gfx.ratio - 0.35); this.redo(); } else if (gfx.shadows) this.sun.castShadow = gfx.shadows = false; else if (fine) return; else if (gfx.ratio > 0.7) { gfx.ratio = 0.7; this.redo(); } else if (!gfx.plain) { gfx.plain = true; this.scene.environment = null; this.hemi.intensity /= 0.62; } else if (gfx.ratio > 0.5 && this.slow > 0.06) { gfx.ratio = 0.5; this.redo(); }
    this.settled = 0;
  }

  // ---------- light and surroundings ----------
  // t: { sun, sunI, dir, sky, ground, hemi, bg: [middle, edge], glow: [colours of the lights] }
  mood(t) {
    this.sun.color.set(t.sun); this.sun.intensity = t.sunI; this.sun.position.set(...t.dir).multiplyScalar(1.4);
    this.hemi.color.set(t.sky); this.hemi.groundColor.set(t.ground); this.hemi.intensity = t.hemi;
    this.scene.environment = gfx.plain ? null : mirror({ glow: t.lamp || [], ...t }); this.scene.environmentIntensity = t.shine || 0.85; if (this.scene.environment) this.hemi.intensity *= 0.62;
    this.backdrop(t);
  }
  backdrop(t) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
    // A room at Christmas, far out of focus: drawn tiny and stretched, which blurs it.
    const s = document.createElement('canvas'); s.width = 128; s.height = 64; const q = s.getContext('2d'), mix = (a, b, k) => '#' + C(a).lerp(C(b), k).getHexString(), box = (x, y, w, h, col, a = 1) => { q.globalAlpha = a; q.fillStyle = col; for (const o of [-128, 0, 128]) q.fillRect(x + o, y, w, h); };
    const gr = q.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, t.bg[1]); gr.addColorStop(0.42, t.bg[0]); gr.addColorStop(0.56, mix(t.bg[0], t.bg[1], 0.4)); gr.addColorStop(1, t.bg[1]); q.fillStyle = gr; q.fillRect(0, 0, 128, 64);
    for (let k = 0; k < 16; k++) box(k * 8, 0, 4, 38, '#ffffff', 0.018); // striped wallpaper
    box(0, 36.5, 128, 1, mix(t.bg[0], '#e8c9a0', 0.25)); box(0, 37.5, 128, 27, mix(t.bg[1], '#000000', 0.25), 0.8);
    for (const x of [14, 74]) { box(x - 1.6, 12, 15.2, 19, mix(t.bg[0], '#f3e3cf', 0.32)); box(x, 13.5, 12, 16, '#23406f'); box(x, 23, 12, 6.5, '#5f7fae', 0.8); box(x + 5.6, 13.5, 0.9, 16, mix(t.bg[0], '#f3e3cf', 0.32)); box(x, 20.6, 12, 0.9, mix(t.bg[0], '#f3e3cf', 0.32)); box(x - 3.6, 11, 3.4, 23, '#8d2430', 0.9); box(x + 12.2, 11, 3.4, 23, '#8d2430', 0.9); } // windows and curtains
    box(44, 22, 18, 17, mix(t.bg[0], '#c9b6a4', 0.3)); box(42.5, 21, 21, 1.8, mix(t.bg[0], '#f3e3cf', 0.45)); box(47.5, 27, 11, 11, '#1a0806'); for (const [x, y, w, h, col] of [[49, 32, 8, 6, '#ff6a1f'], [50.5, 30, 5, 7, '#ffb03a'], [52, 32.5, 2.4, 4, '#fff0a8']]) box(x, y, w, h, col); // the fire
    q.globalAlpha = 1; q.fillStyle = '#123a28'; for (const [x, w] of [[103, 11], [102.6, 8.4], [102.8, 5.6]]) { const y = 38 - (11 - w) * 3.1; q.beginPath(); q.moveTo(x - w, y); q.lineTo(x, y - 15); q.lineTo(x + w, y); q.fill(); } // the tree
    for (let k = 0; k < 40; k++) { const y = 8 + Math.random() * 29, w = ((y - 6) / 32) * 9; box(103 + (Math.random() * 2 - 1) * w, y, 0.9, 0.9, t.glow[(Math.random() * t.glow.length) | 0], 0.95); } box(101.8, 4.6, 2.2, 2.2, '#ffe08a');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, 1024, 512); g.globalAlpha = 0.5; g.drawImage(s, 5, 4, 1024, 512); g.drawImage(s, -5, -3, 1024, 512); g.globalAlpha = 1;
    g.globalCompositeOperation = 'lighter'; const fire = g.createRadialGradient(424, 268, 8, 424, 268, 190); fire.addColorStop(0, 'rgba(255,130,40,.42)'); fire.addColorStop(1, 'rgba(255,110,30,0)'); g.fillStyle = fire; g.fillRect(200, 60, 450, 420);
    // Strings of out-of-focus fairy lights around the room.
    for (let k = 0; k < 104; k++) {
      const row = k % 2, x = (k / 104) * 1024 + Math.random() * 8, y = 70 + row * 26 + Math.abs(Math.sin(k * 0.24 + row * 1.4)) * 34 + Math.random() * 6, r = 4 + Math.random() * 7;
      const col = t.glow[(Math.random() * t.glow.length) | 0];
      g.globalAlpha = 0.2 + Math.random() * 0.4; g.fillStyle = col;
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
      vertexShader: 'attribute vec4 col;attribute float size;uniform float px;varying vec4 vC;varying vec2 vL;void main(){vC=col;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(px*size*620./max(1.,-m.z),220.*px);vL=vec2(position.x*.21+position.z*.17+col.r*9.,smoothstep(12.,60.,gl_PointSize/px));}',
      // Negative alpha marks glowing particles, which add light instead of covering.
      // The others are shaded like little balls lit from above, and big ones are lumpy like clouds.
      fragmentShader: `varying vec4 vC;varying vec2 vL;void main(){vec2 q=gl_PointCoord-.5;float d=length(q),on=abs(vC.a),an=atan(q.y,q.x);
        if(vC.a<0.){float a=smoothstep(.5,.05,d)*on;gl_FragColor=vec4(mix(vC.rgb,vec3(1.),smoothstep(.2,0.,d)*.75)*a*1.25,0.);}
        else{float l=(abs(sin(an*2.5+vL.x))+.6*abs(sin(an*4.-vL.x*1.7)))*.075*vL.y;float a=smoothstep(.5,.34,d+.09*vL.y-l*step(.001,d))*on;gl_FragColor=vec4(min(vC.rgb*(.88-q.y*.6-q.x*.2+l*1.4*smoothstep(.1,.4,d)),1.)*a,a);}}`,
    });
    this.parts = []; this.partMesh = new T.Points(g, this.partMat); this.partMesh.frustumCulled = false; this.partMesh.renderOrder = 4;
    this.scene.add(this.partMesh);
    // Fireballs boil and burn out from the edge; the ring is the blast running over the ground.
    // They cover what is behind them: light added to white snow would only be white.
    const ball = new T.IcosahedronGeometry(1, 7), ring = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), boil = {
      transparent: true, premultipliedAlpha: true, depthWrite: false,
      vertexShader: `uniform float t,seed;varying vec3 vN,vP,vO;float lump(vec3 p){return sin(p.x*5.+seed+t*5.)*sin(p.y*6.+seed*2.-t*4.)*sin(p.z*5.5+seed*3.+t*3.)+.5*sin(p.x*11.-seed)*sin(p.y*12.+t*6.)*sin(p.z*10.+seed);}void main(){vO=position;vN=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position*(1.+lump(position)*.17),1.);vP=q.xyz;gl_Position=projectionMatrix*q;}`,
      fragmentShader: `uniform float t,seed;uniform vec3 color;varying vec3 vN,vP,vO;float lump(vec3 p){return sin(p.x*5.+seed+t*5.)*sin(p.y*6.+seed*2.-t*4.)*sin(p.z*5.5+seed*3.+t*3.)+.5*sin(p.x*11.-seed)*sin(p.y*12.+t*6.)*sin(p.z*10.+seed);}void main(){vec3 o=normalize(vO);float f=abs(dot(normalize(vN),normalize(vP))),h=lump(o)+.35*lump(o*2.3+seed),heat=f*1.05+h*.5-t*1.2;float a=smoothstep(-.05,.25,heat)*(1.-t*t*t);
        vec3 c=mix(color*.55,color,smoothstep(.0,.3,heat));c=mix(c,mix(color,vec3(1.,.8,.25),.6)*1.1,smoothstep(.3,.6,heat));c=mix(c,vec3(1.,.97,.8),smoothstep(.65,1.05,heat));gl_FragColor=vec4(linearToOutputTexel(vec4(min(c,1.),1.)).rgb*a,a*.96);}`,
    }, blast = { transparent: true, premultipliedAlpha: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float t;uniform vec3 color;varying vec2 vU;void main(){float d=length(vU),e=.35+.6*sqrt(t);float a=(smoothstep(.16*(1.-t)+.03,0.,abs(d-e))*.8+smoothstep(e,0.,d)*.25)*(1.-t)*(1.-t);gl_FragColor=vec4(linearToOutputTexel(vec4(mix(color,vec3(1.),.2),1.)).rgb*a,a*.8);}' };
    const lit = (o) => new T.ShaderMaterial({ ...o, uniforms: { t: { value: 0 }, seed: { value: 0 }, color: { value: C(0) } } });
    this.balls = Array.from({ length: 10 }, () => { const m = new T.Mesh(ball, lit(boil)), o = new T.Mesh(ring, lit(blast)); m.visible = o.visible = false; m.renderOrder = o.renderOrder = 5; this.scene.add(m, o); return { m, o, t: 9, r: 1 }; });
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
      b.t += dt / b.life; if (b.t >= 1) { b.m.visible = b.o.visible = false; continue; }
      b.m.scale.setScalar(b.r * (0.35 + 0.8 * Math.sqrt(b.t))); b.m.material.uniforms.t.value = b.o.material.uniforms.t.value = b.t;
    }
    this.flash.intensity *= Math.max(0, 1 - 7 * dt);
  }
  fireball(x, y, z, r, color, life = 0.45) {
    const b = this.balls[this.ballAt++ % this.balls.length];
    b.t = 0; b.r = r; b.life = life; const c = b.m.material.uniforms.color.value.set(color), k = c.getHSL({}); if (k.l < 0.2 && k.s < 0.5) c.set(0xff8a24); else if (k.s > 0.12) c.setHSL(k.h, Math.max(k.s, 0.85), Math.max(k.l, 0.5)); // even coal and puddings burn brightly
    b.m.position.set(x, y, z); b.m.material.uniforms.seed.value = Math.random() * 9; b.m.visible = true;
    b.o.visible = r > 2; b.o.material.uniforms.color.value.copy(c); b.o.position.set(x, y + 0.5, z); b.o.scale.set(r * 2.1, 1, r * 2.1);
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
