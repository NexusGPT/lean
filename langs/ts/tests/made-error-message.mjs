// A pull request's own test asserts the message of a lacking package's error the unit throws, then calls the next unit
// (design/made-error-message.md, lane q-world-tests): the throw matcher reads lean's instance by the text its `new` was
// handed, so the test goes on and its run reaches the next unit. The pair is run by tests/run.mjs --pair; with the rule
// removed (--break) it goes red.
//
//   node tests/made-error-message.mjs     the pair, then the break (it must turn the pair red)
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const PAIR = 'new_unit_pr_tests_made_error_message', BREAK = 'made-error-message';
const run = (off) => {
  const r = spawnSync(process.execPath, [path.join(here, 'run.mjs'), '--pair', PAIR], { env: { ...process.env, LEAN_BREAK: off }, encoding: 'utf8', maxBuffer: 1 << 26 });
  const total = String(r.stdout).split('\n').filter((l) => l.startsWith('| TOTAL')).pop() ?? '';
  return /ALL PASS/.test(total);
};
const green = run(''), broken = run(BREAK);
console.log(`made-error-message: ${PAIR} ${green ? 'green' : 'RED'}; --break ${BREAK}: ${broken ? 'green' : 'red'}${green && !broken ? '' : ' — FAILED'}`);
process.exit(green && !broken ? 0 : 1);
