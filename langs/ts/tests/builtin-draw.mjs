// (lane m-hard-survivors-class-identity, design/class-identity.md, build B) an instance draw of a builtin class is a real
// value of the class, and one input is one argument on both sides. Lane B through check.mjs; verdicts and the witness's
// arguments only, no time read.
//   c:       `a instanceof Array ? a.length` against `Array.isArray(a) ? a.length`: the same in plain Node. Before, the
//            parent alone got the instance draw, an object of Array's prototype `{ length: 0 }` for the drawn `[347]`,
//            while the candidate got `[347]`: a false WITNESS on two different arguments. Now no WITNESS.
//   apart:   the same tests with `a.length + 1` in the candidate: a WITNESS, and its two sides got one argument (no
//            drawnCandidate in the witness).
//   one-arg: a class of the program the parent tests with instanceof and the candidate by its prototype: the same in
//            plain Node. Before, the parent alone got the instance on the instance inputs: a false WITNESS. Now none.
//   promise: `typeof a.then` against `typeof Promise.prototype.then.call(a, ...)`: the same on a real promise; on an
//            object of Promise's prototype the call throws (incompatible receiver), a false WITNESS. Now none.
//   control: a class of the program tested with the instance test still gets its instance (a WITNESS on the branch only
//            an instance reaches).
// --break: LEAN_BREAK=builtin-draw, pair c is a WITNESS again (exit 0 when it is).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-builtin-draw-'));
const PAIRS = {
  c: ['export function unit(a: number[]): unknown { if (a instanceof Array) return a.length; return -1; }',
      'export function unit(a: number[]): unknown { return Array.isArray(a) ? a.length : -1; }'],
  apart: ['export function unit(a: number[]): unknown { if (a instanceof Array) return a.length; return -1; }',
          'export function unit(a: number[]): unknown { return Array.isArray(a) ? a.length + 1 : -1; }'],
  oneArg: ['export class Box { v = 1; }\nexport function unit(a: unknown): unknown { if (a instanceof Box) return 1; return 0; }',
           'export class Box { v = 1; }\nexport function unit(a: unknown): unknown { return a !== null && typeof a === \'object\' && Object.getPrototypeOf(a) === Box.prototype ? 1 : 0; }'],
  promise: ['export function unit(a: unknown): unknown { if (a instanceof Promise) return typeof a.then; return 0; }',
            'export function unit(a: unknown): unknown { if (a instanceof Promise) return typeof Promise.prototype.then.call(a, () => 0) === \'object\' ? \'function\' : 0; return 0; }'],
  control: ['export class Box { v = 1; }\nexport function unit(a: unknown): unknown { if (a instanceof Box) return 1; return 0; }',
            'export class Box { v = 1; }\nexport function unit(a: unknown): unknown { if (a instanceof Box) return 2; return 0; }'],
};
const run = (k, brk) => {
  const d = path.join(dir, k + (brk ? '-off' : '')); fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'parent.ts'), PAIRS[k][0] + '\n'); fs.writeFileSync(path.join(d, 'candidate.ts'), PAIRS[k][1] + '\n');
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, brk].filter(Boolean).join(',') };
  const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', 'unit', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', path.join(d, 'verdict.json')], { env, encoding: 'utf8', timeout: 600000 });
  try { const v = JSON.parse(fs.readFileSync(path.join(d, 'verdict.json'), 'utf8')); const w = v.witness ?? {}; return { verdict: v.certificate.lanes.B.verdict, args: w.args ?? null, drawnCandidate: w.drawnCandidate ?? null, parent: w.parent?.outcome ?? null, candidate: w.candidate?.outcome ?? null }; } catch { return { verdict: `no verdict: exit ${r.status} ${String(r.stderr).slice(-200)}` }; }
};
const j = (x) => JSON.stringify(x);
if (process.argv.includes('--break')) {
  const c = run('c', 'builtin-draw');
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`builtin-draw --break: pair c as before: ${j(c)}`);
  process.exit(c.verdict === 'WITNESS' ? 0 : 1);
}
const checks = [];
const check = (name, ok, detail) => { checks.push(!!ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
const c = run('c'), a = run('apart'), o = run('oneArg'), q = run('promise'), k = run('control');
check('c: a handed array tested with instanceof against Array.isArray: no WITNESS', c.verdict !== 'WITNESS' && !/no verdict/.test(c.verdict), j(c));
check('apart: the WITNESS of a real change, both sides on one argument', a.verdict === 'WITNESS' && a.drawnCandidate === null, j(a));
check('one-arg: a program class only one side tests with instanceof: no WITNESS, one argument on both sides', o.verdict !== 'WITNESS' && !/no verdict/.test(o.verdict), j(o));
check('promise: an instance draw of Promise is a real promise (its own then accepts it): no WITNESS', q.verdict !== 'WITNESS' && !/no verdict/.test(q.verdict), j(q));
check('control: a class of the program still gets its instance (WITNESS)', k.verdict === 'WITNESS', j(k));
fs.rmSync(dir, { recursive: true, force: true });
console.log(`builtin-draw: ${checks.filter(Boolean).length} of ${checks.length} checks hold${checks.every(Boolean) ? '' : ' — FAILED'}`);
process.exit(checks.every(Boolean) ? 0 : 1);
