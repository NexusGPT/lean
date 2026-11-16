#!/usr/bin/env node
// (lane m-speed, design/allocation-guard-once.md) the allocation bound's guard of the host's shared built-ins (Array.from,
// fill, repeat, padStart, padEnd: the sandbox global hands the unit the host's own Array and String) is installed once and
// holds no context: 50 contexts made in one process by run.mjs sandbox() are collected once dropped, and the bound still
// fires in the 2nd and in the 50th of them. `node tests/allocation-guard-once.mjs` passes; `--break`
// (LEAN_BREAK=allocation-guard-once: each context wraps the previous context's wrapper, as before) must fail.
import os from 'node:os'; import path from 'node:path'; import vm from 'node:vm'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
if (!process.argv.includes('--inner')) {
  const BREAK = process.argv.includes('--break');
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'allocation-guard-once' : null].filter(Boolean).join(',') };
  const r = spawnSync(process.execPath, ['--expose-gc', fileURLToPath(import.meta.url), '--inner'], { encoding: 'utf8', env, timeout: 300000 });
  process.stdout.write(r.stdout ?? ''); process.stderr.write(r.stderr ?? '');
  process.exit(r.status ?? 1);
}
const { sandbox } = await import('../exec/run.mjs');
const { Environment } = await import('../exec/fake.mjs');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
let freed = 0; const fr = new FinalizationRegistry(() => { freed++; });
const fired = new Map();
for (let i = 1; i <= 50; i++) {
  const env = Environment.writer(1, i);
  sandbox(env, os.tmpdir());
  if (i === 2 || i === 50) { try { vm.runInContext('Array.from({ length: 2e9 }).length', env.ctx); fired.set(i, 'no stop'); } catch (e) { fired.set(i, String(e?.message ?? e)); } }
  fr.register(env.ctx, i);
}
for (let k = 0; k < 6; k++) { globalThis.gc(); await new Promise((r) => setTimeout(r, 30)); }
ok(freed >= 45, `contexts made by sandbox() are collected once dropped: ${freed} of 50 finalized`);
for (const i of [2, 50]) ok(/^an allocation of 2000000000 by Array\.from, past the bound of \d+$/.test(fired.get(i) ?? ''), `the allocation bound fires in context ${i} of one process (${fired.get(i)})`);
if (failed) { console.log(`allocation-guard-once: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`allocation-guard-once: ${checks} checks pass`);
