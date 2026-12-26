// The modelled toys: every one unpacks into a sound shape, and everything that flies has one.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import { toy, toyNames } from '../js/toys.js'; import { shotModel, makeTank, makeGhost, hatOn, bake, COLORS } from '../js/models.js'; import { WEAPONS } from '../js/weapons.js';
import { Figure, posed } from '../js/box/figure.js'; import { MEN } from '../js/box/men.js'; import { MOVES } from '../js/box/sim.js'; import { Vector3 } from '../vendor/three.min.js';

test('every toy unpacks into whole triangles with colours and a sensible size', () => {
  assert.ok(toyNames().length > 60);
  for (const name of toyNames()) {
    const g = toy(name, 0xff0000), n = g.attributes.position.count, I = g.index.array; assert.ok(n > 3 && I.length % 3 === 0 && I.length, name);
    for (const k of ['normal', 'color', 'surf']) assert.equal(g.attributes[k].count, n, name + ' ' + k);
    for (const i of I) assert.ok(i < n, name + ' points at a corner that is not there'); for (const v of g.attributes.position.array) assert.ok(Math.abs(v) < 60, name + ' is not the size of a toy'); for (const v of g.attributes.color.array) assert.ok(v >= 0 && v < 4, name);
  }
});
test('every weapon that flies has its own model', () => {
  const plain = shotModel('nothing of the kind').attributes.position.count;
  for (const [w, W] of Object.entries(WEAPONS)) if (!['heal', 'shield'].includes(W.kind) && w !== 'snowball') { const g = shotModel(w); g.computeBoundingSphere(); assert.ok(g.attributes.position.count !== plain || ['boulder', 'blizzard'].includes(w), w + ' flies as a plain snowball'); assert.ok(g.boundingSphere.radius > 0.6 && g.boundingSphere.radius < 3.2, w + ' ' + g.boundingSphere.radius); }
});
test('every tank and ghost can be built, in every colour and hat', () => {
  for (let c = 0; c < COLORS.length; c++) for (let h = 0; h < 8; h++) { assert.ok(makeTank(c, h).turret.geometry.attributes.position.count > 500); assert.ok(makeGhost(c, h).geometry.attributes.position.count > 500); assert.ok(bake(hatOn(h, 0, 0, 0)).attributes.position.count > 50); }
});

/** A boxer who stands on the left and does this for `ticks`, drawn so many times a second. each: called after every picture. → the boxer */
function boxer(man, act, ticks, rate, each = () => {}) {
  const f = new Figure(man, 0), face = new Vector3(2.84, 2.45, 0), one = 60 / rate; let was = ''; const draw = (act, t) => { f.flow(posed({ act, stun: 13, meter: 0 }, t, 0), 1 / rate, act !== was, 0.03); was = act; f.root.rotation.y = -Math.PI / 2 - 0.3; f.root.position.set(f.now.step * 0.95, 0, 0); f.aim(face, -1); f.root.updateMatrixWorld(true); };
  for (let k = 0; k < 20; k++) draw('idle', 0); each(f, 0); for (let t = one; t <= ticks + 1e-6; t += one) { draw(act, t); each(f, t); } return { f, face };
}
test('a punch is on its way in the first picture after the button, and there when it counts', () => {
  const at = (f, arm) => f.at(f.arms[arm].g);
  for (const man of Object.keys(MEN)) for (const [act, arm] of [['jab', 0], ['wallop', 1]]) for (const rate of [30, 60, 120]) {
    const way = [], { f, face } = boxer(man, act, MOVES[act].wind, rate, (f) => way.push(at(f, arm))), who = `${man}, ${act}, ${rate} pictures a second`;
    assert.ok(way[1].distanceTo(way[0]) > 0.02, `${who}: nothing to see yet after ${way[1].distanceTo(way[0])}`); assert.ok(at(f, arm).distanceTo(face) < 0.8, `${who}: still ${at(f, arm).distanceTo(face)} away from the face`);
  }
});
test('the boxers move alike on a slow and on a fast phone, and stand still in no picture', () => {
  for (const act of ['jab', 'wallop', 'dirty', 'hurt', 'down', 'rise', 'trip', 'open']) { const seen = [30, 60, 120].map((rate) => { const l = []; boxer('santa', act, 60, rate, (f, t) => { if (Math.abs(t % 10) < 1e-6) l.push(f.at(f.arms[1].g)); }); return l; }); for (const l of seen) l.forEach((p, i) => assert.ok(p.distanceTo(seen[1][i]) < 0.12, `${act}, tick ${i * 10}: ${p.distanceTo(seen[1][i])}`)); }
  let last = null, still = 0; boxer('mrs', 'wallop', MOVES.wallop.wind, 60, (f) => { const p = f.at(f.arms[1].g); if (last && p.distanceTo(last) < 0.004) still++; last = p; }); assert.equal(still, 0);
});

test('publishing takes every folder along that the game needs', () => {
  const at = new URL('../', import.meta.url), cp = readFileSync(new URL('.github/workflows/pages.yml', at), 'utf8').match(/cp -r (.*) _site/)[1].split(' ');
  for (const d of readdirSync(at, { withFileTypes: true })) if (d.isDirectory() && !d.name.startsWith('.') && !['art', 'docs', 'tests', 'node_modules'].includes(d.name)) assert.ok(cp.includes(d.name), `${d.name} is not published`);
});
