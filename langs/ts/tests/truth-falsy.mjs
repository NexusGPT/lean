// (design/truth-receivers.md "The other way") A MEMBER A TRUTH TEST READ TRUTHY TAKES A FALSY ANSWER.
// New unit tests/fixtures/truth-receivers/writer_flags (`Desk.guard`): after a guard of two service answers, the last
// statement runs only when the flag parameter is true and six negated members of the receiver's settings field (declared
// booleans) are all false. The draws answer the booleans by their type; one draw in 64 makes all six false. The rule
// gives a boolean member the run read true its other value (`= false`), one guard after the other.
//   node tests/truth-falsy.mjs            green
//   node tests/truth-falsy.mjs --break    LEAN_BREAK=truth-falsy (red)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'truth-falsy'].filter(Boolean).join(',');
process.env.LEAN_MEASURE_SEARCH = '1'; // the search trace: the changes this test names
const {check} = await import('../check.mjs');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const here = fileURLToPath(new URL('./fixtures/truth-receivers/writer_flags/', import.meta.url));
const f = await check({unit: 'Desk.guard', candidate: path.join(here, 'candidate.ts'), n: 30, seed: 1, project: false});
const rec = (f.certificate?.newUnit?.records ?? []).find((r) => r.kind === 'new:proposed-test') ?? {};
const st = rec.statements ?? {}, trace = rec.search?.trace ?? [];
const falsy = trace.filter((t) => Array.isArray(t) && /^world this\.settings\.\w+ = false$/.test(String(t[6])));
const said = JSON.stringify({verdict: f.verdict, reached: st.reached, unreached: st.unreached, tried: rec.search?.tried, stop: rec.search?.stop, falsy: falsy.map((t) => t[6])}).slice(0, 700);
ok(Array.isArray(st.unreached) && st.unreached.length === 0, `every statement is completed, the last throw included (${said})`);
ok(falsy.length > 0, `the search gives a declared boolean member read true its other value (${said})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`truth-falsy: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break truth-falsy: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
