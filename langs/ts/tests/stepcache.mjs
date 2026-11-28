// The step cache (the owner's rule, 29 Oct: the tests run as fast as possible on merges). A command the suite runs is
// cached by the content it depends on: the program and its arguments (temporary and repository paths normalised), the
// content of every file it reads (a Dafny file with every file it includes), the environment it is given, and a producer hash over lean's own sources (every .mjs,
// .json, .py and .d.ts under langs/ts except tests, design, audit and vendor, plus spec/ and the pinned TypeScript); a
// Dafny verification by the theorem text, the Dafny version and the version of the Z3 it is given (solve/z3.mjs: a
// result proved under one Z3 is not replayed under another). A hit returns the stored result and rewrites the
// files the command wrote. A result that may change on a rerun (a timeout, a bound hit, a harness error, a killed
// process, a missing output) is never stored. LEAN_STEP_CACHE=0 turns it off; LEAN_STEP_CACHE_DIR moves it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { z3Binary } from '../solve/z3.mjs';
import { broken } from '../break.mjs'; // step-cache-sweep's switch
import { VERDICT_KEY_NAMES } from '../exec/run-settings.mjs'; // (lane m-merge-lean-key-names) the names file's keyed names
import { dafnyWallCapMs } from './pool.mjs'; // `dafny --version` runs no solver: spawnSync's own timeout kills all it started

