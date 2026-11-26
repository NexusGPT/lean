#!/usr/bin/env node
// lean check: one unit, parent against candidate, both lanes, one verdict with its certificate.
//
//   node check.mjs --parent <file.ts> --candidate <file.ts> --unit <name|Class.method> [--out verdict.json]
//                  [--n 200] [--seed 1] [--project <tsconfig>|--no-project] [--dafny-seconds 60] [--scope scope.json] [--deep[=k]]
//                  [--values <values.json>|none] [--unit-seconds 120] [--dafny-wall-seconds <s>] [--sandbox-base <ref>]
//
// --sandbox-base names the parent commit whose `.gate/sandbox.json` holds lane B's sandbox (exec/sandbox-list.mjs,
// design/sandbox-allow-list.md), read in the candidate's checkout with git show, never from the working tree; without
// it, or with no file at that commit, the sandbox is the default. Every name the list refuses is a row of the
// certificate's `sandbox.refused` (`sandbox: refused <kind> <name> by <rule>`).
//
// --tests <a.test.ts,b.test.ts> names the test files a PR adds or changes: for a unit the parent does not hold, the tests in
// them that name the unit run against the candidate (exec/new-tests.mjs); a failing one is a `new:test` record. Every unit
// no parent holds carries its records in the certificate's `newUnit` (design/w1h-new-units.md): `new:fault`, `new:shape`,
// `new:test`, `new:coverage`, each with the claim it makes.
//
// --values names the project's values file (exec/spec.mjs: per unit and parameter or per type name, values the inputs
// are known to take); without it lane B reads the nearest `.lean/values.json` above the candidate, `none` reads none.
// Lane B draws the listed values first; the certificate's `values` names the file and its hash, and the verdict means
// what it means without them (a PASS-bounded stays bounded, over the inputs the bound states).
//
// --unit-seconds bounds lane B's wall clock for the unit (exec/run.mjs runPair: a child process, killed at the bound; the
// lane B verdict is then ASK spin-bound). Lane A runs after it either way.
//
// Lane A's proof is bounded by the solver's resource count, the same on every machine and under every load
// (exec/dafny-args.mjs DAFNY_RESOURCE_LIMIT): a unit whose own lemma fails only on that limit is ASK:resource-limit, the
// reason `not proved: the proof needs more than <N> resources`. --dafny-seconds is the wall-clock bound of one assertion
// batch, a guard against a hung solver only: it may raise exec/dafny-args.mjs DAFNY_TIME_LIMIT_S, never lower it.
// --dafny-wall-seconds bounds lane A's Dafny call (by default that per-batch bound + 60 s for each translated unit): past it
// Dafny and every process under it (its solvers) are killed (exec/capped.mjs spawnCollect, the suite's own wall cap),
// and lane A is ASK:timeout with the reason `not proved: wall cap <N> s exceeded`.
//
// Order: lane B (bounded execution) first; a WITNESS ends the question. Then lane A (proof): lint, translate both
// sides (the effect set shared), theorem, Dafny. The verdict is the strongest statement the evidence supports:
//   WITNESS       > PASS-proved > PASS-decided > PASS-bounded > ASK
//   PASS-decided: a component whose state and props are finite by its types, the product of both state spaces explored to the end.
//   NEW and REFUSE(load) are candidate-only observations, outside the equality ordering.
// A PASS-bounded never becomes a proof; a proof lemma that fails is ASK:unproved (not a refutation).
// A number-bearing unit (solve/fp.mjs, translate/smt-fp.mjs) is decided by the doubles reading: unsat PASS-proved,
// a counterexample replayed in Node WITNESS, unknown PASS-bounded at best; the certificate's lanes.A.doubles names the
// solver, its version, the seconds, the operations encoded exactly and those read uninterpreted. --fp-seconds bounds
// one query (60 s by default).
// The certificate lists what was checked: file hashes, the unit, the bound, the theorem and prelude hashes, the
// time limit, and the lemma results, so a reader can re-run every step. Its `tools` record holds the Node version
// (always) and, once lane A has run Dafny, the text of `dafny --version` and the text of the version Z3 reports,
// with `z3Path` the executable and `z3Source` saying where it came from (solve/z3.mjs: LEAN_Z3, else the one bundled
// beside the dafny executable, else the `z3` on PATH, else null with the reason). That one Z3 is the one Dafny is given
// (--solver-path) and the one the doubles reading runs, so the record names the binary that ran.
import {conflictingWorld} from './exec/world-choices.mjs';
import { completingFloor, reachOf } from './reach-row.mjs';
import { startClosed } from './exec/closed-host.mjs'; // (m-hard-ask, design/host-closed.md)
import { bothCpu, round, phaseSecondsOn } from './exec/phase-cpu.mjs'; // (lane m-hard-survivors-unit-bound) the accounting
import { RUN_SETTINGS, settingsMark, settingsOn } from './exec/run-settings.mjs'; // (m-hard-ask, design/run-settings.md)
import { isEntry } from './exec/file-url.mjs'; // (lane m-world-restate, design/file-url.md)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runPair, crumb, crumbText, verdictGuard, deepDepth, valuesOpt, unitSecondsValue, treeOf, comparedFloorOf } from './exec/run.mjs';
import { specOf } from './exec/spec.mjs'; // (design/vocab-bounded.md) the inputs' shapes on each side
import { loadSandboxList, useSandboxList } from './exec/sandbox-list.mjs';
import { formatOp } from './patch.mjs';
import { unitTextEqual, runEqualOf } from './exec/callees.mjs';
import { ts, loadProgram, programReadings, parseCounts, topLevelFunctions, dn, parseUnitList, formatUnitList, enclosingUnitName, MODULE_UNIT } from './common.mjs';
import { lintFile } from './lint/lint.mjs';
import { opaqueLines } from './translate/opaque.mjs'; // the opaque steps a translation lists: the certificate's lanes.A.opaque
import { rowById, rowStatus, rowContradicted } from './decorators.mjs';
import { certifyCorrespondence } from './rungs.mjs';
import { localEqual } from './local-equal.mjs'; // (lane hs-local-equal) a unit lane A does not translate whole, proved from its differing expressions
import { solveUnit, FP_SECONDS } from './solve/fp.mjs';
import { z3Binary } from './solve/z3.mjs';
import { dafnyVerifyArgs, dafnyTimeLimitS, outOfResourceLines, DAFNY_RESOURCE_LIMIT } from './exec/dafny-args.mjs';
import { spawnCollect, wallCapMs } from './exec/capped.mjs';
import { counterexample } from './solve/counterexample.mjs';
import { broken } from './break.mjs';
import { confirmedFacts } from './callee-facts.mjs'; // the per-callee fact "writes none of its arguments", confirmed on lane B's record of each side (lane w8e)
import { recordedOption } from './exec/recorded.mjs'; // (lane r3-replay, design/recorded-replay.md)

const here = path.dirname(fileURLToPath(import.meta.url));
const sha = (p) => (p && fs.existsSync(p) ? createHash('sha256').update(fs.readFileSync(p)).digest('hex').slice(0, 16) : null);
const snake = (n) => n.replace('.', '_').replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2').toLowerCase();
// a unit's Dafny name, the one the translator gives its function and theorem.py its lemmas: `Class.method` and camelCase
// in snake case, then common.mjs dn (a Dafny keyword takes a trailing `_`: the unit `label` has the lemma `Equal_label_`)
export const dafnyName = (unit) => dn(snake(unit));
// the parts of the canonical-heap certificate of the unit whose Dafny name is f: `EqualCanon_<f>_<part>`, a part one
// lower-case word (spec/theorem.py), so the parts of a unit `f_g` are never read as parts of a unit `f`
export const canonPartsOf = (keys, f) => keys.filter((k) => k.startsWith(`EqualCanon_${f}_`) && /^[a-z]+$/.test(k.slice(`EqualCanon_${f}_`.length)));
// the Z3 Dafny verifies with (check.mjs hands it over by --solver-path) and the doubles reading runs: solve/z3.mjs
function z3Record() { const z = z3Binary(); return { z3: z.version, z3Path: z.path, z3Source: z.source }; }
// the seconds a lane took, added to certificate.timing under its key (a lane run twice, as a translation the core
// agreement repeats, sums): only around a lane that runs, so a lane that did not run is an absent key, never a zero
const timer = (timing, cpu = null) => (key, go) => { const t0 = performance.now(), c0 = cpu ? bothCpu() : 0; let sync = true; const add = () => { timing[key] = (timing[key] ?? 0) + (performance.now() - t0) / 1000; if (cpu && sync) cpu[key] = round((cpu[key] ?? 0) + bothCpu() - c0); }; /* (design/unit-bound.md) a key awaited while other units run is not timed by CPU: its window holds their children too */ let out; try { out = go(); } catch (e) { add(); throw e; } if (out instanceof Promise) { sync = false; return out.finally(add); } add(); return out; };
const run = (cmd, args, timeoutMs) => { const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: timeoutMs }); return { status: r.status, out: (r.stdout || '') + (r.stderr || ''), timedOut: !!r.error && r.error.code === 'ETIMEDOUT' }; };

