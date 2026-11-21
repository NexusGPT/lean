#!/usr/bin/env node
// (the lead, 21 Nov) the order of a declared wait and the stall guard's judgement, fixed by the test, never by chance.
// ci/supervise.mjs judges a stall when the group's CPU did not advance by STALL_CPU_S over the stall window. A wait the
// worker declares (progress.json: phase 'waiting for the built output', until) stopped the window only at a poll where
// the whole window had already passed; a wait that ended between two such polls left the window's anchor where the wait
// put it, so the next poll judged the wait's own seconds plus the work just begun, and ended the worker that had waited
// as declared (tests/declared-wait-pr.mjs failed so on 2 runs in 5; at the real window of 600 s the same order ends a
// worker whose wait ends inside the last seconds of a window). Under LEAN_BUDGET_CLOCK=cpu, each supervised child in its
// own session, a stall window of 6 s and the supervisor's poll of 1 s. The order is fixed by the child, not by chance:
//   - ends late: the child declares the wait, spends 1.05 s of CPU at 0.5 s (the guard's anchor moves to the poll after
//     it, at 1.6 to 2.6 s), idles declared, ends the declaration at 7 s (an atomic write) and works at a quarter of a
//     processor for 5 s, then exits. Before, the guard judged at the first poll 6 s past its anchor (7.6 to 9.6 s), when
//     the work had spent under 1 s: stalled. Now the anchor moves at every poll while the wait is declared, so the work
//     has a whole window from the declaration's end: not stalled;
//   - starts late: the child idles 5.7 s undeclared, declares, idles to 7 s, works and exits: not stalled;
//   - control: the child idles 7 s with no declaration: stalled.
//   node tests/declared-wait-order.mjs           green
//   node tests/declared-wait-order.mjs --break   declared-wait off: red
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'declared-wait-order-'));
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const env = { ...process.env, LEAN_BUDGET_CLOCK: 'cpu', ...(BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'declared-wait'].filter(Boolean).join(',') } : {}) };
const session = (cmd, args) => new Promise((resolve) => { const c = spawn(cmd, args, { env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] }); let out = '', err = ''; c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { err += d; }); c.on('close', () => resolve({ out, err })); });
async function supervised(code) {
  const helper = `import { createRun, supervise } from ${JSON.stringify(pathToFileURL(path.join(root, 'ci/supervise.mjs')).href)};
import { groupOf } from ${JSON.stringify(pathToFileURL(path.join(root, 'ci/group-clock.mjs')).href)};
import fs from 'node:fs';
const dir = createRun(${JSON.stringify(tmp)}, { id: 'declared-wait-order' }, []);
await supervise(dir, { command: process.execPath, args: ['-e', ${JSON.stringify(code)}], timeoutMs: 100000, budget: { group: groupOf(), stallSeconds: 6 } });
process.stdout.write(JSON.stringify({ exit: JSON.parse(fs.readFileSync(dir + '/worker-exit.json', 'utf8')) }));`;
  const r = await session(process.execPath, ['--input-type=module', '-e', helper]);
  try { return JSON.parse(r.out); } catch { return { exit: null, err: r.err.slice(-300) }; }
}
// the child's steps: its progress written as lean writes it (one atomic write: a file beside it, renamed over)
const child = (steps) => `const fs = require('fs'); const t0 = Date.now();
const note = (at) => { fs.writeFileSync('progress.json.tmp', JSON.stringify(at)); fs.renameSync('progress.json.tmp', 'progress.json'); };
const declare = () => note({ phase: 'waiting for the built output', until: Date.now() + 60000 });
const work = (ms) => { const s = Date.now(); while (Date.now() - s < ms) {} };
const quarter = (ms, then) => { const s = Date.now(); const h = setInterval(() => { work(25); if (Date.now() - s >= ms) { clearInterval(h); then(); } }, 100); };
const at = (ms, fn) => setTimeout(fn, Math.max(0, ms - (Date.now() - t0)));
${steps}`;
{
  const r = await supervised(child(`declare(); at(500, () => work(1050)); at(7000, () => { note({ phase: 'second attempts' }); quarter(5000, () => process.exit(0)); });`));
  ok(r.exit && r.exit.state !== 'timeout' && r.exit.exit === 0, `ends late: a declared wait that ends between two polls is no stall, nor is the work that follows it (got ${JSON.stringify(r.exit)})`);
}
{
  const r = await supervised(child(`at(5700, declare); at(7000, () => { note({ phase: 'second attempts' }); work(2500); process.exit(0); });`));
  ok(r.exit && r.exit.state !== 'timeout' && r.exit.exit === 0, `starts late: a wait declared at the last instant of the window is no stall (got ${JSON.stringify(r.exit)})`);
}
{
  const r = await supervised(child(`at(7000, () => { work(2500); process.exit(0); });`));
  ok(r.exit?.state === 'timeout' && /^worker-stalled/.test(r.exit.reason ?? ''), `control: 7 s idle with no declaration is stalled (got ${JSON.stringify(r.exit)})`);
}
fs.rmSync(tmp, { recursive: true, force: true });
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`declared-wait-order: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break declared-wait: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
