#!/usr/bin/env node
// tests/completing-floor.mjs (lane m-catch-deleted-change, design/completing-floor.md): a bounded PASS names the inputs that
// complete its changed statements and asks under the floor.
//   1. pair completing_floor through pr.mjs: fewInputs (one input completes the change) reads ASK "compared on 1 input(s) that
//      reach the change" with reach.completing {min 1, drawn 30}; manyInputs (30 inputs) stays PASS-bounded with {min 30}
//   2. the setting: LEAN_COMPLETING_FLOOR=0 leaves the count on the row and no floor (fewInputs PASS-bounded, min 1); the
//      floor is the smaller of the setting and the inputs drawn
//   3. the constant: COMPLETING_FLOOR is 5 and has its row in design/constants.md
// `node tests/completing-floor.mjs` passes; `--break` (LEAN_BREAK=completing-floor) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'completing-floor'].filter(Boolean).join(',');
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const { prPair } = await import('./pr-pair.mjs');
const { COMPLETING_FLOOR, completingFloor } = await import('../reach-row.mjs');
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'completing-floor-'));
const dir = path.join(here, 'pairs', 'completing_floor');
for (const r of await prPair(dir, { tmp, env: process.env.LEAN_BREAK ? { LEAN_BREAK: process.env.LEAN_BREAK } : {} })) check(r.ok, `1. ${r.check}: ${String(r.detail).slice(0, 200)}`);
const { spawnSync } = await import('node:child_process'); const { pairRepo } = await import('./pr-pair.mjs');
const runPr = (tag, env) => { // the pair through pr.mjs with this environment: the report's rows
  const repo = path.join(tmp, tag, 'repo'); const { base, head } = pairRepo(dir, repo); const out = path.join(tmp, tag, 'report.json');
  const r = spawnSync(process.execPath, [path.join(here, '..', 'pr.mjs'), '--repo', repo, '--base', base, '--head', head, '--json', out, '--out', path.join(tmp, tag, 'report.md'), '--runs-dir', path.join(tmp, tag, 'runs'), '--cache-dir', path.join(tmp, tag, 'cache'), '--fresh', '--n', '30', '--dafny-seconds', '30', '--no-project'], { cwd: path.join(tmp, tag), encoding: 'utf8', env: { ...process.env, ...env }, maxBuffer: 1 << 26 });
  let rows = []; try { rows = JSON.parse(fs.readFileSync(out, 'utf8')).rows; } catch { /* the checks below fail */ }
  return { rows, status: r.status };
};
{ const { rows } = runPr('default', {}), few = rows.find((x) => x.unit === 'fewInputs'), many = rows.find((x) => x.unit === 'manyInputs');
  check(BREAK ? few?.reach?.completing === undefined && many?.reach?.completing === undefined : few?.reach?.completing?.min === 1 && few.reach.completing.drawn === 30 && many?.reach?.completing?.min === 30, `1. the count on the row: fewInputs ${JSON.stringify(few?.reach?.completing?.min ?? null)} of ${few?.reach?.completing?.drawn ?? null}, manyInputs ${JSON.stringify(many?.reach?.completing?.min ?? null)}; the row's words: ${String(few?.reason ?? '').slice(0, 90)}`);
  const { rows: off } = runPr('floor0', { LEAN_COMPLETING_FLOOR: '0' }), f0 = off.find((x) => x.unit === 'fewInputs');
  check(f0?.verdict === 'PASS-bounded' && (BREAK ? f0?.reach?.completing === undefined : f0?.reach?.completing?.min === 1), `2. LEAN_COMPLETING_FLOOR=0: fewInputs ${f0?.verdict}, count ${JSON.stringify(f0?.reach?.completing?.min ?? null)} stays on the row`);
  const { rows: hi } = runPr('floor40', { LEAN_COMPLETING_FLOOR: '40' }), h40 = hi.find((x) => x.unit === 'fewInputs'), m40 = hi.find((x) => x.unit === 'manyInputs');
  check(BREAK ? h40?.verdict === 'PASS-bounded' : h40?.verdict === 'ASK' && /\(the floor is 30\)/.test(h40?.reason ?? '') && m40?.verdict === 'PASS-bounded', `2. LEAN_COMPLETING_FLOOR=40 (above the 30 drawn): the floor is the smaller of the setting and the inputs drawn: fewInputs ${h40?.verdict} (${String(h40?.reason ?? '').slice(0, 80)}), manyInputs ${m40?.verdict}`); }
{ // 4. the floor when the draws were cut, and few inputs planned (reachRule on rows)
  const { reachRule } = await import('../reach-row.mjs');
  const mk = (c) => ({ verdict: 'PASS-bounded', reach: { targets: 1, reached: 1, notReached: [], completing: { statements: [{ side: 'parent', line: 3, inputs: c.min }], ...c } } });
  const cutRow = reachRule(mk({ min: 2, drawn: 2, planned: 30, cut: true })), fewRow = reachRule(mk({ min: 3, drawn: 3, planned: 3 })), openRow = reachRule(mk({ min: 3, drawn: 3, planned: 30 }));
  check(cutRow.verdict === 'ASK' && /\(the floor is 5; the draws were cut: 2 of 30 ran\)/.test(cutRow.reason), '4. draws cut at 2 of 30, both complete the change: the floor stays 5: ' + cutRow.verdict + ' ' + String(cutRow.reason).slice(0, 110));
  check(fewRow.verdict === 'PASS-bounded' && fewRow.reach.completing.words === 'all 3 inputs', '4. 3 inputs planned and all 3 complete it: the pass stands and says ' + JSON.stringify(fewRow.reach.completing.words));
  check(openRow.verdict === 'ASK', '4. 3 of 30 planned complete it: ASK (' + openRow.verdict + ')'); }
check(COMPLETING_FLOOR === 5 && completingFloor() === 5 && fs.readFileSync(path.join(here, '..', 'design', 'constants.md'), 'utf8').includes('`COMPLETING_FLOOR`'), `3. COMPLETING_FLOOR ${COMPLETING_FLOOR}, setting reads ${completingFloor()}, row in design/constants.md`);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `completing-floor: ${bad} of ${n} check(s) failed` : `completing-floor: ${n} checks pass`);
process.exit(bad ? 1 : 0);
