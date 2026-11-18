// A module constant set at load from literals and the language's own values holds no value of the world
// (design/m-world-load-closed.md, lane m-world-restate). The pair is run by tests/run.mjs --pair; with the mechanism removed
// it goes red.
//
//   node tests/m-world-load-closed.mjs     the pair, then each break (each must turn the pair red)
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const PAIR = 'new_unit_test_load_closed';
const run = (off) => {
  const r = spawnSync(process.execPath, [path.join(here, 'run.mjs'), '--pair', PAIR], { env: { ...process.env, LEAN_BREAK: off.join(',') }, encoding: 'utf8', maxBuffer: 1 << 26 });
  const lines = String(r.stdout).split('\n');
  const total = lines.filter((l) => l.startsWith('| TOTAL')).pop() ?? '';
  return { green: /ALL PASS/.test(total), total, failed: lines.filter((l) => /\| FAIL \|/.test(l)).map((l) => l.split('|')[3]?.trim()) };
};
const out = []; let failed = false;
const g = run([]);
if (!g.green) { failed = true; console.log(`FAIL ${PAIR}: ${g.total} ${g.failed.join('; ')}`); }
out.push(`${PAIR} ${g.green ? 'green' : 'RED'}`);
for (const m of ['m-world-load-closed', 'm-world-load-closed-writes']) {
  const b = run([m]);
  if (b.green) { failed = true; console.log(`FAIL --break ${m}: ${PAIR} stayed green`); }
  out.push(`--break ${m}: ${b.green ? 'green' : `red (${b.failed.join('; ')})`}`);
}
console.log(`m-world-load-closed: ${out.join('; ')}${failed ? ' — FAILED' : ''}`);
process.exit(failed ? 1 : 0);
