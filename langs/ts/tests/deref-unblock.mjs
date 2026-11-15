// p-reach-guards (design/deref-unblock.md): a run that stopped at `Cannot read properties of null` stopped at an answer
// of that kind, read early (`const root = pendingRoot` before four more state cells are read): the search makes that
// answer a handle, past the run's last answers, and the change after the dereference shows.
// --break: LEAN_BREAK=deref-unblock: the unblock moves take the run's last answers alone, the return is never reached.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`deref-unblock: FAIL ${m}`); process.exit(1); } checks++; };
const unit = (n) => `const SPAWNED = 4;
const AFTER = 3;
let pendingStatus = 0;
let pendingRoot = null;
let pendingLanes = 0;
let pendingErrors = null;
let pendingFlag = false;
let pendingCount = 0;
export function setPending(r) { pendingStatus = SPAWNED; pendingRoot = r; pendingLanes = 1; pendingErrors = []; pendingFlag = true; pendingCount = 1; }
export function flush() {
  if (pendingStatus !== SPAWNED && pendingStatus !== AFTER) return null;
  pendingStatus = 0;
  const root = pendingRoot;
  const lanes = pendingLanes;
  const errors = pendingErrors;
  const flag = pendingFlag;
  const count = pendingCount;
  const size = root.size;
  return [size, lanes, errors, flag, count, ${n}];
}
`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deref-unblock-'));
fs.writeFileSync(path.join(dir, 'parent.js'), unit(1));
fs.writeFileSync(path.join(dir, 'candidate.js'), unit(2));
const run = (extra) => {
  const out = path.join(dir, `verdict-${extra ? 'off' : 'on'}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.js'), '--candidate', path.join(dir, 'candidate.js'), '--unit', 'flush', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
};
const on = run(BREAK ? 'deref-unblock' : null);
ok(on && on.verdict === 'WITNESS', `the dereferenced null cell becomes a handle, the pair is told apart (verdict ${on?.verdict}: ${String(on?.reason ?? '').slice(0, 160)})`);
const off = run('deref-unblock');
ok(off && off.verdict !== 'WITNESS', `with the mechanism off the return is not reached (verdict ${off?.verdict})`);
fs.rmSync(dir, { recursive: true, force: true });
console.log(`deref-unblock: ${checks} checks pass`);