// (lane m-speed, design/warm-translator.md) lane A's translations of one process go to one translator process that
// stays: a child of this process (`node check.mjs --translator <dir> <pid>`) that runs translate/translate.mjs's
// translate() on each request, as translate.mjs's command line does, and keeps what TypeScript parsed (common.mjs
// sharedParses) from one translation to the next. Before, each translation was a fresh `node translate.mjs` that built
// the project's program from nothing: n8n's cli, 10,238 files, 26 CPU s of a 44 CPU s child, two to four children a unit
// (agreeCore), every unit again. The answer is the command line's: the same files written, the same words, status 0 or
// a refusal's status 1 (`translate: <why>`). Any other end (an error that is not the translator's refusal, a usage error,
// the child gone) is answered by the fresh child exactly as before, and the translator process is replaced. A request
// keeps the fresh child's bound (timeoutMs): past it the translator process is killed, the answer a timeout. The child
// leaves when this process does (the exit hook) or when its parent changes (a killed parent). A request is a file
// written whole (renamed into place); this process waits for the answer's file (Atomics.wait between looks), so a
// translation still blocks the caller as spawnSync did. LEAN_BREAK=warm-translator: a fresh child each time, as before
const WARM_POLL_MS = 15;
let warmChild = null; // { child, dir, seq }
const warmWait = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const writeWhole = (file, text) => { const t = `${file}.${process.pid}.tmp`; fs.writeFileSync(t, text); fs.renameSync(t, file); };
// a child that has ended: on Linux /proc names a process that ended but is not yet reaped (this process waits, its loop
// does not run) as a zombie; elsewhere a signal 0 says whether the pid is taken
function warmAlive(pid) {
  if (!pid) return false;
  try { return !/^\d+ \(.*\) [ZX] /s.test(fs.readFileSync(`/proc/${pid}/stat`, 'utf8')); }
  catch { if (fs.existsSync('/proc/self/stat')) return false; try { process.kill(pid, 0); return true; } catch { return false; } }
}
function stopWarm() {
  if (!warmChild) return;
  try { process.kill(warmChild.child.pid, 'SIGKILL'); } catch { /* gone */ }
  try { fs.rmSync(warmChild.dir, { recursive: true, force: true }); } catch { /* gone */ }
  warmChild = null;
}
let warmHooked = false;
// the translation's answer from the translator process ({ status, out, timedOut, parsed, shared }), or null: the fresh child answers
export function warmTranslate(args, timeoutMs) {
  if (broken('warm-translator')) return null;
  if (!warmChild) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-translator-'));
    let child;
    try { child = spawn('node', [fileURLToPath(import.meta.url), '--translator', dir, String(process.pid)], { stdio: 'ignore' }); } catch { fs.rmSync(dir, { recursive: true, force: true }); return null; }
    child.on('error', () => { /* never started: warmAlive says so */ });
    child.unref();
    warmChild = { child, dir, seq: 0 };
    if (!warmHooked) { warmHooked = true; process.on('exit', stopWarm); }
  }
  const { child, dir } = warmChild, n = ++warmChild.seq;
  writeWhole(path.join(dir, `req-${n}.json`), JSON.stringify({ args, cwd: process.cwd(), env: Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('LEAN_'))) }));
  const answer = path.join(dir, `res-${n}.json`), t0 = Date.now();
  for (;;) {
    if (fs.existsSync(answer)) {
      let r = null; try { r = JSON.parse(fs.readFileSync(answer, 'utf8')); } catch { r = null; }
      try { fs.rmSync(answer, { force: true }); } catch { /* gone */ }
      if (!r || r.fallback) { stopWarm(); return null; }
      return r;
    }
    if (Date.now() - t0 > timeoutMs) { stopWarm(); return { status: null, out: '', timedOut: true }; }
    if (!warmAlive(child.pid)) { stopWarm(); return null; }
    warmWait(WARM_POLL_MS);
  }
}
// the translator process: translate.mjs's command line (its flags, its files, its words) for each request, in turn
async function translatorLoop(dir, parent) {
  const { translate } = await import('./translate/translate.mjs');
  const { readFacts } = await import('./callee-facts.mjs');
  const reply = (n, r) => writeWhole(path.join(dir, `res-${n}.json`), JSON.stringify(r));
  for (let n = 1; ; n++) {
    const req = path.join(dir, `req-${n}.json`);
    while (!fs.existsSync(req)) { if (process.ppid !== parent || !fs.existsSync(dir)) process.exit(0); await new Promise((r) => setTimeout(r, 10)); }
    let request; try { request = JSON.parse(fs.readFileSync(req, 'utf8')); fs.rmSync(req, { force: true }); } catch { reply(n, { fallback: true }); process.exit(0); }
    for (const k of Object.keys(process.env)) if (k.startsWith('LEAN_') && !Object.hasOwn(request.env, k)) delete process.env[k];
    Object.assign(process.env, request.env);
    try { process.chdir(request.cwd); } catch { reply(n, { fallback: true }); process.exit(0); }
    const said = { stdout: '', stderr: '' }, write = { stdout: process.stdout.write, stderr: process.stderr.write };
    process.stdout.write = (c) => { said.stdout += String(c); return true; }; process.stderr.write = (c) => { said.stderr += String(c); return true; };
    const p0 = parseCounts.parsed, s0 = parseCounts.shared;
    let status;
    try { status = translateCommand(request.args, translate, readFacts); }
    catch (e) { if (e?.constructor?.name === 'Unsupported') { console.error(`translate: ${e.message}`); status = 1; } else status = null; }
    finally { process.stdout.write = write.stdout; process.stderr.write = write.stderr; }
    if (status === null) { reply(n, { fallback: true }); process.exit(0); }
    reply(n, { status, out: said.stdout + said.stderr, timedOut: false, parsed: parseCounts.parsed - p0, shared: parseCounts.shared - s0 });
  }
}
// translate.mjs's command line on one argument list: 0 when it wrote its files; null for what it would end otherwise
function translateCommand(args, translate, readFacts) {
  const opts = { real: false, requires: [], ensures: [], invariants: [], core: false, suffix: '', only: null, project: true, preludeOut: null, heap: false, heapUnits: null };
  let file = null, fn = null, out = null;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--fn') fn = args[++i];
    else if (a === '--out') out = args[++i];
    else if (a === '--prelude') opts.preludeOut = args[++i];
    else if (a === '--real') opts.real = true;
    else if (a === '--core') opts.core = true;
    else if (a === '--exact-numbers') opts.exactNumbers = true;
    else if (a === '--suffix') opts.suffix = args[++i] ?? '';
    else if (a === '--only') opts.only = parseUnitList(args[++i]);
    else if (a === '--effectful') opts.effectful = parseUnitList(args[++i]);
    else if (a === '--project') opts.project = args[++i];
    else if (a === '--no-project') opts.project = false;
    else if (a === '--tolerant') opts.tolerant = true;
    else if (a === '--heap') opts.heap = true;
    else if (a === '--callee-facts') { const v = args[++i]; opts.calleeFacts = v === 'pending' ? 'pending' : readFacts(v) ?? { keys: {} }; }
    else if (a === '--heap-units') { opts.heap = true; opts.heapUnits = parseUnitList(args[++i]); }
    else if (a === '--report') opts.reportOut = args[++i];
    else if (a === '--requires') opts.requires.push(args[++i]);
    else if (a === '--ensures') opts.ensures.push(args[++i]);
    else if (a === '--invariant') { const v = args[++i]; const m = v.match(/^(\d+):(.*)$/); opts.invariants.push(m ? { loop: Number(m[1]), expr: m[2] } : { loop: null, expr: v }); }
    else if (!a.startsWith('--') && !file) file = a;
    else return null;
  }
  if (!file || !out || (!fn && !opts.core)) return null;
  const res = translate(file, fn, opts);
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, res.main);
  if (opts.preludeOut) { fs.mkdirSync(path.dirname(path.resolve(opts.preludeOut)), { recursive: true }); fs.writeFileSync(opts.preludeOut, res.prelude); }
  console.log(`wrote ${out}${opts.preludeOut ? ` and ${opts.preludeOut}` : ''}`);
  return 0;
}

// the wall cap of a `node check.mjs` child (tests/run.mjs): three times the bounds its command line states (lane B's
// --unit-seconds, Dafny's per-batch bound (--dafny-seconds, never below exec/dafny-args.mjs DAFNY_TIME_LIMIT_S), the
// doubles --fp-seconds, each its default when not named) plus 60 s
export function checkWallCapMs(args) {
  const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
  return wallCapMs(unitSecondsValue(opt('--unit-seconds', undefined)) + dafnyTimeLimitS(opt('--dafny-seconds', 60)) + Number(opt('--fp-seconds', FP_SECONDS)));
}

