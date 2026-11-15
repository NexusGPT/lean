// A pull request's own test builds an instance of the unit's class, which extends a lacking package's class, and calls
// the unit (design/fake-subclass-instance.md, lane q-world-tests): `super()` of the fake class gives an object of the
// subclass, so the unit runs and its run reaches it. The pair is run by tests/run.mjs --pair; with the rule removed
// (--break) it goes red.
//
//   node tests/fake-subclass-instance.mjs     the pair, then the break (it must turn the pair red)
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const PAIR = 'new_unit_pr_tests_subclass_instance', BREAK = 'fake-subclass-instance';
const run = (off) => {
  const r = spawnSync(process.execPath, [path.join(here, 'run.mjs'), '--pair', PAIR], { env: { ...process.env, LEAN_BREAK: off }, encoding: 'utf8', maxBuffer: 1 << 26 });
  const total = String(r.stdout).split('\n').filter((l) => l.startsWith('| TOTAL')).pop() ?? '';
  return /ALL PASS/.test(total);
};
const green = run(''), broken = run(BREAK);
console.log(`fake-subclass-instance: ${PAIR} ${green ? 'green' : 'RED'}; --break ${BREAK}: ${broken ? 'green' : 'red'}${green && !broken ? '' : ' — FAILED'}`);
process.exit(green && !broken ? 0 : 1);
