// lean sets its own run budget from its units (lane m-hard-survivors-unit-budget, design/unit-budget.md). Two pairs read as
// pull requests (tests/pr-pair.mjs, their args: --time-budget 15 or 30, --time-budget-max 200,
// --unit-jobs 1), the report's stop
// record read:
//   unit_budget_many   four changed units (--time-budget 15): the base holds none of them at the floor (20 s of wall).
//                      With the rule the budget is 4 x 20 = 80 s and every unit has its turn, the stop record naming the
//                      budget; with LEAN_BREAK=unit-budget the run stops at its budget with units unread.
//   unit_budget_small  one unit the base holds: no budget field, the rows and the stop as with the rule removed.
// LEAN_UB_DUMP=<file>: the stop records and rows of each run, as JSON (for the compare with 0ddf4c395f).
//   node tests/unit-budget.mjs      exit 0 when every check holds
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const { unitBudgetOf = () => null } = await import('../pr.mjs'); // a lean without the rule: every arithmetic check reads null

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-unit-budget-'));
const checks = [], dump = {};
const check = (name, ok, detail) => { checks.push({ name, ok: !!ok }); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
async function run(pair, env = {}) {
  const pairChecks = await prPair(path.join(here, 'pairs', pair), { tmp, env: { ...env, LEAN_W1F_KEEP: '1' } });
  const work = path.join(tmp, `pr_${pair}${env.LEAN_BREAK ? '_break_' + env.LEAN_BREAK : ''}`);
  let report = null; try { report = JSON.parse(fs.readFileSync(path.join(work, 'report.json'), 'utf8')); } catch { report = null; }
  const stop = report?.stop ?? null, rows = (report?.rows ?? []).map((r) => ({ file: r.file, unit: r.unit, verdict: r.verdict, coverage: r.coverage, reason: r.reason ?? null }));
  dump[`${pair}${env.LEAN_BREAK ? ' break' : ''}`] = { stop, rows };
  return { pairChecks, stop, rows };
}
const j = (x) => JSON.stringify(x);
try {
  // the arithmetic, alone
  check('a run the base holds keeps it (no budget record)', unitBudgetOf({ base: 30, ceiling: 200, units: 1, cpu: false }) === null);
  check('three units at the wall floor: 60 s', unitBudgetOf({ base: 30, ceiling: 200, units: 3, cpu: false })?.budget === 60);
  check('the CPU floor is the wall floor x CPU_PER_WALL: 204 units over a ceiling of 4800 run at it and say so', j(unitBudgetOf({ base: 1200, ceiling: 4800, units: 204, cpu: true })?.record) === j({ base: 1200, ceiling: 4800, units: 204, floorSeconds: 60, need: 12240, ran: 4800, holds: 80, fits: false }));
  check('no ceiling handed: today\'s rule', unitBudgetOf({ base: 30, ceiling: null, units: 3, cpu: false }) === null);
  const now = await run('unit_budget_many'), old = await run('unit_budget_many', { LEAN_BREAK: 'unit-budget' });
  check('many, rule removed: the run stops at its budget with units unread', old.stop && /time-budget/.test(String(old.stop.reason)) && old.stop.reached < old.stop.total, j(old.stop));
  check('many, rule removed: a unit reads "stop at unit"', old.rows.some((r) => /^stop at unit \d+ of 4$/.test(String(r.reason))), j(old.rows.map((r) => r.reason)));
  check('many: every unit has its turn', now.stop && now.stop.reached === now.stop.total && now.stop.total === 4, j(now.stop));
  check('many: the stop record names the budget and the count that set it', now.stop?.budget && now.stop.budget.ran === 80 && now.stop.budget.units === 4 && now.stop.budget.base === 15 && now.stop.budget.ceiling === 200 && now.stop.budget.fits === true, j(now.stop?.budget));
  check('many: no row reads "stop at unit"', !now.rows.some((r) => /stop at unit/.test(String(r.reason))), j(now.rows.map((r) => r.reason)));
  const small = await run('unit_budget_small'), smallOld = await run('unit_budget_small', { LEAN_BREAK: 'unit-budget' });
  check('small: the pair reads', small.pairChecks.every((c) => c.ok), small.pairChecks.filter((c) => !c.ok).map((c) => c.detail).join('; '));
  check('small: no budget field', small.stop && !('budget' in small.stop), j(small.stop));
  // the stop's readings of the machine (seconds, load, cores, the share they gave) differ between any two runs: left out
  const calm = (s) => s && Object.fromEntries(Object.entries(s).filter(([k]) => !['cpuSeconds', 'wallSeconds', 'load', 'cores', 'fairUnitSeconds'].includes(k)));
  check('small: the stop (its readings of the machine left out) and the rows equal the run with the rule removed', j(calm(small.stop)) === j(calm(smallOld.stop)) && j(small.rows) === j(smallOld.rows), `${j(calm(small.stop))} | ${j(calm(smallOld.stop))}`);
} finally {
  if (process.env.LEAN_UB_DUMP) fs.writeFileSync(process.env.LEAN_UB_DUMP, JSON.stringify(dump, null, 1));
  fs.rmSync(tmp, { recursive: true, force: true });
}
const bad = checks.filter((c) => !c.ok);
console.log(`unit-budget: ${checks.length - bad.length} of ${checks.length} checks hold${bad.length ? ' — FAILED' : ''}`);
process.exit(bad.length ? 1 : 0);
