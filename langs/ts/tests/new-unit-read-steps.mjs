#!/usr/bin/env node
// (design/new-unit-read-steps.md) A NEW UNIT'S SEARCH KEEPS A STEP THAT FIRST READS A COMPARED SITE.
// tests/fixtures/new-unit-read-steps/candidate.ts, unit `Quota.over` (a new unit): its statement of line 17 runs only when a
// counter's key names an entry of the table AND that entry's count is above 5. The keyed read's meet gives the key; that
// run completes nothing new, it only reads the order compare inside the filter for the first time. The rule keeps such a
// try as a step (the pair path's newRead), so the compare's boundary meet applies from it on the next try.
// `node tests/new-unit-read-steps.mjs` passes; `--break` runs once per switch, each run must fail.
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
const run = (extra) => {
  const env = {...process.env, ...(extra ? {LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',')} : {})};
  const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(here, 'fixtures', 'new-unit-read-steps', 'candidate.ts'), '--unit', 'Quota.over', '--n', '30', '--no-project', '--json'], {encoding: 'utf8', env, maxBuffer: 1 << 27});
  let f = null; try { f = JSON.parse(r.stdout); } catch { f = {verdict: `unparsed (exit ${r.status}): ${String(r.stderr).slice(-200)}`}; }
  return {f, t: (f.certificate?.newUnit?.records ?? []).find((x) => x.kind === 'new:proposed-test') ?? null};
};
const checks = ({f, t}, label) => {
  let failed = 0; const ok = (c, m) => { if (!c) { failed++; console.log(`FAIL ${label}: ${m}`); } };
  const st = t?.statements ?? {};
  const said = JSON.stringify({verdict: f.verdict, cases: t?.cases ?? null, reached: st.reached ?? null, listed: st.listed ?? null, unreached: st.unreached ?? null, check: t?.check ?? null, mutants: {planted: t?.mutants?.planted ?? null, killed: t?.mutants?.killed ?? null}}).slice(0, 520);
  ok(!!t && Array.isArray(st.unreached) && !st.unreached.includes(17), `the written test completes the statement of line 17 (${said})`);
  ok(!!t && /\)\)\.toEqual\((?!-1\))/.test(String(t.text)), `a case of the test expects an answer of the statement of line 17 (not -1) (${said})`);
  ok(!!t && t.check?.passed === t.cases && t.check?.world === 0, `the written test passes under lean's runner model, every case (${said})`);
  return failed;
};
const SWITCHES = ['new-unit-read-steps'];
let failed = 0;
if (!BREAK) failed += checks(run(null), 'on');
else for (const sw of SWITCHES) { const n = checks(run(sw), `LEAN_BREAK=${sw}`); console.log(`${sw}: ${n} check(s) failed`); if (!n) failed++; }
if (BREAK) { console.log(failed ? `new-unit-read-steps --break: ${failed} switch(es) left the checks green` : 'new-unit-read-steps --break: every switch fails the checks (expected)'); process.exit(1); }
if (failed) { console.log(`new-unit-read-steps: ${failed} check(s) failed`); process.exit(1); }
console.log('new-unit-read-steps: 3 checks pass');
