// The clock of pr.mjs's whole-run budgets (lane w9bk, design/w9bk-cpu-budget.md). Under LEAN_BUDGET_CLOCK=cpu (the
// checker sets it) `--time-budget` and the worker's supervision count the CPU seconds of pr.mjs's whole process group:
// pr.mjs itself, its ledger worker and every process they start (Dafny, Z3, lane B's and the runner's children). A wall
// budget lost whole sides under a load of 100 to 160 on 32 cores: the same work, on a shared machine, takes more wall
// time and the same CPU time. Without the variable the wall clock stays, as before.
//
// The group: the session pr.mjs leads (the checker starts it with start_new_session), else, when pr.mjs leads no
// session (a shell job), its process group. Linux: every /proc/<pid>/stat whose session (or group) is the group's,
// utime + stime of the process (all its threads) plus cutime + cstime (its children it has waited for). A process that
// has vanished since the last sample keeps its last reading unless the parent that reaped it is still a member, whose
// cutime then holds it (a parent and child that vanish together follow the parent). Elsewhere: `ps -A -o
// pid,ppid,pgid,sess,cputimes`, a vanished process its last reading. Read at most once per CPU_POLL_MS.
import fs from 'node:fs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { broken } from '../break.mjs';
import { CPU_POLL_MS, FAR_GUARD } from '../exec/cpu-bounds.mjs';

export { CPU_POLL_MS, FAR_GUARD };
// a group whose CPU did not advance by STALL_CPU_S in STALL_S of wall time is stalled: no budget it could reach stops it
export const STALL_S = 600, STALL_CPU_S = 1;
export const CLOCK_ENV = 'LEAN_BUDGET_CLOCK';
// the clock a mechanism runs under: 'cpu' when the variable asks for it and the mechanism is on, else 'wall'
export const clockKind = (mechanism, env = process.env) => (env[CLOCK_ENV] === 'cpu' && !broken(mechanism) ? 'cpu' : 'wall');

// Linux clock ticks per second, read without starting a process (a preview starts none, tests/fixtures/pr-intake): this
// process's start in ticks since boot (/proc/self/stat field 22) over its start in seconds since boot (/proc/uptime
// less process.uptime()); getconf where that reading fails
let clkTck = 0;
const CLK_TCK = () => clkTck || (clkTck = (() => {
  try {
    const ticks = Number(procStat('self').start), seconds = Number(fs.readFileSync('/proc/uptime', 'utf8').split(' ')[0]) - process.uptime();
    const hz = Math.round(ticks / seconds);
    if (seconds > 60 && hz >= 50 && hz <= 2000) return hz;
  } catch { /* no reading: getconf */ }
  const r = spawnSync('getconf', ['CLK_TCK'], { encoding: 'utf8' }); return (r.status === 0 && Number(r.stdout.trim())) || 100;
})());
const hasProc = () => process.platform === 'linux' && fs.existsSync('/proc/self/stat');
// one /proc/<pid>/stat: the fields after the command name (which may hold spaces and parentheses)
function procStat(pid) {
  let text; try { text = fs.readFileSync(`/proc/${pid}/stat`, 'utf8'); } catch { return null; }
  const f = text.slice(text.lastIndexOf(')') + 2).split(' ');
  return { pid: pid === 'self' ? process.pid : Number(pid), ppid: Number(f[1]), pgrp: Number(f[2]), session: Number(f[3]), own: Number(f[11]) + Number(f[12]), reaped: Number(f[13]) + Number(f[14]), start: f[19] };
}
const psSeconds = (t) => { const [dd, rest] = String(t).includes('-') ? String(t).split('-') : ['0', String(t)]; return Number(dd) * 86400 + rest.split(':').map(Number).reduce((a, x) => a * 60 + x, 0); };
function psTable() {
  for (const [col, read] of [['cputimes', Number], ['time', psSeconds]]) {
    const r = spawnSync('ps', ['-A', '-o', `pid=,ppid=,pgid=,sess=,${col}=`], { encoding: 'utf8', maxBuffer: 1 << 26 });
    if (r.status !== 0 || !r.stdout.trim()) continue;
    return r.stdout.trim().split('\n').map((l) => l.trim().split(/\s+/)).filter((c) => c.length >= 5)
      .map(([pid, ppid, pgrp, session, t]) => ({ pid: Number(pid), ppid: Number(ppid), pgrp: Number(pgrp), session: Number(session), own: read(t), reaped: 0, start: '' }));
  }
  return null;
}

