// (design/truth-receivers.md "A first read is a step for any change") A TRY THAT IS NO MEET CHANGE AND WHOSE RUN READS A
// SITE ITS ENTRY NEVER READ IS A STEP OF THE WRITER'S SEARCH.
// New unit tests/fixtures/truth-receivers/ctor_flags (`Counter.check`): a receiver built with two services and an options
// record; after a two-call gate the last statement runs when a defaulted flag parameter is true and two options flags
// are both off. A constructor-leaf move that turns the first options flag off makes the run read the second flag's test
// for the first time; the next move, built on it, completes the statement. The object route (truth-writer-changes) is
// off here, so the constructor route is the one measured (as tests/ctor-moves.mjs does).
//   node tests/read-steps-any.mjs            green
//   node tests/read-steps-any.mjs --break    LEAN_BREAK=read-steps-any (red)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const BREAK = process.argv.includes('--break');
process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'truth-writer-changes', ...(BREAK ? ['read-steps-any'] : [])].filter(Boolean).join(',');
process.env.LEAN_MEASURE_SEARCH = '1'; // the search trace: the steps this test reads
const {check} = await import('../check.mjs');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const here = fileURLToPath(new URL('./fixtures/truth-receivers/ctor_flags/', import.meta.url));
const f = await check({unit: 'Counter.check', candidate: path.join(here, 'candidate.ts'), n: 30, seed: 1, project: false});
const rec = (f.certificate?.newUnit?.records ?? []).find((r) => r.kind === 'new:proposed-test') ?? {};
const st = rec.statements ?? {}, trace = (rec.search?.trace ?? []).filter(Array.isArray);
// a try that threw the last statement's error, built on (one deeper than) an earlier try of its start marked a read step
// whose change was a member's argument or a constructor leaf (no meet change)
const built = trace.filter((t) => /ledger not enabled/.test(String(t[7])) && trace.some((u) => u[0] < t[0] && u[1] === t[1] && u[5] === t[5] - 1 && String(u[3]).includes('r') && /^arg(ctor)?\d/.test(String(u[6]))));
const said = JSON.stringify({verdict: f.verdict, reached: st.reached, unreached: st.unreached, tried: rec.search?.tried, stop: rec.search?.stop, built: built.map((t) => t.slice(0, 7))}).slice(0, 700);
ok(Array.isArray(st.unreached) && st.unreached.length === 0, `every statement is completed (${said})`);
ok(built.length > 0, `the statement is completed by a move built on a read step that was no meet change (${said})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`read-steps-any: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break read-steps-any: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
