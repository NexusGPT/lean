#!/usr/bin/env node
// tests/budget-stops.mjs (m-hard-ask, design/budget-input.md): every budget stop lean raises is in one table
// (exec/budget-stops.mjs), and the budget-input rule skips an input both sides stopped at ANY of them. Counted, never timed:
//   1. a search of exec/ for `new BudgetError(`: each message (its ${...} parts as a number) matches an entry of the table
//   2. budget_stop_awaits_floor (lane B, exec/run.mjs): both sides poll a timer without end on the inputs above 1000, so the
//      inputs compared reach the floor (COMPARED_FLOOR): PASS-bounded, the skipped inputs counted by their stop, the words
//      "compared on K of N inputs" (on f0bfe4dd4b: ASK at the first). The lead's word of 23 Nov: check 2 reads this twin;
//      the unit of budget_stop_awaits (19 of 30, under the floor of 20) is held by that pair's own expected value, ASK
//   3. budget_stop_callback: both sides overflow inside a world-driven callback on the inputs above 40: those inputs are
//      skipped and counted (byStop "stack overflow in a callback"); the unit asks by another rule (callback-undriven)
//   4. budget_stop_one_side (the control): only the candidate stops: no input skipped, ASK by the budget words
//   5. budget_stop_two_stops: the two sides stop at two different stops of the table: the input is skipped, and byStop
//      names the pair of stops (the lead's repair (a) of 23 Nov; LEAN_BREAK=budget-stop-pair: the parent's stop only)
// `node tests/budget-stops.mjs` passes; `--break` (LEAN_BREAK=budget-stops) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), ts = path.resolve(here, '..');
const BREAK = process.argv.includes('--break');
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'budget-stops' : null].filter(Boolean).join(',') }; if (!env.LEAN_BREAK) delete env.LEAN_BREAK;
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const { BUDGET_STOPS, budgetStopOf } = await import('../exec/budget-stops.mjs');
const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? (['fakes', 'lib', 'web'].includes(e.name) || d === path.join(ts, 'exec') ? files(path.join(d, e.name)) : []) : e.name.endsWith('.mjs') && !e.name.endsWith('.test.mjs') ? [path.join(d, e.name)] : []);
const msgs = [];
for (const f of files(path.join(ts, 'exec')).filter((f) => !f.endsWith('budget-stops.mjs'))) for (const m of fs.readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n').matchAll(/new BudgetError\((`(?:[^`\\]|\\.)*`|'(?:[^'\\]|\\.)*')/g)) msgs.push([path.relative(ts, f), m[1].slice(1, -1).replace(/\$\{[^}]*\}/g, '7')]);
const loose = msgs.filter(([, t]) => !budgetStopOf('budget: ' + t));
check(msgs.length > 0 && loose.length === 0, `1. BudgetError messages in exec/: ${msgs.length}; in no entry of the table (${BUDGET_STOPS.length} entries): ${loose.length}${loose.length ? ' (' + loose.map(([f, t]) => `${f}: ${t.slice(0, 60)}`).join('; ') + ')' : ''}`);
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'budget-stops-'));
const run = (pair, unit) => { const d = path.join(here, 'pairs', pair), out = path.join(tmp, pair + '.json'); spawnSync(process.execPath, ['--disallow-code-generation-from-strings', path.join(ts, 'exec', 'run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', unit, '--n', '30', '--no-project', '--out', out], { encoding: 'utf8', env, cwd: ts }); try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; } };
{ const r = run('budget_stop_awaits_floor', 'g'), s = r?.bound?.budgetSkipped;
  check(r?.verdict === 'PASS-bounded' && (s?.byStop?.['timer instants while awaiting'] ?? 0) > 0 && s.compared + s.inputs === s.drawn && /compared on \d+ of \d+ inputs/.test(r.reason ?? ''), `2. awaits: ${r?.verdict}; skipped ${JSON.stringify(s?.byStop ?? null)}, compared ${s?.compared} of ${s?.drawn}; words: ${String(r?.reason ?? '').slice(-110)}`); }
{ const r = run('budget_stop_callback', 'f'), s = r?.bound?.budgetSkipped;
  check((s?.byStop?.['stack overflow in a callback'] ?? 0) > 0 && r?.verdict === 'ASK' && /callback-undriven/.test(r.reason ?? ''), `3. callback: ${r?.verdict}; skipped ${JSON.stringify(s?.byStop ?? null)}; words: ${String(r?.reason ?? '').slice(0, 110)}`); }
{ const r = run('budget_stop_one_side', 'g');
  check(r?.verdict === 'ASK' && !r?.bound?.budgetSkipped && /budget/.test(r?.reason ?? ''), `4. one side only: ${r?.verdict}, skipped ${JSON.stringify(r?.bound?.budgetSkipped ?? null)}; words: ${String(r?.reason ?? '').slice(0, 110)}`); }
{ const r = run('budget_stop_two_stops', 'g'), s = r?.bound?.budgetSkipped;
  check((s?.byStop?.['timer instants while awaiting / environment operations'] ?? 0) > 0 && !s?.byStop?.['timer instants while awaiting'], `5. two stops: ${r?.verdict}; skipped ${JSON.stringify(s?.byStop ?? null)}; words: ${String(r?.reason ?? '').slice(-110)}`); }
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `budget-stops: ${bad} of ${n} check(s) failed` : `budget-stops: ${n} checks pass`);
process.exit(bad ? 1 : 0);