// the group pr.mjs (pid) heads: { by: 'session' | 'pgrp', id, before }, or null where no reading of it exists. `before`:
// the CPU seconds the group's other members already held when it was read, which the clock does not count. A session
// pr.mjs leads holds no other member (0); a process group it shares (a shell job, a driver that runs pr.mjs without
// a session of its own) holds its mates, and the driver's own cutime holds every run it reaped before this one.
// Mates that run beside pr.mjs from here on are counted: a conservative budget, never a longer one.
// LEAN_BREAK=budget-clock-group-base: before is 0, the mates' earlier CPU counted as this run's
export function groupOf(pid = process.pid) {
  const s = hasProc() ? procStat(pid) : psTable()?.find((p) => p.pid === pid);
  if (!s) return null;
  const group = s.session === pid ? { by: 'session', id: pid } : { by: 'pgrp', id: s.pgrp };
  const list = new GroupClock({ ...group, before: 0 }).members();
  const tick = hasProc() ? CLK_TCK() : 1;
  if (broken('budget-clock-group-base')) return { ...group, before: 0 };
  return { ...group, before: list ? Math.round(list.filter((p) => p.pid !== pid).reduce((n, p) => n + p.own + p.reaped, 0) / tick * 100) / 100 : 0 };
}

export class GroupClock {
  // group: groupOf's; startedMs: the wall instant the run began (Date.now() in pr.mjs), from which wall seconds count
  constructor(group, { startedMs = Date.now(), pollMs = CPU_POLL_MS } = {}) {
    this.group = group; this.startedMs = startedMs; this.pollMs = pollMs;
    this.proc = hasProc(); this.seen = new Map(); this.gone = 0; this.cpu = 0; this.readAt = -Infinity; this.unavailable = !group;
  }
  members() {
    const { by, id } = this.group, key = by === 'session' ? 'session' : 'pgrp';
    if (!this.proc) { const t = psTable(); if (!t) return null; return t.filter((p) => p[key] === id); }
    let pids; try { pids = fs.readdirSync('/proc'); } catch { return null; }
    const out = [];
    for (const d of pids) if (d.charCodeAt(0) >= 48 && d.charCodeAt(0) <= 57) { const s = procStat(d); if (s && s[key] === id) out.push(s); }
    return out;
  }
  // { cpu, wall } in seconds, cpu null where the group cannot be read; the reading is at most pollMs old unless forced
  sample(force = false) {
    const wall = (Date.now() - this.startedMs) / 1000;
    if (this.unavailable) return { cpu: null, wall };
    if (!force && Date.now() - this.readAt < this.pollMs) return { cpu: this.cpu, wall };
    const list = this.members();
    if (!list) { this.unavailable = true; return { cpu: null, wall }; }
    const tick = this.proc ? CLK_TCK() : 1, now = new Map(list.map((p) => [`${p.pid}:${p.start}`, p]));
    const byPid = new Map(list.map((p) => [p.pid, `${p.pid}:${p.start}`]));
    // a vanished process: absorbed when the member that reaped it is still here (its cutime holds it), else its last reading
    const fate = (k, depth = 0) => { const p = this.seen.get(k); if (!this.proc || !p.parent || depth > 64) return 'gone'; if (now.has(p.parent)) return 'absorbed'; return this.seen.has(p.parent) ? fate(p.parent, depth + 1) : 'gone'; };
    for (const [k, p] of this.seen) if (!now.has(k) && fate(k) === 'gone') this.gone += p.own + p.reaped;
    this.seen = new Map(list.map((p) => [`${p.pid}:${p.start}`, { own: p.own, reaped: p.reaped, parent: byPid.get(p.ppid) ?? null }]));
    let live = 0; for (const p of list) live += p.own + p.reaped;
    this.cpu = Math.max(this.cpu, (live + this.gone) / tick - (this.group.before ?? 0)); // never backwards: a reading between a child's exit and its reaping
    this.readAt = Date.now();
    return { cpu: this.cpu, wall };
  }
}

