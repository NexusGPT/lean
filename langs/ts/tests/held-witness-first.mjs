// (lane m-hard-survivors-unit-bound, design/held-witness-first.md) the first witness is held at once and its control runs
// before more draws. Through check.mjs; the worker is ended by the injected stop (exec/run.mjs LEAN_PHASE_KEEPS_TEST
// stop-at:<phase>@<input>), never by a number of seconds.
//   fn-cut:     a function unit whose every input differs, ended at its draws' input 3: the first witness was controlled
//               at once, so the row is WITNESS (before: ASK spin-bound, no witness)
//   fn-control: the same, ended during the first witness's control: ASK held-witness, the witness and heldWitness
//               { input 0, phase "the witness control", control "not run" } (before: no such phase, WITNESS at the end)
//   mod-cut:    a module unit whose load costs a loop and whose exported value changed, ended at its evaluation 2: WITNESS
//   mod-control: the module ended during the first witness's control: ASK held-witness with heldWitness
//   plain:      no stop: WITNESS as before
// --break: LEAN_BREAK=held-witness-first, fn-cut is ASK spin-bound again (exit 0 when it is).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const dir = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-held-witness-first-'));
const run = (name, p, c, unit, stop, brk) => {
  fs.writeFileSync(path.join(dir, `${name}-p.ts`), p); fs.writeFileSync(path.join(dir, `${name}-c.ts`), c);
  const out = path.join(dir, `${name}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, brk].filter(Boolean).join(','), LEAN_PHASE_KEEPS_TEST: stop };
  spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, `${name}-p.ts`), '--candidate', path.join(dir, `${name}-c.ts`), '--unit', unit, '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--lane', 'b', '--unit-seconds', '60', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 600000 });
  try { const v = JSON.parse(fs.readFileSync(out, 'utf8')); return { verdict: v.verdict, kind: v.kind ?? null, held: v.heldWitness ?? null, witness: v.witness ? v.witness.input : null, laneB: v.certificate?.lanes?.B?.verdict ?? null, reason: String(v.reason ?? v.certificate?.lanes?.B?.reason ?? '').slice(0, 160) }; } catch { return { verdict: 'no verdict' }; }
};
const j = (x) => JSON.stringify(x);
const FP = 'export function total(n: number): number {\n  return n + 1;\n}\n', FC = 'export function total(n: number): number {\n  return n + 2;\n}\n';
const MOD = (v) => `const T: number[] = [];\nfor (let i = 0; i < 200000; i++) T.push((i * 7919) % 104729);\nexport const size = T.length + ${v};\n`;
if (process.argv.includes('--break')) {
  const x = run('bcut', FP, FC, 'total', 'stop-at:lane B@3', 'held-witness-first');
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`held-witness-first --break: fn-cut as before: ${j(x)}`);
  process.exit(x.laneB === 'ASK' && /spin-bound/.test(x.reason) ? 0 : 1);
}
const checks = [];
const check = (name, ok, detail) => { checks.push(!!ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
const fcut = run('fcut', FP, FC, 'total', 'stop-at:lane B@3');
const fctl = run('fctl', FP, FC, 'total', 'stop-at:witness control@0');
const mcut = run('mcut', MOD(0), MOD(1), '(module)', 'stop-at:module@2');
const mctl = run('mctl', MOD(0), MOD(1), '(module)', 'stop-at:witness control@0');
const plain = run('plain', FP, FC, 'total', '');
check('fn-cut: the first witness controlled at once: lane B WITNESS after a kill at input 3 (the row\'s verdict may be lane A\'s too)', fcut.laneB === 'WITNESS', j(fcut));
check('fn-control: a kill during the control: ASK held-witness, the witness and heldWitness {input 0, control not run}', fctl.verdict === 'ASK' && fctl.kind === 'held-witness' && fctl.witness === 0 && fctl.held?.input === 0 && fctl.held?.control === 'not run' && fctl.held?.phase === 'the witness control', j(fctl));
check('mod-cut: the module\'s first witness controlled at once: WITNESS after a kill at evaluation 2', mcut.verdict === 'WITNESS' && mcut.laneB === 'WITNESS', j(mcut));
check('mod-control: a kill during the module\'s control: ASK held-witness with heldWitness', mctl.verdict === 'ASK' && mctl.kind === 'held-witness' && mctl.held?.control === 'not run', j(mctl));
check('plain: no stop: WITNESS as before', plain.verdict === 'WITNESS', j(plain));
fs.rmSync(dir, { recursive: true, force: true });
console.log(`held-witness-first: ${checks.filter(Boolean).length} of ${checks.length} checks hold${checks.every(Boolean) ? '' : ' — FAILED'}`);
process.exit(checks.every(Boolean) ? 0 : 1);
