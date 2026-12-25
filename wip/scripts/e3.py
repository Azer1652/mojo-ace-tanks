import sys; sys.path.insert(0,'/tmp/claude-0/s/274105466986/scratchpad/sled-tmp')
from ed import ed
ed('js/sled/models.js',
("diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.36,.2),vPc.x*(.25+.4*flash));","float bad=vPc.x*(.35+.65*flash);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.42,.36),bad*.75);"),
("'totalEmissiveRadiance*=diffuseColor.rgb;'","'totalEmissiveRadiance*=diffuseColor.rgb;totalEmissiveRadiance+=vec3(1.,.07,.03)*bad*.38;'"),
("float ar=step(0.,-(y-.34)-x*1.25)*step(0.,y+.1-x*.35+.0)*smoothstep(.02,.2,much);","float ar=smoothstep(0.,.03,.5-y-x*1.15)*smoothstep(0.,.03,y+x*.42-.06)*smoothstep(.02,.2,much);"),
("float y=q.y-1.02-much*.34,","float y=q.y-.98-much*.26,"),
("roughness: 0.2, metalness: 0, envMapIntensity: 0.75,","roughness: { ring: 0.5, spin: 0.32, tilt: 0.28 }[L.key] || 0.2, metalness: 0, envMapIntensity: L.key === 'ring' ? 0.4 : 0.7,"),
("g.fillStyle = '#ff9ccb'; wavy","g.fillStyle = '#ff7fbc'; wavy"),
("k % 2 ? '#ffc3e0' : '#ff86bd', 0.3)","k % 2 ? '#ffa9d4' : '#ff62ab', 0.3)"),
("float y=vU.y*far-t*7.,x=abs(vU.x-.5)*2.,v=fract(y*.55+x*.5);","if(vOn<.5)discard;float y=vU.y*far-t*7.,x=abs(vU.x-.5)*2.,v=fract(y*.55+x*.5);"),
("vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 vU;uniform float on,t,far;","vertexShader: 'attribute float there;varying vec2 vU;varying float vOn;void main(){vU=uv;vOn=there;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 vU;varying float vOn;uniform float on,t,far;"),
("o = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-H), m); o.renderOrder = 2; o.visible = false; return o; }\nexport const makeBall","geo = new T.PlaneGeometry(1, 1, 2, LANE), o = new T.Mesh(geo, m); geo.setAttribute('there', new T.BufferAttribute(new Float32Array((LANE + 1) * 3), 1)); o.frustumCulled = false; o.renderOrder = 2; o.visible = false; return o; }\n/** Lays it over the top from (x, z), l metres in the direction (dx, dz). It follows the ground, and stops where there is none. */\nexport function layLane(o, x, z, dx, dz, l, w, level, there) { const p = o.geometry.attributes.position, a = o.geometry.attributes.there; for (let j = 0, k = 0; j <= LANE; j++) for (let i = 0; i < 3; i++, k++) { const s = ((LANE - j) / LANE) * l, u = (i - 1) * w * 0.5, X = x + dx * s + dz * u, Z = z + dz * s - dx * u; p.setXYZ(k, X, level(X, Z) + 0.06, Z); a.setX(k, there(X, Z) ? 1 : 0); } p.needsUpdate = a.needsUpdate = true; }\nexport const makeBall"),
("const CLOUD = -8.5;","const LANE = 48, CLOUD = -8.5;"),
)
ed('js/sled/view.js',
("puff: [0xf2f8ff, 0x86b6e6, 0xffffff],","puff: [0xdcebfb, 0x6d9fdc, 0xffffff],"),
("makeLane, makeBall","makeLane, layLane, makeBall"),
("const l = leave - enter, mx = b.x + b.dx * (enter + l / 2), mz = b.z + b.dz * (enter + l / 2); o.lane.visible = true; o.lane.position.set(mx, this.level(mx, mz) + 0.12, mz); o.lane.scale.set(BALL * 2.1, 1, l); o.lane.rotation.set(0, Math.atan2(b.dx, b.dz) + Math.PI, 0);","const l = leave - enter; o.lane.visible = true; layLane(o.lane, b.x + b.dx * enter, b.z + b.dz * enter, b.dx, b.dz, l, BALL * 2.1, (x, z) => this.level(x, z), (x, z) => ground(L, x, z, g.tick));"),
("TPS, SIZE, turned }","TPS, SIZE, turned, ground }"),
)
