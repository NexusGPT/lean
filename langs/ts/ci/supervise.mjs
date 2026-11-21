// This process owns terminal states; the checker supplies immutable completion candidates only.
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { clockKind, GroupClock, spentWords, loadNow, FAR_GUARD, CPU_POLL_MS, STALL_S, STALL_CPU_S } from './group-clock.mjs';
import { killTree } from '../exec/capped.mjs';
import { broken } from '../break.mjs'; import { RUNTIME_MESSAGES } from '../exec/runtime-messages.mjs'; // the one --break convention (A6); (lane m-reach) the runtime-message table
const hash = text => createHash('sha256').update(text).digest('hex');
export const taskId = (file, unit, caller = false) => hash(JSON.stringify([file, unit, caller]));
// (lane hs-speed-units, design/hs-speed-units.md) the text JSON.stringify(value, null, 1) gives, a piece at a time: the
// object or list at the top and each one it holds directly are written member by member, every deeper value as
// JSON.stringify writes it, its lines indented where it sits. A report or a ledger is never one string: n8n#42388's
// report (138 rows, 558 MB) passed V8's longest string after all its units ran (RangeError: Invalid string length) and
// the run lost every row. LEAN_BREAK=hs-speed-report-rows: one string, as before
const STREAMED_DEPTH = 2;
export function* jsonPieces(value, key = '', pad = '', depth = 0) {
  if (value !== null && typeof value === 'object' && typeof value.toJSON === 'function') value = value.toJSON(key);
  const plain = value !== null && typeof value === 'object' && !(value instanceof Number || value instanceof String || value instanceof Boolean); // a boxed primitive is written as its value
  if (!plain || depth >= STREAMED_DEPTH) { const t = JSON.stringify(value, null, 1); yield t === undefined ? t : pad ? t.replaceAll('\n', '\n' + pad) : t; return; }
  const inner = pad + ' ';
  if (Array.isArray(value)) {
    if (!value.length) { yield '[]'; return; }
    yield '[';
    for (let i = 0; i < value.length; i++) {
      yield (i ? ',\n' : '\n') + inner;
      let any = false;
      for (const p of jsonPieces(value[i], String(i), inner, depth + 1)) { if (p === undefined) break; any = true; yield p; }
      if (!any) yield 'null';
    }
    yield '\n' + pad + ']'; return;
  }
  let first = true;
  for (const k of Object.keys(value)) {
    const pieces = jsonPieces(value[k], k, inner, depth + 1), head = pieces.next();
    if (head.done || head.value === undefined) continue; // a member JSON.stringify leaves out (undefined, a function, a symbol)
    yield (first ? '{\n' : ',\n') + inner + JSON.stringify(k) + ': ' + head.value; first = false;
    for (const p of pieces) yield p;
  }
  yield first ? '{}' : '\n' + pad + '}';
}
export function writeJSON(fd, value) {
  if (broken('hs-speed-report-rows')) { fs.writeFileSync(fd, JSON.stringify(value, null, 1)); return; }
  let buffered = '';
  for (const p of jsonPieces(value)) { if (p === undefined) continue; buffered += p; if (buffered.length >= 1 << 20) { fs.writeSync(fd, buffered); buffered = ''; } }
  if (buffered) fs.writeSync(fd, buffered);
}
export function atomicJSON(file, value) {
  const temp = `${file}.${randomUUID()}.tmp`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const fd = fs.openSync(temp, 'wx');
  try { writeJSON(fd, value); fs.fsyncSync(fd); } catch (e) { fs.closeSync(fd); fs.rmSync(temp, { force: true }); throw e; } // a value that cannot be written leaves no partial file
  fs.closeSync(fd);
  fs.renameSync(temp, file);
  const dir = fs.openSync(path.dirname(file), 'r');
  try { fs.fsyncSync(dir); } finally { fs.closeSync(dir); }
}
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const taskIndexes = new Map();
const taskIndex = dir => {
  if (!taskIndexes.has(dir)) taskIndexes.set(dir, new Map(read(path.join(dir, 'tasks.json')).tasks.map(t => [t.id, t])));
  return taskIndexes.get(dir);
};
export function createRun(root, ledger, tasks) {
  fs.mkdirSync(root, { recursive: true });
  const dir = fs.mkdtempSync(path.join(path.resolve(root), 'run-'));
  atomicJSON(path.join(dir, 'change.json'), ledger);
  const records = tasks.map(task => {
    const attemptId = randomUUID(), folder = path.join(dir, 'attempts', attemptId);
    fs.mkdirSync(folder, { recursive: true });
    atomicJSON(path.join(folder, 'attempt.json'), { task: task.id, attemptId, state: 'planned', lanes: task.lanes });
    return { ...task, attemptId, folder };
  });
  atomicJSON(path.join(dir, 'tasks.json'), { change: ledger.id, tasks: records });
  return dir;
}
export function registerTask(dir, task) {
  const manifest = read(path.join(dir, 'tasks.json'));
  if (manifest.tasks.some(t => t.id === task.id)) return manifest.tasks.find(t => t.id === task.id);
  const attemptId = randomUUID(), folder = path.join(dir, 'attempts', attemptId);
  fs.mkdirSync(folder, { recursive: true });
  const record = { ...task, attemptId, folder };
  atomicJSON(path.join(folder, 'attempt.json'), { task: task.id, attemptId, state: 'planned', lanes: task.lanes });
  manifest.tasks.push(record);
  taskIndexes.delete(dir);
  atomicJSON(path.join(dir, 'tasks.json'), manifest);
  return record;
}
export function startTask(dir, id) {
  const t = taskIndex(dir).get(id);
  if (!t) throw new Error('unregistered task');
  atomicJSON(path.join(t.folder, 'attempt.json'), { task: id, attemptId: t.attemptId, state: 'started', workerPid: process.pid, started: new Date().toISOString(), lanes: t.lanes });
}
export function commitArtifact(dir, id, row) {
  const task = taskIndex(dir).get(id);
  if (!task) throw new Error('completion for unregistered task');
  const output = path.join(task.folder, 'row.json');
  if (fs.existsSync(output)) throw new Error('attempt already has an artifact');
  atomicJSON(output, row);
  const artifact = { path: output, sha256: hash(fs.readFileSync(output)) };
  // The receipt follows the fsynced artifact. It is a candidate, not a terminal status.
  atomicJSON(path.join(task.folder, 'completion.json'), { task: id, attemptId: task.attemptId, artifact });
  return artifact;
}
// (lane m-hard-ask, design/real-or-fake.md) a row the worker holds for a unit's second attempt: written into the task's
// folder when it is held, so that if the worker is gone before the attempt ends, reconcileTasks commits it as the unit's
// row (its first attempt: undecided, its own stops), never a failed task. LEAN_BREAK=real-held-rows: not written
export function holdArtifact(dir, id, row) {
  if (broken('real-held-rows')) return;
  const task = taskIndex(dir).get(id);
  if (!task) throw new Error('hold for unregistered task');
  atomicJSON(path.join(task.folder, 'held-row.json'), row);
}
// (lane m-hard-ask-declared-wait) a held row's second attempt that never ran says why, in a word of its own: it waited for
// the built output (the worker's progress at its end), the worker was ended (the guard's own words), or the worker ended
// otherwise (its state). LEAN_BREAK=held-why: the held row's words alone, as before
function heldWhy(row, failure, dir) {
  if (broken('held-why') || !row?.realAttempt) return row;
  let at = null; try { at = read(path.join(dir, 'progress.json')); } catch { at = null; }
  const guard = failure.reason ?? (failure.state === 'timeout' ? 'the worker\'s deadline' : `the worker's state ${failure.state}`);
  const why = at?.phase === WAIT_PHASE ? `waited for the built output: the worker was ended while it waited (${guard})` : failure.state === 'timeout' ? `the worker was ended (${guard})` : `the worker ended (${guard})`;
  return { ...row, realAttempt: { ...row.realAttempt, stop: `${row.realAttempt.stop ?? 'the worker ended before the second attempt did'}: ${why}`, why: at?.phase === WAIT_PHASE ? 'waited for the built output' : failure.state === 'timeout' ? 'the worker was ended' : 'the worker ended' } };
}
const attemptState = (task) => { try { return read(path.join(task.folder, 'attempt.json')).state; } catch { return null; } };
export function reconcileTasks(dir, failure = { state: 'lost-worker' }) {
  if (fs.existsSync(path.join(dir, 'terminal.json'))) return read(path.join(dir, 'terminal.json'));
  // A worker that refused its own work (e.g. a snapshot over the cap) names the state; it outranks a bare exit status.
  if (fs.existsSync(path.join(dir, 'worker-refusal.json'))) failure = { ...failure, ...read(path.join(dir, 'worker-refusal.json')) };
  const manifest = read(path.join(dir, 'tasks.json')), ledger = read(path.join(dir, 'change.json'));
  const expected = manifest.tasks.map(t => t.id);
  if (new Set(expected).size !== expected.length) throw new Error('duplicate task identity');
  const rows = [], tasks = [];
  // (lane m-built-output, design/built-output.md) where a stopped worker's intake stood (pr.mjs noteProgress): named on the
  // rows of the tasks it never began. LEAN_BREAK=intake-named: not named
  let stood = ''; if (failure.state === 'timeout' && !broken('intake-named')) { try { const at = read(path.join(dir, 'progress.json')); stood = at?.phase && at.phase !== 'units' ? `; the worker was in its ${at.phase} phase${at.file ? `, reading ${at.file}` : ''}` : ''; } catch { stood = ''; } }
  for (const task of manifest.tasks) {
    let row, artifact, state = failure.state;
    const held = path.join(task.folder, 'held-row.json');
    if (!broken('real-held-rows') && !fs.existsSync(path.join(task.folder, 'completion.json')) && fs.existsSync(held)) { try { commitArtifact(dir, task.id, heldWhy(read(held), failure, dir)); } catch { /* the failure row below */ } } // (m-hard-ask) a held first row
    try {
      const completion = read(path.join(task.folder, 'completion.json'));
      const target = path.join(task.folder, 'row.json');
      if (completion.task !== task.id || completion.attemptId !== task.attemptId || completion.artifact.path !== target) throw new Error('invalid completion identity');
      if (hash(fs.readFileSync(target)) !== completion.artifact.sha256) throw new Error('artifact hash mismatch');
      row = read(target);
      if (row.file !== task.file || row.unit !== task.unit || !Array.isArray(row.lines) || !row.coverage || row.coverage === 'pending') throw new Error('incomplete row');
      artifact = completion.artifact; state = 'done';
    } catch (e) {
      if (e.code !== 'ENOENT') state = 'incomplete-artifact';
      // (lane hs-speed-units, design/hs-speed-units.md) a task the worker never started, when its deadline stopped it, was
      // not reached in the run's time: skipped:budget, as a unit past the time budget is, naming the stop; only a task in
      // flight at the stop (started, no receipt) was stopped (failed:timeout). Before, every unfinished task of a killed
      // worker read failed:timeout, the units it never began among them. LEAN_BREAK=hs-speed-unstarted: failed:<state>
      const unstarted = state === 'timeout' && failure.state === 'timeout' && !broken('hs-speed-unstarted') && attemptState(task) === 'planned';
      row = { file: task.file, unit: task.unit, lines: task.lines, editIds: task.editIds ?? [], caller: task.caller ?? false, verdict: unstarted ? null : 'ASK', coverage: unstarted ? 'skipped:budget' : `failed:${state}`, reason: unstarted ? `not started: the worker was stopped${failure.reason ? ` (${failure.reason})` : ''}${stood}` : failure.reason && state === failure.state ? failure.reason : state, advice: [] };
      const output = path.join(task.folder, 'terminal-row.json'); atomicJSON(output, row);
      artifact = { path: output, sha256: hash(fs.readFileSync(output)) };
    }
    const lanes = Object.fromEntries((task.lanes ?? []).map(lane => [lane, state !== 'done' ? state : row.certificate?.lanes?.[lane] || row[`lane${lane}`] ? 'done' : 'not-run']));
    const terminal = { id: task.id, attemptId: task.attemptId, state, artifact, lanes, ...(state !== 'done' ? { worker: failure } : {}) };
    atomicJSON(path.join(task.folder, 'terminal.json'), terminal);
    tasks.push(terminal); if (!row.omitFromReport) rows.push(row);
  }
  const terminal = tasks.map(t => t.id), missing = expected.filter(id => !terminal.includes(id)), unexpected = terminal.filter(id => !expected.includes(id));
  const laneIds = manifest.tasks.flatMap(t => (t.lanes ?? []).map(l => `${t.id}/${l}`));
  const terminalLanes = tasks.flatMap(t => Object.keys(t.lanes).map(l => `${t.id}/${l}`));
  const reconciliation = { expected, terminal, missing, unexpected, lanes: { expected: laneIds, terminal: terminalLanes, complete: laneIds.length === terminalLanes.length && laneIds.every(id => terminalLanes.includes(id)) }, complete: !missing.length && !unexpected.length && new Set(terminal).size === terminal.length };
  const result = { schema: 'lean/terminal-ledger/v1', run: dir, state: tasks.every(t => t.state === 'done') ? 'done' : failure.state, ledger, tasks, rows, reconciliation };
  // Reports are projections of this file. No report writer can remove these outcomes.
  atomicJSON(path.join(dir, 'terminal.json'), result);
  return result;
}
// The worker's deadline, timeoutMs. On the wall clock (the default) a timer kills the worker. Under LEAN_BUDGET_CLOCK=cpu
// with `budget` ({ group, startedMs } of ci/group-clock.mjs; stallSeconds) it is CPU time of the run's process group
// (lane w9bk): read every CPU_POLL_MS, the worker and every process under it are killed past timeoutMs of the group's
// CPU, past FAR_GUARD times timeoutMs of wall (a group that burns no CPU and never ends), or when the group's CPU did
// not advance by STALL_CPU_S in stallSeconds of wall (stalled: no budget it could reach would stop it). The outcome
// names the clock and the guard: `worker-timeout (cpu 2900 s of 2900, wall 1950 s, load 131 on 32 cores)`.
// LEAN_BREAK=budget-clock-worker: the wall timer alone, as before.
// (lane m-hard-ask-declared-wait, design/built-handover.md) a wait the worker declares in its progress (pr.mjs noteProgress:
// phase 'waiting for the built output', `until` its own bound as an instant): the stall guard's clock does not run during it,
// up to that bound; past it the guard reads the group as before. The CPU deadline and the far wall guard are unchanged.
// The two rules of lean (the hand-over's wait of BUILT_WAIT_SECONDS from the start, the stall of STALL_S idle) no longer
// contradict each other. LEAN_BREAK=declared-wait: the stall guard ends a declared wait as any other idle group
export const WAIT_PHASE = 'waiting for the built output';
function declaredWait(dir) { if (broken('declared-wait')) return false; try { const p = read(path.join(dir, 'progress.json')); return p?.phase === WAIT_PHASE && Number.isFinite(p.until) && p.until > Date.now(); } catch { return false; } }
export async function supervise(dir, { command, args, timeoutMs, env = process.env, cwd = dir, budget = null }) {
  const stdout = fs.openSync(path.join(dir, 'worker.stdout.log'), 'wx'), stderr = fs.openSync(path.join(dir, 'worker.stderr.log'), 'wx');
  let child, timedOut = false, stopped = null;
  const cpu = budget && clockKind('budget-clock-worker', env) === 'cpu' ? new GroupClock(budget.group, { startedMs: budget.startedMs ?? Date.now() }) : null;
  const outcome = await new Promise(resolve => {
    child = spawn(command, args, { cwd, env, stdio: ['ignore', stdout, stderr] });
    const timers = [];
    const clear = () => { for (const t of timers) { clearTimeout(t); clearInterval(t); } };
    const wallTimer = (ms) => timers.push(setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, ms));
    const deadlineS = timeoutMs / 1000, stallS = budget?.stallSeconds ?? STALL_S;
    if (!cpu || cpu.sample(true).cpu === null) {
      if (cpu) process.stderr.write('lean: no CPU reading of the process group; the worker deadline is wall-clock on this host\n');
      wallTimer(timeoutMs);
    } else {
      const t0 = Date.now(); let anchor = { cpu: cpu.sample(true).cpu, at: t0 };
      // one stop: the record names the guard, its words the clock's readings; the worker and its whole tree are killed
      const stop = (guard, words) => {
        if (stopped) return;
        const s = cpu.sample(true), at = loadNow();
        stopped = { clock: 'cpu', guard, reason: words(s, at), cpuSeconds: Math.round(s.cpu ?? 0), wallSeconds: Math.round(s.wall), ...at };
        timedOut = true; clear(); killTree(child.pid);
      };
      const spent = (what) => (s, at) => spentWords(what, { cpu: s.cpu, wall: s.wall, budget: Math.round(deadlineS), ...at });
      timers.push(setInterval(() => {
        const s = cpu.sample();
        if (s.cpu === null) { clear(); process.stderr.write('lean: the CPU reading of the process group failed; the worker deadline is wall-clock from here\n'); wallTimer(Math.max(0, timeoutMs - (Date.now() - t0))); return; }
        if (s.cpu >= deadlineS) return stop('cpu', spent('worker-timeout'));
        if (s.cpu - anchor.cpu >= STALL_CPU_S) anchor = { cpu: s.cpu, at: Date.now() };
        // (lane m-hard-ask-declared-wait) a wait the worker declares is no stall, up to its own bound. (the lead, 21 Nov) the
        // clock stops at EVERY poll the declaration holds, read at that poll: moved only once a whole window had passed, the
        // anchor stayed where the wait put it, and a wait that ended between two such polls was judged with its own seconds
        // and the first of the work after it (tests/declared-wait-order.mjs). LEAN_BREAK=declared-wait-poll: as before
        else if ((broken('declared-wait-poll') ? Date.now() - anchor.at >= stallS * 1000 : true) && declaredWait(dir)) anchor = { cpu: s.cpu, at: Date.now() };
        else if (Date.now() - anchor.at >= stallS * 1000) stop('stall', (r, at) => `worker-stalled (cpu ${Math.round(r.cpu - anchor.cpu)} s in ${Math.round((Date.now() - anchor.at) / 1000)} s of wall, under ${STALL_CPU_S} s; cpu ${Math.round(r.cpu)} s of ${Math.round(deadlineS)}, wall ${Math.round(r.wall)} s, load ${Math.round(at.load)} on ${at.cores} cores)`);
      }, Math.min(CPU_POLL_MS, stallS * 1000)));
      timers.push(setTimeout(() => stop('far-wall', spent(`worker-timeout by the far wall guard, ${FAR_GUARD} times the deadline`)), Math.min(2 ** 31 - 1, timeoutMs * FAR_GUARD))); // a longer delay would fire at once (Node's timer limit)
    }
    child.once('spawn', () => atomicJSON(path.join(dir, 'worker.json'), { pid: child.pid, started: new Date().toISOString(), ...(cpu ? { clock: 'cpu', cpuSeconds: deadlineS, farWallDeadline: new Date(Date.now() + timeoutMs * FAR_GUARD).toISOString(), stallSeconds: stallS } : { deadline: new Date(Date.now() + timeoutMs).toISOString() }), timeoutMs }));
    child.once('error', e => { clear(); resolve({ state: 'lost-worker', error: e.code }); });
    // (lane hs-reach-honest) a worker that exited 0 with tasks left wrote no row for them: `unanswered`, never a defect of
    // an artifact it did not write (incomplete-artifact stays the state of a receipt whose row fails its check, above).
    // react#35945's 40 rows of a ledger task the worker's own reading never listed read incomplete-artifact.
    // LEAN_BREAK=hs-unanswered: incomplete-artifact, as before
    child.once('exit', (code, signal) => { clear(); resolve({ state: timedOut ? 'timeout' : code === 0 ? (broken('hs-unanswered') ? 'incomplete-artifact' : 'unanswered') : 'crash', exit: code, signal, ...(stopped ?? {}) }); });
  });
  fs.closeSync(stdout); fs.closeSync(stderr);
  const err = fs.readFileSync(path.join(dir, 'worker.stderr.log'), 'utf8');
  // (lane m-speed, design/memory-stop.md) a worker the engine stopped at its heap limit (SIGABRT with V8's 'Allocation
  // failed - JavaScript heap out of memory'): state `memory`, so every task it left reads failed:memory, not failed:crash.
  // LEAN_BREAK=memory-stop: crash, as before
  if (outcome.state === 'crash' && !broken('memory-stop') && outcome.signal === 'SIGABRT' && RUNTIME_MESSAGES.heapExhausted.test(err.slice(-20000))) { outcome.state = 'memory'; outcome.reason = `stopped on memory: the lean worker passed its heap limit (${(err.split('\n').find((l) => RUNTIME_MESSAGES.fatalLine.test(l)) ?? '').trim().slice(0, 200)})`; }
  // (lane m-speed, design/memory-stop.md) the ledger worker's last words are kept: its last line naming an error (V8's
  // FATAL ERROR, an Error, lean's own `lean: ` line) and the last 4,000 characters of its stderr go into worker-exit.json,
  // and a crash's rows say the line (`crash: <line>`). The checker keeps only the last 600 characters of lean's stderr,
  // which lost the heap report of n8n#41845, #41881, #42251 and #42505 (157 rows, 12 files).
  // LEAN_BREAK=ledger-last-words: a crash's rows read `crash`, as before
  if (outcome.exit !== 0 && !broken('ledger-last-words')) {
    const lines = err.split('\n').map((l) => l.trim()).filter(Boolean);
    const report = [...lines].reverse().find((l) => /FATAL ERROR|^lean: |\b\w*Error\b[:\s]/.test(l)) ?? null;
    outcome.lastWords = report ? report.slice(0, 300) : null; outcome.tail = err.slice(-4000);
    if (outcome.state === 'crash' && report && !outcome.reason) outcome.reason = `crash: ${report.slice(0, 300)}`;
  }
  atomicJSON(path.join(dir, 'worker-exit.json'), outcome);
  // (lane m-speed) LEAN_UNIT_TRACE_DIR, a measuring aid off by default: with LEAN_UNIT_TRACE=1 the worker's per-unit trace
  // lines (`lean unit-trace`, `lean new-unit-trace`, `lean unit-lap`: exec/run.mjs, exec/new-unit.mjs, pr.mjs) are kept whole in
  // <LEAN_UNIT_TRACE_DIR>/<run>.trace.jsonl, after one first line naming the run, its ledger, its start and its exit
  if (env.LEAN_UNIT_TRACE === '1' && env.LEAN_UNIT_TRACE_DIR) {
    try {
      let ledger = {}; try { ledger = Object.fromEntries(Object.entries(read(path.join(dir, 'change.json'))).filter(([, v]) => typeof v === 'string' && v.length <= 200)); } catch { ledger = {}; }
      let started = null; try { started = read(path.join(dir, 'worker.json')).started ?? null; } catch { started = null; }
      const lines = err.split('\n').filter((l) => /^lean ((new-)?unit-trace|unit-lap) \{/.test(l)).map((l) => JSON.stringify({ kind: l.startsWith('lean new-unit-trace') ? 'new-unit' : l.startsWith('lean unit-lap') ? 'lap' : 'pair', ...JSON.parse(l.slice(l.indexOf('{'))) }));
      fs.mkdirSync(env.LEAN_UNIT_TRACE_DIR, { recursive: true });
      fs.writeFileSync(path.join(env.LEAN_UNIT_TRACE_DIR, `${path.basename(dir)}.trace.jsonl`), [JSON.stringify({ run: dir, ledger, started, ended: new Date().toISOString(), exit: outcome, units: lines.length }), ...lines].join('\n') + '\n');
    } catch (e) { process.stderr.write(`lean: the unit trace was not kept: ${e.code ?? e.message}\n`); }
  }
  if (err) process.stderr.write(err);
  if (outcome.exit !== 0) console.error(`lean worker: ${outcome.state}; exit ${outcome.exit ?? 'none'}; signal ${outcome.signal ?? 'none'}; ${dir}`);
  return reconcileTasks(dir, outcome);
}

