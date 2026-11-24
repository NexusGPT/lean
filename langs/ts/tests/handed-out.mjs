#!/usr/bin/env node
// tests/handed-out.mjs (m-hard-ask, design/handed-out.md): a function the unit hands out, holding a changed line, that the
// program keeps and the run never calls, is driven after the unit's run. Lane B (exec/run.mjs) on three pairs:
//   1. handed_out_stored (a callback a call of its own module stores): WITNESS; a drive of the candidate says via
//      handed-out, on number arguments (its own declaration `n: number`)
//   2. handed_out_subscribe (a callback a relative module's on() keeps): WITNESS; a drive says via handed-out
//   3. handed_out_returned (a returned function, the control): WITNESS, no drive says via handed-out
//   4. under LEAN_BREAK=handed-out-drive: 1 and 2 are PASS-bounded, "no input completes line" (as on 232b8160c0); 3 WITNESS
//   5. handed_out_same (a refactor in the stored callback): PASS-bounded, its words naming the drives of the handed-out function
//   6. handed_out_guarded (the changed line behind a guard no number passes): PASS-bounded, "no input completes line 5" and the
//      drives named; never a WITNESS (no drive outside the declared type)
//   7. handed_out_program_called (the unit itself calls the stored callback with 1; the sides differ only for 5): no drive,
//      PASS-bounded, its words saying the function was run by the program (the lead's rule of 24 Nov)
//   8. handed_out_hidden_state (the stored callback adds to a binding of its module that another unit reads): the drive
//      is made and its records agree, but the callback writes outside itself: what it ran is not counted as run. PASS-bounded,
//      "no input completes line 6", the drives named and the drives set apart said (the lead's ruling of 24 Nov)
//   9. the same under LEAN_BREAK=handed-out-aside: "the records agree on the ... input(s) that complete line 6": the false
//      agreement, as before the ruling
//  10. handed_out_hidden_returned (the callback also returns the state): WITNESS, a drive says via handed-out: a function
//      that is not closed can still show a difference
//  11. handed_out_same again: its callback is closed (it writes nothing outside itself, calls nothing of the program): no
//      drive of it is set apart
// `node tests/handed-out.mjs` passes; `--break` (LEAN_BREAK=handed-out-drive) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), ts = path.resolve(here, '..');
const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'handed-out-'));
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const run = (pair, unit, brk) => { const d = path.join(here, 'pairs', pair), out = path.join(tmp, `${pair}${brk ? '-' + (typeof brk === 'string' ? brk : 'break') : ''}.json`); const env = { ...process.env }; delete env.LEAN_BREAK; const b = [brk ? (typeof brk === 'string' ? brk : 'handed-out-drive') : null, BREAK ? 'handed-out-drive' : null].filter(Boolean); if (b.length) env.LEAN_BREAK = b.join(','); spawnSync(process.execPath, ['--disallow-code-generation-from-strings', path.join(ts, 'exec', 'run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', unit, '--n', '30', '--no-project', '--out', out], { encoding: 'utf8', env, cwd: ts }); try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; } };
const drivesOf = (r) => (r?.witnesses ?? []).flatMap((w) => [...(w.parent?.drives ?? []), ...(w.candidate?.drives ?? [])]);
const via = (r) => drivesOf(r).filter((d) => d && d.via === 'handed-out');
const words = (r) => `${r?.verdict}; ${String(r?.reason ?? '').slice(0, 120)}`;
{ const r = run('handed_out_stored', 'register'), v = via(r);
  check(r?.verdict === 'WITNESS' && v.length > 0 && v.every((d) => Array.isArray(d.args) && typeof d.args[0] === 'number'), `1. stored: ${words(r)}; drives via handed-out ${v.length}, first args ${JSON.stringify(v[0]?.args ?? null)}`); }
{ const r = run('handed_out_subscribe', 'setup'), v = via(r);
  check(r?.verdict === 'WITNESS' && v.length > 0, `2. subscribe: ${words(r)}; drives via handed-out ${v.length}`); }
{ const r = run('handed_out_returned', 'makeAdder'), v = via(r);
  check(r?.verdict === 'WITNESS' && v.length === 0, `3. returned (the control): ${words(r)}; drives via handed-out ${v.length}`); }
{ const s = run('handed_out_stored', 'register', true), e = run('handed_out_subscribe', 'setup', true), a = run('handed_out_returned', 'makeAdder', true);
  check(s?.verdict === 'PASS-bounded' && /no input completes line/.test(s?.reason ?? '') && e?.verdict === 'PASS-bounded' && /no input completes line/.test(e?.reason ?? '') && a?.verdict === 'WITNESS', `4. the switch: stored ${words(s)} | subscribe ${words(e)} | returned ${a?.verdict}`); }
const DRIVEN = /lean drove \d+ function\(s\) the unit handed out and the run never called, \d+ drive\(s\) on the two sides/;
{ const r = run('handed_out_same', 'register');
  check(r?.verdict === 'PASS-bounded' && DRIVEN.test(r?.reason ?? '') && !/no input completes/.test(r?.reason ?? ''), `5. same: ${r?.verdict}; ${String(r?.reason ?? '').slice(-160)}`); }
{ const r = run('handed_out_guarded', 'register');
  check(r?.verdict === 'PASS-bounded' && /no input completes line 5/.test(r?.reason ?? '') && DRIVEN.test(r?.reason ?? ''), `6. guarded: ${r?.verdict}; ${String(r?.reason ?? '').slice(-160)}`); }
{ const r = run('handed_out_program_called', 'register');
  check(r?.verdict === 'PASS-bounded' && /run by the program/.test(r?.reason ?? '') && via(r).length === 0, `7. program called: ${r?.verdict}; ${String(r?.reason ?? '').slice(-160)}`); }
const APART = /\d+ drive\(s\) of a handed-out function that writes or calls outside itself: what it ran is not counted as run/;
{ const r = run('handed_out_hidden_state', 'register');
  check(r?.verdict === 'PASS-bounded' && /no input completes line 6/.test(r?.reason ?? '') && !/the records agree on the \d+ input\(s\) that complete line 6/.test(r?.reason ?? '') && DRIVEN.test(r?.reason ?? '') && APART.test(r?.reason ?? ''), `8. hidden state: ${r?.verdict}; ${String(r?.reason ?? '').slice(0, 400)}`); }
{ const r = run('handed_out_hidden_state', 'register', 'handed-out-aside');
  check(r?.verdict === 'PASS-bounded' && /the records agree on the \d+ input\(s\) that complete line 6/.test(r?.reason ?? '') && !APART.test(r?.reason ?? ''), `9. hidden state under the switch handed-out-aside (the false agreement, as before): ${r?.verdict}; ${String(r?.reason ?? '').slice(0, 300)}`); }
{ const r = run('handed_out_hidden_returned', 'register'), v = via(r);
  check(r?.verdict === 'WITNESS' && v.length > 0, `10. hidden state returned: ${words(r)}; drives via handed-out ${v.length}`); }
{ const r = run('handed_out_same', 'register');
  check(r?.verdict === 'PASS-bounded' && DRIVEN.test(r?.reason ?? '') && !APART.test(r?.reason ?? ''), `11. same: a closed callback's drive is not set apart: ${String(r?.reason ?? '').slice(-200)}`); }
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `handed-out: ${bad} of ${n} check(s) failed` : `handed-out: ${n} checks pass`);
process.exit(bad ? 1 : 0);
