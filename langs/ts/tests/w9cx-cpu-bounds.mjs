#!/usr/bin/env node
// The w9cx checks: every bound inside a unit's run is CPU time of the thread that runs it, so the machine's load changes
// the wall a unit takes and never the inputs it tries (design/w9cx-cpu-bounds.md, exec/cpu-clock.mjs).
//   cpu-bounds  one pair's unit (absent_number readMechanic: PASS-bounded, its input search and world search both run
//               long) run twice in a child process pinned to one core: alone, then beside a CPU hog (LEAN_TEST_HOG
//               spinning processes, default 2, pinned to the same core, started and killed here by pid). Its unit's
//               seconds are sized so the search and the world search take about half of their CPU shares on an idle
//               core: the two rows must be byte-equal (verdict, reason, the inputs tried, the stops, the witnesses and
//               sites, every field but the CPU milliseconds the record names) while the hogged run's wall is longer.
//               Under the break (LEAN_BREAK=cpu-bounds: the wall clock, as before) the hogged run's search stops at its
//               wall share with fewer inputs tried.
//   cpu-bounds  the record names the clock: bound.search.bound and bound.world.bound carry `clock: 'cpu'`, and the CPU
//               milliseconds spent only when their time stopped them (the run stays byte-equal). Under the break they
//               say `clock: 'wall'`.
//
//   node tests/w9cx-cpu-bounds.mjs                each check green
//   node tests/w9cx-cpu-bounds.mjs --break        each check under LEAN_BREAK=cpu-bounds: every one must be red
//   --tree <langs/ts of another lean tree>        the checks on that tree's runner (the shared head: red)
// The hog takes one core for at most a few seconds per run; the check refuses to start it at a one-minute load over 100.
import { spawn, spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const a = process.argv.slice(2);

// the child: one lane B run in-process (its unit's seconds as given), the result on stdout
if (a[0] === '--child') {
  const [, ts, dir, unit, n, us] = a;
  const { runPair } = await import(path.join(ts, 'exec/run.mjs'));
  const r = await runPair({ parent: path.join(dir, 'parent.ts'), candidate: path.join(dir, 'candidate.ts'), unit, n: Number(n), seed: 1, ms: 2000, project: false, unitSeconds: Number(us), inProcess: true });
  process.stdout.write(JSON.stringify(r) + '\n', () => process.exit(0));
} else if (a[0] === '--spin') {
  for (;;) Math.sqrt(Math.random());
} else {
  const brk = a.includes('--break');
  const ts = a.includes('--tree') ? path.resolve(a[a.indexOf('--tree') + 1]) : path.resolve(here, '..');
  const hogs = Math.min(4, Math.max(1, Number(process.env.LEAN_TEST_HOG ?? 2)));
  const core = String((os.cpus().length || 1) - 1); // the last core: the run and the hog share it
  const pair = { dir: path.join(here, 'pairs/absent_number'), unit: 'readMechanic', n: 40, unitSeconds: 4 }; // n 40: the search ends by its input bound inside the CPU share on a loaded tree, so the rows do not depend on how far a time share reached (the lead, integration: with n 100 the share bound first and the rows differed)
  const load = os.loadavg()[0];
  if (load > 100) { console.log(`w9cx-cpu-bounds: the one-minute load is ${load.toFixed(1)}, over 100: no hog started, no check run`); process.exit(3); }
  const env = { ...process.env, LC_ALL: 'en_US.UTF-8' }; if (brk) env.LEAN_BREAK = 'cpu-bounds'; else delete env.LEAN_BREAK;
  const run = () => new Promise((resolve) => {
    const t0 = Date.now(), out = [];
    const c = spawn('taskset', ['-c', core, process.execPath, fileURLToPath(import.meta.url), '--child', ts, pair.dir, pair.unit, String(pair.n), String(pair.unitSeconds)], { env, stdio: ['ignore', 'pipe', 'inherit'] });
    c.stdout.on('data', (d) => out.push(d));
    c.on('close', (code) => { let r = null; try { r = JSON.parse(Buffer.concat(out).toString('utf8')); } catch { /* none */ } resolve({ r, code, wall: Date.now() - t0 }); });
  });
  const hogStart = () => Array.from({ length: hogs }, () => spawn('taskset', ['-c', core, process.execPath, fileURLToPath(import.meta.url), '--spin'], { stdio: 'ignore' }));
  const hogStop = (ps) => { for (const p of ps) { try { process.kill(p.pid, 'SIGKILL'); } catch { /* gone */ } } };
  // the row as a reader compares it: every field but the CPU milliseconds a bound record names
  const row = (r) => JSON.stringify(r, (k, v) => (k === 'cpuMs' ? undefined : v));
  const brief = (r) => { const s = r?.bound?.search ?? {}, w = r?.bound?.world ?? {}; return `${r?.verdict ?? 'no result'}; search ${s.stop} tried ${s.tried} ${JSON.stringify(s.bound ?? {})}; world ${w.stop} tried ${w.tried} ${JSON.stringify(w.bound ?? {})}`; };

  const alone = await run();
  const ps = hogStart(); let hogged;
  try { hogged = await run(); } finally { hogStop(ps); }
  if (!alone.r || !hogged.r) { console.log(`w9cx-cpu-bounds: a run gave no result (exit ${alone.code}, ${hogged.code})`); process.exit(2); }
  const checks = [
    ['cpu-bounds', `${pair.unit} alone and beside ${hogs} spinning process(es) on core ${core}: the rows byte-equal, the walls differ`, () => {
      const same = row(alone.r) === row(hogged.r), slower = hogged.wall > alone.wall * 1.3;
      return { ok: same && slower, detail: `${same ? 'byte-equal' : 'DIFFER'}; wall ${alone.wall} ms alone, ${hogged.wall} ms hogged${slower ? '' : ' (the hog did not slow the run: inconclusive)'}; alone: ${brief(alone.r)}; hogged: ${brief(hogged.r)}` };
    }],
    ['cpu-bounds', 'the record names the clock: bound.search.bound and bound.world.bound carry clock cpu (and the CPU ms spent when their time stopped them)', () => {
      const b = [alone.r.bound?.search?.bound, alone.r.bound?.world?.bound], stops = [alone.r.bound?.search?.stop, alone.r.bound?.world?.stop];
      return { ok: b.every((x, i) => x?.clock === 'cpu' && ('cpuMs' in x) === ['time bound', 'wall guard'].includes(stops[i])), detail: `search ${JSON.stringify(b[0])}; world ${JSON.stringify(b[1])}` };
    }],
  ];
  let red = 0;
  for (const [mechanism, what, check] of checks) {
    const r = check(), pass = brk ? !r.ok : r.ok;
    if (!pass) red++;
    console.log(`| ${mechanism} | ${what} | ${brk ? `LEAN_BREAK=${mechanism}: ` : ''}${r.detail} | ${pass ? (brk ? 'RED as it must be' : 'PASS') : 'FAIL'} |`);
  }
  console.log(`w9cx-cpu-bounds${brk ? ' --break' : ''}${a.includes('--tree') ? ` --tree ${ts}` : ''}: ${checks.length} checks, ${red} failed`);
  process.exit(red ? 1 : 0);
}
