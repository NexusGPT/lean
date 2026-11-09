// The bounds of the new-unit path (new-unit.mjs): one unit's child and the file's child that runs every unit of a file
// take one formula, so a unit of a wide file keeps the allowance it has in a child of its own.
//   node --test langs/ts/exec/new-unit.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { newUnitSeconds, newFileSeconds } from './new-unit.mjs';

test('one new unit: the draws and the trial runs at ms each, the search share on top', () => {
  const s = newUnitSeconds({ n: 30, ms: 2000 });
  assert.equal(s, 256); // (30 + 78) x 2 s + 10 s, plus a quarter of the 120 s unit bound
  assert.equal(newUnitSeconds({ n: 1, ms: 1 }), 30 + 30); // the floor of 30 s, the search share on top
  assert.equal(newUnitSeconds({ n: 30, ms: 2000, unitSeconds: 400 }), 226 + 100); // a named unit bound sets the share
});

test('a file of units: the unit bound once per unit plus the load; a named bound is kept', () => {
  const units = ['a', 'b', 'c'];
  assert.equal(newFileSeconds({ units, n: 30, ms: 2000 }), 3 * 256 + 60);
  assert.equal(newFileSeconds({ units: ['a'], n: 30, ms: 2000 }), 256 + 60);
  assert.ok(newFileSeconds({ units: new Array(30).fill('u'), n: 30, ms: 2000 }) > 300, 'a 30-unit file is not held to a fixed 300 s');
  assert.equal(newFileSeconds({ units, n: 30, ms: 2000, seconds: 45 }), 45);
});