// (lane w9ee, design/w9ee-installed-spin.md) the record names lean's own reading of the project's types for the unit:
// the programs this process built for it, the files they parsed and the ones an earlier build of the process had
// parsed already (common.mjs sharedParses), and their main thread's CPU; lane B's worker its own (readingsB)
// (lane m-merge-lean, design/temp-left.md) lane A's folder (lean-check-*) goes when the check returns: nothing reads it after
// (the certificate's lanes.A.dir is a name, never opened again). Before, every check left one in the system temp folder
// (2,272 on machine 1). LEAN_BREAK=temp-left: kept, as before
// (lane m-tail-proof, design/temp-left.md "Two checks at once") the folders belong to ONE call: `made` is this call's set,
// handed to checkUnit, which adds the folders it makes. pr.mjs runs up to --unit-jobs check() calls at once in one process,
// and one set for the module let the first call to return remove the folder of a call still waiting on its doubles
// reading or Dafny (tests/temp-race.mjs: ENOENT on theorem.dfy). A nested call (an enclosing unit's) is a call of its own.
export async function check(opts) {
  const p0 = { ...programReadings }, s0 = { ...parseCounts };
  const made = new Set();
  let result; try { result = await checkUnit(opts, made); } finally { if (!broken('temp-left')) for (const d of made) { try { fs.rmSync(d, { recursive: true, force: true }); } catch { /* gone or refused */ } made.delete(d); } }
  const t = result?.certificate?.timing;
  if (t && !t.readings) t.readings = { programs: programReadings.programs - p0.programs, files: programReadings.files - p0.files, parsed: programReadings.parsed - p0.parsed, shared: parseCounts.shared - s0.shared, cpuSeconds: Math.round(programReadings.cpuMs - p0.cpuMs) / 1000 };
  return result;
}
async function checkUnit(opts, made) {
  const owner = enclosingUnitName(opts.candidate, opts.unit);
  if (owner) {
    const result = await check({ ...opts, unit: owner });
    return { ...result, 'covered-by': owner, certificate: { ...result.certificate, unit: opts.unit, 'covered-by': owner } };
  }
  const { parent, candidate, unit, n = 200, seed = 1, project = true, dafnySeconds = 60, dafnyWallSeconds = null, scope = null, deep = false, adapters = null } = opts;
  // an adapter for this unit (the scope file's "adapters", the caller's, or a // lean-adapter comment on the candidate): the
  // claim is f_candidate(A(x)) == f_parent(x); lane B runs both sides on the same raw inputs, so its WITNESS does not
  // answer that claim and never ends the question
  const scopeFile = scope ? JSON.parse(fs.readFileSync(scope, 'utf8')) : null;
  const declared = { ...(() => { try { return commentAdapters(candidate); } catch { return {}; } })(), ...(adapters ?? {}), ...(scopeFile?.adapters ?? {}) };
  const adapter = declared[dafnyName(unit)] ? { name: dafnyName(unit), ...declared[dafnyName(unit)], door: declared[dafnyName(unit)].door ?? 'scope' } : null;
  const cert = { tool: 'lean-ts v3', ...(opts.identity === undefined ? {} : { identity: opts.identity }), unit, parent: { file: parent, sha256: sha(parent) }, candidate: { file: candidate, sha256: sha(candidate) }, lanes: {}, tools: { node: process.version }, timing: {} };
  const cpuSec = phaseSecondsOn() ? {} : null; if (cpuSec) cpuOf.set(cert, cpuSec); // (design/unit-bound.md) each lane's own and waited children's CPU: beside the certificate, never on it
  const timed = timer(cert.timing, cpuSec); // seconds per lane: B, correspondence, doubles, translate, theorem, dafny
  // ---- lane B ----
  const bTiming = {}; // (lane hs-writer-marks-determinism) runPair's timing sink: the seconds that stay out of its record
  const b = await timed('B', () => runPair({ parent, candidate, unit, parentAs: opts.parentAs ?? null, candidateAs: opts.candidateAs ?? null, n, seed, project, deep, timing: bTiming, values: opts.values, unitSeconds: opts.unitSeconds, ...(opts.tests?.length ? { tests: opts.tests, ...(opts.candidateAlias ? { candidateAlias: opts.candidateAlias } : {}), ...(opts.testsRoot ? { testsRoot: opts.testsRoot } : {}) } : {}), ...(opts.sourceName ? { sourceName: opts.sourceName } : {}), ...(opts.shareSeconds != null ? { shareSeconds: opts.shareSeconds } : {}), ...(opts.walkStore ? { walkStore: opts.walkStore } : {}), ...(opts.recordedCalls ? { recordedCalls: opts.recordedCalls } : {}), ...(opts.oldTree ? { oldTree: opts.oldTree } : {}) /* (lane m-hard-survivors-both-unresolved) the old version for the new-unit loader */ })); /* (lane m-speed, design/verdict-first.md) the unit's CPU share */ // (lane w9bg) sourceName: the candidate's repository file name, when it is read from a temporary copy (pr.mjs)
  if (b?.kind === 'host-realm-changed') { cert.lanes.B = { verdict: 'ASK', kind: b.kind, reason: b.reason ?? null, bound: b.bound ?? null }; return finish('ASK', cert, { kind: b.kind, reason: b.reason, hostRealm: b.hostRealm }); } // (m-hard-ask, design/realm-guard.md) no lane decides a unit whose run changed lean's own realm
  if (cpuSec) for (const k of ['laneBPhaseSeconds', 'laneBWorkerCpuSeconds', 'laneBWorkerOwnCpuSeconds', 'laneBUnitSeconds', 'laneBHunkCost']) if (bTiming[k] !== undefined) cpuSec[k] = bTiming[k]; // (design/unit-bound.md) the worker's CPU per step, out of lane B's record
  if (bTiming.readingsB) cert.timing.readingsB = bTiming.readingsB; // (lane w9ee) the lane B worker's reading of the types, outside the unit's bound, with its CPU seconds
  if (b.bound?.values) cert.values = { file: b.bound.values.file, sha256: b.bound.values.sha256, phase: b.bound.values.phase, inputs: b.bound.values.inputs, reachedBody: b.bound.values.reachedBody }; // the values file lane B drew from, by hash
  // (lane m-speed, design/witness-site-lint.md) a witness's advice is the finding with advice that covers its candidate
  // site (below): a finding lies in the unit that holds it, so the lint of the units that meet the sites' lines (lintFile
  // ranges, as pr.mjs reads a row's advice by its unit's lines) holds every finding that can cover a site. Before, the
  // whole candidate file was linted, every unit translated, for each witnessed unit: typescript-go#4493's
  // Program.constructor (api.ts, 1,968 lines) was still in that lint after 1,500 s, its own lines' lint 7.07 CPU s, and the
  // run was killed at its worker deadline. No candidate site, no lint (no witness's advice could come from it).
  // LEAN_BREAK=witness-site-lint: the whole file, as before
  const siteRanges = broken('witness-site-lint') ? null : [...new Map((b.witnesses ?? []).map((w) => w.where?.lines?.candidate).filter((s) => s && s.file && path.resolve(s.file) === path.resolve(candidate) && Number.isInteger(s.start) && Number.isInteger(s.end)).map((s) => [`${s.start}:${s.end}`, [s.start, s.end]])).values()];
  if (b.witnesses?.some((w) => w.where?.lines?.candidate) && (siteRanges === null || siteRanges.length)) {
    Object.defineProperty(cert, 'adviceLint', { value: { ranges: siteRanges }, enumerable: false, configurable: true }); // the lines the advice's lint read (null: the whole file); a property of the certificate object only, no JSON carries it
    const findings = lintFile(candidate, siteRanges, { project });
    for (const w of b.witnesses) {
      const site = w.where?.lines?.candidate;
      if (!site || path.resolve(site.file) !== path.resolve(candidate)) continue;
      const finding = findings.find((f) => f.advice && f.line <= site.start && (f.endLine ?? f.line) >= site.end);
      if (finding) w.where.advice = { rule: finding.rule, label: finding.label, advice: finding.advice };
    }
  }
  crumb.phase = 'lane A'; crumb.input = null;
  if (b.sandboxList) cert.sandbox = b.sandboxList; // the project's list lane B ran under, and every name it refused (exec/sandbox-list.mjs)
  if (b?.heldWitness && !broken('held-witness-first')) { cert.lanes.B = { verdict: 'ASK', kind: 'held-witness', reason: b.reason ?? null, bound: b.bound ?? null, witnesses: (b.witnesses ?? []).map((w) => ({ input: w.input, args: w.args, where: w.where })) }; return finish('ASK', cert, { kind: 'held-witness', reason: b.reason ?? null, witness: b.witnesses?.[0] ?? null, heldWitness: b.heldWitness }); } // (design/held-witness-first.md) a witness without its control: ASK, the witness and the key beside it
  cert.lanes.B = { verdict: b.verdict, reason: b.reason ?? null, bound: b.bound ?? null, witnesses: b.witnesses ? b.witnesses.map((w) => ({ input: w.input, args: w.args, where: w.where, ...(w.through ? { through: w.through } : {}), ...(w.quiet ? { quiet: w.quiet } : {}), ...(w.replayed ? { replayed: w.replayed } : {}) })) : null, ...(b.record ? { record: b.record } : {}) }; // record: the witness-record/v2 unit certificate (exec/record.mjs), additive
  if (opts.witnesses && b.verdict === 'WITNESS' && b.witnesses?.length) laneBWitnesses.set(cert, b.witnesses); // asked for (pr.mjs): every result below carries them
  try { cert.unitTextEqual = b.unitTextEqual ?? unitTextEqual(parent, candidate, unit); } catch { cert.unitTextEqual = null; } // the unit's own text, comments and whitespace dropped, equal on both sides or not: beside the file hashes, it says whether a difference came through this function's text or through what it calls
  // (lane m-hard-ask, design/no-run-change.md) a bounded PASS whose change holds no statement lane B marks: whether the
  // unit's runtime text is equal on both sides (reach-row.mjs reachRule reads it); computed only for such a row
  Object.assign(cert, runEqualOf(b, parent, candidate, unit));
  cert.observation = b.bound?.frontEnd ? { ...b.bound.frontEnd } : { layer: 'values and the reachable object graph', renders: null, effects: 'the trace of environment requests and pending work', schedule: 'synchronous; pending work recorded, never fired' }; // every verdict names its layer (research 18, 19)
  if (b.bound?.frontEnd?.layers) { const L = b.bound.frontEnd.layers; cert.layers = { tree: { ...L.tree, proof: 'lane A reads the unit alone: a component tag is a name and useContext a world read keyed by the context, so a proof covers the unit\'s own tree of names' }, styles: L.styles, notObserved: L.notObserved }; } // a rendered unit: each layer its own result with its assumptions (design/ui-layers.md)
  if (b.candidateOnly && b.records) cert.newUnit = { declaration: b.declaration ?? null, records: b.records, ...(b.tests ? { tests: b.tests } : {}), ...(b.behaviour ? { behaviour: b.behaviour } : {}) }; // behaviour (lane w9ct): the record's summary, its statements' status and gaps (design/w9ct-behaviour-records.md) // a unit no parent holds, checked against its declaration (exec/new-unit.mjs, design/w1h-new-units.md): the records DA's requester renders
  if (b.verdict === 'NEW' || b.verdict === 'REFUSE' || b.candidateOnly) { cert.lanes.B = b; return finish(b.verdict, cert, b); }
  if (adapter) cert.adapter = adapter;
  if (b.bound?.signature) cert.signature = { note: b.bound.commonDomain?.comparison ?? (b.bound.signature.total ? 'the declarations\' parameter lists differ: lane B ran the parent on arguments derived from the candidate\'s draw by name' : `the declarations' parameter lists differ and no map is total (${b.bound.signature.why}): lane B ran both sides on the candidate's draw by position`), ...b.bound.signature }; // (lane hs-signature-pair) the map lane B's comparison ran on
  // a WITNESS ends the question, except on a unit whose signature changed with no adapter: the two sides take different
  // inputs, so a raw same-input difference blames behaviour for an interface change. Lane A's translation and theorem
  // (no Dafny) say which; with an adapter lane B is not the adapted claim and lane A answers (lane B does not run the
  // candidate through A: the map is a Dafny expression, not code lane B can run)
  const witnessed = b.verdict === 'WITNESS' && !adapter;
  const witnessOut = () => {
    const witness = b.witnesses[0];
    const conflict = conflictingWorld(witness);
    return conflict ? finish('ASK', cert, {reason:conflict.why,worldChoices:conflict.worldChoices}) :
      finish('WITNESS', cert, {witness, ...(witness.where?.statement ? {reason:witness.where.statement} : {})});
  };
  if (b.bound?.library) cert.library = { records: b.bound.library.records, ops: b.bound.library.ops, outOfModel: b.bound.library.outOfModel, callbackEffects: b.bound.library.callbackEffects, defects: b.bound.library.defects.length }; // the library table validated by this run
  const bounded = b.verdict === 'PASS-decided' ? 'PASS-decided' : 'PASS-bounded'; // the rung lane B reached: decided (a finite component over every click order) outranks bounded
  const rung = () => (adapter ? 'ASK' : (b.verdict === 'PASS-bounded' || b.verdict === 'PASS-decided') ? bounded : 'ASK'); // what lane B alone supports; under an adapter it compared raw inputs, so nothing
  // the reason's order: lane B's own verdict reasons lead (no input past a guard, spin-bound, callback-undriven: the verdict
  // is lane B's, whatever lane A could not prove); the records' agreement (lane w9ct: a PASS-bounded with a reason) follows
  // what lane A could not prove (a cap, a resource limit, an unproved model), since that names the verdict's own cause
  const unreached = (extra) => {
    const own = b.unreached || b.kind === 'spin-bound' || b.kind === 'callback-undriven', agreed = !own && b.verdict === 'PASS-bounded' && !!b.reason;
    if ((!own && !agreed) || adapter) return extra;
    return { ...extra, reason: !extra.reason ? b.reason : own ? `${b.reason}; ${extra.reason}` : `${extra.reason}; ${b.reason}` };
  }; // (lane w9ct) a PASS-bounded with a reason carries it: the records agree on the changed statements' inputs, or no input completes one; lane B's ASK when no drawn input got past a guard: its reason (the count and the first throw) is the verdict's, whatever lane A could not prove; lane B killed at its bound (spin-bound): the bound and the side running are the verdict's reason too; a callback lane B could not drive (callback-undriven, design/callbacks.md): the gap is the verdict's reason unless lane A proves the unit
  // the module unit (common.mjs MODULE_UNIT): lane A translates functions, so the module's evaluation is read by lane B
  // alone, and its verdict is lane B's rung (a WITNESS, PASS-bounded at best, else ASK with lane B's reason)
  if (unit === MODULE_UNIT) {
    cert.lanes.A = { verdict: 'ASK', stage: 'module-unit', detail: 'lane A translates functions; the module unit (the top-level statements in init order) is read by lane B alone' };
    if (witnessed) return witnessOut();
    return finish(rung(), cert, rung() === 'ASK' ? { reason: b.reason ?? 'module unit: lane B gave no verdict' } : {});
  }
  // (lane hs-budget-units, design/hs-budget-units.md) after lane B's WITNESS lane A reads one question only: whether the
  // two declarations take the same inputs (theorem.py's interface: the signature a caller sees, and the Dafny one). Where
  // the unit's declaration is the same on both sides, as the type checker reads it and as written (sameInterface), no
  // translation can withhold the lemma for an interface change, and the WITNESS is the answer: lane A's translation and
  // theorem (40-95 s of the unit's CPU on n8n's parents, one program per side per child) are not run.
  // LEAN_BREAK=hs-budget-witness-interface: lane A runs after every WITNESS, as before
  if (witnessed && !broken('hs-budget-witness-interface') && sameInterface(parent, candidate, unit, project)) return witnessOut();
  // Certified decisions precede translation; bounded evidence remains separate. A witness,
  // an adapter or a contradicted runtime model cannot be hidden by this shortcut.
  const correspondence = !adapter && !witnessed && !b.bound?.library?.defects?.length && !b.bound?.frontEnd?.handlers?.defects?.length
    ? timed('correspondence', () => certifyCorrespondence({ parent, candidate, unit, project, adapters: declared })) : null;
  if (correspondence?.status === 'decided-equal') {
    cert.provedBy = correspondence.rung;
    cert.lanes.A = correspondence.certificate.lanes.A;
    cert.tools.typescript = correspondence.certificate.tools.typescript;
    return finish('PASS-proved', cert, {});
  }
  // ---- lane A ----
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-check-')); made.add(tmp); // (design/temp-left.md) removed when THIS check() call returns
  // the doubles reading (design/doubles.md): a number-bearing unit is read over IEEE-754 binary64 (SMT-LIB QF_FP, Z3),
  // and that reading decides its number result: unsat proves it, a replayed counterexample is a WITNESS, unknown leaves
  // it unproved. Under an adapter the claim is f_candidate(A(x)) == f_parent(x), not the raw same-input comparison
  // this query asks, so the reading is recorded as not applicable and the unit is not proved through it.
  const fpStart = performance.now();
  const fp = witnessed ? null : await solveUnit({ parent, candidate, unit, seconds: opts.fpSeconds ?? FP_SECONDS, project, keep: tmp });
  if (fp?.bearing) cert.timing.doubles = (performance.now() - fpStart) / 1000; // the doubles lane is timed when it reads the unit, as lanes.A.doubles is recorded
  const doubles = fp && fp.bearing ? { verdict: adapter ? 'not applicable: an adapter' : fp.verdict, ...(fp.reason ? { reason: fp.reason } : {}), bearing: fp.bearing, solver: fp.solver, solverVersion: fp.solverVersion, solverPath: fp.solverPath, seconds: fp.seconds, timeoutSeconds: fp.timeoutSeconds, encoded: fp.encoded, uninterpreted: fp.uninterpreted, query: fp.query, ...(fp.input ? { input: fp.input } : {}), ...(fp.cross ? { cross: fp.cross } : {}) } : null;
  if (doubles && !adapter && fp.verdict === 'witness') {
    cert.lanes.A = { verdict: 'WITNESS', doubles };
    return finish('WITNESS', cert, { witness: { input: 'doubles counterexample', args: fp.input, parent: fp.parentObservation, candidate: fp.candidateObservation, where: { lane: 'A', reading: 'doubles: the solver\'s input replayed in Node through lane B\'s runner' } } });
  }
  const noteDoubles = () => { if (doubles && cert.lanes.A) cert.lanes.A.doubles = doubles; };
  // the callee facts (callee-facts.mjs): lane B recorded every call site of each side's file; the facts that record
  // confirms on a side are the only ones its translation reads (a read after an eligible call whose fact is not confirmed
  // stays refused). Read against the side's own text; the facts used are ASSUME lines, so lanes.A.assumptions names them
  const factsOf = (side, file) => { const out = path.join(tmp, `${side}.facts.json`); let r = { keys: {}, eligible: [] }; try { const L = loadProgram(file, { project }); r = confirmedFacts(L.checker, L.sf, b.bound?.calleeFacts?.[side] ?? {}); } catch (e) { r = { keys: {}, eligible: [], error: String(e?.message ?? e).slice(0, 200) }; } fs.writeFileSync(out, JSON.stringify({ keys: r.keys })); return { file: out, ...r }; };
  const facts = { parent: factsOf('parent', parent), candidate: factsOf('candidate', candidate) };
  if (facts.parent.eligible.length || facts.candidate.eligible.length) cert.lanes.B.calleeFacts = Object.fromEntries(['parent', 'candidate'].map((x) => [x, { confirmed: facts[x].keys, eligible: facts[x].eligible, ...(facts[x].error ? { error: facts[x].error } : {}) }]));
  // the heap core (references, layer 2) is on: a unit over plain records and arrays is read through one heap; the core is agreed on both sides like EFFECTFUL, since a unit in the core on one side only would change its signature (agreeCore: on the units both translations hold)
  const warmRuns = { runs: 0, parsed: 0, shared: 0 }; // (lane m-speed) the translations the translator process answered, and the files it parsed and shared for them
  Object.defineProperty(cert, 'translations', { value: warmRuns, enumerable: false, configurable: true }); // a property of the certificate object only: no JSON, no row, no timing key carries it
  const translateRun = (args, ms) => { const w = warmTranslate(args, ms); if (!w) return run('node', [path.join(here, 'translate/translate.mjs'), ...args], ms); warmRuns.runs++; warmRuns.parsed += w.parsed ?? 0; warmRuns.shared += w.shared ?? 0; return { status: w.status, out: w.out, timedOut: w.timedOut }; };
  const tr = (file, suffix, eff, heapUnits) => timed('translate', () => translateRun([file, '--core', '--only', formatUnitList([unit]), '--suffix', suffix, '--callee-facts', facts[suffix].file, '--out', path.join(tmp, `${suffix}.dfy`), '--prelude', path.join(tmp, `${suffix}.pre.dfy`), ...(project === false ? ['--no-project'] : typeof project === 'string' ? ['--project', project] : []), '--heap', ...(eff ? ['--effectful', eff] : []), ...(heapUnits !== undefined ? ['--heap-units', heapUnits || '-'] : [])], 120000));
  const headerOf = (suffix, key) => { const p = path.join(tmp, `${suffix}.dfy`); if (!fs.existsSync(p)) return ''; const m = fs.readFileSync(p, 'utf8').match(new RegExp(`^// ${key}: (.*)$`, 'm')); return m ? m[1].trim() : ''; };
  const heapOf = (suffix) => headerOf(suffix, 'HEAP');
  // (lane hs-local-equal, design/hs-local-equal.md) lane A did not prove the unit (its translation refused a construct, its
  // theorem failed, its lemma is unproved or withheld by the identity guard), with no interface difference and no witness:
  // the unit is proved equal from its differing expressions alone (local-equal.mjs), the rest of the unit and the module
  // the same text; else null and lane B's rung stands. Not under an adapter (another claim) or a contradicted library row.
  // LEAN_BREAK=hs-local-equal: never proved
  const localProof = () => {
    if (adapter || witnessed || b.bound?.library?.defects?.length || !cert.lanes.A) return null;
    if (!sameInterface(parent, candidate, unit, project)) { cert.lanes.A.localEqual = { status: 'undecided', why: 'the declaration differs as a caller sees it (sameInterface): an interface change is answered as one' }; return null; }
    const local = timed('localEqual', () => localEqual({ parent, candidate, unit, project }));
    cert.lanes.A.localEqual = local.status === 'decided-equal' ? local.evidence : { status: local.status, why: local.why };
    if (local.status !== 'decided-equal') return null;
    cert.lanes.A.refused = cert.lanes.A.verdict; cert.lanes.A.verdict = 'PASS-proved'; cert.lanes.A.provedBy = 'local-equal'; cert.provedBy = 'local-equal';
    return finish('PASS-proved', cert, { reason: `proved from the differing expressions alone (${local.evidence.sites.length ? local.evidence.sites.map((x) => `line ${x.line}: ${x.cases} cases`).join('; ') : 'erasure'}); assumes ${local.evidence.assumptions.join('; ') || 'nothing beyond the evaluated tree'}` });
  };
  const agreed = agreeCore({ files: { parent, candidate }, dfyOf: (side) => path.join(tmp, `${side}.dfy`), tr: (side, eff, units) => tr(side === 'parent' ? parent : candidate, side, eff, units) });
  if (agreed.failed) {
    if (witnessed) return witnessOut();
    cert.lanes.A = { verdict: 'ASK', stage: `translate-${agreed.failed}`, detail: agreed.run.out.trim().slice(-600) }; noteDoubles();
    return localProof() ?? finish(rung(), cert, unreached({}));
  }
  const cand = fs.readFileSync(path.join(tmp, 'candidate.dfy'), 'utf8');
  // The translator states how it keyed this unit's opaque absent result; expose both sides without re-reading reach.
  const absentKey = Object.fromEntries(['parent', 'candidate'].map((side) => {
    const text = side === 'candidate' ? cand : fs.readFileSync(path.join(tmp, 'parent.dfy'), 'utf8');
    const row = text.match(new RegExp(`^\\s*// ABSENT-KEY ${dafnyName(unit)}_${side}: (.+)$`, 'm'));
    return [side, row ? JSON.parse(row[1]) : null];
  }));
  if (Object.values(absentKey).some(Boolean)) cert.absentKey = absentKey;
  const names = [...new Set([...cand.matchAll(/\bfunction\s+([A-Za-z0-9_]+)_candidate\s*\(/g)].map((m) => m[1]))].filter((x) => !/_loop\d+$/.test(x));
  // the scope of the translated units (the unit and its same-file callees): a scope file names the file's units, and those
  // this translation holds take its entries; a unit it does not name is wholly outside S, as without a scope file
  const scopeObj = { ...(scopeFile ?? {}), functions: Object.fromEntries(names.map((x) => [x, scopeFile?.functions?.[x] ?? { in_scope: 'false' }])), summaries: true };
  const adaptersHere = Object.fromEntries(Object.entries(declared).filter(([k]) => names.includes(k)));
  if (Object.keys(adaptersHere).length) scopeObj.adapters = adaptersHere; else delete scopeObj.adapters;
  fs.writeFileSync(path.join(tmp, 'scope.json'), JSON.stringify(scopeObj)); fs.writeFileSync(path.join(tmp, 'edit.json'), '{}');
  const th = timed('theorem', () => run('python3', ['-I', path.join(here, '../../spec/theorem.py'), '--parent', path.join(tmp, 'parent.dfy'), '--candidate', path.join(tmp, 'candidate.dfy'), '--scope', path.join(tmp, 'scope.json'), '--edit', path.join(tmp, 'edit.json'), '--out', path.join(tmp, 'theorem.dfy')], 60000));
  if (th.status !== 0) {
    if (witnessed) return witnessOut();
    const why = th.out.trim().slice(-400);
    const iface = /differs|does not define|opaque block calls/.test(why);
    cert.lanes.A = { verdict: iface ? 'ASK:interface' : 'ASK:theorem', detail: why }; noteDoubles();
    // (lane m-hard-ask, design/vocab-bounded.md, the lead's three cases of 23 Nov) the theorem refused ONLY because the two
    // sides' vocabulary differs (a prelude block, a scope name the parent lacks, an opaque block that differs), no adapter:
    // - (3) the unit's INPUTS take the same shapes on both sides (every parameter's declared shape, nested members included,
    //   the same on each side: the differing block is a callee, an opaque block, or a shape used inside the body or in the
    //   result), lane B ran that code: its own rung stands, when every input it compared was given alike to both sides
    //   (sameArgument: drawn apart 0) and the inputs compared reach the compared floor of the inputs drawn;
    // - (1) an input shape only ADDS members, (2) an input shape removes or changes one: ASK, as before (lean has no form on
    //   this path for a candidate that accepts more: the added members were never drawn).
    // LEAN_BREAK=vocab-bounded: ASK, as before
    const sa = b.bound?.sameArgument, vocabOnly = /theorem: refused: scope lists \S+, which the parent does not define/.test(why) && !/theorem: refused: (?:prelude block \S+ differs|an opaque block calls \S+, which differs)/.test(why); // a callee or a prelude block that DIFFERS is changed behaviour, never vocabulary (pair opaque_statement_callee)
    if (iface && vocabOnly && !adapter && sa && sa.compared > 0 && sa.drawnApart === 0 && rung() !== 'ASK' && !broken('vocab-bounded')) {
      const shapes = (file) => { try { return JSON.stringify(specOf(file, unit, { project }).params ?? null); } catch { return null; } };
      const pShapes = shapes(parent), cShapes = shapes(candidate), floor = comparedFloorOf(sa.drawn);
      if (pShapes !== null && pShapes === cShapes && sa.compared >= floor) {
        const first = (why.match(/theorem: refused: [^;\n]*/) ?? [why])[0].slice(0, 220);
        return finish(rung(), cert, unreached({ reason: `same on the ${sa.compared} input(s) drawn, each given alike to both sides (the inputs take the same shapes on both); the proof refused: ${first}`, vocabularyRefused: { compared: sa.compared, drawn: sa.drawn, floor, theorem: first } })); // with lane B's own reach words, as every bounded same carries them
      }
    }
    return (iface ? null : localProof()) ?? finish(iface || adapter ? 'ASK' : (rung()), cert, iface ? {} : unreached({}));
  }
  const withheldLine = (fs.readFileSync(path.join(tmp, 'theorem.dfy'), 'utf8').match(new RegExp(`^// UNGUARDED Equal_${dafnyName(unit)}: (interface differs: .*)$`, 'm')) || [])[1] ?? null;
  // a signature whose every difference is a parameter's default (`x = true` to `x = false`) takes the same inputs on both
  // sides: an omitted argument is undefined on both, and what the unit makes of it is behaviour, so lane B's same-input
  // difference answers it (lane w9di, design/w9di-asks.md). A changed type, count, optionality, receiver, return type or
  // decorator stays ASK:interface. LEAN_BREAK=w9di-default-behaviour: every interface difference is ASK, as before
  if (withheldLine && !adapter && witnessed && defaultsOnly(withheldLine) && !broken('w9di-default-behaviour')) return witnessOut();
  // (lane hs-signature-pair, design/hs-signature-pair.md) a changed parameter list lane B ran on the mapped pair: the
  // parent's arguments derived from the candidate's by name (bound.signature, total), each value the parent takes from the
  // candidate of the type the parent wrote for it, and every part of the interface difference a parameter's (its count,
  // a parameter's name, type, default or optionality). Lane B's difference is then the body's on inputs both sides
  // declare, not a missing argument's: WITNESS, the map in the certificate. A changed return type, receiver or
  // decorator, a map not total, or a type the candidate's value does not carry stays ASK:interface.
  // LEAN_BREAK=hs-signature-pair-verdict: ASK:interface whatever the map
  const domain = b.bound?.commonDomain;
  if (domain && withheldLine && !adapter && !broken('hs-signature-pair-verdict') && parameterChangeOnly(withheldLine)) {
    const reach = reachOf({ unit, certificate: cert });
    const complete = reach?.targets > 0 && reach.reached === reach.targets &&
      ['parent', 'candidate'].every(side => reach.completed?.some(x => x.side === side));
    const floor = completingFloor();
    const boundary = witnessed && b.witnesses[0]?.where?.statement;
    if (boundary || complete && (witnessed || b.verdict === 'PASS-bounded' && domain.compared >= floor && reach.completing?.min >= floor)) {
      cert.lanes.A = { verdict: 'ASK:interface', identity: withheldLine, dir: tmp, answeredBy: boundary || domain.comparison };
      cert.lanes.B.consulted = boundary || domain.comparison;
      return witnessed ? witnessOut() : finish('PASS-bounded', cert, { reason: domain.comparison });
    }
  }
  if (withheldLine && !adapter && witnessed && mappedParameters(withheldLine, b.bound?.signature) && !broken('hs-signature-pair-verdict')) { cert.lanes.A = { verdict: 'ASK:interface', identity: withheldLine, dir: tmp, answeredBy: 'lane B on the by-name map (certificate.signature)' }; cert.lanes.B.consulted = 'mapped by name: bound.signature'; return witnessOut(); }
  // (lane p-reach-load, design/interface-return-witness.md) an interface difference that is the return type's alone (the
  // TypeScript or the Dafny return type; parameters, receiver and decorators the same): both sides take the same inputs,
  // so lane B's same-input difference is no missing argument's and no reordered one's: it is what the unit now returns or
  // does, the change the return type states. WITNESS. LEAN_BREAK=interface-return-witness: ASK:interface, as before
  if (withheldLine && !adapter && witnessed && returnOnly(withheldLine) && !broken('interface-return-witness')) { cert.lanes.A = { verdict: 'ASK:interface', identity: withheldLine, dir: tmp, answeredBy: 'lane B: the parameters agree, only the return type differs' }; return witnessOut(); }
  if (withheldLine && !adapter) { // a changed signature without an adapter: ASK:interface naming the door, whatever lane B found
    cert.lanes.A = { verdict: 'ASK:interface', identity: withheldLine, dir: tmp };
    if (b.verdict === 'WITNESS') cert.lanes.B.consulted = false; // ran and recorded; not the answer to an ill-posed comparison
    return finish('ASK', cert, { reason: `interface: ${withheldLine.replace(/^interface differs: /, '').slice(0, 600)}` });
  }
  if (witnessed) return witnessOut();
  // Dafny under its wall cap (exec/capped.mjs): on the cap Dafny and its solvers are killed, none left running
  // bounded by the resource limit (exec/dafny-args.mjs); --dafny-seconds may raise the per-batch hang bound, never lower it
  const v = await timed('dafny', async () => { const r = await spawnCollect('dafny', ['verify', ...dafnyVerifyArgs({ seconds: dafnySeconds }), path.join(tmp, 'theorem.dfy')], { maxBuffer: 1 << 26, dir: tmp, wallCapMs: (dafnyWallSeconds ?? (dafnyTimeLimitS(dafnySeconds) + 60) * Math.max(1, names.length)) * 1000 }); return { status: r.status, out: (r.stdout || '') + (r.stderr || ''), timedOut: r.error?.code === 'ETIMEDOUT', capLine: r.error?.code === 'ETIMEDOUT' ? r.stderr.trim().split('\n').pop() : null }; });
  const text = v.out;
  const m = text.match(/finished with (\d+) verified, (\d+) error/);
  const lines = fs.readFileSync(path.join(tmp, 'theorem.dfy'), 'utf8').split('\n');
  const spans = {}; let cur = null;
  lines.forEach((ln, i) => { const mm = ln.match(/^lemma (?:\{[^}]*\}\s+)*(Equal(?:Canon|Direct)?_\w+)\(/); if (mm) { cur = mm[1]; spans[cur] = [i + 1, null]; } if (/^\} \/\/ END Equal(Canon|Direct)?_/.test(ln) && cur) spans[cur][1] = i + 1; });
  const errs = [...text.matchAll(/theorem\.dfy\((\d+),\d+\): Error/g)].map((x) => Number(x[1]));
  const lemmas = Object.fromEntries(Object.entries(spans).map(([k, [a, bb]]) => [k, !errs.some((L) => a <= L && L <= bb)]));
  const main = `Equal_${dafnyName(unit)}`;
  const canonParts = canonPartsOf(Object.keys(lemmas), dafnyName(unit)); // the canonical-heap certificate: every part must hold (equal up to a renaming of fresh cells and up to dropped allocations)
  const canon = canonParts.length ? { parts: Object.fromEntries(canonParts.map((k) => [k, lemmas[k]])), proved: canonParts.every((k) => lemmas[k]) } : null;
  if (m && canon && canon.proved && !lemmas[main]) lemmas[main] = true; // the unit is proved by the canonical reading; lanes.A.reading says which
  // the callee summaries the unit's lemma rests on, each with its own result; the unit is proved only when every lemma it
  // reaches through them is proved (its own lemma's text then holds as a claim), else it is unproved through those callees
  const rests = restsOf(lines);
  const restsOn = (rests[main] ?? []).filter((k) => k !== main).map((k) => ({ callee: k.slice(6), lemma: k, verdict: lemmas[k] ? 'PASS-proved' : 'ASK:unproved' }));
  const ownLemma = lemmas[main];
  const isProved = (k) => !!m && provedLemma(k, (x) => !!lemmas[x], rests);
  for (const r of restsOn) r.verdict = isProved(r.lemma) ? 'PASS-proved' : 'ASK:unproved';
  const through = m && !isProved(main) && lemmas[main] ? restsClosure(rests, main).filter((k) => !isProved(k)).map((k) => k.slice(6)) : [];
  if (m) lemmas[main] = isProved(main) || (canon?.proved ?? false);
  const inductionLine = (lines.find((ln) => ln.startsWith(`// INDUCTION ${main}: `)) ?? '').replace(`// INDUCTION ${main}: `, '');
  const adapterLine = (lines.find((ln) => ln.startsWith(`// ADAPTER ${main}: `)) ?? '').replace(`// ADAPTER ${main}: `, '');
  // the unit's own lemma failed only on batches that ran out of the resource limit: a fact about the proof's size (it
  // needs more than DAFNY_RESOURCE_LIMIT resources), not a counterexample and not the machine's load
  const ownErrs = spans[main] ? errs.filter((L) => spans[main][0] <= L && L <= spans[main][1]) : [], outLines = new Set(outOfResourceLines(text));
  const resourceOut = m && !lemmas[main] && ownErrs.length && ownErrs.every((L) => outLines.has(L)) ? `the proof needs more than ${DAFNY_RESOURCE_LIMIT} resources (--resource-limit, exec/dafny-args.mjs)` : null;
  const unguarded = (fs.readFileSync(path.join(tmp, 'theorem.dfy'), 'utf8').match(new RegExp(`^// UNGUARDED ${main}: (.*)$`, 'm')) || [])[1] ?? null; // the identity guard withheld the lemma: the value reading could not be shown to be a graph reading
  cert.lanes.A = { verdict: unguarded ? (unguarded.startsWith('interface') ? 'ASK:interface' : 'ASK:identity') : m ? (lemmas[main] ? 'PASS-proved' : resourceOut ? 'ASK:resource-limit' : 'ASK:unproved') : (v.timedOut ? 'ASK:timeout' : 'ASK:translation-defect'), identity: unguarded, lemmas, reading: m && lemmas[main] ? (canon && canon.proved && !(spans[main] && !errs.some((L) => spans[main][0] <= L && L <= spans[main][1])) ? 'canonical heap: equal up to a renaming of fresh cells and up to dropped allocations' : 'whole heap') : null, canonical: canon, heapCore: parseUnitList(heapOf('candidate')), dafny: (text.match(/Dafny program verifier finished[^\n]*/) || [''])[0], ...(v.capLine ? { wallCap: v.capLine } : {}), theoremSha256: sha(path.join(tmp, 'theorem.dfy')), preludeSha256: sha(path.join(tmp, 'candidate.pre.dfy')), dafnyVersion: run('dafny', ['--version'], 20000).out.trim(), timeLimitSeconds: dafnyTimeLimitS(dafnySeconds), resourceLimit: DAFNY_RESOURCE_LIMIT, ...(resourceOut ? { resourceOut } : {}), dir: tmp, restsOn, ...(through.length ? { ownLemma, unprovedThrough: through } : {}), ...(inductionLine ? { induction: { measure: (inductionLine.match(/^decreases (\S+)/) ?? [])[1] ?? null, component: ((inductionLine.match(/ over ([\w,]+);/) ?? [])[1] ?? '').split(',').filter(Boolean), termination: inductionLine.replace(/^.*?; termination: /, '') } } : {}), ...(adapterLine ? { adapter: { ...adapter, theorem: adapterLine } } : {}) };
  // the facts the translation took from the file's own declarations (a receiver declared @sealed, so `this.m()` is the
  // class's own m: common.mjs sealedMember), each an `// ASSUME` line of a side: named in the certificate, since a proof
  // under them holds under them and no further; TypeScript checks none of them (design/conformance-readings.md)
  const assumed = [...new Set(['parent', 'candidate'].flatMap((x) => { const p = path.join(tmp, `${x}.dfy`); return fs.existsSync(p) ? [...fs.readFileSync(p, 'utf8').matchAll(/^\/\/ ASSUME \S+: (.*)$/gm)].map((mm) => mm[1]) : []; }))];
  if (assumed.length) cert.lanes.A.assumptions = assumed;
  cert.tools = { node: process.version, dafny: cert.lanes.A.dafnyVersion, ...z3Record() }; // the toolchain that produced this lane A result
  // the solver's counterexample to the unit's own failed lemma (solve/counterexample.mjs, design/w3a-counterexample.md): one
  // extraction under the same resource limit, its input replayed in lane B; a replayed difference is a WITNESS
  // (witness.source 'counterexample'), any other input is recorded on lane A's ASK as `unconfirmed` with the reason, and a
  // lemma that failed on the resource limit has no model and is not asked. Under an adapter the claim is not the
  // same-input comparison the replay makes, so the step does not run
  const counterexampleStep = async () => {
    if (!m || lemmas[main] || !ownErrs.length || unguarded || adapter) return null;
    if (resourceOut) { cert.lanes.A.counterexample = { status: 'none', reason: 'not asked: the lemma ran out of its resource limit, the solver holds no model' }; return null; }
    const cx = await timed('counterexample', () => counterexample({ dir: tmp, unit, lemma: main, unitFn: `${dafnyName(unit)}_candidate`, parent, candidate, project, seconds: dafnySeconds }));
    cert.lanes.A.counterexample = { status: cx.status, ...(cx.input !== undefined ? { input: cx.input } : {}), ...(cx.reason ? { reason: cx.reason } : {}), ...(cx.model ? { model: cx.model } : {}) };
    if (cx.status === 'witness') {
      cert.lanes.A.verdict = 'WITNESS';
      return { verdict: finish('WITNESS', cert, { witness: { input: 'counterexample', source: 'counterexample', args: cx.args, value: cx.value, parent: cx.parent, candidate: cx.candidate, replayed: cx.replayed, where: { ...(cx.where ?? {}), lane: 'A', reading: `the solver's counterexample to ${main}, replayed in lane B` } } }) };
    }
    return cx.status === 'unconfirmed' ? { unconfirmed: { input: cx.input, reason: cx.reason } } : null;
  };
  noteDoubles();
  const cellsLine = cand.match(new RegExp(`^// CELLS ${dafnyName(unit)}_candidate: (.*)$`, 'm')); // the state-completeness audit: every persistent cell the unit touches, each matched to its transition
  if (cellsLine) { try { cert.lanes.A.cells = JSON.parse(cellsLine[1]); } catch { cert.lanes.A.cells = null; } }
  // the opaque steps of the unit on each side (the translator's `// OPAQUE` lines, translate/opaque.mjs): each step's rule,
  // symbol, reads, writes, span and the findings it grades, and the unit's opaque fraction (design/w1a-opaque-mutation.md)
  { const sides = { parent: opaqueLines(fs.readFileSync(path.join(tmp, 'parent.dfy'), 'utf8')).get(`${dafnyName(unit)}_parent`) ?? null, candidate: opaqueLines(cand).get(`${dafnyName(unit)}_candidate`) ?? null };
    if (sides.parent || sides.candidate) cert.lanes.A.opaque = { steps: sides.candidate?.steps ?? [], fraction: sides.candidate?.fraction ?? null, statements: sides.candidate?.statements ?? null, covered: sides.candidate?.covered ?? null, parent: sides.parent }; }
  if (cert.lanes.A.cells && cert.lanes.A.cells.obligations.length && m && lemmas[main] && !unguarded) { cert.lanes.A.verdict = 'ASK:obligation'; return finish('ASK', cert, { reason: `obligation: ${cert.lanes.A.cells.obligations.join('; ')}` }); } // a cell the unit touches without a transition: the lemma proves nothing about it
  const lib = b.bound?.library; // lane B's record of the unit's built-in calls against the library table: a defect is a wrong row, and the proof read that row
  if (lib && lib.defects.length) { cert.lanes.A.libraryDefects = lib.defects; if (m && lemmas[main] && !unguarded) { cert.lanes.A.verdict = 'ASK:library-model'; return finish('ASK', cert, { reason: `library-model: the engine contradicts the table on ${lib.defects.map((x) => `${x.op} (${x.why}; expected ${x.expected})`).join('; ')}; the proof lane refuses the operation until the row is corrected` }); } }
  const decoUsed = [...new Set(['parent', 'candidate'].flatMap((x) => { const p = path.join(tmp, `${x}.dfy`); return fs.existsSync(p) ? [...fs.readFileSync(p, 'utf8').matchAll(/^\/\/ DECORATORS \S+: (.*)$/gm)].flatMap((mm) => mm[1].split(',')) : []; }))].sort(); // the decorator-table rows the readings used (translate/decorators.json): each is trusted for its framework version only
  if (decoUsed.length) cert.lanes.A.decorators = decoUsed.map((id) => ({ id, version: rowById(id)?.version ?? null, fixture: rowStatus(id) }));
  const decoDefects = decoUsed.filter(rowContradicted); // a row the real framework contradicts (its fixture disagrees) is a defect of the table, and the proof read that row
  if (decoDefects.length && m && lemmas[main] && !unguarded) { cert.lanes.A.verdict = 'ASK:decorator-model'; return finish('ASK', cert, { reason: `decorator-model: the framework contradicts the decorator table on ${decoDefects.join('; ')}; the proof lane withholds the reading until the row is corrected` }); }
  const hd = b.bound?.frontEnd?.handlers; // lane B's interpreter applied each readable handler descriptor at every fire: a defect is a descriptor the engine contradicts, and the proof read that descriptor
  if (hd && typeof hd === 'object' && hd.defects?.length) { cert.lanes.A.handlerDefects = hd.defects; if (m && lemmas[main] && !unguarded) { cert.lanes.A.verdict = 'ASK:handler-model'; return finish('ASK', cert, { reason: `handler-model: the engine contradicts the descriptor on ${[...new Set(hd.defects.map((x) => x.handler))].join('; ')}; the proof lane refuses the reading until it is corrected` }); } }
  if (unguarded && unguarded.startsWith('interface')) return finish('ASK', cert, { reason: `interface: ${unguarded.replace(/^interface differs: /, '').slice(0, 600)}` }); // a changed decorator, a changed type: never a proof, and the bounded run drew its inputs from one side's types
  // a number-bearing unit: the Dafny lemma reads numbers as exact reals, so it no longer proves the unit alone; the
  // doubles reading decides. Proved there (the emitter reads the whole unit: its parameters, its pure body, its result)
  // it is PASS-proved, whatever the real lemma said (recorded beside); unknown or an encoding finding: PASS-bounded at best
  if (doubles && !adapter && m && !unguarded) {
    if (doubles.verdict === 'proved') { cert.lanes.A.verdict = 'PASS-proved'; cert.lanes.A.reading = 'doubles (IEEE-754 binary64, SMT-LIB QF_FP)'; return finish('PASS-proved', cert, assumed.length ? { reason: `proved under ${assumed.length} declared assumption(s): ${assumed.join('; ')}` } : {}); }
    // rule C (translate/faithful.mjs): the Dafny lemma read numbers faithfully, exact integers in the safe range and
    // every other number through uninterpreted operations; placed on both sides and proved, it proves the unit
    const placed = faithfulPlacement(tmp, dafnyName(unit));
    cert.lanes.A.faithful = placed;
    if (doubles.verdict === 'unknown' && placed.placed && lemmas[main]) { cert.lanes.A.verdict = 'PASS-proved'; cert.lanes.A.reading = placed.congruence ? 'faithful numbers: exact integers in the safe range, congruence on every other number' : 'faithful numbers: exact integers in the safe range'; return finish('PASS-proved', cert, assumed.length ? { reason: `proved under ${assumed.length} declared assumption(s): ${assumed.join('; ')}` } : {}); }
    cert.lanes.A.verdict = doubles.verdict === 'finding' ? 'ASK:doubles-finding' : 'ASK:doubles-unknown';
    cert.lanes.A.numberModel = 'unproved'; // the fallback (design/doubles.md): a number-bearing unit the doubles reading does not prove is PASS-bounded at best, named
    const cx = await counterexampleStep();
    if (cx?.verdict) return cx.verdict;
    if (!cx?.unconfirmed) { const local = localProof(); if (local) return local; }
    return finish(rung(), cert, unreached({ reason: `number model: unproved (doubles ${doubles.verdict}${doubles.reason ? ': ' + doubles.reason : ''})`, ...(cx?.unconfirmed ? { unconfirmed: cx.unconfirmed } : {}) }));
  }
  if (m && lemmas[main] && !unguarded) { cert.provedBy = 'dafny'; cert.lanes.A.provedBy = 'dafny'; return finish('PASS-proved', cert, adapter ? { reason: `proved through the declared adapter: ${adapterLine}` } : assumed.length ? { reason: `proved under ${assumed.length} declared assumption(s): ${assumed.join('; ')}` } : {}); }
  if (m && through.length && !unguarded) return localProof() ?? finish(rung(), cert, unreached({ reason: `unproved through ${through.join(', ')}` })); // its own lemma holds given summaries that are not proved
  const cx = await counterexampleStep();
  if (cx?.verdict) return cx.verdict;
  if (!cx?.unconfirmed) { const local = localProof(); if (local) return local; } // a counterexample lane B did not confirm leaves the question open: no local proof over it
  return finish(rung(), cert, unreached({ ...(v.capLine && !m ? { reason: `not proved: ${v.capLine}` } : resourceOut ? { reason: `not proved: ${resourceOut}` } : {}), ...(cx?.unconfirmed ? { unconfirmed: cx.unconfirmed } : {}) }));
}
// (lane hs-budget-units) the unit's declaration as a caller sees it, the same on both sides: its kind, modifiers and
// decorators, per parameter its text-level type, decorators, optionality, rest-ness and default (translate.mjs sigOf's
// fields), the written return type, and the checker's whole signature (every parameter's and the return's type, inferred
// ones included, names included, never truncated). A unit not found on a side, or any error, is not the same: lane A runs
export function sameInterface(parent, candidate, unit, project) {
  try {
    const side = (file) => {
      const L = loadProgram(file, { project }), u = topLevelFunctions(L.sf).get(unit);
      if (!u?.fn || !ts.isFunctionLike(u.fn)) return null;
      const fn = u.fn, text = (n) => (n ? n.getText(L.sf).replace(/\s+/g, ' ') : null);
      const decs = (n) => (ts.canHaveDecorators?.(n) ? ts.getDecorators(n) ?? [] : []).map(text);
      const sig = L.checker.getSignatureFromDeclaration(fn);
      return JSON.stringify({ kind: fn.kind, modifiers: (ts.canHaveModifiers?.(fn) ? ts.getModifiers(fn) ?? [] : []).map((m) => m.kind), decorators: decs(fn),
        params: [...fn.parameters].map((x) => ({ decorators: decs(x), type: text(x.type), optional: !!x.questionToken, rest: !!x.dotDotDotToken, init: text(x.initializer) })),
        ret: text(fn.type), checked: sig ? L.checker.signatureToString(sig, fn, ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.WriteArrowStyleSignature) : null });
    };
    const a = side(parent); return a !== null && a === side(candidate);
  } catch { return false; }
}
// lane B's witnesses of a WITNESS run, by the certificate they belong to, when the caller asks (opts.witnesses: pr.mjs
// keeps one per site, design/w7a-lean-witnesses.md): every result of that check carries them whole beside its
// certificate, which keeps its own summary; check.mjs's own output is unchanged
const laneBWitnesses = new WeakMap();
// (design/unit-bound.md, the lead's ruling of 23 Nov) the processor seconds of a check: the result's own key, not
// enumerable, so no verdict file, certificate or cached row holds a number that differs between two runs of one input
const cpuOf = new WeakMap();
// spec/theorem.py's `interface differs: <part>; <part>; <door>` (sig_difference, ADAPTER_DOOR): true when every part is a
// parameter's default (`parameter 2 default true became false`); a list theorem.py cut at its 300 characters may hide a part
function defaultsOnly(line) {
  const m = /^interface differs: (.*?); (?:no adapter declared: |an adapter maps the parameters only)/.exec(line);
  if (!m || m[1].length >= 300) return false;
  return m[1].split('; ').every((part) => /^parameter \d+ default /.test(part));
}
// (lane p-reach-load) the interface difference is the return type's alone (check above)
function returnOnly(line) {
  const m = /^interface differs: (.*?); (?:no adapter declared: |an adapter maps the parameters only)/.exec(line);
  if (!m || m[1].length >= 300) return false;
  return m[1].split('; ').every((part) => /^(Dafny )?return type /.test(part));
}
// (lane hs-signature-pair) the interface difference is the parameters' alone and lane B's map covers it (check above)
function mappedParameters(line, sig) {
  return sig?.total && sig.typesAgree && parameterChangeOnly(line);
}
function parameterChangeOnly(line) {
  const m = /^interface differs: (.*?); (?:no adapter declared: |an adapter maps the parameters only)/.exec(line);
  if (!m || m[1].length >= 300) return false;
  return m[1].split('; ').every((part) => /^(Dafny )?parameter (count \d+ became \d+$|\d+ )/.test(part)); // a positional type part (`Dafny parameter 2 type int became bool`) is the reorder the map undoes: typesAgree read the written types by name
}
function finish(verdict, cert, extra) { const r = { verdict, ...extra, ...(laneBWitnesses.has(cert) ? { witnesses: laneBWitnesses.get(cert) } : {}), certificate: cert }; if (cpuOf.has(cert)) Object.defineProperty(r, 'cpuSeconds', { value: cpuOf.get(cert), enumerable: false }); return r; }
// lane A's number decision for one unit, as check.mjs takes it (for a reader that runs lane A without lane B, such
// as harness/proof_hunt.py): a unit with no number operation keeps its lemma's result; a number-bearing unit is proved
// by the doubles reading (unsat), refuted by it (a replayed counterexample), or, when that reading is unknown, proved
// by its lemma read faithfully only when the faithful reading places it on both sides. `dir` holds parent.dfy and
// candidate.dfy as the translator wrote them.
export async function numberDecision({ parent, candidate, unit, project = true, dir, lemmaProved }) {
  const fp = await solveUnit({ parent, candidate, unit, project, keep: dir });
  if (!fp.bearing) return { proved: lemmaProved, reading: 'no number operation' };
  if (fp.verdict === 'proved') return { proved: true, reading: 'doubles' };
  if (fp.verdict === 'witness') return { proved: false, reading: 'doubles witness', input: fp.input };
  const placed = faithfulPlacement(dir, dafnyName(unit));
  return { proved: fp.verdict === 'unknown' && placed.placed && lemmaProved, reading: placed.placed ? 'faithful numbers' : 'number model: unproved', ...(placed.reasons ? { reasons: placed.reasons } : {}) };
}
// the faithful number reading of a unit on both sides (translate/faithful.mjs): placed when no number the model does not
// hold reaches a place the rewrite cannot make opaque, on either side; congruence when its text uses an uninterpreted
// number operation in it or its same-file callees (translate/faithful.mjs units). `dir` holds parent.dfy and candidate.dfy
export function faithfulPlacement(dir, f) {
  const side = (s) => { const p = path.join(dir, `${s}.dfy`); const t = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : ''; const m = t.match(new RegExp(`^// NUMBERS ${f}_${s}: (.*)$`, 'm')); let v = null; try { v = m ? JSON.parse(m[1]) : null; } catch { v = null; } return { v }; };
  const P = side('parent'), C = side('candidate');
  const reasons = [...(P.v?.reasons ?? []).map((r) => `parent: ${r}`), ...(C.v?.reasons ?? []).map((r) => `candidate: ${r}`), ...(!P.v || !C.v ? ['no NUMBERS line'] : [])];
  return { placed: !!P.v?.placed && !!C.v?.placed, congruence: !!P.v?.congruence || !!C.v?.congruence, ...(reasons.length ? { reasons: reasons.slice(0, 4) } : {}) };
}

