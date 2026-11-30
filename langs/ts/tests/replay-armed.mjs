#!/usr/bin/env node
// (design/replay-armed.md) a handed-out function guarded by three members of its untyped argument; the search finds the
// guard's values (a recipe edits drive members, which rule 1 applies on an armed run). The mutants' replay of that case
// must draw as its run drew: then a change the case cannot tell (the header's conversion, its divisor, Math.max's 0) is
// no kill by "other requests of the world". Fixture tests/fixtures/replay-armed/gate.ts `Gate.wait`.
// `node tests/replay-armed.mjs` passes; `--break` runs with LEAN_BREAK=replay-armed and must fail.
import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const run = (extra) => {
  const env = { ...process.env, LEAN_MEASURE_SEARCH: '1', LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--candidate', path.join(here, 'fixtures', 'replay-armed', 'gate.ts'), '--unit', 'Gate.wait', '--n', '30', '--no-project', '--json'], { cwd: path.join(here, '..'), env, encoding: 'utf8', timeout: 280000, maxBuffer: 1 << 28 });
  let c = null; try { c = JSON.parse(r.stdout); } catch { c = null; }
  let p = null; const walk = (x) => { if (p) return; if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { if (x.kind === 'new:proposed-test') p = x; else Object.values(x).forEach(walk); } }; walk(c);
  return p;
};
const checks = (p, label) => {
  let failed = 0; const ok = (cond, what) => { if (!cond) { failed++; console.log(`FAIL ${label}: ${what}`); } };
  const sites = p?.mutants?.sites ?? [];
  const four = sites.filter((s) => s.lines?.[0] === 15 && ['numeric-conversion', 'arithmetic', 'boundary'].includes(s.kind));
  ok(four.length === 4, `(1) the header's four changes are planted (${four.length})`);
  const bad = four.filter((s) => s.killer !== undefined && s.killer !== null && !s.confirmed);
  ok(four.length === 4 && bad.length === 0, `(2) none of them is a kill the written test does not confirm (${JSON.stringify(bad.map((s) => [s.kind, s.was, s.killer, s.how]))})`);
  return failed;
};
const f = checks(run(BREAK ? 'replay-armed' : null), BREAK ? 'LEAN_BREAK=replay-armed' : 'on');
if (BREAK) { console.log(`replay-armed: ${f} check(s) failed`); if (!f) { console.log('replay-armed --break: the switch left the checks green'); process.exit(1); } console.log('replay-armed --break: the switch fails the checks (expected)'); process.exit(1); }
if (f) { console.log(`replay-armed: ${f} check(s) failed`); process.exit(1); }
console.log('replay-armed: 2 checks pass');
