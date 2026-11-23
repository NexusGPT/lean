// (lane m-hard-survivors-one-argument, design/one-argument.md) one input is one argument on both sides. Lane B through
// check.mjs; verdicts, reasons and the row key bound.sameArgument only, no time read.
//   h:        a class only the parent tests, which the candidate neither tests nor exports, against a candidate that
//             reads a field: the same on every input both sides can be handed. Before, the parent alone got the instance
//             on half the inputs: a false WITNESS. Now those inputs are dropped on both; no witness, the verdict from the
//             inputs compared.
//   real:     the same shape with a real change (the candidate adds one): still a WITNESS, on an input both sides were
//             handed alike (the witness's input is not a dropped one).
//   nothing:  a pair with nothing to drop: the same verdict, and the key reads drawn = compared, dropped 0.
// --break: LEAN_BREAK=one-argument, pair h is a WITNESS again (exit 0 when it is).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-one-argument-'));
const PAIRS = {
  h: ['class Box { v = 1; }\nexport function unit(a: unknown): unknown { if (a instanceof Box) return 1; return 0; }',
      "export function unit(a: unknown): unknown { return a !== null && typeof a === 'object' && (a as any).v === 1 && Object.keys(a as object).length === 1 && Object.getPrototypeOf(a) !== Object.prototype ? 1 : 0; }"],
  real: ['class Box { v = 1; }\nexport function unit(a: unknown, k: number): unknown { if (a instanceof Box) return k; return k * 2; }',
         'export function unit(a: unknown, k: number): unknown { return k * 2 + 1; }'],
  nothing: ['export function unit(a: number, b: number): unknown { return a + b; }',
            'export function unit(a: number, b: number): unknown { return b + a; }'],
};
const run = (k, brk) => {
  const d = path.join(dir, k + (brk ? '-off' : '')); fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'parent.ts'), PAIRS[k][0] + '\n'); fs.writeFileSync(path.join(d, 'candidate.ts'), PAIRS[k][1] + '\n');
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, brk].filter(Boolean).join(',') };
  const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', 'unit', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', path.join(d, 'verdict.json')], { env, encoding: 'utf8', timeout: 600000 });
  try { const v = JSON.parse(fs.readFileSync(path.join(d, 'verdict.json'), 'utf8')), B = v.certificate.lanes.B; return { verdict: B.verdict, reason: B.reason ?? null, key: B.bound?.sameArgument ?? null, input: v.witness?.input ?? null }; } catch { return { verdict: `no verdict: exit ${r.status} ${String(r.stderr).slice(-200)}` }; }
};
const j = (x) => JSON.stringify(x);
if (process.argv.includes('--break')) {
  const h = run('h', 'one-argument');
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`one-argument --break: pair h as before: ${j(h)}`);
  process.exit(h.verdict === 'WITNESS' ? 0 : 1);
}
const checks = [];
const check = (name, ok, detail) => { checks.push(!!ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
const h = run('h'), real = run('real'), nothing = run('nothing');
const dropped = (r) => r.key && r.key.dropped > 0 && r.key.drawn === r.key.compared + r.key.dropped;
check('h: no WITNESS; the inputs one side could not be handed alike are dropped on both and counted; one drop and no difference: ASK (the lead\'s word of 22 Nov: a same-verdict needs zero drops)', h.verdict === 'ASK' && dropped(h) && (h.key.byCause['instance draw of a class one side cannot make'] ?? 0) > 0 && (h.reason ?? '').startsWith(`one argument: ${h.key.dropped} of ${h.key.drawn} inputs could not be handed to both sides`), j(h));
check('real: a real change is still a WITNESS, on an input both sides were handed alike', real.verdict === 'WITNESS' && real.key && real.key.drawn === real.key.compared + real.key.dropped && Number.isInteger(real.input) && real.input % 2 === 0, j(real));
check('nothing: nothing to drop: PASS-bounded as before, drawn = compared, dropped 0', nothing.verdict === 'PASS-bounded' && nothing.key && nothing.key.dropped === 0 && nothing.key.drawn === nothing.key.compared && nothing.key.drawn > 0, j(nothing));
fs.rmSync(dir, { recursive: true, force: true });
console.log(`one-argument: ${checks.filter(Boolean).length} of ${checks.length} checks hold${checks.every(Boolean) ? '' : ' — FAILED'}`);
process.exit(checks.every(Boolean) ? 0 : 1);