// the summaries a lemma rests on (`// RESTS Equal_f: Equal_g,Equal_h`, written by spec/theorem.py): a caller's lemma uses
// each callee's lemma at the call sites, so it is proved only when every lemma it reaches this way is proved
export function restsOf(lines) { return Object.fromEntries(lines.map((ln) => ln.match(/^\/\/ RESTS (Equal_\w+): (.*)$/)).filter(Boolean).map((m) => [m[1], m[2].split(',').filter(Boolean)])); }
// whether Equal_<f> is proved: its EqualDirect_<f> (the bodies alone) holds, or its own lemma holds and so does every lemma
// it rests on, each proved the same way (a lemma on its own recursive cycle is the induction premise Dafny checked)
export function provedLemma(k, clean, rests) {
  const direct = (x) => clean(x.replace(/^Equal_/, 'EqualDirect_'));
  if (direct(k)) return true;
  const seen = new Set([k]), todo = [k];
  while (todo.length) { const x = todo.pop(); if (!clean(x)) return false; for (const g of rests[x] ?? []) if (!seen.has(g) && !direct(g)) { seen.add(g); todo.push(g); } }
  return true;
}
export function restsClosure(rests, start) { const seen = new Set(), todo = [start]; while (todo.length) for (const g of rests[todo.pop()] ?? []) if (!seen.has(g)) { seen.add(g); todo.push(g); } seen.delete(start); return [...seen]; }

