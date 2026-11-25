import assert from 'node:assert/strict';
const helpers = await import('../exec/written-examples.mjs').catch(() => ({}));
const scenarios = [
  ['expected value comes from two unchanged observations', [3, 9, 3], 1],
  ['unstable original', [3, 9, 4], 0],
  ['host exception produces no observed return', [3, undefined, 3], 0],
];
let failures = 0;
for (const [name, values, count] of scenarios) {
  try {
    const found = await helpers.separatingValue(async () => { const v = values.shift(); if (v === undefined) throw new Error('host failed'); return v; }, () => false);
    assert.equal(found === undefined ? 0 : 1, count);
    if (count) assert.equal(found, 3);
  } catch (error) { console.log('FAIL', name, error.message); failures++; }
}
try {
  let kept = 0;
  await helpers.eachSurvivor(Array.from({length: 99}), () => false, async () => { kept++; return true; });
  assert.equal(kept, helpers.EXTRA_EXAMPLES);
  assert.ok(kept > 0 && kept < 99);
} catch (error) { console.log('FAIL bounded examples', error.message); failures++; }
console.log('separating-examples: 4 checks, ' + failures + ' failed');
process.exitCode = failures ? 1 : 0;
