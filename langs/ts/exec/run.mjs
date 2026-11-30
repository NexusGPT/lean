#!/usr/bin/env node
// Lane B: bounded differential execution of one unit, parent against candidate.
//
//   node run.mjs --parent <file.ts> --candidate <file.ts> --unit <name|Class.method> [--n 200] [--seed 1]
//                [--out result.json] [--project <tsconfig>|--no-project] [--ms 2000] [--unit-seconds 120]
//
// Both files are compiled with the vendored TypeScript compiler and loaded in their own sandbox (node:vm) with the
// same fakes (fake.mjs): relative imports inside the same package are compiled and loaded too; every other import,
// every global that reaches the outside (the clock, random, timers, the console, fetch, process) is a fake that
// records what is asked of it. Inputs come from the parameter types (spec.mjs, gen.mjs), the same on both sides;
// opaque inputs are fakes. The observation of one call is the outcome (returned or thrown value), the arguments after
// the call (reachable mutation), the trace of environment requests, and the pending work. The verdict:
//   WITNESS      an input on which the observations differ (the input index, both observations)
//   PASS-bounded no difference on n inputs; the bound is stated (n, seed, the fake policy, the per-input time limit)
//   NEW          a candidate-only unit loaded and ran; no equality claim
//   REFUSE       a repository-owned local source link failed (kind: load)
//   ASK          a side could not be loaded or run (the reason), or the unit is not found
import { closedSpawn, ownRepoSpawn } from './closed-git.mjs'; // (m-go-kinds) lean's git in a checkout: the closed command
import { callbackResultsOn, indexedArguments } from './callback-result.mjs';
import { oneArgumentAsk, oneArgumentWords } from './one-argument.mjs'; // (design/one-argument.md) the decision from the row key
import { types as utilTypes } from 'node:util'; // (lane m-hard-survivors-class-identity) the brand check of a Map
import { selfPath, pathOfFrame, urlOfPath, pathOfUrl, isEntry } from './file-url.mjs'; // (lane m-world-restate, design/file-url.md)
import { startClosed, closedFlags } from './closed-host.mjs'; // (m-hard-ask, design/host-closed.md)
import { budgetStopOf } from './budget-stops.mjs'; // (m-hard-ask, design/budget-input.md) every budget stop lean raises
import { realmStart, realmGuard, realmGive, realmEnd, realmRebase, realmChangedNow } from './realm-guard.mjs'; // (m-hard-ask, design/realm-guard.md) taken before any code under check runs
import { RUN_SETTINGS, settingsOn } from './run-settings.mjs'; // (m-hard-ask, design/run-settings.md) // (lane m-world-restate, design/file-url.md)
import { realGraph } from './fakes/lib/installed.mjs'; // (lane m-hard-ask) the real graph's attempt
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { guard as libGuard } from './guard-state.mjs'; // (design/lib-outside-call.md)
import { buildPlatformLib } from './fakes/web/platform.mjs';
import crypto from 'node:crypto';
import { broken } from '../break.mjs';
import { callMemoryEnter, callMemoryLeave } from './call-memory.mjs'; // (the lead, design/call-memory.md)
import { drawSearch, drawnWords, moduleTexts, noteLoadedUnder, ENV_DRAW_CANDIDATES } from './env-draw.mjs';
import { runnerRow } from './runner-table.mjs'; // (lane m-envload) the runner's own import.meta.env keys (metaEnv) // (lane m-envload, design/env-draw.md)
import { joinRealms } from './realm-join.mjs'; // (lane m-hard-survivors-class-identity)
import { holdHostState, restoreHostState, setStageSource, resetHostNotes, takeHostNotes } from './host-state.mjs'; // (lane m-hard-survivors-guard-restore, m-hard-survivors-host-truth)
import { rebindings } from './import-bind.mjs'; // (lane m-merge-lean-import-bind) a changed import reached only when what it binds is shown the same
import { RUNTIME_MESSAGES } from './runtime-messages.mjs'; // the one --break convention (A6; names in tests/break.mjs); (lane m-reach) the runtime-message table
import { cellsOf, cellMarks, cellWrites } from './cells.mjs'; // (lane hs-planted-reach) the program-set state of the unit's own module
import { createRequire } from 'node:module';
import { fork, spawn, spawnSync, execFile } from 'node:child_process';
import { captureEnvironment, captureActive, snapshot, witnessRecord, drawSummary, CLOCK_EPOCH, beginUnitRecord, finishUnitRecord, incompleteUnitRecord, unitSession } from './record.mjs';
import { repositoryModule, bootstrapGlobal, repositoryRows } from './repo-map.mjs'; // (lane w9cp) the repository's own map and bootstrap globals (design/w9cp-repository-loader.md)
import { environmentOf, environmentGlobals, setupFiles as environmentSetup, environmentRows, hostObjects } from './environment.mjs'; // (lane w9cy) the environment the repository's own tests run in, read off its test configuration (design/w9cy-environment-from-test-setup.md)
import { noteWorld, worldRows, mergeWorldRows, pathKind, globalKind, assetModule } from './world.mjs'; // (lane w9cs) one model of a value from the outside world: the pair row's provenance rows (design/w9cs-world-model.md rule 5)
import { asRunnerReads } from './entry-guard.mjs'; // (lane w9dl) the run-as-main guards of a module, read as the runner reads them (design/w9dl-entry-guard.md)
import { flowStripped, holdsJsx } from './flow-syntax.mjs'; // (lane w9ea) a JavaScript file's Flow annotations, read as TypeScript reads a JavaScript file (design/w9ea-loader-failures.md)
import { ts, loadProgram, onProgramReading, programReadings, topLevelFunctions, unitNamed, aliasTarget, literalMemberUnits, enclosingUnitName, MODULE_UNIT, moduleStatements, fileClassFieldsDefine, literalMethod } from '../common.mjs';
import { classAnswer, makeRng, Environment, JSON_TEXTS, render, renderTree, renderDrawn, resetUnreadable, countWeak, renderStepped, noteUnreadable, noteIteratorBound, iteratorBounds, markStepped, unreadableKinds, programConstructor, programBuilt, BudgetError, promiseName, withSite, rememberFunctionSource, setRoots, bindRealm, ownFunction, resetEscapes, openEscapes, closeEscapes, escapeEntry, escapeKey, undecidedDrives, undrivenOf, pauseEscapes, resumeEscapes, canonHandles, sharedFirst, enterWorld, behaviouralGlobals, isTimeout, worldDeadline, FAULT_ENDED, FAULT_RATION } from './fake.mjs';
import { specOf, findValues, readValues, argsFor, fits, HANDED_OWN, stateMeetsOf } from './spec.mjs';
import { inputsFor, aliasInputs, knownInput, knownLength, walkLength, applyCallTemplate, signatureMap, parentDraws, mappedArgs } from './gen.mjs';
import { positionalDomain } from './common-domain.mjs';
import { pairIndexReads } from './index-member.mjs';
import { replyChangesForInput } from './parsed-reply.mjs';
import { standInShape } from './declared.mjs'; // (lane hs-search-depth) a handle change's shape, as gen.mjs draws a service
import { attachFixtures, guardLiterals, templateInputs, MAX_CALLS as FIXTURE_CALLS } from './fixtures.mjs'; // (lane hs-fixture-inputs) the package's tests' and fixtures' literal values (design/hs-fixture-inputs.md)
import { enumerateHeaps } from './korat.mjs';
import { runNew, handedDraws } from './new-unit.mjs';
import { Graph, isNode } from './graph.mjs';
import { startRecording, stopRecording, addRealm, summarizeRecords } from './transitions.mjs';
import { witnessPatch, statementMarks, declarationsFirst } from '../patch.mjs';
import { comparedTable, guideOf } from './compared.mjs';
import { descriptorsOf, interpretFire, newHandlerStats } from './handlers-interp.mjs';
import { annotateWitness } from './callees.mjs';
import { decoratorTable } from '../decorators.mjs';
import { stylesLayer, projectConfig } from './styles.mjs';
import { contextRow } from '../hooks.mjs';
import { bridgeGlobal, bridgeCounts, isBridgeName, libGlobalNames, typeofGlobals } from './bridge.mjs';
import { classShim, moduleClasses, standIns, instanceTestsOf, giveInstances, instanceInput, bothSidesTests, otherSideClasses } from './instances.mjs';
import { measuring, sideRecipe, compareRecipes, witnessLine, takeRecipeLines, moduleRecipe, compareModule, recipeCause, moduleCause } from './recipe-measure.mjs'; // (lane m-hard-survivors-one-argument) LEAN_MEASURE_RECIPES: a measure only // the instance draws (design/w9bf-reach-limits.md)
import { recordedOf, recordedSource } from './recorded.mjs'; // (lane r3-replay, design/recorded-replay.md) the calls the repository's runner recorded, handed by the checker
import { observeCalls, reviveCall, fillReceiver, admittedForm, revive } from './observed.mjs'; // (lane w9cz) observed calls: the repository's tests' calls of the unit as its first inputs (design/w9cz-inputs-from-observation.md)
const OBSERVED_SHARE = 0.25; // the share of the unit's CPU bound the observation of its tests may take (observed.mjs)
import { changeInHanded, quietInput, calledNow } from './drives.mjs'; import { noteHanded } from './fake.mjs'; // (lane w9bf) a change inside a function the unit hands out
import { netMode, netFlags, denyNetwork, networkDenied, deniedAttempts, sandboxEntry } from './net-deny.mjs';
import { currentSandboxList, applyList, guardSpawn, spawnRefusals } from './sandbox-list.mjs';
import { factMarks, factHook, notCallableIn } from './callee-trace.mjs'; // the per-callee fact's record: every call site of the pair's files (lane w8e, callee-facts.mjs)
import { noteSource, testStandIns } from './called.mjs';
import { readMarks } from './hunk-proposals.mjs';
import { classPairOf, classMeetChanges } from './search.mjs'; // (lane m-reach) class meets
import { MEASURE_SEARCH, KIND_SETS, searchPlan, branchMarks, valueMarks, meetMarks, MEET_TIER, meetHeld, meetReceiver, keyedHeld, meetPairOf, kindMeetOf, parseMeetOf, parseMeetCoerced, parseMeetInput, TEXT_SEG, replyChanges, ctorPairOf, absorbPairOf, flagPairsOf, boundaryPairsOf, worldMeetChanges, worldListChanges, usedListAt, elementOf, fieldOf, unblockChanges, guardOffChanges, classChanges, conversionChanges, seenValue, outcomeOf, searchInputs, searchWorld, worldText, applyRecipe, changesOf, recipeText, changedLines, SEARCH_SHARE, REACH_CEILING, TURNS_CEILING, shapeRepairChanges } from './search.mjs';
import { keepDifference, siteKey, WITNESS_SITES, WITNESS_SHARE } from './sites.mjs';
import { clockBound, boundNow, cpuMs as threadCpuMilliseconds } from './cpu-clock.mjs'; // (lane w9cx) every bound inside a unit's run reads CPU time of the thread
import { TARGET_LIMIT, noteTargetObservation, moduleGuard, throwClass, collectCallNames } from './target-facts.mjs';
import { completingFloor } from '../reach-row.mjs';
import { completingAim, pairRecords, recordDraw, compareRecords, agreementReason } from './behaviour.mjs'; // (lane w9ct) one behaviour record per side, compared (design/w9ct-behaviour-records.md)

const require = createRequire(import.meta.url);
// The library transition table (translate/library.json) is validated on every run: while the unit runs, each built-in
// call of the table made from the sandbox's files is recorded (transitions.mjs) and checked against its row; the
// certificate carries the counts and every defect. LEAN_LIBRARY_TABLE names another table (the suite's negative
// check); LEAN_LIBRARY_CASES names a directory where each defect is written as a case.
const loadedFiles = new Set(); // every file a sandbox loaded: a built-in call is the unit's when its caller's file is one of them
let libraryTable = null;
const libraryTableOf = () => libraryTable ??= JSON.parse(fs.readFileSync(process.env.LEAN_LIBRARY_TABLE || path.join(path.dirname(selfPath(import.meta.url)), '../translate/library.json'), 'utf8'));
let activeSiteState = null;
let activeRecords = null, windowDepth = 0; // a run's record set, and the window: the prototypes are patched only while unit code runs (guardedCall, an effect, a cleanup, the await of a promise the unit returned), so the harness's own work between calls costs nothing
const recording = async (records, fn) => { const prev = activeRecords; activeRecords = records; try { return await fn(); } finally { activeRecords = prev; } };
const openWindow = (env) => { activeSiteState = env?.siteState ?? null; if (!activeRecords) return false; if (windowDepth++ === 0) { startRecording(activeRecords, undefined, { keep: (f) => loadedFiles.has(f), site: () => activeSiteState?.current?.site ?? null }); } if (env && env.realm) addRealm(env.realm); return true; };
const closeWindow = (opened) => { if (!opened) return; if (--windowDepth === 0) stopRecording(); };
const awaitUnit = async (env, p, ms) => { if (runnerDebug) debugAwait = { env, p, from: env?.trace?.length ?? 0, clock: null, at: Date.now() }; const w = openWindow(env); try { return await withTimeout(onClock(env, p, ms), ms); } finally { closeWindow(w); } }; // a promise the unit returned: its continuations are unit code
// A promise the unit returned, awaited as the event loop awaits it (design/world-calls.md, lane w9ab): while it is
// pending and the host's turn has drained, the world's clock moves to the next armed timer and fires what is due then
// (runTimers), so a unit awaiting `new Promise((r) => setTimeout(r, n))`, a retry's back-off or a poll's interval
// settles on the virtual clock instead of running out its wall time on every input. The timers the unit armed and did
// not await still fire after the outcome, as before. When nothing is armed and nothing moved for IDLE_TURNS turns, the
// promise waits on no world call lean answers: the run stops at once (Unsettled, ASK) naming the await site and the
// last world call. Not under the race explorer (env.scheduler holds every release itself), nor inside a firing
// (one clock at a time). LEAN_BREAK=world-clock: the wall clock alone, as before
const AWAIT_FIRES = 50, IDLE_TURNS = 8, IDLE_MS = 200;
// (lane m-hard-ask) the runner's debug channel: with LEAN_RUNNER_DEBUG set (a kept LEAN_ variable, so the bounded
// children have it too), a call that reaches its bound says on stderr what it stood on: the value awaited (its kind,
// whether it is a promise of this realm, a then member), the clock loop's turns, fires and armed timers, the trace's
// growth and its last entries. Unset: nothing is read or written (no behaviour change)
const runnerDebug = !!process.env.LEAN_RUNNER_DEBUG;
let debugAwait = null;
const debugKind = (v) => { try { const t = v === null ? 'null' : typeof v; if (t !== 'object' && t !== 'function') return t; const tag = Object.prototype.toString.call(v); return `${t} ${tag} ctor ${String(v?.constructor?.name ?? '?').slice(0, 40)} host-promise ${v instanceof Promise} then ${typeof v?.then}`; } catch (e) { return `unreadable (${String(e?.message).slice(0, 80)})`; } };
const debugTrace = (env, from) => { const tr = env?.trace ?? []; return `trace ${tr.length}${from !== undefined ? ` (+${tr.length - from})` : ''} last ${JSON.stringify(tr.slice(-6).map((t) => `${t.op} ${String(t.path).slice(0, 60)}`))}`; };
const debugSay = (what) => { process.stderr.write(`lean runner debug: ${what}\n`); };
// (runner debug) a bounded child samples its own main thread from a worker thread of its own (the inspector's
// connectToMainThread: a main thread that never yields is still sampled and stopped); every LEAN_RUNNER_DEBUG_SECONDS
// (default 20) the worker writes the self time of the 30 heaviest functions and the stacks of the 6 heaviest on fd 2
const PROFILE_WORKER = `
const { Session } = require('node:inspector'); const fs = require('node:fs'); const path = require('node:path');
const s = new Session(); s.connectToMainThread(); let round = 0;
const start = () => s.post('Profiler.enable', () => s.post('Profiler.setSamplingInterval', { interval: 1000 }, () => s.post('Profiler.start')));
const dump = () => s.post('Profiler.stop', (e, r) => {
  round++;
  if (e || !r || !r.profile) { fs.writeSync(2, 'lean runner debug: profile failed ' + (e && e.message) + '\\n'); start(); return; }
  const { nodes, samples, timeDeltas } = r.profile; const byId = new Map(nodes.map((n) => [n.id, n])); const parent = new Map();
  for (const n of nodes) for (const c of n.children || []) parent.set(c, n.id);
  const self = new Map(); samples.forEach((id, k) => self.set(id, (self.get(id) || 0) + (timeDeltas[k] || 0)));
  const name = (n) => (n.callFrame.functionName || '(anon)') + ' ' + path.basename(n.callFrame.url || '?') + ':' + (n.callFrame.lineNumber + 1);
  const fn = new Map(); for (const [id, us] of self) { const k = name(byId.get(id)); fn.set(k, (fn.get(k) || 0) + us); }
  const total = [...self.values()].reduce((a, b) => a + b, 0);
  const lines = ['lean runner debug: profile round ' + round + ' ' + Math.round(total / 1000) + ' ms sampled', ...[...fn].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, us]) => '  self ' + Math.round(us / 1000) + ' ms ' + k)];
  for (const [id, us] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 6)) { const chain = []; for (let at = id; at !== undefined && chain.length < 30; at = parent.get(at)) chain.push(name(byId.get(at))); lines.push('  stack ' + Math.round(us / 1000) + ' ms: ' + chain.join(' < ')); }
  fs.writeSync(2, lines.join('\\n') + '\\n'); start();
});
start(); setInterval(dump, (Number(process.env.LEAN_RUNNER_DEBUG_SECONDS) || 20) * 1000);
`;
export function runnerProfile() {
  if (!runnerDebug) return;
  const { Worker } = require('node:worker_threads');
  new Worker(PROFILE_WORKER, { eval: true }).unref();
}
class Unsettled extends BudgetError { constructor(m) { super(m); this.name = 'Unsettled'; } } // a harness stop every catch lets through as it lets a budget through; observeWindow reads it as a timed-out input (skipped), where a budget stop is ASK
const siteLabel = (s) => (!s ? 'an unmarked statement' : typeof s === 'object' && s.file ? `${path.basename(String(s.file))}:${s.start}${s.text ? ` \`${String(s.text).split('\n')[0].slice(0, 80)}\`` : ''}` : JSON.stringify(s).slice(0, 80)); // patch.mjs statementMarks: { file, start, end, text }
const stoppedAt = (env) => `${siteLabel(env.siteState?.current?.site)} (last world call: ${lastWorldCall(env)})`; // where a stopped input stood
const lastWorldCall = (env) => { for (let i = env.trace.length - 1; i >= 0; i--) { const t = env.trace[i]; if (t.op !== 'fire') return `${t.op} ${t.path}`; } return 'none'; };
async function onClock(env, p, ms) {
  if (!env?.timers || !p || typeof p.then !== 'function' || env.scheduler || env.clockDriving || broken('world-clock')) return p;
  let state = 0, value, error;
  Promise.resolve(p).then((v) => { state = 1; value = v; }, (e) => { state = 2; error = e; });
  const moved = () => `${env.trace.length}/${env.pending.length}/${env.timers.queue.length}/${env.computed?.length ?? 0}`;
  env.clockDriving = true;
  try {
    let idle = 0, idleSince = 0, fires = 0, mark = moved(), turns = 0;
    for (;;) {
      await new Promise((r) => setImmediate(r));
      if (runnerDebug && debugAwait) debugAwait.clock = { turns: ++turns, fires, idle, moved: moved(), armed: env.timers.queue.filter((e) => e.fired === 0).length };
      if (state) break;
      const armed = env.timers.queue.filter((e) => e.fired === 0);
      if (armed.length) {
        if (++fires > AWAIT_FIRES) throw new BudgetError(`more than ${AWAIT_FIRES} timer instants passed while the unit awaited at ${siteLabel(env.siteState?.current?.site)} (last world call: ${lastWorldCall(env)})`);
        await runTimers(env, ms, AWAIT_FIRES, { until: Math.min(...armed.map((e) => e.due)) });
        idle = 0; mark = moved(); continue;
      }
      const now = moved(); if (now !== mark) { mark = now; idle = 0; continue; }
      if (idle++ === 0) idleSince = Date.now();
      if (idle >= IDLE_TURNS) { if (Date.now() - idleSince < wallAllowance(IDLE_MS)) { await new Promise((r) => setTimeout(r, 5)); continue; } } else continue; // a fake's own host work (a file read) takes host time, never a timer: the stop waits IDLE_MS of the wall too
      const error = new Unsettled(`unsettled: the unit awaits at ${siteLabel(env.siteState?.current?.site)} a promise no world call settles (last world call: ${lastWorldCall(env)}; nothing armed)`);
      if (!broken('timeout-detail')) awaitCutDetails.set(error, { phase: 'a call', clock: 'wall',
        limitMs: wallAllowance(IDLE_MS), loadFactor, trigger: 'unsettled await' });
      throw error;
    }
  } finally { env.clockDriving = false; }
  if (state === 2) throw error;
  return value;
}
const libraryCases = (summary) => {
  const dir = process.env.LEAN_LIBRARY_CASES; if (!dir || !summary.defects.length) return;
  fs.mkdirSync(dir, { recursive: true });
  for (const d of summary.defects) { const name = `${d.op.replace(/[^A-Za-z0-9]+/g, '_')}-${crypto.createHash('sha256').update(JSON.stringify(d)).digest('hex').slice(0, 12)}.json`; fs.writeFileSync(path.join(dir, name), JSON.stringify(d, null, 1)); }
};

const COMPILE = { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, experimentalDecorators: true, emitDecoratorMetadata: false, esModuleInterop: true, importHelpers: false, strict: false, sourceMap: false, removeComments: true, jsx: ts.JsxEmit.ReactJSX, allowJs: true, moduleDetection: ts.ModuleDetectionKind.Force };

// the loader's marks: every JSX attribute value becomes `__lean_h(pos, value, file)` and every `useState(...)`
// or `x.useState(...)` call `__lean_s(pos, call, file)`, where pos is the node's position in the source; both return
// their value unchanged and record the function or the slot under that position (handlers-interp.mjs meets them with
// the static descriptors there). The positions are the source file's (metaMarks: the file's text is compiled as it is).
// (lane hs-load-rest, design/hs-load-rest.md rule J) a JSX place holds an expression only inside `{ }`: an attribute's
// value is a string, a `{ }` or an element, a child is text, a `{ }` or an element. A mark that puts a call in place of
// an expression standing there (a value site on `fallback="…"`, a probe on an element child) leaves a node the JSX
// emit rejects ("Debug Failure. Unexpected node.": the module never loaded). The last transformer of the emit puts
// such a node back inside `{ }`, the value it stands for unchanged. LEAN_BREAK=hs-jsx-places
const JSX_VALUE = new Set([ts.SyntaxKind.StringLiteral, ts.SyntaxKind.JsxExpression, ts.SyntaxKind.JsxElement, ts.SyntaxKind.JsxSelfClosingElement, ts.SyntaxKind.JsxFragment]);
const JSX_CHILD = new Set([ts.SyntaxKind.JsxText, ts.SyntaxKind.JsxExpression, ts.SyntaxKind.JsxElement, ts.SyntaxKind.JsxSelfClosingElement, ts.SyntaxKind.JsxFragment]);
const jsxPlaces = (context) => {
  const f = context.factory;
  const braced = (e) => f.createJsxExpression(undefined, e);
  const visit = (node) => {
    const n = ts.visitEachChild(node, visit, context);
    if (ts.isJsxAttribute(n) && n.initializer && !JSX_VALUE.has(n.initializer.kind)) return f.updateJsxAttribute(n, n.name, braced(n.initializer));
    if (ts.isJsxElement(n) && n.children.some((c) => !JSX_CHILD.has(c.kind))) return f.updateJsxElement(n, n.openingElement, n.children.map((c) => (JSX_CHILD.has(c.kind) ? c : braced(c))), n.closingElement);
    if (ts.isJsxFragment(n) && n.children.some((c) => !JSX_CHILD.has(c.kind))) return f.updateJsxFragment(n, n.openingFragment, n.children.map((c) => (JSX_CHILD.has(c.kind) ? c : braced(c))), n.closingFragment);
    return n;
  };
  return (sf) => ts.visitNode(sf, visit);
};
const leanMarks = (file) => (context) => {
  const f = context.factory;
  const visit = (node) => {
    if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name) && node.initializer && ts.isJsxExpression(node.initializer) && node.initializer.expression) { // an `on[A-Z]` value meets its descriptor at a fire; any other function value is keyed by its descriptor in the tree (handlers-interp.mjs keyHandlers)
      const e = node.initializer.expression;
      return f.updateJsxAttribute(node, node.name, f.updateJsxExpression(node.initializer, f.createCallExpression(f.createIdentifier('__lean_h'), undefined, [f.createNumericLiteral(e.pos), ts.visitNode(e, visit), f.createStringLiteral(file)])));
    }
    if (ts.isCallExpression(node) && ((ts.isIdentifier(node.expression) && node.expression.text === 'useState') || (ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'useState'))) {
      return f.createCallExpression(f.createIdentifier('__lean_s'), undefined, [f.createNumericLiteral(node.pos), ts.visitEachChild(node, visit, context), f.createStringLiteral(file)]);
    }
    return ts.visitEachChild(node, visit, context);
  };
  return (sf) => ts.visitNode(sf, visit);
};

// A file is compiled once per source text. Each sandbox receives its own marker.
const siteCompiles = new Map();
// the guards of a compiled file (compared.mjs comparedTable), read once, when a world search first asks for them
// the falsy values as search.mjs seenValue writes them
const FALSY_SEEN = new Set(['null', 'undefined:undefined', 'string:', 'number:0', '-0', 'number:NaN', 'boolean:false', '0n']);
// (lane w9bm, design/w9bm-world-decided.md) the meet changes of the world a recipe holds (search.mjs worldMeetChanges):
// path -> [{ keys, value }] for fake.mjs edited, else null
export const worldEditsOf = (recipe) => { const ws = recipe?.changes?.filter((c) => c.op === 'world') ?? []; if (!ws.length) return null; const m = new Map(); for (const c of ws) { if (!m.has(c.at[1])) m.set(c.at[1], []); m.get(c.at[1]).push({ keys: c.at.slice(2), value: c.value }); } return m; };
// the primitives a run's world answered at call time, each with its path and the keys inside the answer (a typed row's
// field, an element of a typed list, a receiver's field): the world leaves a meet may set. A module's own members (read
// at load) and handles are no leaf; a plain object or a list is walked a few levels down
const isPlainValue = (v) => { const p = Object.getPrototypeOf(v); return p === null || Object.getPrototypeOf(p) === null; };
// (lane hs-meet-callees) where the given objects sit in a run's inputs, by identity: [paths] (an argument's index, then
// keys), the input walked a few levels down as the search's changes walk it; an object the inputs do not hold is left out
export function inputPathsOf(inputs, objs, maxDepth = 6) {
  if (!objs.length || !Array.isArray(inputs)) return [];
  const want = new Set(objs), out = [], seen = new Set();
  const walk = (v, at, d) => {
    if (!v || typeof v !== 'object' || v.__isFake || seen.has(v) || d > maxDepth || out.length >= objs.length) return;
    seen.add(v);
    if (want.has(v)) out.push(at);
    if (Array.isArray(v)) { v.slice(0, 8).forEach((x, i) => walk(x, [...at, i], d + 1)); return; }
    if (!isPlainValue(v)) return;
    for (const k of Object.keys(v).slice(0, 32)) walk(v[k], [...at, k], d + 1);
  };
  inputs.forEach((x, i) => walk(x, [i], 0));
  return out;
}
// (lane hs-meet-callees, design/hs-meet-callees.md) the input lists a run's gated loops (search.mjs meetTable 'loop') ran
// over empty or absent: an empty list by its identity; when a loop ran over nothing, each argument `o.k` a meet span
// handed (meetTable 'held') whose `o` is an input object that lacks `k` or holds it empty (an own data property only:
// no getter runs). The search grows each by one element (changesOf `grows`)
export function growsOf(side) {
  const st = side.env.siteState, out = inputPathsOf(side.inputs, st.empties ?? []);
  if (!(st.empties?.length || st.absentLoops)) return out;
  for (const { o, k, member } of st.held ?? []) {
    if (member || !isPlainValue(o)) continue; // (list-receivers) a name a callback unpacks is a member of an element, no list
    const d = Object.getOwnPropertyDescriptor(o, k);
    if (d && !('value' in d)) continue;
    const x = d?.value;
    if (x !== undefined && x !== null && !(Array.isArray(x) && x.length === 0)) continue;
    const [at] = inputPathsOf(side.inputs, [o]);
    if (at && out.length < 8 && !out.some((p) => JSON.stringify(p) === JSON.stringify([...at, k]))) out.push([...at, k]);
  }
  return out;
}
// (lane hs-meet-callees) an argument `o.k` a meet span handed (meetTable 'held') whose `o` is an input object without
// `k`, while a gate compared an absent value (a pair whose own side is undefined): the key set to the gate's other
// values, at most MEET_ABSENT, in the meets' tier (the input's declared type may not name the key: a schema's inferred row)
const MEET_ABSENT = 3;
// (design/primitive-receivers.md) a text, a number or a boolean holds no member `key`, of its own or of its kind
// (`'abc'.gained`; `'abc'.length` and `(5).toFixed` are held): a read of it gives undefined on every run; no getter runs
export const primLacks = (v, key) => { if (typeof v !== 'string' && typeof v !== 'number' && typeof v !== 'boolean') return false; const o = Object(v); return !Object.hasOwn(o, key) && !(key in Object.getPrototypeOf(o)); };
const PRIM_PLACES = 2; // the places of one primitive that take a record: the latest answers that hold it
// (design/clock-boundary.md) a number the program parsed from a date text, written back as a text the same parser reads
// to that number (ISO 8601, UTC, milliseconds); null for a number no date holds
const timeText = (n) => (Number.isInteger(n) && Math.abs(n) <= 8.64e15 ? new Date(n).toISOString() : null);
// (the lead, design/list-receivers.md) a plain record of the inputs that a list method with a callback was called on
// (run.mjs siteState.mw): the place takes a list of one empty record, in the meets' tier, marked as a repair (a run it
// takes further is climbed: the element's members are met next). LEAN_BREAK=list-receivers: none
export function listedMeetChanges(side) {
  if (broken('list-receivers')) return [];
  const out = [];
  for (const o of side.env.siteState.listed ?? []) { const [at] = inputPathsOf(side.inputs, [o]); if (at && out.length < MEET_ABSENT) out.push({ at, op: 'set', value: [{}], tier: MEET_TIER, unblock: true, repair: 'list' }); }
  for (const { o, k } of side.env.siteState.listedAbsent ?? []) { if (o[k] !== undefined && o[k] !== null) continue; const [at] = inputPathsOf(side.inputs, [o]); if (at && out.length < MEET_ABSENT && !out.some((c) => JSON.stringify(c.at) === JSON.stringify([...at, k]))) out.push({ at: [...at, k], op: 'set', value: [{}], tier: MEET_TIER, unblock: true, repair: 'list' }); } // ("The absent receiver") the member a list method was called on, absent on a record of the inputs
  return out;
}
export function absentMeetChanges(side, pairs) {
  const truth = truthReceiverChanges(side); // (design/truth-receivers.md) no compare needed: the truth test read the member
  const bs = []; for (const m of pairs) if (m.a === undefined && m.at === undefined && !m.empty) for (const b of m.bs) if (b !== null && b !== undefined && !bs.some((x) => Object.is(x, b))) bs.push(b);
  const joins = []; for (const m of pairs) if (m.absentKey && m.at === undefined && m.a !== undefined && m.a !== null && !bs.some((x) => Object.is(x, m.a)) && !joins.some((x) => Object.is(x, m.a))) joins.push(m.a); bs.unshift(...joins.slice(0, MEET_ABSENT)); // the looked-up values first: they are the join's own // (the lead, design/past-reach.md "An absent key") the mirror: a lookup by a value misses a collection that holds an absent key (search.mjs meetPairOf absentKey; LEAN_BREAK=absent-key-join there)
  if (!bs.length) return truth;
  const out = [];
  for (const { o, k } of side.env.siteState.held ?? []) {
    if (!isPlainValue(o) || Object.hasOwn(o, k)) continue;
    const [at] = inputPathsOf(side.inputs, [o]);
    if (!at && !broken('copy-source')) { // (design/copy-source.md) a copy no input holds: the member of the value it spread, a handle's member at its path, an input object's at its place
      let s = side.env.siteState.copies?.get(o), n = 0; while (s && n++ < 3 && !s.__isFake && side.env.siteState.copies?.has(s) && !Object.hasOwn(s, k)) s = side.env.siteState.copies.get(s);
      const sat = s && !s.__isFake && isPlainValue(s) && !Object.hasOwn(s, k) ? inputPathsOf(side.inputs, [s])[0] : null;
      // a spread copies own keys only: the place of the source the world answered (a handle's path, or the path whose
      // answer it is) takes a plain record holding the member, with the primitives the source held
      const wp = !s ? null : s.__isFake === true ? String(s.__fakePath) : isPlainValue(s) && !sat ? (() => { for (const [p, v] of side.env.cache) if (v === s && typeof p === 'string' && !(p.startsWith('module:') && !p.includes('('))) return p; return null; })() : null;
      const held = {}; if (s && !s.__isFake && isPlainValue(s)) for (const kk of Object.keys(s).slice(0, 16)) { const v = s[kk]; if (v === null || ['string', 'number', 'boolean'].includes(typeof v)) held[kk] = v; }
      if (wp) for (const b of bs.slice(0, MEET_ABSENT)) if (b === null || ['string', 'number', 'boolean'].includes(typeof b)) out.push({ at: ['world', wp], op: 'world-kind', value: `lit:${JSON.stringify({ ...held, [k]: b })}`, tier: MEET_TIER, meet: true, copy: true });
      if (wp) continue;
      if (sat) for (const b of bs.slice(0, MEET_ABSENT)) out.push({ at: [...sat, k], op: 'set', value: b, tier: MEET_TIER, meet: true, copy: true });
      continue;
    }
    if (at) for (const b of bs.slice(0, MEET_ABSENT)) out.push({ at: [...at, k], op: 'set', value: b, tier: MEET_TIER, meet: true, ...(joins.some((x) => Object.is(x, b)) ? { join: true } : {}) }); // join (design/past-reach.md "An absent key"): the value a later lookup looked up
  }
  // (design/primitive-receivers.md) a member a compare reads on a primitive (`o.k`, `o` a text, a number, a boolean:
  // siteState.heldPrims) that the world answered whole from its untyped menu, or that a meet set there: the primitive
  // holds no such member, so the gate compared an absent value, and the read says the unit takes the answer for an
  // object. The place of that answer (found by value among the run's untyped answers, as a meet places a value; the
  // latest PRIM_PLACES) takes the object kind of the world's menu (search.mjs KIND_SETS.object: a handle whose members
  // and calls are answers of the world), once, climbed, as a kind test of an object gives it. The member is then an
  // answer a meet sets at its own path and a hunk proposal is placed at. No declared type is there to break: the
  // untyped menu admits the kind. LEAN_BREAK=primitive-receivers: none
  const prim = [];
  if (!broken('primitive-receivers') && side.env.untyped) {
    const done = [];
    for (const { v } of side.env.siteState.heldPrims ?? []) {
      if (done.some((x) => Object.is(x, v))) continue;
      done.push(v);
      const places = [];
      for (const [p, x] of side.env.cache) if (typeof p === 'string' && side.env.untyped.has(p) && Object.is(x, v)) places.push(p);
      for (const p of places.slice(-PRIM_PLACES).reverse()) prim.push({ at: ['world', p], op: 'world-kind', value: KIND_SETS.object, tier: MEET_TIER + 1, meet: true, climb: true, once: true, receiver: true });
    }
  }
  return [...out.slice(0, 2 * MEET_ABSENT), ...prim.slice(0, 2 * MEET_ABSENT), ...truth.filter((c) => !prim.some((x) => x.at[1] === c.at[1]))];
}
// (design/truth-receivers.md) a member a truth test reads on a text, a number, a boolean or a list the world answered
// from its untyped menu (siteState.truthPrims, run.mjs mu): the value holds no such member, so the test reads it
// absent on every run and the code it guards never runs; the read says the unit takes the answer for an object. The
// place of that answer (by value among the run's untyped answers, the latest PRIM_PLACES) takes the object kind of the
// world's menu (KIND_SETS.object: a handle whose members are answers of the world), once, climbed, as
// design/primitive-receivers.md gives it for a compare's member. LEAN_BREAK=truth-receivers: none
export function truthReceiverChanges(side) { // (design/truth-receivers.md "The writer uses the truth changes") a second caller: new-unit.mjs searchMeets keep
  if (broken('truth-receivers') || !side.env.untyped) return [];
  const out = [], done = [];
  for (const { v } of side.env.siteState.truthPrims ?? []) {
    if (done.some((x) => Object.is(x, v))) continue;
    done.push(v);
    const places = [];
    for (const [p, x] of side.env.cache) if (typeof p === 'string' && side.env.untyped.has(p) && Object.is(x, v)) places.push(p);
    for (const p of places.slice(-PRIM_PLACES).reverse()) if (!out.some((c) => c.at[1] === p)) out.push({ at: ['world', p], op: 'world-kind', value: KIND_SETS.object, tier: MEET_TIER + 1, meet: true, climb: true, once: true, receiver: true });
  }
  // (design/truth-receivers.md "A member the world answered falsy") a member of a handle that the truth test read and
  // the untyped menu answered falsy (null, undefined, false, 0, an empty text, siteState.truthAnswers): its own path
  // takes the object kind, so the code the test guards runs. LEAN_BREAK=truth-answers: none
  if (!broken('truth-answers')) for (const p of side.env.siteState.truthAnswers ?? []) if (side.env.untyped.has(p) && !out.some((c) => c.at[1] === p)) out.push({ at: ['world', p], op: 'world-kind', value: KIND_SETS.object, tier: MEET_TIER + 1, meet: true, climb: true, once: true, receiver: true });
  // (design/truth-receivers.md "The other way") a member the truth test read truthy (siteState.truthFalsy) takes a falsy
  // answer: an untyped handle's member `undefined`, a typed boolean `false` (the other value its type admits).
  // LEAN_BREAK=truth-falsy: none
  if (!broken('truth-falsy')) for (const at of side.env.siteState.truthFalsy ?? []) if (!out.some((c) => JSON.stringify(c.at) === JSON.stringify(['world', ...at]))) out.push({ at: ['world', ...at], op: 'world', value: at.length === 1 ? undefined : false, tier: MEET_TIER + 1, meet: true, climb: true });
  return out.slice(0, 2 * MEET_ABSENT);
}
// (the lead, design/collection-holds.md) the changes of a run's lookups that no element could meet (search.mjs
// meetPairOf `holds`): the collection, where the world answered it (an answer itself, a field of a plain answer, a Map's
// value: found by identity), takes the looked-up object: `{ at: ['world', path, ...keys], op: 'world', value: { $holds:
// HOLDS_MARK + ref }`, applied by fake.mjs edited. A collection the program built itself is in no answer: no change.
// LEAN_BREAK=collection-holds: none
const HOLDS_PER_RUN = 4, HOLDS_WALK = 3000;
// the change's value is a string (the search tells its changes apart by value, with Object.is): the mark, then the path
export const HOLDS_MARK = '\u0000holds:';
const ownOf = (side) => { try { const r = side?.state?.receiver ?? side?.unit?.receiver; return typeof r?.__own === 'function' ? r.__own() : null; } catch { return null; } };
// (p-reach-guards, q-unreached; design/own-deref-unblock.md) a run stopped at `Cannot read properties of null (reading
// 'k')` on a field of the receiver the constructor left null (`this.gl = null`, set by an init() the unit does not run):
// the receiver's fields the unit reads `k` on (search.mjs ownDerefReads: `this.f.k`, or a local it binds from the
// receiver, `const { f } = this; f.k`) that hold null or undefined take a handle before the call (`{ at: ['world',
// 'this', f], op: 'world', value: OWN_HANDLE_MARK }`, pickUnit handOwn), in the unblock moves' tier, OWN_DEREF_PER_RUN
// at most. LEAN_BREAK=own-deref-unblock: none
export const OWN_HANDLE_MARK = '\u0000own-handle';
const OWN_DEREF_PER_RUN = 3;
// A field the constructor did not set is the world's answer at `this.<f>` (a typed one, `?Nodes`, may be null and is no
// entry of `answered`, so the unblock moves never reach it): the same mark as a world edit at that path (fake.mjs edited).
export function ownDerefFields(own, member, reads, read = null) { // reads: the plan's { member: [field] }; read: the side's answers by path (env.cache): a field the run read at `this.<f>` and found null
  if (!member || !reads || broken('own-deref-unblock')) return [];
  const out = [];
  for (const f of Object.hasOwn(reads, member) ? reads[member] : []) {
    if (out.length >= OWN_DEREF_PER_RUN) break;
    const mine = !!own && typeof own === 'object' && Object.prototype.hasOwnProperty.call(own, f);
    if (mine ? own[f] !== null && own[f] !== undefined : !(read && read.has(`this.${f}`) && (read.get(`this.${f}`) === null || read.get(`this.${f}`) === undefined))) continue;
    if (!out.some((x) => x.f === f)) out.push({ f, own: mine });
  }
  return out;
}
export const ownDerefChanges = (fields) => (fields ?? []).map(({ f, own }) => (own ? { at: ['world', 'this', f], op: 'world', value: OWN_HANDLE_MARK, tier: MEET_TIER, unblock: true } : { at: ['world', `this.${f}`], op: 'world', value: OWN_HANDLE_MARK, tier: MEET_TIER, unblock: true }));
export function holdsChanges(env, pairs, own = null) {
  const inRef = (o) => { const at = broken('input-holds') ? null : inputPathsOf(env.inputsNow ?? [], [o])[0]; return at ? `in:${JSON.stringify(at)}` : null; }; // (design/member-holds.md) an input object by its place
  // (the lead, design/answer-holds.md) a plain object an answer of the world gave (no handle, no input): the place whose
  // answer it is; a module's own table is no such place (as the walk below reads none). LEAN_BREAK=answer-holds: no name
  const answerRef = (o) => { if (broken('answer-holds') || !o || typeof o !== 'object') return null; for (const [p, v] of env.cache) if (v === o && typeof p === 'string' && !(p.startsWith('module:') && !p.includes('('))) return p; return null; };
  const want = (pairs ?? []).filter((m) => m && m.holds && (typeof m.ref === 'string' || Object.hasOwn(m, 'lit') || m.obj)).map((m) => (typeof m.ref === 'string' ? m : m.obj ? { ...m, ref: inRef(m.obj) ?? answerRef(m.obj) } : { ...m, ref: `lit:${JSON.stringify(m.lit)}` })).filter((m) => m.ref); // a primitive travels in the change as its literal
  if (!want.length || broken('collection-holds')) return [];
  const out = [], seen = new Set();
  const found = (p, keys, v) => { for (const m of want) if (m.holds === v && out.length < HOLDS_PER_RUN) { const k = JSON.stringify([p, keys, m.ref]); if (!seen.has(k)) { seen.add(k); out.push({ at: ['world', p, ...keys], op: 'world', value: HOLDS_MARK + m.ref, tier: MEET_TIER + 1, meet: true }); } } };
  let visited = 0; // a bound on the walk: the world's answers can be large (a parsed tree, a module's table)
  const walk = (p, keys, v, d) => {
    if (!v || typeof v !== 'object' || v.__isFake || d > 3 || ++visited > HOLDS_WALK || out.length >= HOLDS_PER_RUN) return;
    const tag = Object.prototype.toString.call(v);
    if (tag === '[object Set]' || tag === '[object Map]' || tag === '[object WeakMap]' || tag === '[object WeakSet]' || Array.isArray(v)) found(p, keys, v);
    if (tag === '[object Map]' && (broken('snapshot-brand') || utilTypes.isMap(v))) { let n = 0; for (const [k, x] of Map.prototype.entries.call(v)) { if (n++ >= 8) break; if (k === null || ['string', 'number', 'boolean'].includes(typeof k)) walk(p, [...keys, { map: k }], x, d + 1); } return; }
    if (Array.isArray(v)) { v.slice(0, 8).forEach((x, i) => walk(p, [...keys, i], x, d + 1)); return; }
    if (tag === '[object Set]' || !isPlainValue(v)) return;
    for (const k of Object.keys(v).slice(0, 24)) walk(p, [...keys, k], v[k], d + 1);
  };
  for (const [p, v] of env.cache) { if (typeof p !== 'string' || (p.startsWith('module:') && !p.includes('('))) continue; walk(p, [], v, 0); }
  // a field the receiver's own constructor built (constructedReceiver keeps it real): the same change, at `this.<field>`,
  // applied on the receiver before the call (unit handle, holdOwn)
  if (own && typeof own === 'object') for (const k of Object.keys(own).slice(0, 48)) { const v = own[k]; if (v && typeof v === 'object' && !v.__isFake) found('this', [k], v); }
  return out;
}
export function worldLeavesOf(env, max = 400) {
  const out = [];
  const walk = (p, keys, v, d) => {
    if (out.length >= max) return;
    if (v === null || ['string', 'number', 'boolean'].includes(typeof v)) { out.push({ path: p, keys, value: v }); return; }
    if (d >= 4 || !v || typeof v !== 'object' || v.__isFake) return;
    if (Array.isArray(v)) { v.slice(0, 8).forEach((x, i) => walk(p, [...keys, i], x, d + 1)); return; }
    // (lane hs-member-search, design/hs-member-search.md) a Map the world answered (a receiver's map of records, a store's
    // rows): the primitives inside its first entries are leaves too, each keyed by its entry's primitive key (`{ map: k }`,
    // fake.mjs edited steps into it). LEAN_BREAK=hs-member-search-map-leaves: a Map is no holder of leaves, as before
    if (isMapValue(v)) { if (broken('hs-member-search-map-leaves')) return; let n = 0; for (const [k, x] of Map.prototype.entries.call(v)) { if (n++ >= 8) break; if (k === null || ['string', 'number', 'boolean'].includes(typeof k)) walk(p, [...keys, { map: k }], x, d + 1); } return; }
    if (!isPlainValue(v)) return;
    for (const k of Object.keys(v).slice(0, 24)) walk(p, [...keys, k], v[k], d + 1);
  };
  for (const [p, v] of env.cache) { if (typeof p !== 'string' || (p.startsWith('module:') && !p.includes('('))) continue; walk(p, [], v, 0); }
  // (lane m-hard-ask-shape-gaps) a path the world answered with undefined (the untyped menu's undefined, a module cell no
  // code has set) is a leaf too, after every other leaf so none of those is crowded out: a comparison of that read
  // with a value the unit holds records a pair `{ a: undefined, bs: [value] }` (search.mjs meetPairOf), and without the
  // leaf no answer takes the value (worldMeetChanges admits it only at a varied path, as for any untyped leaf).
  // Only the answer itself, never an absent member inside a value. LEAN_BREAK=undefined-leaf: none, as before
  if (!broken('undefined-leaf')) for (const [p, v] of env.cache) { if (out.length >= max) break; if (v === undefined && typeof p === 'string' && !(p.startsWith('module:') && !p.includes('('))) out.push({ path: p, keys: [], value: undefined }); }
  return out;
}
const isMapValue = (v) => { try { return Object.prototype.toString.call(v) === '[object Map]'; } catch { return false; } }; // a Map of any realm
// (lane hs-typed, design/hs-typed-lists.md) the lists of primitives a run's world answered at call time, empty ones
// too, each with its path, the keys inside the answer, its first elements and the element's declared shape when the
// answer was typed (fake.mjs typedSpecs; `any`: the untyped menu's empty list): the lists search.mjs worldListChanges
// moves. Walked as worldLeavesOf walks; a list that is a call's answer itself first (what the unit asked for), then the
// shallower ones, and among those the latest answered first (the nearest the changed code, as the world moves go)
const listPrimitive = (x) => x === null || ['string', 'number', 'boolean'].includes(typeof x);
export function worldListsOf(env, max = 8) {
  const out = [], defs = env.shapes?.defs ?? {};
  const walk = (p, keys, v, s, d) => {
    if (out.length >= 64 || d >= 4 || !v || typeof v !== 'object' || v.__isFake) return;
    if (Array.isArray(v)) {
      const of = s ? elementOf(s, defs) : null;
      if (v.every(listPrimitive) && (v.length || of || (!keys.length && env.untyped?.has(p)))) { out.push({ path: p, keys, value: v.slice(0, 8), of, ...(!s && !keys.length && env.untyped?.has(p) ? { any: true } : {}) }); return; }
      v.slice(0, 8).forEach((x, i) => walk(p, [...keys, i], x, of, d + 1)); return;
    }
    if (!isPlainValue(v)) return;
    for (const k of Object.keys(v).slice(0, 24)) walk(p, [...keys, k], v[k], s ? fieldOf(s, k, defs) : null, d + 1);
  };
  // (lane m-hard-ask, design/call-answers-first.md) a list the unit's own call answered ranks before one lean's drives
  // answered after the call (env.callEndAt: the world cache's size when the call's observation ended, before the drives):
  // the drives' answers are the latest, and before, they led the kept lists and pushed the unit's own out of the search's
  // budget whenever a drive ran further. LEAN_BREAK=call-answers-first: one order for all, the latest first, as before
  const mark = broken('call-answers-first') || !Number.isInteger(env.callEndAt) ? Infinity : env.callEndAt;
  let pos = 0, late = false;
  const lateOf = new Map();
  for (const [p, v] of env.cache) { late = pos++ >= mark; if (typeof p !== 'string' || (p.startsWith('module:') && !p.includes('('))) continue; const n0 = out.length; walk(p, [], v, env.typedSpecs?.get(p) ?? null, 0); for (let j = n0; j < out.length; j++) lateOf.set(out[j], late); }
  const ranked = out.map((l, i) => ({ l, i, late: lateOf.get(l) ? 1 : 0 })).sort((x, y) => x.late - y.late || x.l.keys.length - y.l.keys.length || y.i - x.i).map((x) => x.l);
  // (design/used-lists.md) a list past the cap that a statement past a reached target reads (search.mjs usedListAt) is
  // kept too, marked `past`: its moves are offered only at that read past reach (searchInputs listFor), so the search
  // before reach is as before. A run with many answers lost an early answer's list the later loop reads, and that list
  // never got a move. LEAN_BREAK=used-lists: the cap alone, as before
  const more = ranked.slice(max).filter((l) => usedListAt(l.path, l.keys)).slice(0, max).map((l) => ({ ...l, past: true }));
  return [...ranked.slice(0, max), ...more];
}
const comparedOfFile = (abs) => { const c = siteCompiles.get(abs); return c ? (c.compared ??= comparedTable(c.src, abs)) : null; };
// the class-field emit mode is the file's own (common.mjs fileClassFieldsDefine, the rule lane A reads from its program):
// its project's, the run's --project, or lean's single-file options under --no-project
let fieldsProject = true;
export const setFieldsProject = (p) => { fieldsProject = p; }; // a caller that loads files itself (conformance/node-side.mjs): the run's project, as runPair sets it
// the branch probes of the input search (search.mjs branchMarks): the files of the pair under search, by absolute path,
// each with its branch table and its side's tag; null when no search runs (LEAN_SEARCH, --search), and then nothing changes
let probes = null;
export const setProbes = (m) => { probes = m; calleeProbes = null; };
// (lane hs-meet-callees, design/hs-meet-callees.md) the meet probes of the files the changed functions' callees live in
// (search.mjs calleeSpans): abs -> { meets }, the pair's own entries, so each such file compiles once per pair; only
// while `probes` is set. A callee's file is no file of the pair: its module state and its other probes are as before
let calleeProbes = null;
// the loader's resolution of an import to a file of code inside the root (sandbox `req`): a relative path, else the
// repository's own map (repo-map.mjs repositoryModule: a `paths` alias, node core's `internal/*`); null for a package
function codeFileOf(fromAbs, spec) {
  const root = findRoot(fromAbs), real = (f) => { try { return fs.realpathSync(f); } catch { return null; } }, top = root && real(root);
  const inside = (f) => { if (!top) return true; const r = real(f); return !!r && (r === top || r.startsWith(top + path.sep)); };
  const r = spec.startsWith('.') ? resolveRelative(fromAbs, spec) : repositoryModule(fromAbs, spec, inside)?.file ?? null;
  return r && !/\.json$/i.test(r) && !/[\\/]node_modules[\\/]/.test(r) && inside(r) ? r : null;
}
// the files the loader reads from memory instead of the disk (design/w9cw-hunk-witnesses.md): the candidate with one hunk
// reverted, by the absolute path it is loaded as (a sibling of the candidate, so its imports and project resolve as the
// candidate's); the lane B worker may not write files
const virtualFiles = new Map(); // a candidate-only run's probes (new-unit.mjs newUnitProbes): the NEW path's reach, the same hooks
// the files whose call sites lane B records for the callee facts (callee-trace.mjs): the pair's two files while runPair runs
let factFiles = new Set();
// (lane m-hard-survivors-parity-cost, design/hunk-search.md) a reverted candidate (a virtual sibling with one hunk put back)
// is marked as the candidate is while it runs: one emit path for the two sides a reversion compares. LEAN_BREAK=revert-marks
const markReverted = (abs) => { if (broken('revert-marks') || factFiles.has(abs)) return false; factFiles = new Set([...factFiles, abs]); return true; };
const unmarkReverted = (abs, added) => { if (added) { const s = new Set(factFiles); s.delete(abs); factFiles = s; } };
// (lane w9bm, design/w9bm-world-decided.md) the module's state cells: an exported top-level `let` or `var` that starts
// absent (no initialiser, null, undefined, void 0) and that a function of the module assigns: the current effect, the
// active batch, the context a setter installs while the program runs. Syntax only. At a call the cell holds what the
// program set before it, which lane B does not know: the world answers it (sandbox load, below)
// (lane m-reach, design/m-reach-flags.md) `false` joins the absent starts: an exported flag a function of its module raises
// (`export let async_mode = false; export function enable() { async_mode = true }`) is what the program's start-up set, as
// a static field that starts false is (hs-hard-reach). LEAN_BREAK=m-reach-false-state: a flag that starts false stays as loaded
export function stateCellsOf(sf) {
  const absent = (e) => !e || e.kind === ts.SyntaxKind.NullKeyword || (ts.isIdentifier(e) && e.text === 'undefined') || ts.isVoidExpression(e) || (e.kind === ts.SyntaxKind.FalseKeyword && !broken('m-reach-false-state'));
  const cells = new Set();
  for (const st of sf.statements) {
    if (!ts.isVariableStatement(st) || !st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) || (st.declarationList.flags & ts.NodeFlags.Const)) continue;
    for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name) && absent(d.initializer)) cells.add(d.name.text);
  }
  if (!cells.size) return [];
  const assigned = new Set();
  const walk = (n, inFn) => {
    if (inFn && ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment && ts.isIdentifier(n.left) && cells.has(n.left.text)) assigned.add(n.left.text);
    ts.forEachChild(n, (c) => walk(c, inFn || ts.isFunctionLike(n)));
  };
  walk(sf, false);
  return [...assigned];
}
// (lane hs-hard-reach, design/hs-hard-reach.md) a class's state cells: a static field of a top-level class that starts
// absent (no initialiser, null, undefined, void 0) or `false`, not readonly, that a function of the module assigns
// (`C.f = …`, `C.f ??= …`, `this.f = …` in the class's own code): the instance a singleton's getter builds once, the flag
// a start-up raises. Syntax only. At a call it holds what the program's start-up set, which lane B does not know: the
// world answers it (sandbox load, beside the module's state cells). [{ cls, field }]
export function staticCellsOf(sf) {
  const unset = (e) => !e || e.kind === ts.SyntaxKind.NullKeyword || e.kind === ts.SyntaxKind.FalseKeyword || (ts.isIdentifier(e) && e.text === 'undefined') || ts.isVoidExpression(e);
  const has = (m, k) => !!m.modifiers?.some((x) => x.kind === k);
  const cells = new Map();
  for (const st of sf.statements) {
    if (!ts.isClassDeclaration(st) || !st.name) continue;
    for (const m of st.members) if (ts.isPropertyDeclaration(m) && ts.isIdentifier(m.name) && has(m, ts.SyntaxKind.StaticKeyword) && !has(m, ts.SyntaxKind.ReadonlyKeyword) && !has(m, ts.SyntaxKind.DeclareKeyword) && unset(m.initializer)) cells.set(`${st.name.text}.${m.name.text}`, { cls: st.name.text, field: m.name.text });
  }
  if (!cells.size) return [];
  const assigned = new Set();
  const keyOf = (e, self) => { while (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e)) e = e.expression; if (!ts.isPropertyAccessExpression(e) || !ts.isIdentifier(e.name)) return null; const h = e.expression; return h.kind === ts.SyntaxKind.ThisKeyword ? (self ? `${self}.${e.name.text}` : null) : ts.isIdentifier(h) ? `${h.text}.${e.name.text}` : null; };
  // `self`: the class whose constructor `this` is where the walk stands (its static methods, accessors and blocks; an
  // arrow keeps it, any other function or an instance member binds its own `this`)
  const walk = (n, inFn, cls, self) => {
    if (inFn && ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment) { const k = keyOf(n.left, self); if (k && cells.has(k)) assigned.add(k); }
    const own = ts.isClassLike(n) ? (n.name ? n.name.text : null) : cls;
    const next = (c) => (ts.isClassLike(n) ? (c.modifiers?.some((x) => x.kind === ts.SyntaxKind.StaticKeyword) || ts.isClassStaticBlockDeclaration(c) ? own : null) : ts.isFunctionLike(c) && !ts.isArrowFunction(c) ? null : self);
    ts.forEachChild(n, (c) => walk(c, inFn || ts.isFunctionLike(n) || ts.isClassStaticBlockDeclaration(n), own, next(c)));
  };
  walk(sf, false, null, null);
  return [...assigned].map((k) => cells.get(k));
}
// (lane hs-other, design/hs-other-load-init.md) a module binding whose initialiser may throw while the module loads (it
// makes a call, outside a function of its own): `const x = init;` becomes `let x; try { x = init; } catch (e) { if
// (!state.loadInit) throw e; x = state.loadInit(file, "x", e); }`, the throw handed to the loader (sandbox loadInit),
// which answers the binding in the unit's own module and throws it again everywhere else. Only a module's own top-level
// statements, never an exported one (the emit's exports keep their form), never an initialiser that is a function or a
// class (its name is the binding's) or that awaits. Last of the transforms, so every mark inside the initialiser stays
// (lane m-reach-list-export, design/list-export-init.md) a rewritten binding that the module exports later by a list
// (`const M = make(); export { M }`, `export { M as N }`, `export { M as default }`) stays exported: TypeScript's CommonJS
// emit hangs `exports.M = M` on the declaration it read, and the rewritten statements are new nodes it does not hang it
// on, so every importer read undefined (a model, a router, an upload middleware made by a call and exported in a list).
// After the binding's assignments the rewrite writes `exports.<name> = M` for each name the lists give it. A later
// `export default M` is its own statement in the emit and kept as it was; a re-export (`export { M } from './m'`) names no
// binding of this module. LEAN_BREAK=list-export-init: the rewrite as before, the listed bindings unexported
const listedExports = (sf) => {
  const out = new Map();
  if (broken('list-export-init')) return out;
  for (const st of sf.statements) {
    if (!ts.isExportDeclaration(st) || st.moduleSpecifier || st.isTypeOnly || !st.exportClause || !ts.isNamedExports(st.exportClause)) continue;
    for (const e of st.exportClause.elements) {
      if (e.isTypeOnly) continue;
      const local = (e.propertyName ?? e.name).text, as = e.name.text;
      if (!out.has(local)) out.set(local, []);
      out.get(local).push(as);
    }
  }
  return out;
};
const initMarks = (file, stateName, errName) => (context) => {
  const f = context.factory;
  let listed = new Map();
  const makesCall = (n) => { let hit = false; const w = (x) => { if (hit) return; if (ts.isFunctionLike(x) || ts.isClassLike(x)) return; if (ts.isAwaitExpression(x) || ts.isYieldExpression(x)) { hit = 'await'; return; } if (ts.isCallExpression(x) || ts.isNewExpression(x) || ts.isTaggedTemplateExpression(x)) hit = hit || true; ts.forEachChild(x, w); }; w(n); return hit === true; };
  const named = (e) => { let x = e; while (ts.isParenthesizedExpression(x) || ts.isAsExpression(x) || ts.isSatisfiesExpression?.(x) || ts.isTypeAssertionExpression(x) || ts.isNonNullExpression(x)) x = x.expression; return ts.isFunctionLike(x) || ts.isClassLike(x); };
  const wrap = (st) => {
    const list = st.declarationList, flags = list.flags;
    const kind = flags & ts.NodeFlags.BlockScoped; // Let, Const, or a `using` kind (AwaitUsing holds Const's bit)
    if (st.modifiers?.length || (kind !== 0 && kind !== ts.NodeFlags.Let && kind !== ts.NodeFlags.Const)) return null; // `export`, `declare`; a `using` binding's disposal is its own
    const ds = list.declarations;
    if (!ds.length || !ds.every((d) => ts.isIdentifier(d.name)) || !ds.some((d) => d.initializer && !named(d.initializer) && makesCall(d.initializer))) return null;
    const decl = f.createVariableStatement(undefined, f.createVariableDeclarationList(ds.map((d) => f.createVariableDeclaration(d.name.text)), kind ? ts.NodeFlags.Let : ts.NodeFlags.None)); // a const is a let assigned once: its dead zone ends where it did
    const sets = ds.filter((d) => d.initializer).map((d) => {
      const assign = f.createExpressionStatement(f.createAssignment(f.createIdentifier(d.name.text), d.initializer));
      if (named(d.initializer) || !makesCall(d.initializer)) return assign;
      const state = f.createIdentifier(stateName), hook = f.createPropertyAccessExpression(state, 'loadInit');
      return f.createTryStatement(f.createBlock([assign], true), f.createCatchClause(errName, f.createBlock([
        f.createIfStatement(f.createPrefixUnaryExpression(ts.SyntaxKind.ExclamationToken, f.createParenthesizedExpression(f.createLogicalAnd(state, hook))), f.createThrowStatement(f.createIdentifier(errName))),
        f.createExpressionStatement(f.createAssignment(f.createIdentifier(d.name.text), f.createCallExpression(f.createPropertyAccessExpression(f.createIdentifier(stateName), 'loadInit'), undefined, [f.createStringLiteral(file), f.createStringLiteral(d.name.text), f.createIdentifier(errName)]))),
      ], true)), undefined);
    });
    const exported = ds.flatMap((d) => (listed.get(d.name.text) ?? []).map((as) => f.createExpressionStatement(f.createAssignment(
      /^[A-Za-z_$][\w$]*$/.test(as) ? f.createPropertyAccessExpression(f.createIdentifier('exports'), as) : f.createElementAccessExpression(f.createIdentifier('exports'), f.createStringLiteral(as)),
      f.createIdentifier(d.name.text)))));
    return [decl, ...sets, ...exported];
  };
  return (sf) => { if (!ts.isSourceFile(sf)) return sf; listed = listedExports(sf); return f.updateSourceFile(sf, sf.statements.flatMap((st) => (ts.isVariableStatement(st) ? wrap(st) ?? [st] : [st]))); };
};
// (the lead, design/hs-meta-node.md) a script's `import.meta` under the loader's CommonJS emit, as a transform of the
// tree and never an edit of the text: `import.meta.url` is the file's URL (`metaUrl`), any other `import.meta` an empty
// object. The loader used to rewrite the text before it was parsed (src.replace), so the text it compiled was longer
// than the file by the length of the file's path, and every position another reader took from the file itself (the
// search's branch, value, read and meet probes, the compared table, the JSX marks) pointed that many characters early
// in it. A probe whose shifted position met a node of its own kind marked the wrong node: at one path length a value
// probe of a read of `i` met the `i` of `for (let i = 0; ...)`, the emit was `for (let __lean_site.v(...) = 0; ...)`
// and the side's load failed (`Unexpected token '.'`: pair esm_extension_emit under a 62-character folder, and the
// hard set's typescript-go#4030~h1 once in nine runs, its checkout's path one of many lengths); at the others the
// probe met nothing and was dropped. Last of the transforms: a mark that wraps the node keeps it, and this replaces it
// inside the mark. LEAN_BREAK=meta-as-node: the text is rewritten, as before
// (lane hs-cov-load, design/hs-cov-load.md rule M) `import.meta.filename` and `import.meta.dirname` are the file's path and
// its folder, as Node (20.11 on) and the test runners give a file module: a module that builds a path from them at load
// (`dirname(import.meta.filename)`) read undefined, and its load threw (`The "path" argument must be of type string`).
// LEAN_BREAK=hs-meta-paths: an empty object's members, as before
const metaPaths = (metaUrl) => { const file = broken('file-url-meta') ? metaUrl.replace(/^file:\/\//, '') : pathOfUrl(metaUrl); return { filename: file, dirname: path.dirname(file) }; };
const metaMarks = (metaUrl, pairFile = true) => (context) => {
  const f = context.factory;
  const isMeta = (n) => ts.isMetaProperty(n) && n.keywordToken === ts.SyntaxKind.ImportKeyword && n.name.text === 'meta';
  const paths = broken('hs-meta-paths') ? {} : metaPaths(metaUrl);
  const visit = (n) => {
    if (ts.isPropertyAccessExpression(n) && isMeta(n.expression) && n.name.text === 'url') return f.createStringLiteral(metaUrl);
    // (lane m-envload, design/env-draw.md) `import.meta.env` under a runner that has one (installEnvironment defines the sandbox's `__lean_metaEnv`): the runner's object, whose other keys are the process model's reads, the one reader of environment reads. LEAN_BREAK=meta-env-pair: an empty object's member, as before
    // (the lead's ruling of 24 Nov, design/env-draw.md "A file of the pair") in a file of the pair alone: a module the unit imports
    // reads `import.meta.env` as before the join (an empty object's member), so its behaviour under the unit does not change.
    // LEAN_BREAK=meta-env-own: in every file, as the join had it
    if (ts.isPropertyAccessExpression(n) && isMeta(n.expression) && n.name.text === 'env' && !broken('meta-env-pair') && (pairFile || broken('meta-env-own'))) return f.createPropertyAccessExpression(f.createIdentifier('globalThis'), '__lean_metaEnv');
    if (ts.isPropertyAccessExpression(n) && isMeta(n.expression) && Object.hasOwn(paths, n.name.text)) return f.createStringLiteral(paths[n.name.text]);
    if (isMeta(n)) return f.createParenthesizedExpression(f.createObjectLiteralExpression(broken('hs-meta-paths') ? [] : [['url', metaUrl], ...Object.entries(paths)].map(([k, v]) => f.createPropertyAssignment(k, f.createStringLiteral(v))))); // the object itself (`const { dirname } = import.meta`): its members as above
    return ts.visitEachChild(n, visit, context);
  };
  return (sf) => ts.visitNode(sf, visit);
};
// (lane m-hard-survivors-read-parity, design/read-parity.md) the unit file's emit as the loader makes it for a file of the
// pair under check (its call sites marked), for tests/read-parity.mjs: the compiled module text and the names its wrapper
// takes. The fact-file set is the run's own and is put back
export function compileUnitForTest(src, abs) {
  const was = factFiles; factFiles = new Set([...was, abs]);
  try { const c = compileWithSites(src, abs, abs); return { js: c.js, sites: c.sites, stateName: c.stateName, callbackName: c.callbackName, globalName: c.globalName }; }
  finally { factFiles = was; }
}
function compileWithSites(src, tsName, abs, metaUrl = null) {
  const define = fileClassFieldsDefine(abs, fieldsProject);
  const probe = probes?.get(abs) ?? (probes && calleeProbes?.get(abs)) ?? null;
  const fact = factFiles.has(abs); // a file of the pair under check: its call sites are recorded (callee-trace.mjs factMarks)
  noteSource(abs, src); // the members each statement calls (called.mjs): the fake answers a called member a function (fake.mjs answer)
  const old = siteCompiles.get(abs);
  const handedKey = broken('handed-out-drive') ? '' : [...(handedOutLines.get(abs) ?? [])].join(','); // (m-hard-ask, design/handed-out.md) the marks follow the side's changed lines
  if (old?.src === src && old.define === define && old.probe === probe && old.fact === fact && old.metaUrl === metaUrl && old.handedKey === handedKey) return old; // metaUrl: the name the file goes by is the paired run's (nameOf)
  const meta = metaUrl === null ? [] : [metaMarks(metaUrl, fact)]; // fact: a file of the pair under check (design/env-draw.md "A file of the pair"); the compiled text is kept by `fact` too (siteCompiles)
  const sites = [];
  let stateName = '__lean_site';
  while (src.includes(stateName)) stateName += '_';
  let callbackName = '__lean_callbacks';
  while (src.includes(callbackName)) callbackName += '_';
  const sf = ts.createSourceFile(tsName, src, ts.ScriptTarget.Latest, true, tsName.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const callbacks = [...topLevelFunctions(sf).values()].filter(u => u.form === 'callback');
  const callbackAt = new Map(callbacks.filter(u => !u.enclosingUnit).map(u => [u.fn.pos, u.name]));
  const methodsAt = literalMethodsAt(callbacks); // (lane r3-outside) the literal methods among them, by their literal
  // Capture an argument at its evaluation point, returning that very function. The callee, receiver, other arguments
  // and their evaluation order are unchanged. The one inventory supplies the name, before other transforms add marks.
  // (m-hard-ask, design/handed-out.md) a function expression nested in another function, holding a changed line of this
  // side (handedOutLines, set by runPair) and not called at once by a built-in (drives.mjs calledNow): marked
  // `<callbacks>.handed(fn)`, which returns fn itself and notes it for the window's drives. LEAN_BREAK=handed-out-drive: none
  const handedLines = broken('handed-out-drive') ? null : handedOutLines.get(abs) ?? null;
  const handedAt = new Set();
  // handed to the program: a call's callee that is a top-level name of the file, an import of a relative path, or a member of
  // one of them (never `then`, `catch`, `finally`); a function no call is handed is stored (a variable, a property, an assignment)
  const programTop = new Map(); for (const st of sf.statements) { if (ts.isImportDeclaration(st) && st.importClause && ts.isStringLiteralLike(st.moduleSpecifier)) { const rel = /^\.\.?(\/|$)/.test(st.moduleSpecifier.text); const c2 = st.importClause; if (c2.name) programTop.set(c2.name.text, rel); if (c2.namedBindings && ts.isNamedImports(c2.namedBindings)) for (const e of c2.namedBindings.elements) programTop.set(e.name.text, rel); if (c2.namedBindings && ts.isNamespaceImport(c2.namedBindings)) programTop.set(c2.namedBindings.name.text, rel); } else if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) && st.name) programTop.set(st.name.text, true); else if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name)) programTop.set(d.name.text, true); }
  const toProgram = (fnNode) => { let q = fnNode; while (q.parent && ts.isParenthesizedExpression(q.parent)) q = q.parent; const c = q.parent; if (!c || !((ts.isCallExpression(c) || ts.isNewExpression(c)) && c.arguments?.includes(q))) return true; let e = c.expression; if (ts.isPropertyAccessExpression(e) && ['then', 'catch', 'finally'].includes(e.name.text)) return false; while (ts.isPropertyAccessExpression(e)) e = e.expression; return ts.isIdentifier(e) && programTop.get(e.text) === true; };
  // (the lead's ruling of 24 Nov, design/handed-out.md "Agreement on a drive") a marked function is CLOSED when its drive's
  // own record holds every effect it can have: it writes no binding declared outside itself (an assignment, an update or a
  // delete whose root name is not its own parameter or local) and calls nothing whose root name an enclosing function, the
  // file or an import declares (the program's own code may write a state no drive observes). A call of a global (a built-in,
  // the world's surface) stays on the trace. Only a closed function's statements count as run by its drive
  const closedHanded = (fnNode) => {
    const own = new Set(), outer = new Set();
    const bind = (name, into) => { if (ts.isIdentifier(name)) into.add(name.text); else if (ts.isObjectBindingPattern(name) || ts.isArrayBindingPattern(name)) for (const e of name.elements) if (!ts.isOmittedExpression(e)) bind(e.name, into); };
    const declared = (n, into) => { if (ts.isVariableDeclaration(n) || ts.isParameter(n)) bind(n.name, into); else if ((ts.isFunctionDeclaration(n) || ts.isClassDeclaration(n) || ts.isFunctionExpression(n) || ts.isClassExpression(n)) && n.name) into.add(n.name.text); else if (ts.isCatchClause(n) && n.variableDeclaration) bind(n.variableDeclaration.name, into); ts.forEachChild(n, (c) => declared(c, into)); };
    for (const p of fnNode.parameters) bind(p.name, own);
    if (fnNode.body) declared(fnNode.body, own);
    for (let up = fnNode.parent; up; up = up.parent) if (ts.isFunctionLike(up)) { for (const p of up.parameters ?? []) bind(p.name, outer); if (up.body) declared(up.body, outer); }
    const root = (e) => { while (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e) || ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e) || ts.isAsExpression(e) || ts.isCallExpression(e)) e = e.expression; return ts.isIdentifier(e) ? e.text : null; };
    const local = (e) => { const r = root(e); return r !== null && own.has(r); };
    let closed = true;
    const walk = (n) => {
      if (!closed) return;
      if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment) { if (!local(n.left)) closed = false; }
      else if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && (n.operator === ts.SyntaxKind.PlusPlusToken || n.operator === ts.SyntaxKind.MinusMinusToken)) { if (!local(n.operand)) closed = false; }
      else if (ts.isDeleteExpression(n)) { if (!local(n.expression)) closed = false; }
      else if (ts.isCallExpression(n) || ts.isNewExpression(n) || ts.isTaggedTemplateExpression(n)) { const r = root(ts.isTaggedTemplateExpression(n) ? n.tag : n.expression); if (r === null || (!own.has(r) && (outer.has(r) || programTop.has(r)))) closed = false; }
      else if (n.kind === ts.SyntaxKind.ThisKeyword || ts.isAwaitExpression(n) || ts.isYieldExpression(n)) closed = false; // a receiver's state, a later turn: not held by the drive's record
      ts.forEachChild(n, walk);
    };
    if (fnNode.body) walk(fnNode.body);
    return closed;
  };
  const handedClosed = new Set(); // the marked functions read as closed, by position: read on the ORIGINAL tree (the marks run on the transformed one, whose probes are calls no rule here knows)
  if (handedLines?.size) { const lineOf = (p) => sf.getLineAndCharacterOfPosition(p).line + 1; const walk = (n, inFn) => { if ((ts.isArrowFunction(n) || ts.isFunctionExpression(n)) && inFn && !calledNow(n) && !callbackAt.has(n.pos) && toProgram(n)) { const a = lineOf(n.getStart(sf)), b = lineOf(n.end); for (const L of handedLines) if (L >= a && L <= b) { handedAt.add(n.pos); if (closedHanded(n)) handedClosed.add(n.pos); break; } } ts.forEachChild(n, (c) => walk(c, inFn || (ts.isFunctionLike(n) && !!n.body))); }; walk(sf, false); }
  const handedMarks = context => {
    const f = context.factory;
    const visit = n => { const value = ts.visitEachChild(n, visit, context); return handedAt.has(n.pos) && (ts.isArrowFunction(n) || ts.isFunctionExpression(n)) ? f.createCallExpression(f.createPropertyAccessExpression(f.createIdentifier(callbackName), 'handed'), undefined, [value, f.createNumericLiteral(sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1), f.createNumericLiteral(sf.getLineAndCharacterOfPosition(n.end).line + 1), f.createStringLiteral(abs), handedClosed.has(n.pos) ? f.createTrue() : f.createFalse()]) : value; };
    return tree => ts.visitNode(tree, visit);
  };
  const callbackMarks = context => {
    const f = context.factory;
    const visit = n => {
      const value = ts.visitEachChild(n, visit, context);
      return callbackAt.has(n.pos) && (ts.isArrowFunction(n) || ts.isFunctionExpression(n))
        ? f.createCallExpression(f.createPropertyAccessExpression(f.createIdentifier(callbackName), 'capture'), undefined, [f.createStringLiteral(callbackAt.get(n.pos)), value]) : literalMethodCapture(f, methodsAt, n, value, callbackName);
    };
    return tree => ts.visitNode(tree, visit);
  };
  // The module unit (common.mjs MODULE_UNIT): each statement the module's evaluation runs is entered by a mark,
  // `state.enter && state.enter(file, index, bindings)`, a no-op unless the module unit is observed (runModuleUnit). The
  // marks come first, so `index` is the statement's place in the file's own statements. `bindings` is a hoisted function
  // of the file's scope that reads every module binding the module's own code holds, each by a getter of its own (one in
  // its temporal dead zone throws, and is read as uninitialized).
  let bindingsName = '__lean_module_bindings';
  while (src.includes(bindingsName)) bindingsName += '_';
  const moduleSts = moduleStatements(sf), moduleAt = new Map(moduleSts.map((m) => [m.index, m]));
  const moduleMarks = context => {
    const f = context.factory;
    return tree => {
      if (!ts.isSourceFile(tree)) return tree;
      const enter = (i) => f.createExpressionStatement(f.createLogicalAnd(f.createPropertyAccessExpression(f.createIdentifier(stateName), 'enter'),
        f.createCallExpression(f.createPropertyAccessExpression(f.createIdentifier(stateName), 'enter'), undefined, [f.createStringLiteral(abs), f.createNumericLiteral(i), f.createIdentifier(bindingsName)])));
      // (lane m-catch-deleted-change, design/module-statement-count.md) a statement of a list nested in a top-level if, loop, try, switch or
      // block is entered by `state.nest(file, its first line)`, a no-op unless the module unit is observed: the changed statement inside a
      // branch has a count of its own. Functions and classes inside are left alone (they run when called, not at the load).
      // LEAN_BREAK=module-statement-count: no mark, as before
      const nestEnter = (line) => f.createExpressionStatement(f.createLogicalAnd(f.createPropertyAccessExpression(f.createIdentifier(stateName), 'nest'),
        f.createCallExpression(f.createPropertyAccessExpression(f.createIdentifier(stateName), 'nest'), undefined, [f.createStringLiteral(abs), f.createNumericLiteral(line)])));
      const lineAt = (n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
      const nestVisit = (node) => {
        if (ts.isFunctionLike(node) || ts.isClassLike(node)) return node;
        if (ts.isBlock(node) || ts.isCaseClause(node) || ts.isDefaultClause(node)) {
          const out = node.statements.flatMap((s) => { const v = ts.visitNode(s, nestVisit); return ts.isFunctionDeclaration(s) || ts.isClassDeclaration(s) || ts.isEmptyStatement(s) ? [v] : [nestEnter(lineAt(s)), v]; });
          return ts.isBlock(node) ? f.updateBlock(node, out) : ts.isCaseClause(node) ? f.updateCaseClause(node, node.expression, out) : f.updateDefaultClause(node, out);
        }
        return ts.visitEachChild(node, nestVisit, context);
      };
      const nested = (st) => (!broken('module-statement-count') && NESTING(st) ? ts.visitNode(st, nestVisit) : st);
      return f.updateSourceFile(tree, tree.statements.flatMap((st, i) => (moduleAt.has(i) ? [enter(i), nested(st)] : [st])));
    };
  };
  const bound = [...new Set(moduleSts.flatMap((m) => m.declares))];
  const bindingsShim = `\nfunction ${bindingsName}() { return { ${bound.map((n) => `${JSON.stringify(n)}: function () { return ${n}; }`).join(', ')} }; }\n`;
  const emit = (before) => ts.transpileModule(src, { compilerOptions: { ...COMPILE, useDefineForClassFields: define }, fileName: tsName, transformers: { before } }).outputText;
  const original = emit([...(broken('hs-duplicate-declarations') ? [] : [declarationsFirst(ts)]), ...meta]); // a function's text key is its own text, never the loader's marks (whose positions move with the lines above); (rule J) in the marked emit's order of functions
  let globalName = '__lean_global';
  while (src.includes(globalName)) globalName += '_';
  let initErrorName = '__lean_init_error';
  while (src.includes(initErrorName)) initErrorName += '_';
  const shadowed = shadowedIntrinsics(sf);
  const marked = intrinsicPrologue(emit([moduleMarks, callbackMarks, statementMarks(ts, abs, sites, stateName), leanMarks(abs), ...(probe?.table ? [branchMarks(probe.table, abs, stateName, probe.reach)] : []), ...(probe?.values?.length ? [valueMarks(probe.values, abs, stateName)] : []), ...(probe?.reads?.length ? [readMarks(probe.reads, abs, stateName)] : []), ...(probe?.meets?.length ? [meetMarks(probe.meets, abs, stateName)] : []), ...(fact ? [factMarks(stateName)] : []), ...(broken('hs-other-load-init') ? [] : [initMarks(abs, stateName, initErrorName)]), ...(probes?.has(abs) ? [cellMarks(cellsOf(sf), abs, stateName)] : []), ...meta, ...(broken('hs-jsx-places') ? [] : [jsxPlaces]), ...(handedAt.size ? [handedMarks] : [])]), shadowed, globalName);
  const functions = (text) => {
    const sf = ts.createSourceFile(abs, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS), out = [];
    const walk = (n) => { if ((ts.isFunctionLike(n) && n.body) || ts.isClassDeclaration(n) || ts.isClassExpression(n)) out.push(n.getText(sf)); ts.forEachChild(n, walk); };
    walk(sf); return out;
  };
  const a = functions(original), b = functions(marked);
  if (a.length !== b.length) throw new Error('statement markers changed the function count');
  b.forEach((text, i) => rememberFunctionSource(text, a[i]));
  const compiled = { src, define, probe, fact, metaUrl, handedKey, sites, stateName, callbackName, globalName, stateCells: stateCellsOf(sf), staticCells: staticCellsOf(sf), callbacks: callbacks.map(u => ({ name: u.name, inBody: !!u.enclosingUnit })), js: marked + unitShim(src, tsName, shadowed.has('Object') ? `${globalName}.Object` : 'Object') + classShim(original) + bindingsShim, early: () => (!broken('hs-unit-loader-text') && compiled.earlyText !== undefined ? compiled.earlyText : (loaderCounts.early++, compiled.earlyText = earlyUnitShim(src, tsName, shadowed.has('Object') ? `${globalName}.Object` : 'Object'))) };
  siteCompiles.set(abs, compiled);
  return compiled;
}

// (lane hs-unit-load, design/hs-unit-load.md) the loader's text of a compiled file, per emit mode (env.declaredCode
// decides the decorator helper): the decorator helper replaced and whether the file declares its own __filename or
// __dirname, read once per compile and mode, not at every load (each input mounts each side's module graph afresh), as
// is the early unit surface (compiled.early: a parse of the whole source). The text is the same string each time.
// LEAN_BREAK=hs-unit-loader-text: read again at every load, as before
// (lane m-loadfail, design/own-throw-await.md) whether the module's SOURCE awaits at its top level (an await outside every function, a
// `for await`), read as an ES module is read. The emitted CommonJS text cannot say: `await (f())` and `await f(x)` are, in a script, a
// call of a function named await, which compiles, and the free name `await` was then answered by lean's world, so the module's
// top-level await was never one. LEAN_BREAK=await-source: the compile's own syntax error decides, as before
const sourceAwaitsAtTop = (text) => {
  loaderCounts.awaitParses++;
  try {
    const sf = ts.createSourceFile('m.ts', text, { languageVersion: ts.ScriptTarget.Latest, setExternalModuleIndicator: (file) => { file.externalModuleIndicator = file; } }, true, ts.ScriptKind.TS);
    const walk = (n) => { if (ts.isFunctionLike(n) || ts.isClassStaticBlockDeclaration(n)) return false; if (ts.isAwaitExpression(n) || (ts.isForOfStatement(n) && n.awaitModifier) || (ts.isVariableDeclarationList(n) && (n.flags & ts.NodeFlags.BlockScoped) === ts.NodeFlags.AwaitUsing)) return true; return !!ts.forEachChild(n, (c) => walk(c) || undefined); }; // the three node kinds of an await at the top of a module: an await expression, `for await`, and the declaration list `await using` (flags, no AwaitExpression node)
    return !!ts.forEachChild(sf, (c) => walk(c) || undefined);
  } catch { return false; }
};
// (lane m-loadfail) the error every side's top-level await rejected with, when each rejected with the same one and no call into lean's world came
// before it (loadInner lateOwnThrow, read once the loads have settled), else null: the module never loads on any side. Every reader of a pair's
// two loads (mountSides, the doubles replay in solve/fp.mjs) asks this one function. LEAN_BREAK=own-throw-load-await: always null
export const lateOwnThrowOf = (envs) => { if (broken('own-throw-load-await') || envs.length < 2 || !envs.every((e) => e?.lateOwnThrow)) return null; const shown = new Set(envs.map((e) => e.lateOwnThrow.shown)); return shown.size === 1 ? envs[0].lateOwnThrow.message : null; }; // compared by what the rejection renders (a value that is no Error has no message: two different ones are two failures)
// (lane m-loadfail, the lead's ruling of 23 Nov) ONE place where a load's own failure is settled: what the load of a module ended in, once its
// continuations have run. loadFailureOf(env): the rejection of the unit's own module's top-level await (loadInner lateOwnThrow), or null;
// loadSettled(env, root, file): the load, then its continuations, then the exports, or the failure as an ownThrow error (as a top-level throw
// is raised by the load itself). Every reader of a pair's load asks one of the two where its load has settled: a reader that goes on with a
// half-loaded module after a failed load is the defect. LEAN_BREAK=own-throw-load-await: never a failure
export const loadFailureOf = (env) => (env?.lateOwnThrow && !broken('own-throw-load-await') ? env.lateOwnThrow : null);
export async function loadSettled(env, root, file) {
  const exportsObj = sandbox(env, root).load(file);
  await new Promise((r) => setImmediate(r));
  const failed = loadFailureOf(env);
  if (failed) throw Object.assign(new Error(failed.message), { ownThrow: true });
  return exportsObj;
}
// (lane m-loadfail, design/run-ends.md) where each run of the draws ENDED, counted over the inputs: per side, the statement (its line) the run
// ended in and why (it threw, with the error's text; it returned; a call never settled; the budget; time; an exit; another harness stop), as
// bound.runEnds beside the reach key. Read by no verdict. LEAN_BREAK=run-ends: not recorded
const END_CAP = 8;
// (lane m-loadfail, the lead's word of 24 Nov, design/quiet-pass.md) the quiet pass: its bounds. The pass runs the unit's drawn inputs again with the seeded faults off, only when no
// draw reached a changed statement and every run of the draws ended at a world-made end; it takes at most QUIET_SHARE of the unit's time and never more than half of what is left of it
const QUIET_SHARE = 0.4;
const WORLD_VARIED = ['null', 'undefined', 'list', 'empty', 'zero', 'false', 'true']; // the varied answers of the world's menu (fake.mjs WORLD_KINDS), the answers a fault path makes
const worldMade = (side) => (side?.env?.answered ?? []).some((a) => a.kind === 'fault' || WORLD_VARIED.includes(a.kind));
export const endOfRun = (side, o, budgetStop, own = null, root = null) => { // own, root: the side's own file and its folder: a statement of the unit's own file names no file (the side says it); another file is named by its path from the root, never by a temporary copy's name
  const st = side?.env?.siteState, at = (x) => (x && typeof x.start === 'number' ? x.start : null), fileOf = (x) => (x && typeof x.file === 'string' && own && path.resolve(x.file) !== path.resolve(own) ? (root ? path.relative(root, x.file) : path.basename(x.file)) : null), text = (v) => String(v).replace(/\s+/g, ' ').slice(0, 120);
  if (o?.harness) { const h = String(o.harness); const cause = h === 'timeout' ? (/unsettled/.test(String(o.cutBy ?? '')) ? 'never settled' : 'time') : budgetStop(h) ? 'budget' : /^unsettled\b/.test(h) ? 'never settled' : h === 'stack overflow' ? 'stack' : 'harness stop'; return { cause, world: false, file: fileOf(st?.current?.site) ?? fileOf(st?.completed), line: at(st?.current?.site) ?? at(st?.completed), text: cause === 'time' || cause === 'never settled' ? `cut by ${o.cutBy ?? 'the bound'}` : text(h) }; }
  if (o?.outcome && Object.hasOwn(o.outcome, 'threw')) { const t = o.outcome.threw, m = text(typeof t?.message === 'string' ? t.message : typeof t === 'string' ? t : JSON.stringify(t)); const cause = /^unsettled\b/.test(m) ? 'never settled' : /process\.exit|\bexit\(/.test(m) ? 'exit' : /^(?:Error: )?fault: /.test(m) ? 'world fault' : 'threw'; /* world fault: the seeded fault of a call into lean's world (fake.mjs faultDraw), one call in twelve */ return { cause, world: cause === 'world fault' || (cause === 'threw' && worldMade(side)), file: fileOf(o.site), line: at(o.site), text: cause === 'threw' && o.raw?.threw instanceof Error ? text(`${o.raw.threw.name}: ${o.raw.threw.message}`) : m }; }
  return { cause: 'returned', world: false, file: fileOf(st?.completed), line: at(st?.completed), text: null };
};
export const runEndsOf = (store) => { const byCause = { parent: {}, candidate: {} }; for (const e of store.ends.values()) byCause[e.side][e.cause] = (byCause[e.side][e.cause] ?? 0) + e.inputs; const all = [...store.ends.values()].sort((a, b) => b.inputs - a.inputs || String(a.side + a.line).localeCompare(String(b.side + b.line))); return { inputs: store.compared, byCause, ends: all.slice(0, END_CAP).map(({ side, file, line, cause, text, inputs }) => ({ side, ...(file ? { file } : {}), line, cause, ...(text ? { text } : {}), inputs })), ...(all.length > END_CAP ? { moreEnds: all.length - END_CAP } : {}) }; };
export const loaderCounts = { texts: 0, early: 0, awaitParses: 0 }; // the loader texts computed (tests/hs-unit-load.mjs)
function loaderText(compiled, declaredCode, replaced) {
  const memo = (compiled.loaderTexts ??= new Map());
  if (memo.has(declaredCode) && !broken('hs-unit-loader-text')) return memo.get(declaredCode);
  loaderCounts.texts++;
  const js = replaced(), out = { js, declares: /\b(const|let|var)\s+(__filename|__dirname)\b/.test(js) };
  memo.set(declaredCode, out);
  return out;
}

// The emit's own code before the file's first statement (the "use strict" directive, TypeScript's helpers `var __x =
// (this && this.__x) || ...`, `Object.defineProperty(exports, "__esModule", ...)`, `exports.a = void 0`) reads the
// intrinsics of the global object by name. A file that binds such a name at module scope (node's own lib:
// `const { Object, ... } = primordials`) shadows it, so the emit's first line read the file's `Object` in its temporal
// dead zone and the module never loaded. Each such read of the prologue reads the global object instead (the wrapper's
// parameter `globalName`, the sandbox's global), the value an unshadowed name has; the file's own code is unchanged.
let intrinsicNames = null;
const intrinsics = () => (intrinsicNames ??= new Set(Object.getOwnPropertyNames(vm.runInNewContext('this'))));
function shadowedIntrinsics(sf) {
  const out = new Set();
  const bind = (n) => { if (!n) return; if (ts.isIdentifier(n)) { if (intrinsics().has(n.text)) out.add(n.text); } else for (const e of n.elements ?? []) if (!ts.isOmittedExpression(e)) bind(e.name); };
  for (const st of sf.statements) {
    if (ts.isVariableStatement(st)) st.declarationList.declarations.forEach((d) => bind(d.name));
    else if (ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st) || ts.isEnumDeclaration(st) || ts.isImportEqualsDeclaration(st)) bind(st.name);
    else if (ts.isImportDeclaration(st) && st.importClause) { const c = st.importClause; bind(c.name); if (c.namedBindings) { if (ts.isNamespaceImport(c.namedBindings)) bind(c.namedBindings.name); else c.namedBindings.elements.forEach((e) => bind(e.name)); } }
  }
  return out;
}
function intrinsicPrologue(js, shadowed, globalName) {
  if (!shadowed.size || broken('emit-intrinsics')) return js;
  const sf = ts.createSourceFile('emit.js', js, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const isExports = (e) => ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.expression) && e.expression.text === 'exports';
  // a declaration of the marks' temporaries (`var _a, _b;`, hoisted above the prologue by callee-trace.mjs factMarks and
  // the other marks) is the emit's own too: the scan passes it, else the helpers after it keep their bare `Object`
  const hoistedTemps = (st) => !broken('emit-intrinsics-hoisted') && ts.isVariableStatement(st) && st.declarationList.declarations.length > 0
    && st.declarationList.declarations.every((d) => ts.isIdentifier(d.name) && /^_(?:[a-z]+|\d+)$/.test(d.name.text) && !d.initializer);
  const emitted = (st) => hoistedTemps(st) || (ts.isExpressionStatement(st) && ts.isStringLiteral(st.expression))
    || (ts.isVariableStatement(st) && st.declarationList.declarations.length === 1 && /^__\w+$/.test(st.declarationList.declarations[0].name.getText(sf)) && /^\(this && this\.__\w+\) \|\|/.test(st.declarationList.declarations[0].initializer?.getText(sf) ?? ''))
    || (ts.isExpressionStatement(st) && /^Object\.defineProperty\(exports, "__esModule"/.test(st.expression.getText(sf)))
    || (ts.isExpressionStatement(st) && ts.isBinaryExpression(st.expression) && isExports(st.expression.left) && /= void 0$/.test(st.expression.getText(sf)));
  const at = [];
  const visit = (n) => {
    if (ts.isIdentifier(n) && shadowed.has(n.text) && !(n.parent && ((ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) || (ts.isPropertyAssignment(n.parent) && n.parent.name === n) || ((ts.isParameter(n.parent) || ts.isVariableDeclaration(n.parent) || ts.isFunctionLike(n.parent)) && n.parent.name === n)))) at.push(n);
    ts.forEachChild(n, visit);
  };
  for (const st of sf.statements) { if (!emitted(st)) break; visit(st); }
  let out = js;
  for (const n of at.reverse()) out = out.slice(0, n.getStart(sf)) + `${globalName}.${n.text}` + out.slice(n.end);
  return out;
}

// The names a file reads with no declaration of that name anywhere in it (a value position, never a member name, a key
// or a type). A unit whose call throws a ReferenceError for a name that both versions of its file read so (`__DEV__`,
// a bundler's define) meets a name its host sets: the run sets it as the environment's fake from then on and runs the
// input again (runPair). A name only one version reads stays its ReferenceError: a candidate that reads a name nothing
// declares (a typo), or one that stops reading it (the fix), is a difference
function freeReads(src, fileName) {
  const sf = ts.createSourceFile(fileName, src, ts.ScriptTarget.Latest, true, /x$/.test(fileName) ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const declared = new Set(), read = new Set();
  const declares = (p) => ts.isVariableDeclaration(p) || ts.isParameter(p) || ts.isFunctionDeclaration(p) || ts.isFunctionExpression(p) || ts.isClassDeclaration(p) || ts.isClassExpression(p) || ts.isBindingElement(p) || ts.isImportClause(p) || ts.isImportSpecifier(p) || ts.isNamespaceImport(p) || ts.isImportEqualsDeclaration(p) || ts.isEnumDeclaration(p) || ts.isModuleDeclaration(p);
  const notValue = (n, p) => (ts.isPropertyAccessExpression(p) && p.name === n) || ((ts.isPropertyAssignment(p) || ts.isMethodDeclaration(p) || ts.isPropertyDeclaration(p) || ts.isGetAccessor(p) || ts.isSetAccessor(p) || ts.isEnumMember(p) || ts.isPropertySignature(p)) && p.name === n) || ts.isQualifiedName(p) || ts.isJsxAttribute(p) || ts.isLabeledStatement(p) || ts.isBreakOrContinueStatement(p) || ts.isExportSpecifier(p) || (ts.isBindingElement(p) && p.propertyName === n) || (ts.isImportSpecifier(p) && p.propertyName === n) || ts.isMetaProperty(p);
  const ambient = (d) => { for (let x = d; x && !ts.isSourceFile(x); x = x.parent) if ((ts.canHaveModifiers(x) && ts.getModifiers(x)?.some((m) => m.kind === ts.SyntaxKind.DeclareKeyword))) return true; return false; };
  const walk = (n) => {
    if (ts.isTypeNode(n) || ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n)) return;
    if (ts.isIdentifier(n) && n.parent) { if (declares(n.parent) && n.parent.name === n) { if (!ambient(n.parent)) declared.add(n.text); } else if (!notValue(n, n.parent)) read.add(n.text); } // `declare const __DEV__` says the host gives the name: no declaration
    ts.forEachChild(n, walk);
  };
  walk(sf);
  return new Set([...read].filter((x) => !declared.has(x)));
}
export function sharedFreeReads(parentFile, candidateFile) {
  if (broken('free-global-call')) return new Set();
  const a = freeReads(fs.readFileSync(parentFile, 'utf8'), parentFile), b = freeReads(fs.readFileSync(candidateFile, 'utf8'), candidateFile);
  return new Set([...a].filter((x) => b.has(x) && isBridgeName(x)));
}

// every top-level function and class of the file, exported or not, reachable for the harness
function shimNames(src, abs) {
  const sf = ts.createSourceFile(abs, src, ts.ScriptTarget.ES2020, true, abs.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const names = [];
  for (const st of sf.statements) {
    if (ts.isFunctionDeclaration(st) && st.name) names.push(st.name.text);
    else if (ts.isClassDeclaration(st) && st.name) names.push(st.name.text);
    else if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name) && d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer) || (st.declarationList.flags & ts.NodeFlags.Const && literalMemberUnits(st).some((u) => u.binding === d.name.text)))) names.push(d.name.text); // a module const object literal holds literal units (design/exported-units.md)
  }
  // the module's own state: every binding a top-level variable statement declares (a destructured one too), read at the
  // moment the getter runs, so the observation sees what a call left in them (moduleState); an ambient declaration emits no binding
  const cells = [];
  const bound = (n) => { if (ts.isIdentifier(n)) cells.push(n.text); else for (const e of n.elements) if (!ts.isOmittedExpression(e)) bound(e.name); };
  for (const st of sf.statements) if (ts.isVariableStatement(st) && !(ts.getCombinedModifierFlags(st) & ts.ModifierFlags.Ambient)) for (const d of st.declarationList.declarations) bound(d.name);
  return { names, cells };
}
const stateShim = (cells, O) => `;try { ${O}.defineProperty(module.exports, '__lean_state', { enumerable: false, value: () => { const o = ${O}.create(null); ${cells.map((n) => `try { o[${JSON.stringify(n)}] = ${n}; } catch (e) {}`).join(' ')} return o; } }); } catch (e) {}`;
function unitShim(src, abs, O = 'Object') {
  const { names, cells } = shimNames(src, abs);
  return `\n;try { module.exports.__lean_units = { ${names.map((n) => `${JSON.stringify(n)}: (typeof ${n} === 'undefined' ? undefined : ${n})`).join(', ')} }; } catch (e) {}\n` + `\n${stateShim(cells, O)}\n`;
}
// the same surface for a module whose top level awaits (loadInner runs its body as an async function's): placed at the
// body's start on its first line, each unit a getter that reads its binding when the harness picks it, so a unit is
// reachable while the body waits at an await (a script whose main polls a server) and not only once every top-level
// await has settled; a binding still uninitialised (a class, a const below the pending await) reads as undefined. The
// end shim still runs when the body completes. LEAN_BREAK=await-units: the end shim's surface alone, as before (lane w9ab)
function earlyUnitShim(src, abs, O = 'Object') {
  const { names, cells } = shimNames(src, abs);
  const getters = names.map((n) => `${O}.defineProperty(u, ${JSON.stringify(n)}, { enumerable: true, configurable: true, get: () => { try { return typeof ${n} === 'undefined' ? undefined : ${n}; } catch (e) { return undefined; } } });`).join(' ');
  return `;try { const u = {}; ${getters} module.exports.__lean_units = u; } catch (e) {}${stateShim(cells, O)}`;
}

// a non-relative import the project's own `paths` map to a source file of this tree: common.mjs aliasTarget (lane paths-alias)

// (lane w9g11, design/w9g11-side-copies.md) a side of a pair written as a dotted copy beside the real file (`.lean_head_<pid>_<name>`
// and `.lean_base_<pid>_<name>` by pr.mjs; `.lean_cause<k>_<name>`, `.lean_callee<k>_<name>` by the checker's cause stage) is loaded
// under its own path, while a module its imports reach that imports the file back (a cycle) resolved to the real path on
// disk: that side ran two instances of the module, the copy and the on-disk version (whose text may be the other side's),
// while a side whose entry is the on-disk file ran one. Module-level state then differed by side and the differential
// reported it (node#66159~h2: a WITNESS whose recipe left the planted line equal on both sides), and a change read through
// the cycle was the on-disk text on both sides, missed. Now, within a side's module graph, the real path resolves to that
// side's copy: a copy named by the dotted pattern, or one a caller registers (check.mjs --parent-as, --candidate-as). A
// mutant's or a proposed test's copy is its writer's to register. LEAN_BREAK=w9g11-side-copies: the real path, as before
export const sideCopies = new Map(); // copy abs -> real abs
export const registerSide = (copy, real) => { sideCopies.set(path.resolve(copy), path.resolve(real)); };
const SIDE_COPY = /^\.lean_(?!mutant_|test_)[a-z]+\d*(?:_\d+)?_(.+)$/;
export function realOfSide(abs) {
  if (broken('w9g11-side-copies')) return null;
  const known = sideCopies.get(abs); if (known) return known !== abs ? known : null;
  const m = SIDE_COPY.exec(path.basename(abs)); if (!m) return null;
  const real = path.join(path.dirname(abs), m[1]);
  return real !== abs && fs.existsSync(real) ? real : null;
}
// (lane hs-speed-units, design/hs-speed-units.md) the name a file goes by in what a run observes and in the names lean
// gives (a module state cell's world path `state:<file>.<name>`, an unloadable module, a compile failure) and in the
// loader's own bindings the program reads (__filename, import.meta.url): the two sides' own files go by one name, the
// candidate's repository name, and any other side copy (`.lean_head_<pid>_<name>`, a registered copy) by the file it
// stands for. The copies' names are lean's, never the program's: named by them, a state cell the module never set was a
// different world path on each side, so the world drew a different answer for each and the module unit was a WITNESS
// made of names alone (svelte#18988 batch.js, `.lean_base_<pid>_` against `.lean_head_<pid>_`). Set per paired run
// (runPairInFlight). LEAN_BREAK=hs-speed-side-names: each file by its own path, as before
const pairNames = new Map(); // a side's own file (abs) -> { name: the one name both own files go by, runs: the runs naming it }
export function nameOf(abs) {
  if (broken('hs-speed-side-names')) return abs;
  const named = pairNames.get(abs)?.name; if (named) return named;
  const known = sideCopies.get(abs); if (known) return known;
  const m = SIDE_COPY.exec(path.basename(abs));
  return m ? path.join(path.dirname(abs), m[1]) : abs;
}
async function withPairNames(parent, candidate, candidateAs, f) {
  const files = [...new Set([parent, candidate].filter(Boolean).map((x) => path.resolve(x)))], name = nameOf(path.resolve(candidateAs ?? candidate));
  for (const x of files) { const e = pairNames.get(x); if (e) e.runs++; else pairNames.set(x, { name, runs: 1 }); } // a file two runs pair at once keeps the first run's name
  try { return await f(); } finally { for (const x of files) { const e = pairNames.get(x); if (e && --e.runs <= 0) pairNames.delete(x); } }
}
// (lane hs-unit-load, design/hs-unit-load.md) the loader's questions of the disk, once per path in a process: a file's real
// path (insideRoot) and which candidate file a relative import names (resolveRelative). Every input mounts each side's
// module graph afresh and asked them again at every require; the checkout does not change while a unit runs (a side's
// copy is written before its run), and each unit's run starts them afresh (runPairInFlight). LEAN_BREAK=hs-unit-loader-paths: asked at every require, as before
const realPaths = new Map(), relatives = new Map();
export const pathCounts = { asked: 0 }; // the disk questions asked (tests/hs-unit-load.mjs)
function realPathOf(file) {
  const on = !broken('hs-unit-loader-paths');
  if (on && realPaths.has(file)) return realPaths.get(file);
  pathCounts.asked++;
  let real; try { real = fs.realpathSync(file); } catch { real = null; }
  if (on) realPaths.set(file, real);
  return real;
}
function resolveRelative(fromFile, spec) {
  if (broken('hs-unit-loader-paths')) return resolveRelativeOnDisk(fromFile, spec);
  const key = `${path.dirname(fromFile)}\0${spec}`;
  if (!relatives.has(key)) relatives.set(key, resolveRelativeOnDisk(fromFile, spec));
  return relatives.get(key);
}
function resolveRelativeOnDisk(fromFile, spec) {
  pathCounts.asked++;
  const base = path.resolve(path.dirname(fromFile), spec);
  for (const c of [base, base + '.ts', base + '.tsx', base + '.mts', base + '.js', base + '.mjs', path.join(base, 'index.ts'), path.join(base, 'index.tsx'), path.join(base, 'index.js')]) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  }
  return null;
}

// The JSX runtime of the sandbox: an element is a plain value {$el, props, children}, never a fake, so that two versions
// are compared on the tree they render, by React's rules: null, undefined and booleans render nothing; arrays are
// flattened; numbers render as text; the key is a prop. A component tag is named, not called: the tree holds its name.
function jsxChildren(c) {
  const out = [];
  const add = (x) => { if (x === null || x === undefined || typeof x === 'boolean') return; if (Array.isArray(x)) { x.forEach(add); return; } if (typeof x === 'number' || typeof x === 'bigint') { out.push(String(x)); return; } out.push(x); };
  add(c);
  return out;
}
const deepMode = { depth: 0 }; // --deep[=k]: same-package function components rendered k levels down (moonshot 7, design/ui-layers.md); 0, a component tag is its name and props (a tree of names)
function jsxValue(type, props, key, env = null) {
  const tag = typeof type === 'string' ? type : type && type.__isFake ? { $fake: type.__fakePath } : type && type.__leanProvider ? { $provider: contextName(type.__leanProvider) } : type && type.__leanConsumer ? { $consumer: contextName(type.__leanConsumer) } : type && type.__leanContext ? { $provider: contextName(type) } : typeof type === 'function' ? { $component: type.name || 'anonymous' } : type === JSX_FRAGMENT ? '' : String(type);
  const rest = {}; let children = [];
  for (const k of Object.keys(props ?? {})) { if (k === 'children') children = jsxChildren(props[k]); else rest[k] = props[k]; }
  if (key !== undefined && key !== null) rest.key = key;
  const el = { $el: tag, props: rest, children };
  // the element's type, never observed: a component is rendered later, top down, where its element is placed (React's
  // order), so a child takes its context from the providers above its place (deepExpand)
  if (type && typeof type !== 'string') Object.defineProperty(el, '$type', { value: type, enumerable: false });
  return el;
}
// a context of React's own (createContext in the hook runtime): named by its displayName, else by its creation order
const contextName = (ctx) => (typeof ctx.displayName === 'string' && ctx.displayName) || ctx.__leanContext;
// (lane m-tail-proof, design/fake-context.md) a context lean's own createContext made: never a handle of the world (a
// context imported from a package the run fakes), whose every member read answers a truthy handle, so `ctx.__leanContext`
// held for it, its name was a handle (a toJSON a stringify reached faulted in the worker, which exited 1), and two
// renders named it differently (render-impure). LEAN_BREAK=fake-context: as before
const leanMade = (x) => !!x && (!x.__isFake || broken('fake-context'));
// what one run rendered deep: the components rendered with their depth, the handles left as names with why, every
// context read (which frame read which context, from a provider element or from outside); the tree layer reads it
const deepLog = { rendered: new Map(), handles: new Map(), contexts: new Map() };
const logOnce = (m, k, v) => { if (!m.has(k)) m.set(k, v); };
// (lane m-tail-proof, design/allocation-bound.md) the unit's own realm builds no array, string or buffer whose size an
// input names past ALLOCATION_BOUND elements (Array.from of an array-like's length, fill of an array's length, repeat,
// padStart and padEnd of a target length, an ArrayBuffer's bytes): such an input (a drawn count of 2^31) took the worker's
// whole heap and killed it (`FATAL ERROR: invalid table size`), every input with it. The bound is a harness stop, the
// environment's budget words, so the input is skipped as one stopped at the operation count (budget-input).
// LEAN_BREAK=allocation-bound: no guard, as before
// The one bound: 10,000,000 elements, at 8 bytes each (a double or a pointer) 80 MB, a fiftieth of the lane B worker's heap
// (workerFlagsFrom: 4,096 MB at least), so one allocation of an input never takes the worker's memory while a unit's real
// sizes (lists, strings, buffers of a few thousand) run as written. `new Array(n)` allocates no elements (a sparse array)
// and is not guarded; filling it is (fill).
export const ALLOCATION_BOUND = 10000000;
const ALLOCATION_GUARD = `(() => { const stop = globalThis.__leanAllocationStop, L = ${ALLOCATION_BOUND};
  const mark = Symbol.for('lean.allocationGuard'); const put = (o, k, f) => { if (globalThis.__leanAllocationOnce && o[k] && o[k][mark]) return; Object.defineProperty(o, k, { value: f, writable: true, configurable: true, enumerable: false }); };
  const from = Array.from; put(Array, 'from', { from(a, ...r) { if (a != null && typeof a === 'object' && typeof a[Symbol.iterator] !== 'function' && Number(a.length) > L) stop('Array.from', Number(a.length)); return from.call(this, a, ...r); } }.from);
  const fill = Array.prototype.fill; put(Array.prototype, 'fill', { fill(...a) { if (this != null && Number(this.length) > L) stop('Array.prototype.fill', Number(this.length)); return fill.apply(this, a); } }.fill);
  const repeat = String.prototype.repeat; put(String.prototype, 'repeat', { repeat(c) { const n = String(this).length * Number(c); if (n > L) stop('String.prototype.repeat', n); return repeat.call(this, c); } }.repeat);
  for (const k of ['padStart', 'padEnd']) { const f = String.prototype[k]; put(String.prototype, k, { [k](n, ...r) { if (Number(n) > L) stop('String.prototype.' + k, Number(n)); return f.call(this, n, ...r); } }[k]); }
  const AB = ArrayBuffer; globalThis.ArrayBuffer = new Proxy(AB, { construct(t, a, nt) { if (Number(a[0]) > L) stop('ArrayBuffer', Number(a[0])); return Reflect.construct(t, a, nt); } });
  for (const k of ['Int8Array', 'Uint8Array', 'Uint8ClampedArray', 'Int16Array', 'Uint16Array', 'Int32Array', 'Uint32Array', 'Float32Array', 'Float64Array', 'BigInt64Array', 'BigUint64Array']) { const C = globalThis[k]; if (typeof C !== 'function') continue; globalThis[k] = new Proxy(C, { construct(t, a, nt) { if (typeof a[0] === 'number' && a[0] > L) stop(k, a[0]); return Reflect.construct(t, a, nt); } }); }
})()`;
// (lane m-speed, design/allocation-guard-once.md) the context's global hands the unit the HOST's own Array and String
// (the sandbox global's members above), so ALLOCATION_GUARD run in each new context wrapped the previous context's
// wrapper: after N loads Array.from, Array.prototype.fill, String.prototype.repeat, padStart and padEnd were chains of N
// closures, each holding its context alive (a runner child of 756 loads at 10 GB; sampleDirectional 653 contexts, 4.3 GB),
// and every call walked the chain. Those five are guarded once, here, from host code: the wrapper holds no context, and
// its stop is one host function holding no state of any run, so the throw lands in whichever run is calling (the bound
// is the same for every run). Each context's guard leaves a method already holding the mark as it is, and still wraps
// its own intrinsics (ArrayBuffer, the typed arrays), which die with it. LEAN_BREAK=allocation-guard-once: each context
// wraps them again, as before
// (lane m-speed, design/lean-throw.md) an exception born in lean's own code, shown as the unit's behaviour, is a false
// difference: lean's TypeScript checker crashed inside vendor/typescript while it typed a platform class's members
// (platform_extends' label: "Cannot read properties of undefined (reading 'flags')" at getSymbolLinks, 4 of 100 runs),
// and the sandbox handed the crash to the parent as its outcome. leanRaised(e): e was not built by the program
// (programBuilt: the unit's own Error constructors and lean's seeded faults are), and the frame where it was raised
// is lean's own source (langs/ts, not its tests' pairs) and is either vendored code (vendor/: no stand-in of lean's
// lives there) or a line of lean's that holds no `throw`: the engine raised it (a property of undefined, a call of a
// non-function) where lean's code meant none. A stand-in that throws by design does so with a `throw` on that line
// (platform.mjs 'Illegal constructor', fetch.mjs 'Body has already been consumed') and stays the unit's outcome.
// LEAN_BREAK=lean-throw-harness: every such exception is the unit's outcome, as before
const LEAN_TS_DIR = path.resolve(selfPath(new URL('.', import.meta.url)), '..') + path.sep;
const leanLines = new Map();
const frameOf = (e) => { const m = /(?:^|[\s(,])((?:file:\/\/)?\/[^():,\s]+):(\d+):(\d+)/m.exec(String(e?.stack ?? '')); return m ? { file: broken('file-url-frames') ? decodeURIComponent(m[1].replace(/^file:\/\//, '')) : pathOfFrame(m[1]), line: Number(m[2]), text: `${m[1].split('/').slice(-3).join('/')}:${m[2]}:${m[3]}` } : null; }; // the first located frame, in V8's form (one frame a line) or lean's rewritten one (frames joined by commas)
export function leanRaised(e) {
  if (broken('lean-throw-harness') || !e || typeof e !== 'object' || !(e instanceof Error || Object.prototype.toString.call(e) === '[object Error]') || programBuilt.has(e)) return null;
  const f = frameOf(e); if (!f || !f.file.startsWith(LEAN_TS_DIR) || f.file.startsWith(LEAN_TS_DIR + 'tests' + path.sep)) return null;
  // (lane m-speed, 17 Nov, the 345 run on 550179b4fe) only vendored code: lean's own exec code emulates the platform, and an
  // engine error raised on its line with the unit's value is the platform's answer (Buffer's 'Unknown encoding', URL's
  // 'Failed to parse URL', a callback the unit handed that is not a function, String.repeat(-1) behind the allocation
  // guard): 13 verdicts of batch 9 turned ASK under the wider rule. lean's checker over lib.dom.d.ts lives in vendor/
  if (!f.file.startsWith(LEAN_TS_DIR + 'vendor' + path.sep)) return null;
  return `lean's own code threw ${e.name}: ${String(e.message).slice(0, 160)} (${f.text.slice(0, 160)})`;
}
export const leanCrashForTests = (o) => ts.getTokenPosOfNode(o); // the engine raises inside vendor/typescript: a node of undefined
export const leanThrowForTests = () => { throw new TypeError('a stand-in throws on purpose'); };
const ALLOCATION_MARK = Symbol.for('lean.allocationGuard');
const allocationStop = (what, n) => { throw new BudgetError(`an allocation of ${n} by ${what}, past the bound of ${ALLOCATION_BOUND}`); };
let hostGuarded = false;
function guardHostBuiltins() {
  if (hostGuarded) return; hostGuarded = true; const L = ALLOCATION_BOUND;
  if (!broken('allocation-guard-reads')) return guardHostReadOnce(L);
  const put = (o, k, f) => { if (o[k] && o[k][ALLOCATION_MARK]) return; Object.defineProperty(f, ALLOCATION_MARK, { value: true }); Object.defineProperty(o, k, { value: f, writable: true, configurable: true, enumerable: false }); };
  const from = Array.from; put(Array, 'from', { from(a, ...r) { if (a != null && typeof a === 'object' && typeof a[Symbol.iterator] !== 'function' && Number(a.length) > L) allocationStop('Array.from', Number(a.length)); return from.call(this, a, ...r); } }.from);
  const fill = Array.prototype.fill; put(Array.prototype, 'fill', { fill(...a) { if (this != null && Number(this.length) > L) allocationStop('Array.prototype.fill', Number(this.length)); return fill.apply(this, a); } }.fill);
  const repeat = String.prototype.repeat; put(String.prototype, 'repeat', { repeat(c) { const n = String(this).length * Number(c); if (n > L) allocationStop('String.prototype.repeat', n); return repeat.call(this, c); } }.repeat);
  for (const k of ['padStart', 'padEnd']) { const f = String.prototype[k]; put(String.prototype, k, { [k](n, ...r) { if (Number(n) > L) allocationStop('String.prototype.' + k, Number(n)); return f.call(this, n, ...r); } }[k]); }
}
// (lane m-speed, design/allocation-guard-once.md "reads") the guard must not change what the code observes: each wrapper
// reads each argument once, in the native's order, and hands the native the value it read. A length is read from its data
// property (never a getter, never through a proxy's traps: a lean fake is a proxy). nodejs#66159~h1/~h3: the wrapper
// read a repeat count twice (Number(c), then the native's ToNumber), so a fake count's valueOf answered twice per call;
// with one wrapper per context (LEAN_BREAK=allocation-guard-once) the two sides called it a different number of times
// and differed on an input whose code was the same on both sides (a WITNESS of the harness, not of the change).
// LEAN_BREAK=allocation-guard-reads: the wrappers read twice, as at 34b8da4cbc
const isProxy = createRequire(import.meta.url)('node:util').types.isProxy;
const dataLength = (o) => { // the number in o's own or inherited `length` data property, else null (an accessor, a proxy, none)
  if (o === null || (typeof o !== 'object' && typeof o !== 'function')) return null;
  for (let x = o; x !== null; x = Object.getPrototypeOf(x)) { if (isProxy(x)) return null; const d = Object.getOwnPropertyDescriptor(x, 'length'); if (d) return 'value' in d && typeof d.value === 'number' ? d.value : null; }
  return null;
};
const plainIterable = (o) => { // whether o has an @@iterator, read as dataLength reads a length; null when it cannot be read without code
  for (let x = o; x !== null; x = Object.getPrototypeOf(x)) { if (isProxy(x)) return null; const d = Object.getOwnPropertyDescriptor(x, Symbol.iterator); if (d) return 'value' in d ? d.value != null : null; }
  return false;
};
function guardHostReadOnce(L) {
  const put = (o, k, f) => { if (o[k] && o[k][ALLOCATION_MARK]) return; Object.defineProperty(f, ALLOCATION_MARK, { value: true }); Object.defineProperty(o, k, { value: f, writable: true, configurable: true, enumerable: false }); };
  const from = Array.from; put(Array, 'from', { from(a, ...r) { if (a != null && typeof a === 'object' && plainIterable(a) === false) { const n = dataLength(a); if (n !== null && n > L) allocationStop('Array.from', n); } return from.call(this, a, ...r); } }.from);
  const fill = Array.prototype.fill; put(Array.prototype, 'fill', { fill(...a) { const n = dataLength(this); if (n !== null && n > L) allocationStop('Array.prototype.fill', n); return fill.apply(this, a); } }.fill);
  const self = (t) => (t === null || t === undefined || typeof t === 'symbol' ? null : String(t)); // the native's ToString(this), once; null: the native throws for it
  const repeat = String.prototype.repeat; put(String.prototype, 'repeat', { repeat(c) { const t = self(this); if (t === null) return repeat.call(this, c); const k = Number(c); if (t.length * k > L) allocationStop('String.prototype.repeat', t.length * k); return repeat.call(t, k); } }.repeat);
  for (const k of ['padStart', 'padEnd']) { const f = String.prototype[k]; put(String.prototype, k, { [k](n, ...r) { const t = self(this); if (t === null) return f.call(this, n, ...r); const m = Number(n); if (m > L) allocationStop('String.prototype.' + k, m); return f.call(t, m, ...r); } }[k]); }
}
export const guardHostBuiltinsForTests = () => guardHostBuiltins(); // tests/allocation-guard-reads.mjs
export const hostGuardedForTests = () => hostGuarded; // tests/allocation-guard-once.mjs
// (m-hard-ask, exec/budget-stops.mjs) every budget stop lean raises, from one table; LEAN_BREAK=budget-stops: the first two only, as before
const BUDGET_STOP_FIRST = /^budget: (?:more than \d+ environment operations|an allocation of \d+ by \S+, past the bound of \d+)$/;
const BUDGET_STOP = { test: (h) => (broken('budget-stops') ? BUDGET_STOP_FIRST.test(h) : budgetStopOf(h) !== null) }; // (design/budget-input.md) the environment's count (fake.mjs TRACE_GUARD) as an observation's harness words
const harnessStop = (e) => e instanceof BudgetError || isTimeout(e) || e instanceof Suspended || e instanceof RenderLoop || e instanceof CallTimeout;
// a useContext read: the value of the nearest provider element of that context above the frame in the rendered tree;
// with none, the outside value, one fake per context, the same at every frame and every render (hooks.json, useContext)
function readContext(env, ctx, frame) {
  const stack = env.contextStack ?? [];
  for (let j = stack.length - 1; j >= 0; j--) if (stack[j].ctx === ctx) { logOnce(deepLog.contexts, `${frame} ${contextName(ctx)} provider`, { frame, context: contextName(ctx), from: 'provider' }); return stack[j].value; }
  logOnce(deepLog.contexts, `${frame} ${contextName(ctx)} outside`, { frame, context: contextName(ctx), from: 'outside' });
  const outside = (env.outsideContexts ??= new Map()); if (!outside.has(ctx)) outside.set(ctx, env.fake(`react:context:${contextName(ctx)}`));
  return outside.get(ctx);
}
// deep render: the tree the unit returned, walked top down; a same-package function component (a real function the
// sandbox linked, never a fake) at a component depth below k is called with its props on its own hook frame, keyed by
// its place (its owner's frame, then its order among the owner's component tags, as React keys a fiber), and its output
// walked in turn; a provider element's value is the context of everything below it; a component at depth k, and a
// package component (a fake), stays a handle: its name and props
function deepExpand(env, v, level, owner, counter) {
  if (Array.isArray(v)) return v.map((x) => deepExpand(env, x, level, owner, counter));
  if (!v || typeof v !== 'object' || v.__isFake || !Object.hasOwn(v, '$el')) return v;
  const type = v.$type; const out = { ...v };
  if (type !== undefined) Object.defineProperty(out, '$type', { value: type, enumerable: false });
  const inPlace = () => { out.children = v.children.map((c) => deepExpand(env, c, level, owner, counter)); return out; };
  if (leanMade(type) && (type.__leanProvider || type.__leanContext)) {
    const stack = (env.contextStack ??= []); stack.push({ ctx: type.__leanProvider ?? type, value: v.props.value });
    try { return inPlace(); } finally { stack.pop(); }
  }
  if (type && type.__leanConsumer) { // a consumer's child is a function of the nearest value, called where it is placed
    const f = v.children[0]; if (typeof f !== 'function') return inPlace();
    let r; try { r = f(readContext(env, type.__leanConsumer, `${owner || 'unit'}:Consumer`)); } catch (e) { if (harnessStop(e)) throw e; out.rendered = { threw: render(e) }; return out; }
    out.rendered = deepExpand(env, r, level, owner, counter); return out;
  }
  if (typeof type === 'function' && !type.__isFake) {
    const name = type.name || 'anonymous';
    if (level >= deepMode.depth) { logOnce(deepLog.handles, name, `at depth ${level + 1}, below the stated depth ${deepMode.depth}: its name and props, never its output`); return out; } // its children are props: React renders them only where it places them
    const frameKey = `${owner}${owner ? '>' : ''}${name}#${counter.seq += 1}`;
    const frames = (env.childFrames ??= new Map()); if (!frames.has(frameKey)) frames.set(frameKey, { hookSlots: [], effectSlots: [] });
    const saved = env.react.__pushFrame(frames.get(frameKey)); const was = env.deepFrame; env.deepFrame = frameKey;
    let r;
    try { r = type({ ...v.props, ...(v.children.length ? { children: v.children.length === 1 ? v.children[0] : v.children } : {}) }); }
    catch (e) { if (harnessStop(e)) throw e; out.rendered = { threw: render(e) }; out.deep = frameKey; return out; }
    finally { env.deepFrame = was; env.react.__popFrame(saved); }
    logOnce(deepLog.rendered, name, level + 1);
    out.rendered = deepExpand(env, r, level + 1, frameKey, { seq: 0 }); out.deep = frameKey;
    return out;
  }
  if (type && type.__isFake) logOnce(deepLog.handles, type.__fakePath, 'outside the package: its name and props; its children are rendered in place, as if it passed them through, and it provides no context');
  return inPlace();
}
const cloneFrames = (m) => (m ? new Map([...m].map(([k, f]) => [k, { ...f, hookSlots: f.hookSlots.slice(), effectSlots: f.effectSlots.slice(), ...(f.memoSlots ? { memoSlots: f.memoSlots.slice() } : {}) }])) : undefined); // (lane m-tail-proof) a frame's memo slots too (memo-slots)
const JSX_FRAGMENT = '';
const jsxRuntimeFor = (env) => { const j = (type, props, key) => jsxValue(type, props, key, env); return { jsx: j, jsxs: j, jsxDEV: j, Fragment: JSX_FRAGMENT, __esModule: true }; };

class RenderLoop extends Error { constructor(why) { super(`render-loop: ${why}`); this.name = 'RenderLoop'; } } // React's own limits: 25 re-renders from a setter during render, then it throws; effects that keep setting state re-render without end
// one commit: render until a setter during render stops changing the state (React re-renders at once, up to 25 times)
// (lane hs-host, design/hs-host-rerender-world.md) a render asks the world the questions the environment's first render asked:
// its calls are counted from where that render began (`useTheme()#1`, `t()#1` again, with their answers and their fault
// draws), as the purity check's second render is; the counts outside a render (a handler's, an effect's) go on from
// where they were. A re-render after a fired handler drew fresh answers and fresh faults for every call of the render,
// so most re-renders threw at a seeded fault, on both sides alike. LEAN_BREAK=hs-host-render-calls: one count for all
const renderCalls = (env, render) => {
  if (!env.react || broken('hs-host-render-calls')) return render();
  if (!env.renderCalls) { env.renderCalls = new Map(env.calls); return render(); }
  const outside = env.calls; env.calls = new Map(env.renderCalls);
  try { return render(); } finally { env.calls = outside; }
};
async function commitRender(env, call, ms) {
  let v, renders = 0;
  do { env.stateDirty = false; env.react?.__beginRender?.(); renders++; const r = renderCalls(env, call); v = (r && typeof r.then === 'function') ? await awaitUnit(env, r, ms) : r; if (deepMode.depth > 0 && env.react && isJsxValue(v)) { const tree = v; v = guardedCall(env, () => deepExpand(env, tree, 0, '', { seq: 0 }), ms); } if (env.stateDirty && renders >= 25) throw new RenderLoop('a setter during render re-rendered 25 times'); } while (env.stateDirty && env.react);
  return v;
}
// A hook's next render (lane w9du, design/w9du-hook-rerender.md). A hook (a unit that returns no element and holds hook
// slots or effects) is called by a component on every render of it, with the arguments that render passes, over the
// slots the renders before it left; what it is for (a value that follows its argument after a delay, the argument of
// the render before, a subscription that changes with its key) shows only on such a later render. After the call, its
// effects and its timers, the hook renders once more on the arguments of the next draw (gen.mjs inputsFor, the draw
// after this one, the same on both sides), over the slots the first render left: the effects whose deps changed run
// (cleanup first), the timers they arm fire, a state they set renders again; the arguments and what that render
// returned are a record of the trace (`rerender`); a throw of that render, or a stop of the harness in it, is that
// record's own (`rerender-throw`), never the call's outcome. LEAN_BREAK=w9du-hook-rerender: one render, as before
async function rerenderHook(env, unit, next, ms) {
  const call = () => guardedCall(env, () => unit.call(next), ms);
  try {
    let v = await commitEffects(env, call, ms, await commitRender(env, call, ms));
    if (env.timers.queue.some((e) => e.fired === 0)) { env.stateDirty = false; await runTimers(env, ms); if (env.stateDirty) v = await commitEffects(env, call, ms, await commitRender(env, call, ms)); }
    env.record('rerender', 'react', [render(next), render(await observeJsx(v, env))]);
  } catch (e) { env.record('rerender-throw', 'react', [render(next), e instanceof BudgetError || e instanceof RenderLoop || e instanceof Suspended || e instanceof CallTimeout || isTimeout(e) ? { stop: String(e.message).slice(0, 120) } : render(e)]); }
}
// after a commit: effects run (settleEffects), and an effect that set the state re-renders and settles again, bounded
async function commitEffects(env, call, ms, v) {
  for (let rounds = 0; ; rounds++) {
    env.stateDirty = false; await settleEffects(env, ms);
    if (!env.stateDirty) return v;
    if (rounds >= 1000) throw new RenderLoop('effects re-rendered 1000 times');
    v = await commitRender(env, call, ms);
  }
}
class Suspended extends Error { constructor(why) { super(`suspense: ${why}`); this.name = 'Suspended'; } } // a render that suspends (a thrown thenable, use(promise)): React would show a fallback and retry; lean has no model of that schedule
// hooks belong to React's render protocol, rather than the generic external callback fake
function reactRuntime(env) {
  let slot = 0;
  // (lane m-tail-proof, design/memo-slots.md) useMemo and useCallback hold a slot of their own order (memoSlot, beside the
  // state and effect slots, so their numbers and records are unchanged): the last deps and value. While every dep is the
  // same by Object.is, a render gets the same value or function back, as React gives it; with no deps array it is made
  // anew each render. Before, each render made a new one, so an effect or a memo listing it ran on every render and a
  // component whose effect sets state from it looped. LEAN_BREAK=memo-slots: made anew on every render, as before
  let memoSlot = 0;
  const memoized = (make, deps) => {
    if (broken('memo-slots')) return make();
    const i = memoSlot++; const ms = (env.memoSlots ??= []); const prev = ms[i];
    if (prev && Array.isArray(deps) && Array.isArray(prev.deps) && prev.deps.length === deps.length && prev.deps.every((d, k) => Object.is(d, deps[k]))) return prev.value;
    const value = make(); ms[i] = { deps: Array.isArray(deps) ? [...deps] : null, value }; return value;
  };
  // an effect is a slot too: its body and deps from the latest render, the deps it last ran with, its cleanup. At the
  // first render it joins the mount list (run once after the render); afterwards `settleEffects` re-runs it when a dep
  // changed by Object.is, cleanup first (React's rule)
  const effectSlot = (fn, deps, kind) => {
    const i = slot++; const key = `${kind}:${i}`; const es = (env.effectSlots ??= []); const prev = es[i];
    es[i] = { key, fn, deps, lastDeps: prev ? prev.lastDeps : undefined, cleanup: prev ? prev.cleanup : null, ran: prev ? prev.ran : false };
    if (!prev) { env.pending.push({ op: key, deps: render(deps) }); (env.reactEffects ??= []).push(fn); }
  };
  const runtime = {
    useMemo: (fn, deps) => memoized(() => fn(), deps),
    useCallback: (fn, deps) => memoized(() => fn, deps),
    useState: (initial) => { // slots are retained on the environment, keyed by call order, as React keys them: a second render reads the same slot
      const i = slot++; const key = `react:state:${i}`;
      const slots = (env.hookSlots ??= []);
      if (!(i in slots)) { slots[i] = typeof initial === 'function' ? initial() : initial; env.record('hook', key, [render(slots[i])]); }
      const value = slots[i];
      const setter = (next) => { const v = typeof next === 'function' && !next.__isFake ? next(slots[i]) : next; // a fake is the value the world answered, never an updater: calling it would ask the world what the app never asked
      if (!Object.is(v, slots[i])) env.stateDirty = true; slots[i] = v; }; // no trace record: the slots after the handler are the observation (observeJsx), so the order of setter calls inside one handler, React's batching, is not
      ownFunction(setter, env); // a setter handed on is this side's function: its handle is numbered and it is driven like the unit's own (design/callbacks.md)
      (env.setterIndex ??= new WeakMap()).set(setter, i); // the slot a setter writes: the loader's __lean_s mark turns it into position -> slot on the current frame
      return [value, setter];
    },
    useEffect: (fn, deps) => effectSlot(fn, deps, 'react:effect'),
    use: (x) => { if (x && typeof x.then === 'function') throw new Suspended('use(promise)'); return x; }, // a suspended render: no model of the fallback and the retry; the run ends as ASK:suspense
    useRef: (initial) => { const i = slot++; const slots = (env.hookSlots ??= []); if (!(i in slots)) slots[i] = { current: initial }; return slots[i]; }, // one box per slot, the same box on every render
    useId: () => { const i = slot++; const slots = (env.hookSlots ??= []); if (!(i in slots)) slots[i] = `:r${i}:`; return slots[i]; }, // a stable id per slot
    createContext: (defaultValue) => { const ctx = { __leanContext: `context#${env.contextCount = (env.contextCount ?? 0) + 1}`, displayName: undefined, _defaultValue: defaultValue }; ctx.Provider = { __leanProvider: ctx }; ctx.Consumer = { __leanConsumer: ctx }; return ctx; }, // React's own context: a provider element of it gives its value to everything rendered below it; the default is never read, since the nearest provider of a unit's root is outside the unit
    useContext: (ctx) => { const i = slot++; const slots = (env.hookSlots ??= []); if (leanMade(ctx) && ctx.__leanContext) { env.record('get', `react:context:${i}`); slots[i] = readContext(env, ctx, env.deepFrame ?? 'unit'); return slots[i]; } if (!(i in slots)) slots[i] = env.fake(`react:context:${ctx && ctx.__fakePath ? ctx.__fakePath : ctx && ctx.displayName ? ctx.displayName : 'anonymous'}`); env.record('get', `react:context:${i}`); return slots[i]; }, // the provided value is outside the unit: one fake per context, the same on every render
    useReducer: (reducer, initialArg, init) => { const i = slot++; const key = `react:state:${i}`; const slots = (env.hookSlots ??= []); if (!(i in slots)) { slots[i] = init ? init(initialArg) : initialArg; env.record('hook', key, [render(slots[i])]); } const dispatch = ownFunction((action) => { const v = reducer(slots[i], action); if (!Object.is(v, slots[i])) env.stateDirty = true; slots[i] = v; }, env); return [slots[i], dispatch]; },
    useLayoutEffect: (fn, deps) => effectSlot(fn, deps, 'react:layout-effect'), // as useEffect: after the render, in registration order (layout effects run first in React; one component, one order)
  };
  runtime.__beginRender = () => { slot = 0; memoSlot = 0; env.deepSeq = 0; }; // a render starts at slot 0 (React's call-order keying); the deep children restart their order too
  runtime.__pushFrame = (frame) => { const saved = { slot, memoSlot, hookSlots: env.hookSlots, effectSlots: env.effectSlots, memoSlots: env.memoSlots, hookFrame: env.hookFrame }; slot = 0; memoSlot = 0; env.hookSlots = frame.hookSlots; env.effectSlots = frame.effectSlots; env.memoSlots = (frame.memoSlots ??= []); env.hookFrame = frame; return saved; }; // a child's own hook frame (its own position -> slot map too)
  runtime.__popFrame = (saved) => { slot = saved.slot; memoSlot = saved.memoSlot; env.hookSlots = saved.hookSlots; env.effectSlots = saved.effectSlots; env.memoSlots = saved.memoSlots; env.hookFrame = saved.hookFrame; };
  const proxy = new Proxy(runtime, { get(t, p) { if (p === '__esModule') return true; if (p === 'default') return proxy; return p in t ? t[p] : env.module('react')[p]; } });
  env.react = runtime;
  return proxy;
}
// a rendered tree, observed to its last element: render's depth bound (six object levels) restarts at every element, so
// an element is never cut because of where it sits; a value inside a prop keeps the bound
const isJsxValue = (v) => (Array.isArray(v) ? v.some(isJsxValue) : !!v && typeof v === 'object' && !v.__isFake && Object.hasOwn(v, '$el'));
// the layer a front-end verdict names (research 18, 19: every verdict names its layer and its admitted set)
export const FRONT_END_OBSERVATION = Object.freeze({ layer: 'element tree', renders: 'one', handlers: 'each invoked once on a fake event, its result and requests recorded', effects: 'run once after the render, in registration order; cleanups recorded as pending', schedule: 'synchronous; microtasks drained after the call; timers recorded as pending, never fired' });
// handlers are observed after render and registered effects, in tree order, on a bounded event input
async function observeJsx(v, env) {
  if (Array.isArray(v)) { const items = []; for (const x of v) items.push(await observeJsx(x, env)); return items; }
  if (!v || typeof v !== 'object' || v.__isFake || !Object.hasOwn(v, '$el')) return v;
  const props = { ...v.props };
  for (const k of Object.keys(props)) if (/^on[A-Z]/.test(k) && typeof props[k] === 'function') {
    try { const returned = render(await props[k](env.fake(`react:event:${k}`))); props[k] = { $handler: { returned, slots: render(env.hookSlots ?? []) } }; } // the state the handler leaves, whatever the order of its setter calls
    catch (e) { if (e instanceof BudgetError) throw e; props[k] = { $handler: { threw: render(e), slots: render(env.hookSlots ?? []) } }; }
  }
  const children = [];
  for (const c of v.children) children.push(await observeJsx(c, env));
  const out = { ...v, props, children };
  if (Object.hasOwn(v, 'rendered')) out.rendered = await observeJsx(v.rendered, env); // the deep child's own tree, its handlers invoked like the parent's
  return out;
}

// the breadcrumb: the phase the harness is in, the input, and the file being loaded, so that a run whose event loop
// drains before a verdict names what was pending
export const crumb = { phase: 'start', input: null, loading: null, side: null, timedOut: 0, contention: 1, reading: 0 }; // reading (lane w9ee): the main thread's CPU seconds lean spent reading the project's types (common.mjs programReadings), outside the unit's bound // contention: this unit's measured CPU slowdown against the suite's idle-core baseline (cpuContention) // timedOut: calls that hit their own --ms bound so far (the unit bound admits each one its budget)
// a listener of the breadcrumb (worker.mjs sends each step to the process that holds the bound, so a killed run names where it was)
let crumbListener = null, costListener = null;
export const onCrumb = (f, costs = null) => { crumbListener = f; costListener = costs; };
// (lane m-speed, design/held-witness.md) a result the unit already holds, handed to the process that holds lane B's bound
// before an optional stage past it (the searches past a witness, the witness control): a kill at the bound then ends the
// unit with what it held, never ASK. LEAN_BREAK=held-witness: nothing is handed, a kill reads ASK, as before
let heldListener = null;
export const onHeld = (f) => { heldListener = f; };
const tellHeld = (make) => { if (!heldListener || broken('held-witness')) return; try { heldListener(make()); } catch { /* a result the channel cannot carry is not held */ } };
// The parent can terminate a busy worker between any two messages. Keep only
// argument shapes from the existing capture and CPU readings at input boundaries.
let cutInputs = null;
const secondsAtInput = () => threadCpuMilliseconds() / 1000;
const roundedSeconds = value => Math.max(0, Math.round(value * 1000) / 1000);
function argumentSize(entry) {
  const tag = entry.t;
  if (tag === 'value') {
    if (typeof entry.v === 'string') return { shape: 'string', length: entry.v.length };
    return { shape: entry.v === null ? 'null' : typeof entry.v };
  }
  if (['array', 'set', 'map', 'object'].includes(tag)) return { shape: tag, length: entry.v.length };
  if (tag === 'number') {
    const n = Math.abs(Number(entry.v));
    return { shape: tag, orderOfMagnitude: Number.isFinite(n) && n > 0 ? Math.floor(Math.log10(n)) : null };
  }
  if (tag === 'bigint') return { shape: tag, digits: entry.v.replace(/^-/, '').length };
  return { shape: tag };
}
function cutStep(phase, input) {
  if (!cutInputs) return;
  cutInputs.phase = phase === 'module' ? 'module evaluation' : phase === 'lane B' ? 'input preparation' :
    ['start', 'inputs', 'observed'].includes(phase) ? 'input preparation' : 'exploration';
  cutInputs.env = null;
  cutInputs.current = input === null ? null : { input, start: secondsAtInput(), size: phase === 'module' ? [] : null, statement: null };
}
function noteCutSide(env, args, side) {
  if (!cutInputs?.current) return;
  cutInputs.env = env;
  cutInputs.current.side = side;
  if (args && crumb.phase === 'lane B') cutInputs.phase = 'draw';
  cutInputs.current.statement = null;
  if (args) cutInputs.current.size = args.t === 'array' ? args.v.map(argumentSize) : null;
}
function costFrame() {
  if (!cutInputs) return undefined;
  const { current, env, completedInputs, costliestCompleted } = cutInputs;
  const site = env?.siteState?.current?.site;
  if (current && site?.file && Number.isInteger(site.start)) {
    current.statement = { file: site.file, start: site.start, end: site.end };
  }
  return { phase: env?.loading ? 'module evaluation' : cutInputs.phase, completedInputs, current, costliestCompleted };
}
function completeCutInput() {
  if (!cutInputs?.current) return;
  costFrame();
  const { start, ...input } = cutInputs.current;
  const cpuSeconds = roundedSeconds(secondsAtInput() - start);
  if (!cutInputs.costliestCompleted || cpuSeconds > cutInputs.costliestCompleted.cpuSeconds) {
    cutInputs.costliestCompleted = { ...input, cpuSeconds };
  }
  cutInputs.completedInputs++;
  cutInputs.current = null;
  cutInputs.env = null;
  costListener(costFrame());
}
function cutDetail(frame, cpuAtCut) {
  const { current, ...detail } = frame;
  if (!current) return { ...detail, current: null };
  const { start, ...input } = current;
  return { ...detail, current: { ...input, cpuSeconds: roundedSeconds(cpuAtCut - start) } };
}
const tellCrumb = () => { if (crumbListener) crumbListener({ phaseSeconds: phaseSnapshot(), ownCpuSeconds: crumb.ownCpuSeconds ?? null, ...(crumb.hunkCost ? { hunkCost: crumb.hunkCost } : {}), phase: crumb.phase, input: crumb.input, side: crumb.side, loading: crumb.loading, timedOut: crumb.timedOut, contention: crumb.contention, reading: crumb.reading, programs: crumb.programs, ...(crumb.seen ? { seen: crumb.seen } : {}) }, costFrame()); };
onProgramReading((r) => { crumb.reading = r.cpuMs / 1000; crumb.programs = { built: r.programs, files: r.files, parsed: r.parsed }; tellCrumb(); }); // (lane w9ee) each program lean builds tells the process that holds the bound what it cost
const callTimedOut = () => { crumb.timedOut++; tellCrumb(); }; // a call that hit its own bound: paid for by that bound, reported to the process that holds the unit's
// the unit's CPU slowdown is sampled at its start and at every input (a short spin, about 10 ms): a thread moves between
// cores of different speed and shares them, so one sample at the start is not the unit's rate; the running mean is
const rateSamples = [];
const sampleContention = () => { const base = Number(process.env.LEAN_CPU_BASELINE); if (!(base > 0)) return; rateSamples.push(cpuRateNsPerIter(2_000_000, 3)); const mean = rateSamples.reduce((a, b) => a + b, 0) / rateSamples.length; crumb.contention = Math.min(CONTENTION_CAP, Math.max(1, mean / base)); loadFactor = crumb.contention; }; // the measured slowdown is also the wall allowance of every in-process watchdog: one model of this core's speed, not a run-queue estimate beside it
// (lane hs-unit-cost) LEAN_UNIT_TRACE=1, a measuring aid off by default: the worker's thread CPU per phase of the unit (each
// step's name, from one step to the next) and per compared run its CPU, the changed statements and targets it completed
// first, whether its observations were new and whether the sides differed; one stderr line `lean unit-trace {...}` at
// the run's end, never in a record (a CPU reading in a record breaks two runs' byte-equality)
const unitTrace = process.env.LEAN_UNIT_TRACE === '1' ? { t0: 0, phase: 'start', at: 0, phases: {}, runs: [], seen: new Set(), shapes: new Set(), statements: null, targets: null } : null;
const traceStart = () => { if (!unitTrace) return; const now = boundNow(); Object.assign(unitTrace, { t0: now, phase: 'start', at: now, phases: {}, runs: [], seen: new Set(), shapes: new Set(), statements: null, targets: null }); }; // each unit's own: a process that runs several units in turn (pr.mjs's in-process runs) starts each at its own CPU
const tracePhase = (phase) => { if (!unitTrace) return; const now = boundNow(); unitTrace.phases[unitTrace.phase] = (unitTrace.phases[unitTrace.phase] ?? 0) + now - unitTrace.at; unitTrace.phase = phase; unitTrace.at = now; };
const traceRun = (kind, hits, oP, oC, status) => { if (!unitTrace || unitTrace.runs.length >= 20000) return; const st = unitTrace.statements, tg = unitTrace.targets; let s = 0, g = 0; for (const h of hits ?? []) { if (unitTrace.seen.has(h)) continue; if (st?.has(h)) { s++; unitTrace.seen.add(h); } else if (tg?.has(h)) { g++; unitTrace.seen.add(h); } } const k = JSON.stringify([oP ?? null, oC ?? null]); const o = unitTrace.shapes.has(k) ? 0 : (unitTrace.shapes.add(k), 1); unitTrace.runs.push([kind, Math.round(boundNow() - unitTrace.t0), s, g, o, status === 'diff' ? 1 : 0]); };
const traceEnd = (unit, verdict) => { if (!unitTrace) return; tracePhase('end'); console.error(`lean unit-trace ${JSON.stringify({ unit, verdict, cpuMs: Math.round(boundNow() - unitTrace.t0), before: Math.round(unitTrace.t0), statements: unitTrace.statements?.size ?? null, targets: unitTrace.targets ? unitTrace.targets.size + (unitTrace.statements?.size ?? 0) : null, phases: Object.fromEntries(Object.entries(unitTrace.phases).map(([k, v]) => [k, Math.round(v)])), runs: unitTrace.runs })}`); };
setStageSource(() => crumb.phase ?? null); // (lane m-hard-survivors-host-truth) the stage a host note names: the one the worker's step names
// (lane m-hard-survivors-unit-bound, build 1) the thread's CPU per step name, always on (bound.phaseSeconds); the crumbs carry
// it so a killed worker's parent still has it. LEAN_BREAK=phase-seconds: none
const phaseAcc = { phase: 'start', at: 0, seconds: {} };
const phaseReset = () => { phaseAcc.phase = 'start'; phaseAcc.at = boundNow(); phaseAcc.seconds = {}; };
const phaseStep = (p) => { if (broken('phase-seconds')) return; const now = boundNow(); phaseAcc.seconds[phaseAcc.phase] = (phaseAcc.seconds[phaseAcc.phase] ?? 0) + (now - phaseAcc.at) / 1000; phaseAcc.phase = p; phaseAcc.at = now; };
export const phaseSnapshot = () => { if (broken('phase-seconds')) return null; const out = {}; for (const [k, v] of Object.entries(phaseAcc.seconds)) out[k] = Math.round(v * 100) / 100; out[phaseAcc.phase] = Math.round(((phaseAcc.seconds[phaseAcc.phase] ?? 0) + (boundNow() - phaseAcc.at) / 1000) * 100) / 100; return out; };
const step = (phase, input = null) => { tracePhase(phase); phaseStep(phase); cutStep(phase, input); crumb.phase = phase; crumb.input = input; crumb.side = null; if (input !== null) sampleContention(); tellCrumb(); };
export const crumbText = () => `pending: ${crumb.phase}${crumb.input !== null ? ` (input ${crumb.input})` : ''}${crumb.loading ? `, loading ${crumb.loading}` : ''}${crumb.escaped ? `; an error escaped the harness: ${crumb.escaped}` : ''}`;
// a run never ends without a verdict: when the event loop drains while the verdict is still owed (a promise nobody
// will settle, no timer or handle left), the run reports ASK naming what was pending, writes it to --out, and exits 2
let guarded = false; // a caller armed the guard: a run drained in the child drains it too (runPair), so its guard answers as before
export function verdictGuard(out, shape = (r) => r) {
  let owed = true; guarded = true;
  const drained = () => {
    if (!owed) return; owed = false;
    const res = shape({ verdict: 'ASK', reason: `harness: the run ended before a verdict; ${crumbText()}` });
    const text = JSON.stringify(res, null, 1);
    let wrote = null; if (out) { try { fs.writeFileSync(out, text); wrote = out; } catch (e) { console.log(`--out not written: ${e.message}`); } } // the verdict is printed even when --out cannot be written
    console.log(wrote ? `${res.verdict}: ${res.reason} -> ${wrote}` : text);
    process.exit(2);
  };
  process.on('beforeExit', drained);
  process.on('uncaughtException', (e) => { crumb.escaped = String(e && e.message || e).slice(0, 300); }); // the late-error hooks keep the process alive past an escaped error; the guard names it
  return { settle() { owed = false; process.off('beforeExit', drained); } };
}

// ----- the decorator contract table (translate/decorators.json): lane B applies each listed row in its fakes -----
// A guard row registers its guards on the class or on the handler, and a call of the handler runs them first (class
// guards, then method guards): a guard that answers false throws ForbiddenException before the body. A pipe row
// registers its pipes on the parameter, and the call passes the argument through each. A metadata row writes a cell of
// the sandbox's metadata store (keyed by the target object, then the key), which the sandbox's Reflect.getMetadata and
// Nest's Reflector read. Every other decorator keeps the rule of the loader below: one of the package's own code is
// applied as TypeScript's __decorate applies it; a fake one is run for its reads, its result never replaces the class or
// the member.
class ForbiddenException extends Error { constructor() { super('Forbidden resource'); this.name = 'ForbiddenException'; } }
const decoStore = (env) => (env.decorations ??= { guards: new Map(), pipes: new Map(), cells: new Map(), written: [] });
const seededUnit = (env, tag) => crypto.createHash('sha256').update(`${env.seed}:${tag}`).digest().readUInt32BE(0) / 4294967296; // the same on both sides for the same question, never drawn from the shared stream
// a stable name for a guard or a pipe: a same-file class by its name, a fake by its path with the arguments of the
// call or construction that made it (never its call counter, which another decorator of the file would shift)
function decoLabel(env, x) {
  if (x && x.__isFake) {
    const path = x.__fakePath, m = /^(new )?(.*?)(?:\(\))?#(\d+)$/.exec(path);
    if (!m) return path;
    let seen = 0; const op = m[1] ? 'new' : 'call';
    for (const r of env.trace) if (r.op === op && r.path === m[2] && ++seen === Number(m[3])) return `${m[1] ?? ''}${m[2]}(${JSON.stringify(r.args)})`;
    return `${m[1] ?? ''}${m[2]}`;
  }
  if (typeof x === 'function') return `class:${x.name || 'anonymous'}`;
  if (x && typeof x === 'object') return `instance:${x.constructor?.name ?? 'Object'}`;
  return String(x);
}
const metaCell = (env, target, prop) => { const s = decoStore(env); let byProp = s.cells.get(target); if (!byProp) s.cells.set(target, byProp = new Map()); const pk = prop === undefined ? '\u0000' : prop; let m = byProp.get(pk); if (!m) byProp.set(pk, m = new Map()); return m; };
function defineMeta(env, key, value, target, prop) { metaCell(env, target, prop).set(key, value); decoStore(env).written.push({ key, target, prop }); }
// a read walks the target's prototype chain (reflect-metadata's OrdinaryGetMetadata); a fake target stands for a
// handler the framework hands in: it reads one of the cells written with that key, in write order, or none, chosen by
// the seed and the fake's path, the same choice on both sides
function getMeta(env, key, target, prop) {
  if (target && target.__isFake) {
    const ws = decoStore(env).written.filter((w) => w.key === key && w.prop === prop && !(w.target && w.target.__isFake));
    const i = Math.floor(seededUnit(env, `metadata:${target.__fakePath}:${String(key)}`) * (ws.length + 1));
    return i < ws.length ? metaCell(env, ws[i].target, prop).get(key) : undefined;
  }
  for (let t = target; t !== null && t !== undefined && (typeof t === 'object' || typeof t === 'function'); t = Object.getPrototypeOf(t)) {
    const byProp = decoStore(env).cells.get(t); const m = byProp && byProp.get(prop === undefined ? '\u0000' : prop);
    if (m && m.has(key)) return m.get(key);
  }
  return undefined;
}
function metadataReflect(env) {
  const R = {}; for (const k of Reflect.ownKeys(Reflect)) if (typeof Reflect[k] === 'function') R[k] = Reflect[k];
  R.getMetadata = (key, target, prop) => getMeta(env, key, target, prop);
  R.defineMetadata = (key, value, target, prop) => { env.record('call', 'Reflect.defineMetadata', [render(key), render(value), target && target.__isFake ? target.__fakePath : decoLabel(env, target)]); defineMeta(env, key, value, target, prop); };
  return R;
}
// Nest's Reflector over the same store (@nestjs/core 11: get, getAll, getAllAndOverride, getAllAndMerge)
function metadataReflector(env) {
  const get = (key, target) => getMeta(env, key, target);
  const getAll = (key, targets) => (targets ?? []).map((t) => get(key, t));
  const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
  return {
    get, getAll,
    getAllAndOverride: (key, targets) => { for (const t of targets ?? []) { const v = get(key, t); if (v !== undefined) return v; } return undefined; },
    getAllAndMerge: (key, targets) => { const vs = getAll(key, targets).filter((v) => v !== undefined); if (!vs.length) return vs; if (vs.length === 1) return isObj(vs[0]) ? vs[0] : [vs[0]]; return vs.reduce((a, b) => (Array.isArray(a) ? a.concat(b) : isObj(a) && isObj(b) ? { ...a, ...b } : [a, b])); },
  };
}
// the module answer for a package of the table: its guard, pipe and SetMetadata exports apply their rows; every other
// export is the package's fake
function decoratedModule(env, spec) {
  const rows = [...decoratorTable().decorators, ...decoratorTable().metadata].filter((r) => r.package === spec && (r.kind === 'guard' || r.kind === 'pipe' || r.export === 'SetMetadata'));
  if (!rows.length) return null;
  const cache = (env.decoModules ??= new Map()); if (cache.has(spec)) return cache.get(spec);
  const over = {};
  for (const r of rows) {
    if (r.kind === 'guard') over[r.export] = (...guards) => { const labels = guards.map((g) => decoLabel(env, g)); return function (target, key) { const s = decoStore(env); const k = key === undefined ? '' : String(key); let m = s.guards.get(target); if (!m) s.guards.set(target, m = new Map()); m.set(k, [...(m.get(k) ?? []), ...guards.map((g, i) => ({ guard: g, label: labels[i] }))]); }; };
    if (r.kind === 'pipe') over[r.export] = (...args) => { const pipes = typeof args[0] === 'string' ? args.slice(1) : args; const labels = pipes.map((p) => decoLabel(env, p)); return function (target, key, index) { if (!pipes.length || typeof index !== 'number') return; const s = decoStore(env); let m = s.pipes.get(target); if (!m) s.pipes.set(target, m = new Map()); const k = String(key); let byIndex = m.get(k); if (!byIndex) m.set(k, byIndex = new Map()); byIndex.set(index, [...(byIndex.get(index) ?? []), ...pipes.map((p, i) => ({ pipe: p, label: labels[i] }))]); }; };
    if (r.export === 'SetMetadata') over[r.export] = (key, value) => function (target, k, desc) { defineMeta(env, key, value, desc && desc.value !== undefined ? desc.value : target); };
  }
  const base = env.module(spec);
  const mod = new Proxy(base, { get: (t, p) => (typeof p === 'string' && Object.hasOwn(over, p) ? over[p] : t[p]) });
  cache.set(spec, mod);
  return mod;
}
// a guard's verdict: a same-file guard class runs its own canActivate on a fake receiver and a fake context; any other
// guard is a seeded answer, true about seven times in ten, the same on both sides for the same guard and input
function guardVerdict(env, g) {
  const G = g.guard;
  if (typeof G === 'function' && !G.__isFake && G.prototype && typeof G.prototype.canActivate === 'function') return G.prototype.canActivate.call(Object.create(G.prototype), env.fake(`guard:${g.label}:context`));
  if (G && typeof G === 'object' && !G.__isFake && typeof G.canActivate === 'function') return G.canActivate(env.fake(`guard:${g.label}:context`));
  env.record('call', `guard:${g.label}.canActivate`, []);
  return seededUnit(env, `guard:${g.label}`) < 0.7;
}
// a pipe's result: a same-file pipe runs its own transform; any other pipe answers a value of the parameter's declared
// type, seeded by the pipe and the argument it received
function pipeResult(env, p, raw, pspec) {
  const P = p.pipe;
  if (typeof P === 'function' && !P.__isFake && P.prototype && typeof P.prototype.transform === 'function') return P.prototype.transform.call(Object.create(P.prototype), raw, env.fake(`pipe:${p.label}:metadata`));
  if (P && typeof P === 'object' && !P.__isFake && typeof P.transform === 'function') return P.transform(raw, env.fake(`pipe:${p.label}:metadata`));
  env.record('call', `pipe:${p.label}.transform`, [render(raw)]);
  const path = `pipe:${p.label}(${JSON.stringify(render(raw))})`;
  return pspec ? env.typed(path, pspec) : env.answer(path);
}
// a call of a handler through its listed guards and pipes (Nest's order: guards, then pipes, then the handler)
function routeCall(env, Cls, member, args, spec, run) {
  const s = env.decorations; if (!s) return run(args);
  const guards = [...(s.guards.get(Cls)?.get('') ?? []), ...(s.guards.get(Cls.prototype)?.get(member) ?? [])];
  const pipes = s.pipes.get(Cls.prototype)?.get(member);
  if (!guards.length && !pipes) return run(args);
  const piped = () => { const a = [...args]; if (pipes) for (const [i, list] of pipes) for (const p of list) a[i] = pipeResult(env, p, a[i], spec.params[i]?.spec ?? null); return run(a); };
  const step = (i) => {
    if (i >= guards.length) return piped();
    const v = guardVerdict(env, guards[i]);
    const decide = (ok) => { if (!ok) { env.record('guard-deny', guards[i].label, []); throw new ForbiddenException(); } return step(i + 1); };
    return v && typeof v.then === 'function' ? v.then(decide) : decide(v);
  };
  return step(0);
}

// one sandbox per side: a module cache, the fakes, the frozen globals
// The WHATWG event classes every host a program runs on holds with one standard behaviour (Node >= 15, every browser,
// React Native): `class LegacySyntheticEvent extends Event` (react-native-renderer) loads only where `Event` is defined,
// and a module that defines one is no less the program's for it. They are Node's own classes, pure of the world but for
// an event's `timeStamp`, which reads the input's clock (performance.now) as a read of `performance.now()` does, so both
// sides of a pair read the same instant. design/lib-globals.md keeps the other host names (`navigator`, `location`)
// absent. LEAN_BREAK=w9bb-platform-events: none of them, `Event is not defined` at the module's load
function platformEvents(now) {
  if (broken('w9bb-platform-events')) return {};
  const timed = (Base) => ({ [Base.name]: class extends Base { get timeStamp() { return now(); } } })[Base.name]; // keeps its name: `Event`, never an anonymous subclass
  return { Event: timed(Event), EventTarget, CustomEvent: timed(CustomEvent), DOMException };
}
// (lane q-world-tests, design/node-timer-handles.md) Under a node test environment (the reading of the repository's test
// configuration, environment.mjs: not jsdom, happy-dom or a browser) the timers answer Node's Timeout, not a browser's
// number: `setInterval(beat, ms).unref()` (a heartbeat that must not keep the process alive) ran `unref is not a
// function` on lean's account, the unit stopped at its first statement and every test of it was the world's. The
// handle holds Node's members on the same virtual clock (ref, unref, hasRef, refresh, close, the id as its primitive)
// and the clear functions read its id; no reading or a browser kind keeps the number. LEAN_BREAK=node-timer-handles:
// the number everywhere, as before
const timerIds = new WeakMap();
const timerId = (h) => (h !== null && typeof h === 'object' && timerIds.has(h) ? timerIds.get(h) : h);
function nodeTimer(env, id, clear) {
  const reading = env.environment;
  if (!reading || hostObjects(reading) || broken('node-timer-handles')) return id;
  const h = { ref: () => h, unref: () => h, hasRef: () => true, refresh: () => h, close: () => { env.clearTimer(id, clear); return h; }, [Symbol.toPrimitive]: () => id };
  timerIds.set(h, id);
  return h;
}

// ----- (lane m-tail-proof, design/run-held-standins.md) the graph a load met: the files it loaded and what it held -----
// Per importing file: the files of the repository it loaded (a relative import, a mapped alias) and the bare specifiers
// the environment answered (a handle, a library fake, a decorated package), so the module test stands in for exactly the
// modules lean's run held where the unit's graph meets them. LEAN_BREAK=run-held-standins: nothing noted
function loadedEdge(env, from, file, exports) {
  if (!broken('run-held-standins')) { const g = (env.loadGraph ??= { files: new Map(), held: new Map() }); const s = g.files.get(from) ?? new Set(); g.files.set(from, s.add(path.resolve(file))); }
  return exports;
}
function heldEdge(env, from, spec) {
  if (broken('run-held-standins')) return;
  const g = (env.loadGraph ??= { files: new Map(), held: new Map() }); const s = g.held.get(from) ?? new Set(); g.held.set(from, s.add(spec));
}
// the held specifiers the graph from `start` meets, each with the files that import it: [[spec, [file...]]...]
// (lane m-hard-ask, design/run-held-standins.md, the lead's rule) a held module a written test stands in for: one the load
// asked something of (a request on the load's trace past the linker's own reads: a call, a read of a member, a key listing).
// A module the load held and asked nothing of stays real in the runner, as the runner loads it; a stand-in's answer there
// is not the program's. (One whose load fails, or that a case asks of, is stood in for by its own rule.)
// LEAN_BREAK=held-asked-only: every held module, as before
export const askedAtLoad = (trace, spec) => broken('held-asked-only') || (trace ?? []).some((t) => t && !t.link && typeof t.path === 'string' && (t.path === `module:${spec}` || ['.', '(', '#', '['].some((c) => t.path.startsWith(`module:${spec}${c}`))));
export function heldFrom(env, start) {
  const g = env.loadGraph; if (!g) return [];
  const seen = new Set([path.resolve(start)]), queue = [path.resolve(start)], out = new Map();
  while (queue.length) {
    const f = queue.shift();
    for (const spec of g.held.get(f) ?? []) (out.get(spec) ?? out.set(spec, new Set()).get(spec)).add(f);
    for (const t of g.files.get(f) ?? []) if (!seen.has(t)) { seen.add(t); queue.push(t); }
  }
  return [...out].map(([spec, files]) => [spec, [...files]]);
}
export function sandbox(env, root) {
  const sideAlias = new Map(); // (lane w9g11) real abs -> this side's copy, set when the side's entry loads
  const aliased = (f) => (f ? sideAlias.get(path.resolve(f)) ?? f : f);
  captureEnvironment(env);
  env.packageRoot = root; // where the unit's package.json is looked for: the version ranges it declares (fakes/lib/range.mjs)
  const cache = new Map();
  env.siteState = { current: null, completed: null, fault: null, files: Object.create(null), hits: null };
  // (lane hs-other, design/hs-other-load-init.md) a binding of the unit's own module whose initialiser threw while the
  // module loaded (compileWithSites initMarks: a call, a parse of a value lean's world answered, a file the run drew)
  // holds lean's varied answer for it (`load:<name>`), as an imported module's unset state cell does (w9bm), and
  // the load goes on; the throw is kept (env.loadInits), and mountSides runs the unit only when every side's initialisers
  // threw the same. A harness stop, a budget and a free name throw as before, and so does every other module's.
  // LEAN_BREAK=hs-other-load-init: no initialiser is marked, so the throw ends the load (w9ep's keepThrow then holds it)
  const ownLoads = new Set();
  if (!broken('hs-other-load-differs')) env.siteState.enter = (f, index) => { if (ownLoads.has(f)) env.loadAt = index; }; // the unit's own module's top-level statement now running (moduleMarks); runModuleUnit sets its own
  env.siteState.loadInit = (file, name, e) => {
    if (!env.loading || !ownLoads.has(file) || harnessStop(e) || e instanceof BudgetError || (e && e.name === 'ReferenceError' && /^[A-Za-z_$][\w$]* is not defined$/.test(String(e.message)))) throw e;
    (env.loadInits ??= []).push({ name, shown: JSON.stringify(render(e)) });
    return env.answer(`load:${name}`); // named by the binding alone: the two sides' own files have two names
  };
  // (the lead, design/reach-gates.md) a statement that holds a changed line is running: the running statement lies in
  // one (search.mjs changedStatements: the statement, or a function of its file it calls), or it is a statement of a file
  // with no change, reached since such a statement began (a function of another file the changed statement calls)
  let changedOpen = false;
  const changedRuns = () => { const s = env.siteState.current?.site, q = s?.file ? probes?.get(s.file) : null; if (q) changedOpen = !!q.changedStatements?.length && q.changedStatements.some(([a, b]) => s.start >= a && s.start <= b); return changedOpen; };
  env.catchMove = () => { const s = env.siteState.current?.site, p = s?.file ? probes?.get(s.file) : null; return (!!p?.catchTries?.length && p.catchTries.some(([a, b]) => s.start >= a && s.start <= b)) || changedRuns(); }; // (lane w9eo) the running statement lies in a try block whose catch holds a change (search.mjs catchTries)
  env.siteState.f = factHook(env); // a marked call site (callee-trace.mjs): recorded when env.factLog is set, else the call as written
  env.siteState.nf = (text) => notCallableIn(env.ctx)(text); // (lane m-hard-survivors-read-parity) a marked call whose callee is no function: the engine's TypeError of the program's realm, no second read
  env.siteState.b = (file, k, v) => { const hits = env.siteState.handedAside ? (env.siteState.handedHits ??= new Set()) : env.siteState.hits, p = hits && probes?.get(file); if (p) { const key = p.keys.b[k]; hits.add(outcomeOf(p.table[k], v) === 'T' ? key.T : key.F); if (key.s) { hits.add(key.s); noteHunks(env, p.reachHunks?.[key.sid], 'statement'); } } return v; }; // a branch probe (search.mjs): the outcome is recorded while the unit runs, the value goes back unchanged; a branch that is a changed statement's point also records that statement
  env.siteState.r = (file, id, v) => { const hits = env.siteState.handedAside ? (env.siteState.handedHits ??= new Set()) : env.siteState.hits, p = hits && probes?.get(file); if (p) { hits.add(p.keys.r[id]); noteHunks(env, p.reachHunks?.[id], 'statement'); } return v; }; // a changed statement's probe (search.mjs reachTable): its point was evaluated
  // a meet probe (search.mjs meetMarks, lane w9bm): the left value (a lookup's receiver) held, then the right (the
  // argument) recorded against it while the search lists its meets; both go back unchanged. A stack per site, so a
  // comparison whose right side runs the same site again pairs its own values
  // (lane hs-planted-reach, design/hs-planted-reach.md) a cell of the unit's own module (cells.mjs cellMarks): its first
  // read in the run, outside the load and while the program has written none, takes the world's answer (fake.mjs cell,
  // `cell:<name the file goes by>.<name>`, so both sides read one path); a write of the program's makes it the program's
  const cellSeen = new Set();
  env.siteState.cf = (file, name) => !env.loading && !cellSeen.has(`${file}\0${name}`);
  env.siteState.ca = (file, name, v) => { cellSeen.add(`${file}\0${name}`); return env.cell(`cell:${path.relative(root || path.dirname(file), nameOf(file))}.${name}`, v); };
  env.siteState.cw = (file, name) => { if (!env.loading) cellSeen.add(`${file}\0${name}`); };
  // (m-hard-ask, design/new-unit-starts.md "per site", the repair of 22 Nov) while a new unit's draw records its meets
  // (meetOnly: its keyed reads and lookups only), a site outside that set holds nothing at all, and a site in it holds at
  // most SITE_MEET_HOLDS values in one call: what one call records is bounded per site, never by the passes of a loop
  // (tests/verdict-first.mjs: a loop of 1,000,000 passes held a value at each compare on each pass, about two million
  // holds, and its first call ran past the call's CPU bound). The site's key string is made once per site (siteKey).
  // meetHolds counts the holds of the call (the record's bound.meetHolds). LEAN_BREAK=meet-site-bound: as before
  // Each site has one record (siteOf: its key, whether the draw's meetOnly holds it, its holds in this call, stamped by
  // the call S.meetCall), so a pass of a loop does one lookup and builds nothing.
  const siteBound = !broken('meet-site-bound');
  const holdOn = (S, r) => {
    if (S.meetOnly && siteBound) {
      if (r.onlyOf !== S.meetOnly) { r.onlyOf = S.meetOnly; r.only = S.meetOnly.has(r.key); }
      if (!r.only) return false;
      if (r.call !== S.meetCall) { r.call = S.meetCall; r.tries = 0; }
      if (r.tries >= SITE_MEET_HOLDS) return false;
      r.tries++;
    }
    S.meetHolds = (S.meetHolds ?? 0) + 1; return true;
  };
  // (the repair of 23 Nov) while meetOnly is set (a new unit's draw: its keyed reads and lookups only, the sites mx and mt
  // hold), a compare's site (ml) and a switch's (ms) are never recorded: they return at once, no lookup at all, and the
  // compare's second probe (m) finds nothing held unless a keyed read or a lookup held one in this call
  env.siteState.ml = (file, k, v) => { const S = env.siteState; if (S.meets) { if (S.meetOnly && siteBound) return v; const r = siteOf(file, k); if (!holdOn(S, r)) return v; const st = (S.meetHeld ??= new Map()); if (!st.has(r.key)) st.set(r.key, []); st.get(r.key).push(meetHeld(v)); } return v; };
  // (lane hs-planted-reach, design/hs-planted-reach.md) a switch (search.mjs meetTable 'switch'): the discriminant held
  // (`ms`), each case's value it is compared with recorded against it (`mc`) as an equality's right side is; both back unchanged
  env.siteState.ms = (file, k, v) => { const S = env.siteState; if (S.meets) { if (S.meetOnly && siteBound) return v; const r = siteOf(file, k); if (holdOn(S, r)) (S.switchHeld ??= new Map()).set(r.key, meetHeld(v)); } return v; };
  env.siteState.mc = (file, k, v) => { const held = env.siteState.switchHeld?.get(siteOf(file, k).key), ms = env.siteState.meets; if (held && ms && ms.length < 64) { const got = meetPairOf(held, v); for (const pair of !got ? [] : Array.isArray(got) ? got : [got]) if (!ms.some((x) => Object.is(x.a, pair.a) && x.at === pair.at && x.bs.length === pair.bs.length && x.bs.every((b, i) => Object.is(b, pair.bs[i])))) ms.push(pair); } return v; };
  env.siteState.mx = (file, k, v) => { const S = env.siteState; if (S.meets) { const r = siteOf(file, k); if (!holdOn(S, r)) return v; const st = (S.meetHeld ??= new Map()); if (!st.has(r.key)) st.set(r.key, []); st.get(r.key).push(keyedHeld(v)); } return v; }; // (q-unreached, design/keyed-reads.md) a keyed read's table (search.mjs meetTable 'keyed')
  env.siteState.mt = (file, k, v) => { const S = env.siteState; if (S.meets) { const r = siteOf(file, k); if (!holdOn(S, r)) return v; const st = (S.meetHeld ??= new Map()); if (!st.has(r.key)) st.set(r.key, []); st.get(r.key).push(meetReceiver(v)); } return v; }; // a lookup's receiver (search.mjs meetReceiver, lane w9di): a string is held as text
  // (the repair of 23 Nov, design/new-unit-starts.md) while meetOnly is set, the recorders below (a constructor's or a
  // class test's receiver, an absorbed value, a flag test, an emptiness test, a held object, an order compare) record
  // nothing and return at once, as the design states: only the draw's keyed reads and lookups record. Before, an order
  // compare in a loop's own condition held a value and built two keys on every pass
  const quietMeets = () => !!env.siteState.meetOnly && siteBound;
  env.siteState.mi = (file, k, v, C) => { const ms = env.siteState.meets; if (ms && ms.length < 64 && !quietMeets()) { const pair = ctorPairOf(v, C); if (pair && !ms.some((x) => x.cls === pair.cls && x.at === pair.at)) ms.push(pair); } return v; }; // (lane m-hard-ask-shape-gaps) a constructor identity's receiver, back unchanged
  env.siteState.mr = (file, k, v, C) => { const ms = env.siteState.meets; if (ms && ms.length < 64 && !quietMeets()) { const pair = classPairOf(v, C); if (pair && !ms.some((x) => x.cls === pair.cls && x.at === pair.at)) ms.push(pair); } }; // (lane m-reach, design/m-reach-class-meets.md) a class test's two sides
  // (design/survivor-clock-meets.md) a difference whose one operand is a clock reading of the writer's run and whose other
  // is a number the world answered (found by identity among the run's last answers): a meet that gives that answer the
  // reading at offsets the run read: one below and one above it, and, for each number the difference meets next in its
  // statement (`state.mk`: a divisor, a comparand), half and one and a half of that number past it. The writer's path
  // only (siteState.writerTruth). LEAN_BREAK=survivor-clock-meets: none
  const clockOffsets = (S, key, y) => { const out = [y - 1, y + 1]; for (const K of S.clockNext?.get(key) ?? []) out.push(y + Math.round(K / 2), y + Math.round(1.5 * K)); return out; };
  env.siteState.ma = (file, k, v) => { const S = env.siteState; if (S.writerTruth && S.meets && !broken('survivor-clock-meets')) (S.clockLeft ??= new Map()).set(`${file}:${k}`, v); return v; };
  env.siteState.mb = (file, k, v) => {
    const S = env.siteState; if (!S.writerTruth || !S.meets || S.meets.length >= 64 || broken('survivor-clock-meets') || !S.clockReads?.size) return v;
    const key = `${file}:${k}`, l = S.clockLeft?.get(key);
    // the world's operand: a number it answered, or a handle of its the difference coerces (its number is the coercion's)
    for (const [x, y] of [[l, v], [v, l]]) if ((typeof x === 'number' || ((typeof x === 'object' || typeof x === 'function') && x !== null && x.__isFake)) && typeof y === 'number' && S.clockReads.has(y) && !S.clockReads.has(x)) {
      let at = null, seen = 0; for (const [p, w] of env.cache) { if (++seen > 4096) break; if (typeof p === 'string' && Object.is(w, x)) at = p; } if (env.callAnswers) for (const [p, w] of env.callAnswers) if (typeof p === 'string' && Object.is(w?.value, x)) at = p; // the last answer that is this value
      if (at && !S.meets.some((m) => m.clock && m.at === at)) S.meets.push({ at, a: x, bs: clockOffsets(S, key, y), clock: key, y });
    }
    return v;
  };
  env.siteState.mk = (file, k, v) => {
    const S = env.siteState; if (!S.writerTruth || !S.meets || broken('survivor-clock-meets') || typeof v !== 'number' || !Number.isFinite(v) || v === 0) return v;
    const key = `${file}:${k}`, ks = (S.clockNext ??= new Map()).get(key) ?? []; if (ks.includes(v) || ks.length >= 4) return v; ks.push(v); S.clockNext.set(key, ks);
    for (const m of S.meets) if (m.clock === key) for (const b of [m.y + Math.round(v / 2), m.y + Math.round(1.5 * v)]) if (!m.bs.includes(b)) m.bs.push(b);
    return v;
  };
  env.siteState.mz = (file, k, v) => { const ms = env.siteState.meets; if (ms && ms.length < 64 && !quietMeets()) { const pair = absorbPairOf(v); if (pair && !ms.some((x) => Object.is(x.a, pair.a) && x.at === pair.at && x.bs.length === 1 && x.bs[0] === 0)) ms.push(pair); } return v; }; // an operand of a flag or product compared with 0 (search.mjs meetTable 'absorb')
  // (p-reach-guards, design/flag-meets.md) a flag test (search.mjs meetTable 'flag'): its left held (`fl`), its right
  // with it (`fr`), its result recorded against both (`fe`, flagPairsOf); every value back unchanged, nothing coerced here
  const held1 = () => { env.siteState.meetHolds = (env.siteState.meetHolds ?? 0) + 1; }; // a value one of these recorders held (the record's bound.meetHolds counts it with the meet probes')
  env.siteState.fl = (file, k, v) => { if (env.siteState.meets && !quietMeets()) held1(), (env.siteState.flagHeld ??= []).push({ key: `${file}:${k}`, l: v }); return v; };
  env.siteState.fr = (file, k, v) => { const st = env.siteState.flagHeld, top = st?.[st.length - 1]; if (top && top.key === `${file}:${k}` && !('r' in top)) top.r = v; return v; };
  env.siteState.fe = (file, k, v) => { const S = env.siteState, st = S.flagHeld, key = `${file}:${k}`; if (!st?.length) return v; let i = st.length - 1; while (i >= 0 && st[i].key !== key) i--; if (i < 0) return v; const h = st[i]; st.length = i; if ('r' in h && S.meets && !S.meetOnly && S.meets.length < 64) for (const pair of flagPairsOf(h.l, h.r, v, (S.flagAll ??= new Map()))) if (!S.meets.some((x) => x.flag && Object.is(x.a, pair.a) && x.at === pair.at && x.bs.length === pair.bs.length && x.bs.every((b, j) => Object.is(b, pair.bs[j])))) S.meets.push(pair); return v; };
  env.siteState.mo = (file, k, v) => { const es = env.siteState.meets && !quietMeets() && (env.siteState.empties ??= []); if (es) { if (v === null || v === undefined) env.siteState.absentLoops = (env.siteState.absentLoops ?? 0) + 1; else if (es.length < 8 && Array.isArray(v) && v.length === 0 && !es.includes(v)) es.push(v); } return v; }; // (lane hs-meet-callees) a for-of's collection (search.mjs meetTable 'loop'): an empty list kept by identity (inputPathsOf), an absent one counted
  env.siteState.mj = (file, k, o) => { const S = env.siteState; if (S.meets && !quietMeets()) (S.listOf ??= new Map()).set(`${file}:${k}`, o); return o; }; // (design/list-receivers.md "The absent receiver") the object a marked receiver is read from
  env.siteState.mw = (file, k, v, names, member) => { const S = env.siteState; if (S.meets && !quietMeets() && !broken('new-read-keep')) (S.metSites ??= new Set()).add(`${file}:listed:${k}`);
    if (S.meets && !quietMeets() && (v === undefined || v === null) && typeof member === 'string') { const o = S.listOf?.get(`${file}:${k}`); if (o && typeof o === 'object' && !o.__isFake && isPlainValue(o) && !Array.isArray(o)) { const la = (S.listedAbsent ??= []); if (la.length < 8 && !la.some((x) => x.o === o && x.k === member)) la.push({ o, k: member }); } } // an absent member of a plain record: its place takes a list (listedMeetChanges)
 if (S.meets && !quietMeets() && v && typeof v === 'object' && !v.__isFake) { if (Array.isArray(v)) { if (!v.length) { const es = (S.empties ??= []); if (es.length < 8 && !es.includes(v)) es.push(v); } else { const hs = (S.held ??= []); for (const e of v.slice(0, 4)) for (const key of names) if (hs.length < 16 && e && typeof e === 'object' && !e.__isFake && !hs.some((h) => h.o === e && h.k === key)) hs.push({ o: e, k: key, member: true }); } } else if (isPlainValue(v)) { const ls = (S.listed ??= []); if (ls.length < 8 && !ls.includes(v)) ls.push(v); } } return v; }; // (the lead, design/list-receivers.md) the receiver of a list method with a callback (search.mjs meetTable 'listed'): an empty list is a loop's empty list, a list's elements hold the names the callback unpacks, a plain record is kept by identity (listedMeetChanges)
  // (design/copy-source.md) an object literal that spreads a value: the value spread (cs), then the copy made (cp),
  // held copy -> source by identity (siteState.copies), the run's own record. LEAN_BREAK=copy-source: no such site
  env.siteState.cs = (file, k, v) => { (env.siteState.spreads ??= new Map()).set(`${file}:${k}`, v); return v; };
  env.siteState.cp = (file, k, o) => { const s = env.siteState.spreads?.get(`${file}:${k}`); env.siteState.spreads?.delete(`${file}:${k}`); if (o && typeof o === 'object' && s && (typeof s === 'object' || typeof s === 'function') && s !== o) (env.siteState.copies ??= new WeakMap()).set(o, s); return o; };
  // (design/truth-receivers.md) the receiver of a member a truth test reads (`o.k && ...`, `if (o.k)`, `o.k ? a : b`,
  // `!o.k`; search.mjs meetTable 'truth', hook `mu`): a text, a number, a boolean or a list that holds no such member is noted
  // (siteState.truthPrims, 16 a run), so the world answer it is takes the object kind (absentMeetChanges).
  // LEAN_BREAK=truth-receivers: nothing noted
  env.siteState.mu = (file, k, v, key) => { const S = env.siteState; if (S.meets && !quietMeets() && typeof key === 'string' && !broken('truth-receivers') && (primLacks(v, key) || (Array.isArray(v) && !(key in v)))) { const ps = (S.truthPrims ??= []); if (ps.length < 16 && !ps.some((h) => Object.is(h.v, v) && h.k === key)) ps.push({ v, k: key }); } if (S.meets && !quietMeets() && typeof key === 'string' && v && v.__isFake === true && !broken('truth-answers')) { const p = `${String(v.__fakePath)}.${key}`; let x; try { x = v[key]; } catch { x = true; } if (!x && env.untyped?.has(p)) { const as = (S.truthAnswers ??= []); if (as.length < 16 && !as.includes(p)) as.push(p); } } if (S.meets && !quietMeets() && S.writerTruth && typeof key === 'string' && v && typeof v === 'object' && !broken('truth-falsy')) { let x; try { x = v[key]; } catch { x = undefined; } if (x) { let at = null; if (v.__isFake === true) { const p = `${String(v.__fakePath)}.${key}`; if (env.untyped?.has(p)) at = [p]; } else if (typeof x === 'boolean') { for (const [p, y] of env.cache) if (y === v && typeof p === 'string') { at = [p, key]; break; } } if (at) { const fs = (S.truthFalsy ??= []); if (fs.length < 16 && !fs.some((h) => JSON.stringify(h) === JSON.stringify(at))) fs.push(at); } } } /* (design/truth-receivers.md "The other way") a member the truth test read and found truthy: an untyped handle's member path, or the key of a record the world answered when the member is a boolean (siteState.truthFalsy). LEAN_BREAK=truth-falsy: none */ if (S.meets && !quietMeets() && S.writerTruth && !broken('truth-read-steps')) (S.metSites ??= new Set()).add(`${file}:truth:${k}`); /* S.writerTruth (design/truth-receivers.md "The writer's path only"): set by the writer's meets (new-unit.mjs searchMeets.arm); the pair path's twin waits for its own measurement */ return v; }; // (design/truth-receivers.md "A truth test read is a step") the truth site the run read is a read step (metSites: newRead). LEAN_BREAK=truth-read-steps: no such step; // (design/truth-receivers.md "A member the world answered falsy") a handle's member the truth test reads, answered falsy from the untyped menu: its path (siteState.truthAnswers). LEAN_BREAK=truth-answers: none
  env.siteState.mk = (file, k, v, key) => { const hs = env.siteState.meets && !quietMeets() && (env.siteState.held ??= []); if (hs && hs.length < 16 && v && typeof v === 'object' && !v.__isFake && !hs.some((h) => h.o === v && h.k === key)) hs.push({ o: v, k: key }); if (hs && typeof key === 'string' && primLacks(v, key) && !broken('primitive-receivers')) { const ps = (env.siteState.heldPrims ??= []); if (ps.length < 16 && !ps.some((h) => Object.is(h.v, v) && h.k === key)) ps.push({ v, k: key }); } return v; }; // (lane hs-meet-callees) the receiver of an argument `o.k` (search.mjs meetTable 'held')
  // (lane hs-meet-kinds, design/hs-meet-kinds.md) an order compare (search.mjs meetTable 'bound'): its operands with their
  // signs in L - R (`ro`), then its left (`rl`) and its right (`rr`), each value back unchanged; the boundary's pairs
  // (search.mjs boundaryPairsOf) join the run's meets
  env.siteState.ro = (file, k, sign, v) => { if (env.siteState.meets && !quietMeets()) { held1(); const b = (env.siteState.boundOps ??= new Map()), key = `${file}:${k}`; if (!b.has(key)) b.set(key, []); const xs = b.get(key); if (xs.length < 8) xs.push({ v, sign }); } return v; };
  env.siteState.rl = (file, k, v) => { if (MEASURE_SEARCH) (env.siteState.aidLeft ??= new Map()).set(`${file}:${k}`, aidWord(v)); if (env.siteState.meets && !quietMeets()) { held1(); const key = `${file}:${k}`, st = (env.siteState.boundHeld ??= new Map()); if (!st.has(key)) st.set(key, []); st.get(key).push(v); } return v; };
  env.siteState.rr = (file, k, v, line) => { if (MEASURE_SEARCH && line) aidCompare(env.siteState, `${file}:${k}`, v, line); if (quietMeets() && !env.siteState.boundHeld) return v; if (env.siteState.meets && !quietMeets() && !broken('new-unit-read-steps')) (env.siteState.metSites ??= new Set()).add(`${file}:bound:${k}`); /* (design/new-unit-read-steps.md) an order compare is a compared site a run reads: a try that first reads one is a step (newRead) */ const S = env.siteState, key = `${file}:${k}`, held = S.boundHeld?.get(key), ops = S.boundOps?.get(key) ?? []; if (S.boundOps) S.boundOps.delete(key); if (held?.length && S.meets && !S.meetOnly && S.meets.length < 64) { const l = held.pop(); if (!broken('bound-numbers') && env.answers) { /* the writer's runs alone (design/bound-numbers.md "Not on the pair path") */ const fin = (x) => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= 2 ** 52, hd = (x) => !!x && (typeof x === 'object' || typeof x === 'function') && x.__isFake === true; /* (the lead, design/bound-numbers.md) a handle against a number: its place takes the boundary numbers */ const [h, n] = hd(l) && fin(v) ? [l, v] : hd(v) && fin(l) ? [v, l] : [null, 0]; if (h) { const at = String(h.__fakePath); if (!S.meets.some((x) => x.bound && x.at === at)) S.meets.push({ a: undefined, at, bs: [n, n - 1, n + 1], bound: true }); } } for (const pair of boundaryPairsOf(l, v, ops)) { if (!S.meets.some((x) => Object.is(x.a, pair.a) && x.bound && x.bs.every((b, i) => Object.is(b, pair.bs[i])))) S.meets.push(pair); /* (design/clock-boundary.md) an operand the run parsed from a date text: the text meets the boundary, written as dates */ const t = broken('clock-boundary') ? undefined : S.parsedTimes?.get(pair.a); if (typeof t === 'string' && S.meets.length < 64) { const bs = pair.bs.map(timeText).filter((x) => x !== null && x !== t); if (bs.length && !S.meets.some((x) => x.bound && x.a === t)) S.meets.push({ a: t, bs, bound: true, parsed: 'date' }); } } } return v; };
  // (lane m-hard-ask-typeof-kind) a kind test's read (search.mjs meetMarks `kind`): a handle of another kind is met at its path (kindMeetOf); the value back unchanged
  env.siteState.mq = (file, k, v, tag) => { const S = env.siteState; if (S.meets && !S.meetOnly && S.meets.length < 64) { const p = kindMeetOf(v, tag); if (p && !S.meets.some((x) => x.kind === p.kind && x.at === p.at)) S.meets.push(p); } return v; };
  env.siteState.m = (file, k, v) => { const S0 = env.siteState; if (!S0.meets || (S0.meetOnly && siteBound && !S0.meetHeld)) return v; const r = siteOf(file, k);
    if (S0.meetOnly && siteBound && r.onlyOf === S0.meetOnly && !r.only) { if (r.metCall !== S0.meetCall) { r.metCall = S0.meetCall; if (!broken('new-read-keep')) (S0.metSites ??= new Set()).add(r.key); } return v; } // a site the draw does not record: read once per call, nothing held to pop
    if (!broken('new-read-keep')) (env.siteState.metSites ??= new Set()).add(r.key); // (lane m-hard-ask-next-gates) the compare sites this run read
    const st = env.siteState.meetHeld?.get(r.key); const held = st?.pop(); if (held && env.siteState.meets && (!env.siteState.meetOnly || env.siteState.meetOnly.has(`${file}:${k}`)) && env.siteState.meets.length < 64) { // (m-hard-ask, design/new-unit-starts.md) a new unit's draw records only its keyed reads' and lookups' meets (meetOnly)
      const got = meetPairOf(held, v); for (const pair of !got ? [] : Array.isArray(got) ? got : [got]) if (!env.siteState.meets.some((x) => Object.is(x.a, pair.a) && x.at === pair.at && x.bs.length === pair.bs.length && x.bs.every((b, i) => Object.is(b, pair.bs[i])))) env.siteState.meets.push(pair); } return v; };
  // (lane hs-proposal-reach, design/hs-proposal-reach.md) a read site of a hunk proposal (hunk-proposals.mjs readMarks): where
  // lean made the value the read took, while the search lists its changes: a handle's own path (a world answer, a member
  // of a handle an input holds), the drive argument's place when the read runs inside a drive under the driven function's
  // parameter (`drive#<k>[.call<j>].arg<i>.<keys>`), else the world answer the read itself took (the trace's last read,
  // holding this value); the value goes back unchanged
  env.siteState.pr = (file, k, v) => { const S = env.siteState; if (S.reads && S.reads.length < 16) { const at = readPlace(env, probes?.get(file)?.reads?.[k], v); if (at && !S.reads.some((x) => x.file === file && x.k === k && x.at === at)) S.reads.push({ file, k, at }); } return v; };
  env.siteState.v = (file, k, v) => { if (env.siteState.values && probes?.has(file)) { const p = probes.get(file); env.siteState.values.push(seenValue(v)); env.siteState.valueAt.push(env.answered.length); env.siteState.valueKeys?.push(k); if (p.values?.[k]?.own !== false) { env.siteState.ranOwn = true; noteHunks(env, p.valueHunks?.[k], 'value'); } } return v; }; // a value probe of a changed line (search.mjs valueMarks): its value, by a reading that runs no code of the program, the value goes back unchanged; valueKeys: which site each value is (the hunks' reading, design/w9cw-hunk-witnesses.md)
  const react = reactRuntime(env);
  const epoch = CLOCK_EPOCH;
  const dateNow = (...args) => { const v = epoch + env.clock('Date.now', args); const S = env.siteState; if (S?.writerTruth && S.meets && !broken('survivor-clock-meets') && (S.clockReads ??= new Set()).size < 64) S.clockReads.add(v); return v; }; // (design/survivor-clock-meets.md) the writer's run keeps its clock readings
  const own = new Map(); // a member the unit's code (a test's stub) sets on Date: kept on this side, never written through to the host's Date (lane w9al)
  // (lane m-hard-ask-next-gates) a date text handed to the Date constructor or Date.parse is a parser's argument (parserGlobals below)
  const parseSeenDate = (v) => { const S = env.siteState; if (broken('parser-texts') || !S?.meets || S.meetOnly || S.meets.length >= 64) return; const p = parseMeetOf(v, 'date', null); if (p && !S.meets.some((x) => x.parse === p.parse && x.at === p.at)) S.meets.push(p); };
  // (design/clock-boundary.md) the time a date text parsed to, held by its number for the run's order compares (siteState.rr):
  // a compare of that number with another (the clock's reading among them) meets the TEXT at the boundary.
  // LEAN_BREAK=clock-boundary: none
  const parsedTime = (s, n) => { const S = env.siteState; if (!broken('clock-boundary') && typeof s === 'string' && Number.isFinite(n) && S?.meets && !S.meetOnly) { const m = (S.parsedTimes ??= new Map()); if (m.size < 16 && !m.has(n)) m.set(n, s); } return n; };
  const dateParse = (s) => { parseSeenDate(s); return parsedTime(s, Date.parse(s)); };
  const FakeDate = new Proxy(Date, {
    construct(t, args, newTarget) { if (args.length === 1) parseSeenDate(args[0]); const d = Reflect.construct(t, args.length ? args : [epoch + env.clock('Date', [], 'new')], newTarget); if (args.length === 1 && typeof args[0] === 'string') parsedTime(args[0], Date.prototype.getTime.call(d)); return d; },
    get(t, p) { return own.has(p) ? own.get(p) : p === 'now' ? dateNow : p === 'parse' && !broken('parser-texts') ? dateParse : Reflect.get(t, p); },
    set(t, p, v) { own.set(p, v); return true; },
    defineProperty(t, p, d) { if (!Object.hasOwn(d, 'value')) return false; own.set(p, d.value); return true; },
    apply(t, receiver, args) { return new Date(epoch + env.clock('Date', args)).toString(); },
  });
  const nanosAt = (path, args) => {
    const ms = env.clock(path, args, 'call', true), whole = Math.floor(ms);
    return BigInt(whole) * 1000000n + BigInt(Math.round((ms - whole) * 1000000));
  };
  const hrtime = (...args) => {
    const ns = nanosAt('process.hrtime', args);
    const previous = args[0];
    const delta = previous === undefined ? ns : ns - (BigInt(previous[0]) * 1000000000n + BigInt(previous[1]));
    const nanos = (delta % 1000000000n + 1000000000n) % 1000000000n;
    return [Number((delta - nanos) / 1000000000n), Number(nanos)];
  };
  hrtime.bigint = (...args) => nanosAt('process.hrtime.bigint', args);
  const fakeProcess = new Proxy(env.module('process'), { get(t, p) { return p === 'hrtime' ? hrtime : Reflect.get(t, p); } });
  const performanceNow = (...args) => broken('clock-timeline')
    ? env.clock('performance.now', args) / 1000 : env.clock('performance.now', args, 'call', true);
  let performanceHooks;
  const fakePerformance = new Proxy(env.module('performance'), { get(t, p) { return p === 'now' ? performanceNow : Reflect.get(t, p); } });
  if (env.environment === undefined) env.environment = null; // (lane w9co2) not read yet: the behavioural sets a browser kind holds wait for the reading (installEnvironment; exec/fakes/web/index.mjs)
  // (lane m-hard-ask-next-gates) the built-in parsers as the sandbox's globals (search.mjs PARSERS): an argument handed to
  // one is seen (parseMeetOf: a handle is met at its path, with the parser's texts) while the search records meets, at any
  // depth of the program and in any of its files; the parser itself then runs as the platform's. LEAN_BREAK=parser-texts:
  // the platform's own globals, as before
  const parsing = !broken('parser-texts');
  const parseSeen = (v, parser, alone = true) => { const S = env.siteState; // alone: the argument is parsed by itself (a URL given with a base is not)
    if (!parsing || !S?.meets || S.meetOnly || S.meets.length >= 64) return; const p = parseMeetOf(v, parser, env.shapes?.jsonTexts ?? null) ?? parseMeetCoerced(v, parser, env.coercedTexts, env.shapes?.jsonTexts ?? null); if (p && !S.meets.some((x) => x.parse === p.parse && x.at === p.at)) S.meets.push(p);
    if (!p && alone) { const q = parseMeetInput(v, parser, env.shapes?.jsonTexts ?? null); if (q && !S.meets.some((x) => x.at === undefined && Object.is(x.a, q.a) && x.bs?.length === 1 && Object.is(x.bs[0], q.bs[0]))) S.meets.push(q); } }; // (m-merge-lean, design/parser-coerced.md) a string made from a handle: met at that handle's path; (the lead, design/parser-input-texts.md) a plain string the parser throws on: met by its value
  const pInt = (s, ...r) => { parseSeen(s, 'number'); return parseInt(s, ...r); }, pFloat = (s) => { parseSeen(s, 'number'); return parseFloat(s); };
  // (design/reply-parse-reads.md) the value a reply body (fake.mjs replyText: env.replyPaths) parses to is the body's text:
  // while the search records meets, a record of that parse is handed out watched (a Proxy that reads as the record does),
  // and a member the program reads on it that it lacks is noted with the path of the body and the keys down to the record
  // (env.replyReads; search.mjs replyChanges gives the body a text whose parse holds the member). Records only (no list);
  // the names a platform or lean's own code asks of any value (then, toJSON, constructor, `__`, `$`, `@@`) are no read.
  // LEAN_BREAK=reply-parse-reads: the parse as the platform gives it, nothing noted
  const replyOfText = (s) => { if (typeof s !== 'string' || !env.replyPaths?.size || broken('reply-parse-reads')) return null; for (const p of env.replyPaths) if (env.cache.get(p) === s) return p; return null; };
  const watchedReply = new WeakMap(); // record -> its watched view, one per record (identity kept across reads)
  const unread = (k) => typeof k !== 'string' || k === 'then' || k === 'toJSON' || k === 'constructor' || k.startsWith('__') || k.startsWith('$') || k.startsWith('@@');
  const watchReply = (v, at, keys) => {
    if (!v || typeof v !== 'object' || Array.isArray(v) || !isPlainValue(v) || keys.length > 6) return v;
    if (watchedReply.has(v)) return watchedReply.get(v);
    const w = new Proxy(v, { get(t, k, r) { const x = Reflect.get(t, k, r); if (x === undefined && !unread(k) && !(k in t) && !env.loading) noteRead(at, keys, k, false); const y = x && typeof x === 'object' ? watchReply(x, at, [...keys, k]) : x; if (!unread(k) && !broken('reply-member-texts')) lastRead = { at, keys, k, v: y }; return y; } });
    watchedReply.set(v, w); return w;
  };
  env.parsedReply = (at, v, keys = []) => { const S = env.siteState; return broken('reply-parse-reads') || !S?.meets || S.meetOnly ? v : watchReply(v, at, keys); };
  // a read noted once per body, keys and member, 16 per body at most; `text`: the member was handed to a parser
  const noteRead = (at, keys, k, text) => { const S = env.siteState, list = ((env.replyReads ??= new Map()).get(at) ?? []); if (S?.meets && !S.meetOnly && list.length < 16 && !list.some((n) => n.k === k && !!n.text === text && JSON.stringify(n.keys) === JSON.stringify(keys))) { list.push(text ? { keys, k, text } : { keys, k }); env.replyReads.set(at, list); } };
  // (design/reply-member-texts.md) a member of a watched parse handed to JSON.parse as the value just read from it (the
  // last read of a watched view, by identity) is a text: noted as a text read (search.mjs readTexts gives it the parser's
  // text), and the parse of a text it holds is watched below it (keys, the member, TEXT_SEG).
  // LEAN_BREAK=reply-member-texts: no member is a text, as before
  let lastRead = null;
  const memberText = (s) => { const L = lastRead; lastRead = null; if (!L || !Object.is(L.v, s) || broken('reply-member-texts') || broken('reply-parse-reads') || env.loading) return null; if (typeof s !== 'string') noteRead(L.at, L.keys, L.k, true); return typeof s === 'string' ? L : null; };
  const P = !parsing ? { JSON, Number, RegExp, parseInt, parseFloat } : {
    JSON: new Proxy(JSON, { get(t, p) { return p === 'parse' ? (s, ...r) => { parseSeen(s, 'json'); const m = memberText(s); const v = JSON.parse(s, ...r); const at = replyOfText(s); return at ? env.parsedReply(at, v) : m ? env.parsedReply(m.at, v, [...m.keys, m.k, TEXT_SEG]) : v; } : Reflect.get(t, p); } }), // (design/reply-parse-reads.md) the parse of a reply body is watched; (design/reply-member-texts.md) so is the parse of a member text
    Number: new Proxy(Number, { apply(t, self, args) { if (args.length) parseSeen(args[0], 'number'); return Reflect.apply(t, self, args); }, get(t, p) { return p === 'parseInt' ? pInt : p === 'parseFloat' ? pFloat : Reflect.get(t, p); } }),
    RegExp: new Proxy(RegExp, { construct(t, args, nt) { if (args.length) parseSeen(args[0], 'regexp'); return Reflect.construct(t, args, nt); }, apply(t, self, args) { if (args.length) parseSeen(args[0], 'regexp'); return Reflect.apply(t, self, args); } }),
    parseInt: pInt, parseFloat: pFloat,
  };
  // (lane m-merge-lean-weak-count) the sandbox's own WeakMap and WeakSet count their live entries (fake.mjs weakCounts), so
  // the render knows when one is whole; the platform's classes otherwise. LEAN_BREAK=render-weak-keys: the platform's own
  const weakKinds = broken('render-weak-keys') ? { WeakMap, WeakSet } : {
    WeakMap: class WeakMap extends globalThis.WeakMap {
      constructor(entries) { super(); countWeak(this, 0); if (entries != null) for (const [k, v] of entries) this.set(k, v); }
      set(k, v) { const fresh = !super.has(k); super.set(k, v); if (fresh) countWeak(this, 1); return this; }
      delete(k) { const gone = super.delete(k); if (gone) countWeak(this, -1); return gone; }
    },
    WeakSet: class WeakSet extends globalThis.WeakSet {
      constructor(values) { super(); countWeak(this, 0); if (values != null) for (const v of values) this.add(v); }
      add(v) { const fresh = !super.has(v); super.add(v); if (fresh) countWeak(this, 1); return this; }
      delete(v) { const gone = super.delete(v); if (gone) countWeak(this, -1); return gone; }
    },
  };
  const g = {
    console: env.module('console'), process: fakeProcess, fetch: env.fake('global:fetch'), Date: FakeDate,
    setTimeout: (fn, ms, ...a) => nodeTimer(env, env.arm('timeout', fn, ms, a), 'clearTimeout'), setInterval: (fn, ms, ...a) => nodeTimer(env, env.arm('interval', fn, ms, a), 'clearInterval'), setImmediate: (fn, ...a) => nodeTimer(env, env.arm('immediate', fn, 0, a), 'clearImmediate'),
    requestAnimationFrame: (fn) => env.arm('frame', fn, 16), requestIdleCallback: (fn) => env.arm('idle', fn, 1),
    clearTimeout: (id) => env.clearTimer(timerId(id), 'clearTimeout'), clearInterval: (id) => env.clearTimer(timerId(id), 'clearInterval'), clearImmediate: (id) => env.clearTimer(timerId(id), 'clearImmediate'), cancelAnimationFrame: (id) => env.clearTimer(id, 'cancelAnimationFrame'), cancelIdleCallback: (id) => env.clearTimer(id, 'cancelIdleCallback'), queueMicrotask: (fn) => Promise.resolve().then(fn),
    Math: Object.assign(Object.create(Math), { random: () => { env.worldOpCount = (env.worldOpCount ?? 0) + 1; const v = (env.replayRng ?? env.rng)(); if (env.answers && !env.loading && !broken('new-test-world')) env.answers.push({ op: 'call', path: 'Math.random', args: [], shown: { returns: v } }); return v; } }), // (lane w9al) the draw is entered among the world's answers (fake.mjs answerOf), never on the trace
    Buffer: bufferDoors(env), JSON: P.JSON, Object, Array, String, Number: P.Number, Boolean, Map, Set, WeakMap: weakKinds.WeakMap, WeakSet: weakKinds.WeakSet, Symbol, Promise, RegExp: P.RegExp,
    Error: programConstructor(Error), TypeError: programConstructor(TypeError), RangeError: programConstructor(RangeError), SyntaxError: programConstructor(SyntaxError), ReferenceError: programConstructor(ReferenceError), EvalError: programConstructor(EvalError), URIError: programConstructor(URIError), AggregateError: programConstructor(AggregateError), // an error the unit makes is program-built (fake.mjs programConstructor); one the engine raises is observed by its class alone
    parseInt: P.parseInt, parseFloat: P.parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent, encodeURI, decodeURI, URL, URLSearchParams, TextEncoder, TextDecoder, BigInt, Reflect: metadataReflect(env), Proxy, structuredClone,
    globalThis: null, crypto: env.module('crypto'), performance: fakePerformance, React: react,
    ...platformEvents(performanceNow), // the WHATWG event classes (lane w9bb): Event, EventTarget, CustomEvent, DOMException
    ...behaviouralGlobals(env), // the behavioural fakes' globals (exec/fakes/): fetch as a table of requests, Request, Response, Headers, AbortController on the virtual clock, localStorage as a record; none under LEAN_FAKES=recording
  };
  if (parsing && typeof g.URL === 'function') { const U = g.URL; g.URL = new Proxy(U, { construct(t, args, nt) { const based = args.length >= 2 && args[1] !== undefined; if (args.length) parseSeen(args[0], 'url', !based); if (based) parseSeen(args[1], 'url'); /* (design/parser-input-texts.md) with a base, the base is the text parsed by itself */ return Reflect.construct(t, args, nt); } }); } // (lane m-hard-ask-next-gates) the URL the sandbox holds (the web fakes' host class or Node's), its address and base seen
  { const named = bridgeGlobal(env, g); g.globalThis = named; g.global = named; g.window = named; } // the global object by name: a member the host app sets and the sandbox does not (a preload bridge) is the bridge fake (exec/bridge.mjs, design/bridge-fake.md)
  // the loader's marks (leanMarks): a handler attribute's function value and a useState pair, each with its source position
  g.__lean_h = (pos, fn, file) => { if (typeof fn === 'function') (env.handlerPos ??= new WeakMap()).set(fn, { pos, file }); return fn; };
  g.__lean_s = (pos, pair, file) => { const i = Array.isArray(pair) && typeof pair[1] === 'function' ? env.setterIndex?.get(pair[1]) : undefined; if (i !== undefined) { const holder = env.hookFrame ?? env; (holder.statePos ??= new Map()).set(`${file}:${pos}`, i); } return pair; };
  const ctx = vm.createContext(g);
  env.realm = vm.runInContext('({ Array: [].constructor, Object: ({}).constructor })', ctx);
  env.realmJoined = joinRealms(ctx); // (lane m-hard-survivors-class-identity, design/class-identity.md) the instance test of a class name answers for both realms
  if (!broken('allocation-bound')) { const once = !broken('allocation-guard-once'); if (once) { guardHostBuiltins(); realmRebase(); /* (m-hard-ask, design/realm-guard.md) lean's own wrappers join the true state, once per process, before any code under check */ } g.__leanAllocationOnce = once; g.__leanAllocationStop = once ? allocationStop : (what, n) => { throw new BudgetError(`an allocation of ${n} by ${what}, past the bound of ${ALLOCATION_BOUND}`); }; vm.runInContext(ALLOCATION_GUARD, ctx); } // (design/allocation-bound.md)
  bindRealm(vm.runInContext('Function.prototype', ctx), env); // a function this side's code made is this side's: its handle is numbered on this environment (fake.mjs escapeHandle) // the context's own intrinsics: an array literal in the unit uses them, not the host's Array; patched while a recording window is open
  env.ctx = ctx; // a unit call runs under this context's watchdog (guardedCall): a synchronous loop that never ends is a timeout, never a hang or a native crash
  // a module is inside the package root only when its real path is the root's real path or starts with it and a separator:
  // a sibling folder that shares the root's name prefix, a link inside the root to a file outside it and a .json outside
  // are outside; no root given, nothing is outside
  const realRoot = root ? (realPathOf(root) ?? path.resolve(root)) : null;
  const insideRoot = (file) => {
    if (!realRoot) return true;
    const real = realPathOf(file); if (real === null) return false;
    return real === realRoot || real.startsWith(realRoot + path.sep);
  };
  // the files a failed load cached are dropped with it, so a later load of one runs it again
  const loadMark = () => ({ before: new Set(cache.keys()), seen: new Set(loadedFiles) });
  const dropSince = ({ before, seen }) => { for (const k of [...cache.keys()]) if (!before.has(k)) { cache.delete(k); delete env.siteState.files[k]; if (!seen.has(k)) loadedFiles.delete(k); } };
  // A name the module's evaluation reads that no scope declares and the sandbox does not give (a bundler's define,
  // `__DEV__`; a host's own global, node's `primordials`) throws a ReferenceError, and the module never loads. Wherever
  // the module loads, its host set the name, so the name is the environment's, as an import of a package the tree does
  // not hold is: the fake `global:<name>`, its reads recorded, set on the global object on every input, and the module is
  // evaluated again from its start. A name a default lib declares (a host name the sandbox leaves absent,
  // exec/bridge.mjs isBridgeName) or the bridge's deny list holds stays the failure. Each pass sets one more name
  const hostGlobal = (name, from) => { const b = bootstrapGlobal(env, ctx, name, from); noteWorld(env, b?.value !== undefined ? 'bootstrap' : globalKind(name) ?? 'bridge', name, 'load', b?.value !== undefined ? 'repository' : 'handle'); return b?.value ?? env.fake(`global:${name}`); }; // (lane w9cp) a global the repository declares and one pure file of it defines is that file's (exec/repo-map.mjs), else the environment's fake; (lane w9cs) its row
  for (const name of env.freeGlobals ?? []) g[name] = hostGlobal(name, root); // the names this run found to be the environment's (sharedFreeReads): set before the module loads
  const loadDefining = (abs, own = false) => {
    for (;;) {
      const mark = loadMark();
      try { return loadInner(abs, own); }
      catch (e) {
        const m = e && e.name === 'ReferenceError' && /^([A-Za-z_$][\w$]*) is not defined$/.exec(String(e.message));
        if (!m || m[1] in g || !isBridgeName(m[1]) || broken('free-global')) throw e;
        dropSince(mark);
        g[m[1]] = hostGlobal(m[1], path.dirname(abs));
        (env.freeGlobals ??= new Set()).add(m[1]);
      }
    }
  };
  // (lane w9cy, design/w9cy-environment-from-test-setup.md) the environment the repository's own tests run in, read off
  // the test configuration of the unit's package (exec/environment.mjs), set up once per sandbox before the unit's module
  // evaluates: the kind's host objects (under jsdom or happy-dom every host object lib.dom.d.ts declares), the runner's
  // globals and the config's declared values are present (a declared value as it is; a name as the world's fake
  // `global:<name>`, read on demand and recorded), then the setup files are loaded in the config's order, as the runner
  // loads them; a setup file that fails is the environment's (recorded), never the unit's failure. A sandbox name
  // (Event, URL, fetch, console) stays the sandbox's. The bound names the reading (bound.environment)
  const installEnvironment = (abs, ownText = virtualFiles.get(abs) ?? null) => {
    if (env.environment) return env.environment;
    const reading = environmentOf(abs, { as: nameOf(abs), ...(env.environmentNamed ? { named: env.environmentNamed } : {}), ...(ownText !== null && !broken('hs-test-environment-virtual') ? { text: ownText } : {}) }); // (lane hs-eval-units) a block of tests runs under the config that collects its file; (lane hs-test-environment) a file lean holds in memory (a proposed test, the loader's `ownText`) states its docblock in its text. LEAN_BREAK=hs-test-environment-virtual: read from the disk, as before
    env.environment = reading; env.environmentDid = { setup: new Map(), aliased: new Set(), globalsRead: new Set() };
    if (!broken('meta-env-pair') && runnerRow(reading.runner)?.metaEnv && !('__lean_metaEnv' in g)) { const fixed = runnerRow(reading.runner).metaEnv(reading); let made = null; const base = () => { try { return g.process?.env; } catch { return undefined; } }; Object.defineProperty(g, '__lean_metaEnv', { configurable: true, enumerable: false, get() { return (made ??= new Proxy({}, { get: (t, k) => (typeof k !== 'string' ? undefined : Object.hasOwn(fixed, k) ? fixed[k] : base()?.[k]), has: (t, k) => typeof k === 'string' && (Object.hasOwn(fixed, k) || (base() ? k in base() : false)), set: (t, k, v) => { const e = base(); if (typeof k === 'string' && e) e[k] = v; return true; } })); } }); } // (lane m-envload) the runner's import.meta.env, as new-unit.mjs metaEnvOf
    env.environmentEnv = !broken('w9eu-environment-vars') && reading.env && typeof reading.env === 'object' ? new Map(Object.entries(reading.env)) : null; // (lane w9eu) the variables the environment sets: the process fake's first values (exec/fakes/process.mjs), a setup file and the unit's module read them so
    // (lane w9co2, design/w9co2-platform-by-environment.md) the behavioural sets the kind holds and the sandbox does not
    // yet: under a browser kind the platform set (lib.dom's classes and typed host objects, lane w9co), under node none
    for (const [name, v] of Object.entries(behaviouralGlobals(env))) if (!(name in g)) g[name] = v;
    for (const [name, row] of environmentGlobals(reading)) {
      if (name in g) continue;
      if (Object.hasOwn(row, 'value')) { try { g[name] = row.value === null || typeof row.value !== 'object' ? row.value : vm.runInContext(`(${JSON.stringify(row.value)})`, ctx); } catch { g[name] = row.value; } continue; }
      Object.defineProperty(g, name, { configurable: true, enumerable: true, get: () => { env.environmentDid.globalsRead.add(name); const v = hostGlobal(name, root); Object.defineProperty(g, name, { value: v, writable: true, configurable: true, enumerable: true }); return v; }, set: (v) => { Object.defineProperty(g, name, { value: v, writable: true, configurable: true, enumerable: true }); } });
    }
    for (const f of environmentSetup(reading)) {
      const mark = loadMark();
      try { load(f); env.environmentDid.setup.set(f, { loaded: true }); }
      catch (e) { if (harnessStop(e)) throw e; dropSince(mark); env.environmentDid.setup.set(f, { failed: String(e && e.message).split('\n')[0].slice(0, 160) }); }
    }
    return reading;
  };
  function load(file) {
    const abs = path.resolve(file);
    if (cache.has(abs)) return cache.get(abs).exports;
    const scope = env.clockScope, priorPhase = scope?.phase;
    if (scope) scope.phase = 'loading the module';
    const wasLoading = env.loading, wasCrumb = crumb.loading; env.loading = true; crumb.loading = abs;
    const reportLoad = !wasLoading && !!cutInputs, priorEnv = cutInputs?.env;
    if (reportLoad) { cutInputs.env = env; costListener(costFrame()); }
    if (!wasLoading) { const real = realOfSide(abs); if (real) sideAlias.set(real, abs); } // (lane w9g11) the side's copy stands for the real file within its own graph
    // the unit's module is the first one loaded: a unique symbol is drawn as the constant it exports (gen.mjs)
    try { if (!wasLoading) installEnvironment(abs); const out = loadDefining(abs, !wasLoading && env.exports === undefined); if (!wasLoading && env.exports === undefined) env.exports = out; return out; } finally { if (scope) scope.phase = priorPhase; env.loading = wasLoading; crumb.loading = wasCrumb; if (reportLoad) { cutInputs.env = priorEnv; costListener(costFrame()); } if (!wasLoading) resetEscapes(env); } // the module has loaded: the unit's functions are numbered from here (fake.mjs resetEscapes)
  }
  function loadInner(abs, own = false) {
    if (own) ownLoads.add(abs);
    const src = asRunnerReads(flowStripped(virtualFiles.get(abs) ?? fs.readFileSync(abs, 'utf8'), abs), abs, env.environment, virtualFiles.has(abs) ? null : env.environmentDid); // (lane w9dl) a run-as-main guard is false under the runner the environment states (exec/entry-guard.mjs); (lane w9ea) a Flow file's annotations TypeScript rejects are blanked (exec/flow-syntax.mjs)
    typeofGlobals(env, g, src, abs); // (lane hs-faults) a bare name the file tests with typeof and binds nowhere: an absent answer of the world (exec/bridge.mjs)
    // a script file is read as TypeScript so its imports become requires; a file whose extension fixes its module format
    // (`.mts` ESM, `.cts` CommonJS) is emitted in this loader's format, CommonJS, as a `.ts` file is: TypeScript emits a
    // `.mts` file as ESM whatever `module` says, and its `import` failed the wrapper's load (lane w9di,
    // design/w9di-asks.md). LEAN_BREAK=w9di-format-emit: the file's own extension names the emit, as before
    const scriptExt = broken('w9di-format-emit') ? /\.(mjs|cjs|js)$/ : /\.(mjs|cjs|js|mts|cts)$/;
    // (lane w9ea, design/w9ea-loader-failures.md) a script that holds JSX (a `.js` component, a React test) is read as
    // `.tsx`: as `.ts` its elements do not parse and the marks moved (`statement markers changed the function count`).
    // LEAN_BREAK=w9ea-js-jsx: every script read as `.ts`, as before
    const tsName = scriptExt.test(abs) ? abs.replace(scriptExt, !broken('w9ea-js-jsx') && holdsJsx(src) ? '.tsx' : '.ts') : abs;
    // a script's import.meta under CommonJS: a transform of the tree (metaMarks), the text compiled as the file has it
    const metaText = broken('meta-as-node');
    // (lane m-world-restate, design/file-url.md) the module's URL as Node gives it: encoded, so a folder whose name holds `#`
    // or a space reads back as itself (fileURLToPath). LEAN_BREAK=file-url-meta: 'file://' + the path, as before
    const metaUrl = broken('file-url-meta') ? 'file://' + nameOf(abs) : urlOfPath(nameOf(abs));
    const src2 = metaText ? src.replace(/\bimport\.meta\.url\b/g, JSON.stringify(metaUrl)).replace(/\bimport\.meta\b/g, '({})') : src;
    const compiled = compileWithSites(src2, tsName, abs, metaText ? null : metaUrl);
    if (env.classFieldsDefine === undefined) env.classFieldsDefine = compiled.define; // the unit's file loads first: its emit mode is the record's
    env.siteState.files[abs] = compiled.sites;
    let js = compiled.js;
    // a decorator is applied as TypeScript's emitted __decorate applies it (last first; a result replaces the class or the
    // member's descriptor, which is defined on the target), so a method of an instance made by `new`, a static method
    // and a getter run what the decorator installed. A fake decorator (an outside package's, not the package's own code)
    // is run for its reads and calls, but its result never replaces: what it would install is unknown, and the declared
    // code stays the code under test (the decorator table's rows apply in decoratedModule). Under env.declaredCode (the
    // model conformance step, design/model-conformance.md: a model is translated from the declared text, and a member a
    // decorator of the package returns is read as its declared text, design/heap-stage5.md 20b) no result replaces either,
    // so Node runs the code the model was translated from
    const loaderOut = loaderText(compiled, !!env.declaredCode, () => js.replace(/var __decorate = \(this && this\.__decorate\) \|\| function \(decorators, target, key, desc\) \{[\s\S]*?\n\};/,
      'var __decorate = function (decorators, target, key, desc) { var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc; for (var i = decorators.length - 1; i >= 0; i--) { var d = decorators[i]; if (d) { var own = ' + (env.declaredCode ? 'false' : '!d.__isFake') + ', v; try { v = c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key); } catch (e) { if (!(e && e.__isFake)) throw e; v = undefined; } if (own && v && !v.__isFake) r = v; } } return c > 3 && r && Object.defineProperty(target, key, r), r; };')); js = loaderOut.js; // (lane hs-unit-load) once per compile and emit mode
    const mod = { exports: {} };
    cache.set(abs, mod);
    loadedFiles.add(abs);
    // a module of the package (a relative import, the project's own `paths` alias) whose top level cannot run in the
    // sandbox (a bundler's import.meta.env, a host global, a require.resolve, a build-time fork that throws until the
    // bundler replaces it, a file TypeScript cannot emit alone) is the environment's module, as every alias was before
    // aliases were loaded: the same fake on both sides, its reads recorded; the files its failed load cached are dropped
    // with it. True when it loads, its exports in `out.exports`
    const loadOrEnvironment = (spec, file, out) => {
      const mark = loadMark();
      try { out.exports = load(file); return true; }
      catch (e) {
        if (harnessStop(e)) throw e;
        dropSince(mark);
        (env.unloadable ??= new Map()).set(spec, { file: path.relative(root || path.dirname(file), nameOf(file)), failure: String(e && e.message).split('\n')[0].slice(0, 160) }); // the module lean could not load: a difference that passes only through it is no difference lean can show (unloadableOnly)
        return false;
      }
    };
    const reqOf = (spec, o) => {
      const out = {};
      if (spec.startsWith('.') ) {
        if (assetModule(spec)) { o.world = 'asset'; return env.module(spec); } // an asset, not code (or a component: lane hs-components): a fake module
        const r = aliased(resolveRelative(abs, spec)); // (lane w9g11) a cycle back to the side's module reads the side's copy // (lane w9g11) a cycle back to the side's module reads the side's copy
        if (r && /\.json$/i.test(r) && insideRoot(r)) { try { const j = JSON.parse(fs.readFileSync(r, 'utf8')); o.own = true; o.file = r; return j; } catch { return env.module(spec); } } // a .json outside the root falls through to the fake below
        if (r && !/\.json$/i.test(r) && insideRoot(r)) {
          if (broken('relative-unloadable')) { o.own = true; o.file = r; return load(r); }
          if (loadOrEnvironment(spec, r, out)) { o.own = true; o.file = r; return loadedEdge(env, abs, r, out.exports); }
          o.world = 'unloaded'; o.path = r; // (the lead, 23 Nov) a file of the tree that did not load in lean's world: a stand-in answers it
        } else if (r && !insideRoot(r)) { o.world = 'outside'; o.path = r; } else if (!r) o.world = 'unresolved';
        return env.module(spec);
      }
      if (spec === 'react') return react;
      if (spec === 'react/jsx-runtime' || spec === 'react/jsx-dev-runtime') return jsxRuntimeFor(env); // an element is a value tree, by React's rules for children
      const mapped = repositoryModule(abs, spec, insideRoot, env.environment); // the repository's own map (a `paths` alias, a package.json `imports` entry, the test configuration's alias) to a file of the repository is code, loaded like a relative import (exec/repo-map.mjs; lanes w9cp, w9cy)
      if (mapped?.reason) (env.repositoryRows ??= new Map()).set(`module:${spec}`, { module: spec, faked: mapped.reason });
      if (mapped?.file && mapped.via !== 'paths' && mapped.via !== 'imports') { env.environmentDid?.aliased.add(spec); testStandIns.set(spec, path.relative(root || path.dirname(mapped.file), mapped.file)); } // (lane m-hard-survivors) the stand-in's file, for the record // (lane w9cy) an alias the test configuration declares
      if (mapped?.file && loadOrEnvironment(spec, aliased(mapped.file), out)) { o.own = true; o.file = aliased(mapped.file); return loadedEdge(env, abs, aliased(mapped.file), out.exports); } // (lane w9g11) an alias to the side's module reads the side's copy
      if (mapped?.file && !o.own) { o.world = 'unloaded'; o.path = aliased(mapped.file); } // (the lead, 23 Nov) a mapped file of the tree that did not load
      heldEdge(env, abs, spec); // (lane m-tail-proof, design/run-held-standins.md) a bare specifier the environment answers: held
      if (!broken('clock-timeline')) {
        if (spec === 'process' || spec === 'node:process') return fakeProcess;
        if (spec === 'perf_hooks' || spec === 'node:perf_hooks') {
          return performanceHooks ??= new Proxy(env.module(spec), {
            get(t, key) { return key === 'performance' ? fakePerformance : Reflect.get(t, key); },
          });
        }
      }
      return decoratedModule(env, spec) ?? env.module(spec); // packages, builtins, aliases that leave the package or resolve to nothing the tree holds: the environment (a package of the decorator table answers its listed exports by their rows)
    };
    // (lane m-merge-lean, the lead's ruling of 23 Nov) a module the world answers (a stand-in, a builtin's model, lean's
    // react) is a call into lean's world; a file of the tree loaded as code, or its JSON, is not (its own requests count)
    // (lane m-merge-lean, the lead's ruling of 23 Nov: the stated load difference) under env.loadSet (the warm load of a
    // module unit's side) every module the load requires, at any depth, is noted once: a file of the tree by its path from
    // the side's own folder, a module the world answers by its name; each with the side's own import it came through (via)
    const req = (spec) => {
      const o = { own: false, file: null }, ls = env.loadSet, top = !!ls && path.resolve(abs) === ls.own, was = ls ? ls.via : null;
      if (top) ls.via = spec;
      let v; try { v = reqOf(spec, o); } finally { if (top) ls.via = was; }
      if (ls?.definitions) {
        const key = abs + '\0' + spec;
        const file = o.own && o.file && !virtualFiles.has(o.file) ? path.resolve(o.file) : null;
        if (ls.definitions.has(key)) {
          if (ls.definitions.get(key) !== file) ls.definitions = null;
        } else if (ls.definitions.size < 1024) ls.definitions.set(key, file);
        else ls.definitions = null; // A partial graph cannot exclude a second live declaration.
      }
      if (!o.own) env.worldOpCount = (env.worldOpCount ?? 0) + 1;
      // (the lead, 23 Nov) a relative request the world answers is keyed by its resolved path from the side's own folder,
      // never by its text, under its own prefix: asset: (an asset), unloaded: (a file of the tree that did not load: a
      // stand-in answers it), outside: (a path outside the root), unresolved: (a path that resolves to nothing)
      if (ls) { const key = o.file ? (path.resolve(o.file) === ls.own ? null : `file:${path.relative(path.dirname(ls.own), path.resolve(o.file)).split(path.sep).join('/')}`) : spec.startsWith('.') || o.world === 'unloaded' ? `${o.world ?? 'asset'}:${path.relative(path.dirname(ls.own), path.resolve(o.path ?? path.resolve(path.dirname(abs), spec))).split(path.sep).join('/')}` : `module:${spec.replace(/^node:/, '')}`; if (key && !ls.map.has(key)) ls.map.set(key, top ? spec : ls.via ?? spec); }
      return v;
    };
    // CommonJS gives __filename and __dirname; a script that declares its own gets them under other names
    const declares = loaderOut.declares;
    let wrapper, awaits = false;
    const params = ['exports', 'require', 'module', declares ? '__lean_filename' : '__filename', declares ? '__lean_dirname' : '__dirname', compiled.stateName, compiled.callbackName, compiled.globalName];
    const awaitSource = !broken('await-source') && !broken('module-await') && (compiled.awaitsTop ??= sourceAwaitsAtTop(src2)); // the source's own top-level await, read once per compile (as compiled.early is), never at every load
    try { if (awaitSource) throw Object.assign(new SyntaxError('await is only valid in async functions and the top level bodies of modules'), { awaitSource: true }); wrapper = vm.compileFunction(js, params, { parsingContext: ctx, filename: abs }); }
    catch (e) {
      // a module whose top level awaits (`if (isMain) await main()`, an ES module's top-level await, which the CommonJS
      // emit keeps as written): its body runs as an async function's, so what it defines before its first await (its
      // exports) is there when require returns, as an ES importer sees a module evaluated up to its first await; a later
      // rejection is the module's own, kept on it (module.lateError) and never thrown into the run (lane w9o;
      // LEAN_BREAK=module-await: the load fails as before)
      awaits = e?.name === 'SyntaxError' && /is only valid in async functions and the top level bodies of modules/.test(e.message) && !broken('module-await');
      if (!awaits) throw new Error(`${path.relative(root || path.dirname(abs), nameOf(abs))}: ${e.message}`); // the file that failed to compile is named
      const body = js.replace(/^#!.*/, ''), prologue = /^\s*(?:(?:"use strict"|'use strict');?)?/.exec(body)[0]; // the early surface after the directive, which must stay the body's first statement
      const early = broken('await-units') ? '' : compiled.early();
      try { wrapper = vm.compileFunction(`return (async () => {${prologue}${early}${body.slice(prologue.length)}\n})();`, params, { parsingContext: ctx, filename: abs }); } // on the module's first line, so its lines keep their numbers; a hashbang is valid only at a file's start
      catch (e2) { throw new Error(`${path.relative(root || path.dirname(abs), nameOf(abs))}: ${e2.message}`); }
    }
    // (lane w9ep, design/w9ep-fake-fidelity.md) the unit's own module whose top level throws (a script that exits when a
    // file it reads is absent, `process.exit(1)`; a value of the world it parses): its units are the bindings its
    // evaluation defined up to the throw (a function declaration from the start, read through the early surface), and the
    // throw is the load's outcome, kept on the environment (env.loadThrew); mountSides runs the unit when both sides'
    // loads threw the same, its observation from the state the load reached. A name the module reads undeclared stays
    // loadDefining's (a free global answered, the module evaluated again). LEAN_BREAK=w9ep-load-throw: the load fails
    const keepThrow = own && !awaits && !broken('w9ep-load-throw');
    if (keepThrow) {
      const body = js.replace(/^#!.*/, ''), prologue = /^\s*(?:(?:"use strict"|'use strict');?)?/.exec(body)[0];
      try { wrapper = vm.compileFunction(`${prologue}${compiled.early()}${body.slice(prologue.length)}`, params, { parsingContext: ctx, filename: abs }); } catch { /* the surface as before */ }
    }
    const callbacks = {
      units: new Map(compiled.callbacks.map(u => [u.name, { inBody: u.inBody, instances: [] }])),
      capture(name, fn) { callbacks.units.get(name).instances.push(fn); return fn; },
      handed(fn, a, b, file, closed) { return noteHanded(fn, { a, b, file, closed: closed === true }); }, // (m-hard-ask, design/handed-out.md) a nested function holding a changed line
    };
    let evaluated; const opsFrom = env.worldOpCount ?? 0; // (lane m-merge-lean) the calls into lean's world the evaluation makes before a throw
    if (env.clockScope) env.clockScope.phase = 'evaluating top-level statements';
    try { evaluated = wrapper.call(mod.exports, mod.exports, req, mod, nameOf(abs), path.dirname(nameOf(abs)), env.siteState, callbacks, g); } // g: the global object, which the emit's prologue reads an intrinsic the file shadows from (intrinsicPrologue)
    catch (e) {
      if (!keepThrow || harnessStop(e) || e instanceof BudgetError || (e && e.name === 'ReferenceError' && /^[A-Za-z_$][\w$]* is not defined$/.test(String(e.message)))) throw e;
      // (lane m-merge-lean, the lead's ruling of 23 Nov) a throw with no call into lean's world before it (no stand-in
      // module, fake, process-model operation, environment read, clock or random draw: env.worldOpCount did not move) is
      // the program's own and would be the same in reality: the module does not load, as before w9ep (rethrown, marked
      // `ownThrow`; mountSides names it on both sides). After at least one such call, w9ep rule 6 holds the throw.
      // LEAN_BREAK=own-throw-load: rule 6 for both, as before (tests/own-throw-load.mjs, pair world_load_throw_own)
      const worldOps = (env.worldOpCount ?? 0) - opsFrom;
      if (worldOps === 0 && !broken('own-throw-load')) { if (e && typeof e === 'object') { try { e.ownThrow = true; } catch { /* a frozen value: a plain load failure */ } } throw e; }
      env.loadThrew = { error: e, shown: JSON.stringify(render(e)), at: env.loadAt ?? null, worldOps }; // at: the top-level statement it threw in (hs-other); worldOps: the calls into lean's world before the throw
    }
    if (env.clockScope) env.clockScope.phase = 'loading the module';
    // (lane w9bm, design/w9bm-world-decided.md) an imported module's state cells (stateCellsOf; never the pair's own two
    // files, whose state lane B reads after the call): read at run time while the program has set none, a cell still
    // absent is answered by the world (fake.mjs answer, `state:<file>.<name>`, the untyped menu, so the reach search may
    // set it to a handle when a run stopped at it); a write of the program's is its value from then on. While modules
    // load, the cell is what its module made. LEAN_BREAK=w9bm-module-state: the load's value at every read
    if (compiled.stateCells.length && !factFiles.has(abs) && !probes?.has(abs) && !broken('w9bm-module-state') && mod.exports && typeof mod.exports === 'object') {
      const rel = path.relative(root || path.dirname(abs), nameOf(abs));
      for (const name of compiled.stateCells) {
        const d = Object.getOwnPropertyDescriptor(mod.exports, name);
        const unset = (v) => v === null || v === undefined || (v === false && !broken('m-reach-false-state')); // (lane m-reach, design/m-reach-flags.md) a flag that starts false: stateCellsOf
        if (!d || !('value' in d) || !d.configurable || !unset(d.value)) continue;
        let value = d.value, written = false;
        Object.defineProperty(mod.exports, name, { enumerable: d.enumerable, configurable: true, get() { if (!written && !env.loading && unset(value)) return env.answer(`state:${rel}.${name}`); return value; }, set(v) { written = true; value = v; } });
      }
    }
    // (lane hs-hard-reach, design/hs-hard-reach.md) an imported module's class state cells (staticCellsOf), on the classes
    // it exports, under the conditions of the module cells above: read at run time while the program has written none and
    // the field holds its load value, the read is the world's answer (`state:<file>.<Class>.<field>`, the untyped menu);
    // a write of the program's is its value from then on. LEAN_BREAK=hs-hard-reach-static-state: the load's value
    if (compiled.staticCells.length && !factFiles.has(abs) && !probes?.has(abs) && !broken('w9bm-module-state') && !broken('hs-hard-reach-static-state') && mod.exports && (typeof mod.exports === 'object' || typeof mod.exports === 'function')) {
      const rel = path.relative(root || path.dirname(abs), nameOf(abs));
      for (const { cls, field } of compiled.staticCells) {
        let C; try { C = mod.exports[cls]; } catch { C = undefined; }
        if (typeof C !== 'function') continue;
        const d = Object.getOwnPropertyDescriptor(C, field);
        if (!d || !('value' in d) || !d.configurable || (d.value !== null && d.value !== undefined && d.value !== false)) continue;
        const loaded = d.value; let value = loaded, written = false;
        Object.defineProperty(C, field, { enumerable: d.enumerable, configurable: true, get() { if (!written && !env.loading && value === loaded) return env.answer(`state:${rel}.${cls}.${field}`); return value; }, set(v) { written = true; value = v; } });
      }
    }
    if (awaits && evaluated && typeof evaluated.then === 'function') { const paused = (env.pausedBodies ??= new Set()); paused.add(mod); evaluated.then(() => paused.delete(mod), (e) => { mod.lateError = e; paused.delete(mod); // (lane m-loadfail, design/own-throw-await.md) the unit's own module whose top-level await rejects with no call into lean's world since its evaluation began (env.worldOpCount did not move) is the program's own rejection, as a top-level throw with none is: kept on the environment (lateOwnThrow), which mountSides reads once both sides' loads have settled. LEAN_BREAK=own-throw-load-await: the rejection stays on the module alone, as before
      if (own && (env.worldOpCount ?? 0) === opsFrom && !broken('own-throw-load-await')) { let shown; try { shown = JSON.stringify(render(e)); } catch { shown = String(e); } env.lateOwnThrow = { message: (e && typeof e.message === 'string' ? e.message : String(shown)).slice(0, 200), shown, error: e }; } }); } // a body still waiting at an await is paused (dropLoadTimers)
    (env.callbackUnits ??= new Map()).set(mod.exports, callbacks);
    // (lane w9cz) the classes the loader met, by export name and own name: an observed instance of one is made on its prototype (observed.mjs revive)
    if (mod.exports && (typeof mod.exports === 'object' || typeof mod.exports === 'function')) for (const key of Object.keys(mod.exports)) { let v; try { v = mod.exports[key]; if (typeof v !== 'function' || !v.prototype || !/^class\b/.test(Function.prototype.toString.call(v))) continue; } catch { continue; } const m = (env.loadedClasses ??= new Map()); if (!m.has(key)) m.set(key, v); if (v.name && !m.has(v.name)) m.set(v.name, v); }
    return mod.exports;
  }
  return { load, ctx, react, jsxRuntime: jsxRuntimeFor(env), environment: installEnvironment };
}

// the unit's own function value (a free function, a method on its class's prototype or the class itself, a static), for
// what its text tests (instances.mjs); null for a unit no such value holds
export function unitFunctionOf(exportsObj, spec) {
  try {
    const units = exportsObj?.__lean_units ?? {};
    if (!spec.isMethod) { const f = units[spec.unit] ?? exportsObj?.[spec.unit]; return typeof f === 'function' ? f : null; }
    const Cls = units[spec.className] ?? exportsObj?.[spec.className]; if (typeof Cls !== 'function') return null;
    const member = spec.member ?? spec.unit.split('.')[1]; if (member === 'constructor') return Cls;
    const d = Object.getOwnPropertyDescriptor(spec.isStatic ? Cls : Cls.prototype, member); return typeof d?.value === 'function' ? d.value : null;
  } catch { return null; }
}
// the hunks a run ran (design/w9cw-hunk-witnesses.md), in the order it first ran them, and by what: a changed statement
// of the hunk completed (`statement`: the reach probes) or an own value of its changed lines computed (`value`)
const noteHunks = (env, ids, by) => { const S = env.siteState; if (!ids || !ids.length || !S.ranHunks) return; for (const h of ids) { if (!S.ranHunks.includes(h)) S.ranHunks.push(h); const list = by === 'value' ? S.ranValue : S.ranStatement; if (!list.includes(h)) list.push(h); } };
// (lane hs-constructed-receiver, design/hs-constructed-receiver.md) The receiver of a method that reads state only its
// class's constructor builds (spec.mjs `constructed`, instances.mjs constructedState: a module binding only the
// constructor's code assigns, a field it alone assigns a value it builds itself): the class's own constructor is run on
// the side, before the call, as the program runs it before any method, on arguments drawn by its declared parameter
// types (`new:<class>.arg<k>`). It runs as a module loads (env.loading: every answer of the world a handle, drawn on the
// load seed), so it is the same construction on every input and on both sides; what it asked of the world is the load's,
// cleared with it before the call (run.mjs runPairOnce). Of the instance it built only the fields it alone builds are
// kept: every other field (one it was handed, `this.gl = backend.gl`; one another method assigns, `this.state = null`
// until `init`) is deleted, so the world answers it as before. A constructor that throws (or passes its bound) leaves the
// plain receiver (`env.constructedRefusal` names why). LEAN_BREAK=hs-constructed-receiver: the plain receiver always
export const CONSTRUCT_MS = 2000;
function constructedReceiver(env, Cls, spec) {
  const c = spec.constructed;
  if (!c || broken('hs-constructed-receiver')) return null;
  const wasLoading = env.loading; env.loading = true;
  try {
    const args = (c.params ?? []).map((p, k) => env.typed(`new:${spec.className}.arg${k}`, p.spec, p.optional));
    const inst = guardedCall(env, () => Reflect.construct(Cls, args), CONSTRUCT_MS);
    if (!inst || typeof inst !== 'object' || Object.getPrototypeOf(inst) !== Cls.prototype) { env.constructedRefusal = 'the constructor returned an object of another prototype'; return null; }
    const keep = new Set(c.fields ?? []);
    // (lane m-hard-ask-public-state, design/hs-public-state.md) a kept field a caller can write (instances.mjs `open`) is
    // the constructor's on even draws and the world's on odd ones (env.receiverDraw, set by mountSides; a caller that sets
    // no draw keeps every field, as before): a method whose result rests on what a caller put there runs on such state
    // Only a field whose type the receiver's spec reads (declared, or inferred from the constructor's own assignment:
    // `this.items = []` is a list): an opaque one (`this.state = JSON.parse(...)`, any) would take the varied answer (null,
    // '', a handle), a state the constructor never leaves and no typed caller builds, so it stays the constructor's
    // (an opaque type the reads refined, `union(record, opaque)`, is still no stated type: its opaque option and its
    // boundary values, null among them, are the varied answer's)
    const typedField = (k) => { const m = spec.receiver?.members?.[k], t = m?.spec; return !!t && m.kind === 'field' && t.kind !== 'opaque' && !(t.kind === 'union' && (t.options ?? []).some((o) => o?.kind === 'opaque')); };
    if ((c.open ?? []).length && Number.isInteger(env.receiverDraw) && env.receiverDraw >= 0 && instanceInput(env.receiverDraw)) for (const k of c.open) if (typedField(k)) keep.delete(k);
    for (const k of Reflect.ownKeys(inst)) if (typeof k === 'string' && !keep.has(k)) { try { delete inst[k]; } catch { /* a field the constructor froze */ } }
    return inst;
  } catch (e) { env.constructedRefusal = `the constructor threw: ${String(e && e.message).slice(0, 160)}`; return null; }
  finally { env.loading = wasLoading; }
}
// (lane r3-outside, design/literal-depth.md) a method of an object literal that is a callback unit (common.mjs
// deepLiteralPath) is no expression to wrap: it is written as the member `<key>: capture('<unit>', function (...) {...})`,
// the same parameters and body at the method's own text range (a later transform reads its positions), so it is recorded
// as the literal is made, at its place among the members. A method that names `super` is never such a unit (literalMethod)
export function literalMethodsAt(callbacks) {
  return new Map(callbacks.filter((u) => !u.enclosingUnit && literalMethod(u.fn)).map((u) => [u.fn.pos, u.name]));
}
export function literalMethodCapture(f, methodsAt, n, value, registry) {
  if (!ts.isMethodDeclaration(n) || !methodsAt.has(n.pos) || !ts.isMethodDeclaration(value)) return value;
  const fn = ts.setOriginalNode(ts.setTextRange(f.createFunctionExpression(value.modifiers?.filter((m) => m.kind === ts.SyntaxKind.AsyncKeyword), value.asteriskToken, undefined, value.typeParameters, value.parameters, value.type, value.body), n), n);
  const call = f.createCallExpression(f.createPropertyAccessExpression(f.createIdentifier(registry), 'capture'), undefined, [f.createStringLiteral(methodsAt.get(n.pos)), fn]);
  return ts.setOriginalNode(ts.setTextRange(f.createPropertyAssignment(value.name, call), n), n);
}
export function pickUnit(exportsObj, spec, env) {
  const callback = env.callbackUnits?.get(exportsObj)?.units.get(spec.unit);
  if (callback) {
    if (callback.inBody) return null; // nested callbacks are covered by their enclosing unit before execution
    if (callback.instances.length !== 1) { env.callbackRefusal = callback.instances.length ? 'callback-multiple-instances' : 'callback-not-created'; return null; }
    const fn = callback.instances[0];
    return { call: drawn => fn(...argsFor(spec, drawn)), receiver: null };
  }
  const units = exportsObj.__lean_units ?? {};
  if (!spec.isMethod && !(spec.unit in units) && !(spec.unit in exportsObj) && spec.unit.includes('.')) {
    // a member of an exported or module-const object literal, <binding>.<key> (common.mjs literalMemberUnits): called on the
    // literal itself, so `this` is the literal (design/exported-units.md)
    const at = spec.unit.lastIndexOf('.'), binding = spec.unit.slice(0, at), key = spec.unit.slice(at + 1);
    const [root, ...rest] = binding.split('.'); // `exports` (module.exports = {...}), `exports.x` (exports.x = {...}), `default`, or a module-level const
    let holder = root === 'exports' ? exportsObj : root === 'default' ? exportsObj.default : (units[root] ?? exportsObj[root]);
    for (const k of rest) holder = holder && (typeof holder === 'object' || typeof holder === 'function') ? holder[k] : undefined;
    const m = holder && (typeof holder === 'object' || typeof holder === 'function') ? holder[key] : undefined;
    if (typeof m !== 'function') return null;
    return { call: (args) => m.apply(holder, args), receiver: null };
  }
  if (!spec.isMethod) {
    const f = units[spec.unit] ?? exportsObj[spec.unit];
    if (typeof f !== 'function') return null;
    return { call: (drawn) => { const args = argsFor(spec, drawn); return spec.thisParam ? f.call(args[0], ...args.slice(1)) : spec.freeThis && !broken('w9bm-free-this') ? f.apply(env.fake('this'), args) : f(...args); }, receiver: null }; // a free function with a declared `this` parameter takes its receiver first; (lane w9bm) one whose body reads an undeclared `this` (spec.mjs readsOwnThis) is called on a handle of the world, whose reads the world answers
  }
  const Cls = units[spec.className] ?? exportsObj[spec.className];
  if (typeof Cls !== 'function') return null;
  if (spec.unit.split('.')[1] === 'constructor') {
    // the constructor unit: the instance it builds is both the receiver observed after the call and the value returned
    const holder = { inst: null };
    return { call: (args) => { holder.inst = Reflect.construct(Cls, argsFor(spec, args)); return holder.inst; }, receiver: { __own: () => (holder.inst ? { ...holder.inst } : {}) } };
  }
  const member = spec.member ?? spec.unit.split('.')[1];
  const descriptor = Object.getOwnPropertyDescriptor(spec.isStatic ? Cls : Cls.prototype, member);
  const method = descriptor?.value;
  if (typeof method !== 'function' && !spec.accessor && !spec.isStatic) return null;
  if (spec.isStatic && spec.accessor) return { call: (args) => spec.accessor === 'get' ? Reflect.get(Cls, member, Cls) : (Reflect.set(Cls, member, args[0], Cls), undefined), receiver: null };
  if (spec.isStatic) { const sm = Cls[member]; return typeof sm === 'function' ? { call: (args) => sm.apply(Cls, argsFor(spec, args)), receiver: null } : null; }
  if (spec.branded) {
    // a class holding a private name: the receiver is an instance its constructor made (a proxy holds no brand, spec.mjs
    // branded), made here, before the observation; a constructor taking arguments is not drawn yet: the unit asks
    // (lane m-tail-proof, design/branded-ctor-args.md) a constructor taking arguments: each drawn by its declared type while
    // the world answers with handles (as constructedReceiver draws a constructed receiver's), the same on both sides.
    // LEAN_BREAK=branded-ctor-args: the unit asks, as before
    if (spec.branded.required && spec.branded.params && !broken('branded-ctor-args')) {
      const wasLoading = env.loading; env.loading = true; let inst;
      try { const args = spec.branded.params.map((p, k) => env.typed(`new:${spec.className}.arg${k}`, p.spec, p.optional)); inst = guardedCall(env, () => Reflect.construct(Cls, args), CONSTRUCT_MS); }
      catch (e) { env.callbackRefusal = `private-brand: ${spec.className} holds a private name and its constructor threw on arguments the world answers: ${String(e && e.message).slice(0, 160)}`; return null; }
      finally { env.loading = wasLoading; }
      const own = { __own: () => ({ ...inst }) };
      return { call: (args) => spec.accessor === 'get' ? inst[member] : spec.accessor === 'set' ? (inst[member] = args[0], undefined) : routeCall(env, Cls, member, args, spec, (a) => method.apply(inst, argsFor(spec, a))), receiver: own };
    }
    if (spec.branded.required) { env.callbackRefusal = `private-brand: ${spec.className} holds a private name, so its receiver is an instance its constructor makes, and the constructor takes ${spec.branded.required} argument(s) lane B does not draw`; return null; }
    let inst; try { inst = Reflect.construct(Cls, []); } catch (e) { env.callbackRefusal = `private-brand: ${spec.className} holds a private name and its constructor threw: ${String(e && e.message).slice(0, 160)}`; return null; }
    const own = { __own: () => ({ ...inst }) };
    return { call: (args) => spec.accessor === 'get' ? inst[member] : spec.accessor === 'set' ? (inst[member] = args[0], undefined) : routeCall(env, Cls, member, args, spec, (a) => method.apply(inst, argsFor(spec, a))), receiver: own };
  }
  // the receiver: real prototype methods, every field a fake; (lane hs-constructed-receiver) the constructor's own
  // instance when the method reads state only the constructor builds (constructedReceiver)
  const base = constructedReceiver(env, Cls, spec) ?? Object.create(Cls.prototype);
  const self = new Proxy(base, {
    get(t, p) {
      if (p === '__isFake') return false;
      if (p === '__own') return () => ({ ...t }); // the fields this run assigned
      if (typeof p === 'symbol') return t[p];
      if (p in Cls.prototype) { const v = Reflect.get(Cls.prototype, p, self); return typeof v === 'function' ? v.bind(self) : v; }
      if (Object.prototype.hasOwnProperty.call(t, p)) return t[p]; // a field this run assigned: its value
      if ((spec.metadataReaders ?? []).includes(p)) { env.record('get', `this.${String(p)}`); return (env.reflector ??= metadataReflector(env)); } // a field declared as Nest's Reflector reads the sandbox's metadata store (decorator table)
      env.record('get', `this.${String(p)}`);
      return env.member('this', p, spec.receiver); // a field of the receiver: typed by the class (a service handle, a value of the field's type)
    },
    set(t, p, v) { const d = Object.getOwnPropertyDescriptor(Cls.prototype, p); if (d?.set) { d.set.call(self, v); return true; } env.record('set', `this.${String(p)}`, [render(v)]); t[p] = v; return true; },
  });
  // (the lead, design/collection-holds.md) the search's `$holds` edits at `this.<field>`: a collection the constructor built takes the run's object before the call
  const holdOwn = () => { const es = env.worldEdits?.get('this'); if (!es || broken('collection-holds')) return; for (const { keys, value } of es) if (typeof value === 'string' && value.startsWith(HOLDS_MARK) && keys.length === 1 && typeof keys[0] === 'string' && Object.prototype.hasOwnProperty.call(base, keys[0])) env.holdIn(base[keys[0]], value.slice(HOLDS_MARK.length), `this.${keys[0]}`); };
  // (p-reach-guards, design/own-deref-unblock.md) the search's own-handle edits at `this.<field>`: a field the constructor left null or undefined holds a handle for the call
  const handOwn = () => { const es = env.worldEdits?.get('this'); if (!es || broken('own-deref-unblock')) return; for (const { keys, value } of es) if (value === OWN_HANDLE_MARK && keys.length === 1 && typeof keys[0] === 'string' && Object.prototype.hasOwnProperty.call(base, keys[0]) && (base[keys[0]] === null || base[keys[0]] === undefined)) base[keys[0]] = env.fake(`this.${keys[0]}`); };
  return { call: (args) => { holdOwn(); handOwn(); return spec.accessor === 'get' ? self[member] : spec.accessor === 'set' ? (self[member] = args[0], undefined) : routeCall(env, Cls, member, args, spec, (a) => method.apply(self, argsFor(spec, a))); }, receiver: self }; // a handler runs through the guards and pipes its listed decorators registered
}

// (m-hard-ask, design/new-unit-starts.md) the most values one site holds in one call of a new unit's draw, and the key
// string of a site made once (a loop's passes reuse it, no string built per pass)
export const SITE_MEET_HOLDS = 16;
// (the lead, design/search-trace.md "What an order compare held") the measuring aid, under LEAN_MEASURE_SEARCH=1 alone:
// one short word per side of an order compare (its kind and, for a primitive, its value; lean's handle by its path),
// kept by the compare's line, the last pass of each line, at most AID_COMPARES lines a run; a try's end words list them
// and empty the list. No verdict reads it.
const AID_COMPARES = 12;
const aidWord = (x) => { try { if (x !== null && (typeof x === 'object' || typeof x === 'function')) return x.__isFake === true ? `handle ${String(x.__fakePath).slice(0, 70)}` : Array.isArray(x) ? `list(${x.length})` : typeof x; return typeof x === 'string' ? `text ${JSON.stringify(x.slice(0, 24))}` : `${typeof x} ${String(x)}`; } catch { return '?'; } };
const aidCompare = (S, key, v, line) => { const m = (S.aidCompares ??= new Map()); m.delete(line); if (m.size < AID_COMPARES) m.set(line, `@${line} ${S.aidLeft?.get(key) ?? '?'} ~ ${aidWord(v)}`); };
const aidComparesOf = (side) => { const m = side?.env?.siteState?.aidCompares; if (!MEASURE_SEARCH || !m || !m.size) return ''; const w = [...m.values()].join(' ; ').slice(0, 700); side.env.siteState.aidCompares = null; return `; compares: ${w}`; };
const siteRecords = new Map();
// (the repair of 23 Nov) the lookup a loop's pass makes: the last file's table kept (a pass reads the same file again),
// its records in an array by the site's number (a Map for any other key)
let siteFile = null, siteAt = null;
function siteOf(file, k) {
  let at;
  if (file === siteFile) at = siteAt; else { at = siteRecords.get(file); if (!at) siteRecords.set(file, at = { list: [], other: new Map() }); siteFile = file; siteAt = at; }
  let r = typeof k === 'number' && k >= 0 && (k | 0) === k ? at.list[k] : at.other.get(k);
  if (r === undefined) { r = { key: `${file}:${k}`, onlyOf: null, only: false, call: null, tries: 0, metCall: null }; if (typeof k === 'number' && k >= 0 && (k | 0) === k) at.list[k] = r; else at.other.set(k, r); }
  return r;
}
// a synchronous call under the vm's watchdog: JavaScript cannot be preempted, so an unbounded loop (an input aliased
// into the array it grows, a mutant that breaks a bound) is interrupted by the isolate and reported as a timeout
class CallTimeout extends Error { constructor(ms) { super(`__timeout__`); this.ms = ms; } }
function guardedCall(env, fn, ms) {
  if (!env.ctx) return fn();
  env.ctx.__leanCall = fn;
  const held = holdHostState(); // (lane m-hard-survivors-guard-restore, design/guard-host-state.md) a stop by the timeout runs no `finally` inside the call: the host state lean's windows set is put back below
  const w = openWindow(env);
  libGuard.depth++; // (design/lib-outside-call.md) a build of lean's own that this call reaches is not made here
  const t0 = Date.now(), u0 = cpuNow(), tr0 = runnerDebug ? env.trace?.length : undefined;
  // (lane m-speed, design/load-cpu-bound.md) vm's wall timeout is ms times the machine's load factor read at the call (at
  // an idle machine ms: a call that spins stops as soon as before); when it fires, the thread's CPU decides: at 0.9 of ms
  // or over, a timeout of the code; under it the call was starved of a core, the harness's stop (`guard`), no observation
  // of the code: the input is skipped (new-unit.mjs), never rerun in the environment the stopped call changed. A call
  // that ends is a timeout when its CPU passed ms. Noted on env.timeoutStop. LEAN_BREAK=load-cpu-bound: as before
  const cpuRule = !broken('load-cpu-bound'); // the stop is only ever set here, cleared by the caller before each input (new-unit.mjs)
  const factor = cpuRule ? readLoadFactor() : null;
  // (the lead, design/call-memory.md) the call is bounded in memory too: the marks of the unit's file read the heap while
  // it runs (callee-trace.mjs factHook); a stop raised there is read here when the call ends, however it ended, and the
  // observation is a timed-out one whose bound is named `call, memory` (cutKind). LEAN_BREAK=call-memory: nothing is read
  const usedFactor = factor ?? loadFactor;
  const wallMs = Math.max(1, cpuRule ? Math.round(ms * factor) : wallAllowance(ms));
  const priorScope = env.clockScope;
  const scope = broken('timeout-detail') ? null : { phase: env.wholeLoad ? 'loading the module' : 'a call' };
  env.clockScope = scope;
  const note = (clock, trigger) => {
    if (scope) env.clockCutDetail = { phase: scope.phase, clock, limitMs: clock === 'wall' ? wallMs : ms,
      loadFactor: usedFactor, trigger, cpuLimitMs: ms, cpuMs: Math.round(cpuSpentMs(u0)), wallLimitMs: wallMs };
  };
  const memOpen = callMemoryEnter(); let memRead = false; const memStop = () => { if (memRead) return null; memRead = true; return callMemoryLeave(memOpen); }; // the count of open calls is put back, not counted down: a call stopped inside a stopped call never ends here
  try { const r = vm.runInContext('__leanCall()', env.ctx, { timeout: wallMs }); { const m = memStop(); if (m) { env.timeoutStop = { bound: 'call', ms, cpuMs: Math.round(cpuSpentMs(u0)), memory: m }; throw new CallTimeout(ms); } } if (cpuRule ? cpuSpentMs(u0) > ms : Date.now() - t0 > ms && cpuSpentMs(u0) > ms) { note('cpu', 'checked on return'); if (cpuRule) env.timeoutStop = { bound: 'call', ms, cpuMs: Math.round(cpuSpentMs(u0)) }; throw new CallTimeout(ms); } return r; } // past the bound both ways: a timeout, as on an idle machine
  catch (e) { { const m = memStop(); if (m && !(e instanceof CallTimeout)) { env.timeoutStop = { bound: 'call', ms, cpuMs: Math.round(cpuSpentMs(u0)), memory: m }; throw new CallTimeout(ms); } } if (e && e.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') { note('wall', 'VM wall timeout'); if (cpuRule) { const c = cpuSpentMs(u0); env.timeoutStop = { bound: 'call', ms, cpuMs: Math.round(c), ...(c < 0.9 * ms ? { guard: true, wallMs: Date.now() - t0, loadFactor: Math.round(factor * 100) / 100 } : {}) }; } if (runnerDebug) debugSay(`call bound ${ms} ms: synchronous, wall ${Date.now() - t0} ms cpu ${Math.round(cpuSpentMs(u0))} ms; at ${stoppedAt(env)}; ${debugTrace(env, tr0)}`); throw new CallTimeout(ms); } throw e; }
  finally { env.clockScope = priorScope; memStop(); restoreHostState(held); libGuard.depth--; delete env.ctx.__leanCall; closeWindow(w); }
}
// (design/clock-cuts.md) which bound cut a timed-out observation, from the notes the bounds leave (guardedCall's
// env.timeoutStop, withTimeout's worldDeadline.stop, the world's refusal past its deadline); never read for a verdict
const cutKind = (env, o, ws0) => {
  if (/the world answered nothing past/.test(String(o.at ?? ''))) return 'world deadline';
  const ws = worldDeadline.stop !== ws0 ? worldDeadline.stop : null;
  if (ws && ws.bound === 'await') return ws.unsettled ? 'await, unsettled' : 'await';
  const cs = env?.timeoutStop;
  if (cs && cs.bound === 'call') return cs.memory ? 'call, memory' : cs.guard ? 'call, starved' : 'call'; // (design/call-memory.md) the call's memory bound
  return 'unknown';
};
// (m-hard-ask, design/clock-cuts.md, second form) beside the counts: `cut`, every input a clock cut in the draws' order
// (its place, the bound on each side, null for a side that ran), at most CUTS_KEPT; `completedBoth`, the inputs both sides
// observed in full; `killed` when lane B's bound ended the worker (runPair killAt). LEAN_BREAK=clock-cuts-all: the first form
function clockCut(input, parent, candidate) {
  const detail = {};
  for (const [side, o] of Object.entries({ parent, candidate })) {
    if (o.harness === 'timeout' && o.cutDetail) detail[side] = o.cutDetail;
  }
  return { input, parent: parent.harness === 'timeout' ? parent.cutBy ?? 'unknown' : null,
    candidate: candidate.harness === 'timeout' ? candidate.cutBy ?? 'unknown' : null,
    ...(Object.keys(detail).length ? { detail } : {}) };
}

const awaitCutDetails = new WeakMap();
function describeTimeout(o, env, error) {
  if (broken('timeout-detail')) return o;
  const detail = awaitCutDetails.get(error) ?? env.refusalDetail ?? env.clockCutDetail;
  if (detail) Object.defineProperty(o, 'cutDetail', { value: detail });
  return o;
}
const CUTS_KEPT = 64;
export const clockCutsRecord = (cuts, ran, completedBoth = null) => {
  const byBound = {}; for (const c of cuts) for (const k of [c.parent, c.candidate]) if (k) byBound[k] = (byBound[k] ?? 0) + 1;
  return { inputs: cuts.length, bothSides: cuts.filter((c) => c.parent && c.candidate).length, oneSide: cuts.filter((c) => !(c.parent && c.candidate)).length, byBound, ran, first: cuts.slice(0, 5), ...(broken('clock-cuts-all') ? {} : { cut: cuts.slice(0, CUTS_KEPT), ...(cuts.length > CUTS_KEPT ? { moreCut: cuts.length - CUTS_KEPT } : {}), ...(completedBoth === null ? {} : { completedBoth }) }) };
};
// (m-hard-ask, design/clock-cuts.md) the injected cut of the tests: LEAN_TEST_CLOCK_CUT=<parent|candidate|both>:<input>[:<bound>]
// observes that side of that input as a clock-cut one (a timed-out observation, its bound named), with no time spent and no
// call counted at its bound; unset, nothing
export const injectedCut = (sideName, input) => { const m = /^(parent|candidate|both):(\d+)(?::(.+))?$/.exec(process.env.LEAN_TEST_CLOCK_CUT ?? ''); if (!m || Number(m[2]) !== input || (m[1] !== 'both' && m[1] !== sideName)) return null; const o = { harness: 'timeout', at: 'timed out at an injected cut (LEAN_TEST_CLOCK_CUT)' }; Object.defineProperty(o, 'cutBy', { value: m[3] ?? 'call', enumerable: false }); return o; };
export { guardedCall }; // a PR-added test of a unit no parent holds runs under the same watchdog (new-tests.mjs)
const callUnit = (env, fn) => { const w = openWindow(env); try { return fn(); } finally { closeWindow(w); } }; // an effect or a cleanup called directly: unit code, inside a window
async function withTimeout(p, ms) {
  let timer;
  // (lane m-speed, design/load-cpu-bound.md) an await that never settles burns no CPU: its bound stays the wall, scaled by
  // the machine's load read at the bound (the new-unit child never read it before), and its stop is noted on
  // worldDeadline.stop (bound 'await', the wall and the factor). LEAN_BREAK=load-cpu-bound: the factor as last read
  const cpuRule = !broken('load-cpu-bound'), factor = cpuRule ? readLoadFactor() : null; // the stop is only ever set here, cleared by the caller before each input
  const duration = wallAllowance(ms);
  const detail = broken('timeout-detail') ? null : { phase: 'a call', clock: 'wall', limitMs: duration, loadFactor: factor ?? loadFactor, trigger: 'await deadline' };
  const t = new Promise((_, rej) => { timer = setTimeout(() => { if (runnerDebug) { const d = debugAwait; debugSay(`await bound ${ms} ms: awaiting ${d ? debugKind(d.p) : 'unknown'}; clock ${JSON.stringify(d?.clock ?? null)}; at ${d ? stoppedAt(d.env) : '?'}; ${d ? debugTrace(d.env, d.from) : ''}`); } if (cpuRule) worldDeadline.stop = { bound: 'await', ms, wallMs: wallAllowance(ms), loadFactor: Math.round(factor * 100) / 100 }; const e = new Error('__timeout__'); if (detail) awaitCutDetails.set(e, detail); rej(e); }, duration); });
  const priorDetail = worldDeadline.detail;
  worldDeadline.detail = detail;
  const outer = worldDeadline.at; worldDeadline.at = Date.now() + wallAllowance(ms); // (lane hs-load-rest2) past it the world answers nothing (fake.mjs worldDeadline): a synchronous loop in a continuation, which the timer cannot reach, ends at the world's next answer
  try { return await Promise.race([p, t]); } catch (e) { if (cpuRule && (isTimeout(e) || e instanceof Unsettled)) worldDeadline.stop ??= { bound: 'await', ms, wallMs: e instanceof Unsettled ? wallAllowance(IDLE_MS) : wallAllowance(ms), ...(e instanceof Unsettled ? { unsettled: true } : {}), loadFactor: Math.round(factor * 100) / 100 }; throw e; } finally { clearTimeout(timer); worldDeadline.at = outer; worldDeadline.detail = priorDetail; } // a timeout inside the await (its timer, or the world past its deadline) is the await's stop
}

// (m-hard-ask, design/handed-out.md) the changed lines of each side's file, by its path, for the loader's handed-out marks
const handedOutLines = new Map();
const handedDriven = { drives: 0, fns: new Set(), notMade: 0, ranByProgram: 0, noRecord: 0, apart: 0 }; // (m-hard-ask) the drives of handed-out functions in this run, both sides
// ----- escaped functions, driven (design/callbacks.md) -----
// Every function of the unit first rendered inside an observation window (fake.mjs openEscapes: a request's argument at
// any depth, a field it set, the value it returned or threw, a prop of its tree, a cleanup, a `.catch` handler) is
// called once at the window's end, as the world it reached may call it: on three drawn arguments `drive#<handle>.arg0..2`
// (fake.mjs drawn: a fake or a value of the unit's own pools, by the seed and the path) with a fake `this`, the same on
// both sides, since a handle is numbered by first sight on each side, and other values on other inputs; then called again,
// up to DRIVE_CALLS times in all, each time on its own drawn arguments (state it carries between calls). A class is constructed
// on them, then each method of its prototype is called on the instance with them. An awaited result is awaited; an
// iterator is stepped up to four times. The observation is the drive's own: what it returned or threw, the requests it
// made, the work it armed, and the hook slots it left; then the trace, the pending work, the armed timers and the slots
// are put back, so a drive is never part of the window's own observation. A function a drive hands out is driven in
// turn, up to DRIVE_DEPTH; past MAX_DRIVES per window, or when the drive itself stops (its time limit, a budget, the
// stack), the record is `undriven` with why, and the two sides compare as undecided there (fake.mjs undecidedDrives):
// never a WITNESS, lane B's verdict carries the gap as ASK callback-undriven.
export const MAX_DRIVES = 64, DRIVE_DEPTH = 3, DRIVE_ARGS = 3, DRIVE_STEPS = 4, DRIVE_METHODS = 16, DRIVE_CALLS = 3;
const isClassFn = (f) => { try { return /^class\b/.test(Function.prototype.toString.call(f)); } catch { return false; } };
const isIterator = (v) => !!v && typeof v === 'object' && !v.__isFake && typeof v.next === 'function' && (typeof v[Symbol.iterator] === 'function' || typeof v[Symbol.asyncIterator] === 'function');
const driveStop = (e) => (e instanceof CallTimeout || isTimeout(e) ? 'timeout' : e instanceof BudgetError ? `budget: ${e.message}` : e instanceof Suspended ? 'suspense' : e instanceof RenderLoop ? 'render-loop' : e && (e instanceof RangeError || e.name === 'RangeError') && /call stack/i.test(String(e.message)) ? 'stack overflow' : null);
async function driveCall(env, thunk, ms) { // one call of a drive: returned or threw, an awaited result awaited, an iterator stepped
  let v = guardedCall(env, thunk, ms); const named = promiseName(v);
  if (v && typeof v.then === 'function') v = await awaitUnit(env, v, ms);
  const out = { returned: isIterator(v) ? renderStepped(v) : render(v) }; if (named) out.promise = named; // (lane m-merge-lean-render-whole) an iterator it returns is read by the steps below (fake.mjs renderStepped)
  Object.defineProperty(out, 'raw', { value: v }); // the value itself, not copied into a record (new-unit.mjs handedDraws reads it)
  if (isIterator(v)) { const steps = []; let finished = false; for (let i = 0; i < DRIVE_STEPS; i++) { let r = guardedCall(env, () => v.next(), ms); if (r && typeof r.then === 'function') r = await awaitUnit(env, r, ms); steps.push(render(r)); if (!r || r.done) { finished = !!r && r.done === true; break; } } out.steps = steps; if (!finished && !broken('render-stepped')) noteIteratorBound('a drive', DRIVE_STEPS); } // (lane m-merge-lean-render-whole) what it yields past the bound is unread: no same is claimed
  return out;
}
// The omitted forms of a drive (design/w9af-omitted-args.md): a caller leaves a trailing parameter out (its default
// applies, `arguments.length` is shorter, an undefined test holds), so after its drawn calls a driven function is called
// on the first call's own leading arguments with each optional trailing parameter left out (the parameters patch.mjs
// parameterReads reads: a default, `?`, a bracketed JSDoc @param, an undefined test, `arguments`), the shortest last,
// and then with `undefined` passed explicitly where the trailing run starts (its own boundary: a default applies, the
// length does not shrink). The leading arguments are the first call's, so state the first call left keyed on them (a
// cache per key) is met again. Each form is its own record with its own requests and the statement that first reads
// the parameter left out (`read`): a difference there is reported at that statement (firstDifference). At most
// DRIVE_ARGS parameters are ever passed, so a parameter past them is already left out by the drawn calls.
// LEAN_BREAK=w9af-omitted-drives: no form
export function omittedForms(params, args) {
  if (!params || broken('w9af-omitted-drives')) return [];
  const m = Math.min(params.length, args.length); let k0 = m;
  while (k0 > 0 && params[k0 - 1].name && params[k0 - 1].optional) k0--;
  const out = [];
  for (let n = m - 1; n >= k0; n--) out.push({ args: args.slice(0, n), read: params.slice(n, m).find((p) => p.read)?.read ?? null });
  if (k0 < m) out.push({ args: [...args.slice(0, k0), undefined], undefinedAt: k0, read: params[k0].read ?? null });
  return out;
}
// (lane hs-proposal-reach, design/hs-proposal-reach.md) a search's world change at a drive's argument place
// (`drive#<k>[.call<j>].arg<i>.<keys>`, search.mjs changesOf `reads`): the drawn argument, or a member of it, holds the
// value. A member of a value lean drew as a handle draws through it (fake.mjs drawn reads the cache: the value is put
// there before the run, mountSides); a member of a plain value the drive was handed (an instance instances.mjs gave) is
// set on it, as the drive's own data property. LEAN_BREAK=hs-proposal-reach-reads: none
const DRIVE_PLACE = /^arg(\d+)((?:\.[^.[\]]+|\[\d+\])*)$/;
const placeKeys = (rest) => [...rest.matchAll(/\.([^.[\]]+)|\[(\d+)\]/g)].map((m) => (m[2] !== undefined ? Number(m[2]) : m[1]));
function driveEdits(env, prefix, args) {
  if (!env.worldEdits || broken('hs-proposal-reach-reads')) return;
  for (const [p, es] of env.worldEdits) {
    if (!p.startsWith(prefix + '.')) continue;
    const m = DRIVE_PLACE.exec(p.slice(prefix.length + 1)), e = es.find((x) => !x.keys.length); if (!m || !e) continue;
    const keys = placeKeys(m[2]), i = Number(m[1]); if (i >= args.length) continue;
    if (!keys.length) { args[i] = e.value; continue; }
    let h = args[i]; for (const key of keys.slice(0, -1)) { if (!h || typeof h !== 'object' || h.__isFake) { h = null; break; } h = h[key]; }
    if (h && typeof h === 'object' && !h.__isFake) try { Object.defineProperty(h, keys.at(-1), { value: e.value, writable: true, enumerable: true, configurable: true }); } catch { /* a frozen holder keeps its value */ }
  }
}
// where lean made the value a read site took (env.siteState.pr): a path a world change sets, or null
function readPlace(env, site, v) {
  if (!site) return null;
  if (v && (typeof v === 'object' || typeof v === 'function') && v.__isFake === true) return String(v.__fakePath);
  const call = env.siteState.driveCall;
  if (call && site.drive) return `${call}.arg${site.drive[0]}${site.drive.slice(1).map((x) => (typeof x === 'number' ? `[${x}]` : `.${x}`)).join('')}`;
  const t = env.trace.at(-1);
  if (t && t.op === 'get' && typeof t.path === 'string' && env.cache.has(t.path) && Object.is(env.cache.get(t.path), v) && (v === null || typeof v !== 'object')) return t.path;
  return null;
}
export const AID_DRIVE_FNS = new Map(); // (design/search-trace.md) the measuring aid: a drive's handle -> the head of the function's text
async function driveOne(env, fn, k, ms, own = false) {
  if (MEASURE_SEARCH) { try { AID_DRIVE_FNS.set(String(k), Function.prototype.toString.call(fn).replace(/\s+/g, ' ').slice(0, 110)); } catch { /* no text: no note */ } }
  const mark = env.trace.length, pend = env.pending.length, queued = env.timers.queue, slots = env.hookSlots ? env.hookSlots.slice() : null, dirty = env.stateDirty, clock = env.timers.now;
  env.timers.queue = []; // the drive's own timers only: they fire inside it (below), as the main observation fires the call's
  // (lane w9am) on the candidate-only path a test calls what the unit handed out: its arguments are drawn by the declared
  // parameter types of the function where the unit's value holds it (new-unit.mjs handedDraws); no pair sets the hook
  const handed = env.handedAt ? env.handedAt(fn) : null, typedParams = handed?.params ?? (own && env.handedOwn ? env.handedOwn(fn) : null); // (m-hard-ask, design/handed-out.md) a handed-out function no route reaches: its own declaration
  const draw = (p, i) => { const q = typedParams && (typedParams[i] ?? (typedParams.at(-1)?.rest ? typedParams.at(-1) : null)); if (!q) return env.drawn(p); const s = q.rest ? (q.spec.kind === 'array' ? q.spec.of : null) : q.spec; return s ? env.typed(p, s, q.optional) : env.drawn(p); };
  const args = Array.from({ length: DRIVE_ARGS }, (_, i) => draw(`drive#${k}.arg${i}`, i)); // drawn as the world draws (fake.mjs drawn): the same on both sides, other values on other inputs
  if (!(own && typedParams)) driveEdits(env, `drive#${k}`, args); // (lane hs-proposal-reach) a search change of this drive's arguments; (m-hard-ask, design/handed-out.md) none for a handed-out function typed by its own declaration: no argument outside the declared type
  const rec = { $fn: `#${k}`, args: render(args) }; // the driven input, as drawn
  const observeIndexed = !!typedParams && !!env.callAnswers && callbackResultsOn();
  const indexed = new Set();
  if (observeIndexed) indexedArguments(env, args, rec.args, indexed);
  const S0 = env.siteState, outerCall = S0?.driveCall; if (S0) S0.driveCall = `drive#${k}`; // (lane hs-proposal-reach) the drive call a read site runs in (readPlace)
  let omitStart = null;
  if (env.siteState) { env.siteState.completed = null; env.siteState.exited = null; }
  try {
    if (isClassFn(fn)) {
      const inst = guardedCall(env, () => Reflect.construct(fn, args), ms);
      rec.constructed = render(inst);
      const proto = fn.prototype && typeof fn.prototype === 'object' ? fn.prototype : {};
      const names = Object.getOwnPropertyNames(proto).filter((n) => n !== 'constructor' && typeof Object.getOwnPropertyDescriptor(proto, n)?.value === 'function');
      if (names.length > DRIVE_METHODS) throw new BudgetError(`a class with more than ${DRIVE_METHODS} methods`);
      rec.methods = [];
      for (const n of names) { try { rec.methods.push({ method: n, ...(await driveCall(env, () => Reflect.apply(proto[n], inst, args), ms)) }); } catch (e) { if (driveStop(e)) throw e; rec.methods.push({ method: n, threw: render(e) }); } }
    } else {
      const self = handed && handed.holder !== undefined ? handed.holder : env.fake(`drive#${k}.this`); // (lane w9am) the candidate-only path calls a method on the value that holds it, as `out.m()` does
      const invoke = () => {
        const before = env.siteState?.exited;
        const result = Reflect.apply(fn, self, args);
        const after = env.siteState?.exited;
        if (observeIndexed && after && after !== before && after.body?.span) Object.defineProperty(rec, 'drivenBody', { value: after.body.span });
        return result;
      };
      const first = await driveCall(env, invoke, ms);
      env.handedResult?.(fn, first.raw);
      Object.assign(rec, first);
      // called again, as the world that keeps it calls it again: state it carries between calls (a counter, a limit
      // on the second event) shows on a later call; each call on its own drawn arguments, the same on both sides
      const params = env.siteState?.exited?.body?.params ?? null; // the driven function's own frame exits last: its parameters (patch.mjs parameterReads)
      rec.again = [];
      for (let j = 1; j < DRIVE_CALLS; j++) {
        const more = Array.from({ length: DRIVE_ARGS }, (_, i) => draw(`drive#${k}.call${j}.arg${i}`, i));
        if (j === 1) giveInstances(env, more, instanceTestsOf(fn), (t, f) => `drive#${k}.call${j}.arg${t.param}.${[...t.path, f].join('.')}`); // (lane w9bf) the second call hands an argument the function tests with instanceof an instance of the class (instances.mjs)
        driveEdits(env, `drive#${k}.call${j}`, more); if (S0) S0.driveCall = `drive#${k}.call${j}`;
        if (observeIndexed) indexedArguments(env, more, render(more), indexed);
        try { const o = await driveCall(env, () => Reflect.apply(fn, self, more), ms); env.handedResult?.(fn, o.raw); rec.again.push({ args: render(more), ...o }); } catch (e) { if (driveStop(e)) throw e; rec.again.push({ args: render(more), threw: render(e) }); break; }
      }
      omitStart = env.trace.length; if (S0) S0.driveCall = `drive#${k}`;
      for (const form of omittedForms(params, args)) { // the same leading arguments again, the trailing ones left out: a default, an `arguments.length` test or an undefined test applies, on the state the first call left
        const at = env.trace.length, entry = { args: form.args.length, ...(form.undefinedAt !== undefined ? { undefinedAt: form.undefinedAt } : {}) };
        if (env.siteState) env.siteState.completed = null;
        try { Object.assign(entry, await driveCall(env, () => Reflect.apply(fn, self, form.args), ms)); } catch (e) { if (driveStop(e)) throw e; entry.threw = render(e); }
        withSite(entry, env.siteState?.completed ?? env.siteState?.current?.site ?? null); Object.defineProperty(entry, 'read', { value: form.read });
        entry.trace = env.trace.slice(at); (rec.omitted ??= []).push(entry);
      }
    }
  } catch (e) { const stop = driveStop(e); if (stop) rec.undriven = stop; else rec.threw = render(e); }
  if (S0) S0.driveCall = outerCall;
  if (!rec.undriven && env.timers.queue.length) { try { await runTimers(env, ms); } catch (e) { const stop = driveStop(e); if (stop) rec.undriven = stop; else throw e; } } // a timer the driven function armed fires, in due order: its callback's requests are the drive's
  await new Promise((r) => setImmediate(r)); // the drive's own continuations settle inside it
  withSite(rec, env.siteState?.completed ?? env.siteState?.current?.site ?? null); // the statement of the driven function the drive completed at: a witness's line
  if (!rec.undriven) {
    rec.trace = env.trace.slice(mark, omitStart ?? undefined); // the omitted forms' requests are each form's own (rec.omitted)
    const armed = env.pending.slice(pend).map(({ id, ...rest }) => rest); if (armed.length) rec.pending = render(armed);
    if (slots) rec.slots = render(env.hookSlots);
  }
  env.trace.length = mark; env.pending.length = pend; env.timers.queue = queued; env.timers.now = clock; env.stateDirty = dirty;
  if (slots) { env.hookSlots.length = 0; env.hookSlots.push(...slots); } // the same array: the setters hold it
  if (indexed.size) {
    const used = [...indexed].filter(key => rec.trace?.some(t =>
      (t.op === 'get' || t.op === 'call') && (t.path?.startsWith(key + '.') || t.path?.startsWith(key + '['))));
    if (used.length) Object.defineProperty(rec, 'indexedArguments', { value: used });
  }
  return rec;
}
// a step of the re-render machine (runSequences): every function the tree holds and lane B does not fire as an
// `on[A-Z]` command is driven now, in tree order, keyed by its place (`#held<p>`), never by which closure object the
// render made, so a re-render that makes new closures, or a memoised one, compares alike; what each does in this state
// (after the commands so far) is part of the step's observation. The drives are put back as every drive is
const heldOf = (tree) => treeFunctions(tree, (k, x) => !/^on[A-Z]/.test(k) && typeof x === 'function' && !x.__isFake);
async function withHeldDrives(env, tree, ms, obs) {
  const held = heldOf(tree); if (!held.length) return obs;
  const records = activeRecords; activeRecords = null; const out = [];
  try { for (const [p, h] of held.entries()) out.push(p < MAX_DRIVES ? { label: h.label, ...(await driveOne(env, h.fn, `held${p}`, ms)) } : { label: h.label, $fn: `#held${p}`, undriven: `drive budget spent (${MAX_DRIVES} drives in one observation)` }); }
  finally { activeRecords = records; }
  return { ...obs, drives: out };
}
// the window's drives, in order of first sight, then what the drives handed out (breadth first)
export async function driveWindow(env, ms) {
  const queue = closeEscapes(env).map((k) => ({ k, depth: 0 })), out = []; let spent = 0;
  if (!queue.length) return out;
  const records = activeRecords; activeRecords = null; // the library recorder validates the table on the unit's own run; a drive calls the unit's functions on drawn arguments the table's rows are not checked against, and recording every built-in call of every drive costs a stack capture each
  try { await driveQueue(env, ms, queue, out, spent); } finally { activeRecords = records; }
  return out;
}
async function driveQueue(env, ms, queue, out, spent) {
  const done = []; // (lane hs-state) the functions this window drove, with the outer names each reads (capturesOf)
  while (queue.length) {
    const { k, depth } = queue.shift(); const entry = escapeEntry(env, k);
    if (!entry || entry.driven) continue; // driven in an earlier window of this side (a program's earlier command): once per function object
    entry.driven = true;
    if (spent >= MAX_DRIVES || depth >= DRIVE_DEPTH) { out.push({ $fn: `#${k}`, undriven: spent >= MAX_DRIVES ? `drive budget spent (${MAX_DRIVES} drives in one observation)` : `drive depth (a function handed out by ${DRIVE_DEPTH} nested drives)` }); continue; }
    // (the lead's rule of 24 Nov) only when no input of this run completed its changed line: the changed statements' probes
    // in its lines, read in this input's hits; completed: run by the program, no drive; no record: no drive
    if (entry.handedOut && !broken('handed-out-ran')) { const m = env.handedMeta?.get(entry.fn), p = m ? probes?.get(m.file) : null, hits = env.siteState?.hits; const keys = p?.reach ? p.reach.filter((r) => r.line >= m.a && r.line <= m.b && r.changedOwn?.length).map((r) => p.keys.r[r.id]) : []; if (!keys.length || !hits) { handedDriven.noRecord++; continue; } if (keys.some((k2) => hits.has(k2))) { handedDriven.ranByProgram++; continue; } }
    if (entry.handedOut && !(env.handedOwn && env.handedOwn(entry.fn))) { handedDriven.notMade++; continue; } // (m-hard-ask, design/handed-out.md) not typed in this run: no drive, so no argument outside its declared type; counted, never an undecided drive
    spent++; openEscapes(env);
    // (the lead's ruling of 24 Nov, design/handed-out.md "Agreement on a drive") the statements the drive of a handed-out
    // function runs count as run only when the function is closed (the loader's mark); else they go to a set apart
    // (siteState.handedHits): such a drive can show a difference, never that a changed line ran the same.
    // LEAN_BREAK=handed-out-aside: counted as the run's own, as before
    const apart = !!entry.handedOut && !broken('handed-out-aside') && !!env.siteState && env.handedMeta?.get(entry.fn)?.closed !== true;
    if (apart) { env.siteState.handedAside = true; handedDriven.apart++; }
    let rec; try { rec = await driveOne(env, entry.fn, k, ms, !!entry.handedOut); } finally { if (apart) env.siteState.handedAside = false; }
    if (env.heapAfterDrive) rec.heap = env.heapAfterDrive(); // (m-hard-ask) the unit's handed-in objects after this drive
    if (entry.handedOut) { rec.via = 'handed-out'; handedDriven.drives++; handedDriven.fns.add(String(k)); } // (m-hard-ask, design/handed-out.md) lean drove a function the unit handed out and the run never called
    for (const j of closeEscapes(env)) queue.push({ k: j, depth: depth + 1 });
    out.push(rec);
    // (lane hs-state, design/hs-state-later-steps.md) a handler driven before another one wrote what it reads runs again
    // right after that write: the platform fires an event handler many times, and the state one handed-out function
    // leaves in a binding they share (`listeners.push(fn)` in a listen, `splice` in its unsubscribe) shows only on the
    // reader's next event. Writer and reader are told by their own text (capturesOf); each re-drive draws its own
    // arguments (`#<k>.after<w>`), within the window's drive budget. A reader reads the name and writes it nowhere.
    // LEAN_BREAK=hs-state-redrive: once per function.
    if (broken('hs-state-redrive')) continue;
    const w = capturesOf(entry.fn);
    if (w?.writes.size) for (const d of done) {
      if (spent >= MAX_DRIVES) break;
      if (![...w.writes].some((n) => d.reads.has(n))) continue;
      spent++; openEscapes(env);
      const again = await driveOne(env, d.fn, `${d.k}.after${k}`, ms);
      for (const j of closeEscapes(env)) queue.push({ k: j, depth: depth + 1 });
      out.push({ ...again, after: `#${k}` });
    }
    if (w?.reads.size) { const only = new Set([...w.reads].filter((n) => !w.writes.has(n))); if (only.size) done.push({ k, fn: entry.fn, reads: only }); } // a reader of a name it does not write (a message handler over the listeners): one that writes it too (a listen) hands out more on every run
  }
}
// (lane hs-state) the outer names a function reads and writes in its own body (a function nested in it is driven on its
// own), read from its own text (the sandbox's emitted text, as Function.prototype.toString gives it): a name it uses and
// declares nowhere inside (a parameter, a binding, a nested function's name) is outer; it writes one by an assignment to it or through it (`b = …`, `b[k] = …`, `b.x = …`, `delete
// b[k]`, `b++`) or by a writing member of a collection (`b.push(…)`, `splice`, `set`, `delete`, …). A native function, or a
// text that does not parse, has none
const WRITING_MEMBERS = new Set(['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'fill', 'copyWithin', 'set', 'add', 'delete', 'clear']);
const captureCache = new WeakMap();
function capturesOf(fn) {
  if (typeof fn !== 'function') return null;
  if (captureCache.has(fn)) return captureCache.get(fn);
  let out = null;
  try {
    const text = Function.prototype.toString.call(fn);
    if (!/\[native code\]\s*\}$/.test(text)) {
      let sf = ts.createSourceFile('fn.js', `(${text})`, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
      if (sf.parseDiagnostics?.length) sf = ts.createSourceFile('fn.js', `({ ${text} })`, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS); // a method's text (`listen(fn) { … }`)
      if (!sf.parseDiagnostics?.length) out = outerUse(sf);
    }
  } catch { out = null; }
  captureCache.set(fn, out);
  return out;
}
function outerUse(sf) {
  const declared = new Set(), used = [], writes = new Set(), alias = new Map(); // alias: a temporary the emit holds a name in (`(_a = listeners, … _a.push(fn))`, `_a = __lean_site.mt(…, listeners)`)
  const held = (e) => { while (ts.isParenthesizedExpression(e)) e = e.expression; if (ts.isIdentifier(e)) return e.text; if (ts.isCallExpression(e) && ts.isPropertyAccessExpression(e.expression) && ts.isIdentifier(e.expression.expression) && e.expression.expression.text.startsWith('__lean') && e.arguments.length) return held(e.arguments[e.arguments.length - 1]); return null; };
  const named = (x) => { for (let i = 0; x && alias.has(x) && i < 8; i++) x = alias.get(x); return x; };
  const bind = (n) => { if (!n) return; if (ts.isIdentifier(n)) declared.add(n.text); else if (ts.isObjectBindingPattern(n) || ts.isArrayBindingPattern(n)) for (const e of n.elements) if (!ts.isOmittedExpression(e)) bind(e.name); };
  const base = (e) => { while (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e) || ts.isParenthesizedExpression(e) || ts.isNonNullExpression?.(e)) e = e.expression; return ts.isIdentifier(e) ? named(e.text) : null; };
  let root = null; // the function itself: a function nested in it is driven on its own (its reads and writes are its own drive's)
  const visit = (n) => {
    if (ts.isFunctionLike(n) && n.body) { if (!root) root = n; else if (n !== root) { if (n.name && ts.isIdentifier(n.name)) declared.add(n.name.text); return; } }
    if ((ts.isVariableDeclaration(n) || ts.isParameter(n) || ts.isBindingElement(n)) && n.name) bind(n.name);
    else if ((ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isClassDeclaration(n) || ts.isClassExpression(n)) && n.name) declared.add(n.name.text);
    else if (ts.isCatchClause(n) && n.variableDeclaration) bind(n.variableDeclaration.name);
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(n.left) && declared.has(n.left.text)) { const h = held(n.right); if (h && h !== n.left.text) alias.set(n.left.text, h); }
    if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment) { const b = ts.isIdentifier(n.left) ? n.left.text : base(n.left); if (b) writes.add(b); } // a name assigned is that name, a temporary too; through a member, the name it holds
    else if (ts.isDeleteExpression(n)) { const b = base(n.expression); if (b) writes.add(b); }
    else if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && (n.operator === ts.SyntaxKind.PlusPlusToken || n.operator === ts.SyntaxKind.MinusMinusToken)) { const b = base(n.operand); if (b) writes.add(b); }
    else if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && WRITING_MEMBERS.has(n.expression.name.text)) { const b = base(n.expression.expression); if (b) writes.add(b); }
    // (lane m-hard-survivors-redrive-fix, design/read-parity.md) the call mark reads a callee into a temporary before it
    // calls it (`typeof (_b = _a.push) === "function" ? __lean_site.f(pos, _a, _b, fn) : __lean_site.nf("listeners.push", fn)`):
    // the read of a writing member held for a call is that call's write. Before read-parity the mark's fallback repeated
    // the call as written (`_a.push(fn)`), and only that text made a listen a writer. LEAN_BREAK=redrive-marked-writes: as before
    if (!broken('redrive-marked-writes') && ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(n.left) && ts.isPropertyAccessExpression(n.right) && WRITING_MEMBERS.has(n.right.name.text)) { const b = base(n.right.expression); if (b) writes.add(b); }
    if (ts.isIdentifier(n)) { const p = n.parent; const member = p && ((ts.isPropertyAccessExpression(p) && p.name === n) || (ts.isPropertyAssignment(p) && p.name === n) || (ts.isMethodDeclaration(p) && p.name === n) || ts.isPropertySignature?.(p)); if (!member) used.push(n.text); } // a member's name is no binding
    ts.forEachChild(n, visit);
  };
  visit(sf);
  const outer = (x) => !declared.has(x) && !x.startsWith('__lean'); // lean's own marks are no state of the program
  return { reads: new Set(used.filter(outer)), writes: new Set([...writes].filter(outer)) };
}

// an error raised after the unit returned (a fire-and-forget promise, a timer): recorded as an observation, never a crash
const lateErrors = [];
// (lane m-merge-lean, design/late-errors-kept.md) how many late errors a run keeps: the first LATE_ERRORS_KEPT in their order,
// each in full as before, and one line counting the rest ("and N more late errors of this run, not kept"); the same for the
// errors after a unit's run and for those between a pull request's units. A unit that fires many promises it never awaits
// (30,000 failing fetches) kept every one, wrote each to stderr (17 MB), and its caller's buffer never held the verdict.
// The first few name the kind of failure; the count says how many there were. LEAN_BREAK=late-errors-kept: every one, as before
export const LATE_ERRORS_KEPT = 8;
const lateKeep = { during: 0, after: 0, tasks: 0 }; // the late errors counted past the bound, per bucket
const keepLate = (list, bucket) => { if (broken('late-errors-kept') || list.length < LATE_ERRORS_KEPT) return true; lateKeep[bucket]++; return false; };
const notKept = (bucket) => { const n = lateKeep[bucket]; lateKeep[bucket] = 0; return n ? [`and ${n} more late error${n === 1 ? '' : 's'} of this run, not kept`] : []; };
// A side's import graph is compiled once, outside any input's bound (the lead, 2026-11-04; tests/lead-cold-load.mjs). The
// first load of a file pays compileWithSites for every module it imports (siteCompiles memoises them): 4 to 6 s on a
// large graph, which input 0's bound (ms) charged to the module's own evaluation and reported as a timeout no later
// input met (the quick set's three.js#35267 rows, timeout-class on every merge gate). The warm load runs in a throwaway
// environment with no bound; its observations are discarded, and what it leaves (late errors, continuations) is
// drained before the timed load. The record names what it paid (bound.coldLoad: ms, files compiled).
// LEAN_BREAK=cold-load skips it: input 0 pays the compile inside its bound again.
const coldLoads = new Map();
const coldDefinitions = new WeakMap();
const coldLoadSets = new Map(); // (lane m-merge-lean) the side's first load: every module it loaded, with the own import it came through
const coldKey = (side) => `${side.file}\u0000${probes ? 'probes' : ''}`;
export const coldLoadOf = (side) => coldLoads.get(coldKey(side)) ?? null;
async function warmCompile(side, root, who = null) {
  if (broken('cold-load')) return null;
  const key = coldKey(side);
  if (coldLoads.has(key)) return coldLoads.get(key);
  const t0 = Date.now(), before = siteCompiles.size;
  const env = new Environment(0); env.wholeLoad = true; // (design/load-trace-guard.md) the module unit's load: past the run's count, so the whole graph compiles here
  const box = sandbox(env, root);
  if (!broken('load-difference')) env.loadSet = { own: path.resolve(side.file), map: new Map(), via: null, definitions: broken('bound-definition') ? null : new Map() }; // (lane m-merge-lean) what this first load loads (sandbox req)
  try { box.load(side.file); } catch { if (env.loadSet) env.loadSet.definitions = null; /* the timed load reports the failure */ }
  if (env.loadSet) { if (env.loadSet.definitions && !env.loadThrew) coldDefinitions.set(env.loadSet.map, env.loadSet.definitions); coldLoadSets.set(key, env.loadSet.map); env.loadSet = null; }
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  if (who && !broken('realm-phase-guards')) realmGuard(who, 'warm compile', 'warm compile', true); // (the phase guards) the compile's load leaves the realm as it found it
  lateErrors.length = 0; lateKeep.during = 0;
  const paid = { ms: Date.now() - t0, files: siteCompiles.size - before };
  coldLoads.set(key, paid);
  return paid;
}
// (lane r3-late, design/late-after-run.md) a process that hosts unit runs (the lane B worker, the new-unit child) and has
// ended one: an error that escapes after it (a dangling promise of the unit's, or of lean's own code around it) is that
// unit's, kept and handed back with its result (takeAfterRunErrors), never the side's crash. A process that ran no unit
// (an importer, the command's own load) exits as before. LEAN_BREAK=late-after-run: exit 1, as before
let unitsRan = 0;
const afterRunErrors = [];
export const takeAfterRunErrors = () => [...afterRunErrors.splice(0), ...notKept('after')];
let runsInFlight = 0; // unit runs in this process (runPairInProcess): an error that escapes one of them is the unit's
// (lane r3-ledger-late, design/late-after-run.md "Between units") a process that hosts a pull request's unit tasks (pr.mjs's
// ledger worker): an error that escapes outside every unit run is kept for the row the worker saves next, never the
// worker's death (its death turned every row not yet saved into failed:crash). LEAN_BREAK=ledger-late: exit 1, as before
export const hostTasks = { on: false, errors: [] };
export const takeTaskErrors = () => [...hostTasks.errors.splice(0), ...notKept('tasks')];
const lateHook = (kind) => (e) => { if (runsInFlight > 0) { if (keepLate(lateErrors, 'during')) lateErrors.push(String(e && e.message || e)); return; } if (hostTasks.on && !broken('ledger-late')) { const m = `${kind} while the worker held the pull request's units: ${e && e.stack ? String(e.stack).split('\n').slice(0, 3).join(' | ') : String(e)}`.slice(0, 400); if (keepLate(hostTasks.errors, 'tasks')) { hostTasks.errors.push(m); process.stderr.write(`lean: ${m} (kept for the next row)\n`); } return; } if (unitsRan > 0 && !broken('late-after-run')) { const m = `${kind} after the unit's run: ${e && e.stack ? String(e.stack).split('\n').slice(0, 3).join(' | ') : String(e)}`.slice(0, 400); if (keepLate(afterRunErrors, 'after')) { afterRunErrors.push(m); process.stderr.write(`lean: ${m} (kept as the unit's late error)\n`); } return; } process.stderr.write(`lean: ${kind} outside a unit run: ${e && e.stack ? e.stack : String(e)}\n`); process.exit(1); }; // outside a run the error is the importing script's own: printed, exit 1, never swallowed
if (!globalThis.__leanLateHooks) { globalThis.__leanLateHooks = true; process.on('unhandledRejection', lateHook('unhandled rejection')); process.on('uncaughtException', lateHook('uncaught exception')); }
export async function observe(side, spec, args, ms) {
  const ws0 = worldDeadline.stop; // (design/clock-cuts.md) the await bound's note before this observation: a later one is its own
  side.env.clockCutDetail = side.env.refusalDetail = null;
  try { const o = await observeWindow(side, spec, args, ms); if (o && o.harness === 'timeout' && !broken('clock-cuts')) Object.defineProperty(o, 'cutBy', { value: cutKind(side.env, o, ws0), enumerable: false }); if (o?.quietStop && !broken('clock-cuts')) Object.defineProperty(o.quietStop, 'cutBy', { value: cutKind(side.env, o.quietStop, ws0), enumerable: false }); return o; }
  finally { if (side.env?.escapes?.window) closeEscapes(side.env); } // a run that stopped before its drives closes its window
}
// the module's own state (SEMANTICS.md observation item 2): a binding of the unit's file keeps what a call wrote into it
// after the call, as an argument does, so the call's write to it is observed. One binding is read as render reads a value,
// except that a function is a leaf by its identity (rendering it would number it as an escape the unit handed out) and an
// accessor is never run; the walk stops at render's depth and at MODULE_OBJECTS objects in all (then the binding is one
// token, alike on both sides). The observation is the change: per binding, the members whose rendering the call changed
// (a member added, changed or deleted), or the whole binding when it is no record; an initializer the call never
// touches is no observation of the call, as the proof lane's world starts in any state, the same on both sides
const MODULE_OBJECTS = 4000;
function moduleState(side) {
  const cells = side.state ? side.state() : null; if (!cells) return null;
  const fns = (side.stateFns ??= new Map()); let budget = MODULE_OBJECTS; // one numbering for both snapshots: a function replaced by another is a change
  const leaf = (v) => { if (typeof v !== 'function') return null; if (!fns.has(v)) fns.set(v, fns.size); return { $function: fns.get(v) }; };
  const read = (v, depth, seen) => {
    const f = leaf(v); if (f) return f;
    if (!isNode(v)) return render(v);
    if (depth > 6) return { $deep: true };
    if (seen.has(v)) return { $cycle: true };
    if (--budget < 0) throw new BudgetError('module state');
    seen.add(v);
    try {
      if (Array.isArray(v)) return v.map((x) => read(x, depth + 1, seen));
      if (v instanceof Map) return { $map: [...v.entries()].map(([k, x]) => [read(k, depth + 1, seen), read(x, depth + 1, seen)]) };
      if (v instanceof Set) return { $set: [...v].map((x) => read(x, depth + 1, seen)) };
      return members(v, (x) => read(x, depth + 1, seen));
    } finally { seen.delete(v); }
  };
  const members = (v, each) => { const out = {}; for (const k of Object.keys(v).sort()) { const d = Object.getOwnPropertyDescriptor(v, k); out[k] = d && !('value' in d) ? { $accessor: true } : each(d ? d.value : undefined); } return out; };
  const out = {};
  for (const name of Object.keys(cells)) {
    budget = MODULE_OBJECTS; const v = cells[name];
    try {
      const plain = isNode(v) && !Array.isArray(v) && !(v instanceof Map) && !(v instanceof Set);
      out[name] = plain ? { members: Object.fromEntries(Object.entries(members(v, (x) => read(x, 1, new Set([v])))).map(([k, x]) => [k, JSON.stringify(x)])) } : { whole: JSON.stringify(read(v, 0, new Set())) };
    } catch (e) { if (!(e instanceof BudgetError)) throw e; out[name] = { whole: '{"$budget":true}' }; }
  }
  return out;
}
function moduleChange(before, after) {
  if (!before || !after) return null;
  const change = {};
  for (const name of Object.keys(after)) {
    const a = before[name], b = after[name]; if (!a) continue;
    if (a.members && b.members) {
      const d = {};
      for (const k of new Set([...Object.keys(a.members), ...Object.keys(b.members)])) if (a.members[k] !== b.members[k]) d[k] = Object.hasOwn(b.members, k) ? JSON.parse(b.members[k]) : { $deleted: true };
      if (Object.keys(d).length) change[name] = d;
    } else if (JSON.stringify(a) !== JSON.stringify(b)) change[name] = b.whole !== undefined ? { $now: JSON.parse(b.whole) } : { $now: Object.fromEntries(Object.entries(b.members).map(([k, x]) => [k, JSON.parse(x)])) };
  }
  return Object.keys(change).length ? change : null;
}
async function observeWindow(side, spec, args, ms) {
  const { env, unit } = side;
  let stateBefore;
  try { stateBefore = moduleState(side); } catch (e) { return { harness: `module state: ${String(e && e.message).slice(0, 120)}` }; }
  // the heap layer, stage 1: the object graph reachable from the arguments is named before the call (graph.mjs)
  let graph;
  try { graph = new Graph().before(args); } catch (e) { if (e instanceof BudgetError) return { harness: `budget: ${e.message}` }; throw e; }
  let outcomeSite = null;
  if (env.siteState) { env.siteState.completed = null; env.siteState.fault = null; }
  openEscapes(env); // every function first rendered from here to the drives is driven at the end (driveWindow)
  let outcome, outcomeValue, hasOutcome = false, returnedPromise = null, thrownValue, quietStop = null;
  lateErrors.length = 0; lateKeep.during = 0;
  env.worldRefused = false; // (lane hs-load-rest2) set when the world refused an answer past the deadline of the work lane B waited on (fake.mjs worldDeadline)
  try {
    const memoBefore = (env.memoSlots ?? []).slice(); // (lane m-tail-proof, design/memo-slots.md) the purity check's second render recomputes each memo as the first did: it starts from the memo slots the first started from
    const slotsBefore = (env.hookSlots ?? []).slice(), framesBefore = cloneFrames(env.childFrames), traceBefore = env.trace.length, callsBefore = new Map(env.calls), demandBefore = env.demand; // the environment's answers are seeded by path and call index: with the same counters the second render asks the same questions and gets the same answers; the clock is held too (clockMark below); the random stream is not restored (a draw in a render is the impurity the check is for)
    const call = () => { const r = guardedCall(env, () => unit.call(args), ms); returnedPromise = promiseName(r); return r; }; // a promise the world made and the unit returned as it is: its name joins the outcome
    // each render's own pending continuations settle before its requests are read: work a render started (a promise
    // chain in a hook) is that render's, never the next render's, so the two traces compare like with like
    const settleRender = async () => { await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r)); };
    const outerHanded = env.handedMark(); // the world's writes to the objects the first render hands it, journaled (fake.mjs writeHanded)
    const clock1 = env.react && !broken('hs-render-clock') ? env.clockMark() : null; // (lane hs-render-pure) the clock steps the first render reads, held for the second
    let v, handed1;
    try { v = await commitRender(env, call, ms); if (isJsxValue(v) && env.react) await settleRender(); } finally { handed1 = env.handedTake(outerHanded); outerHanded?.push(...handed1); env.clockDrawn = null; }
    outcomeSite = env.siteState?.completed ?? null;
    if (isJsxValue(v) && env.react) { // a rendered unit renders twice from the same slots (Strict Mode's rule, run by lean alone): a differing tree or request trace is an impure render, REFUSE with both renders
      const traceAfter = env.trace.length, pendingAfter = env.pending.length, effectsAfter = (env.reactEffects ?? []).length, slotsAfter = (env.hookSlots ?? []).slice(), memoAfter = env.memoSlots; env.memoSlots = memoBefore.slice();
      const callsAfter = new Map(env.calls), demandAfter = env.demand;
      const framesAfter = env.childFrames; env.hookSlots = slotsBefore.slice(); env.childFrames = cloneFrames(framesBefore); env.calls = new Map(callsBefore); env.demand = demandBefore; // a deep child's frames start the second render as they started the first
      const first = { tree: render(v), trace: env.trace.slice(traceBefore, traceAfter) };
      const paused = pauseEscapes(env); // the second render's functions are new objects the observation never shows: numbered, not driven
      let second;
      env.handedUndo(handed1); // the props as the first render was handed them: the world's write is the world's, and the second render's world (its calls counted from the same index) writes it again
      const outer2 = env.handedMark();
      const clockAfter = clock1 ? env.clockHold(clock1) : null; // the second render renders at the first one's instant: what still differs is the component's own
      try { const v2 = await commitRender(env, call, ms); await settleRender(); second = { tree: render(v2), trace: env.trace.slice(traceAfter) }; } finally { resumeEscapes(env, paused); env.handedUndo(env.handedTake(outer2)); env.handedRedo(handed1); if (clockAfter) env.clockRelease(clockAfter); } // what the world wrote in the one render the observation keeps, the first
      env.trace.length = traceAfter; env.pending.length = pendingAfter; if (env.reactEffects) env.reactEffects.length = effectsAfter; env.hookSlots = slotsAfter; env.memoSlots = memoAfter; env.childFrames = framesAfter; env.calls = callsAfter; env.demand = demandAfter; // the second render leaves nothing behind
      if (JSON.stringify(canonHandles(first)) !== JSON.stringify(canonHandles(second))) return { impure: { first, second } }; // each render makes its own closures: a function is compared by its place (handles renamed by first sight in each render), what it does is driven
    }
    for (const effect of env.reactEffects ?? []) { // the mount's effects, once, in registration order (the pending records of their cleanups are part of the one-render observation)
      const es = (env.effectSlots ?? []).find((x) => x && x.fn === effect);
      try { const cleanup = await awaitUnit(env, Promise.resolve(callUnit(env, effect)), ms); if (typeof cleanup === 'function') env.pending.push({ op: 'react:cleanup', handler: render(cleanup) }); if (es) { es.ran = true; es.lastDeps = es.deps; es.cleanup = typeof cleanup === 'function' ? cleanup : null; } }
      catch (e) { if (e instanceof BudgetError || isTimeout(e)) throw e; env.record('effect-throw', 'react', [render(e)]); if (es) { es.ran = true; es.lastDeps = es.deps; } }
    }
    if (env.reactEffects?.length) { await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r)); } // the mount's effects settle as settleEffects settles a later round: a continuation they started (an answered call's then) runs before the state is read
    if ((isJsxValue(v) || env.reactEffects?.length) && env.react && env.stateDirty) v = await commitEffects(env, call, ms, await commitRender(env, call, ms)); // an effect set the state: React re-renders and settles again
    outcomeValue = await withTimeout(observeJsx(v, env), ms); hasOutcome = true;
    if (env.timers.queue.length) await runTimers(env, ms, 50, env.timerPerm ? { perm: env.timerPerm } : {}); // every timer the call armed, once, in due order; what they ask of the environment lands in the trace; on a timer-order input (gen.mjs, repr.mjs) the ties at one instant in another legal order
    if (side.nextInputs && env.react && !isJsxValue(outcomeValue) && (env.hookSlots?.length || env.effectSlots?.length) && !broken('w9du-hook-rerender')) await rerenderHook(env, unit, side.nextInputs(), ms); // (lane w9du) a hook renders again on its caller's next arguments
    if (isJsxValue(outcomeValue)) side.sawJsx = true; // the unit rendered: the certificate names the front-end layer of this observation
    const steppedOut = !isJsxValue(outcomeValue) && isIterator(outcomeValue) && !broken('driven-iterator-same'); // (lane m-hard-ask-driven-iterator) an iterator the unit returns is stepped here, as a drive's is: its steps are its reading
    outcome = { returned: isJsxValue(outcomeValue) ? renderTree(outcomeValue) : steppedOut ? renderStepped(outcomeValue) : render(outcomeValue) };
    if (steppedOut) { const steps = []; let finished = false; for (let i = 0; i < DRIVE_STEPS * 2; i++) { let r; try { r = guardedCall(env, () => outcomeValue.next(), ms); if (r && typeof r.then === 'function') r = await awaitUnit(env, r, ms); } catch (e) { if (e instanceof BudgetError || isTimeout(e)) throw e; steps.push({ threw: render(e) }); finished = true; break; } steps.push(render(r)); if (!r || r.done) { finished = !!r && r.done === true; break; } } outcome.steps = steps; markStepped(outcomeValue); if (!finished) noteIteratorBound("the unit's result", DRIVE_STEPS * 2); }
    if (returnedPromise) outcome.promise = returnedPromise;
  } catch (e) {
    if (e && isTimeout(e)) { callTimedOut(); return describeTimeout({ harness: 'timeout', at: `timed out at ${stoppedAt(env)}` }, env, e); }
    if (e instanceof Unsettled && !side.pendingOutcome) return describeTimeout({ harness: 'timeout', at: e.message }, env, e); // a promise nothing will settle is an input that never ends: skipped as a timed-out one is (both sides alike, or one side named), only at once and with where it waits
    // (lane h30-ask, design/quiet-pending.md) on the pair path a quiet stop (Unsettled: nothing armed, nothing moved for
    // IDLE_TURNS turns and the wall allowance) is an outcome, `pending`, observed with what the run did up to it (the
    // trace, the heap, the module): a side whose promise settles and a side whose promise never does differ there, and two
    // sides that never settle are compared by what each did. A wall timeout stays a skipped input. LEAN_BREAK=quiet-pending
    if (e instanceof Unsettled) { quietStop = describeTimeout({ harness: 'timeout', at: e.message }, env, e); outcomeSite = env.siteState?.completed ?? env.siteState?.current?.site ?? null; outcome = { pending: 'never settled' }; if (returnedPromise) outcome.promise = returnedPromise; } else {
    if (e instanceof BudgetError) return { harness: `budget: ${e.message}` };
    if (e instanceof Suspended || (e && typeof e.then === 'function')) return { harness: `suspense: ${e instanceof Suspended ? e.message.slice(10) : 'a thenable thrown during render'}` }; // ASK:suspense, never a crash and never a thrown-value outcome
    if (e instanceof RenderLoop) return { harness: e.message }; // ASK:render-loop: React would throw or never settle
    if (e instanceof CallTimeout) { callTimedOut(); return describeTimeout({ harness: 'timeout', at: `timed out at ${stoppedAt(env)}` }, env, e); }
    if (e && (e instanceof RangeError || e.name === 'RangeError') && /call stack/i.test(String(e.message))) return { harness: 'stack overflow' }; // whichever realm threw it: the host's (a fake, a patched intrinsic) or the sandbox's (the unit's own recursion)
    { const lean = leanRaised(e); if (lean) return { harness: lean }; } // (lane m-speed, design/lean-throw.md) lean's own crash is never the unit's outcome
    outcomeSite = env.siteState?.completed ?? env.siteState?.current?.site ?? null;
    outcome = { threw: render(e) }; thrownValue = e;
    if (returnedPromise) outcome.promise = returnedPromise;
    }
  }
  if (env.worldRefused) { callTimedOut(); return describeTimeout({ harness: 'timeout', at: `timed out at ${stoppedAt(env)} (the world answered nothing past the call's bound)` }, env); } // a run the world refused past its bound is a timed-out input, whatever the unit made of the refusal
  // drain microtasks so pending work settles
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r)); // let a fire-and-forget continuation fail now rather than during the next side
  for (const m of [...lateErrors.splice(0), ...notKept('during')]) env.record('late-error', 'process', [m.slice(0, 200)]);
  // the receiver's own state after the call: every field of `this` the run touched, rendered (a typed field such as a
  // Map or a counter is a real value, so a change to it is seen here, not on the trace)
  const receiver = {};
  let own = {};
  if (side.unit && side.unit.receiver) { for (const [k, v] of env.cache) if (k.startsWith('this.') && !k.includes('(') && !k.includes('#') && !k.includes('.', 5)) receiver[k] = render(v); own = side.unit.receiver.__own ? side.unit.receiver.__own() : {}; for (const k of Object.keys(own)) receiver[`this.${k}`] = render(own[k]); }
  // the graph after the call: the arguments, the receiver's own fields and the outcome as roots, then every pre-call
  // object; a fresh object is named by its first sight, so two runs equal up to a renaming serialise the same
  let heap;
  try { heap = graph.after(args, own, outcomeValue, hasOutcome); } catch (e) { if (e instanceof BudgetError) return { harness: `budget: ${e.message}` }; throw e; }
  const result = { outcome, heap, receiver, trace: env.trace.slice(), pending: env.pending.map(({ id, ...rest }, i) => withSite(rest, env.pending[i].site)) }; // a timer id is an arm counter, not an observation
  let moduleAfter; try { moduleAfter = moduleState(side); } catch (e) { return { harness: `module state: ${String(e && e.message).slice(0, 120)}` }; }
  const written = moduleChange(stateBefore, moduleAfter); if (written) result.module = written; // what the call left in the module's own bindings
  if (env.handedAt) env.handedRoot = hasOutcome ? outcomeValue : undefined; // (lane w9am) what the unit returned: a drive's typed draws find the function in it (new-unit.mjs handedDraws)
  if (env.callEndAt === undefined) env.callEndAt = env.cache.size; // (design/call-answers-first.md) the answers past this mark are the drives'
  env.heapAfterDrive = broken('drive-heap') || (env.signatureMapped && !broken('drive-heap-mapped')) ? null : () => { try { return graph.after(args, own, outcomeValue, hasOutcome); } catch (e) { if (e instanceof BudgetError) return { budget: e.message }; throw e; } }; // (m-hard-ask, design/drive-boundaries.md) the handed-in objects, observed again after each drive
  let drives; try { drives = await driveWindow(env, ms); } finally { env.heapAfterDrive = null; } if (drives.length) result.drives = drives; // every function the observation shows, driven (design/callbacks.md)
  Object.defineProperty(result, 'raw', { value: hasOutcome ? { returned: outcomeValue } : outcome && Object.hasOwn(outcome, 'pending') ? { pending: true } : { threw: thrownValue } }); // the values themselves, not their renderings: a unit no parent holds is checked against its declared types (new-unit.mjs)
  if (quietStop) Object.defineProperty(result, 'quietStop', { value: quietStop }); // (design/quiet-pending.md) the harness stop the pending outcome stands for: the pair reads it again when the two sides agree
  return Object.defineProperty(result, 'site', { value: outcomeSite });
}

// a module body paused at a top-level await (loadInner) waits on what it armed while loading (a poll's sleep): those
// timers are its continuation, and never fire inside a unit's observation, where the body would resume and its requests
// would be the unit's (lane w9ab). A module that loaded to its end keeps its armed timers, as before
function dropLoadTimers(env) { if (env.pausedBodies?.size && !broken('await-units')) env.timers.queue.length = 0; }
// ----- the virtual clock: armed timers fire in due order -----
// runTimers fires every armed timer once, in due order (ties by arm order), moving the clock to each due instant; an
// interval re-arms after its run and stays pending, unless its own callback cleared it; a timer that arms another runs it too, up to the limit (then a
// budget: ASK), except a loop's next turn (a timer its own callback armed again: a poll), which past the limit stays pending (lane hs-other). The observation holds the fired order (a 'fire' record per timer) and what each callback asked of
// the environment.
const PERMS = { 1: [[0]], 2: [[0, 1], [1, 0]], 3: [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]] }; // the firing orders of up to three timers due at one instant
// a timer may fire before an earlier-armed one due at the same instant only when the event loop leaves their order open:
// different kinds, never two timeouts or intervals (equal delays fire in arm order in Node; the queue does not keep the
// delay, so two of them are never swapped). Every caller that picks an order (the timer-order family, the JSX schedule
// explorer's ticks) runs only orders Node can produce
const mayPrecede = (a, b) => a.kind !== b.kind && !(['timeout', 'interval'].includes(a.kind) && ['timeout', 'interval'].includes(b.kind));
async function runTimers(env, ms, limit = 50, { until = Infinity, perm = 0, legal = true } = {}) { // until: fire what is due up to this instant (the schedule explorer advances the clock step by step); perm: which order the timers due at one instant fire in (the event loop fixes none for equal instants)
  const t = env.timers; let fired = 0, own = 0; // own: the fired timers that are no loop's turn, under the limit as every timer was before
  for (;;) {
    const due = t.queue.filter((e) => e.fired === 0 && e.due <= until).sort((a, b) => a.due - b.due || a.order - b.order);
    if (!due.length) break;
    const ties = due.filter((x) => x.due === due[0].due); let pick = perm && PERMS[ties.length] ? ties[PERMS[ties.length][perm % PERMS[ties.length].length][0]] : due[0];
    if (legal && pick !== due[0] && !ties.every((x) => x === pick || x.order > pick.order || mayPrecede(pick, x))) pick = due[0]; // an order the event loop forbids is never run
    const e = pick;
    const loop = e.turn && !broken('hs-other-timer-loop');
    if (loop && fired >= limit) { e.fired = 1; continue; } // (lane hs-other) a loop's next turn past the budget (a timer its own callback armed again, fake.mjs arm): it stays pending, as an interval's next turn does; the run's other timers fire on, the limit counting them alone
    if (e.due > t.now) t.now = e.due;
    const i = t.queue.indexOf(e); t.queue.splice(i, 1); const j = env.pending.findIndex((x) => x.id === e.id); if (j >= 0) env.pending.splice(j, 1);
    fired++; if (!loop) own++;
    if (broken('hs-other-timer-loop') ? fired > limit : own > limit) throw new BudgetError(`more than ${limit} timers fired`);
    env.record('fire', { timeout: 'setTimeout', interval: 'setInterval', immediate: 'setImmediate', frame: 'requestAnimationFrame', idle: 'requestIdleCallback' }[e.kind], [e.due]); // the instant, never the id: an id is an arm counter nobody outside sees
    const outer = t.firing; t.firing = e; // off the queue while its callback runs: a clear of its id in the callback (an interval that stops itself) reaches it here (fake.mjs clearTimer)
    try { const r = guardedCall(env, () => e.fn(...e.args), ms); if (r && typeof r.then === 'function') await awaitUnit(env, r, ms); } catch (x) { if (x instanceof BudgetError || isTimeout(x)) throw x; env.record('timer-throw', e.kind, [render(x)]); } finally { t.firing = outer; }
    if (e.interval && !e.cleared) { e.fired = 1; e.due = t.now + e.interval; e.order = t.nextId++; t.queue.push(e); env.pending.push(withSite({ op: 'setInterval', ms: e.interval, id: e.id }, e.site)); } // once per run: the interval stays pending for the next tick
    await new Promise((r) => setImmediate(r));
  }
  for (const e of t.queue) e.fired = 0; // the next run may fire the intervals again
  await new Promise((r) => setImmediate(r));
}
export { runTimers };
// ----- re-render sequences: the component as a machine over its hook slots -----
// After the mount, a bounded set of command sequences runs on both sides from a fresh mount each: `fire` a handler of
// the current tree on a fake event, `settle` (effects whose deps changed by Object.is, cleanup first; microtasks
// drained), re-render, compare the tree, the requests and the pending work; `unmount` closes every path (every
// cleanup). A divergence is a WITNESS with the sequence; a clean run states its depth and breadth in the bound.
const sameDeps = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => Object.is(x, b[i]));
async function settleEffects(env, ms) {
  for (const es of env.effectSlots ?? []) {
    if (!es) continue;
    if (es.ran && es.deps !== undefined && sameDeps(es.deps, es.lastDeps)) continue;
    if (es.cleanup) { env.record('call', `${es.key}.cleanup`, []); try { await awaitUnit(env, Promise.resolve(callUnit(env, es.cleanup)), ms); } catch (e) { if (e instanceof BudgetError || isTimeout(e)) throw e; env.record('effect-throw', es.key, [render(e)]); } es.cleanup = null; }
    env.record('call', es.key, []);
    try { const c = await awaitUnit(env, Promise.resolve(callUnit(env, es.fn)), ms); es.cleanup = typeof c === 'function' ? c : null; } catch (e) { if (e instanceof BudgetError || isTimeout(e)) throw e; env.record('effect-throw', es.key, [render(e)]); }
    es.ran = true; es.lastDeps = es.deps;
  }
  await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r));
}
// (lane hs-host) a value of the world a prop holds (a handle, or a handle inside a prop's object: `sx={{ color: theme.x }}`)
// is named by its path: compared or sent as it is, JSON.stringify called the handle's `toJSON`, a call into the world that
// may draw a fault, and a sequence's witness thrown that way killed the worker as it replied. LEAN_BREAK=hs-host-sequence-fakes
const plainOfAnyRealm = (x) => { const p = Object.getPrototypeOf(x); return p === null || Object.getPrototypeOf(p) === null; }; // the unit's literal is made in the sandbox's realm
const heldProp = (x, d = 0) => (broken('hs-host-sequence-fakes') || d > 8 || !x || (typeof x !== 'object' && typeof x !== 'function') ? x : x.__isFake ? render(x) : Array.isArray(x) ? x.map((y) => heldProp(y, d + 1)) : Object.hasOwn(x, '$el') || !plainOfAnyRealm(x) ? x : Object.fromEntries(Object.entries(x).map(([k, y]) => [k, heldProp(y, d + 1)])));
const eraseHandlers = (v) => (Array.isArray(v) ? v.map(eraseHandlers) : v && typeof v === 'object' && !v.__isFake && Object.hasOwn(v, '$el') ? { $el: v.$el, props: Object.fromEntries(Object.entries(v.props).map(([k, x]) => [k, typeof x === 'function' ? 'fn' : heldProp(eraseHandlers(x))])), children: v.children.map(eraseHandlers), ...(Object.hasOwn(v, 'rendered') ? { rendered: eraseHandlers(v.rendered) } : {}) } : heldProp(v));
const treeFunctions = (v, pick, at = [], out = []) => { if (Array.isArray(v)) { v.forEach((c, i) => treeFunctions(c, pick, [...at, `[${i}]`], out)); return out; } if (!v || typeof v !== 'object' || v.__isFake || !Object.hasOwn(v, '$el')) return out; for (const [k, x] of Object.entries(v.props)) if (pick(k, x)) out.push({ label: `${at.join('/')}:${k}`, fn: x, props: v.props }); v.children.forEach((c, i) => treeFunctions(c, pick, [...at, `${typeof v.$el === 'string' ? v.$el : 'C'}[${i}]`], out)); if (Object.hasOwn(v, 'rendered')) treeFunctions(v.rendered, pick, [...at, `${typeof v.$el === 'string' ? v.$el : 'C'}>`], out); return out; }; // a deep child's output: its handlers are the page's too
// the commands of the re-render machine: every `on[A-Z]` handler of the tree first, in tree order, then every other
// function the tree holds (a `select`, a render prop handed to a child), which the world may call as well: an escaped
// function is observed by what it does when called, and what a held function does after a re-render is reached only by
// calling it, letting React re-render, and calling the new one (design/callbacks.md)
const treeHandlers = (v) => [...treeFunctions(v, (k, x) => /^on[A-Z]/.test(k) && typeof x === 'function'), ...treeFunctions(v, (k, x) => !/^on[A-Z]/.test(k) && typeof x === 'function' && !x.__isFake)];
// the render row's targets (bound.render.targets, design/certificate-timing.md, 2026-10-31): per handler label, the props that make its
// element addressable on a page (key, id, data-testid, role, aria-label as the name), each a string or number else null;
// read from a raw tree (every command label of treeHandlers) or an observed one (an `on[A-Z]` prop observed as $handler)
const addressable = (x) => (typeof x === 'string' || typeof x === 'number' ? x : null);
const targetOf = ({ label, props }) => ({ label, path: label.slice(0, label.lastIndexOf(':')), key: addressable(props.key), id: addressable(props.id), testid: addressable(props['data-testid']), role: addressable(props.role), name: addressable(props['aria-label']) });
const treeTargets = (v, observed = false) => (observed ? treeFunctions(v, (k, x) => /^on[A-Z]/.test(k) && !!x && typeof x === 'object' && Object.hasOwn(x, '$handler')) : treeHandlers(v)).map(targetOf);
const addTargets = (into, targets) => { const seen = new Set(into.map((t) => JSON.stringify(t))); for (const t of targets) { const k = JSON.stringify(t); if (!seen.has(k)) { seen.add(k); into.push(t); } } }; // a label whose element changes its props between states gives one row per distinct target
async function runSequences({ files, roots, spec, unit, seed, inputIndex, ms, depth, breadth, schedules = false, handlers = null, reverted = null, fitsPath = null }) { // schedules: the clock is a command (moonshot 9): a tick fires what is due at the next instant, ties in every order, and a handler may arrive before a timer fires; reverted, fitsPath: the hunk sequences (lane hs-host2, below)
  const mount = async (name) => { // a fresh mount: the same seed gives the same fakes and the same inputs as the pair's run of this input
    const env = new Environment(seed * 7919 + inputIndex); env.shapes = spec;
    const exportsObj = sandbox(env, roots[name] ?? roots.candidate).load(files[name]); const u = pickUnit(exportsObj, spec, env); if (!u) throw new Error(`${name}: unit ${unit} not exported`); // a reverted candidate loads from the candidate's root (lane hs-host2)
    await new Promise((r) => setImmediate(r)); env.trace.length = 0; env.pending.length = 0; env.calls.clear();
    const inputs = aliasInputs(inputsFor(spec, seed, inputIndex, env), spec, seed, inputIndex); env.argPool = inputs.filter((x) => x && (typeof x === 'object' || typeof x === 'function') && x.__isFake); enterWorld(env, spec, inputIndex, inputs); // the pair's run of this input meets the same world
    return { env, u, inputs };
  };
  const callOf = (s) => () => guardedCall(s.env, () => s.u.call(s.inputs), ms);
  const renderOnce = async (s) => commitRender(s.env, callOf(s), ms);
  const commit = async (s) => commitEffects(s.env, callOf(s), ms, await renderOnce(s)); // render, effects, and again while an effect changes the state
  // run one command path on one side; returns the observation after every command
  const runPath = async (name, labels) => {
    const s = await mount(name);
    openEscapes(s.env); // the path is one observation window: every function its observations show is driven after the unmount (design/callbacks.md)
    try { return await runPathIn(s, labels, name); } finally { if (s.env.escapes?.window) closeEscapes(s.env); if (!broken('realm-phase-guards')) realmGuard(name === 'parent' ? 'parent' : 'candidate', `command sequences (input ${inputIndex})`, `sequences ${inputIndex}`, true); } // a path the harness stopped closes its window; (the phase guards) the path's additions away before the other side's
  };
  // (m-hard-ask, design/drive-boundaries.md) the chains of an event a command's handler sets a compared state from, with the
  // comparison's values, read from both sides' component (spec.mjs stateMeetsOf); a fired handler's event answers them
  const stateMeets = (() => { if (broken('rendered-state-meets')) return []; const out = []; for (const f of [files.parent, files.candidate]) { try { const sf = ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true, /x$/.test(f) ? ts.ScriptKind.TSX : ts.ScriptKind.TS); const u = topLevelFunctions(sf).get(unit); for (const m of stateMeetsOf(u?.fn ?? u?.node)) { const o = out.find((x) => x.chain.join('.') === m.chain.join('.')); if (o) { for (const v of m.values) if (!o.values.includes(v)) o.values.push(v); } else out.push({ chain: m.chain, values: [...m.values] }); } } catch { /* unread: none from this side */ } } return out; })();
  const runPathIn = async (s, labels, name) => {
    const obs = [];
    const harness = (e) => e instanceof BudgetError || isTimeout(e) || e instanceof Suspended || e instanceof RenderLoop || e instanceof CallTimeout; // the harness's own stops end the sequence run as ASK; anything else a render throws is an observation
    const settle = async () => { let t = await commit(s); if (!schedules && s.env.timers.queue.length) { await runTimers(s.env, ms); t = await commit(s); } return t; }; // a commit, its effects, the re-renders they cause, and (outside the schedule explorer) the timers they armed
    const tick = async (perm) => { const q = s.env.timers.queue.filter((e) => e.fired === 0); if (!q.length) return null; const next = Math.min(...q.map((e) => e.due)); await runTimers(s.env, ms, 50, { until: next, perm }); return commit(s); }; // the clock advances to the next due instant; the timers due there fire in the chosen order
    let tree;
    const seen = (t) => { if (name === 'parent') addTargets(targets, treeTargets(t)); }; // every tree the parent's path reaches: its handlers' targets
    try { tree = await settle(); seen(tree); } catch (e) { if (harness(e)) throw e; obs.push(withSite({ command: 'mount', threw: render(e), trace: traceWithSites(s.env.trace) }, s.env.siteState?.completed)); return { obs, s }; } // a render that throws at the mount: the path ends on that observation, compared like any other
    for (const label of labels) {
      const from = s.env.trace.length;
      if (label.startsWith('tick@')) { // a clock step: the instant it reaches and what fired are the observation
        const perm = Number(label.slice(5)) || 0; const before = s.env.timers.now;
        try { const t2 = await tick(perm); if (t2 !== null) { tree = t2; seen(tree); } } catch (e) { if (harness(e)) throw e; obs.push(withSite({ command: label, threw: render(e), trace: traceWithSites(s.env.trace.slice(from)) }, s.env.siteState?.completed)); return { obs, s }; }
        obs.push(await withHeldDrives(s.env, tree, ms, { command: label, clock: [before, s.env.timers.now], tree: eraseHandlers(tree), trace: traceWithSites(s.env.trace.slice(from)), pending: render(s.env.pending.map(({ id, ...rest }) => rest)) }));
        continue;
      }
      const h = treeHandlers(tree).find((x) => x.label === label);
      if (!h) { obs.push({ command: label, missing: true, handlers: treeHandlers(tree).map((x) => x.label) }); return { obs, s }; }
      if (stateMeets.length) { s.env.worldSet ??= new Map(); const t = inputIndex + labels.indexOf(label); for (const m of stateMeets) s.env.worldSet.set(`react:event:${label}.${m.chain.join('.')}`, `lit:${JSON.stringify(m.values[t % m.values.length])}`); } // (m-hard-ask, design/drive-boundaries.md) the event answers the compared state's values, turn t
      const event = s.env.fake(`react:event:${label}`), slotsBefore = (s.env.hookSlots ?? []).slice(); let threw = false;
      try { const r = guardedCall(s.env, () => h.fn(event), ms); if (r && typeof r.then === 'function') await awaitUnit(s.env, r, ms); } catch (e) { if (harness(e)) throw e; threw = true; s.env.record('handler-throw', label, [render(e)]); }
      if (handlers) interpretFire(handlers.stats, handlers.models[name], { fn: h.fn, label, args: [event], env: s.env, slotsBefore, props: s.inputs[0], threw }); // a readable descriptor applied to the slots before the handler must give the slots the handler left
      try { tree = await settle(); seen(tree); } catch (e) { if (harness(e)) throw e; obs.push(withSite({ command: label, threw: render(e), trace: traceWithSites(s.env.trace.slice(from)) }, s.env.siteState?.completed)); return { obs, s }; } // a render that throws after a click (a state the one-render check never reached): an observation, never a crash
      obs.push(await withHeldDrives(s.env, tree, ms, { command: label, tree: eraseHandlers(tree), trace: traceWithSites(s.env.trace.slice(from)), pending: render(s.env.pending.map(({ id, ...rest }) => rest)) }));
    }
    const pendingTimers = s.env.timers.queue.filter((e) => e.fired === 0); const ties = pendingTimers.length ? pendingTimers.filter((e) => e.due === Math.min(...pendingTimers.map((x) => x.due))).length : 0; // read before the unmount clears them: the clock steps the next level may take
    const ticks = schedules && pendingTimers.length && pendingTimers.length <= 3 ? Array.from({ length: Math.min(PERMS[ties]?.length ?? 1, 6) }, (_, k) => `tick@${k}`) : [];
    // unmount: every cleanup, in slot order
    const from = s.env.trace.length;
    for (const es of s.env.effectSlots ?? []) if (es && es.cleanup) { s.env.record('call', `${es.key}.cleanup`, []); try { await awaitUnit(s.env, Promise.resolve(callUnit(s.env, es.cleanup)), ms); } catch (e) { if (e instanceof BudgetError || isTimeout(e)) throw e; s.env.record('effect-throw', es.key, [render(e)]); } es.cleanup = null; }
    obs.push({ command: 'unmount', trace: traceWithSites(s.env.trace.slice(from)) });
    const drives = await driveWindow(s.env, ms); if (drives.length) obs.push({ command: 'drive', drives });
    return { obs, s, handlers: treeHandlers(tree).map((x) => x.label), ticks, timers: pendingTimers.length };
  };
  const targets = [], walked = []; // the render row: the targets of every tree the parent reached, every path walked with no difference (bound.render)
  let paths = 0; let frontier = [[]]; const done = new Set(); let maxTimers = 0; let undriven = null;
  // (lane hs-host2, design/hs-host2-hunk-sequences.md) the hunk sequences: past the draws' witnesses, every path runs on
  // the parent, the candidate, and the candidate with one hunk put back to the parent's text (`reverted`: one per hunk
  // with no witness yet, the cause stage's A run inside lean). A step where the parent and the candidate differ and the
  // reverted candidate differs from the candidate is that hunk's witness: the two sides differ there, and the hunk alone
  // changes the candidate's observation there. The walk does not stop at the first difference (the draws' hunks differ on
  // every path); it ends when every hunk has its witness, at the depth, or when the unit's share has no room for a path
  // (`fitsPath`: the runs of one path). A reverted side that throws a ReferenceError the candidate does not (the hunk
  // declares a name the others use) says nothing of its hunk there; one that cannot load says nothing at all
  if (reverted) {
    const live = reverted.slice(), hunkWitnesses = [], broke = /is not defined|has already been declared|before initialization/;
    // (design/hunk-search.md) why a walked path attributed no step: kept for the row's hunkSearch, bounded
    const attempts = [], noteOn = !broken('hunk-search-key');
    const firstApart = (a, b) => { if (!a || !b) return a || b ? 'one side has no observation' : null; for (const key of [...new Set([...Object.keys(a), ...Object.keys(b)])]) { const x = JSON.stringify(a[key] ?? null), y = JSON.stringify(b[key] ?? null); if (x === y) continue; if (Array.isArray(a[key]) && Array.isArray(b[key])) { let i = 0; while (i < Math.max(a[key].length, b[key].length) && JSON.stringify(a[key][i]) === JSON.stringify(b[key][i])) i++; return `${key}[${i}]`; } return key; } return null; };
    const stops = (e) => e instanceof BudgetError || isTimeout(e) || e instanceof Suspended || e instanceof RenderLoop;
    let stop = null;
    for (let level = 0; level <= depth && live.length && !stop; level++) {
      const next = [];
      for (const labels of frontier) {
        if (!live.length || stop) break;
        if (fitsPath && !fitsPath(2 + live.length)) { stop = 'no room left in the unit\'s share for a path'; break; }
        const key = labels.join('>'); if (done.has(key)) continue; done.add(key); paths++;
        let P, C;
        try { P = await runPath('parent', labels); C = await runPath('candidate', labels); } catch (e) { if (stops(e)) { stop = `sequence ${JSON.stringify(labels)}: ${e.message}`; break; } throw e; }
        const differing = []; for (let k = 0; k < Math.max(P.obs.length, C.obs.length); k++) { const a = P.obs[k] ?? null, b = C.obs[k] ?? null; if (JSON.stringify(a) !== JSON.stringify(b) && !undecidedDrives(a, b)) differing.push(k); }
        const note = noteOn && differing.length && attempts.length < 6 ? { path: labels.slice(0, 4), differing: differing.slice(0, 4).map((k) => ({ step: k, apart: firstApart(P.obs[k] ?? null, C.obs[k] ?? null) })), hunks: [] } : null; if (note) attempts.push(note);
        for (const v of differing.length ? live.slice() : []) {
          let R; try { R = await runPath(v.name, labels); } catch (e) { if (note) note.hunks.push({ id: v.id, stopped: String(e?.message ?? e).slice(0, 120) }); if (stops(e)) { stop = `sequence ${JSON.stringify(labels)}, hunk ${v.id}: ${e.message}`; break; } live.splice(live.indexOf(v), 1); continue; }
          if (note) note.hunks.push({ id: v.id, steps: differing.slice(0, 4).map((x) => { const r = JSON.stringify(R.obs[x] ?? null), c = JSON.stringify(C.obs[x] ?? null); return r === c ? { step: x, same: true } : { step: x, same: false, apart: firstApart(R.obs[x] ?? null, C.obs[x] ?? null), ...(broke.test(r) && !broke.test(c) ? { broke: true } : {}) }; }) });
          const k = differing.find((x) => { const r = JSON.stringify(R.obs[x] ?? null), c = JSON.stringify(C.obs[x] ?? null); return r !== c && !(broke.test(r) && !broke.test(c)); });
          if (k === undefined) continue;
          hunkWitnesses.push({ hunk: v.id, input: inputIndex, sequence: labels.slice(0, k + 1).concat(k >= labels.length ? ['unmount'] : []), step: k, parent: P.obs[k] ?? null, candidate: C.obs[k] ?? null, ...witnessPatch(P.obs[k] ?? null, C.obs[k] ?? null) });
          live.splice(live.indexOf(v), 1);
        }
        if (labels.length && !differing.length) walked.push(labels);
        if (level < depth) for (const label of (P.handlers ?? []).slice(0, breadth)) next.push([...labels, label]);
      }
      frontier = next;
    }
    return { paths, walked, targets, hunkWitnesses, ...(attempts.length ? { attempts } : {}), ...(stop ? { stop } : {}) };
  }
  for (let level = 0; level <= depth; level++) {
    const next = [];
    for (const labels of frontier) {
      const key = labels.join('>'); if (done.has(key)) continue; done.add(key); paths++;
      let P, C;
      try { P = await runPath('parent', labels); C = await runPath('candidate', labels); } catch (e) { if (e instanceof BudgetError || isTimeout(e) || e instanceof Suspended || e instanceof RenderLoop) return { ask: `sequence ${JSON.stringify(labels)}: ${e.message}` }; throw e; }
      maxTimers = Math.max(maxTimers, P.timers ?? 0);
      for (let k = 0; k < Math.max(P.obs.length, C.obs.length); k++) {
        const a = JSON.stringify(P.obs[k] ?? null), b = JSON.stringify(C.obs[k] ?? null);
        if (a !== b && undecidedDrives(P.obs[k] ?? null, C.obs[k] ?? null)) { undriven ??= { sequence: labels, reasons: undecidedDrives(P.obs[k], C.obs[k]) }; continue; } // a drive that could not run: undecided, never a difference
        if (a === b && !undriven) { const u = undrivenOf(P.obs[k]) ?? undrivenOf(C.obs[k]); if (u) undriven = { sequence: labels, reasons: [u] }; }
        if (a !== b) return { timers: maxTimers, walked, targets, witness: { input: inputIndex, sequence: [...labels, ...(labels.length > k ? [] : [])].slice(0, k + 1).concat(k >= labels.length ? ['unmount'] : []), step: k, parent: P.obs[k] ?? null, candidate: C.obs[k] ?? null, ...witnessPatch(P.obs[k] ?? null, C.obs[k] ?? null) } }; // the step's tree difference as a patch
      }
      if (labels.length) walked.push(labels); // the mount alone is the state itself (bound.states)
      if (level < depth) for (const label of [...(P.handlers ?? []).slice(0, breadth), ...(P.ticks ?? [])]) next.push([...labels, label]);
    }
    frontier = next;
  }
  return { paths, timers: maxTimers, walked, targets, ...(undriven ? { undriven } : {}) };
}

export const traceWithSites = (records) => records.map((r) => withSite(render(r), r.site));
export { commitRender, commitEffects, settleEffects, treeHandlers, RenderLoop };
// ----- the bound of a unit: lane B runs in a child process, killed when the bound passes (design/microtask-worker.md) -----
// The vm watchdog (guardedCall) interrupts only the synchronous call; a unit whose awaits settle in microtasks keeps
// the host in one microtask drain, where no timer fires and no signal handler runs. So lane B runs each unit in a child
// process (worker.mjs) under a wall-clock bound: when the bound passes, the child is killed with SIGKILL and the unit's
// verdict is ASK naming the bound (spin-bound), with the step, the input and the side that was running. The child reads
// only the lean sources and the trees it is given (Node's permission model: --permission with --allow-fs-read), writes
// nothing (LEAN_LIBRARY_CASES excepted), starts no process, worker or addon, and holds only the environment variables
// lean's own code reads (workerEnv); a unit no parent holds runs in new-unit.mjs's child under the same. The network is open to code that leaves
// the vm context, since this Node's permission model has no network switch; LEAN_NET=deny closes it at the process's own
// bindings (net-deny.mjs) and the unit's record names every attempt it refused (design/sandbox-boundary.md).
// (lane m-hard-survivors-lean-time, design/draws-cut.md) the share of the inputs drawn that both sides must have completed
// for a same-on-inputs verdict when lane B's bound cut its draws: PROVISIONAL (the lead's ruling, 22 Nov): the pass of the
// 276 with candidate 40 gives the count of cut rows by K, and the lead confirms or moves it from that count; the same
// constant is meant to serve the one-argument rule's drops and the clock cuts (one rule for "inputs really compared")
export const COMPARED_FLOOR = 2 / 3;
export const comparedFloorOf = (drawn) => Math.ceil(drawn * COMPARED_FLOOR - 1e-9);
export const UNIT_SECONDS = 120; // the bound of one unit when no flag and no run budget names one
// The bound counts the unit's OWN CPU time, so that a verdict does not depend on how loaded the machine is (lane
// bench-scoring: 15 of 21 clean-lane refusals were units a wall bound killed under a load of 100; the benchmark
// degraded with the machine). The parent reads the child's CPU time from the OS every CPU_POLL_MS (ps: the one
// portable read of another process's time) and kills it past the bound. A wall bound FAR_GUARD times longer stays as
// the far guard, for a child that burns no CPU and never answers; a host whose ps answers nothing keeps the wall bound
// at the CPU bound, the old rule, said once on stderr.
import { CPU_POLL_MS, FAR_GUARD } from './cpu-bounds.mjs'; // (exec/cpu-bounds.mjs: the whole-run budget clock reads the same two)
export { CPU_POLL_MS, FAR_GUARD };
export const CONTENTION_CAP = 3; // CONTENTION_CAP: the largest CPU slowdown a shared or slower core can impose on a thread (an efficiency core runs at about a third of a performance core); a reading above it is the sampler disturbed, not the unit starved, and a unit that runs away would otherwise burn the whole stretched allowance (a spin test stretched six times ran 734 s)
const cpuWatched = new Map(); // pid -> { bound (s), onSample, onBound, onUnavailable }
let cpuPoll = null, psUnavailable = false;
const psSeconds = (t) => { const [dd, rest] = t.includes('-') ? t.split('-') : ['0', t]; const parts = rest.split(':').map(Number); return Number(dd) * 86400 + parts.reduce((acc, x) => acc * 60 + x, 0); }; // mm:ss.cc (BSD) or [dd-]hh:mm:ss (procps)
// The time read is the worker's MAIN THREAD: the unit's JavaScript runs there, while V8's garbage collector and
// compiler run on helper threads whose time is the engine's, not the unit's (a unit at full speed on an idle machine
// read 121 s of process time in 90 s of wall time). Linux: /proc/<pid>/task/<pid>/stat, fields 14 and 15 in clock
// ticks; macOS: `ps -M -p <pid>`, whose first thread row carries the main thread's user and system time; elsewhere the
// process total (`ps -o time=`).
let clkTck = 0; // Linux clock ticks per second, read on the first poll (never at load: a preview spawns no process)
const CLK_TCK = () => clkTck || (clkTck = (() => { try { return Number(execFileSyncQuiet('getconf', ['CLK_TCK'])) || 100; } catch { return 100; } })());
function execFileSyncQuiet(cmd, args) { const r = spawnSync(cmd, args, { encoding: 'utf8' }); return r.status === 0 ? r.stdout.trim() : ''; }
function mainThreadSeconds(pid, cb) {
  if (process.platform === 'linux') {
    fs.readFile(`/proc/${pid}/task/${pid}/stat`, 'utf8', (err, text) => {
      if (err) return cb(err, null);
      const after = text.slice(text.lastIndexOf(')') + 2).split(' '); // fields from 3 on, after the command name
      cb(null, (Number(after[11]) + Number(after[12])) / CLK_TCK()); // utime and stime are fields 14 and 15 of the stat line
    });
    return;
  }
  const bsd = process.platform === 'darwin';
  execFile('ps', bsd ? ['-M', '-p', String(pid)] : ['-o', 'time=', '-p', String(pid)], { encoding: 'utf8' }, (err, out) => {
    if (err && !out) return cb(err, null);
    const lines = String(out ?? '').trim().split('\n');
    if (!bsd) return cb(null, lines.length ? psSeconds(lines[lines.length - 1].trim()) : null);
    const row = lines.find((l) => new RegExp(`^\\S+\\s+${pid}\\s`).test(l)); // the process's first thread row carries the pid
    if (!row) return cb(null, null);
    const m = row.match(/(\d+:\d+(?:\.\d+)?)\s+(\d+:\d+(?:\.\d+)?)\s/); // STIME UTIME
    cb(null, m ? psSeconds(m[1]) + psSeconds(m[2]) : null);
  });
}
function pollCpu() {
  const pids = [...cpuWatched.keys()];
  if (!pids.length) { clearInterval(cpuPoll); cpuPoll = null; return; }
  for (const pid of pids) mainThreadSeconds(pid, (err, cpu) => {
    const w = cpuWatched.get(pid); if (!w) return;
    if (err || cpu === null) { // the reading itself failing (ps absent, refused; a worker already gone is no failure): the wall bound at the CPU bound takes over, once
      if (err && !/exit code 1|ENOENT/.test(String(err.message)) && !psUnavailable) { psUnavailable = true; process.stderr.write(`lean: no CPU reading of the lane B worker (${String(err.message).slice(0, 120)}); the unit bound is wall-clock on this host\n`); for (const x of cpuWatched.values()) x.onUnavailable(); }
      return;
    }
    w.onSample(cpu);
    if (cpu >= w.bound) w.onBound(cpu);
  });
}
export function watchCpu(pid, bound, handlers) {
  cpuWatched.set(pid, { bound, ...handlers });
  if (psUnavailable) handlers.onUnavailable();
  else if (!cpuPoll) { cpuPoll = setInterval(pollCpu, CPU_POLL_MS); cpuPoll.unref(); }
  return { stop: () => { cpuWatched.delete(pid); if (!cpuWatched.size && cpuPoll) { clearInterval(cpuPoll); cpuPoll = null; } } };
}
// The in-process watchdogs (guardedCall, withTimeout) are wall clocks too: a call's bound of ms is allowed the wall
// time ms of CPU takes on this machine. Under the suite that is the unit's measured CPU slowdown (sampleContention,
// capped at CONTENTION_CAP, re-read at every input); without a baseline it is read from the load average at the start
// of the unit (os.loadavg: the 1-minute run queue over the cores), floored at 1 and capped at FAR_GUARD. A call that
// ran past ms both ways is a timeout whether or not the watchdog interrupted it, as on an idle machine. The stretch
// is bounded because a spinning call allocates for its whole wall allowance: ten times the idle allowance under eleven
// workers exhausted a 48 GB machine (see workerFlags)
// CPU seconds buy less work when the core is shared (a sibling hardware thread, cache pressure): the bound on a unit's
// CPU time is stated for an idle core. cpuRateNsPerIter spins a fixed integer loop and reads this thread's CPU per
// iteration; the suite measures it once before its pool starts (LEAN_CPU_BASELINE), each unit measures it at its start,
// and the unit's bound stretches by the ratio (capped at FAR_GUARD): the same work, under contention, is the same bound
export function cpuRateNsPerIter(iters = 4_000_000, samples = 5) { // the median of five short spins: one spin alone read four times its rate on a scheduling burst
  const read = () => (typeof process.threadCpuUsage === 'function' ? process.threadCpuUsage() : process.cpuUsage());
  const rates = [];
  for (let k = 0; k < samples; k++) {
    const a = read(); let x = 0x9e3779b9 | 0;
    for (let i = 0; i < iters; i++) { x = (Math.imul(x ^ (x >>> 15), 0x85ebca6b) + i) | 0; }
    const b = read(); if (x === 42) process.stderr.write(''); // keep the loop's result alive
    rates.push(((b.user - a.user) + (b.system - a.system)) * 1000 / iters);
  }
  rates.sort((p, q) => p - q); return rates[Math.floor(rates.length / 2)];
}
// A child process under the bound above (lane w9bb): `seconds` of its main thread's CPU, a wall guard FAR_GUARD times
// longer (the CPU bound itself where no CPU reading exists). It resolves with the child's stdout, stderr, exit status and
// signal, and `stop` when lean killed it: which bound, its seconds, the wall and CPU seconds spent, the one-minute load
// and the cores, so a reason names the budget it hit. new-unit.mjs runNew's runner was a spawnSync under a wall bound
// alone (max(30 s, (n + trial runs) x ms + 10 s)): the hard set lost 25 units to `spawnSync /usr/bin/node ETIMEDOUT`
// under a load of 60 to 117 on 32 cores. LEAN_BREAK=w9bb-runner-bound: the wall bound alone, as before
// (lane hs-speed-units, design/hs-speed-units.md) the child runs in a process of its own, so under pr.mjs's unit pool
// the unit gives the in-process slot up while it runs, as runPair's lane B worker does, and takes it again (with its
// record session) before it reads the result: a pull request's units no parent holds (new-unit.mjs runNew's runner)
// overlap each other and the other units' workers. Before, the unit held the slot to the child's end (Checkmate#3425:
// 556 of 793 s there, one unit at a time). LEAN_BREAK=hs-speed-runner-slot: the slot held, as before
export async function boundedChild(cmd, args, opts) {
  const run = boundedChildRun(cmd, args, opts);
  if (!unitSlot || broken('hs-speed-runner-slot')) return run;
  const session = unitSession.get();
  try { return await unitSlot.away(run); } finally { unitSession.set(session); }
}
function boundedChildRun(cmd, args, { seconds, env, maxBuffer = 1 << 26 }) {
  return new Promise((resolve) => {
    const started = Date.now(), wallOnly = broken('w9bb-runner-bound');
    const child = spawn(cmd, args, { env, stdio: ['ignore', 'pipe', 'pipe'] });
    const out = [], err = []; let outLen = 0, errLen = 0, cpu = 0, stop = null, done = false;
    child.stdout.on('data', (d) => { if (outLen < maxBuffer) { out.push(d); outLen += d.length; } });
    child.stderr.on('data', (d) => { if (errLen < maxBuffer) { err.push(d); errLen += d.length; } });
    const kill = (why, bound) => { if (stop) return; stop = { why, seconds: Math.round(bound), wallSeconds: Math.round((Date.now() - started) / 1000), cpuSeconds: Math.round(cpu), load: Math.round(os.loadavg()[0] * 10) / 10, cores: os.cpus().length || 1 }; try { child.kill('SIGKILL'); } catch { /* already gone */ } };
    const wallAt = (s, why) => setTimeout(() => kill(why, s), Math.max(0, s * 1000 - (Date.now() - started)));
    let timer = wallAt(wallOnly ? seconds : seconds * FAR_GUARD, wallOnly ? 'wall-clock' : `far wall-clock guard (${FAR_GUARD} times the CPU-time)`);
    const watch = wallOnly ? { stop() {} } : watchCpu(child.pid, seconds, { onSample: (c) => { cpu = c; }, onBound: (c) => { cpu = c; kill('CPU-time', seconds); },
      onUnavailable: () => { clearTimeout(timer); timer = wallAt(seconds, 'wall-clock'); } });
    const end = (status, signal, error) => { if (done) return; done = true; clearTimeout(timer); watch.stop(); resolve({ stdout: Buffer.concat(out).toString('utf8'), stderr: Buffer.concat(err).toString('utf8'), status, signal, stop, error }); };
    child.on('error', (e) => end(null, null, e));
    child.on('close', (status, signal) => end(status, signal, null));
  });
}
// The last lines of a child's stderr that say why it ended: Node's own warnings dropped, a FATAL ERROR (V8's heap) or an
// uncaught error's line first when there is one
export function stderrCause(stderr, lines = 3) {
  const tail = String(stderr ?? '').split('\n').map((l) => l.trim()).filter((l) => l && !/ExperimentalWarning|trace-warnings|^\(node:\d+\) Warning/.test(l));
  const fatal = tail.find((l) => /FATAL ERROR|^\w*Error\b|^Error:/.test(l));
  const last = tail.slice(-lines);
  return (fatal && !last.includes(fatal) ? [fatal, ...last] : last).join(' | ').slice(0, 600);
}
let loadFactor = 1;
export function readLoadFactor() { const cores = os.cpus().length || 1; const load = os.loadavg()[0] || 0; loadFactor = Math.min(FAR_GUARD, Math.max(1, load / cores)); return loadFactor; }
const wallAllowance = (ms) => Math.round(ms * loadFactor);
// (tests/held-witness.mjs) LEAN_HELD_TEST=cost:<ms>: the cost the witness control's gate reads for an input in place of
// the measured one, so a test's answer holds by construction, never by the machine's load
const heldTestCost = () => { const m = /^cost:(\d+)$/.exec(process.env.LEAN_HELD_TEST ?? ''); return m ? Number(m[1]) : null; };
const cpuNow = () => (typeof process.threadCpuUsage === 'function' ? process.threadCpuUsage() : process.cpuUsage()); // the main thread's own time when Node exposes it, else the process's
const cpuSpentMs = (u0) => { const u = cpuNow(); return (u.user - u0.user + u.system - u0.system) / 1000; };
let unitSecondsDefault = UNIT_SECONDS;
export const setUnitSeconds = (s) => { unitSecondsDefault = unitSecondsValue(s); }; // pr.mjs: the run's per-unit bound
// (m-hard-ask, design/unit-share.md) the first pass's share of the unit about to run (pr.mjs, when the run's budget holds
// fewer units than are left at the floor): lane B's run ends at it only at an input boundary, after at least one input
// completed on both sides; null: no first pass. LEAN_BREAK=unit-share: never set
let firstPassSeconds = null;
export const setFirstPassSeconds = (s) => { firstPassSeconds = s === null || s === undefined || broken('unit-share') || broken('unit-budget') ? null : Math.max(0, Number(s)); };
export function unitSecondsValue(s) {
  if (s === undefined || s === null) return unitSecondsDefault;
  const n = Number(s);
  if (String(s).trim() === '' || !Number.isFinite(n) || n <= 0) throw new Error('--unit-seconds must be a positive number');
  return n;
}
const workerFile = path.join(path.dirname(selfPath(import.meta.url)), 'worker.mjs');
const leanSources = path.resolve(path.dirname(selfPath(import.meta.url)), '..'); // langs/ts: the code, the vendored compiler, the tables
// the tree a unit's file is given: the nearest folder above it holding .git (the checkout), else its package root
export function treeOf(file) {
  let d = path.dirname(path.resolve(file));
  for (;;) { if (fs.existsSync(path.join(d, '.git'))) return d; const up = path.dirname(d); if (up === d) break; d = up; }
  return findRoot(file);
}
// (lane m-hard-ask, design/new-unit-installed.md) every link on the way from a node_modules folder to its install: a
// snapshot's `server/node_modules` links to the checkout's, which links to an install store. Node resolves a package
// through each hop (its realpath walk reads every link), so a hop outside the read list made every package's resolution
// ERR_ACCESS_DENIED in the child, and the installed package a fake; only the first and the last were read before.
// LEAN_BREAK=new-unit-installed: the first and the last only, as before
function linkHops(start) {
  const out = []; let at = start;
  for (let i = 0; i < 8; i++) { let to; try { to = fs.readlinkSync(at); } catch { break; } at = path.resolve(path.dirname(at), to); out.push(at); }
  return out;
}
// (lane m-hard-ask) the install folders of every package of the side's repository (its checkout's `.git` root or its
// snapshot's `.lean-snapshot` root), each with every link hop: a workspace package's source the unit loads resolves its own
// dependencies from its own folder, which is on no side file's walk up. A bounded walk (8 levels, 20,000 folders; no
// node_modules, no dot folder entered), once per root per process. LEAN_BREAK=new-unit-installed: none
const treeInstallsMemo = new Map();
function treeInstalls(file) {
  let root = null;
  for (let d = path.dirname(path.resolve(file)); ; ) { if (fs.existsSync(path.join(d, '.git')) || fs.existsSync(path.join(d, '.lean-snapshot'))) { root = d; break; } const up = path.dirname(d); if (up === d) break; d = up; }
  if (!root) return [];
  if (treeInstallsMemo.has(root)) return treeInstallsMemo.get(root);
  const out = [], queue = [[root, 0]]; let seen = 0;
  for (let qi = 0; qi < queue.length && seen < 20000; qi++) {
    const [dir, depth] = queue[qi]; seen++;
    let entries; try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      if (e.name === 'node_modules') { const nm = path.join(dir, e.name); out.push(nm, ...linkHops(nm)); try { out.push(fs.realpathSync(nm)); } catch { /* a dangling link reads nothing */ } continue; }
      if (depth < 8 && e.isDirectory() && !e.name.startsWith('.')) queue.push([path.join(dir, e.name), depth + 1]);
    }
  }
  treeInstallsMemo.set(root, out);
  return out;
}
// (lane m-merge-lean, design/compiled-graph.md "The pair runs share the tests' graph") what the pair workers of this process
// handed back of the PR tests' graph they compiled (new-unit.mjs testFresh), keyed as the compiled graph is with the
// loader's options: written to a file only once a worker handed some, and that file is read by the workers forked after
// it. A unit whose observation loads no test file hands nothing, and nothing is written. LEAN_BREAK=test-graph: none kept
const TEST_GRAPH_ENTRIES = 6000;
const testGraph = new Map(); let testGraphFile = null, testGraphDir = null, testGraphDirty = false, testGraphFiles = 0;
export const testGraphStats = { workers: [] };
function keepTestGraph(m) {
  testGraphStats.workers.push({ ...(m.testGraphStats ?? {}), handed: m.testGraph?.length ?? 0 });
  for (const [k, e] of m.testGraph ?? []) if (!testGraph.has(k) && testGraph.size < TEST_GRAPH_ENTRIES) { testGraph.set(k, e); testGraphDirty = true; }
}
function testGraphNow() {
  if (broken('test-graph') || !testGraph.size) return null;
  if (testGraphDirty || !testGraphFile) {
    if (!testGraphDir) { testGraphDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-test-graph-')); const dir = testGraphDir; process.once('exit', () => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* gone */ } }); } // removed when this process exits
    testGraphFile = path.join(testGraphDir, `graph-${++testGraphFiles}.json`); fs.writeFileSync(testGraphFile, JSON.stringify([...testGraph])); testGraphDirty = false;
  }
  return testGraphFile;
}
function workerReads(opts) {
  // (m-hard-ask, design/component-source.md) a run of a component's emitted module (its text carries the component's own
  // imports: components.mjs componentImportsLine) links the compiler's runtime real in every attempt, so it reads the
  // install's link hops and tree installs as a second attempt does. LEAN_BREAK=component-source: only in a second attempt
  const componentRun = !broken('component-source') && [opts.parent, opts.candidate].some((f) => { if (!f) return false; try { return fs.readFileSync(f, 'utf8').includes('/lean-component-imports-'); } catch { return false; } });
  const read = new Set([leanSources]);
  for (const f of [opts.parent, opts.candidate]) if (f) read.add(treeOf(f));
  // (lane hs-cov-load, design/hs-cov-load.md rule S) a run on lean's source snapshot (no `.git`: treeOf stops at the
  // side's package) reads the whole snapshot, as a run on a checkout reads the checkout: a module another package of the
  // repository holds (a relative import out of the package, an alias to a workspace's source) is a file the runner
  // loads, and the permission model's refusal there read as a missing module (REFUSE, a local linkage).
  // LEAN_BREAK=hs-snapshot-reads: the package only, as before
  if (!broken('hs-snapshot-reads')) for (const f of [opts.parent, opts.candidate]) if (f) { for (let d = path.dirname(path.resolve(f)); ; ) { if (fs.existsSync(path.join(d, '.git'))) break; if (fs.existsSync(path.join(d, '.lean-snapshot'))) { read.add(d); break; } const up = path.dirname(d); if (up === d) break; d = up; } }
  if (typeof opts.values === 'string') read.add(path.resolve(opts.values));
  if (typeof opts.walkStore === 'string') read.add(path.resolve(opts.walkStore)); // (lane m-speed, design/walk-store.md) the run's finished walks, read only
  if (typeof opts.testGraph === 'string') read.add(path.resolve(opts.testGraph)); // (lane m-merge-lean) the tests' graph an earlier pair run handed back, read only
  if (typeof opts.compiledGraph === 'string') read.add(path.resolve(opts.compiledGraph)); // (lane m-speed, design/compiled-graph.md) the compiled graph the parent wrote, read only
  if (typeof opts.project === 'string') read.add(path.dirname(path.resolve(opts.project)));
  if (process.env.LEAN_LIBRARY_TABLE) read.add(path.resolve(process.env.LEAN_LIBRARY_TABLE));
  // the packages the trees' code resolves: module resolution (Node's and TypeScript's, @types included) looks in the
  // node_modules folder of every folder from the file up to the root, and such a folder may be a link out of the tree
  // (a checkout whose dependencies live in another checkout or a shared store); without it the child loads no
  // declaration and no package that the command line's run loads, and reads the unit at other types. (lane hs-typed-world)
  // The walk starts at each side's file, not at its tree only: a package folder of the tree that is not at its root
  // (`client/node_modules` beside the client's package.json, a link to an install outside the checkout) is one of them.
  // LEAN_BREAK=hs-typed-world-reads: from the trees only, as before (that link's target unreadable: no package's types)
  const files = broken('hs-typed-world-reads') ? [] : [opts.parent, opts.candidate].filter(Boolean).map((f) => path.dirname(path.resolve(f)));
  for (const p of [...read, ...files]) {
    if (p === leanSources) continue;
    for (let d = p; ; d = path.dirname(d)) { const nm = path.join(d, 'node_modules'); if (fs.existsSync(nm)) { read.add(nm); if (realGraph() || componentRun) for (const hop of linkHops(nm)) read.add(hop); } if (path.dirname(d) === d) break; }
  }
  if (realGraph() || componentRun) for (const f of [opts.parent, opts.candidate]) if (f) for (const p of treeInstalls(f)) read.add(p);
  const out = new Set();
  for (const p of read) { out.add(p); try { out.add(fs.realpathSync(p)); } catch { /* a path that does not exist reads nothing */ } }
  return [...out];
}
// the environment a process that runs a unit's code starts with: only the variables lean's own code reads there (LEAN_*,
// NODE_OPTIONS, the cache folder lower.mjs derives from XDG_CACHE_HOME or HOME, PATH). The permission model has no switch
// for process.env, and code that leaves the vm context reads the real process's (design/sandbox-boundary.md), so what
// the process is not given is what that code cannot read
const KEPT_ENV = /^(?:LEAN_\w*|NODE_OPTIONS|PATH|HOME|XDG_CACHE_HOME)$/;
export const workerEnv = (env = process.env) => Object.fromEntries(Object.entries(env).filter(([k]) => KEPT_ENV.test(k)));
// A sandboxed process keeps only the kept set in its own environment, whatever the platform added at exec: macOS's
// loader puts __CF_USER_TEXT_ENCODING into every child whatever env it was given, so the reduction is applied by the
// process to itself, once, before any unit code loads. Called by the worker and by the parentless unit's child.
export function scrubEnv(env = process.env) { for (const k of Object.keys(env)) if (!KEPT_ENV.test(k)) delete env[k]; return env; }
// a path outside the trees a process under the permission model may read does not exist for the run: the model throws
// on an existence check there (a walk up for a package.json, a config, a values file), where the run asks whether it exists
export function absentOutsideReads() {
  const exists = fs.existsSync;
  fs.existsSync = (p) => { try { return exists(p); } catch (e) { if (e && e.code === 'ERR_ACCESS_DENIED') return false; throw e; } };
}
// the sandbox of one run under the project's list (sandbox-list.mjs, design/sandbox-allow-list.md): today's reads and
// writes less what the list refuses, plus what it allows; a program only when the list allows one (the permission model's
// switch is all or nothing, so the names are held in the child by guardSpawn). The default list leaves the flags as they were
// (design/witness-replay.md) a search or world witness's recipe as data: the change objects and the world's answers,
// kept when every value is plain data and the whole is at most RECIPE_BYTES (the stored text of the 447's search
// witnesses: median 109 bytes, the largest 4,059); else the reason it is not kept
import {WorldChoices, unmatchedChoices, keptChoices, mergeChoices, mountedChoices, commonWorld, RECIPE_BYTES} from './world-choices.mjs';
import {recipeSelector} from './replay-recipe.mjs';
export {RECIPE_BYTES};
export function recipeDataOf(recipe, world) {
  let why = null;
  const plain = (v, depth = 0) => { if (why) return; if (depth > 40) { why = 'nested deeper than 40'; return; } if (v === undefined) { why = 'an undefined value'; return; } if (v === null || ['string', 'boolean'].includes(typeof v)) return; if (typeof v === 'number') { if (!Number.isFinite(v)) why = 'a number JSON cannot hold'; return; } if (typeof v !== 'object') { why = `a ${typeof v} value`; return; } if (v.__isFake) { why = 'a fake of the world'; return; } if (Object.getPrototypeOf(v) !== Object.prototype && !Array.isArray(v)) { why = 'an object that is not plain'; return; } for (const x of Object.values(v)) plain(x, depth + 1); };
  const data = { recipe: { from: recipe?.from, changes: recipe?.changes ?? [], ...(recipe?.declarationProbe ? { declarationProbe: recipe.declarationProbe } : {}) }, world: world ?? null };
  plain(data);
  if (why) return { omitted: `the recipe holds ${why}` };
  const bytes = JSON.stringify(data).length;
  return bytes > RECIPE_BYTES ? { omitted: `the recipe as data is ${bytes} bytes, over the bound of ${RECIPE_BYTES}` } : data;
}
export function workerSandbox(opts) {
  const loaded = opts.sandboxList ?? currentSandboxList();
  const cases = process.env.LEAN_LIBRARY_CASES ? path.resolve(process.env.LEAN_LIBRARY_CASES) : null;
  if (cases) fs.mkdirSync(cases, { recursive: true });
  const applied = applyList(loaded, workerReads(opts), cases ? [cases] : []);
  const flags = ['--permission', ...applied.reads.map((p) => `--allow-fs-read=${p}`), ...netFlags(netMode())];
  if (cases) flags.push(`--allow-fs-read=${cases}`);
  flags.push(...applied.writes.map((p) => `--allow-fs-write=${p}`));
  if (applied.spawn?.allow.length) flags.push('--allow-child-process');
  return { flags, spawn: applied.spawn, entry: loaded.source.kind === 'commit' ? (spawned = []) => ({ list: loaded.source, process_list: loaded.list.process_list, refused: [...applied.refused, ...spawned] }) : null };
}
// (lane m-host-module-witness, design/zero-fill-memory.md) Memory a program did not write reads the same on both sides
// and on every run: every process lean starts to run unit code starts with Node's --zero-fill-buffers, so Buffer.allocUnsafe,
// Buffer.allocUnsafeSlow and the slices of Node's buffer pool read zeros, as a fresh page does (Node fills the
// allocation, whatever door hands it out: the global Buffer, the `buffer` module, a pool slice). A typed array or an
// ArrayBuffer is zero-filled by the language already. A stored witness (nodejs#65888 readFileSync) was the contents of
// such a buffer passed into a traced call; the witness control drops it as noise and drops a true alloc-against-
// allocUnsafe difference with it. LEAN_BREAK=zero-fill-memory: unwritten memory as Node hands it, as before
export const memoryFlags = () => (broken('zero-fill-memory') ? [] : ['--zero-fill-buffers']);
// the doors to unwritten memory, kept visible: a call to one is a request of the side's trace (`global:Buffer.<door>`,
// its arguments), so an old side that zero-fills (Buffer.alloc) and a new side that takes unwritten memory differ by
// that request once both read zeros. The global Buffer of lean's sandbox; the `buffer` module of the platform keeps
// the zero fill and not the request
const UNSAFE_DOORS = new Set(['allocUnsafe', 'allocUnsafeSlow']);
export const bufferDoors = (env) => (broken('zero-fill-memory') ? Buffer : new Proxy(Buffer, { get(t, p, r) { const v = Reflect.get(t, p, r); return UNSAFE_DOORS.has(p) && typeof v === 'function' ? (...a) => { env.record('call', `global:Buffer.${p}`, a); return v.apply(t, a); } : v; } }));
export const workerFlags = (opts) => workerFlagsFrom(workerSandbox(opts).flags);
export function workerFlagsFrom(flags) {
  // the worker's heap: its share of the machine when the process that runs units in parallel states one
  // (LEAN_WORKER_HEAP_MB: the suite gives each of its JOBS workers an equal part of 60 percent of memory), else a quarter
  // of the machine, never below V8's default. A spinning call allocates for its whole wall allowance (a chunking loop
  // pushing empty slices reached 4 GB in 16 s); the heaps of every worker together must fit the machine, or the
  // operating system refuses the next page and V8 aborts the process at whatever size it had (an admission suite lost
  // one unit that way at 4 GB on a 48 GB machine under eleven workers), where its own limit would have been the
  // harness's bound. An exhausted heap still aborts the process and loses the unit (ASK: the worker exited).
  const fromEnv = Number(process.env.LEAN_WORKER_HEAP_MB);
  const heapMb = fromEnv > 0 ? Math.floor(fromEnv) : Math.max(4096, Math.floor(os.totalmem() / 4 / 1048576));
  return [...process.execArgv.filter((x) => !/^--(permission|allow-|max-old-space-size)/.test(x)), `--max-old-space-size=${heapMb}`, ...memoryFlags(), ...(runnerDebug && flags.includes('--permission') ? ['--allow-inspector', '--allow-worker'] : []), ...flags]; // (runner debug) the child profiles itself (runnerProfile)
}
// (design/worker-last-words.md) a dead worker's last words: from the last line that names an error (lean's own `lean: ...`
// line, Node's `FATAL ERROR`, an `Error:`), at most 4 lines and 500 characters; the last 3 lines when none names one
const lastWords = (text) => { const lines = String(text ?? '').split('\n').map((l) => l.trim()).filter(Boolean); if (!lines.length) return ''; let at = -1; lines.forEach((l, k) => { if (/^(lean: |FATAL ERROR|\w*Error\b)|Error: /.test(l)) at = k; }); const pick = at >= 0 ? lines.slice(at, at + 4) : lines.slice(-3); return `; its last words: ${pick.join(' | ').slice(0, 500)}`; };
const crumbOf = (c) => (c ? `${c.phase}${c.input !== null && c.input !== undefined ? ` (input ${c.input})` : ''}${c.side ? `, the ${c.side} side running` : ''}${c.loading ? `, loading ${c.loading}` : ''}` : 'start');
// a unit whose parent does not hold it runs as today (new-unit.mjs starts its own bounded process); every other unit runs
// in the child under the bound, the module unit always (an added file's evaluation runs candidate-only there: runModuleUnit)
const parentHolds = (parent, unit) => unit === MODULE_UNIT || (!!parent && fs.existsSync(parent) && !!unitNamed(ts.createSourceFile(parent, fs.readFileSync(parent, 'utf8'), ts.ScriptTarget.Latest, true), unit)); // (lane q-outside) an implicit constructor too
let recordHeadCache = null;
// lean's own head, as pr.mjs leanVersion reads it: the commit of the checkout that TRACKS this file; a copy of lean placed
// inside some other repository (a harness's temp folder under its own checkout) must not name that repository's head
const leanHeadForRecords = () => {
  if (recordHeadCache) return recordHeadCache;
  const here = path.dirname(selfPath(import.meta.url));
  const tracked = ownRepoSpawn(here, ['ls-files', '--error-unmatch', 'run.mjs'], { encoding: 'utf8' });
  const head = tracked.status === 0 ? ownRepoSpawn(here, ['rev-parse', 'HEAD'], { encoding: 'utf8' }) : null;
  if (!head || head.status !== 0) console.error(`witness record head unavailable (${head ? `exit ${head.status}: ${head.stderr ?? head.error?.message}` : 'this copy of lean has no git history of its own'})`);
  return recordHeadCache = head && head.status === 0 ? head.stdout.trim() : 'unknown';
};
// a member named by its property, `C.m`, where neither side holds a unit of that name and a side holds the getter unit
// `C.get_m` (common.mjs names an accessor unit by its kind): the source reaches `C.m` by reading the property, so the
// unit run is the getter, driven by that read (pickUnit). A setter is reached by a write only: never by the property's name
function propertyRead(parent, candidate, unit) {
  const at = unit.lastIndexOf('.');
  if (at <= 0 || unit === MODULE_UNIT) return null;
  const units = [parent, candidate].map((f) => (f && fs.existsSync(f) ? topLevelFunctions(ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true)) : new Map()));
  if (units.some((u) => u.has(unit))) return null;
  const getter = `${unit.slice(0, at)}.get_${unit.slice(at + 1)}`;
  return units.some((u) => u.has(getter)) ? getter : null;
}
// (lane da-speed, design/da-speed.md) pr.mjs's unit pool: the one in-process slot the units of a pull request take in
// turn. A unit gives the slot up only while its lane B worker (a process of its own, below) runs, so another unit's
// in-process work (its key, lane A, a run in this process) goes on meanwhile and never two at once. Without a pool
// (check.mjs, the tests) a run waits for its worker as before
let unitSlot = null;
export function useUnitSlot(slot) { unitSlot = slot; }
export async function runPair(opts) {
  const read = opts.unit ? propertyRead(opts.parent, opts.candidate, opts.unit) : null;
  if (read) return { ...await runPair({ ...opts, unit: read }), unit: opts.unit, 'read-as': read };
  if (!opts.recordHead) opts = { ...opts, recordHead: leanHeadForRecords() }; // the lean head every record names, read once per process
  if (opts.inProcess || !parentHolds(opts.parent, opts.unit)) { // (design/hunk-search.md) the seconds of a run in this process to the caller's sink as a worker's
    const r = await runPairInProcess(opts);
    if (opts.timing && typeof opts.timing === 'object' && crumb.hunkCost && !broken('hunk-search-key') && !broken('phase-seconds')) opts.timing.laneBHunkCost = crumb.hunkCost;
    return r;
  }
  // the unit's CPU bound covers its real work; a call that hits its own --ms bound is paid for by that bound, so the
  // unit's allowance grows by ms for each such call the worker reports (for_desugar chunks: half the drawn sizes spin,
  // 2 s each, two sides, 30 inputs: 60 s of bounded calls beside the work, against a 120 s bound). CPU time does not
  // stretch with load: a spinning call under a load of k per core takes k times the wall but burns the same CPU
  const seconds = unitSecondsValue(opts.unitSeconds);
  const callMs = Number(opts.ms ?? 2000);
  // (lane hs-writer-marks-determinism) the record is a function of the inputs: the CPU seconds of lean's reading of the
  // types are a fact about this run on this machine (design/certificate-timing.md), so they go to the caller's timing
  // sink (check.mjs: certificate.timing.readingsB), never into the record; the record keeps the counts the inputs fix.
  // LEAN_BREAK=readings-seconds-record: the seconds in the record, as before (two runs differ at 0.2 against 0.3)
  { const tg = testGraphNow(); if (tg) opts = { ...opts, testGraph: tg }; } // (lane m-merge-lean) the tests' graph this process's pair runs handed back
  const { unitSeconds, inProcess, timing = null, ...rest } = opts;
  const run = new Promise((resolve) => {
    let last = null, lastCostFrame = null, done = false;
    const box = workerSandbox(opts);
    const child = fork(workerFile, [], { execArgv: [...workerFlagsFrom(box.flags), ...closedFlags(), '--experimental-vm-modules', '--disable-warning=ExperimentalWarning'], env: workerEnv(), stdio: ['ignore', 'inherit', broken('worker-last-words') ? 'inherit' : 'pipe', 'ipc'], serialization: 'json' });
    // (lane m-tail-proof, design/worker-last-words.md) the worker's stderr passes through to ours as before, and its last
    // 4,000 characters are kept: a worker that exits before a verdict leaves its own words in the row
    let said = ''; child.stderr?.on('data', (d) => { if (measuring()) { d = takeRecipeLines(String(d)); if (!d) return; } process.stderr.write(d); said = (said + d).slice(-4000); }); // (lane w9cz) vm modules: the observation runs the repository's tests through the module loader (new-unit.mjs loadCandidate)
    const end = (res) => { if (done) return; done = true; clearTimeout(timer); cpuWatch.stop(); if (timing && typeof timing === 'object' && !broken('phase-seconds')) { let ps = last?.phaseSeconds ? { ...last.phaseSeconds } : null; if (ps && last?.ownCpuSeconds == null) { const seen = Object.values(ps).reduce((a, x) => a + x, 0), rest = Math.max(0, cpuSeen - seen); if (rest > 0) ps[`${last.phase ?? 'start'} (to the end)`] = Math.round(rest * 100) / 100; } if (ps) timing.laneBPhaseSeconds = ps; timing.laneBWorkerCpuSeconds = Math.round(cpuSeen * 100) / 100; if (last?.ownCpuSeconds != null) timing.laneBWorkerOwnCpuSeconds = last.ownCpuSeconds; timing.laneBUnitSeconds = Math.round(allowance() * 100) / 100; if (last?.hunkCost && !broken('hunk-search-key')) timing.laneBHunkCost = last.hunkCost; } /* (design/unit-bound.md) a worker's CPU per step, a killed one's from its last crumb */ if (process.env.LEAN_PHASE_CLOCK) console.error(`lean worker ${opts.unit} cpu ${Math.round(cpuSeen * 10) / 10} s reading ${Math.round(reading * 10) / 10} s programs ${last?.programs?.built ?? 0} parsed ${last?.programs?.parsed ?? 0} wall ${Math.round((Date.now() - started) / 100) / 10} s`); /* (lane hs-speed-units) a lane B worker's CPU and the part of it lean's reading of the types took */ if (last?.programs?.built > 0 || reading > 0) { const full = { programs: last?.programs?.built ?? null, files: last?.programs?.files ?? null, parsed: last?.programs?.parsed ?? null, cpuSeconds: Math.round(reading * 10) / 10, charged: broken('w9ee-reading-bound') ? 'the unit' : 'lean' }; const { cpuSeconds, ...fixed } = full; res.readings = broken('readings-seconds-record') ? full : fixed; if (timing) timing.readingsB = full; } if (!res.record) res.record = incompleteUnitRecord(opts, res.reason ?? 'worker returned no capture'); if (box.entry) res.sandboxList = box.entry(res.sandboxSpawned); delete res.sandboxSpawned; resolve(res); };
    const started = Date.now();
    let cpuSeen = 0, timedOut = 0, contention = 1, reading = 0;
    // (lane w9ee, design/w9ee-installed-spin.md) the CPU the worker spent building the project's type programs (lean's
    // reading of the types, common.mjs programReadings: the spec of the unit, the other side's reading) is lean's work,
    // shared by every unit of the file and not the unit's own: the allowance grows by it, as by a call's own bound, and
    // the record names it (readings). With the install linked one such program of n8n's cli took 10-13 s, before the
    // unit ran. LEAN_BREAK=w9ee-reading-bound: the reading is charged to the unit, as before
    const readingSeconds = () => (broken('w9ee-reading-bound') ? 0 : reading);
    const allowance = () => seconds * contention + timedOut * callMs / 1000 + readingSeconds(); // the bound for an idle core, stretched by the unit's measured CPU slowdown, plus the budget of every call that hit its own, plus lean's own reading of the types
    let held = null; // (lane m-speed, design/held-witness.md) the result the worker handed before an optional stage
    // (m-hard-ask, design/unit-share.md) the first pass's share: the unit ends at it once a hold says an input boundary
    // was passed with at least one input complete on both sides (or a witness held); before that, only its own bound
    const firstPass = firstPassSeconds !== null && firstPassSeconds < seconds && !broken('unit-share') ? firstPassSeconds : null;
    const shareTest = /^first-cut:(.+)$/.exec(process.env.LEAN_SHARE_TEST ?? '');
    const FIRST_WHY = 'first-pass share';
    // (the lead's ruling of 23 Nov) a witness held before its control (held-witness-first's hold: kind 'held-witness') is no
    // boundary: the share never ends a run during the control; the run ends at the share once the controlled witness is
    // held, or at its own bound of today. When the share passed during the control, the record says so (controlPastShare)
    const pendingWitness = () => !!held && held.kind === 'held-witness';
    let shareInControl = null;
    const boundaryHeld = () => !!held && !pendingWitness() && (held.drawsOnly || (held.partial && held.completed >= 1) || (!held.drawsOnly && !held.partial));
    const shareDue = () => (shareTest ? new RegExp(shareTest[1]).test(String(opts.unit)) : cpuSeen >= firstPass);
    const tryFirst = () => { if (firstPass === null || done) return; if (pendingWitness()) { if (shareInControl === null && shareDue()) shareInControl = cpuSeen; return; } if (!boundaryHeld()) return; if (shareDue() || shareInControl !== null) killAt(FIRST_WHY); };
    const testStop = process.env.LEAN_PHASE_KEEPS_TEST ?? ''; // (m-hard-ask) tests/phase-keeps.mjs's injected stop, off unless set
    const killAt = (why) => {
      if (testStop === 'no-bound') return; // (m-hard-ask, tests/phase-keeps.mjs) the test's run with no bound: only the worker's own fits decide
      try { child.kill('SIGKILL'); } catch { /* already gone */ }
      if (why === FIRST_WHY && held) { // (m-hard-ask, design/unit-share.md) the first pass's end: a held witness stands; a same asks
        const fp = { seconds: Math.round(firstPass * 10) / 10, phase: last?.phase ?? null, input: last?.input ?? null, cpuSeconds: Math.round(cpuSeen) };
        if (!held.drawsOnly && !held.partial) { end({ ...held, bound: { ...(held.bound ?? {}), firstPass: { ...fp, witness: true, ...(shareInControl !== null ? { controlPastShare: { shareSeconds: fp.seconds, cpuAtShare: Math.round(shareInControl * 10) / 10, cpuAtControlEnd: Math.round(cpuSeen * 10) / 10, seconds: Math.round((cpuSeen - shareInControl) * 10) / 10 } } : {}) } } }); return; }
        const K = held.partial ? held.completed : (held.bound?.budgetSkipped?.compared ?? held.bound?.states?.length ?? null), N = held.partial ? held.drawn : (held.bound?.budgetSkipped?.drawn ?? held.bound?.n ?? null);
        const floor = N === null ? null : comparedFloorOf(N), under = K !== null && floor !== null && K < floor;
        end({ verdict: 'ASK', kind: 'first-pass', unit: opts.unit, reason: `compared on ${K ?? '?'} of ${N ?? '?'} inputs in the first pass${under ? `, under the floor of ${floor}` : ''}; the search was not run: time (the first pass's share of ${fp.seconds} s of lane B per unit; ${held.partial ? 'the draws were cut at an input boundary' : 'the draws were complete'})`, bound: { ...(held.bound ?? {}), firstPass: { ...fp, completed: K, drawn: N, floor, draws: held.partial ? 'cut' : 'complete' } } });
        return;
      }
      const ask = ({ verdict: 'ASK', kind: 'spin-bound', unit: opts.unit, reason: `spin-bound: lane B passed its ${why} bound of ${seconds} s per unit (--unit-seconds${contention > 1 ? `, stretched ${contention.toFixed(2)} times by the measured CPU slowdown of a shared core` : ''}${timedOut ? `, plus ${timedOut} call(s) at their own ${callMs} ms bound` : ''}${readingSeconds() >= 0.5 ? `, plus ${Math.round(readingSeconds())} s of lean's own reading of the project's types` : ''}) after ${Math.round((Date.now() - started) / 1000)} s of wall time and ${Math.round(cpuSeen)} s of CPU time; the worker was killed at ${crumbOf(last)}`, bound: { unitSeconds: seconds, cpuSeconds: Math.round(cpuSeen), wallSeconds: Math.round((Date.now() - started) / 1000), killedAt: last, n: opts.n ?? 200, seed: opts.seed ?? 1, ms: opts.ms ?? 2000 } }); if (!broken('clock-cuts') && !broken('clock-cuts-all')) ask.bound.clockCuts = { killed: { bound: why, phase: last?.phase ?? null, input: last?.input ?? null, side: last?.side ?? null } }; // (m-hard-ask, design/clock-cuts.md) the kill at the unit's bound, the clock that ended the run
      if (why === 'CPU-time' && ask.bound.clockCuts && !broken('cpu-cut-inputs')) {
        if (lastCostFrame) ask.bound.clockCuts.killed.detail = cutDetail(lastCostFrame, cpuSeen);
        else if (!last) ask.bound.clockCuts.killed.detail = { phase: 'worker startup', completedInputs: 0, current: null, costliestCompleted: null };
      }
      if (held && held.drawsOnly && !broken('phase-keeps')) { const cut = { phase: last?.phase ?? null, input: last?.input ?? null, bound: why, unitSeconds: seconds, cpuSeconds: Math.round(cpuSeen), wallSeconds: Math.round((Date.now() - started) / 1000), words: ask.reason }; end({ ...held, reason: `draws only: the later phase ${cut.phase ?? 'past the draws'} did not finish (lane B's ${why} bound of ${seconds} s per unit, after ${cut.cpuSeconds} s of CPU time)${held.reason ? `; ${held.reason}` : ''}`, bound: { ...(held.bound ?? {}), laterPhaseCut: cut, ...(ask.bound.clockCuts ? { clockCuts: { ...(broken('same-keys') ? {} : held.bound?.clockCuts ?? {}), ...ask.bound.clockCuts } } : {}) } }); return; } if (held && held.partial && !broken('draws-cut')) { const floor = comparedFloorOf(held.drawn), cut = { completed: held.completed, drawn: held.drawn, floor, phase: last?.phase ?? null, input: last?.input ?? null, bound: why }; if (cut.completed >= floor && !broken('draws-cut-verdict')) { end({ verdict: 'PASS-bounded', unit: opts.unit, reason: `compared on ${cut.completed} of ${cut.drawn} inputs; the rest cut by lane B's ${why} bound of ${seconds} s per unit (at ${crumbOf(last)})`, bound: { ...ask.bound, ...(held.clockCuts && !broken('same-keys') ? { clockCuts: { ...held.clockCuts, ...(ask.bound.clockCuts ?? {}) } } : {}), drawsCut: cut, held: { drawsCut: true } } }); return; } end({ ...ask, reason: `${ask.reason}; ${cut.completed} of ${cut.drawn} inputs completed on both sides before the cut, none differing${broken('draws-cut-verdict') ? '' : ` (under the floor of ${floor})`}`, bound: { ...ask.bound, drawsCut: cut } }); return; } if (held && !held.drawsOnly && !held.partial && !broken('held-witness')) { end({ ...held, bound: { ...(held.bound ?? {}), stoppedPastWitness: ask.reason } }); return; } end(ask);
    };
    const wallGuard = () => setTimeout(() => killAt(psUnavailable ? 'wall-clock' : `far wall-clock guard (${FAR_GUARD} times the CPU-time)`), Math.max(0, allowance() * 1000 * (psUnavailable ? 1 : FAR_GUARD) - (Date.now() - started)));
    let timer = wallGuard();
    const cpuWatch = watchCpu(child.pid, seconds, { onSample: (cpu) => { cpuSeen = cpu; tryFirst(); }, onBound: (cpu) => { cpuSeen = cpu; killAt('CPU-time'); },
      onUnavailable: () => { clearTimeout(timer); timer = setTimeout(() => killAt('wall-clock'), Math.max(0, allowance() * 1000 - (Date.now() - started))); } });
    child.on('message', (m) => {
      if (done) return; // (lane da-speed) a message read after the end re-armed the wall guard and held the process open
      if (m && m.testGraph) { keepTestGraph(m); return; } // (lane m-merge-lean) the tests' graph the worker compiled, never part of the verdict
      if (m && m.held) { held = m.held.withdrawn ? null : m.held; tryFirst(); return; } // (m-hard-ask, design/phase-keeps.md) a hold a later phase withdrew (it saw the sides differ) leaves nothing held // (lane m-speed, design/held-witness.md) the result the worker holds before an optional stage
      // (m-hard-ask, tests/phase-keeps.mjs) the test's injected stop: the worker is ended as lane B's bound ends it (killAt),
      // at the first crumb of a named phase (stop-at:<phase>) or once a later phase saw the two sides differ
      // (stop-after-difference), so the phase of the kill is a fact of the run, never a number of seconds that fit
      if (m?.cpuInput) lastCostFrame = m.cpuInput;
      if (m && m.crumb && testStop && ((testStop === 'stop-after-difference' && m.crumb.seen) || testStop === `stop-at:${m.crumb.phase}` || testStop === `stop-at:${m.crumb.phase}@${m.crumb.input}`)) { last = m.crumb; killAt(`test stop (LEAN_PHASE_KEEPS_TEST=${testStop})`); return; }
      if (m && m.crumb) { last = m.crumb; const c = Number(m.crumb.contention) || 1, r = Number(m.crumb.reading) || 0; if (m.crumb.timedOut > timedOut || c !== contention || r > reading) { timedOut = Math.max(timedOut, m.crumb.timedOut || 0); contention = c; reading = Math.max(reading, r); const w = cpuWatched.get(child.pid); if (w) w.bound = allowance(); clearTimeout(timer); timer = wallGuard(); } return; }
      if (!m || !Object.hasOwn(m, 'result')) return;
      if (m.drained && guarded) { done = true; clearTimeout(timer); cpuWatch.stop(); Object.assign(crumb, { phase: last?.phase ?? crumb.phase, input: last?.input ?? null, loading: last?.loading ?? null }); return; } // the child's event loop drained before a verdict: the caller's loop drains as the in-process run's did, and its guard names what was pending
      end(m.result);
    });
    child.on('error', (e) => end({ verdict: 'ASK', unit: opts.unit, reason: `harness: the lane B worker failed to start: ${String(e && e.message).slice(0, 200)}` }));
    // (lane da-speed) settled at 'close', after the IPC channel has given up every message: a parent busy with another
    // unit's work in-process (pr.mjs's pool) read the child's exit before its verdict, and the unit was ASK 'exited before a verdict'
    // (lane m-speed, design/memory-stop.md) a worker the engine stopped at its heap limit (SIGABRT with V8's 'Allocation failed
    // - JavaScript heap out of memory') is named so, never an exit before a verdict. LEAN_BREAK=memory-stop: as before
    const memoryWords = (signal) => (!broken('memory-stop') && signal === 'SIGABRT' && RUNTIME_MESSAGES.heapExhausted.test(said) ? `stopped on memory: the lane B worker passed its heap limit (${(said.split('\n').find((l) => RUNTIME_MESSAGES.fatalLine.test(l)) ?? '').trim().slice(0, 200)}); pending: ${crumbOf(last)}` : null);
    child.on(broken('da-speed-unit-pool') ? 'exit' : 'close', (code, signal) => end({ verdict: 'ASK', unit: opts.unit, reason: memoryWords(signal) ?? `harness: the lane B worker exited (${signal ?? `code ${code}`}) before a verdict; pending: ${crumbOf(last)}${lastWords(said)}` }));
    child.send({ opts: { ...rest, unitSeconds: broken('worker-unit-seconds') ? undefined : seconds, boundSeconds: seconds, sandboxList: undefined, ...(box.spawn ? { sandboxSpawn: box.spawn } : {}) } }); // unitSeconds: the unit's seconds the shares inside the worker are taken of (the lead, 2026-11-04: before, the worker read the 120 s default whatever --unit-seconds said; LEAN_BREAK=worker-unit-seconds); boundSeconds: the unit's CPU bound this parent enforces, for the stages that take a share of it (programs.mjs maxCpuMs)
  });
  return unitSlot ? unitSlot.away(run) : run; // the worker is forked already: the slot is free while it runs
}
// a WITNESS names the same-file callees it may have come through (callees.mjs): `through` on each witness, and
// `where.cause = 'callee'` when the unit's own text is equal on both sides
// a unit run outside runPairInProcess, the new unit's runner child (exec/new-unit.mjs, lane w9bb): an error its code lets
// escape after it returned (a fire-and-forget promise that rejects) is the unit's, a late-error record, as in a paired run;
// before, the child's late hooks took it for lean's own and exited 1 (`candidate runner exited 1: `, n8n#41805's
// recover, whose swapped await left the recovery promise unawaited). LEAN_BREAK=w9bb-runner-late-errors: not counted
export async function inUnitRun(f) { const on = !broken('w9bb-runner-late-errors'); if (on) runsInFlight++; try { return await f(); } finally { if (on) runsInFlight--; unitsRan++; } }
// (m-hard-ask, design/realm-guard.md) a unit's run against the host realm's true state: a realm an earlier unit of this process
// changed runs no unit (ASK); a change the unit makes is the unit's (realmResult)
// (lane h28-ask, aid) the realm's ASK names what the run itself answered before it (its verdict and words, the
// environment programs' own ASK): a witness or a failed step the realm's words would hide. LEAN_BREAK=realm-words-sightings: none
const ownAnswer = (r) => (!MEASURE_SEARCH || broken('realm-words-sightings') ? '' : // (the lead, 28 Nov) under the measuring setting alone
  `; the run's own answer: ${r.verdict}${r.reason ? ': ' + String(r.reason).slice(0, 200) : ''}${r.bound?.environmentPrograms?.ask ? '; environment programs: ' + String(r.bound.environmentPrograms.ask).slice(0, 200) : ''}`);
export function realmResult(r) {
  const hr = realmEnd(); if (!hr || !r || typeof r !== 'object') return r;
  const bound = { ...(r.bound && typeof r.bound === 'object' ? r.bound : {}), hostRealm: hr.key };
  // a unit already ASK (another rule's word, the witness control's "differs from itself") keeps its words, the key beside
  // (the lead's ruling 2 of 22 Nov) a WITNESS whose sides only ADDED members (nothing replaced, removed or frozen: each
  // addition taken away at its input's end, so each side ran each input from the true state, its exact replay too: the
  // same guards) stands: the difference was shown on the same realm state; the key names what each side added. A SAME
  // answer with additions that differ stays ASK. LEAN_BREAK=realm-witness-stands: ASK, as before the ruling
  const keep = r.verdict === 'ASK' || (r.verdict === 'WITNESS' && !hr.worst && !broken('realm-witness-stands'));
  return hr.ask && !keep ? { ...r, verdict: 'ASK', kind: 'host-realm-changed', reason: hr.words + ownAnswer(r), hostRealm: hr.key, bound } : { ...r, hostRealm: hr.key, bound };
}
export const realmRefused = (opts) => { const pre = realmStart(); return pre ? { verdict: 'ASK', kind: 'host-realm-changed', unit: opts.unit, reason: `host realm changed before this unit: ${pre} change(s) an earlier unit of this process made to builtins of lean's own realm; no unit runs in a changed realm`, bound: { hostRealm: { changes: [], total: pre, verdict: 'ASK: the realm was changed before the unit' } } } : null; };
export async function runPairInProcess(opts) { { const refused = realmRefused(opts); if (refused) return refused; } runsInFlight++; let r = null; traceStart(); phaseReset();
  cutInputs = costListener && !broken('cpu-cut-inputs') ? { phase: 'input preparation', env: null, current: null, completedInputs: 0, costliestCompleted: null } : null;
  crumb.hunkCost = null; const own0 = process.cpuUsage(); try { r = realmResult(await runPairConfigs(opts)); { const u = process.cpuUsage(own0); crumb.ownCpuSeconds = Math.round((u.user + u.system) / 1e4) / 100; tellCrumb(); } /* (design/unit-bound.md) the last snapshot of the worker's CPU per step, told on a crumb: never in the record */ /* (design/unit-bound.md) the worker's CPU per step */ if (r && typeof r === 'object' && !RUN_SETTINGS.hostRealmClosed && settingsOn()) { r.hostRealmOpen = true; if (r.bound && typeof r.bound === 'object') r.bound.hostRealmOpen = true; } return r; } /* (m-hard-ask, design/run-settings.md) a unit run where the host realm is open says so */ catch (e) { const hr = realmEnd(); if (hr && hr.ask) return (r = { verdict: 'ASK', kind: 'host-realm-changed', unit: opts.unit, reason: hr.words + "; lean's own code then failed: " + String(e && e.message || e).slice(0, 160), hostRealm: hr.key, bound: { hostRealm: hr.key } }); throw e; } /* (m-hard-ask, design/realm-guard.md) a run that broke lean's own code after its realm was changed says so */ finally { runsInFlight--; unitsRan++; traceEnd(opts.unit, r?.verdict ?? null); } } // a unit run in flight: the late hooks record what escapes it
// (lane m-envload, the lead's word of 24 Nov, design/env-draw.md) after the first assignment under which every load ends, lean ALSO
// loads under every other value the code compares the variable with (each tied literal, an alternative of a plain pattern, the
// bound a number is tested against and the value past it) within ENV_DRAW_CANDIDATES configurations, and runs the unit's inputs
// under each configuration whose loads end on both sides, while the unit's time lasts. A found difference under any of them is the
// row (it names the configuration and where the value came from); a configuration whose load ends on one side alone is a
// difference of the two loads; one that ends on both sides is not compared and does not open the row; a bounded pass names the
// configurations it compared, and a tied value no input loaded under (past the bound, or the time ended) opens it, its why naming
// the variable and the values. LEAN_BREAK=env-configs: the first assignment only, as before
async function runPairConfigs(opts) {
  // the unit's bound is CPU time (design/w9cx-cpu-bounds.md) and covers the first run and every configuration together: the time spent is this process's CPU since before the first run
  const c0 = process.cpuUsage(), cpuMs = () => { const u = process.cpuUsage(c0); return (u.user + u.system) / 1000; };
  const first = await runPairInFlight(opts);
  const d = first && first.envDrawn;
  if (opts.envConfig || !d || broken('env-configs') || !/^PASS/.test(first.verdict ?? '')) return first;
  // opts.configStepMs: a test seam (as the injected clock cut is): every run counts as this many ms of the unit's time instead of its own
  const step = Number(opts.configStepMs) > 0 ? Number(opts.configStepMs) : 0;
  const budget = unitSecondsValue(opts.unitSeconds) * 1000, tied = d.tied ?? [];
  let ran = 1; const spent = () => (step ? ran * step : cpuMs());
  const compared = [{ draws: d.draws, sources: d.sources, verdict: first.verdict, inputs: first.bound?.sameArgument?.compared ?? null, base: true }], not = [];
  let last = step || cpuMs(); // the first run's cost: a configuration costs about as much
  const say = (draws) => Object.entries(draws).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(', ');
  for (let i = 0; i < tied.length; i++) {
    const c = tied[i], at = { name: c.name, value: c.value, source: c.source };
    if (i >= ENV_DRAW_CANDIDATES - 1) { not.push({ ...at, why: `past the bound of ${ENV_DRAW_CANDIDATES} configurations` }); continue; }
    if (spent() + last > budget) { not.push({ ...at, why: `the unit's time ended (${Math.round(spent() / 100) / 10} s of its ${budget / 1000} s used by ${compared.length} configuration${compared.length === 1 ? '' : 's'}, the next would take about ${Math.round(last / 100) / 10} s)` }); continue; }
    const t1 = cpuMs(), cfg = { draws: { ...d.draws, [c.name]: c.value }, sources: { ...d.sources, [c.name]: c.source }, forms: d.forms };
    const r = await runPairInFlight({ ...opts, envConfig: cfg });
    last = step || cpuMs() - t1; ran++;
    const found = (why) => { Object.assign(r.envDrawn, { firstAssignment: d.draws, configurationsCompared: compared }); r.reason = [r.reason, `${why} under the configuration ${c.name}=${JSON.stringify(c.value)} (${c.source}), a value lean compared after the first assignment (${say(d.draws)}), under which the unit passed`].filter(Boolean).join('; '); return r; };
    // a load that ends on both sides is checked first: the unit would run on what the load defined before the stop (w9ep rule 6), a state the program never reaches, and a witness from it would be a difference no run can have
    if (r.record?.loadEnded) { not.push({ ...at, why: 'its load ends on both sides' }); continue; }
    if (r.verdict === 'WITNESS') return found('found');
    if (r.verdict === 'ASK' && /load failed/.test(r.reason ?? '')) return found('a difference of the two loads');
    if (/^PASS/.test(r.verdict ?? '')) { compared.push({ draws: cfg.draws, sources: cfg.sources, verdict: r.verdict, inputs: r.bound?.sameArgument?.compared ?? null }); continue; }
    not.push({ ...at, why: `its run ended ${r.verdict}: ${String(r.reason ?? '').slice(0, 80)}` });
  }
  const open = not.filter((x) => !/both sides/.test(x.why));
  Object.assign(d, { configurations: compared, notCompared: not, complete: open.length === 0 });
  first.reason = [first.reason, `environment configurations compared (${compared.length}): ${compared.map((x) => `${say(x.draws)} [${x.inputs ?? '?'} inputs]`).join('; ')}`, ...(not.length ? [`not compared: ${not.map((x) => `${x.name}=${JSON.stringify(x.value)} (${x.why})`).join('; ')}`] : []), ...(open.length ? [`the row is open: ${open.length} of the ${d.tiedHeld ?? tied.length} values the code compares the drawn variables with were not compared`] : [])].join('; ');
  return first;
}
async function runPairInFlight(opts) {
  readLoadFactor();
  realPaths.clear(); relatives.clear(); // (lane hs-unit-load) the loader's disk answers are one unit run's
  if (opts.parentAs) registerSide(opts.parent, opts.parentAs); if (opts.candidateAs) registerSide(opts.candidate, opts.candidateAs); // (lane w9g11) the real file each side's copy stands for, in this process (the worker's too: the options travel) // the machine's share of a core for this unit: the wall allowance of every in-process watchdog
  fieldsProject = opts.project ?? true; // the emit mode every file of this run compiles with (compileWithSites)
  rateSamples.length = 0; sampleContention(); tellCrumb(); // this unit's CPU slowdown against the suite's idle-core baseline, re-sampled at every input: the process that holds the bound stretches it
  if (netMode() === 'deny') denyNetwork({ side: () => crumb.side }); // the network-denied mode (net-deny.mjs): once per process, before the unit's code loads
  const deniedFrom = deniedAttempts().length; // this unit's refused attempts are the ones made from here on
  if (opts.sandboxSpawn) guardSpawn(opts.sandboxSpawn); // the programs the project's list allows (sandbox-list.mjs), once per process, before the unit's code loads
  const spawnFrom = spawnRefusals().length;
  const owner = enclosingUnitName(opts.candidate, opts.unit);
  if (owner) return { ...await runPairInFlight({ ...opts, unit: owner }), unit: opts.unit, 'covered-by': owner };
  const unitRecord = { schema: 'witness-record/v2', version: 2, invocation: { kind: 'unit' }, unit: opts.unit, seed: opts.seed ?? 1, leanHead: opts.recordHead ?? 'unknown', drawDomain: { parameters: [], status: 'not recorded', reason: 'input plan not reached' }, draws: [], reach: { status: 'not recorded', reason: 'sandbox statement markers retain only current/completed sites; no per-line visit accumulator or diff bitmap' } };
  beginUnitRecord(unitRecord);
  let res; const runEndsStore = { compared: 0, ends: new Map() };
  try { res = annotateWitness(await withPairNames(opts.parent, opts.candidate, opts.candidateAs, () => runPairOnce({ ...opts, unitRecord, runEndsStore })), opts.parent, opts.candidate, opts.unit); }
  finally { finishUnitRecord(unitRecord); }
  if (res?.bound && typeof res.bound === 'object' && runEndsStore.compared && !broken('run-ends')) res.bound = { ...res.bound, runEnds: { ...runEndsOf(runEndsStore), ...(runEndsStore.quiet ? { quiet: runEndsOf(runEndsStore.quiet) } : {}) }, ...(runEndsStore.quietPass ? { quietPass: runEndsStore.quietPass } : {}) }; // (lane m-loadfail, design/run-ends.md) beside the reach key, read by no verdict
  // (lane m-merge-lean, the lead's ruling of 23 Nov) a unit run on what a load that ended under lean's world defined: its
  // row says so (runPairOnce mountSides: unitRecord.loadEnded), so every such row can be counted
  if (unitRecord.loadEnded) { const e = Object.values(unitRecord.loadEnded)[0]; res.loadEnded = unitRecord.loadEnded; res.reason = [res.reason, `the module's load ended under lean's world on both sides (${e.error}); the unit ran on what the load defined before it`].filter(Boolean).join('; '); }
  // (lane m-envload, design/env-draw.md) a unit run after lean drew an environment value for a module whose load stopped without it: the row says which value, for which name
  if (unitRecord.envDrawn) {
    res.envDrawn = unitRecord.envDrawn; res.reason = [res.reason, drawnWords({ draws: new Map(Object.entries(unitRecord.envDrawn.draws)), sources: new Map(Object.entries(unitRecord.envDrawn.sources ?? {})) })].filter(Boolean).join('; ');
  }
  if (networkDenied()) unitRecord.sandbox = res.sandbox ?? sandboxEntry(deniedFrom); // the mode, what holds it, and every connection or lookup it refused, with the side that made it; a unit run in another process (new-unit.mjs) brings that process's entry
  if (opts.sandboxSpawn) res.sandboxSpawned = spawnRefusals().slice(spawnFrom); // the programs this unit's code tried and the list refused; the parent adds them to the list's rows
  res.record = unitRecord; // one home: lane B's result; check.mjs and pr.mjs pass it to the certificate
  for (const w of res.witnesses ?? []) if (!w.record) w.record = { schema: 'witness-record/v2', version: 2, seed: unitRecord.seed, leanHead: unitRecord.leanHead, invocation: { kind: 'unrecorded' }, unrecorded: [{ site: 'runPairInFlight: non-single-call witness', reason: 'program/sequence initialization and command arguments not captured at this output boundary' }] };
  const ud = res?.bound?.undriven; if (ud && ['PASS-bounded', 'PASS-decided'].includes(res.verdict)) { res.verdict = 'ASK'; res.kind = 'callback-undriven'; res.reason = `callback-undriven: on ${ud.inputs} input(s) a function the unit handed out could not be driven (${ud.first.reasons.join('; ')}, first at input ${ud.first.input}); an undriven callback is undecided, never a difference`; } // no rung found a WITNESS: the gap is the verdict's (design/callbacks.md)
  for (const witness of res.witnesses ?? []) {
    if (witness.where?.lines || !witness.parent || !witness.candidate) continue;
    const a = witness.parent, b = witness.candidate;
    if (JSON.stringify(a.threw) !== JSON.stringify(b.threw) && (a.site || b.site)) {
      witness.where.lines = { kind: 'completion', parent: siteLines(a.site), candidate: siteLines(b.site) };
      continue;
    }
    if (a.trace && b.trace && JSON.stringify(a.trace) !== JSON.stringify(b.trace)) {
      witness.where.lines = firstDifference({ trace: a.trace }, { trace: b.trace }).lines;
    }
  }
  for (const witness of res.witnesses ?? []) {
    observedSides(witness);
    if (witness.where?.admittedBy) {
      const where = witness.where, domain = where.admittedBy === 'parent' ? 'old' : 'new';
      const value = side => {
        const v = where[side];
        if (where.field !== 'outcome' || !v || !Object.hasOwn(v, 'returned')) return sideText(v);
        if (v.returned?.$negativeZero === true) return '-0';
        if (v.returned?.$nan === true) return 'NaN';
        return sideText(v.returned);
      };
      const count = res.bound.declarationInputs.jointAgreed;
      where.statement = `On an input that only the ${domain} declaration admits, old gives ${value('parent')} and new gives ${value('candidate')}. The two agreed on ${count} inputs admitted by both declarations.`;
    }
  }
  const fe = res?.bound?.frontEnd; if (fe && fe.layers) fe.layers = { ...fe.layers, tree: { verdict: res.verdict, ...fe.layers.tree } }; // the tree layer's verdict is lane B's; the styles layer keeps its own
  if (unitRecord.envDrawn) { // (lane m-envload) after the witnesses carry their records
    // the input search may set a drawn variable to another value of its own (a literal of the program): a witness says the value its input loaded under when that is not the drawn one, from the witness record's own load events
    const under = {}; for (const e of res.witnesses?.[0]?.record?.sides?.parent?.events ?? []) { const key = e.path === 'module:process.env' ? e.args?.v?.[0]?.v : null; if (typeof key === 'string' && e.phase === 'load' && e.op === 'get' && Object.hasOwn(unitRecord.envDrawn.draws, key) && typeof e.outcome?.value?.v === 'string') under[key] = e.outcome.value.v; }
    const apart = Object.entries(under).filter(([k, v]) => v !== unitRecord.envDrawn.draws[k]);
    if (apart.length) { res.envDrawn.witnessLoadedUnder = under; res.reason += `; the witnessed input loaded under ${apart.map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(', ')}, a value the input search set`; }
  }
  return res;
}
// the --values flag: a path, `none` for no values file, absent for the nearest `.lean/values.json` above the candidate
export const valuesOpt = (v) => (v === undefined ? undefined : v === 'none' ? null : v);
// the depth --deep states: true or a bare flag is one level; a number k is k levels; anything else is a tree of names
export const deepDepth = (deep) => (deep === true ? 1 : Number.isInteger(Number(deep)) && Number(deep) > 0 ? Number(deep) : 0);
const componentsText = (k) => (k > 0 ? `same-package function components rendered ${k === 1 ? 'one level down' : `${k} levels down`} on their own hook frames, top down where their elements are placed, each useContext read from the nearest provider element above it (--deep${k === 1 ? '' : '=' + k})` : 'a tree of names: a component tag is its name and props');
// the layers of a rendered unit's certificate (design/ui-layers.md): the tree, to the stated depth with its context, and
// the resolved styles; each with its assumptions; what neither layer observes is named
function layersOf(styles) {
  const layers = { styles: null, notObserved: 'pixels, layout, the committed DOM, the accessibility tree; styles beyond the pinned utilities' };
  Object.defineProperty(layers, 'tree', { enumerable: true, get: () => ({
    depth: deepMode.depth, components: componentsText(deepMode.depth),
    rendered: [...deepLog.rendered].map(([name, depth]) => ({ component: name, depth })),
    handles: [...deepLog.handles].map(([name, why]) => ({ component: name, why })),
    contexts: [...deepLog.contexts.values()],
    assumptions: deepMode.depth > 0 ? ['a component renders where its element is placed, after its owner returned, top down (React\'s order); its hook frame is keyed by that place', `components deeper than ${deepMode.depth} level(s) are handles: their name and props are observed, never their output`, 'a package component is a handle: its children are rendered in place, as if it passed them through, and it provides no context', `useContext: ${contextRow()?.effect ?? 'the nearest provider above the frame'}`, 'a rendered child\'s effects run once with the mount of the one-render observation; the command sequences re-run the unit\'s own effects only'] : ['a component tag is its name and props; no child is rendered', `useContext at the unit's root: ${contextRow()?.effect ?? 'the outside value'}`],
  }) });
  Object.defineProperty(layers, 'styles', { enumerable: true, get: () => styles.result() });
  return layers;
}
// (lane hs-state, design/hs-state-later-steps.md) the texts the platform's JSON parser admits (fake.mjs JSON_TEXTS), met by
// a unit that hands a value to `JSON.parse` in its body or a function nested in it (a message handler it stores): a drawn
// word is no JSON text, so the parse throws and nothing after it runs, as a drawn word is no URL (spec.mjs URL_STRINGS).
// They join the unit's strings; and the member the parser reads (`JSON.parse(event.data)`: data), as a date parser's
// leaves take its strings (spec.mjs parsedLeaves), takes a JSON text on a drawn read of that member (fake.mjs drawn).
// parsedJsonKeys: the members' names, '*' for a value read through no member; null when the unit calls no JSON.parse.
// LEAN_BREAK=hs-state-json-texts: no such string, no such leaf
function parsedJsonKeys(file, unit) {
  try {
    const sf = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, /x$/.test(file) ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const u = topLevelFunctions(sf).get(unit); const node = u && (u.fn ?? u.node); if (!node) return null;
    let keys = null;
    const walk = (n) => {
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'parse' && ts.isIdentifier(n.expression.expression) && n.expression.expression.text === 'JSON') {
        keys ??= [];
        let a = n.arguments[0]; while (a && (ts.isParenthesizedExpression(a) || ts.isAsExpression(a) || ts.isNonNullExpression(a))) a = a.expression;
        keys.push(a && ts.isPropertyAccessExpression(a) ? a.name.text : a && ts.isElementAccessExpression(a) && ts.isStringLiteralLike(a.argumentExpression) ? a.argumentExpression.text : '*');
      }
      ts.forEachChild(n, walk);
    };
    walk(node);
    return keys;
  } catch { return null; }
}
// the inputs of a unit: its spec (shaped by what both versions read), the enumerated small heaps, and the i-th draw on
// one side's environment (a heap builder first, then the seeded generator with its sharing); each side draws its own
// copy, so a replay draws input i on a fresh environment seeded as that side's was and gets the input both runs started from
// `values`: the project's values file (a path; null for none; undefined: the nearest `.lean/values.json` above the candidate)
export function inputPlan(parent, candidate, unit, { project = true, seed = 1, values = undefined, aliases = [] } = {}) {
  const vfile = values === undefined ? findValues(candidate) : values;
  const indexMembers = broken('typed-index-member') ? null : [];
  const replyUses = broken('guarded-call-answer') ? null : [];
  const spec = specOf(candidate, unit, { project, usageFrom: parent, indexMembers, replyUses, values: vfile ? readValues(vfile) : null }); // the inputs are shaped by what both versions read and compare against (usage.mjs), and the values the project lists come first
  attachFixtures(spec, [candidate, parent, ...aliases], unit, { project }); // (lane hs-fixture-inputs) the literal values the package's tests and fixture files hold, as draw options (fixtures.mjs)
  if (!broken('hs-state-json-texts')) { const parsedBy = [parent, candidate].map((f) => parsedJsonKeys(f, unit)); if (parsedBy.some(Boolean)) { for (const v of JSON_TEXTS) if (!spec.strings.includes(v)) spec.strings.push(v); Object.defineProperty(spec, 'jsonKeys', { value: [...new Set(parsedBy.flat().filter((k) => k && k !== '*'))], enumerable: false }); } } // (lane hs-state) a unit that parses JSON meets JSON texts (parsedJsonKeys)
  if (indexMembers?.length) {
    const previous = [];
    try {
      const old = specOf(parent, unit, { project, indexMembers: previous });
      pairIndexReads(indexMembers, previous, spec.defs, old.defs);
    } catch { /* An unavailable parent declaration gives no paired index evidence. */ }
  }
  const heaps = enumerateHeaps(spec, 2, seed); // the small heaps of the unit's record shapes, enumerated once; a builder makes a fresh copy per side
  spec.walkFrom = heaps.builders.length; // the generated inputs walk the compared boundaries from the first one after the enumerated heaps
  const signature = broken('hs-signature-pair') ? null : sideSignature(parent, candidate, unit, { project, candidateDeclaration: spec.declared }); // (lane hs-signature-pair) the parent's arguments by name when the declarations differ
  return { spec, heaps, signature, replyUses: signature ? null : replyUses, draw: (i, env) => { const drawn = i < heaps.builders.length ? heaps.builders[i](env) : aliasInputs(inputsFor(spec, seed, i, env), spec, seed, i); const inputs = signature?.domain ? signature.domain.draw(drawn, i) : drawn; enterWorld(env, spec, i, inputs); return inputs; } }; // a full-world input after the draw (fake.mjs enterWorld)
}
// (lane hs-signature-pair, design/hs-signature-pair.md) the two declarations' parameter lists, read as written, and the
// parent's arguments derived from the candidate's by name (gen.mjs signatureMap); null when the lists agree. A parameter
// the parent alone declares (or a key only its pattern reads) is drawn by the parent's own declared type: the parent's
// spec as declared (not shaped by reads: spec.mjs merges the other version's reads by position, which a changed list
// shifts, and a shaped spec no longer marks an unresolved name). A required one whose type is a name the
// program cannot resolve, or a parent spec lean cannot read, leaves the map not total: the parent takes the candidate's
// arguments by position as before, and the record says why
const paramForms = (file, unit) => {
  const sf = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, /x$/.test(file) ? ts.ScriptKind.TSX : /\.[cm]?jsx?$/.test(file) ? ts.ScriptKind.JS : ts.ScriptKind.TS);
  const u = unitNamed(sf, unit); if (!u) return null;
  return [...u.params].map((p) => ({ name: ts.isIdentifier(p.name) ? p.name.text : null, keys: ts.isObjectBindingPattern(p.name) ? p.name.elements.map((e) => (e.propertyName ?? e.name).getText(sf)) : null, optional: !!p.questionToken || !!p.initializer, rest: !!p.dotDotDotToken, type: p.type ? p.type.getText(sf) : null, text: p.name.getText(sf) }));
};
function sideSignature(parent, candidate, unit, { project, candidateDeclaration }) {
  let sig, P, C; try { P = paramForms(parent, unit); C = paramForms(candidate, unit); sig = P && C ? signatureMap(P, C) : null; } catch { return null; }
  if (!sig || !sig.total || !sig.map.some((m) => m.drawn || m.keys)) return sig;
  let ps = null; try { ps = specOf(parent, unit, { project }); } catch (e) { return { ...sig, total: false, why: `the parent's declaration could not be read: ${String(e && e.message).slice(0, 120)}` }; }
  if (!broken('common-domain') && !broken('one-argument') && !broken('drawn-apart') && candidateDeclaration) {
    const domain = positionalDomain(P, C, sig, ps.declared, candidateDeclaration);
    if (domain) {
      const map = sig.map.map((m, i) => ({ param: m.param, optional: m.optional, from: i, by: 'common positional domain' }));
      return Object.defineProperty({ ...sig, map, dropped: [], typesAgree: false }, 'domain', { value: domain });
    }
  }
  const undrawable = sig.map.filter((m, k) => m.drawn && !m.optional && (!ps.params[k] || ps.params[k].spec?.unresolved)).map((m) => m.param);
  if (undrawable.length) return { ...sig, total: false, why: `the parent alone declares ${undrawable.map((x) => `\`${x}\``).join(', ')} with no type lean can draw` };
  return Object.defineProperty(sig, 'spec', { value: ps, enumerable: false }); // the parent's spec stays out of the record
}
// the record of the map (bound.signature): per parent parameter where its value comes from
const signatureRecord = (sig) => ({ total: sig.total, ...(sig.why ? { why: sig.why } : {}), typesAgree: sig.typesAgree, parameters: sig.map.map((m) => ({ parent: m.param, ...(m.from !== null ? { from: m.from, by: m.by } : { drawn: "the parent's declared type" }), ...(m.keys ? { keysDrawn: m.keys } : {}) })), ...(sig.dropped.length ? { candidateOnly: sig.dropped } : {}), comparison: sig.domain ? 'same arguments by position under both declarations' : sig.total ? 'the candidate\'s draw on the candidate; the parent\'s arguments derived from it by name' : 'the candidate\'s draw on both sides by position (no total map)' });
// ----- the module unit (common.mjs MODULE_UNIT, design/module-unit.md) -----
// Its call is the module's evaluation, as the loader runs it for every unit (the world answers with handles while a module
// loads); input i is the environment's seed (the clock, random), the same on both sides. The observation: the outcome (the
// module loaded, or what it threw), the requests in init order, the work it armed (recorded, never fired), its exports by
// key and its own bindings by name (common.mjs moduleStatements `declares`). A binding only one side declares is no
// observation (only the units read it, each checked as its own unit); a function value is its handle, never its text.
// The witness names the statement on each side: the statement whose mark (compileWithSites) was the last entered before
// the first differing request, armed work or thrown value; for a binding or an export key, the last top-level statement
// that writes it.
const moduleSideOf = (file) => {
  const sf = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const statements = moduleStatements(sf).map((m) => {
    const start = m.node.getStart(sf), site = { file: path.resolve(file), start: sf.getLineAndCharacterOfPosition(start).line + 1, end: sf.getLineAndCharacterOfPosition(m.node.end - 1).line + 1 };
    return { ...m, site: Object.defineProperty(site, 'text', { value: sf.text.slice(start, m.node.end).slice(0, 200) }) };
  });
  return { file: path.resolve(file), statements };
};
// (lane p-silent, design/static-field-load.md) a class's static fields are set when the class is defined, at the module's
// evaluation (ci/ledger.mjs staticOwner routes their edits to the module unit), while the class itself renders as its
// handle: each class the module binds or exports gives its own data properties (not its methods, not `length`, `name`,
// `prototype`), rendered, by the binding's or export's name. None: no class holds one. LEAN_BREAK=static-field-observed
const CLASS_OWN = new Set(['length', 'name', 'prototype']);
function classStatics(getters, exportsObj, read) {
  if (broken('static-field-observed')) return null;
  const out = {};
  const take = (name, get) => {
    let v; try { v = get(); } catch { return; }
    if (typeof v !== 'function' || v.__isFake === true) return;
    let cls = false; try { cls = /^class\b/.test(Function.prototype.toString.call(v)); } catch { /* a proxy: no class text */ }
    if (!cls) return;
    const own = {};
    for (const k of Object.getOwnPropertyNames(v).sort()) {
      if (CLASS_OWN.has(k)) continue;
      const d = Object.getOwnPropertyDescriptor(v, k);
      if (!d || !Object.hasOwn(d, 'value') || typeof d.value === 'function') continue;
      own[k] = read(() => d.value);
    }
    if (Object.keys(own).length) out[name] = own;
  };
  for (const k of Object.keys(getters).sort()) take(k, getters[k]);
  if (exportsObj && (typeof exportsObj === 'object' || typeof exportsObj === 'function')) for (const k of Object.keys(exportsObj).filter((x) => !x.startsWith('__lean')).sort()) if (!Object.hasOwn(out, k)) take(k, () => exportsObj[k]);
  return Object.keys(out).length ? out : null;
}
async function observeModule(side, i, seed, ms, root, vary = false, who = null, choices = null) {
  await warmCompile(side, root, who); // the import graph compiled once, outside this input's bound
  const env = new Environment(seed * 7919 + i); env.choices = choices; env.wholeLoad = true;
  if (vary) { env.replaySalt = 0x2d1f5a5a; env.replayRng = makeRng(((seed * 7919 + i) ^ 0x2d1f5a5a) >>> 0); } // (design/witness-replay.md) the replay's clock and Math.random moved // (design/load-trace-guard.md) the observation is the load: the load's own count guard
  env.loadCoercions = []; // (lane m-tail-proof, design/load-coercions.md) the handles the load coerced, with lean's primitive
  const box = sandbox(env, root);
  const marks = []; let bindings = null;
  env.siteState.enter = (f, index, b) => { if (f !== side.file) return; marks.push({ index, trace: env.trace.length, pending: env.pending.length }); if (b) bindings = b; };
  const nests = new Set(); env.siteState.nest = (f, line) => { if (f === side.file) nests.add(line); }; // (design/module-statement-count.md) the nested statements this load entered, by first line
  let outcome, exportsObj = null, ownFailure = false; // ownFailure: the load ended in the program's own failure (a top-level throw with no call into lean's world before it)
  lateErrors.length = 0; lateKeep.during = 0;
  // (lane hs-new-code, design/hs-new-code.md) the load keeps a top-level throw of the unit's own module on the environment
  // (env.loadThrew, lane w9ep keepThrow) and returns the bindings it reached: the evaluation's outcome is that throw.
  // LEAN_BREAK=hs-module-throw: the kept throw unread, every such evaluation 'evaluated'
  if (cutInputs?.current) { noteCutSide(env, null, who); costListener(costFrame()); }
  try { exportsObj = guardedCall(env, () => box.load(side.file), ms); outcome = env.loadThrew && !broken('hs-module-throw') ? { threw: render(env.loadThrew.error) } : { returned: 'evaluated' }; }
  catch (e) {
    if (e instanceof CallTimeout || isTimeout(e)) { callTimedOut(); return describeTimeout({ harness: 'timeout' }, env, e); }
    if (e instanceof BudgetError) return { harness: `budget: ${e.message}` };
    if (harnessStop(e)) return { harness: String(e && e.message).slice(0, 200) };
    if (e && (e instanceof RangeError || e.name === 'RangeError') && /call stack/i.test(String(e.message))) return { harness: 'stack overflow' };
    outcome = { threw: render(e) }; ownFailure = !!(e && e.ownThrow) && !broken('module-statement-count');
  }
  if (env.loadThrew && !broken('hs-module-throw') && !broken('module-statement-count') && env.loadThrew.error?.ownThrow) ownFailure = true; // the kept top-level throw of the unit's own module
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r)); // a load-time continuation settles (or fails) now, inside this side
  // (lane m-loadfail) the module's own top-level await rejected with no call into lean's world before it (loadInner lateOwnThrow): the load's
  // outcome is that rejection and the module defines nothing anyone can read, as after a top-level throw with none. A rejection on one side alone
  // is then a difference of the two outcomes. LEAN_BREAK=own-throw-load-await: the module counted as evaluated
  if (env.lateOwnThrow && !env.loadThrew && !broken('own-throw-load-await')) { outcome = { threw: render(env.lateOwnThrow.error) }; bindings = null; exportsObj = null; }
  for (const m of [...lateErrors.splice(0), ...notKept('during')]) env.record('late-error', 'process', [m.slice(0, 200)]);
  const trace = env.trace.slice(), pending = env.pending.map(({ id, ...rest }) => rest); // a timer id is an arm counter, not an observation
  const read = (get) => { try { return render(get()); } catch { return { $uninitialized: true }; } };
  const getters = bindings ? bindings() : {};
  const values = Object.fromEntries(Object.keys(getters).sort().map((k) => [k, read(getters[k])]));
  const exported = exportsObj && (typeof exportsObj === 'object' || typeof exportsObj === 'function') ? Object.fromEntries(Object.keys(exportsObj).filter((k) => !k.startsWith('__lean')).sort().map((k) => [k, read(() => exportsObj[k])])) : null;
  const statics = classStatics(getters, exportsObj, read);
  env.trace.length = trace.length; // a getter of an export (a re-export reads the other module) is the harness's read, never the module's request
  return Object.defineProperties({ outcome, trace, pending, bindings: values, exports: exported, ...(statics ? { statics } : {}) }, { recipe: { value: measuring() || !broken('one-argument') ? moduleRecipe(env) : null }, acts: { value: (env.machineActs ?? []).slice() }, marks: { value: marks }, nests: { value: nests }, ownFailure: { value: ownFailure }, held: { value: heldFrom(env, side.file).filter(([spec]) => askedAtLoad(trace, spec)) }, coerced: { value: env.loadCoercions.slice() } });
}
// the statement of a side for the k-th record of a list the marks count (trace, pending): the last statement entered before it
const markedStatement = (side, obs, list, k) => { let at = null; for (const m of obs.marks ?? []) if (m[list] <= k) at = m.index; else break; return side.statements.find((s) => s.index === at) ?? null; };
const lastEntered = (side, obs) => { const m = (obs.marks ?? []).at(-1); return m ? side.statements.find((s) => s.index === m.index) ?? null : null; };
const lastWriter = (side, test) => side.statements.filter(test).at(-1) ?? null;
// (lane hs-witness-sides, design/hs-witness-sides.md) the two sides of a witness as a reader can state them: the values
// of the field `where` names, each at most SIDE_LIMIT characters of JSON (the trace path's record is under it at its 90th
// percentile: 342 of 780 such records of the hard set's 89 pull requests). When either side's rendering is longer, the
// two values are read down to their first difference, as far as needed for both to fit: two lists at the first index
// whose entries differ, two records at the one member they differ on when both hold it; `at` names where the reading
// stopped (`trace[3]`, `tree.children[0].props`), '' at the field's value itself. Two records that differ on several
// members, or on one only one side holds, keep those members alone and say how many agreeing ones they dropped
// (`$equal`); their members share the bound, a short one whole. A side still too long is cut, with the marker `$cut` and
// its full length, never silently. LEAN_BREAK=hs-witness-sides:
// no sides read (a witness whose `where` named none keeps none, the module's exports and bindings their whole values)
export const SIDE_LIMIT = 400;
const ABSENT = { $absent: true };
const sideText = (v) => JSON.stringify(v === undefined ? null : v) ?? 'null';
const isRecordValue = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const fitsSide = (v, limit) => sideText(v).length <= limit;
function cutSide(v, limit) {
  if (fitsSide(v, limit)) return v;
  const text = sideText(v); let n = limit;
  for (;;) { const cut = { $cut: `${text.slice(0, Math.max(0, n))}…`, chars: text.length }; if (fitsSide(cut, limit) || n <= 0) return cut; n -= sideText(cut).length - limit; }
}
export function witnessSides(parent, candidate, limit = SIDE_LIMIT) {
  let a = parent, b = candidate, at = '';
  for (let depth = 0; depth < 64 && !(fitsSide(a, limit) && fitsSide(b, limit)); depth++) {
    if (Array.isArray(a) && Array.isArray(b)) {
      let k = 0; while (k < Math.max(a.length, b.length) && sideText(a[k]) === sideText(b[k])) k++;
      if (k >= Math.max(a.length, b.length)) break;
      at += `[${k}]`; a = k < a.length ? a[k] : ABSENT; b = k < b.length ? b[k] : ABSENT;
      continue;
    }
    if (!isRecordValue(a) || !isRecordValue(b)) break;
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => sideText(a[k]) !== sideText(b[k]));
    if (!keys.length) break;
    if (keys.length > 1 || !Object.hasOwn(a, keys[0]) || !Object.hasOwn(b, keys[0])) { // several members differ, or one side alone holds it: the agreeing members dropped (counted in `$equal`), each side's members share the bound
      const equal = Object.keys(a).filter((k) => !keys.includes(k)).length, only = (o) => Object.fromEntries([...keys.filter((k) => Object.hasOwn(o, k)).map((k) => [k, o[k]]), ...(equal ? [['$equal', equal]] : [])]);
      a = only(a); b = only(b);
      break;
    }
    at += /^[A-Za-z_$][\w$]*$/.test(keys[0]) ? `${at ? '.' : ''}${keys[0]}` : `[${JSON.stringify(keys[0])}]`; a = a[keys[0]]; b = b[keys[0]];
  }
  return { at, parent: fitSide(a ?? null, limit), candidate: fitSide(b ?? null, limit) };
}
// one side within the bound: a record keeps every member, the short ones whole and the long ones cut to an equal share of
// what is left (an operation keeps its `op` and `path` beside its cut arguments); anything else is cut as it stands
function fitSide(v, limit) {
  if (fitsSide(v, limit) || !isRecordValue(v)) return cutSide(v, limit);
  const keys = Object.keys(v), out = {}; let left = limit - 2, long = keys.slice().sort((x, y) => sideText(v[x]).length - sideText(v[y]).length);
  for (const [i, k] of long.entries()) {
    const room = Math.floor(left / (keys.length - i)) - sideText(k).length - 2;
    out[k] = cutSide(v[k], Math.max(room, 0)); left -= sideText(k).length + 2 + sideText(out[k]).length;
  }
  const fitted = Object.fromEntries(keys.map((k) => [k, out[k]]));
  return fitsSide(fitted, limit) ? fitted : cutSide(v, limit);
}
// the sides of a witness whose `where` names none: the field's two values when both observations are records holding it
// (a function's or a module's observation: `outcome`, `module`, `pending`), else the two observations themselves (a
// sequence's step, an environment program's step, the finite exploration's trees or handler lists)
function observedSides(w) {
  if (!w || broken('hs-witness-sides') || (w.parent === undefined && w.candidate === undefined)) return;
  const where = w.where ?? {};
  if (where.parent != null || where.candidate != null) return;
  const field = where.field ?? 'outcome', p = w.parent ?? null, c = w.candidate ?? null;
  const keyed = isRecordValue(p) && isRecordValue(c) && (Object.hasOwn(p, field) || Object.hasOwn(c, field));
  const pick = (o) => (keyed ? (Object.hasOwn(o, field) ? o[field] : ABSENT) : o);
  const s = witnessSides(pick(p), pick(c));
  if (s.parent === null && s.candidate === null) return;
  w.where = { ...where, ...s };
}
// where the two compared observations differ: the values read from cP and cC (comparable: handles by place), the
// statements from the raw observations' marks
function moduleDifference(sides, oP, oC, cP, cC) {
  const lines = (p, c) => ({ kind: 'module statement', parent: p ? siteLines(p.site) : null, candidate: c ? siteLines(c.site) : null });
  const J = JSON.stringify;
  const bounded = (p, c) => (broken('hs-witness-sides') ? { parent: p, candidate: c } : witnessSides(p, c)); // a binding's or an export's two values, read as every witness's sides are
  if (J(cP.outcome) !== J(cC.outcome)) return { field: 'outcome', lines: lines(lastEntered(sides.parent, oP), lastEntered(sides.candidate, oC)) };
  for (const list of ['trace', 'pending']) {
    const a = cP[list], b = cC[list];
    if (J(a) === J(b)) continue;
    let k = 0; while (k < Math.max(a.length, b.length) && J(a[k]) === J(b[k])) k++;
    return { field: list, index: k, parent: a[k] ?? null, candidate: b[k] ?? null, lines: lines(markedStatement(sides.parent, oP, list, k), markedStatement(sides.candidate, oC, list, k)) };
  }
  const order = (side, key) => { const s = lastWriter(side, key); return s ? s.index : Infinity; };
  const shared = Object.keys(cP.bindings).filter((n) => Object.hasOwn(cC.bindings, n) && J(cP.bindings[n]) !== J(cC.bindings[n]));
  if (shared.length) {
    const name = shared.sort((x, y) => order(sides.parent, (s) => s.writes.includes(x)) - order(sides.parent, (s) => s.writes.includes(y)))[0];
    const writer = (side) => lastWriter(side, (s) => s.writes.includes(name));
    return { field: 'bindings', binding: name, ...bounded(cP.bindings[name], cC.bindings[name]), lines: lines(writer(sides.parent), writer(sides.candidate)) };
  }
  if (J(cP.exports) !== J(cC.exports)) {
    const keys = [...new Set([...Object.keys(cP.exports ?? {}), ...Object.keys(cC.exports ?? {})])].filter((k) => J(cP.exports?.[k]) !== J(cC.exports?.[k]));
    const writes = (k) => (s) => s.exportKeys.includes(k) || s.exportKeys.includes('*');
    const key = keys.sort((x, y) => order(sides.parent, writes(x)) - order(sides.parent, writes(y)))[0];
    return { field: 'exports', key, ...bounded(cP.exports?.[key] ?? { $absent: true }, cC.exports?.[key] ?? { $absent: true }), lines: lines(lastWriter(sides.parent, writes(key)), lastWriter(sides.candidate, writes(key))) };
  }
  if (J(cP.statics ?? null) !== J(cC.statics ?? null)) { // (lane p-silent) a class's static field: the statement that defines the class
    const names = [...new Set([...Object.keys(cP.statics ?? {}), ...Object.keys(cC.statics ?? {})])].filter((k) => J(cP.statics?.[k]) !== J(cC.statics?.[k])).sort();
    const name = names[0], defines = (s) => s.writes.includes(name) || s.exportKeys.includes(name);
    const a = cP.statics?.[name] ?? {}, b = cC.statics?.[name] ?? {};
    const key = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort().find((k) => J(a[k]) !== J(b[k]));
    return { field: 'statics', binding: name, key, ...bounded(Object.hasOwn(a, key) ? a[key] : { $absent: true }, Object.hasOwn(b, key) ? b[key] : { $absent: true }), lines: lines(lastWriter(sides.parent, defines), lastWriter(sides.candidate, defines)) };
  }
  return null;
}
// the draws past lane B's first witness (design/w8n-all-sites.md): they look for further sites until the budget of n
// inputs is spent, WITNESS_SITES sites are held, or WITNESS_SHARE of the unit's seconds (CPU time of the thread, lane
// w9cx; the wall only as a far guard) has passed since the first witness (the verdict is already WITNESS; the unit's
// bound must never turn it into a spin-bound ASK)
// (lane w9fd, design/w9fd-search-fit.md) `ceiling`: true once the unit's CPU time passed REACH_CEILING of its seconds; the
// draws past the first witness end there too, so a unit whose draws reach their share late (lane w9ey keeps them going
// while a hunk has no witness) never spends the searches' time, nor the unit's own bound. LEAN_BREAK=w9fd-search-fit: as before
function extraDraws(opts, ceiling = null) {
  const ms = WITNESS_SHARE * unitSecondsValue(opts.unitSeconds) * 1000;
  let first = null, timed = null;
  return {
    full: false,
    over(diffs) { if (!diffs.length || process.env.LEAN_BREAK === 'w8n-all-sites') return false; first ??= clockBound(ms); this.past = true; timed ??= first.over(); if (!timed && ceiling && !broken('w9fd-search-fit') && ceiling()) timed = 'reach ceiling'; return !!timed; },
    summary(diffs, n, stopped = null) { if (process.env.LEAN_BREAK === 'w8n-all-sites') return undefined; return { held: diffs.length, differing: diffs.differing ?? diffs.length, cap: WITNESS_SITES, stop: this.full ? `${WITNESS_SITES} sites held` : this.error ? `an error ended the draws (${this.error})` : stopped ? `a harness stop (${stopped})` : timed === 'wall guard' ? 'wall guard' : timed === 'reach ceiling' ? `${REACH_CEILING} of the unit's seconds since it began` : timed ? `${WITNESS_SHARE} of the unit's seconds past the first witness` : `the budget of ${n} inputs`, key: 'where.field, the two sides\' operations, the candidate line', ...(first ? { bound: first.read(!!timed) } : {}) }; },
  };
}
// the observation both sides are compared on: a binding counts when both sides declare it. (lane hs-fn-identity,
// design/hs-fn-identity.md) The bindings and the exports, rendered after the load (their handles numbered from the
// load's end, fake.mjs resetEscapes), have their handles named by first sight in them, the exports both sides hold before
// the ones a side holds alone (fake.mjs canonHandles, sharedFirst): a function compares by where it stands, never by its
// side's count of the functions rendered before it (a binding only the head declares, a helper it extracted, took a
// number the comparison then dropped, and every later export read one higher: `{"$fn":"#2"}` against `{"$fn":"#3"}`).
// The trace and the armed work keep their numbers: numbered from the load's start, in the order they are listed.
// LEAN_BREAK=hs-fn-identity: the side's own numbers, as before
const comparable = (o, other) => {
  const bindings = Object.fromEntries(Object.entries(o.bindings).filter(([k]) => Object.hasOwn(other.bindings, k)));
  if (broken('hs-fn-identity')) return { ...o, bindings };
  const placed = canonHandles({ bindings, exports: sharedFirst(o.exports, other.exports) });
  return { ...o, bindings: placed.bindings, exports: placed.exports };
};
// (lane hs-reach-honest, design/hs-reach-honest.md) the module unit's changed statements: per side, the top-level
// statements a changed line of the diff falls in, through their own text (a function inside one runs only when called,
// an instance field only when constructed: each is a unit or a constructor's, so its lines are not the module's; a
// function declaration is hoisted, its evaluation runs none of its text). A statement is reached when a compared load went
// past it: a later statement was entered, or the load completed with it entered. A changed line inside a nested statement
// of a top-level if, loop, try, switch or block runs only on that path, which no mark records: never reached here.
const NESTING = (st) => ts.isIfStatement(st) || ts.isIterationStatement(st, false) || ts.isTryStatement(st) || ts.isSwitchStatement(st) || ts.isBlock(st) || ts.isLabeledStatement(st);
function moduleChanged(side, changed) {
  if (!changed?.size) return [];
  const sf = ts.createSourceFile(side.file, fs.readFileSync(side.file, 'utf8'), ts.ScriptTarget.Latest, true), lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
  const out = [], syntax = {sf, unit:'(module)', calls:new Set()};
  const diagnostics = !broken('reach-target-record');
  for (const s of side.statements) {
    const st = s.node; if (ts.isFunctionDeclaration(st)) continue;
    const cut = []; const walk = (n) => { if (ts.isFunctionLike(n) || (ts.isPropertyDeclaration(n) && !n.modifiers?.some((m) => m.kind === ts.SyntaxKind.StaticKeyword))) { cut.push([n.getStart(sf), n.end]); return; } ts.forEachChild(n, walk); };
    ts.forEachChild(st, walk);
    const nested = []; if (NESTING(st)) { const kid = (n) => { if (ts.isStatement(n)) { nested.push([n.getStart(sf), n.end]); return; } ts.forEachChild(n, kid); }; ts.forEachChild(st, kid); }
    const own = new Set(), inner = new Set();
    for (let p = st.getStart(sf); p < st.end; p++) { if (/\s/.test(sf.text[p]) || cut.some(([a, b]) => p >= a && p < b)) continue; const L = lineOf(p); if (!changed.has(L)) continue; if (nested.some(([a, b]) => p >= a && p < b)) inner.add(L); else own.add(L); }
    let kind = ts.isVariableStatement(st) ? 'VariableStatement' : ts.SyntaxKind[st.kind];
    let mark = null, nestedNode = null;
    if (!own.size && inner.size && !broken('module-statement-count')) { // the innermost listed statement that holds the first changed line inside a nested statement: its first line is its mark (moduleMarks nestVisit)
      const first = [...inner].sort((x, y) => x - y)[0], listed = [];
      const list = (n) => { if (ts.isFunctionLike(n) || ts.isClassLike(n)) return; if ((ts.isBlock(n) || ts.isCaseClause(n) || ts.isDefaultClause(n)) && n !== st) for (const c of n.statements) if (!ts.isFunctionDeclaration(c) && !ts.isClassDeclaration(c) && !ts.isEmptyStatement(c)) listed.push([lineOf(c.getStart(sf)), lineOf(c.end - 1), c.end - c.getStart(sf), ts.isVariableStatement(c) ? 'VariableStatement' : ts.SyntaxKind[c.kind], c]); ts.forEachChild(n, list); };
      ts.forEachChild(st, list);
      const holds = listed.filter(([a, b]) => a <= first && first <= b).sort((x, y) => x[2] - y[2])[0];
      if (holds) { mark = holds[0]; kind = holds[3]; nestedNode = holds[4]; }
    }
    if (own.size || inner.size) out.push({ index: s.index, kind: !own.size && !mark ? 'not known' : kind, line: [...own, ...inner].sort((x, y) => x - y)[0], nested: !own.size, ...(mark ? { mark } : {}), ...(diagnostics && nestedNode ? {guardAt: (loads,calls) => { syntax.calls = calls; return moduleGuard(nestedNode,syntax,loads); }} : {}) });
  }
  return out;
}
// (design/module-statement-count.md) a load that ended in the program's own failure reached the statement it failed in, as far as it can run: that statement counts, as the ones before it. LEAN_BREAK=module-statement-count: not
const passedOf = (obs) => { const ms = obs.marks ?? [], out = new Set(), upToFailure = obs.ownFailure && !broken('module-statement-count'); ms.forEach((m, k) => { if (k < ms.length - 1 || Object.hasOwn(obs.outcome ?? {}, 'returned') || upToFailure) out.add(m.index); }); return out; };
// (lane m-merge-lean) the modules one side's first load loaded and the other's did not: one entry each, with the line of
// the side's own import it came through (null where no such line is found)
function loadDifference(sides, P, C) {
  if (!P || !C) return null;
  P = new Map(P); C = new Map(C); // the warm loads' notes stay as they were (coldLoadSets): this reading takes copies
  const lineOf = (file, spec) => { try { const sf = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true); for (const st of sf.statements) { const m = (ts.isImportDeclaration(st) || ts.isExportDeclaration(st)) && st.moduleSpecifier && ts.isStringLiteralLike(st.moduleSpecifier) ? st.moduleSpecifier.text : null; if (m === spec || (!m && st.getText(sf).includes(`require(${JSON.stringify(spec)})`) )|| (!m && st.getText(sf).includes(`require('${spec}')`))) return sf.getLineAndCharacterOfPosition(st.getStart(sf)).line + 1; } } catch { /* no line */ } return null; };
  const name = (k) => k.replace(/^(file|module|asset|unloaded|outside|unresolved):/, '');
  // (the lead, 23 Nov, case (d)) a file one side could not load (unloaded:) is not a stated difference: lean could not
  // load one side's file, so the two sides were not compared. Each such file one side alone holds unloaded, beside the
  // other side loading it as code or not requesting it at all; an unloaded file on both sides is no difference
  const unloaded = [];
  for (const [X, Y, side, other] of [[C, P, 'candidate', 'parent'], [P, C, 'parent', 'candidate']]) for (const k of X.keys()) if (k.startsWith('unloaded:') && !Y.has(k)) { const f = k.slice('unloaded:'.length); unloaded.push({ file: f, unloadedOn: side, [other]: Y.has(`file:${f}`) ? 'loads' : 'does not request it' }); X.delete(k); Y.delete(`file:${f}`); }
  const loaderWords = unloaded.map((u) => { const other = u.unloadedOn === 'candidate' ? 'parent' : 'candidate'; return u[other] === 'loads' ? `${u.file} loads on the ${other} and does not load in lean's world on the ${u.unloadedOn} (answered by a stand-in)` : `${u.file} does not load in lean's world on the ${u.unloadedOn} (answered by a stand-in), and the ${other} does not request it`; });
  const loader = unloaded.length ? { entries: unloaded, words: `module unit: ${loaderWords.join('; ')}: the two sides were not compared` } : null;
  // (the lead, 23 Nov) only a module lean's WORLD answers (a stand-in package, a builtin's model: `module:`) is a stated
  // difference: lean cannot see into its load. A file of the tree loaded as code (`file:`) runs its own load under lean's
  // world on each side, so its effects are in the draws: one side's alone go to the record (codeAlone), no row
  const where = [], codeAlone = { parent: [], candidate: [] };
  for (const [k, via] of C) if (!P.has(k)) { if (k.startsWith('file:')) codeAlone.candidate.push(name(k)); else where.push({ field: 'load', line: lineOf(sides.candidate.file, via), module: name(k), loadedBy: { parent: false, candidate: true } }); }
  for (const [k, via] of P) if (!C.has(k)) { if (k.startsWith('file:')) codeAlone.parent.push(name(k)); else where.push({ field: 'load', line: lineOf(sides.parent.file, via), module: name(k), loadedBy: { parent: true, candidate: false } }); }
  const alone = codeAlone.parent.length || codeAlone.candidate.length ? { parent: codeAlone.parent.sort(), candidate: codeAlone.candidate.sort() } : null;
  if (!where.length) return alone || loader ? { where: null, codeAlone: alone, loader } : null;
  where.sort((a, b) => Number(b.loadedBy.candidate) - Number(a.loadedBy.candidate) || a.module.localeCompare(b.module));
  const words = where.map((w) => w.loadedBy.candidate ? `the candidate loads ${w.module}, which the parent does not` : `the parent loads ${w.module}, which the candidate does not`).join('; ');
  return { where, words: `module unit: ${words}`, codeAlone: alone, loader };
}
// (lane m-merge-lean, the lead's rulings of 23 Nov) the stated load difference. After each side's first load (the warm
// load) the two sides' load sets are known: every file and module the sandbox required at any depth, read from lean's
// emitted JavaScript (an import the compiler erases requires nothing). The draws run as before. Then: a same of any
// class (PASS-*, WIDENED) whose sides differ by a module lean's WORLD answers (a stand-in package, a builtin's model, a
// relative request the world answers) is the false same this rule exists for: it becomes verdict ASK (the checker in use
// reads it as open), kind load-difference, bound.statedDifference { kind, where }, its words the load, never an effect.
// Any other result stands word for word; the world-answered entries ride as a note (bound.loadedWorldAlone). Files of
// the tree one side alone loaded as code: bound.loadedAlone, no verdict changed. LEAN_BREAK=load-difference: as before
async function runModuleUnit(opts) {
  const r = await runModuleUnitDrawn(opts);
  if (broken('load-difference') || broken('cold-load') || !r || opts.replay || !opts.parent || !opts.candidate || !fs.existsSync(opts.parent) || !fs.existsSync(opts.candidate)) return r;
  const sides = { parent: { file: path.resolve(opts.parent) }, candidate: { file: path.resolve(opts.candidate) } };
  const ld = loadDifference(sides, coldLoadSets.get(coldKey(sides.parent)), coldLoadSets.get(coldKey(sides.candidate)));
  if (!ld) return r;
  const bound = { ...(r.bound ?? {}), ...(ld.codeAlone ? { loadedAlone: ld.codeAlone } : {}) };
  // (case (d)) a file one side could not load: a same becomes the open loader result (failed:loader), no stated
  // difference; any other result stands, the files noted (bound.unloadedOneSide)
  if (ld.loader) { bound.unloadedOneSide = ld.loader.entries; if (/^PASS-/.test(r.verdict) || r.verdict === 'WIDENED') return { verdict: 'ASK', kind: 'load', unit: r.unit ?? MODULE_UNIT, reason: ld.loader.words, bound: { ...bound, ...(ld.where ? { loadedWorldAlone: ld.where } : {}) } }; }
  if (!ld.where) return { ...r, bound };
  if (ld.loader) return { ...r, bound: { ...bound, loadedWorldAlone: ld.where } };
  if (/^PASS-/.test(r.verdict) || r.verdict === 'WIDENED') return { verdict: 'ASK', kind: 'load-difference', unit: r.unit ?? MODULE_UNIT, reason: ld.words, bound: { ...bound, statedDifference: { kind: 'load-difference', where: ld.where } } };
  return { ...r, bound: { ...bound, loadedWorldAlone: ld.where } };
}
async function runModuleUnitDrawn(opts) {
  resetUnreadable(); // (lane m-merge-lean-render-total) the kinds this unit's run meets that the render cannot show
  const { parent, candidate, n = 200, seed = 1, ms = 2000 } = opts, unit = MODULE_UNIT;
  if (!candidate || !fs.existsSync(candidate)) return { verdict: 'ASK', unit, reason: 'module unit: the candidate file is absent; a file the head deleted has its module unit as a removed row' };
  if (!parent || !fs.existsSync(parent)) return newModuleUnit(opts);
  const roots = { parent: findRoot(parent), candidate: findRoot(candidate) };
  setRoots(sideLocations(parent, candidate, roots));
  const sides = { parent: moduleSideOf(parent), candidate: moduleSideOf(candidate) };
  const bound = { n, seed, ms, observation: 'the module\'s evaluation: its outcome, the requests in init order, the work it armed (never fired), its exports by key, the bindings both sides declare', inputs: 'input i seeds the environment (the clock, random); while a module loads the world answers with handles', statements: { parent: sides.parent.statements.length, candidate: sides.candidate.statements.length } };
  // (design/witness-replay.md) one recorded evaluation on both versions, once: no loop, no control, no record
  if (opts.replay && Number.isInteger(opts.replay.input)) {
    const i = opts.replay.input, vary = !!opts.replay.vary;
    const plan = opts.replay.worldChoices && !broken('witness-world-choices') ? mountedChoices(opts.replay.worldChoices) : null;
    const replayWorld = commonWorld(); // (design/common-world.md) a request the plan does not hold: one draw for both sides
    const parentChoices=plan && new WorldChoices(plan, replayWorld), candidateChoices=plan && new WorldChoices(plan, replayWorld);
    const oP = await observeModule(sides.parent, i, seed, ms, roots.parent, vary, null, parentChoices);
    const oC = await observeModule(sides.candidate, i, seed, ms, roots.candidate, vary, null, candidateChoices);
    if (oP.harness || oC.harness) return { verdict: 'REPLAY', unit, replay: { input: i, harness: `${oP.harness ? 'parent ' + oP.harness : 'candidate ' + oC.harness}` } };
    const cP = comparable(oP, oC), cC = comparable(oC, oP), same = JSON.stringify(cP) === JSON.stringify(cC);
    const rw = { parent: cP, candidate: cC, where: same ? null : moduleDifference(sides, oP, oC, cP, cC) }; if (rw.where) observedSides(rw);
    return { verdict: 'REPLAY', unit, replay: { input: i, ...unmatchedChoices(parentChoices,candidateChoices), args: [], parent: cP, candidate: cC, harness: null, differences: rw.where ? [rw.where] : [], ...(opts.replay.field ? { atField: rw.where && rw.where.field === opts.replay.field ? rw.where : null } : {}) } };
  }
  const diffs = [], skipped = [], extra = extraDraws(opts); let stopped = null;
  const modArg = { drawn: 0, compared: 0, dropped: 0, byCause: {}, drawnApart: 0 }; if (!broken('one-argument')) bound.sameArgument = modArg; // (design/one-argument.md) the row key
  let changedOf = null; if (!broken('hs-reach-honest')) try { const ch = changedLines(fs.readFileSync(parent, 'utf8'), fs.readFileSync(candidate, 'utf8')); changedOf = { parent: moduleChanged(sides.parent, ch.parent), candidate: moduleChanged(sides.candidate, ch.candidate) }; } catch { changedOf = null; }
  const passed = { parent: new Set(), candidate: new Set() };
  const loads = { parent: new Map(), candidate: new Map() }, ownFail = { loads: 0, error: null, last: { parent: -1, candidate: -1 } }; // (design/module-statement-count.md) the compared loads per changed statement; the loads that ended in the same own failure
  // (m-hard-ask, design/clock-cuts.md) a module unit's inputs a clock cut, as the drawn path keeps them (bound.clockCuts):
  // each input one side or both timed out on, by side and bound; the inputs run and the inputs completed on both sides.
  // LEAN_BREAK=clock-cuts: no record, as before
  const moduleThrows = {parent:{count:0, first:null, calls:new Set()}, candidate:{count:0, first:null, calls:new Set()}};
  const moduleCuts = []; let ranModule = 0, completedModule = 0;
  const reachRecord = () => {
    if (!changedOf) return;
    const all = [...changedOf.parent.map((x) => ['parent', x]), ...changedOf.candidate.map((x) => ['candidate', x])], counting = !broken('module-statement-count');
    // the compared loads that completed the statement (a nested one by its mark: null where no mark records it, and the old rule stands: never reached)
    const countOf = ([side, x]) => (!counting ? null : x.nested ? (x.mark ? loads[side].get('n' + x.mark) ?? 0 : null) : loads[side].get(x.index) ?? 0);
    const hit = ([side, x]) => { const c = countOf([side, x]); return c === null ? !x.nested && passed[side].has(x.index) : c > 0; };
    // why a statement no compared load completed did not run (the row's words): a load ended in its own failure before it, a branch or loop no load entered, or no load completed it
    const whyNot = ([side, x]) => (counting && ownFail.loads > 0 && ownFail.loads === completedModule && x.index > ownFail.last[side] ? `the loads ended in their own failure (${String(ownFail.error).slice(0, 80)}) before it` : counting && x.nested && x.mark ? 'inside a branch or loop no compared load entered' : counting ? 'no compared load completed it' : null);
    const targetDetails = !broken('reach-target-record') && all.some(t => !hit(t));
    bound.reach = { source: 'module marks', targets: all.length, reached: all.filter(hit).length, notReached: all.filter((t) => !hit(t)).map((t) => ({ side: t[0], line: t[1].line, ...(t[1].nested ? { nested: true } : {}) })), ...(broken('reach-completed') ? {} : { completed: all.filter(hit).map(([side, x]) => ({ side, line: x.line })) }), ...(counting ? { statements: all.map(([side, x]) => ({ side, line: x.line, ...(targetDetails ? {kind:x.kind, ...(!hit([side,x]) ? {guard:x.guardAt?.(loads[side],moduleThrows[side].calls) ?? null, firstThrow:moduleThrows[side].first, everyInputThrew:completedModule ? moduleThrows[side].count === completedModule : null} : {})} : {}), ...(x.nested ? { nested: true } : {}), loads: countOf([side, x]), ...(!hit([side, x]) && whyNot([side, x]) ? { why: whyNot([side, x]) } : {}) })) } : {}) };
  };
  for (let i = 0; i < n; i++) {
    if (opts.retired?.draws.includes(i)) continue;
    if (extra.over(diffs)) break;
    step('module', i); const modMs0 = boundNow(); // (design/held-witness-first.md) this input's cost, for the control's gate
    const capture = !broken('witness-world-choices'), moduleWorld = commonWorld(), pChoices = capture && new WorldChoices(null, moduleWorld), cChoices = capture && new WorldChoices(null, moduleWorld); // (design/common-world.md)
    const oP = injectedCut('parent', i) ?? await observeModule(sides.parent, i, seed, ms, roots.parent, false, 'parent',pChoices || null); realmGuard('parent', `module evaluation (input ${i})`, i, true); // (m-hard-ask, design/realm-guard.md)
    const oC = injectedCut('candidate', i) ?? await observeModule(sides.candidate, i, seed, ms, roots.candidate, false, 'candidate',cChoices || null); realmGuard('candidate', `module evaluation (input ${i})`, i, true); // (m-hard-ask, clock-cuts on module units) the tests' injected cut first
    ranModule++;
    if (oP.harness === 'timeout' || oC.harness === 'timeout') moduleCuts.push(clockCut(i, oP, oC));
    if (!oP.harness && !oC.harness) {
      if (!broken('reach-target-record')) for (const [name,o] of [['parent',oP],['candidate',oC]]) {
        collectCallNames(moduleThrows[name].calls, o);
        if (Object.hasOwn(o.outcome ?? {}, 'threw')) { moduleThrows[name].count++; moduleThrows[name].first ??= throwClass(o.outcome.threw); }
      }
      completeCutInput();
      completedModule++; for (const x of passedOf(oP)) passed.parent.add(x); for (const x of passedOf(oC)) passed.candidate.add(x);
      if (!broken('module-statement-count')) { // (design/module-statement-count.md) the compared loads that completed each statement (a nested one by its mark)
        for (const [side, o] of [['parent', oP], ['candidate', oC]]) { for (const k of passedOf(o)) loads[side].set(k, (loads[side].get(k) ?? 0) + 1); for (const L of o.nests ?? []) loads[side].set('n' + L, (loads[side].get('n' + L) ?? 0) + 1); }
        if (oP.ownFailure && oC.ownFailure) { const at = (o) => (o.marks?.length ? o.marks[o.marks.length - 1].index : -1), w = oP.outcome?.threw; ownFail.loads++; ownFail.error ??= typeof w === 'string' ? w : (w && typeof w.message === 'string' ? w.message : JSON.stringify(w)); ownFail.last = { parent: at(oP), candidate: at(oC) }; }
      }
    }
    if (i === 0) bound.coldLoad = { parent: coldLoadOf(sides.parent), candidate: coldLoadOf(sides.candidate) }; // what the warm loads paid (ms, files), outside the bound
    if (oP.recipe && oC.recipe && !oP.harness && !oC.harness) { // (design/one-argument.md) the module's input is the world: two sides answered otherwise on a path both read are dropped on both
      const d = measuring() ? compareModule({ parentFile: parent, unit, i, j: i, recipe: false, observed: false }, oP.recipe, oC.recipe) : moduleCause(oP.recipe, oC.recipe);
      if (!broken('one-argument')) { modArg.drawn++; if (d) { modArg.dropped++; modArg.byCause[d.cause] = (modArg.byCause[d.cause] ?? 0) + 1; continue; } modArg.compared++; }
    }
    if (oP.harness === 'timeout' && oC.harness === 'timeout') { skipped.push(i); continue; }
    if (oP.harness || oC.harness) { const reason = `input ${i}: ${oP.harness ? 'parent ' + oP.harness : 'candidate ' + oC.harness}`; if (extra.past) { stopped = reason; break; } if (!broken('clock-cuts')) bound.clockCuts = clockCutsRecord(moduleCuts, ranModule, completedModule); return { verdict: 'ASK', unit, reason, bound }; } // past the first witness a harness stop ends the draws
    const cP = comparable(oP, oC), cC = comparable(oC, oP);
    if (JSON.stringify(cP) === JSON.stringify(cC)) continue;
    if (measuring()) witnessLine({ parentFile: parent, unit, input: i });
    if (keepDifference(diffs, { ...mergeChoices(pChoices,cChoices), input: i, args: [], parent: cP, candidate: cC, where: moduleDifference(sides, oP, oC, cP, cC) })) { extra.full = true; break; }
    if (diffs.length === 1 && !diffs[0].controlledFirst && !broken('held-witness-first') && !broken('witness-control') && !broken('held-witness')) { // (design/held-witness-first.md) the module's first witness: its control at once
      const d = diffs[0], hw = { input: d.input, phase: 'the witness control', control: 'not run' };
      { const cost = boundNow() - modMs0, left = unitSecondsValue(opts.unitSeconds) * 1000 - boundNow(); if (!broken('gate-costliest') && left < 2 * cost) { const why = `the unit's bound leaves ${Math.max(0, Math.round(left / 1000))} s of CPU, its control needs two more evaluations of each version (${Math.round(cost / 1000)} s each pair)`; return { verdict: 'ASK', kind: 'held-witness', unit, reason: `held witness: input ${d.input} differs; its control was not run: ${why}; a witness without its control is not yet a WITNESS`, witnesses: [d], heldWitness: hw, bound: { ...bound, heldWitness: hw, controlNotRun: why } }; } }
      tellHeld(() => JSON.parse(JSON.stringify({ verdict: 'ASK', kind: 'held-witness', unit, reason: `held witness: input ${d.input} differs; its control (two more evaluations of each version) did not finish: the run was ended during it; a witness without its control is not yet a WITNESS`, witnesses: [d], heldWitness: hw, bound: { ...bound, heldWitness: hw } })));
      step('witness control', d.input); const differs = []; let inconclusive = null;
      for (const nm of ['parent', 'candidate']) { const a = await observeModule(sides[nm], d.input, seed, ms, roots[nm]), b = await observeModule(sides[nm], d.input, seed, ms, roots[nm]); if (a.harness || b.harness) { inconclusive = String(a.harness ?? b.harness).slice(0, 200); break; } if (JSON.stringify(comparable(a, b)) !== JSON.stringify(comparable(b, a))) differs.push(nm); }
      d.controlledFirst = true; step('module', i);
      if (inconclusive) return { verdict: 'ASK', kind: 'held-witness', unit, reason: `held witness: input ${d.input} differs; its control did not finish: ${inconclusive}; a witness without its control is not yet a WITNESS`, witnesses: [d], heldWitness: { ...hw, why: inconclusive }, bound: { ...bound, heldWitness: hw } };
      if (differs.length) { d.control = 'self-differs'; d.selfDiffers = differs; tellHeld(() => ({ withdrawn: 'the first witness differs from itself: not a witness' })); }
      else { d.control = 'clean'; tellHeld(() => JSON.parse(JSON.stringify({ verdict: 'WITNESS', unit, witnesses: [d], bound: { ...bound, held: { before: 'the evaluations past the first witness', controlled: true } } }))); }
    }
  }
  reachRecord();
  if (!broken('clock-cuts')) bound.clockCuts = clockCutsRecord(moduleCuts, ranModule, completedModule); // (m-hard-ask) every return below keeps it on the bound
  // (lane m-speed, design/witness-control.md) the module unit's witnesses get the same control as the drawn path's: each
  // witnessing input's evaluation is run twice more on each version; a version whose two evaluations differ differs from
  // itself (state carried between loads), and that witness is dropped; a replay that cannot run is named inconclusive and
  // its witness kept. LEAN_BREAK=witness-control: every difference is a witness, as before
  if (diffs.length && !broken('witness-control')) {
    const self = [], inconclusive = [];
    for (const d of diffs) {
      if (d.controlledFirst && d.control) { if (d.control === 'self-differs') self.push(d); continue; } // (design/held-witness-first.md) controlled at once
      const differs = [];
      for (const nm of ['parent', 'candidate']) {
        const a = await observeModule(sides[nm], d.input, seed, ms, roots[nm]), b = await observeModule(sides[nm], d.input, seed, ms, roots[nm]);
        if (a.harness || b.harness) { inconclusive.push({ input: d.input, side: nm, why: String(a.harness ?? b.harness).slice(0, 200) }); d.control = 'inconclusive'; continue; }
        if (JSON.stringify(comparable(a, b)) !== JSON.stringify(comparable(b, a))) differs.push(nm);
      }
      if (differs.length) { d.control = 'self-differs'; d.selfDiffers = differs; self.push(d); } else if (!d.control) d.control = 'clean';
    }
    const held = diffs.filter((d) => d.control !== 'self-differs');
    bound.witnessControl = { witnesses: diffs.length, held: held.length, selfDiffers: self.map((d) => ({ input: d.input, sides: d.selfDiffers })), inconclusive };
    if (!held.length) return { verdict: 'ASK', unit, reason: `harness: the same version differs from itself on input ${self[0].input} (the ${self[0].selfDiffers.join(' and the ')}, evaluated twice more): not a witness`, bound };
    diffs.splice(0, diffs.length, ...held);
  }
  if (diffs.length) return { verdict: 'WITNESS', unit, witnesses: diffs, bound: { ...bound, sites: extra.summary(diffs, n, stopped) } };
  if (skipped.length) bound.skipped = { inputs: skipped.length, reason: 'both sides timed out on that input' };
  if (skipped.length >= n) return { verdict: 'ASK', unit, reason: `every input timed out (${skipped.length} of ${n})`, bound };
  { const ask = broken('one-argument') ? null : (realmChangedNow() && !broken('one-argument-after-realm') ? null : oneArgumentAsk(modArg, false, 'world', !broken('one-argument-guard'))); /* (design/one-argument.md) the realm detector's answer first */ if (ask) return { ...ask, unit, bound }; }
  // (lane m-merge-lean-import-bind, out/import-bind/import-bind.md) a changed import is reached only when what it binds is
  // shown the same on both sides: a function value is compared as a numbered handle and no function is called, so a
  // name now bound to another function reads the same here. Else the module unit asks and names the units that use it.
  // LEAN_BREAK=import-bind: PASS-bounded as before
  if (!broken('import-bind')) {
    let rb; try { rb = rebindings(parent, candidate, roots, Object.fromEntries(Object.entries(sides).map(([key, side]) =>
      [key, coldDefinitions.get(coldLoadSets.get(coldKey(side)))]))); } catch (e) { rb = [{ error: String(e?.message ?? e).slice(0, 160) }]; }
    const shown = rb.filter(x => x.definitionCompared);
    if (shown.length) bound.equalBindings = shown.map(x => ({ name: x.name, parent: x.parent, candidate: x.candidate, why: x.why }));
    const open = rb.filter((x) => !x.same);
    if (open.length) { const x = open[0]; bound.rebound = open; return { verdict: 'ASK', unit, reason: x.error ? `module unit: its changed imports could not be read (${x.error}); what they bind is not compared` : x.why === 'a local declaration rewritten' ? `module unit: the declaration at line ${x.line} rewrites ${x.name} (the parent: ${x.parent}; now: ${x.candidate}); what it binds is not compared; the units that use it: ${x.users.join(', ') || 'none named'}` : `module unit: the import at line ${x.line} binds ${x.name} to ${x.candidate} where the parent bound ${x.parent} (${x.why}); what it binds is not compared; the units that use it: ${x.users.join(', ') || 'none named'}${open.length > 1 ? `; ${open.length - 1} more name(s): ${open.slice(1, 6).map((y) => y.name).join(', ')}` : ''}`, bound }; }
  }
  { const un = broken('render-total') ? [] : unreadableKinds(); if (un.length) return { verdict: 'ASK', unit, reason: `module unit: what it compares holds ${un.join(', ')}, which lean cannot read without changing it: no same is claimed`, unreadable: un, bound }; } // (lane m-merge-lean-render-total)
  { const w = broken('one-argument') ? null : oneArgumentWords(modArg); return { verdict: 'PASS-bounded', unit, ...(w ? { reason: w } : {}), bound }; }
}

// the module unit of a file the parent does not have (an added file): its evaluation alone, as a function the parent does
// not hold is run alone (new-unit.mjs): n evaluations, each seeded as the compared ones are; NEW records what they did
// (the outcome, the shape of the requests and of the armed work, per input) and makes no equality claim. A harness stop
// (a timeout, the budget) is ASK.
async function newModuleUnit(opts) {
  const { candidate, n = 200, seed = 1, ms = 2000 } = opts, unit = MODULE_UNIT;
  const root = findRoot(candidate);
  setRoots(sideLocations(candidate, candidate, { parent: root, candidate: root }));
  const side = moduleSideOf(candidate);
  const bound = { n, seed, ms, observation: 'the module\'s evaluation alone: its outcome, the requests in init order, the work it armed (never fired)', inputs: 'input i seeds the environment (the clock, random); while a module loads the world answers with handles', statements: { candidate: side.statements.length } };
  const base = { candidateOnly: true, unit, file: candidate };
  let faults = 0, exportKeys = null, coerced = null; const faultExamples = [], shapes = new Map(), held = new Map();
  const moduleActs = []; // (lane r3-no-real-act)
  for (let i = 0; i < n; i++) {
    step('module', i);
    const o = await observeModule(side, i, seed, ms, root);
    for (const a of o.acts ?? []) moduleActs.push(`${a.path}: ${a.act}`);
    for (const [spec, files] of o.held ?? []) for (const f of files) (held.get(spec) ?? held.set(spec, new Set()).get(spec)).add(f);
    if (coerced === null && !o.harness) coerced = o.coerced ?? []; // the first evaluation's: the test loads the module once
    if (i === 0) bound.coldLoad = { candidate: coldLoadOf(side) };
    if (!o.harness && o.exports && exportKeys === null) exportKeys = Object.keys(o.exports);
    if (o.harness) return { ...base, verdict: 'ASK', loaded: i > 0, inputs: i, faults, reason: `input ${i}: candidate ${o.harness}`, bound };
    if (Object.hasOwn(o.outcome, 'threw')) { faults++; if (faultExamples.length < 3) faultExamples.push({ input: i, error: o.outcome.threw, where: { kind: 'module statement', candidate: lastEntered(side, o) ? siteLines(lastEntered(side, o).site) : null } }); }
    const shape = { outcome: Object.hasOwn(o.outcome, 'threw') ? 'threw' : 'evaluated', trace: o.trace.map(({ op, path }) => ({ op, path })), pending: o.pending.map((x) => x.op) };
    const key = JSON.stringify(shape); const entry = shapes.get(key) ?? { ...shape, inputs: 0 }; entry.inputs++; shapes.set(key, entry);
  }
  if (broken('hs-new-module')) return { ...base, verdict: 'NEW', loaded: true, inputs: n, seed, fakes: [], faults, faultExamples, traceShape: [...shapes.values()], bound };
  // (lane hs-new-code) the module's own test for the repository's runner (new-test.mjs writeModuleTest), or why none
  let test = null;
  try { const nt = await import('./new-test.mjs'); const processActs = [...new Set(moduleActs)]; /* (lane r3-no-real-act) what the evaluations noted (fake.mjs noteAct) */ test = nt.writeModuleTest({ candidate, sourceName: opts.sourceName ?? null, processActs, exports: exportKeys ?? [], faults, inputs: n, held: broken('run-held-standins') ? null : [...held].map(([spec, files]) => [spec, [...files]]), coerced: coerced ?? [] }); }
  catch (e) { test = { kind: 'new:coverage', phase: 'test', reason: `the module test writer failed: ${String(e?.message ?? e).slice(0, 200)}` }; }
  return { ...base, verdict: 'NEW', loaded: true, inputs: n, seed, fakes: [], faults, faultExamples, traceShape: [...shapes.values()], bound, records: [moduleRecord(n, faults, faultExamples, shapes, exportKeys), ...(test ? [test] : [])] };
}
// (lane hs-new-code, design/hs-new-code.md) the record of an added file's evaluation, as the row carries it to DA: on how
// many of the n seeded evaluations it threw (and the first throw, at its statement), the requests it made and the work
// it armed, named (distinct op and path, most first), and the keys it exported. A claim of what lean saw, not a verdict:
// DA reads it with the runs of the file in the repository's runner (harness/da/outcomes.py). LEAN_BREAK=hs-new-module: none
const MODULE_NAMED = 24;
function moduleRecord(n, faults, faultExamples, shapes, exportKeys) {
  const count = (pick) => { const m = new Map(); for (const s of shapes.values()) for (const x of pick(s)) m.set(x, (m.get(x) ?? 0) + s.inputs); return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); };
  const requests = count((s) => [...new Set(s.trace.map((t) => `${t.op} ${typeof t.path === 'string' ? t.path : JSON.stringify(t.path ?? null)}`.slice(0, 160)))]);
  const armed = count((s) => [...new Set(s.pending)].map(String));
  return { kind: 'new:module', inputs: n, faults, evaluated: n - faults, ...(faultExamples.length ? { threw: faultExamples[0] } : {}),
    requests: requests.slice(0, MODULE_NAMED).map(([what, inputs]) => ({ what, inputs })), ...(requests.length > MODULE_NAMED ? { requestsMore: requests.length - MODULE_NAMED } : {}),
    armed: armed.slice(0, MODULE_NAMED).map(([what, inputs]) => ({ what, inputs })), exports: exportKeys ?? [],
    claim: faults ? `the module's evaluation threw on ${faults} of ${n} seeded evaluations` : `the module evaluated without a throw on each of ${n} seeded evaluations; its requests and armed work at load are named` };
}

async function runPairOnce(opts) {
  resetHostNotes(); // (lane m-hard-survivors-host-truth) the notes are this unit's
  resetUnreadable(); // (lane m-merge-lean-render-total) the kinds this unit's run meets that the render cannot show
  probes = null; calleeProbes = null; // the branch probes are this unit's, set below when its search runs
  if (opts.unit === MODULE_UNIT) return runModuleUnit(opts);
  const { parent, candidate, unit, n = 200, seed = 1, ms = 2000, project = true, sequenceDepth = 2, sequenceBreadth = 4, sequenceInputs = 2, deep = false } = opts;
  deepMode.depth = deepDepth(deep); deepLog.rendered.clear(); deepLog.handles.clear(); deepLog.contexts.clear();
  const styles = stylesLayer({ parent: projectConfig(parent), candidate: projectConfig(candidate) }); let treeDone = false; // the styles layer reads every input both sides rendered, past the tree layer's witnesses too; each side's classes under its own project's Tailwind configuration (the nearest tailwind.config.* or CSS entry, exec/styles.mjs projectConfig)
  // a missing parent unit has no equality question
  if (!parent || !fs.existsSync(parent) || !unitNamed(ts.createSourceFile(parent, fs.readFileSync(parent, 'utf8'), ts.ScriptTarget.Latest, true), unit)) {
    return runNew(opts);
  }
  let plan; step('inputs');
  try { plan = inputPlan(parent, candidate, unit, { project, seed, values: opts.values, aliases: opts.candidateAlias ? [opts.candidateAlias] : [] }); } catch (e) { return { verdict: 'ASK', reason: `spec: ${e.message}` }; }
  const { spec, heaps } = plan;
  // (lane w9cz, design/w9cz-inputs-from-observation.md) observed calls first: the repository's test files whose imports
  // reach the unit's module (and the PR's own tests) run under the runner model with the unit wrapped; each call they
  // make is replayed on both sides as an input before any drawn one, admitted whatever the declared types say. The
  // observation takes a share of the unit's CPU bound. LEAN_BREAK=w9cz-observed: no test is found or run;
  // LEAN_BREAK=w9cz-observed-replay: the calls are recorded (bound.observed) but none is replayed
  // (lane hs-inputs-additive, design/hs-inputs-additive.md) the observed calls are an added source: they run after the
  // draws, the input search, the world search and the hunk sequences, which run as they do with no observation (the same
  // inputs, numbers, seeds and clock), in a phase of their own (lateInputs below), so they add inputs and sites and never
  // take a draw's, the search's start or its CPU. LEAN_BREAK=hs-inputs-additive: the observation first, as before
  const additive = !broken('hs-inputs-additive'), lateInputs = { ran: 0 };
  let observed = { calls: [], files: [], found: { direct: 0, transitive: 0, pr: 0, recorded: 0 }, cpuMs: 0 }, ownFiles = null;
  const observePhase = async (budgetMs) => {
    step('observed');
    // (lane r3-replay, design/recorded-replay.md) the calls the repository's own runner recorded of this unit (the checker's
    // file, recorded.mjs) take the observation's place: the same form, replayed as its calls are (bound.observed.recorded).
    // A caller's row (pr.mjs) reads its own calls so: both versions run the caller on them, the callee's lines its targets.
    // LEAN_BREAK=recorded-replay: lean's own observation, as before
    const rec = broken('recorded-replay') ? [] : recordedOf(recordedSource(opts), { unit, names: [candidate, parent, opts.sourceName ?? null, opts.candidateAlias ?? null] });
    if (rec.length) {
      const holds = (f) => (f && typeof f === 'object' ? ('$handle' in f || '$fake' in f || Object.values(f).some(holds)) : false);
      observed = { calls: rec.slice(0, n).map((c) => ({ file: c.testFile, test: c.test, args: c.args, this: c.this, construct: c.construct, before: c.before, nested: false, outcome: c.outcome ?? { pending: true }, requests: [], handles: c.args.some(holds) || holds(c.this) })), files: [], found: { direct: 0, transitive: 0, pr: 0, recorded: rec.length }, cpuMs: 0, recorded: rec.length };
      ownFiles = []; return;
    }
    try { observed = await observeCalls({ parent, candidate, unit, aliases: opts.candidateAlias ? [opts.candidateAlias] : [], prTests: opts.tests ?? [], seed, ms, project, maxCalls: n, budgetMs }); }
    catch (e) { observed = { ...observed, error: String(e && e.message).slice(0, 200) }; }
    ownFiles = observed.files; // (lane hs-inputs-additive) the files lean's own observation recorded calls from: the templates' filter, whatever source later takes the observation's place
  };
  if (!broken('w9cz-observed') && !additive) await observePhase(unitSecondsValue(opts.unitSeconds) * 1000 * OBSERVED_SHARE);
  // (lane hs-fixture-inputs, design/hs-fixture-inputs.md) the calls of the unit the package's test files write (fixtures.mjs
  // call templates), each an input after the observed calls and before the draws: draw t (the t-th generated draw, past the
  // enumerated heaps) with the template's literal arguments laid over it (gen.mjs applyCallTemplate): a test file the
  // observation could not run (a module it cannot load, a dialect the runner model lacks) still gives its calls' literals;
  // a file the observation ran and recorded calls from gives none (its calls are replayed by value, the observed calls)
  let replayed = broken('w9cz-observed-replay') ? [] : observed.calls; // (lane hs-inputs-additive) filled by the late phase
  const templatesOf = (more = false) => { if (!spec.fixtures?.calls?.length) return []; let guard = new Set(); try { guard = guardLiterals(candidate, unit, changedLines(fs.readFileSync(parent, 'utf8'), fs.readFileSync(candidate, 'utf8')).candidate); } catch { /* no changed line read: harvest order */ } const ran = new Set((additive && ownFiles ? ownFiles : observed.files).filter((f) => f.calls > 0).map((f) => path.resolve(f.file))); return templateInputs({ ...spec.fixtures, calls: spec.fixtures.calls.filter((c) => ran.has(path.resolve(c.file)) === more) }, guard, Math.min(FIXTURE_CALLS, Math.max(0, n - (additive ? 0 : replayed.length)))).map((c, t) => ({ template: c.args, from: c.from, draw: heaps.builders.length + (more ? FIXTURE_CALLS : 0) + t })); }; // (lane hs-inputs-additive) more: the templates of the files the observation recorded calls from, a source of their own on top (the observation never cuts the templates) // the calls of the branch the change sits in first (fixtures.mjs guardLiterals)
  // (lane hs-inputs-additive) the templates follow the observed calls in the late phase, as they followed them before the
  // draws: the files the observation recorded calls from give none, so they are read after it; their count is never cut
  // by the calls (n calls replayed first left no template at all)
  let templateCalls = additive ? [] : templatesOf(), moreTemplates = [];
  // (lane hs-inputs-additive) input j is drawn input j, and input n + q the q-th call the repository's tests give (the
  // observed calls, then the call templates), replayed in the late phase past the draws and the searches and seeded as
  // when it was input q (seedOf). Under LEAN_BREAK=hs-inputs-additive inputs 0..k-1 are those calls and input k + j is
  // drawn input j, as before
  const frontCalls = additive ? [] : [...replayed, ...templateCalls], k = frontCalls.length;
  let lateCalls = [];
  const callOf = (i) => (i < k ? frontCalls[i] : i >= n + k ? lateCalls[i - n - k] ?? null : null);
  const drawnIndex = (i) => (callOf(i) ? -1 : i - k);
  const observedTag = (i) => { const c = callOf(i); return c.template ? { file: c.from, test: 'call template' } : { file: observedFile(c.file), test: c.test, ...(c.handles ? { handles: true } : {}) }; };
  const lateBase = additive ? n + k : 0; // the input number of the first observed call
  const lateAt = (calls) => (calls.length && lateCalls.includes(calls[0]) ? lateCalls.indexOf(calls[0]) : 0), lateRan = (calls) => Math.max(0, Math.min(calls.length, lateInputs.ran - lateAt(calls))); // where a late source's calls begin among the late inputs, and how many of them ran
  const seedOf = (i) => (additive && i >= lateBase ? i - lateBase : i); // (lane hs-inputs-additive) the q-th observed call is seeded n + q, as when it was input q: its world answers are the ones it had
  const observedFile = (f) => (f ? (path.isAbsolute(f) ? path.relative(findRoot(candidate), f) : f) : null); // (lane r3-replay) a recorded call's test file is already the repository's path
  const classesOf = (env) => { const m = new Map(env.loadedClasses ?? []); for (const [name, C] of Object.entries(env.instanceClasses ?? {})) if (typeof C === 'function') m.set(name, C); return m; }; // the side's classes by name: the loader's (loadInner), the module's own instanceof operands first
  // the input search (search.mjs): on unless LEAN_SEARCH=0 or --no-search; with it lane B reaches for the unit's changed
  // statements (design/w9i-reach.md). LEAN_BREAK=w9i-reach restores the earlier rule: the w3c search behind its flag only
  const reachOn = process.env.LEAN_BREAK !== 'w9i-reach', unitStart = boundNow(); // (lane w9cx) the unit's CPU time so far, so the reach ceiling below is CPU time too
  const searchOn = opts.search ?? (process.env.LEAN_SEARCH ? process.env.LEAN_SEARCH === '1' : reachOn);
  const reach = searchOn && reachOn;
  const worldOn = (opts.world ?? process.env.LEAN_WORLD_SEARCH !== '0') && !broken('w9l-bounds'); // the world search (search.mjs searchWorld): on unless LEAN_WORLD_SEARCH=0 or its break
  let sPlan = null, wPlan = null; probes = null; calleeProbes = null;
  if (searchOn || worldOn) { // one plan: the input search's branch and reach probes when it runs, the value probes of the changed lines when the world search runs
    try { const p = searchPlan(parent, candidate, unit, (f) => fs.readFileSync(f, 'utf8'), { reach, resolve: codeFileOf }); if (searchOn) sPlan = p; if (worldOn) wPlan = p; probes = new Map(Object.entries(p.files).map(([f, e]) => [f, { ...e, table: searchOn ? e.table : null, reach: searchOn ? e.reach : [], values: worldOn ? e.values : [], meets: searchOn ? e.meets ?? [] : [] }])); calleeProbes = searchOn ? new Map(Object.entries(p.callees ?? {})) : null;  }
    catch (e) { if (searchOn) sPlan = { error: String(e && e.message).slice(0, 160) }; }
  }
  if (unitTrace) { const pl = sPlan ?? wPlan; unitTrace.statements = new Set(pl?.statements ?? []); unitTrace.targets = new Set((pl?.targets ?? []).filter((t) => !unitTrace.statements.has(t))); unitTrace.seen = new Set(); unitTrace.shapes = new Set(); tracePhase('plan done'); }
  // (m-hard-ask, design/handed-out.md) the changed lines of each side for the loader's handed-out marks (set per run)
  handedOutLines.clear(); handedDriven.drives = 0; handedDriven.fns.clear(); handedDriven.notMade = 0; handedDriven.ranByProgram = 0; handedDriven.noRecord = 0; handedDriven.apart = 0; if (!broken('handed-out-drive')) { try { const ch = sPlan?.changedLines ?? changedLines(fs.readFileSync(parent, 'utf8'), fs.readFileSync(candidate, 'utf8')); handedOutLines.set(path.resolve(parent), new Set(ch.parent)); handedOutLines.set(path.resolve(candidate), new Set(ch.candidate)); } catch { /* no lines: no marks */ } }
  // (lane w9bf, exec/drives.mjs) a changed line inside a function the unit hands out: the odd inputs run with no seeded fault
  const handedChange = (() => { try { const tP = fs.readFileSync(parent, 'utf8'), tC = fs.readFileSync(candidate, 'utf8'); const ch = sPlan?.changedLines ?? changedLines(tP, tC); const sf = (f, t) => ts.createSourceFile(f, t, ts.ScriptTarget.Latest, true, /x$/.test(f) ? ts.ScriptKind.TSX : ts.ScriptKind.TS); return changeInHanded(sf(parent, tP), unit, ch.parent) || changeInHanded(sf(candidate, tC), unit, ch.candidate); } catch { return false; } })();
  const worldStarts = []; // per input that ran on both sides: its draw, the world answers it consumed, whether the change infected it (the world search's start)
  // (p-reach-guards, design/deref-unblock.md) the kind a side's TypeError read a member of (`Cannot read properties of
  // null (reading 'k')`, `of undefined`): the thrown value itself (observe: raw), the engine's message; search.mjs unblockChanges
  const derefMember = (oP, oC) => { for (const o of [oP, oC]) { const e = o?.raw && Object.hasOwn(o.raw, 'threw') ? o.raw.threw : null, m = e && e.name === 'TypeError' && RUNTIME_MESSAGES.derefRead.exec(String(e.message)); if (m) return m[1]; } return null; }; // (p-reach-guards, design/own-deref-unblock.md) the member the TypeError read
  // (lane m-hard-survivors, design/throw-shape-repair.md) the shape error a run threw, either side: the member a read of null or undefined, a call or a construction of a non-function, or a write on a primitive named; null otherwise
  const shapeErrorOf = (oP, oC) => { if (broken('throw-shape-repair')) return null; for (const o of [oP, oC]) { const e = o?.raw && Object.hasOwn(o.raw, 'threw') ? o.raw.threw : null; if (!e || e.name !== 'TypeError') continue; const msg = String(e.message); let m = RUNTIME_MESSAGES.derefRead.exec(msg); if (m) return { member: m[1], kind: 'read' }; m = RUNTIME_MESSAGES.createProperty.exec(msg); if (m) return { member: m[1], kind: 'write' }; m = RUNTIME_MESSAGES.notCallable.exec(msg); if (m) return { member: m[1], kind: m[2] === 'function' ? 'call' : 'construct' }; } return null; };
  const derefOf = (oP, oC) => { for (const o of [oP, oC]) { const e = o?.raw && Object.hasOwn(o.raw, 'threw') ? o.raw.threw : null, m = e && e.name === 'TypeError' && /^Cannot (?:read|set) properties of (null|undefined)\b/.exec(String(e.message)); if (m) return m[1]; } return null; };
  const threwOf = (oP, oC) => !!(oP.outcome && Object.hasOwn(oP.outcome, 'threw')) || !!(oC.outcome && Object.hasOwn(oC.outcome, 'threw'));
  const ranOf = (sides) => (sides.parent.env.siteState.ran?.() ?? 0) + (sides.candidate.env.siteState.ran?.() ?? 0);
  // the guide of a run (compared.mjs): the literals the functions it entered on either side compare a read against; a
  // frame's site is a statement of its own function (patch.mjs statementMarks)
  const guideRunOf = (sides) => { const sites = new Map(); for (const s of [sides.parent, sides.candidate]) for (const f of s.env.siteState.frames?.() ?? []) { const x = f.site; if (x && x.file) sites.set(`${x.file}:${x.start}:${x.end}`, x); } return guideOf(sites.values(), comparedOfFile); };
  const catchAltsOf = (sides) => { const c = new Set(sides.candidate.env.answered.filter((a) => a.alts).map((a) => a.path)); return sides.parent.env.answered.filter((a) => a.alts && c.has(a.path)).map((a) => a.path); }; // (lane hs-faults) the calls both sides made inside a try block whose catch holds a change (fake.mjs faultDraw alts)
  const answeredOf = (sides) => { const seen = new Set(), out = []; for (const s of [sides.parent, sides.candidate]) for (const a of s.env.answered) if (!seen.has(a.path)) { seen.add(a.path); out.push(a); } return out; };
  // infected: the changed lines' values differ between the sides; at: how many world answers the sides had consumed when the first differing value was computed
  const infectionOf = (sides) => {
    const P = sides.parent.env.siteState, C = sides.candidate.env.siteState;
    if (JSON.stringify(P.values) === JSON.stringify(C.values)) return { infected: false, at: null };
    let j = 0; while (j < P.values.length && j < C.values.length && P.values[j] === C.values[j]) j++;
    const atOf = (S) => (j < S.valueAt.length ? S.valueAt[j] : Infinity); // a side with no value there: the other side computed it
    // falsy (design/w9ac-compare-literals.md): the sides computed as many values and each pair that differs is falsy on
    // both sides ('' against null): a truth test or `x || d` erases it, so the world search climbs such a draw last
    const falsy = P.values.length === C.values.length && P.values.every((v, k) => v === C.values[k] || (FALSY_SEEN.has(v) && FALSY_SEEN.has(C.values[k])));
    return { infected: true, at: Math.min(atOf(P), atOf(C)), ...(falsy ? { falsy: true } : {}) };
  };
  // ----- the hunks (design/w9cw-hunk-witnesses.md): the pair's changed regions (search.mjs changedLines), each a target
  // of the search on its own. A witness is attributed to the hunk its site lies in, else to the first hunk its input ran;
  // past the first witness the search goes on for the hunks with no witness yet; the record says per hunk what lean found
  const hunkPlan = sPlan && !sPlan.error && sPlan.hunks ? sPlan : wPlan && wPlan.hunks ? wPlan : null, allHunks = hunkPlan?.hunks ?? [], hunks = allHunks.filter((h) => h.unit); // allHunks: the file pair's, by id; hunks: the unit's own (the search's goals, the record)
  const valueHunksOf = (side) => probes?.get(path.resolve(side === 'parent' ? parent : candidate))?.valueHunks ?? [];
  const hunkHasValue = allHunks.map((h) => ['parent', 'candidate'].some((s) => valueHunksOf(s).some((ids) => ids.includes(h.id)))); // a hunk some value site of the unit spans: its running is its values' computing (w9bd `own`); one with none, a changed statement's completing
  const ranHunksOf = (sides) => { const out = []; for (const s of [sides.parent, sides.candidate]) for (const h of s.env.siteState.ranHunks ?? []) if (!out.includes(h)) out.push(h); return out; };
  // the view of a run the hunks' reading keeps: the hunks it ran and how, and each side's values with their sites, so the
  // run's `executed` and `infected` can be read for any set of hunks later (the goals of the search past a witness)
  const viewOf = (sides) => { const S = sides.parent.env.siteState, T = sides.candidate.env.siteState; return { ran: ranHunksOf(sides), value: new Set([...(S.ranValue ?? []), ...(T.ranValue ?? [])]), statement: new Set([...(S.ranStatement ?? []), ...(T.ranStatement ?? [])]), values: { parent: { values: S.values ?? [], valueAt: S.valueAt ?? [], valueKeys: S.valueKeys ?? [] }, candidate: { values: T.values ?? [], valueAt: T.valueAt ?? [], valueKeys: T.valueKeys ?? [] } } }; };
  const executedIn = (view, goals) => [...goals].some((h) => (hunkHasValue[h] ? view.value.has(h) : view.statement.has(h)));
  const infectionIn = (view, goals) => { // infectionOf over the value sites of the goal hunks alone
    const pick = (side) => { const V = view.values[side], H = valueHunksOf(side); const out = { values: [], valueAt: [] }; V.values.forEach((v, j) => { const k = V.valueKeys[j]; if ((H[k] ?? []).some((h) => goals.has(h))) { out.values.push(v); out.valueAt.push(V.valueAt[j]); } }); return out; };
    const P = pick('parent'), C = pick('candidate');
    if (JSON.stringify(P.values) === JSON.stringify(C.values)) return { infected: false, at: null };
    let j = 0; while (j < P.values.length && j < C.values.length && P.values[j] === C.values[j]) j++;
    const atOf = (S) => (j < S.valueAt.length ? S.valueAt[j] : Infinity);
    const falsy = P.values.length === C.values.length && P.values.every((v, k) => v === C.values[k] || (FALSY_SEEN.has(v) && FALSY_SEEN.has(C.values[k])));
    return { infected: true, at: Math.min(atOf(P), atOf(C)), ...(falsy ? { falsy: true } : {}) };
  };
  // the attribution of a difference (rule 1): the hunk whose lines hold its site (the candidate line, else the parent's).
  // A site in no hunk (a downstream line: a callee's statement, the return a changed value flows to) is attributed by
  // reversion on that input: the candidate with one hunk put back to the parent's text runs on the same input (its draw,
  // recipe and world answers), and the hunk whose reversion changes the candidate's observation is one the difference
  // needs: the first such in the order the input ran them. A reversion that leaves the code broken (a ReferenceError the
  // candidate does not throw: the hunk declares a name the others use) counts only when no other does. An input that
  // ran one hunk of the unit needs no reversion; one that ran none leaves the difference unattributed. The reversions
  // are at most REVERTED_HUNKS single-side runs per input, once per input. LEAN_BREAK=hunk-attribution: none
  const REVERTED_HUNKS = 8;
  // (the lead, design/every-cause.md "A new difference") the differences seen on the unit's differing inputs (their sites and
  // the paths inside the outcome at which the two sides differ), and the inputs whose causes were read for a new one
  const NEW_CAUSE_INPUTS = 4, causeSigs = new Set(); let newCauses = 0;
  const outcomePaths = (a, b, at = '', out = [], d = 0) => { if (out.length >= 8 || d > 12 || a === b) return out; const plain = (v) => v !== null && typeof v === 'object'; if (!plain(a) || !plain(b) || Array.isArray(a) !== Array.isArray(b)) { if (JSON.stringify(a) !== JSON.stringify(b)) out.push(at); return out; } for (const k of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) { if (out.length >= 8) break; outcomePaths(a[k], b[k], at ? `${at}.${k}` : k, out, d + 1); } return out; };
  const CAUSE_INPUTS = 4, causeInputs = new Set(); // (the lead, every-cause) the differing inputs of the unit whose every cause is read
  const revertedTexts = new Map();
  const revertedText = (id) => {
    if (!revertedTexts.has(id)) {
      const h = allHunks[id], P = fs.readFileSync(parent, 'utf8').split('\n'), C = fs.readFileSync(candidate, 'utf8').split('\n');
      const [a, b] = h.lines.candidate ?? [h.before.candidate, h.before.candidate - 1], [c, d] = h.lines.parent ?? [1, 0];
      revertedTexts.set(id, [...C.slice(0, a - 1), ...(h.lines.parent ? P.slice(c - 1, d) : []), ...C.slice(b)].join('\n'));
    }
    return revertedTexts.get(id);
  };
  const revertedRuns = new Map(); // per input (draw, recipe, world) and hunk: the sites at which the candidate with that hunk reverted differs from the candidate
  const siteOf = (where) => JSON.stringify([where?.field ?? null, where?.lines?.candidate?.start ?? where?.lines?.candidate?.line ?? parentLineOf(where)]); // a site as the reversions compare it: the field and the candidate's statement (the reverted side's own lines are not the parent's); a call the candidate drops, by its parent statement (lane w9ez)
  // (lane hs-edit-cause) the reversions of an input are run as they are asked for, each hunk once, at most REVERTED_HUNKS
  // per input in all: a site's own hunk may be asked for first (below), the hunks the input ran after it
  const causeByReversion = async (run, cands) => {
    const key = JSON.stringify([run.i, run.recipe ? recipeText(run.recipe) : null, run.world ?? null]);
    if (!revertedRuns.has(key)) revertedRuns.set(key, Object.assign(new Map(), { tried: new Set() }));
    const out = revertedRuns.get(key), dir = path.dirname(path.resolve(candidate)), base = path.basename(candidate);
    for (const id of cands) {
      if (out.tried.has(id)) continue;
      if (out.tried.size >= REVERTED_HUNKS) break;
      out.tried.add(id);
      const file = path.join(dir, `.lean_hunk_${id}_${base}`); // a virtual sibling: the loader reads it from memory (virtualFiles)
      const marked = markReverted(path.resolve(file)); // (design/hunk-search.md) emitted as the candidate is
      try {
        virtualFiles.set(path.resolve(file), revertedText(id));
        const s = await mountSides(run.i, run.recipe ?? null, run.world ?? null, [['candidate', file]], true, run.ledger ?? null);
        if (harnessAsk) { harnessAsk = null; continue; }
        const o = await observeSide(s, 'candidate');
        const e = o.outcome?.threw, msg = typeof e?.message === 'string' ? e.message : '';
        const needed = !!e && /is not defined|has already been declared|before initialization/.test(msg) && JSON.stringify(run.oC?.outcome?.threw ?? null) !== JSON.stringify(e); // the reversion broke the code: the hunk declares a name the others use
        out.set(id, { sites: new Set(JSON.stringify(o) === JSON.stringify(run.oC) ? [] : fieldDifferences(o, run.oC).map(siteOf)), needed });
        if (process.env.LEAN_HUNK_DEBUG) console.error(`hunk reversion: input ${key} hunk ${id} (${JSON.stringify(allHunks[id].lines)}): ${JSON.stringify([...out.get(id).sites])}${needed ? ' needed' : ''}; reverted outcome ${JSON.stringify(o.outcome).slice(0, 120)} candidate ${JSON.stringify(run.oC?.outcome).slice(0, 120)}`);
      } catch (e) { if (process.env.LEAN_HUNK_DEBUG) console.error(`hunk reversion: hunk ${id} failed: ${String(e && e.stack || e).slice(0, 400)}`); /* a reverted side that cannot run says nothing of the hunk */ }
      finally { virtualFiles.delete(path.resolve(file)); unmarkReverted(path.resolve(file), marked); }
    }
    return out;
  };
  // (the lead, design/every-cause.md) the hunk of a site is the hunk any line of its statement lies in, the first in
  // line order: a statement that holds a changed line is changed, on whichever of its lines the change is (a return
  // spread over five lines whose third changed was read by its first line alone, and its difference given to an
  // earlier hunk). LEAN_BREAK=site-span: the statement's first line alone, as before
  const SITE_SPAN = 400;
  const spanHunk = (side, s) => { const from = s?.start ?? s?.line, to = broken('site-span') ? from : Math.min(s?.end ?? from, from + SITE_SPAN); if (!Number.isInteger(from)) return -1; for (let l = from; l <= (Number.isInteger(to) ? to : from); l++) { const id = hunkPlan.hunkOf(side, l); if (id >= 0) return id; } return -1; };
  const siteHunk = (where) => { if (!hunkPlan) return -1; const L = where?.lines; let id = spanHunk('candidate', L?.candidate); if (id < 0) id = spanHunk('parent', L?.parent); return id; };
  // the attribution for one input: a function that marks a difference's witness with its hunk (where.hunk), after the
  // reversions the input's downstream sites need. run: { i, recipe?, world?, oC }. A downstream site goes to the first
  // hunk (in the order the input ran them) whose reversion changes the candidate at that site; else to the first whose
  // reversion changes it anywhere; else to the first hunk the input ran
  // (lane hs-edit-cause, design/hs-edit-cause.md) a site inside a hunk is that hunk's only when the hunk is a cause there:
  // on an input that ran more than one hunk of the unit, the site's hunk is put back first, and when the candidate with it
  // put back is the candidate at that site (the hunk changes nothing there: a requoted or reformatted line the difference
  // of an earlier hunk flows through), the site goes to the first hunk the input ran whose reversion changes the
  // candidate there (`reversion at the site`). A reversion that breaks the code, one that does not run, or no other hunk
  // that changes the site leaves the site its own hunk, as before. One more single-side run per such input, within
  // REVERTED_HUNKS. LEAN_BREAK=hs-edit-cause-site: a site inside a hunk is that hunk's, whatever its reversion does
  const attributionFor = async (sides, run, wheres) => {
    run = { ...run, ledger: sides?.candidate?.env?.choices?.shared ?? null }; // (design/common-world.md) the reverted sibling runs in the world of the pair it is compared with
    if (!hunkPlan || broken('hunk-attribution')) return (w) => w;
    const unitRan = ranHunksOf(sides).filter((h) => allHunks[h].unit);
    const ownSites = unitRan.length > 1 && !broken('hs-edit-cause-site') ? [...new Set(wheres.map(siteHunk).filter((h) => unitRan.includes(h)))] : [];
    const own = ownSites.length ? await causeByReversion(run, ownSites) : null;
    const notCause = (where) => { const h = siteHunk(where), r = own?.get(h); return !!r && !r.needed && !r.sites.has(siteOf(where)); }; // the site's hunk was put back, ran, and left the candidate as it was at the site
    // (the lead, design/every-cause.md) a difference names every hunk that causes it: on an input that ran more than
    // one hunk of the unit, each is put back in turn, and every hunk whose reversion changes the candidate at the site
    // is a cause (where.causes, beside where.hunk). Before, the first such hunk in the order the input ran them took
    // the difference and the others were silent: a second change that moves the same result had no finding at its
    // lines. The first CAUSE_INPUTS differing inputs of the unit, at most REVERTED_HUNKS runs each.
    // LEAN_BREAK=every-cause: one hunk per difference, as before
    const everyKey = JSON.stringify([run.i, run.recipe ? recipeText(run.recipe) : null, run.world ?? null]);
    const firstFew = causeInputs.has(everyKey) || causeInputs.size < CAUSE_INPUTS;
    let newCause = false; // ("A new difference") a difference new for the unit, on an input that ran a hunk with no witness yet
    if (run.oP && unitRan.length > 1 && !broken('new-difference-cause') && !broken('every-cause')) { const sig = JSON.stringify([wheres.map(siteOf), outcomePaths(run.oP.outcome, run.oC?.outcome)]), fresh = !causeSigs.has(sig); causeSigs.add(sig); if (fresh && !firstFew && newCauses < NEW_CAUSE_INPUTS) { const open = new Set(unwitnessedHunks()); if (unitRan.some((h) => open.has(h))) { newCause = true; newCauses++; } } }
    const every = unitRan.length > 1 && !broken('every-cause') && (firstFew || newCause);
    if (every) causeInputs.add(everyKey);
    const reverted = unitRan.length > 1 && (every || wheres.some((x) => siteHunk(x) < 0 || notCause(x))) ? await causeByReversion(run, unitRan) : null;
    const pick = (where) => {
      if (!reverted) return unitRan.length ? [unitRan[0], unitRan.length === 1 ? 'the one hunk the input ran' : 'the first hunk the input ran'] : [-1, null];
      const key = siteOf(where), ok = (h) => reverted.has(h) && !reverted.get(h).needed;
      const atSite = unitRan.find((h) => ok(h) && reverted.get(h).sites.has(key)) ?? unitRan.find((h) => reverted.has(h) && reverted.get(h).sites.has(key));
      if (atSite !== undefined) return [atSite, 'reversion at the site'];
      const anywhere = unitRan.find((h) => ok(h) && reverted.get(h).sites.size) ?? unitRan.find((h) => reverted.has(h) && reverted.get(h).sites.size);
      return anywhere !== undefined ? [anywhere, 'reversion'] : [unitRan[0], 'the first hunk the input ran'];
    };
    const causeAtSite = (where) => { const key = siteOf(where); return unitRan.find((h) => h !== siteHunk(where) && reverted?.has(h) && !reverted.get(h).needed && reverted.get(h).sites.has(key)); }; // (lane hs-edit-cause) the hunk that is a cause at a site its own hunk is not
    return (w) => {
      let id = siteHunk(w.where), how = 'site'; if (id < 0) [id, how] = pick(w.where);
      else if (notCause(w.where)) { const c = causeAtSite(w.where); if (c !== undefined) [id, how] = [c, 'reversion at the site']; }
      if (id >= 0) {
        const key = siteOf(w.where), also = every && reverted ? unitRan.filter((h) => h !== id && reverted.has(h) && !reverted.get(h).needed && reverted.get(h).sites.has(key)) : [];
        w.where = { ...w.where, hunk: hunkMark(id, how), ...(also.length ? { causes: also.map((h) => hunkMark(h, 'reversion at the site')) } : {}) };
      }
      return w;
    };
  };
  const hunkMark = (id, how) => ({ id, lines: allHunks[id].lines, ...(allHunks[id].before.parent || allHunks[id].before.candidate ? { before: allHunks[id].before } : {}), ...(allHunks[id].unit ? {} : { unit: false }), by: how }); // a witness's `where.hunk`
  // (lane m-hard-ask-flow-file-level) a witness one of whose sides holds no record at its difference (a drive the other
  // side never made: its run threw before, at a world fault only its own extra call met) is a witness of the unit, kept,
  // but no witness OF a hunk: the hunk's own search goes on (pair hs_host2_hunk_sequences: the drive witness after
  // fault-once hid hunk 11's re-render witness). LEAN_BREAK=one-sided-hunk: it witnesses its hunk, as before
  const twoSided = (w) => broken('one-sided-hunk') || !(w.where && 'parent' in w.where && 'candidate' in w.where) || (w.where.parent != null && w.where.candidate != null);
  const witnessedHunks = () => new Set(diffs.filter(twoSided).flatMap((w) => [w.where?.hunk?.id, ...(w.where?.causes ?? []).map((c) => c.id)]).filter((x) => x !== undefined && x !== null)); // (the lead) every cause of a difference is a witnessed hunk
  const unwitnessedHunks = () => { const won = witnessedHunks(); return hunks.map((h) => h.id).filter((id) => !won.has(id)); };
  // (lane w9ey, design/w9ey-hunk-sites.md) the sites' cap (WITNESS_SITES, sites.mjs) ends lane B only when every hunk of
  // the unit has a witness: a unit's first hunk may differ on every input at many sites and fill the cap before any
  // input reaches its second, and the draws ended there, with no search past them (the input search and the world
  // search run only while the cap is not held). Now, while a hunk has no witness: the cap holds no new site of a hunk
  // already witnessed (sites.mjs `hold`), the draws go on to their own bound (WITNESS_SHARE of the unit's seconds past
  // the first witness, the budget of n), and the searches run for the hunks left (their goals, lane w9cw) within their
  // own bounds. `extra.full` says the cap is held and no hunk is left. A file pair with no hunk plan, or under the
  // break, stops at the cap as before. LEAN_BREAK=w9ey-hunk-sites: the cap ends lane B whatever the hunks
  const hunksLeft = () => !!hunkPlan && !broken('w9ey-hunk-sites') && !broken('hunk-objective') && unwitnessedHunks().length > 0;
  const openOf = (w) => { const won = witnessedHunks(); return [w.where?.hunk?.id, ...(broken('new-difference-cause') ? [] : (w.where?.causes ?? []).map((c) => c.id))].filter((id) => id !== undefined && id !== null && !won.has(id)); }; // the hunks with no witness yet that a difference names: its hunk, and its other causes (design/every-cause.md "A new difference")
  const holdSite = (w) => openOf(w).length > 0;
  // (m-hard-ask, design/phase-keeps.md) the draws-only hold (holdDraws below) stands only while no run differs: a site kept, or a
  // later phase's run whose sides differ (before its replay), withdraws it, so a kill after that reads ASK as before
  // LEAN_BREAK=phase-keeps-withdraw: a later run that differs leaves the hold standing (tests/phase-keeps.mjs: a kill before
  // that difference is replayed then reads draws only)
  // LEAN_PHASE_KEEPS_TEST=stop-after-difference: past the hold each such difference is told the parent too (crumb.seen), after
  // the withdrawal, and the parent ends the worker there
  // Partial results lack the final two-sided completion account for a common-domain comparison.
  const holdCompared = make => { if (!plan.signature?.domain) tellHeld(make); };
  let drawsHeldOut = false, pastDraws = false; const withdrawDraws = () => { if (drawsHeldOut && !broken('phase-keeps-withdraw')) { drawsHeldOut = false; holdCompared(() => ({ withdrawn: 'a later phase saw the two sides differ' })); } if (pastDraws && process.env.LEAN_PHASE_KEEPS_TEST === 'stop-after-difference') { crumb.seen = (crumb.seen ?? 0) + 1; tellCrumb(); } };
  const keepSite = (w, sameInput = false) => { withdrawDraws(); if (!broken('new-difference-cause') && w.where?.causes?.length && diffs.sites?.has(siteKey(w.where))) { const opens = openOf(w); if (opens.length) w = { ...w, where: { ...w.where, opens } }; } /* ("A new difference") a difference at a site already held that names a hunk with no witness yet is a site of its own */ const atCap = keepDifference(diffs, w, sameInput, hunksLeft() ? holdSite : null); return atCap && !hunksLeft(); };
  // (lane hs-unit-cost, design/hs-unit-cost.md) what a search past a witness may still buy: a witness for a hunk of the
  // unit that has none. Once every hunk of the unit holds one, the input search and the unreached targets' turns end (the
  // world search and the hunk sequences already ran only for such hunks); the draws past the witness keep their own bound
  // (their sites). On the census of 60 units no search, world search or turn past a first witness witnessed a hunk the
  // draws had not (9 WITNESS units; the searches past it took 47 % of their CPU). A file pair with no hunk plan keeps the
  // searches past a witness, as before. LEAN_BREAK=hs-unit-cost-witnessed: the searches go on past every hunk's witness
  const searchLeft = () => !diffs.length || !hunkPlan || broken('hs-unit-cost-witnessed') || unwitnessedHunks().length > 0;
  let hunkRuns = 0; const hunkRan = new Map(); // the runs that ran on both sides, and per hunk how many ran it (the record's `inputs`)
  const noteRun = (sides) => { hunkRuns++; for (const h of ranHunksOf(sides)) hunkRan.set(h, (hunkRan.get(h) ?? 0) + 1); };
  FAULT_ENDED.clear(); FAULT_RATION.active = false; const faultReached = new Set(); let faultDiffered = false; // (lane m-hard-survivors, design/fault-once.md) a unit's runs start with no fault observed; rationing starts when a target is known unreached
  const drawHits = []; // per input that ran on both sides: the target branches it reached (the search's start)
  const behaviourRecords = pairRecords({ unit, parent, candidate, leanHead: opts.recordHead ?? 'unknown', seed, plan: sPlan }); // (lane w9ct) the two records the draws fill, one per side
  // (lane w9bm, design/w9bm-world-decided.md) per recipe that ran on both sides: the pairs its meet probes recorded that
  // did not meet (either side) and the world changes that meet them; the search's changes of that recipe list them first
  const meetsBy = new Map(), meetKey = (recipe) => JSON.stringify(recipeText(recipe));
  const listsBy = new Map(), metPool = []; // (lane hs-typed) per recipe the world's lists of its run (worldListsOf); the values every run's pairs compared against, the gates' other sides first
  // (lane w9bm) per recipe that ran on both sides: whether it threw and the untyped answers it consumed (the unblock
  // changes of its entry, search.mjs unblockChanges); a recipe one change further went further when it consumed more
  // of the world or no longer threw
  const blockBy = new Map();
  const faultEnds = { draws: 0, search: 0, sites: new Set() }; // (lane m-hard-survivors, design/fault-once.md) the runs that ended on a seeded fault, for the record (bound.faultEnded)
  // (lane m-hard-ask-fault-read, design/fault-once.md) the switch first, then the thrown value's message read as an own
  // data property only, in a try: a seeded fault is lean's own Error, its message a plain string; an accessor of the
  // unit's own error (a getter that throws) is never run here, so nothing it throws leaves the note
  // LEAN_BREAK=fault-read: the message read through its accessor, uncaught, as before
  const ownMessage = (e) => { if (broken('fault-read')) return String(e.message ?? ''); try { const d = e && (typeof e === 'object' || typeof e === 'function') ? Object.getOwnPropertyDescriptor(e, 'message') : null; return d && Object.hasOwn(d, 'value') && typeof d.value === 'string' ? d.value : ''; } catch { return ''; } };
  const noteFaultEnd = (oP, oC, recipe = null) => { if (broken('fault-once')) return; let site = null; for (const o of [oP, oC]) { const e = o?.raw && Object.hasOwn(o.raw, 'threw') ? o.raw.threw : null; const m = e && /^fault: (\S+)$/.exec(ownMessage(e)); if (m) { site = m[1]; break; } } if (!site) return; if (recipe && recipe.changes?.length) faultEnds.search++; else faultEnds.draws++; faultEnds.sites.add(site); FAULT_ENDED.add(site); }; // (lane m-hard-survivors, design/fault-once.md) a run that ended on a seeded fault: that call site faults no more
  const keepBlock = (recipe, sides, oP, oC) => { noteFaultEnd(oP, oC, recipe); if (!broken('fault-once') && sPlan && !sPlan.error && sPlan.targets?.length) { for (const h of hitsOf(sides) ?? []) faultReached.add(h); if (JSON.stringify(oP) !== JSON.stringify(oC)) faultDiffered = true; FAULT_RATION.active = !faultDiffered || sPlan.targets.some((x) => !faultReached.has(x)); } else FAULT_RATION.active = false; /* (fault-once) rationing only while a target is unreached */ if (!sPlan || sPlan.error || broken('w9bm-unblock')) return null; const now = { threw: threwOf(oP, oC), answered: answeredOf(sides), ran: ranOf(sides), hits: hitsOf(sides), deref: derefOf(oP, oC), shape: shapeErrorOf(oP, oC) }; { const k = derefMember(oP, oC); if (k && !broken('own-deref-unblock')) now.ownNull = ownDerefFields(ownOf(sides.parent), k, sPlan.ownReads, sides.parent.env.cache); } if (plan.replyUses?.length && !recipe.changes.length) now.replies = replyChangesForInput(plan.replyUses, sides, MEET_TIER); blockBy.set(meetKey(recipe), now); const prev = recipe.changes.length ? blockBy.get(meetKey({ from: recipe.from, changes: recipe.changes.slice(0, -1) })) : null; return !!prev && prev.threw && (!now.threw || now.answered.length > prev.answered.length); };
  // (lane hs-meet-callees) a recipe one change further ran more statements than the recipe it extends (either side)
  // (lane m-reach, design/m-reach-repeat.md) the places a run reached: the probe outcomes it hit and where each function call
  // it made last stood, per side. The search reads a climb's novelty from them (search.mjs REPEAT_CLIMBS)
  const placesOf = (sides) => { const out = new Set(hitsOf(sides) ?? []); for (const [tag, s] of [['P', sides.parent], ['C', sides.candidate]]) for (const f of s.env.siteState.frames?.() ?? []) { const x = f?.site; if (x && x.file) out.add(`${tag}|${x.file}:${x.start}:${x.end}`); } return out; };
  // (lane m-hard-ask-next-gates) a recipe one change further compared at a site the recipe it extends never compared at
  const readSitesBy = new Map();
  const newReadOf = (recipe) => { if (!recipe.changes.length || broken('new-read-keep')) return false; const now = readSitesBy.get(meetKey(recipe)), prev = readSitesBy.get(meetKey({ from: recipe.from, changes: recipe.changes.slice(0, -1) })); return !!now && !!prev && [...now].some((x) => !prev.has(x)); };
  // (the lead, design/list-receivers.md "A repair is a step") whether a try's run holds a list repair its base's run did not,
  // by the repairs' places (keepMeets `listed`). LEAN_BREAK=repair-steps: never
  const repairOf = (recipe) => { if (!recipe.changes.length || broken('repair-steps')) return false; const now = meetsBy.get(meetKey(recipe))?.listed ?? []; if (!now.length) return false; const prev = meetsBy.get(meetKey({ from: recipe.from, changes: recipe.changes.slice(0, -1) }))?.listed ?? [], key = (c) => JSON.stringify(c.at); return now.some((c) => !prev.some((p) => key(p) === key(c))); };
  // (design/kind-placed.md) whether a try's last change set a kind the program tested (a world-kind set: a record, a
  // list) and its run compared, through the object so made, a member a handle answers (a meetPairOf pair at a path
  // under the changed path) that its base's run had no pair at: the next meet is in this run alone. LEAN_BREAK=kind-placed: never
  // (design/diff-steps-asks.md) whether a try's last change set the body of an outside reply (a world change at a reply
  // path: fake.mjs replyText, env.replyPaths) and its own run read, on that body's parse, a member the body lacks
  // (run.mjs parsedReply: env.replyReads at that path): the run named the next member of the same answer.
  // LEAN_BREAK=diff-steps-asks: never
  const asksOf = (recipe, sides) => { if (!recipe.changes.length || broken('diff-steps-asks')) return false; const c = recipe.changes.at(-1); if (c?.op !== 'world' || !Array.isArray(c.at) || c.at[0] !== 'world' || c.at.length !== 2 || typeof c.at[1] !== 'string' || !sides.parent.env.replyPaths?.has?.(c.at[1])) return false; return (sides.parent.env.replyReads?.get(c.at[1])?.length ?? 0) > 0; };
  const placedOf = (recipe) => { if (!recipe.changes.length || broken('kind-placed')) return false; const c = recipe.changes.at(-1); if (c?.op !== 'world-kind' || !Array.isArray(c.at) || c.at[0] !== 'world' || c.at.length !== 2 || typeof c.at[1] !== 'string') return false; const under = (p) => typeof p === 'string' && p.startsWith(`${c.at[1]}.`); const now = (meetsBy.get(meetKey(recipe))?.pairs ?? []).filter((m) => under(m.at)); const prevBy = meetsBy.get(meetKey({ from: recipe.from, changes: recipe.changes.slice(0, -1) })); const prev = new Set((prevBy?.pairs ?? []).map((m) => m.at)); if (now.some((m) => !prev.has(m.at))) return true; if (broken('copy-source')) return false; const copied = (x) => (x?.absent ?? []).filter((m) => m.copy && m.at?.[0] === 'world' && (m.at[1] === c.at[1] || under(m.at[1]))).map((m) => `${m.at[1]}|${m.value}`); const was = new Set(copied(prevBy)); return copied(meetsBy.get(meetKey(recipe))).some((p) => !was.has(p)); }; // (design/copy-source.md) or a copy's member of the object it made
  const deeperOf = (recipe) => { if (!recipe.changes.length || broken('hs-meet-callees')) return false; const now = blockBy.get(meetKey(recipe)), prev = blockBy.get(meetKey({ from: recipe.from, changes: recipe.changes.slice(0, -1) })); return !!now && !!prev && now.ran > prev.ran; };
  // (lane hs-proposal-reach) the places the run's read sites took (siteState.pr), by the site's text: changesOf `reads`
  const readsBy = new Map();
  const keepReads = (recipe, sides) => { if (!sPlan || sPlan.error) return; const out = []; for (const s of [sides.parent, sides.candidate]) for (const r of s.env.siteState.reads ?? []) { const site = probes?.get(r.file)?.reads?.[r.k]; if (site && out.length < 16 && !out.some((x) => x.text === site.text && x.at === r.at)) out.push({ text: site.text, at: r.at }); } if (out.length) readsBy.set(meetKey(recipe), out); };
  const keepMeets = (recipe, sides) => {
    if (!sPlan || sPlan.error || broken('w9bm-meet')) return;
    if (!broken('new-read-keep')) readSitesBy.set(meetKey(recipe), new Set([...(sides.parent.env.siteState.metSites ?? []), ...(sides.candidate.env.siteState.metSites ?? [])]));
    const pairs = []; for (const s of [sides.parent, sides.candidate]) for (const m of s.env.siteState.meets ?? []) if (!pairs.some((x) => Object.is(x.a, m.a) && x.at === m.at && x.cls === m.cls && JSON.stringify(x.bs) === JSON.stringify(m.bs))) pairs.push(m);
    const grows = broken('hs-meet-callees') ? [] : growsOf(sides.parent); // (lane hs-meet-callees) the input lists a for-of of a meet span ran over empty or absent
    const replies = replyChanges(sides.parent.env); // (lane m-hard-ask-shape-gaps) an outside reply's body texts
    const listed = listedMeetChanges(sides.parent); // (the lead, design/list-receivers.md) plain records a list method was called on
    if (pairs.length || grows.length || replies.length || listed.length) meetsBy.set(meetKey(recipe), { pairs, grows, listed, absent: broken('hs-meet-callees') ? [] : absentMeetChanges(sides.parent, pairs), world: [...worldMeetChanges(worldLeavesOf(sides.parent.env), pairs, sides.parent.env.untyped ?? new Set(), sides.parent.env.shapes?.parsed ?? null, sides.parent.env.shapes?.texts ?? null), ...holdsChanges(sides.parent.env, pairs, ownOf(sides.parent)), ...replies] }); // (lane hs-member-search) the parsed leaves of the world take the parser's strings too
    if (!broken('hs-typed-lists')) { for (const m of pairs) for (const b of [...m.bs, m.a]) if (metPool.length < 16 && b !== null && b !== undefined && ['string', 'number', 'boolean'].includes(typeof b) && !metPool.some((x) => Object.is(x, b))) metPool.push(b); const ls = worldListsOf(sides.parent.env); if (ls.length) listsBy.set(meetKey(recipe), ls); }
  };
  const hitsOf = (sides) => { const h = new Set([...sides.parent.env.siteState.hits, ...sides.candidate.env.siteState.hits]); return sPlan?.withSplits ? sPlan.withSplits(h) : h; }; // with the split targets the two sides' outcomes reach (search.mjs searchPlan, lane w9dd)
  // executed (design/w9bd-early-exit.md): whether a run ran the changed code, either side: a value of the changed lines
  // computed (the value probes), or, where the changed lines hold no value to compute, a changed statement completed; null
  // when no probe can tell
  const valueSiteCount = (wPlan?.values?.parent ?? 0) + (wPlan?.values?.candidate ?? 0);
  let executedAny = false; const exits = []; // (unreached-edit) whether any run ran the changed code; per draw, where it left (exitOf)
  const ran0 = (sides) => { const x = executedOf(sides); if (x) executedAny = true; return x; };
  // where a draw left the unit (the parent side; the two sides agree on a draw that ran the change on neither): a throw
  // at the statement it was thrown from, or a return; who raised a throw (a seeded fault of the world, the engine on a
  // value, the program); and the world answer the run read last before it left
  const engineRaisedError = (e) => (e instanceof Error || Object.prototype.toString.call(e) === '[object Error]') && !programBuilt.has(e);
  // A unit that returned and handed out a function its drive threw in (the change inside that function) left there: the
  // drive's throw, at the statement of the driven function it was at
  const exitOf = (sides, o) => {
    const drive = !(o.outcome && Object.hasOwn(o.outcome, 'threw')) ? (o.drives ?? []).find((d) => d && d.threw) : null;
    const threw = !!drive || !!(o.outcome && Object.hasOwn(o.outcome, 'threw'));
    const site = drive ? drive.site : threw ? o.site : (sides.parent.env.siteState.completed ?? null);
    const thrown = drive ? drive.threw : o.outcome?.threw, e = threw && !drive ? o.raw?.threw : undefined;
    const msg = typeof thrown?.message === 'string' ? thrown.message : null, fault = msg && msg.startsWith('fault: ') ? msg.slice(7) : null;
    const by = !threw ? null : fault ? 'fault' : drive ? (Object.hasOwn(thrown ?? {}, 'message') ? 'program' : 'engine') : e && engineRaisedError(e) ? 'engine' : 'program'; // a rendered error carries its message only when the program built it (fake.mjs render)
    const last = sides.parent.env.answered.at(-1) ?? null;
    return { kind: threw ? 'throw' : 'return', ...(drive ? { in: 'drive' } : {}), file: site?.file ? path.relative(roots.parent, site.file) : null, line: site?.start ?? null, ...(by ? { by } : {}), world: fault ? `fault:${fault}` : last ? `${last.path} = ${last.kind}` : null };
  };
  const executedOf = (sides) => {
    if (valueSiteCount > 0) return !!(sides.parent.env.siteState.ranOwn || sides.candidate.env.siteState.ranOwn); // a value site that evaluates the change itself (search.mjs valueSites own), not one that only creates the function holding it
    if (!reach || !sPlan?.statements?.length) return null;
    const hits = hitsOf(sides); return sPlan.statements.some((t) => hits.has(t));
  };
  // the unit's changed statements an input completed (either side), as `<side> <line>`: a witness carries them, and one
  // that completes a statement no kept witness completed is its own site (exec/sites.mjs keepDifference)
  const reachedOf = (hits) => (reach && sPlan?.statements && hits ? [...new Set([...sPlan.statements.filter((t) => hits.has(t)).map((t) => { const d = sPlan.statementOf(t); return `${d.side} ${d.line}`; }), ...(sPlan.changedArms ?? []).filter((x) => hits.has(x.tag)).map((x) => `${x.side} ${x.line}`)])] : null); // the changed statements a run completed, and (reach-changed-arms) the outcomes whose arm holds a changed line
  const unitRecord = opts.unitRecord;
  unitRecord.drawDomain = { status: 'recorded', parameters: spec.params.map(p => ({ name: p.name, spec: p.spec, optional: !!p.optional, count: 0, families: {} })), requested: n, seed, heaps: heaps.builders.length, known: knownLength(spec), boundaryWalk: spec.shaped ? walkLength(spec) : 0 };
  const roots = { parent: findRoot(parent), candidate: findRoot(candidate) };
  setRoots(sideLocations(parent, candidate, roots)); // the directories lean loaded the two copies from render as one token (fake.mjs setRoots)
  factFiles = new Set([path.resolve(parent), path.resolve(candidate)]); // the callee facts' record: each side's own file (callee-trace.mjs)
  const factSides = { parent: {}, candidate: {} }; // per side, per call site of its file: what lane B saw the calls do (bound.calleeFacts)
  const replayOf = new Map(); // (lane m-speed, design/witness-control.md) a search or world witness's input text -> what a replay needs: the recipe (and the world's answers), so the control can run it again
  const diffs = [], records = []; // records: the unit's built-in calls of the library table, checked against it at the end
  const bridgeSeen = { calls: new Set(), callbacks: new Set() }; // the bridge calls the fake for an unset global answered on the parent's mounts, and the callbacks it fired, by path (exec/bridge.mjs)
  const states = []; // every state lane B reached: the input as drawn and, for a rendered unit, the tree it rendered (bound.states)
  let harnessAsk = null, loadDiffers = null, sawJsx = false, timeoutAt = null; const skipped = [], oneSided = [], escaped = [], budgetSkipped = [], budgetStops = [], clockCuts = []; // budgetSkipped (design/budget-input.md): inputs both sides stopped at the environment's count // escaped (design/escaped-input.md): the inputs lean's own observation failed on // timeoutAt: where the first timed-out input stood (stoppedAt)
  const reached = { body: 0, guard: 0 }; let firstGuard = null; // per input: whether the call got past its guards (atGuard), the bound's count
  const knownRun = spec.known ? { inputs: 0, body: 0 } : null; // the inputs of the known phase (the project's listed values) and how many of them reached the body
  let recorderRetries = 0; // inputs re-run without the recorder after a harness stop under it (its wrapper deepens the stack and costs a little time); the verdict never depends on the recorder
  const sharedFree = sharedFreeReads(parent, candidate), runFree = new Set(); // the names both versions read undeclared, and those a call has met (freeReads)
  const freeThrown = (o) => { const e = o?.raw && Object.hasOwn(o.raw, 'threw') ? o.raw.threw : null, m = e && e.name === 'ReferenceError' && /^([A-Za-z_$][\w$]*) is not defined$/.exec(String(e.message)); return m && sharedFree.has(m[1]) && !runFree.has(m[1]) ? m[1] : null; }; // the thrown value itself (observe: raw), whose engine-made message the outcome omits
  // (p-reach-guards, design/search-free-globals.md) a search run (an input search's or the world search's try) that throws
  // the ReferenceError of a name both versions read undeclared meets it as a draw does (the draw loop below): the name is
  // set as the environment's fake from then on and the try runs once more. A gate past such a read (`usage &
  // GPUBufferUsage.INDEX` behind a branch only a search change opens) was reached by no try: each threw there.
  // LEAN_BREAK=search-free-globals: the try stays its ReferenceError, as before
  // (lane m-hard-ask, design/free-name-every-run.md) a run of the searches (the input search, the world search) that
  // threw on a name the host sets (sharedFreeReads) sets it and runs the input again, as a draw does (runInput): the first
  // input that reaches such a read is often a search's, past a guard no draw met, and before, its run stood as a throw and
  // the code behind the read stayed unreached on every later run (a host's flag table read past a class test of a world
  // answer, a test met only by a world class change). Each pass sets one more name of the file's
  // free reads, so it ends. LEAN_BREAK=free-name-every-run: a search's run stands as it threw, as before
  const searchFree = async (got, mount) => {
    if (broken('search-free-globals') || broken('free-name-every-run')) return got; // (merge, lane/batch2) one mechanism under two lanes' names: either switch restores the try's ReferenceError, as before
    let { sides, oP, oC } = got;
    for (let x; (x = freeThrown(oP) ?? freeThrown(oC));) { runFree.add(x); sides = await mount(); if (harnessAsk) { harnessAsk = null; return null; } [oP, oC] = await observeBoth(sides, false); }
    return { sides, oP, oC };
  };
  const mountedEnvs = {};
  // (lane m-envload, design/env-draw.md) a module whose load stopped on an environment value: the value lean drew (envPlan.draws),
  // the same on every side and every input; trialLoads loads each side once under a candidate assignment. LEAN_BREAK=env-draw: none
  const envPlan = opts.envConfig ? { tried: true, draws: new Map(Object.entries(opts.envConfig.draws)), found: null } : { tried: false, draws: null, found: null };
  if (opts.envConfig) unitRecord.envDrawn = { by: 'lean', draws: { ...opts.envConfig.draws }, sources: { ...opts.envConfig.sources }, configuration: true, forms: opts.envConfig.forms ?? null, trials: 0 }; // (lane m-envload, the lead's word of 24 Nov) a configuration lean compares after the first assignment: the values given, no search
  const trialLoads = async (sidesFiles, draws) => { const reads = new Map(); let ok = true; for (const [name, file] of sidesFiles) { const trial = new Environment(seed * 7919); trial.shapes = spec; trial.envDraws = draws; if (runFree.size) trial.freeGlobals = new Set(runFree); try { sandbox(trial, roots[name]).load(file); if (trial.loadThrew) ok = false; } catch { ok = false; } for (const [k, v] of trial.envReads ?? []) reads.set(k, v); dropLoadTimers(trial); } return { ok, reads }; };
  // (lane r3-replay, design/recorded-replay.md) a method's recorded call whose receiver's construction is recorded: on each
  // side the side's class builds the receiver on the recorded arguments and it takes its earlier calls in their order, so
  // its private fields, closures and internal slots are the ones the test made; the unit is then called on it. Null for
  // any other call (the receiver's recorded fields, fillReceiver, as before). LEAN_BREAK=recorded-sequence: always null
  const recordedReceiver = async (exportsObj, call, env, i, classes, ids) => {
    if (!spec.isMethod || spec.isStatic || broken('recorded-sequence') || !Array.isArray(call.before)) return null;
    const at = call.before.map((b) => b.construct).lastIndexOf(true); if (at < 0) return null;
    const Cls = (exportsObj?.__lean_units ?? {})[spec.className] ?? exportsObj?.[spec.className]; if (typeof Cls !== 'function') return null;
    const args = (xs, where) => xs.map((a, k) => revive(a, env, `obs#${i}.${where}${k}`, classes, 0, ids));
    let self; try { self = guardedCall(env, () => Reflect.construct(Cls, args(call.before[at].args, 'new.arg')), ms); } catch { return null; }
    if (call.this && typeof call.this === 'object' && Object.hasOwn(call.this, '$id')) ids.set(call.this.$id, self);
    for (const [k, b] of call.before.entries()) {
      if (k <= at || b.construct) continue;
      let fn; try { fn = self[b.member]; } catch { fn = undefined; }
      if (typeof fn !== 'function') return null;
      try { const r = guardedCall(env, () => Reflect.apply(fn, self, args(b.args, `before${k}.arg`)), ms); if (r && typeof r.then === 'function') await Promise.resolve(r).catch(() => {}); } catch { /* it threw in the test too, or here: the receiver keeps what it did */ }
    }
    const member = spec.member ?? spec.unit.split('.')[1];
    return { self, call: (drawn) => (spec.accessor === 'get' ? self[member] : spec.accessor === 'set' ? ((self[member] = argsFor(spec, drawn)[0]), undefined) : self[member](...argsFor(spec, drawn))) };
  };
  const testsOfSide = {}; // (build B) each side's own instance tests, read at its load: the other side gives them too
  // (lane m-hard-survivors-one-argument, design/one-argument.md) the row key bound.sameArgument: every distinct input
  // mounted on both sides (the draws and the searches' changes), those compared, those dropped by cause, and those drawn
  // apart (today's ASK, compared); an input is counted once, however often it is mounted again
  const commonObserved = new Set();
  const boundaryDomain = !broken('declaration-witness') && plan.signature?.domain;
  const jointAgreed = new Set(), setAside = { parent: new Set(), candidate: new Set() };
  const excludedRecipes = new Map();
  const sameArg = { drawn: 0, compared: 0, dropped: 0, byCause: {}, drawnApart: 0 }, sameArgSeen = new Set();
  let quiet = false, quietHandles = false; // quietHandles: the pass also gave the world's plain answer (a handle) where a varied answer had ended a run; (lane m-loadfail, design/quiet-pass.md) the quiet pass is running: every environment mounted from now on draws no seeded fault
  const captureChoices = !broken('witness-world-choices');
  const worldChoicePlan = captureChoices && opts.replay?.worldChoices ? mountedChoices(opts.replay.worldChoices) : null;
  const mountSides = async (i, recipe = null, world = null, files = [['parent', parent], ['candidate', candidate]], aside = false, world0 = null) => { // world0 (design/common-world.md): the ledger of the pair a side mounted aside is compared with // files, aside (design/w9cw-hunk-witnesses.md): a side mounted aside (the candidate with one hunk reverted) records no fact // a fresh environment per side for input i, the unit picked, the inputs drawn; a search recipe's changes applied to the drawn input (search.mjs)
    const sides = {}, recipesOf = {};
    const pairWorld = aside && broken('common-world-aside') ? null : world0 && !broken('common-world') ? new Map(world0) : commonWorld(); // (the lead, design/common-world.md) one ledger for the sides of this mount; a copy of the compared pair's for a side mounted aside (what it asks beyond is its own, not written back). LEAN_BREAK=common-world-aside: a side mounted aside draws its own
    const j = drawnIndex(i); // (lane w9cz) the drawn index; an observed input (j < 0) is seeded past the drawn ones
    let ownThrows = null; // (lane m-merge-lean) the sides whose own module threw at load with no call into lean's world (loadInner)
    for (const [name, file] of files) {
      const env = new Environment(seed * 7919 + (j >= 0 ? j : n + seedOf(i)));
      env.shapes = spec;
      if (envPlan.draws) env.envDraws = envPlan.draws; // (lane m-envload)
      if (opts.replay?.vary && (!opts.replay.history || i === opts.replay.input)) { env.replaySalt = 0x2d1f5a5a; env.replayRng = makeRng(((seed * 7919 + (j >= 0 ? j : n)) ^ 0x2d1f5a5a) >>> 0); } // (design/witness-replay.md) the clock and Math.random moved, the replay's own
      // (lane hs-pair-typed-drives) a function the unit hands out in what it returns is driven on arguments drawn by its
      // declared parameter types, as the candidate-only path drives it (new-unit.mjs handedDraws; run.mjs driveOne): the
      // same types on both sides, so the same drawn values. Untyped, a drive drew a fake or a pool value per argument: a
      // tool handler given a string for its context threw at its first guard on both sides, every call, and the call the
      // edit dropped below the guards never ran (n8n#42438~h3: ASK, now WITNESS). LEAN_BREAK=hs-pair-typed-drives: untyped
      if (!aside && !broken('hs-pair-typed-drives')) handedDraws(env, spec.handedParams);
      if (quiet && !broken('quiet-pass')) { env.quietFaults = true; if (quietHandles) env.handlesOnly = true; } // (lane m-loadfail) the quiet pass: no seeded fault; the plain answer of the world (a handle, fake.mjs handlesOnly) where a varied answer ended a run
      if (!aside && !broken('handed-out-drive') && spec.handedParams) env.handedOwn = (fn) => { try { return spec.handedParams(HANDED_OWN, fn); } catch { return null; } }; // (m-hard-ask, design/handed-out.md)
      if (quietInput(handedChange, i)) env.quietFaults = true; // (lane w9bf) no seeded fault on this input (drives.mjs)
      if (runFree.size) env.freeGlobals = new Set(runFree);
      let exportsObj;
      mountedEnvs[name] = env; // (lane w9cp) the bound names what each side's loader took from the repository
      try { exportsObj = sandbox(env, roots[name]).load(file); realmGuard(name, `load (input ${i})`, i); } catch (e) { realmGuard(name, `load (input ${i})`, i); if (e && e.ownThrow && files.length > 1) { (ownThrows ??= []).push([name, String(e.message).slice(0, 200)]); continue; } harnessAsk = `${name}: load failed: ${String(e && e.message).slice(0, 200)}`; if (!aside) console.error(`lean: ${name}: load failed (input ${i}): ${String(e && e.stack || e).split('\n').slice(0, 6).join(' | ').slice(0, 900)}`); break; } // (lane w9g34) the stack's head on stderr, where the record keeps its tail: a load that failed once in six runs of one tree (typescript-go#4030~h1, `Unexpected token '.'`) left only its message
      // (lane m-envload, design/env-draw.md) the load stopped after it read an environment value: lean draws values of the forms the code asks for, loads both sides again with them and mounts again. LEAN_BREAK=env-draw: as before
      if (envPlan.draws && unitRecord.envDrawn && !aside) noteLoadedUnder(unitRecord.envDrawn, env); // (lane m-envload) the values this input's load read of the drawn variables
      if (env.loadThrew && !envPlan.tried && !aside && !broken('env-draw') && env.envReads?.size) { envPlan.tried = true; const found = await drawSearch({ names: [...env.envReads.keys()], texts: [...moduleTexts(parent), ...moduleTexts(candidate)], tryLoad: (draws) => trialLoads(files, draws) }); unitRecord.envDrawTrials = found ? found.trials : null; if (found?.draws) { envPlan.draws = found.draws; envPlan.found = found; unitRecord.envDrawn = { by: 'lean', draws: Object.fromEntries(found.draws), sources: Object.fromEntries(found.sources), forms: found.forms, trials: found.trials.length, tied: found.tied.list.slice(0, 40), tiedHeld: found.tied.held }; return mountSides(i, recipe, world, files, aside); } }
      env.receiverDraw = j; // (lane m-hard-ask-public-state) the draw a constructed receiver's open fields follow
      let u = pickUnit(exportsObj, spec, env);
      if (!u) { harnessAsk = env.callbackRefusal ?? `${name}: unit ${unit} not exported`; break; }
      env.instanceClasses = moduleClasses(exportsObj); standIns(env, env.ctx, env.instanceClasses, libGlobalNames(), (code) => vm.runInContext(code, env.ctx)); // the classes the unit's file tests against, and a stand-in for a host class the sandbox lacks (instances.mjs)
      await new Promise((r) => setImmediate(r)); // let load-time continuations settle
      env.trace.length = 0; env.pending.length = 0; env.calls.clear(); dropLoadTimers(env); // what the module did while loading is not the unit's behaviour
      if (probes) env.siteState.hits = new Set(); // the branches the call reaches, not the load
      const kinds = recipe?.changes?.filter((c) => c.op === 'world-kind').map((c) => [c.at[1], c.value]) ?? []; // (lane w9bm) the reach search's unblock changes (search.mjs unblockChanges): the world search's menu, set the same way
      if (captureChoices && (!aside || pairWorld)) env.choices = new WorldChoices(aside ? null : worldChoicePlan, pairWorld); // a side mounted aside mounts no replay plan, as before, and is in the pair's world
      env.answered.length = 0; env.worldSet = world?.length || kinds.length ? new Map([...(world ?? []), ...kinds]) : null; if (probes) { env.siteState.values = []; env.siteState.valueAt = []; env.siteState.valueKeys = []; env.siteState.ranOwn = false; env.siteState.ranHunks = []; env.siteState.ranValue = []; env.siteState.ranStatement = []; } // the hunks the call runs (noteHunks), not the load
      if (sPlan && !sPlan.error) { env.siteState.meets = []; env.siteState.reads = []; env.siteState.meetHeld = null; env.siteState.boundOps = null; env.siteState.boundHeld = null; env.siteState.empties = []; env.siteState.held = []; env.siteState.heldPrims = []; env.siteState.truthPrims = []; env.siteState.truthAnswers = []; env.siteState.truthFalsy = []; env.siteState.absentLoops = 0; env.siteState.flagHeld = null; env.siteState.flagAll = null; env.siteState.parsedTimes = null; } // the meet pairs of the call (search.mjs meetMarks), not the load
      env.untyped = null; env.worldEdits = worldEditsOf(recipe); if (env.worldEdits) for (const [p, v] of env.cache) if (env.worldEdits.has(p)) env.cache.set(p, env.edited(p, v)); // (lane w9bm) the recipe's meet changes of the world's answers: one the load already made takes them too
      if (env.worldEdits && !broken('hs-proposal-reach-reads')) for (const [p, es] of env.worldEdits) { const e = es.find((x) => !x.keys.length); if (e && p.startsWith('drive#') && !env.cache.has(p)) env.cache.set(p, e.value); } // (lane hs-proposal-reach) a drive place a search change sets: a member drawn through a handle of the drive answers it (fake.mjs drawn, driveEdits) // (lane w9bm) the recipe's meet changes of the world's answers: one the load already made takes them too
      if (wPlan) { let at = env.siteState.current, ran = 0; const frames = new Set(); Object.defineProperty(env.siteState, 'current', { get: () => at, set: (v) => { at = v; ran++; if (v && frames.size < 4096) frames.add(v); }, enumerable: true, configurable: true }); env.siteState.ran = () => ran; env.siteState.frames = () => frames; } // the statements the call runs, every loaded file (each statement mark sets current): how far a world search's run got // the world answers and the changed lines' values of the call, not the load; a world recipe's answers (search.mjs searchWorld)
      let inputs;
      captureActive(env, false);
      try {
        if (recipe?.declarationProbe?.edge !== undefined) {
          inputs = boundaryDomain && boundaryDomain.edge(recipe.declarationProbe.edge);
          if (!inputs) { harnessAsk = 'the recorded declaration edge is unavailable'; break; }
          enterWorld(env, spec, j, inputs);
        } else if (j >= 0) inputs = plan.draw(j, env);
        else { // (lane w9cz) an observed call: its values revived on this side, its receiver's fields set on the side's receiver, the world entered as for a draw
          const call = callOf(i), classes = classesOf(env);
          if (call.template) inputs = applyCallTemplate(plan.draw(call.draw, env), spec, call.template, makeRng(seed * 7919 + n + seedOf(i))); // (lane hs-fixture-inputs) a test's call written in its file: a draw with its literal arguments
          else {
          const ids = new Map(); // (lane r3-replay) one object per `$id` over the call's arguments and its receiver's fields
          const made = await recordedReceiver(exportsObj, call, env, i, classes, ids); // (lane r3-replay) the receiver its recorded construction and earlier calls make
          if (made) u = { ...u, receiver: made.self, call: made.call };
          inputs = reviveCall(call, env, spec, i, classes, ids);
          if (!made && spec.isMethod && call.this && u.receiver) fillReceiver(u.receiver, call.this, env, `obs#${i}`, classes, ids);
          enterWorld(env, spec, n + seedOf(i), inputs);
          }
        }
      } catch (e) { if (e instanceof BudgetError) { harnessAsk = `input ${i}: budget: ${e.message}`; break; } throw e; }
      const ownTests = instanceTestsOf(unitFunctionOf(exportsObj, spec)); if (!aside) testsOfSide[name] = ownTests;
      if (j >= 0 && instanceInput(j)) otherSideClasses(env, exportsObj, testsOfSide[name === 'parent' ? 'candidate' : 'parent']);
      if (j >= 0 && instanceInput(j)) giveInstances(env, inputs, (env.measureTests = bothSidesTests(ownTests, testsOfSide[name === 'parent' ? 'candidate' : 'parent'])), (t, f) => `instance#arg${t.param}.${[...t.path, f].join('.')}`); // a parameter the unit tests with instanceof: an instance of the class on every other input (instances.mjs)
      // `fits` is spec.mjs's: whether a value is one of its declared type. The share test of the searches past a witness is
      // `shareFits` (lane w9fd); while it was named `fits` too, it hid this one in runPair, and every search change ran
      // whatever type it left (type_tests hasKey: WITNESS on { kind: 'a', right: 100 }, a value of neither union member)
      const typed = recipe?.changes.length && !broken('w9l-typed') ? spec.params.every((p, k) => k >= inputs.length || fits(p.spec, inputs[k], spec.defs, 0, true)) : false; // a search's change keeps a draw its declared types admit admitted: each leaf fits its own type, the whole value must still fit (a tag set to another member of a union whose fields it then lacks is no input of the type)
      const admittedAim = () => {
        if (!recipe?.aim) return true;
        const [edit] = recipe.changes;
        // Replacing one whole scalar cannot change another parameter. Other
        // arguments (including generated callbacks) stay exactly as drawn.
        if (edit.at.length === 1 && (inputs[edit.at[0]] === null || ['string', 'number', 'boolean'].includes(typeof inputs[edit.at[0]])))
          return fits(spec.params[edit.at[0]]?.spec, inputs[edit.at[0]], spec.defs, 0, true);
        return spec.params.every((p,k) => k >= inputs.length || fits(p.spec, inputs[k], spec.defs, 0, true));
      };
      if (!admittedAim()) { harnessAsk = `search: draw ${i} is outside its declared type`; break; }
      if (recipe && !applyRecipe(inputs, recipe, Object.assign((at, sp) => { const p = at.map((k, q) => (q === 0 ? `arg${k}` : typeof k === 'number' ? `[${k}]` : `.${k}`)).join(''); return env.fake(p, sp, standInShape(sp)); }, { instance: (cls) => classAnswer(env, cls) }))) { harnessAsk = `search: a change of input ${i} did not apply`; break; } // (lane hs-search-depth) a `handle` change: a fresh handle at the leaf's path, as gen.mjs draws a service; (lane hs-planted-reach) an `instance` change: an instance of the class in this side's realm (fake.mjs classAnswer)
      if (!admittedAim()) { harnessAsk = `search: draw ${i} is outside its declared type`; break; }
      if (typed && !recipe?.declarationProbe && !spec.params.every((p, k) => k >= inputs.length || fits(p.spec, inputs[k], spec.defs, 0, true))) { harnessAsk = `search: a change of input ${i} leaves its declared type`; break; } // the first inputs are the enumerated small heaps (stage 2: every sharing and cycle of the record shapes over a pool of two objects per shape, one input per non-isomorphic graph), then the i-th seeded input set, which may share objects between positions of one shape (stage 1)
      let parentDrawn = null; // (design/drawn-apart.md) the parent's own arguments where it ran on a draw of its own for a parameter: kept beside the candidate's
      if (name === 'parent' && plan.signature?.total) { const extra = parentDraws(plan.signature, seed, j >= 0 ? j : n + seedOf(i), env), call0 = u.call; u.call = (args) => call0(mappedArgs(plan.signature, args, extra)); if (!broken('drawn-apart') && plan.signature.map.some((m) => m.from === null)) parentDrawn = renderDrawn(mappedArgs(plan.signature, inputs, extra)); } // (lane hs-signature-pair) the parent's call takes its own arguments, derived by name from the input (gen.mjs signatureMap); the input both sides are observed on stays the candidate's
      if (plan.signature?.total) env.signatureMapped = true; // (the lead, 24 Nov, design/drive-boundaries.md) the two sides take their arguments by a map: the handed-in objects after a drive would differ by their order alone
      env.factLog = aside ? {} : factSides[name]; // from here the side's call sites are recorded (callee-trace.mjs): the unit's run, never its load or its draw
      env.argPool = inputs.filter((x) => x && (typeof x === 'object' || typeof x === 'function') && x.__isFake); // handles the unit was handed: a generated key or member may be one of them
      if ((measuring() || !broken('one-argument')) && !aside) recipesOf[name] = sideRecipe(env, inputs, { tests: j >= 0 && instanceInput(j) ? env.measureTests : [], kinds, parentDrawn });
      const realmHeld = broken('realm-phase-guards') ? null : realmGuard(name === 'parent' ? 'parent' : 'candidate', `mount (input ${i})`, i, true); // (the phase guards of 22 Nov) the side's load-time additions: away until its own input runs, so the other side mounts from the true state
      sides[name] = { ...(parentDrawn ? { parentDrawn } : {}), realmHeld, env, unit: u, state: exportsObj.__lean_state, inputs, args: snapshot(env, inputs), drawn: renderDrawn(inputs), ...(j < 0 ? { observed: observedTag(i) } : { nextInputs: () => inputsFor(spec, seed, j + 1, env, 'next') }) }; // the input as drawn, rendered before either side runs: the witness's args (a call may write its arguments); (lane w9cz) an observed input names its test; (lane w9du) nextInputs: the arguments of the draw after this one, a hook's next render (rerenderHook)
    }
    // (lane m-merge-lean, the lead's ruling of 23 Nov) a side whose own module threw with no call into lean's world: the
    // load failed; on every side alike, named so: the module never loads on either side and its function is never called
    // (lane m-loadfail) a top-level await that rejected on every side alike, no call into lean's world before it (loadInner lateOwnThrow), is the same load failure: the module never loads on either side. One side alone, or another error on each, keeps the answer it had
    if (!ownThrows && !harnessAsk && files.length > 1) { const m = lateOwnThrowOf(files.map(([nm]) => mountedEnvs[nm])); if (m !== null) harnessAsk = `load failed on both sides: ${m}`; }
    if (ownThrows) { const m = ownThrows[0][1]; harnessAsk = ownThrows.length === files.length && ownThrows.every(([, x]) => x === m) ? `load failed on both sides: ${m}` : `${ownThrows[0][0]}: load failed: ${m}`; }
    // (lane w9ep) a load that threw (loadInner keepThrow) is the load's outcome: the unit runs when every side's load ended
    // the same (both threw the same rendered error); a side whose load threw alone, or threw otherwise, is the load's failure
    if (!harnessAsk && !broken('hs-other-load-init')) { const inits = files.map(([nm]) => [nm, JSON.stringify(mountedEnvs[nm]?.loadInits ?? [])]); const odd = inits.find(([, x]) => x !== inits[0][1]); if (odd) { const [nm] = (mountedEnvs[odd[0]]?.loadInits ?? []).length ? odd : inits[0]; const t = mountedEnvs[nm].loadInits[0]; harnessAsk = `${nm}: load failed: the initialiser of ${t.name} threw ${t.shown.slice(0, 160)}`; } } // (lane hs-other) the sides' initialisers threw otherwise: the load failed, as a throw that ended it would
    if (!harnessAsk) { const threw = files.map(([nm]) => [nm, mountedEnvs[nm]?.loadThrew ?? null]); const first = threw.find(([, t]) => t); if (first && !threw.every(([, t]) => t && t.shown === first[1].shown)) { const [nm, t] = first; const why = `${nm}: load failed: ${String(t.error && t.error.message).slice(0, 200)}`;
      // (lane hs-other, design/hs-other-load-init.md) every side threw in the same top-level statement, otherwise (the
      // module's own top level calls the unit, whose change throws there): the unit runs from the state each load reached,
      // and only a difference of its own runs is a witness; with none, the load's failure is the verdict, as before.
      // LEAN_BREAK=hs-other-load-differs: the load fails at once
      if (!broken('hs-other-load-differs') && t.at !== null && threw.every(([, x]) => x && x.at === t.at)) loadDiffers ??= why; else harnessAsk = why; } }
    // (lane m-merge-lean, the lead's ruling of 23 Nov) every side's load threw the same after at least one call into lean's
    // world: w9ep rule 6 runs the unit on what the load defined, and the unit's record names each side's load end
    // (record.loadEnded: the error, the count of world operations before it); runPair's reason says so
    if (!harnessAsk && !loadDiffers && files.length > 1 && unitRecord) { const threw = files.map(([nm]) => [nm, mountedEnvs[nm]?.loadThrew ?? null]); if (threw.every(([, t]) => t)) unitRecord.loadEnded ??= Object.fromEntries(threw.map(([nm, t]) => [nm, { error: String(t.error && t.error.message).slice(0, 200), worldOps: t.worldOps ?? null }])); }
    if (aside && plan.signature?.domain) {
      const p = sides.parent?.inputs, c = sides.candidate?.inputs;
      const member = (p || c) && plan.signature.domain.membership(p ?? c, c ?? p);
      if (member !== 'both' && !(recipe?.declarationProbe && boundaryDomain && member)) {
        harnessAsk = 'control input outside the common positional domain';
        return sides;
      }
    }
    if (measuring() && recipesOf.parent && recipesOf.candidate) compareRecipes({ parentFile: parent, unit, i, j, recipe: !!recipe, observed: j < 0 }, recipesOf.parent, recipesOf.candidate);
    // (design/one-argument.md) an input whose two recipes differ is dropped on both sides: never run as two arguments
    if (!broken('one-argument') && !harnessAsk && recipesOf.parent && recipesOf.candidate) {
      const domain = plan.signature?.domain;
      const member = domain?.membership(sides.parent.inputs, sides.candidate.inputs);
      const oneSide = boundaryDomain && (member === 'parent' || member === 'candidate');
      const mismatch = (!domain || member === 'both' || oneSide) ? recipeCause(recipesOf.parent, recipesOf.candidate) : null;
      if (recipe?.declarationProbe) {
        if (!oneSide || mismatch) harnessAsk = 'the declaration probe did not give the same input admitted by exactly one side';
        else Object.defineProperty(sides, 'admittedBy', { value: member });
        return sides;
      }
      const d = domain && member !== 'both'
        ? { cause: 'positional arguments differ or one declaration does not admit the input' }
        : mismatch;
      const key = `${i}|${recipe ? JSON.stringify(recipe.changes ?? null) : ''}|${world ? JSON.stringify(world) : ''}`, fresh = !sameArgSeen.has(key);
      if (boundaryDomain) {
        if (member === 'both' && !mismatch) Object.defineProperty(sides, 'jointKey', { value: key });
        if (oneSide && !mismatch) {
          setAside[member].add(key);
          if (fresh && excludedRecipes.size < n)
            excludedRecipes.set(key, { recipe: { from: i, changes: [], ...recipe, declarationProbe: { drawn: true } }, world });
        }
      }
      if (fresh) { sameArgSeen.add(key); sameArg.drawn++; }
      if (d && !d.apart) { if (fresh) { sameArg.dropped++; sameArg.byCause[d.cause] = (sameArg.byCause[d.cause] ?? 0) + 1; } Object.defineProperty(sides, 'dropped', { value: d.cause }); harnessAsk = `one argument: input ${i} dropped on both sides: ${d.cause}`; }
      else if (fresh) { sameArg.compared++; if (d) sameArg.drawnApart++; }
    }
    return sides;
  };
  // a witness's args: the input as drawn, before either call; `parent` and `candidate` keep what each call left. The two
  // sides draw their own copies from one seed, so their drawn renderings are equal; one that differs is named beside it
  const quietInfo = () => ({ faults: true, handles: quietHandles }); // (lane m-loadfail, design/quiet-pass.md) a witness found in the quiet pass says it: every replay mounts the same quiet world
  const drawnOf = (sides) => (measuring() && witnessLine({ parentFile: parent, unit, input: crumb.input }), { ...keptChoices(sides), ...(quiet && !broken('quiet-pass') ? { quiet: quietInfo() } : {}), ...(sides.parent.parentDrawn ? { parentArgs: sides.parent.parentDrawn } : {}), record: ((r) => (quiet && !broken('quiet-pass') ? { ...r, quiet: quietInfo() } : r))(witnessRecord({ seed, leanHead: opts.recordHead ?? 'unknown', input: crumb.input, sides, invocation: { kind: 'call', isMethod: spec.isMethod, isStatic: spec.isStatic, accessor: spec.accessor ?? null } })), args: sides.parent.drawn, ...(JSON.stringify(sides.parent.drawn) !== JSON.stringify(sides.candidate.drawn) ? { drawnCandidate: sides.candidate.drawn } : {}), ...(sides.parent.observed ? { observed: sides.parent.observed } : {}) }); // (lane w9cz) a witness on an observed input names the test that made the call
  const observeSide = async (sides, name) => { crumb.side = name; noteCutSide(sides[name].env, sides[name].args, name); tellCrumb(); captureActive(sides[name].env, true); try { // (m-hard-ask, design/realm-guard.md) the guard after each side's input: in the finally below
    const inj = crumb.phase === 'lane B' ? injectedCut(name, crumb.input) : null; if (inj) return inj; realmGive(sides[name].realmHeld); sides[name].realmHeld = null; if (!broken('quiet-pending')) sides[name].pendingOutcome = true; return await observe(sides[name], spec, sides[name].inputs, ms); } finally { captureActive(sides[name].env, false); realmGuard(name, `input ${crumb.input}`, crumb.input, true); } }; // the side being observed joins the breadcrumb
  // (design/quiet-pending.md) a quiet stop is evidence of a difference, never of sameness: when the two observations of
  // an input are equal and a side stopped quietly (its outcome `pending`), each such side reads as its harness stop again,
  // so the input is skipped and its never-settled words stay, as before the rule
  const quietPair = (pair) => (Array.isArray(pair) && pair.some((o) => o?.quietStop) && JSON.stringify(pair[0]) === JSON.stringify(pair[1]) ? pair.map((o) => o?.quietStop ?? o) : pair);
  const observePair = (sides, record) => (record ? recording(records, async () => [await observeSide(sides, 'parent'), await observeSide(sides, 'candidate')]) : (async () => [await observeSide(sides, 'parent'), await observeSide(sides, 'candidate')])()).then(quietPair);
  const observeBoth = (sides, record) => {
    let pair = observePair(sides, record);
    if (sides.jointKey !== undefined) pair = pair.then(observations => {
      if (observations.every(o => !o.harness && !o.impure) && JSON.stringify(observations[0]) === JSON.stringify(observations[1]))
        jointAgreed.add(sides.jointKey);
      return observations;
    });
    if (!cutInputs?.current || !['search', 'world'].includes(crumb.phase)) return pair;
    return pair.then(observations => {
      if (observations.every(o => !o.harness && !o.impure)) completeCutInput();
      return observations;
    });
  };
  // (design/witness-replay.md) one recorded drawn input on both versions, once: no draw, no search, no record
  if (opts.replay && Array.isArray(opts.replay.program)) { // (design/witness-replay.md) one recorded program, both versions, once
    let pr; try { const { runPrograms } = await import("./programs.mjs"); pr = await runPrograms({ files: { parent, candidate }, roots, spec, seed, ms, project, recordHead: opts.recordHead, rt: { sandbox, observe, guardedCall, firstDifference, realmGuard, realmGive }, replay: { worldChoices:opts.replay.worldChoices, program: opts.replay.program, vary: !!opts.replay.vary } }); } catch (e) { return { verdict: 'REPLAY', unit, replay: { harness: `the program's replay threw: ${String(e?.message ?? e).slice(0, 200)}` } }; }
    const x = pr?.replayed; if (!x) return { verdict: 'REPLAY', unit, replay: { harness: 'the unit runs no program (no class, or no method on both sides)' } };
    if (x.harness) return { verdict: 'REPLAY', unit, replay: { harness: String(x.harness).slice(0, 300) } };
    const args = (x.steps ?? []).map((c) => c.args);
    if (x.agreed) return { verdict: 'REPLAY', unit, replay: { ...pr.choices, args, parent: { agreed: true }, candidate: { agreed: true }, harness: null, differences: [] } };
    const rw = { parent: x.parent, candidate: x.candidate, where: { ...(x.where ?? {}), command: x.diverged, method: x.steps?.[x.diverged]?.method } };
    observedSides(rw); // its sides, as every witness's where gets them
    return { verdict: 'REPLAY', unit, replay: { args, parent: x.parent, candidate: x.candidate, harness: null, differences: fieldDifferences(x.parent, x.candidate), ...(opts.replay.field ? { atField: rw.where } : {}) } };
  }
  const replayInput = async () => {
    const rr = opts.replay.recipe ?? null, i = rr ? rr.from : opts.replay.input; harnessAsk = null;
    if (opts.replay.quiet && !broken('quiet-pass')) { quiet = true; quietHandles = !!opts.replay.quiet.handles; } // (lane m-loadfail) a witness of the quiet pass is replayed in the quiet world
    const sides = rr ? await mountSides(i, rr, opts.replay.world ?? null) : await mountSides(i);
    if (harnessAsk) return { verdict: 'REPLAY', unit, replay: { input: i, harness: String(harnessAsk).slice(0, 300) } };
    const [oP, oC] = await observeBoth(sides, false);
    // a recipe whose world change names a place this replay never asked (on either side) no longer applies to it
    if (rr) { const asked = (s) => new Set([...s.env.cache.keys(), ...s.env.answered.map((x) => x.path)]), ap = asked(sides.parent), ac = asked(sides.candidate);
      const places = [...(rr.changes ?? []).filter((c) => (c.op === 'world' || c.op === 'world-kind') && Array.isArray(c.at)).map((c) => String(c.at[1])), ...((opts.replay.world ?? []).map((x) => String(x[0])))];
      const never = places.filter((q) => !ap.has(q) && !ac.has(q));
      if (never.length) return { verdict: 'REPLAY', unit, replay: { input: i, harness: `the recipe's world change at ${never[0]} was never asked on this replay: the recipe no longer applies` } }; }
    return { verdict: 'REPLAY', unit, replay: { input: i, ...unmatchedChoices(sides.parent.env.choices,sides.candidate.env.choices), ...(opts.replay.captureChoices ? keptChoices(sides) : {}), args: sides.parent.drawn, parent: oP, candidate: oC, harness: harnessAsk ? String(harnessAsk).slice(0, 300) : (oP.harness || oC.harness ? `${oP.harness ? 'parent ' + oP.harness : 'candidate ' + oC.harness}` : null), differences: fieldDifferences(oP, oC), ...(opts.replay.field ? { atField: (() => { const rw = { parent: oP, candidate: oC, where: firstDifference(oP, oC, opts.replay.field, opts.replay.orderAt) }; if (rw.where) observedSides(rw); return rw.where; })() } : {}) /* the difference at that field with its sides, as every witness gets them (observedSides) */ } };
  };
  if (opts.replay && !opts.replay.history && (Number.isInteger(opts.replay.input) || opts.replay.recipe)) return replayInput();
  if (opts.replay?.history && (k || !Number.isSafeInteger(opts.replay.input) || opts.replay.input <= 0 ||
      opts.replay.input >= n || opts.replay.recipe || opts.replay.quiet)) {
    return { verdict: 'REPLAY', unit, replay: { harness: 'the original ordinary draw order is unavailable' } };
  }
  // retained state: for a class unit, programs of method calls on one constructed instance per side run first (programs.mjs); a divergence in a program that calls this unit is its WITNESS, one elsewhere rides in the certificate for the unit it names
  let programRun = null;
  if (spec.isMethod && !spec.isStatic && !spec.accessor && spec.unit.split('.')[1] !== 'constructor') {
    const { runPrograms } = await import('./programs.mjs'); step('programs');
    try { programRun = await recording(records, () => runPrograms({ retired:opts.retired?.programs, files: { parent, candidate }, roots, spec, seed, ms, project, recordHead: opts.recordHead, rt: { sandbox, observe, guardedCall, firstDifference, realmGuard, realmGive }, maxCpuMs: broken('programs-share') ? Infinity : (opts.boundSeconds ?? unitSecondsValue(opts.unitSeconds)) * 1000 / 4 })); } catch (e) { if (e instanceof BudgetError) programRun = { verdict: 'ASK', reason: `budget: ${e.message}`, programs: 0, commands: 0 }; else throw e; }
  }
  const unitMsAll = unitSecondsValue(opts.unitSeconds) * 1000; let drawCpu = 0, drawCount = 0, drawMax = 0; const drawCost = new Map(); // (lane w9fd) a draw's measured CPU: the searches past a witness start only with two draws' worth left
  const extra = extraDraws(opts, () => boundNow() > unitMsAll * REACH_CEILING); // (lane w9fd2) the ceiling in the worker's own CPU, as the harness's bound counts it: lean's reading of the project before the unit began is inside it
  // one input on both sides (a draw, a call template, an observed call): null to go on, STOP to end the draws, or the
  // verdict (a render-impure REFUSE) (lane hs-inputs-additive: the draws' body, shared with the late phase)
  const STOP = Symbol('stop');
  const runInput = i => {
    const comparison = compareInput(i);
    if (!cutInputs) return comparison;
    return comparison.finally(() => {
      if (cutInputs.current && crumb.phase === 'lane B') {
        cutInputs.current = null;
        cutInputs.env = null;
        costListener(costFrame());
      }
    });
  };
  const compareInput = async (i) => {
    if (opts.retired?.[quiet ? 'quietDraws' : 'draws'].includes(i)) return null;
    const d0 = boundNow();
    step('lane B', i); let sides = await mountSides(i);
    if (sides?.dropped) { harnessAsk = null; return null; } // (design/one-argument.md) dropped on both sides, counted in bound.sameArgument
    if (harnessAsk) return STOP;
    libGuard.restartable++; let oP, oC; try { [oP, oC] = await observeBoth(sides, !treeDone); } finally { libGuard.restartable--; }
    // (design/lib-outside-call.md) a call needed lean's lib checker before it was built: built now, outside any call, and the
    // input runs once more on fresh environments; the first run's observation is dropped
    if (libGuard.libWanted && !harnessAsk) { buildPlatformLib(); sides = await mountSides(i); if (!harnessAsk) [oP, oC] = await observeBoth(sides, !treeDone); }
    for (let x; !harnessAsk && (x = freeThrown(oP) ?? freeThrown(oC));) { runFree.add(x); sides = await mountSides(i); if (!harnessAsk) [oP, oC] = await observeBoth(sides, !treeDone); } // a name the host sets (sharedFreeReads): the input once more with it set
    drawCpu += boundNow() - d0; drawCount++; drawMax = Math.max(drawMax, boundNow() - d0); drawCost.set(i, Math.max(drawCost.get(i) ?? 0, boundNow() - d0)); // drawMax: the costliest input the draws ran (the gate past a witness, design/held-witness.md)
    if (opts.runEndsStore && !broken('run-ends') && !harnessAsk) { const store = quiet ? (opts.runEndsStore.quiet ??= { compared: 0, ends: new Map() }) : opts.runEndsStore; store.compared++; for (const [nm, o] of [['parent', oP], ['candidate', oC]]) { const e = endOfRun(sides[nm], o, BUDGET_STOP.test, nm === 'parent' ? parent : candidate, roots[nm]), key = `${nm}|${e.cause}|${e.file}|${e.line}|${e.text ?? ''}`, got = store.ends.get(key); if (got) got.inputs++; else store.ends.set(key, { side: nm, ...e, inputs: 1 }); } } // (lane m-loadfail) where each run ended
    if (harnessAsk) return STOP;
    if (!treeDone && (oP.harness === 'stack overflow' || oC.harness === 'stack overflow' || oP.harness === 'timeout' || oC.harness === 'timeout')) { // the stop may be the recorder's: once more without it, on fresh environments; a second stop stands
      recorderRetries++; sides = await mountSides(i); if (harnessAsk) return STOP; [oP, oC] = await observeBoth(sides, false);
    }
    const j = drawnIndex(i), family = j < 0 ? (callOf(i)?.template ? 'call template' : 'observed call') : j < heaps.builders.length ? 'enumerated heaps' : knownInput(spec, j) ? 'listed values' : spec.shaped && j - heaps.builders.length - knownLength(spec) < walkLength(spec) ? 'boundary walk' : 'seeded type-directed draw';
    const drawnRecord = witnessRecord({ seed, leanHead: opts.recordHead ?? 'unknown', input: i, sides, invocation: { kind: 'call', isMethod: spec.isMethod, isStatic: spec.isStatic, accessor: spec.accessor ?? null } });
    if (plan.signature?.domain && !harnessAsk && [oP, oC].every(o => !o.harness && !o.impure && o.outcome && Object.hasOwn(o.outcome, 'returned'))) commonObserved.add(i);
    unitRecord.draws.push({ ...drawSummary(drawnRecord), ...(quiet ? { quiet: true } : {}), family, completion: { parent: oP.harness ?? (oP.impure ? 'impure' : 'observed'), candidate: oC.harness ?? (oC.impure ? 'impure' : 'observed') } });
    for (const p of unitRecord.drawDomain.parameters) { p.count++; p.families[family] = (p.families[family] ?? 0) + 1; }
    if (treeDone && (oP.harness || oC.harness || oP.impure || oC.impure)) return STOP; // past the tree layer's witnesses the run only feeds the styles layer: a stop there ends it
    if ((sides.parent.sawJsx || sides.candidate.sawJsx) && oP.outcome && oC.outcome && Object.hasOwn(oP.outcome, 'returned') && Object.hasOwn(oC.outcome, 'returned')) styles.add(i, oP.outcome.returned, oC.outcome.returned);
    if (treeDone) return null;
    if (sides.parent.sawJsx || sides.candidate.sawJsx) sawJsx = true;
    if (oP.impure || oC.impure) return { verdict: 'REFUSE', kind: 'render-impure', unit, side: oP.impure ? 'parent' : 'candidate', input: i, ...drawnOf(sides), renders: (oP.impure ?? oC.impure), reason: `render-impure: the ${oP.impure ? 'parent' : 'candidate'} renders two different trees or request traces from the same state (Rules of React: a render is pure)`, bound: { n, seed, ms } };
    if (oP.harness === 'timeout' || oC.harness === 'timeout') { clockCuts.push(clockCut(i, oP, oC)); skipped.push(i); timeoutAt ??= (oP.harness === 'timeout' ? oP.at : oC.at) ?? null; if (oP.harness !== oC.harness) oneSided.push({ input: i, side: oP.harness ? 'parent' : 'candidate' }); return null; } // a side did not return within the limit (an unbounded loop, often on an aliased input): a timeout proves nothing, so the input is skipped; the other inputs still run, a witness among them counts, and no witness is ASK when only one side timed out
    if (oP.harness === 'stack overflow' && oC.harness === 'stack overflow') { skipped.push(i); return null; } // both sides exhausted the call stack on this input, with and without the recorder: the input proves nothing
    if ((oP.harness === 'stack overflow' && !oC.harness) || (oC.harness === 'stack overflow' && !oP.harness)) { // one side recursed past the stack where the other returned: the thrown RangeError is that side's outcome (SEMANTICS item 1), observed on the same stack without the recorder
      const side = oP.harness ? 'parent' : 'candidate';
      const w0 = { input: i, ...drawnOf(sides), parent: oP, candidate: oC, where: { field: 'outcome', note: `the ${side} exceeded the call stack (RangeError); the other side returned` } }, at0 = await attributionFor(sides, { i, oC }, [w0.where]);
      if (keepSite(at0(w0))) { extra.full = true; if (!sawJsx) return STOP; treeDone = true; }
      return null;
    }
    // (lane m-tail-proof, design/budget-input.md) both sides stopped at the environment's count on this input (a loop the
    // input sizes, a walk of the world's tree, a cascade of driven callbacks): the input was not observed in full on
    // either side and proves nothing, as a timed-out input proves nothing; the other inputs still decide. One side alone
    // at the count, the other complete, stays ASK as before; so does a stop before any input completed on both sides (a
    // unit whose first draw already asks without end would spin through every input to its CPU bound: measured, a React
    // hook's reconnect effect, ASK at once became 120 s spin-bound). LEAN_BREAK=budget-input: the first such input ends the unit
    if (BUDGET_STOP.test(oP.harness ?? '') && BUDGET_STOP.test(oC.harness ?? '') && states.length > 0 && !broken('budget-input')) { skipped.push(i); budgetSkipped.push(i); budgetStops.push(((sp, sc) => (sp === sc || broken('budget-stop-pair') ? sp : `${sp} / ${sc}`))(budgetStopOf(oP.harness) ?? 'environment operations', budgetStopOf(oC.harness) ?? 'environment operations')); return null; } // (m-hard-ask, the lead's repair (a) of 23 Nov) two sides at two different stops: byStop names the pair, parent's / candidate's. LEAN_BREAK=budget-stop-pair: the parent's stop only
    if (oP.harness || oC.harness) { harnessAsk = `input ${i}: ${oP.harness ? 'parent ' + oP.harness : 'candidate ' + oC.harness}`; return STOP; }
    completeCutInput();
    states.push({ input: i, args: sides.parent.drawn, ...(sides.parent.observed ? { observed: sides.parent.observed } : {}), ...(sides.parent.sawJsx && oP.outcome && Object.hasOwn(oP.outcome, 'returned') ? { tree: oP.outcome.returned } : {}) }); // the state reached on input i, as both sides started it
    { const b = bridgeCounts(sides.parent.env); b.calls.forEach((x) => bridgeSeen.calls.add(x)); b.callbacks.forEach((x) => bridgeSeen.callbacks.add(x)); }
    const stopped = atGuard(oP, sides.parent) && atGuard(oC, sides.candidate);
    if (stopped) { reached.guard++; firstGuard ??= oP.outcome.threw; } else reached.body++;
    if (knownRun && j >= 0 && knownInput(spec, j)) { knownRun.inputs++; if (!stopped) knownRun.body++; }
    keepMeets({ from: i, changes: [] }, sides); keepReads({ from: i, changes: [] }, sides); keepBlock({ from: i, changes: [] }, sides, oP, oC);
    if (unitTrace) traceRun('d', probes ? hitsOf(sides) : null, oP, oC, JSON.stringify(oP) === JSON.stringify(oC) ? 'equal' : 'diff');
    if (probes) drawHits.push({ input: i, hits: hitsOf(sides), ...(meetsBy.has(meetKey({ from: i, changes: [] })) ? { meets: true } : {}) });
    if (wPlan) exits.push(exitOf(sides, oP));
    if (probes) noteRun(sides);
    if (wPlan) { const inf = infectionOf(sides); worldStarts.push({ recipe: { from: i, changes: [] }, answered: answeredOf(sides), ran: ranOf(sides), threw: threwOf(oP, oC), executed: ran0(sides), ...inf, ...(inf.infected ? { guide: guideRunOf(sides) } : {}), view: viewOf(sides), catchAlts: catchAltsOf(sides) }); } // a climb starts only from an infected input: its guide is read for it alone; view: the hunks' reading of the run (design/w9cw-hunk-witnesses.md)
    const sP = JSON.stringify(oP), sC = JSON.stringify(oC);
    const undecided = sP !== sC ? undecidedDrives(oP, oC) : null; // the sides differ only from a drive that could not run on: undecided, never a difference (design/callbacks.md)
    const via = sP !== sC && !undecided ? unloadableOnly(oP, oC, sides) : null; // the sides differ only in requests to a module lean could not load: the inlined or changed call is no difference lean can show
    recordDraw(behaviourRecords, { input: i, family, sides, oP, oC, differs: sP !== sC && !undecided && !via }); // (lane w9ct) each side's record: what this input completed, and whether the sides differ on it
    if (sP !== sC) {
      if (undecided) (diffs.undriven ??= []).push({ input: i, reasons: undecided });
      else if (via) (diffs.unloadable ??= []).push({ input: i, ...via });
      else { // one witness per site (exec/sites.mjs), a site for each field this input differs on at its own statement; a rendered unit keeps running for the styles layer
        const drawn = drawnOf(sides), reached = probes ? reachedOf(drawHits.at(-1)?.hits) : null, wheres = fieldDifferences(oP, oC), at = await attributionFor(sides, { i, oC }, wheres);
        if (wheres.some((where, j) => keepSite(at({ input: i, ...drawn, parent: oP, candidate: oC, where, ...(reached ? { reached } : {}) }), j > 0))) { extra.full = true; if (!sawJsx) return STOP; treeDone = true; }
      }
    } else { const u = undrivenOf(oP) ?? undrivenOf(oC); if (u) (diffs.undriven ??= []).push({ input: i, reasons: [u] }); } // equal, with a callback lean could not drive: the gap is carried
    return null;
  };
  // (lane m-hard-survivors-unit-bound, design/held-witness-first.md) the first witness held at once, its control before more
  // draws. LEAN_BREAK=held-witness-first: as before
  let firstHeld = false;
  const heldWitnessOf = (d, phase) => ({ input: d.input, phase, control: 'not run' });
  const heldAskOf = (d, phase, why) => ({ verdict: 'ASK', kind: 'held-witness', unit, reason: `held witness: input ${d.input} differs; its control (two more runs of each side on fresh environments) did not finish: ${why}; a witness without its control is not yet a WITNESS`, witnesses: [d], heldWitness: heldWitnessOf(d, phase), bound: { n, seed, ms, heldWitness: heldWitnessOf(d, phase) } });
  const controlFirst = async (d) => {
    const from = d.input;
    if (!broken('gate-costliest') && unitMsAll - boundNow() < 2 * (heldTestCost() ?? drawCost.get(from) ?? drawMax)) { d.control = 'inconclusive'; d.controlWhy = `the unit's bound leaves no time for two replays of this input (${Math.round((heldTestCost() ?? drawCost.get(from) ?? drawMax) / 1000)} s of CPU each)`; return; }
    const was = harnessAsk; harnessAsk = null; step('witness control', from); const runs = [];
    for (let k = 0; k < 2; k++) { const s = await mountSides(from, null, null, undefined, true); if (harnessAsk) break; runs.push(await observeBoth(s, false)); }
    if (harnessAsk || runs.length < 2) { d.control = 'inconclusive'; d.controlWhy = String(harnessAsk ?? 'fewer than two replays').slice(0, 300); harnessAsk = was; step('lane B', from); return; }
    const differs = ['parent', 'candidate'].filter((nm, x) => JSON.stringify(runs[0][x]) !== JSON.stringify(runs[1][x]));
    harnessAsk = was; step('lane B', from);
    if (differs.length) { d.control = 'self-differs'; d.selfDiffers = differs; } else d.control = 'clean';
    d.controlledFirst = true;
  };
  let countHanded = false; // (design/draws-cut.md) a count of the completed inputs was handed to the parent
  // (lane m-loadfail, the lead's word of 24 Nov, design/quiet-pass.md) the quiet pass: when no draw reached a changed statement and every run of the draws
  // ended at a world-made end (a seeded fault of the world, or a varied answer: runEnds), the drawn inputs run again with the seeded faults off, inside
  // the unit's time; the runs with faults on stay on the record. The verdict rules are the same. LEAN_BREAK=quiet-pass: no pass
  const quietWanted = () => {
    if (broken('quiet-pass') || !opts.runEndsStore || !probes || !sPlan || sPlan.error || !(sPlan.statements?.length > 0) || diffs.length || harnessAsk || loadDiffers || sawJsx || extra.error || treeDone) return false;
    const st = opts.runEndsStore, ends = [...st.ends.values()];
    return st.compared > 0 && ends.length > 0 && ends.every((e) => e.world) && !sPlan.statements.some((t) => drawHits.some((x) => x.hits.has(t)));
  };
  let quietStart = 0, quietBudget = 0, quietFrom = 0;
  for (let pass = 0; pass < 2; pass++) {
  if (pass === 1) { if (!quietWanted()) break; quiet = true; quietHandles = [...opts.runEndsStore.ends.values()].some((e) => e.cause === 'threw'); quietStart = boundNow(); quietBudget = Math.min(QUIET_SHARE * unitMsAll, 0.5 * (unitMsAll - (boundNow() - unitStart))); quietFrom = drawHits.length; }
  try { for (let i = 0; i < n + k; i++) { if (pass === 1 && boundNow() - quietStart > quietBudget) { opts.runEndsStore.quietCut = i; break; } // past the first witness, an error escaping an input ends the draws, never the WITNESS; the k calls before the draws come first
    if (!treeDone && extra.over(diffs)) { if (!sawJsx) break; treeDone = true; } // past the first witness the draws look for further sites, within their share of the unit's time
    // (lane m-tail-proof, design/escaped-input.md) before the first witness, an error that escapes lean's own observation of
    // one input (its stringify, its record: not the unit's outcome, which the observation catches) ends that input, not the
    // unit: the input proves nothing, as a timed-out one, and the others still decide. A harness stop (a budget, a timeout)
    // stands as before; every input escaping ends the unit as before. LEAN_BREAK=escaped-input: the first escape ends the unit
    if (opts.replay?.history) {
      if (boundNow() - unitStart >= unitMsAll) return { verdict: 'REPLAY', unit, replay: { harness: `earlier draws reached the unit processor bound of ${unitMsAll / 1000} seconds before draw ${i}` } };
      if (i === opts.replay.input) {
        const result = await replayInput();
        result.replay.historyDraws = i;
        return result;
      }
    }
    let r; try { r = await runInput(i); } catch (e) { if (extra.past || harnessStop(e) || broken('escaped-input')) throw e; escaped.push({ input: i, phase: crumb.phase, error: String(e && e.message).slice(0, 160) }); if (escaped.length >= n + k) throw e; continue; }
    if (r === STOP) break; if (r) return r;
    // (lane m-hard-survivors-lean-time, design/draws-cut.md) the inputs both sides completed so far, none differing: handed
    // to the parent after each input, so a kill during the draws keeps the count (bound.drawsCut). Not handed: a
    // difference (the WITNESS hold of held-witness covers it), a stop, a load that differs, a rendered unit (as
    // phase-keeps). LEAN_BREAK=draws-cut: nothing handed, a kill during the draws reads as before
    if (!broken('draws-cut') && !diffs.length && !harnessAsk && !loadDiffers && !sawJsx && states.length > 0) { countHanded = true; holdCompared(() => ({ partial: true, unit, completed: states.length, drawn: n + k, ...(broken('clock-cuts') || broken('same-keys') ? {} : { clockCuts: clockCutsRecord(clockCuts, n + k, states.length) }) })); }
    else if (countHanded && !broken('draws-cut')) { countHanded = false; holdCompared(() => ({ withdrawn: 'a draw differs, or a stop: the count of the inputs completed is withdrawn' })); }
    if (!firstHeld && diffs.length && !sawJsx && typeof diffs[0].input === 'number' && !broken('held-witness-first') && !broken('witness-control') && !broken('held-witness')) { // (design/held-witness-first.md)
      firstHeld = true; const d = diffs[0];
      holdCompared(() => JSON.parse(JSON.stringify(heldAskOf(d, 'the witness control', 'the run was ended during it'))));
      await controlFirst(d);
      if (d.control === 'clean') holdCompared(() => JSON.parse(JSON.stringify({ verdict: 'WITNESS', unit, witnesses: [d], bound: { n, seed, ms, held: { before: 'the draws past the first witness', controlled: true } } })));
      else if (d.control === 'self-differs') holdCompared(() => ({ withdrawn: 'the first witness differs from itself: not a witness' }));
      else return heldAskOf(d, 'the witness control', d.controlWhy);
    } // never a count over a difference
  } } catch (e) { if (!extra.past) throw e; extra.error = `${crumb.phase} input ${crumb.input}: ${String(e && e.message).slice(0, 160)}`; }
  if (opts.replay?.history) return { verdict: 'REPLAY', unit, replay: { harness: harnessAsk ?? extra.error ?? 'the earlier draws stopped inside the unit time share before the witness input' } };
  if (pass === 1) { const st = opts.runEndsStore, q = st.quiet ?? { compared: 0 }, on = runEndsOf(st); st.quietPass = { ran: q.compared, of: n + k, removed: quietHandles ? ['seeded faults', 'varied answers (the plain answer of the world, a handle)'] : ['seeded faults'], why: `every drawn run (${st.compared} of ${st.compared}) had ended at a seeded fault of the world, or at an answer the fault path made, before the first changed statement: the drawn inputs ran again with the seeded faults off`, completing: drawHits.slice(quietFrom).filter((x) => sPlan.statements.some((t) => x.hits.has(t))).length, faultsOn: { inputs: st.compared, byCause: on.byCause }, share: QUIET_SHARE, ...(st.quietCut !== undefined ? { cutAtInput: st.quietCut } : {}) }; }
  }
  // the branch-guided input search (search.mjs, design/w3c-search-inputs.md): the draws agreed and reached the body; a
  // changed input runs both sides as a draw does, and a difference is a WITNESS only when a second run on fresh
  // environments gives the same two observations
  // (lane hs-reach-honest, design/hs-reach-honest.md) the changed statements no compared input completed, each its side and
  // line: what a bounded PASS says nothing of (pr.mjs reachRow reads them)
  const notReachedOf = (plan, hit) => plan.statements.filter((t) => !hit(t)).map((t) => { const x = plan.statementOf(t); return { side: x.side, line: x.line }; });
  // (m-hard-ask) the changed statements an input completed, by side and line, beside the ones not reached (reach-row.mjs
  // reachOf names them). LEAN_BREAK=reach-completed: not recorded, as before
  const completedOf = (plan, hit) => (broken('reach-completed') ? {} : { completed: plan.statements.filter(hit).map((t) => { const x = plan.statementOf(t); return { side: x.side, line: x.line }; }) });
  let searchSummary = null, searchResume = null; // searchResume: the stalled search's state (search.mjs resume), for the unreached targets' turns below
  let baseUnreached = null, lateUnreached = null; const lateReached = new Set(); const baseHits = () => (additive ? drawHits.filter((x) => x.input < lateBase) : drawHits); // (lane hs-inputs-additive) the targets the search left, the runs of the inputs before the late phase; lateReached: the targets the late phase's inputs and searches reached
  // with reach (design/w9i-reach.md) the search runs past the draws' witnesses too, for the changed statements and
  // branches no draw reached, each divergence one more candidate site; past a witness within what is left of three
  // quarters of the unit's seconds, so the unit's bound never turns the WITNESS into an ASK
  const unitMs = unitSecondsValue(opts.unitSeconds) * 1000, searchMs = !diffs.length ? unitMs * SEARCH_SHARE : Math.min(unitMs * SEARCH_SHARE, unitMs * REACH_CEILING - (boundNow() - unitStart));
  // (lane w9fd, design/w9fd-search-fit.md) past a witness a search starts only when its share holds two draws' worth of CPU (a
  // run and its replay), measured on the draws: a search started on a sliver overran the unit's bound by its first input
  // (n8n#42024~h3, killed at search input 0). LEAN_BREAK=w9fd-search-fit: any share above zero starts it, as before
  const meanDraw = drawCount ? drawCpu / drawCount : 0, shareFits = (left) => Math.min(left, broken('w9fd-search-fit') ? Infinity : unitMsAll * REACH_CEILING - boundNow()) > (diffs.length && !broken('w9fd-search-fit') ? 2 * (broken('gate-costliest') ? meanDraw : Math.max(meanDraw, drawMax)) : 0); // (lane m-speed, design/held-witness.md) two runs of the COSTLIEST input the draws saw, not of the mean: n8n#42349~h2's input 5 took 56 s where the mean was 2.5 s, and the world search past its witness passed the unit's bound on its first try. LEAN_BREAK=gate-costliest: the mean // (lane w9fd2) what is left under the absolute ceiling too
  // the search's body (lane hs-inputs-additive): from the draws' runs over the plan's targets in the search's share, and
  // in the late phase from the observed calls' runs over the targets the draws and the searches left, in that phase's share
  // (m-hard-ask, design/cell-writes.md) the values the module's own code writes to its cells (cells.mjs cellWrites, both
  // sides' files): a cell the run read (its `cell:<file>.<name>` answer) takes each, a world change in the meets' tier
  const ownCellWrites = (() => { const m = new Map(); if (broken('cell-writes')) return m; for (const f of [parent, candidate]) { try { const sf = ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true); for (const [k, vs] of cellWrites(sf)) { const s = m.get(k) ?? m.set(k, new Set()).get(k); for (const v of vs) s.add(v); } } catch { /* a file not read: no cell writes */ } } return m; })();
  const cellWriteChanges = (answered) => { if (!ownCellWrites.size) return []; const out = []; for (const a of answered) { const m = /^cell:.*\.([^.]+)$/.exec(String(a?.path ?? '')); const vs = m && ownCellWrites.get(m[1]); if (vs) for (const v of vs) if (!out.some((c) => c.at[1] === a.path && c.value === v)) out.push({ at: ['world', a.path], op: 'world-kind', value: v, tier: MEET_TIER, meet: true }); } return out; };
  const inputSearch = async (start, targets, maxMs, late = false) => {
    let aim = null;
    const makeAim = () => aim = !late && !diffs.length && !plan.signature?.total && !broken('aim-floor') && !broken('completing-floor') && !broken('one-argument')
      ? completingAim(behaviourRecords, Math.min(n, completingFloor()), i => drawnIndex(i) >= 0, r => changes(r)) : null;
    let aimCount = 0;
    const pairOf = async (recipe) => {
      if (opts.retired?.recipes.includes(recipeSelector(recipeDataOf(recipe, null)))) return null;
      step('search', recipe.from); const sides = await mountSides(recipe.from, recipe); if (harnessAsk) { harnessAsk = null; return null; } const [oP, oC] = await observeBoth(sides, false); return searchFree({ sides, oP, oC }, () => mountSides(recipe.from, recipe)); };
    const statusOf = ({ sides, oP, oC }) => { if (oP.harness || oC.harness || oP.impure || oC.impure) return 'skip'; if (JSON.stringify(oP) === JSON.stringify(oC)) return 'equal'; return undecidedDrives(oP, oC) || unloadableOnly(oP, oC, sides) ? 'equal' : 'diff'; };
    let unconfirmed = 0;
    const endWords0 = (o, side = null) => { let line = null; try { line = endOfRun(side, o, () => false)?.line ?? null; } catch { line = null; } const at = line === null || line === undefined ? '' : ` @${line}`; if (!(o?.outcome && Object.hasOwn(o.outcome, 'threw'))) return `returned${at}`; const raw = o.raw && Object.hasOwn(o.raw, 'threw') ? o.raw.threw : null, t = o.outcome.threw; const said = raw && typeof raw === 'object' && typeof raw.message === 'string' ? `${raw.name ?? 'Error'}: ${raw.message}` : typeof t?.message === 'string' ? `${t.$error ?? t.name ?? 'Error'}: ${t.message}` : typeof t === 'string' ? t : JSON.stringify(t); return `threw ${String(said).slice(0, 100)}${at}`; }; // (design/search-trace.md) the measuring aid: how the candidate's run of a try ended
    const endWords = (o, side = null) => endWords0(o, side) + aidComparesOf(side); // (design/search-trace.md "What an order compare held")
    const diffPaths = (a, b, at, out, d) => { if (out.length >= 5 || d > 12) return out; if (a === b) return out; const plain = (v) => v !== null && typeof v === 'object'; if (!plain(a) || !plain(b) || Array.isArray(a) !== Array.isArray(b)) { if (JSON.stringify(a) !== JSON.stringify(b)) out.push(at || '(whole)'); return out; } for (const k of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) { if (out.length >= 5) break; diffPaths(a[k], b[k], at ? `${at}.${k}` : k, out, d + 1); } return out; }; // (design/search-trace.md) the measuring aid: the first paths at which two observed values differ
    const differsWords = (oP, oC) => { try { const inside = diffPaths(oP?.outcome, oC?.outcome, '', [], 0).map((p) => p.slice(0, 70)); const ws = fieldDifferences(oP, oC).slice(0, 4).map((w) => `${w.field ?? '?'}@${w.lines?.candidate?.start ?? w.lines?.candidate?.line ?? w.lines?.parent?.start ?? w.lines?.parent?.line ?? '?'}${w.field === 'outcome' && inside.length ? `[${inside.join('|')}]` : ''}`); return ws.length ? `; differs: ${ws.join(', ')}` : ''; } catch { return ''; } }; // (design/search-trace.md) the measuring aid: where a differing try's two sides differ
    const outHeadOf = (o) => { try { return String(JSON.stringify(o?.outcome ?? null)).slice(0, 700); } catch { return ''; } }; // (design/search-trace.md) the measuring aid: the head of the candidate's observed outcome
    const run = async (recipe) => {
      const a = await pairOf(recipe); if (!a) return { status: 'skip' };
      ran0(a.sides); noteRun(a.sides);
      const status = statusOf(a), hits = hitsOf(a.sides); if (unitTrace) traceRun(searchResume ? 't' : 's', hits, a.oP, a.oC, status);
      keepMeets(recipe, a.sides); keepReads(recipe, a.sides); const further = keepBlock(recipe, a.sides, a.oP, a.oC), deeper = deeperOf(recipe), newRead = newReadOf(recipe), places = broken('m-reach-repeat') ? null : placesOf(a.sides);
      if (recipe.aim && status === 'equal' && JSON.stringify(a.oP) === JSON.stringify(a.oC) &&
          aim.credit(a.sides.parent.drawn, hits)) {
        recordDraw(behaviourRecords, { input: `aim-${++aimCount}`, family: 'aimed draw', ...a, differs: false });
      }
      else if (status !== 'skip' && behaviourRecords) {
        noteTargetObservation(behaviourRecords.parent, a.sides.parent.env, a.oP, true);
        noteTargetObservation(behaviourRecords.candidate, a.sides.candidate.env, a.oC, true);
      }
      // (lane h28-ask, design/search-trace.md) the measuring aid: a skipped try's end words name each side's harness stop or
      // impure render (a timeout, an unsettled await, a budget), so a trace tells which side stopped and why
      const skipWords = () => { if (status !== 'skip') return ''; const w = []; for (const [n, o] of [['parent', a.oP], ['candidate', a.oC]]) { if (o?.harness) w.push(`${n} ${String(o.harness).slice(0, 40)}${o.at ? ` ${String(o.at).slice(0, 120)}` : ''}`); else if (o?.impure) w.push(`${n} impure`); } return w.length ? `; skip: ${w.join(' | ')}` : ''; };
      if (status !== 'diff') return { status, hits, further, deeper, newRead, places, ...(repairOf(recipe) ? { repair: true } : {}), ...(placedOf(recipe) ? { placed: true } : {}), ...(MEASURE_SEARCH ? { end: endWords(a.oC, a.sides?.candidate) + skipWords(), outHead: outHeadOf(a.oC) } : {}) };
      withdrawDraws(); // (m-hard-ask, phase-keeps) the sides differ: the draws-only hold no longer speaks for the unit
      const b = await pairOf(recipe); // the replay: the same recipe on fresh environments must give the same two observations
      if (!b || JSON.stringify(b.oP) !== JSON.stringify(a.oP) || JSON.stringify(b.oC) !== JSON.stringify(a.oC)) { unconfirmed++; return { status: 'skip', hits }; }
      return { status, hits, ...a, ...(broken('diff-steps') ? {} : { further, deeper, newRead, places, ...(asksOf(recipe, a.sides) ? { asks: true } : {}), ...(repairOf(recipe) ? { repair: true } : {}), ...(placedOf(recipe) ? { placed: true } : {}) }), ...(MEASURE_SEARCH ? { end: endWords(a.oC, a.sides?.candidate) + differsWords(a.oP, a.oC), outHead: outHeadOf(a.oC) } : {}) }; // (the lead, design/diff-steps.md) a try whose two sides differ is still a step of the climb: the same signs as an equal try's; (design/search-trace.md) the measuring aid's end
    };
    const changes = async (recipe) => { const sides = await mountSides(recipe.from, recipe); if (harnessAsk) { harnessAsk = null; return null; } const mt = meetsBy.get(meetKey(recipe)), bl = blockBy.get(meetKey(recipe)), ls = listsBy.get(meetKey(recipe)); const out = [...(bl?.replies ?? []), ...cellWriteChanges(bl?.answered ?? []), ...unblockChanges(bl?.answered ?? [], !!bl?.threw, bl?.deref ?? null), ...ownDerefChanges(bl?.ownNull), ...guardOffChanges(sPlan.guardsOff, bl?.hits, !!bl?.threw, spec.params, spec.defs ?? {}), ...classChanges(bl?.answered ?? [], sPlan.literals.near?.classes), ...conversionChanges(bl?.answered ?? [], sPlan.conversions), ...shapeRepairChanges(sides.parent.inputs, bl?.shape ?? null), ...(mt?.absent ?? []), ...(mt?.listed ?? []), ...(mt?.world ?? []), ...classMeetChanges(mt?.pairs ?? []), ...(ls ? worldListChanges(ls, mt?.pairs ?? [], metPool, spec.defs ?? {}) : []), ...changesOf(sides.parent.inputs, spec.params, spec.defs, sPlan.literals, { aware: !/\bvalues\b/.test(process.env.LEAN_SEARCH_BREAK ?? ''), lists: reach, meets: mt?.pairs ?? null, grows: mt?.grows ?? null, handles: true, reads: readsBy.get(meetKey(recipe)) ?? null })]; return out; }; // (lane w9bm) a recipe's meets first: the world changes, then each input leaf's // LEAN_SEARCH_BREAK: tests/search-inputs.mjs --break removes a mechanism (values: the literal and boundary values; keep: the kept inputs)
    const onDiff = reach ? async (r, recipe) => { // a divergence the search found: a site per differing field, as a draw's (keepDifference)
      const base = { input: { source: 'search', ...recipeText(recipe) }, ...drawnOf(r.sides), parent: r.oP, candidate: r.oC, source: 'search', replayed: true, reached: reachedOf(r.hits) };
      replayOf.set(JSON.stringify(base.input), { recipe, world: null }); if (!broken('witness-recipe-data')) base.recipeData = recipeDataOf(recipe, null);
      if (base.record) base.record.search = recipeText(recipe); // the record's input is draw `from` with these changes, not the plain draw
      const wheres = fieldDifferences(r.oP, r.oC), at = await attributionFor(r.sides, { i: recipe.from, recipe, oC: r.oC, oP: r.oP }, wheres); // oP (design/every-cause.md "A new difference"): the search's differing inputs are read for a new difference
      if (wheres.some((where, j) => keepSite(at({ ...base, where: { ...where, source: 'search' } }), j > 0))) { extra.full = true; return true; }
      if (!searchLeft()) return 'every hunk witnessed'; // (lane hs-unit-cost) nothing left to buy past the witnesses
      if (goals && !broken('hs-unit-cost-witnessed')) { const un = new Set(unwitnessedHunks()); for (const t of [...goals]) if (!sPlan.hunksOfTarget(t).some((h) => un.has(h))) goals.delete(t); } // the goals stay the targets of the hunks with no witness yet (a live set, searchInputs)
      return false;
    } : null;
    // the goals (design/w9cw-hunk-witnesses.md, rule 2): past a witness, the targets of the hunks with no witness yet go first
    const un = new Set(unwitnessedHunks()), goals = diffs.length && hunkPlan === sPlan && !broken('hunk-objective') ? new Set(targets.filter((t) => sPlan.hunksOfTarget(t).some((h) => un.has(h)))) : null;
    const targetTries = broken('reach-target-record') ? null : new Map((sPlan.statements ?? []).slice(0,TARGET_LIMIT).map(id => [id,0]));
    const onTargetTry = targetTries && (id => { if (targetTries.has(id)) targetTries.set(id,targetTries.get(id)+1); });
    let r;
    try { r = await searchInputs({ seed, targets, start, run, changes, makeAim, onTargetTry, maxInputs: n, maxMs, keep: !/\bkeep\b/.test(process.env.LEAN_SEARCH_BREAK ?? ''), onDiff, goals, proposed: sPlan.literals.proposals, statements: reach && sPlan.statements?.length ? sPlan.statements : null }); } // statements (lane hs-unit-cost): the turns' targets // proposed: the hunk proposals (design/w9dk-hunk-proposals.md)
    catch (e) { if (!diffs.length) throw e; r = null; extra.error ??= `search: ${String(e && e.message).slice(0, 160)}`; } // past a witness an error ends the search, never the WITNESS
    const take = async (r) => {
      const { witness, recipe, ...rest } = r;
      const summary = { ...rest, ...(targetTries ? {targetTries:Object.fromEntries(targetTries)} : {}), unconfirmed, changedLines: sPlan.changed, unreached: rest.unreached.map(sPlan.describe), ...(goals ? { goals: goals.size } : {}) };
      if (!late) baseUnreached = rest.unreached;
      if (reach) { const byDraws = new Set((late ? start : baseHits()).flatMap((x) => [...x.hits])), un = new Set(rest.unreached); summary.statements = { targets: sPlan.statements.length, reachedByDraws: sPlan.statements.filter((t) => byDraws.has(t)).length, reached: sPlan.statements.filter((t) => !un.has(t)).length, notReached: notReachedOf(sPlan, (t) => !un.has(t)), ...completedOf(sPlan, (t) => !un.has(t)) }; }
      if (late) { (lateInputs.searches ??= []).push(summary); lateUnreached = rest.unreached; } else searchSummary = summary; // (lane hs-inputs-additive) each late search has its own summary (bound.observed.late.searches)
      if (witness) {
        const w = { input: { source: 'search', ...recipeText(recipe) }, ...drawnOf(witness.sides), parent: witness.oP, candidate: witness.oC, where: { ...firstDifference(witness.oP, witness.oC), source: 'search' }, source: 'search', replayed: true };
        if (w.record) w.record.search = recipeText(recipe); // the record's input is draw `from` with these changes, not the plain draw
        replayOf.set(JSON.stringify(w.input), { recipe, world: null }); if (!broken('witness-recipe-data')) w.recipeData = recipeDataOf(recipe, null);
        diffs.push((await attributionFor(witness.sides, { i: recipe.from, recipe, oC: witness.oC }, [w.where]))(w));
      }
    };
    if (r) { await take(r); if (r.resume && !late) searchResume = { resume: r.resume, take }; }
  };
  // (lane hs-reach-rest, design/hs-reach-rest.md) a rendered unit is searched too: its props are the inputs a parent component hands it, and a prop value no draw gave (one literal of a union of many) is a change of the search like any input's; each run renders twice (the purity check), a harness or impure stop is a skip. LEAN_BREAK=hs-reach-rest-rendered: a rendered unit gets no input search, as before
  const searchJsx = !sawJsx || !broken('hs-reach-rest-rendered');
  // LEAN_HELD_TEST=spin-after-hold (tests/held-witness.mjs): past the hand-over the worker spins, so the parent's bound kills it
  const boundSoFar = () => { try { return { ...bound }; } catch { return { n, seed, ms }; } }; // the unit's bound object is declared past the searches: before it, the held result names what it has
  const holdNow = (stage) => { if (diffs.length && process.env.LEAN_HELD_TEST === 'spin-after-hold' && heldListener) { holdCompared(() => JSON.parse(JSON.stringify({ verdict: 'WITNESS', unit, witnesses: diffs, bound: { ...boundSoFar(), held: { before: stage } } }))); return new Promise(() => setTimeout(() => { for (;;) { /* the test's spin, once the hand-over has left */ } }, 200)); } if (diffs.length) holdCompared(() => JSON.parse(JSON.stringify({ verdict: 'WITNESS', unit, witnesses: diffs.map((d) => ({ ...d, ...(d.control ? {} : { control: 'not run: the unit\'s bound stopped the run first' }) })), ...(boundSoFar().hunks ? { hunks: boundSoFar().hunks } : {}), bound: { ...boundSoFar(), held: { before: stage } }, spec: { params: spec.params, returns: spec.returns, literals: spec.literals, strings: spec.strings } }))); };
  // (m-hard-ask, design/phase-keeps.md) a later phase never costs an earlier phase its result: the draws are complete and found
  // no difference, so before any later phase the parent is handed the draws' own verdict, a bounded PASS marked draws only
  // (bound.held.drawsOnly) with the draws' reach record (bound.search, stop 'draws only') and the records compared on the
  // draws. A kill at lane B's bound past this point ends with it and bound.laterPhaseCut (the phase, the bound, the
  // seconds); a later phase whose run differs withdraws it first (withdrawDraws; the programs and the races through
  // rt.onDiffer, before their shrinking and replay). Not held: a stop, a load that
  // differs, an unloadable module, a rendered unit, every input stopped at a guard (the draws' verdict is ASK: as before).
  // LEAN_BREAK=phase-keeps: nothing held, a kill past the draws reads ASK spin-bound, as before
  const holdDraws = () => {
    pastDraws = true; // the draws are complete (the injected stop after a difference counts from here)
    if (broken('phase-keeps') || diffs.length || harnessAsk || loadDiffers || diffs.unloadable || sawJsx || (reached.body === 0 && reached.guard > 0) || (!broken('one-argument') && sameArg.drawn > 0 && sameArg.compared === 0)) return;
    const T = new Set(sPlan && !sPlan.error ? sPlan.targets ?? [] : []), got = new Set(drawHits.flatMap((x) => [...x.hits].filter((h) => T.has(h))));
    const search = sPlan && !sPlan.error ? { source: 'search', stop: 'draws only: the phases past the draws did not finish', targets: T.size, reachedByDraws: got.size, reached: got.size, tried: 0, ...(reach && sPlan.statements ? { statements: { targets: sPlan.statements.length, reachedByDraws: sPlan.statements.filter((t) => got.has(t)).length, reached: sPlan.statements.filter((t) => got.has(t)).length, notReached: notReachedOf(sPlan, (t) => got.has(t)), ...completedOf(sPlan, (t) => got.has(t)) } } : {}) } : null;
    const behaviour = behaviourRecords ? compareRecords(behaviourRecords, { searched: false, unreached: null, exit: null, reach:search?.statements }) : null, agreement = behaviour ? agreementReason(behaviour) : null;
    drawsHeldOut = true;
    holdCompared(() => JSON.parse(JSON.stringify({ verdict: 'PASS-bounded', unit, drawsOnly: true, ...(agreement ? { reason: agreement } : {}), bound: { ...(broken('one-argument') ? {} : { sameArgument: sameArg }), n, seed, ms, reached, ...(search ? { search } : {}), ...(behaviour ? { behaviour } : {}), ...(broken('clock-cuts') || broken('same-keys') ? {} : { clockCuts: clockCutsRecord(clockCuts, drawCount, states.length) }), held: { before: 'the phases past the draws', drawsOnly: true } }, spec: { params: spec.params, returns: spec.returns, literals: spec.literals, strings: spec.strings } })));
  };
  holdDraws();
  await holdNow('the input search past the witness');
  if (sPlan && !sPlan.error && (!diffs.length || reach) && searchLeft() && !extra.full && shareFits(searchMs) && !harnessAsk && searchJsx) await inputSearch(drawHits, sPlan.targets, searchMs);
  else if (sPlan) { const T = new Set(sPlan.targets ?? []), got = new Set(drawHits.flatMap((x) => [...x.hits].filter((h) => T.has(h)))); searchSummary = { source: 'search', stop: sPlan.error ? `plan: ${sPlan.error}` : diffs.length && !reach ? 'the draws differ' : harnessAsk ? 'harness stop' : !searchJsx ? 'rendered unit' : extra.full ? `${WITNESS_SITES} sites held` : !searchLeft() ? 'every hunk witnessed' : 'no time left past the witness', targets: T.size, reachedByDraws: got.size, reached: got.size, tried: 0, ...(reach && sPlan.statements ? { statements: { targets: sPlan.statements.length, reachedByDraws: sPlan.statements.filter((t) => got.has(t)).length, reached: sPlan.statements.filter((t) => got.has(t)).length, notReached: notReachedOf(sPlan, (t) => got.has(t)), ...completedOf(sPlan, (t) => got.has(t)) } } : {}) }; } // not searched: the branches the draws reached, for the before/after count
  // the world search (search.mjs searchWorld, design/w9l-bounded-and-moves.md): the draws and the input search agree; an
  // input on which the changed lines' values differ had its difference masked by the world's answers after it: the same
  // input with other answers of the same menu, on both sides alike; a difference is a WITNESS only when a second run
  // on fresh environments gives the same two observations
  let worldSummary = null;
  // past a witness (design/w9cw-hunk-witnesses.md, rule 2): the world search runs for the hunks with no witness yet, the
  // goals: a start or a run is `executed` and `infected` by the goal hunks' values and statements alone, a difference at
  // a hunk already witnessed is kept as its site and the climb goes on, and the search ends when a goal hunk is witnessed
  // (then the next goal) or at its bounds: what is left of REACH_CEILING, at most the quarter it has without a witness.
  // LEAN_BREAK=hunk-objective: past a witness no world search, as before
  const goalHunks = diffs.length && hunkPlan && !broken('hunk-objective') ? new Set(unwitnessedHunks()) : null;
  const worldMs = unitMs / 4, worldLeft = unitMs * REACH_CEILING - (boundNow() - unitStart); // (the lead, integration) the same clock as unitStart: CPU time (lane w9cx); with Date.now() here the world search past a witness never ran
  await holdNow('the world search past the witness');
  // (m-hard-ask, design/phase-keeps.md) the world phase is held to what is left of the unit's bound before it starts and
  // while it runs, whatever the draws found: it starts only when what is left of REACH_CEILING holds two runs of the
  // costliest draw (the fit past a witness, now for every unit), and its clock is the least of its quarter and that
  // left. A world phase this stops before it starts is named in bound.world. LEAN_BREAK=phase-keeps-world: without a
  // witness the world phase starts whatever is left and runs its quarter, as before
  const keepsWorld = !broken('phase-keeps-world'), worldFits = (left) => Math.min(left, unitMsAll * REACH_CEILING - boundNow()) > 2 * Math.max(meanDraw, drawMax);
  if (keepsWorld && wPlan && !harnessAsk && !sawJsx && worldStarts.length && !diffs.length && !worldFits(worldLeft)) worldSummary = { source: 'world', notStarted: true, starts: worldStarts.length, tried: 0, stop: `not started: the unit's bound leaves ${Math.max(0, Math.round(Math.min(worldLeft, unitMsAll * REACH_CEILING - boundNow()) / 100) / 10)} s of CPU before its ceiling, under two runs of the costliest draw (${Math.round(Math.max(meanDraw, drawMax) / 100) / 10} s each)` };
  if (wPlan && !harnessAsk && !sawJsx && worldStarts.length && (!diffs.length ? !keepsWorld || worldFits(worldLeft) : (goalHunks && goalHunks.size && !extra.full && shareFits(worldLeft)))) { // (lane w9fd) two draws' worth left, past a witness
    let unconfirmed = 0;
    const pairOf = async (recipe, world) => {
      if (opts.retired?.recipes.includes(recipeSelector(recipeDataOf(recipe, world)))) return null;
      step('world', recipe.from); const sides = await mountSides(recipe.from, recipe, world); if (harnessAsk) { harnessAsk = null; return null; } const [oP, oC] = await observeBoth(sides, false); return searchFree({ sides, oP, oC }, () => mountSides(recipe.from, recipe, world)); };
    const statusOf = ({ sides, oP, oC }) => { if (oP.harness || oC.harness || oP.impure || oC.impure) return 'skip'; if (JSON.stringify(oP) === JSON.stringify(oC)) return 'equal'; return undecidedDrives(oP, oC) || unloadableOnly(oP, oC, sides) ? 'equal' : 'diff'; };
    const run = async (recipe, world) => {
      const a = await pairOf(recipe, world); if (!a) return { status: 'skip', answered: [], ran: 0, threw: false, infected: false, at: null };
      const ex = ran0(a.sides); noteRun(a.sides); const view = goalHunks ? viewOf(a.sides) : null;
      const status = statusOf(a);
      if (status !== 'skip' && behaviourRecords) {
        noteTargetObservation(behaviourRecords.parent, a.sides.parent.env, a.oP, true);
        noteTargetObservation(behaviourRecords.candidate, a.sides.candidate.env, a.oC, true);
      }
      if (unitTrace) traceRun('w', probes ? hitsOf(a.sides) : null, a.oP, a.oC, status); const seen = { answered: answeredOf(a.sides), ran: ranOf(a.sides), threw: threwOf(a.oP, a.oC), executed: goalHunks ? executedIn(view, goalHunks) : ex, ...(goalHunks ? infectionIn(view, goalHunks) : infectionOf(a.sides)), guide: guideRunOf(a.sides) };
      if (status !== 'diff') return { status, ...seen };
      withdrawDraws(); // (m-hard-ask, phase-keeps) the sides differ: the draws-only hold no longer speaks for the unit
      const b = await pairOf(recipe, world); // the replay
      if (!b || JSON.stringify(b.oP) !== JSON.stringify(a.oP) || JSON.stringify(b.oC) !== JSON.stringify(a.oC)) { unconfirmed++; return { status: 'skip', ...seen }; }
      return { status, ...seen, ...a };
    };
    const near = wPlan.literals.near.strings.length + wPlan.literals.near.numbers.length > 0; // no literal in a changed condition: no leaf change to infect with, no mount to list them
    const changes = async (recipe) => { const ls = listsBy.get(meetKey(recipe)), lc = ls ? worldListChanges(ls, meetsBy.get(meetKey(recipe))?.pairs ?? [], metPool, spec.defs ?? {}) : []; if (!near) return lc; const sides = await mountSides(recipe.from, recipe); if (harnessAsk) { harnessAsk = null; return null; } return [...lc, ...changesOf(sides.parent.inputs, spec.params, spec.defs, wPlan.literals)]; }; // (lane hs-typed) a draw's list changes infect first: a list the world answered decides the changed code as often as a leaf of the input
    const witnessOf = (witness, recipe, world) => { const input = { source: 'world', ...recipeText(recipe), world: worldText(world) }; const w = { input, ...drawnOf(witness.sides), parent: witness.oP, candidate: witness.oC, source: 'world', replayed: true }; if (w.record) w.record.search = input; return w; }; // the record's input is draw `from` with these changes, under these world answers
    // the starts read for the goals: each draw's view gives its `executed` and `infected` by the goal hunks alone
    const starts = goalHunks ? worldStarts.map((s) => { const inf = infectionIn(s.view, goalHunks); return { recipe: s.recipe, answered: s.answered, ran: s.ran, threw: s.threw, executed: executedIn(s.view, goalHunks), ...inf, ...(inf.infected && s.guide ? { guide: s.guide } : {}), catchAlts: s.catchAlts }; }) : worldStarts;
    const onDiff = goalHunks ? async (r, recipe, world) => { // a divergence past a witness: a site per differing field, as a draw's; it ends the search when a goal hunk is witnessed and no goal is left, or when the run holds enough sites
      // only a difference at a goal hunk is a site to hold here: a hunk with a witness has it, and its further sites would
      // spend the sites' cap (WITNESS_SITES) the search past a witness must not end on
      const base = witnessOf(r, recipe, world); replayOf.set(JSON.stringify(base.input), { recipe, world }); if (!broken('witness-recipe-data')) base.recipeData = recipeDataOf(recipe, world); const wheres = fieldDifferences(r.oP, r.oC), at = await attributionFor(r.sides, { i: recipe.from, recipe, world, oC: r.oC }, wheres);
      const marked = wheres.map((where) => at({ ...base, where: { ...where, source: 'world' } })), goal = marked.filter((w) => goalHunks.has(w.where.hunk?.id));
      if (goal.some((w, j) => keepSite(w, j > 0))) { extra.full = true; return true; }
      for (const h of witnessedHunks()) goalHunks.delete(h);
      return goalHunks.size === 0;
    } : null;
    const r = await searchWorld({ seed, starts, run, changes, maxInputs: n, maxMs: goalHunks || keepsWorld ? Math.min(worldMs, worldLeft) : worldMs, conversions: wPlan.conversions, onDiff });
    const { witness, recipe, world, ...rest } = r;
    worldSummary = { ...rest, unconfirmed, values: wPlan.values, ...(goalHunks ? { goals: hunks.length - witnessedHunks().size } : {}) };
    if (witness && !onDiff) { // with onDiff the divergence was kept there
      const w = witnessOf(witness, recipe, world); w.where = { ...firstDifference(witness.oP, witness.oC), source: 'world' }; replayOf.set(JSON.stringify(w.input), { recipe, world }); if (!broken('witness-recipe-data')) w.recipeData = recipeDataOf(recipe, world);
      diffs.push((await attributionFor(witness.sides, { i: recipe.from, recipe, world, oC: witness.oC }, [w.where]))(w));
    }
  }
  // (lane hs-unreached-budget, design/hs-unreached-budget.md) the unreached targets' turns: the input search stopped at its
  // stall bound or its share's clock with targets no input reached, and the unit's phases left seconds unspent; the search
  // goes on from where it stopped (search.mjs resume), aimed at the unreached targets in turns, within what is left of
  // TURNS_CEILING of the unit's allowance in the worker's process CPU, only with two draws' worth left (lane w9fd's fit),
  // each try with two of the search's own tries' worth left: the last tenth of the bound is the margin for the replay of
  // a witness and the records. LEAN_BREAK=hs-unreached-budget: the search ends at its bound
  // (lane hs-inputs-additive, design/hs-inputs-additive.md) the late phase: the calls the repository's tests make (the
  // observation, observed.mjs; the runner's recorded calls where pr.mjs gives them), an added source. It runs past the draws, the input search and the world search (for a
  // rendered unit past the hunk sequences too), so they run as with no observation: the same inputs, numbers, seeds,
  // starts and clock. Its share is its own, OBSERVED_SHARE of the unit's seconds, never past TURNS_CEILING of the
  // allowance (the turns' own ceiling); the turns of the unreached targets take what it leaves, as they take what every
  // phase before them leaves. In it: the observation, bounded by the share; each call replayed as an input past the draws
  // (runInput, input n + k + q), while two draws' worth of the share is left; then the input search from those runs over
  // the targets the draws and the search left, in what is left of the share. It runs while lane B may still buy something
  // (no witness, or a hunk of the unit with none: searchLeft) and the sites are not full; past the cap a site of its is
  // held only for a hunk with no witness (keepSite), so every site held before it stays held. A harness stop on an
  // observed call ends the phase, never the unit (lateInputs.stop); a stop before it does not keep it from running
  const procMs = () => ((u) => (u.user + u.system) / 1000)(process.cpuUsage());
  const lateLeft = () => { const proc = procMs(), thread = boundNow(), allowance = unitMsAll + (broken('w9ee-reading-bound') ? 0 : crumb.reading * 1000) + crumb.timedOut * ms; return (allowance * TURNS_CEILING - proc) * Math.min(1, thread / Math.max(1, proc)); };
  // the turns run before the late phase, as with no added source; where the late phase has a source to read (a test
  // file the harvest found, or a recording), they leave its share free: lateReserve, in the turns' own clock. A unit with
  // no test file keeps the turns as before
  let turnsCut = false; // the reserve below cut the turns: they go on past the late phase
  const lateReserve = additive && !broken('w9cz-observed') && process.env.LEAN_ADDED_SOURCES !== '0' && ((spec.fixtures?.files?.tests ?? 0) > 0 || opts.recorded || (opts.recordedCalls?.length > 0 && !broken('recorded-replay'))) ? unitMsAll * OBSERVED_SHARE : 0;
  const latePhase = async () => {
    if (!additive || broken('w9cz-observed') || process.env.LEAN_ADDED_SOURCES === '0' || extra.full) return null; // LEAN_ADDED_SOURCES=0: a measuring arm, the run with no added source (the draws as they are, the fixture harvest in them)
    // (lane m-speed, design/late-witnessed.md) opt-in, off by default: LEAN_LATE_SKIP=witnessed skips the phase on a unit
    // witnessed on every hunk (searchLeft false). By default the phase runs, as design/hs-inputs-additive.md states it: the
    // observation is an added source past the draws, and its replays may add sites to a witnessed unit
    // (tests/w9cz-inputs-from-observation.mjs observed_stubbed). LEAN_BREAK=late-witnessed: never skipped, the variable aside
    if (process.env.LEAN_LATE_SKIP === 'witnessed' && !searchLeft() && !broken('late-witnessed')) { lateInputs.stop = 'every hunk witnessed'; return null; }
    const t0 = boundNow(), share = Math.min(unitMsAll * OBSERVED_SHARE, lateLeft()), spent = () => boundNow() - t0;
    lateInputs.share = Math.round(share);
    if (!(share > 2 * meanDraw)) { lateInputs.stop = 'no time left for the observation'; return null; }
    await observePhase(share);
    replayed = broken('w9cz-observed-replay') ? [] : observed.calls; templateCalls = templatesOf(); moreTemplates = templatesOf(true);
    // the late phase is additive too: its sources in the order they came to lean, each replayed and then searched from
    // its own runs over the targets every source before it left, so a later source's runs never take an earlier one's
    // search: the repository's tests' own calls, the call templates, and the runner's recorded calls (bound.observed.
    // recorded: the calls of an own observation that recorded none)
    const groups = observed.recorded ? [['template', templateCalls], ['template of an observed file', moreTemplates], ['recorded', replayed]] : [['observed', replayed], ['template', templateCalls], ['template of an observed file', moreTemplates]];
    lateCalls = groups.flatMap(([, g]) => g);
    lateInputs.observedMs = Math.round(spent());
    const ask0 = harnessAsk; harnessAsk = null;
    let left = null, q = 0;
    try {
      for (const [source, calls] of groups) {
        if (!calls.length) continue;
        const hits0 = drawHits.length, q1 = q + calls.length;
        for (; q < q1; q++) {
          if (spent() + 2 * meanDraw > share) { lateInputs.stop = 'its share'; break; }
          const r = await runInput(lateBase + q); lateInputs.ran++;
          if (r && r !== STOP) return r;
          if (harnessAsk) { lateInputs.stopped = (lateInputs.stopped ?? 0) + 1; lateInputs.firstStop ??= harnessAsk; harnessAsk = null; } // a harness stop ends that input alone: each late input runs on fresh environments
          if (extra.full) break;
        }
        for (const x of drawHits.slice(hits0)) for (const h of x.hits) lateReached.add(h);
        if (q < q1 || extra.full) break;
        if (sPlan && !sPlan.error && (!diffs.length || reach) && searchLeft() && !sawJsx && drawHits.length > hits0) {
          left ??= (() => { const before = new Set(baseHits().flatMap((x) => [...x.hits])); return (baseUnreached ?? sPlan.targets).filter((t) => !before.has(t)); })();
          const ms = share - spent();
          if (left.length && shareFits(ms)) { lateUnreached = null; await inputSearch(drawHits.slice(hits0), left, ms, true); if (lateUnreached) { for (const t of left) if (!lateUnreached.includes(t)) lateReached.add(t); left = left.filter((t) => lateUnreached.includes(t)); } }
          else (lateInputs.searches ??= []).push({ source, stop: left.length ? 'no time left in its share' : 'no target left' });
          if (lateInputs.searches?.length) lateInputs.searches.at(-1).source = source;
          if (extra.full) break;
        }
      }
    } catch (e) { if (!diffs.length) throw e; extra.error ??= `late phase: ${String(e && e.message).slice(0, 160)}`; } // past a witness an error ends the phase, never the WITNESS
    if (harnessAsk) lateInputs.stop = `a harness stop (${harnessAsk})`;
    harnessAsk = ask0; lateInputs.cpuMs = Math.round(spent());
    return null;
  };
  if (searchResume && !searchLeft() && searchSummary) searchSummary.resumed = { stop: 'every hunk witnessed' }; // (lane hs-unit-cost)
  if (searchResume && (!diffs.length || reach) && searchLeft() && !harnessAsk && searchJsx && !extra.full && !broken('hs-unreached-budget')) {
    // TURNS_CEILING of the allowance the parent's bound enforces (boundedChild: the unit's seconds, plus lean's own reading
    // of the project's types and each call at its own bound, crumb.reading and crumb.timedOut), in the worker's process
    // CPU as that bound counts it (its helper threads inside: at the ceiling in the thread's CPU the process read a
    // quarter more), turned into the thread's clock the search reads by their measured ratio
    const proc = ((u) => (u.user + u.system) / 1000)(process.cpuUsage()), thread = boundNow(), allowance = unitMsAll + (broken('w9ee-reading-bound') ? 0 : crumb.reading * 1000) + crumb.timedOut * ms;
    const left = (broken('cpu-bounds') ? unitMsAll * REACH_CEILING - thread : (allowance * TURNS_CEILING - proc) * Math.min(1, thread / Math.max(1, proc))) - lateReserve;
    if (left > 2 * meanDraw && left > 0) {
      step('unreached turns');
      let r = null;
      try { r = await searchResume.resume(left); } catch (e) { if (!diffs.length) throw e; extra.error ??= `unreached turns: ${String(e && e.message).slice(0, 160)}`; } // past a witness an error ends the turns, never the WITNESS
      if (r) await searchResume.take(r);
      if (lateReserve && r && r.stop === 'time bound') turnsCut = true;
    } else { if (searchSummary) searchSummary.resumed = { stop: 'no time left for a turn' }; if (lateReserve) turnsCut = true; }
  }
  if (!sawJsx) { const r = await latePhase(); if (r) return r; } // (lane hs-inputs-additive) past the turns, in the share they left it
  // (lane hs-inputs-additive) what the late phase left of the share the turns kept free goes back to them: turns the
  // reserve cut go on from where they stopped, up to TURNS_CEILING, aimed at the targets still unreached
  if (turnsCut && searchResume && (!diffs.length || reach) && searchLeft() && !harnessAsk && searchJsx && !extra.full) {
    const proc = ((u) => (u.user + u.system) / 1000)(process.cpuUsage()), thread = boundNow(), allowance = unitMsAll + (broken('w9ee-reading-bound') ? 0 : crumb.reading * 1000) + crumb.timedOut * ms;
    const left = (allowance * TURNS_CEILING - proc) * Math.min(1, thread / Math.max(1, proc));
    if (left > 2 * meanDraw && left > 0) {
      step('unreached turns, past the late phase');
      let r = null;
      try { r = await searchResume.resume(left); } catch (e) { if (!diffs.length) throw e; extra.error ??= `unreached turns: ${String(e && e.message).slice(0, 160)}`; }
      if (r) { await searchResume.take(r); if (searchSummary?.resumed) searchSummary.resumed.pastLatePhase = true; }
    }
  }
  // the witness lane B leads with (design/w9i-reach.md): the first found, unless the search found one whose difference
  // shows at a changed statement no draw completed (a part of the change only the search ran); then the first such
  if (reach && diffs.length > 1) {
    const byDraws = new Set(reachedOf(new Set(baseHits().flatMap((x) => [...x.hits]))) ?? []);
    const at = (w) => { const l = w.where?.lines; return [l?.candidate?.start !== undefined ? `candidate ${l.candidate.start}` : null, l?.parent?.start !== undefined ? `parent ${l.parent.start}` : null].filter(Boolean); };
    const k = diffs.findIndex((w, j) => j > 0 && w.source === 'search' && at(w).some((x) => (w.reached ?? []).includes(x) && !byDraws.has(x)));
    if (k > 0) diffs.unshift(...diffs.splice(k, 1));
  }
  // the render row (design/certificate-timing.md, 2026-10-31): whether the unit returned an element, lean's clock epoch and head (the witness
  // record's clockEpoch and leanHead), the handler sequences a clean run walked with their input, and per handler label
  // the element it targets; the sequences and their targets are added where the sequences run
  const renderRow = { component: states.some((x) => Object.hasOwn(x, 'tree') && isJsxValue(x.tree)), clock: { epoch: CLOCK_EPOCH }, sequences: [], targets: [], leanHead: opts.recordHead ?? 'unknown', bridge: { calls: bridgeSeen.calls.size, callbacks: bridgeSeen.callbacks.size } };
  for (const x of states) if (Object.hasOwn(x, 'tree')) addTargets(renderRow.targets, treeTargets(x.tree, true));
  const walkedInto = (i, r) => { if (!r) return; for (const labels of r.walked ?? []) if (!renderRow.sequences.some((x) => x.input === i && JSON.stringify(x.labels) === JSON.stringify(labels))) renderRow.sequences.push({ input: i, labels }); addTargets(renderRow.targets, r.targets ?? []); };
  // (lane hs-host, design/hs-host-rerender-world.md) the sequences start from the draws whose mount rendered a tree, in
  // draw order: a draw whose world made the mount throw (a hook's answer read on as an object) has no handler to fire,
  // so its sequences walk nothing; with no draw rendered, the first inputs as before. LEAN_BREAK=hs-host-rendered-draws:
  // the first inputs whatever they rendered
  const sequenceFrom = () => { const renderedDraws = broken('hs-host-rendered-draws') ? [] : states.filter((x) => Object.hasOwn(x, 'tree') && isJsxValue(x.tree)).map((x) => drawnIndex(x.input)).filter((j) => j >= 0); return (renderedDraws.length ? renderedDraws : [...Array(n).keys()]).slice(0, Math.min(sequenceInputs, n)); };
  // (lane hs-host2, design/hs-host2-hunk-sequences.md) the hunk sequences: a rendered unit whose draws already differ (a
  // pull request's hunk the first render shows) returned those witnesses before any handler fired, so a hunk whose
  // difference shows only after a handler or an effect (a state a submit sets, a condition on it in the JSX) had no
  // witness and no search (the input and world searches skip rendered units). Now, while a hunk of the unit has no
  // witness after the draws (hunksLeft, lane w9ey), the re-render sequences run past the witnesses, from the draws that
  // rendered, each path also on the candidate with each such hunk reverted (runSequences `reverted`): a step where the
  // sides differ and the hunk's reversion changes the candidate is a witness of that hunk, kept as a site like a draw's
  // (keepSite) and attributed to it (`where.hunk`, by reversion at the site; `where.lines` the hunk's own lines, kind
  // `hunk`: a sequence step has no statement of its own). Within what is left of REACH_CEILING of the worker's CPU, a
  // path only with room for its runs at a draw's measured cost each (lane w9fd's fit). LEAN_BREAK=hs-host2-hunk-sequences:
  // no sequence past a witness, as before; LEAN_BREAK=hs-host2-sequence-hunks: the sequences past a witness compare the
  // two sides alone, the first differing step their witness, attributed to no hunk
  const hunkSequences = { ran: false };
  // (lane m-hard-survivors-parity-cost, design/hunk-search.md) what held the sequences when a hunk is left with no witness,
  // read at the gate: the first condition that fails, in the gate's order; and the room the sequences' fit read at its
  // first and last decision (the unit's share past its CPU so far, and what a path needs at the draws' mean cost)
  const hunkGate = !hunkPlan ? null : !sawJsx ? 'not rendered' : !diffs.length ? 'no witness' : !(sequenceDepth > 0) ? 'no command depth' : harnessAsk ? `a harness stop: ${String(harnessAsk).slice(0, 120)}` : !hunksLeft() ? 'no hunk left' : broken('hs-host2-hunk-sequences') ? 'the switch hs-host2-hunk-sequences' : null;
  const roomReads = [];
  if (sawJsx && diffs.length && sequenceDepth > 0 && !harnessAsk && hunksLeft() && !broken('hs-host2-hunk-sequences')) {
    const attributed = !broken('hs-host2-sequence-hunks'), goals = unwitnessedHunks().slice(0, REVERTED_HUNKS), dir = path.dirname(path.resolve(candidate)), base = path.basename(candidate);
    const variants = goals.map((id) => ({ id, name: `hunk ${id}`, file: path.join(dir, `.lean_hunk_${id}_${base}`) })); // virtual siblings, served from memory by the loader (virtualFiles)
    const fitsPath = (runs) => { const room = unitMsAll * REACH_CEILING - boundNow(), need = runs * meanDraw, roomFits = room > need; if (roomReads.length < 2) roomReads.push({ roomSeconds: Math.round(room / 10) / 100, needSeconds: Math.round(need / 10) / 100, fits: roomFits }); else roomReads[1] = { roomSeconds: Math.round(room / 10) / 100, needSeconds: Math.round(need / 10) / 100, fits: roomFits }; return roomFits; };
    const texts = { parent: fs.readFileSync(parent, 'utf8').split('\n'), candidate: fs.readFileSync(candidate, 'utf8').split('\n') };
    const sideLines = (side, L) => (L ? { file: path.resolve(side === 'parent' ? parent : candidate), start: L[0], end: L[1], text: texts[side].slice(L[0] - 1, L[1]).join('\n').trim() } : null);
    const sequenceWitness = (x) => ({ input: x.input, sequence: x.sequence, step: x.step, parent: x.parent, candidate: x.candidate, patch: x.patch, patchSummary: x.patchSummary, source: 'sequence', where: { field: 'sequence', command: x.sequence[x.step] ?? 'unmount', ...(x.hunk !== undefined ? { lines: { kind: 'hunk', parent: sideLines('parent', allHunks[x.hunk].lines.parent), candidate: sideLines('candidate', allHunks[x.hunk].lines.candidate) }, hunk: hunkMark(x.hunk, 'reversion at the site') } : {}) } });
    Object.assign(hunkSequences, { ran: true, goals: goals.length, attributed, inputs: [] });
    if (attributed) for (const v of variants) { virtualFiles.set(path.resolve(v.file), revertedText(v.id)); v.marked = markReverted(path.resolve(v.file)); } // (design/hunk-search.md) emitted as the candidate is
    try {
      for (const i of sequenceFrom()) {
        const left = variants.filter((v) => !witnessedHunks().has(v.id));
        if (!left.length) break;
        if (!fitsPath(2 + (attributed ? left.length : 0))) { hunkSequences.stop = 'no room left in the unit\'s share for a path'; break; }
        step('hunk sequences', i);
        const r = await recording(records, () => runSequences({ files: { parent, candidate, ...Object.fromEntries(left.map((v) => [v.name, v.file])) }, roots, spec, unit, seed, inputIndex: i, ms, depth: sequenceDepth, breadth: sequenceBreadth, ...(attributed ? { reverted: left, fitsPath } : {}) }));
        walkedInto(i, r);
        const found = attributed ? r.hunkWitnesses ?? [] : r.witness ? [r.witness] : [];
        for (const x of found) keepSite(sequenceWitness(x));
        hunkSequences.inputs.push({ input: i, paths: r.paths ?? 0, witnessed: found.map((x) => x.hunk ?? null), ...(r.stop ?? r.ask ? { stop: r.stop ?? r.ask } : {}), ...(r.attempts && !broken('hunk-search-key') ? { attempts: r.attempts } : {}) });
        if (r.ask || r.stop || !attributed) break;
      }
    } catch (e) { hunkSequences.error = `${crumb.phase} input ${crumb.input}: ${String(e && e.message).slice(0, 160)}`; } // past a witness an error ends the hunk sequences, never the WITNESS
    finally { for (const v of variants) { virtualFiles.delete(path.resolve(v.file)); unmarkReverted(path.resolve(v.file), v.marked); } }
  }
  // The comparison on shared inputs finishes first. A separately labelled call can
  // show a runtime difference, but contributes nothing to the common completion floor.
  if (boundaryDomain && !harnessAsk && !loadDiffers && !sawJsx) {
    const witnessedSide = new Map();
    function* boundaryProbes() {
      for (let edge = 0; edge < Math.min(n, boundaryDomain.edgeCount); edge++)
        yield { recipe: { from: 0, changes: [], declarationProbe: { edge } }, world: null };
      yield* excludedRecipes.values();
    }
    for (const { recipe, world } of boundaryProbes()) {
      if (witnessedSide.size === 2 || lateLeft() <= 3 * drawMax || unitMsAll - boundNow() <= 3 * drawMax) break;
      const recipeData = recipeDataOf(recipe, world);
      if (recipeData.omitted || opts.retired?.recipes.includes(recipeSelector(recipeData))) continue;
      step('search', recipe.from);
      const sides = await mountSides(recipe.from, recipe, world);
      if (harnessAsk) { harnessAsk = null; continue; }
      const side = sides.admittedBy;
      if (!side) continue;
      const key = recipeSelector(recipeData);
      if (recipe.declarationProbe.edge !== undefined) setAside[side].add(key);
      if (witnessedSide.has(side)) continue;
      const [p, c] = await observeBoth(sides, false);
      if ([p, c].some(o => o.harness || o.impure) || JSON.stringify(p) === JSON.stringify(c) ||
          undecidedDrives(p, c) || unloadableOnly(p, c, sides)) continue;
      const where = fieldDifferences(p, c)[0];
      if (!where) continue;
      const input = { source: 'declaration', ...recipeText(recipe), admittedBy: side, probe: recipe.declarationProbe };
      const attribute = await attributionFor(sides, { i: recipe.from, recipe, world, oC: c }, [where]);
      const witness = attribute({ input, ...drawnOf(sides), parent: p, candidate: c, where: { ...where, admittedBy: side }, recipeData });
      replayOf.set(JSON.stringify(input), { recipe, world });
      witnessedSide.set(side, witness);
    }
    for (const side of ['candidate', 'parent']) {
      const witness = witnessedSide.get(side);
      if (witness) keepSite(witness);
    }
  }
  if (sawJsx) { const r = await latePhase(); if (r) return r; } // (lane hs-inputs-additive) a rendered unit: past the hunk sequences
  // (lane hs-inputs-additive) the changed statements a late input or a late search completed are completed: the record of
  // the search (bound.search.statements, the reach row's) counts them beside what the draws and the search completed
  if (lateReached.size && sPlan?.statements && searchSummary?.statements) {
    const S = searchSummary.statements, was = (t) => { const x = sPlan.statementOf(t); return !S.notReached.some((y) => y.side === x.side && y.line === x.line); };
    const hit = (t) => was(t) || lateReached.has(t), more = sPlan.statements.filter((t) => !was(t) && lateReached.has(t)).length;
    if (more) searchSummary.statements = { ...S, reached: sPlan.statements.filter(hit).length, notReached: notReachedOf(sPlan, hit), ...completedOf(sPlan, hit), byLatePhase: more };
  }
  const bound = { ...(broken('one-argument') ? {} : { sameArgument: sameArg }), n, seed, ms, reached, states, render: renderRow, ...(spec.known ? { values: { ...spec.known, phase: knownLength(spec), inputs: knownRun.inputs, reachedBody: knownRun.body } } : {}), ...(spec.fixtures ? { fixtures: { tests: spec.fixtures.files.tests, files: spec.fixtures.files.fixtures, records: spec.fixtures.records.length, fields: Object.keys(spec.fixtures.fields).length, calls: spec.fixtures.calls.length } } : {}), heaps: { enumerated: heaps.distinct, assignments: heaps.assignments, space: heaps.space, pool: heaps.pool, shapes: heaps.shapes }, fakes: 'demand-driven proxies, seeded primitives, seeded recorded clocks', inputs: additive ? `${spec.known ? 'the values the project lists first (bound.values), then ' : ''}from parameter types with boundary values first; positions of one shape sometimes share one object${lateInputs.ran ? `; past the searches, the ${lateInputs.ran} call(s) the repository's tests give (bound.observed, then bound.fixtures: inputs ${lateBase}..${lateBase + lateInputs.ran - 1})` : ''}` : `${k ? `the ${k} call(s) the repository's tests make first (bound.observed, inputs 0..${k - 1}), then ` : ''}${spec.known ? 'the values the project lists first (bound.values), then ' : ''}from parameter types with boundary values first; positions of one shape sometimes share one object`, observation: 'outcome, the reachable object graph (identity up to a renaming of fresh objects), receiver fields, trace, pending work', schedule: 'after the call: every armed timer once, in due order (ties by arm order), intervals re-armed and left pending, at most 50 fired' };
  // (lane w9cz) the observed calls: how many the tests made, how many were replayed as inputs, from which files
  if (plan.signature?.domain) bound.commonDomain = { positions: plan.signature.domain.positions, compared: commonObserved.size,
    comparison: 'equal positional arguments admitted by both declarations, observed returning on both sides' };
  if (boundaryDomain) bound.declarationInputs = { jointAgreed: jointAgreed.size,
    setAside: { parent: setAside.parent.size, candidate: setAside.candidate.size } };
  if (plan.signature) bound.signature = signatureRecord(plan.signature); // (lane hs-signature-pair) the declarations differ: where each parent argument came from
  bound.observed = { calls: observed.found.recorded, replayed: additive ? lateRan(replayed) : replayed.length, files: observed.files.map((f) => ({ file: observedFile(f.file), depth: f.depth, pr: f.pr, tests: f.tests, calls: f.calls, ...(f.note ? { note: f.note } : {}) })), found: observed.found, ...(observed.skipped ? { skipped: observed.skipped } : {}), ...(observed.stopped ? { stopped: observed.stopped } : {}), ...(observed.wrapFailures ? { wrapFailures: observed.wrapFailures } : {}), ...(observed.error ? { error: observed.error } : {}), ...(broken('w9cz-observed-replay') && observed.calls.length ? { notReplayed: 'LEAN_BREAK=w9cz-observed-replay' } : {}), ...(additive && !broken('w9cz-observed') ? { late: { ...lateInputs, ...(process.env.LEAN_RECORD_CPU === '1' ? {} : { share: undefined, observedMs: undefined, cpuMs: undefined }), ...(lateInputs.searches ? { searches: lateInputs.searches.map((x) => ({ source: x.source, stop: x.stop, tried: x.tried, targets: x.targets, reached: x.reached })) } : {}) } } : {}), inputs: replayed.slice(0, additive ? lateRan(replayed) : replayed.length).map((c, i) => ({ input: lateBase + lateAt(replayed) + i, ...observedTag(lateBase + lateAt(replayed) + i), admitted: spec.params.every((p, q) => (q >= c.args.length ? !!p.optional : admittedForm(p.spec, c.args[q], spec.defs))) })) };
  if (bound.fixtures) bound.fixtures.inputs = [...templateCalls.map((c, t) => ({ input: additive ? lateBase + lateAt(templateCalls) + t : replayed.length + t, file: c.from, draw: c.draw })), ...moreTemplates.map((c, t) => ({ input: lateBase + lateAt(moreTemplates) + t, file: c.from, draw: c.draw, observedFile: true }))].filter((x) => !additive || x.input < lateBase + lateInputs.ran);
  if (searchSummary) bound.search = searchSummary;
  if (faultEnds.draws || faultEnds.search) bound.faultEnded = { draws: faultEnds.draws, search: faultEnds.search, sites: [...faultEnds.sites].slice(0, 8) }; // (lane m-hard-survivors, design/fault-once.md) the runs of lane B's draws and search that ended on a seeded fault
  if (process.env.LEAN_RECORD_CPU === '1') bound.seconds = { unit: unitMsAll / 1000, ceiling: unitMsAll * REACH_CEILING / 1000, used: Math.round(boundNow() / 100) / 10, process: (() => { const u = process.cpuUsage(); return Math.round((u.user + u.system) / 1e5) / 10; })() }; // (lane hs-unreached-budget) a measuring aid: the worker's CPU at the records against the unit's seconds, the thread's (the ceiling's clock) and the process's (what the parent's bound counts); off by default, a record carries no CPU reading its time did not stop
  if (hunkSequences.ran) bound.hunkSequences = hunkSequences; // (lane hs-host2) the sequences past the draws' witnesses: per input the paths walked and the hunks witnessed
  // (design/hunk-search.md) the row's own key: the hunks with no witness (id and each side's lines, at most 8, the cut
  // said), what the sequences did (bound.hunkSequences, its inputs at most 4) or the gate that held them, and for the
  // cost reading the unit's share, the draws' measured CPU and the fit's room at its first and last decision.
  // LEAN_BREAK=hunk-search-key: no key
  if (hunkPlan && !broken('hunk-search-key')) {
    const left = unwitnessedHunks();
    const seq = hunkSequences.ran ? { ...hunkSequences, inputs: (hunkSequences.inputs ?? []).slice(0, 4), ...((hunkSequences.inputs ?? []).length > 4 ? { inputsCut: `${hunkSequences.inputs.length - 4} more inputs not listed` } : {}) } : null;
    bound.hunkSearch = {
      hunks: hunks.length, left: left.slice(0, 8).map((id) => ({ id, lines: allHunks[id]?.lines ?? null })), ...(left.length > 8 ? { leftCut: `${left.length - 8} more hunks not listed` } : {}),
      sequences: seq, ...(seq ? {} : left.length ? { gate: hunkGate ?? 'not reached' } : {}),
      draws: drawCount,
    };
    // the seconds, off the bound (a certificate holds nothing two runs of one input differ on): the worker's crumb, then
    // runPair's timing sink (laneBHunkCost), the row's hunkSearch.cost (pr.mjs)
    crumb.hunkCost = { unitSeconds: Math.round(unitMsAll / 10) / 100, ceilingSeconds: Math.round(unitMsAll * REACH_CEILING / 10) / 100, usedSeconds: Math.round(boundNow() / 10) / 100, drawCpuSeconds: Math.round(drawCpu / 10) / 100, meanDrawSeconds: drawCount ? Math.round(drawCpu / drawCount / 10) / 100 : 0, ...(roomReads.length ? { room: { first: roomReads[0], last: roomReads[roomReads.length - 1] } } : {}) };
    tellCrumb();
  }
  if (behaviourRecords) bound.behaviour = compareRecords(behaviourRecords, { searched: !!searchSummary && searchSummary.tried > 0, unreached: searchSummary?.unreached ?? null, reach:searchSummary?.statements, exit: bound.unreached?.exit ?? null }); // (lane w9ct) the changed statements' status (agree, witnessed, unreached) and the gaps named
  if (worldSummary) bound.world = worldSummary;
  else if (!broken('reach-words')) { const why = !wPlan ? 'off: no world plan' : harnessAsk ? 'a harness stop' : sawJsx ? 'a rendered unit' : !worldStarts.length ? 'no world start' : diffs.length ? 'a witness: past it, only for hunks with no witness and the time to share' : 'not run'; bound.worldNot = why; } // (m-merge-lean, design/reach-words.md) why the world search did not run, for the reach record's words
  { const rows = repositoryRows(Object.values(mountedEnvs)); if (rows) bound.repository = rows; } // (lane w9cp) each global and mapped module the loader took from the repository, or the reason it faked one
  { const rows = environmentRows(Object.values(mountedEnvs)); if (rows) bound.environment = rows; } // (lane w9cy) the environment the sides ran under: the runner, its config, the kind, the setup files loaded, the globals and aliases taken from it
  if (diffs.length) bound.sites = extra.summary(diffs, n + k + (additive ? lateInputs.ran : 0), harnessAsk);
  // the hunks' record (design/w9cw-hunk-witnesses.md, rule 3): per hunk its lines, what lean found (`witness`: a kept
  // witness is attributed to it; `reached, no difference within the bound`: a run ran it and none differed there;
  // `unreached`), its site (the witness's lines, or the first changed statement of the hunk) and its inputs (the witnesses'
  // inputs; how many runs ran it, of how many ran). LEAN_BREAK=hunk-record: none
  if (hunks.length && !broken('hunk-record')) {
    const idsOf = (w) => [w.where?.hunk?.id, ...(w.where?.causes ?? []).map((c) => c.id)].filter((id) => id !== undefined && id !== null); // (the lead, every-cause) a difference is a witness of each hunk that causes it
    const won = new Map(); for (const w of diffs) for (const id of idsOf(w)) if (!won.has(id)) won.set(id, w);
    const firstStatement = (id) => { const t = (hunkPlan.statements ?? []).find((x) => hunkPlan.hunksOfTarget(x).includes(id)); return t ? (({ side, line }) => ({ statement: { side, line } }))(hunkPlan.statementOf(t)) : null; };
    bound.hunks = hunks.map((h) => {
      const w = won.get(h.id), ran = hunkRan.get(h.id) ?? 0, L = w?.where?.lines;
      const verdict = w ? 'witness' : ran ? 'reached, no difference within the bound' : 'unreached';
      const site = w ? { ...(L?.candidate?.start !== undefined ? { candidate: L.candidate.start } : {}), ...(L?.parent?.start !== undefined ? { parent: L.parent.start } : {}), field: w.where?.field ?? null, ...(w.source ? { source: w.source } : {}) } : ran ? firstStatement(h.id) : null;
      const inputs = { ...(w ? { witnesses: diffs.filter((x) => idsOf(x).includes(h.id)).slice(0, 3).map((x) => x.input) } : {}), ran, of: hunkRuns };
      return { lines: h.lines, ...(h.before.parent || h.before.candidate ? { before: h.before } : {}), verdict, site, inputs };
    });
  }
  { for (const e of Object.values(mountedEnvs)) for (const t of e.trace ?? []) { const k = pathKind(t.path); if (k) noteWorld(e, k.kind, k.name, e.loading ? 'load' : 'run', k.answer); } const rows = mergeWorldRows(Object.values(mountedEnvs).map((e) => worldRows(e))); if (rows) bound.provenance = rows.sort((a, b) => b.n - a.n).slice(0, 48); } // (lane w9cs) the world values the last input's sides met, by provenance kind, name and answer
  // the unreached edit (design/w9bd-early-exit.md, unreached-edit): no run, drawn or searched, ran the changed code, so no
  // verdict here speaks of the edit; the bound names the changed statement and where the draws left instead, the exit
  // most draws share first (ties by first sight), with how many of the draws left there
  if (wPlan && exits.length && !executedAny && worldStarts.every((x) => x.executed === false) && !broken('unreached-edit')) {
    const count = new Map(); for (const x of exits) { const k = JSON.stringify([x.kind, x.in ?? null, x.file, x.line, x.by ?? null]); count.set(k, [...(count.get(k) ?? []), x]); }
    const [top] = [...count.values()].sort((a, b) => b.length - a.length);
    const first = sPlan?.statements?.length ? sPlan.statementOf(sPlan.statements[0]) : (() => { const L = [...(wPlan.changedLines?.candidate ?? [])][0] ?? [...(wPlan.changedLines?.parent ?? [])][0]; return L ? { side: wPlan.changedLines.candidate?.size ? 'candidate' : 'parent', line: L } : null; })();
    bound.unreached = { statement: first, exit: { ...top[0], inputs: top.length, of: exits.length } };
  }
  if (spec.proposed?.some((p) => p.type || p.withdrawn)) bound.proposed = spec.proposed.filter((p) => p.type || p.withdrawn).map(({ uses, ...p }) => p); // (lanes w9cl, w9cl2) the types proposed for untyped JavaScript parameters, kept or withdrawn (exec/proposed.mjs): pr.mjs gives each a row record
  bound.calleeFacts = factSides; // per side, per call site (its start in the side's file): calls, checked, wrote, shared, outside, unrecorded, async (callee-trace.mjs; read by check.mjs through callee-facts.mjs confirmedFacts)
  if (diffs.unloadable && !diffs.length) bound.unloadable = { inputs: diffs.unloadable.length, first: diffs.unloadable[0] }; // no other difference: ASK below, naming the module and its failure
  if (diffs.undriven && !diffs.length) bound.undriven = { inputs: diffs.undriven.length, first: diffs.undriven[0] }; // runPair turns a PASS into ASK callback-undriven
  Object.defineProperty(bound, 'library', { enumerable: true, get: () => { const sm = summarizeRecords(records, libraryTableOf()); libraryCases(sm); if (recorderRetries) sm.retriedWithoutRecorder = recorderRetries; return sm; } }); // read when the result is written, after every rung
  if (escaped.length) bound.escaped = { inputs: escaped.length, first: escaped[0], reason: 'an error escaped lean\'s own observation of that input (not the unit\'s outcome): the input proves nothing' };
  if (escaped.length && !diffs.length && escaped.length + skipped.length >= n + k) return { verdict: 'ASK', reason: `harness: pending: ${escaped[0].phase} (input ${escaped[0].input}): ${escaped[0].error}; every other input was skipped`, unit, bound, ran: 0 };
  if (budgetSkipped.length) { const byStop = {}; for (const s of budgetStops) byStop[s] = (byStop[s] ?? 0) + 1; bound.budgetSkipped = { inputs: budgetSkipped.length, first: budgetSkipped[0], ...(broken('budget-stops') ? {} : { byStop, compared: states.length, drawn: drawCount }), reason: 'both sides stopped at a budget of lean\'s on that input: the input proves nothing' }; } // (m-hard-ask) byStop, compared and drawn: the inputs skipped by their stop, beside the inputs compared
  { const hn = takeHostNotes(); if (hn.length && !broken('host-truth')) bound.hostNotes = hn; } // (lane m-hard-survivors-host-truth, design/host-truth.md) each held value a guard found changed at its start: its state, stage, owner, count
  if (!broken('clock-cuts')) bound.clockCuts = clockCutsRecord(clockCuts, drawCount, states.length); // (design/clock-cuts.md) the inputs a clock cut, with the inputs the draws ran
  if (skipped.length) bound.skipped = { inputs: skipped.length, oneSided: oneSided.length, reason: 'a side timed out on that input (an unbounded loop), both sides exhausted the call stack, or both stopped at the environment\'s count (budgetSkipped); the input proves nothing', ...(timeoutAt ? { at: timeoutAt } : {}) };
  const where = timeoutAt ? `; first: ${timeoutAt}` : ''; // the statement it ran or awaited at and the world call before it (lane w9ab)
  if (!diffs.length && oneSided.length) return { verdict: 'ASK', reason: `one side timed out on ${oneSided.length} input(s) (first: input ${oneSided[0].input}, ${oneSided[0].side})${where}; the other inputs showed no difference`, unit, bound, ran: n - skipped.length };
  { const ask = broken('one-argument') ? null : (realmChangedNow() && !broken('one-argument-after-realm') ? null : oneArgumentAsk(sameArg, diffs.length > 0, 'argument', !broken('one-argument-guard'))); /* (design/one-argument.md) the realm detector's answer first */ if (ask) return { ...ask, unit, bound }; }
  if (skipped.length && skipped.length >= n + k + (additive ? lateInputs.ran : 0) - (harnessAsk ? 1 : 0) && !diffs.length) return { verdict: 'ASK', reason: `every input timed out (${skipped.length} of ${n + k + (additive ? lateInputs.ran : 0)})${where}`, unit, bound };
  const handlerRun = sawJsx ? { models: { parent: descriptorsOf(parent, unit, { project }), candidate: descriptorsOf(candidate, unit, { project }) }, stats: newHandlerStats() } : null; // the descriptors of the unit's handlers, read once per side, applied at every fire of the sequences and the finite lane
  if (sawJsx) bound.frontEnd = { ...FRONT_END_OBSERVATION, components: componentsText(deepMode.depth), notObserved: 'committed DOM, computed styles, layout, pixels, accessibility tree, re-renders after a state change' }; // a rendered unit: the layer this verdict holds at, and the layers it says nothing about
  if (sawJsx) bound.frontEnd.layers = layersOf(styles); // the tree layer (depth, rendered children, handles, context reads) and the styles layer, each with its assumptions
  if (handlerRun) bound.frontEnd.handlers = Object.assign(handlerRun.stats, { observed: FRONT_END_OBSERVATION.handlers }); // how a handler is observed, and the descriptor interpreter's counts: fired, readable, interpretable, agreed, and every defect
  if (programRun) {
    const member = spec.member ?? unit.split('.')[1];
    bound.programs = { programs: programRun.programs, commands: programRun.commands, methods: programRun.methods, maxLen: 5, seed, ...(programRun.skipped ? { skipped: programRun.skipped } : {}), ...(programRun.stop ? { stop: programRun.stop } : {}) };
    if (programRun.verdict === 'ASK') bound.programs.ask = programRun.reason;
    if (programRun.control) bound.programs.control = programRun.control; // (lane m-speed, design/witness-control.md) the diverging program's replay: clean, inconclusive (why) or self-differs (sides)
    if (programRun.verdict === 'WITNESS') {
      const mine = programRun.program.some((c) => c.method === member);
      bound.programs.divergence = { method: programRun.divergence.method, commands: programRun.program.length, program: programRun.program, mine };
      if (mine) return { verdict: 'WITNESS', unit, witnesses: [{ ...(programRun.control ? { control: programRun.control } : {}), ...(programRun.worldChoices ? {worldChoices:programRun.worldChoices} : {}), record: programRun.record, input: `program ${programRun.programIndex}`, program: programRun.program, ...(programRun.programData ? { programData: programRun.programData } : {}), args: programRun.program.map((c) => c.args), parent: programRun.divergence.parent, candidate: programRun.divergence.candidate, where: { ...programRun.divergence.where, command: programRun.divergence.command, method: programRun.divergence.method } }, ...diffs], bound, spec: { params: spec.params, returns: spec.returns, literals: spec.literals, strings: spec.strings } };
    }
  }
  // races (design/schedules.md): an async unit called twice, the second call arriving while the first is pending, every
  // promise the world answers held by the scheduler; the orders run are bounded by conflicts and by b preemptions
  // typePrograms (lane w9ee): the type programs the races built; their readings of a file's statements build none (common.mjs parseFile)
  const racesOf = async (load) => { step('races'); const { RACE_BOUND } = await import('./program.mjs'); const typed0 = programReadings.programs; let rr = null; try { rr = await recording(records, load); } catch (e) { if (e instanceof BudgetError || isTimeout(e)) rr = { verdict: 'ASK', reason: `races: ${e instanceof BudgetError ? 'budget: ' + e.message : 'timeout'}`, stats: null }; else rr = { verdict: 'ASK', reason: `races: ${String(e && e.message).slice(0, 160)}`, stats: null }; } if (!rr) return null; const st = rr.stats; bound.races = { liveCalls: 2, preemptions: 2, programs: st?.programs ?? 0, orders: st?.orders ?? null, drawn: st?.drawn ?? 0, dependentPairs: st?.dependentPairs ?? 0, cut: st?.cut ?? null, complete: st?.complete ?? false, events: 'the first call\'s start, the second call\'s arrival, each release of a promise the world answers', bound: RACE_BOUND, typePrograms: programReadings.programs - typed0, ...(rr.skipped ? { skipped: rr.skipped } : {}) }; if (rr.verdict === 'ASK') bound.races.ask = rr.reason; return rr; };
  const raceWitness = (rr) => ({ verdict: 'WITNESS', unit, witnesses: [{ input: `race program ${rr.witness.program}`, race: true, program: [`call(${rr.witness.program})`, `call2(${rr.witness.program})`], side: rr.witness.side, orders: rr.witness.orders, dependentPair: rr.witness.dependentPair, otherSide: rr.witness.otherSide, replayed: rr.witness.replayed, where: { field: 'race', side: rr.witness.side, moved: rr.witness.dependentPair.moved, before: rr.witness.dependentPair.before, lines: raceLines(rr.witness) } }, ...diffs], bound, spec: { params: spec.params, returns: spec.returns, literals: spec.literals, strings: spec.strings } });
  if (!diffs.length && !diffs.unloadable && !sawJsx && !harnessAsk && spec.isAsync && spec.isMethod) {
    const { runClassRaces } = await import('./programs.mjs');
    const rr = await racesOf(() => runClassRaces({ files: { parent, candidate }, roots, spec, seed, ms, project, rt: { sandbox, guardedCall, awaitUnit } }));
    if (rr?.verdict === 'WITNESS') return raceWitness(rr);
    if (rr?.undecided) return { verdict: 'ASK', reason: rr.reason, unit, bound };
  }
  // (lane m-speed, design/witness-control.md) a witness must be a difference of the change, not of the harness: before
  // the row is WITNESS, each kept witness of a drawn input is replayed twice on the same versions, each side on a fresh
  // environment as the draws mount them (aside: no fact recorded). A side whose two replays differ differs from itself on
  // that input: the difference is the harness's (state carried between loads, a value read a different number of times),
  // and the witness is dropped. A witness whose input ran no changed statement is kept only when its control is clean, and
  // says so. Up to three clean witnesses that ran a changed line are enough; the others keep their place unchecked.
  // With no witness left, the unit is ASK and names the side. nodejs#66159~h1/~h3 under the per-context guard chain.
  // LEAN_BREAK=witness-control: every difference is a witness, as before
  await holdNow('the witness control');
  if (diffs.length && !broken('witness-control')) {
    const was = harnessAsk, noLine = (d) => Array.isArray(d.reached) && d.reached.length === 0, self = [];
    let clean = 0;
    for (const d of diffs) {
      if (d.controlledFirst && d.control === 'clean') { if (!noLine(d)) clean++; continue; } // (design/held-witness-first.md) controlled at once
      if (d.controlledFirst && d.control === 'self-differs') { self.push(d); continue; }
      // (lane m-speed) a search or world witness is replayed through what it was run with: the recipe from its draw and the
      // world's answers as they were given (replayOf); without them it stays not replayable. LEAN_BREAK=witness-replay-search: none is replayed, as before
      const rp = typeof d.input === 'number' ? null : !broken('witness-replay-search') && replayOf.get(JSON.stringify(d.input));
      if (typeof d.input !== 'number' && !rp) { d.control = 'not replayable'; continue; }
      const from = rp ? rp.recipe.from : d.input;
      if (clean >= 3 && !noLine(d)) { d.control = 'unchecked'; continue; }
      const runs = [];
      // the replays run only when the unit's bound leaves two runs of this input (its draw's CPU): a control the bound would
      // cut is named, not run (n8n#42349~h2: input 5 costs 56 s of a 120 s unit). LEAN_BREAK=gate-costliest: always run
      if (!broken('gate-costliest') && unitMsAll - boundNow() < 2 * (heldTestCost() ?? drawCost.get(from) ?? drawMax)) { d.control = 'inconclusive'; d.controlWhy = `the unit's bound leaves no time for two replays of this input (${Math.round((heldTestCost() ?? drawCost.get(from) ?? drawMax) / 1000)} s of CPU each)`; continue; }
      harnessAsk = null; // a stop an earlier input left (the run's harnessAsk) is not this replay's: each replay reads its own
      for (let k = 0; k < 2; k++) { const s = await mountSides(from, rp ? rp.recipe : null, rp ? rp.world : null, undefined, true); if (harnessAsk) break; runs.push(await observeBoth(s, false)); }
      if (harnessAsk || runs.length < 2) { d.controlWhy = String(harnessAsk ?? 'fewer than two replays').slice(0, 300); harnessAsk = was; d.control = 'inconclusive'; continue; }
      const differs = ['parent', 'candidate'].filter((nm, x) => JSON.stringify(runs[0][x]) !== JSON.stringify(runs[1][x]));
      harnessAsk = was;
      if (differs.length) { d.control = 'self-differs'; d.selfDiffers = differs; self.push(d); } else { d.control = 'clean'; if (!noLine(d)) clean++; }
    }
    harnessAsk = was;
    // an inconclusive control (the replay could not run: a stop of its own) is named and the witness kept: only a replay
    // that differs drops one
    // (lane m-speed, design/witness-control.md) a witness that cannot be replayed AND whose reached record names no changed
    // line is dropped: its stability is untested (the lead, 17 Nov: platform_extends' label WITNESS born of load and kept).
    // It is kept, marked unchecked, only with LEAN_WITNESS_KEEP_UNREPLAYABLE=1, until search and world witnesses can be
    // replayed (then self-differs drops the unstable ones and the keep becomes the rule)
    const keepUnreplayable = process.env.LEAN_WITNESS_KEEP_UNREPLAYABLE === '1';
    for (const d of diffs) if (d.quiet && d.control === 'clean') d.replayed = true; // (lane m-loadfail) the control replayed it in the quiet world it was found in
    const held = keepUnreplayable ? diffs.filter((d) => d.control !== 'self-differs') : diffs.filter((d) => d.control === 'clean' || d.control === 'inconclusive' || (d.control !== 'self-differs' && !noLine(d)));
    if (keepUnreplayable) for (const d of held) if (d.control === 'not replayable' && noLine(d)) d.note = 'unchecked: a search or world input, not replayed; its reached record names no changed line';
    for (const d of held) if (d.control === 'inconclusive') d.note = `the control could not replay this input: ${d.controlWhy}`; else if (noLine(d)) d.note = 'the witnessing input ran no changed statement; replayed twice on each version, neither differed from itself';
    bound.witnessControl = { witnesses: diffs.length, held: held.length, selfDiffers: self.map((d) => ({ input: d.input, sides: d.selfDiffers })), noChangedLine: diffs.filter(noLine).length, unchecked: diffs.filter((d) => d.control === 'unchecked' || d.control === 'not replayable').length, inconclusive: diffs.filter((d) => d.control === 'inconclusive').map((d) => ({ input: d.input, why: d.controlWhy })) };
    if (!held.length) {
      const d = self[0];
      return { verdict: 'ASK', unit, reason: d ? `harness: the same version differs from itself on input ${d.input} (the ${d.selfDiffers.join(' and the ')}, replayed twice on fresh environments): not a witness` : 'harness: no witness held: every witnessing input ran no changed statement and could not be replayed', bound };
    }
    diffs.splice(0, diffs.length, ...held);
  }
  if (diffs.length && sawJsx) for (const d of diffs) Object.assign(d, witnessPatch(d.parent, d.candidate)); // a rendered unit: each witness carries the patch from the parent's tree to the candidate's
  if (diffs.length) return { verdict: 'WITNESS', unit, witnesses: diffs, ...(bound.hunks ? { hunks: bound.hunks } : {}), bound, spec: { params: spec.params, returns: spec.returns, literals: spec.literals, strings: spec.strings } }; // hunks: the record per hunk, beside the witnesses (design/w9cw-hunk-witnesses.md)
  if (loadDiffers && !harnessAsk) return { verdict: 'ASK', reason: loadDiffers, unit, bound, ran: 0 }; // (lane hs-other) the loads threw otherwise and the unit's runs showed no difference: the load failed, as before
  if (diffs.unloadable) { const u = diffs.unloadable[0]; return { verdict: 'ASK', kind: 'unloadable-module', reason: `unloadable module ${u.module}: ${u.failure}; the difference passes through it`, unit, unloadable: u, bound, spec: { params: spec.params, returns: spec.returns, literals: spec.literals, strings: spec.strings } }; } // a difference elsewhere (outcome, another request, the heap) was a WITNESS above; here every difference ran through a module lean replaced by the environment's, so lean cannot say the inlined or changed call differs
  // (lane hs-signature-pair) the programs' own mounts (program.mjs): a unit the parent's file loads calls with the
  // parent's arguments derived by name, as lane B's draws do (mountSides); each argument list the program hands it takes
  // the parent's own draws once, seeded past the draws' indices in the order the program makes them
  const sideRt = (rt) => {
    if (!plan.signature?.total) return rt;
    const parents = new WeakSet(); let made = 0;
    return { ...rt, sandbox: (env, root) => { const b = rt.sandbox(env, root), load = b.load; b.load = function (f) { if (path.resolve(f) === path.resolve(parent)) parents.add(env); return load.call(this, f); }; return b; },
      pickUnit: (x, s, env) => { const u = rt.pickUnit(x, s, env); if (u && parents.has(env)) { const extras = new WeakMap(), c0 = u.call; u.call = (args) => { if (!extras.has(args)) extras.set(args, parentDraws(plan.signature, seed, 2 * n + 1 + made++, env)); return c0(mappedArgs(plan.signature, args, extras.get(args))); }; } return u; } };
  };
  if (!plan.signature?.domain && !spec.isMethod && !sawJsx && !harnessAsk && !diffs.length) { // environment programs with retained handles (program.mjs): what the environment may do later with what the unit handed it
    const { runEnvironmentPrograms } = await import('./program.mjs'); step('environment programs');
    let r = null;
    try { r = await recording(records, () => runEnvironmentPrograms({ files: { parent, candidate }, roots, spec, seed, ms, rt: sideRt({ sandbox, pickUnit, guardedCall, awaitUnit, runTimers, driveWindow, realmGuard, realmGive, onDiffer: withdrawDraws }) })); } catch (e) { if (e instanceof BudgetError) r = { verdict: 'ASK', reason: `budget: ${e.message}` }; else throw e; }
    if (r) {
      bound.environmentPrograms = { runs: r.runs ?? 0, maxCommands: r.maxCommands ?? 6, seed: r.seed ?? seed, commands: 'call, invoke, fire, tick, settle, next, throw, return', observation: 'the outcome, the requests since the previous command, the pending count; never the graph' };
      if (r.verdict === 'ASK') bound.environmentPrograms.ask = r.reason;
      if (r.verdict === 'WITNESS') return { verdict: 'WITNESS', unit, witnesses: [{ input: 'environment program', program: r.program, step: r.step, seed: r.seed, path: r.path, replayPath: r.replayPath, replayed: r.replayed, parent: r.parent, candidate: r.candidate, where: { field: 'program', step: r.step } }], bound, spec: { params: spec.params, returns: spec.returns, literals: spec.literals, strings: spec.strings } };
      if (spec.isAsync) { const { runFreeRaces } = await import('./program.mjs'); const rr = await racesOf(() => runFreeRaces({ files: { parent, candidate }, roots, spec, seed, ms, project, rt: sideRt({ sandbox, pickUnit, guardedCall, awaitUnit, onDiffer: withdrawDraws }) })); if (rr?.verdict === 'WITNESS') return raceWitness(rr); if (rr?.undecided) return { verdict: 'ASK', reason: rr.reason, unit, bound }; }
    }
  }
  if (harnessAsk) return { verdict: 'ASK', reason: harnessAsk, unit, bound, ran: diffs.length };
  if (sawJsx) { // the one-render check found no difference: a finite component is decided over every click order (rung 2); the rest runs re-render sequences (rung 3)
    FAULT_ENDED.clear(); FAULT_RATION.active = false; // (fault-once) the decided exploration draws every fault: no withheld fault under a decided pass
    const { finiteDomain, exploreFinite } = await import('./finite.mjs'); step('finite'); const rt = { traceWithSites, sandbox, pickUnit, commitRender, commitEffects, treeHandlers, runTimers, RenderLoop, guardedCall, awaitUnit };
    let domain = null; try { domain = finiteDomain(candidate, unit, { project }); } catch (e) { domain = { why: `finiteness: ${String(e && e.message).slice(0, 120)}` }; }
    if (domain && !domain.why) {
      const r = await recording(records, () => exploreFinite({ files: { parent, candidate }, roots, spec, unit, domain, seed, ms, rt, handlers: handlerRun }));
      bound.frontEnd.finite = { slots: domain.slots.map((x) => x.values.length), props: domain.props.map((p) => `${p.name}:${p.opaque ? p.opaque : p.values.length}`), assignments: domain.assignments.length };
      if (r.verdict === 'ASK') return { verdict: 'ASK', reason: `finite exploration: ${r.reason}`, unit, bound };
      if (r.verdict === 'WITNESS') { bound.frontEnd.renders = 'every click order from every prop assignment, explored'; return { verdict: 'WITNESS', unit, witnesses: [{ input: r.witness.props, sequence: r.witness.clicks, step: r.witness.step ?? null, parent: r.witness.parent ?? null, candidate: r.witness.candidate ?? null, reason: r.witness.reason ?? null, patch: r.witness.patch, patchSummary: r.witness.patchSummary, where: { field: 'sequence', command: (r.witness.clicks ?? [])[r.witness.step ?? 0] ?? null } }], bound, spec: { params: spec.params, returns: spec.returns, literals: spec.literals, strings: spec.strings } }; }
      bound.frontEnd.renders = `every click order from every prop assignment, decided: ${r.pairs} state pairs over ${r.assignments} assignment(s); effects and armed timers inside each step; a function or element prop is one opaque input; handler descriptors agreed on ${handlerRun.stats.agreed} of ${handlerRun.stats.fired} fired`;
      bound.frontEnd.notObserved = 'committed DOM, computed styles, layout, pixels, accessibility tree; other values of opaque props';
      return { verdict: 'PASS-decided', unit, bound, spec: { params: spec.params, returns: spec.returns, literals: spec.literals, strings: spec.strings } };
    }
    bound.frontEnd.finite = { why: domain ? domain.why : 'no domain' };
  }
  if (sawJsx && sequenceDepth > 0) { // not finite: re-render sequences from a fresh mount, on the first inputs
    let paths = 0; const schedulesRun = new WeakMap(), r2Of = (r) => schedulesRun.get(r) ?? null;
    for (const i of sequenceFrom()) {
      step('sequences', i);
      const r = await recording(records, () => runSequences({ files: { parent, candidate }, roots, spec, unit, seed, inputIndex: i, ms, depth: sequenceDepth, breadth: sequenceBreadth, handlers: handlerRun }));
      walkedInto(i, r);
      if (r.ask === undefined && !r.witness) { // the schedule explorer (moonshot 9): the same machine with the clock as a command, when the mount armed at most three timers
      const r2 = await recording(records, () => runSequences({ files: { parent, candidate }, roots, spec, unit, seed, inputIndex: i, ms, schedules: true, depth: Math.max(sequenceDepth, 2), breadth: sequenceBreadth, handlers: handlerRun })); schedulesRun.set(r, r2); walkedInto(i, r2);
        if (r2.witness) return { verdict: 'WITNESS', unit, witnesses: [{ ...r2.witness, schedule: true, ...(broken('hs-witness-sides') ? {} : { where: { field: 'sequence', command: r2.witness.sequence[r2.witness.step] ?? 'unmount' } }) }], bound: { ...bound, schedules: { timers: r2.timers, paths: r2.paths, orders: 'every order Node allows of the timers due at one instant (two timeouts or intervals keep their arm order), up to three' } }, spec: { params: spec.params, returns: spec.returns, literals: spec.literals, strings: spec.strings } };
        if (r2.ask) bound.schedulesAsk = r2.ask; else bound.schedules = { timers: r2.timers ?? 0, paths: r2.paths, orders: 'every order Node allows of the timers due at one instant (two timeouts or intervals keep their arm order), up to three' };
      }
      if (r.ask) return { verdict: 'ASK', reason: `input ${i}: ${r.ask}`, unit, bound };
      if (r.witness) { bound.frontEnd.renders = `one, then command sequences of up to ${sequenceDepth} clicks`; return { verdict: 'WITNESS', unit, witnesses: [{ input: i, sequence: r.witness.sequence, step: r.witness.step, parent: r.witness.parent, candidate: r.witness.candidate, patch: r.witness.patch, patchSummary: r.witness.patchSummary, where: { field: 'sequence', command: r.witness.sequence[r.witness.step] ?? 'unmount' } }], bound, spec: { params: spec.params, returns: spec.returns, literals: spec.literals, strings: spec.strings } }; }
      paths += r.paths ?? 0;
      for (const x of [r, r2Of(r)]) if (x?.undriven && !bound.undriven) bound.undriven = { inputs: 1, first: { input: i, sequence: x.undriven.sequence, reasons: x.undriven.reasons } }; // a sequence drive that could not run: the gap is carried (runPairInFlight)
    }
    bound.frontEnd.renders = `one, then every command sequence of up to ${sequenceDepth} clicks over at most ${sequenceBreadth} handlers per step, from a fresh mount, on ${Math.min(sequenceInputs, n)} inputs (${paths} paths); effects re-run by Object.is deps with cleanup first; unmount runs every cleanup`;
    bound.frontEnd.notObserved = 'committed DOM, computed styles, layout, pixels, accessibility tree; timers never fire; sequences beyond the depth';
  }
  // no input got past a guard: the inputs drawn from the types all fell outside the domain the unit accepts (a table, a
  // check the types do not state), so the bounded run sampled the refusal only and says nothing about the body
  if (reached.body === 0 && reached.guard > 0) return { verdict: 'ASK', unreached: true, reason: `no input reached the body: every one of the ${reached.guard} inputs threw at a guard (first: ${thrownText(firstGuard)})${spec.patternsNotRead?.length ? `; not read: the guard's pattern ${spec.patternsNotRead.map((p) => `${p.pattern} (imported as ${p.name})`).join(', ')} holds a construct the pattern sampler does not read (design/import-binding.md)` : ''}`, unit, bound, spec: { params: spec.params, returns: spec.returns, literals: spec.literals, strings: spec.strings } };
  { const ib = iteratorBounds(); if (ib.length) bound.iterators = { notDone: ib.length, steps: Math.min(...ib.map((x) => x.steps)), where: [...new Set(ib.map((x) => x.where))].sort(), read: 'every step read was equal on both sides; what an iterator yields past its steps is not read, so no same is claimed' }; } // (lane m-hard-ask-driven-iterator) the row keeps the bound
  { const un = broken('render-total') ? [] : unreadableKinds(); if (un.length) return { verdict: 'ASK', unit, reason: `what lane B compares holds ${un.join(', ')}, which lean cannot read without changing it: no same is claimed${bound.iterators ? `; every step read was equal (the first ${bound.iterators.steps} steps of ${bound.iterators.notDone} iterator run(s) not done, ${bound.iterators.where.join(', ')})` : ''}`, unreadable: un, bound, spec: { params: spec.params, returns: spec.returns, literals: spec.literals, strings: spec.strings } }; } // (lane m-merge-lean-render-total) no PASS-bounded while the render met a kind it cannot show
  const agreement = agreementReason(bound.behaviour); // (lane w9ct) the records agree on the inputs that complete the changed statements, or no input completes one and why
  const sameWords = broken('one-argument') ? null : oneArgumentWords(sameArg); // (design/one-argument.md) the words say the number compared
  // (m-hard-ask, design/budget-input.md) a same-verdict with inputs skipped at a budget says on how many it compared
  const skippedWords = bound.budgetSkipped?.compared !== undefined ? `compared on ${bound.budgetSkipped.compared} of ${bound.budgetSkipped.drawn} inputs (${bound.budgetSkipped.inputs} skipped: both sides stopped at lean's budget: ${Object.keys(bound.budgetSkipped.byStop).join(', ')})` : null;
  // (m-hard-ask, design/budget-input.md, the lead's word of 22 Nov) the inputs compared after the budget skips must reach the
  // floor of the inputs drawn (COMPARED_FLOOR, read by comparedFloorOf: the one floor of "inputs really compared"); under it
  // the unit asks, naming K. LEAN_BREAK=budget-skips-floor: PASS-bounded at any count, as before
  if (skippedWords && !broken('budget-skips-floor') && bound.budgetSkipped.compared < comparedFloorOf(bound.budgetSkipped.drawn)) {
    const s = bound.budgetSkipped;
    return { verdict: 'ASK', unit, reason: `compared on ${s.compared} of ${s.drawn} inputs, under the floor of ${comparedFloorOf(s.drawn)}: ${s.inputs} skipped: both sides stopped at lean's budget: ${Object.keys(s.byStop).join(', ')}`, bound };
  }
  const handedWords = broken('handed-out-drive') ? null : [handedDriven.drives ? `lean drove ${handedDriven.fns.size} function(s) the unit handed out and the run never called, ${handedDriven.drives} drive(s) on the two sides` : null, handedDriven.notMade ? `${handedDriven.notMade} handed-out function(s) not driven: their own declaration is not read in that run` : null, handedDriven.ranByProgram ? `${handedDriven.ranByProgram} handed-out function(s) run by the program, not driven` : null, handedDriven.noRecord ? `${handedDriven.noRecord} handed-out function(s) with no statement record, not driven` : null, handedDriven.apart ? `${handedDriven.apart} drive(s) of a handed-out function that writes or calls outside itself: what it ran is not counted as run (its record holds only what it returned)` : null].filter(Boolean).join('; ') || null; // (m-hard-ask, design/handed-out.md)
  const passReason = [agreement, sameWords, skippedWords, handedWords].filter(Boolean).join('; ') || null; // (m-hard-ask) the floor's words and the handed-out drives' words
  return { verdict: 'PASS-bounded', unit, ...(passReason ? { reason: passReason } : {}), bound, spec: { params: spec.params, returns: spec.returns, literals: spec.literals, strings: spec.strings } };
}
// the sides differ only in requests to a same-package module whose load failed (sandbox: the alias fallback): with those
// requests removed from both traces everything else is equal (outcome, heap, receiver, pending, the other requests);
// the module is named with its load failure. A request is a record whose path is the module's fake or a member or a result of it
export function unloadableOnly(oP, oC, sides) {
  const mods = new Map();
  for (const side of [sides.parent, sides.candidate]) for (const [spec, why] of side.env.unloadable ?? []) if (!mods.has(spec)) mods.set(spec, why);
  if (!mods.size) return null;
  const hit = new Set();
  const through = (r) => { for (const spec of mods.keys()) { const base = `module:${spec}`; if (typeof r.path === 'string' && r.path.startsWith(base) && (r.path.length === base.length || '.(#['.includes(r.path[base.length]))) { hit.add(spec); return true; } } return false; };
  const strip = (o) => ({ ...o, trace: (o.trace ?? []).filter((r) => !through(r)) });
  // a call into the module may fault on a seeded draw that depends on the called member's path (fake.mjs faultDraw), so
  // inlining a helper moves the draw: a side that threw such a fault stopped inside the module and shows nothing past it
  const faulted = (o) => { const m = o.outcome?.threw?.message; return typeof m === 'string' && m.startsWith('fault: ') && through({ path: m.slice(7) }); };
  const stopped = faulted(oP) || faulted(oC);
  const same = JSON.stringify(strip(oP)) === JSON.stringify(strip(oC)); // strips first: it fills `hit`
  if (!hit.size || (!stopped && !same)) return null;
  const specs = [...hit], first = mods.get(specs[0]);
  return { module: specs.length === 1 ? first.file : specs.map((x) => mods.get(x).file).join(', '), failure: first.failure, ...(specs.length > 1 ? { failures: specs.map((x) => mods.get(x).failure) } : {}), imports: specs };
}
// an input stopped at a guard: the call threw at a guard's throw (guardThrow) having done nothing the observation sees, no
// request of the environment, no pending work, no field of the receiver touched, its arguments as drawn; a throw after any
// of these, an unconditional throw and a fault of the language (a read of undefined) reached the body
function atGuard(o, side) {
  if (!o.outcome || !Object.hasOwn(o.outcome, 'threw') || o.outcome.promise) return false;
  if (o.trace.length || o.pending.length || Object.keys(o.receiver ?? {}).length) return false;
  if (!guardThrow(o.site)) return false;
  return JSON.stringify(renderDrawn(side.inputs)) === JSON.stringify(side.drawn);
}
// a guard's throw: the throw statement the run completed at sits in a branch of its own function (an if, a case of a
// switch, a catch), so the function has a way past it; the site is the statement marker's (patch.mjs), the file read once
const guardFiles = new Map();
function guardThrow(site) {
  if (!site || !site.file || typeof site.text !== 'string' || !/^throw\b/.test(site.text)) return false;
  let sf = guardFiles.get(site.file);
  if (sf === undefined) { try { sf = ts.createSourceFile(site.file, fs.readFileSync(site.file, 'utf8'), ts.ScriptTarget.Latest, true); } catch { sf = null; } guardFiles.set(site.file, sf); }
  if (!sf) return false;
  const line = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
  let hit = null;
  const walk = (n) => { if (hit) return; if (ts.isThrowStatement(n) && line(n.getStart(sf)) === site.start && line(n.end - 1) === site.end) { hit = n; return; } ts.forEachChild(n, walk); };
  walk(sf);
  for (let c = hit, p = hit?.parent; p && !ts.isFunctionLike(p) && !ts.isSourceFile(p); c = p, p = p.parent) {
    if (ts.isIfStatement(p) && c !== p.expression) return true;
    if (ts.isCaseClause(p) || ts.isDefaultClause(p) || ts.isCatchClause(p)) return true;
  }
  return false;
}
const thrownText = (t) => (t && typeof t === 'object' && typeof t.$error === 'string' ? `${t.$error}: ${t.message}` : JSON.stringify(t)).slice(0, 200);

// a race witness names the statement of the first request that differs between the two sides under the distinguishing
// order (the other side's arm order when it cannot run that order); with equal requests, the last request each side made
function raceLines(w) {
  const mine = w.orders.distinguishing.observation?.trace ?? [], theirs = w.rival?.obs?.trace ?? [];
  const same = (x, y) => JSON.stringify(render(x)) === JSON.stringify(render(y));
  let i = 0; while (i < Math.max(mine.length, theirs.length) && mine[i] && theirs[i] && same(mine[i], theirs[i])) i++;
  let kind = 'race effect';
  if (i >= mine.length && i >= theirs.length) { // the requests agree: the first call whose outcome differs, at the statement it completed
    const c = [0, 1].find((k) => JSON.stringify(w.orders.distinguishing.observation?.calls?.[k]) !== JSON.stringify(w.rival?.obs?.calls?.[k]));
    const a = w.orders.distinguishing.observation?.calls?.[c]?.site, b = w.rival?.obs?.calls?.[c]?.site;
    if (a && b) return { kind: 'race completion', parent: siteLines(w.side === 'parent' ? a : b), candidate: siteLines(w.side === 'parent' ? b : a) };
    i = Math.max(mine.length, theirs.length) - 1; kind = 'race completion fallback';
  }
  else if (!mine[i] || !theirs[i]) kind = `race effect; ${w.side === 'parent' ? 'candidate' : 'parent'} record absent`;
  const own = siteLines(mine[i]?.site ?? mine.at(-1)?.site), rival = siteLines(theirs[i]?.site ?? theirs.at(-1)?.site);
  return { kind, parent: w.side === 'parent' ? own : rival, candidate: w.side === 'parent' ? rival : own };
}
function siteLines(site) {
  if (!site) return null;
  return { file: site.file, start: site.start, end: site.end, text: site.text ?? '' };
}
// (lane w9ez) the place of a difference whose candidate record is absent (a call the candidate drops): the parent's
// statement, named as such so no candidate line is taken for it; null under the break, as before
export const parentLineOf = (where) => { const p = where?.lines?.parent; const l = p?.start ?? p?.line ?? null; return l === null || broken('w9ez-aligned-trace') ? null : `parent ${l}`; };
export function firstDifference(a, b, only = null, at = null) {
  const where = differenceField(a, b, only, at);
  if (!where) return null;
  const trace = where.field === 'trace';
  const pi = trace ? (where.pi !== undefined ? where.pi : where.index) : null, ci = trace ? (where.ci !== undefined ? where.ci : where.index) : null; // (lane w9ez) each side's own event, or none
  let parentSite = trace ? (pi === null ? null : a.trace[pi]?.site) : a.site;
  let candidateSite = trace ? (ci === null ? null : b.trace[ci]?.site) : b.site;
  let kind = trace ? (pi === null || !a.trace[pi] ? 'effect; parent record absent' : ci === null || !b.trace[ci] ? 'effect; candidate record absent' : 'effect') : where.field === 'outcome' ? 'completion' : 'completion fallback';
  if (where.field === 'pending') {
    let i = 0; while (i < Math.max(a.pending.length, b.pending.length) && JSON.stringify(a.pending[i]) === JSON.stringify(b.pending[i])) i++;
    if (a.pending[i]?.site && b.pending[i]?.site) { parentSite = a.pending[i].site; candidateSite = b.pending[i].site; kind = 'pending arm'; }
  }
  const omitted = where.field === 'drives' ? omittedDifference(where.parent, where.candidate) : null;
  if (omitted) { // the drawn calls agree and a call with a trailing argument left out does not: the statement that reads the parameter left out (driveOne omittedForms); else that call's first differing request, else its completion
    const [ex, ey] = omitted.entries; const x = ex?.trace ?? [], y = ey?.trace ?? [];
    let i = 0; while (i < Math.max(x.length, y.length) && JSON.stringify(x[i]) === JSON.stringify(y[i])) i++;
    if (ex?.read || ey?.read) { parentSite = ex?.read ?? null; candidateSite = ey?.read ?? null; kind = 'drive omitted argument'; }
    else if (x[i]?.site || y[i]?.site) { parentSite = x[i]?.site ?? null; candidateSite = y[i]?.site ?? null; kind = 'drive effect'; }
    else { parentSite = ex?.site ?? null; candidateSite = ey?.site ?? null; kind = 'drive completion'; }
    where.omitted = { index: omitted.index, args: (ex ?? ey).args, ...((ex ?? ey).undefinedAt !== undefined ? { undefinedAt: (ex ?? ey).undefinedAt } : {}) };
  } else if (where.field === 'drives') { // the first request the two drives differ on, at the statement that made it; else the drive itself
    const x = where.parent?.trace ?? [], y = where.candidate?.trace ?? [];
    let i = 0; while (i < Math.max(x.length, y.length) && JSON.stringify(x[i]) === JSON.stringify(y[i])) i++;
    if (x[i]?.site || y[i]?.site) { parentSite = x[i]?.site ?? null; candidateSite = y[i]?.site ?? null; kind = 'drive effect'; } else { parentSite = where.parent?.site ?? null; candidateSite = where.candidate?.site ?? null; kind = 'drive completion'; }
  }
  where.lines = { kind, parent: siteLines(parentSite), candidate: siteLines(candidateSite) };
  return where;
}
// two drive records that agree but for their omitted forms (driveOne omittedForms): the first form they differ on
function omittedDifference(x, y) {
  if (!x || !y || (!x.omitted && !y.omitted)) return null;
  const { omitted: a = [], ...xr } = x, { omitted: b = [], ...yr } = y;
  if (JSON.stringify(xr) !== JSON.stringify(yr)) return null;
  let j = 0; while (j < Math.max(a.length, b.length) && JSON.stringify(a[j]) === JSON.stringify(b[j])) j++;
  return j < Math.max(a.length, b.length) ? { index: j, entries: [a[j] ?? null, b[j] ?? null] } : null;
}
const DIFFERENCE_FIELDS = ['outcome', 'heap', 'receiver', 'trace', 'pending', 'drives', 'module'];
// every field two observations differ on, each located as firstDifference locates the first (design/w8n-all-sites.md):
// the first is firstDifference's; a later field counts when it names another candidate statement than every field
// before it (a heap or receiver difference at the statement the outcome came from adds no place to look)
// A later drive record that differs is located too (each drive is the call of another function the unit handed out):
// a difference at the first drive (the PR's own change in one handed-out function) would otherwise hide every later
// drive's (a changed default of another) on the same input; each counts when it names a new statement, as a field does.
// Only while the two lists line up, record by record (the same handle on the same drawn arguments): after a drive that
// handed out more or other functions on one side, the records at one index are no longer one function's two calls.
// LEAN_BREAK=w9af-drive-sites: the first differing drive alone
function laterDrives(a, b) {
  if (broken('w9af-drive-sites')) return [];
  const x = a.drives ?? [], y = b.drives ?? [], out = []; let first = true;
  for (let i = 0; i < Math.max(x.length, y.length) && out.length < WITNESS_SITES; i++) {
    if (!x[i] || !y[i] || x[i].$fn !== y[i].$fn || JSON.stringify(x[i].args) !== JSON.stringify(y[i].args)) break; // the two lists no longer line up (one side handed out another function): a later pair is not one function's two calls
    if (JSON.stringify(x[i]) === JSON.stringify(y[i])) continue;
    if (first) { first = false; continue; } // firstDifference's own
    const w = firstDifference({ drives: x[i] ? [x[i]] : [] }, { drives: y[i] ? [y[i]] : [] }, 'drives');
    if (w) out.push({ ...w, index: i });
  }
  return out;
}
// the later regions two traces differ in (design/w9cw-hunk-witnesses.md): the first differing event is firstDifference's;
// after it the traces may agree again and differ once more at another statement (a changed call early in the unit,
// then a changed write in a callee). A line diff of the two traces as event texts (search.mjs changedLines) gives every
// differing region; each after the first is located at its first event's statement, as the first is, and counts when it
// names a candidate statement no field before it named (fieldDifferences). Traces past TRACE_REGION_EVENTS events keep
// the first difference alone. LEAN_BREAK=hunk-trace-regions: the first alone
const TRACE_REGION_EVENTS = 2000;
const traceText = (t) => t.map((e) => JSON.stringify(e).replace(/\n/g, ' ')).join('\n');
// (lane w9ez, design/w9ez-aligned-trace.md) the first difference of two traces, aligned as the later regions are (the
// line diff of the events as texts, traceRegions): the first hunk's first event on each side, or none on the side whose
// record is absent (a call one side makes and the other does not). Read index by index, a call the candidate drops was
// held against the candidate's next call and sited at that call's statement: another hunk's line, or lines away from
// the change; now it is sited at its own statement on the side that holds it. Traces past TRACE_REGION_EVENTS keep the
// index-wise first difference. LEAN_BREAK=w9ez-aligned-trace: index by index, as before
function alignedFirst(x, y) {
  if (broken('w9ez-aligned-trace') || x.length > TRACE_REGION_EVENTS || y.length > TRACE_REGION_EVENTS) return null;
  const h = changedLines(traceText(x), traceText(y), 400).hunks?.[0];
  return h ? { pi: h.parent ? h.parent[0] - 1 : null, ci: h.candidate ? h.candidate[0] - 1 : null } : null;
}
function traceRegions(a, b) {
  if (broken('hunk-trace-regions')) return [];
  const x = a.trace ?? [], y = b.trace ?? [];
  if (x.length > TRACE_REGION_EVENTS || y.length > TRACE_REGION_EVENTS) return [];
  const text = traceText;
  const ch = changedLines(text(x), text(y), 400);
  return (ch.hunks ?? []).slice(1).map((h) => {
    const i = h.parent ? h.parent[0] - 1 : null, j = h.candidate ? h.candidate[0] - 1 : null, p = i !== null ? x[i] : null, c = j !== null ? y[j] : null;
    return { field: 'trace', index: j ?? i, region: true, parent: p ?? null, candidate: c ?? null, lines: { kind: !p ? 'effect; parent record absent' : !c ? 'effect; candidate record absent' : 'effect', parent: siteLines(p?.site ?? null), candidate: siteLines(c?.site ?? null) } };
  });
}
export function fieldDifferences(a, b) {
  const all = DIFFERENCE_FIELDS.flatMap((k) => { const w = firstDifference(a, b, k); return !w ? [] : k === 'drives' ? [w, ...laterDrives(a, b)] : k === 'trace' ? [w, ...traceRegions(a, b)] : [w]; });
  if (['w8n-fields', 'w8n-all-sites'].includes(process.env.LEAN_BREAK)) return all.slice(0, 1); // the second restores the earlier rule whole
  const lineOf = (w) => w.lines?.candidate?.start ?? w.lines?.candidate?.line ?? parentLineOf(w), seen = new Set(); // (lane w9ez) a call the candidate drops: its parent statement names the place
  return all.filter((w, j) => { const l = lineOf(w); if (j === 0) { seen.add(l); return true; } if (l === null || seen.has(l)) return false; seen.add(l); return true; });
}
// Heap edges preserve property insertion order. A pair differing only in order
// has a witness that can survive the record writer sorting object members.
function orderDifference(left,right,at) {
  const todo=[[left,right,at]];
  let first;
  while (todo.length) {
    const [p,c,path]=todo.pop();
    if (Object.is(p,c)) continue;
    if (!p || !c || typeof p!=='object' || typeof c!=='object' || Array.isArray(p)!==Array.isArray(c)) return null;
    const a=Object.keys(p), b=Object.keys(c);
    if (a.length!==b.length || a.some(k=>!Object.hasOwn(c,k))) return null;
    if (!first && !Array.isArray(p) && a.some((k,i)=>k!==b[i])) {
      const view=keys=>JSON.stringify(keys).length<=SIDE_LIMIT ? keys :
        {keys:keys.length,sha256:crypto.createHash('sha256').update(JSON.stringify(keys)).digest('hex')};
      first={field:'key order',at:path,parent:view(a),candidate:view(b)};
    }
    for (let i=a.length-1;i>=0;i--) {
      const k=a[i]; todo.push([p[k],c[k],path+'/'+k.replaceAll('~','~0').replaceAll('/','~1')]);
    }
  }
  return first ?? null;
}
function differenceField(a, b, only = null, at = null) {
  if (only==='key order' && at) {
    if (broken('witness-key-order') || !at.startsWith('/heap/')) return null;
    let p=a,c=b;
    for (const token of at.slice(1).split('/')) {
      const k=token.replaceAll('~1','/').replaceAll('~0','~');
      if (!p || !c || !Object.hasOwn(p,k) || !Object.hasOwn(c,k)) return null;
      p=p[k]; c=c[k];
    }
    const order=orderDifference(p,c,at);
    return order?.at===at ? order : null;
  }
  for (const k of DIFFERENCE_FIELDS) {
    if (only && k !== only) continue;
    const x = JSON.stringify(a[k]), y = JSON.stringify(b[k]);
    if (x !== y) {
      if (k === 'trace') {
        const f = alignedFirst(a.trace ?? [], b.trace ?? []); // (lane w9ez) the aligned first difference; pi, ci: the event index on each side, null for an absent record (kept on the record only when they part)
        if (f) return { field: k, index: f.ci ?? f.pi, ...(f.pi === f.ci ? {} : { pi: f.pi, ci: f.ci }), parent: f.pi === null ? null : a.trace[f.pi] ?? null, candidate: f.ci === null ? null : b.trace[f.ci] ?? null };
        let i = 0; while (i < Math.max(a.trace.length, b.trace.length) && JSON.stringify(a.trace[i]) === JSON.stringify(b.trace[i])) i++; return { field: k, index: i, parent: a.trace[i] ?? null, candidate: b.trace[i] ?? null };
      }
      if (k === 'drives') { const x = a.drives ?? [], y = b.drives ?? []; let i = 0; while (i < Math.max(x.length, y.length) && JSON.stringify(x[i]) === JSON.stringify(y[i])) i++; const h = (x[i] ?? y[i])?.$fn ?? null; return { field: k, index: i, handle: h, drive: h ? { called: `${h} on the drawn ${Array.from({ length: DRIVE_ARGS }, (_, j) => `drive${h}.arg${j}`).join(', ')}, this drive${h}.this`, args: (x[i] ?? y[i])?.args ?? null } : null, parent: x[i] ?? null, candidate: y[i] ?? null }; } // a function both sides handed out at one position does something else when called: the drive is the input
      if (k === 'heap') {
        const order=!broken('witness-key-order');
        const h = a.heap ?? {}, g = b.heap ?? {}; for (const part of ['roots', 'outcome', 'own']) if (JSON.stringify(h[part]) !== JSON.stringify(g[part])) {
          const w=order && orderDifference(h[part],g[part],'/heap/'+part);
          return w || {field:'heap',part};
        } const n = Math.max((h.heap ?? []).length, (g.heap ?? []).length); for (let j = 0; j < n; j++) if (JSON.stringify((h.heap ?? [])[j]) !== JSON.stringify((g.heap ?? [])[j])) {
          const w=order && orderDifference(h.heap?.[j],g.heap?.[j],'/heap/heap/'+j);
          return w || {field:'heap',object:j,anchor:j<(h.anchors ?? 0),parent:h.heap?.[j] ?? null,candidate:g.heap?.[j] ?? null};
        } return { field: 'heap' }; }
      return { field: k };
    }
  }
  return null;
}

// the directories each side was loaded from: its package root, and the prefix of its unit file that the other side's path
// does not share (the temporary folder a copy sits in; found as the segments left when the common tail of the two unit
// file paths is cut, when both files bear one name); each in its real-path spelling too. When the two files bear different
// names the files themselves are listed, so a unit that reads its own file name sees one name.
export function sideLocations(parent, candidate, roots) {
  const real = (x) => { try { return fs.realpathSync(x); } catch { return x; } };
  const abs = { parent: path.resolve(parent), candidate: path.resolve(candidate) };
  const seg = { parent: abs.parent.split(path.sep), candidate: abs.candidate.split(path.sep) };
  const dirs = [roots.parent, roots.candidate], files = [];
  if (seg.parent.at(-1) === seg.candidate.at(-1)) {
    let k = 0; while (k < seg.parent.length - 1 && k < seg.candidate.length - 1 && seg.parent.at(-1 - k) === seg.candidate.at(-1 - k)) k++;
    for (const side of ['parent', 'candidate']) dirs.push(seg[side].slice(0, seg[side].length - k).join(path.sep));
  } else files.push(abs.parent, abs.candidate);
  const withReal = (list) => [...list, ...list.map(real)];
  return { dirs: withReal(dirs.map((d) => path.resolve(d))), files: withReal(files) };
}

// the package root: the nearest package.json above the file (relative imports inside it are compiled, others faked)
export function findRoot(file) {
  let d = path.dirname(path.resolve(file));
  for (let i = 0; i < 10; i++) { if (fs.existsSync(path.join(d, 'package.json'))) return d; const up = path.dirname(d); if (up === d) break; d = up; }
  return path.dirname(path.resolve(file));
}

if (isEntry(import.meta.url) && await startClosed()) { // (m-hard-ask, design/host-closed.md) started closed, or started again closed
  const a = process.argv.slice(2);
  const opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
  const guard = verdictGuard(opt('--out', null));
  const res = await runPair({ parent: opt('--parent'), candidate: opt('--candidate'), parentAs: opt('--parent-as', null), candidateAs: opt('--candidate-as', null), unit: opt('--unit'), n: Number(opt('--n', 200)), seed: Number(opt('--seed', 1)), ms: Number(opt('--ms', 2000)), deep: deepDepth((a.find((x) => x === '--deep' || x.startsWith('--deep=')) ?? '--deep=0') === '--deep' ? 1 : (a.find((x) => x.startsWith('--deep=')) ?? '--deep=0').slice(7)), project: a.includes('--no-project') ? false : opt('--project', true), sequenceDepth: Number(opt('--sequence-depth', 2)), sequenceBreadth: Number(opt('--sequence-breadth', 4)), sequenceInputs: Number(opt('--sequence-inputs', 2)), values: valuesOpt(opt('--values', undefined)), unitSeconds: opt('--unit-seconds', undefined), ...(a.includes('--search') ? { search: true } : a.includes('--no-search') ? { search: false } : {}) }).catch((e) => ({ verdict: 'ASK', reason: `harness: ${crumbText()}: ${String(e && e.message || e).slice(0, 300)}` })); // an error that escapes the harness is ASK, never a crash and never a silent exit
  const out = opt('--out', null);
  guard.settle();
  const text = JSON.stringify(res, null, 1);
  if (out) fs.writeFileSync(out, text);
  // exit once stdout has taken the whole line: on macOS a pipe write is asynchronous, and process.exit right after
  // console.log dropped a result larger than the pipe buffer (64 KB) when the reader was slow (the same bytes as before)
  process.stdout.write((out ? `${res.verdict}${res.reason ? ': ' + res.reason : ''} -> ${out}` : text) + '\n', () => process.exit(res.verdict === 'ASK' ? 2 : 0));
}
