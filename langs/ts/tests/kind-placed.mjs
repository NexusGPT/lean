// (design/kind-placed.md) A KIND SET WHOSE RUN COMPARES A MEMBER OF THE OBJECT IT MADE IS A STEP.
// Pair tests/fixtures/kind-placed/default_copy (unit `Lister.find`): the rows a stand-in answers are copied, and a member
// that is no object is replaced by an empty record (`row.ctx && typeof row.ctx === 'object' ? row.ctx : {}`); the unit
// keeps the rows whose `ctx.url` equals its argument. The kind test makes `ctx` a record (`:= rec`); that run compares a
// member the record answers, and the meet at that member is in that run alone. Before the rule the try was idle (no
// statement more, no new compared site) and was not kept: the guard `hit[0]` was never taken.
//   node tests/kind-placed.mjs            green
//   node tests/kind-placed.mjs --break    LEAN_BREAK=kind-placed (red)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {check} from '../check.mjs';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'kind-placed'].filter(Boolean).join(',');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const here = fileURLToPath(new URL('./fixtures/kind-placed/default_copy/', import.meta.url));
const f = await check({unit: 'Lister.find', parent: path.join(here, 'parent.ts'), candidate: path.join(here, 'candidate.ts'), n: 30, seed: 1, project: false});
const s = f.certificate?.lanes?.B?.bound?.search ?? {};
const open = (s.unreached ?? []).filter((u) => u.condition === 'hit[0]');
const said = JSON.stringify({verdict: f.verdict, tried: s.tried, kept: s.kept, reached: s.reached, stop: s.stop, open: open.map((u) => [u.side, u.line, u.outcome])}).slice(0, 700);
ok(open.length === 0, `the guard hit[0] takes its other outcome on both sides: a row's copied ctx.url met the argument (${said})`);
ok((s.reached ?? 0) >= 2, `the search reaches at least the two outcomes of that guard (${said})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`kind-placed: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break kind-placed: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
