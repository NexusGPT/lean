// (lane m-speed, design/witness-control.md) a search or world witness is replayed through what it was run with (its
// recipe from its draw, the world's answers as given), so the control reads it clean, self-differs or inconclusive as a
// drawn input's. reach_instanceof's keyActions holds one search witness: today's control replays it and finds it clean.
// `node tests/witness-replay-search.mjs` passes; `--break` (LEAN_BREAK=witness-replay-search: not replayable) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), pair = path.join(here, 'pairs', 'reach_instanceof');
const BREAK = process.argv.includes('--break');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'witness-replay-search-'));
const out = path.join(dir, 'v.json');
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'witness-replay-search' : null].filter(Boolean).join(',') };
spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--parent', path.join(pair, 'parent.ts'), '--candidate', path.join(pair, 'candidate.ts'), '--unit', 'keyActions', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--lane', 'b', '--out', out], { env, cwd: dir, encoding: 'utf8', timeout: 300000 });
let d = null; try { d = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { d = null; }
const B = d?.certificate?.lanes?.B ?? {}, wc = B.bound?.witnessControl ?? {};
ok(B.verdict === 'WITNESS', `keyActions: lane B WITNESS (${B.verdict})`);
ok(d?.witness?.control === 'clean' && wc.unchecked === 0, `its search witness is replayed and reads clean (control ${d?.witness?.control}; unchecked ${wc.unchecked})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`witness-replay-search: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`witness-replay-search: ${checks} checks pass`);
