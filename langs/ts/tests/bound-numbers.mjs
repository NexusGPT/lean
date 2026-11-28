#!/usr/bin/env node
// (the lead, design/bound-numbers.md, design/survivor-start-draw.md) AN ORDER COMPARE OF A HANDLE WITH A NUMBER IS SEPARATED.
// tests/fixtures/method-kinds/candidate.ts, unit `AutoInsert.onDidChangeTextDocument` (a new unit): its guard of line 25 is
// `lastChange.rangeLength > 0 || !this.triggerCharacters.has(lastCharacter)`, and `lastChange` is a member of a value whose
// type lean cannot read (lean's handle). A `>=` in place of the `>` answers alike unless the compared member is exactly 0
// while the set holds the character. Three rules give the written test that case:
//   bound-numbers        the handle's place takes the compare's boundary numbers (0, -1, 1);
//   survivor-arg-places  the search against a surviving mutant may move a place below an argument of a built receiver;
//   survivor-start-draw  that search starts a searched case from the draw its recipe names, not from the case's index.
// `node tests/bound-numbers.mjs` passes; `--break` runs once per switch, each run must fail.
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
const run = (extra) => {
  const env = {...process.env, ...(extra ? {LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',')} : {})};
  const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(here, 'fixtures', 'method-kinds', 'candidate.ts'), '--unit', 'AutoInsert.onDidChangeTextDocument', '--n', '30', '--no-project', '--json'], {encoding: 'utf8', env, maxBuffer: 1 << 27});
  let f = null; try { f = JSON.parse(r.stdout); } catch { f = {verdict: `unparsed (exit ${r.status}): ${String(r.stderr).slice(-200)}`}; }
  return {f, t: (f.certificate?.newUnit?.records ?? []).find((x) => x.kind === 'new:proposed-test') ?? null};
};
const checks = ({f, t}, label) => {
  let failed = 0; const ok = (c, m) => { if (!c) { failed++; console.log(`FAIL ${label}: ${m}`); } };
  const st = t?.statements ?? {}, guard = (st.survivors ?? []).filter((s) => s.line === 25).flatMap((s) => s.mutants ?? []);
  const said = JSON.stringify({verdict: f.verdict, cases: t?.cases ?? null, reached: st.reached ?? null, listed: st.listed ?? null, check: t?.check ?? null, mutants: {planted: t?.mutants?.planted ?? null, killed: t?.mutants?.killed ?? null}, searched: t?.mutants?.searched ? {tried: t.mutants.searched.tried, kept: t.mutants.searched.kept} : null}).slice(0, 520);
  ok(!!t && guard.length === 0, `no seeded change of the guard's order compare survives the written test (survivors of line 25: ${JSON.stringify(guard)}; ${said})`);
  ok(!!t && /rangeLength: 0\b/.test(String(t.text)), `a case of the test holds the compared member at the compare's boundary (${said})`);
  ok(!!t && t.mutants?.planted > 0 && t.mutants.killed === t.mutants.planted, `every seeded change of the unit is killed (${said})`);
  ok(!!t && t.check?.passed === t.cases && t.check?.world === 0, `the written test passes under lean's runner model, every case (${said})`);
  return failed;
};
const SWITCHES = ['bound-numbers', 'survivor-arg-places', 'survivor-start-draw'];
let failed = 0;
if (!BREAK) failed += checks(run(null), 'on');
else for (const sw of SWITCHES) { const n = checks(run(sw), `LEAN_BREAK=${sw}`); console.log(`${sw}: ${n} check(s) failed`); if (!n) failed++; }
if (BREAK) { console.log(failed ? `bound-numbers --break: ${failed} switch(es) left the checks green` : 'bound-numbers --break: every switch fails the checks (expected)'); process.exit(1); }
if (failed) { console.log(`bound-numbers: ${failed} check(s) failed`); process.exit(1); }
console.log('bound-numbers: 4 checks pass');
