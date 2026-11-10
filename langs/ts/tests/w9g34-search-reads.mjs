// Lean's own reading of a live value is no request of the unit's (design/w9g34-search-reads.md; exec/fake.mjs reading,
// exec/search.mjs changesOf). An input of a parameter no type describes holds a handle of the world; the world search has
// set that handle's next call to fail; the search then reads the input to propose its changes and compares the held value
// with a proposed one by its JSON text, which calls the handle's `toJSON`. That call must leave nothing: no throw, no
// request on the trace, no draw, no answer. `--break` runs the same checks with the mechanism off and must be red.
import assert from 'node:assert/strict';
import { Environment } from '../exec/fake.mjs';
import { changesOf } from '../exec/search.mjs';

if (process.argv.includes('--break')) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'w9g34-search-reads'].filter(Boolean).join(',');
const env = new Environment(1);
const handle = env.fake('arg0.k1.k1');
env.worldSet = new Map([['arg0.k1.k1.toJSON', 'fake'], ...[0, 1, 2, 3].map((k) => [`fault:arg0.k1.k1.toJSON()#${k}`, 'fault'])]); // a world recipe: the member is a function, and its call fails
const inputs = [{ k1: { k1: handle } }];
const params = [{ name: 'data', spec: { kind: 'opaque' } }];
const lits = { strings: [], numbers: [], near: { strings: [], numbers: [], members: [{ param: 0, values: ['x'] }] } };
const state = () => ({ trace: env.trace.length, demand: env.demand, answered: (env.answered ?? []).length, computed: (env.computed ?? []).length });
const before = state();
let out;
assert.doesNotThrow(() => { out = changesOf(inputs, params, {}, lits); }, 'the search read an input holding a handle whose next call is set to fail');
assert.ok(out.some((c) => c.member && c.at.length === 1 && c.value === 'x'), `the compared parameter takes its compared value: ${JSON.stringify(out).slice(0, 300)}`);
assert.deepEqual(state(), before, 'the reading left no request, no draw and no answer on the environment');
console.log(`w9g34-search-reads: ${out.length} change(s) proposed over an input holding a failing handle; the environment as before`);
