// The second pass for units ended at their bound (lane m-hard-survivors-unit-budget, design/draws-pass.md). Pairs read as
// pull requests (tests/pr-pair.mjs), their args in expect.json (--unit-jobs 1, a wall budget). The cut is injected
// (LEAN_LEDGER_TEST_FAULT=cut-at:<unit>:<k>: the unit's first k turns end as lane B ends a unit at its bound), so every
// red and green below is a count, never a time:
//   draws_pass_heavy, cut-at:a:1  rule removed: `a` stays cut, no pass is named. With it: the pass runs `a` again on a
//                                 larger share and it is decided; its row names both passes; the stop counts 1 run, 1 decided.
//   draws_pass_heavy, cut-at:a:2  with it: `a` is cut again; its row says so; the stop counts 1 run, 1 cut again.
//   draws_pass_broke, cut-at:a:1  --time-budget 1: the run stops at its budget with units left: no second pass, said so.
//   unit_budget_small             no unit is cut: the stop and the rows are those of the run with the rule removed.
// Every run is on the counted clock (ci/group-clock.mjs LEAN_TEST_CLOCK=before:2,turn:10: 2 s before the first unit, 10 s
// a turn), never the machine's seconds: draws_pass_heavy's 200 leaves 158 after its four turns (the second share, at
// most the bound of 120, is over the first bound of 49.5); draws_pass_broke's 1 is spent before the first unit (2). Each
// run's stop must say clock 'turns'.
//   node tests/draws-pass.mjs      exit 0 when every check holds
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-draws-pass-'));
const checks = [], dump = {};
const check = (name, ok, detail) => { checks.push({ name, ok: !!ok }); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
let seq = 0;
async function run(pair, env = {}) {
  const own = path.join(tmp, `run-${++seq}`); fs.mkdirSync(own, { recursive: true });
  await prPair(path.join(here, 'pairs', pair), { tmp: own, env: { ...COUNTED, ...env, LEAN_W1F_KEEP: '1' } });
  const work = path.join(own, `pr_${pair}${env.LEAN_BREAK ? '_break_' + env.LEAN_BREAK : ''}`);
  let report = null; try { report = JSON.parse(fs.readFileSync(path.join(work, 'report.json'), 'utf8')); } catch { report = null; }
  const rows = (report?.rows ?? []).map((r) => ({ file: r.file, unit: r.unit, verdict: r.verdict, coverage: r.coverage, reason: r.reason ?? null, drawsPass: r.drawsPass ?? null }));
  dump[`${pair} ${JSON.stringify(env)}`] = { stop: report?.stop ?? null, rows };
  return { stop: report?.stop ?? null, rows };
}
const j = (x) => JSON.stringify(x);
const COUNTED = { LEAN_TEST_CLOCK: 'before:2,turn:10' };
const cut = (r) => /^spin-bound:[\s\S]*killed at/.test(String(r?.reason ?? ''));
const calm = (s) => s && Object.fromEntries(Object.entries(s).filter(([k]) => !['cpuSeconds', 'wallSeconds', 'load', 'cores', 'fairUnitSeconds'].includes(k)));
try {
  const once = { LEAN_LEDGER_TEST_FAULT: 'cut-at:a:1' }, twice = { LEAN_LEDGER_TEST_FAULT: 'cut-at:a:2' };
  const old = await run('draws_pass_heavy', { ...once, LEAN_BREAK: 'draws-pass' }), now = await run('draws_pass_heavy', once);
  const a0 = old.rows.find((r) => r.unit === 'a'), a1 = now.rows.find((r) => r.unit === 'a');
  check('a, rule removed: its row is the cut', cut(a0), a0?.reason?.slice(0, 160));
  check('a, rule removed: no second pass is named', !old.stop?.drawsPass && !a0?.drawsPass, j(old.stop?.drawsPass));
  check('a: the second pass decided it', a1 && !cut(a1) && ['PASS-bounded', 'PASS-proved', 'WITNESS'].includes(a1.verdict), `${a1?.verdict}: ${String(a1?.reason).slice(0, 160)}`);
  check('a: its row names both passes', a1?.drawsPass && a1.drawsPass.secondSeconds > a1.drawsPass.firstBoundSeconds && a1.drawsPass.cutAgain === false, j(a1?.drawsPass));
  check('a: the stop counts the pass (1 cut, 1 run again, 1 decided)', now.stop?.drawsPass?.cut === 1 && now.stop.drawsPass.ran === 1 && now.stop.drawsPass.decided === 1, j(now.stop?.drawsPass));
  check('the other rows are as with the rule removed', j(now.rows.filter((r) => r.unit !== 'a')) === j(old.rows.filter((r) => r.unit !== 'a')));
  const again = await run('draws_pass_heavy', twice), a2 = again.rows.find((r) => r.unit === 'a');
  check('cut again: a keeps the cut and its row says both passes', cut(a2) && a2?.drawsPass?.cutAgain === true, j(a2?.drawsPass));
  check('cut again: the stop counts 1 run again, 1 cut again', again.stop?.drawsPass?.ran === 1 && again.stop.drawsPass.cutAgain === 1 && again.stop.drawsPass.decided === 0, j(again.stop?.drawsPass));
  // (the lead, design/draws-pass.md "A search still climbing") the injected climb: `a` ends its first turn(s) as a unit whose
  // search stopped on its time bound while it was still reaching targets
  const climb1 = { LEAN_LEDGER_TEST_FAULT: 'climb-at:a:1' }, climb2 = { LEAN_LEDGER_TEST_FAULT: 'climb-at:a:2' }, climbing = (r) => r?.verdict === 'ASK' && /the injected climb|never reached/.test(String(r?.reason ?? '')); // the report makes the injected row ASK by the reach rule, as it does a real one
  const cOld = await run('draws_pass_heavy', { ...climb1, LEAN_BREAK: 'climb-pass' }), cNow = await run('draws_pass_heavy', climb1);
  const c0 = cOld.rows.find((r) => r.unit === 'a'), c1 = cNow.rows.find((r) => r.unit === 'a');
  check('climb, rule removed: a keeps the row of a search stopped on its time, and no pass is named', climbing(c0) && !cOld.stop?.drawsPass && !c0?.drawsPass, `${c0?.verdict}: ${String(c0?.reason).slice(0, 120)} | ${j(cOld.stop?.drawsPass)}`);
  check('climb: the second pass ran a again and it is decided', c1 && !climbing(c1) && ['PASS-bounded', 'PASS-proved', 'WITNESS'].includes(c1.verdict), `${c1?.verdict}: ${String(c1?.reason).slice(0, 160)}`);
  check('climb: its row names both passes, the second bound over the first and over the run\'s own bound of 120', c1?.drawsPass?.climbing === true && c1.drawsPass.cutAgain === false && c1.drawsPass.secondSeconds > c1.drawsPass.firstBoundSeconds && c1.drawsPass.secondSeconds > 120 && c1.drawsPass.secondSeconds <= 240, j(c1?.drawsPass));
  check('climb: the stop counts the pass (1 climbing, 1 run again, 1 decided)', cNow.stop?.drawsPass?.climbing === 1 && cNow.stop.drawsPass.ran === 1 && cNow.stop.drawsPass.decided === 1, j(cNow.stop?.drawsPass));
  check('climb: the other rows are as with the rule removed', j(cNow.rows.filter((r) => r.unit !== 'a')) === j(cOld.rows.filter((r) => r.unit !== 'a')));
  const cAgain = await run('draws_pass_heavy', climb2), c2 = cAgain.rows.find((r) => r.unit === 'a');
  check('climb again: a keeps its row and says both passes; the stop counts 1 run again, 1 again', climbing(c2) && c2?.drawsPass?.cutAgain === true && c2.drawsPass.climbing === true && cAgain.stop?.drawsPass?.ran === 1 && cAgain.stop.drawsPass.cutAgain === 1 && cAgain.stop.drawsPass.decided === 0, `${j(c2?.drawsPass)} | ${j(cAgain.stop?.drawsPass)}`);
  const broke = await run('draws_pass_broke', once);
  check('no budget left: no second pass, and the stop says so', broke.stop?.drawsPass && broke.stop.drawsPass.ran === 0 && /no budget left/.test(String(broke.stop.drawsPass.skipped)), j(broke.stop?.drawsPass) + ' | ' + j(calm(broke.stop)));
  const small = await run('unit_budget_small'), smallOld = await run('unit_budget_small', { LEAN_BREAK: 'draws-pass' });
  check('every run is on the counted clock', [old, now, again, cOld, cNow, cAgain, broke, small, smallOld].every((r) => r.stop?.clock === 'turns'), j([old, now, again, cOld, cNow, cAgain, broke, small, smallOld].map((r) => r.stop?.clock)));
  check('no cut unit: the stop and the rows equal the run with the rule removed', j(calm(small.stop)) === j(calm(smallOld.stop)) && j(small.rows) === j(smallOld.rows) && !('drawsPass' in (small.stop ?? {})), `${j(calm(small.stop))} | ${j(calm(smallOld.stop))}`);
} finally {
  if (process.env.LEAN_DP_DUMP) fs.writeFileSync(process.env.LEAN_DP_DUMP, JSON.stringify(dump, null, 1));
  fs.rmSync(tmp, { recursive: true, force: true });
}
const bad = checks.filter((c) => !c.ok);
console.log(`draws-pass: ${checks.length - bad.length} of ${checks.length} checks hold${bad.length ? ' — FAILED' : ''}`);
process.exit(bad.length ? 1 : 0);
