#!/usr/bin/env node
// Lane m-hard-ask-declared-wait (design/built-handover.md): a wait lean declares is no stall. The worker's wait for the
// built output may last BUILT_WAIT_SECONDS from lean's start (exec/built-handover.mjs) while the supervisor ends a group
// whose CPU did not advance by STALL_CPU_S in STALL_S of wall (ci/supervise.mjs, ci/group-clock.mjs): a worker that waits
// for a late build was ended as stalled and its second attempts never ran. Under LEAN_BUDGET_CLOCK=cpu, each supervised
// child in its own session, the stall window scaled down to 2 s (budget.stallSeconds):
//   - a child that declares the wait (progress.json: phase 'waiting for the built output', until 6 s on) and idles 5 s
//     ends on its own, not stalled;
//   - controls: a child that idles 5 s with no declaration is stalled; one whose declared bound is already past is stalled;
//   - the held row of a unit whose second attempt never ran names why: waited for the built output (the worker ended while
//     its progress declared the wait), with the guard's words.
//   node tests/declared-wait.mjs           green
//   node tests/declared-wait.mjs --break   declared-wait and held-why off: red
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'declared-wait-'));
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'declared-wait', 'held-why'].filter(Boolean).join(','); // this process too: the held row is reconciled here
const env = { ...process.env, LEAN_BUDGET_CLOCK: 'cpu' };
const session = (cmd, args) => new Promise((resolve) => { const c = spawn(cmd, args, { env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] }); let out = '', err = ''; c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { err += d; }); c.on('close', (status) => resolve({ status, out, err })); });
async function supervised(code) {
  const helper = `import { createRun, supervise } from ${JSON.stringify(pathToFileURL(path.join(root, 'ci/supervise.mjs')).href)};
import { groupOf } from ${JSON.stringify(pathToFileURL(path.join(root, 'ci/group-clock.mjs')).href)};
import fs from 'node:fs';
const dir = createRun(${JSON.stringify(tmp)}, { id: 'declared-wait' }, []);
const t0 = Date.now();
await supervise(dir, { command: process.execPath, args: ['-e', ${JSON.stringify(code)}], timeoutMs: 100000, budget: { group: groupOf(), stallSeconds: 2 } });
process.stdout.write(JSON.stringify({ exit: JSON.parse(fs.readFileSync(dir + '/worker-exit.json', 'utf8')), wall: (Date.now() - t0) / 1000 }));`;
  const r = await session(process.execPath, ['--input-type=module', '-e', helper]);
  try { return JSON.parse(r.out); } catch { return { exit: null, wall: null, err: r.err.slice(-300) }; }
}
const declare = (untilMs) => `require('fs').writeFileSync('progress.json', JSON.stringify({ phase: 'waiting for the built output', until: Date.now() + ${untilMs} }));`;
{
  const r = await supervised(`${declare(6000)} setTimeout(() => {}, 5000);`);
  ok(r.exit && r.exit.state !== 'timeout' && r.exit.exit === 0, `a declared wait of 5 s idle under a 2 s stall window ends on its own (got ${JSON.stringify(r.exit)}, ${r.wall} s)`);
}
{
  const r = await supervised(`setTimeout(() => {}, 5000);`);
  ok(r.exit?.state === 'timeout' && /^worker-stalled/.test(r.exit.reason ?? ''), `control: 5 s idle with no declaration is stalled (got ${JSON.stringify(r.exit)})`);
}
{
  const r = await supervised(`${declare(-1000)} setTimeout(() => {}, 5000);`);
  ok(r.exit?.state === 'timeout' && /^worker-stalled/.test(r.exit.reason ?? ''), `control: a declared wait past its own bound is stalled (got ${JSON.stringify(r.exit)})`);
}
{ // the held row names why
  const { createRun, registerTask, holdArtifact, reconcileTasks } = await import(pathToFileURL(path.join(root, 'ci/supervise.mjs')).href);
  const dir = createRun(tmp, { id: 'held' }, []);
  registerTask(dir, { id: 't1', file: 'a.ts', unit: 'f', lines: [1, 2], lanes: ['B'] });
  holdArtifact(dir, 't1', { file: 'a.ts', unit: 'f', lines: [1, 2], verdict: 'NEW', coverage: 'checked', realAttempt: { reasons: ['load asked a package'], stop: 'the worker ended before the second attempt did' } });
  fs.writeFileSync(path.join(dir, 'progress.json'), JSON.stringify({ phase: 'waiting for the built output', until: Date.now() + 60000 }));
  const t = reconcileTasks(dir, { state: 'timeout', reason: 'worker-stalled (cpu 0 s in 601 s of wall, under 1 s)' });
  const row = (t.rows ?? []).find((x) => x.unit === 'f');
  ok(row?.realAttempt?.why === 'waited for the built output' && /waited for the built output: the worker was ended while it waited \(worker-stalled/.test(row?.realAttempt?.stop ?? ''), `the held row names why (got ${JSON.stringify(row?.realAttempt)})`);
}
fs.rmSync(tmp, { recursive: true, force: true });
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`declared-wait: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break declared-wait,held-why: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
