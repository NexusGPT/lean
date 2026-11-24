#!/usr/bin/env node
// tests/drive-boundaries.mjs (m-hard-ask, design/drive-boundaries.md): a rendered unit's command that sets a state from its
// event, the state compared with a constant in another handler: the event answers the comparison's values. Lane B
// (exec/run.mjs) on pair rendered_state_meets:
//   1. as is: WITNESS (the state 3 shows >= against >)
//   2. under LEAN_BREAK=rendered-state-meets: PASS-bounded (the event's number drawn, never 3), as on 2ec57b6156
//   3. pair drive_writes_handed (a returned closure writes the record the unit was handed; the candidate deletes it): WITNESS
//   4. under LEAN_BREAK=drive-heap: PASS-bounded (the record observed once, before the drives), as on 2ec57b6156
// `node tests/drive-boundaries.mjs` passes; `--break` (LEAN_BREAK=rendered-state-meets,drive-heap) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), ts = path.resolve(here, '..');
const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'drive-boundaries-'));
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const run = (brk) => { const d = path.join(here, 'pairs', 'rendered_state_meets'), out = path.join(tmp, `r${brk ? '-break' : ''}.json`); const env = { ...process.env }; delete env.LEAN_BREAK; const b = [brk ? 'rendered-state-meets' : null, BREAK ? 'rendered-state-meets,drive-heap' : null].filter(Boolean); if (b.length) env.LEAN_BREAK = b.join(','); spawnSync(process.execPath, ['--disallow-code-generation-from-strings', path.join(ts, 'exec', 'run.mjs'), '--parent', path.join(d, 'parent.tsx'), '--candidate', path.join(d, 'candidate.tsx'), '--unit', 'Setter', '--n', '30', '--no-project', '--out', out], { encoding: 'utf8', env, cwd: ts }); try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; } };
{ const r = run(false); check(r?.verdict === 'WITNESS', `1. as is: ${r?.verdict}; ${String(r?.reason ?? '').slice(0, 120)}`); }
{ const r = run(true); check(r?.verdict === 'PASS-bounded', `2. the switch: ${r?.verdict}; ${String(r?.reason ?? '').slice(0, 120)}`); }
const runPair = (pair, unit, brk) => { const d = path.join(here, 'pairs', pair), out = path.join(tmp, `${pair}${brk ? '-break' : ''}.json`); const env = { ...process.env }; delete env.LEAN_BREAK; const b = [brk, BREAK ? 'rendered-state-meets,drive-heap' : null].filter(Boolean); if (b.length) env.LEAN_BREAK = b.join(','); spawnSync(process.execPath, ['--disallow-code-generation-from-strings', path.join(ts, 'exec', 'run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', unit, '--n', '30', '--no-project', '--out', out], { encoding: 'utf8', env, cwd: ts }); try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; } };
{ const r = runPair('drive_writes_handed', 'make'); check(r?.verdict === 'WITNESS', `3. a drive's write to the handed-in record: ${r?.verdict}; ${String(r?.reason ?? '').slice(0, 120)}`); }
{ const r = runPair('drive_writes_handed', 'make', 'drive-heap'); check(r?.verdict === 'PASS-bounded', `4. the switch drive-heap: ${r?.verdict}; ${String(r?.reason ?? '').slice(0, 120)}`); }
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `drive-boundaries: ${bad} of ${n} check(s) failed` : `drive-boundaries: ${n} checks pass`);
process.exit(bad ? 1 : 0);
