// A pull request's own test sets its world up through a package the checkout lacks before it calls the unit
// (design/pr-quiet-faults.md, lane p-pr-tests): under lean's runner model no seeded fault is drawn on the PR's tests' calls,
// so the set-up completes and the run reaches the unit. The pair is run by tests/run.mjs --pair; with the rule removed
// (--break) it goes red.
//
//   node tests/pr-quiet-faults.mjs     the pair, then the break (it must turn the pair red)
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const PAIR = 'new_unit_pr_tests_quiet_faults', BREAK = 'pr-quiet-faults';
const run = (off) => {
  const r = spawnSync(process.execPath, [path.join(here, 'run.mjs'), '--pair', PAIR], { env: { ...process.env, LEAN_BREAK: off }, encoding: 'utf8', maxBuffer: 1 << 26 });
  const total = String(r.stdout).split('\n').filter((l) => l.startsWith('| TOTAL')).pop() ?? '';
  return /ALL PASS/.test(total);
};
const green = run(''), broken = run(BREAK);
console.log(`pr-quiet-faults: ${PAIR} ${green ? 'green' : 'RED'}; --break ${BREAK}: ${broken ? 'green' : 'red'}${green && !broken ? '' : ' — FAILED'}`);
process.exit(green && !broken ? 0 : 1);
