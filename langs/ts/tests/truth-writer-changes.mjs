// (design/truth-receivers.md "The writer uses the truth changes") THE WRITER'S SEARCH OFFERS THE CHANGES THE HOOK mu NOTED.
// New unit tests/fixtures/truth-receivers/writer_steps (`Probe.check`): eight guards, each `if (!state.<member>) return`,
// on what an untyped source answers, then the last statement. A member the world answered falsy takes the object kind
// (truthReceiverChanges, the pair path's change); the writer's search offers it only through its meets' keep.
//   node tests/truth-writer-changes.mjs            green
//   node tests/truth-writer-changes.mjs --break    LEAN_BREAK=truth-writer-changes (red)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {check} from '../check.mjs';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'truth-writer-changes'].filter(Boolean).join(',');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const here = fileURLToPath(new URL('./fixtures/truth-receivers/writer_steps/', import.meta.url));
const f = await check({unit: 'Probe.check', candidate: path.join(here, 'candidate.ts'), n: 30, seed: 1, project: false});
const rec = (f.certificate?.newUnit?.records ?? []).find((r) => r.kind === 'new:proposed-test') ?? {};
const st = rec.statements ?? {};
const said = JSON.stringify({verdict: f.verdict, listed: st.listed, reached: st.reached, unreached: st.unreached, tried: rec.search?.tried, stop: rec.search?.stop}).slice(0, 600);
ok(f.verdict === 'NEW' && st.listed > 0, `the unit gets a written test (${said})`);
ok(Array.isArray(st.unreached) && st.unreached.length === 0, `every statement is completed, the last throw included (${said})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`truth-writer-changes: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break truth-writer-changes: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
