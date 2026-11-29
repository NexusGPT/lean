// (design/truth-receivers.md "A truth test read is a step") A TRUTH TEST THE RUN READS FOR THE FIRST TIME IS A READ STEP.
// New unit tests/fixtures/truth-receivers/writer_steps (`Probe.check`): eight guards in a row, each
// `if (!state.<member>) return`, on what an untyped source answers, then the last statement. Each change that passes a
// guard ends "equal" (the unit returns at the next guard); it is a step the search goes on from only when the next
// guard's truth test, read for the first time, counts as a read site (newRead).
// (First form of this test, on writer_flags, read a `r` mark on the try that turned the flag parameter true; with
// truth-falsy the search there completes the statement without that try, so the test moved to this stand-in.)
//   node tests/truth-read-steps.mjs            green
//   node tests/truth-read-steps.mjs --break    LEAN_BREAK=truth-read-steps (red)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {check} from '../check.mjs';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'truth-read-steps'].filter(Boolean).join(',');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const here = fileURLToPath(new URL('./fixtures/truth-receivers/writer_steps/', import.meta.url));
const f = await check({unit: 'Probe.check', candidate: path.join(here, 'candidate.ts'), n: 30, seed: 1, project: false});
const rec = (f.certificate?.newUnit?.records ?? []).find((r) => r.kind === 'new:proposed-test') ?? {};
const st = rec.statements ?? {};
const said = JSON.stringify({verdict: f.verdict, listed: st.listed, reached: st.reached, unreached: st.unreached, tried: rec.search?.tried, stop: rec.search?.stop}).slice(0, 600);
ok(f.verdict === 'NEW' && st.listed > 0, `the unit gets a written test (${said})`);
ok(Array.isArray(st.unreached) && st.unreached.length === 0, `every statement is completed, the guard chain climbed one truth test at a time (${said})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`truth-read-steps: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break truth-read-steps: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
