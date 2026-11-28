// (the lead, design/reobserved-reach.md) THE STATEMENTS ONLY A DROPPED CASE COMPLETED ARE SEARCHED AGAIN.
// tests/fixtures/method-kinds/candidate.ts, unit `AutoInsert.onDidChangeTextDocument` (a new unit): its parameter is typed
// by a module that is absent at the checkout (lean reads the type as opaque: its value is lean's handle), unpacked, and
// read as a list whose last element holds a text: `contentChanges[contentChanges.length - 1].text.charAt(...)`, then a
// number test (line 25). On lean's handle every member and call answers, so a run goes past the text read; the test's
// literal for the handle is an empty record, on which the text read throws: the re-observation drops that case.
// Without the two rules the written test reaches 5 of 10 statements and misses lines 23 to 26.
//   node tests/reobserved-reach.mjs            green
//   node tests/reobserved-reach.mjs --break    LEAN_BREAK=reobserved-reach (red)
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const BREAK = process.argv.includes('--break');
// (the lead, 28 Nov) this fixture shows the rule through cases its identity guard dropped at re-observation;
// design/held-refs.md removes those drops at their cause, so the rule is shown with that rule off, on every run
const env = {...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, 'held-refs', ...(BREAK ? ['reobserved-reach'] : [])].filter(Boolean).join(',')};
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(here, 'fixtures', 'method-kinds', 'candidate.ts'), '--unit', 'AutoInsert.onDidChangeTextDocument', '--n', '30', '--no-project', '--json'], {encoding: 'utf8', env, maxBuffer: 1 << 27});
let f = null; try { f = JSON.parse(r.stdout); } catch { f = {verdict: `unparsed (exit ${r.status}): ${String(r.stderr).slice(-200)}`}; }
const recs = f.certificate?.newUnit?.records ?? [], t = recs.find((x) => x.kind === 'new:proposed-test') ?? null, st = t?.statements ?? {}, again = t?.search?.again ?? null;
const said = JSON.stringify({verdict: f.verdict, cases: t?.cases ?? null, reached: st.reached ?? null, listed: st.listed ?? null, missed: st.missed ?? null, check: t?.check ?? null, again: again ? {statements: again.statements, tried: again.tried, kept: again.kept, refused: again.refused} : null}).slice(0, 600);
ok(!!t && [23, 24, 25, 26].every((l) => !(st.missed ?? []).includes(l)) && st.reached >= 9, `the statements only a dropped case completed are in the written test (lines 23 to 26) (${said})`);
ok(!!again && again.statements >= 4 && again.kept >= 1 && again.refused >= 1, `the search ran once more on them: a case whose re-observation fails closes nothing, one that holds is kept (${said})`);
ok(!!t && t.check?.passed === t.cases && t.check?.world === 0, `the written test passes under lean's runner model, every case (${said})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`reobserved-reach: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break reobserved-reach: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
