// (lane m-speed, design/witness-control.md) a witness found through a drive is kept: the pair reach_instanceof's
// keyActions hands out a callback whose changed concise body (parseFloat for Number) runs only when lean drives it.
//   1. lane B is WITNESS;
//   2. the witness's reached record names the changed line the drive ran (reach-changed-arms: an outcome whose arm holds a
//      changed line counts as reached);
//   3. with reach-changed-arms off, the search witness, which names no changed line, is replayed through its recipe
//      (witness-replay-search), reads clean and is kept (a witness not replayed and naming no changed line is dropped).
// `node tests/witness-drive.mjs` passes; `--break` (reach-changed-arms off) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), pair = path.join(here, 'pairs', 'reach_instanceof');
const BREAK = process.argv.includes('--break');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'witness-drive-'));
const run = (name, off) => {
  const out = path.join(dir, `${name}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, ...off, ...(BREAK ? ['reach-changed-arms'] : [])].filter(Boolean).join(',') };
  spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--parent', path.join(pair, 'parent.ts'), '--candidate', path.join(pair, 'candidate.ts'), '--unit', 'keyActions', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--lane', 'b', '--out', out], { env, cwd: dir, encoding: 'utf8', timeout: 300000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
};
const a = run('on', []), B = a?.certificate?.lanes?.B ?? {}, w = a?.witness ?? {};
ok(B.verdict === 'WITNESS', `keyActions: lane B WITNESS (${B.verdict}: ${String(B.reason ?? '').slice(0, 100)})`);
const wr = (a?.certificate?.lanes?.B?.witnesses ?? [])[0]; const rec = JSON.stringify(a?.witness?.reached ?? wr?.reached ?? null);
ok(/candidate 13|parent 13/.test(rec), `its witness's reached record names the changed line 13 the drive ran (${rec})`);
const b = run('arms-off', ['reach-changed-arms']), Bb = b?.certificate?.lanes?.B ?? {};
ok(Bb.verdict === 'WITNESS' && b?.witness?.control === 'clean', `with reach-changed-arms off, the search witness that names no changed line is replayed (witness-replay-search), reads clean and is kept (${Bb.verdict}; control ${b?.witness?.control})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`witness-drive: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`witness-drive: ${checks} checks pass`);
