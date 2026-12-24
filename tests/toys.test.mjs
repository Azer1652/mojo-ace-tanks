// The modelled toys: every one unpacks into a sound shape, and everything that flies has one.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import { toy, toyNames } from '../js/toys.js'; import { shotModel, makeTank, makeGhost, hatOn, bake, COLORS } from '../js/models.js'; import { WEAPONS } from '../js/weapons.js';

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

test('publishing takes every folder along that the game needs', () => {
  const at = new URL('../', import.meta.url), cp = readFileSync(new URL('.github/workflows/pages.yml', at), 'utf8').match(/cp -r (.*) _site/)[1].split(' ');
  for (const d of readdirSync(at, { withFileTypes: true })) if (d.isDirectory() && !d.name.startsWith('.') && !['art', 'tests', 'node_modules'].includes(d.name)) assert.ok(cp.includes(d.name), `${d.name} is not published`);
});
