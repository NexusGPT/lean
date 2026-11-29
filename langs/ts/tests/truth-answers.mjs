// (design/truth-receivers.md) A MEMBER OF A HANDLE THAT A TRUTH TEST READS AND THE WORLD ANSWERED FALSY TAKES THE OBJECT
// KIND (design/truth-receivers.md "A member the world answered falsy"). Pair tests/fixtures/truth-receivers/member_falsy
// (the pair of tests/truth-receivers.mjs with another member name): the module's answer becomes a handle (truth-receivers),
// and the menu answers the handle's member falsy on this seed, so the order compare behind the `&&` still never runs.
// First form of the pair: Pair tests/fixtures/truth-receivers/module_parse (unit `syncLayout`): a reply body carries a packed JSON text,
// which the unit hands to the parse of a declared shape from a module the run does not load. The world answers that call
// from its untyped menu with a value that is truthy and holds no member (on this seed: not a handle), so
// `layout.panes && Object.keys(layout.panes).length > 0` reads `panes` absent on every run and the order compare behind
// the `&&` never runs: the changed line is reached and never differs.
//   node tests/truth-answers.mjs            green
//   node tests/truth-answers.mjs --break    LEAN_BREAK=truth-answers (red)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {check} from '../check.mjs';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'truth-answers'].filter(Boolean).join(',');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const here = fileURLToPath(new URL('./fixtures/truth-receivers/member_falsy/', import.meta.url));
const f = await check({unit: 'syncLayout', parent: path.join(here, 'parent.ts'), candidate: path.join(here, 'candidate.ts'), n: 30, seed: 1, project: false});
const B = f.certificate?.lanes?.B ?? {}, hunks = B.bound?.hunks ?? [], s = B.bound?.search ?? {};
const row = (line) => hunks.find((h) => h.lines?.candidate?.[0] === line);
const said = JSON.stringify({verdict: f.verdict, hunks: hunks.map((h) => [h.lines?.candidate, h.verdict]), search: {tried: s.tried, kept: s.kept, stop: s.stop}});
ok(f.verdict === 'WITNESS' && row(28)?.verdict === 'witness', `the hunk past the reply is witnessed (${said})`);
ok(row(32)?.verdict === 'witness', `the key-count hunk (line 32) has its own witness: the member the truth test read took the object kind (${said})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`truth-answers: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break truth-answers: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
