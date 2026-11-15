// lane q-bindings (design/unloaded-bodies.md, design/joined-places.md): an entry of a member's reach inside a function of
// a file the load never linked and the case's loader never evaluated names nothing the case met, so the member gets a test.
// --break: the pair under LEAN_BREAK=unloaded-bodies, then joined-places: each must turn red (the test refused as before).
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const BREAK = process.argv.includes('--break');
const PAIR = 'new_unit_test_unloaded_bodies';
const run = (off) => {
  const r = spawnSync(process.execPath, [path.join(here, 'run.mjs'), '--pair', PAIR], { env: { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, off].filter(Boolean).join(',') }, encoding: 'utf8', maxBuffer: 1 << 26 });
  const total = String(r.stdout).split('\n').filter((l) => l.startsWith('| TOTAL')).pop() ?? '';
  return /ALL PASS/.test(total);
};
const lines = []; let failed = false;
for (const off of BREAK ? ['unloaded-bodies', 'joined-places'] : [null]) {
  const green = run(off);
  if (green !== !off) failed = true;
  lines.push(`${off ? `--break ${off}` : 'on'}: ${green ? 'green' : 'red'}`);
}
console.log(`unloaded-bodies: ${lines.join('; ')}${failed ? ' — FAILED' : ''}`);
process.exit(failed ? 1 : 0);