// the heap core agreed between the two sides (references, layer 2). Whether a unit is in the core changes its Dafny
// signature, so a unit BOTH translations hold is in the core on both sides or on neither: the theorem compares exactly
// those units. A unit one side holds alone (a callee the candidate inlined away, a helper only one version calls) has
// no counterpart and no lemma; inside its own side the core is closed under calls (heap.mjs plan: a core unit calls core
// units only), so it takes the core when its own side puts it there, and its callers read its body as written. The
// shared units' core is the intersection of the two sides' cores, narrowed until both translations agree on it: each
// narrowing removes a unit, so the rounds end. EFFECTFUL keeps its own agreement (the candidate takes the parent's list,
// the parent then the candidate's). tr(side, eff, units|undefined) translates one side ('parent' | 'candidate') to
// dfyOf(side); with heap false no --heap-units is passed. Returns { failed, run } when a translation fails, else the
// two sides read: { parent: {eff, heap, held}, candidate: {...}, agreed: bool }.
export function agreeCore({ files, dfyOf, tr, heap = true }) {
  const fileUnits = (f) => { try { return [...topLevelFunctions(loadProgram(f, { project: false }).sf).keys()]; } catch { return []; } };
  const units = { parent: fileUnits(files.parent), candidate: fileUnits(files.candidate) };
  const read = (side) => {
    const text = fs.existsSync(dfyOf(side)) ? fs.readFileSync(dfyOf(side), 'utf8') : '';
    const hdr = (key) => (text.match(new RegExp(`^// ${key}: (.*)$`, 'm')) ?? [])[1]?.trim() ?? '';
    const defined = new Set([...text.matchAll(/^\/\/ CELLS ([A-Za-z0-9_]+): /gm)].map((m) => m[1])); // every unit the translation emitted has its CELLS line (written once the unit is read)
    return { eff: hdr('EFFECTFUL'), heap: parseUnitList(hdr('HEAP')), held: new Set(units[side].filter((u) => defined.has(`${dafnyName(u)}_${side}`))) }; // the unit's Dafny name as the translator writes it (dafnyName: a Dafny keyword takes a trailing underscore)
  };
  const list = (xs) => (heap ? formatUnitList([...new Set(xs)].sort()) : undefined);
  const p1 = tr('parent', '', undefined);
  if (p1.status !== 0) return { failed: 'parent', run: p1 };
  let P = read('parent');
  // the candidate may put in its core what the parent put there, and any unit the parent's translation does not hold
  const c1 = tr('candidate', P.eff, list([...P.heap, ...units.candidate.filter((u) => !P.held.has(u))]));
  if (c1.status !== 0) return { failed: 'candidate', run: c1 };
  let C = read('candidate');
  const agree = () => { const shared = (u) => P.held.has(u) && C.held.has(u); const a = P.heap.filter(shared).sort(), b = C.heap.filter(shared).sort(); return { same: formatUnitList(a) === formatUnitList(b), both: a.filter((u) => b.includes(u)), shared }; };
  const narrowed = (X, both, shared) => list([...both, ...X.heap.filter((u) => !shared(u))]);
  let g = agree();
  if (C.eff !== P.eff || (heap && !g.same)) {
    const r = tr('parent', C.eff, narrowed(P, g.both, g.shared)); if (r.status !== 0) return { failed: 'parent', run: r };
    P = read('parent');
    for (let rounds = P.held.size + 1; heap && rounds > 0 && !(g = agree()).same; rounds--) { // a shared unit the narrowed side dropped: narrow the other side, and so on
      const side = C.heap.filter(g.shared).length > g.both.length ? 'candidate' : 'parent';
      const r2 = tr(side, side === 'parent' ? C.eff : P.eff, narrowed(side === 'parent' ? P : C, g.both, g.shared)); if (r2.status !== 0) return { failed: side, run: r2 };
      if (side === 'parent') P = read('parent'); else C = read('candidate');
    }
  }
  return { parent: P, candidate: C, agreed: !heap || agree().same };
}

