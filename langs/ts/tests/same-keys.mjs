#!/usr/bin/env node
// tests/same-keys.mjs (lane m-catch-deleted-change, design/same-keys.md): every row with a bounded PASS says what it rests on.
//   1. sameKeys on rows: a bounded PASS with no clock-cut record says so in words (clockCuts.recorded false, why); a covered-by
//      row and a unit with no behaviour record say why they have no K (completingWhy); a module unit takes its K from the
//      module evaluations both sides observed in full (reach.completing.of); a row with a record keeps it; a PASS-typed
//      row (it draws nothing) and every other verdict are left as they are
//   2. pair same_keys through pr.mjs: the module unit and a named unit, each PASS-bounded, each with clockCuts (zero
//      counts, ran 30) and reach.completing (K 30; the module's with `of`)
//   3. the draws-only bounded PASS (a later phase ended by the worker's stop, tests/phase-keeps.mjs's unit): its
//      bound.clockCuts holds the draws' counts (inputs, ran) beside the kill's record, not the kill's record alone
// `node tests/same-keys.mjs` passes; `--break` (LEAN_BREAK=same-keys) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), ts = path.resolve(here, '..');
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'same-keys'].filter(Boolean).join(',');
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const { sameKeys } = await import('../reach-row.mjs');
const bounded = (o) => ({ verdict: 'PASS-bounded', unit: 'f', certificate: { lanes: { B: { bound: { n: 30 } } } }, ...o });
{ const r = sameKeys(bounded({ reach: { targets: 1, reached: 1 } }));
  check(r.clockCuts?.recorded === false && /no count of the inputs a clock cut/.test(r.clockCuts.why) && /no behaviour record/.test(r.completingWhy ?? ''), `1. no record: clockCuts ${JSON.stringify(r.clockCuts ?? null)}, completingWhy ${JSON.stringify(r.completingWhy ?? null)}`); }
{ const r = sameKeys(bounded({ 'covered-by': 'outer', certificate: null }));
  check(r.clockCuts?.recorded === false && /covered by outer/.test(r.clockCuts.why) && /covered by outer/.test(r.completingWhy ?? ''), `1. covered-by: ${JSON.stringify(r.completingWhy ?? null)}`); }
{ const r = sameKeys(bounded({ unit: '(module)', reach: { targets: 2, reached: 2 }, clockCuts: { inputs: 0, ran: 30, completedBoth: 28 } }));
  check(r.reach.completing?.min === 28 && r.reach.completing.drawn === 30 && /module evaluations/.test(r.reach.completing.of) && r.clockCuts.inputs === 0, `1. module unit: K ${JSON.stringify(r.reach.completing ?? null)}`); }
{ const r = sameKeys(bounded({ reach: { completing: { min: 7, drawn: 30 } }, clockCuts: { inputs: 2, ran: 30 } }));
  check(r.reach.completing.min === 7 && r.clockCuts.inputs === 2 && r.clockCuts.recorded === undefined && r.completingWhy === undefined, `1. a row with its records keeps them`); }
{ const t = sameKeys({ verdict: 'PASS-typed', unit: '(types)' }), w = sameKeys({ verdict: 'WITNESS', unit: 'f' });
  check(t.clockCuts === undefined && t.completingWhy === undefined && w.clockCuts === undefined, `1. PASS-typed (draws nothing) and WITNESS rows are left as they are`); }
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'same-keys-'));
{ const { pairRepo } = await import('./pr-pair.mjs'); const dir = path.join(here, 'pairs', 'same_keys');
  const repo = path.join(tmp, 'pair', 'repo'); const { base, head } = pairRepo(dir, repo); const out = path.join(tmp, 'pair', 'report.json');
  const r = spawnSync(process.execPath, [path.join(ts, 'pr.mjs'), '--repo', repo, '--base', base, '--head', head, '--json', out, '--out', path.join(tmp, 'pair', 'report.md'), '--runs-dir', path.join(tmp, 'pair', 'runs'), '--cache-dir', path.join(tmp, 'pair', 'cache'), '--fresh', '--n', '30', '--dafny-seconds', '30', '--no-project'], { cwd: path.join(tmp, 'pair'), encoding: 'utf8', env: process.env, maxBuffer: 1 << 26 });
  let rows = []; try { rows = JSON.parse(fs.readFileSync(out, 'utf8')).rows; } catch { /* the checks fail */ }
  const mod = rows.find((x) => x.unit === '(module)'), fn = rows.find((x) => x.unit === 'common');
  check(mod?.verdict === 'PASS-bounded' && fn?.verdict === 'PASS-bounded', `2. verdicts unchanged: module ${mod?.verdict}, common ${fn?.verdict} (exit ${r.status})`);
  check(mod?.clockCuts?.inputs === 0 && mod.clockCuts.ran === 30 && (mod.reach?.completing?.min === 30 && /module evaluations/.test(mod.reach.completing.of ?? '')), `2. module unit: clockCuts ${JSON.stringify({ inputs: mod?.clockCuts?.inputs, ran: mod?.clockCuts?.ran })}, K ${JSON.stringify(mod?.reach?.completing ? { min: mod.reach.completing.min, of: mod.reach.completing.of } : null)}`);
  check(fn?.clockCuts?.inputs === 0 && fn.clockCuts.ran === 30 && fn.reach?.completing?.min === 30, `2. named unit: clockCuts ${JSON.stringify({ inputs: fn?.clockCuts?.inputs, ran: fn?.clockCuts?.ran })}, K ${fn?.reach?.completing?.min}`);
}
{ // 3. the draws-only bounded PASS
  const d = path.join(tmp, 'draws'); fs.mkdirSync(d, { recursive: true });
  const unit = (k) => `export function total(cfg: any, n: number): number {\n  if (cfg.mode === "deep") {\n    const s = /(a|b)*c/.test("ab".repeat(8000)) ? 1 : 0;\n    const t = s * ${k}; return t - t + n;\n  }\n  return n + 1;\n}\n`;
  fs.writeFileSync(path.join(d, 'p.ts'), unit(2)); fs.writeFileSync(path.join(d, 'c.ts'), unit(3));
  const out = path.join(d, 'out.json');
  const r = spawnSync(process.execPath, [path.join(ts, 'check.mjs'), '--parent', path.join(d, 'p.ts'), '--candidate', path.join(d, 'c.ts'), '--unit', 'total', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--lane', 'b', '--unit-seconds', '60', '--out', out], { cwd: d, encoding: 'utf8', env: { ...process.env, LEAN_PHASE_KEEPS_TEST: 'stop-at:world' }, maxBuffer: 1 << 26 });
  let B = null; try { B = JSON.parse(fs.readFileSync(out, 'utf8')).certificate.lanes.B; } catch { /* the check fails */ }
  const cc = B?.bound?.clockCuts;
  check(B?.verdict === 'PASS-bounded' && B.bound.held?.drawsOnly === true && cc?.killed && (cc.inputs === 0 && cc.ran === 30 && cc.completedBoth === 30), `3. draws-only: ${B?.verdict}, clockCuts ${JSON.stringify(cc ? { inputs: cc.inputs, ran: cc.ran, completedBoth: cc.completedBoth, killed: !!cc.killed } : null)} (exit ${r.status})`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `same-keys: ${bad} of ${n} check(s) failed` : `same-keys: ${n} checks pass`);
process.exit(bad ? 1 : 0);
