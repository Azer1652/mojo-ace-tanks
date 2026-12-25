def ed(p, *prs):
    s=open(p).read()
    for a,b in prs:
        assert s.count(a)==1,(p,a[:80],s.count(a)); s=s.replace(a,b)
    open(p,'w').write(s)
s=open('js/sled/models.js').read()
i=s.index("/** A bear on a sled. root stands"); j=s.index("/** Shadows are drawn with the simple version")
s=s[:i]+"""// A bear on a sled is five things that move by themselves, and still only one draw: every corner knows which of the five it belongs to.
const MOVES = 'attribute float part;uniform mat4 bones[5];\\n';
const boned = (m, bones, key) => { const was = m.onBeforeCompile; m.onBeforeCompile = (s) => { if (was) was(s); s.uniforms.bones = bones; s.vertexShader = MOVES + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\\nobjectNormal=mat3(bones[int(part+.5)])*objectNormal;').replace('#include <begin_vertex>', '#include <begin_vertex>\\ntransformed=(bones[int(part+.5)]*vec4(position,1.)).xyz;'); }; m.customProgramCacheKey = () => key; return m; };
/** root stands on the ground and points where it goes, rock leans and squashes, bear moves on its seat: these are only places. skin is what you see. Toys look to -z. */
export function makeRider(ink, hat, kind, crown) {
  const spot = (up, x = 0, y = 0, z = 0) => { const o = new T.Object3D(); o.position.set(x, y, z); if (up) up.add(o); return o; }, root = spot(null), rock = spot(root), sled = spot(rock), bear = spot(rock, 0, 0.36, 0.06), body = spot(bear), head = spot(bear, 0, 0.58, 0), arms = [-1, 1].map((s) => spot(bear, s * 0.22, 0.44, 0.02));
  const list = [['bumper', ink, 0], ['sled-' + (kind % 8), ink, 0], ['bear-body', ink, 1], ['bear-head', ink, 2], ...hatOn(hat, 0, 0, 0).map((h) => [h[0], h[1], 2, [0, 0.5, 0.02], 0.4]), ...(crown ? [['crown', null, 2, [0, 1.0, 0], 0.3]] : []), ['bear-arm', null, 3], ['bear-arm', null, 4]], geo = bake(list.map(([n, c, , p, s]) => [n, c, p || [0, 0, 0], [0, 0, 0], s || 1])), part = new Float32Array(geo.attributes.position.count); let at = 0; for (const [n, c, k] of list) { const l = toy(n, c === null ? undefined : c).attributes.position.count; part.fill(k, at, at + l); at += l; } geo.setAttribute('part', new T.BufferAttribute(part, 1));
  const bones = { value: [0, 1, 2, 3, 4].map(() => new T.Matrix4()) }, skin = new T.Mesh(geo, boned(toyMaterial(), bones, 'rider')); skin.customDepthMaterial = boned(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), bones, 'riderd'); skin.castShadow = true; skin.frustumCulled = false; lighter(skin); return { root, rock, sled, bear, body, head, arms, skin, bones: bones.value };
}
const GONE = new T.Matrix4().makeScale(0, 0, 0);
/** After everything has been put in its place. */
export function settleRider(k) { k.skin.visible = k.root.visible; if (!k.root.visible) return; k.root.updateMatrixWorld(true); [k.sled, k.body, k.head, k.arms[0], k.arms[1]].forEach((o, n) => k.bones[n].copy(o.visible ? o.matrixWorld : GONE)); }
"""+s[j:]
open('js/sled/models.js','w').write(s)
ed('js/sled/models.js',
("return [p.x0 + (p.x1 - p.x0) * u, p.z1 + (p.z0 - p.z1) * v];","return [p.x0 + (p.x1 - p.x0) * u, p.z0 + (p.z1 - p.z0) * v];"),
("for (const x of [p.x0 + 0.3, p.x1 - 0.3]) add(i, ['cane-post', null, [x, high(L, x, 0) - 0.05, s * 1.62], [0, 0, 0], 0.5]);","add(i, ['cane-post', null, [p.x, high(L, p.x, 0) - 0.05, s * 1.62], [0, 0, 0], 0.5]);"),
("const ROCK = [0x8d8fb8, 0x7d7fae, 0x9a9cc4, 0x6d6f9e]","const ROCK = [0x6a68a0, 0x5a5892, 0x7a79b0, 0x4c4a82]"),
("import { dice } from '../sky.js';","import { dice, haze } from '../sky.js';"),
("sun = new T.Color(look.puff[0]), dim = new T.Color(look.puff[1])","sun = haze(look.puff[0]), dim = haze(look.puff[1])"),
("g.fillStyle = '#9ed8f5'; g.fillRect(-R * m - 60","g.fillStyle = '#5cbcf2'; g.fillRect(-R * m - 60"),
("['#c9efff', '#7cc3ee', '#e6f9ff'][k % 3], 0.35)","['#9be0ff', '#2f97e0', '#c4f0ff'][k % 3], 0.38)"),
)
v=open('js/sled/view.js').read()
v=v.replace("makeRider, pose,","makeRider, settleRider, pose,")
ed_=[("this.scene.remove(k.root); this.strip(k.root); if (k.chute)","this.scene.remove(k.root, k.skin); this.strip(k.root); this.strip(k.skin); if (k.chute)"),
("k = makeRider(ink, p.hat % 8, (M.id + i) % 8)","k = makeRider(ink, p.hat % 8, (M.id + i) % 8, this.leaders.has(p.id))"),
("      if (this.leaders.has(p.id)) { const c = makeCrown(); c.scale.setScalar(0.3); c.position.y = 1.0; k.head.add(c); } this.scene.add(k.root);","      this.scene.add(k.root, k.skin);"),
("import { COLORS, css, makeCrown, shared }","import { COLORS, css, shared }"),
("    this.blobs.count = n;","    for (const k of this.men) if (k) settleRider(k);\n    this.blobs.count = n;"),
("up ? 17.5 : 17;","up ? 22 : 18;"),
]
for a,b in ed_:
    assert v.count(a)==1,(a,v.count(a)); v=v.replace(a,b)
open('js/sled/view.js','w').write(v)