// the load and the cores a budget's words name
export const loadNow = () => ({ load: Math.round(os.loadavg()[0] * 10) / 10, cores: os.cpus().length || 1 });
// the words of a budget's stop: `<what> (cpu 2412 s of 2700, wall 1950 s, load 131 on 32 cores)`
export function spentWords(what, { cpu, wall, budget, load, cores }) {
  return `${what} (cpu ${Math.round(cpu)} s of ${budget}, wall ${Math.round(wall)} s, load ${Math.round(load)} on ${cores} cores)`;
}

// the budget clock of one mechanism: wall as before, or the group's CPU. `over(seconds)` reads it; `spent()` is the record
// (lane m-hard-survivors-unit-budget, a test seam as the injected cut is) LEAN_TEST_CLOCK=before:<P>,turn:<S>: the budget
// clock counts instead of reading the machine: P seconds before the first unit (the readings: they count against the
// units' floors, as on a real run) and S seconds for each unit turn begun (pr.mjs noteTurn). Its record says so
// (clock 'turns'); it takes the wall clock's paths. tests/unit-budget.mjs and tests/draws-pass.mjs read their reds and
// greens by these counts, whatever the machine's speed or load. The typed child reads the same P (no turn has begun when
// it runs). Unset: the clock as before. The supervisor's deadline (ci/supervise.mjs) stays the real one
let testTurns = 0;
// (m-hard-ask, design/unit-share.md) a turn of the first pass costs its share: seconds / turn, at most one turn
export function noteTurn(seconds = null) { const c = testClockOf(); testTurns += c && seconds !== null && seconds !== undefined ? Math.min(1, Math.max(0, seconds) / c.turn) : 1; }
export function testClockOf(env = process.env) {
  const m = /^before:(\d+),turn:(\d+)$/.exec(env.LEAN_TEST_CLOCK ?? '');
  return m ? { before: Number(m[1]), turn: Number(m[2]) } : null;
}
export function budgetClock(mechanism, { group = null, startedMs = Date.now(), wallStarted = performance.now() } = {}) {
  const counted = testClockOf();
  if (counted) {
    const now = () => counted.before + counted.turn * testTurns;
    return { get kind() { return 'wall'; }, over: (seconds) => now() >= seconds, stopReason: (what) => what,
      spent: () => ({ clock: 'turns', cpuSeconds: null, wallSeconds: now(), ...loadNow() }) };
  }
  let kind = clockKind(mechanism), clock = kind === 'cpu' ? new GroupClock(group, { startedMs }) : null, said = false;
  const fallBack = () => { if (!said) { said = true; process.stderr.write('lean: no CPU reading of the process group; the run budget is wall-clock on this host\n'); } kind = 'wall'; clock = null; };
  if (clock && clock.sample(true).cpu === null) fallBack();
  const wallSeconds = () => (performance.now() - wallStarted) / 1000;
  return {
    get kind() { return kind; },
    over(seconds) {
      if (kind === 'wall') return wallSeconds() >= seconds;
      const s = clock.sample(); if (s.cpu === null) { fallBack(); return wallSeconds() >= seconds; }
      return s.cpu >= seconds;
    },
    // a stop's reason: `what` alone on the wall clock (as before), on the CPU clock with its readings
    stopReason(what, seconds) {
      if (kind === 'wall') return what;
      const r = this.spent(); return spentWords(what, { cpu: r.cpuSeconds, wall: r.wallSeconds, budget: seconds, load: r.load, cores: r.cores });
    },
    // the measured record: the clock, CPU and wall seconds since the run began, the load and the cores
    spent() {
      const reading = (clock ?? new GroupClock(group, { startedMs })).sample(true);
      return { clock: kind, cpuSeconds: reading.cpu === null ? null : Math.round(reading.cpu), wallSeconds: Math.round(reading.wall), ...loadNow() };
    },
  };
}
