// A promise the world answers after running the unit's function (design/m-world-handed-settles.md, lane m-world-restate):
// the writer reads it as the world's promise and the test's stub settles it once the function's work did.
// The pair is run by tests/run.mjs --pair under its own environment; with each mechanism removed it goes red.
//
//   node tests/m-world-handed.mjs       the pair, then every break (each must turn the pair red)
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const PAIR = 'new_unit_test_handed_world';
const BREAKS = ['m-world-handed-settles'];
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
for (const m of BREAKS) {
  const r = run([m]);
  if (r.green) { failed = true; console.log(`FAIL --break ${m}: ${PAIR} stayed green`); }
  out.push(`--break ${m}: ${r.green ? 'green' : `red (${r.failed.join('; ')})`}`);
}
console.log(`m-world-handed: ${out.join('; ')}${failed ? ' — FAILED' : ''}`);
process.exit(failed ? 1 : 0);
