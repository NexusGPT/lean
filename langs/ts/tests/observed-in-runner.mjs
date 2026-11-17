// The lead (design/observed-in-runner.md): the writer's text for a unit observed in the repository's runner.
// 1. plain drawn inputs give a test with no expected value from the sandbox and no stub; inputs that hold a handle give none.
// 2. the text runs: on a deterministic unit it passes, on a unit whose outcome changes between runs it fails,
//    on a unit that throws on every input it is no observation (the lead, 17 Nov): node:test skips the case with the note
//    `lean: no observation:` (exit 0, the case skipped, never passed); vitest's text skips with it (ctx.skip); jest's text,
//    which has no skip at run time, fails with the note as its message (tests/no-observation.mjs runs both in real runners).
// --break: LEAN_BREAK=observed-in-runner: part 1 fails (no text).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'observed-in-runner'].filter(Boolean).join(',');
const { observedText } = await import('../exec/new-test.mjs');
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`observed-in-runner: FAIL ${m}`); process.exit(1); } checks++; };
const cases = [
  { i: 0, args: [2, { a: [1, { $undefined: true }] }], outcome: { threw: { $error: 'TypeError' } } },
  { i: 1, args: ['x', { a: [] }], outcome: { returned: { $fake: 'module:pkg.value' } } },
  { i: 2, args: [{ $fake: 'arg0' }, 1], outcome: { returned: 1 } },
  { i: 3, args: ['x', { a: [] }], outcome: { returned: 1 } },
];
const got = observedText({ unit: 'f', binding: 'f', importFrom: './unit.mjs', dialect: 'node:test', cases });
ok(got && got.cases === 2, `the two distinct plain inputs are kept, the one holding a handle is not (${got?.cases})`);
ok(got.text.indexOf("() => [\"x\", {a: []}]") < got.text.indexOf('() => [2, ') || got.text.indexOf("() => ['x'") < got.text.indexOf('() => [2, '), 'an input lean\'s own run returned on comes first');
ok(!/pkg\.value|\$fake|mock|stub/i.test(got.text), 'no value of the sandbox and no stub is in the text');
ok(observedText({ unit: 'f', binding: 'f', importFrom: './unit.mjs', dialect: 'node:test', cases: [cases[2]] }) === null, 'no plain input: no text');
ok(observedText({ unit: 'C.m', binding: null, importFrom: './unit.mjs', dialect: 'node:test', cases }) === null, 'a member the runner cannot call by name: no text');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'observed-'));
const run = (unit) => { fs.writeFileSync(path.join(dir, 'unit.mjs'), unit); fs.writeFileSync(path.join(dir, 'f.test.mjs'), got.text); return spawnSync('node', ['--test', 'f.test.mjs'], { cwd: dir, encoding: 'utf8' }).status; };
ok(run('export const f = (a, b) => { if (typeof a === "number") throw new TypeError("n"); return { n: b.a.length, at: new Date(0), fn: () => 1 }; };\n') === 0, 'a deterministic unit: the test passes (a function and a date in the outcome compare by shape)');
ok(run('let k = 0; export const f = () => ++k;\n') !== 0, 'an outcome that changes between the two runs: the test fails');
{ fs.writeFileSync(path.join(dir, 'unit.mjs'), 'export const f = () => { throw new Error("always"); };\n'); fs.writeFileSync(path.join(dir, 'f.test.mjs'), got.text); const r = spawnSync('node', ['--test', 'f.test.mjs'], { cwd: dir, encoding: 'utf8' }); const out = r.stdout + r.stderr;
  ok(r.status === 0 && /# (?:SKIP )?lean: no observation: every one of the 2 input\(s\) threw in this runner; the first threw \["Error","Error","always"\]/.test(out) && /(?:ℹ|#) pass 0/.test(out) && /(?:ℹ|#) skipped 1/.test(out), `a unit that throws on every input: no observation, the case skipped with the note, none passed (exit ${r.status}: ${out.split('\n').filter((l) => /no observation|pass |skipped |fail /.test(l)).join(' | ').slice(0, 300)})`); }
{ const v = observedText({ unit: 'f', binding: 'f', importFrom: './unit.mjs', dialect: 'vitest', cases }), j = observedText({ unit: 'f', binding: 'f', importFrom: './unit.mjs', dialect: 'jest', cases });
  ok(/ctx\.skip\(`lean: no observation:/.test(v.text) && /async \(ctx\) =>/.test(v.text), 'vitest: the no-observation case skips with the note');
  ok(/throw new Error\(`lean: no observation:/.test(j.text) && !/lean: no observation:[^\n]*return;/.test(j.text), 'jest: the no-observation case fails with the note as its message, never returns as passed'); }
fs.rmSync(dir, { recursive: true, force: true });
console.log(`observed-in-runner: ${checks} checks pass`);