export const CACHE_DIR = process.env.LEAN_STEP_CACHE_DIR || path.join(process.env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache'), 'lean', 'steps');
export const stepCacheOn = process.env.LEAN_STEP_CACHE !== '0';
// (lane m-merge-lean, design/step-cache-age.md) the bound: when a run of the suite ends (tests/run.mjs), an entry of
// another producer that no run has read or written for this long is removed (sweepStepCache). 24 hours: the longest
// suite run saved on machine 1 took 1543 s (about 26 minutes), so an entry a run still in progress may read again is
// always younger than this; a lean that has not run for a day starts its steps again, never an old answer.
export const STEP_CACHE_MAX_AGE_MS = 24 * 3600 * 1000;
const sha = (s) => createHash('sha256').update(s).digest('hex');
const producers = new Map();
// the sources that can change what a command answers, hashed once per process and per kind: 'exec' is lane B's runner
// (exec/, the shared readers it imports, the pinned TypeScript), 'translate' the proof lane's translator and lint,
// 'spec' the theorem generator, 'all' every one of them (check.mjs runs both lanes). A translator change must not
// rerun a thousand sandbox runs, and a runner change must not re-verify a thousand theorems.
export function producerHash(root, kind = 'all') {
  if (producers.has(kind)) return producers.get(kind);
  const files = [];
  const skip = new Set(['tests', 'design', 'audit', 'vendor', 'node_modules', '.lean']);
  const walk = (dir) => { if (!fs.existsSync(dir)) return; for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) { if (!skip.has(e.name) && !e.name.startsWith('.')) walk(p); } else if (/\.(mjs|json|py|d\.ts)$/.test(e.name)) files.push(p); } };
  const ts = path.join(root, 'langs/ts');
  const top = () => { for (const e of fs.readdirSync(ts, { withFileTypes: true })) if (e.isFile() && /\.(mjs|json|d\.ts)$/.test(e.name) && !/^(census|census-env|pr|lower)\.mjs$/.test(e.name)) files.push(path.join(ts, e.name)); }; // the shared readers (common, patch, handlers, readings, ...)
  if (kind === 'exec' || kind === 'all') { walk(path.join(ts, 'exec')); top(); }
  if (kind === 'translate' || kind === 'all') { walk(path.join(ts, 'translate')); walk(path.join(ts, 'lint')); top(); files.push(path.join(ts, 'lower.mjs')); }
  if (kind === 'spec' || kind === 'all') walk(path.join(root, 'spec'));
  if (kind === 'all') for (const d of fs.readdirSync(ts, { withFileTypes: true })) if (d.isDirectory() && !skip.has(d.name) && !d.name.startsWith('.') && !['exec', 'translate', 'lint'].includes(d.name)) walk(path.join(ts, d.name));
  const tsLib = path.join(ts, 'vendor/typescript/lib/typescript.js'); if (fs.existsSync(tsLib)) files.push(tsLib);
  const h = createHash('sha256');
  for (const f of [...new Set(files)].sort()) if (fs.existsSync(f)) h.update(path.relative(root, f)).update('\0').update(fs.readFileSync(f)).update('\0');
  const digest = h.digest('hex'); producers.set(kind, digest); return digest;
}
// which sources a command depends on, read off the command line
export function producerKind(cmd, args) {
  const text = args.join(' ');
  if (cmd === 'dafny') return 'dafny';
  if (cmd === 'python3' && /spec\/theorem\.py/.test(text)) return 'spec';
  if (/exec\/run\.mjs/.test(text)) return 'exec';
  if (/translate\/translate\.mjs/.test(text)) return 'translate';
  return 'all';
}
let dafnyVersion = null;
export const dafnyVersionString = () => dafnyVersion ??= (spawnSync('dafny', ['--version'], { encoding: 'utf8', timeout: dafnyWallCapMs([]), killSignal: 'SIGKILL' }).stdout ?? '').trim() || 'dafny version unknown';
// `wall cap <N> s exceeded`: a child or a check's own Dafny killed at its wall cap (exec/capped.mjs), tried again next run
const UNSTABLE = /timed out|out of resource|spin-bound|__timeout__|harness timeout|ASK:harness|"harness":|killed \(|wall cap [\d.]+ s exceeded|ENOSPC|EAGAIN/i;
// (lane m-speed, design/witness-control.md) a verdict that rests on a witness nobody showed stable is not stored either: a
// witness the control could not replay or did not run (control "not replayable", "inconclusive", "unchecked", "not run"),
// one whose input ran no changed statement (its note), a result held past a stop of the unit's bound
// (stoppedPastWitness, held.before) and a memory stop. platform_extends' label WITNESS (a parent that could not construct
// its class in one process, its input running no changed line) was stored once and served to every rerun.
// LEAN_STEP_CACHE_WITNESS=off: stored as before (tests/step-cache-witness.mjs --break)
const UNCHECKED = /"control":\s*"(?:not replayable|inconclusive|unchecked|not run[^"]*)"|"note":\s*"the witnessing input ran no changed statement|"stoppedPastWitness":|"held":\s*\{\s*"before"|stopped on memory/;
// a result that rests on lean's OWN failure says nothing of the program under check: lane B's ASK "lean's own code
// threw ..." (exec/run.mjs: an error raised inside the runner, not by the program) is not stored, so one process's
// fault is not served to every rerun. LEAN_STEP_CACHE_OWN_FAULT=off: stored as before (tests/step-cache-own-fault.mjs
// --break)
const OWN_FAULT = /lean's own code threw/;
const unstable = (t) => UNSTABLE.test(t) || (process.env.LEAN_STEP_CACHE_WITNESS !== 'off' && UNCHECKED.test(t)) || (process.env.LEAN_STEP_CACHE_OWN_FAULT !== 'off' && OWN_FAULT.test(t));
// an entry stored before one of these rules held is read by today's rules: one they would not store is a miss, the
// step runs again and its fresh result takes the entry's place when it is stable
const servable = (e) => !unstable(String(e.stdout ?? '') + String(e.stderr ?? '')) && Object.values(e.outs ?? {}).every((c) => !unstable(String(c)));
// the files a command reads, a Dafny file's includes added after it, transitively (a path relative to the including
// file's folder, as Dafny and theorem.py resolve it): the text a .dfy means is its own and its includes' (a translation's
// .pre.dfy prelude), so a changed prelude is a changed input
const INCLUDE = /^include\s+"([^"]+)"\s*$/gm;
function withIncludes(files) {
  const out = [], seen = new Set();
  const visit = (f) => {
    const key = path.resolve(f); if (seen.has(key)) return; seen.add(key); out.push(f);
    if (!f.endsWith('.dfy')) return;
    let text; try { text = fs.readFileSync(f, 'utf8'); } catch { return; } // a missing input is keyed as missing by the caller
    for (const m of text.matchAll(INCLUDE)) visit(path.resolve(path.dirname(f), m[1]));
  };
  files.forEach(visit);
  return out;
}
let hits = 0, misses = 0, stored = 0;
export const stepCacheStats = () => ({ on: stepCacheOn, hits, misses, stored, dir: CACHE_DIR });
// the switches a step inherits from the suite's own environment that change what a producer does: LEAN_BREAK (amendment
// A6: a --break run removes the mechanism it names), LEAN_LIBRARY_FAKES (lane B's library fakes off) and LEAN_WITHDRAW
// (a reading withdrawn by name). A step under one of them is another step (tests/step-cache-break.mjs);
// LEAN_STEP_CACHE_INHERITED=off is that test's --break
const PRODUCER_SWITCHES = ['LEAN_BREAK', 'LEAN_LIBRARY_FAKES', 'LEAN_WITHDRAW'];
// the key of one command, and the stored entry when there is one (a hit); shared by the sync and the async runner
// the environment variables that change what a command answers, inherited from the suite's own environment: part of
// the key, so a run with the input search (LEAN_SEARCH, exec/search.mjs) never replays one without it, nor one with the
// world search off (LEAN_WORLD_SEARCH=0, exec/search.mjs searchWorld) one with it on
const ANSWER_ENV = ['LEAN_SEARCH', 'LEAN_SEARCH_BREAK', 'LEAN_WORLD_SEARCH'];
export const ANSWER_SETTINGS = ANSWER_ENV;
// (lane m-merge-lean-cache-key) every other setting a step inherits that changes what it answers: in the key when it is
// set and not empty (`settings`), so a key without them is the key it was. A run under LEAN_FAKES=recording stored
// entries a run without it was served (fake_url's default rows were the recording proxy's). The one list a new setting
// joins, or NOT_ROW_SETTINGS with its reason; tests/step-cache-settings.mjs fails on a setting name lean's producer
// sources hold that is in neither. LEAN_STEP_CACHE_SETTINGS=off: the key as before (that test's --break)
export const ROW_SETTINGS = [
  ...PRODUCER_SWITCHES, // keyed as before, in `inherited`
  // the modes of the run: the fakes, the network, the reach families, the world, the tiers and readings on or off
  'LEAN_FAKES', 'LEAN_NET', 'LEAN_REACH', 'LEAN_WORLD', 'LEAN_CHANGED', 'LEAN_CALLBACK_RESULT', 'LEAN_ADDED_SOURCES', 'LEAN_LATE_SKIP', 'LEAN_NEW_UNIT_OBSERVE',
  'LEAN_COMPONENT_MODULES', 'LEAN_STYLE_TEST_FAULT', // (m-hard-ask, design/style-child.md) the stylesheet child's compiler folder, and its test's injected spin: both change a style row
  'LEAN_WITNESS_KEEP_UNREPLAYABLE', 'LEAN_FAITHFUL_STRICT', 'LEAN_FP_CROSS', 'LEAN_PIN', 'LEAN_INSTALLED_PACKAGES', 'LEAN_RECORD_CPU',
  'LEAN_COMPILED_GRAPH_VERIFY', 'LEAN_REAL_ATTEMPT', 'LEAN_PROVISIONAL_VARIANT', 'LEAN_CONFORMANCE', 'LEAN_PAIRS',
  // the tables and stores a step reads by name
  'LEAN_LIBRARY_TABLE', 'LEAN_DECORATOR_TABLE', 'LEAN_DECORATOR_FIXTURES', 'LEAN_RECORDED_CALLS', 'LEAN_READING_STORE', 'LEAN_Z3',
  // the bounds and clocks
  'LEAN_HEAP_WORK', 'LEAN_TYPED_CHECK_CHARS', 'LEAN_RECORD_MAX_FILE_BYTES', 'LEAN_REAL_CPU_SECONDS', 'LEAN_WORKER_HEAP_MB', 'LEAN_BUILT_WAIT_SECONDS', 'LEAN_BUDGET_CLOCK', 'LEAN_COMPLETING_FLOOR', // (lane m-catch-deleted-change, design/completing-floor.md) the floor of completing inputs changes a bounded pass
  // the platform's own: the time zone, the locale, node's flags
  'TZ', 'LC_ALL', 'LANG', 'NODE_OPTIONS',
  // a fault a test injects
  'LEAN_LEDGER_TEST_FAULT', 'LEAN_WORKER_CRASH_TEST', 'LEAN_TEST_INJECT', 'LEAN_HELD_TEST',
  // (22 Nov) the injected clocks and stops of the tests: the counted test clock (ci/group-clock.mjs), the injected cut
  // (exec/run.mjs injectedCut), the injected phase stop (exec/run.mjs), the supervisor's stall window (pr.mjs)
  'LEAN_TEST_CLOCK', 'LEAN_TEST_CLOCK_CUT', 'LEAN_PHASE_KEEPS_TEST', 'LEAN_STALL_SECONDS',
  'LEAN_SHARE_TEST', // (the lead, 24 Nov) the unit share's injected first-pass cut (exec/run.mjs, tests/unit-share.mjs): it changes rows
  'LEAN_MEASURE_SEARCH', // (lane h28-suite) the search's measuring aid (design/search-trace.md): it writes the tries and notes into the rows
];
export const NOT_ROW_SETTINGS = {
  LEAN_BREAK_TRACE: 'a file the consulted switches are written to', LEAN_MEM_TRACE: 'a memory measuring aid', LEAN_MEM_TRACE_EVERY: 'a memory measuring aid',
  LEAN_MEASURE_RECIPES: 'a measuring aid: each input\'s argument recipes appended to a file (design/one-argument.md: it changes no verdict)', LEAN_MEM_PROBE: 'a memory measuring aid', LEAN_MEM_SNAPSHOT: 'a heap snapshot file', LEAN_PHASE_CLOCK: 'a phase timing aid', LEAN_UNIT_TRACE: 'a per-unit trace aid',
  LEAN_UNIT_TRACE_DIR: 'the per-unit trace folder', LEAN_RUNNER_DEBUG: 'debug lines on stderr', LEAN_RUNNER_DEBUG_SECONDS: 'debug lines on stderr', LEAN_HUNK_DEBUG: 'debug lines on stderr',
  LEAN_SEARCH_LOG: 'debug lines on stderr', LEAN_CONFORMANCE_DEBUG: 'debug lines on stderr',
  LEAN_CACHE_DIR: 'where the lowering cache is (keyed by its own content)', LEAN_CACHE: 'the lowering cache on or off (keyed by its own content)',
  XDG_CACHE_HOME: 'where the caches are', HOME: 'where the caches are; a member name in a comment of new-unit.mjs',
  LEAN_LIBRARY_CASES: 'a folder defects are written out to', LEAN_RECORD_OUT: 'the folder the recorder writes to, in the step\'s own env',
  LEAN_PR: 'the pull request number of a CI comment, no step', LEAN_WALK_SUPERVISOR: 'the supervisor\'s process id a census walk checks, no step',
  LEAN_CPU_BASELINE: 'measured once per suite run (the CPU rate); keyed, no entry would be read again; a result that hit a bound is not stored (UNSTABLE)',
  PATH: 'where tools are found: Z3 is keyed by its version for a verification (producerOf), node by the version of the node the step runs (nodeVersionOf); git is read by pr.mjs, whose pull-request pairs run outside this cache (tests/pr-pair.mjs), and by exec/sandbox-list.mjs only for a repository and a commit, which no cached step passes',
  LEAN_CHECKS: 'a constant of common.mjs', LEAN_CODE: 'a constant of fake.mjs', LEAN_DIR: 'a constant of fake.mjs', LEAN_NAMES: 'a constant of new-test.mjs',
  LEAN_NUMBER_DTS: 'a constant of common.mjs', LEAN_TS_DIR: 'a constant of run.mjs', LEAN_OWN_DIR: 'a constant of new-unit.mjs', LEAN_HARNESS_WALL_GUARD: 'an error code of new-unit.mjs',
  LEAN_FAKE_PROBE: 'a name in a fake\'s own test', MODE: 'a name in a fake\'s own test', N: 'a name in a fake\'s own test',
  NAME: 'a name in a comment', K: 'a name in a comment', X: 'a name in a comment',
};
// (lane m-merge-lean-cache-key) the node a step runs: `node` as PATH finds it (its --version, once per process) or this
// process's own; a node change can change rows. Under LEAN_STEP_CACHE_SETTINGS=off: not keyed, as before
let pathNode = null;
const nodeVersionOf = (cmd) => (process.env.LEAN_STEP_CACHE_SETTINGS === 'off' ? null : cmd === process.execPath ? process.version : cmd === 'node' ? (pathNode ??= (spawnSync('node', ['--version'], { encoding: 'utf8', timeout: 20000 }).stdout ?? '').trim() || 'node version unknown') : null);
// (lane m-merge-lean-key-names, the lead's ruling of 23 Nov) the names ROW_SETTINGS lists and every keyed name of
// exec/env-names.json (VERDICT_KEY_NAMES), once each: a changesVerdict name never stays out because no list names it
export const KEYED_SETTINGS = () => [...new Set([...ROW_SETTINGS, ...(broken('key-names') ? [] : VERDICT_KEY_NAMES)])];
const settingsKeyed = () => (process.env.LEAN_STEP_CACHE_SETTINGS === 'off' ? {} : Object.fromEntries(KEYED_SETTINGS().filter((k) => !PRODUCER_SWITCHES.includes(k) && process.env[k] !== undefined && process.env[k] !== '').sort().map((k) => [k, process.env[k]])));
const answerEnv = () => Object.fromEntries(ANSWER_ENV.filter((k) => process.env[k] !== undefined).map((k) => [k, process.env[k]]));
function lookup(cmd, args, { root, files = [], outs = [], env = null, normalise = [] }) {
  const norm = (s) => normalise.reduce((t, [from, to]) => (from ? t.split(from).join(to) : t), String(s));
  const denorm = (s) => normalise.reduce((t, [from, to]) => (from ? t.split(to).join(from) : t), String(s)); // a stored output names this run's paths again: a result replayed in another checkout or temp folder must point at that checkout (the witness-lines check compares the site's file to the pair's)
  const inputs = withIncludes(files).map((f) => { try { return [norm(f), sha(fs.readFileSync(f))]; } catch { return [norm(f), null]; } });
  if (env) for (const v of Object.values(env)) { if (typeof v === 'string' && fs.existsSync(v) && fs.statSync(v).isFile()) inputs.push([norm(v), sha(fs.readFileSync(v))]); } // a table or fixture named by the environment
  const kind = producerKind(cmd, args);
  const inherited = Object.fromEntries(PRODUCER_SWITCHES.filter((k) => process.env.LEAN_STEP_CACHE_INHERITED !== 'off' && process.env[k] !== undefined).map((k) => [k, process.env[k]])); // keyed only when set: a key without them is the key it was
  const keyObj = { v: 2, cmd, args: args.map(norm), env: { ...answerEnv(), ...(env ?? {}) }, ...(Object.keys(inherited).length ? { inherited } : {}), ...((st) => (Object.keys(st).length ? { settings: st } : {}))(settingsKeyed()), ...((nv) => (nv ? { node: nv } : {}))(nodeVersionOf(cmd)), inputs, kind, producer: producerOf(root, kind) }; // v2: outputs stored normalised
  const key = sha(JSON.stringify(keyObj)), file = path.join(CACHE_DIR, key.slice(0, 2), key + '.json');
  const step = { norm, denorm, keyObj, key, file, outs };
  try {
    const e = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (e.key === key && e.digest === sha(JSON.stringify(e.outs)) && servable(e)) {
      for (const [rel, content] of Object.entries(e.outs)) { const p = outs.find((o) => norm(o) === rel); if (p) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, denorm(content)); } }
      if (!broken('step-cache-sweep')) { const now = new Date(); try { fs.utimesSync(file, now, now); } catch (err) { console.error(`step cache touch ${err.code ?? err.message}: ${file}`); } } // a hit makes its entry young (the bound counts from the last use)
      hits++; return { step, hit: { status: e.status, stdout: denorm(e.stdout), stderr: denorm(e.stderr), signal: null, cached: true } };
    }
  } catch (err) { if (err.code && err.code !== 'ENOENT') console.error(`step cache read ${err.code}: ${file}`); }
  return { step, hit: null };
}
// the producer a key holds for a kind of step: the Dafny and Z3 versions for a verification, else the hash of lean's sources
const producerOf = (root, kind) => (kind === 'dafny' ? `${dafnyVersionString()} with ${z3Binary().version ?? z3Binary().source}` : producerHash(root, kind));
// the bound, at a run's end: every entry no run has read or written for STEP_CACHE_MAX_AGE_MS is removed unless its
// producer is this lean's own for its kind (an entry of the running producer is never removed, however old); an entry
// stored before the bound records no producer and goes by age alone, as does a writer's temporary file (`.next`) left by
// a killed process. A file the cache did not write is never touched. LEAN_BREAK=step-cache-sweep: nothing is removed
// and a hit does not touch its entry, as before (tests/step-cache-sweep.mjs)
const PRODUCER_HEAD = /^\{"producer":("(?:[^"\\]|\\.)*"),"kind":"([a-z]+)"/;
export function sweepStepCache(root, now = Date.now()) {
  if (!stepCacheOn || broken('step-cache-sweep')) return null;
  const own = new Map(), ownOf = (kind) => { if (!own.has(kind)) own.set(kind, producerOf(root, kind)); return own.get(kind); };
  const out = { removed: 0, bytes: 0, young: 0, own: 0 };
  let dirs; try { dirs = fs.readdirSync(CACHE_DIR, { withFileTypes: true }); } catch (err) { if (err.code !== 'ENOENT') console.error(`step cache sweep ${err.code}: ${CACHE_DIR}`); return out; }
  for (const d of dirs) {
    if (!d.isDirectory() || !/^[0-9a-f]{2}$/.test(d.name)) continue;
    const sub = path.join(CACHE_DIR, d.name);
    let names; try { names = fs.readdirSync(sub); } catch (err) { console.error(`step cache sweep ${err.code}: ${sub}`); continue; }
    for (const name of names) {
      const temp = /^[0-9a-f]{64}\.json\.\d+\.\d+\.next$/.test(name);
      if (!temp && !/^[0-9a-f]{64}\.json$/.test(name)) continue;
      const f = path.join(sub, name); let st; try { st = fs.statSync(f); } catch { continue; } // removed meanwhile
      if (!st.isFile()) continue;
      if (now - st.mtimeMs < STEP_CACHE_MAX_AGE_MS) { out.young++; continue; }
      if (!temp) {
        let head = ''; try { const fd = fs.openSync(f, 'r'); try { const b = Buffer.alloc(4096); head = b.toString('utf8', 0, fs.readSync(fd, b, 0, 4096, 0)); } finally { fs.closeSync(fd); } } catch { continue; }
        const m = PRODUCER_HEAD.exec(head);
        if (m && JSON.parse(m[1]) === ownOf(m[2])) { out.own++; continue; }
      }
      try { fs.unlinkSync(f); out.removed++; out.bytes += st.size; } catch (err) { if (err.code !== 'ENOENT') console.error(`step cache sweep ${err.code}: ${f}`); }
    }
  }
  return out;
}
export const sweepLine = (s) => `| STEP CACHE SWEEP | ${s ? `${s.removed} removed (${s.bytes} bytes): another producer's, unused for ${STEP_CACHE_MAX_AGE_MS / 3600000} h | ${s.own} older of this producer kept, ${s.young} younger kept` : 'off'} |`;
let nextSeq = 0; // two commands of one process may store at once (the async runner): each writes its own temporary file
function store({ norm, keyObj, key, file, outs }, r) {
  misses++;
  const text = (r.stdout ?? '') + (r.stderr ?? '');
  const outContents = {}; let complete = true;
  for (const o of outs) { try { outContents[norm(o)] = norm(fs.readFileSync(o, 'utf8')); } catch { complete = false; } }
  const stable = complete && !r.signal && !r.error && r.status !== null && !unstable(text) && Object.values(outContents).every((c) => !unstable(c));
  if (stable) {
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
      const next = `${file}.${process.pid}.${nextSeq++}.next`;
      fs.writeFileSync(next, JSON.stringify({ producer: keyObj.producer, kind: keyObj.kind, key, cmd: keyObj.cmd, args: keyObj.args, status: r.status, stdout: norm(r.stdout ?? ''), stderr: norm(r.stderr ?? ''), outs: outContents, digest: sha(JSON.stringify(outContents)), date: new Date().toISOString() }), { mode: 0o600, flag: 'wx' });
      fs.renameSync(next, file); stored++;
    } catch (err) { console.error(`step cache write ${err.code ?? err.message}: ${file}`); }
  }
  return r;
}
// run(cmd, args, env) is the suite's own runner; files: what the command reads; outs: what it writes (restored on a hit)
export function cachedRun(run, cmd, args, opts = {}) {
  if (!stepCacheOn) return run(cmd, args, opts.env ?? undefined);
  const { step, hit } = lookup(cmd, args, opts);
  if (hit) return hit;
  return store(step, run(cmd, args, opts.env ?? undefined));
}
// the same around an async runner (a child process the suite's pool runs): the key, the hit and the store are the sync ones
export async function cachedRunAsync(runAsync, cmd, args, opts = {}) {
  if (!stepCacheOn) return runAsync(cmd, args, opts.env ?? undefined);
  const { step, hit } = lookup(cmd, args, opts);
  if (hit) return hit;
  return store(step, await runAsync(cmd, args, opts.env ?? undefined));
}
