// (the lead, design/diff-steps.md) A TRY WHOSE TWO SIDES DIFFER IS STILL A STEP OF THE CLIMB. Pair
// tests/fixtures/diff-steps/other_hunk (unit `ImportOrchestrator.apply`): two hunks. One (the count the unit returns)
// differs on EVERY input. The other is the body of a loop over what a function of another file returns; it runs when an
// element of an input list (its type not readable: drawn `{}`) holds an id a stand-in's answered list holds. The way
// there is two steps: the list takes an element (the run then reads the lookup: a new compared site), then the
// element's id meets the answered list. With every try reading `diff`, the first step was never kept: the loop's hunk
// stayed unreached at the search's bound.
//   node tests/diff-steps.mjs            green
//   node tests/diff-steps.mjs --break    LEAN_BREAK=diff-steps (red)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {check} from '../check.mjs';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'diff-steps'].filter(Boolean).join(',');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const here = fileURLToPath(new URL('./fixtures/diff-steps/other_hunk/', import.meta.url));
const f = await check({unit: 'ImportOrchestrator.apply', parent: path.join(here, 'parent.ts'), candidate: path.join(here, 'candidate.ts'), n: 30, seed: 1, project: false});
const B = f.certificate?.lanes?.B ?? {}, hunks = B.bound?.hunks ?? [], s = B.bound?.search ?? {};
const row = (line) => hunks.find((h) => h.lines?.candidate?.[0] === line);
const said = JSON.stringify({verdict: f.verdict, hunks: hunks.map((h) => [h.lines?.candidate, h.verdict]), search: {tried: s.tried, kept: s.kept, stop: s.stop, divergences: s.divergences}});
ok(f.verdict === 'WITNESS' && row(39)?.verdict === 'witness', `the hunk that differs on every input is witnessed (${said})`);
ok((s.divergences ?? 0) >= 1, `the search's tries read diff (${said})`);
ok(row(25)?.verdict === 'witness', `the loop's hunk (line 25) has its own witness: a differing try was a step of the climb (${said})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`diff-steps: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break diff-steps: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
