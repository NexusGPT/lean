#!/usr/bin/env node
// lean pr: a whole change at once. Give it a checkout and two git refs (the base and the head of a pull request, or
// a commit and its parent); it finds every changed function, runs both lanes on each, and prints one report:
// a verdict per function with its certificate pointer, and for every ASK the lint's advice on what to change.
// An unchanged caller of a changed function gets a row too when lane B finds a WITNESS through that callee.
//
//   node pr.mjs --repo <checkout> --base <ref> [--head <ref|WORKTREE>] [--preview] [--out report.md] [--json report.json]
//               [--time-budget seconds] [--time-budget-max seconds] [--unit-budget n] [--unit-jobs n] [--unit-seconds s] [--reuse] [--fresh] [--cache-dir <dir>] [--runs-dir <dir>]
//               [--kill-at seconds] (lane m-built-output: the second, on the budget's clock from pr.mjs's start, at which the caller kills the run)
//               [--n 100] [--dafny-seconds 30] [--project <tsconfig>|--no-project] [--adapters scope.json] [--units path::unit,unit]
//
// `--open-units` takes a JSON array of [file, unit] pairs for an explicit measuring pass.
// `--units` checks only the listed changed units (and their callers), each `path::unit` or a bare name; the others get no row.
//
// A changed signature proves only through an adapter the developer declares: the scope door (`--adapters`, a scope
// file whose "adapters" maps a Dafny function name to {from, to, map}) or the comment door (`// lean-adapter {...}`
// just above the candidate function, read by check.mjs from the head file). Without one it stays ASK:interface.
//
// How it reads the two versions without a second checkout: the head version is the file in the checkout (or the
// head ref's content written beside it); the base version is `git show base:path` written beside the file under a
// dotted name, so its imports resolve exactly as the real file's do. Both temporary files are removed at the end.
// Source files are restored and nothing is committed. The cache retains checked evidence.
//
// The project's values file `.lean/values.json` (exec/spec.mjs: per unit and parameter or per type name, values the
// inputs are known to take) is read from the head: the checkout's file for WORKTREE, else `git show <head>:.lean/values.json`.
// Lane B draws its values first on every unit; the report names the file and its hash, each certificate carries the
// hash, and the cache keys on it. Without a root file, each unit reads the nearest `.lean/values.json` above its file.
import { startClosed, closedFlags } from './exec/closed-host.mjs'; // (m-hard-ask, design/host-closed.md)
import { AsyncLocalStorage as UnitLapStore } from 'node:async_hooks'; // (lane m-hard-survivors-unit-bound) each unit's lap, units run at once
const unitLaps = new UnitLapStore(); let unitsBegan = null;
import { ownCpu, childCpu, groupSample, addRunPhase, runPhases, phaseSecondsOn, round as roundCpu } from './exec/phase-cpu.mjs'; // (lane m-hard-survivors-unit-bound) the accounting
import { RUN_SETTINGS, settingsMark, settingsOn, verdictSettings } from './exec/run-settings.mjs'; // (m-hard-ask, design/run-settings.md)
import { isEntry } from './exec/file-url.mjs'; // (lane m-world-restate, design/file-url.md)
import { closedSpawn, ownRepoSpawn } from './exec/closed-git.mjs'; // (m-go-kinds) lean's git in a checkout: the closed command
import fs from 'node:fs';
import { createRun, registerTask, startTask, commitArtifact, holdArtifact, atomicJSON, supervise, reconcileTasks, taskId, materializeSources, WAIT_PHASE } from './ci/supervise.mjs';
import { budgetClock, groupOf, clockKind, noteTurn } from './ci/group-clock.mjs';
const KILL_RESERVE = 30, KILL_RESERVE_PER_TASK = 0.03; // (lane m-built-output) seconds the run keeps before the caller's kill to stop its worker and write its report, and per task to reconcile
import { buildChangeManifest, routeChanges, ledgerRows, ledgerMarkdown, sensitivePath, binaryBytes, DEFERRED_UNIT, ownHunksText } from './ci/ledger.mjs';
import { broken } from './break.mjs';
import { drawnWords } from './exec/env-draw.mjs'; // (lane m-envload)
import { RUNTIME_MESSAGES } from './exec/runtime-messages.mjs'; // (lane m-reach) the engine's own texts
import { createRequire as createRequireForReal } from 'node:module';
// (lane m-hard-ask, real on demand) the reasons a unit's first attempt stopped on that real code can change, read off its
// record: a fake answered at module evaluation, an absent export, the load asked a package, a package binding read without
// a trap, the written test refused by lean's runner model. A unit with any other stop (no admitted input, a member the
// runner cannot call, a handed-out function with no path, a world call no stub answers, the budget) does not qualify, nor
// one whose named packages none resolves from the unit's file (the install lacks them: a second attempt reads them as
// fakes again), asked once per package and folder
import { matchesLoadRequest } from './exec/load-time-world.mjs';
import { handOver, BUILT_WAIT_SECONDS } from './exec/built-handover.mjs'; // (lane m-world-restate-built) the checker's built output, handed to the second attempt
import { workspacePaths as realWorkspacePaths } from './common.mjs';
// (lane m-world-restate-built) set by the worker when the checker hands its built output (--built-candidate): the resolve
// gate counts a workspace member of the unit's workspace, whose built entry the hand-over supplies
const realHand = { on: false };
const REAL_CPU_SHARE = 1; // (m-hard-ask) the second attempts' CPU, as a share of the first attempts' CPU of the pull request
const REAL_REASONS = [
  ['fake answering at module evaluation', /fake answering at module evaluation/],
  ['absent export', RUNTIME_MESSAGES.absentExportWords],
  ['load asked a package', /loading: (?:get|call|new|keys|has) module:(?!node:|process\b)/],
  ['package binding read without a trap', /(?:package|installed module|undeclared module) binding `[^`]+` is read without a trap/],
  ['written test refused by the runner model', /does not pass under lean's runner model/],
];
const LOAD_STOP = /loading: (?:get|call|new|keys|has) |fake answering at module evaluation|set at load, and loading asked the world|binding `[^`]+` is read without a trap/; // (m-hard-ask, the probe per load group) a stop at the module's load
const REAL_OTHER = /no drawn input is one|cannot call it by name|handed-out function|not exported and no exported caller|time-budget|stop at unit|worker-timeout/;
const realResolves = new Map();
const realStopOf = (row) => [row?.reason, ...(row?.records ?? []).filter((x) => x && ['new:coverage', 'new:test', 'new:fault'].includes(x.kind)).map((x) => x.reason)].filter(Boolean).join(' | ');
export function realQualifies(row, dir) {
  const existing = ordinaryRealQualifies(row, dir);
  if (existing || broken('load-time-world') || row?.verdict !== 'NEW' || row.coverage === 'skipped:budget' ||
      realProposed(row)?.check?.passed || REAL_OTHER.test(realStopOf(row))) return existing;
  const request = row.records?.find(r => r.kind === 'new:load-request')?.bindings;
  if (!request?.length || !LOAD_STOP.test(realStopOf(row))) return null;
  if (dir && !request.every(s => {
    try { createRequireForReal(path.join(dir, 'x.js')).resolve(s.module); return true; }
    catch { return false; }
  })) return null;
  return ['observed load bindings'];
}
function ordinaryRealQualifies(row, dir) {
  if (!row || !['NEW', 'ASK'].includes(row.verdict) || row.coverage === 'skipped:budget') return null;
  // a decided unit never changes: a NEW row whose written test passes lean's runner model is the unit's, held by no one
  { const t = realProposed(row); if (t && (t.check?.passed ?? 0) > 0 && (t.check?.failed ?? 0) === 0) return null; }
  const text = realStopOf(row);
  const hits = REAL_REASONS.filter(([, p]) => p.test(text)).map(([name]) => name);
  // a world call no stub answers keeps the unit out, unless every surface its stops name is the unit's load asking a
  // package (`the unit's reach: … loading asked the world (…; loading: get module:<a package>…`): the real graph loads
  // that package. A load that asked only the host (a core module, the process) keeps it out. LEAN_BREAK=real-load-surface:
  // any such call keeps it out, as before
  if (/asks the world where no stub answers/.test(text)) {
    const surfaces = [...text.matchAll(/needs a stub of a surface no test stubs: (.*?)(?:\)\)|$)/g)].map((m) => m[1]);
    const ofLoad = (sf) => /^the unit's reach: [^(]*loading asked the world/.test(sf) && /loading: (?:get|call|new|keys|has) module:(?!node:|process\b)/.test(sf.split('the load stubs are closed by')[0]);
    if (broken('real-load-surface') || !surfaces.length || !surfaces.every(ofLoad)) return null;
  }
  if (!hits.length || REAL_OTHER.test(text)) return null;
  const pkgs = [...new Set([...text.matchAll(/module:((?:@[^./ ;)]+\/)?[^./ ;)(]+)/g)].map((m) => m[1]).filter((x) => x !== 'process' && !x.startsWith('node:')))];
  if (pkgs.length && dir && hits.every((h) => h === 'load asked a package' || h === 'package binding read without a trap')) {
    const ok = pkgs.some((pkg) => { const k = `${pkg}\0${dir}`; if (!realResolves.has(k)) { let r = false; try { createRequireForReal(path.join(dir, 'x.js')).resolve(pkg); r = true; } catch { r = false; } realResolves.set(k, r); } return realResolves.get(k); })
      || (realHand.on && pkgs.some((pkg) => { try { return (realWorkspacePaths(dir)?.packages ?? []).some(([n]) => n === pkg); } catch { return false; } })); // (lane m-world-restate-built) a workspace member the hand-over supplies
    if (!ok) return null;
  }
  return hits;
}
const realProposed = (row) => (row?.records ?? []).find((x) => x && x.kind === 'new:proposed-test') ?? null;
export function realDecidesMore(first, second, reasons) {
  if (reasons?.includes('observed load bindings')) {
    const proposal = realProposed(second);
    const request = first.records?.find(r => r.kind === 'new:load-request')?.bindings;
    return !!request?.length && proposal?.mutants?.confirmed > 0 && proposal.check?.selected > 0 &&
      proposal.check.selected === proposal.check.passed && !proposal.check.world && !proposal.check.unsettled &&
      !proposal.check.notModelled && Array.isArray(proposal.loadWorld) &&
      request.every(binding => proposal.loadWorld.some(site => matchesLoadRequest(binding, site)));
  }
  if (!second) return false;
  const a = realProposed(first), b = realProposed(second);
  const passes = (t) => !!t && (t.check?.passed ?? 0) > 0 && (t.check?.failed ?? 0) === 0;
  if (passes(b) && !passes(a)) return true;
  if (first.verdict === 'ASK' && second.verdict && second.verdict !== 'ASK') return true;
  return false;
}
import { mapRow, componentLines, compileComponent, COMPONENT_INFIX, COMPONENT_EXTS, previewLoadsNothing } from './components.mjs'; // (lane hs-components) a component's rows on its own lines
import { reachOf, reachRule, sameKeys } from './reach-row.mjs'; // (lane hs-reach-honest) the changed statements a bounded PASS reached
import path from 'node:path';
import os from 'node:os';
import v8 from 'node:v8';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ts, unitNamed, sourceText, loadProgram, loadProgramOptions, sharedParses, parseStore, dropParses, fileDiagnostics, topLevelFunctions, findingUnit, parseUnitList, formatUnitList, MODULE_UNIT, TYPES_UNIT } from './common.mjs';
import { typedReading, typedReason, TYPED_SHARE } from './typed.mjs';
import { fileRunEqual } from './exec/file-run-equal.mjs'; // (lane m-hard-survivors, design/file-run-equal.md)
import { directiveRecords } from './lint/directives.mjs';
import { check } from './check.mjs';
import { recordedOption } from './exec/recorded.mjs'; // (lane m-hard-survivors, design/real-recorder.md) the calls the repository's runner recorded
import { certifyCorrespondence } from './rungs.mjs';
import { lintFile } from './lint/lint.mjs';
import { formatOp } from './patch.mjs';
import { runPair, setUnitSeconds, setFirstPassSeconds, UNIT_SECONDS, useUnitSlot, unitSecondsValue, hostTasks, takeTaskErrors , memoryFlags } from './exec/run.mjs';
import { openHunks, apartHunks, revertedHead, hunkWitness, pickWitness, HUNK_PAIRS, HUNK_PAIR_SHARE } from './exec/hunk-pairs.mjs'; // (lane hs-hunk-witness) a decision per hunk of a witnessed unit
import { loadSandboxList, useSandboxList } from './exec/sandbox-list.mjs';
import { recordUnitRoutes } from './exec/unit-route-record.mjs';
import { callersOf, calleesOf, runEqualOf } from './exec/callees.mjs';
import { siteKey } from './exec/sites.mjs';
import { findValues, readValues, VALUES_FILE } from './exec/spec.mjs';
import { checkPin } from './solve/pin.mjs';
import { projectConfigOf } from './project-config.mjs'; // the tsconfig that covers a file (lane w9cr)
// a reason names the file by its name in the checkout, never the temporary copy of a head or base ref (changedFiles
// temporary), wherever the run copied it (a row's reason and its records' are written with it, lane w9ab).
// LEAN_BREAK=reason-names: the copy's path stays
export function checkoutNamed(text, rel) {
  if (typeof text !== 'string' || broken('reason-names')) return text;
  return text.replace(/(?:[^\s:'"`()]*\/)?\.lean_(?:head|base)_\d+_([^\s:'"`()/]+)/g, (whole, name) => (name === path.basename(rel) ? rel : whole)); // a path to the copy, or its bare name (a site's file)
}
const TEST_FILE = /(?:^|[/\\])__tests__(?:[/\\]|$)|\.(?:spec|test)\.[cm]?[jt]sx?$/; // the test modules new-unit.mjs excludes from a unit's own load

const here = path.dirname(fileURLToPath(import.meta.url));
// every git runs in the C locale, so a message never depends on the machine's language
const GIT_ENV = { ...process.env, LC_ALL: 'C' };
const git = (repo, args) => { const r = closedSpawn(['-C', repo, ...args], { encoding: 'utf8', maxBuffer: 1 << 28, env: GIT_ENV }); if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr.trim()}`); return r.stdout; };
const CODE = /\.(ts|tsx|mts|cts)$/;
const JS = /\.(js|jsx|mjs|cjs)$/;

const hash = (value) => createHash('sha256').update(value).digest('hex');
const fileHash = (file) => hash(fs.readFileSync(file));

// LEAN_PHASE_CLOCK=1 (lane w9ca): one stderr line per reading phase, `lean phase <name> <ms> ms <side>=<digest>...`,
// each digest naming what the phase read on that side (two runs whose digests match read the same inputs there);
// stdout and every record are unchanged, and without the variable nothing is printed
// (a measuring aid) the programs LEAN_MEM_PROBE noted that are still reachable: their count, their distinct source files and
// the three places that built most of them
const livePrograms = () => { const all = globalThis.__leanPrograms; if (!all) return {}; const alive = all.filter((x) => x.ref.deref()); const files = new Set(); const at = new Map(); for (const x of alive) { for (const f of x.ref.deref().getSourceFiles()) files.add(f); at.set(x.at, (at.get(x.at) ?? 0) + 1); } return { programs: alive.length, programFiles: files.size, builtAt: [...at].sort((a, b) => b[1] - a[1]).slice(0, 3) }; };
// (lane m-tail-proof, design/typed-child.md) the typed reading in a child process that exits: its programs (one per tsconfig,
// emit on) are let go with the child and never sit beside the head readings this process keeps for the units' keys (n8n's
// cli program of 4,840 files beside 10,590 files of head readings passed the worker's 4 GB). The child reads the same budget
// clock (the process group's CPU). A child that ends without its result leaves every change unread, its exit named, never a
// crash of the run. LEAN_BREAK=typed-child: the reading in this process, as before
export const typedApart = { children: 0 }; // the typed readings run in a child (tests/typed-child.mjs)
function typedReadingApart(args) {
  const { budget, ...inProcess } = args;
  if (broken('typed-child')) return typedReading(inProcess);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-typed-')), inFile = path.join(dir, 'in.json'), outFile = path.join(dir, 'out.json');
  try {
    fs.writeFileSync(inFile, JSON.stringify({ root: args.root, project: args.project, changes: args.changes, wanted: args.wanted ? [...args.wanted] : null, budget }));
    const r = spawnSync(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'typed-child.mjs'), inFile, outFile], { stdio: ['ignore', 'inherit', 'inherit'], env: process.env });
    typedApart.children++;
    if (r.status === 0 && fs.existsSync(outFile)) return new Map(JSON.parse(fs.readFileSync(outFile, 'utf8')));
    const why = `the typed reading's process ended without a result (${r.signal ?? `exit ${r.status}`}): this file was not read`;
    return new Map(args.changes.map((c) => [c.rel, { equal: false, reason: why }]));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
// (lane m-built-output, design/built-output.md) the worker's progress: the phase it is in and the file it reads, written to
// the run's folder (progress.json) at each step, so the rows of a run its supervisor stops name where the intake stood
// (ci/supervise.mjs reconcileTasks). LEAN_BREAK=intake-named: no note, the rows as before
let progressFile = null;
export function noteProgress(at) {
  if (!progressFile || broken('intake-named')) return;
  // (the lead, 21 Nov) one atomic write (a file beside it, renamed over): the supervisor reads it at any instant (a declared
  // wait, ci/supervise.mjs declaredWait) and never a file half written
  try { fs.writeFileSync(progressFile + '.part', JSON.stringify(at)); fs.renameSync(progressFile + '.part', progressFile); } catch { /* a note never stops the run */ }
}
export function phase(name, inputs, fn) {
  noteProgress({ phase: name });
  if (phaseSecondsOn()) { const c0 = ownCpu(); const fn0 = fn; fn = () => { let out; try { out = fn0(); } catch (e) { addRunPhase(name, ownCpu() - c0); throw e; } if (out && typeof out.then === 'function') return out.finally(() => addRunPhase(name, ownCpu() - c0)); addRunPhase(name, ownCpu() - c0); return out; }; } // (design/unit-bound.md) this process's own CPU per phase
  // (lane m-tail-proof, a measuring aid) LEAN_MEM_TRACE=<file>: each phase's end, with the process's memory and the parse registry
  if (process.env.LEAN_MEM_TRACE && !process.env.LEAN_PHASE_CLOCK) { const t = performance.now(); const note = () => { const m = process.memoryUsage(); fs.appendFileSync(process.env.LEAN_MEM_TRACE, JSON.stringify({ phase: name, ms: Math.round(performance.now() - t), s: Math.round(performance.now() / 1000), rss: m.rss, heapUsed: m.heapUsed, parses: parseStore(), ...livePrograms() }) + '\n'); }; let out; try { out = fn(); } catch (e) { note(); throw e; } if (out && typeof out.then === 'function') return out.finally(note); note(); return out; }
  if (!process.env.LEAN_PHASE_CLOCK) return fn();
  const digest = (v) => hash(JSON.stringify(v ?? null)).slice(0, 16);
  const named = inputs && !Array.isArray(inputs) && typeof inputs === 'object' ? Object.entries(inputs).map(([k, v]) => `${k}=${digest(v)}`).join(' ') : `inputs=${digest(inputs)}`;
  const t = performance.now(), done = () => console.error(`lean phase ${name} ${Math.round(performance.now() - t)} ms ${named}`);
  let out;
  try { out = fn(); } catch (e) { done(); throw e; }
  if (out && typeof out.then === 'function') return out.finally(done);
  done(); return out;
}
const textsOf = (files) => files.map((f) => (f && fs.existsSync(f) ? fileHash(f) : null)); // by content: a temporary copy's name holds the pid

// Sort object keys so an adapter's property order does not change its meaning.
const canonical = (value) => Array.isArray(value) ? value.map(canonical) : value && typeof value === 'object'
  ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])])) : value;

export function runIdentity({ base, head, unitSet, leanVersion, libraryTableHash, adviceTableHash, dafnyVersion }) {
  return hash(JSON.stringify(canonical({ base, head, unitSet: [...unitSet].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))), leanVersion, libraryTableHash, adviceTableHash, dafnyVersion })));
}

export function unitKey({ parentText, candidateText, calleeSummaries, fileContext, imports, tsconfig, flags }) {
  return hash(JSON.stringify(canonical({ parentText, candidateText, calleeSummaries, fileContext, imports, tsconfig, flags })));
}

// lean's own version: the commit of the checkout that holds this file. A copy without its git history (a `git archive`,
// or a folder inside some other repository that does not track this file) is 'unknown', named by the hash of its
// sources, so a cached row is never reused across two different copies of lean
function leanVersion() {
  const tracked = ownRepoSpawn(here, ['ls-files', '--error-unmatch', path.basename(fileURLToPath(import.meta.url))], { encoding: 'utf8', env: GIT_ENV });
  const head = tracked.status === 0 ? ownRepoSpawn(here, ['rev-parse', 'HEAD'], { encoding: 'utf8', env: GIT_ENV }) : null;
  if (head && head.status === 0) return head.stdout.trim();
  const files = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) { const f = path.join(d, e.name); if (e.isDirectory()) { if (f !== path.join(here, 'tests')) walk(f); } else if (e.isFile()) files.push(f); } };
  walk(here);
  const h = createHash('sha256'); for (const f of files) h.update(path.relative(here, f)).update('\0').update(fs.readFileSync(f)).update('\0');
  return `unknown (no git history for this copy of lean); sources sha256 ${h.digest('hex')}`;
}

function runTools() {
  const version = spawnSync('dafny', ['--version'], { encoding: 'utf8', timeout: 20000 });
  if (version.error && version.error.code !== 'ENOENT') throw version.error;
  if (!version.error && version.status !== 0) throw new Error('Dafny version failed: ' + version.stderr);
  return {
    leanVersion: leanVersion(),
    libraryTableHash: fileHash(process.env.LEAN_LIBRARY_TABLE || path.join(here, 'translate/library.json')),
    adviceTableHash: fileHash(path.join(here, 'lint/advice.mjs')),
    dafnyVersion: version.error?.code === 'ENOENT' ? 'absent' : version.stdout.trim(),
  };
}

// One TypeScript program per tsconfig per side of a run, with every file of that side that the run reads as a root, shared
// by the intake, the lint and the cache key of every unit. The options are loadProgram's, for many roots at once. A file the
// program cannot read maps to {error} on its own; the other files of the program keep their reading. A file with no
// readable tsconfig (--no-project, none above it, an unparsable one) is not in the map: it is read alone as loadProgram
// reads it, one file at a time and let go, so another changed file's declarations never reach it.
function sharedReadings(files, project) {
  const out = new Map();
  const groups = new Map(); // tsconfig path -> [abs]
  for (const f of files) {
    const abs = path.resolve(f);
    const cfg = project === false ? '' : typeof project === 'string' ? projectConfigOf(abs, project) : (projectConfigOf(abs) ?? '');
    if (!cfg || !fs.existsSync(cfg)) continue;
    if (!groups.has(cfg)) groups.set(cfg, []);
    groups.get(cfg).push(abs);
  }
  for (const [cfg, roots] of groups) {
    let options;
    try {
      ({ options } = loadProgramOptions(roots[0], cfg));
      if (options.configFilePath !== cfg) continue; // set only when the tsconfig parsed
      if (options.jsx === undefined) options.jsx = ts.JsxEmit.ReactJSX;
    } catch (e) { for (const abs of roots) out.set(abs, { error: String(e.message) }); continue; }
    let program;
    try { program = ts.createProgram(roots, options, sharedParses(ts.createCompilerHost(options), options)); } // (lane w9ee) the files this reading parses are the ones each unit's programs read again
    catch (e) { for (const abs of roots) out.set(abs, { error: String(e.message) }); continue; }
    const checker = program.getTypeChecker();
    for (const abs of roots) {
      const sf = program.getSourceFile(abs);
      if (!sf) { out.set(abs, { error: `cannot read ${abs}` }); continue; }
      try { out.set(abs, { program, sf, checker, diagnostics: fileDiagnostics(program, sf), abs, projectFile: cfg }); }
      catch (e) { out.set(abs, { error: String(e.message) }); }
    }
  }
  return out;
}

function keySide(file, unit, loaded, project, repo, readingAlreadyLoaded) {
  if (!file) return { text: null, callees: [], fileContext: null, imports: [], tsconfig: null };
  if (!loaded.has(file)) {
    const reading = readingAlreadyLoaded ?? loadProgram(file, { project });
    if (reading.error) throw new Error(reading.error);
    // a file read alone is kept for its own units only: the two latest (parent and candidate) stay, an older one is let go
    if (!readingAlreadyLoaded) { const alone = [...loaded].filter(([, r]) => r.alone).map(([f]) => f); for (const f of alone.slice(0, Math.max(0, alone.length - 1))) loaded.delete(f); }
    const { sf, program, projectFile } = reading;
    const imports = [...new Set(ts.preProcessFile(sf.text, true, true).importedFiles.map((entry) => entry.fileName))].sort().map((specifier) => {
      const resolved = ts.resolveModuleName(specifier, file, program.getCompilerOptions(), ts.sys).resolvedModule;
      if (!resolved || resolved.isExternalLibraryImport) return { specifier };
      const relative = path.relative(path.resolve(repo), path.resolve(resolved.resolvedFileName));
      if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative) || secretPath(relative)
        || relative.split(path.sep).includes('node_modules')) return { specifier };
      return { specifier, file: relative, sha256: fileHash(resolved.resolvedFileName) };
    });
    const spans = [...topLevelFunctions(sf).values()].map(({ node }) => [node.getFullStart(), node.getEnd()]).sort((a, b) => a[0] - b[0]);
    let outside = '', end = 0;
    for (const [start, stop] of spans) { outside += sf.text.slice(end, start); end = stop; }
    outside += sf.text.slice(end);
    loaded.set(file, { ...reading, ...(readingAlreadyLoaded ? {} : { alone: true }), fileContext: hash(outside), imports, tsconfig: projectFile && fs.existsSync(projectFile) ? fileHash(projectFile) : null });
  }
  const { sf, checker, fileContext, imports, tsconfig } = loaded.get(file), units = topLevelFunctions(sf);
  const textOf = (name) => units.get(name)?.node.getFullText(sf) ?? null;
  // the module unit's own text is the file outside its functions (fileContext); it calls no unit of the file at evaluation
  if (unit === MODULE_UNIT) return { text: fileContext, callees: [], fileContext, imports, tsconfig };
  return { text: textOf(unit), callees: calleesOf(sf, checker, unit).map(({ callee }) => ({ callee, text: textOf(callee) })).sort((a, b) => a.callee.localeCompare(b.callee)), fileContext, imports, tsconfig };
}

function readCache(file, key, context) {
  try {
    const record = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (record.key === key && record.context === context && record.row?.coverage === 'checked'
      && record.row.certificate?.identity && record.row.certificate.verdict === record.row.verdict
      && record.row.certificate.unit === record.row.unit) return record.row;
  } catch (e) {
    if (e.code !== 'ENOENT') console.error('Cache read ignored: ' + (e.code ?? e.name));
  }
  return null;
}

function writeCache(file, record) {
  const temporary = file + '.' + process.pid + '.tmp';
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(temporary, JSON.stringify(record, null, 1));
    fs.renameSync(temporary, file);
  } catch (e) {
    console.error('Cache write ignored: ' + (e.code ?? e.name));
  } finally { fs.rmSync(temporary, { force: true }); }
}

// Only names are inspected. Secret contents never enter the change set.
export function secretPath(file) {
  return sensitivePath(file);
}

