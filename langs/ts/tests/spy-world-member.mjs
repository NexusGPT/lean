// A pull request's own test spies on a member of a lacking package's instance (lean's handle) and hands it to the unit
// (design/spy-world-member.md, lane q-world-tests): the spy is defined on the handle, so the test goes on to the unit and
// its run reaches it. The pair is run by tests/run.mjs --pair; with the rule removed (--break) it goes red.
//
//   node tests/spy-world-member.mjs     the pair, then the break (it must turn the pair red)
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const PAIR = 'new_unit_pr_tests_spy_world_member', BREAK = 'spy-world-member';
const run = (off) => {
  const r = spawnSync(process.execPath, [path.join(here, 'run.mjs'), '--pair', PAIR], { env: { ...process.env, LEAN_BREAK: off }, encoding: 'utf8', maxBuffer: 1 << 26 });
  const total = String(r.stdout).split('\n').filter((l) => l.startsWith('| TOTAL')).pop() ?? '';
  return /ALL PASS/.test(total);
};
const green = run(''), broken = run(BREAK);
console.log(`spy-world-member: ${PAIR} ${green ? 'green' : 'RED'}; --break ${BREAK}: ${broken ? 'green' : 'red'}${green && !broken ? '' : ' — FAILED'}`);
process.exit(green && !broken ? 0 : 1);