// the comment door of an adapter: `// lean-adapter {"from": [...], "to": [...], "map": [...]}` in the comments just above a
// candidate function (a top-level function, an arrow const, a class method). Keys are the Dafny names the theorem uses.
export function commentAdapters(file) {
  const out = {};
  let sf; try { ({ sf } = loadProgram(file, { project: false })); } catch { return out; }
  const text = sf.getFullText();
  for (const u of topLevelFunctions(sf).values()) {
    let node = u.node; while (node.parent && !ts.isSourceFile(node.parent) && !ts.isClassLike(node.parent) && !ts.isObjectLiteralExpression(node.parent) && !ts.isVariableStatement(node)) node = node.parent; // an arrow const carries its comments on its statement; a class method and a literal member carry their own
    for (const r of ts.getLeadingCommentRanges(text, node.getFullStart()) ?? []) {
      const m = text.slice(r.pos, r.end).match(/^\/\/\s*lean-adapter\s+(\{.*\})\s*$/);
      if (!m) continue;
      try { out[dafnyName(u.name)] = { ...JSON.parse(m[1]), door: 'comment' }; } catch { out[dafnyName(u.name)] = { door: 'comment', from: null, to: null, map: null }; } // a comment that is not JSON: the theorem refuses it by name
    }
  }
  return out;
}
// a run that ends without a verdict, or a harness error that escapes a lane: ASK:harness, the phase named
const harnessAsk = (reason, opts) => finish('ASK', { tool: 'lean-ts v3', unit: opts.unit, parent: { file: opts.parent, sha256: sha(opts.parent) }, candidate: { file: opts.candidate, sha256: sha(opts.candidate) }, lanes: { B: { verdict: 'ASK:harness', reason } } }, { reason });

