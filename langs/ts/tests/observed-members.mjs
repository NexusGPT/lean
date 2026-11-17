#!/usr/bin/env node
// tests/observed-members.mjs (design/observed-members.md): an observed-in-runner test (a unit whose outcome holds a value of
// the world) also asserts the members of the outcome no world value shaped. Two versions of one new unit, `ttl || 30`
// against `ttl ?? 30`, whose outcome holds a package constant (cap, from LIMIT) and a package value (schema): lean writes
// the observed form for both. The checks, through lean's own entry (check.mjs --candidate --unit):
//   1. the two versions' written texts differ (the input-computed member `ttl` is asserted on each version's value);
//   2. the text asserts `ttl` and `label`, and never `cap` (a plain number computed from a world answer: it moves when the
//      world's answers are varied) nor `schema` (it holds a world value);
//   3. the record names the members left out, each with its reason.
//   node tests/observed-members.mjs           each check green
//   node tests/observed-members.mjs --break   with observed-members off: checks 1 and 2 red
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const fx = path.join(here, 'fixtures', 'observed-members');
const brk = process.argv.includes('--break');
const lean = (file) => {
  const env = { ...process.env, ...(brk ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'observed-members'].filter(Boolean).join(',') } : {}) };
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--candidate', path.join(fx, file), '--unit', 'settingsOf', '--n', '24', '--no-project', '--json'], { encoding: 'utf8', env, maxBuffer: 1 << 26 });
  let j; try { j = JSON.parse(r.stdout); } catch { j = null; }
  return (j?.certificate?.newUnit?.records ?? []).find((x) => x.kind === 'new:proposed-test') ?? null;
};
const a = lean('ttl-or.ts'), b = lean('ttl-coalesce.ts');
let bad = 0, n = 0;
const ok = (c, m) => { n++; if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); };
ok(a?.observed && b?.observed, `both versions get the observed form (${a?.observed ? 'yes' : 'no'}, ${b?.observed ? 'yes' : 'no'})`);
const same = (t) => String(t ?? '').replaceAll(/ttl-(?:or|coalesce)/g, 'unit'); // the two files' names aside, as a pull request and its mutant share one path
ok(!!a?.text && !!b?.text && same(a.text) !== same(b.text), 'the two versions\' written texts differ (their file names aside)');
const asserted = (t) => [...String(t ?? '').matchAll(/\.returned\?\.\["([^"]+)"\]/g)].map((m) => m[1]);
const names = new Set(asserted(a?.text));
ok(names.has('ttl') && names.has('label'), `the input-computed members are asserted (${[...names].join(', ') || 'none'})`);
ok(!names.has('cap') && !names.has('schema'), 'no world-shaped member is asserted (cap, schema)');
const left = a?.observed?.members?.left ?? [];
const why = (k) => left.find((x) => x.path?.[0] === k)?.why ?? null;
ok(/vari/.test(why('cap') ?? '') && /world/.test(why('schema') ?? ''), `the record names what is left out and why (cap: ${why('cap')}; schema: ${why('schema')})`);
console.log(`observed-members: ${n - bad} of ${n} checks pass${brk ? ' (switch off)' : ''}`);
process.exit(bad ? 1 : 0);