// `--units` (design/w7a-lean-witnesses.md): the units a run checks, each `path::unit` (the path relative to the repo) or a
// bare unit name; null checks every changed unit. A unit not listed gets no task and no row: the run answers a narrower
// question, and the ledger still lists every edit. LEAN_BREAK=w7a-units ignores the list.
export function unitFilter(list) {
  if (list && !Array.isArray(list)) {
    if (!Array.isArray(list.only) || !list.only.every(pair => Array.isArray(pair) && pair.length === 2 &&
        pair.every(name => typeof name === 'string' && name.length))) throw new Error('invalid open-unit selection');
    const keys = new Set(list.only.map(pair => JSON.stringify(pair)));
    return (file,unit) => keys.has(JSON.stringify([file,unit]));
  }
  if (!list?.length || process.env.LEAN_BREAK === 'w7a-units') return null;
  const names = new Set(list.map((t) => String(t).replace(/^\.\//, '')));
  // (the lead) `path::*` names every unit of that file: the incremental coverage run (d3 bench: delta) asks lean again about
  // whole files whose outcome is still undecided, and a new lean may cut a file into other units than the stored rows name
  return (file, unit) => names.has(unit) || names.has(`${file}::${unit}`) || names.has(`${file}::*`);
}

// lane B's witnesses of a WITNESS row, one per site and in lane B's order (design/w7a-lean-witnesses.md): two witnesses
// are one site when they differ on the same field, between the same two operations, at the same candidate line. Each is
// the row's witness form without its record. LEAN_BREAK=w7a-witnesses keeps the first only.
const witnessForm = (w) => ({ input: w.input, args: w.args, where: w.where, ...(w.worldChoices ? {worldChoices:w.worldChoices} : {}), ...(w.recipeData ? { recipeData: w.recipeData } : {}), ...(w.programData ? { programData: w.programData } : {}), ...(w.through ? { through: w.through } : {}), ...(Array.isArray(w.patch) ? { patch: w.patch, patchSummary: w.patchSummary } : {}) });
// (lane hs-witness-sides) the sides lane B read off the observations (`where.at`, exec/run.mjs witnessSides) say what
// differs, not which operation a site is: the site key reads the `where` without them, as before they were read
const siteWhere = (where) => (where && where.at !== undefined ? { ...where, parent: undefined, candidate: undefined } : where);
// (lane hs-speed-units, design/hs-speed-units.md) a certificate's lane B holds each witness in the form check.mjs gives
// every certificate (its input, its arguments, where it differs, what it came through), never the witness's two
// observations and its record: those are the row's (`witness`, the record of its first) and the unit's (`record`). A
// caller's row put lane B's whole result there: n8n#42388's caller rows held 8 witnesses with a 3-4 MB record each, 64 MB
// a row and 558 MB over the run, and its report passed the length of a string. LEAN_BREAK=hs-speed-row-bound: whole
export function certificateLaneB(b) {
  if (!b || !Array.isArray(b.witnesses) || broken('hs-speed-row-bound')) return b;
  return { ...b, witnesses: b.witnesses.map((w) => ({ input: w.input, args: w.args, ...(w.parentArgs ? { parentArgs: w.parentArgs } : {}), where: w.where, ...(w.through ? { through: w.through } : {}) })) };
}
export function siteWitnesses(witnesses) {
  const seen = new Set(), out = [];
  for (const w of witnesses ?? []) {
    const key = siteKey(siteWhere(w?.where));
    if (!seen.has(key)) { seen.add(key); out.push(witnessForm(w)); }
  }
  return process.env.LEAN_BREAK === 'w7a-witnesses' ? out.slice(0, 1) : out;
}

// The caller supplies file metadata, units and lint findings.
// This function performs no IO and never runs a lane.
export function selectUnits(changedFiles, opts = {}) {
  if (opts.decidedUnits?.size) { const d = opts.decidedUnits; return selectUnits(changedFiles, { ...opts, decidedUnits: null }).filter((x) => !d.has(`${x.unit.file}\n${x.unit.name}`)); } // (design/file-run-equal.md)
  const listed = unitFilter(opts.units);
  return changedFiles.flatMap((file) => {
    if (opts.paths && !opts.paths(file.file)) return [];
    if (listed) return selectUnits([file], { ...opts, units: null }).filter((x) => listed(file.file, x.unit.name));
    const stub = { file: file.file, name: '(file)', start: 1, end: 1 };
    const skipped = (reason) => [{ unit: stub, decision: 'skipped', reason }];
    if (secretPath(file.file)) return skipped('secret-path');
    if (file.binary) return skipped('binary');
    // a JavaScript file is read unit by unit as a TypeScript file is (allowJs, checkJs): every unit is listed, and one whose
    // inputs carry no declared type is refused by the lint by name (untyped-js), its lane B verdict kept in the row
    if (!CODE.test(file.file) && !JS.test(file.file) && !file.component) return []; // (lane hs-components) a compiled component is read as its emitted module
    // a unit present at the parent and absent at the head is a row of its own, whatever else the file's reading does
    const removed = (file.removed ?? []).map((u) => ({ unit: { ...u, file: file.file }, decision: 'removed', reason: 'present at the parent, absent at the head' }));
    if (file.error) return [...(file.units?.length ? file.units.map((u) => ({ ...u, file: file.file })) : file.removed?.length ? [] : [stub]).map((unit) => ({ unit, decision: 'failed', reason: 'loader' })), ...removed];
    return [...(file.units ?? []).map((u) => ({
      unit: { ...u, file: file.file },
      decision: u.error ? 'failed' : u.findings?.length ? 'refused' : 'check',
      reason: u.error ? 'harness' : u.findings?.[0]?.rule ?? 'selected for checking',
    })), ...removed];
  });
}

// --text: a file read here is text by lean's reading (ci/ledger.mjs binaryBytes), git's NUL guess aside
function changedRanges(repo, base, head, rel, deleted) {
  const out = git(repo, ['diff', '--no-ext-diff', '--no-textconv', '--unified=0', '--no-color', '--no-renames', '--text', base, ...(head === 'WORKTREE' ? [] : [head]), '--', rel]);
  return [...out.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)].map((m) => {
    const start = Number(m[deleted ? 1 : 3]), count = Number(m[deleted ? 2 : 4] ?? 1);
    // a hunk of zero lines on this side (lines removed, none added) is the gap after line `start`: it changes a unit only when
    // the gap lies inside it, never the unit that ends at `start` or the one that begins just after
    return count === 0 ? [start + 0.5, start + 0.5] : [start, start + count - 1];
  });
}

// `keep`: the unit names the caller keeps (the units the ledger routes to); a unit outside it is not linted, since each
// unit's findings come from its own lint call. LEAN_BREAK=w9f-lint-routed lints every unit (tests/typed-reuse-gate.mjs)
// The units are linted in one call over all their spans (`once`), its findings handed to each unit by findingUnit as each
// unit's own call hands them: the lint's whole-file preparation (the apply/call rewrite, every callback's environment,
// the exception and generator readings) ran once per unit, 8.75 s each on a 58-unit test file of n8n#42117 (507 s). A
// unit's lint call that throws is that unit's error alone, so a throw of the shared call falls back to one call per
// unit. LEAN_BREAK=w9f-lint-once lints unit by unit (tests/typed-reuse-gate.mjs)
// `listed` (the --units filter of this file, unit name -> boolean): a kept unit it leaves out is named with its lines and
// never linted, since it gets no task and no row (selectUnits drops it); its name still tells the callers' step it changed.
// Linting it was the whole budget of a run on one 51-line unit when the PR also changed a 1386-line test file (Checkmate#3797:
// 156 per-unit translations of the test's callbacks, 322 s). LEAN_BREAK=w9u-units-lint lints every kept unit
// LEAN_BREAK=lint-wanted lints every unit in range, routed or not, listed or not (lane w9k); `loaded.linted` counts the units
// whose lint the run read, per file, summed on the report as `rows.linted` (tests/w9k-new-code.mjs)
export function changedUnits(loaded, ranges, file, keep = null, listed = null) {
  const { sf } = loaded, units = topLevelFunctions(sf);
  const all = broken('lint-wanted');
  const kept = keep && !broken('w9f-lint-routed') && !all ? keep : null;
  const linted = listed && !broken('w9u-units-lint') && !all ? listed : () => true;
  const spans = [...units.values()].flatMap((u) => {
    if (kept && !kept.has(u.name)) return [];
    const start = sf.getLineAndCharacterOfPosition(u.node.getStart(sf)).line + 1;
    const end = sf.getLineAndCharacterOfPosition(u.node.getEnd()).line + 1;
    return ranges.some(([a, b]) => a <= end && start <= b) ? [{ u, start, end }] : [];
  });
  const lintSpans = spans.filter(({ u }) => linted(u.name));
  let once = null;
  if (loaded.checker && lintSpans.length > 1 && !broken('w9f-lint-once')) {
    try { once = lintFile(file, lintSpans.map(({ start, end }) => [start, end]), { loaded, units: lintSpans.map(({ u }) => u.name) }); } catch { once = null; } // (lane m-speed, design/lint-routed-only.md) the units it reads, named
  }
  return spans.map(({ u, start, end }) => {
    const named = { name: u.name, start, end, ...(u.enclosingUnit ? { enclosingUnit: u.enclosingUnit.name } : {}) };
    if (!linted(u.name)) return { ...named, findings: [], unlisted: true };
    if (loaded.checker) loaded.linted = (loaded.linted ?? 0) + 1;
    try { return { ...named, findings: loaded.checker ? (once ?? lintFile(file, [[start, end]], { loaded, units: [u.name] })).filter(f => findingUnit(sf, units, f)?.name === u.name) : [] }; }
    catch (e) { return { name: u.name, start, end, error: String(e.message).slice(0, 300) }; }
  });
}

// (lane q-outside, design/implicit-constructor.md) the implicit constructors (common.mjs implicitConstructorUnit) the
// ledger routes an instance field's edit to: a unit of the class's lines, no lint finding (it has no text of its own)
function implicitCtorUnits(sf, routed, listed) {
  const have = new Set(listed.map((u) => u.name)), line = (p) => sf.getLineAndCharacterOfPosition(p).line + 1;
  return [...routed].filter((name) => /\.constructor$/.test(name) && !have.has(name)).flatMap((name) => {
    const u = unitNamed(sf, name);
    return u?.implicit ? [{ name, start: line(u.node.getStart(sf)), end: line(u.node.getEnd()), findings: [], implicit: true }] : [];
  });
}

// the units of the parent text that the head text no longer has, by name, with the parent's own lines; the two texts are
// read for their syntax only, so a head that fails to load in the program still shows which units it kept
function removedUnits(rel, parentText, headText) {
  const read = (text) => ts.createSourceFile(rel, sourceText(text, rel), ts.ScriptTarget.Latest, true); // the text a program's host reads (common.mjs sourceText)
  const parent = read(parentText), kept = headText === null ? new Map() : topLevelFunctions(read(headText));
  return [...topLevelFunctions(parent).values()].filter((u) => !kept.has(u.name)).map((u) => ({
    name: u.name, ...(u.enclosingUnit ? { enclosingUnit: u.enclosingUnit.name } : {}), start: parent.getLineAndCharacterOfPosition(u.node.getStart(parent)).line + 1, end: parent.getLineAndCharacterOfPosition(u.node.getEnd()).line + 1 }));
}

// (lane hs-load-rest, design/hs-load-rest.md rule R) a removed unit compared through the units that called it: a removed
// function or class member (named, not a constructor, not nested: a nested one is its enclosing unit's) whose every
// reference in the parent's file, outside its own text, lies in a unit that has a row of this run (a changed unit, or a
// removed one so compared), none of them at module level, while no file of the head names it and no other file of the
// parent does (`git grep -w`, any file; a script's top-level function is the program's global). The parent side of each
// of those rows runs the removed code where the parent reached it, the head side what replaced it: the row is
// `covered-by` them (the checker reads the piece through them, as a nested unit's through its enclosing unit's). Any
// other reference keeps the row `removed` (no comparison holds it). LEAN_BREAK=hs-removed-through-callers
const NAMED_UNIT = /^([A-Za-z_$][\w$]*)(?:\.(#?[A-Za-z_$][\w$]*))?$/;
function removedThroughCallers(rows, files, repo, base, head) {
  if (broken('hs-removed-through-callers')) return;
  const read = (rel, text) => ts.createSourceFile(rel, sourceText(text, rel), ts.ScriptTarget.Latest, true);
  // the positions of every reference to `name`: an identifier for a function (not a property name), a property name or a
  // string-keyed element access for a member; declarations of the name are no reference
  const refs = (sf, name, member) => {
    const out = [];
    const walk = (n) => {
      if ((ts.isIdentifier(n) || ts.isPrivateIdentifier(n)) && n.text === name) {
        const p = n.parent, declared = p?.name === n && (ts.isFunctionDeclaration(p) || ts.isMethodDeclaration(p) || ts.isPropertyDeclaration(p) || ts.isGetAccessorDeclaration(p) || ts.isSetAccessorDeclaration(p) || ts.isVariableDeclaration(p) || ts.isClassDeclaration(p));
        const property = (ts.isPropertyAccessExpression(p) || ts.isPropertyAssignment(p) || ts.isPropertySignature(p) || ts.isMethodSignature(p)) && p.name === n;
        if (!declared && (member || !property || ts.isShorthandPropertyAssignment(p))) out.push(n.getStart(sf));
      } else if (member && ts.isStringLiteralLike(n) && n.text === name) out.push(n.getStart(sf)); // obj['m'], a key named by text
      n.forEachChild(walk);
    };
    walk(sf);
    return out;
  };
  const byFile = new Map();
  for (const r of rows) if (r.decision === 'removed' && !r['covered-by'] && !r.caller) { const m = NAMED_UNIT.exec(r.unit); if (m && m[2] !== 'constructor') (byFile.get(r.file) ?? byFile.set(r.file, []).get(r.file)).push({ row: r, name: m[2] ?? m[1], member: !!m[2] }); }
  if (!byFile.size) return;
  const wanted = []; // per removed unit: the units its parent references lie in
  for (const [rel, list] of byFile) {
    const entry = files.find((e) => e.file === rel);
    if (!entry?.baseFile || !entry.headFile || entry.deleted || entry.error || entry.component) continue;
    let ps, hs;
    try { ps = read(rel, fs.readFileSync(entry.baseFile, 'utf8')); hs = read(rel, fs.readFileSync(entry.headFile, 'utf8')); } catch { continue; }
    const script = !ps.statements.some((s) => ts.isImportDeclaration(s) || ts.isExportDeclaration(s) || ts.isExportAssignment(s) || (ts.getCombinedModifierFlags(s) & ts.ModifierFlags.Export));
    const parentUnits = topLevelFunctions(ps);
    const units = [...parentUnits.values()].filter((u) => !u.enclosingUnit).map((u) => ({ name: u.name, s: u.node.getStart(ps), e: u.node.end })); // a nested unit is its enclosing unit's
    const exports = ps.statements.some((s) => ts.isExportDeclaration(s) || ts.isExportAssignment(s)); // `export { f }`: any function may be named by it
    for (const x of list) {
      const own = parentUnits.get(x.row.unit) && { s: parentUnits.get(x.row.unit).node.getStart(ps), e: parentUnits.get(x.row.unit).node.end };
      if (!own || refs(hs, x.name, x.member).length) continue; // the head names it: a caller left (no comparison holds it)
      const at = refs(ps, x.name, x.member).filter((p) => p < own.s || p >= own.e);
      const holders = at.map((p) => units.filter((u) => u.s <= p && p < u.e).sort((a, b) => (a.e - a.s) - (b.e - b.s))[0]?.name ?? null);
      if (!holders.length || holders.includes(null)) continue; // no reference (nothing runs it) or one at module level
      let top = parentUnits.get(x.row.unit).node; while (top.parent && top.parent !== ps) top = top.parent; // its top-level statement (`export const f = () => ...`)
      const exported = x.member || script || exports || (ts.getCombinedModifierFlags(top) & ts.ModifierFlags.Export) !== 0;
      wanted.push({ ...x, rel, holders: [...new Set(holders)], exported });
    }
  }
  // names other files may hold (members, exported or global functions): any file of either side naming them keeps the row removed
  const grepNames = [...new Set(wanted.filter((w) => w.exported).map((w) => w.name.replace(/^#/, '')))];
  const elsewhere = new Map(); // name -> set of files naming it
  const grep = (rev) => {
    if (!grepNames.length) return;
    const r = closedSpawn(['-C', repo, 'grep', '-I', '-o', '-w', '-F', ...grepNames.flatMap((n) => ['-e', n]), ...(rev === 'WORKTREE' ? [] : [rev]), '--', '.'], { encoding: 'utf8', maxBuffer: 1 << 28, env: GIT_ENV });
    if (r.status !== 0 && r.status !== 1) { for (const n of grepNames) elsewhere.set(n, new Set(['(git grep failed)'])); return; }
    for (const line of r.stdout.split('\n')) {
      const parts = rev === 'WORKTREE' ? line.split(':') : line.slice(rev.length + 1).split(':');
      if (parts.length < 2) continue;
      const word = parts.pop(), file = parts.join(':');
      (elsewhere.get(word) ?? elsewhere.set(word, new Set()).get(word)).add(file);
    }
  };
  grep(base); grep(head);
  const byUnit = new Map(rows.filter((r) => !r.caller).map((r) => [`${r.file}\0${r.unit}`, r]));
  const through = new Map(); // a removed row -> the units it is compared through
  for (let grew = true; grew;) { // a removed caller counts once its own row is so compared
    grew = false;
    for (const w of wanted) {
      if (through.has(w.row)) continue;
      if (w.exported && [...(elsewhere.get(w.name.replace(/^#/, '')) ?? [])].some((f) => f !== w.rel)) continue;
      const ok = w.holders.every((h) => { const r = byUnit.get(`${w.rel}\0${h}`); return r && (r.decision !== 'removed' || r['covered-by'] || through.has(r)); });
      if (ok) { through.set(w.row, w.holders); grew = true; }
    }
  }
  for (const [row, holders] of through) {
    row['covered-by'] = holders.join(', ');
    row.reason = `present at the parent, absent at the head: compared through the rows of the units that called it in the parent (${holders.join(', ')}); no file of the head names it`;
  }
}

// (lane r3-removed, design/removed-references.md) what names a removed unit that no comparison holds: on every `removed`
// row (no covered-by), the references to its name outside its own text in its file at the parent and at the head (the
// same reading as rule R above), and the other files that name it on either side (`git grep -w -F`, any file, every
// tracked text); for a deleted file's module unit, the files that name the file by its stem. The row says what was
// searched and what was found (`references`), so a reader decides a removal by it: a removed unit nothing names on either
// side changes nothing any code of the repository runs. It decides nothing itself. A unit name lean cannot read as one
// name (a computed key, a nested unit) is `references: { unread }`. LEAN_BREAK=removed-references: no field, as before
function removedReferences(rows, files, repo, base, head) {
  if (broken('removed-references')) return;
  const read = (rel, text) => ts.createSourceFile(rel, sourceText(text, rel), ts.ScriptTarget.Latest, true);
  const idents = (sf, name) => { const out = []; const walk = (n) => { if ((ts.isIdentifier(n) || ts.isPrivateIdentifier(n) || ts.isStringLiteralLike(n)) && n.text === name) out.push(n.getStart(sf)); n.forEachChild(walk); }; walk(sf); return out; };
  const todo = rows.filter((r) => r.decision === 'removed' && !r['covered-by'] && !r.caller);
  if (!todo.length) return;
  const words = new Map(); // row -> the word searched for
  for (const r of todo) {
    if (r.unit === MODULE_UNIT || r.unit === '(types)') { const stem = path.basename(r.file).replace(/\.[^.]+$/, '').replace(COMPONENT_INFIX, ''); words.set(r, { word: stem, file: true }); continue; }
    const m = NAMED_UNIT.exec(r.unit); if (!m) { r.references = { unread: 'a unit name lean does not read as one name (a computed key or a nested unit)' }; continue; }
    words.set(r, { word: (m[2] && m[2] !== 'constructor' ? m[2] : m[1]).replace(/^#/, ''), file: false });
  }
  const stemOf = (rel) => path.basename(rel).replace(/\.[^.]+$/, '').replace(COMPONENT_INFIX, '');
  const deleted = (r) => !!files.find((e) => e.file === r.file)?.deleted; // a deleted file's rows: the file by its stem is searched too
  const names = [...new Set([...[...words.values()].map((w) => w.word), ...todo.filter(deleted).map((r) => stemOf(r.file))])];
  const found = { base: new Map(), head: new Map() }, first = { base: new Map(), head: new Map() }; let failed = null, changedFiles;
  const grep = (rev, side) => {
    if (!names.length) return;
    const r = closedSpawn(['-C', repo, 'grep', '-I', '-n', '-o', '-w', '-F', ...names.flatMap((n) => ['-e', n]), ...(rev === 'WORKTREE' ? [] : [rev]), '--', '.'], { encoding: 'utf8', maxBuffer: 1 << 28, env: GIT_ENV });
    if (r.status !== 0 && r.status !== 1) { failed = `git grep at ${rev} exited ${r.status}`; return; }
    for (const line of r.stdout.split('\n')) {
      const parts = rev === 'WORKTREE' ? line.split(':') : line.slice(rev.length + 1).split(':');
      if (parts.length < 3) continue;
      const word = parts.pop(), at = parts.pop(), file = parts.join(':');
      (found[side].get(word) ?? found[side].set(word, new Set()).get(word)).add(file);
      if (!first[side].has(`${word}\0${file}`)) first[side].set(`${word}\0${file}`, `${file}:${at}`);
    }
  };
  grep(base, 'base'); grep(head, 'head');
  for (const [r, w] of words) {
    const entry = files.find((e) => e.file === r.file);
    let parentFile = null, headFile = null;
    try {
      const parentText = entry?.baseFile ? fs.readFileSync(entry.baseFile, 'utf8') : (() => { const g = closedSpawn(['-C', repo, 'show', `${base}:${r.file}`], { encoding: 'utf8', maxBuffer: 1 << 28, env: GIT_ENV }); return g.status === 0 ? g.stdout : null; })(); // a deleted file's parent text from git
      if (parentText !== null) { const ps = read(r.file, parentText), own = w.file ? null : topLevelFunctions(ps).get(r.unit); const at = idents(ps, w.word); parentFile = w.file ? 0 : own ? at.filter((p) => p < own.node.getStart(ps) || p >= own.node.end).length : null; }
      if (entry?.headFile && !entry.deleted) headFile = idents(read(r.file, fs.readFileSync(entry.headFile, 'utf8')), w.word).length; else headFile = 0;
    } catch { parentFile = parentFile ?? null; }
    const others = (side) => [...(found[side].get(w.word) ?? [])].filter((f) => f !== r.file).sort();
    const firstAt = (side, word) => { const f = [...(found[side].get(word) ?? [])].filter((x) => x !== r.file).sort()[0]; return f ? first[side].get(`${word}\0${f}`) ?? f : null; }; // the first place another file names it
    // the package whose public entry the file is (its manifest's main, module, types, bin or exports names it): a consumer
    // outside the repository may call what it exported, which no search of the repository sees
    const entryOf = (() => { for (let d = path.dirname(r.file), i = 0; i < 40; i++) { const g = closedSpawn(['-C', repo, 'show', `${base}:${d === '.' ? '' : d + '/'}package.json`], { encoding: 'utf8', env: GIT_ENV }); if (g.status === 0) { let m = null; try { m = JSON.parse(g.stdout); } catch { m = null; } const rel = './' + path.relative(d, r.file).split(path.sep).join('/'); const vals = JSON.stringify([m?.main, m?.module, m?.types, m?.bin, m?.exports]); return m && (vals.includes(`"${rel}"`) || vals.includes(`"${rel.slice(2)}"`)) ? `${d === '.' ? '' : d + '/'}package.json` : null; } if (d === '.' || d === '') break; d = path.dirname(d); } return null; })();
    const ofFile = !w.file && deleted(r) ? (() => { const st = stemOf(r.file), o = (side) => [...(found[side].get(st) ?? [])].filter((f) => f !== r.file).sort(); return { word: st, otherFiles: { base: o('base').slice(0, 20), head: o('head').slice(0, 20) }, counts: { base: o('base').length, head: o('head').length } }; })() : null;
    r.references = failed ? { word: w.word, unread: failed } : { word: w.word, of: w.file ? 'the file, by its stem' : 'the unit, by its name', parentFile, headFile, otherFiles: { base: others('base').slice(0, 20), head: others('head').slice(0, 20) }, counts: { base: others('base').length, head: others('head').length }, first: { base: firstAt('base', w.word), head: firstAt('head', w.word) }, ...(entryOf ? { publicEntry: entryOf } : {}), ...(ofFile ? { file: ofFile } : {}), limit: 'a textual search of each side: a name built at run time (a computed key, an eval) is not seen', search: 'git grep -I -w -F, every tracked text of each side' };
    if (!failed && !broken('removed-imports')) r.references.imports = importEdges(r, w, found, repo, base, head, changedFiles ??= changedSet(repo, base, head));
  }
}

// (lane r3-checks, design/removed-imports.md) The import edges of a removed unit, on each side: every file the search found
// naming it (its word; for a deleted file's units also the file's stem) is read as code (TypeScript's parse of that side's
// text) and put in one class: `importers` (an import, export-from, require or dynamic import whose specifier resolves to
// the unit's file and binds its name, or binds the whole module: a namespace, a default, a require; for a module or types
// unit any import of the file), `declares` (no such edge; the file declares the name itself: another binding, a moved
// copy or a committed bundle), `importsOther` (it imports the name from another module), `other` (it names it in code with
// none of these: reached through an object or a global, which no import shows) and `text` (a file that is not code). Each
// entry is {file, changed}: whether the change adds, modifies or deletes that file. The unit's own file at the head is
// classed too (`own`). A specifier resolves by its relative path (with the code extensions and an index), else by its
// last two path parts and more (an alias such as `$lib/...`). A member unit (Class.m) is reached through its object, never
// an import: `unread`. It decides nothing itself. LEAN_BREAK=removed-imports: no field, as before
const IMPORT_CODE = new RegExp(`\\.(?:[cm]?[jt]sx?|${COMPONENT_EXTS.join('|')})$`); // (lane m-reach) code files: the code extensions and the component compilers' (COMPILERS)
const IMPORT_MAX = 200; const ALIAS_HEADS = { starts: ['$', '@'], whole: ['~'] }; // (lane m-reach) the path parts an alias begins with (`$lib/x`, `@/x`, a scope, `~/x`): not a part of the file's own path
function changedSet(repo, base, head) {
  const g = closedSpawn(['-C', repo, 'diff', '--name-only', '--no-renames', base, head], { encoding: 'utf8', maxBuffer: 1 << 26, env: GIT_ENV });
  return g.status === 0 ? new Set(g.stdout.split('\n').filter(Boolean)) : null;
}
function importEdges(r, w, found, repo, base, head, changed) {
  const m = NAMED_UNIT.exec(r.unit);
  if (!w.file && m && m[2]) return { unread: 'a member is reached through its object: no import edge names it' };
  if (!changed) return { unread: 'git diff of the two commits failed' };
  const stem = path.basename(r.file).replace(/\.[^.]+$/, '').replace(COMPONENT_INFIX, '');
  const noExt = r.file.replace(/\.[cm]?[jt]sx?$/, '').replace(/\/index$/, '');
  const resolves = (from, spec) => {
    if (typeof spec !== 'string' || !spec) return false;
    const bare = spec.replace(/[?#].*$/, '').replace(/\.[cm]?[jt]sx?$/, '');
    if (spec.startsWith('.')) {
      const p = path.posix.normalize(path.posix.join(path.posix.dirname(from), bare)).replace(/\/index$/, '');
      return p === noExt || p === r.file || p + '/index' === noExt;
    }
    const parts = bare.split('/').filter((x) => x && !ALIAS_HEADS.starts.some((h) => x.startsWith(h)) && !ALIAS_HEADS.whole.includes(x));
    return parts.length >= 2 && (noExt === parts.join('/') || noExt.endsWith('/' + parts.join('/')));
  };
  const read = (rel, text) => ts.createSourceFile(rel, sourceText(text, rel), ts.ScriptTarget.Latest, true);
  const classify = (rel, text) => {
    if (!IMPORT_CODE.test(rel)) return 'text';
    let sf; try { sf = read(rel, text); } catch { return 'other'; }
    let edge = false, otherImport = false, declares = false, named = false;
    const binds = (clause) => { // an import clause binds the unit's name, or the whole module
      if (!clause) return true; // a side-effect import of the file: the module, whole
      if (w.file || clause.name) return true; // a module unit: any import; a default import: the module's default
      const nb = clause.namedBindings;
      if (!nb || ts.isNamespaceImport(nb)) return true;
      return nb.elements.some((e) => (e.propertyName ?? e.name).text === w.word);
    };
    const visit = (n) => {
      if (ts.isImportDeclaration(n) && ts.isStringLiteralLike(n.moduleSpecifier)) {
        if (resolves(rel, n.moduleSpecifier.text)) { if (binds(n.importClause)) edge = true; }
        else if (n.importClause?.namedBindings && ts.isNamedImports(n.importClause.namedBindings) && n.importClause.namedBindings.elements.some((e) => (e.propertyName ?? e.name).text === w.word)) otherImport = true;
      } else if (ts.isExportDeclaration(n) && n.moduleSpecifier && ts.isStringLiteralLike(n.moduleSpecifier)) {
        const all = !n.exportClause || ts.isNamespaceExport(n.exportClause);
        const mine = all || w.file || n.exportClause.elements.some((e) => (e.propertyName ?? e.name).text === w.word);
        if (resolves(rel, n.moduleSpecifier.text)) { if (mine) edge = true; } else if (!all && mine) otherImport = true;
      } else if (ts.isCallExpression(n) && n.arguments.length && ts.isStringLiteralLike(n.arguments[0]) &&
                 (n.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(n.expression) && n.expression.text === 'require'))) {
        if (resolves(rel, n.arguments[0].text)) edge = true;
      } else if (ts.isImportEqualsDeclaration(n) && ts.isExternalModuleReference(n.moduleReference) && ts.isStringLiteralLike(n.moduleReference.expression)) {
        if (resolves(rel, n.moduleReference.expression.text)) edge = true;
      }
      if ((ts.isIdentifier(n) || ts.isStringLiteralLike(n)) && n.text === w.word) {
        named = true;
        const p = n.parent;
        if (p && p.name === n && (ts.isFunctionDeclaration(p) || ts.isClassDeclaration(p) || ts.isVariableDeclaration(p) || ts.isMethodDeclaration(p) || ts.isPropertyDeclaration(p) || ts.isPropertyAssignment(p) || ts.isInterfaceDeclaration(p) || ts.isTypeAliasDeclaration(p) || ts.isEnumDeclaration(p))) declares = true;
      }
      n.forEachChild(visit);
    };
    visit(sf);
    return edge ? 'importers' : declares ? 'declares' : otherImport ? 'importsOther' : named ? 'other' : 'text';
  };
  const out = { read: 'TypeScript parse of each file of the side the search found naming it; a specifier resolves by its relative path, else by its last path parts', limit: 'a name built at run time, or reached through a re-export chain of an unchanged file, is not seen' };
  for (const [side, rev] of [['parent', base], ['head', head]]) {
    const key = side === 'parent' ? 'base' : 'head';
    const files = new Set([...(found[key].get(w.word) ?? []), ...(w.file || !r.file ? [] : found[key].get(stem) ?? [])].filter((f) => f !== r.file));
    if (files.size > IMPORT_MAX) { out[side] = { unread: `${files.size} files name it, at most ${IMPORT_MAX} are read` }; continue; }
    const got = { importers: [], declares: [], importsOther: [], other: [], text: [] };
    for (const f of [...files].sort()) {
      const g = closedSpawn(['-C', repo, 'show', `${rev}:${f}`], { encoding: 'utf8', maxBuffer: 1 << 28, env: GIT_ENV });
      const k = g.status === 0 ? classify(f, g.stdout) : 'other';
      got[k].push({ file: f, changed: changed.has(f) });
    }
    out[side] = got;
  }
  if (head && !files_deleted(r, repo, head)) {
    const g = closedSpawn(['-C', repo, 'show', `${head}:${r.file}`], { encoding: 'utf8', maxBuffer: 1 << 28, env: GIT_ENV });
    out.own = g.status === 0 ? classifyOwn(g.stdout) : 'other';
  } else out.own = 'deleted';
  return out;
  function classifyOwn(text) { // the unit's own file at the head: still naming the word only through an import of another module (a move), or not at all
    if (!IMPORT_CODE.test(r.file)) return 'text';
    let sf; try { sf = read(r.file, text); } catch { return 'other'; }
    let imported = false, named = 0;
    const visit = (n) => {
      if (ts.isImportDeclaration(n) && n.importClause?.namedBindings && ts.isNamedImports(n.importClause.namedBindings) && n.importClause.namedBindings.elements.some((e) => (e.propertyName ?? e.name).text === w.word)) imported = true;
      if ((ts.isIdentifier(n) || ts.isStringLiteralLike(n)) && n.text === w.word) named++;
      n.forEachChild(visit);
    };
    visit(sf);
    return !named ? 'none' : imported ? 'importsOther' : 'other';
  }
}
function files_deleted(r, repo, head) {
  return closedSpawn(['-C', repo, 'cat-file', '-e', `${head}:${r.file}`], { env: GIT_ENV }).status !== 0;
}

// (lane hs-cov-units, design/hs-cov-units.md rule C) a callback unit of a call the module's evaluation makes, present on
// one side only: a function written as an argument of a call at module level (`jest.mock('x', () => ...)`,
// `app.use((req, res) => ...)`, `export const S = z.number().refine((v) => ...)`), no function, class member or field
// around it, that the parent holds and the head does not (removed) or the head holds and the parent does not (added),
// in a file both sides hold. The module's evaluations make that call only on the side that holds the callback when the
// module-level calls of that callee (its expression's text) are more on that side: the module unit's two evaluations
// (its own row, which holds the call's own edits) then differ by a call the callback is handed to, and the callback
// runs only through that call (a later call of the function it was handed to). Its row is `covered-by: (module)`: the
// checker reads the piece through the module unit's row, as a nested unit's through its enclosing unit's; an added one
// runs no task of its own (it inherits the module unit's verdict when that row is done, commitNested). Equal counts (a
// callback swapped in a call both sides make: `.refine(isValid)` -> `.refine((v) => ...)`) or no module row keep the row
// as it was: the module's comparison would see a function handed on both sides. LEAN_BREAK=hs-module-call-units
function moduleCallUnits(rows, files, changed) {
  if (broken('hs-module-call-units')) return;
  const read = (rel, text) => ts.createSourceFile(rel, sourceText(text, rel), ts.ScriptTarget.Latest, true);
  // the module-level calls of a side by callee text: a call no function, class member, field or static block holds
  const calls = (sf) => {
    const out = new Map();
    const walk = (n) => {
      if (ts.isFunctionLike(n) || ts.isClassStaticBlockDeclaration(n) || ts.isPropertyDeclaration(n)) return;
      if (ts.isCallExpression(n) || ts.isNewExpression(n)) { const k = n.expression.getText(sf); out.set(k, (out.get(k) ?? 0) + 1); }
      n.forEachChild(walk);
    };
    walk(sf);
    return out;
  };
  const moduleRow = new Set(rows.filter((r) => r.unit === MODULE_UNIT && !r.caller && !r['covered-by'] && r.decision !== 'removed').map((r) => r.file));
  const byFile = new Map();
  for (const r of rows) if (moduleRow.has(r.file) && !r.caller && !r['covered-by'] && r.unit !== MODULE_UNIT && ['removed', 'check', 'refused'].includes(r.decision)) (byFile.get(r.file) ?? byFile.set(r.file, []).get(r.file)).push(r);
  const taken = new Set();
  for (const [rel, list] of byFile) {
    const entry = files.find((e) => e.file === rel);
    if (!entry?.baseFile || !entry.headFile || entry.deleted || entry.error || entry.binary || entry.component) continue;
    let ps, hs, pu, hu;
    try { ps = read(rel, fs.readFileSync(entry.baseFile, 'utf8')); hs = read(rel, fs.readFileSync(entry.headFile, 'utf8')); pu = topLevelFunctions(ps); hu = topLevelFunctions(hs); } catch { continue; }
    let count = null;
    for (const r of list) {
      const removed = r.decision === 'removed';
      const [mine, other, sf] = removed ? [pu, hu, ps] : [hu, pu, hs];
      const u = mine.get(r.unit);
      if (!u || u.form !== 'callback' || !u.call || u.scope || u.enclosingUnit || other.has(r.unit)) continue; // (lane q-outside) a member-assigned function has no call
      count ??= { parent: calls(ps), head: calls(hs) };
      const callee = u.call.expression.getText(sf);
      const [here, there] = removed ? [count.parent, count.head] : [count.head, count.parent];
      if (!((here.get(callee) ?? 0) > (there.get(callee) ?? 0))) continue;
      r['covered-by'] = MODULE_UNIT;
      r.reason = `${removed ? 'present at the parent, absent at the head' : 'present at the head, absent at the parent'}: a callback handed to a module-level call (${callee}) the ${removed ? 'parent' : 'head'} makes more often; compared through the row of the module unit, whose evaluations differ by that call`;
      if (!removed) taken.add(r);
    }
  }
  // an added one runs no task: it inherits the module unit's verdict (commitNested)
  for (let i = changed.length - 1; i >= 0; i--) if (taken.has(rows[changed[i].index])) changed.splice(i, 1);
}

// (lane hs-load-rest, design/hs-load-rest.md rule M) a moved unit: a removed function (named, top level) whose name the
// head of its own file imports from another file of this change (`import { f } from './b'`, resolved as a relative
// import resolves: the extension, a `.js` written for a `.ts`, an index file) whose head declares that unit as a changed
// unit with its own task. That task compares, as its parent, the removed unit in the parent of the file it left (lane B
// takes two files: check.mjs --parent a --candidate b): a moved function is its old self in a new place, not new code.
// Its row stays the new file's (its head lines, where a witness is placed); the removed row is `covered-by` it.
// LEAN_BREAK=hs-moved-units
const RESOLVE_EXT = ['', '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.mts', '.cts', '/index.ts', '/index.tsx', '/index.js', '/index.jsx'];
// every name the unit reads that either file imports is imported by both, from one module: one package specifier, or
// relative specifiers naming one file of the repository (its extension aside). A name bound otherwise in each place
// would be loaded differently by lane B (a relative import is the repository's source, a package name may be the
// world's), a difference of lean's loading, not of the program's (react#35986: `ReactSymbols` relative in renderer.js,
// by the workspace package's name in the file it moved to)
function sameImports(fromRel, fromFile, toRel, toFile, unit, read) {
  const imports = (rel, sf) => {
    const out = new Map();
    for (const st of sf.statements) {
      if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier) || !st.importClause) continue;
      const spec = st.moduleSpecifier.text;
      const target = spec.startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(rel), spec)).replace(/(\/index)?\.[cm]?[jt]sx?$/, '') : spec;
      const c = st.importClause;
      if (c.name) out.set(c.name.text, `${target}#default`);
      if (c.namedBindings && ts.isNamespaceImport(c.namedBindings)) out.set(c.namedBindings.name.text, `${target}#*`);
      if (c.namedBindings && ts.isNamedImports(c.namedBindings)) for (const el of c.namedBindings.elements) out.set(el.name.text, `${target}#${(el.propertyName ?? el.name).text}`);
    }
    return out;
  };
  let a, b;
  try { a = read(fromRel, fs.readFileSync(fromFile, 'utf8')); b = read(toRel, fs.readFileSync(toFile, 'utf8')); } catch { return false; }
  const ia = imports(fromRel, a), ib = imports(toRel, b);
  const ua = topLevelFunctions(a).get(unit), ub = topLevelFunctions(b).get(unit);
  if (!ua || !ub) return false;
  const names = new Set();
  const walk = (n) => { if (ts.isIdentifier(n)) names.add(n.text); n.forEachChild(walk); };
  walk(ua.node); walk(ub.node);
  for (const n of names) if ((ia.has(n) || ib.has(n)) && ia.get(n) !== ib.get(n)) return false;
  return true;
}
function movedUnits(rows, files, changed) {
  if (broken('hs-moved-units')) return;
  const read = (rel, text) => ts.createSourceFile(rel, sourceText(text, rel), ts.ScriptTarget.Latest, true);
  const byFile = new Map(files.filter((e) => e.headFile && !e.deleted && !e.error && !e.binary && !e.component).map((e) => [e.file, e]));
  for (const r of rows) {
    if (r.decision !== 'removed' || r['covered-by'] || r.caller || !/^[A-Za-z_$][\w$]*$/.test(r.unit)) continue;
    const entry = byFile.get(r.file);
    if (!entry?.baseFile) continue;
    let sf;
    try { sf = read(r.file, fs.readFileSync(entry.headFile, 'utf8')); } catch { continue; }
    for (const st of sf.statements) {
      if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier) || !st.moduleSpecifier.text.startsWith('.') || st.importClause?.isTypeOnly) continue;
      const named = st.importClause?.namedBindings;
      if (!named || !ts.isNamedImports(named) || !named.elements.some((el) => !el.isTypeOnly && (el.propertyName ?? el.name).text === r.unit)) continue;
      const spec = path.posix.normalize(path.posix.join(path.posix.dirname(r.file), st.moduleSpecifier.text));
      const tries = [...RESOLVE_EXT.map((x) => spec + x), ...(/\.[cm]?js$/.test(spec) ? ['.ts', '.tsx', '.mts', '.cts'].map((x) => spec.replace(/\.[cm]?js$/, x)) : [])];
      const to = tries.map((t) => byFile.get(t)).find(Boolean);
      const task = to && to.file !== r.file && changed.find((t) => t.entry.file === to.file && t.u.name === r.unit && !t.u.enclosingUnit && !t.entry.movedFrom);
      if (!task || !sameImports(r.file, entry.baseFile, to.file, to.headFile, r.unit, read)) continue;
      task.entry = { ...task.entry, baseFile: entry.baseFile, movedFrom: r.file };
      r['covered-by'] = `${to.file}::${r.unit}`;
      r.reason = `present at the parent, absent at the head: moved to ${to.file}, whose ${r.unit} is compared with it`;
      break;
    }
  }
}

// Read the change set before selection. Files outside code and secret names need no contents.
function changedFiles(opts, temps, ledger) {
  const { repo, base, head = 'WORKTREE', filesRoot, project = true } = opts;
  const listed = unitFilter(opts.units); // the units --units names (changedUnits lints no other)
  const refs = [base, ...(head === 'WORKTREE' ? [] : [head])];
  const names = ledger.files.map(f => f.file);
  const stats = git(repo, ['diff', '--no-ext-diff', '--no-textconv', '--no-renames', '--numstat', '-z', ...refs, '--']);
  const binary = new Set(stats.split('\0').filter((x) => x.startsWith('-\t-\t')).map((x) => x.slice(4)));
  const pending = [];
  const entries = names.map((rel) => {
    const frame = ledger.files.find(f => f.file === rel);
    const entry = { file: rel, binary: frame.kind === 'binary' || (binary.has(rel) && !frame.nulText) }; // nulText: a source file git only guessed binary (ci/ledger.mjs)
    if (['submodule', 'symlink'].includes(frame.kind)) return entry;
    if (frame.class === 'built-output') return { ...entry, built: true }; // (lane m-built-output) an artefact: not read, no units
    // (lane hs-components) a component the ledger compiled: its sides are the modules the repository's compiler emitted
    // (components.mjs), written beside the component as `<name><ext>`; a component the ledger could not compile, or one
    // that is test data, has no unit source
    const comp = frame.component && frame.class === 'source' ? ledger.components?.get(frame.id) : null;
    if (comp) entry.component = { ...frame.component };
    if (secretPath(rel) || entry.binary || (!CODE.test(rel) && !JS.test(rel) && !comp)) return entry;
    const abs = path.join(filesRoot ?? repo, rel);
    const readRef = (ref) => {
      // existence is the exit code of cat-file (the refs already passed git diff), never a parsed message
      if (closedSpawn(['-C', repo, 'cat-file', '-e', `${ref}:${rel}`], { env: GIT_ENV }).status !== 0) return null;
      const r = closedSpawn(['-C', repo, 'show', `${ref}:${rel}`], { maxBuffer: 1 << 28, env: GIT_ENV });
      if (r.status !== 0) throw new Error(String(r.stderr));
      return r.stdout;
    };
    try {
      const originalText = comp ? comp.old?.code : ledger.sources.get(frame.id)?.old;
      const original = originalText == null ? null : Buffer.from(originalText);
      const current = comp ? (comp.new ? Buffer.from(comp.new.code) : null) : head === 'WORKTREE' ? (fs.existsSync(abs) ? fs.readFileSync(abs) : null) : readRef(head);
      entry.deleted = current === null;
      const bytes = current ?? original;
      if (!bytes) throw new Error('No readable side');
      if (binaryBytes(rel, bytes)) return { ...entry, binary: true }; // ci/ledger.mjs binaryBytes: a NUL in UTF-8 source is text
      const text = bytes.toString('utf8');
      const readAs = comp ? rel + entry.component.ext : rel; // the emitted module's name: its language is its extension's
      if (original && !binaryBytes(rel, original)) entry.removed = removedUnits(readAs, original.toString('utf8'), entry.deleted ? null : text);
      if (entry.deleted) { // a deleted file has no head side to read: its units are removed rows
        // its module unit, its types unit and its deferred unit too, when the ledger routes edits there (common.mjs MODULE_UNIT, TYPES_UNIT; ci/ledger.mjs DEFERRED_UNIT): the parent's lines
        for (const name of [MODULE_UNIT, TYPES_UNIT, DEFERRED_UNIT]) {
          const mod = ledger.edits.find(e => e.file === rel && e.primary.kind === 'unit' && e.primary.unit === name);
          if (mod) (entry.removed ??= []).push({ name, start: mod.primary.start, end: mod.primary.end });
        }
        entry.units = []; return entry;
      }
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      // A unique folder would change relative import resolution. Keep temporary siblings.
      const temporary = (side, content) => {
        const p = path.join(path.dirname(abs), `.lean_${side}_${process.pid}_${path.basename(abs)}${comp ? entry.component.ext : ''}`);
        if (fs.existsSync(p)) throw new Error('Temporary source already exists');
        fs.writeFileSync(p, content); temps.push(p); return p;
      };
      entry.headFile = head === 'WORKTREE' && !entry.deleted && !comp ? abs : temporary('head', bytes);
      entry.baseFile = original ? temporary('base', original) : null;
      pending.push({ entry, rel, text, ranges: changedRanges(repo, base, head, rel, entry.deleted) });
    } catch (e) { entry.error = String(e.message).slice(0, 300); }
    return entry;
  });
  // the head side is read once: one program per tsconfig with every changed file as a root; a file that cannot load in it is
  // a loader row by itself, and the others keep their reading (their lint, their cache key and their advice share it)
  const readings = pending.length ? phase('head-reading', pending.map(({ rel, text }) => [rel, hash(text)]), () => sharedReadings(pending.map(({ entry }) => entry.headFile), project)) : new Map();
  phase('lint', listed ? opts.units : null, () => { for (const { entry, rel, text, ranges } of pending) {
    noteProgress({ phase: 'lint', file: rel }); // (lane m-built-output) what the worker reads, for a stopped run's rows
    const lap = process.env.LEAN_PHASE_CLOCK ? performance.now() : 0;
    try {
      const shared = readings.get(path.resolve(entry.headFile));
      if (shared?.error) throw new Error(shared.error);
      const reading = shared ?? loadProgram(entry.headFile, { project }); // a file read alone is let go after its units
      if (shared) entry.keyReading = shared;
      const routed = new Set(ledger.edits.filter(e => e.file === rel).flatMap(e => e.primary.kind === 'unit' ? e.links.map(u => u.unit) : []));
      const linted0 = reading.linted ?? 0;
      entry.units = changedUnits(reading, [[1, Infinity]], entry.headFile, routed, listed && ((name) => listed(rel, name))).filter(u => routed.has(u.name));
      entry.linted = (reading.linted ?? 0) - linted0;
      // the module unit (common.mjs MODULE_UNIT): the file's top-level statements, the whole file's lines; the ledger routes to it
      // the types unit (common.mjs TYPES_UNIT) likewise: the file's text its emitted JavaScript does not carry, read by the typed reading alone
      // the deferred unit (ci/ledger.mjs DEFERRED_UNIT) likewise: the code outside every listed unit the module's evaluation leaves to a later call
      for (const name of [MODULE_UNIT, TYPES_UNIT, DEFERRED_UNIT]) if (routed.has(name)) entry.units.push({ name, start: 1, end: reading.sf.getLineAndCharacterOfPosition(Math.max(0, reading.sf.text.length - 1)).line + 1, findings: [] });
      entry.units.push(...implicitCtorUnits(reading.sf, routed, entry.units)); // (lane q-outside) a class's implicit constructor the ledger routes to
    } catch (e) {
      entry.error = String(e.message).slice(0, 300);
      try { entry.units = changedUnits({ sf: ts.createSourceFile(entry.component ? rel + entry.component.ext : rel, entry.component ? text : sourceText(text, rel), ts.ScriptTarget.Latest, true) }, ranges, entry.headFile); } catch (f) { entry.error = String(f.message).slice(0, 300); }
    }
    if (lap) console.error(`lean lint ${Math.round(performance.now() - lap)} ms ${rel} units ${entry.units?.length ?? 0}`); // (lane hs-speed-units) each changed file's lint: where a load's time goes
  } });
  return entries;
}

// (lane hs-load-rest, design/hs-load-rest.md rule T) the types unit's own text where a -U0 hunk it holds also holds an
// edit another unit owns (git aligns lines, not declarations: a new function below a new interface member is one hunk
// with the interface's `}`), so ownHunksText's hunk put back whole would take that unit's change out too. Built from the
// two trees: an edit of the unit wholly in trivia (a JSDoc block, a comment) is blanked on the head side (an old-side
// one has nothing to put back: the typed reading emits with comments removed), unless it is a triple-slash line or a
// `@jsx` pragma, which the compiler reads into the emit; any other edit names the declaration holding it on its side
// (the top-level statement, or a class's member), and the head's declaration takes the parent's of the same key (from
// its first token to its end, as typed.mjs unitTexts puts a function back), is taken out when the parent has none, or
// the parent's is put after the last statement (a member: before its class's `}`) when the head has none. Undefined
// when no hunk of the unit is shared (ownHunksText's text stands); null when a declaration has no key (an expression
// statement) or a side does not parse: the unit is read by its hunks, as before. LEAN_BREAK=hs-types-by-declaration
function ownTypesText(ledger, rel, parent, head) {
  if (broken('hs-types-by-declaration') || parent == null || head == null) return undefined;
  const file = ledger.files.find((f) => f.file === rel);
  const all = ledger.edits.filter((e) => e.fileId === file?.id);
  const mine = all.filter((e) => e.primary?.kind === 'unit' && e.primary.unit === TYPES_UNIT && e.offsets);
  const hunks = new Set(mine.map((e) => e.hunkId));
  if (!all.some((e) => hunks.has(e.hunkId) && !mine.includes(e) && !e.primary?.inert)) return undefined;
  const parse = (text) => { const t = sourceText(text, rel); return t.length === text.length ? ts.createSourceFile(rel, t, ts.ScriptTarget.Latest, true) : null; };
  const sf = { old: parse(parent), new: parse(head) }, text = { old: parent, new: head };
  if (!sf.old || !sf.new || sf.old.parseDiagnostics?.length || sf.new.parseDiagnostics?.length) return null;
  // every token's [start, end) of a side (a JSDoc node is trivia)
  const tokens = (s) => { const out = []; const walk = (n) => { if (n.kind >= ts.SyntaxKind.FirstJSDocNode && n.kind <= ts.SyntaxKind.LastJSDocNode) return; const kids = n.getChildren(s); if (!kids.length) { if (n.end > n.getStart(s)) out.push([n.getStart(s), n.end]); } else kids.forEach(walk); }; walk(s); return out; };
  const spans = { old: tokens(sf.old), new: tokens(sf.new) };
  const met = (side, e) => spans[side].find(([s, f]) => s < e.offsets.end && e.offsets.start < f);
  const pragma = (side, e) => /\/\/\/\s*<|@jsx/i.test(text[side].slice(e.offsets.start, e.offsets.end)); // read into the emit
  const trivia = (side, e) => !met(side, e) && !pragma(side, e);
  // a declaration's key: its kind and name (an import's or export's module and names, a member's static-ness), with
  // its rank among the same keys; null for a statement no name tells (an expression statement)
  const nameOf = (n) => {
    if (n.name) return n.name.getText();
    // by its module and whether it is type-only: a changed clause is put back in its place, a type-only one added beside a value one is taken out
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) return `${n.importClause?.isTypeOnly || n.isTypeOnly ? 'type ' : ''}${n.moduleSpecifier?.getText() ?? '{}'}`;
    if (ts.isVariableStatement(n)) return n.declarationList.declarations.map((d) => d.name.getText()).join(',');
    if (ts.isExportAssignment(n)) return '=';
    if (ts.isConstructorDeclaration(n)) return 'constructor';
    return null;
  };
  const keyed = (list) => { const seen = new Map(); return list.map((n) => {
    const base = nameOf(n);
    if (base === null) return { n, key: null };
    const k = `${n.kind}:${ts.getCombinedModifierFlags(n) & ts.ModifierFlags.Static ? 'static ' : ''}${base}`;
    seen.set(k, (seen.get(k) ?? 0) + 1);
    return { n, key: `${k}#${seen.get(k)}` };
  }); };
  const levels = (s) => { const top = keyed([...s.statements]); return { top, members: new Map(top.filter(({ n, key }) => key && ts.isClassDeclaration(n)).map(({ n, key }) => [key, keyed([...n.members])])) }; };
  const tree = { old: levels(sf.old), new: levels(sf.new) };
  const holding = (list, s, pos) => list?.find(({ n }) => n.getStart(s) <= pos && pos < n.end);
  const find = (side, top, member) => { const t = tree[side].top.find((x) => x.key === top)?.n; return member === null || !t ? t : tree[side].members.get(top)?.find((x) => x.key === member)?.n; };
  const named = new Map(); // the declarations the unit's code edits lie in: `${top}\n${member}` -> [top, member]
  for (const e of mine) {
    const side = e.side === 'old' ? 'old' : 'new';
    if (trivia(side, e)) continue;
    const pos = Math.max(met(side, e)?.[0] ?? e.offsets.start, e.offsets.start);
    const top = holding(tree[side].top, sf[side], pos);
    if (!top || top.key === null) return null;
    // a member of a class: the member when it has a key and both sides hold the class, else the class whole
    const member = holding(tree[side].members.get(top.key), sf[side], pos);
    const d = member?.key && find('old', top.key, null) && find('new', top.key, null) ? [top.key, member.key] : [top.key, null];
    named.set(d.join('\n'), d);
  }
  const put = []; // [start, end, text] on the head
  const parentText = (n) => parent.slice(n.getStart(sf.old), n.end);
  for (const [top, member] of named.values()) {
    const h = find('new', top, member), p = find('old', top, member);
    if (h) put.push([h.getStart(sf.new), h.end, p ? parentText(p) : '']);
    else if (member === null) put.push([head.length, head.length, `\n${parentText(p)}\n`]);
    else { const end = find('new', top, null).members.end; put.push([end, end, `\n${parentText(p)}\n`]); }
  }
  // a span inside another put back (a member of a class put back whole) is the outer one's
  put.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const kept = put.filter((x, i) => !put.some((k, j) => j < i && k[0] < k[1] && k[0] <= x[0] && x[1] <= k[1]));
  const out = head.split(''); // UTF-16 units, as the offsets count
  for (const e of mine) if (e.side !== 'old' && trivia('new', e)) for (let i = e.offsets.start; i < Math.min(e.offsets.end, head.length); i++) if (head[i] !== '\n' && head[i] !== '\r') out[i] = ' ';
  let result = out.join('');
  for (const [s, f, t] of kept.sort((a, b) => b[0] - a[0] || b[1] - a[1])) result = result.slice(0, s) + t + result.slice(f);
  return result;
}

// (lane p-reach-load, design/typed-flow-texts.md) the texts handed to the typed reading as every other file of its programs
// is read: the Flow forms TypeScript cannot parse blanked (common.mjs sourceText, the reading ts.sys.readFile gives every
// file it reads from disk). typed.mjs sideProgram parses a handed text as it is, so a changed Flow file was the one file
// of the program read raw: `export opaque type T = U` emitted as code on one side and `export type T = U` erased on the
// other, and a Flow-only change was ASK 'the emitted JavaScript differs'. A text TypeScript parses whole is unchanged.
// LEAN_BREAK=typed-flow-texts: the texts raw, as before
function flowTexts(c) {
  if (broken('typed-flow-texts') || c.emittedExt) return c; // a component's sides are its compiler's emitted module
  const strip = (t) => (typeof t === 'string' ? sourceText(t, c.rel) : t);
  return { ...c, parent: strip(c.parent), head: strip(c.head), ...(c.reverts ? { reverts: Object.fromEntries(Object.entries(c.reverts).map(([k, t]) => [k, strip(t)])) } : {}) };
}

// (lane p-reach-load, design/component-own-text.md) a component's units the ledger alone makes (types, module, deferred),
// read as any file's are: the unit's own hunks put back on the component's own text (ci/ledger.mjs ownHunksText: the
// ledger's hunks are the component's lines), that text compiled by the repository's compiler on the head's side
// (components.mjs compileComponent, as the ledger compiled the head), its emitted module the unit's text for the typed
// reading. Before, a component had no such text and its types unit was ASK 'the emitted JavaScript differs' whenever
// any other unit of it changed. A text that does not compile gives no reading (the row stays ASK).
// LEAN_BREAK=component-own-text: no text, as before
function componentReverts(ledger, rel, names) {
  if (broken('component-own-text') || !names.length) return {};
  const frame = ledger.files.find((f) => f.file === rel), src = frame ? ledger.sources.get(frame.id) : null;
  if (src?.old == null || src?.new == null) return {};
  const repo = ledger.root, ref = ledger.head;
  const read = Object.assign((r) => { try { return ref === 'WORKTREE' ? fs.readFileSync(path.join(repo, r), 'utf8') : (() => { const x = closedSpawn(['-C', repo, 'cat-file', 'blob', `${ref}:${r}`], { maxBuffer: 1 << 28, env: GIT_ENV }); return x.status === 0 ? x.stdout.toString('utf8') : null; })(); } catch { return null; } }, { side: ref });
  const out = {};
  for (const name of names) {
    const text = ownHunksText(ledger, rel, name, src.old, src.new);
    if (text === null) continue;
    const c = text === src.new ? ledger.components?.get(frame.id)?.new : compileComponent(repo, rel, text, read);
    if (typeof c?.code === 'string') out[name] = c.code;
  }
  return out;
}

// (lane p-reach-load, design/interface-return-witness.md) the reason check.mjs gave its verdict (`interface: <what differs>`
// on an ASK:interface, whose lane A has no `detail` and whose lane B, a WITNESS, no reason): a row's last reason, so no
// ASK row is left without one (the checker's proof/no-verdict). LEAN_BREAK=check-reason-kept: null, as before
function checkReason(res) { return broken('check-reason-kept') || !String(res.verdict).startsWith('ASK') ? null : res.reason ?? null; }

// (lane p-reach-load, design/own-text-head.md) a unit the ledger alone makes (types, module, deferred) whose own text, put
// back, is the head's text as it is: every edit of it lies on the parent side in text the compiler drops (a removed
// comment or JSDoc block beside a removed declaration another unit holds), so the head holds none of its change and its
// change reaches no emit. typed.mjs reads no such text (unitTexts: a text equal to the head is no reading), so the row
// was ASK 'the emitted JavaScript differs' from the other units' change. Such a unit is erased: PASS-typed.
// LEAN_BREAK=own-text-head: no unit is noted, the row is ASK as before
function noteOwnTextHead(into, rel, reverts, head) {
  if (broken('own-text-head')) return;
  for (const [name, text] of Object.entries(reverts)) if (text === head) into.add(`${rel}\n${name}`);
}

// (lane hs-new-code) the head text of an added file with every edit the ledger routes to `unit` taken out: each edit's
// characters (its head offsets) made spaces, its line breaks kept, so every other statement keeps its place. An added
// file has no parent text to put back (ci/ledger.mjs ownHunksText puts its one hunk back whole: the empty file); its
// ledger edits are line by line, each routed by its own syntax, so the unit's own text is the union of its edits.
function ownEditsOut(ledger, rel, unit, head) {
  const chars = head.split(''); // UTF-16 units, as the offsets count
  for (const e of ledger.edits) {
    if (e.file !== rel || e.primary?.kind !== 'unit' || e.primary.unit !== unit || e.side !== 'new' || !e.offsets) continue;
    for (let i = e.offsets.start; i < Math.min(e.offsets.end, head.length); i++) if (head[i] !== '\n' && head[i] !== '\r') chars[i] = ' ';
  }
  return chars.join('');
}

// (lane p-silent, design/types-module-form.md) an added file's types unit taken out keeps the head's module form. A file
// whose only import and export statements are type declarations (`export interface`, `import type`) is a module on the
// head, and its compiler emits the module's empty form (`export {};`, or CommonJS's `__esModule` mark); with them taken
// out the text is a script, which emits nothing, so the emits differed and the types unit was ASK for a mark that is the
// file's form, not code its declarations add. The text taken out ends with `export {};` exactly when the head parses as a
// module and the text no longer does. LEAN_BREAK=types-module-form
function keptModuleForm(rel, head, out) {
  if (broken('types-module-form')) return out;
  const isModule = (text) => { const t = sourceText(text, rel); return !!ts.createSourceFile(rel, t, ts.ScriptTarget.Latest, false).externalModuleIndicator; };
  return isModule(head) && !isModule(out) ? `${out}\nexport {};\n` : out;
}

// (lane p-silent, design/types-names-kept.md) an added file's types unit taken out keeps the names it declares, each bound
// to the type that carries nothing (`type N<...> = any`). With a declaration taken out, its name is no longer a type of
// the file: a reference to it in a decorated signature (emitDecoratorMetadata) reads whatever the name is outside the file
// (a global `Response`, `Request`) or nothing (the `typeof N !== "undefined"` guard), so the emits differed for a name
// gone, not for what the declarations say. A name bound to `any` emits what an interface or a type-only import emits
// (`Object`); a declaration whose content the emit reads (`type Id = number`: `Number`) still differs. Names kept: an
// interface, a type alias (its own type parameters, each defaulted; exported when it was, so an importer's reference stays
// bound), a type-only import's bindings (four defaulted parameters: its arity is the other module's); a name the text taken out still declares in any form is not added.
// A namespace import (`import type * as ns`) is not kept: `ns.T` stays unresolved, the reading as before.
// LEAN_BREAK=types-names-kept
function keptTypeNames(rel, head, out) {
  if (broken('types-names-kept')) return out;
  const parse = (text) => ts.createSourceFile(rel, sourceText(text, rel), ts.ScriptTarget.Latest, false);
  const params = (n) => `<${Array.from({ length: n }, (_, i) => `_${i} = any`).join(', ')}>`;
  const typeNames = (sf) => {
    const got = new Map(); // name -> [its type parameters' count, exported]
    for (const st of sf.statements) {
      if ((ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st)) && st.name) got.set(st.name.text, [st.typeParameters?.length ?? 0, !!st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)]);
      if (!ts.isImportDeclaration(st) || !st.importClause) continue;
      const c = st.importClause, all = c.isTypeOnly;
      if (all && c.name) got.set(c.name.text, [4, false]);
      if (c.namedBindings && ts.isNamedImports(c.namedBindings)) for (const s of c.namedBindings.elements) if (all || s.isTypeOnly) got.set(s.name.text, [4, false]);
    }
    return got;
  };
  const declared = (sf) => { // every name the text declares at its top level, in any form
    const names = new Set();
    const bind = (n) => { if (!n) return; if (ts.isIdentifier(n)) names.add(n.text); else if (ts.isObjectBindingPattern(n) || ts.isArrayBindingPattern(n)) for (const e of n.elements) if (!ts.isOmittedExpression(e)) bind(e.name); };
    for (const st of sf.statements) {
      if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) bind(d.name);
      else if (ts.isImportDeclaration(st) && st.importClause) { const c = st.importClause; bind(c.name); if (c.namedBindings) { if (ts.isNamespaceImport(c.namedBindings)) bind(c.namedBindings.name); else for (const s of c.namedBindings.elements) bind(s.name); } }
      else if (ts.isImportEqualsDeclaration(st)) bind(st.name);
      else if (st.name && ts.isIdentifier(st.name)) bind(st.name);
    }
    return names;
  };
  const had = typeNames(parse(head)), left = declared(parse(out));
  const lines = [...had].filter(([name]) => !left.has(name)).map(([name, [n, exported]]) => `${exported ? 'export ' : ''}type ${name}${n ? params(n) : ''} = any;`);
  return lines.length ? `${out}\n${lines.join('\n')}\n` : out;
}

// the classes of the edits of a file's deferred unit (ci/ledger.mjs DEFERRED_UNIT; each edit keeps its class as
// `primary.deferred`): the class most of them hold first, and every class with its count of edits
function deferredClass(ledger, rel) {
  const by = new Map();
  for (const e of ledger.edits) if (e.file === rel && e.primary.kind === 'unit' && e.primary.unit === DEFERRED_UNIT) by.set(e.primary.deferred, (by.get(e.primary.deferred) ?? 0) + 1);
  const list = [...by].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
  return list.length ? { main: list[0][0], text: list.map(([k, n]) => `${k} ${n} edit${n === 1 ? '' : 's'}`).join(', ') } : null;
}

export function coverageOf(result) {
  const lanes = result.certificate?.lanes ?? {};
  if (lanes.B?.record?.envDrawn && /^PASS/.test(result.verdict) && lanes.B.record.envDrawn.complete !== true && !broken('env-draw-pass-word')) return 'failed:env-drawn-pass'; // (lane m-envload, the lead's word of 24 Nov) a pass under a value lean drew for a module whose load stopped without it is new evidence: its own coverage word, read as open until the lead rules (design/env-draw.md); the record's envDrawn is the proof it was drawn
  if (['WITNESS', 'PASS-proved', 'PASS-typed', 'PASS-decided', 'PASS-bounded', 'NEW', 'IN-SCOPE'].includes(result.verdict)) return 'checked';
  const reason = lanes.B?.reason ?? result.reason ?? '';
  if (lanes.B?.bound?.statedDifference?.kind === 'load-difference') return 'stated:load-difference';
  if (lanes.B?.bound?.unloadedOneSide && result.verdict === 'ASK' && /the two sides were not compared$/.test(lanes.B?.reason ?? '')) return 'failed:loader'; // (lane m-merge-lean, case (d)) one side's file did not load in lean's world // (lane m-merge-lean, the lead's word of 23 Nov) a stated difference of what is loaded: never checked by a same, its own word
  if (/^stopped on memory:/.test(result.reason ?? reason) && !broken('memory-stop')) return 'failed:memory'; // (lane m-speed, design/memory-stop.md) the child passed its heap limit: its own class
  if (lanes.B?.kind === 'load' || /load failed(?: on both sides)?:/.test(reason)) return 'failed:loader'; // (lane m-merge-lean) both sides' own throw at load (exec/run.mjs mountSides)
  if (lanes.B?.kind === 'spin-bound' || /^spin-bound:/.test(reason)) return 'failed:spin-bound'; // lane B killed at its per-unit wall-clock bound (exec/run.mjs runPair): never cached, a larger bound may finish
  if (/\btimeout\b|__timeout__/.test(reason)) return 'failed:timeout';
  if (lanes.B?.verdict === 'ASK:harness' || /^harness:/.test(reason)) return 'failed:harness';
  if (lanes.A?.verdict === 'ASK:timeout') return 'failed:timeout';
  if (lanes.A?.verdict === 'ASK:translation-defect') return 'failed:translation-defect';
  return 'checked';
}

// (lane da-speed, design/da-speed.md) the units of a run that run at once (prWorker's pool): --unit-jobs, else the cores
// this process may use (its CPU affinity, os.availableParallelism) up to UNIT_JOBS, never under 1. The run's budgets
// do not change with it: the time budget counts the CPU of the whole process group, and each unit keeps its own bound
export const UNIT_JOBS = 4;
export function unitJobs(value) {
  if (value !== undefined && value !== null) return Math.max(1, budgetValue(value, '--unit-jobs', true));
  return Math.max(1, Math.min(UNIT_JOBS, os.availableParallelism()));
}
// the one in-process slot of the pool, handed on in the order it was asked for; `away(p)` gives it up while p (a lane B
// worker of its own process) runs and takes it again after; `most` the most workers that were out at once
export function unitSlotOf() {
  let held = false, out = 0;
  const queue = [];
  const take = () => (held ? new Promise((resolve) => queue.push(resolve)) : ((held = true), Promise.resolve()));
  const give = () => { const next = queue.shift(); if (next) next(); else held = false; };
  const slot = { take, give, most: 0, away: async (p) => { slot.most = Math.max(slot.most, ++out); give(); try { return await p; } finally { out--; await take(); } } };
  return slot;
}
// (lane m-hard-survivors-unit-budget, design/unit-budget.md) the run's budget set from its units: the checker hands the
// base budget (--time-budget) and the ceiling (--time-budget-max). Once the units are listed the run takes
// min(ceiling, max(base, units x the floor)), the floor being what fairUnitSeconds never goes under (FAIR_FLOOR wall
// seconds, x CPU_PER_WALL on the CPU clock). A run whose units the base holds keeps it, and its record is as before
// (null here: no field written). A raised budget is named in the stop record: base, ceiling, units, floor, the budget,
// the units it holds at the floor, whether every unit fits. The reading time is not in the sum: it is a measurement,
// and a record two runs compare holds none (it goes to stderr). LEAN_BREAK=unit-budget: the base, as before
export function unitBudgetOf({ base, ceiling, units, cpu }) {
  if (broken('unit-budget') || base === null || base === undefined || ceiling === null || ceiling === undefined) return null;
  const floor = FAIR_FLOOR * (cpu ? CPU_PER_WALL : 1), need = units * floor, top = Math.max(base, ceiling);
  const budget = Math.min(top, Math.max(base, need));
  if (budget === base) return null;
  return { budget, record: { base, ceiling, units, floorSeconds: floor, need, ran: budget, holds: Math.floor(budget / floor), fits: need <= budget } };
}
// the supervisor's deadline is never under the budget the worker can set: with a ceiling handed, the ceiling (the checker
// kills at it, and --kill-at says so). The supervisor's own tasks are no bound of the worker's units: the callers that get
// a row are listed by the worker alone (a pull request of 47 units whose supervisor counted under 21 was killed at the
// base's deadline). LEAN_BREAK=unit-budget: the base, as before
export function unitBudgetTop(opts) {
  return broken('unit-budget') || opts.timeBudgetMax == null ? Number(opts.timeBudget) : Math.max(Number(opts.timeBudget), Number(opts.timeBudgetMax));
}
export function budgetValue(value, flag, integer = false) {
  if (value === null) return null;
  const n = Number(value);
  if (value === undefined || String(value).trim() === '' || !Number.isFinite(n) || n < 0 || (integer && !Number.isInteger(n))) {
    throw new Error(`${flag} must be a nonnegative ${integer ? 'integer' : 'number'}`);
  }
  return n;
}

// (m-hard-ask, design/run-settings.md) a row no save() marked (a ledger row: made by the process that writes the report)
// takes that process's mark; a row save() marked keeps its own
const markedRows = (rows) => { const mk = settingsMark(); return mk ? rows.map((r) => (r && typeof r === 'object' && !r.settingsMark ? { ...r, settingsMark: mk } : r)) : rows; };
export function reportJSON(rows) {
  return { identity: rows.identity, ...(settingsOn() ? { settings: RUN_SETTINGS } : {}), ...(rows.leanVersion ? { leanVersion: rows.leanVersion } : {}), ...(listedValues(rows) ? { values: listedValues(rows) } : {}), ...(rows.valuesNearest?.length ? { valuesNearest: rows.valuesNearest } : {}), rows: markedRows(rows), ...(rows.directives?.length ? { directives: rows.directives } : {}), order: rows.order, stop: rows.stop, ...(rows.runTiming ? { timing: rows.runTiming } : {}), /* (design/unit-bound.md) the run's CPU per phase, beside the stop: a CPU reading is no part of the stop two runs compare */ ledger: rows.ledger, reconciliation: rows.reconciliation, terminalFile: rows.terminalFile, runDir: rows.runDir, callersChecked: rows.callersChecked, ...(rows.linted !== undefined ? { linted: rows.linted } : {}) };
}

export function stopNote(stop) {
  const read = stop?.recorded ? `the recorded calls were not read: ${stop.recorded}` : ''; // (lane r3-prrecorded)
  const stopped = stop && stop.reason !== 'none' ? `stopped: ${stop.reason} after ${stop.reached} of ${stop.total} units` : '';
  return [stopped, read].filter(Boolean).join('; ');
}

// the refusals of a run as records a machine reads: a WITNESS row is one `witness` record at the statement lane B named,
// a REFUSE row one `refuse` record, and a row whose coverage is refused:<rule> or failed:<class> one `coverage` record
// (a REFUSE row carries its own coverage). A refused row that lane B witnessed gives both, since two checks said no.
// A skipped row is not a refusal: lean did not look, and the intake table says so.
const siteFile = (file, row, repo) => {
  const source = String(file).replace(/(^|[\\/])\.lean_(?:head|base)_\d+_/, '$1');
  if (source === row.file || source.endsWith('/' + row.file)) return row.file;
  const relative = repo && path.isAbsolute(source) ? path.relative(repo, source) : source;
  return relative.startsWith('..') ? source : relative.split(path.sep).join('/');
};
export function refusalRecords(rows, { repo = null } = {}) {
  const records = [];
  // a directive comment a change added or removed (lint/directives.mjs): a rule record of its own, never a unit's verdict
  for (const d of rows.directives ?? []) records.push({ check: `directive:${d.directive ?? d.rule}`, unit: d.unit ?? null, file: d.file, location: { start: d.line, end: d.scope?.end ?? d.line }, kind: 'rule', change: d.change, ...(d.suppresses?.length ? { suppresses: d.suppresses } : {}), ...(d.exposes?.length ? { exposes: d.exposes } : {}), reason: d.msg });
  for (const r of rows) {
    const base = { unit: r.unit, file: r.file };
    const unitLocation = { start: r.lines?.[0] ?? 1, end: r.lines?.[1] ?? r.lines?.[0] ?? 1 };
    const advice = (r.advice ?? []).map((a) => ({ line: a.line, rule: a.rule, msg: a.msg, ...(a.do ? { do: a.do } : {}) }));
    const failed = /^(refused|failed):/.test(r.coverage ?? '');
    if (r.verdict === 'REFUSE') {
      const kind = r.certificate?.lanes?.B?.kind;
      records.push({ check: 'lane-B' + (kind ? ':' + kind : ''), ...base, location: unitLocation, kind: 'refuse', ...(advice.length ? { advice } : {}), reason: String(r.reason ?? 'REFUSE') + (failed ? ` (${r.coverage})` : '') });
    } else if (failed) {
      const line = r.coverage.startsWith('refused:') ? advice.find((a) => a.rule === r.coverage.slice(8))?.line : null;
      records.push({ check: r.coverage, ...base, location: line ? { start: line, end: line } : unitLocation, kind: 'coverage', ...(advice.length ? { advice } : {}), reason: String(r.reason ?? r.coverage) });
    }
    for (const x of r.certificate?.sandbox?.refused ?? []) records.push({ check: 'sandbox', ...base, location: unitLocation, kind: 'refuse', reason: x.row }); // a name the project's list refused (exec/sandbox-list.mjs)
    for (const p of r.certificate?.lanes?.B?.bound?.proposed ?? []) records.push({ check: 'new:proposed-type', ...base, location: unitLocation, kind: 'coverage', reason: p.withdrawn ? `parameter ${p.name}: proposed ${p.proposedType}, withdrawn (${p.withdrawn.rule}${p.withdrawn.code ? ` TS${p.withdrawn.code}` : ''})` : `parameter ${p.name}: proposed ${p.type} (${(p.from ?? []).join(', ')})` }); // (lanes w9cl, w9cl2) exec/proposed.mjs
    if (r.verdict === 'WITNESS') {
      const w = r.witness ?? {};
      const where = w.where ?? {};
      const sides = where.lines ? Object.fromEntries(['parent', 'candidate'].filter((s) => where.lines[s]).map((s) => [s, { ...where.lines[s], file: siteFile(where.lines[s].file, r, repo) }])) : null;
      const site = sides?.candidate;
      const located = site && site.file === r.file ? { start: site.start, end: site.end } : unitLocation;
      const advised = where.advice ? [where.advice] : advice;
      const field = where.field ? where.field + (where.path ? ' ' + where.path : '') : 'an observation';
      const through = (w.through ?? []).map((t) => t.callee);
      records.push({ check: 'lane-B', ...base, location: located, kind: 'witness',
        ...(w.args !== undefined || w.input !== undefined ? { input: w.args ?? w.input } : {}),
        ...(sides && Object.keys(sides).length ? { lines: { ...(where.lines.kind ? { kind: where.lines.kind } : {}), ...sides } } : {}),
        ...(advised.length ? { advice: advised } : {}),
        reason: `the two versions differ on ${field}${through.length ? ` through ${through.join(', ')}` : ''}` });
    }
  }
  return records;
}

// the refusals file beside the run's cache: <dir>/<identity>.refusals.json, written whole or not at all
export function writeRefusals(rows, dir, opts = {}) {
  const file = path.join(dir, `${rows.identity}.refusals.json`);
  const temporary = file + '.' + process.pid + '.tmp';
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(temporary, JSON.stringify({ identity: rows.identity, records: refusalRecords(rows, opts) }, null, 1));
    fs.renameSync(temporary, file);
    return file;
  } finally { fs.rmSync(temporary, { force: true }); }
}

// (lane m-tail-proof, design/module-reason.md) the reason of a row no PASS decides: lane A's words, else lane B's. On the
// module unit lane A's words are a fixed sentence (check.mjs: lane A translates functions, the module unit is lane B's
// alone), so lane B's own reason (a budget, a timeout, a harness stop) leads, the sentence after it: every open piece
// names its cause. LEAN_BREAK=module-reason: lane A's fixed sentence alone, as before
export const askReason = (lanes) => (lanes.A?.stage === 'module-unit' && lanes.B?.reason && !broken('module-reason') ? `${lanes.B.reason}; ${lanes.A.detail}` : lanes.A?.detail ?? lanes.B?.reason ?? null);
export async function prReport(opts) {
  // (lane m-merge-lean, design/temp-left.md) the run's lowering cache is its own (LEAN_CACHE_DIR, read by lower.mjs and
  // inherited by the ledger worker), removed at the run's end: an entry's key holds the run's own paths (the snapshot
  // under runs/<run>/sources, the side copies named with a pid), so no later run could ever read one, and the shared
  // folder only grew (8 GB in six hours on a pass machine). A caller that names LEAN_CACHE_DIR keeps it.
  // LEAN_BREAK=temp-left: the shared cache, as before
  const ownLowering = !process.env.LEAN_CACHE_DIR && !broken('temp-left') ? fs.mkdtempSync(path.join(os.tmpdir(), 'lean-lowering-')) : null;
  if (ownLowering) { process.env.LEAN_CACHE_DIR = ownLowering; process.once('exit', () => { try { fs.rmSync(ownLowering, { recursive: true, force: true }); } catch { /* gone */ } }); }
  try { return await prReportRun(opts); } finally { if (ownLowering) { try { fs.rmSync(ownLowering, { recursive: true, force: true }); } catch { /* gone */ } if (process.env.LEAN_CACHE_DIR === ownLowering) delete process.env.LEAN_CACHE_DIR; } }
}
async function prReportRun(opts) {
  if (opts.preview) previewLoadsNothing(true); // (design/host-closed.md) a preview, open by design, loads nothing of the repository
  const ledger = routeChanges(buildChangeManifest(opts));
  const artifactRows = ledgerRows(ledger);
  const taskMap = new Map(), listed = unitFilter(opts.units);
  for (const e of ledger.edits) if (e.primary.kind === 'unit') for (const link of e.links) {
    if (listed && !listed(link.file, link.unit)) continue;
    const id = taskId(link.file, link.unit);
    const t = taskMap.get(id) ?? { id, file: link.file, unit: link.unit, lines: [link.start, link.end], lanes: ['B', 'A'], editIds: [] };
    if (!t.editIds.includes(e.id)) t.editIds.push(e.id);
    if (link.side === 'new') t.lines = [link.start, link.end];
    taskMap.set(id, t);
  }
  for (const row of artifactRows) { const id = taskId(row.file, row.unit); taskMap.set(id, { id, file: row.file, unit: row.unit, lines: row.lines, lanes: [], editIds: row.editIds }); }
  if (!taskMap.size && !opts.units?.only) {
    const row = { file: '(change)', unit: '(change)', lines: [1, 1], verdict: 'ASK', coverage: 'unassigned:empty-diff', reason: 'empty diff: no changed records', advice: [] };
    artifactRows.push(row); const id = taskId(row.file, row.unit); taskMap.set(id, { id, file: row.file, unit: row.unit, lines: row.lines, lanes: [], editIds: [] });
  }
  const runsRoot = path.resolve(opts.runsDir ?? path.join(repoRunRoot(opts.repo), '.lean/runs'));
  const dir = createRun(runsRoot, ledger, [...taskMap.values()]);
  for (const row of artifactRows) commitArtifact(dir, taskId(row.file, row.unit), row);
  const selectedPaths = opts.paths ? ledger.files.map(f => f.file).filter(opts.paths) : null;
  for (const task of taskMap.values()) if (task.lanes.length && selectedPaths && !selectedPaths.includes(task.file)) commitArtifact(dir, task.id, { file: task.file, unit: task.unit, lines: task.lines, editIds: task.editIds, verdict: 'ASK', coverage: 'skipped:paths', reason: 'excluded by requested paths', advice: [] });
  // (lane m-hard-survivors, design/file-run-equal.md) a file whose runtime text is equal on both sides: each of its unit
  // tasks is decided here, before the worker starts, and the worker skips the file (its budget goes to the others).
  // Before, such a file's units waited for the worker like any other and, when it stopped at its budget, were never run
  // (react#37778: 11 such files, skipped:budget). LEAN_BREAK=file-run-equal: none decided so
  const fileDecided = new Map();
  for (const f of ledger.files ?? []) { const why = fileRunEqual(f, ledger.sources?.get(f.id)); if (why) fileDecided.set(f.file, why); }
  // a TypeScript file's types unit stays the typed reading's: a type edit may change another file's emit (decorator
  // metadata naming a class through an alias this file declares), which only that reading (every reachable emit) sees
  const leftToTyped = (task) => task.unit === TYPES_UNIT && /\.[cm]?tsx?$/i.test(task.file);
  const decidedUnits = [];
  for (const task of taskMap.values()) { const why = fileDecided.get(task.file); if (why && task.lanes.length && !leftToTyped(task) && !(selectedPaths && !selectedPaths.includes(task.file))) { commitArtifact(dir, task.id, { file: task.file, unit: task.unit, lines: task.lines, editIds: task.editIds, verdict: 'PASS-typed', coverage: 'checked', decision: 'no-executable-change', laneA: null, laneB: null, reason: why, advice: [] }); decidedUnits.push(`${task.file}\n${task.unit}`); } }
  for (const task of taskMap.values()) if (fileDecided.has(task.file) && task.lanes.length && leftToTyped(task)) fileDecided.delete(task.file); // the worker reads that file's types unit
  const workerOpts = { ...opts, repo: path.resolve(opts.repo), base: ledger.base, head: ledger.head,
    runsDir: dir, cacheDir: path.resolve(opts.cacheDir ?? path.join(repoRunRoot(opts.repo), '.lean/cache')),
    scope: [...(opts.scope ?? [])], paths: undefined, selectedPaths, decidedFiles: [...fileDecided.keys()], decidedUnits, expectedLedgerId: ledger.id, _runDir: dir,
    // the whole-run budgets' group (ci/group-clock.mjs): this process's session or process group, and its start instant
    // (lane m-hard-ask-declared-wait) LEAN_STALL_SECONDS, a test-only option: the supervisor's stall window (budget.stallSeconds,
    // ci/supervise.mjs; STALL_S unset), so a test scales the window down (tests/declared-wait-pr.mjs)
    _budget: { group: groupOf(), startedMs: Math.round(performance.timeOrigin), ...(Number(process.env.LEAN_STALL_SECONDS) > 0 ? { stallSeconds: Number(process.env.LEAN_STALL_SECONDS) } : {}) } };
  atomicJSON(path.join(dir, 'options.json'), workerOpts);
  const unitSeconds = Number(opts.unitSeconds ?? UNIT_SECONDS), dafnySeconds = Number(opts.dafnySeconds ?? 30);
  // the worker's deadline: wall time, or CPU time of the group under LEAN_BUDGET_CLOCK=cpu (ci/supervise.mjs, lane w9bk).
  // Under a time budget the worker starts no unit past it, and the units already started end within their own bounds:
  // the pool's (prWorker, --unit-jobs) up to `inFlight` at once, each its lane B bound and lane A. (lane hs-speed-units,
  // design/hs-speed-units.md) Before, the deadline left room for one unit: with lean 541791447c n8n#42024's worker was
  // killed at 1,411 s of CPU (1,200 + 120 + 30 + 60) while its pool ran, and every unit it had not finished read failed:timeout.
  // LEAN_BREAK=hs-speed-pool-deadline: room for one unit, as before
  const inFlight = broken('da-speed-unit-pool') || broken('hs-speed-pool-deadline') ? 1 : unitJobs(opts.unitJobs);
  const budgetTop = opts.timeBudget == null ? null : unitBudgetTop(opts); // (lane m-hard-survivors-unit-budget) the most the worker's budget can be: the ceiling
  let timeoutMs = Math.max(1000, 1000 * (opts.timeBudget == null ? taskMap.size * (unitSeconds + dafnySeconds + 30) + 60 : Number(budgetTop) + inFlight * (unitSeconds + dafnySeconds) + 60));
  // the injected stop of tests/hs-speed-units.mjs: LEAN_LEDGER_TEST_FAULT=hang-at:<unit>:<ms>, the worker hangs as that unit
  // starts and its deadline is <ms> of wall, so the supervisor stops it with units finished, in flight and not begun
  const hang = /^hang-at:(.+):(\d+)$/.exec(process.env.LEAN_LEDGER_TEST_FAULT ?? '');
  if (hang) timeoutMs = Number(hang[2]);
  // (lane m-built-output, design/built-output.md) --kill-at: the caller kills the run at that second of the budget's clock
  // (the process group's CPU under LEAN_BUDGET_CLOCK=cpu, else the wall since pr.mjs began). The worker's deadline then
  // falls a reserve before it (below), so the supervisor stops the worker and the run writes its rows and its report
  // whatever phase the worker is in (a run killed in its intake by the caller left no report: set R's two bundle pull
  // requests). LEAN_BREAK=kill-at: the deadline as before
  if (opts.killAt != null && !broken('kill-at')) {
    const cpuClock = clockKind('budget-clock-worker') === 'cpu';
    // the reserve: KILL_RESERVE, and the reconciliation's own time, which grows with the tasks (measured: 6,000 tasks of a
    // stopped run took 100 s of wall to reconcile and report, about 17 ms a task; 30 ms a task is kept)
    const reserve = KILL_RESERVE + KILL_RESERVE_PER_TASK * taskMap.size;
    const capMs = 1000 * (Number(opts.killAt) - reserve) - (cpuClock ? 0 : performance.now());
    timeoutMs = Math.max(1000, Math.min(timeoutMs, capMs));
  }
  let terminal;
  if ([...taskMap.values()].every(t => !t.lanes.length)) terminal = reconcileTasks(dir);
  else if (opts.preview) {
    // A preview runs no lane, so it needs no worker process (and promises none: only git is spawned). The same worker
    // code runs in this process from the same options file; an exception is a crash for every task left without a receipt.
    let failure = { state: broken('hs-unanswered') ? 'incomplete-artifact' : 'unanswered' }; // a task the worker left with no row (ci/supervise.mjs)
    try { await ledgerWorker(path.join(dir, 'options.json')); }
    catch (e) { failure = { state: 'crash', error: e.name }; console.error('lean preview worker: ' + String(e.message).slice(0, 300)); }
    terminal = reconcileTasks(dir, failure);
  } else terminal = await supervise(dir, { command: process.execPath, args: [...memoryFlags(), ...closedFlags(), fileURLToPath(import.meta.url), '--ledger-worker', path.join(dir, 'options.json')], timeoutMs, budget: workerOpts._budget });
  // The snapshot is a copy of git blobs named by options.json (repo, head); once every task is terminal it is only a
  // cache. Kept, it cost 11 GB over the 616 benchmark cases and filled the disk.
  fs.rmSync(path.join(dir, 'sources'), { recursive: true, force: true });
  let metadata = {};
  try { metadata = JSON.parse(fs.readFileSync(path.join(dir, 'worker-report.json'), 'utf8')); }
  catch (e) { if (e.code !== 'ENOENT') console.error('Worker metadata unreadable: ' + e.name); }
  const rows = Object.assign(terminal.rows, { identity: metadata.identity ?? ledger.id, leanVersion: metadata.leanVersion ?? leanVersion(),
    values: metadata.values, valuesNearest: metadata.valuesNearest, directives: metadata.directives ?? [], order: metadata.order, stop: metadata.stop ?? workerStop(dir, opts), ...(metadata.timing ? { runTiming: metadata.timing } : {}), callersChecked: metadata.callersChecked, linted: metadata.linted,
    ledger, reconciliation: terminal.reconciliation, terminalFile: path.join(dir, 'terminal.json'), runDir: dir });
  // (lane hs-components) a component's unit rows were read on its emitted module: their lines and places are mapped back
  // to the component's own lines through the compiler's source map (components.mjs mapRow); the ledger's rows already are
  for (const r of rows) {
    const f = !intakeRow(r) && ledger.files.find((x) => x.file === r.file), c = f && ledger.components?.get(f.id);
    if (c) mapRow(r, r.file, c, ledger.sources.get(f.id));
    const reach = !intakeRow(r) && reachOf(r, c ? (side, line) => (c[side === 'parent' ? 'old' : 'new'] ? componentLines(c[side === 'parent' ? 'old' : 'new'], line, line)[0] : line) : null); // (lane hs-reach-honest) the changed statements lane B's inputs reached, on the row (design/hs-reach-honest.md)
    if (r.certificate?.lanes?.B?.bound?.quietPass && !broken('quiet-pass')) r.quietPass = r.certificate.lanes.B.bound.quietPass; // (lane m-loadfail, design/quiet-pass.md) the drawn inputs ran again with the seeded faults off: how many, why, how many completed the change
    if (reach) { r.reach = reach; if (r.certificate?.lanes?.B?.bound?.runEnds && !(reach.targets > 0 && reach.reached >= reach.targets) && !broken('run-ends')) r.runEnds = r.certificate.lanes.B.bound.runEnds; reachRule(r, { component: !!c }); } // (lane m-loadfail, design/run-ends.md) where the runs ended, beside the reach key of a row whose change was not all reached; read by no verdict // a bounded PASS that did not reach the whole change is ASK, components' rows as any
    else if (!intakeRow(r) && r.verdict === 'PASS-bounded') reachRule(r, { component: !!c }); // (lane m-reach-reach-agree) a bounded PASS with no reach record: lean asks (reach-row.mjs reachRule)
    const common = r.certificate?.lanes?.B?.bound?.commonDomain;
    if (common) r.commonDomain = common;
    const declarationInputs = r.certificate?.lanes?.B?.bound?.declarationInputs;
    if (declarationInputs) r.declarationInputs = declarationInputs;
    sameKeys(r); // (design/same-keys.md) every bounded PASS says its clock cuts and its K, or why it has none
  }
  rows.refusalsFile = writeRefusals(rows, dir, { repo: path.resolve(opts.repo) });
  if (!broken('unit-route-record')) recordUnitRoutes(rows.filter(row => !intakeRow(row)), ledger, DEFERRED_UNIT);
  atomicJSON(path.join(dir, 'report.json'), reportJSON(rows));
  return rows;
}

// a run whose worker its supervisor stopped wrote no stop record: under a time budget the report's stop is the
// supervisor's, naming the clock, the guard and the readings (lane w9bk; LEAN_BREAK=budget-clock-report: none, as before)
function workerStop(dir, opts) {
  if (opts.timeBudget == null || broken('budget-clock-report')) return undefined;
  let exit; try { exit = JSON.parse(fs.readFileSync(path.join(dir, 'worker-exit.json'), 'utf8')); } catch { return undefined; }
  if (exit.state !== 'timeout') return undefined;
  const { reason = 'worker-timeout', clock = 'wall', guard = 'wall', cpuSeconds = null, wallSeconds = null, load = null, cores = null } = exit;
  // (lane m-hard-survivors-unit-budget) what the worker had reached, its total and its budget, from its own note
  let kept = {}; if (!broken('unit-budget')) { try { const s = JSON.parse(fs.readFileSync(path.join(dir, 'stop-progress.json'), 'utf8')); kept = { reached: s.reached, total: s.total, ...(s.budget ? { budget: s.budget } : {}) }; } catch { kept = {}; } }
  return { ...kept, reason, clock, guard, cpuSeconds, wallSeconds, load, cores };
}

// Owner checkouts are never a destination, even when no explicit results directory was supplied.
function repoRunRoot(repo) {
  const abs = path.resolve(repo);
  return abs.startsWith('/Users/assem/Documents/GitHub/') || abs === '/Users/assem/promo-app' || abs.startsWith('/Users/assem/promo-app/') ? path.resolve(here, '../..') : abs;
}

// The worker reads only its options file: the same code whether the supervisor spawned it or a preview runs it inline.
async function ledgerWorker(optionsFile) {
  hostTasks.on = true; // (lane r3-ledger-late) this process holds the pull request's unit tasks
  const opts = JSON.parse(fs.readFileSync(optionsFile, 'utf8'));
  if (opts._runDir) progressFile = path.join(opts._runDir, 'progress.json'); // (lane m-built-output) noteProgress
  opts.scope = new Set(opts.scope);
  const decidedFiles = new Set(opts.decidedFiles ?? []); // (design/file-run-equal.md) files the supervisor decided: no unit of them runs
  opts.decidedUnits = new Set(opts.decidedUnits ?? []); // and the units it decided in a file whose types unit the worker still reads
  opts.paths = opts.selectedPaths || decidedFiles.size ? f => (!opts.selectedPaths || opts.selectedPaths.includes(f)) && !decidedFiles.has(f) : null;
  realHand.on = !!opts.builtCandidate && !broken('built-handover'); // (lane m-world-restate-built)
  try { opts.filesRoot = phase('sources', { head: opts.head }, () => materializeSources({ repo: opts.repo, head: opts.head, dir: path.join(opts._runDir, 'sources'), sensitivePath, ...(opts.snapshotCapBytes ? { capBytes: opts.snapshotCapBytes } : {}) })); }
  catch (e) {
    if (e.code !== 'SNAPSHOT_CAP') throw e;
    console.error('lean worker: ' + e.message);
    atomicJSON(path.join(opts._runDir, 'worker-refusal.json'), { state: 'snapshot-cap', bytes: e.bytes, cap: e.cap });
    return;
  }
  const rows = await prWorker(opts);
  // the run's facts beside its rows (identity, values, stop, order): the rows are the ledger's, committed one by one, and
  // the parent reads them there; this file holds no row, so the parent reads it as one string whatever the rows weigh
  // (lane hs-speed-units; LEAN_BREAK=hs-speed-report-rows: the rows too, as before)
  atomicJSON(path.join(opts._runDir, 'worker-report.json'), { ...reportJSON(rows), ...(broken('hs-speed-report-rows') ? {} : { rows: undefined }) });
}

// (the lead, design/fair-unit-time.md) the bound of the next unit: what is left of the run budget, shared evenly among
// the units not begun. On the CPU clock one wall second of a unit costs about CPU_PER_WALL CPU seconds (lane B and its
// side processes); on the wall clock `jobs` units run at once.
export const FAIR_FLOOR = 20, CPU_PER_WALL = 3;
export function fairUnitSeconds({ left, unitsLeft, bound, cpu, jobs = 1 }) {
  const share = Math.max(0, left) / (Math.max(1, unitsLeft) * (cpu ? CPU_PER_WALL : 1 / Math.max(1, jobs)));
  return Math.max(Math.min(FAIR_FLOOR, bound), Math.min(bound, share));
}

// (lane q-time-file, design/whole-files-first.md) a file is decided only when every unit of it is: under a budget that
// cannot hold every unit, the units of the files with the fewest units that need a lane run first, so the budget ends
// with the most files whole. A unit the typed reading decides needs no lane: it keeps its place before the others and
// counts for no file's cost. Stable: a file keeps its place among files of its cost, a unit its place in its file.
// LEAN_BREAK=whole-files-first: the files in the ledger's order, as before
export function wholeFilesFirst(tasks, free = () => false) {
  if (broken('whole-files-first')) return tasks;
  const cost = new Map(), first = new Map();
  tasks.forEach((t, i) => { const f = t.entry.file; if (!first.has(f)) first.set(f, i); if (!free(t)) cost.set(f, (cost.get(f) ?? 0) + 1); });
  const keyed = tasks.map((t, i) => ({ t, i, k: free(t) ? -1 : cost.get(t.entry.file) }));
  keyed.sort((a, b) => a.k - b.k || (a.k < 0 ? 0 : first.get(a.t.entry.file) - first.get(b.t.entry.file)) || a.i - b.i);
  keyed.forEach(({ t }, i) => { tasks[i] = t; });
  return tasks;
}

async function prWorker(opts) {
  const { repo, base, head = 'WORKTREE', n = 100, seed = 1, deep = false, dafnySeconds = 30, project = true, scope = new Set(), adapters = null } = opts;
  let timeBudget = budgetValue(opts.timeBudget === undefined ? null : opts.timeBudget, '--time-budget'); // (lane m-hard-survivors-unit-budget) set again once the units are listed
  const unitBudget = budgetValue(opts.unitBudget === undefined ? null : opts.unitBudget, '--unit-budget', true);
  useSandboxList(loadSandboxList(repo, base, { trusted: opts.trustSandboxList === true })); // (--trust-sandbox-list: the operator's word, default off) lane B's sandbox is the list of the parent commit, never the working tree's (exec/sandbox-list.mjs)
  setUnitSeconds(opts.unitSeconds ?? (timeBudget ? Math.min(timeBudget, UNIT_SECONDS) : UNIT_SECONDS)); // the per-unit bound (exec/run.mjs runPair): lane B of one unit ends there as ASK spin-bound; the run budget is checked before each unit, so a run ends within its budget plus one unit's bound and lane A
  const fairBound = unitSecondsValue(); // (the lead, design/fair-unit-time.md) the run's own per-unit bound, the most a fair share gives
  const started = performance.now();
  // the budget's clock (ci/group-clock.mjs, lane w9bk): the wall since this worker began, or under LEAN_BUDGET_CLOCK=cpu
  // the CPU seconds of pr.mjs's whole process group since pr.mjs began (LEAN_BREAK=budget-clock-cpu: the wall, as before)
  const clock = timeBudget === null ? null : budgetClock('budget-clock-cpu', { group: opts._budget?.group ?? groupOf(), startedMs: opts._budget?.startedMs ?? Math.round(performance.timeOrigin), wallStarted: started });
  const rows = [], temps = [];
  // (lane m-hard-survivors-unit-budget) the stop as it stands, beside the run (stop-progress.json): a worker its supervisor
  // stops leaves reached, total and the budget for the supervisor's stop record. LEAN_BREAK=unit-budget: none, as before
  const noteStop = () => { if (broken('unit-budget') || !opts._runDir || !rows.stop) return; try { fs.writeFileSync(path.join(opts._runDir, 'stop-progress.json'), JSON.stringify(rows.stop)); } catch { /* a note never stops the run */ } };
  const changed = [], callers = [], heap = [];
  // (lane hs-speed-units, design/hs-speed-units.md) a nested row is committed as soon as its enclosing unit's row holds
  // its verdict, not after the last unit: a worker its supervisor stops keeps the nested rows of every unit it finished
  // (before, a test file's `it(...)` rows all waited for the run's end and a killed worker lost them with the units in
  // flight). `atEnd`: every nested row left, its owner's row as it is. LEAN_BREAK=hs-speed-nested-commit: at the end only
  const nestedDone = new Set(), unrun = new Set(); // unrun: the intake rows of the units still to run (their row is not yet saved)
  const commitNested = (atEnd) => {
    if (!atEnd && broken('hs-speed-nested-commit')) return;
    const left = rows.filter((r) => r['covered-by'] && r.decision !== 'removed' && !nestedDone.has(r));
    if (!left.length) return;
    const byUnit = new Map(); for (const x of rows) { const k = `${x.file}\0${x.unit}`; if (!byUnit.has(k)) byUnit.set(k, x); } // the first row of a name, as rows.find read it
    for (const r of left) {
      const owner = byUnit.get(`${r.file}\0${r['covered-by']}`);
      if (!atEnd && !(owner && !unrun.has(owner) && owner.coverage !== 'pending' && (!owner['covered-by'] || nestedDone.has(owner)))) continue;
      if (owner) {
        r.verdict = owner.verdict;
        r.laneA = owner.laneA; r.laneB = owner.laneB;
        r.certificate = { ...owner.certificate, unit: r.unit, verdict: r.verdict, 'covered-by': r['covered-by'] };
        r.reason = `covered-by: ${r['covered-by']}`;
      }
      if (r.coverage === 'pending') r.coverage = owner && owner.coverage !== 'pending' ? owner.coverage : 'skipped:preview';
      nestedDone.add(r);
      commitArtifact(opts._runDir, taskId(r.file, r.unit), r);
    }
  };
  let callersChecked = 0;
  const cacheDir = path.resolve(opts.cacheDir ?? path.join(repo, '.lean/cache'));
  const loadedKeys = new Map();
  const toolVersions = opts.preview ? null : phase('tools', null, runTools);
  const context = toolVersions ? hash(JSON.stringify({ schema: 1, ...toolVersions })) : null;
  try {
    rows.ledger = phase('ledger', { base, head }, () => routeChanges(buildChangeManifest(opts)));
    if (rows.ledger.id !== opts.expectedLedgerId) throw new Error('change frame moved before dispatch');
    const files = phase('changed-files', null, () => changedFiles(opts, temps, rows.ledger));
    rows.linted = files.reduce((n, e) => n + (e.linted ?? 0), 0); // the units whose lint the run read (changedUnits `wanted`)
    // the test files the PR adds or changes (a unit no parent holds is checked against its declaration, and a test the PR
    // adds that names it is part of that declaration: exec/new-tests.mjs, design/w1h-new-units.md); each by its head text,
    // read at its checkout path when that path holds the head's bytes (its relative imports resolve beside it)
    const sameBytes = (a, b) => { try { return fs.readFileSync(a).equals(fs.readFileSync(b)); } catch { return false; } };
    const atCheckout = (entry) => { const real = path.join(opts.filesRoot ?? repo, entry.file); return entry.headFile && real !== entry.headFile && sameBytes(real, entry.headFile) ? real : entry.headFile; };
    const prTests = files.filter((e) => e.headFile && !e.deleted && TEST_FILE.test(e.file)).map(atCheckout);
    const testsKey = prTests.length ? hash(prTests.map((t) => fs.readFileSync(t, 'utf8')).join('\0')) : null; // a row of a unit no parent holds rests on these tests too (its cache key)
    // (lane w9bg) the head is read from a temporary sibling (`.lean_head_<pid>_<name>`): a test lean proposes is named after
    // the file's repository name and imports it by that name, the file the repository's runner sees.
    // (exec/new-test.mjs placeOf; LEAN_BREAK=new-test-source-name there: the test is named after the temporary copy, as before)
    const sourceName = (entry) => (entry.headFile && path.basename(entry.headFile) !== path.basename(entry.file) ? { sourceName: path.basename(entry.file) } : {});
    // (lane m-speed, design/verdict-first.md) the CPU share of the unit about to start (what is left of the run's CPU budget
    // over the units not begun): a new unit's mutant scoring spends at most what its verdict work left of it, so every unit
    // gets its verdict before any unit's mutants take the budget. LEAN_BREAK=verdict-first: no share, as before
    let unitShareNow = null;
    // (lane m-speed, design/walk-store.md) the run's store of finished reach walks: each new unit's child reads the walks a
    // unit before it finished with the same key. LEAN_BREAK=walk-store: none, as before
    const walkStore = opts._runDir && !broken('walk-store') && !broken('reach-steps-once') ? path.join(opts._runDir, 'walks') : null;
    if (walkStore) fs.mkdirSync(walkStore, { recursive: true });
    const recordedHere = recordedOption(process.env.LEAN_RECORDED_CALLS) ?? {}; // (design/real-recorder.md) read once in the parent; none when unset
    // each unit gets its own module's calls (the file the call names, from the repository's root, is the entry's), named as
    // this run's module: lean's run reads a snapshot copy whose path is not the repository's
    const relOf = (f) => String(f ?? '').split(path.sep).join('/').replace(/^\.\//, '');
    const recordedFor = (entry) => (Array.isArray(recordedHere.recordedCalls) ? { recordedCalls: recordedHere.recordedCalls.filter((c) => c.file && relOf(c.file) === relOf(entry.file)).map((c) => ({ ...c, file: null })) } : recordedHere);
    // (lane m-hard-survivors-both-unresolved, design/both-unresolved.md) the old version for the new-unit loader: the base
    // commit's file list (written once, a temporary sibling in the sources root as the parent texts are: the sandboxed worker
    // reads there), the sources root, each changed file's parent text (null: added)
    let oldTreeList;
    const oldTree = () => {
      if (broken('both-unresolved')) return null;
      if (oldTreeList === undefined) { try { const f = path.join(opts.filesRoot ?? repo, `.lean_oldtree_${process.pid}.txt`); if (fs.existsSync(f)) throw new Error('Temporary source already exists'); fs.writeFileSync(f, git(repo, ['ls-tree', '-r', '--name-only', base])); temps.push(f); oldTreeList = f; } catch { oldTreeList = null; } }
      return oldTreeList ? { list: oldTreeList, root: opts.filesRoot ?? repo, changed: Object.fromEntries(files.map((e) => [e.file, e.baseFile ?? null])) } : null;
    };
    const newUnitOpts = (entry) => ({ ...(oldTree() ? { oldTree: oldTree() } : {}), ...recordedFor(entry), ...(prTests.length ? { tests: prTests, testsRoot: opts.filesRoot ?? repo, candidateAlias: atCheckout(entry) } : {}), ...sourceName(entry), ...(unitShareNow !== null ? { shareSeconds: unitShareNow } : {}), ...(walkStore ? { walkStore } : {}) });
    // the typed reading (typed.mjs): per changed file read on both sides, whether every file its types can reach emits
    // byte-equal JavaScript; such a file's rows are PASS-typed before any lane runs. A preview runs no reading.
    const unitRoutes = rows.ledger.edits.filter(e => e.primary.kind === 'unit');
    const selected = selectUnits(files, opts).filter(x => unitRoutes.some(e => e.file === x.unit.file && e.links.some(u => u.unit === x.unit.name)));
    // (lane w9ca) the files whose typed reading a row reads: a file holding a unit the run checks or refuses (its rows,
    // the search for its callers, its nested rows); the reading decides no other (typed.mjs `wanted`)
    const wanted = new Set(selected.filter((x) => x.decision === 'check' || x.decision === 'refused').map((x) => x.unit.file));
    const compared = files.filter((e) => e.baseFile && e.headFile && !e.deleted && !e.error && !e.binary);
    // (lane hs-edits-outside) a unit the ledger alone makes (module, types, deferred) is read by its own hunks put back
    // (ci/ledger.mjs ownHunksText): its change is erased exactly when the head with them put back emits the head's JavaScript
    const pseudo = (name) => name === MODULE_UNIT || name === TYPES_UNIT || name === DEFERRED_UNIT;
    const ownIsHead = new Set(); // (lane p-reach-load) the pseudo-units whose own text put back is the head's (noteOwnTextHead)
    const typedChanges = (opts.preview ? [] : compared).map((e) => {
      const parent = fs.readFileSync(e.baseFile, 'utf8'), head = fs.readFileSync(e.headFile, 'utf8');
      // and a constructor unit an instance field's edit is routed to (ci/ledger.mjs fieldConstructor): its body's hunks and its fields'
      const fields = new Set(rows.ledger.edits.filter((x) => x.file === e.file && x.primary.kind === 'unit' && x.primary.field).map((x) => x.primary.unit));
      // (the lead, merging lane hs-components) a component's sides here are its emitted modules, while the ledger's hunks are the component's own lines: no own-hunk text for it
      // (lane hs-load-rest) the types unit's, where a hunk it holds is shared with another unit's edits: by declaration (ownTypesText)
      const ownText = (name) => { const t = name === TYPES_UNIT ? ownTypesText(rows.ledger, e.file, parent, head) : undefined; return t === undefined || t === null ? ownHunksText(rows.ledger, e.file, name, parent, head) : t; };
      // (the lead, 15 Nov) a component's pseudo-units are read by their own hunks put back on the component's text and compiled
      // (componentReverts, design/component-own-text.md). The emitted-hunk reading (design/component-types-text.md, removed
      // 18 Nov) was not used: it marked a props type the compiler turns into a runtime prop as erased, with no row on the changed code
      // (verdict of an independent review on ba38e37224: unsound). LEAN_BREAK=component-own-text: no own text, as before both
      const reverts = e.component ? componentReverts(rows.ledger, e.file, (e.units ?? []).filter((u) => pseudo(u.name)).map((u) => u.name)) : Object.fromEntries((e.units ?? []).filter((u) => pseudo(u.name) || fields.has(u.name)).map((u) => [u.name, ownText(u.name)]).filter(([, t]) => t !== null));
      noteOwnTextHead(ownIsHead, e.file, reverts, head);
      return { rel: e.file, ...(e.component ? { emittedExt: e.component.ext } : {}), parent, head, units: (e.units ?? []).map((u) => u.name).filter((name) => !pseudo(name)), ...(Object.keys(reverts).length ? { reverts } : {}) };
    }).concat(opts.preview || broken('hs-new-types') ? [] : files.filter((e) => !e.baseFile && e.headFile && !e.deleted && !e.error && !e.binary && !e.component && (e.units ?? []).some((u) => u.name === TYPES_UNIT)) // (the lead) an added component's types stay its emitted module's reading
      // (lane hs-new-code, design/hs-new-code.md) an added file's types unit: the head with the unit's own edits taken
      // out (ownEditsOut) against the head; its declarations emit no JavaScript exactly when every file that reads them emits the same
      .map((e) => { const head = fs.readFileSync(e.headFile, 'utf8'); return { rel: e.file, parent: null, head, units: [], reverts: { [TYPES_UNIT]: keptModuleForm(e.file, head, keptTypeNames(e.file, head, ownEditsOut(rows.ledger, e.file, TYPES_UNIT, head))) } }; })).map(flowTexts);
    // (lane m-hard-survivors-unit-budget, design/unit-budget.md) the run's budget is set ONCE, here, before the typed reading
    // (whose share is then of it): from the worker's own count of its deciding units, the changed units the intake lists
    // (the units whose own rows decide a file). The callers that get a row run after them, on what is left: they get no
    // floor of their own, though a caller's WITNESS can decide its callee's file (the checker's changed-through-caller,
    // da/outcomes.py seen_through_callers): design/unit-budget.md counts what that leaves out. LEAN_BREAK=unit-budget: the
    // base, as before
    const decidingUnits = opts.preview ? 0 : selected.filter((x) => !x.unit.enclosingUnit && (x.decision === 'check' || x.decision === 'refused')).length;
    const unitSet = timeBudget === null || opts.preview ? null : unitBudgetOf({ base: timeBudget, ceiling: opts.timeBudgetMax ?? null, units: decidingUnits, cpu: clock?.kind === 'cpu' });
    if (unitSet) { timeBudget = unitSet.budget; const sp = clock ? clock.spent() : null; console.error(`lean unit-budget: ${decidingUnits} deciding unit(s), the budget ${unitSet.budget} s of base ${unitSet.record.base} s and ceiling ${unitSet.record.ceiling} s; ${sp ? Math.round(sp.cpuSeconds ?? sp.wallSeconds ?? 0) : '?'} s spent before it (measured, kept out of the record)`); }
    const typed = !typedChanges.length ? new Map() : phase('typed', { parent: typedChanges.map((c) => [c.rel, c.parent === null ? null : hash(c.parent)]), head: typedChanges.map((c) => [c.rel, hash(c.head)]), units: typedChanges.map((c) => [c.rel, c.units]), wanted: [...wanted].sort() },
      () => typedReadingApart({ root: opts.filesRoot ?? repo, project, changes: typedChanges, wanted, over: clock ? () => clock.over(timeBudget * TYPED_SHARE) : null, budget: clock ? { clock: { group: opts._budget?.group ?? groupOf(), startedMs: opts._budget?.startedMs ?? Math.round(performance.timeOrigin), wallStarted: started }, seconds: timeBudget * TYPED_SHARE } : null })); // (the lead) its share of the run's budget, on the budget's own clock
    // the directive comments a change adds or removes (lint/directives.mjs): rule records, never a unit's verdict
    const directiveFiles = files.filter((e) => !e.error && !e.binary && (e.baseFile || e.headFile));
    rows.directives = phase('directives', { parent: textsOf(directiveFiles.map((e) => e.baseFile)), head: textsOf(directiveFiles.map((e) => (e.deleted ? null : e.headFile))) }, () => directiveFiles.flatMap((e) => {
      try { return directiveRecords({ file: e.file, parent: e.baseFile ? fs.readFileSync(e.baseFile, 'utf8') : null, head: e.deleted || !e.headFile ? null : fs.readFileSync(e.headFile, 'utf8'), headFile: e.deleted ? null : e.headFile, project, root: opts.filesRoot ?? repo }); }
      catch (err) { return [{ file: e.file, rule: 'directive', change: 'unread', line: 1, msg: `directive reading failed: ${String(err.message).slice(0, 200)}` }]; }
    }));
    // Artifact rows were committed by the supervisor before dispatch.
    if (process.env.LEAN_LEDGER_TEST_FAULT === 'worker-crash') process.exit(73);
    // the project's values file, as the head has it (a temporary copy for a head ref, removed with the others)
    let valuesFile;
    if (opts.values !== undefined) valuesFile = opts.values;
    else if (head === 'WORKTREE') valuesFile = fs.existsSync(path.join(opts.filesRoot ?? repo, VALUES_FILE)) ? path.join(opts.filesRoot ?? repo, VALUES_FILE) : undefined;
    else { let text = null; try { text = git(repo, ['show', `${head}:${VALUES_FILE.split(path.sep).join('/')}`]); } catch { text = null; } if (text !== null) { const t = path.join(opts.filesRoot ?? repo, `.lean_values_${process.pid}.json`); fs.writeFileSync(t, text); temps.push(t); valuesFile = t; } }
    if (valuesFile) { const v = readValues(valuesFile); rows.values = { file: VALUES_FILE, from: head, sha256: v.sha256 }; }
    // without a root file each unit's lane B reads the nearest file above it: the report names each one a certificate drew
    const nearest = new Map();
    const valuesRead = (v) => {
      if (listedValues(rows)) return rows.values;
      if (!path.isAbsolute(String(v.file))) return v; // a reused certificate already names it by its checkout path
      const rel = path.relative(opts.filesRoot ?? repo, v.file);
      const read = { file: rel.startsWith('..') ? v.file : rel.split(path.sep).join('/'), from: head, sha256: v.sha256 };
      nearest.set(read.file, read); rows.valuesNearest = [...nearest.values()].sort((a, b) => a.file.localeCompare(b.file));
      return read;
    };
    const valuesHash = (file) => { const f = valuesFile !== undefined ? valuesFile : findValues(file); return f ? readValues(f).sha256 : null; }; // the cache key's: the file this unit's lane B reads
    phase('callers', { head: textsOf(files.map((e) => e.headFile)), units: opts.units ?? null }, () => { for (const entry of files) {
      const rel = entry.file;
      const intake = selected.filter((x) => x.unit.file === rel);
      const units = intake.filter((x) => x.decision === 'check' || x.decision === 'refused').map((x) => x.unit);
      for (const item of intake) {
        const u = item.unit;
        const index = rows.length;
        rows.push({ editIds: unitRoutes.filter(e => e.file === rel && e.links.some(link => link.unit === u.name)).map(e => e.id), file: rel, unit: u.name, lines: [u.start, u.end], coverage: item.decision === 'check' ? 'pending' : item.decision === 'removed' ? 'removed' : `${item.decision}:${item.reason}`, decision: item.decision, ...(u.enclosingUnit ? { 'covered-by': u.enclosingUnit } : {}), verdict: null, reason: item.decision === 'removed' ? item.reason : entry.error ?? u.error ?? item.reason, advice: [] });
        if (!opts.preview && !u.enclosingUnit && (item.decision === 'check' || item.decision === 'refused')) changed.push({ entry, u, index });      }
      if (opts.preview || opts.units?.only || !units.length || !entry.baseFile || entry.deleted) continue;
      // the module unit and the types unit have no caller; a file whose emit is byte-equal changes no caller's run
      if (typed.get(rel)?.equal) continue;
      const changedNames = new Set(units.map((u) => u.name).filter((n) => n !== MODULE_UNIT && n !== TYPES_UNIT && n !== DEFERRED_UNIT));
      if (!changedNames.size) continue;
      const changedAll = new Set(unitFilter(opts.units) ? (entry.units ?? []).map((u) => u.name) : []); // a changed unit --units left out is no unchanged caller
      let loaded;
      try { loaded = loadProgram(entry.headFile, { project: false }); } catch { continue; }
      const { sf, checker } = loaded;
      const all = topLevelFunctions(sf);
      let names = [];
      try { names = callersOf(sf, checker, [...changedNames]); } catch { /* No caller runs. */ }
      for (const name of names) {
        if (changedNames.has(name) || changedAll.has(name) || scope.has(name) || scope.has(`${rel}:${name}`)) continue;
        const unit = all.get(name);
        if (!unit) continue;
        const start = sf.getLineAndCharacterOfPosition(unit.node.getStart(sf)).line + 1;
        const end = sf.getLineAndCharacterOfPosition(unit.node.getEnd()).line + 1;
        callers.push({ entry, u: { name, start, end }, caller: true });
      }
    } });
    phase('removed', null, () => removedThroughCallers(rows, files, repo, base, head));
    phase('removed-references', null, () => removedReferences(rows, files, repo, base, head)); // (lane r3-removed, design/removed-references.md)
    phase('module-calls', null, () => moduleCallUnits(rows, files, changed)); // (rule C) a one-sided callback of a module-level call is the module unit's
    if (!opts.preview) phase('moved', null, () => movedUnits(rows, files, changed)); // (rule M) a moved unit's new task compares the parent's unit where it was
    for (const t of changed) unrun.add(rows[t.index]);
    // a nested row (covered-by) waits: it is committed after its enclosing unit's row holds the verdict it inherits
    for (const row of rows) if (!changed.some(t => rows[t.index] === row) && !(row['covered-by'] && row.decision !== 'removed')) commitArtifact(opts._runDir, taskId(row.file, row.unit), { ...row, coverage: row.coverage === 'pending' ? 'skipped:preview' : row.coverage });
    for (const t of callers) registerTask(opts._runDir, { id: taskId(t.entry.file, t.u.name, true), file: t.entry.file, unit: t.u.name, lines: [t.u.start, t.u.end], caller: true, lanes: ['B'], editIds: [] });
    // (lane hs-edits-outside) a changed unit the typed reading already decides (its file's or its own change erased, or
    // the types or deferred unit, which have no other reading) is free: wholeFilesFirst runs the free units first, so a
    // budget stop or a killed worker never takes a verdict already in hand. (m-merge-lean, 18 Nov) the separate typed-first
    // sort (edits-typed-first) is removed: on the stored records it moved the free units in 0 of 139 pull requests
    const typedNow = ({ entry, u }) => u.name === TYPES_UNIT || u.name === DEFERRED_UNIT || !!(typed.get(entry.file)?.equal || typed.get(entry.file)?.units?.[u.name]?.equal);
    wholeFilesFirst(changed, typedNow); // (lane q-time-file, design/whole-files-first.md) the files with the fewest lane units first
    // The heap group stays empty until discovery supplies extra units.
    const groups = [{ group: 'changed', units: changed }, { group: 'callers', units: callers }, { group: 'heap', units: heap }];
    const order = groups.flatMap((g) => g.units);
    rows.order = groups.map(({ group, units }) => ({ group, units: units.map(({ entry, u }) => ({ file: entry.file, unit: u.name, lines: [u.start, u.end] })) }));
    if (toolVersions) rows.leanVersion = toolVersions.leanVersion; // the certificate names the lean it came from, 'unknown' included
    if (toolVersions) rows.identity = runIdentity({ base: git(repo, ['rev-parse', base]).trim(), head: head === 'WORKTREE' ? head : git(repo, ['rev-parse', head]).trim(),
      unitSet: [...new Map([...selected.map(({ unit }) => ({ file: unit.file, unit: unit.name })), ...order.map(({ entry, u }) => ({ file: entry.file, unit: u.name }))].map((u) => [JSON.stringify(u), u])).values()], ...toolVersions });
    rows.stop = { reason: 'none', reached: 0, total: order.length, ...(recordedHere.recordedError ? { recorded: recordedHere.recordedError } : {}) }; // (lane r3-prrecorded) a calls file that does not parse is named, never read as no calls
    // (m-hard-ask, design/unit-budget.md, the unit count) the callers that get a row are listed only now, after the budget
    // was set from the deciding units; the run begins them after the changed units, on the same budget. So the need counts
    // every unit the run will begin: the budget is raised to (deciding + callers) x the floor, within the ceiling, and the
    // record names both counts (units: the deciding units, as before; callers). The typed reading's share was of the first
    // budget (it ran before the callers were listed). LEAN_BREAK=unit-budget-callers: the deciding units alone, as before
    let unitRecord = unitSet ? unitSet.record : null;
    if (timeBudget !== null && !opts.preview && callers.length && !broken('unit-budget') && !broken('unit-budget-callers')) {
      const base = unitSet ? unitSet.record.base : timeBudget;
      const all = unitBudgetOf({ base, ceiling: opts.timeBudgetMax ?? null, units: decidingUnits + callers.length, cpu: clock?.kind === 'cpu' });
      if (all) {
        timeBudget = Math.max(timeBudget, all.budget);
        unitRecord = { ...all.record, units: decidingUnits, callers: callers.length, ran: timeBudget, holds: Math.floor(timeBudget / all.record.floorSeconds), fits: all.record.need <= timeBudget };
        console.error(`lean unit-budget: ${decidingUnits} deciding unit(s) and ${callers.length} caller(s), the budget ${timeBudget} s of base ${base} s and ceiling ${all.record.ceiling} s`);
      }
    }
    if (unitRecord) rows.stop.budget = unitRecord; // (lane m-hard-survivors-unit-budget) the budget, named; (m-hard-ask) with the callers once listed
    noteStop();
    // the parent side is read once as well: one program per tsconfig over the materialised base files the run reads
    const baseFiles = [...new Set(order.map(({ entry }) => entry.baseFile).filter(Boolean))];
    // (lane m-speed, design/readings-released.md) the head readings are let go before the base reading builds: their keys and
    // lint advice are computed first, so the two readings are never alive together (n8n#42112: 10.9 GB at the release point,
    // the head's 5.4 GB beside the base's 3.5 GB). LEAN_BREAK=head-released-first: both are released after the base reading
    const keyMemo = new Map(), adviceMemo = new Map();
    const releaseHead = () => {
      const byHead = new Map();
      for (const task of order) {
        const { entry, u } = task; const hR = entry.keyReading;
        try { if (!entry.deleted && entry.headFile && hR && !hR.error) keyMemo.set(`${entry.headFile}\0${u.name}`, keySide(entry.headFile, u.name, loadedKeys, project, opts.filesRoot ?? repo, hR)); } catch { /* read later, as before */ }
        if (hR?.checker && entry.headFile && !entry.deleted) { if (!byHead.has(entry.headFile)) byHead.set(entry.headFile, { hR, ranges: [] }); byHead.get(entry.headFile).ranges.push([u.start, u.end]); }
      }
      for (const [file, { hR, ranges }] of byHead) {
        let found = null; try { found = lintFile(file, ranges, { loaded: hR }); } catch { found = null; }
        if (found) for (const [a, b] of ranges) adviceMemo.set(`${file}\0${a}\0${b}`, found.filter((x) => x.line >= a && x.line <= b));
      }
      for (const e of files) delete e.keyReading;
      loadedKeys.clear();
    };
    if (!broken('readings-released') && !broken('head-released-first')) phase('head-released', null, releaseHead);
    if (process.env.LEAN_MEM_TRACE) fs.appendFileSync(process.env.LEAN_MEM_TRACE, JSON.stringify({ phase: 'before-base-reading', headReadingsHeld: files.filter((e) => e.keyReading).length, heapUsed: process.memoryUsage().heapUsed }) + '\n'); // (lane m-speed) what the base reading builds beside
    const baseReadings = order.length ? phase('base-reading', { parent: textsOf(baseFiles) }, () => sharedReadings(baseFiles, project)) : new Map();
    // LEAN_PHASE_CLOCK: each unit's whole task (key, lanes, save) is one lap, from its start to its end
    const endLap = (lap) => { if (lap) console.error(`lean phase unit ${Math.round(performance.now() - lap.t)} ms ${lap.name}`); };
    // (lane da-speed, design/da-speed.md) the units run in a pool of unitJobs: one unit at a time holds the process (the
    // slot, exec/run.mjs useUnitSlot) and gives it up while its lane B worker runs, so up to unitJobs workers run at once
    // and no in-process work ever overlaps another's; each row keeps its place (a caller's row joins the rows in the
    // order's place, below), so the rows do not depend on which worker ended first. LEAN_BREAK=da-speed-unit-pool: one
    // unit after another, as before
    const callerRows = new Map();
    const injectedCuts = new Map(); // the injected cut's turns, by unit (tests/draws-pass.mjs)
    // (lane m-hard-survivors-unit-budget, design/draws-pass.md) a row lane B's bound ended: held (its artifact not committed)
    // until the second pass has run, then committed once as it stands; drawsPhase: a save of the second pass commits nothing
    const CUT_AT = /^spin-bound:[\s\S]*killed at (?:lane B|module|world|environment programs|races|observed|sequences|programs)\b/;
    const drawsHeld = new Map(); let drawsPhase = false;
    const apartSig = (sig) => !!sig?.total && (sig.parameters ?? []).some((x) => x.drawn) && (sig.candidateOnly ?? []).length > 0; // (design/drawn-apart.md) the signature map left a parameter unpaired on each side
    // (the lead, design/draws-pass.md "A search still climbing") a unit whose search stopped on its time bound after it
    // reached a new target, with a changed statement still unreached and no verdict: it takes a second turn too, on a
    // bound up to CLIMB_TURN times the run's own, from the budget the run left. LEAN_BREAK=climb-pass: no such turn
    const CLIMB_TURN = 2;
    // the row's `reach` key and its ASK are written when the report is made (prReport: reachOf, reachRule), after this pass: here the row reads PASS-bounded and its certificate holds the search record, read by the same reachOf
    const climbingRow = (r) => { if (broken('climb-pass') || !r || !(r.verdict === 'ASK' || r.verdict === 'PASS-bounded')) return false; const reach = r.reach ?? reachOf(r), s = reach?.words?.search; return !!s && s.stop === 'time bound' && ((s.kept ?? 0) > 0 || (s.turns ?? []).some((t) => t?.reached)) && (reach.notReached ?? []).length > 0; };
    const boundAt = new Map(); // the bound each unit's first turn ran under, by its index
    let drawsShare = null; // (lane m-hard-survivors-unit-budget, design/draws-pass.md) the bound a unit of the second pass is handed
    // (m-hard-ask, design/unit-share.md) the unit share: the first pass's share of the unit begun now (null: none), the
    // second pass's phase, the first-pass-only rows of callers held (a changed unit's is held in drawsHeld), and the
    // stop record's entries a unit. LEAN_BREAK=unit-share: none of it
    const shareOn = () => !broken('unit-share') && !broken('unit-budget') && timeBudget !== null && !!clock; // LEAN_BREAK=unit-budget turns the share off too: it is a layer of the unit budget
    const FIRST_ONLY = /in the first pass(?:, under the floor of \d+)?; the search was not run: time/;
    const SHARE_DECIDED = new Set(['WITNESS', 'PASS-proved', 'PASS-typed', 'PASS-bounded']);
    const firstOnlyRow = (r) => !!r && r.unitShare?.pass === 1 && !r.unitShare.witness && !SHARE_DECIDED.has(r.verdict);
    let firstPassNow = null, sharePhase = false, shareFor = null; const callerHeld = new Map(), shareUnits = [], SHARE_UNITS_MAX = 2000;
    const shareFirst = { units: 0, minShareSeconds: null, firstOnly: 0 };
    let realPhase = false; const realSeconds = new Map(); const firstCost = new Map(), realHeld = new Map(); // (m-hard-ask, real on demand) the second-attempt phase, and each task's first-attempt CPU seconds
    // (lane hs-worker-memory) a measuring aid: LEAN_MEM_TRACE=<file>, one JSON line every 20 saved rows (LEAN_MEM_TRACE_EVERY): the worker's memory and
    // the sizes of what it keeps between units (the parse registry, the readings, the rows)
    let saved = 0;
    const memTrace = () => {
      if (!process.env.LEAN_MEM_TRACE) return;
      saved++;
      if (saved % Number(process.env.LEAN_MEM_TRACE_EVERY || 20) && saved !== Number(process.env.LEAN_MEM_PROBE)) return;
      const m = process.memoryUsage(), programs = new Set();
      for (const r of [...loadedKeys.values(), ...baseReadings.values(), ...files.map((e) => e.keyReading).filter(Boolean)]) if (r?.program) programs.add(r.program);
      let sourceFiles = 0; for (const p of programs) sourceFiles += p.getSourceFiles().length;
      fs.appendFileSync(process.env.LEAN_MEM_TRACE, JSON.stringify({ saved, s: Math.round(performance.now() / 1000), rss: m.rss, heapUsed: m.heapUsed, external: m.external, arrayBuffers: m.arrayBuffers, limit: v8.getHeapStatistics().heap_size_limit,
        parses: parseStore(), loadedKeys: loadedKeys.size, programs: programs.size, sourceFiles, rowsBytes: JSON.stringify(rows).length, callerRows: callerRows.size }) + '\n');
      // LEAN_MEM_PROBE (with --expose-gc): the heap each holder alone keeps, dropped one after another; the worker then exits
      if (process.env.LEAN_MEM_PROBE && global.gc && saved === Number(process.env.LEAN_MEM_PROBE)) setImmediate(() => { // in a job of its own: no frame of a unit on the stack
        const used = () => { global.gc(); global.gc(); return process.memoryUsage().heapUsed; };
        const steps = [['start', () => {}], ['parse registry', dropParses], ['base readings and keys', () => { loadedKeys.clear(); baseReadings.clear(); }],
          ['head readings', () => { for (const e of files) delete e.keyReading; }], ['typed', () => typed.clear()], ['rows', () => { rows.length = 0; }],
          ['file entries', () => { for (const e of files) { for (const k of Object.keys(e)) if (k !== 'file') delete e[k]; } }], ['selected and tasks', () => { selected.length = 0; changed.length = 0; callers.length = 0; order.length = 0; }],
          ['ledger', () => { delete rows.ledger; }]];
        const out = []; let last = null;
        for (const [name, drop] of steps) { drop(); const h = used(); out.push({ name, heap: h, freed: last === null ? 0 : last - h }); last = h; }
        fs.appendFileSync(process.env.LEAN_MEM_TRACE, JSON.stringify({ probe: out }) + '\n');
        if (process.env.LEAN_MEM_SNAPSHOT) v8.writeHeapSnapshot(process.env.LEAN_MEM_SNAPSHOT);
        process.exit(0);
      });
    };
    // (lane m-speed, design/readings-released.md) the pull request's readings keep their facts, not their programs: n8n#42112's
    // ledger worker held 10.2 GB before its first unit, 5.8 GB of it the head readings and 4.0 GB the base readings and keys
    // (16 programs, 53,943 source files; LEAN_MEM_PROBE), kept only so that each unit could compute its key and its lint
    // advice later. Both are computed here, from the programs already read, for every unit of a file a shared reading
    // holds; then the readings are let go. A unit whose key or advice is not here (a file read alone) reads as before.
    // LEAN_BREAK=readings-released: the readings are kept through the units, as before
    if (!broken('readings-released')) phase('readings-released', null, () => {
      if (broken('head-released-first')) releaseHead();
      for (const task of order) {
        const { entry, u } = task; const bR = entry.baseFile ? baseReadings.get(path.resolve(entry.baseFile)) : undefined;
        try { if (entry.baseFile && bR && !bR.error) keyMemo.set(`${entry.baseFile}\0${u.name}`, keySide(entry.baseFile, u.name, loadedKeys, project, opts.filesRoot ?? repo, bR)); } catch { /* read later, as before */ }
      }
      baseReadings.clear(); loadedKeys.clear();
    });
    const jobs = broken('da-speed-unit-pool') ? 1 : unitJobs(opts.unitJobs);
    const slot = jobs > 1 ? unitSlotOf() : null;
    const runTask = async (task) => {
      const { entry, u, caller, index } = task;
      const attempt = taskId(entry.file, u.name, !!caller);
      startTask(opts._runDir, attempt);
      const rel = entry.file, headFile = entry.headFile, baseFile = entry.baseFile;
      let key = null, cacheFile = null;
      const save = (row) => {
        const rowCpu = row.cpuSeconds ?? null;
        let hunkCost = rowCpu?.laneBHunkCost ?? null; // (design/hunk-search.md) hunkSearch's seconds: under the row's timing, set aside as every second is
        if (row.hunkSearch?.cost) { const { cost, ...rest } = row.hunkSearch; hunkCost = cost; row = { ...row, hunkSearch: rest }; } // (design/unit-bound.md) the check's processor seconds, read before a spread drops them (not enumerable)
        // the injected cut of tests/draws-pass.mjs (LEAN_LEDGER_TEST_FAULT=cut-at:<unit>:<k>): the named unit's first k turns
        // end as lane B's bound ends a unit (a count, never a time), so the second pass can be shown on any machine
        { const m = /^cut-at:(.+):(\d+)$/.exec(process.env.LEAN_LEDGER_TEST_FAULT ?? ''); if (m && m[1] === u.name && !caller) { injectedCuts.set(u.name, (injectedCuts.get(u.name) ?? 0) + 1); if (injectedCuts.get(u.name) <= Number(m[2])) Object.assign(row, { verdict: 'ASK', laneB: 'ASK', coverage: 'failed:spin-bound', reason: `spin-bound: lane B passed its CPU-time bound of ${Math.round(unitSecondsValue() * 10) / 10} s per unit (the injected cut of tests/draws-pass.mjs); the worker was killed at lane B (input 0)` }); } }
        // the injected climb of tests/draws-pass.mjs (LEAN_LEDGER_TEST_FAULT=climb-at:<unit>:<k>): the named unit's first k turns
        // end as a unit whose search stopped on its time bound while it was still reaching targets (a count, never a time)
        { const m = /^climb-at:(.+):(\d+)$/.exec(process.env.LEAN_LEDGER_TEST_FAULT ?? ''); if (m && m[1] === u.name && !caller) { injectedCuts.set(u.name, (injectedCuts.get(u.name) ?? 0) + 1); if (injectedCuts.get(u.name) <= Number(m[2])) Object.assign(row, { verdict: 'PASS-bounded', laneB: 'PASS-bounded', laneA: null, reason: 'the injected climb of tests/draws-pass.mjs: the search stopped on its time bound with a changed statement unreached', certificate: { ...(row.certificate ?? {}), lanes: { ...(row.certificate?.lanes ?? {}), B: { verdict: 'PASS-bounded', reason: 'the injected climb of tests/draws-pass.mjs', bound: { search: { stop: 'time bound', kept: 1, tried: 1, statements: { targets: 1, reached: 0, notReached: [{ side: 'candidate', line: u.start }], completed: [] } } } } } } }); /* as the worker sees a real row: no `reach` key, no ASK yet */ } }
        // (design/clock-cuts.md) the inputs a clock cut in lane B's draws, the row's own key (never its words)
        { const cc = row.certificate?.lanes?.B?.bound?.clockCuts; if (cc && !broken('clock-cuts')) row = { ...row, clockCuts: cc }; }
        { const fp = row.certificate?.lanes?.B?.bound?.firstPass; if (fp && !broken('unit-share')) { row = { ...row, unitShare: { pass: 1, ...fp } }; if (!fp.witness && !SHARE_DECIDED.has(row.verdict)) { const words = `compared on ${fp.completed ?? '?'} of ${fp.drawn ?? '?'} inputs in the first pass${fp.completed !== null && fp.floor !== null && fp.completed < fp.floor ? `, under the floor of ${fp.floor}` : ''}; the search was not run: time`; if (!FIRST_ONLY.test(String(row.reason ?? ''))) row.reason = row.reason ? `${words}; ${row.reason}` : words; } } else if (sharePhase && shareFor !== undefined && !broken('unit-share')) row = { ...row, unitShare: { pass: 2, for: shareFor } }; } // (m-hard-ask, design/unit-share.md)
        { const hs = row.certificate?.lanes?.B?.bound?.hunkSearch; if (hs && !row.hunkSearch && !broken('hunk-search-key')) row = { ...row, hunkSearch: hs }; } // (design/hunk-search.md) the hunks left with no witness and what lean did for them: the row's own key, read by no verdict
        { const sd = row.certificate?.lanes?.B?.bound?.statedDifference; if (sd) row = { ...row, statedDifference: sd }; } // (lane m-merge-lean) a module unit's stated load difference (exec/run.mjs loadDifference), the row's own key
        { const hw = row.certificate?.lanes?.B?.bound?.heldWitness; if (hw && !broken('held-witness-first')) row = { ...row, heldWitness: hw }; } // (design/held-witness-first.md) the witness held without its control: the row's own key
        if (phaseSecondsOn()) { const ctm = rowCpu ?? {}, bb = { phaseSeconds: ctm.laneBPhaseSeconds, workerCpuSeconds: ctm.laneBWorkerCpuSeconds, workerOwnCpuSeconds: ctm.laneBWorkerOwnCpuSeconds, unitSeconds: ctm.laneBUnitSeconds }, lanes = rowCpu ? Object.fromEntries(Object.entries(rowCpu).filter(([k, v]) => !k.startsWith('laneB') && typeof v === 'number')) : null, lap = unitLaps.getStore() ?? null, ct = row.certificate?.timing ?? {}, cold = row.certificate?.lanes?.B?.bound?.coldLoad ?? null; if (bb.phaseSeconds || lanes || lap || (hunkCost && row.hunkSearch)) row = { ...row, timing: { ...(bb.unitSeconds !== undefined ? { boundSeconds: bb.unitSeconds } : {}), ...(ct.readingsB ? { readingTypes: ct.readingsB } : {}), ...(cold ? { coldLoad: cold } : {}), ...(row.timing && typeof row.timing === 'object' ? row.timing : {}), ...(bb.phaseSeconds ? { laneB: bb.phaseSeconds } : {}), ...(bb.workerCpuSeconds !== undefined ? { laneBWorker: bb.workerCpuSeconds } : {}), ...(bb.workerOwnCpuSeconds !== undefined ? { laneBWorkerOwn: bb.workerOwnCpuSeconds } : {}), ...(lanes ? { lanes } : {}), ...(hunkCost && row.hunkSearch ? { hunkSearch: hunkCost } : {}), ...(lap ? { order: lap.order, startedSeconds: lap.startedSeconds, wallSeconds: Math.round((performance.now() - lap.t0) / 10) / 100 } : {}), ...(row.coverage === 'reused' ? { reused: true } : {}) } }; } // (design/unit-bound.md) the unit's CPU per phase; the lap last, this run's even on a row reused from the cache (marked reused): the row's own key, never its words
        { const hr = row.certificate?.lanes?.B?.bound?.hostRealm; if (hr && !broken('host-realm-guard')) row = { ...row, hostRealm: hr }; } // (m-hard-ask, design/realm-guard.md) what the unit changed of lean's own realm
        { const mk = settingsMark(!!row.certificate?.lanes?.B?.bound?.hostRealmOpen); if (mk) row = { ...row, settingsMark: mk }; } // (m-hard-ask, design/run-settings.md) a row made where a test-only name is present or the host realm is open
        { const sa = row.certificate?.lanes?.B?.bound?.sameArgument; if (sa && !broken('one-argument')) row = { ...row, sameArgument: sa }; } // (design/one-argument.md) the inputs lane B drew, compared and dropped: the row's own key (never its words)
        { const hn = row.certificate?.lanes?.B?.bound?.hostNotes; if (hn?.length && !broken('host-truth')) row = { ...row, hostNotes: hn }; } // (lane m-hard-survivors-host-truth) a held host value found changed at a guard's start
        const its = row.certificate?.lanes?.B?.bound?.iterators; if (its && !row.iterators) row.iterators = its; // (lane m-hard-ask-driven-iterator) the steps lean read of an iterator not done at its bound, kept on every row whose lane B met one
        // (design/drawn-apart.md) the two sides' outcomes compared while the signature map left a parameter unpaired on EACH
        // side (the parent's drawn on its own, the candidate's taken by no parent one): one role may stand under a new name
        // and type, each side on its own value: no input both sides ran on. A removal alone (every shared argument paired)
        // stands. LEAN_BREAK=drawn-apart: as before
        if (!caller && (row.verdict === 'WITNESS' || row.verdict === 'PASS-bounded') && !broken('drawn-apart')) {
          const sig = row.certificate?.lanes?.B?.bound?.signature;
          const apart = sig?.total ? (sig.parameters ?? []).filter((x) => x.drawn).map((x) => x.parent) : [];
          const only = (sig?.candidateOnly ?? []).map((x) => String(x).split(/[:=]/)[0].replace(/^\.\.\./, '').trim()).filter(Boolean); // the candidate's parameters no parent one takes
          // (the lead, design/drawn-apart.md "The hunks one by one") a hunk pair's two sides are the head and the head without one hunk: one parameter list, one input. Its witness stands; the row's other witnesses compared two inputs and go
          const own = apart.length && only.length && !broken('apart-hunks') ? (row.witnesses ?? []).filter((w) => w?.where?.hunk?.pair === 'hunk') : [];
          if (own.length) row = { ...row, verdict: 'WITNESS', witness: own[0], witnesses: own, reason: `the parent's ${apart.join(', ')} and the candidate's ${only.join(', ')} were drawn apart: no input both sides ran on; ${own.length} hunk(s) differ on one input, the head without the hunk against the head`, drawnApart: { parent: apart, candidate: only, was: row.verdict, hunkPairs: own.length } };
          else if (apart.length && only.length) row = { ...row, verdict: 'ASK', reason: `the parent's ${apart.join(', ')} and the candidate's ${only.join(', ')} were drawn apart: no input both sides ran on`, drawnApart: { parent: apart, candidate: only, was: row.verdict } };
        }
        if (row.certificate) row.certificate = { ...row.certificate, verdict: row.verdict };
        // the typed reading of the unit's file rides on every row of it: an importer whose emit the change altered is named even where the lanes decide
        if (row.certificate && !caller && typed.get(rel) && !row.certificate.typed) row.certificate.typed = typed.get(rel);
        if (row.certificate?.values) { const read = valuesRead(row.certificate.values); row.certificate.values = { ...row.certificate.values, file: read.file, from: read.from }; } // the project's file by its name in the checkout, never the temporary copy of a head ref
        if (!caller) row.editIds = rows[index].editIds;
        // (lane r3-late, design/late-after-run.md) an error that escaped after the unit's run is on its row: it fired after the
        // run's last observation, so it changed nothing the run observed and the verdict stands; the row says so in its words
        // (lane r3-ledger-late) an error that escaped in this worker outside every unit run since the previous row was saved:
        // on this row, its verdict kept; lean cannot tell which unit's work it came from nor whether it changed what a run
        // observed, and the row says so (LEAN_WORKER_CRASH_TEST=ledger-rejection makes one, after the first row)
        { const task = hostTasks.on ? takeTaskErrors() : []; if (task.length) row.taskLate = { errors: task.slice(0, 3), effect: 'it fired in the worker outside every unit run, before this row was saved: lean cannot tell which unit\'s work it came from, nor whether it changed what a run observed' }; }
        if (process.env.LEAN_WORKER_CRASH_TEST === 'ledger-rejection' && hostTasks.on && !hostTasks.injected) { hostTasks.injected = true; Promise.reject(new TypeError("Cannot set properties of undefined (setting 'value')")); }
        { const late = row.certificate?.lanes?.B?.bound?.lateAfterRun; if (Array.isArray(late) && late.length && !broken('late-after-run')) row.late = { after: 'run', errors: late.slice(0, 3), effect: 'it fired after the run\'s last observation: it changed nothing the run observed' }; }
        if (!caller && entry.movedFrom) row.movedFrom = entry.movedFrom; // (rule M) its parent is the unit it moved from
        const named = (text) => checkoutNamed(text, rel);
        row.reason = named(row.reason);
        if (Array.isArray(row.records)) row.records = row.records.map((r) => (r && typeof r.reason === 'string' ? { ...r, reason: named(r.reason) } : r));
        // (m-hard-ask, real on demand) a first row that qualifies for a second attempt is held, as a hunk pass holds its
        // rows, and committed once its second attempt ends; a second attempt's row is kept aside for the choice
        if (realPhase) realSeconds.set(index, row);
        else if (drawsPhase || sharePhase) { /* the second pass: committed by its caller, once */ }
        else if (shareOn() && firstOnlyRow(row)) { if (caller) callerHeld.set(task, attempt); else drawsHeld.set(index, attempt); holdArtifact(opts._runDir, attempt, row); } // (m-hard-ask, design/unit-share.md) held until the second pass
        else if (!caller && !broken('draws-pass') && timeBudget !== null && (CUT_AT.test(String(row.reason ?? '')) || climbingRow(row))) { drawsHeld.set(index, attempt); holdArtifact(opts._runDir, attempt, row); }
        else if (!caller && !broken('new-unit-installed') && realQualifies(row, path.dirname(path.join(opts.filesRoot ?? repo, rel)))) { const dir = path.dirname(path.join(opts.filesRoot ?? repo, rel)); realHeld.set(index, { attempt, dir }); holdArtifact(opts._runDir, attempt, { ...row, realAttempt: { reasons: realQualifies(row, dir), stop: 'the worker ended before the second attempt did' } }); }
        else commitArtifact(opts._runDir, attempt, row);
        memTrace();
        if (caller) callerRows.set(task, row); else { rows[index] = row; commitNested(false); }
        if (key && row.coverage === 'checked' && row.certificate && !realPhase) writeCache(cacheFile, { key, context, row }); // (m-hard-ask) a second attempt's row is never cached under the first's key
      };
      // (lane hs-hunk-witness) a WITNESS row of lane B (the lint's refused units and the checked ones alike) whose run left
      // a hunk with no witness waits for the hunk pass (hunkPass, below); any other row is saved now
      const saveOrHold = (row) => {
        const apartRow = row.verdict === 'WITNESS' && !caller && !broken('drawn-apart') && !broken('apart-hunks') && apartSig(row.certificate?.lanes?.B?.bound?.signature); // (the lead, design/drawn-apart.md "The hunks one by one") every hunk of such a row is asked on its own
        if (row.verdict === 'WITNESS' && !caller && baseFile && headFile && !entry.component && !broken('hs-hunk-witness')) {
          let open = []; try { open = (apartRow ? apartHunks : openHunks)(row, fs.readFileSync(baseFile, 'utf8'), fs.readFileSync(headFile, 'utf8')); } catch { /* no texts: no pair */ }
          if (open.length) { heldRows.push({ row, save, open, entry, u, baseFile, headFile, apart: apartRow }); return; }
        }
        save(row);
      };
      if (rows.stop.reason === 'none') {
        if (unitBudget !== null && rows.stop.reached >= unitBudget) rows.stop.reason = 'unit-budget';
        // (the lead, design/fair-unit-time.md) every unit gets a turn: the bound of the unit about to start is the even
        // share of what is left of the run budget among the units not begun (never over the run's own bound, never
        // under FAIR_FLOOR), so a run with more units than its budget holds at the full bound ends with a verdict on
        // each, and a unit that ends early leaves its time to the ones after it. LEAN_BREAK=fair-unit-time: the full
        // bound for each unit until the budget ends, as before
        else if (timeBudget !== null && opts.unitSeconds == null && !broken('fair-unit-time') && !clock.over(timeBudget)) {
          const sp = clock.spent(), cpu = clock.kind === 'cpu' && sp.cpuSeconds !== null;
          const fair = fairUnitSeconds({ left: timeBudget - (cpu ? sp.cpuSeconds : sp.wallSeconds), unitsLeft: rows.stop.total - rows.stop.reached, bound: fairBound, cpu, jobs: unitJobs(opts.unitJobs) });
          // (m-hard-ask, design/unit-share.md) the first pass: an even share under the floor is the unit's first-pass share
          if (shareOn() && drawsShare === null && !sharePhase) { const raw = Math.max(0, timeBudget - (cpu ? sp.cpuSeconds : sp.wallSeconds)) / (Math.max(1, rows.stop.total - rows.stop.reached) * (cpu ? CPU_PER_WALL : 1 / Math.max(1, unitJobs(opts.unitJobs)))); firstPassNow = raw < Math.min(FAIR_FLOOR, fairBound) ? raw : null; } else firstPassNow = null;
          setFirstPassSeconds(firstPassNow); if (firstPassNow !== null) shareFirst.minShareSeconds = Math.round(Math.min(shareFirst.minShareSeconds ?? Infinity, firstPassNow) * 10) / 10;
          setUnitSeconds(drawsShare ?? fair); if (drawsShare === null && !caller) boundAt.set(index, fair); if (drawsShare === null && fair < fairBound) rows.stop.fairUnitSeconds = Math.min(rows.stop.fairUnitSeconds ?? fairBound, Math.round(fair));
          if (cpu && !broken('verdict-first')) unitShareNow = Math.max(0, timeBudget - sp.cpuSeconds) / Math.max(1, rows.stop.total - rows.stop.reached); // (verdict-first) CPU seconds
        }
        else if (timeBudget !== null && clock.over(timeBudget)) rows.stop.reason = clock.stopReason('time-budget', timeBudget);
      }
      if (rows.stop.reason !== 'none') {
        save({ file: rel, unit: u.name, lines: [u.start, u.end], coverage: 'skipped:budget', verdict: null, reason: `stop at unit ${rows.stop.reached + 1} of ${rows.stop.total}`, advice: [], ...(caller ? { caller: true } : {}) });
        return;
      }
      rows.stop.reached++; noteTurn(firstPassNow); noteStop(); // noteTurn: the counted test clock's turn (LEAN_TEST_CLOCK), nothing otherwise
      if (process.env.LEAN_LEDGER_TEST_FAULT === `hang-at:${u.name}:${/:(\d+)$/.exec(process.env.LEAN_LEDGER_TEST_FAULT)?.[1]}`) await new Promise(() => setInterval(() => {}, 1000)); // the injected stop (prReport)
      const basicCertificate = (lanes = {}) => ({ tool: 'lean-ts v3', identity: rows.identity, unit: u.name,
        parent: { file: baseFile, sha256: baseFile ? fileHash(baseFile).slice(0, 16) : null },
        candidate: { file: entry.deleted ? null : headFile, sha256: entry.deleted ? null : fileHash(headFile).slice(0, 16) }, lanes });
      // the typed reading decides first: a file whose reachable emit is byte-equal runs the same JavaScript, so each of its
      // changed units (the module unit, the types unit, a function whatever the lint said of it) is PASS-typed; the types
      // unit has no other reading, so without that it is ASK naming the files whose emit differs
      const t = caller ? null : typed.get(rel), headless = !caller && !t?.equal && !t?.units?.[u.name] && ownIsHead.has(`${rel}\n${u.name}`), erased = !!(t?.equal || t?.units?.[u.name]?.equal || headless);
      // the deferred unit has no reading but the typed one either: undecided, it stays its edits' class (`unassigned:<class>`)
      if (!caller && (erased || u.name === TYPES_UNIT || u.name === DEFERRED_UNIT)) {
        const deferred = !erased && u.name === DEFERRED_UNIT ? deferredClass(rows.ledger, rel) : null;
        save({ file: rel, unit: u.name, lines: [u.start, u.end], verdict: erased ? 'PASS-typed' : 'ASK', coverage: deferred ? `unassigned:${deferred.main}` : 'checked', laneB: null, laneA: null, witness: null,
          certificate: { ...basicCertificate(), typed: t ?? { equal: false, reason: entry.deleted ? 'deleted file' : !baseFile ? 'added file: no parent emit' : 'no typed reading' } },
          reason: (headless ? `this unit's own change is erased: every edit of it is text the compiler drops on the parent side (a comment, a JSDoc block), so the head holds none of it and the head's emit carries none of it; the file's emit differs elsewhere (${(t?.differs ?? [rel]).slice(0, 3).join(', ')})` : t ? typedReason(t, u.name) : entry.deleted ? 'deleted file: no head emit' : !baseFile ? 'new file: no parent emit to compare with' : 'the typed reading made no decision') + (deferred ? `; code outside every listed unit that runs only through a later call (${deferred.text}): no unit lean runs holds it` : ''), advice: [] });
        return;
      }
      if (!u.findings?.length) {
        try { phase('unit-key', null, () => {
          const parent = (baseFile && keyMemo.get(`${baseFile}\0${u.name}`)) || keySide(baseFile, u.name, loadedKeys, project, opts.filesRoot ?? repo, baseFile ? baseReadings.get(path.resolve(baseFile)) : undefined);
          const candidate = (!entry.deleted && headFile && keyMemo.get(`${headFile}\0${u.name}`)) || keySide(entry.deleted ? null : headFile, u.name, loadedKeys, project, opts.filesRoot ?? repo, entry.keyReading);
          key = unitKey({ parentText: parent.text, candidateText: candidate.text,
            calleeSummaries: { parent: parent.callees, candidate: candidate.callees },
            fileContext: { parent: parent.fileContext, candidate: candidate.fileContext },
            imports: { parent: parent.imports, candidate: candidate.imports }, tsconfig: { parent: parent.tsconfig, candidate: candidate.tsconfig },
            flags: { ...((vs) => (vs ? { settings: vs } : {}))(verdictSettings()), unitSeconds: unitSecondsValue(), timeBudget: timeBudget ?? null, n, seed, dafnySeconds, project, deep, scope: scope.has(u.name) || scope.has(`${rel}:${u.name}`), adapters, values: valuesHash(headFile ?? baseFile),
              file: rel, unit: u.name, caller: !!caller, ...(prTests.length ? { prTests: testsKey } : {}) } });
          cacheFile = path.join(cacheDir, key + '.json');
        }); } catch (e) { console.error('Cache key unavailable: ' + (e.code ?? e.name)); }
      }
      const cached = key && opts.reuse !== false && !opts.fresh && !realPhase ? readCache(cacheFile, key, context) : null;
      if (cached) {
        if (caller) callersChecked++;
        save({ ...cached, lines: [u.start, u.end], coverage: 'reused', verdict: cached.certificate.verdict, note: `reused from ${key.slice(0, 12)}` });
        return;
      }
      if (caller) {
        callersChecked++;
        let b = null;
        try { b = await runPair({ parent: baseFile, candidate: headFile, unit: u.name, n, seed, deep, project, values: valuesFile, ...newUnitOpts(entry) }); } catch { /* No witness row. */ } // (lane w9cz) the PR's tests: their calls are the unit's first inputs
        const w = b?.verdict === 'WITNESS' ? b.witnesses?.[0] : null;
        if (!w || w.where?.cause !== 'callee') { commitArtifact(opts._runDir, attempt, { file: rel, unit: u.name, lines: [u.start, u.end], caller: true, verdict: b?.verdict ?? 'ASK', coverage: b ? 'checked' : 'failed:harness', reason: b?.reason ?? 'no caller witness', omitFromReport: true, laneB: b?.verdict }); return; }
        save({ file: rel, unit: u.name, lines: [u.start, u.end], verdict: 'WITNESS', coverage: 'checked', laneB: 'WITNESS', laneA: null, caller: true, certificate: basicCertificate({ B: certificateLaneB(b) }), witness: { ...(w.record ? { record: w.record } : {}), input: w.input, args: w.args, ...(w.worldChoices ? {worldChoices:w.worldChoices} : {}), ...(w.recipeData ? { recipeData: w.recipeData } : {}), ...(w.programData ? { programData: w.programData } : {}), where: w.where, through: w.through, ...(Array.isArray(w.patch) ? { patch: w.patch, patchSummary: w.patchSummary } : {}) }, witnesses: siteWitnesses(b.witnesses), reason: null, advice: [] });
        return;
      }
      // an added file's module unit is its evaluation alone: lane B runs it candidate-only (NEW, no equality claim), as a
      // function the parent does not hold is run (exec/run.mjs runModuleUnit)
      if (entry.deleted) {
        save({ file: rel, unit: u.name, verdict: 'ASK', coverage: u.findings?.length ? `refused:${u.findings[0].rule}` : 'checked', certificate: basicCertificate(), reason: 'deleted unit: no candidate to compare with', lines: [u.start, u.end] });
        return;
      }
      // a unit of an added file has no parent: its parent is its declaration (its signature, its JSDoc, the PR's tests
      // that name it), read by lane B candidate-only (exec/new-unit.mjs: NEW with its records); the lint's findings, an
      // equality question, do not refuse it
      if (!baseFile && u.name !== MODULE_UNIT) {
        let res;
        try { res = await check({ parent: null, candidate: headFile, unit: u.name, n, seed, deep, project, dafnySeconds, identity: rows.identity, values: valuesFile, ...newUnitOpts(entry) }); }
        catch (e) { res = { verdict: 'ASK', certificate: basicCertificate({ B: { verdict: 'ASK:harness', reason: `harness: ${String(e.message).slice(0, 300)}` } }) }; }
        const lanes = res.certificate?.lanes ?? {};
        save({ file: rel, unit: u.name, lines: [u.start, u.end], verdict: res.verdict, coverage: coverageOf(res), certificate: res.certificate, laneB: lanes.B?.verdict ?? null, laneA: null, witness: null, reason: lanes.B?.reason ?? 'new file: no parent to compare with', advice: [], ...(res.certificate?.newUnit ? { records: res.certificate.newUnit.records } : {}) });
        return;
      }
      // (lane hs-budget-units, design/hs-budget-units.md) a unit the lint refused: lane B first, then the correspondence
      // proof only where it can decide the row (lane B neither WITNESS, NEW nor REFUSE, no library or handler defect).
      // Before, the proof was read first for every such unit and dropped whenever lane B answered.
      // LEAN_BREAK=hs-budget-correspondence-after: the proof first, as before
      const corresponding = () => phase('correspondence', null, () => certifyCorrespondence({ parent: baseFile, candidate: headFile, unit: u.name, project, adapters })); // LEAN_PHASE_CLOCK: `lean phase correspondence <ms>`
      const early = !broken('hs-budget-correspondence-after') ? null : u.findings?.length ? corresponding() : null;
      if (u.findings?.length) {
        let b;
        const bSink = {}; // (design/hunk-search.md) the run's seconds, off its record
        try { b = await runPair({ parent: baseFile, candidate: headFile, unit: u.name, n, seed, deep, project, timing: bSink, ...newUnitOpts(entry) }); } // (lane w9cz) a unit the lint refused still runs the calls the PR's tests make
        catch (e) { b = { verdict: 'ASK', reason: `harness: ${String(e.message).slice(0, 300)}` }; }
        const open = !['WITNESS', 'NEW', 'REFUSE'].includes(b.verdict) && !b.bound?.library?.defects?.length && !b.bound?.frontEnd?.handlers?.defects?.length;
        const correspondence = broken('hs-budget-correspondence-after') ? early : open ? corresponding() : null;
        const proof = correspondence?.status === 'decided-equal' && open;
        saveOrHold({ file: rel, unit: u.name, lines: [u.start, u.end], ...(b.bound?.hunkSearch && !broken('hunk-search-key') ? { hunkSearch: { ...b.bound.hunkSearch, ...(bSink.laneBHunkCost ? { cost: bSink.laneBHunkCost } : {}) } } : {}), coverage: proof ? 'checked' : `refused:${u.findings[0].rule}`, verdict: scope.has(u.name) || scope.has(`${rel}:${u.name}`) ? 'IN-SCOPE' : proof ? 'PASS-proved' : b.verdict, ...(proof ? { certificate: { ...correspondence.certificate, identity: rows.identity, lanes: { ...correspondence.certificate.lanes, B: certificateLaneB(b) } } } : {}), ...(proof ? {} : { certificate: { ...basicCertificate({ B: { verdict: b.verdict, reason: b.reason ?? null, bound: b.bound ?? null, ...(b.record ? { record: b.record } : {}) } }), ...runEqualOf(b, baseFile, headFile, u.name) } }), laneB: b.verdict, laneA: proof ? 'PASS-proved' : null, witness: b.witnesses?.[0] ?? null, ...(b.verdict === 'WITNESS' ? { witnesses: siteWitnesses(b.witnesses) } : {}), reason: proof ? null : b.reason ? (b.verdict === 'PASS-bounded' ? `${b.reason}; ${u.findings[0].msg}` : b.reason) : u.findings[0].msg, advice: proof ? [] : u.findings.slice(0, 8).map((x) => ({ line: x.line, rule: x.rule, msg: x.msg, do: x.advice })), ...(b.candidateOnly && b.records && !broken('findings-records') ? { records: b.records } : {}) }); // a unit the parent does not hold keeps its records under a lint finding too (lane w9k): the finding is an equality question, the records are not
        return;
      }
      if (scope.has(u.name) || scope.has(`${rel}:${u.name}`)) {
        // declared in scope: this function was meant to change; its difference is information, not a refusal
        let result = null; try { result = await check({ parent: baseFile, candidate: headFile, unit: u.name, n, seed, deep, project, dafnySeconds: 1, identity: rows.identity, values: valuesFile, witnesses: true, ...newUnitOpts(entry) }); } catch { /* keep */ } // (lane r3-prrecorded) the recorded calls and the PR's tests, as every other run of a unit
        const b = result?.certificate?.lanes?.B ?? null;
        save({ file: rel, unit: u.name, lines: [u.start, u.end], verdict: 'IN-SCOPE', coverage: 'checked', certificate: result?.certificate ?? basicCertificate(), laneB: b?.verdict ?? null, laneA: null, witness: b?.witnesses?.[0] ?? null, ...(b?.verdict === 'WITNESS' ? { witnesses: siteWitnesses(result.witnesses ?? b.witnesses) } : {}), reason: b?.verdict === 'WITNESS' ? 'changed as asked: the two versions differ' : b?.verdict === 'PASS-bounded' ? 'declared in scope but no difference found within the bound' : (b?.reason ?? null), advice: [] });
        return;
      }
      let res;
      try { res = await check({ parent: baseFile, candidate: headFile, unit: u.name, n, seed, deep, project, dafnySeconds, adapters, identity: rows.identity, values: valuesFile, witnesses: true, ...newUnitOpts(entry) }); }
      catch (e) { res = { verdict: 'ASK', certificate: basicCertificate({ B: { verdict: 'ASK:harness', reason: `harness: ${String(e.message).slice(0, 300)}` } }) }; }
      const lanes = res.certificate?.lanes ?? {};
      // (lane m-envload, the lead's word of 24 Nov) a row whose unit ran after lean drew an environment value carries an `env-drawn` entry in `records`, the key the checker in use keeps (its compact row drops the certificate): the value, where it came from, the values loaded under
      const row = { file: rel, unit: u.name, lines: [u.start, u.end], verdict: res.verdict, coverage: coverageOf(res), certificate: res.certificate, laneB: lanes.B?.verdict ?? null, laneA: lanes.A?.verdict ?? null, witness: res.witness ? { ...(res.witness.record ? { record: res.witness.record } : {}), input: res.witness.input, args: res.witness.args, ...(res.witness.worldChoices ? {worldChoices:res.witness.worldChoices} : {}), ...(res.witness.recipeData ? { recipeData: res.witness.recipeData } : {}), ...(res.witness.programData ? { programData: res.witness.programData } : {}), ...(res.witness.parentArgs ? { parentArgs: res.witness.parentArgs } : {}), where: res.witness.where, ...(res.witness.through ? { through: res.witness.through } : {}), ...(Array.isArray(res.witness.patch) ? { patch: res.witness.patch, patchSummary: res.witness.patchSummary } : {}) } : null, ...(lanes.B?.verdict === 'WITNESS' ? { witnesses: siteWitnesses(res.witnesses ?? lanes.B.witnesses) } : {}), reason: res.verdict === 'PASS-bounded' && lanes.B?.reason ? [lanes.B.reason, lanes.A?.detail].filter(Boolean).join('; ') : askReason(lanes) ?? checkReason(res), advice: [], ...(lanes.B?.bound?.unreached ? { unreached: lanes.B.bound.unreached } : {}), ...(lanes.A?.adapter ? { adapter: lanes.A.adapter.theorem } : {}), ...(lanes.A?.restsOn?.length ? { restsOn: lanes.A.restsOn.map((x) => `${x.callee} ${x.verdict}`) } : {}), ...(res.certificate?.newUnit ? { records: res.certificate.newUnit.records } : {}), ...(!res.certificate?.newUnit && lanes.B?.record?.envDrawn && !broken('env-draw-record-key') ? { records: [{ kind: 'env-drawn', ...lanes.B.record.envDrawn, claim: drawnWords({ draws: new Map(Object.entries(lanes.B.record.envDrawn.draws)), sources: new Map(Object.entries(lanes.B.record.envDrawn.sources ?? {})) }) }] } : {}), ...(lanes.A?.opaque?.steps?.length ? { opaque: lanes.A.opaque.steps.length } : {}) }; // opaque: the unit's opaque steps (design/w1a-opaque-mutation.md)
      if (res.cpuSeconds) Object.defineProperty(row, 'cpuSeconds', { value: res.cpuSeconds, enumerable: false });
      { const hs = res.certificate?.lanes?.B?.bound?.hunkSearch; if (hs && !broken('hunk-search-key')) row.hunkSearch = { ...hs, ...(res.cpuSeconds?.laneBHunkCost ? { cost: res.cpuSeconds.laneBHunkCost } : {}) }; } // (design/hunk-search.md) where the row is made: a held row keeps it // (design/unit-bound.md) the check's processor seconds, beside its certificate: read by save for the row's timing
      if (res.verdict !== 'PASS-proved' && res.verdict !== 'WITNESS') {
        try { const f = adviceMemo.get(`${headFile}\0${u.start}\0${u.end}`) ?? lintFile(headFile, [[u.start, u.end]], entry.keyReading?.checker ? { loaded: entry.keyReading } : { project }); row.advice = f.slice(0, 8).map((x) => ({ line: x.line, rule: x.rule, msg: x.msg, do: x.advice })); } catch { /* none */ }
      }
      saveOrHold(row);
    };
    // (lane hs-hunk-witness, design/hs-hunk-witness.md) the hunk pass: after every unit of the run, for each witnessed unit
    // whose run left hunks with no witness (exec/hunk-pairs.mjs openHunks), lane B on the head with one such hunk put back
    // against the head, at most HUNK_PAIRS a unit, each within HUNK_PAIR_SHARE of the unit's seconds. It spends only what the
    // run's budget leaves after the units (under a time budget, no pair starts past it; with none, no pair starts that could
    // end past the worker's deadline, pr.mjs prReport), so no unit loses time to it. A pair's WITNESS is a witness of the row
    // at that hunk (hunkWitness); the row's record names each pair (`hunkPairs`). A row is saved once its pairs end
    const heldRows = [];
    const hunkPass = async () => {
      const pairSeconds = Math.max(5, unitSecondsValue() * HUNK_PAIR_SHARE);
      const deadline = order.length * (unitSecondsValue() + dafnySeconds + 30) + 60, startedMs = opts._budget?.startedMs ?? Math.round(performance.timeOrigin);
      const room = () => (timeBudget !== null ? !clock.over(timeBudget) : (Date.now() - startedMs) / 1000 + 2 * pairSeconds + 60 < deadline);
      for (const held of heldRows) {
        const { row, open, entry, u, baseFile, headFile } = held, pairs = [];
        try {
          const parentText = fs.readFileSync(baseFile, 'utf8'), headText = fs.readFileSync(headFile, 'utf8');
          for (const [k, h] of open.slice(0, HUNK_PAIRS).entries()) {
            if (!room()) { pairs.push({ lines: h.lines, verdict: null, reason: 'the run\'s budget left no room' }); continue; }
            const file = path.join(path.dirname(headFile), `.lean_hunk${k}_${process.pid}_${path.basename(headFile)}`);
            let b = null;
            try {
              fs.writeFileSync(file, revertedHead(parentText, headText, h));
              b = await runPair({ parent: file, candidate: headFile, unit: u.name, n, seed, deep, project, values: valuesFile, unitSeconds: pairSeconds, ...newUnitOpts(entry) });
            } catch (e) { b = { verdict: 'ASK', reason: `harness: ${String(e && e.message).slice(0, 200)}` }; }
            finally { try { fs.rmSync(file, { force: true }); } catch { /* gone */ } }
            const apartPair = !!held.apart && apartSig(b?.bound?.signature); // (the lead, design/drawn-apart.md "The hunks one by one") the hunk that holds the parameter change: its own pair is drawn apart too and says nothing
            const w = b?.verdict === 'WITNESS' && !apartPair ? pickWitness(b.witnesses ?? [], h) : null;
            const needed = b?.verdict === 'WITNESS' && !w && !apartPair; // every difference was the reverted head failing to resolve a name (hunk-pairs.mjs brokenRevert)
            pairs.push({ lines: h.lines, verdict: apartPair ? 'apart' : needed ? 'needed' : b?.verdict ?? 'ASK', ...(w ? { input: w.input } : { reason: apartPair ? 'this hunk holds the parameter change: its own pair was drawn apart' : needed ? 'the head with this hunk put back alone does not resolve a name the other hunks use' : String(b?.reason ?? '').slice(0, 200) }) });
            if (w) {
              (row.witnesses ??= []).push(witnessForm(hunkWitness(w, h)));
              const rec = row.certificate?.lanes?.B?.bound?.hunks?.find((x) => JSON.stringify(x.lines) === JSON.stringify(h.lines));
              if (rec) Object.assign(rec, { verdict: 'witness', by: 'hunk pair' });
            }
          }
        } finally { row.hunkPairs = pairs; held.save(row); }
      }
    };
    const timedTask = async (task) => {
      const lap = process.env.LEAN_PHASE_CLOCK ? { name: `${task.entry.file}::${task.u.name}${task.caller ? ' (caller)' : ''}`, t: performance.now(), cpu: clock?.spent().cpuSeconds ?? null } : null;
      // (lane m-speed, design/files-order.md) LEAN_UNIT_TRACE=1, a measuring aid: one stderr line per unit with its file, its
      // place in the order, and its start and end on the worker's own clock (ms since the worker started) and the group's CPU
      const unitLap = process.env.LEAN_UNIT_TRACE === '1' ? { file: task.entry.file, unit: task.u.name, caller: !!task.caller, at: order.indexOf(task), startMs: Math.round(performance.now()), groupCpuStart: clock?.spent().cpuSeconds ?? null } : null;
      const c0 = clock?.spent().cpuSeconds ?? null;
      if (unitsBegan === null) unitsBegan = performance.now();
      const lapOf = { order: order.indexOf(task), startedSeconds: Math.round((performance.now() - unitsBegan) / 10) / 100, t0: performance.now() };
      const s0 = clock ? clock.spent() : null; // (m-hard-ask, design/unit-share.md) the stop record's entry of this unit
      const noteShare = () => { if (!shareOn() || realPhase || drawsPhase || !s0) return; const sp = clock.spent(), r = task.caller ? callerRows.get(task) : rows[task.index]; if (!r || r.coverage === 'skipped:budget') return; if (!sharePhase) { shareFirst.units++; if (firstOnlyRow(r)) shareFirst.firstOnly++; } if (shareUnits.length < SHARE_UNITS_MAX) shareUnits.push({ file: task.entry.file, unit: task.u.name, ...(task.caller ? { caller: true } : {}), pass: sharePhase ? 2 : 1, phases: firstOnlyRow(r) ? 'draws (first pass)' : 'its own run', cpuSeconds: sp.cpuSeconds !== null && s0.cpuSeconds !== null ? Math.round((sp.cpuSeconds - s0.cpuSeconds) * 10) / 10 : null, wallSeconds: Math.round((sp.wallSeconds - s0.wallSeconds) * 10) / 10, ...(sharePhase ? { for: shareFor } : {}) }); };
      try { await (phaseSecondsOn() ? unitLaps.run(lapOf, () => runTask(task)) : runTask(task)); } finally { noteShare(); groupSample(); /* (design/unit-bound.md) the accounting's group clock */ if (c0 !== null && !realPhase) firstCost.set(task, (clock.spent().cpuSeconds ?? c0) - c0); endLap(lap); if (lap && clock) console.error(`lean unit-cpu ${lap.cpu} ${clock.spent().cpuSeconds} ${lap.name}`); if (unitLap) { const mu = process.memoryUsage(); console.error(`lean unit-lap ${JSON.stringify({ ...unitLap, endMs: Math.round(performance.now()), groupCpuEnd: clock?.spent().cpuSeconds ?? null, heapUsedMb: Math.round(mu.heapUsed / 1048576), rssMb: Math.round(mu.rss / 1048576) })}`); } } // (lane hs-budget-units) a measuring aid: the run's group CPU seconds at the unit's start and end (one unit at a time: its own CPU)
    };
    if (!slot) for (const task of order) await timedTask(task);
    else {
      useUnitSlot(slot);
      let next = 0;
      const runner = async () => { while (next < order.length) { const task = order[next++]; await slot.take(); try { await timedTask(task); } finally { slot.give(); } } };
      try { await phase('units', { jobs }, () => Promise.all(Array.from({ length: Math.min(jobs, order.length) }, runner))); } finally { useUnitSlot(null); }
      if (process.env.LEAN_PHASE_CLOCK) console.error(`lean pool jobs ${jobs} most ${slot.most}`); // the most lane B workers out at once (tests/da-speed.mjs)
    }
    await hunkPass();
    // (lane m-hard-ask, design/new-unit-installed.md, real on demand) after every unit had its first attempt (fakes, as
    // before), a unit left undecided for a reason real code can change, and for no other, gets a second attempt with the
    // real graph (LEAN_REAL_ATTEMPT=1: installed packages, workspace sources, ES packages), cheapest first, from the time
    // the run's budget leaves. The second row replaces the first only when it decides more (a written test the runner
    // model passes where the first had none, or a verdict where the first asked); otherwise the first stands and names
    // the attempt (`realAttempt`). A unit that does not qualify keeps its first row unchanged. LEAN_BREAK=new-unit-installed: no second attempt
    // (lane m-hard-ask, design/real-or-fake.md, cost) the second attempts run in the unit pool, as the first attempts do
    // (jobs at once under the slot's bound; LEAN_BREAK=real-parallel: one at a time, as before), and their CPU is capped
    // per pull request at the first attempts' CPU (REAL_CPU_SHARE of it, 60 s at least; LEAN_BREAK=real-cpu-cap: no cap):
    // a unit not started when the cap is spent keeps its first row and names the cut
    const realPass = async () => {
      const picks = [];
      for (const task of order) { if (task.caller || !realHeld.has(task.index)) continue; const held = realHeld.get(task.index); picks.push({ task, held, q: realQualifies(rows[task.index], held.dir), cost: firstCost.get(task) ?? 0 }); }
      if (!picks.length) return;
      // (lane m-world-restate-built) the checker's built output of each side, waited for and copied into the snapshot before
      // any second attempt starts (exec/built-handover.mjs); null when no folder is given
      // (the lead's decision 1) only a unit whose stop names a workspace member of its workspace waits for built.done (within
      // 1800 s of wall from lean's start); with none, what has already arrived is copied and nothing waits
      const memberNames = (pk) => { const text = realStopOf(rows[pk.task.index]); let ws = []; try { ws = (realWorkspacePaths(pk.held.dir)?.packages ?? []).map(([n]) => n); } catch { ws = []; } return ws.filter((n) => text.includes(`module:${n}`) || text.includes(`'${n}'`) || text.includes(`\`${n}\``)); };
      const named = new Map(picks.map((pk) => [pk, memberNames(pk)]));
      const waits = [...named.values()].some((x) => x.length) && (opts.builtParent || opts.builtCandidate) && !broken('built-handover');
      if (waits && !broken('declared-wait')) noteProgress({ phase: WAIT_PHASE, until: (opts._budget?.startedMs ?? Date.now()) + Number(process.env.LEAN_BUILT_WAIT_SECONDS ?? BUILT_WAIT_SECONDS) * 1000 }); // (lane m-hard-ask-declared-wait) the supervisor's stall clock pauses until then
      const handed = await handOver({ builtParent: opts.builtParent ?? null, builtCandidate: opts.builtCandidate ?? null, filesRoot: opts.filesRoot, startedMs: opts._budget?.startedMs ?? null, wait: [...named.values()].some((x) => x.length) });
      if (waits && !broken('declared-wait')) noteProgress({ phase: 'second attempts' });
      const builtNote = handed ? (handed.arrived ? { arrived: true, waitedS: handed.waitedS, copied: handed.copied, members: handed.members, ...(handed.parentDiffers.length ? { parentDiffers: handed.parentDiffers } : {}), ...(handed.refused.length ? { refused: handed.refused.slice(0, 6) } : {}) } : { arrived: false, waitedS: handed.waitedS, why: handed.why }) : null;
      picks.sort((a, b) => a.cost - b.cost);
      const room = () => (timeBudget !== null ? !clock.over(timeBudget) : true);
      const firstCpu = clock?.spent().cpuSeconds ?? [...firstCost.values()].reduce((a, b) => a + b, 0), // the run's CPU so far, the first attempts: per-task deltas of the group clock overlap when units run in parallel (4 jobs summed to 3.9 times the CPU)
        capS = broken('real-cpu-cap') ? Infinity : process.env.LEAN_REAL_CPU_SECONDS !== undefined ? Number(process.env.LEAN_REAL_CPU_SECONDS) : Math.max(60, Math.round(firstCpu * REAL_CPU_SHARE)); // LEAN_REAL_CPU_SECONDS: the cap given (tests/real-cost.mjs)
      const c0 = clock?.spent().cpuSeconds ?? null, spentS = () => (c0 === null ? 0 : (clock.spent().cpuSeconds ?? c0) - c0);
      let replaced = 0, cut = 0, next = 0, probed = 0; const probeGroups = [];
      const reached = rows.stop.reached;
      // (the lead's quiet by confirmation, design/real-or-fake.md) a second row that holds provisional members (members a
      // copy of a core object read at load, answered by a stand-in of their real kind) is run once more with each such
      // member at a second value of its kind (LEAN_PROVISIONAL_VARIANT=1). If the written test, its outcomes or its
      // requests move, a member is used: the first row stands, naming the members and the first line that moved.
      // Otherwise the test is kept marked for confirmation: it counts only once the repository's runner passes it (the
      // checker's proposed step). LEAN_BREAK=provisional-variation: no variation, as before
      const seconds = new Map(), finals = new Map(), firsts = new Map(picks.map((pk) => [pk, rows[pk.task.index]])); // each first row, before a second attempt's save writes over it
      const attempt = async (pk) => {
        if (!room()) { finals.set(pk, { skipped: 'the run\'s budget left no room' }); cut++; return; }
        if (spentS() >= capS) { finals.set(pk, { skipped: `the second attempts' CPU cap (${capS} s, the first attempts' CPU) was spent` }); cut++; return; }
        if (process.env.LEAN_LEDGER_TEST_FAULT === 'worker-crash-real-phase') process.exit(73); // the injected stop of tests/real-held-rows.mjs: the worker dies in the second phase
        realSeconds.delete(pk.task.index);
        try { await runTask(pk.task); } catch { realSeconds.delete(pk.task.index); }
        return realSeconds.get(pk.task.index) ?? null;
      };
      const provisionalOf = (row) => (row?.records ?? []).find((x) => x && x.kind === 'new:provisional') ?? null;
      const testText = (row) => String(realProposed(row)?.text ?? '');
      const pool = async (list, fn) => {
        let k = 0;
        if (slot && !broken('real-parallel')) { useUnitSlot(slot); const runner = async () => { while (k < list.length) { const pk = list[k++]; await slot.take(); try { await fn(pk); } finally { slot.give(); } } }; try { await Promise.all(Array.from({ length: Math.min(jobs, list.length) }, runner)); } finally { useUnitSlot(null); } }
        else for (const pk of list) await fn(pk);
      };
      const finish = (pk) => {
        const first = firsts.get(pk); let chosen = first;
        const f = finals.get(pk), second = seconds.get(pk) ?? null;
        if (f?.skipped) first.realAttempt = { reasons: pk.q, skipped: f.skipped };
        else if (f?.probed) first.realAttempt = { reasons: pk.q, probedBy: f.probed, stop: f.stop }; // (the probe per load group) the first row kept at no cost
        else if (f?.moved) first.realAttempt = { reasons: pk.q, verdict: second?.verdict ?? null, stop: f.moved };
        else {
          chosen = second && realDecidesMore(first, second, pk.q) ? second : first;
          chosen.realAttempt = chosen === second ? { reasons: pk.q, replaced: true, ...(f?.provisional ? { provisional: f.provisional } : {}) } : { reasons: pk.q, verdict: second?.verdict ?? null, stop: second ? String(realStopOf(second)).slice(0, 300) : 'the second attempt ended with no row' };
          if (chosen === second && f?.provisional) { const t = realProposed(second); if (t) t.confirm = { by: "the repository's runner", provisional: f.provisional, rule: 'kept only if it passes there; where no runner can be started, no test' }; }
          if (chosen === second) replaced++;
        }
        // (m-hard-ask, design/real-or-fake.md, why a package stays a stand-in) the first row that stands names, in its
        // realAttempt, the packages the second attempt still answered with lean's handle and why (the second row's
        // new:real-held). LEAN_BREAK=real-held-why: not named
        if (chosen === first && first.realAttempt && !broken('real-held-why')) { const held = (second?.records ?? []).find((x) => x?.kind === 'new:real-held'); if (held) first.realAttempt = { ...first.realAttempt, held: held.modules, ...(held.more ? { moreHeld: held.more } : {}) }; }
        // (lane m-world-restate-built) lean holds one tree: a unit with a parent side would read a member's built files as
        // the candidate built it where the sides' builds differ, so its first row stands, the reason named
        if (builtNote && chosen !== first && builtNote.parentDiffers && pk.task.entry?.baseFile) { const kept = chosen; chosen = first; chosen.realAttempt = { reasons: pk.q, verdict: kept?.verdict ?? null, stop: `the built output of ${builtNote.parentDiffers.join(', ')} differs between the sides, and lean's one tree would give the parent side the candidate's` }; }
        if (builtNote && chosen.realAttempt) { const mine = (named.get(pk) ?? []).filter((n) => (builtNote.members ?? []).includes(n)); chosen.realAttempt = { ...chosen.realAttempt, built: { ...builtNote, ran: !finals.get(pk)?.skipped && !finals.get(pk)?.probed, namedMembers: mine } }; } // (the lead's decision 3) per unit: whether its second attempt ran, the handed members its words name, the wait
        rows[pk.task.index] = chosen; commitArtifact(opts._runDir, pk.held.attempt, chosen); realHeld.delete(pk.task.index); commitNested(false);
      };
      realPhase = true; process.env.LEAN_REAL_ATTEMPT = '1';
      try {
        // (the lead, design/real-or-fake.md, the probe per load group) units of one module whose first attempts stopped on
        // the same load (the same file, the same reasons, the same load requests) ask one question in a second attempt: the
        // module's load with the real graph. The cheapest runs first as the probe. When its second attempt decides no more
        // and its stop is again at the load, the others keep their first row at no cost, each naming the probe, and the
        // run names the stop once on the group; otherwise they run. A unit whose stop is not at a load runs alone.
        // LEAN_BREAK=real-probe: every unit runs its own second attempt, as before
        const loadKey = (pk) => { const first = firsts.get(pk), text = realStopOf(first); if (!LOAD_STOP.test(text)) return null; const loads = [...new Set([...text.matchAll(/loading: (?:get|call|new|keys|has) [^;|]+/g)].map((m) => m[0].trim()))].sort(); return `${first.file}\0${[...(pk.q ?? [])].sort().join(',')}\0${loads.join(';')}`; };
        const byLoad = new Map(); if (!broken('real-probe')) for (const pk of picks) { const k = loadKey(pk); if (k === null) continue; if (!byLoad.has(k)) byLoad.set(k, []); byLoad.get(k).push(pk); }
        const probeOf = new Map(); for (const g of byLoad.values()) for (const pk of g.slice(1)) probeOf.set(pk, g[0]);
        const run1 = async (pk) => { const second = await attempt(pk); if (second !== undefined) seconds.set(pk, second); };
        await pool(picks.filter((pk) => !probeOf.has(pk)), run1);
        const rest = [];
        for (const pk of picks.filter((x) => probeOf.has(x))) {
          const probe = probeOf.get(pk), second = seconds.get(probe);
          if (!finals.has(probe) && second && !realDecidesMore(firsts.get(probe), second, probe.q) && LOAD_STOP.test(realStopOf(second))) {
            const stop = String(realStopOf(second)).slice(0, 300), unit = firsts.get(probe).unit;
            finals.set(pk, { probed: unit, stop });
            const g = probeGroups.find((x) => x.probe === unit && x.file === firsts.get(probe).file) ?? (probeGroups.push({ file: firsts.get(probe).file, probe: unit, kept: 0, stop }), probeGroups[probeGroups.length - 1]); g.kept++; probed++;
          } else rest.push(pk);
        }
        await pool(rest, run1);
        const vary = broken('provisional-variation') ? [] : picks.filter((pk) => !finals.has(pk) && seconds.get(pk) && realDecidesMore(firsts.get(pk), seconds.get(pk), pk.q) && provisionalOf(seconds.get(pk)));
        if (vary.length) {
          process.env.LEAN_PROVISIONAL_VARIANT = '1';
          try {
            await pool(vary, async (pk) => {
              const second = seconds.get(pk), p = provisionalOf(second), third = await attempt(pk);
              if (third === undefined) return; // the budget or the cap: finals holds the cut
              const a = testText(second).split('\n'), b = testText(third ?? null).split('\n');
              const at = a.findIndex((l, n) => l !== b[n]);
              const moved = !third || at >= 0 || a.length !== b.length || second.verdict !== third.verdict;
              finals.set(pk, moved ? { moved: `the run used ${p.members.map((m) => m.member).join(', ')}: with each at a second value of its kind (${p.members.map((m) => `${m.member} ${JSON.stringify(m.second)}`).join(', ')}) the written test moved${at >= 0 ? ` at line ${at + 1}: ${String(a[at]).trim().slice(0, 160)}` : ''}` } : { provisional: p.members });
            });
          } finally { delete process.env.LEAN_PROVISIONAL_VARIANT; }
        }
        for (const pk of picks) { try { finish(pk); } catch { /* the held row is committed below, whatever ends the phase */ } }
      } finally { delete process.env.LEAN_REAL_ATTEMPT; realPhase = false; rows.stop.reached = reached; }
      rows.stop.realAttempts = { qualified: picks.length, replaced, cut, probed, ...(builtNote ? { built: builtNote } : {}), ...(probeGroups.length ? { groups: probeGroups } : {}), capSeconds: Number.isFinite(capS) ? capS : null, cpuSeconds: c0 === null ? null : Math.round(spentS()), ...(c0 === null && Number.isFinite(capS) ? { capNote: 'the cap could not read CPU: the run has no clock (no time budget), so no second attempt was cut' } : {}) };
    };
    // (lane m-hard-survivors-unit-budget, design/draws-pass.md) the second pass: the fair share stays the first pass's (every
    // unit has its turn); once every unit has had its turn, a unit lane B's bound ended (spin-bound, killed during its draws
    // or in a later phase) runs again, in the first pass's order, with an even share of what the run's budget has left
    // among the units still to go (never above the run's own per-unit bound, never past the budget: the budget is the one
    // the run has, nothing is raised for it), and only where that share is more than the bound it was ended at. Its new row
    // stands, decided or cut again, and names both passes (row.drawsPass); the run names the pass (stop.drawsPass). A run
    // with no such unit writes nothing; one with no budget left says so. LEAN_BREAK=draws-pass: no second pass
    const drawsPass = async () => {
      if (broken('draws-pass') || timeBudget === null || !clock) return;
      const picks = order.filter((t) => !t.caller && rows[t.index] && (CUT_AT.test(String(rows[t.index].reason ?? '')) || climbingRow(rows[t.index]))), climbers = picks.filter((t) => climbingRow(rows[t.index])).length;
      console.error(`lean draws-pass: ${picks.length} unit(s) ended at their bound, of ${order.length}; the run's stop ${rows.stop.reason}; rows that read spin-bound: ${rows.filter((r) => /^spin-bound:/.test(String(r?.reason ?? ''))).length}`); // stderr only, never the record
      if (!picks.length) return;
      if (rows.stop.reason !== 'none') { rows.stop.drawsPass = { cut: picks.length, ran: 0, notRun: picks.length, skipped: `the run stopped (${String(rows.stop.reason).slice(0, 80)}) before every unit had its turn: no budget left` }; return; }
      const cpu = clock.kind === 'cpu' && clock.spent().cpuSeconds !== null;
      const leftNow = () => { const sp = clock.spent(); return timeBudget - (cpu ? sp.cpuSeconds : sp.wallSeconds); };
      const record = { cut: picks.length, ...(climbers ? { climbing: climbers } : {}), budgetLeftSeconds: Math.round(leftNow()), ran: 0, decided: 0, cutAgain: 0, notRun: 0, order: 'the first pass\'s' };
      if (leftNow() <= 0) { rows.stop.drawsPass = { ...record, notRun: picks.length, skipped: 'no budget left after every unit had its first turn' }; return; }
      const reached = rows.stop.reached, heldBefore = heldRows.length;
      drawsPhase = true;
      try {
        for (let i = 0; i < picks.length; i++) {
          const t = picks[i], first = rows[t.index];
          const climb = climbingRow(first), firstBound = climb ? Number(boundAt.get(t.index) ?? fairBound) : Number((/bound of ([\d.]+) s/.exec(String(first.reason)) ?? [])[1] ?? NaN);
          const share = Math.min(climb ? CLIMB_TURN * fairBound : fairBound, Math.max(0, leftNow()) / ((picks.length - i) * (cpu ? CPU_PER_WALL : 1)));
          if (leftNow() <= 0 || !(share > firstBound)) { record.notRun++; first.drawsPass = { firstBoundSeconds: firstBound, skipped: leftNow() <= 0 ? 'the budget ran out before its turn' : `its share of what is left (${Math.round(share)} s) is no more than its first bound` }; continue; }
          drawsShare = share; record.ran++;
          try { await runTask(t); } finally { drawsShare = null; }
          const second = rows[t.index];
          const again = CUT_AT.test(String(second?.reason ?? '')) || (climb && climbingRow(second));
          if (again) record.cutAgain++; else record.decided++;
          if (second) second.drawsPass = { firstBoundSeconds: firstBound, secondSeconds: Math.round(share * 10) / 10, firstReason: String(first.reason).slice(0, 200), cutAgain: again, ...(climb ? { climbing: true } : {}) };
        }
      } finally {
        rows.stop.reached = reached;
        heldRows.splice(0, heldBefore); await hunkPass(); // a WITNESS of the second pass with an open hunk: its hunk pairs, then saved
        drawsPhase = false;
        rows.stop.drawsPass = record;
      }
    };
    // (m-hard-ask, design/unit-share.md) the second pass of the unit share: the first-pass-only units on what the budget
    // left, by files (the changed files still open, the fewest open units first, every first-pass-only unit of a file
    // before the next; then callers of an open file; then the rest), each at the fair share of what is left
    const sharePass = async () => {
      if (!shareOn()) return;
      const rowOf = (t) => (t.caller ? callerRows.get(t) : rows[t.index]);
      const firstOnly = order.filter((t) => firstOnlyRow(rowOf(t)));
      if (shareFirst.minShareSeconds === null && !firstOnly.length) return; // no first pass ran: the stop of today
      const record = { firstOnly: firstOnly.length, ran: 0, decided: 0, notRun: 0, files: [] };
      rows.stop.unitShare = { firstPass: shareFirst, secondPass: record, units: shareUnits };
      if (!firstOnly.length) return;
      if (rows.stop.reason !== 'none') { record.notRun = firstOnly.length; record.skipped = `the run stopped (${String(rows.stop.reason).slice(0, 80)}) before every unit had its first pass`; return; }
      const cpu = clock.kind === 'cpu' && clock.spent().cpuSeconds !== null;
      const leftNow = () => { const sp = clock.spent(); return timeBudget - (cpu ? sp.cpuSeconds : sp.wallSeconds); };
      const changedOf = new Map(), firstAt = new Map();
      order.forEach((t, i) => { if (!firstAt.has(t.entry.file)) firstAt.set(t.entry.file, i); if (!t.caller) { if (!changedOf.has(t.entry.file)) changedOf.set(t.entry.file, []); changedOf.get(t.entry.file).push(t); } });
      const openCount = (f) => (changedOf.get(f) ?? []).filter((t) => !SHARE_DECIDED.has(rowOf(t)?.verdict)).length;
      const openFiles = new Set([...changedOf.keys()].filter((f) => openCount(f) > 0));
      const files = [...new Set(firstOnly.filter((t) => !t.caller).map((t) => t.entry.file))].sort((a, b) => openCount(a) - openCount(b) || firstAt.get(a) - firstAt.get(b));
      record.files = files.slice(0, 200).map((f) => ({ file: f, open: openCount(f) }));
      const picks = [...files.flatMap((f) => firstOnly.filter((t) => !t.caller && t.entry.file === f).map((t) => ({ t, for: f }))),
        ...firstOnly.filter((t) => t.caller && openFiles.has(t.entry.file)).map((t) => ({ t, for: t.entry.file })),
        ...firstOnly.filter((t) => t.caller && !openFiles.has(t.entry.file)).map((t) => ({ t, for: null }))];
      const reached = rows.stop.reached, heldBefore = heldRows.length;
      sharePhase = true; firstPassNow = null; setFirstPassSeconds(null);
      try {
        for (let i = 0; i < picks.length; i++) {
          const { t } = picks[i], first = rowOf(t);
          if (leftNow() <= 0) { record.notRun++; continue; }
          drawsShare = fairUnitSeconds({ left: leftNow(), unitsLeft: picks.length - i, bound: fairBound, cpu, jobs: unitJobs(opts.unitJobs) }); shareFor = picks[i].for; record.ran++;
          try { await timedTask(t); } finally { drawsShare = null; }
          const second = rowOf(t);
          if (second && SHARE_DECIDED.has(second.verdict)) record.decided++;
          if (second) second.unitShare = { pass: 2, for: picks[i].for, firstReason: String(first?.reason ?? '').slice(0, 200) };
        }
      } finally {
        rows.stop.reached = reached; shareFor = null;
        heldRows.splice(0, heldBefore); await hunkPass();
        sharePhase = false;
      }
    };
    try { await sharePass(); } finally { sharePhase = false; }
    try { await realPass(); } finally { for (const [index, held] of realHeld) commitArtifact(opts._runDir, held.attempt, rows[index]); realHeld.clear(); } // a held row is committed whatever ends the phase
    try { await drawsPass(); } finally { if (phaseSecondsOn()) { const units = {}; for (const r of rows) { const ps = r?.timing; if (!ps || !(ps.laneB || ps.lanes)) continue; for (const [k, v] of Object.entries(ps.laneB ?? {})) units[`laneB ${k}`] = roundCpu((units[`laneB ${k}`] ?? 0) + v); for (const [k, v] of Object.entries(ps.lanes ?? {})) if (k !== 'B') units[`lane ${k}`] = roundCpu((units[`lane ${k}`] ?? 0) + v); } const workers = rows.reduce((a, r) => a + (r?.timing?.laneBWorkerOwn ?? r?.timing?.laneBWorker ?? 0), 0), kids = childCpu(), own = ownCpu(); rows.runTiming = { phaseSeconds: { run: { ...runPhases }, units, mainOwnCpuSeconds: roundCpu(own), laneBWorkersCpuSeconds: roundCpu(workers), otherChildrenCpuSeconds: roundCpu(Math.max(0, kids - workers)), childrenCpuSeconds: roundCpu(kids), groupCpuSeconds: groupSample() ?? clock?.spent().cpuSeconds ?? null } }; } /* (design/unit-bound.md) the run's accounting */ drawsPhase = false; for (const [index, attempt] of drawsHeld) commitArtifact(opts._runDir, attempt, rows[index]); drawsHeld.clear(); for (const [t, attempt] of callerHeld) commitArtifact(opts._runDir, attempt, callerRows.get(t)); callerHeld.clear(); } // (lane m-hard-survivors-unit-budget, design/draws-pass.md) after the real attempts, from what the budget leaves; each held row committed once
    for (const task of order) if (callerRows.has(task)) rows.push(callerRows.get(task));
    { const sc = rows.flatMap((r) => (r?.records ?? []).filter((x) => x?.kind === 'new:stage-cpu')); // (design/stage-cpu.md) the measuring aid's sum over the units
      if (sc.length) { const add = (into, o) => { for (const [k, v] of Object.entries(o ?? {})) into[k] = (into[k] ?? 0) + (Number(v) || 0); return into; };
        rows.stop.stageCpu = { units: sc.length, phases: sc.reduce((a, x) => add(a, x.phases), {}), inclusive: sc.reduce((a, x) => add(a, x.inclusive), {}), loads: sc.reduce((a, x) => add(a, x.loads), {}), sumMs: sc.reduce((a, x) => a + (x.sumMs ?? 0), 0), processMs: sc.reduce((a, x) => a + (x.processMs ?? 0), 0) }; } }
  } finally { for (const t of temps) { try { fs.rmSync(t, { force: true }); } catch { /* Gone. */ } } }
  // Nested rows retain their own intake/refusal record, but never run a lane or produce an independent verdict.
  // Inventory order puts enclosing units first, including a callback enclosed by another callback. The row is committed
  // once its enclosing unit's row holds the verdict (the lanes read the callback inside that unit): as that row is saved
  // (commitNested), else here at the end; its coverage is its own refusal, else the enclosing unit's, else the preview's
  // skip. The parent process reads committed rows only.
  commitNested(true);
  rows.callersChecked = callersChecked;
  // the run's record of its budget (lane w9bk): the clock, the CPU and wall seconds spent, the load and the cores, so a
  // reader tells a CPU stop from a wall stop (LEAN_BREAK=budget-clock-report: none of them, as before)
  if (clock && rows.stop && !broken('budget-clock-report')) Object.assign(rows.stop, clock.spent());
  if (rows.identity) {
    try { rows.refusalsFile = writeRefusals(rows, path.resolve(opts.runsDir ?? path.join(repo, '.lean/runs')), { repo: path.resolve(repo) }); }
    catch (e) { rows.refusalsFile = null; console.error('Refusals write failed: ' + (e.code ?? e.name)); }
  }
  return rows;
}

// the note of a WITNESS row whose difference came through a changed same-file callee (where.cause 'callee'): the callee
// by name, linked to its own row in the same table; a callee whose own row is PASS differs only on the caller's inputs,
// so the caller's row is where the reviewer looks
export function calleeNote(r, rows) {
  const names = (r.witness?.through ?? []).map((t) => t.callee);
  if (!names.length) return null;
  const own = names.map((c) => rows.find((x) => x.file === r.file && x.unit === c)?.verdict ?? null);
  const parts = names.map((c, i) => (own[i] && own[i].startsWith('PASS') ? `${c} (changed), whose own row is ${own[i]}: the difference needs the caller's inputs` : own[i] ? `${c} (changed; its own row is ${own[i]})` : `${c} (changed)`));
  return `through ${parts.join(', ')}; this function's text is unchanged`;
}

const cell = (value) => String(value ?? '').replace(/[\r\n|]/g, ' ').replace(/`/g, "'");
// Serialize source identities for one Markdown cell without renaming the stored unit.
const unitCell = (unit, code = true) => {
  const text = formatUnitList([unit]);
  return /[`|&<>]/.test(text) ? `<code>${text.replace(/[&<>|]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '|': '&#124;' })[c])}</code>` : code ? `\`${text}\`` : text;
};
export function intakeMarkdown(rows) {
  const lines = ['## Intake', '', '| file | unit | coverage | decision | reason |', '|---|---|---|---|---|'];
  for (const r of rows.filter((x) => !x.caller)) lines.push(`| \`${cell(r.file)}\` | ${unitCell(r.unit, false)} | ${cell(r.coverage)} | ${cell(r.decision ?? (r.coverage === 'checked' ? 'check' : r.coverage?.split(':')[0]))} | ${cell(r.reason ?? (r.coverage === 'checked' ? 'verdict produced' : ''))} |`);
  return lines.join('\n');
}

function displayOp(op) {
  try { return formatOp(op); }
  catch (e) { return `patch display unavailable (${e.name}); raw operation retained in JSON`; }
}

// The project's values file a run read ({ file, from, sha256 }), or null. The rows are an array, so a bare `rows.values`
// is Array.prototype.values when no file was listed: only an own object property counts.
export function listedValues(rows) {
  return rows && Object.hasOwn(rows, 'values') && rows.values && typeof rows.values === 'object' ? rows.values : null;
}
// The report's Values line, decided by which values files the run read: the root file, else each nearer file a unit's
// lane B drew (findValues), each by its path, ref and hash; none listed when it read none.
export function valuesLine(values, nearest = []) {
  const named = (v) => `${v.file} at ${v.from}, sha256 ${v.sha256}`;
  if (values) return `Values: ${named(values)}; lane B draws its listed values first, and each certificate names the file by this hash`;
  if (Array.isArray(nearest) && nearest.length) return `Values: ${nearest.map(named).join('; ')}; each unit's lane B draws the nearest file above it first, and each certificate names its file by its hash`;
  return 'Values: none listed (lane B draws from the types)';
}
// The record fields that describe the whole row set: the change ledger, the task reconciliation and the run's files.
// A part of the rows cannot carry them (they would list what the part left out); they stay in the job's report.json.
export const WHOLE_SET_FIELDS = Object.freeze(['ledger', 'reconciliation', 'terminalFile', 'runDir', 'refusalsFile']);
// A part of the report rows (filtered, capped) with the report record: the rows' own non-index properties, copied
// whole but for WHOLE_SET_FIELDS, so a field the report gains later rides through every re-wrap by default.
export function withRecord(rows, part) {
  return Object.assign(part, Object.fromEntries(Object.entries(rows).filter(([k]) => !/^(0|[1-9]\d*)$/.test(k) && !WHOLE_SET_FIELDS.includes(k))));
}

// Only a function unit enters the verdict table and its counts. Every other row is an intake row of the change ledger,
// routed there by what the edit is (an artifact by kind or class, an unassigned edit by its named reason, the empty
// diff): it stays in the intake table. A non-inert intake row keeps its ASK in the data, so a blocking level still
// sees it; an inert one (comments and blank lines only) carries no verdict at all.
export const intakeRow = (r) => r.decision === 'artifact' || r.decision === 'unassigned' || (!r.decision && /^(?:artifact|unassigned):/.test(r.coverage ?? ''));
// The run's metadata (identity, values, stop, ledger...) rides on the array and is kept.
export function verdictRows(rows) {
  return withRecord(rows, rows.filter((r) => !intakeRow(r)));
}

// the whole report as a run prints it: the title, the intake table (every row, the inert ones included), then the verdicts
export function reportMarkdown(rows, base, head) {
  const md = markdown(rows, base, head), cut = md.indexOf('\n');
  return [md.slice(0, cut), '', intakeMarkdown(rows), '', '## Verdicts', md.slice(cut + 1)].join('\n');
}

export function markdown(allRows, base, head) {
  if (process.env.LEAN_LEDGER_TEST_FAULT === 'report-crash') throw new Error('injected report writer crash');
  const rows = verdictRows(allRows); // an intake row is listed by intakeMarkdown, never counted or tabled here
  const count = (v) => rows.filter((r) => !r['covered-by'] && r.verdict === v).length; // a nested row inherits its enclosing unit's verdict: counted once, on that unit's row
  const covered = rows.filter((r) => r['covered-by'] && r.decision !== 'removed').length;
  const lines = [`# lean report: ${base} → ${head}${stopNote(rows.stop) ? '; ' + stopNote(rows.stop) : ''}`, ...(rows.identity ? ['', `Identity: ${rows.identity}${rows.leanVersion ? `; lean ${rows.leanVersion}` : ''}`] : []), '', valuesLine(listedValues(rows), rows.valuesNearest), '', `${rows.filter((r) => !r.caller).length} changed function(s)${covered ? ` (${covered} nested in another, carrying its verdict)` : ''}${rows.callersChecked ? `; ${rows.callersChecked} unchanged caller(s) checked through lane B, ${rows.filter((r) => r.caller && r.verdict === 'WITNESS').length} with a WITNESS through a changed callee` : ''}: **${count('IN-SCOPE')} in scope · ${count('WITNESS')} WITNESS · ${count('PASS-proved')} PASS-proved · ${count('PASS-typed') ? `${count('PASS-typed')} PASS-typed · ` : ''}${count('PASS-decided')} PASS-decided · ${count('PASS-bounded')} PASS-bounded · ${count('ASK')} ASK · ${count('REFUSE')} REFUSE · ${count('NEW')} NEW**`, '',
    '| file | function | verdict | coverage | lane B | lane A | note |', '|---|---|---|---|---|---|---|'];
  for (const r of rows) {
    let note = r.witness?.where?.statement ? r.witness.where.statement.replace(/[|\n]/g, ' ') : r.coverage === 'reused' ? r.note : r.verdict === 'WITNESS' && r.witness?.where?.cause === 'callee' ? `input ${r.witness?.input}: ${calleeNote(r, rows)}`.replace(/\|/g, '/') : r.verdict === 'WITNESS' ? `input ${r.witness?.input}: ${r.witness?.where ? r.witness.where.field + (r.witness.where.path ? ' ' + r.witness.where.path : '') : ''}${r.witness?.patchSummary ? '; patch: ' + String(r.witness.patchSummary).replace(/\|/g, '/') : ''}` : (r.reason ? String(r.reason).replace(/\n/g, ' ').slice(0, 90) : '');
    if (r['covered-by']) note = `covered-by: ${unitCell(r['covered-by'], false)}`;
    if (!r['covered-by'] && r.verdict === 'WITNESS' && r.coverage !== 'reused') { // a reused row keeps its reuse note; the site rides on a fresh witness
      const site = r.witness?.where?.lines?.candidate;
      if (site) {
        const source = String(site.file ?? r.file).replace(/(^|\/)\.lean_head_\d+_/, '$1');
        const file = source === r.file || source.endsWith('/' + r.file) ? r.file : source;
        const label = r.witness.where.advice?.label ?? r.advice?.find((a) => a.line === site.start)?.do?.match(/^\[(proved|conditional|migration|flag-only)(?::[^\]]*)?\]/)?.[1];
        note += `; ${file}:${site.start}${label ? ' [' + label + ']' : ''}`;
      }
    }
    if (r.taskLate?.errors?.length) note += `${note ? '; ' : ''}an error escaped in the worker before this row (${r.taskLate.effect}): ${String(r.taskLate.errors[0]).slice(0, 160)}`.replace(/\|/g, '/'); // (lane r3-ledger-late)
    if (r.late?.errors?.length) note += `${note ? '; ' : ''}late error after the run (${r.late.effect}): ${String(r.late.errors[0]).slice(0, 160)}`.replace(/\|/g, '/'); // (lane r3-late)
    // Rendering never mutates the durable result.
    lines.push(`| ${r.file} | ${unitCell(r.unit)} (${r.lines[0]}-${r.lines[1]}) | **${r.verdict ?? ''}** | ${r.coverage ?? ''} | ${r.laneB ?? ''} | ${r.laneA ?? ''}${r.opaque ? ` (opaque ${r.opaque})` : ''} | ${note} |`);  }
  const patched = rows.filter((r) => r.verdict === 'WITNESS' && r.witness?.patch?.length); // a front-end WITNESS: the first three ops of its patch, one per line
  if (patched.length) {
    lines.push('', '## What changed on the page', '');
    for (const r of patched) { lines.push(`### ${r.file} · ${unitCell(r.unit)}: ${r.witness.patchSummary}`, ''); for (const op of r.witness.patch.slice(0, 3)) lines.push(`- \`${displayOp(op).replace(/`/g, "'")}\``); if (r.witness.patch.length > 3) lines.push(`- and ${r.witness.patch.length - 3} more op(s) in the certificate`); lines.push(''); }  }
  // a unit no parent holds, read against its declaration (design/w1h-new-units.md): each record with the claim it makes
  const declared = rows.filter((r) => r.records?.some((x) => x.kind !== 'new:coverage'));
  if (declared.length) {
    lines.push('', '## New units against their declarations', '');
    for (const r of declared) { lines.push(`### ${r.file} · ${unitCell(r.unit)}`, ''); for (const x of r.records.filter((y) => y.kind !== 'new:coverage' && !y.more)) lines.push(`- \`${x.kind}\` ${newRecordText(x)}`.replace(/\n/g, ' ')); lines.push(''); }
  }
  const asks = rows.filter((r) => r.advice && r.advice.length);
  if (asks.length) {
    lines.push('', '## What would make the asks provable', '');
    for (const r of asks) { lines.push(`### ${r.file} · ${unitCell(r.unit)}`, ''); for (const a of r.advice) { lines.push(`- line ${a.line}, \`${a.rule}\`: ${a.msg}`); if (a.do) lines.push(`  do: ${a.do}`); } lines.push(''); }
  }
  const directives = allRows.directives ?? [];
  if (directives.length) {
    lines.push('', '## Directive comments', '', 'A directive changes what the checker or the linter reports, never what runs: a rule record, not a verdict.', '', '| file | line | unit | directive | change | reading |', '|---|---|---|---|---|---|');
    for (const d of directives) lines.push(`| ${cell(d.file)} | ${d.line} | ${d.unit ? unitCell(d.unit) : ''} | \`${cell(d.directive ?? d.rule)}\` | ${d.change} | ${cell(d.msg)} |`);
  }
  lines.push('', `A WITNESS is an input on which the two versions differ; PASS-proved is a theorem checked by Dafny;${rows.some((r) => r.verdict === 'PASS-typed') ? ' PASS-typed is a change the compiler erases: both sides emit byte-equal JavaScript in every file its types reach;' : ''} PASS-decided is a finite component explored over every event sequence; PASS-bounded is no difference found within the stated bound; ASK is undecided with its reason; REFUSE(load) names a local source linkage failure; candidate-only evaluation failures are ASK with their environment class; NEW records a standalone run and makes no equality claim.`);
  // the change ledger and the task reconciliation describe the whole row set (WHOLE_SET_FIELDS): read from allRows
  if (allRows.ledger) lines.push('', ledgerMarkdown(allRows.ledger));
  if (allRows.reconciliation) lines.push('', `Task reconciliation: expected ${allRows.reconciliation.expected.length}; terminal ${allRows.reconciliation.terminal.length}; missing ${allRows.reconciliation.missing.length}; unexpected ${allRows.reconciliation.unexpected.length}; identities ${allRows.reconciliation.complete ? 'complete' : 'INCOMPLETE'}.`, `Durable ledger: ${allRows.terminalFile}`);
  return lines.join('\n');
}

// one line per record: what was run and what came back, never more than the record claims
const shortValue = (v) => { const t = JSON.stringify(v) ?? 'undefined'; return t.length > 120 ? t.slice(0, 117) + '...' : t; };
function newRecordText(x) {
  const args = Array.isArray(x.args) ? `(${x.args.map(shortValue).join(', ')})` : '';
  if (x.kind === 'new:fault') return `input ${x.input}${args}${x.edge ? `, \`${x.edge}\` at an edge value its type admits` : ''}: ${x.how === 'rejected' ? 'the promise rejected with' : 'threw'} ${x.error?.name ?? ''}${x.error?.message ? ': ' + shortValue(x.error.message) : x.error?.value ? ' ' + shortValue(x.error.value) : ''} (${x.inputs} input(s))`;
  if (x.kind === 'new:shape') return `input ${x.input}${args}: returned ${shortValue(x.returned)}, not a value of the declared \`${x.declared}\` (${x.inputs} input(s))`;
  if (x.kind === 'new:test') return `${x.file} \`${x.test}\` fails: ${x.error?.assertion ?? shortValue(x.error)}`;
  if (x.kind === 'new:nan') return `input ${x.input}${args}: returned NaN${x.at ? ` at \`${x.at}\`` : ''} out of an input that holds none (${x.inputs} input(s))`;
  if (x.kind === 'new:unread' || x.kind === 'new:ignored') return `the parameter \`${x.param}\` ${x.kind === 'new:unread' ? 'is never named by the body' : 'changes nothing'}: on ${x.trials} drawn inputs, replacing it alone left the returned value and the other arguments unchanged`;
  if (x.kind === 'new:module') return `${x.claim}${x.requests?.length ? `; requests at load: ${x.requests.slice(0, 4).map((r) => `\`${r.what}\``).join(', ')}${x.requests.length > 4 ? ' and more' : ''}` : '; no request at load'}${x.armed?.length ? `; armed: ${x.armed.slice(0, 4).map((r) => `\`${r.what}\``).join(', ')}` : ''}; exports ${x.exports?.length ?? 0} key(s)`;
  if (x.kind === 'new:proposed-test') {
    const score = x.mutants?.written;
    const scored = score ? `, written test ran against ${score.ran} planted changes and caught ${score.caught}${score.ran === 0 ? ` (${score.words})` : ''}` : '';
    return `a test from the unit's behaviour: ${x.cases} case(s) of ${x.closed} closed call(s), completing ${x.statements?.reached ?? '?'} of ${x.statements?.listed ?? '?'} statements${x.mutants && !x.mutants.error ? `, telling apart ${x.mutants.killed} of ${x.mutants.planted} planted mutants` : ''}${scored}, passing under lean's runner model${x.check ? ` (${x.check.passed} of ${x.check.selected})` : ''}; proposed at \`${x.file}\` (${x.runner})`;
  }
  return x.reason ?? '';
}

if (isEntry(import.meta.url) && await startClosed({ runsCode: !process.argv.slice(2).includes('--preview') })) { // (m-hard-ask, design/host-closed.md) started closed, or started again closed
  if (process.argv[2] === '--ledger-worker') {
    await ledgerWorker(process.argv[3]);
  } else {
  checkPin('pr.mjs', { refuse: false }); // the pin (solve/pin.mjs): a warning, first; the certificate names the Z3 that ran
  const a = process.argv.slice(2);
  { const i = a.indexOf('--recorded'); if (i >= 0 && a[i + 1]) { process.env.LEAN_RECORDED_CALLS = a[i + 1]; a.splice(i, 2); } } // (design/real-recorder.md) --recorded <file>: the same as LEAN_RECORDED_CALLS
  const opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
  const repo = path.resolve(opt('--repo', '.')); const base = opt('--base'); const head = opt('--head', 'WORKTREE');
  if (!base) { console.error('usage: pr.mjs --repo <checkout> --base <ref> [--head <ref|WORKTREE>] [--scope f,Class.m,file.ts:f] [--units path::unit,unit | --open-units pairs.json] [--preview] [--out report.md] [--json report.json]'); process.exit(2); }
  const scope = new Set(parseUnitList(opt('--scope', '') || ''));
  const units = a.includes('--open-units') && !broken('open-units')
    ? { only: JSON.parse(fs.readFileSync(opt('--open-units'), 'utf8')) }
    : a.includes('--units') ? parseUnitList(opt('--units', '') || '') : null;
  const rows = await prReport({ trustSandboxList: a.includes('--trust-sandbox-list'), ...(opt('--built-parent', null) ? { builtParent: path.resolve(opt('--built-parent')) } : {}), ...(opt('--built-candidate', null) ? { builtCandidate: path.resolve(opt('--built-candidate')) } : {}), repo, base, head, units, killAt: budgetValue(opt('--kill-at', null), '--kill-at'), n: Number(opt('--n', 100)), dafnySeconds: Number(opt('--dafny-seconds', 30)), project: a.includes('--no-project') ? false : opt('--project', true), scope, timeBudget: budgetValue(opt('--time-budget', null), '--time-budget'), timeBudgetMax: budgetValue(opt('--time-budget-max', null), '--time-budget-max'), unitBudget: budgetValue(opt('--unit-budget', null), '--unit-budget', true), unitJobs: opt('--unit-jobs', null) ?? undefined, unitSeconds: opt('--unit-seconds', null) ?? undefined, reuse: !a.includes('--fresh'), fresh: a.includes('--fresh'), cacheDir: opt('--cache-dir', null) ?? undefined, runsDir: opt('--runs-dir', null) ?? undefined, filesRoot: opt('--files-root', null), preview: a.includes('--preview'), adapters: opt('--adapters') ? JSON.parse(fs.readFileSync(opt('--adapters'), 'utf8')).adapters ?? null : null });
  if (opt('--json')) atomicJSON(opt('--json'), a.includes('--preview') ? rows : reportJSON(rows));
  const md = a.includes('--preview') ? intakeMarkdown(rows) : reportMarkdown(rows, base, head);
  if (opt('--out')) { fs.writeFileSync(opt('--out'), md); console.log(`${rows.length} function(s) -> ${opt('--out')}`); } else console.log(md);
}

}