if (isEntry(import.meta.url) && process.argv[2] === '--translator') await translatorLoop(process.argv[3], Number(process.argv[4])); // (lane m-speed) the translator process (warmTranslate)
else if (isEntry(import.meta.url) && await startClosed()) { // (m-hard-ask, design/host-closed.md) started closed, or started again closed
  const a = process.argv.slice(2);
  const opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
  const files = { parent: opt('--parent'), candidate: opt('--candidate'), unit: opt('--unit') };
  const guard = verdictGuard(opt('--out', null), (r) => harnessAsk(r.reason, files));
  if (opt('--sandbox-base', null)) useSandboxList(loadSandboxList(treeOf(files.candidate), opt('--sandbox-base'), { trusted: a.includes('--trust-sandbox-list') })); // (m-go-kinds) the operator's word, default off
  const res = await check({ ...(recordedOption(opt('--recorded', null) || undefined) ?? {}) /* (lane r3-replay) --recorded <file> or LEAN_RECORDED_CALLS: the calls the repository's runner recorded, read here (recorded.mjs) */, ...(opt('--walk-store', null) ? { walkStore: path.resolve(opt('--walk-store', null)) } : {}), parent: opt('--parent'), candidate: opt('--candidate'), unit: opt('--unit'), parentAs: opt('--parent-as', null), candidateAs: opt('--candidate-as', null), n: Number(opt('--n', 200)), seed: Number(opt('--seed', 1)), project: a.includes('--no-project') ? false : opt('--project', true), dafnySeconds: Number(opt('--dafny-seconds', 60)), dafnyWallSeconds: opt('--dafny-wall-seconds', null) === null ? null : Number(opt('--dafny-wall-seconds')), scope: opt('--scope', null), values: valuesOpt(opt('--values', undefined)), ...(opt('--tests', null) ? { tests: opt('--tests').split(',').filter(Boolean) } : {}), ...(opt('--source-name', null) ? { sourceName: opt('--source-name') } : {}), unitSeconds: opt('--unit-seconds', undefined), fpSeconds: Number(opt('--fp-seconds', FP_SECONDS)), deep: deepDepth((a.find((x) => x === '--deep' || x.startsWith('--deep=')) ?? '--deep=0') === '--deep' ? 1 : (a.find((x) => x.startsWith('--deep=')) ?? '--deep=0').slice(7)) }).catch((e) => harnessAsk(`harness: ${crumbText()}: ${String(e && e.message || e).slice(0, 300)}`, files));
  guard.settle();
  if (settingsOn() && res && typeof res === 'object') { res.settings = RUN_SETTINGS; const mk = settingsMark(!!res.certificate?.lanes?.B?.bound?.hostRealmOpen); if (mk) res.settingsMark = mk; } // (m-hard-ask, design/run-settings.md)
  const out = opt('--out', null);
  const text = JSON.stringify(res, null, 1);
  if (out) { fs.writeFileSync(out, text); console.log(`${res.verdict} -> ${out}`); } else console.log(text);
  if (out && res.verdict === 'WITNESS' && Array.isArray(res.witness?.patch)) { console.log(`patch: ${res.witness.patchSummary}`); for (const op of res.witness.patch) console.log(`  ${formatOp(op)}`); } // a front-end WITNESS: the patch from the parent's tree to the candidate's, one op per line, path first (the JSON form carries it in witness.patch)
}
