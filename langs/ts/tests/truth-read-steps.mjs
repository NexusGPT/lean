// (design/truth-receivers.md "A truth test read is a step") A TRUTH TEST THE RUN READS FOR THE FIRST TIME IS A READ STEP.
// New unit tests/fixtures/truth-receivers/writer_flags (`Desk.guard`): after a guard of two service answers, the last
// statement runs only when the flag parameter (default false) is true and six members read through a field of `this`
// are falsy. With the flag turned true the run reads those six truth tests for the first time; that try is a step of
// the writer's search (newRead, flag `r` in the trace) only when a truth site counts as a read site.
//   node tests/truth-read-steps.mjs            green
//   node tests/truth-read-steps.mjs --break    LEAN_BREAK=truth-read-steps (red)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'truth-read-steps'].filter(Boolean).join(',');
process.env.LEAN_MEASURE_SEARCH = '1'; // the search trace (design/search-trace.md): the step marks this test reads
const {check} = await import('../check.mjs');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const here = fileURLToPath(new URL('./fixtures/truth-receivers/writer_flags/', import.meta.url));
const f = await check({unit: 'Desk.guard', candidate: path.join(here, 'candidate.ts'), n: 30, seed: 1, project: false});
const rec = (f.certificate?.newUnit?.records ?? []).find((r) => r.kind === 'new:proposed-test') ?? {};
const trace = rec.search?.trace ?? [];
const flagTrue = trace.filter((t) => Array.isArray(t) && String(t[6]) === 'arg1 set true');
const said = JSON.stringify({verdict: f.verdict, tried: rec.search?.tried, flagTrue: flagTrue.map((t) => t.slice(0, 6))}).slice(0, 700);
ok(flagTrue.length > 0, `the search turns the flag parameter true (${said})`);
ok(flagTrue.some((t) => String(t[3]).includes('r')), `a try that turns the flag true and returns is a read step (${said})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`truth-read-steps: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break truth-read-steps: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
