#!/usr/bin/env node
// The w9dm check: a boundary the walk's cap starves cycles its values (design/w9dm-walk-starved.md).
//   w9dm-walk-starved  exec/gen.mjs choose: a compared boundary whose radix is past the walk's length (the product of
//                      the earlier boundaries' sizes reached WALK) takes each of its values across the walk; under the
//                      break it holds its first value on every walk input, so a late parameter's comparison is never met.
//   node tests/w9dm-walk-starved.mjs           each check green
//   node tests/w9dm-walk-starved.mjs --break   each check once with its mechanism switched off: every one must be red
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const brk = process.argv.includes('--break');
// the walk is read in a child, so LEAN_BREAK is set before exec/gen.mjs loads
const walkOf = (mechanism) => {
  const r = spawnSync(process.execPath, [path.join(here, 'w9dm-walk-starved.mjs'), '--walk'], { encoding: 'utf8', env: { ...process.env, ...(mechanism ? { LEAN_BREAK: mechanism } : {}) } });
  if (r.status !== 0) return { error: (r.stderr || r.stdout).slice(-300) };
  try { return JSON.parse(r.stdout); } catch (e) { return { error: `unparsed: ${r.stdout.slice(-200)}` }; }
};
if (process.argv.includes('--walk')) {
  const { inputsFor, WALK } = await import('../exec/gen.mjs');
  const b = (values) => ({ cmp: values, falsy: [], rank: 0 });
  // three compared parameters as spec.mjs shapes them (two literals each for the numbers, three strings a callee tests for
  // the last), their radices the product of the earlier sizes (spec.mjs, line "b.radix = radix"): the last is past WALK
  const p1 = { spec: { kind: 'number', boundary: b([10, 11, 9, 5, 6, 4, { t: 'draw' }]) } };
  const p2 = { spec: { kind: 'number', boundary: b([18, 19, 17, 13, 14, 12, { t: 'draw' }]) } };
  const p3 = { spec: { kind: 'string', boundary: b(['stack', 'message', 'name']) } };
  p1.spec.boundary.radix = 1; p2.spec.boundary.radix = 7; p3.spec.boundary.radix = 49;
  const spec = { unit: 'tier', shaped: true, params: [p1, p2, p3], defs: {}, literals: [], strings: [], walkFrom: 0 };
  const first = [], third = [];
  for (let i = 0; i < WALK; i++) { const args = inputsFor(spec, 1, i, null); first.push(args[0]); third.push(args[2]); }
  console.log(JSON.stringify({ first, third }));
  process.exit(0);
}
const checks = [
  ['w9dm-walk-starved', 'a boundary at radix 49, past the walk of 30 inputs, takes each of its three values across the walk (under the break: its first value on every walk input)', (m) => {
    const w = walkOf(m); if (w.error) return { ok: false, detail: w.error };
    const seen = new Set(w.third.filter((x) => typeof x === 'string' && ['stack', 'message', 'name'].includes(x)));
    const ok = seen.size === 3 && new Set(w.first).size >= 5; // the fast digit still enumerates
    return { ok, detail: `third parameter's boundary values over the walk: ${JSON.stringify([...seen])}; first parameter: ${new Set(w.first).size} distinct values` };
  }],
];
let red = 0, ran = 0;
for (const [mechanism, what, run] of checks) {
  ran++;
  const r = run(brk ? mechanism : null);
  const pass = brk ? !r.ok : r.ok;
  if (!pass) red++;
  console.log(`| ${mechanism} | ${what} | ${brk ? `LEAN_BREAK=${mechanism}: ` : ''}${r.detail} | ${pass ? (brk ? 'RED as it must be' : 'PASS') : 'FAIL'} |`);
}
console.log(`w9dm-walk-starved${brk ? ' --break' : ''}: ${ran} checks, ${red} failed`);
process.exit(red ? 1 : 0);
