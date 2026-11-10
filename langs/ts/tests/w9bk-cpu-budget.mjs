#!/usr/bin/env node
// The w9bk checks: pr.mjs's whole-run budgets count the CPU time of its process group under LEAN_BUDGET_CLOCK=cpu, never
// the wall clock (design/w9bk-cpu-budget.md). Each pr.mjs and each supervised child here runs in its own session, as the
// checker starts pr.mjs (start_new_session), so the group is the run's alone.
//   budget-clock-cpu     pr.mjs prWorker: `--time-budget` is CPU seconds of the group (ci/group-clock.mjs): a run of
//                        spinning units under `--time-budget 8 --unit-seconds 4` runs the first and stops with
//                        `time-budget (cpu N s of 8, wall ...)`; the group's clock counts an orphaned grandchild that
//                        spins 3 s and vanishes, and not the wall its group lived (3 s longer). Under the break the
//                        budget is the wall clock, as before.
//   budget-clock-group-base ci/group-clock.mjs groupOf: a pr.mjs that leads no session (its process group shared with
//                        a driver) counts from its own start: the CPU its mates held then is not its own. Under the
//                        break a driver's earlier, reaped work is spent before the run's first unit.
//   budget-clock-worker  ci/supervise.mjs supervise: the worker's deadline is CPU seconds of the group, with a far wall
//                        guard and a stall guard: a child that sleeps past its deadline's seconds is not killed, a child
//                        that spins is killed at its CPU deadline with its spinning child, a child that sleeps on is
//                        stopped by the stall guard, the reason naming it. Under the break: the wall deadline alone.
//   budget-clock-report  pr.mjs prWorker/prReport: the run's stop record carries the clock, the CPU and wall seconds,
//                        the load and the cores. Under the break it carries none of them.
// And, under no break: the same run without the variable stops by the wall clock (reason `time-budget`, clock wall);
// two runs of a calm change under the CPU clock are byte-equal but for the measured seconds and load.
//
//   node tests/w9bk-cpu-budget.mjs           each check green
//   node tests/w9bk-cpu-budget.mjs --break   each check once with its mechanism switched off: every one must be red
//   --only <mechanism>                       that mechanism's checks alone
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const pr = path.join(root, 'pr.mjs');
const brk = process.argv.includes('--break');
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null; // one mechanism's checks
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w9bk-'));
const envOf = (m, cpu) => { const env = { ...process.env }; if (m) env.LEAN_BREAK = m; else delete env.LEAN_BREAK; if (cpu) env.LEAN_BUDGET_CLOCK = 'cpu'; else delete env.LEAN_BUDGET_CLOCK; return env; };
const git = (cwd, args) => { const r = spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${args[0]}: exit ${r.status}: ${r.stderr}`); return r.stdout.trim(); };

// a repository whose head turns each function of `files` from its base text to its head text
function repo(name, files) {
  const dir = path.join(tmp, name); fs.mkdirSync(dir);
  git(dir, ['init', '-q']); git(dir, ['config', 'user.email', 'w9bk@lean']); git(dir, ['config', 'user.name', 'w9bk']);
  for (const [f, [b]] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), b);
  git(dir, ['add', '.']); git(dir, ['commit', '-q', '-m', 'base']);
  const base = git(dir, ['rev-parse', 'HEAD']);
  for (const [f, [, h]] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), h);
  git(dir, ['commit', '-q', '-am', 'head']);
  return { dir, base, head: git(dir, ['rev-parse', 'HEAD']) };
}
const fn = (name, body) => `export function ${name}(n: number): number {\n  ${body}\n}\n`;
const spinBody = 'let x = n; while (x >= 0) { x = (x * 7 + 1) % 1000003; } return x;';
const spinRepo = repo('spin', { 'spin.ts': [['a', 'b', 'c'].map((u, i) => fn(u, `return n + ${i + 1};`)).join('\n'), ['a', 'b', 'c'].map((u) => fn(u, spinBody)).join('\n')] });
const calmRepo = repo('calm', { 'calm.ts': [fn('d', 'return n * 2;') + '\n' + fn('e', 'return n - 1;'), fn('d', 'return n + n;') + '\n' + fn('e', 'return n - 2;')] });

// a process in its own session, as the checker starts pr.mjs; resolves with its exit, output and wall seconds
function session(cmd, args, env) {
  return new Promise((resolve) => {
    const t0 = Date.now(), child = spawn(cmd, args, { env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '';
    child.stdout.on('data', (d) => { stdout += d; }); child.stderr.on('data', (d) => { stderr += d; });
    child.on('close', (status, signal) => resolve({ status, signal, stdout, stderr, wall: (Date.now() - t0) / 1000 }));
  });
}
let runs = 0;
async function prRun(r, { m = null, cpu = false, budget = '8', unitSeconds = '4' } = {}) {
  const out = path.join(tmp, `run-${runs++}`); fs.mkdirSync(out);
  // --unit-jobs 1: these checks read which unit the budget stops at; under the pool (lane da-speed) the spinning units all
  // start before the first reading of the budget, and the run reaches every unit (the lead, 2026-11-11)
  const res = await session(process.execPath, [pr, '--repo', r.dir, '--base', r.base, '--head', r.head, '--n', '8', '--dafny-seconds', '5', '--no-project', '--fresh',
    '--time-budget', budget, '--unit-seconds', unitSeconds, '--unit-jobs', '1', '--runs-dir', path.join(out, 'runs'), '--cache-dir', path.join(out, 'cache'), '--json', path.join(out, 'report.json')], envOf(m, cpu));
  let report = null; try { report = JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8')); } catch { /* none written */ }
  return { ...res, report };
}
const ROW_KEYS = ['file', 'unit', 'lines', 'verdict', 'coverage', 'decision', 'reason', 'advice', 'caller', 'covered-by', 'omitFromReport', 'laneA', 'laneB', 'witness', 'witnesses', 'records'];
const stopText = (s) => JSON.stringify(s ?? null);

// a supervised child (ci/supervise.mjs) in a session of its own: the helper leads the session and supervises `code`
async function supervised(code, timeoutMs, m, extra = {}) {
  const dir = fs.mkdtempSync(path.join(tmp, 'sup-'));
  const helper = `import { createRun, supervise } from ${JSON.stringify(pathToFileURL(path.join(root, 'ci/supervise.mjs')).href)};
import { groupOf } from ${JSON.stringify(pathToFileURL(path.join(root, 'ci/group-clock.mjs')).href)};
import fs from 'node:fs';
const dir = createRun(${JSON.stringify(dir)}, { id: 'w9bk' }, []);
const t = await supervise(dir, { command: process.execPath, args: ['-e', ${JSON.stringify(code)}], timeoutMs: ${timeoutMs}, budget: { group: groupOf(), ...${JSON.stringify(extra)} } });
process.stdout.write(fs.readFileSync(dir + '/worker-exit.json', 'utf8'));`;
  const r = await session(process.execPath, ['--input-type=module', '-e', helper], envOf(m, true));
  let exit = null; try { exit = JSON.parse(r.stdout); } catch { /* none */ }
  return { ...r, exit };
}
const spin = (s) => `const t = process.cpuUsage(); while ((process.cpuUsage(t).user + process.cpuUsage(t).system) / 1e6 < ${s}) {}`;
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };

const checks = [
  // pr.mjs's own start (two Node processes reading TypeScript) is about 3 s of CPU: a budget of 8 with a unit bound of 4
  // lets the first spinning unit run and spend the budget, so the stop comes before the second
  ['budget-clock-cpu', 'a run of spinning units under --time-budget 8 --unit-seconds 4 runs the first and stops on its group\'s CPU, the reason naming the clock', async (m) => {
    const r = await prRun(spinRepo, { m, cpu: true });
    const s = r.report?.stop;
    const ok = r.status === 0 && /^time-budget \(cpu \d+ s of 8, wall \d+ s, load \d+ on \d+ cores\)$/.test(s?.reason ?? '') && s.reached >= 1 && s.reached < s.total;
    return { ok, detail: `exit ${r.status}, ${Math.round(r.wall)} s of wall; stop ${stopText(s)}${r.report ? '' : `; ${r.stderr.slice(-300)}`}` };
  }],
  [null, 'the same run without LEAN_BUDGET_CLOCK stops by the wall clock, as before', async () => {
    const r = await prRun(spinRepo, {});
    const s = r.report?.stop;
    return { ok: r.status === 0 && s?.reason === 'time-budget' && s.clock === 'wall' && s.reached < s.total, detail: `exit ${r.status}; stop ${stopText(s)}` };
  }],
  ['budget-clock-cpu', 'the group\'s clock counts an orphaned grandchild that spins 3 s and vanishes, not the wall its group lived', async (m) => {
    const code = `import { budgetClock, groupOf } from ${JSON.stringify(pathToFileURL(path.join(root, 'ci/group-clock.mjs')).href)};
import { spawn } from 'node:child_process';
const t0 = Date.now(), clock = budgetClock('budget-clock-cpu', { group: groupOf(), startedMs: t0 });
let grand = null; // the middle process starts the spinner, prints its pid and exits: the spinner is orphaned, then vanishes
const middle = spawn(process.execPath, ['-e', ${JSON.stringify(`const c = require('child_process').spawn(process.execPath, ['-e', ${JSON.stringify(spin(3))}], { stdio: 'ignore' }); c.unref(); process.stdout.write(String(c.pid));`)}], { stdio: ['ignore', 'pipe', 'ignore'] });
middle.stdout.on('data', (d) => { grand = Number(d); });
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
while (grand === null || alive(grand)) { clock.over(1e9); await new Promise((r) => setTimeout(r, 100)); }
await new Promise((r) => setTimeout(r, 3000)); // the group lives on 3 s burning no CPU
const wall = (Date.now() - t0) / 1000;
process.stdout.write(JSON.stringify({ kind: clock.kind, wall: Math.round(wall), over2: clock.over(2), overWall: clock.over(wall - 2), spent: clock.spent() }));`;
    const r = await session(process.execPath, ['--input-type=module', '-e', code], envOf(m, true));
    let j = null; try { j = JSON.parse(r.stdout); } catch { /* none */ }
    return { ok: !!j && j.over2 && !j.overWall, detail: j ? `clock ${j.kind}: past 2 s ${j.over2}, past ${j.wall - 2} s (its wall less 2) ${j.overWall}; ${JSON.stringify(j.spent)}` : `unparsed (exit ${r.status}): ${r.stderr.slice(-300)}` };
  }],
  ['budget-clock-group-base', 'a process that leads no session counts its group from its own start: not the 3 s its driver reaped before, but its own 3 s', async (m) => {
    // the driver leads a session; a spinner it reaped is in its cutime; its child shares the group and leads nothing
    const child = `import { budgetClock, groupOf } from ${JSON.stringify(pathToFileURL(path.join(root, 'ci/group-clock.mjs')).href)};
const group = groupOf(), clock = budgetClock('budget-clock-cpu', { group });
const before = clock.over(2);
${spin(3)}
process.stdout.write(JSON.stringify({ group, before, after: clock.over(2), spent: clock.spent() }));`;
    const driver = `const { spawnSync } = require('child_process');
spawnSync(process.execPath, ['-e', ${JSON.stringify(spin(3))}], { stdio: 'ignore' });
const r = spawnSync(process.execPath, ['--input-type=module', '-e', ${JSON.stringify(child)}], { encoding: 'utf8' });
process.stdout.write(r.stdout); process.stderr.write(r.stderr);`;
    const r = await session(process.execPath, ['-e', driver], envOf(m, true));
    let j = null; try { j = JSON.parse(r.stdout); } catch { /* none */ }
    return { ok: !!j && j.group.by === 'pgrp' && !j.before && j.after, detail: j ? `group ${JSON.stringify(j.group)}: past 2 s at its start ${j.before}, after its own 3 s ${j.after}; ${JSON.stringify(j.spent)}` : `unparsed (exit ${r.status}): ${r.stderr.slice(-300)}` };
  }],
  ['budget-clock-worker', 'a supervised child that sleeps 4 s burning no CPU outlives a deadline of 2 s', async (m) => {
    const r = await supervised('setTimeout(() => {}, 4000)', 2000, m);
    return { ok: r.exit?.state === 'incomplete-artifact' && r.exit.exit === 0, detail: `worker exit ${JSON.stringify(r.exit)}` };
  }],
  ['budget-clock-worker', 'a supervised child that spins (with a spinning child of its own) is killed at 2 s of the group\'s CPU, its child with it', async (m) => {
    const pidFile = path.join(tmp, `grand-${Date.now()}.pid`);
    const r = await supervised(`const c = require('child_process').spawn(process.execPath, ['-e', ${JSON.stringify(spin(60))}], { stdio: 'ignore' }); require('fs').writeFileSync(${JSON.stringify(pidFile)}, String(c.pid)); ${spin(60)}`, 2000, m);
    const grand = Number(fs.readFileSync(pidFile, 'utf8'));
    await new Promise((res) => setTimeout(res, 500));
    const left = alive(grand); if (left) process.kill(grand, 'SIGKILL'); // this check's own grandchild, by its pid
    return { ok: r.exit?.state === 'timeout' && /^worker-timeout \(cpu \d+ s of 2,/.test(r.exit.reason ?? '') && !left, detail: `worker exit ${JSON.stringify(r.exit)}; its spinning child ${left ? 'left running' : 'killed'}; ${Math.round(r.wall)} s of wall` };
  }],
  ['budget-clock-worker', 'a supervised child that sleeps on is stopped by the stall guard (3 s here), not by its deadline', async (m) => {
    const r = await supervised('setTimeout(() => {}, 20000)', 100000, m, { stallSeconds: 3 });
    return { ok: r.exit?.state === 'timeout' && /^worker-stalled \(cpu \d+ s in \d+ s of wall/.test(r.exit.reason ?? '') && r.exit.wallSeconds < 20, detail: `worker exit ${JSON.stringify(r.exit)}; ${Math.round(r.wall)} s of wall` };
  }],
  ['budget-clock-report', 'the stop record carries the clock, the CPU and wall seconds, the load and the cores', async (m) => {
    const [c, w] = [await prRun(spinRepo, { m, cpu: true }), await prRun(calmRepo, { m })];
    const has = (s, clock) => s?.clock === clock && Number.isInteger(s.cpuSeconds) && Number.isInteger(s.wallSeconds) && typeof s.load === 'number' && Number.isInteger(s.cores);
    return { ok: has(c.report?.stop, 'cpu') && has(w.report?.stop, 'wall'), detail: `cpu run ${stopText(c.report?.stop)}; wall run ${stopText(w.report?.stop)}` };
  }],
  [null, 'two runs of a calm change under the CPU clock are byte-equal but for the measured seconds and load', async () => {
    const [a, b] = [await prRun(calmRepo, { cpu: true, budget: '600' }), await prRun(calmRepo, { cpu: true, budget: '600' })];
    // the rows as the checker reads them: its ROW_KEYS (a certificate holds timings) and its cleaning of the run's own
    // temporary paths, the run's snapshot folder and the head's temporary sibling (instruments_lean.py RUN_SOURCES, LEAN_TEMP)
    const clean = (t) => t.replace(/\/[^\s"]*\/run-[A-Za-z0-9]+\/sources\//g, '<sources>/').replace(/\.lean_(head|base)_\d+_/g, '.lean_$1_');
    const strip = (rep) => rep && clean(JSON.stringify({ rows: rep.rows.map((x) => Object.fromEntries(ROW_KEYS.filter((k) => k in x).map((k) => [k, x[k]]))), order: rep.order, stop: { ...rep.stop, cpuSeconds: 0, wallSeconds: 0, load: 0 } }));
    const same = !!a.report && strip(a.report) === strip(b.report);
    return { ok: same && a.report.stop.reason === 'none', detail: `${same ? 'byte-equal' : 'differ'}; verdicts ${a.report?.rows.map((x) => `${x.unit} ${x.verdict}`).join(', ')}; stop ${stopText(a.report?.stop)}` };
  }],
];

let red = 0, ran = 0;
for (const [mechanism, what, run] of checks) {
  if ((brk && !mechanism) || (only && mechanism !== only)) continue;
  ran++;
  const r = await run(brk ? mechanism : null);
  const pass = brk ? !r.ok : r.ok;
  if (!pass) red++;
  console.log(`| ${mechanism ?? '(no break)'} | ${what} | ${brk ? `LEAN_BREAK=${mechanism}: ` : ''}${r.detail} | ${pass ? (brk ? 'RED as it must be' : 'PASS') : 'FAIL'} |`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`w9bk-cpu-budget${brk ? ' --break' : ''}: ${ran} checks, ${red} failed`);
process.exit(red ? 1 : 0);
