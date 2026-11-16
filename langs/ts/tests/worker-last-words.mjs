// (lane m-tail-proof, design/worker-last-words.md) A lane B worker that dies before its verdict (here a rejection nothing
// handles, made before the worker has run any unit by LEAN_WORKER_CRASH_TEST=rejection-before-run; lane r3-late: a rejection
// after a unit's run is that unit's late error, no death) leaves a row that names the exit code, the phase and
// the escaped error's own words. --break: LEAN_BREAK=worker-last-words, the row names the code and the phase only.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`worker-last-words: FAIL ${m}`); process.exit(1); } checks++; };
const unit = (k) => `export function scale(x: number): number {\n  return x * ${k};\n}\n`;
const dir = fs.mkdtempSync(path.join(here, '..', '.worker-last-words-')); // beside the suite, as ci/worktree.test.mjs makes its repository
let on, off;
try {
  fs.writeFileSync(path.join(dir, 'parent.ts'), unit(2));
  fs.writeFileSync(path.join(dir, 'candidate.ts'), unit(3));
  const run = (extra) => {
    const out = path.join(dir, `verdict-${extra ? 'off' : 'on'}.json`);
    const env = { ...process.env, LEAN_WORKER_CRASH_TEST: 'rejection-before-run', LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
    const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'scale', '--n', '5', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
    try { return JSON.parse(fs.readFileSync(out, 'utf8')).certificate.lanes.B; } catch { return { verdict: null, reason: `no verdict: exit ${r.status} ${String(r.stderr).slice(-300)}` }; }
  };
  on = run(BREAK ? 'worker-last-words' : null);
  off = run('worker-last-words');
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
ok(/^harness: the lane B worker exited \(code 1\) before a verdict; pending: /.test(on.reason ?? '') && /its last words: lean: unhandled rejection outside a unit run: Error: the worker crash test: a rejection after the run/.test(on.reason ?? ''), `the row names the code, the phase and the escaped error's words (lane B ${on.verdict}: ${String(on.reason ?? '').slice(0, 300)})`);
ok(/^harness: the lane B worker exited \(code 1\)/.test(off.reason ?? '') && !/its last words/.test(off.reason ?? ''), `with the switch off the row names the code and the phase only (lane B ${off.verdict}: ${String(off.reason ?? '').slice(0, 300)})`);
console.log(`worker-last-words: ${checks} checks pass`);
