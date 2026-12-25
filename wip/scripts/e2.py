from ed import ed
ed('js/sled/models.js',
("WIRE = 6.1,","WIRE = 4.7,"),
("add(i, ['cane-post', null, [p.x, high(L, p.x, 0) - 0.05, s * 1.62], [0, 0, 0], 0.5]);","{ const x = p.x0 < -0.7 ? p.x0 + 0.12 : p.x1 > 0.7 ? p.x1 - 0.12 : 0; if (x) add(i, ['cane-post', null, [x, high(L, x, 0) - 0.05, s * 1.62], [0, 0, 0], 0.5]); }"),
("dir = new T.Vector3(...look.dir).normalize()","dir = new T.Vector3(look.dir[0], look.dir[1] * 0.42, look.dir[2]).normalize()"),
("c.copy(dim).lerp(sun, Math.min(1, smooth(l * 1.15) * (0.35 + 0.65 * h) + 0.1 * h));","c.copy(dim).lerp(sun, Math.min(1, smooth(l * 1.08 - 0.06) * (0.28 + 0.72 * smooth(h)))).lerp(rim, 0.55 * smooth(l * 3 - 2) * h);"),
("dim = haze(look.puff[1]),","dim = haze(look.puff[1]), rim = haze(look.puff[2]),"),
("['g.fillStyle = '#eef6ff'","['g.fillStyle = '#eef6ff'") if False else ("const blue = '#3f74cc'","const blue = '#2f62c4'"),
)
ed('js/sled/view.js',
("(this.see = LOOKS[(M.id + M.r) % 3 === 1 ? (M.r % 2 ? 1 : 0) : (M.r + (M.id % 2 ? 0 : 0)) % 3]);","(this.see = LOOKS[M.r % 3 ? 1 + ((M.r + (M.id % 2)) % 2) : 0]);"),
("puff: [0xffd9c4, 0x9a78b8], halo: 0.5","puff: [0xffc9b2, 0x9a7cc4, 0xfff0cf], halo: 0.5"),
("puff: [0xffffff, 0xa9cdee],","puff: [0xf2f8ff, 0x86b6e6, 0xffffff],"),
("puff: [0x9db4f2, 0x2c3a7c],","puff: [0x7f97e0, 0x28346f, 0xc4d4ff],"),
("if (out || g.crowd) z1 += g.crowd && !out ? 1.2 : 5.5; // the cable cars as well","if (out || g.crowd) z1 += out || g.men.some((m) => m && m.fell) ? 4.4 : 1.2; // the cable cars as well"),
)
