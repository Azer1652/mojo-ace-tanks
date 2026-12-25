import sys; sys.path.insert(0,'/tmp/claude-0/s/274105466986/scratchpad/sled-tmp')
from ed import ed
ed('js/sled/play.js',("    const M = m.M, was = this.S,","    const M = JSON.parse(JSON.stringify(m.M)) /* on the referee's own phone this would otherwise change by itself */, was = this.S,"))
s=open('js/sled/view.js').read()
i=s.index("    const me = g.watch >= 0 ? g.men[g.watch] : null, out ="); j=s.index("    this.zoom = Math.max(0, this.zoom - dt * 0.9);")
s=s[:i]+"""    // How much of the picture there is: at the top hang the names, at the bottom is the text. T, B: how far up and down from the middle that is, in halves of the screen.
    const me = g.watch >= 0 ? g.men[g.watch] : null, out = !me && !g.crowd && !g.closed, tan = Math.tan((this.camera.fov * Math.PI) / 360), wide = tan * this.camera.aspect, el = up ? 1.02 : 0.88, se = Math.sin(el), ce = Math.cos(el), T1 = 1 - (up ? 210 : 100) / this.h, B1 = 1 - (up ? 60 : 36) / this.h; if (out || (g.crowd && g.men.some((m) => m && m.fell))) { z1 = Math.max(z1, (Q ? this.lift.position.x : this.lift.position.z) + 1.6); x0 = Math.min(x0, -3.4 * this.gap); x1 = Math.max(x1, 3.4 * this.gap); } // the cable cars as well
    const low1 = (B1 * tan) / (se + B1 * tan * ce), high1 = (T1 * tan) / (se - T1 * tan * ce), tall = z1 - z0 + 0.6, broad = x1 - x0 + (up ? 0.5 : 1.4), whole = Math.max(tall / (low1 + high1), broad / 2 / wide), far0 = me ? Math.min(whole, up ? 22 : 18) : whole; let far = Math.max(far0, 11); // the camera is this far away; from there you see from cz - far * low1 to cz + far * high1
    const mid = ((high1 - low1) / 2) * far, half = ((high1 + low1) / 2) * far, fit = (p, a, b, h) => (!me || b - a <= 2 * h ? (a + b) / 2 : clamp(p, a + h, b - h)); let cx = fit(me ? ax(me) + (Q ? me.vz : -me.vx) * 0.2 : 0, x0 - 0.4, x1 + 0.4, far * wide * 0.96), cz = fit(me ? az(me) + (Q ? me.vx : me.vz) * 0.2 : 0, z0 - 0.4, z1 + 0.4, half) - mid;
"""+s[j:]
a="put(this.to, wx, base + (up ? 0 : 0.2) + low * 1.5, wz + (up ? 0.3 : 0.5));"; assert a in s
s=s.replace(a,"put(this.to, wx, base + low * 1.5, wz);")
a="p.y + (m.fell ? 1.7 : 1.75) * (k.big || 1), p.z)"; assert a in s
s=s.replace(a,"p.y + (m.fell ? -1.25 : 1.75 * (k.big || 1)), p.z)")
open('js/sled/view.js','w').write(s)