// Materialize only tracked source/configuration files, from the requested tree, inside the private run.
// The checkout is read-only; package installations are never performed. A node_modules link is read-only input.
// The snapshot is the only large part of a run folder; past this many bytes it is refused before a byte is written.
export const SNAPSHOT_CAP_BYTES = 2 * 1024 ** 3;
export function materializeSources({ repo, head, dir, sensitivePath, capBytes = SNAPSHOT_CAP_BYTES }) {
  const runGit = args => {
    const r = spawnSync('git', ['-C', repo, ...args], { maxBuffer: 1 << 28 });
    if (r.status !== 0) throw new Error(`snapshot git exit ${r.status}: ${r.stderr}`);
    return r.stdout;
  };
  // WORKTREE means the tracked working tree, which is the index's path set (a staged added file included), the same
  // universe `git diff <base>` reads for the change frame. A commit means that commit's tree.
  const listing = head === 'WORKTREE'
    ? runGit(['ls-files', '-s', '-z']).toString().split('\0').filter(Boolean).map(line => {
      const tab = line.indexOf('\t'), [mode, oid] = line.slice(0, tab).split(' '); return { mode, type: mode === '160000' ? 'commit' : 'blob', oid, file: line.slice(tab + 1) };
    })
    : runGit(['ls-tree', '-r', '-z', head]).toString().split('\0').filter(Boolean).map(line => {
      const tab = line.indexOf('\t'), [mode, type, oid] = line.slice(0, tab).split(' '); return { mode, type, oid, file: line.slice(tab + 1) };
    });
  // (lane r3-entry, design/entry-collect.md) the file names the package.json scripts write: a page a test script opens is read
  // from the snapshot. The manifests' text from the requested tree, read once
  const scriptWords = (() => { if (broken('entry-collect')) return new Set(); const out = new Set(); for (const e of listing) { if (!/(?:^|\/)package\.json$/.test(e.file) || e.type !== 'blob') continue; let text = null; try { text = head === 'WORKTREE' ? fs.readFileSync(path.join(repo, e.file), 'utf8') : runGit(['cat-file', 'blob', e.oid]).toString(); } catch { text = null; } let pj = null; try { pj = JSON.parse(text); } catch { pj = null; } for (const v of Object.values(pj?.scripts ?? {})) if (typeof v === 'string') for (const m of v.matchAll(/[\w./-]+\.html?\b/gi)) out.add(path.posix.basename(m[0]).toLowerCase()); } return out; })();
  const scriptNamed = (file) => scriptWords.has(path.posix.basename(file).toLowerCase());
  const seen = new Set(); // an unmerged path has one index entry per stage; it is copied once
  const entries = listing.filter(e => !seen.has(e.file) && seen.add(e.file)).filter(e => e.type === 'blob' && /^100/.test(e.mode) && !sensitivePath(e.file)
    && (/\.[cm]?[jt]sx?$/.test(e.file) || /(?:^|\/)(?:package|tsconfig[^/]*)\.json$/.test(e.file) || /(?:^|\/)\.lean\/values\.json$/.test(e.file) // the root values file and each nearer one a unit reads (findValues)
      || (!broken('snapshot-workspace') && /(?:^|\/)pnpm-workspace\.yaml$/.test(e.file)) // (lane w9cr) the workspace a tsconfig's `extends` and the imports resolve through (common.mjs workspacePaths): without it a package's options read as TypeScript's defaults (target ES5)
      || (!broken('hs-ignored-output') && /(?:^|\/)\.gitignore$/.test(e.file))
      || (!broken('test-placement') && /(?:^|\/)(?:\.mocharc\.(?:jsonc?|ya?ml)|jest\.config\.json)$/.test(e.file)) // (m-hard-ask, design/test-placement.md) a runner's data config: the selection the writer reads
      || (!broken('entry-collect') && /\.html?$/i.test(e.file) && scriptNamed(e.file)))); // (lane hs-cov-load, design/hs-cov-load.md rule G) the paths the repository says a build writes (world.mjs ignoredOutput); (lane r3-entry) a page a package.json script names by its file name (exec/new-tests.mjs entryCollected reads it)
  // Sizes first: the cap is checked against the whole snapshot, so a refused snapshot leaves nothing half written.
  if (head === 'WORKTREE') for (const e of entries) {
    const src = path.join(repo, e.file);
    e.size = fs.existsSync(src) && fs.lstatSync(src).isFile() ? fs.statSync(src).size : null;
  } else if (entries.length) {
    const r = spawnSync('git', ['-C', repo, 'cat-file', '--batch-check'], { input: entries.map(e => e.oid).join('\n') + '\n', maxBuffer: 1 << 28 });
    if (r.status !== 0) throw new Error(`snapshot cat-file exit ${r.status}: ${r.stderr}`);
    r.stdout.toString().trim().split('\n').forEach((line, i) => { entries[i].size = Number(line.split(' ')[2]); });
  }
  const bytes = entries.reduce((n, e) => n + (e.size ?? 0), 0);
  if (bytes > capBytes) throw Object.assign(new Error(`source snapshot of ${bytes} bytes exceeds the cap of ${capBytes}`), { code: 'SNAPSHOT_CAP', bytes, cap: capBytes });
  fs.mkdirSync(dir, { recursive: true });
  const files = [];
  const record = (e, data) => files.push({ file: e.file, bytes: data.length, sha256: hash(data) });
  if (head === 'WORKTREE') {
    for (const e of entries) {
      const src = path.join(repo, e.file);
      if (e.size == null) continue;
      const data = fs.readFileSync(src);
      const target = path.join(dir, e.file); fs.mkdirSync(path.dirname(target), { recursive: true }); fs.writeFileSync(target, data); record(e, data);
    }
  } else if (entries.length) {
    const r = spawnSync('git', ['-C', repo, 'cat-file', '--batch'], { input: entries.map(e => e.oid).join('\n') + '\n', maxBuffer: 1 << 30 });
    if (r.status !== 0) throw new Error(`snapshot cat-file exit ${r.status}: ${r.stderr}`);
    let pos = 0;
    for (const e of entries) {
      const end = r.stdout.indexOf(10, pos), header = r.stdout.subarray(pos, end).toString().split(' '), size = Number(header[2]);
      if (header[0] !== e.oid || header[1] !== 'blob' || !Number.isSafeInteger(size)) throw new Error('invalid snapshot blob');
      const target = path.join(dir, e.file); fs.mkdirSync(path.dirname(target), { recursive: true });
      const data = r.stdout.subarray(end + 1, end + 1 + size);
      fs.writeFileSync(target, data); record(e, data); pos = end + size + 2;
    }
  }
  // (lane r3-snapshot, design/snapshot-data.md) every tracked file a module of the snapshot requires or imports by a relative
  // path that the copy above left out: a data file the loaders read (.json, read by require and by an import of JSON;
  // `require('./x')` may be ./x.json too, as Node resolves it). Read off the copied modules' own text (string literals of
  // require, import, export-from and import()), from the requested tree, under the same cap. Another kind a relative
  // specifier names (a stylesheet, an image, a .wasm) is an asset the loaders answer with a fake, never a file read.
  // LEAN_BREAK=snapshot-data: code and configuration alone, as before
  if (!broken('snapshot-data')) {
    const have = new Set(entries.map((e) => e.file)), byFile = new Map(listing.filter((e) => e.type === 'blob' && /^100/.test(e.mode) && !sensitivePath(e.file)).map((e) => [e.file, e]));
    const SPEC = /(?:\brequire\s*\(\s*|\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(\.{1,2}\/[^'"\n]+)\1/g;
    const want = new Map();
    for (const e of entries) {
      if (!/\.[cm]?[jt]sx?$/.test(e.file)) continue;
      let text; try { text = fs.readFileSync(path.join(dir, e.file), 'utf8'); } catch { continue; }
      for (const m of text.matchAll(SPEC)) {
        const rel = path.posix.normalize(path.posix.join(path.posix.dirname(e.file), m[2]));
        if (rel.startsWith('..')) continue;
        for (const c of /\.json$/i.test(rel) ? [rel] : path.posix.extname(rel) ? [] : [`${rel}.json`, `${rel}/index.json`]) {
          const t = byFile.get(c); if (t && !have.has(c) && !want.has(c)) want.set(c, t);
        }
      }
    }
    const extra = [...want.values()];
    if (extra.length) {
      const sizes = head === 'WORKTREE' ? extra.map((e) => { const src = path.join(repo, e.file); return fs.existsSync(src) ? fs.statSync(src).size : 0; }) : (() => { const r = spawnSync('git', ['-C', repo, 'cat-file', '--batch-check'], { input: extra.map((e) => e.oid).join('\n') + '\n', maxBuffer: 1 << 28 }); if (r.status !== 0) throw new Error(`snapshot cat-file exit ${r.status}: ${r.stderr}`); return r.stdout.toString().trim().split('\n').map((l) => Number(l.split(' ')[2])); })();
      const more = sizes.reduce((n, x) => n + (x || 0), 0);
      if (bytes + more > capBytes) throw Object.assign(new Error(`source snapshot of ${bytes + more} bytes exceeds the cap of ${capBytes}`), { code: 'SNAPSHOT_CAP', bytes: bytes + more, cap: capBytes });
      if (head === 'WORKTREE') for (const e of extra) { const src = path.join(repo, e.file); if (!fs.existsSync(src)) continue; const data = fs.readFileSync(src); const target = path.join(dir, e.file); fs.mkdirSync(path.dirname(target), { recursive: true }); fs.writeFileSync(target, data); record(e, data); }
      else {
        const r = spawnSync('git', ['-C', repo, 'cat-file', '--batch'], { input: extra.map((e) => e.oid).join('\n') + '\n', maxBuffer: 1 << 30 });
        if (r.status !== 0) throw new Error(`snapshot cat-file exit ${r.status}: ${r.stderr}`);
        let pos = 0;
        for (const e of extra) {
          const end = r.stdout.indexOf(10, pos), header = r.stdout.subarray(pos, end).toString().split(' '), size = Number(header[2]);
          if (header[0] !== e.oid || header[1] !== 'blob' || !Number.isSafeInteger(size)) throw new Error('invalid snapshot blob');
          const target = path.join(dir, e.file); fs.mkdirSync(path.dirname(target), { recursive: true });
          const data = r.stdout.subarray(end + 1, end + 1 + size); fs.writeFileSync(target, data); record(e, data); pos = end + size + 2;
        }
      }
    }
  }
  for (const parent of new Set(['', ...entries.filter(e => /(?:^|\/)package\.json$/.test(e.file)).map(e => path.dirname(e.file))])) {
    const modules = path.join(repo, parent, 'node_modules'), target = path.join(dir, parent, 'node_modules');
    if (fs.existsSync(modules) && !fs.existsSync(target)) { fs.mkdirSync(path.dirname(target), { recursive: true }); fs.symlinkSync(modules, target, 'dir'); }
  }
  // (lane hs-cov-load, design/hs-cov-load.md rule G) the snapshot's root, as `.git` marks a checkout's (world.mjs
  // ignoredOutput reads the repository's .gitignore files from there down; a sandboxed worker reads nothing outside it)
  if (!broken('hs-ignored-output')) fs.writeFileSync(path.join(dir, '.lean-snapshot'), '');
  // The hash list outlives the snapshot, which is deleted once every task is terminal.
  atomicJSON(path.join(path.dirname(dir), 'sources.json'), { repo, head, bytes, files });
  return dir;
}
