#!/usr/bin/env node
// (design/handed-drives.md) a unit whose module builds callable values (a function with members, as a node builder
// makes them) hands one to a method of an object it was handed, in each pass of a loop of three, and returns a sum
// (tests/fixtures/handed-drives/mix.js, unit `mix`). lean drives the handed functions, their members and what they
// return; none is reached from the outcome, so before the rule every input that returned was refused ("unreached:
// drive #3", then "drive depth"), the search ran to its bound on refused tries, the return stayed unreached and the
// loop-bound mutant survived. With the rule those probes stay out of the case and the test restates the returning call.
//   node tests/handed-drives.mjs           green
//   node tests/handed-drives.mjs --break   LEAN_BREAK=handed-drives (red)
import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0; const failed = []; const ok = (c, m) => { checks++; console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) failed.push(m); };
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'handed-drives' : null].filter(Boolean).join(',') };
const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(here, 'fixtures', 'handed-drives', 'mix.js'), '--unit', 'mix', '--n', '30', '--no-project', '--json'], { encoding: 'utf8', env, maxBuffer: 1 << 27, timeout: 600000 });
let f = null; try { f = JSON.parse(r.stdout); } catch { f = { verdict: `unparsed (exit ${r.status}): ${String(r.stderr).slice(-200)}` }; }
const recs = f.certificate?.newUnit?.records ?? [], t = recs.find((x) => x.kind === 'new:proposed-test') ?? null, st = t?.statements ?? {};
const sites = t?.mutants?.sites ?? [], loop = sites.filter((x) => x.kind === 'loop-bound');
const said = JSON.stringify({ verdict: f.verdict, cases: t?.cases ?? null, reached: st.reached ?? null, listed: st.listed ?? null, missed: st.missed ?? null, unreached: st.unreached ?? null, check: t?.check ?? null, search: t?.search ? { tried: t.search.tried, refused: t.search.refused, stop: t.search.stop } : null, planted: t?.mutants?.planted ?? null, killed: t?.mutants?.killed ?? null, loop });
console.log(said.slice(0, 1500));
ok(!!t && t.check?.passed === t.check?.selected && t.check?.selected > 0, `the written test passes lean's runner model (${JSON.stringify(t?.check ?? null)})`);
ok(!!t && st.listed > 0 && st.reached === st.listed, `the written test reaches every statement, the return included (${st.reached ?? null} of ${st.listed ?? null}, missed ${JSON.stringify(st.missed ?? null)}, unreached ${JSON.stringify(st.unreached ?? null)})`);
ok(loop.some((x) => x.killer != null && x.confirmed === true), `the loop-bound mutant is killed and the test's own run confirms it (${JSON.stringify(loop)})`);
if (failed.length) { console.log(`handed-drives: ${failed.length} of ${checks} check(s) failed`); process.exit(1); }
console.log(`handed-drives: ${checks} checks pass`);
