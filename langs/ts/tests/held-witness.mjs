// (lane m-speed, design/held-witness.md) a witness lean holds is never lost to a later optional stage, and the stage past
// a witness is gated by the costliest input. `node tests/held-witness.mjs` passes; `--break` must fail.
//   1. held-witness: a unit whose witness is held when the worker then spins until lane B's bound kills it
//      (LEAN_HELD_TEST=spin-after-hold): WITNESS with bound.stoppedPastWitness; LEAN_BREAK=held-witness: ASK spin-bound
//   2. gate-costliest: a unit with one costly input (about 4 s of CPU a run) witnessed near the end of a 15 s unit: the
//      witness control names it inconclusive ("no time for two replays") instead of running past the bound;
//      LEAN_BREAK=gate-costliest: the control runs it
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const BREAK = process.argv.includes('--break');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'held-witness-'));
const run = (name, p, c, unit, us, env) => {
  fs.writeFileSync(path.join(dir, `${name}-p.ts`), p); fs.writeFileSync(path.join(dir, `${name}-c.ts`), c);
  const out = path.join(dir, `${name}.json`);
  spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, `${name}-p.ts`), '--candidate', path.join(dir, `${name}-c.ts`), '--unit', unit, '--n', '12', '--seed', '1', '--dafny-seconds', '5', '--lane', 'b', '--unit-seconds', String(us), '--out', out], { env, cwd: dir, encoding: 'utf8', timeout: 300000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
};
const brk = (name) => ({ ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? name : null].filter(Boolean).join(',') });
const plain = (k) => `export function scale(x: number): number {\n  return x * ${k};\n}\n`;
const h = run('held', plain(1), plain(2), 'scale', 20, { ...brk('held-witness'), LEAN_HELD_TEST: 'spin-after-hold' });
const hb = h?.certificate?.lanes?.B?.bound ?? {};
ok(h?.certificate?.lanes?.B?.verdict === 'WITNESS' && /^spin-bound: lane B passed its CPU-time bound/.test(String(hb.stoppedPastWitness ?? '')) && hb.held?.before, `a held witness survives the kill at lane B's bound (lane B ${h?.certificate?.lanes?.B?.verdict}; held before ${hb.held?.before}; ${String(hb.stoppedPastWitness ?? h?.reason ?? h?.certificate?.lanes?.B?.reason ?? '').slice(0, 90)})`);
const costly = (k) => `export function f(x: number, s: string): number {\n  let r = 0;\n  if (x > 1000) { for (let i = 0; i < 3e5; i++) r ^= i; r = ${k}; }\n  const n = s.length * 1;\n  return r + n;\n}\n`;
// (the lead, 23 Nov) the gate's answer by construction: the input's cost injected (LEAN_HELD_TEST=cost:<ms>), never a fixed
// bound against a measured cost. cost:0: time is left for two replays whatever the load; cost:1e9: none is left
const g = run('gate', costly(1), costly(2), 'f', 15, { ...brk('gate-costliest'), LEAN_HELD_TEST: 'cost:0' });
const gt = run('gatetwin', costly(1), costly(2), 'f', 15, { ...brk('gate-costliest'), LEAN_HELD_TEST: 'cost:1000000000' });
const wc = g?.certificate?.lanes?.B?.bound?.witnessControl ?? null;
// (the lead's word of 23 Nov, design/held-witness-first.md) the first witness's control runs at once, while time is left:
// WITNESS, no inconclusive control; with LEAN_BREAK=held-witness-first the old outcome: the control at the end, named
// inconclusive for want of time
ok(g?.verdict === 'WITNESS' && !(wc?.inconclusive ?? []).length, `a costly witness input: its control runs at once, while time is left: WITNESS, none inconclusive (${g?.verdict}; ${JSON.stringify(wc?.inconclusive ?? null).slice(0, 140)})`);
ok(gt?.verdict === 'ASK' && gt?.kind === 'held-witness' && gt?.heldWitness?.control === 'not run', `the twin: the bound leaves less than two replays of the input's cost: ASK held-witness, the control not run (${gt?.verdict}; ${JSON.stringify(gt?.heldWitness ?? null)})`);
const go = run('gateold', costly(1), costly(2), 'f', 15, { ...brk('gate-costliest'), LEAN_HELD_TEST: 'cost:1000000000', LEAN_BREAK: [brk('gate-costliest').LEAN_BREAK, 'held-witness-first'].filter(Boolean).join(',') });
const wco = go?.certificate?.lanes?.B?.bound?.witnessControl ?? null;
ok(go?.verdict === 'WITNESS' && (wco?.inconclusive ?? []).some((x) => /no time for two replays/.test(String(x.why))), `held-witness-first off, the old outcome: a costly witness input near the end of the unit: its control is named inconclusive, not run past the bound (${go?.verdict}; ${JSON.stringify(wco?.inconclusive ?? null).slice(0, 140)})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`held-witness: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`held-witness: ${checks} checks pass`);
