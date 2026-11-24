// lean sets its own run budget from its units (lane m-hard-survivors-unit-budget, design/unit-budget.md). Two pairs read as
// pull requests (tests/pr-pair.mjs, their args: --time-budget 15 or 30, --time-budget-max 200,
// --unit-jobs 1), the report's stop
// record read:
//   unit_budget_many   four changed units (--time-budget 15): the base holds none of them at the floor (20 s of wall).
//                      With the rule the budget is 4 x 20 = 80 s and every unit has its turn, the stop record naming the
//                      budget; with LEAN_BREAK=unit-budget the run stops at its budget with units unread.
//   unit_budget_small  one unit the base holds: no budget field, the rows and the stop as with the rule removed.
//   typed_share_many   a types file whose typed reading the base's share does not hold: with the rule it is read.
//   unit_budget_callers two changed units and forty unchanged callers: never stopped by the supervisor, every unit counted.
//   unit_budget_callers_fit two changed units and six callers: the need counts all eight, every unit begun (m-hard-ask).
// Every run is on the counted clock (ci/group-clock.mjs LEAN_TEST_CLOCK=before:2,turn:10): 2 s before the first unit and
// 10 s a turn, never the machine's seconds, so each red and green below is a count of turns. unit_budget_many: base 15
// stops before the third turn (2, 12, 22), the rule's 80 gives four (2, 12, 22, 32); typed_share_many: base 1 is spent
// before the first unit (2) and its typed share (0.25) before the typed reading, the rule's 60 and its share 15 are not;
// unit_budget_callers: the budget 40 stops the run after four turns, by its own budget, far before the supervisor's
// deadline (the ceiling, a real timer: a guard, not read). Each run's stop must say clock 'turns' (a lean without the
// seam reads the machine: that check is red, never a pass by the machine's speed). The injected hang's stop is the
// supervisor's: no clock check there.
// --breaks: with LEAN_BREAK=unit-budget, the pairs the rule decides turn red (exit 0 when they do): the suite's break row.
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
  const pairChecks = await prPair(path.join(here, 'pairs', pair), { tmp, env: { ...COUNTED, ...env, LEAN_W1F_KEEP: '1' } });
  const work = path.join(tmp, `pr_${pair}${env.LEAN_BREAK ? '_break_' + env.LEAN_BREAK : ''}`);
  let report = null; try { report = JSON.parse(fs.readFileSync(path.join(work, 'report.json'), 'utf8')); } catch { report = null; }
  const stop = report?.stop ?? null, rows = (report?.rows ?? []).map((r) => ({ file: r.file, unit: r.unit, verdict: r.verdict, coverage: r.coverage, reason: r.reason ?? null }));
  dump[`${pair}${env.LEAN_BREAK ? ' break' : ''}`] = { stop, rows };
  return { pairChecks, stop, rows };
}
const j = (x) => JSON.stringify(x);
const COUNTED = { LEAN_TEST_CLOCK: 'before:2,turn:10' };
const counted = (r) => r.stop?.clock === 'turns';
if (process.argv.includes('--breaks')) {
  // the suite's break row: with LEAN_BREAK=unit-budget the pairs the rule decides are red (a run that stops with units
  // unread; a types file its share does not read)
  const many = await run('unit_budget_many', { LEAN_BREAK: 'unit-budget' }), typedB = await run('typed_share_many', { LEAN_BREAK: 'unit-budget' });
  // (m-hard-ask, the unit count) LEAN_BREAK=unit-budget-callers: the need counts the deciding units alone, callers never begun
  // (the lead's word of 24 Nov) with the unit share on, each of the 8 units gets a first pass inside the 40 s the broken count
  // asks for, so the callers are begun all the same: the row reads what the count decides when the share is off (both switches)
  const fitB = await run('unit_budget_callers_fit', { LEAN_BREAK: 'unit-budget-callers,unit-share' });
  const red = [counted(many) && many.stop.reached < many.stop.total, counted(typedB) && !typedB.rows.filter((r) => r.file === 'types.ts').some((r) => r.verdict === 'PASS-typed'), counted(fitB) && fitB.stop.reached < fitB.stop.total];
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`unit-budget --breaks: unit-budget and unit-budget-callers turn ${red.filter(Boolean).length} of 3 pairs red`);
  process.exit(red.every(Boolean) ? 0 : 1);
}
try {
  // the arithmetic, alone
  check('a run the base holds keeps it (no budget record)', unitBudgetOf({ base: 30, ceiling: 200, units: 1, cpu: false }) === null);
  check('three units at the wall floor: 60 s', unitBudgetOf({ base: 30, ceiling: 200, units: 3, cpu: false })?.budget === 60);
  check('the CPU floor is the wall floor x CPU_PER_WALL: 204 units over a ceiling of 4800 run at it and say so', j(unitBudgetOf({ base: 1200, ceiling: 4800, units: 204, cpu: true })?.record) === j({ base: 1200, ceiling: 4800, units: 204, floorSeconds: 60, need: 12240, ran: 4800, holds: 80, fits: false }));
  check('no ceiling handed: today\'s rule', unitBudgetOf({ base: 30, ceiling: null, units: 3, cpu: false }) === null);
  const now = await run('unit_budget_many'), old = await run('unit_budget_many', { LEAN_BREAK: 'unit-budget' });
  check('every run of many is on the counted clock', counted(now) && counted(old), j([now.stop?.clock, old.stop?.clock]));
  check('many, rule removed: the run stops at its budget with units unread', old.stop && /time-budget/.test(String(old.stop.reason)) && old.stop.reached < old.stop.total, j(old.stop));
  check('many, rule removed: a unit reads "stop at unit"', old.rows.some((r) => /^stop at unit \d+ of 4$/.test(String(r.reason))), j(old.rows.map((r) => r.reason)));
  check('many: every unit has its turn', now.stop && now.stop.reached === now.stop.total && now.stop.total === 4, j(now.stop));
  check('many: the stop record names the budget and the count that set it', now.stop?.budget && now.stop.budget.ran === 80 && now.stop.budget.units === 4 && now.stop.budget.base === 15 && now.stop.budget.ceiling === 200 && now.stop.budget.fits === true, j(now.stop?.budget));
  check('many: no row reads "stop at unit"', !now.rows.some((r) => /stop at unit/.test(String(r.reason))), j(now.rows.map((r) => r.reason)));
  const small = await run('unit_budget_small'), smallOld = await run('unit_budget_small', { LEAN_BREAK: 'unit-budget' });
  check('small: on the counted clock', counted(small) && counted(smallOld), j([small.stop?.clock, smallOld.stop?.clock]));
  check('small: the pair reads', small.pairChecks.every((c) => c.ok), small.pairChecks.filter((c) => !c.ok).map((c) => c.detail).join('; '));
  check('small: no budget field', small.stop && !('budget' in small.stop), j(small.stop));
  // the stop's readings of the machine (seconds, load, cores, the share they gave) differ between any two runs: left out
  const calm = (s) => s && Object.fromEntries(Object.entries(s).filter(([k]) => !['cpuSeconds', 'wallSeconds', 'load', 'cores', 'fairUnitSeconds'].includes(k)));
  check('small: the stop (its readings of the machine left out) and the rows equal the run with the rule removed', j(calm(small.stop)) === j(calm(smallOld.stop)) && j(small.rows) === j(smallOld.rows), `${j(calm(small.stop))} | ${j(calm(smallOld.stop))}`);
  // (the typed reading's share) the typed reading runs before the units are listed: its share follows the budget the
  // unit rule gives over the supervisor's tasks. typed_share_many: under the base share (1 s) the types file is not read;
  // with the rule it is; with LEAN_BREAK=unit-budget it is not, as before
  const SPENT = /the typed reading stopped at its share of the run's time budget/;
  const typedNow = await run('typed_share_many'), typedOld = await run('typed_share_many', { LEAN_BREAK: 'unit-budget' });
  const tNow = typedNow.rows.filter((r) => r.file === 'types.ts'), tOld = typedOld.rows.filter((r) => r.file === 'types.ts');
  // with the switch the budget is never raised: the types unit is not read (its typed share spent) or not begun (the base spent)
  check('typed share: on the counted clock', counted(typedNow) && counted(typedOld), j([typedNow.stop?.clock, typedOld.stop?.clock]));
  check('typed share, rule removed: the types file is not decided', tOld.length && !tOld.some((r) => r.verdict === 'PASS-typed'), j(tOld.map((r) => r.reason)));
  check('typed share: with the rule the types file is read (PASS-typed)', tNow.length && tNow.some((r) => r.verdict === 'PASS-typed') && !tNow.some((r) => SPENT.test(String(r.reason))), j(tNow.map((r) => [r.unit, r.verdict, String(r.reason).slice(0, 80)])));
  // (one count, the deadline at the ceiling) unit_budget_callers: two changed units and forty unchanged callers that get rows.
  // The supervisor counts its tasks (the two), the worker lists forty-two: the run must end by its own budget or finish,
  // never at the supervisor's deadline, its stop counting every unit and naming the budget set from the deciding units
  const callers = await run('unit_budget_callers');
  check('callers: on the counted clock', counted(callers), j(callers.stop?.clock));
  check('callers: the run is not stopped by the supervisor (no worker-timeout)', callers.stop && !/^worker-timeout/.test(String(callers.stop.reason)), j(callers.stop));
  check('callers: the stop counts every unit the worker listed (42)', callers.stop?.total === 42 && typeof callers.stop?.reached === 'number', j([callers.stop?.reached, callers.stop?.total]));
  check('callers: the budget is set from the deciding units (2), then raised when the callers are listed', callers.stop?.budget?.units === 2, j(callers.stop?.budget));
  // (m-hard-ask, the unit count) unit_budget_callers_fit: two changed units and six callers the run begins after them. The
  // need counts every unit the run will begin: (2 + 6) x 20 = 160 under the ceiling of 400, so the run begins all eight.
  // On 01c6ff80a4 (the deciding units alone: 40) the run stopped after four turns. LEAN_BREAK=unit-budget-callers: as then
  const fit = await run('unit_budget_callers_fit');
  check('callers fit: on the counted clock', counted(fit), j(fit.stop?.clock));
  check('callers fit: every unit the run lists is begun (8 of 8)', fit.stop?.total === 8 && fit.stop?.reached === 8, j(fit.stop));
  check('callers fit: the budget names the 2 deciding units, the 6 callers and their need', fit.stop?.budget?.units === 2 && fit.stop?.budget?.callers === 6 && fit.stop?.budget?.need === 160 && fit.stop?.budget?.ran === 160 && fit.stop?.budget?.fits === true, j(fit.stop?.budget));
  // a worker its supervisor stops (the injected hang at the first unit) leaves reached, total and the budget in the stop
  const hung = await run('unit_budget_many', { LEAN_LEDGER_TEST_FAULT: 'hang-at:a:60000' });
  check('a stopped worker: the stop keeps reached, total and the budget', /^worker-timeout|timeout/.test(String(hung.stop?.reason)) && hung.stop?.total === 4 && hung.stop?.reached === 1 && hung.stop?.budget?.units === 4, j(hung.stop));
} finally {
  if (process.env.LEAN_UB_DUMP) fs.writeFileSync(process.env.LEAN_UB_DUMP, JSON.stringify(dump, null, 1));
  fs.rmSync(tmp, { recursive: true, force: true });
}
const bad = checks.filter((c) => !c.ok);
console.log(`unit-budget: ${checks.length - bad.length} of ${checks.length} checks hold${bad.length ? ' — FAILED' : ''}`);
process.exit(bad.length ? 1 : 0);
