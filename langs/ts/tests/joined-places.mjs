// lane q-bindings (design/joined-places.md): rule 7 on a member whose class has a constructor: the joined reach keeps the
// places of its entries, so an entry inside a function no run entered closes nothing and the member gets a test.
// --break: the pair under LEAN_BREAK=joined-places must turn red (refused as before).
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const BREAK = process.argv.includes('--break');
const PAIR = 'new_unit_test_joined_places';
const r = spawnSync(process.execPath, [path.join(here, 'run.mjs'), '--pair', PAIR], { env: { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'joined-places' : null].filter(Boolean).join(',') }, encoding: 'utf8', maxBuffer: 1 << 26 });
const green = /ALL PASS/.test(String(r.stdout).split('\n').filter((l) => l.startsWith('| TOTAL')).pop() ?? '');
console.log(`joined-places: ${BREAK ? '--break joined-places' : 'on'}: ${green ? 'green' : 'red'}`);
process.exit(green === !BREAK ? 0 : 1);
