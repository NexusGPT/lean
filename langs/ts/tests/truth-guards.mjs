// (design/truth-receivers.md "Only a test that guards a change") A TRUTH TEST WHOSE GUARDED CODE HOLDS NO CHANGED LINE
// GIVES NO OBJECT KIND. Pair tests/fixtures/truth-receivers/unguarded (unit `pack`): two untyped answers whose members
// the unit tests for truth (`info.storage || info.instanced`, `other.open || other.closed`), each guarding an unchanged
// statement, and a changed compare behind a gate no meet opens, so the search spends its whole bound. With every truth
// test probed, the search spends tries setting those answers to the object kind, which no changed line ever reads.
//   node tests/truth-guards.mjs            green
//   node tests/truth-guards.mjs --break    LEAN_BREAK=truth-guards (red)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'truth-guards'].filter(Boolean).join(',');
process.env.LEAN_MEASURE_SEARCH = '1'; // the search trace (design/search-trace.md): the tries this test counts
const {check} = await import('../check.mjs');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const here = fileURLToPath(new URL('./fixtures/truth-receivers/unguarded/', import.meta.url));
const f = await check({unit: 'pack', parent: path.join(here, 'parent.ts'), candidate: path.join(here, 'candidate.ts'), n: 30, seed: 1, project: false});
const B = f.certificate?.lanes?.B ?? {}, s = B.bound?.search ?? {}, trace = s.trace ?? [];
const kinds = trace.filter((t) => Array.isArray(t) && t.some((x) => typeof x === 'string' && /:= rec\b/.test(x)));
const said = JSON.stringify({verdict: f.verdict, search: {tried: s.tried, stop: s.stop, traced: trace.length}, objectKindTries: kinds.length, first: kinds[0] ?? null}).slice(0, 700);
ok(trace.length > 0, `the search ran and was traced (${said})`);
ok(kinds.length === 0, `no try gives an answer the object kind for a truth test that guards no change (${said})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`truth-guards: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break truth-guards: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
