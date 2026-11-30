// a unit without a parent is loaded and observed, never compared for equality
import { closedFlags } from './closed-host.mjs'; // (m-hard-ask, design/host-closed.md)
import { realmDirty } from './realm-guard.mjs';
import { realmResult, realmRefused } from './run.mjs'; // (m-hard-ask, design/realm-guard.md)
import { isEntry } from './file-url.mjs'; // (lane m-world-restate, design/file-url.md)
import fs from 'node:fs';
import os from 'node:os';
import { createHash } from 'node:crypto';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire, createRequire as createRequire_, isBuiltin } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { AsyncLocalStorage } from 'node:async_hooks';
import { ts, loadProgram, loadProgramOptions, parseProjectConfig, topLevelFunctions, resolveFrom, fileClassFieldsDefine, workspacePaths, manifestSources } from '../common.mjs';
import { realOfSide, sandbox, pickUnit, unitFunctionOf, observe as observeRun, injectedCut, clockCutsRecord, guardedCall, workerSandbox, workerFlagsFrom, workerEnv, absentOutsideReads, scrubEnv, boundedChild, stderrCause, inUnitRun, worldLeavesOf, holdsChanges, worldEditsOf, askedAtLoad, runnerProfile } from './run.mjs';
import { guardSpawn, spawnRefusals } from './sandbox-list.mjs';
import { loadSites, readLoadWorld, requestedBindings } from './load-time-world.mjs';
import { publicCall, observedCall } from './public-call.mjs';
import { Environment, BudgetError, render, ownLook, programBuilt, escapeEntry, BEHAVIOURAL, enterWorld, worldDeadline, quietCoreReads, quietCoreKinds, resetQuietCoreReads, quietCoreUsed, provisionalReads } from './fake.mjs';
import { platformAnswered, platformMember } from './fakes/web/platform.mjs';
import { memberStub, isWorldGlobal, trapAnswered, freeNameAnswered, globalKind, lackingKind, lackingAnswered, installedAt, moduleKind, quietModule, LOADER_NAMES, BUILTIN_MODELLED, wrapperPrelude, noteWorld, worldRows, mergeWorldRows, registerSandbox, pathKind, assetModule, ignoredOutput, generatedOutput, installedPath, realmMember } from './world.mjs'; // (lane w9cs) one model of a value from the outside world (design/w9cs-world-model.md)
import { linkPure, linkedItself, pureMember, ownNames } from './fakes/pure.mjs'; // (lane hs-builtin-class) the builtins of Node that touch no world, member by member
import { realCodeOf } from './real-code.mjs'; // (lane m-hard-ask, design/real-or-fake.md) the real code of an edge, in a second attempt
import { identityReads, resetIdentityReads } from './fakes/process.mjs';
import { COMPONENT_IMPORTS, componentImportsOf, RENDER_MODULES } from '../components.mjs'; // (m-hard-ask, design/component-source.md)
import { installedModule, realGraph } from './fakes/lib/installed.mjs'; // (lane m-hard-ask, design/new-unit-installed.md) the install's own reading of a package
import { projectRootOf } from './fakes/fs.mjs'; // (lane hs-load-files) the repository a load reads its own files from
import { bootstrapGlobal, definingFile } from './repo-map.mjs'; // (lane w9cp) a global the repository declares and one pure file of it defines
import { admitted, member, mismatch, declaration, declaredThrow, edgePlan, edgeInput, refusalAt, freshInput, standInShape } from './declared.mjs';
export { freshInput };
import { runTests, TEST_MODULES, ofRunner, runnerBlock, collectedBy, runnerGlobalsFor, collectedByEntry } from './new-tests.mjs'; // (lane w9dj) ofRunner: the runner's own surface, shared with the writer
import { specOf, argsFor, HANDED_CALL, lastSiteNotes } from './spec.mjs';
import { inputsFor, changedTurn } from './gen.mjs';
import { classOperands, giveInstances, instanceTestsOf, instanceInput, standIns } from './instances.mjs'; // (design/guard-targets.md) the pair path's instance draws, on the new path too
import { MEASURE_SEARCH, branchTable, reachTable, probeKeys, branchMarks, unitBranches, changesOf, unblockChanges, applyRecipe, SEARCH_SHARE, meetTable, meetMarks, worldMeetChanges, recipeText, MEET_TIER } from './search.mjs';
import { truthReceiverChanges } from './run.mjs'; // (design/truth-receivers.md "The writer uses the truth changes")
import { takeAfterRunErrors, setProbes, unitSecondsValue, HOLDS_MARK, literalMethodsAt, literalMethodCapture } from './run.mjs'; // (lane r3-outside) literal methods captured as run.mjs captures them
import { CLOCK_EPOCH } from './record.mjs'; // (lane p-load-world) the epoch lean's clock readings start from (load-clock)
import { writeNewTest, pageWriteReference, stubbedByName, stageClock, setUnitShare, OBSERVED_INPUTS, failurePlace } from './new-test.mjs'; // (lane hs-newcode-load) stubbedByName: the writer's table of globals a test stubs by name, read by the reach walk (STUB_NAMES)
import { netMode, denyNetwork, networkDenied, sandboxEntry } from './net-deny.mjs';
import { artifactClass } from '../ci/ledger.mjs'; // (lane p-reach-load) a file is a test only when its module scope registers cases
import { callbackResultsOn } from './callback-result.mjs';
import { broken, breakList } from '../break.mjs'; import { loadBuiltinOf, HOST_GLOBAL_SPECS } from './load-builtins.mjs'; import { holdHostState, restoreHostState, ownValue } from './host-state.mjs'; ownValue('process.env.LEAN_INSTALLED_PACKAGES', '1', 'exec/new-unit.mjs installedReal'); import { RUNTIME_MESSAGES } from './runtime-messages.mjs'; import { runnerRow, linksByProperty, ASSERT_API } from './runner-table.mjs'; import { TEST_FILE_NAMES, EMIT_HELPERS } from './conventions.mjs'; // the one --break convention (A6; names in tests/break.mjs); (lane m-reach) the runtime-message table
import { makeReach } from '../reach.mjs'; // the code a unit's run executes (unitWorld)
import { beginRecord, addInput, inputEntry, addStop } from './behaviour.mjs'; // (lane w9ct) the behaviour record both paths write (design/w9ct-behaviour-records.md)
import { projectConfigOf } from '../project-config.mjs'; // the tsconfig that covers a file (lane w9cr)
import { boundNow, cpuMs } from './cpu-clock.mjs'; // (lane w9cx) the receiver draws' bound is CPU time of the thread
import { FAR_GUARD } from './cpu-bounds.mjs';
import { recordedOf, recordedSource, RECORDED_INDEX } from './recorded.mjs'; // (lane r3-replay, design/recorded-replay.md) the recorded calls of a unit, its receiver's earlier calls with each
import { revive, reviveCall, fillReceiver, observeCalls } from './observed.mjs';
// (lane m-speed, design/load-cpu-bound.md) a module's load is bounded by its own CPU time, as a call is (run.mjs
// guardedCall): vm's `timeout` counts the wall, so on a loaded machine a load that needs 0.3 s of CPU and waits 2 s for a
// core was stopped and its unit turned ASK (three.js#34402: 3 units in 3 runs at 3780). The evaluation runs on this
// thread: its CPU is read around it. Over `ms` of its own CPU: the load budget, as before, the text naming the CPU.
// vm's wall timeout stays only as a guard against a hang, at FAR_GUARD times `ms`: when it fires with the CPU under the
// bound, the stop is the harness's ("harness: wall guard"), never a verdict on the code.
// LEAN_BREAK=load-cpu-bound: vm's `timeout` of `ms` on the wall, as before
export class HarnessWallGuard extends Error { constructor(msg) { super(msg); this.code = 'LEAN_HARNESS_WALL_GUARD'; } }
// (lane m-hard-survivors-guard-restore, design/guard-host-state.md) the evaluation's stop by the timeout runs no `finally`
// inside the module's code: the host state lean's windows set is put back after it
function evaluateBounded(mod, ms) {
  const held = holdHostState('module evaluation');
  try { return evaluateBoundedOnce(mod, ms); } finally { restoreHostState(held); }
}
function evaluateBoundedOnce(mod, ms) {
  if (broken('load-cpu-bound')) return mod.evaluate({ timeout: ms });
  const u0 = cpuMs(); let p;
  try { p = mod.evaluate({ timeout: ms * FAR_GUARD }); }
  catch (e) {
    if (e?.code !== 'ERR_SCRIPT_EXECUTION_TIMEOUT') throw e;
    const spent = cpuMs() - u0;
    if (spent > ms) throw new BudgetError(`the load passed its CPU bound of ${ms} ms (${Math.round(spent)} ms of CPU when the wall guard of ${ms * FAR_GUARD} ms stopped it)`);
    throw new HarnessWallGuard(`harness: wall guard (${ms * FAR_GUARD} ms of wall, ${Math.round(spent)} ms of CPU, under the load's CPU bound of ${ms} ms)`);
  }
  const spent = cpuMs() - u0;
  if (spent > ms) throw new BudgetError(`the load passed its CPU bound of ${ms} ms (${Math.round(spent)} ms of CPU)`);
  return p;
}
import { aliasFor as configAlias, environmentRow, hostObjects, readsAs } from './environment.mjs'; // (lane w9cy) the environment the repository's own tests run in, read off its test configuration
import { asRunnerReads, noteGuards, notedGuards, resetNoted } from './entry-guard.mjs'; // (lane w9dl) the run-as-main guards of a module, read as the runner reads them
import { statementMarks } from '../patch.mjs'; // (lane hs-writer-marks) the statement marks lane B's loader gives every file (run.mjs compileWithSites)
import { noteSource } from './called.mjs';
import { attachFixtures } from './fixtures.mjs'; // (lane hs-fixture-inputs) the literal values the package's tests and fixture files hold, as draw options (design/hs-fixture-inputs.md)
let recordedCalls = [], recordedNames = []; // (lane r3-replay) this run's recorded calls (recorded.mjs recordedSource) and the module's names they may give
let fixtureModules = []; // (lane hs-fixture-inputs) the unit's module by every name a test may import it by: the candidate and its source name
import { flowStripped } from './flow-syntax.mjs'; // (lane w9ea) a JavaScript file's Flow annotations, read as TypeScript reads a JavaScript file (design/w9ea-loader-failures.md)

const here = fileURLToPath(import.meta.url);
const compile = { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020, experimentalDecorators: true, emitDecoratorMetadata: false, importHelpers: false, jsx: ts.JsxEmit.ReactJSX };

// failure provenance separates repository linkage from the simulated execution environment
class LoadFailure extends Error {
  constructor(error, details) { super(error?.message ?? String(error)); this.original = error; Object.assign(this, details); }
}
const testModule = file => TEST_FILE_NAMES.folder.test(file) || TEST_FILE_NAMES.infix.test(file); // (lane m-reach) the conventions table
// (lane w9ea, design/w9ea-loader-failures.md) a file the runner collects by its name: its top level registers cases. A
// module under a test folder that no such name marks is a helper of the tests, loaded as any module a test imports
const testFile = file => /\.(?:spec|test)\.[^/\\]*$/.test(file);
// (lane p-reach-load, design/test-helper-units.md) a module a test folder holds whose own evaluation registers no case
// (ci/ledger.mjs artifactClass, the ledger's one rule of a test file: a module-scope call of describe/it/test/... or an
// assertion module's) is a helper of the tests: code, whose new units are checked as any module's, not ASK(test module)
// by the folder's name. Its reach (helperReach) refuses test files only, as a test's own load does (lane w9ea): a helper
// imports its folder's other helpers. LEAN_BREAK=test-helper-units: every module of a test folder is a test module, as before
let helperReach = false;
function testHelper(file, name) {
  if (broken('test-helper-units') || !testModule(file) || testFile(name ?? file) || testFile(file)) return false; // the folder is the path's, the name the repository's
  let text; try { text = fs.readFileSync(file, 'utf8'); } catch { return false; }
  return artifactClass(name ?? file, text) === 'source';
}
// assetModule, generatedOutput, installedPath: exec/world.mjs (lane w9cs), the one reading of a module the checkout lacks
function aliasTargets(specifier, options) {
  return Object.entries(options.paths ?? {}).filter(([key]) => {
    const star = key.indexOf('*');
    return star < 0 ? key === specifier : specifier.startsWith(key.slice(0, star)) && specifier.endsWith(key.slice(star + 1));
  }).flatMap(([, targets]) => targets);
}
function sourceSpecifier(specifier, options) {
  if (installedPath(specifier)) return false;
  if (specifier.startsWith('.') || path.isAbsolute(specifier)) return true;
  const targets = aliasTargets(specifier, options);
  return targets.length > 0 && targets.every(target => !installedPath(target));
}

const RUNNER_EXTENSIONS = ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'];
function runnerResolved(specifier, from) {
  if (!specifier.startsWith('.') && !path.isAbsolute(specifier)) return null;
  const at = path.resolve(path.dirname(from), specifier);
  const isFile = (p) => virtualFiles.has(p) || (() => { try { return fs.statSync(p).isFile(); } catch { return false; } })();
  return [...RUNNER_EXTENSIONS.map((e) => at + e), ...RUNNER_EXTENSIONS.map((e) => path.join(at, `index${e}`))].find(isFile) ?? null;
}
// (lane w9ea, design/w9ea-loader-failures.md) a file's module format, the rule Node and TypeScript use: `.mjs`/`.mts` ES
// module, `.cjs`/`.cts` CommonJS, any other by the `type` of the nearest package.json (`module`, else CommonJS)
const packageTypes = new Map();
function packageType(dir) {
  if (packageTypes.has(dir)) return packageTypes.get(dir);
  let type;
  const manifest = path.join(dir, 'package.json');
  if (fs.existsSync(manifest)) { try { type = JSON.parse(fs.readFileSync(manifest, 'utf8')).type === 'module' ? 'module' : 'commonjs'; } catch { type = 'commonjs'; } }
  else { const up = path.dirname(dir); type = up === dir ? 'commonjs' : packageType(up); }
  packageTypes.set(dir, type);
  return type;
}
// (m-hard-ask, design/component-source.md) a specifier a component's emitted module imports that the component's own source
// does not name is the compiler's runtime (its output's helpers), not the program's world: the importing module's text
// ends with the component's own imports (components.mjs componentImportsLine, appended at compile) and this specifier is
// not among them. Such a module is linked from the install as the repository's runner links it, in every
// attempt, never a stand-in, so no case states its calls and no test stubs it. LEAN_BREAK=component-source: as before
export function compilerOnly(specifier, text) {
  if (broken('component-source') || typeof text !== 'string' || specifier.startsWith('.')) return false;
  if (!broken('component-render') && RENDER_MODULES.has(specifier)) return true; // (m-hard-ask, design/component-render.md) the public render entry
  const m = [...text.matchAll(COMPONENT_IMPORTS)].pop(); if (!m) return false;
  const own = componentImportsOf(m[1]);
  return Array.isArray(own) && !own.includes(specifier);
}
export function moduleFormat(file) {
  if (/\.m[jt]sx?$/.test(file)) return 'module';
  if (/\.c[jt]sx?$/.test(file)) return 'commonjs';
  return packageType(path.dirname(path.resolve(file)));
}
// the CommonJS wrapper's names the code uses as free names: a call of `require`, `module.exports`, `exports.x`, a
// TypeScript `import x = require('y')`; a file that binds the name itself at its top does not use the wrapper's
function usesWrapper(sf) {
  const own = new Set();
  for (const st of sf.statements) {
    if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) { if (ts.isIdentifier(d.name)) own.add(d.name.text); }
    else if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) && st.name) own.add(st.name.text);
    else if (ts.isImportDeclaration(st) && st.importClause) { const c = st.importClause; if (c.name) own.add(c.name.text); if (c.namedBindings) { if (ts.isNamespaceImport(c.namedBindings)) own.add(c.namedBindings.name.text); else for (const e of c.namedBindings.elements) own.add(e.name.text); } }
  }
  let uses = false;
  const free = (n, name) => ts.isIdentifier(n) && n.text === name && !own.has(name);
  const visit = (n) => {
    if (uses) return;
    if (ts.isImportEqualsDeclaration(n) && ts.isExternalModuleReference(n.moduleReference)) uses = true;
    else if (ts.isCallExpression(n) && free(n.expression, 'require') && n.arguments.length === 1) uses = true;
    else if (ts.isPropertyAccessExpression(n) && free(n.expression, 'require')) uses = true; // require.resolve, require.cache
    else if (ts.isPropertyAccessExpression(n) && ((free(n.expression, 'module') && n.name.text === 'exports') || free(n.expression, 'exports'))) uses = true;
    else ts.forEachChild(n, visit);
  };
  visit(sf);
  return uses;
}
// an ES module that runs a CommonJS emit as its wrapper would: each literal `require('x')` linked as `import * as`,
// `require` answering the module's exports (a CommonJS module's `module.exports`, else a module that exports a default
// alone its default, else its namespace), `module.exports` the default export and each name the code assigns on it a
// named export, as Node's CommonJS export reading lists them. A require of a computed name throws, named
// `resolve(spec)`: lean's resolution of a specifier from the file, a repository file, the place a package the loader
// answers as the world's is installed at (lane w9ep, world.mjs installedAt), or null: `require.resolve('x')` answers it
// (null: MODULE_NOT_FOUND, a relative file the checkout lacks or a name the code computes)
function commonJsFacade(cjs, abs, resolve) {
  const out = ts.createSourceFile(`${abs}.commonjs.js`, cjs, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const specs = [], named = new Set(), resolved = new Map();
  const literal = (n) => n.arguments.length === 1 && ts.isStringLiteralLike(n.arguments[0]) ? n.arguments[0].text : null;
  const visit = (n) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'require' && literal(n) !== null && !specs.includes(literal(n))) specs.push(literal(n));
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && ts.isIdentifier(n.expression.expression) && n.expression.expression.text === 'require' && n.expression.name.text === 'resolve' && literal(n) !== null) resolved.set(literal(n), resolve(literal(n)));
    ts.forEachChild(n, visit);
  };
  visit(out);
  const exportsOf = (e) => (ts.isIdentifier(e) && e.text === 'exports') || (ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.expression) && e.expression.text === 'module' && e.name.text === 'exports');
  const assigned = (e) => {
    if (!ts.isBinaryExpression(e) || e.operatorToken.kind !== ts.SyntaxKind.EqualsToken) return;
    if (ts.isPropertyAccessExpression(e.left) && exportsOf(e.left.expression)) named.add(e.left.name.text);
    else if (exportsOf(e.left) && ts.isObjectLiteralExpression(e.right)) for (const p of e.right.properties) { if ((ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p) || ts.isMethodDeclaration(p)) && p.name && (ts.isIdentifier(p.name) || ts.isStringLiteralLike(p.name))) named.add(p.name.text); }
    assigned(e.right);
  };
  for (const st of out.statements) {
    if (!ts.isExpressionStatement(st)) continue;
    const e = st.expression;
    assigned(e);
    if (ts.isCallExpression(e) && ts.isPropertyAccessExpression(e.expression) && e.expression.name.text === 'defineProperty' && e.arguments.length >= 2 && exportsOf(e.arguments[0]) && ts.isStringLiteralLike(e.arguments[1])) named.add(e.arguments[1].text);
  }
  const names = [...named].filter((n) => /^[A-Za-z_$][\w$]*$/.test(n) && n !== 'default' && n !== '__esModule' && n !== CJS_MODULE);
  let st = '__lean_cjs'; while (cjs.includes(st)) st += '_';
  return [
    ...specs.map((spec, i) => `import * as ${st}_r${i} from ${JSON.stringify(spec)};`),
    `const ${st}_required = new Map([${specs.map((spec, i) => `[${JSON.stringify(spec)}, ${st}_r${i}]`).join(', ')}]);`,
    `function require(specifier) { if (!${st}_required.has(specifier)) throw new Error("Cannot find module '" + specifier + "': a require whose name the code computes, which lean's loader does not link"); const ns = ${st}_required.get(specifier); if (Object.prototype.hasOwnProperty.call(ns, ${JSON.stringify(CJS_MODULE)})) return ns.${CJS_MODULE}.exports; const keys = Object.keys(ns); return keys.length === 1 && keys[0] === 'default' ? ns.default : ns; }`,
    `const ${st}_resolved = new Map(${JSON.stringify([...resolved])});`,
    `require.resolve = function (specifier) { const file = ${st}_resolved.get(specifier); if (file) return file; const e = new Error("Cannot find module '" + specifier + "' (require.resolve: a package the checkout does not install, or a name the code computes)"); e.code = 'MODULE_NOT_FOUND'; throw e; };`,
    'var module = { exports: {} }; var exports = module.exports;',
    cjs,
    `export { module as ${CJS_MODULE} };`,
    'export default module.exports;',
    ...names.map((n) => `var ${st}_x_${n} = module.exports.${n}; export { ${st}_x_${n} as ${n} };`),
  ].join('\n');
}
const CJS_MODULE = '__lean_cjs_module'; // the facade's own export: an importer's `require` reads `module.exports` through it

// (lane w9cy) the environment reading of the unit being loaded (loadCandidate): its test configuration's aliases are the
// loader's resolution before TypeScript's, as the runner resolves them; the row of the last unit run (runNew)
let activeReading = null, lastEnvironment = null;
// (lane w9g11, design/w9g11-side-copies.md) the side the entry being loaded stands for: a mutant's copy, the exported
// sibling (new-test.mjs registers them: run.mjs registerSide), or a dotted copy (pr.mjs, the cause stage): within its
// graph the real path resolves to the copy, so a module that imports the unit's file back (a cycle, a helper calling the
// unit) reaches the copy, never the real file beside it. Before, a mutant re-entered through a helper ran the unmutated
// code and the kill was lost. LEAN_BREAK=w9g11-side-copies: the real path, as before
let activeSide = null;
const sideOf = (abs) => { const real = realOfSide(abs); return real ? { real, copy: abs } : null; };
// source paths use TypeScript resolution; Node supplies errors for unresolved runtime specifiers
// whether a folder above `from` holds an install (node_modules) and the source file `file` (resolveModule's workspace link)
// (lane m-hard-ask) the workspace sources this load linked (resolveModule), and the specifiers whose source a load could
// not evaluate: one that throws at evaluation (its code meets a fake: a plugin that patches a real package's prototype)
// is the recording fake again, as before the rule, on the next pass and for every later load of this process
const linkedUsed = new Map(), linkedRefused = new Set();
// (m-hard-ask) a load retried after a real module refused (refusedBy): the trace goes back to the mark, but a process act the
// refused load asked (process.exit, kill, a child started) stays on it, so the act rule still reads it in the load record
const ACT_ON_TRACE = /^(?:module|global):(?:node:)?process\.(?:kill|exit|reallyExit|abort)$|^module:(?:node:)?child_process\.(?:spawn|spawnSync|exec|execSync|execFile|execFileSync|fork)$/;
function keepActs(env, mark) { const acts = broken('real-act-recorded') ? [] : env.trace.slice(mark).filter((t) => t && typeof t.path === 'string' && ACT_ON_TRACE.test(t.path)); env.trace.length = mark; env.trace.push(...acts); }
// (lane m-hard-ask, design/real-or-fake.md, the keep) why a linked specifier was kept lean's handle, and the realCodeOf
// route of each real edge taken
const linkedKept = new Map(), realVia = new Map();
const keptReason = (error, sp) => { const e = error && error.original ? error.original : error; let first = ''; try { first = String(e?.message ?? e).split('\n')[0].slice(0, 200); } catch { first = 'an error'; } const dir = linkedUsed.get(sp) ?? ''; return /[\\/]node_modules[\\/]/.test(dir) ? `the installed package throws at load: ${first}` : `the repository's own code throws at load: ${first}`; };
// (lane m-hard-ask, design/new-unit-installed.md) the host globals that only compute are the runtime's own, not world
// handles: the names come from the Node release in use (globalThis's own names), minus those already in the sandbox's
// context and minus the ones that reach outside or are not repeatable, which stay as they are (lean's model or its
// handle). Each exclusion, with its reason:
const HOST_GLOBALS_OUT = new Map([
  ['fetch', 'the network'], ['WebSocket', 'the network'], ['XMLHttpRequest', 'the network'], ['EventSource', 'the network'],
  ['Request', 'the network (a fetch request)'], ['Response', 'the network (a fetch response)'], ['Headers', 'the network (fetch)'], ['FormData', 'the network (fetch)'],
  ['process', 'the process and its environment'], ['global', 'the process: Node\'s name for the global object'], ['globalThis', 'the global object itself'],
  ['setTimeout', 'clocks and timers'], ['setInterval', 'clocks and timers'], ['setImmediate', 'clocks and timers'], ['clearTimeout', 'clocks and timers'], ['clearInterval', 'clocks and timers'], ['clearImmediate', 'clocks and timers'],
  ['performance', 'a clock'], ['Performance', 'a clock'], ['PerformanceEntry', 'a clock'], ['PerformanceMark', 'a clock'], ['PerformanceMeasure', 'a clock'], ['PerformanceObserver', 'a clock'], ['PerformanceObserverEntryList', 'a clock'], ['PerformanceResourceTiming', 'a clock'],
  ['crypto', 'randomness and keys'], ['Crypto', 'randomness and keys'], ['CryptoKey', 'keys'], ['SubtleCrypto', 'keys'],
  ['navigator', 'the host'], ['Navigator', 'the host'], ['console', 'lean models it'],
  ['MessageChannel', 'another port or thread'], ['MessagePort', 'another port or thread'], ['BroadcastChannel', 'another thread'], ['Worker', 'another thread'],
  ['localStorage', 'storage'], ['sessionStorage', 'storage'], ['Storage', 'storage'],
  ['require', 'the module system'], ['module', 'the module system'], ['exports', 'the module system'], ['__filename', 'the module system'], ['__dirname', 'the module system'],
]);
// the excluded names a package's load would reach the outside through (the network, randomness and keys, a clock, the
// host, storage, another thread): one named in its module's top-level code, outside any function, keeps the package a
// fake; inside a function it is a request of lean's world when the unit calls it, as any other. Timers, process and
// console are lean's models at load and do not refuse
const OUTSIDE_AT_LOAD = new Set([...HOST_GLOBALS_OUT.keys()].filter((n) => !['process', 'global', 'globalThis', 'console', 'require', 'module', 'exports', '__filename', '__dirname'].includes(n) && !/^(?:set|clear)(?:Timeout|Interval|Immediate)$/.test(n)));
function outsideAtLoad(text, file) {
  // (m-hard-ask, tests/outside-at-load-parents.mjs) parsed with its parents: the rule below reads each name's parent (a
  // declaration's own name is no read); parsed without them every parent was undefined and `let crypto;` refused the package.
  // LEAN_BREAK=outside-at-load-parents: no parents, as before
  let sf; try { sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, !broken('outside-at-load-parents'), ts.ScriptKind.JS); } catch { return null; }
  let hit = null;
  const visit = (n) => {
    if (hit || ts.isFunctionLike(n)) return;
    if (ts.isIdentifier(n) && OUTSIDE_AT_LOAD.has(n.text)) { const p = n.parent; const named = p && ((ts.isPropertyAccessExpression(p) && p.name === n) || (ts.isPropertyAssignment(p) && p.name === n) || ((ts.isVariableDeclaration(p) || ts.isParameter(p) || ts.isImportSpecifier(p) || ts.isBindingElement(p)) && p.name === n)); if (!named) { hit = n.text; return; } }
    ts.forEachChild(n, visit);
  };
  ts.forEachChild(sf, visit);
  return hit;
}
let computingNames = null;
function computingGlobals(ctx) {
  let g; try { g = vm.runInContext('globalThis', ctx); } catch { return; }
  let have; try { have = new Set(vm.runInContext('Object.getOwnPropertyNames(globalThis)', ctx)); } catch { have = new Set(); }
  computingNames ??= Object.getOwnPropertyNames(globalThis).filter((n) => !HOST_GLOBALS_OUT.has(n) && !n.startsWith('on') && !n.startsWith('__') && /^[A-Za-z_$][\w$]*$/.test(n));
  for (const n of computingNames) { if (have.has(n)) continue; let v; try { v = globalThis[n]; } catch { continue; } if (v === undefined) continue; try { g[n] = v; } catch { /* a name the context refuses */ } }
}
const installedMisses = new Set();
// (lane m-hard-ask, design/real-or-fake.md, why a package stays a stand-in) in a second attempt with the real graph, why
// each package was answered by lean's handle all the same (per process, as installedMisses: a package refused once stays
// refused), and the packages a run answered so (per run). runNew puts them on the row: `new:real-held`, a record that
// decides nothing. LEAN_BREAK=real-held-why: no record
const realHeldWhy = new Map(), realHeldSeen = new Map();
const esmTexts = new Map(), esmCode = new Map(); // (m-hard-ask) an installed ES file's text and compiled code, per process (installedEsm) // (m-hard-ask) a package the install does not admit, per package folder: asked once per run // specifier -> the package folder its linked code lives in
const packageDirOf = (file) => { for (let d = path.dirname(path.resolve(file)); ; d = path.dirname(d)) { if (fs.existsSync(path.join(d, 'package.json'))) return d; if (path.dirname(d) === d) return path.dirname(path.resolve(file)); } };
// (lane m-hard-ask) the linked specifiers to refuse after a load failed: those whose package folder a frame of the error's
// stack names, innermost first (the module that threw: an installed package reading a global the sandbox lacks); every
// one when no frame names any, as before
function refusedBy(error) {
  const e = error && error.original ? error.original : error;
  let stack = ''; try { stack = String(e?.stack ?? ''); } catch { stack = ''; }
  const frames = stack.split('\n').slice(1);
  for (const line of frames) for (const [sp, dir] of linkedUsed) if (dir && (line.includes(dir + path.sep) || line.includes(pathToFileURL(dir).href + '/'))) return [sp];
  // a frame inside an install (a package the linked one imports threw): the installed packages, not the workspace sources
  const installed = [...linkedUsed].filter(([, dir]) => /[\\/]node_modules[\\/]/.test(dir)).map(([sp]) => sp);
  if (installed.length && frames.some((l) => /[\\/]node_modules[\\/]/.test(l))) return installed;
  return [...linkedUsed.keys()];
}
function linkedSource(from, file) {
  const target = path.resolve(file);
  for (let dir = path.dirname(path.resolve(from)); ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'node_modules')) && target.startsWith(dir + path.sep)) return true;
    if (path.dirname(dir) === dir) return false;
  }
}
// (lane m-hard-survivors-both-unresolved, design/both-unresolved.md) the old version of the code, as the new-unit loader
// sees it: runNew sets it from opts.oldTree (pr.mjs: the base commit's file list, the run's sources root, each changed
// file's parent text, null for an added one). A module the loader cannot resolve, an alias (a tsconfig `paths` entry onto
// a source path) that names a file the tree does not hold, is the environment's when NEITHER version resolves it: the old
// version of the importing file imports the same specifier, and no path the resolution looked for is a file of the old
// tree. It is then answered as the world's modules are (a handle whose answers lean draws), named on the row
// (new:both-unresolved). One the old tree holds (the change deletes it), one only the new version imports, and a relative
// path stay the refusal they are: the change's own break. LEAN_BREAK=both-unresolved: never set, as before
let oldSide = null;
const bothSeen = new Map();
function oldSideOf(o) {
  if (!o || broken('both-unresolved')) return null;
  try { return { root: path.resolve(o.root), paths: new Set(fs.readFileSync(o.list, 'utf8').split('\n').filter(Boolean)), changed: o.changed ?? {} }; } catch { return null; }
}
function bothUnresolved(specifier, from, options) {
  if (!oldSide) return null;
  const inOld = (f) => { const r = path.relative(oldSide.root, path.resolve(f)); return r && !r.startsWith('..') && !path.isAbsolute(r) ? r.split(path.sep).join('/') : null; };
  const named = (r) => { const m = /^(.*?)\.lean_head_\d+_([^/]+)$/.exec(r); return m ? m[1] + m[2] : r; }; // pr.mjs reads a changed file from its temporary head copy
  const at = inOld(from); if (!at) return null;
  const rel = named(at);
  let oldText = null;
  if (Object.hasOwn(oldSide.changed, rel)) { if (!oldSide.changed[rel]) return null; try { oldText = fs.readFileSync(oldSide.changed[rel], 'utf8'); } catch { return null; } } // an added file is the change's own
  else if (oldSide.paths.has(rel)) { try { oldText = fs.readFileSync(from, 'utf8'); } catch { return null; } } // an unchanged file: the same text on both
  if (oldText === null) return null;
  const literal = new RegExp(`(['"\`])${specifier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\1`);
  if (!literal.test(oldText)) return null; // only the new version imports it
  let looked = [];
  try { looked = (resolveFrom(specifier, from, options).failedLookupLocations ?? []).map(inOld).filter(Boolean); } catch { looked = []; }
  if (!looked.length || looked.some((r) => oldSide.paths.has(r))) return null; // the old tree holds what the new one lacks
  return { specifier, from: rel, looked: looked.length };
}
// (design/workspace-closure.md) whether the workspace member `name` (the folder that holds `file`) and every member its
// runtime dependencies name are sources of this checkout with no third-party runtime dependency: read from each member's
// own manifest (`dependencies`, `peerDependencies`, `optionalDependencies`) and its entries mapped to source
// (manifestSources). Kept per member for the process
const closedMembers = new Map();
function memberClosed(name, file) {
  const ws = workspacePaths(path.dirname(file)); if (!ws?.packages?.length) return false;
  const dirs = new Map(ws.packages);
  const own = dirs.get(name); if (!own || !(path.resolve(file) + path.sep).startsWith(path.resolve(own) + path.sep)) return false;
  const visiting = new Set();
  const ok = (n) => {
    const dir = dirs.get(n); if (!dir) return false; // a dependency no member of this workspace names: third-party
    if (closedMembers.has(dir)) return closedMembers.get(dir);
    if (visiting.has(dir)) return true; // a cycle between members: judged by the other members of the cycle
    visiting.add(dir);
    let pkg = null; try { pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')); } catch { pkg = null; }
    const deps = pkg ? ['dependencies', 'peerDependencies', 'optionalDependencies'].flatMap((k) => Object.keys(pkg[k] ?? {})) : null;
    const res = !!pkg && manifestSources(dir).length > 0 && deps.every((d) => ok(d));
    visiting.delete(dir); closedMembers.set(dir, res);
    return res;
  };
  return ok(name);
}
function resolveModule(specifier, from, options) {
  const aliased = activeReading ? configAlias(activeReading, specifier, from) : null; // (lane m-world-restate-alias) by the importing file
  if (aliased?.file) return { file: aliased.file };
  // (lane w9dq) a virtual sibling (setVirtual: a mutant, the exported copy the self-check imports) resolves as a file beside
  // the candidate would: by its path, or its path with a source extension (the runner model's test imports it by name)
  if (specifier.startsWith('.') || path.isAbsolute(specifier)) { const at = path.resolve(path.dirname(from), specifier); const hit = [at, ...['.ts', '.tsx', '.mts', '.cts', '.js', '.mjs', '.cjs', '.jsx'].map((e) => at + e)].find((p) => virtualFiles.has(p)); if (hit) return { file: hit }; }
  const found = resolveFrom(specifier, from, options).resolvedModule; // (lane w9au) the file's own project, a workspace package's source
  // a declared package is provided by the recording environment, without running installed code
  const packageOf = name => name.startsWith('@') ? name.split('/').slice(0, 2).join('/') : /^[a-z][\w-]*:/.test(name) && !broken('w9bb-types-declared') ? name.split(':')[0] : name.split('/')[0]; // `bun:sqlite`: the runtime's package, bun
  // a module the project declares through its types package (lane w9bb): `@types/bun` declares `bun` and `bun:*`,
  // `@types/vscode` declares `vscode`: a module the host runtime supplies, never installed (DefinitelyTyped's names: `@a/b`
  // is `@types/a__b`). LEAN_BREAK=w9bb-types-declared: the package's own name only, `Cannot find module 'bun'`
  const typesOf = name => broken('w9bb-types-declared') ? [] : [`@types/${name.startsWith('@') ? name.slice(1).replace('/', '__') : name}`];
  const packageNames = [packageOf(specifier), ...aliasTargets(specifier, options).filter(installedPath).map(target => packageOf(target.split(/node_modules[/\\]/).at(-1)))].flatMap(name => [name, ...typesOf(name)]);
  // (the lead, 2026-11-13; landed with installed packages, design/installed-packages.md) a package of the repository's own workspace is the repository's code, not the world: the run loads its
  // source (resolveFrom's workspace entry, the file the type reading already reads) as it loads a relative import, before the
  // manifest's dependency list makes it a recording fake. Counted on the even half of the 447 pull requests (lean 780607faab, 188
  // pull requests): of 693 new units with no proposed test, 310 asked a third-party package, and the packages most asked are the
  // repository's own (@n8n/utils 259 requests, @cline/shared 102, n8n-workflow 98, @n8n/di 91, @n8n/api-types 91, @n8n/errors 61).
  // The repository's runner loads the same source, so a test needs no stub of it. LEAN_BREAK=lead-workspace-run: a fake, as before
  // (lane m-hard-ask, design/new-unit-installed.md) on the new-unit path, under the switch new-unit-installed: a bare
  // specifier the project's resolution names a source file of the repository for (a workspace package linked into
  // node_modules, a path alias onto a package's source) is that file, when a folder above the importing file holds both an
  // install (a node_modules) and the source: the package manager's link, so the runner loads the same source. The compiler
  // marks such a link external when it reads it through node_modules, and the nearest project folder of a workspace
  // member holds no node_modules of its own: the rule below misses both. LEAN_BREAK=new-unit-installed: as before
  // (lane m-hard-ask, design/real-or-fake.md) in a second attempt each bare edge takes the repository's real code where
  // realCodeOf names a file of it (the runner's own map first, then the manifest, a subpath, a declaration's JavaScript):
  // a linked module, so a throw at its load keeps it lean's handle (refusedBy), its reason named on the record (new:kept)
  if (realGraph() && !specifier.startsWith('.') && !path.isAbsolute(specifier) && !isBuiltin(specifier) && linkedRefused.has(specifier)) return { external: specifier }; // the keep: it stays lean's handle
  if (realGraph() && !specifier.startsWith('.') && !path.isAbsolute(specifier) && !isBuiltin(specifier) && !linkedRefused.has(specifier)) {
    let rc = null; try { rc = realCodeOf(specifier, from, { ...(activeReading ? { reading: activeReading } : {}), root: projectRootOf(from) ?? null }); } catch { rc = null; }
    if (rc?.file && !/[\\/]node_modules[\\/]/.test(rc.file) && fs.existsSync(rc.file) && path.resolve(rc.file) !== path.resolve(from)) { linkedUsed.set(specifier, packageDirOf(rc.file)); realVia.set(specifier, rc.via); return { file: rc.file }; }
  }
  if (realGraph() && found && !specifier.startsWith('.') && !path.isAbsolute(specifier) && !/[\\/]node_modules[\\/]/.test(found.resolvedFileName) && !/\.d\.[mc]?ts$/.test(found.resolvedFileName) && fs.existsSync(found.resolvedFileName) && !linkedRefused.has(specifier) && linkedSource(from, found.resolvedFileName)) { linkedUsed.set(specifier, packageDirOf(found.resolvedFileName)); return { file: found.resolvedFileName }; }
  if (!broken('lead-workspace-run') && found && !found.isExternalLibraryImport && !specifier.startsWith('.') && !path.isAbsolute(specifier)
    && !/[\\/]node_modules[\\/]/.test(found.resolvedFileName) && !/\.d\.[mc]?ts$/.test(found.resolvedFileName) && fs.existsSync(found.resolvedFileName)) {
    // the file the project's own resolution names (a workspace entry, a tsconfig path onto a package's source: n8n-workflow -> packages/workflow/src/index.ts,
    // @n8n/utils/x -> packages/@n8n/utils/src/x.ts): a source file of this repository
    const root = projectRootOf(from);
    // only where the repository's packages are installed (a node_modules at its root): the source then meets the packages it imports for real
    // (fakes/lib/installed.mjs); on a bare checkout it met stand-ins at load and units lost their tests (129 -> 92 on 28 pull requests, 13 November)
    if (root && process.env.LEAN_INSTALLED_PACKAGES === '1' && fs.existsSync(path.join(root, 'node_modules')) && (path.resolve(found.resolvedFileName) + path.sep).startsWith(path.resolve(root) + path.sep)) return { file: found.resolvedFileName };
  }
  // (design/workspace-closure.md) without an install: a bare specifier that names a workspace member of this checkout
  // whose entry the project's resolution maps to a source file of the checkout (the member's own manifest and tsconfig:
  // common.mjs manifestSources, the workspace entry) is that source, loaded as the repository's own code, when the
  // member's runtime dependencies are none or are members loadable the same way (a closure of the repository's own code);
  // a third-party dependency anywhere in the closure keeps it lean's handle (on a bare checkout such code meets stand-ins
  // at load: the 13 November loss above). The runner model loads through this same function. LEAN_BREAK=workspace-closure
  if (!broken('workspace-closure') && found && !found.isExternalLibraryImport && !specifier.startsWith('.') && !path.isAbsolute(specifier)
    && !/[\\/]node_modules[\\/]/.test(found.resolvedFileName) && !/\.d\.[mc]?ts$/.test(found.resolvedFileName) && fs.existsSync(found.resolvedFileName)) {
    const root = projectRootOf(from);
    if (root && (path.resolve(found.resolvedFileName) + path.sep).startsWith(path.resolve(root) + path.sep) && memberClosed(packageOf(specifier), found.resolvedFileName)) return { file: found.resolvedFileName };
  }
  if (!specifier.startsWith('.') && !path.isAbsolute(specifier)) {
    let dir = path.dirname(from);
    for (;;) {
      const manifest = path.join(dir, 'package.json');
      if (fs.existsSync(manifest)) {
        const pkg = JSON.parse(fs.readFileSync(manifest, 'utf8'));
        if (['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'].some(k => packageNames.some(name => Object.hasOwn(pkg[k] ?? {}, name)))) return { external: specifier };
      }
      const up = path.dirname(dir); if (up === dir) break; dir = up;
    }
  }
  if (found && !found.isExternalLibraryImport && !installedPath(found.resolvedFileName) && !/\.d\.[cm]?ts$/.test(found.resolvedFileName)) return { file: found.resolvedFileName };
  const req = createRequire(from);
  if (isBuiltin(specifier)) return { external: specifier };
  try {
    const file = req.resolve(specifier);
    return (specifier.startsWith('.') || path.isAbsolute(specifier)) && !installedPath(file) ? { file } : { external: specifier };
  } catch (error) {
    // (lane w9ea, design/w9ea-loader-failures.md) a relative specifier neither TypeScript's resolution nor Node's finds
    // resolves as the test runners resolve it (vite's and jest's extension lists): the path with a source extension, or
    // its folder's index file, on disk or virtual (a proposed test's `./unit` for a unit.mts or unit.cts).
    // LEAN_BREAK=w9ea-runner-resolution: unresolved, as before
    const runner = !broken('w9ea-runner-resolution') && runnerResolved(specifier, from);
    if (runner) return { file: runner };
    const local = sourceSpecifier(specifier, options);
    // (lane hs-cov-load, design/hs-cov-load.md rule G) a source module (relative, or the project's alias to source) where
    // the files TypeScript's resolution looked for lie in a path the repository's .gitignore excludes: a build step's
    // output (a generated client), the world's as any generated module is, never a missing file of the program
    const ignored = local && !found && (resolveFrom(specifier, from, options).failedLookupLocations ?? []).some((f) => !installedPath(f) && ignoredOutput(f));
    const environmentClass = !['MODULE_NOT_FOUND', 'ERR_MODULE_NOT_FOUND'].includes(error.code) ? 'module resolution' : generatedOutput(specifier) || ignored || found?.resolvedFileName.match(/\.d\.[cm]?ts$/) ? 'missing generated output' : assetModule(specifier) ? 'build asset' : !local ? 'undeclared external package' : null;
    // (lane w9cs) the kind of the module the checkout lacks (world.mjs lackingKind): every kind but `missing` is the
    // world's, which the loader answers with a handle (link below) as it answers a declared package
    let worldKind = environmentClass === 'module resolution' ? null : found?.resolvedFileName.match(/\.d\.[cm]?ts$/) || ignored ? 'generated' : lackingKind(specifier, { aliasTarget: aliasTargets(specifier, options)[0] ?? null, local });
    // (lane m-hard-survivors-both-unresolved) an alias onto a source path neither version's tree holds: the environment's
    const both = worldKind === 'missing' && local && !specifier.startsWith('.') && !path.isAbsolute(specifier) ? bothUnresolved(specifier, from, options) : null;
    if (both) { worldKind = 'both-unresolved'; bothSeen.set(specifier, both); }
    throw new LoadFailure(error, { phase: 'link', environmentClass, worldKind, link: { kind: 'unresolved source', from, specifier, local } });
  }
}

// (lane w9cs2) what a file reads of a module it imports dynamically (`import('x')`, the specifier a literal): the names it
// takes of the namespace (`const { a } = await import('x')`, `(await import('x')).a`, `.then(({ a }) => ...)`), the
// identifiers the namespace is bound to (`const ns = await import('x')`, `.then((ns) => ...)`: read below as a static
// `import * as ns` is), and `open` when the namespace goes where the file's text does not follow (handed on, returned,
// a promise kept, a rest or computed key): then every member name the file reads may be an export (memberNames)
function dynamicReadsOnce(sf, specifier) { // (lane hs-pre-unit) read once per file and specifier: dynamicReads, at the end of this file
  const names = [], spaces = new Set(); let open = false; dynamicReads.walks = (dynamicReads.walks ?? 0) + 1;
  const bindTo = (target) => {
    if (ts.isIdentifier(target)) { spaces.add(target.text); return; }
    if (!ts.isObjectBindingPattern(target)) { open = true; return; }
    for (const b of target.elements) { const key = b.propertyName ?? b.name; if (!b.dotDotDotToken && (ts.isIdentifier(key) || ts.isStringLiteralLike(key))) names.push(key.text); else open = true; }
  };
  const transparent = (p) => ts.isParenthesizedExpression(p) || ts.isNonNullExpression(p) || ts.isAsExpression(p) || (ts.isSatisfiesExpression?.(p) ?? false);
  const use = (call) => {
    let n = call, awaited = false;
    for (;;) { const p = n.parent; if (p && transparent(p)) n = p; else if (p && ts.isAwaitExpression(p) && !awaited) { awaited = true; n = p; } else break; }
    const p = n.parent;
    if (!p || ts.isExpressionStatement(p)) return; // evaluated for its effect alone
    if (ts.isVariableDeclaration(p) && p.initializer === n) { if (awaited) bindTo(p.name); else open = true; return; }
    if (ts.isPropertyAccessExpression(p) && p.expression === n) {
      if (awaited) { names.push(p.name.text); return; }
      if (['then', 'catch', 'finally'].includes(p.name.text) && ts.isCallExpression(p.parent) && p.parent.expression === p) {
        if (p.name.text !== 'then') return;
        const cb = p.parent.arguments[0];
        if (cb && (ts.isArrowFunction(cb) || ts.isFunctionExpression(cb))) { if (cb.parameters[0]) bindTo(cb.parameters[0].name); return; }
      }
      open = true; return;
    }
    if (ts.isElementAccessExpression(p) && p.expression === n && awaited && ts.isStringLiteralLike(p.argumentExpression)) { names.push(p.argumentExpression.text); return; }
    open = true;
  };
  const visit = (n) => { if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword && n.arguments[0] && ts.isStringLiteralLike(n.arguments[0]) && n.arguments[0].text === specifier) use(n); ts.forEachChild(n, visit); };
  visit(sf);
  return { names, spaces, open };
}
// every member name a file reads (`x.a`, `const { a } = x`): the exports a module may be read by when lean cannot tell
// which of the file's values it is
function memberNames(sf) {
  const names = [];
  const walk = (n) => {
    if (ts.isPropertyAccessExpression(n)) names.push(n.name.text);
    if (ts.isObjectBindingPattern(n)) for (const b of n.elements) { const key = b.propertyName ?? b.name; if (!b.dotDotDotToken && (ts.isIdentifier(key) || ts.isStringLiteralLike(key))) names.push(key.text); }
    ts.forEachChild(n, walk);
  };
  walk(sf);
  return names;
}

// the position of the first top-level statement of an emitted module that awaits (an await expression or a for await
// outside every function), or null: the module evaluates up to there before it waits on anything
const BODY_TURNS = 8;
const FREE_PASSES = 12; // (lane w9cs) the free names one load may be answered, one per pass
// (lane h28-newfile, design/script-runtime-global.md rule 1) the free names a call of the unit met (its ReferenceError, a name
// freeNameAnswered accepts), held from the load on in every later load of this unit's child (heldFreeOf).
// LEAN_BREAK=held-free-at-run: none held, a call's ReferenceError stays its outcome, as before
const runFreeHeld = new Set();
// (lane h28-newfile, design/script-runtime-global.md rule 1) only a name the compiler's own table names a runtime's global
// (a bare name, no lib, no types, reported "Cannot find name 'X'. Do you need to install type definitions for ...?"); a
// misspelt name (TS2304, TS2552) keeps its ReferenceError. LEAN_BREAK=held-free-typo-guard: every name freeNameAnswered accepts
const RUNTIME_FAMILY = new Set(Object.entries(ts.Diagnostics).filter(([key]) => /^Cannot_find_name_0_Do_you_need_to_install_type_definitions/.test(key)).map(([, d]) => d.code));
const runtimeNames = new Map();
function runtimeGlobal(name) {
  if (broken('held-free-typo-guard')) return true;
  if (runtimeNames.has(name)) return runtimeNames.get(name);
  let known = false;
  try {
    const file = '/lean-runtime-probe.ts', text = `${name};\n`, sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    const host = { getSourceFile: (f) => (f === file ? sf : undefined), getDefaultLibFileName: () => 'lib.d.ts', writeFile: () => {}, getCurrentDirectory: () => '/', getCanonicalFileName: (f) => f, useCaseSensitiveFileNames: () => true, getNewLine: () => '\n', fileExists: (f) => f === file, readFile: (f) => (f === file ? text : undefined) };
    known = ts.createProgram([file], { noLib: true, types: [], noEmit: true }, host).getSemanticDiagnostics(sf).some((d) => d.start === 0 && RUNTIME_FAMILY.has(d.code));
  } catch { known = false; }
  runtimeNames.set(name, known);
  return known;
}
function heldFreeOf(thrown) {
  if (broken('held-free-at-run')) return null;
  let m; try { m = thrown && thrown.name === 'ReferenceError' && /^([A-Za-z_$][\w$]*) is not defined$/.exec(String(thrown.message)); } catch { m = null; }
  return m && !runFreeHeld.has(m[1]) && runFreeHeld.size < FREE_PASSES && freeNameAnswered(m[1]) && runtimeGlobal(m[1]) ? m[1] : null;
}
// (lane p-reach-load, design/meta-env-runner.md) `import.meta.env` is a bundler's: vite writes it into the build. Under
// vitest it is the runner's own object at test time: the variables of `process.env` (vitest loads the .env files of the
// test mode into it) with the five keys vite states, MODE 'test', DEV true, PROD false, SSR true outside a browser
// environment, BASE_URL '/'. A read of any other key is the sandbox's `process.env` read (the world's answer, which a test
// stubs by its value), so the unit runs where it threw on every input. Any other runner, or none: build-injected, ASK as
// before. LEAN_BREAK=meta-env-runner: build-injected under vitest too
function metaEnvOf(reading, g) {
  if (broken('meta-env-runner') || !runnerRow(reading?.runner)?.metaEnv) return null;
  const fixed = runnerRow(reading.runner).metaEnv(reading); // (lane m-reach) the runner's own import.meta.env keys
  const env = () => { try { return g.process?.env; } catch { return undefined; } };
  return new Proxy({}, {
    get: (t, k) => (typeof k !== 'string' ? undefined : Object.hasOwn(fixed, k) ? fixed[k] : env()?.[k]),
    has: (t, k) => typeof k === 'string' && (Object.hasOwn(fixed, k) || (env() ? k in env() : false)),
    set: (t, k, v) => { const e = env(); if (typeof k === 'string' && e) e[k] = v; return true; },
  });
}
// (lane p-reach-load, design/callback-capture.md) a callback unit (common.mjs callbackUnits: a function handed to a call,
// `forwardRef((props, ref) => ...)`, `route('/x', handler)`, `Fn(() => ...)`, `defineStore('s', () => ...)`) has no name a
// caller reads it by: lane B's loader (run.mjs compileWithSites callbackMarks) wraps the function expression in
// `capture(<unit>, fn)`, which records the very function the call is handed and returns it, so the callee, its other
// arguments and their order are unchanged, and pickUnit calls the one instance made. This loader had no such capture, so
// every callback unit of a file the PR adds was `unit <name> not callable`. The same capture, first among the emit's
// transformers (the positions it keys on are the parse's own), each module's registry bound in its own scope.
// LEAN_BREAK=callback-capture: none, `not callable` as before
function callbackCapture(sf, src) {
  if (broken('callback-capture')) return null;
  const units = [...topLevelFunctions(sf).values()].filter((u) => u.form === 'callback');
  if (!units.length) return null;
  const at = new Map(units.filter((u) => !u.enclosingUnit).map((u) => [u.fn.pos, u.name]));
  let name = '__lean_callbacks'; while (src.includes(name)) name += '_';
  const methodsAt = literalMethodsAt(units); // (lane r3-outside, design/literal-depth.md) a literal's methods, captured with it
  const marks = (context) => {
    const f = context.factory;
    const visit = (n) => {
      const value = ts.visitEachChild(n, visit, context);
      return at.has(n.pos) && (ts.isArrowFunction(n) || ts.isFunctionExpression(n)) ? f.createCallExpression(f.createPropertyAccessExpression(f.createIdentifier(name), 'capture'), undefined, [f.createStringLiteral(at.get(n.pos)), value]) : literalMethodCapture(f, methodsAt, n, value, name);
    };
    return (tree) => ts.visitNode(tree, visit);
  };
  return { name, marks, units: units.map((u) => ({ name: u.name, inBody: !!u.enclosingUnit })) };
}
// (lane p-reach-load, design/absent-export.md) a named import a local source module does not provide, under a runner that
// links imports by property: vitest (vite's transform reads `__vi_import_0__.name` at each use) and jest without native ESM
// (babel's CommonJS transform reads `_m.name`). There the name is undefined where it is read and never fails the link, so
// a module's load is the runner's: the name is appended to the module lacking it as `export var name;` (undefined at use)
// and the load starts again. Node's own ESM link (node:test, mocha, jest with --experimental-vm-modules, no runner) still
// refuses it. Only an identifier, never `default`, never a CommonJS facade (its own wrapper reading). One name per pass,
// ABSENT_PASSES at most. LEAN_BREAK=absent-export: the link fails, REFUSE as before
const ABSENT_PASSES = 24;
function absentExport(error, edges, reading) {
  if (broken('absent-export')) return null;
  const m = String(error?.message ?? '').match(RUNTIME_MESSAGES.absentExport);
  if (!m || !/^[A-Za-z_$][\w$]*$/.test(m[2]) || m[2] === 'default') return null;
  const byProperty = linksByProperty(reading?.runner, reading?.env?.NODE_OPTIONS); // (lane m-reach) the runner table's `linksByProperty`
  if (!byProperty) return null;
  const targets = new Set(edges.filter((e) => e.specifier === m[1] && e.local && !e.commonjs).map((e) => path.resolve(e.target)));
  return targets.size === 1 ? { target: [...targets][0], name: m[2] } : null;
}
function topLevelAwait(sf) {
  const awaits = (n) => { if (ts.isFunctionLike(n) || ts.isClassLike(n)) return false; if (ts.isAwaitExpression(n) || (ts.isForOfStatement(n) && n.awaitModifier)) return true; return !!ts.forEachChild(n, (c) => awaits(c) || undefined); };
  for (const st of sf.statements) if (awaits(st)) return st.getStart(sf);
  return null;
}
const lastWorld = (env) => { const t = env.trace[env.trace.length - 1]; return t ? `${t.op} ${t.path}` : 'none'; };

// (new-unit tests, design/new-unit-test.md) the reach probes of a candidate-only run: every line of the unit counts as
// changed, so its branches and statements are probed as the pair path probes a changed unit (search.mjs branchMarks,
// run.mjs siteState.b/.r through the probes map); the hooks read the state through a global of the module's context.
// LEAN_BREAK=new-reach: no probe, no statement reached
let newProbes = null;
// a file given by its text, under a path that holds no file: a proposed test (new-test.mjs), compiled as a module beside the unit
const virtualFiles = new Map();
export const setVirtual = (abs, text) => { virtualFiles.set(path.resolve(abs), text); };
export const sourceText = (abs) => virtualFiles.get(path.resolve(abs)) ?? fs.readFileSync(abs, 'utf8');
export const hasVirtual = (abs) => virtualFiles.has(path.resolve(abs)); // (m-reach, node-import-form) new-tests.mjs unwrittenSpec
// (lane hs-new-code, design/hs-new-code.md) the PR's own test files lean ran for the unit, each with its tests that named the
// unit, those that completed a statement of the unit (reached it, under lean's model) and those that passed there: DA
// decides the unit by such a file when the repository's runner passed it (harness/da/outcomes.py). Paths relative to the
// checkout (`root`, pr.mjs testsRoot). LEAN_BREAK=hs-new-pr-tests: no reach asked, no record
function prTestsRecord(outcomes, root) {
  const by = new Map();
  for (const o of outcomes ?? []) {
    if (!o.file) continue;
    const e = by.get(o.file) ?? { file: root ? path.relative(root, o.file).split(path.sep).join('/') : path.basename(o.file), named: 0, reached: 0, passed: 0 };
    e.named++; if (o.reached?.length) e.reached++; if (o.outcome === 'passed') e.passed++;
    by.set(o.file, e);
  }
  const files = [...by.values()].filter((e) => !e.file.startsWith('../'));
  return files.length ? { kind: 'new:pr-tests', files, claim: 'the PR\'s test files lean ran for the unit: per file, its tests that name the unit, those whose run completed a statement of the unit, those that passed under lean\'s runner model' } : null;
}
function newUnitProbes(abs, unit, text = null) {
  if (broken('new-reach')) return null;
  const src = text ?? fs.readFileSync(abs, 'utf8');
  const sf = ts.createSourceFile(abs, src, ts.ScriptTarget.Latest, true, abs.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const u = topLevelFunctions(sf).get(unit); const node = u && (u.node ?? u.fn);
  if (!node) return null;
  const lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
  const changed = new Set(); for (let L = lineOf(node.getStart(sf)); L <= lineOf(node.end); L++) changed.add(L);
  const table = branchTable(sf), statements = reachTable(sf, changed, table);
  for (const e of table) e.probe = e.start >= node.getStart(sf) && e.end <= node.end;
  // (lane hs-member-search, design/hs-member-search.md) the meet sites of the unit (search.mjs meetTable, lane w9bm): the
  // writer's loader marks them (loadCandidate emit) and its draws and searches record the pairs their gates compared and did
  // not meet (searchMeets), as the pair path's do
  let meets = []; try { meets = meetTable(sf, [[node.getStart(sf), node.end]]); } catch { meets = []; }
  const entry = { tag: 'C', table, reach: statements, keys: probeKeys('C', table, statements), meets };
  const own = unitBranches(sf, unit, table, changed, statements, true).statements.map((t) => `C:${t}`);
  const lines = Object.fromEntries(statements.map((r) => [`C:s${r.id}`, r.line]));
  let stateName = '__lean_site'; while (src.includes(stateName)) stateName += '_';
  return { abs, entry, statements: own, lines, stateName, sf, unit, rows: statements }; // sf, rows: the writer's reach search reads the unit's conditions (ownSearch, lane w3d)
}

// ----- (lane w9am, design/w9am-handed-functions.md) what a test needs of a call that handed out a function or called one -----
// The formal parameters a handed-out function can see: a driven function is called on DRIVE_ARGS drawn arguments
// (run.mjs driveOne), and an argument past its formals is one no code of it can read when it declares no rest parameter
// and never names `arguments`; so a test passes the formals' arguments alone and calls it as lean did. null: every
// argument counts (a rest parameter, `arguments`, a text that does not parse)
const formalsSeen = new Map(); // the function's text -> its formals: a closure is made anew on every input
export function formalsOf(fn) {
  let src; try { src = Function.prototype.toString.call(fn); } catch { return null; }
  if (!formalsSeen.has(src)) { if (formalsSeen.size > 5000) formalsSeen.clear(); formalsSeen.set(src, formalsOfText(src)); }
  return formalsSeen.get(src);
}
function formalsOfText(src) {
  if (/\barguments\b/.test(src) || /\[native code\]/.test(src)) return null;
  for (const text of [`(${src})`, `({ ${src} })`, `(class { ${src} })`]) {
    const sf = ts.createSourceFile('formals.js', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    if (sf.parseDiagnostics?.length) continue;
    let fnNode = null; const find = (n) => { if (fnNode) return; if (ts.isFunctionLike(n) && n.parameters) { fnNode = n; return; } ts.forEachChild(n, find); }; find(sf);
    if (!fnNode) continue;
    if (fnNode.parameters.some((p) => p.dotDotDotToken)) return null;
    return fnNode.parameters.length;
  }
  return null;
}
const asyncFn = (fn) => { try { return /^Async/.test(Object.getPrototypeOf(fn)?.constructor?.name ?? ''); } catch { return false; } };
// the observation's drives as a test restates them: each record with its function's formals and whether it is async
// (LEAN_BREAK=new-test-drives: the writer keeps no case whose call handed out a function, new-test.mjs usableCase)
// (lane hs-fn-drive, design/hs-fn-drive.md) `declared`: the key of the function expression whose declaration its draws
// were read from where its route is typed Function or any (spec.mjs handedParams), so the writer admits the drive by the same
// (lane hs-builder-callbacks) `instances`: per call of the drive that returned (its first, then each `again`), whether the
// value holds an instance of a class (handedDraws `driveResults`): the runners' toStrictEqual compares the class of every
// object, so the writer states such a value by toEqual, whose literal is a plain object (new-test.mjs strictOf)
function drivesOf(drives, env) {
  const taken = new Map(); // per function: the results its earlier drives in this observation consumed
  return (drives ?? []).map((rec) => { const k = /^#(\d+)$/.exec(rec.$fn ?? '')?.[1]; const fn = k === undefined ? null : escapeEntry(env, Number(k))?.fn ?? null; const declared = fn && env.handedAt ? env.handedAt(fn)?.params?.declared : undefined; return { ...rec, ...(rec.indexedArguments ? { indexedArguments: rec.indexedArguments, drivenBody: rec.drivenBody ?? null } : {}), formals: fn ? formalsOf(fn) : null, async: fn ? asyncFn(fn) : false, ...(typeof declared === 'string' ? { declared } : {}), ...instancesOf(rec, fn, env, taken) }; });
}
function instancesOf(rec, fn, env, taken) {
  const results = fn && env.driveResults?.get(fn); if (!results || broken('hs-builder-instances')) return {};
  let at = taken.get(fn) ?? 0; const out = [];
  for (const call of [rec, ...(rec.again ?? [])]) out.push(Object.hasOwn(call, 'returned') && at < results.length ? results[at++] : null);
  taken.set(fn, at);
  return out.some(Boolean) ? { instances: out } : {};
}
// whether a value holds an object of a class (its prototype neither Object's nor null), as far as render walks into it
// (depth 6, own data members, elements): a Date, a Map, a Set, a RegExp, an error, a promise and lean's fakes render as
// their own forms, never as a plain literal
const RENDERED_FORMS = [Date, Map, Set, RegExp, Error, Promise];
function holdsInstance(v, depth = 0, seen = new Set()) {
  if (!v || typeof v !== 'object' || depth > 6 || seen.has(v)) return false;
  let fake = false; try { fake = v.__isFake === true; } catch { return false; } if (fake) return false;
  seen.add(v);
  if (!Array.isArray(v)) {
    const proto = Object.getPrototypeOf(v);
    if (proto !== null && proto !== Object.prototype && !RENDERED_FORMS.some((C) => v instanceof C) && Object.prototype.toString.call(v) === '[object Object]' && typeof v.then !== 'function') {
      let realmObject = false; try { realmObject = Object.getPrototypeOf(proto) === null && proto.constructor?.name === 'Object'; } catch { realmObject = false; } // a plain object of another realm (the sandbox's Object.prototype)
      if (!realmObject) return true;
    }
  }
  let keys; try { keys = Array.isArray(v) ? [...v.keys()] : Object.keys(v); } catch { return false; }
  for (const k of keys) { let d; try { d = Object.getOwnPropertyDescriptor(v, k); } catch { continue; } if (d && Object.hasOwn(d, 'value') && holdsInstance(d.value, depth + 1, seen)) return true; }
  return false;
}
// The drive's draws by type: on the candidate-only path a driven function is found in what the unit returned (by
// identity, through own data members and elements), or in what a drive of a function found so returned, and its
// arguments are drawn by the declared parameter types at that route (spec.mjs handedParams, run.mjs driveOne), so a
// test can call it as its type lets a caller; a method is called on the value that holds it (`out.m()` binds `out`), as
// the test calls it. A function found nowhere (held by the module, handed to the world) keeps lean's drawn arguments and
// its drawn `this`. The pair path sets the hook too (run.mjs mountSides, lane hs-pair-typed-drives). LEAN_BREAK=new-test-drive-types: none
// (lane hs-builder-callbacks, design/hs-builder-callbacks.md) `standIns` (the writer's path): a parameter of the handed-out
// function whose declared type lean reads only through a stand-in (declared.mjs: a type the program cannot resolve, one
// lean reads no member of; `@param {Node<float>}` of a JavaScript unit) is drawn as the unit's own parameter of that type is
// (gen.mjs standIn): lean's handle in the shape the type gives it (declared.mjs standInShape), never the world's varied
// answer (null, 0, an empty list), which no value of the type is and the writer refuses (driveType). Its reads are the
// drive's requests, answered member by member and restated as an input (lane hs-drive-args), and the drive is admitted
// through the stand-in (new-test.mjs driveAdmitted), its case the test's alone. LEAN_BREAK=hs-builder-standins: the varied answer
export function handedDraws(env, handedParams, { standIns = false } = {}) {
  if (!handedParams || broken('new-test-drive-types')) return;
  if (standIns && !broken('hs-builder-standins')) driveStandIns(env);
  const results = []; // [{ value, route }]: what each call of a found function returned, the route a call of it starts
  const find = (root, base, fn) => {
    const seen = new Set(), queue = [[root, base, undefined]];
    while (queue.length) {
      const [v, at, holder] = queue.shift();
      if (v === fn) return { route: at, holder };
      if (!v || typeof v !== 'object' || v.__isFake || seen.has(v) || packageValue(v) || at.length - base.length > 6 || seen.size > 2000) continue;
      seen.add(v);
      if (Array.isArray(v)) { v.forEach((x, i) => queue.push([x, [...at, i], v])); continue; }
      let keys; try { keys = Object.keys(v); } catch { continue; }
      for (const k of keys) { let d; try { d = Object.getOwnPropertyDescriptor(v, k); } catch { continue; } if (d && Object.hasOwn(d, 'value')) queue.push([d.value, [...at, k], v]); }
    }
    return null;
  };
  const routes = new Map();
  const locate = (fn) => { if (routes.has(fn)) return routes.get(fn); let r = find(env.handedRoot, [], fn); for (let j = 0; !r && j < results.length; j++) r = find(results[j].value, results[j].route, fn); routes.set(fn, r); return r; };
  env.handedAt = (fn) => { const r = locate(fn); return r ? { params: handedParams(r.route, fn), holder: r.holder } : null; }; // (lane hs-fn-drive) the function itself: a route typed Function or any reads its declaration by it
  env.driveResults = new Map(); // (lane hs-builder-callbacks) per driven function, whether each call's value holds a class instance (drivesOf `instances`)
  env.handedResult = (fn, value) => { const list = env.driveResults.get(fn) ?? []; list.push(holdsInstance(value)); env.driveResults.set(fn, list); const r = routes.get(fn); if (r && value && (typeof value === 'object' || typeof value === 'function')) results.push({ value, route: [...r.route, HANDED_CALL] }); };
}
// (lane m-hard-ask, design/new-unit-installed.md, the record rule) an admitted package's value is the package's: the
// route search of a handed-out function (handedDraws `find`) does not walk into it. A value is the package's when its
// prototype chain holds the prototype of a function the package exported (its own export, or a member of an exported
// object, two levels deep, read as a consumer reads it: a re-export's getter included): a class's instance, a builder's product. A package that gives each instance its own bound
// methods made every drive's route search walk the whole graph of the outcome and of every earlier drive's result
// (drives x results x nodes: 1.06 billion queue steps on one unit). A plain object the package returns is not marked
// and is walked as before. LEAN_BREAK=new-unit-installed: no package is admitted, so nothing is marked
const packageProtos = new WeakSet(); let packageMarked = false;
function notePackageClasses(value) {
  const seen = new Set();
  const visit = (v, depth) => {
    if (!v || (typeof v !== 'object' && typeof v !== 'function') || seen.has(v) || depth > 2 || seen.size > 5000) return;
    seen.add(v);
    if (typeof v === 'function') { let p = null; try { p = Object.hasOwn(v, 'prototype') ? v.prototype : null; } catch { p = null; } if (p && typeof p === 'object') { packageProtos.add(p); packageMarked = true; } }
    let keys; try { keys = Object.keys(v); } catch { return; }
    for (const k of keys) { let x; try { x = v[k]; } catch { continue; } visit(x, depth + 1); } // an export's own enumerable members, a re-export's getter included (a compiled `export *` is one)
  };
  visit(value, 0);
}
function packageValue(v) {
  if (!packageMarked) return false;
  let p; try { p = Object.getPrototypeOf(v); } catch { return false; }
  for (let i = 0; p && i < 16; i++) { if (packageProtos.has(p)) return true; try { p = Object.getPrototypeOf(p); } catch { return false; } }
  return false;
}
const STAND_IN_PROBE = Object.freeze({ __isFake: true });
const standInOnly = (sp) => !!sp && member(sp, STAND_IN_PROBE, {}, { side: 'input', standIn: true }) === 'yes' && member(sp, STAND_IN_PROBE, {}, { side: 'input' }) !== 'yes';
const DRIVE_ARG = /^drive#[^.]+(?:\.call\d+)?\.arg\d+$/; // a drive's own argument (run.mjs driveOne), never a member of one
function driveStandIns(env) {
  if (env.standInDraws) return; env.standInDraws = true;
  const typed = env.typed.bind(env);
  env.typed = (p, sp, optional = false) => {
    if (!DRIVE_ARG.test(p) || !standInOnly(sp)) return typed(p, sp, optional);
    if (env.cache.has(p)) return env.cache.get(p);
    const shape = standInShape(sp);
    return shape === 'function' ? env.fake(`${p}#fn`) : env.fake(p, null, shape);
  };
}
// The callbacks a call was handed: every function argument lean drew is a fake (gen.mjs `function`: a path ending `#fn`),
// and a call of it is a request of the world, so such a call is not closed. When every request the call made is a call
// of one of them, on arguments that print as values and hold no function of the unit's (lean's fake runs a function it is
// handed, a spy does not), and each answer wrote nothing into what it was handed, the call is
// a case a test restates with a spy per callback that answers what lean's fake answered, in call order, and asserts the
// calls (new-test.mjs). The case is the test's alone: it is not a closed call, so no other fact of the unit reads it.
// null: some request is not such a call. LEAN_BREAK=new-test-callbacks: no callback case
const FN_FAKE = /#fn$/;
// every request a case made, in time order: the call's own, then each drive's (its calls, then its omitted forms')
export const requestsOf = (o) => [...(o.trace ?? []), ...(o.drives ?? []).flatMap((d) => [...(d.trace ?? []), ...(d.omitted ?? []).flatMap((x) => x.trace ?? [])])];
function fakePathsOf(v, out = new Set(), depth = 0) {
  if (!v || typeof v !== 'object' || depth > 12) return out;
  if (typeof v.$fake === 'string') { out.add(v.$fake); return out; }
  for (const x of Array.isArray(v) ? v : Object.values(v)) fakePathsOf(x, out, depth + 1);
  return out;
}
// `others` (lane w9as): a request that is no call of a drawn callback is left to the world's stubs (new-test.mjs worldOf),
// which answer it or refuse the case; without it such a request makes the call no callback case.
// LEAN_BREAK=new-test-callback-stubs: never `others`, so a callback's calls beside a stubbed request get no spy
// (lane hs-drive-args, design/hs-drive-args.md) a call of a function lean drew as a drive's argument (`drive#<k>…#fn`) that
// lean's fake faulted (its seeded draw: the call's entry, then `fault <path>`, fake.mjs apply) is a call the spy answers by
// throwing lean's fault error (`fault: <path>`), as a world stub restates a seeded fault as its own throw: the unit meets in
// the test the throw it met in lean's run. A callback of the unit's own parameters keeps its refusal (not measured here:
// tests/new-unit-test.mjs `reader` holds that no test is written for it). LEAN_BREAK=hs-drive-args-faults: such a call has
// no answer, so the case has no callback case, as before
export function callbackCalls(shown, trace, env, { others = false } = {}) {
  if (broken('new-test-callbacks')) return trace.length ? null : [];
  const faults = !broken('hs-drive-args-faults'), faulted = (p) => faults && p.startsWith('drive#');
  const paths = [...fakePathsOf(shown)].filter((p) => FN_FAKE.test(p));
  const calls = new Map(paths.map((p) => [p, []])), seen = new Map();
  for (const [j, t] of trace.entries()) {
    if (faulted(t.path) && t.op === 'fault' && calls.has(t.path) && trace[j - 1]?.op === 'call' && trace[j - 1].path === t.path) continue; // read with its call, below
    if (t.op !== 'call' || !calls.has(t.path)) { if (others) continue; return null; }
    const holdsFn = JSON.stringify(t.args ?? []).includes('"$fn"'); // the unit hands the callback a function: lean's fake runs it, a spy would not
    if (holdsFn && (broken('handed-instances') || env.callAnswers?.get(`${t.path}()#${(seen.get(t.path) ?? 0) + 1}`)?.ran !== 0)) return null; // (the lead, design/handed-instances.md) unless lean's fake ran nothing in this call: then a spy does the same
    const k = (seen.get(t.path) ?? 0) + 1; seen.set(t.path, k);
    if (faulted(t.path) && trace[j + 1]?.op === 'fault' && trace[j + 1].path === t.path) { calls.get(t.path).push({ args: t.args, threw: { $error: 'Error', message: `fault: ${t.path}` } }); continue; } // (lane hs-drive-args) the fake's seeded fault, the spy's throw
    const a = env.callAnswers?.get(`${t.path}()#${k}`);
    if (!a || a.wrote) return null;
    calls.get(t.path).push({ args: t.args, returned: render(a.value) });
  }
  return paths.map((p) => ({ path: p, calls: calls.get(p) }));
}

// `extra`: a test file read as the unit's PR-added test (new-tests.mjs): `allow` the test modules it may load, `globals`
// the runner's globals (describe, it, expect) set on the context, `modules` the runner's own modules ('vitest' and its kin)
// a package the loader answers with its own model (React and its JSX runtimes), never a handle (lane hs-newunit-world:
// no test mocks one in its place)
export const loaderModel = (specifier) => specifier === 'react' || /^react\/jsx(-dev)?-runtime$/.test(specifier);
const builtinItself = linkedItself; // (lane hs-builtin-class) a builtin specifier lean links as Node's own module (fakes/pure.mjs)
// (lane p-load-world, design/setup-settled.md) a setup file's work that resolves after its body ran (the rest of an async
// hook it hands the runner, `beforeAll(async () => { await init(); Element.prototype.animate = … })`, which lean's fake
// runs at the call) is the setup's, as its body is: the runner runs it before the test file's tests, under the proposed
// test as under every repository test. Before, the rest ran at the module's link, past the environment mark, so its
// requests were the module's own load (`loading: set global:Element.prototype.animate`) and closed the load stubs. The
// install's pending continuations settle in SETUP_TURNS turns before the mark is taken; work a timer arms stays armed.
// LEAN_BREAK=setup-settled: no turn, as before
const SETUP_TURNS = 8;
async function setupSettled(env) {
  if (broken('setup-settled') || !env.environmentDid?.setup?.size) return;
  for (let turn = 0; turn < SETUP_TURNS; turn++) await new Promise((r) => setImmediate(r));
}
// the compile of one module of a new unit's loads (loadCandidate's link): its text as the run reads it, emitted with the
// marks, probes and captures the loader's readers key on. `lookup(key, abs)`: a compiled module the parent made from the same
// inputs (lane m-speed, design/compiled-graph.md), else null
function compileText(abs, src, options, lookup = null) {
  const sf = ts.createSourceFile(abs, src, ts.ScriptTarget.Latest, true);
  // literal dynamic imports are checked even when their branch is not drawn; their modules are not evaluated here
  let commonjs = /\.c[jt]s$/.test(abs);
  function literals(n) {
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isPropertyAccessExpression(n.left)) {
      const owner = n.left.expression;
      if ((ts.isIdentifier(owner) && owner.text === 'exports') || (ts.isIdentifier(owner) && owner.text === 'module' && n.left.name.text === 'exports')) commonjs = true;
    }
    if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword && n.arguments.length && ts.isStringLiteralLike(n.arguments[0])) { try { resolveModule(n.arguments[0].text, abs, options); } catch (e) { if (!(e instanceof LoadFailure) || !lackingAnswered(e.worldKind)) throw e; } } // (lane w9cs) a module the world answers is no failure
    ts.forEachChild(n, literals);
  }
  literals(sf);
  // (lane hs-writer-marks, design/hs-writer-marks.md) a file of the program (a test module's is the runner's, not the
  // program's; a mutant, an export sibling or a wrapped target held as text is the program's) runs under the statement
  // marks lane B's loader gives it (run.mjs compileWithSites, patch.mjs statementMarks): the running statement is
  // `env.siteState.current` on the writer's draws too, so every rule keyed on it applies there (fake.mjs calledHere: a
  // member the statement calls is callable; the site of a request, of a thrown value).
  // LEAN_BREAK=hs-writer-marks: the branch probes alone, as before
  const marked = !plainEmit && !broken('hs-writer-marks') && !testModule(abs);
  // (lane hs-new-code) a file of the unit's bytes the PR's tests import in its place (the checkout's own file, aliases)
  // carries the unit's probes too, so a test's run names the unit's statements it completed
  const probed = !plainEmit && !!newProbes && (newProbes.abs === abs || !!newProbes.aliases?.has(abs));
  let stateName = probed ? newProbes.stateName : '__lean_site'; while (!probed && src.includes(stateName)) stateName += '_';
  // (lane m-speed, design/compiled-graph.md) the parent's compile of this file, when every input of the compile is the child's own
  const witnessLoad = realGraph() && !broken('load-time-world') && !plainEmit && !commonjs;
  const loadPlan = witnessLoad ? loadSites(sf, src, FREE_PASSES) : null;
  const graphKey = !probed && !loadPlan ? compileKey(abs, src, marked, stateName) : null;
  const stored = graphKey && lookup ? lookup(graphKey, abs) : null;
  if (stored) return stored;
  const tKey = graphKey && lookup && !broken('test-graph') ? testKey(graphKey, options) : null; // (lane m-merge-lean) the pair runs share the tests' graph
  if (tKey && testStore?.has(tKey)) { testGraphStats.taken++; return graphRevive(testStore.get(tKey), abs); }
  if (tKey) testGraphStats.compiled++;
  const names = [...new Set([...topLevelFunctions(sf).values()].map(u => u.className ?? u.name))].filter((name) => /^[A-Za-z_$][\w$]*$/.test(name)); // the module's own bindings: a callback or a literal member (`describe()#1`, `ops.add`) is reached through its holder, never by name
  const sites = [];
  const cb = plainEmit ? null : callbackCapture(sf, src); // (lane p-reach-load) the callback units' instances, captured as they are made
  const before = [...(loadPlan ? [loadPlan.marks] : []), ...(cb ? [cb.marks] : []), ...(marked ? [statementMarks(ts, abs, sites, stateName, probed && callbackResultsOn())] : []), ...(probed ? [branchMarks(newProbes.entry.table, newProbes.abs, newProbes.stateName, newProbes.entry.reach), ...(newProbes.entry.meets?.length && !broken('hs-member-search-meet-marks') ? [meetMarks(newProbes.entry.meets, newProbes.abs, newProbes.stateName)] : [])] : [])]; // the unit's marks in lane B's order (run.mjs compileWithSites): the statements, its branches, then (lane hs-member-search) its meet sites, so its draws and the search record the pairs its gates did not meet (searchMeets); LEAN_BREAK=hs-member-search-meet-marks: no meet ever recorded on the writer's path, as before
  const ranKeys = []; if (marked && !broken('hs-newunit-world3-ran-functions')) before.push(ranMarks(ranKeys, stateName, path.resolve(abs))); // (lane hs-newunit-world3 rule 7) the functions the run enters, marked last (on the original nodes)
  const fieldsDefine = broken('js-class-fields') ? undefined : fileClassFieldsDefine(abs); // (lane m-tail-proof, design/js-class-fields.md) the file's own class-field mode, as lane B's loader reads it (run.mjs compileWithSites)
  const emit = (module, fileName = abs) => { sites.length = 0; ranKeys.length = 0; return ts.transpileModule(src, { compilerOptions: { ...compile, module, ...(fieldsDefine === undefined ? {} : { useDefineForClassFields: fieldsDefine }) }, fileName, ...(before.length ? { transformers: { before } } : {}) }).outputText; };
  // (lane w9ea, design/w9ea-loader-failures.md) a file whose module format is CommonJS (moduleFormat: its extension,
  // else the nearest package.json `type`) and whose code uses the wrapper's names (`require`, `module.exports`,
  // `exports.x`) is read in its own format: TypeScript's CommonJS emit inside an ES module that links each literal
  // `require` as an import and exports `module.exports` (commonJsFacade). A file written as an ES module is emitted as
  // one whatever its extension, as the test runners emit it: a `.cts`/`.cjs` name is not handed to the emit, which
  // would make it CommonJS. LEAN_BREAK=w9ea-commonjs: every file emitted as ESM under its own name, so a `require`
  // fails the load (ASK(CommonJS wrapper): require is not defined), as before
  const facade = !broken('w9ea-commonjs') && moduleFormat(abs) === 'commonjs' && usesWrapper(sf);
  if (facade) commonjs = true;
  const resolveFile = (spec) => { try { const r = resolveModule(spec, abs, options); return r.file ?? (r.external ? installedAt(spec, abs) : null); } catch (e) { return e instanceof LoadFailure && lackingAnswered(e.worldKind) ? installedAt(spec, abs) : null; } }; // (lane w9ep) a package the loader answers as the world's resolves where it is installed (world.mjs installedAt)
  let js = facade ? commonJsFacade(emit(ts.ModuleKind.CommonJS), abs, resolveFile) : emit(compile.module, broken('w9ea-commonjs') ? abs : abs.replace(/\.c([jt]sx?)$/, '.$1'));
  // (lead, lane w9g17) a shebang line (`#!/usr/bin/env node`, a script's first line) is legal only as the very first
  // bytes: the preludes prepended below (the wrapper's names, the marks' state binding) would leave it mid-file, a syntax
  // error at module preparation (ASK: Invalid or unexpected token). Lane B's loader strips it (run.mjs); so does this one.
  // LEAN_BREAK=w9g17-shebang: kept, as before
  if (!broken('w9g17-shebang')) js = js.replace(/^#![^\n]*\n?/, '');
  const wrapper = wrapperPrelude(js, abs); if (wrapper) js = `${wrapper}\n${js}`; // (lane w9cs) __dirname and __filename, the loader's own, bound in a module loaded as ESM (world.mjs)
  // (lane hs-writer-marks) the marks' state is a binding of the module's own scope, read once from the sandbox's
  // global when the module evaluates, as lane B's wrapper hands it in as a parameter: a mark is a write of a local's
  // member, not a write through the context's global object (a loop of 1e8 turns: 0.6 s, against 11.6 s that way)
  if (marked) js = `const ${stateName} = globalThis.${stateName};\n${js}`;
  if (loadPlan?.locals.length) js = 'let ' + loadPlan.locals.join(', ') + ';\n' + js;
  if (cb) js = `const ${cb.name} = globalThis.${cb.name}[${JSON.stringify(path.resolve(abs))}];\n${js}`; // (lane p-reach-load) this module's own registry (callbackCapture)
  let unitSlot = '__lean_units'; while (src.includes(unitSlot)) unitSlot += '_';
  // a module whose top level awaits (a script that asks a server, then polls it): the harness reads its units while
  // the body waits at an await, as run.mjs's loader does (lane w9ab). The surface is a function declaration, which the
  // module holds from its link on, each unit a getter that reads its binding when picked (one still uninitialised reads
  // as undefined); `awaitFlag` is set just before the first top-level statement that awaits, so a rejection after it is
  // the body's reaction to what the world answered, never its load. LEAN_BREAK=await-units: the surface is a constant
  // written at the body's end, and the whole evaluation is awaited, as before
  const firstAwait = broken('await-units') ? null : topLevelAwait(ts.createSourceFile(abs, js, ts.ScriptTarget.Latest, true));
  let awaitFlag = null;
  if (firstAwait) { awaitFlag = `${unitSlot}_awaited`; js = `${js.slice(0, firstAwait)}${awaitFlag} = true; ${js.slice(firstAwait)}\nvar ${awaitFlag};\nexport function ${awaitFlag}_at() { return ${awaitFlag} === true; }\n`; }
  if (broken('await-units')) js += `\nexport const ${unitSlot} = {${names.map(name => `${JSON.stringify(name)}: typeof ${name} === 'undefined' ? undefined : ${name}`).join(',')}};\n`;
  else js += `\nexport function ${unitSlot}() { ${loadPlan ? 'if (arguments[0] === "load-world") return [' + loadPlan.sites.map(s => s.operation === 'named-import' ? '[]' : '[' + [s.binding, ...s.slots].join(',') + ']').join(',') + '];' : ''} const u = {}; ${names.map(name => `Object.defineProperty(u, ${JSON.stringify(name)}, { enumerable: true, configurable: true, get: () => { try { return typeof ${name} === 'undefined' ? undefined : ${name}; } catch (e) { return undefined; } } });`).join(' ')} return u; }\n`;
  // decorators are observed but cannot replace the code being checked
  js = js.replace(/var __decorate = \(this && this\.__decorate\) \|\| function \(decorators, target, key, desc\) \{[\s\S]*?\n\};/,
    'var __decorate = function (decorators, target, key, desc) { var c = arguments.length, r = c < 3 ? target : desc === null ? Object.getOwnPropertyDescriptor(target, key) : desc; for (var i = decorators.length - 1; i >= 0; i--) { var d = decorators[i]; if (d) { if (d.__isFake === true && typeof __lean_decorated === "function") __lean_decorated(d.__fakePath); try { c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key); } catch (e) { if (!(e && e.__isFake)) throw e; } } } return r; };');
  // (design/guard-targets.md) the class operands of the file's `instanceof` tests, read back after its evaluation (an
  // import's binding, a local class, a global) as the pair path's shim reads them. LEAN_BREAK=guard-instances: none
  const classSlot = `${unitSlot}_classes`, operands = broken('guard-instances') ? [] : classOperands(src);
  if (operands.length) js += commonjs ? `\nexports.${classSlot} = function () { const o = {}; ${operands.map((n) => `try { o[${JSON.stringify(n)}] = ${n}; } catch (e) {}`).join(' ')} return o; };\n`
    : `\nexport function ${classSlot}() { const o = {}; ${operands.map((n) => `try { o[${JSON.stringify(n)}] = ${n}; } catch (e) {}`).join(' ')} return o; }\n`;
  const compiled = { js, unitSlot, ...(loadPlan && !broken('await-units') ? { loadSites: loadPlan.sites } : {}), awaitFlag, commonjs, wrapper: !!wrapper, ...(operands.length ? { classSlot } : {}), ...(cb ? { callbacks: { name: cb.name, units: cb.units } } : {}), sf: ts.createSourceFile(abs, js, ts.ScriptTarget.Latest, true), ...(marked ? { marks: { src, sites, stateName, ranKeys } } : {}) };
  Object.defineProperty(compiled, 'graph', { value: { key: graphKey, facade, sf }, enumerable: false }); // (lane m-speed) the parent's walk reads the key, the format and the parse
  if (tKey && !facade && testFresh.length < TEST_GRAPH) testFresh.push([tKey, graphEntry(compiled)]); // (lane m-merge-lean) handed back to the parent
  return compiled;
}
// (lane m-speed, design/compiled-graph.md) the parent of a new unit's child (runNewInner) compiles the unit's module graph
// once per pull request worker: from the unit's file, every local module its literal specifiers resolve to (static
// imports and re-exports, literal `import()` and `require()`), compiled by compileText with no probes and no unit code
// run (nothing is evaluated: the walk reads the files' syntax). The compiled modules are written to one file the child
// may read (run.mjs workerReads); no child writes to it. A child takes a module from it only when the key of its own
// compile equals the stored one: the file, the text as the child reads it (its runner's reading of run-as-main guards
// included), the marks' flag and state name, the LEAN_BREAK list. A CommonJS facade (its requires resolved under the
// runner's aliases) and the unit's own probed file are never taken. LEAN_COMPILED_GRAPH_VERIFY=1: every module taken is
// compiled again and compared (graphStats.mismatches). LEAN_BREAK=compiled-graph: each child compiles its graph itself
const GRAPH_FILES = 6000; // the modules a walk compiles at most
export const graphStats = { taken: 0, compiled: 0, mismatches: 0 };
// (lane m-merge-lean, design/compiled-graph.md "The pair runs share the tests' graph") lane B's observation loads the PR's own
// test files through loadCandidate (observed.mjs observeCalls, new-tests.mjs runTests), in each pair run's worker: the unit's
// run and each hunk pair's, five workers on cline#14206 updateLocalProvider. A test config whose aliases, built from its own
// folder, map other workspace packages to their source makes that graph large (517 files), and each worker compiled every
// file of it again (2,277 compiles, 87 CPU s, 18 s a worker). Now a worker hands back the compiles it made with a lookup
// (testFresh: the graph's key and the loader's options, the entry as the compiled graph stores one) and its parent hands
// the next workers the file of them (run.mjs runPair, opts.testGraph): a module of the same key is revived, not compiled.
// Nothing is kept or written where no test file loads. LEAN_BREAK=test-graph: each worker compiles its tests' graph itself
const TEST_GRAPH = 6000; // the entries a worker hands back at most, as GRAPH_FILES bounds the parent's walk
let testStore = null; const testFresh = [];
export const testGraphStats = { taken: 0, compiled: 0 };
const testKey = (graphKey, options) => `${graphKey}:${createHash('sha256').update(JSON.stringify(options ?? null)).digest('hex').slice(0, 16)}`;
export function useTestGraph(file) { testStore = null; if (!file || broken('test-graph')) return; try { testStore = new Map(JSON.parse(fs.readFileSync(file, 'utf8'))); } catch { testStore = null; } }
export const takeTestGraph = () => testFresh.splice(0);
const compileKey = (abs, src, marked, stateName) => createHash('sha256').update(JSON.stringify([path.resolve(abs), src, marked, stateName, breakList().sort()])).digest('hex');
const graphEntry = (c) => ({ js: c.js, unitSlot: c.unitSlot, awaitFlag: c.awaitFlag, commonjs: c.commonjs, wrapper: c.wrapper, ...(c.callbacks ? { callbacks: c.callbacks } : {}), ...(c.marks ? { marks: { src: c.marks.src, sites: c.marks.sites.map((x) => ({ ...x, text: x.text })), stateName: c.marks.stateName, ranKeys: c.marks.ranKeys } } : {}) });
function graphRevive(e, abs) {
  const c = { js: e.js, unitSlot: e.unitSlot, awaitFlag: e.awaitFlag, commonjs: e.commonjs, wrapper: e.wrapper, ...(e.callbacks ? { callbacks: e.callbacks } : {}) };
  if (e.marks) c.marks = { src: e.marks.src, sites: e.marks.sites.map(({ text, ...x }) => Object.defineProperty(x, 'text', { value: text })), stateName: e.marks.stateName, ranKeys: e.marks.ranKeys };
  let sf = null; Object.defineProperty(c, 'sf', { get: () => (sf ??= ts.createSourceFile(abs, e.js, ts.ScriptTarget.Latest, true)), enumerable: true }); // parsed when a reader asks
  return c;
}
let graphStore = null, verifyOptions = null; // the child's: key -> entry, read once from the file its parent named; the options its verify compiles with
function graphLookup(key, abs) {
  const e = graphStore?.get(key); if (!e) { graphStats.compiled++; return null; }
  const c = graphRevive(e, abs); graphStats.taken++;
  if (process.env.LEAN_COMPILED_GRAPH_VERIFY === '1') { graphStore.delete(key); const src = c.marks?.src ?? null; graphStore.set(key, e); try { const fresh = src === null ? null : compileText(abs, src, verifyOptions); if (!fresh || JSON.stringify(graphEntry(fresh)) !== JSON.stringify(e)) graphStats.mismatches++; } catch { graphStats.mismatches++; } }
  return c;
}
const graphFiles = new Map(); // the parent's: `${file}\0${options}` -> the file it wrote
let graphDir = null;
const specifiersOf = (sf) => { const out = []; const walk = (n) => { if ((ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) && n.moduleSpecifier && ts.isStringLiteralLike(n.moduleSpecifier)) out.push(n.moduleSpecifier.text); else if (ts.isCallExpression(n) && n.arguments.length === 1 && ts.isStringLiteralLike(n.arguments[0]) && (n.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(n.expression) && n.expression.text === 'require'))) out.push(n.arguments[0].text); ts.forEachChild(n, walk); }; walk(sf); return out; };
export function compiledGraph(candidate, options) {
  if (broken('compiled-graph')) return null;
  const root = path.resolve(candidate), id = `${root}\0${JSON.stringify(options)}`;
  if (graphFiles.has(id)) return graphFiles.get(id);
  const entries = [], seen = new Set(), todo = [root];
  const probes = newProbes, reading = activeReading; newProbes = null; activeReading = null; // the parent's compile: no unit's probes, no runner's aliases
  try {
    while (todo.length && seen.size < GRAPH_FILES) {
      const abs = todo.pop(); if (seen.has(abs)) continue; seen.add(abs);
      if (!/\.[cm]?[jt]sx?$/.test(abs) || /\.d\.[cm]?ts$/.test(abs) || testModule(abs)) continue;
      let c; try { const src = asRunnerReads(flowStripped(fs.readFileSync(abs, 'utf8'), abs), abs, null, null); c = compileText(abs, src, options); } catch { continue; }
      if (c.graph.key && !c.graph.facade) entries.push([c.graph.key, graphEntry(c)]);
      for (const spec of specifiersOf(c.graph.sf)) { let r = null; try { r = resolveModule(spec, abs, options); } catch { r = null; } if (r?.file) todo.push(path.resolve(r.file)); }
    }
  } finally { newProbes = probes; activeReading = reading; }
  if (!entries.length) { graphFiles.set(id, null); return null; }
  try {
    if (!graphDir) { graphDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-graph-')); const dir = graphDir; process.once('exit', () => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* gone */ } }); } // removed when this process exits
    const file = path.join(graphDir, createHash('sha256').update(id).digest('hex').slice(0, 24) + '.json');
    fs.writeFileSync(file, JSON.stringify(entries));
    graphFiles.set(id, file); return file;
  } catch { graphFiles.set(id, null); return null; }
}
let fileGlobals = null; // (lane r3-entry) { file, globals }: the runner globals a collected test file's own evaluation reads
// (lane r3-round-trip) `extra.plain`: the files this load compiles are emitted as written, with none of lean's marks,
// probes or captures, so a written case can be run on the program alone (the writer's round trip)
let plainEmit = false;
import { drawSearch, drawnWords, moduleTexts } from './env-draw.mjs'; // (lane m-envload, design/env-draw.md)
export async function loadCandidate(file, env, options, ms, sources = new Map(), extra = {}) {
  const t0 = stageClock.on ? stageClock.now() : 0; // (design/stage-cpu.md) each load of the unit's module, counted
  try {
    if (!extra?.plain) return await loadCandidateMarked(file, env, options, ms, sources, extra);
    const was = plainEmit; plainEmit = true;
    try { return await loadCandidateMarked(file, env, options, ms, sources, extra); } finally { plainEmit = was; }
  } finally { if (stageClock.on) stageClock.loaded(stageClock.now() - t0); }
}
async function loadCandidateMarked(file, env, options, ms, sources = new Map(), extra = {}) {
  if (fileGlobals && !extra.globals && path.resolve(file) === fileGlobals.file) extra = { ...extra, globals: fileGlobals.globals };
  const host = sandbox(env, path.dirname(file));
  if (realGraph()) computingGlobals(host.ctx); // (m-hard-ask) the runtime's own computing globals
  if (options?.envDraws && !extra?.noDraw && !env.envDraws) env.envDraws = options.envDraws; // (lane m-envload) the values lean drew for a module whose load stopped without them; a test's own load (noDraw) sets its own
  if (!broken('env-unset-at-load')) env.envUnsetAbsent = true; // (m-hard-ask) a variable no test configuration defines is unset (fakes/process.mjs)
  activeSide = sideOf(path.resolve(file)); // (lane w9g11) the entry's side, for every link of this load
  env.projectRoot ??= projectRootOf(file); // (lane hs-load-files, design/hs-load-files.md) the repository whose files a load reads as they are (fakes/fs.mjs)
  // (lane w9cy) the environment of the unit's package, set up before its module links: the kind's host objects, the
  // runner's globals, the declared values, the setup files loaded (run.mjs sandbox installEnvironment); its aliases
  // resolve the imports below (resolveModule); the row of the run names it (runNew: new:environment)
  const traceStart = env.trace.length;
  { const wasLoading = env.loading, installed = !!env.environment; env.loading = true; try { activeReading = host.environment(path.resolve(file), virtualFiles.get(path.resolve(file)) ?? null); /* (lane hs-test-environment) a proposed test's docblock is in its text */ if (!installed) await setupSettled(env); } finally { env.loading = wasLoading; } lastEnvironment = { reading: activeReading, did: env.environmentDid }; }
  // (lane w9dj, design/w9dj-link-reads.md) the entries the environment's install made (the setup files the runner loads
  // before every test file, run.mjs installEnvironment) are the runner's: the module's load trace starts past them, and a
  // script's run (scriptCases) reads its own trace past them too (`environmentEntries`). The runner's own surface for the
  // readers (`runner`: new-tests.mjs ofRunner) is the globals the test configuration declares for it.
  // LEAN_BREAK=w9dj-environment-trace: the environment's entries stay on the trace, as before
  const environmentMark = broken('w9dj-environment-trace') ? traceStart : env.trace.length;
  const runner = { globals: new Set(activeReading?.globals?.runner ?? []) };
  const ctxGlobal = vm.runInContext('globalThis', host.ctx);
  const callbackRegistry = {}; // (lane p-reach-load) each module's callback registry by its file (callbackCapture)
  if (newProbes) ctxGlobal[newProbes.stateName] = env.siteState; // the probes' state (new-unit tests)
  if (!broken('hs-newunit-world4-decorators')) { const decorated = (env.decorated ??= new Set()); Object.defineProperty(ctxGlobal, '__lean_decorated', { value: (p) => { if (typeof p === 'string') decorated.add(p); }, enumerable: false, configurable: true, writable: true }); } // (lane hs-newunit-world4) the fakes lean's __decorate applied (loadReads)
  if (extra.globals) { const g = vm.runInContext('globalThis', host.ctx); for (const [k, v] of Object.entries(extra.globals)) g[k] = v; }
  extra.onContext?.(vm.runInContext('globalThis', host.ctx)); // (lane w9al) a proposed test's stubs set the unit's globals (new-tests.mjs makeMocks)
  const installedEdges = new WeakMap();
  const cache = new Map(), fakeNames = new Set(), edges = [], absentExports = new Map(); // absentExports: absentExport
  const syntheticBindings = new Map();
  const links = new Map(); // (lane w9cq) each package lean linked: the names its importers bind from it (a module stub exports them)
  const kinds = new Map(); // (lane w9cs) each module lean faked: its provenance kind (world.mjs moduleKind, lackingKind)
  extra.onReset?.(() => { for (const k of [...cache.keys()]) if (k !== path.resolve(file)) cache.delete(k); }); // (lane w9bg) a test's `vi.resetModules()`: every module but the test's own evaluates afresh when next imported
  // (lane m-hard-ask, design/new-unit-installed.md) a declared package the repository installed is its own code on the
  // new-unit path: fakes/lib/installed.mjs installedModule, under its own admission (the install resolves from the unit's
  // package to a file under node_modules, every file the load reaches is CommonJS, no native addon, no package of the
  // rendering protocol, within its caps, a load that does not throw; every core module the package requires is lean's
  // world but those that only compute). The pair path keeps that reading behind LEAN_INSTALLED_PACKAGES (a package call
  // there leaves the compared trace); a new unit has no parent to compare, so its run reads the install whenever the
  // install admits the package. A package so loaded is no fake (realNames, never fakeNames): the reach reads its bindings
  // as the package's own values, and the writer stubs no module for it (the test imports the real package).
  // LEAN_BREAK=new-unit-installed: every declared package is the recording fake, as before
  const realNames = new Set();
  // (design/new-unit-installed.md) the package is resolved from the importing file's own package folder (the nearest
  // folder above it with a package.json), as Node resolves it: an import inside a workspace
  // package's source finds that package's dependencies, not only the unit's package's
  const ownRoot = (from) => { if (!from || typeof from !== 'string' || !path.isAbsolute(from)) return env.packageRoot; for (let dir = path.dirname(path.resolve(from)); ; dir = path.dirname(dir)) { if (fs.existsSync(path.join(dir, 'package.json'))) return dir; if (path.dirname(dir) === dir) return env.packageRoot; } };
  function installedReal(specifier, names, from = null, runtime = false) {
    if (realGraph() && loaderModel(specifier)) realHeldWhy.set(specifier, 'lean\'s own model answers it (the rendering protocol)');
    if ((!realGraph() && !runtime) || loaderModel(specifier) || !env.ctx || !env.packageRoot) return null;
    const missKey = `${specifier}\0${ownRoot(from)}`; if (installedMisses.has(missKey)) return null; // asked once per package folder in the run
    const was = process.env.LEAN_INSTALLED_PACKAGES, rootWas = env.packageRoot;
    let value = null;
    try { process.env.LEAN_INSTALLED_PACKAGES = '1'; env.packageRoot = ownRoot(from); value = installedModule(env, specifier); } finally { env.packageRoot = rootWas; if (was === undefined) delete process.env.LEAN_INSTALLED_PACKAGES; else process.env.LEAN_INSTALLED_PACKAGES = was; }
    if (value === null || value === undefined) { realHeldWhy.set(specifier, env.installedWhy?.get(specifier) ?? 'the install gave no value for it'); installedMisses.add(missKey); return null; }
    realNames.add(specifier); kinds.set(specifier, 'installed'); notePackageClasses(value);
    noteWorld(env, 'package', specifier, 'load', 'installed');
    const def = value && typeof value === 'object' && value.__esModule && 'default' in value ? value.default : value;
    let own = []; try { own = value && (typeof value === 'object' || typeof value === 'function') ? Object.keys(value).filter((k) => /^[A-Za-z_$][\w$]*$/.test(k)) : []; } catch { own = []; }
    const keys = [...new Set(['default', ...names, ...own])];
    const syn = new vm.SyntheticModule(keys, function () { for (const key of keys) this.setExport(key, key === 'default' ? def : value?.[key]); }, { context: host.ctx, identifier: specifier });
    if (env.installedState?.trackLoadWorld) syn.leanInstallEntry = env.installedState.lastEntry;
    syn.leanValue = value; // what a require of it answers (modelledModule)
    return syn;
  }
  // (lane m-hard-ask, design/new-unit-installed.md) an installed package that is an ES module: its files are linked by the
  // loader as the repository's own ES modules are (vm.SourceTextModule in this load's context), its specifiers resolved
  // by the package's exports map with the `import` condition (then `module`, `node`, `default`; `module`, then `main`,
  // without a map), a CommonJS dependency through installedReal, a computing core module as itself. Admission as for
  // CommonJS: the file under node_modules, the size caps; a module with top-level await, an import of another core
  // module, a native addon or an `#imports` specifier refuses the package (its fake, named in `installedEsmRefused`).
  // A load that throws with such a package linked retries with it a fake (linkedUsed, as a workspace source)
  const ESM_CONDITIONS = ['import', 'module', 'node', 'default'];
  const ESM_CORE = new Set(['events', 'util', 'util/types', 'querystring', 'string_decoder', 'assert', 'assert/strict', 'punycode', 'path', 'path/posix', 'url', 'buffer', 'stream', 'stream/web']);
  const esmModules = new Map();
  const esmState = { files: 0, bytes: 0 };
  class EsmRefused extends Error {}
  const pickExports = (x, depth = 0) => { if (depth > 8 || x == null) return null; if (typeof x === 'string') return x; if (Array.isArray(x)) { for (const y of x) { const r = pickExports(y, depth + 1); if (r) return r; } return null; } if (typeof x === 'object') { for (const c of ESM_CONDITIONS) if (Object.hasOwn(x, c)) { const r = pickExports(x[c], depth + 1); if (r) return r; } } return null; };
  const withExtension = (f) => { for (const c of [f, `${f}.mjs`, `${f}.js`, path.join(f, 'index.mjs'), path.join(f, 'index.js')]) { try { if (fs.statSync(c).isFile()) return c; } catch { /* not this one */ } } return null; };
  // (m-hard-ask, design/component-source.md) `#x` from a file of an installed package: the nearest package.json above the
  // file is its package; its `imports` key equal to the specifier, or a key with one `*` that matches it, names the target
  function installedSubpath(spec, fromFile) {
    for (let dir = path.dirname(path.resolve(fromFile)); ; dir = path.dirname(dir)) {
      let pkg = null; try { pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')); } catch { pkg = null; }
      if (pkg) {
        const map = pkg.imports && typeof pkg.imports === 'object' ? pkg.imports : null; if (!map) return null;
        let target = Object.hasOwn(map, spec) ? map[spec] : null;
        if (target === null) for (const [k, v] of Object.entries(map)) { const i = k.indexOf('*'); if (i < 0 || k.indexOf('*', i + 1) >= 0) continue; const pre = k.slice(0, i), post = k.slice(i + 1); if (spec.startsWith(pre) && spec.endsWith(post) && spec.length >= k.length - 1) { const star = spec.slice(pre.length, spec.length - post.length); const t = pickExports(v); target = typeof t === 'string' ? t.replace('*', star) : null; break; } }
        const rel = typeof target === 'string' ? target : pickExports(target);
        if (typeof rel !== 'string' || !rel.startsWith('./')) return null;
        return withExtension(path.resolve(dir, rel));
      }
      if (path.dirname(dir) === dir) return null;
    }
  }
  function resolveInstalled(spec, fromFile) {
    const m = /^((?:@[^/]+\/)?[^/]+)(?:\/(.*))?$/.exec(spec); if (!m) return null;
    const [, name, sub] = m;
    for (let dir = path.dirname(path.resolve(fromFile)); ; dir = path.dirname(dir)) {
      const pdir = path.join(dir, 'node_modules', name);
      let pkg = null; try { pkg = JSON.parse(fs.readFileSync(path.join(pdir, 'package.json'), 'utf8')); } catch { pkg = null; }
      if (pkg) {
        let rel = null;
        if (pkg.exports !== undefined) { const ex = typeof pkg.exports === 'string' || Array.isArray(pkg.exports) || !Object.keys(pkg.exports).some((k) => k.startsWith('.')) ? { '.': pkg.exports } : pkg.exports; rel = pickExports(ex[sub ? `./${sub}` : '.']); if (!rel) return null; }
        else rel = sub ? `./${sub}` : (pkg.module ?? pkg.main ?? './index.js');
        const f = withExtension(path.resolve(pdir, rel)); if (!f) return null;
        try { return fs.realpathSync(f); } catch { return f; }
      }
      if (path.dirname(dir) === dir) return null;
    }
  }
  const esmFile = (f) => /\.mjs$/.test(f) || (/\.js$/.test(f) && packageType(path.dirname(f)) === 'module');
  function installedEsm(file) {
    if (esmModules.has(file)) return esmModules.get(file);
    if (!/[\\/]node_modules[\\/]/.test(file)) throw new EsmRefused(`${file} is not installed`);
    const text = esmTexts.get(file) ?? fs.readFileSync(file, 'utf8'); esmTexts.set(file, text); // the install is a fixed input of the run: read once per process
    esmState.files++; esmState.bytes += text.length;
    if (esmState.files > 1500 || esmState.bytes > 24 * 1024 * 1024) throw new EsmRefused('the ES module load reaches more than 1500 files or 24 MB');
    const code = esmCode.get(file); // (m-hard-ask) V8's compiled code of the file from its first load in this process: each load evaluates it in its own context, only the compile is not repeated
    const mod = new vm.SourceTextModule(text.replace(/^#!.*/, ''), { ...(code ? { cachedData: code } : {}), context: host.ctx, identifier: file, initializeImportMeta(meta) { meta.url = pathToFileURL(file).href; }, importModuleDynamically() { throw new EsmRefused(`a dynamic import in ${path.basename(file)}`); } });
    if (typeof mod.hasTopLevelAwait === 'function' && mod.hasTopLevelAwait()) throw new EsmRefused(`top-level await in ${path.basename(file)}`);
    { const at = outsideAtLoad(text, file); if (at) throw new EsmRefused(`it reads ${at} at load (${HOST_GLOBALS_OUT.get(at)})`); }
    mod.leanInstalledEsm = true;
    if (!code && !broken('installed-esm-code-cache')) { try { esmCode.set(file, mod.createCachedData()); } catch { /* no cache for this one */ } }
    esmModules.set(file, mod);
    return mod;
  }
  function linkInstalled(specifier, referencing) {
    // (m-hard-ask, design/component-source.md) resolved from the module's real path, as Node resolves it (a package of a
    // store reaches its dependencies beside it). LEAN_BREAK=component-source: from the path it was reached by, as before
    const from = broken('component-source') ? referencing.identifier : (() => { try { return fs.realpathSync(referencing.identifier); } catch { return referencing.identifier; } })();
    if (specifier.startsWith('#')) { // (m-hard-ask, design/component-source.md) the package's own imports map, as Node reads it; LEAN_BREAK=component-source: refused, as before
      const f = broken('component-source') ? null : installedSubpath(specifier, from);
      if (f && esmFile(f)) return installedEsm(f);
      throw new EsmRefused(`an #imports specifier in ${path.basename(from)}`);
    }
    if (specifier.startsWith('.') || path.isAbsolute(specifier)) { const f = withExtension(path.resolve(path.dirname(from), specifier)); if (!f) throw new EsmRefused(`${specifier} from ${path.basename(from)} not found`); if (esmFile(f)) return installedEsm(f); throw new EsmRefused(`a relative CommonJS file ${path.basename(f)}`); }
    const core = specifier.startsWith('node:') ? specifier.slice(5) : specifier;
    if (core === 'module') return modelledModule(from);
    if (isBuiltin(specifier)) { if (!ESM_CORE.has(core)) throw new EsmRefused(`it imports node:${core}`); const value = createRequire(import.meta.url)(`node:${core}`); const keys = [...new Set(['default', ...Object.keys(value).filter((k) => /^[A-Za-z_$][\w$]*$/.test(k))])]; return new vm.SyntheticModule(keys, function () { for (const k of keys) this.setExport(k, k === 'default' ? value : value[k]); }, { context: host.ctx, identifier: `node:${core}` }); }
    const f = resolveInstalled(specifier, from);
    if (f && esmFile(f)) return installedEsm(f);
    const real = installedReal(specifier, [], from, true); // (m-hard-ask, design/component-source.md) a package linked real links its own dependencies real
    if (real) return real;
    throw new EsmRefused(`${specifier} (from ${path.basename(from)}) is not admitted`);
  }
  // (design/new-unit-installed.md) node:module for an installed package: createRequire is modelled, not Node's. A require
  // made through it resolves as an import from that file does and passes the same admission: a bare package through
  // installedReal (from the file's own package folder); a path, require.cache, resolve with a paths option, register,
  // Module._load and the rest are not given (a throw, named, which keeps the package a fake). The install is a fixed
  // input of the run, so reading it is no world read
  function modelledModule(from) {
    const modelCreateRequire = (where) => {
      let file = from; try { file = typeof where === 'string' && where.startsWith('file:') ? fileURLToPath(where) : typeof where === 'string' ? where : where?.href ? fileURLToPath(where.href) : from; } catch { file = from; }
      if (!/[\\/]node_modules[\\/]/.test(path.resolve(file))) throw new Error(`lean: createRequire outside the install (${path.basename(String(file))})`);
      const req = (spec) => {
        if (typeof spec !== 'string' || spec.startsWith('.') || path.isAbsolute(spec)) throw new Error(`lean: a require of a path through createRequire (${String(spec).slice(0, 60)})`);
        const core = spec.startsWith('node:') ? spec.slice(5) : spec;
        if (isBuiltin(spec)) { if (!ESM_CORE.has(core)) throw new Error(`lean: a require of node:${core} through createRequire`); return createRequire_(import.meta.url)(`node:${core}`); }
        const m = installedReal(spec, [], file, true); if (!m) throw new Error(`lean: ${spec} through createRequire is not admitted`);
        return m.leanValue;
      };
      req.resolve = (spec, opts) => { if (opts) throw new Error('lean: require.resolve with options'); const f = resolveInstalled(spec, file); if (!f) throw new Error(`lean: ${spec} not found`); return f; };
      return req;
    };
    const value = { createRequire: modelCreateRequire, isBuiltin, builtinModules: [...ESM_CORE] };
    return new vm.SyntheticModule(['default', 'createRequire', 'isBuiltin', 'builtinModules'], function () { this.setExport('default', value); this.setExport('createRequire', modelCreateRequire); this.setExport('isBuiltin', isBuiltin); this.setExport('builtinModules', value.builtinModules); }, { context: host.ctx, identifier: 'node:module' });
  }
  const installedEsmRefused = new Map();
  function installedEsmEntry(specifier, from, runtime = false) {
    if ((!realGraph() && !runtime) || loaderModel(specifier) || !env.ctx || !from || linkedRefused.has(specifier)) return null;
    const f = resolveInstalled(specifier, from);
    if (!f || !esmFile(f)) return null;
    // the package's whole static graph is resolved now: one module of it that refuses keeps this package a fake, and
    // nothing else (a refusal found while the loader links would fail the load and turn every linked source into a fake)
    const prelink = (mod, seen) => { if (seen.has(mod)) return; seen.add(mod); if (!mod.leanInstalledEsm) return; for (const sp of mod.dependencySpecifiers ?? []) prelink(linkInstalled(sp, mod), seen); };
    try { const mod = installedEsm(f); prelink(mod, new Set()); linkedUsed.set(specifier, packageDirOf(f)); realNames.add(specifier); kinds.set(specifier, 'installed'); noteWorld(env, 'package', specifier, 'load', 'installed'); return mod; }
    catch (e) { if (!(e instanceof EsmRefused)) throw e; installedEsmRefused.set(specifier, e.message); realHeldWhy.set(specifier, `its ES module graph was refused: ${e.message}`); return null; }
  }
  // external modules keep the recording fakes and React protocol of paired execution
  function fake(specifier, names, kind = null) {
    fakeNames.add(specifier);
    kind ??= moduleKind(specifier, { declared: true }); kinds.set(specifier, kind);
    if (realGraph() && kind !== 'builtin') realHeldSeen.set(specifier, kind); // (why a package stays a stand-in)
    noteWorld(env, kind, specifier, 'load', kind === 'builtin' && BUILTIN_MODELLED.has(specifier.startsWith('node:') ? specifier : `node:${specifier}`) ? 'model' : 'handle'); // (lane w9cs) the record's row
    const value = loaderModel(specifier) ? (specifier === 'react' ? host.react : host.jsxRuntime) : env.module(specifier);
    const keys = [...new Set(['default', ...names])];
    // (lane w9dj, design/w9dj-link-reads.md) the exports read here are the linker's reads, one set per importer: marked `link` on the trace
    // (fake.mjs record), so no reader tells them from the program's by their position. LEAN_BREAK=w9dj-link-reads: unmarked, as before
    const mod = new vm.SyntheticModule(keys, function () { const was = env.linking; env.linking = !broken('w9dj-link-reads'); try { for (const key of keys) this.setExport(key, key === 'default' ? value : value[key]); } finally { env.linking = was; } }, { context: host.ctx, identifier: `fake:${specifier}` });
    if (kind === 'package' && !broken('import-value-replay')) syntheticBindings.set(specifier, mod);
    return mod;
  }
  function moduleFor(abs) {
    abs = path.resolve(abs);
    // under a test file's load (`extra.allow`) only another test file is refused; a unit's own reach refuses every module
    // of a test folder, as before. LEAN_BREAK=w9ea-test-helper: a test's helper under its test folder is refused too
    const refusedTest = (extra.allow || helperReach) && !broken('w9ea-test-helper') ? testFile(abs) : testModule(abs); // (lane p-reach-load) a helper's own reach as a test's
    if (refusedTest && !extra.allow?.has(abs)) throw new LoadFailure(new Error(`test module: ${path.relative(path.dirname(path.resolve(file)), abs) || abs}`), { phase: 'scope', environmentClass: 'test module' }); // named from the loaded file's folder: a record's reason (cut at 200) keeps the module's own name, not a run folder's
    if (cache.has(abs)) return cache.get(abs);
    if (/\.json$/.test(abs)) {
      const value = JSON.parse(fs.readFileSync(abs, 'utf8'));
      // (lane hs-cov-load, design/hs-cov-load.md rule J) a JSON module's top-level keys are named exports too, as the test
      // runners (vite's JSON plugin, jest's and TypeScript's CommonJS interop) give them: `import { version } from
      // './package.json'`. LEAN_BREAK=hs-json-named: the default export only, as before (`does not provide an export named`)
      const named = !broken('hs-json-named') && value && typeof value === 'object' && !Array.isArray(value) ? Object.keys(value).filter((k) => k !== 'default' && /^[A-Za-z_$][\w$]*$/.test(k)) : [];
      const mod = new vm.SyntheticModule(['default', ...named], function () { this.setExport('default', value); for (const k of named) this.setExport(k, value[k]); }, { context: host.ctx, identifier: abs });
      cache.set(abs, mod); return mod;
    }
    const sourceKey = plainEmit ? `plain:${abs}` : abs; // (lane r3-round-trip) the plain emit is cached apart from the marked one
    let compiled = sources.get(sourceKey);
    if (!compiled) {
      const src = asRunnerReads(flowStripped(sourceText(abs), abs), abs, activeReading, virtualFiles.has(abs) ? null : env.environmentDid); // (lane w9dl) a run-as-main guard is false under the runner the environment states (exec/entry-guard.mjs); (lane w9ea) a Flow file's annotations TypeScript rejects are blanked (exec/flow-syntax.mjs)
      compiled = compileText(abs, src, options, virtualFiles.has(abs) || broken('compiled-graph') ? null : graphLookup);
      sources.set(sourceKey, compiled);
    }
    const callbacks = compiled.callbacks ? { units: new Map(compiled.callbacks.units.map((u) => [u.name, { inBody: u.inBody, instances: [] }])), capture(name, fn) { callbacks.units.get(name)?.instances.push(fn); return fn; } } : null;
    if (callbacks) { callbackRegistry[path.resolve(abs)] = callbacks; ctxGlobal[compiled.callbacks.name] = callbackRegistry; } // assigned, never read first: the sandbox answers a name it lacks with a handle
    if (env.siteState && !broken('unloaded-bodies')) (env.siteState.linked ??= new Set()).add(path.resolve(abs)); // (design/unloaded-bodies.md) every program file this env's loader evaluated, marked or not
    if (compiled.marks) { noteSource(abs, compiled.marks.src); env.siteState.files[abs] = compiled.marks.sites; ctxGlobal[compiled.marks.stateName] = env.siteState; if (compiled.marks.ranKeys?.length) { env.siteState.ran ??= new Set(); (env.siteState.fnKeys ??= new Map()).set(path.resolve(abs), new Set(compiled.marks.ranKeys)); } } // the marks' state on this load's sandbox; the members each statement calls (called.mjs)
    if (compiled.wrapper) noteWorld(env, 'loader', '__dirname', 'load', 'repository');
    noteGuards(abs, activeReading, virtualFiles.has(abs) ? null : env.environmentDid); // (lane w9dl) a compiled file's guards on this load's record
    const absent = absentExports.get(path.resolve(abs)); // (lane p-reach-load) the names its importers bind that it lacks, under a runner that links by property
    const leanJs = absent ? `${compiled.js}\n${[...absent].map((n) => `export var ${n};`).join('\n')}\n` : compiled.js;
    const mod = new vm.SourceTextModule(leanJs, {
      context: host.ctx, identifier: abs, ...(absent ? {} : codeCacheOf(compiled)), // (lane hs-pre-unit) V8's code cache of the module's text from its first load
      initializeImportMeta(meta) {
        meta.url = pathToFileURL(abs).href;
        if (!broken('hs-meta-paths')) { meta.filename = abs; meta.dirname = path.dirname(abs); } // (lane hs-cov-load, design/hs-cov-load.md rule M) the file's path and folder, as Node (20.11 on) and the test runners give a file module
        const runnerEnv = metaEnvOf(activeReading, ctxGlobal); // (lane p-reach-load) the runner's import.meta.env, where it has one
        Object.defineProperty(meta, 'env', { get() { if (runnerEnv) return runnerEnv; throw new LoadFailure(new Error(`import.meta.env is build-injected in ${abs}`), { environmentClass: 'build-injected env' }); } });
      },
      async importModuleDynamically(specifier) {
        if (env.loading) env.dynamicAtLoad = (env.dynamicAtLoad ?? 0) + 1; else env.dynamicCalls = (env.dynamicCalls ?? 0) + 1; // (lane hs-newunit-world3) a dynamic import that ran, at load or in the call (callHits, withDriveReach)
        const dep = await link(specifier, mod);
        if (dep.status === 'unlinked') await dep.link(link);
        // (lane hs-load-files, design/hs-load-files.md) under the runner's model (`extra.modules`: a test file's run) a module
        // the test imports in a hook or a case, evaluated now for the first time, loads: the unit imported in the test's first
        // hook (new-test.mjs loadLines) loads as lean's own run loaded it, its reads of the project's files and of the
        // install's answered as they were then. LEAN_BREAK=hs-load-files-hook-load: evaluated as a call's, as before
        const asLoad = !!extra.modules && !env.loading && dep.status === 'linked' && !broken('hs-load-files-hook-load');
        if (asLoad) env.loading = true;
        try { if (dep.status === 'linked') await evaluateBounded(dep, ms); } finally { if (asLoad) env.loading = false; }
        return dep;
      },
    });
    mod.leanLoadSites = compiled.loadSites;
    mod.leanCallbacks = callbacks; Object.defineProperty(mod, 'leanSource', { get: () => compiled.sf, configurable: true, enumerable: true }); mod.leanUnitSlot = compiled.unitSlot; mod.leanAwaitFlag = compiled.awaitFlag; mod.leanCommonJs = compiled.commonjs; if (!absent) keepCodeCache(compiled, mod);
    mod.leanJs = leanJs; // (m-hard-ask) the module's text, as Function.prototype.toString reads its functions (caseRecord)
    cache.set(abs, mod); return mod;
  }
  async function link(specifier, referencing) {
    if (referencing?.leanInstalledEsm) { try { return linkInstalled(specifier, referencing); } catch (e) { if (e instanceof EsmRefused) throw new LoadFailure(e, { phase: 'link', environmentClass: 'installed ES module' }); throw e; } } // (m-hard-ask) an installed ES package's own imports
    if (extra.modules && Object.hasOwn(extra.modules, specifier)) {
      const value = extra.modules[specifier];
      // (lane hs-builtin-class, design/hs-builtin-class.md) a test's mock of a builtin lean links as Node's own: a pure name
      // the mock does not state is the original's, Node's own value, as in lean's run (the stub lays its names over the
      // original: new-test.mjs handleStub); a world member, and a pure call handed a value of the world, the mock's.
      // LEAN_BREAK=hs-builtin-class: the mock's names alone, as before
      const own = builtinItself(specifier) ? linkPure(specifier, () => value) : null, stated = new Set(Object.keys(value));
      const bound = own ? importedNames(referencing.leanSource, specifier).filter((n) => !stated.has(n) && pureMember(specifier, n)) : [];
      const keys0 = new Set(['default', ...stated, ...bound]);
      const gaps = new Map(extra.unstated ? importedNames(referencing.leanSource, specifier).filter((n) => !keys0.has(n)).map((n) => [n, extra.originalMember?.(specifier)?.(n) ?? extra.unstated(specifier, n)]) : []); // (the lead, design/runner-surface.md) a bound name the stand-in does not state: its use states the gap // (lane m-mock-factory) a mock holding the whole original it read: the original's name
      const keys = [...keys0, ...gaps.keys()];
      // (lane hs-newunit-world2, design/hs-newunit-world2.md) and through the mock's default (`net.isIP` of `import net from
      // 'node:net'`): a member pure on every call the mock does not state is Node's own there too, as the test's text reads the
      // runner's original (new-test.mjs viaDefault). LEAN_BREAK=hs-newunit-world2-default: the mock's default alone, as before
      const pures = own ? new Set(ownNames(specifier).filter((n) => !stated.has(n))) : new Set(), byDefault = value.default ?? value;
      const dflt = pures.size && byDefault && (typeof byDefault === 'object' || typeof byDefault === 'function') ? new Proxy(byDefault, { get: (t, k, r) => (typeof k === 'string' && pures.has(k) ? own.get(k) : Reflect.get(t, k, r)) }) : byDefault;
      return new vm.SyntheticModule(keys, function () { for (const key of keys) this.setExport(key, key === 'default' ? dflt : gaps.has(key) ? gaps.get(key) : own && !stated.has(key) ? own.get(key) : value[key]); }, { context: host.ctx, identifier: `runner:${specifier}` });
    }
    let resolved;
    try { resolved = resolveModule(specifier, referencing.identifier, options); }
    catch (e) { // (lane w9cs) a module the checkout lacks that is the world's (a build's output, an asset, a package no manifest declares): a handle, as a declared package is, never a load failure; a relative file no build writes stays the repository's own linkage
      if (!(e instanceof LoadFailure) || !lackingAnswered(e.worldKind)) throw e;
      resolved = { external: specifier, kind: e.worldKind };
    }
    if (resolved.file && activeSide && path.resolve(resolved.file) === activeSide.real) resolved = { ...resolved, file: activeSide.copy }; // (lane w9g11) a cycle back to the entry's module reads the entry's copy
    if (resolved.file && !assetModule(resolved.file)) {
      const dependency = moduleFor(resolved.file);
      if (!inOriginal && originalFiles.has(path.resolve(resolved.file))) metUnmocked.add(path.resolve(resolved.file)); // (lane m-mock-factory) an importer the module mocks did not cover
      edges.push({ kind: 'missing named export', from: referencing.identifier, specifier, target: resolved.file, local: true, ...(dependency.leanCommonJs ? { commonjs: true } : {}) });
      return dependency;
    }
    const names = []; let whole = false; const spaces = new Set(); // the identifiers bound to the module itself (`import * as fs`, `import fs from`, `export * as ns`)
    for (const st of referencing.leanSource?.statements ?? []) {
      if (!st.moduleSpecifier || st.moduleSpecifier.text !== specifier) continue;
      const bindings = st.importClause?.namedBindings ?? st.exportClause;
      if (bindings && (ts.isNamedImports(bindings) || ts.isNamedExports(bindings))) for (const b of bindings.elements) names.push((b.propertyName ?? b.name).text);
      if (bindings && ts.isNamespaceImport(bindings)) { whole = true; spaces.add(bindings.name.text); }
      if (bindings && ts.isNamespaceExport(bindings)) whole = true;
      if (st.importClause?.name) spaces.add(st.importClause.name.text);
    }
    // (lane w9cs) the members the file reads on the module's own identifiers (`fs.readFileSync`, `const { join } = path`):
    // the synthetic module's exports, each read once at link. Before, every property name of the whole file was an
    // export of every faked module it imports, and each was a request on the trace at link (`get module:node:path.push`,
    // `.map`, `.trim`): a graph of a hundred modules spent the 20000-operation budget before any unit ran
    const walk = n => {
      if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression) && spaces.has(n.expression.text)) names.push(n.name.text);
      if (ts.isElementAccessExpression(n) && ts.isIdentifier(n.expression) && spaces.has(n.expression.text) && ts.isStringLiteralLike(n.argumentExpression)) names.push(n.argumentExpression.text);
      if (ts.isObjectBindingPattern(n) && n.parent && ts.isVariableDeclaration(n.parent) && n.parent.initializer && ts.isIdentifier(n.parent.initializer) && spaces.has(n.parent.initializer.text)) for (const binding of n.elements) {
        const key = binding.propertyName ?? binding.name;
        if (!binding.dotDotDotToken && (ts.isIdentifier(key) || ts.isStringLiteralLike(key))) names.push(key.text);
      }
      ts.forEachChild(n, walk);
    };
    // (lane w9cs2) a dynamic import's namespace is the module's exports as a static one is: what the file reads of it is
    // an export (dynamicReads); a namespace it lets go is read where lean cannot follow, so every member name the file
    // reads is one, the rule every faked module had before w9cs narrowed it to the module's own identifiers
    const dynamic = referencing.leanSource && !broken('w9cs2-dynamic-reads') ? dynamicReads(referencing.leanSource, specifier) : null;
    if (dynamic) { names.push(...dynamic.names); for (const s of dynamic.spaces) { spaces.add(s); whole = true; } }
    const bound = names.length; // the names bound by import or export; a namespace import reads any member below
    if (referencing.leanSource && spaces.size) walk(referencing.leanSource);
    { const set = links.get(specifier) ?? new Set(); links.set(specifier, set); for (const n of whole ? names : names.slice(0, bound)) if (/^[A-Za-z_$][\w$]*$/.test(n) && n !== 'default') set.add(n); }
    if (dynamic?.open) names.push(...memberNames(referencing.leanSource));
    if (resolved.external && !resolved.kind && builtinItself(specifier)) return itself(specifier, names);
    if (!resolved.kind) { const runtime = compilerOnly(specifier, referencing.leanSource?.text ?? null); const real = installedReal(specifier, names, referencing.identifier, runtime) ?? installedEsmEntry(specifier, referencing.identifier, runtime); if (real) {
      if (referencing.leanLoadSites && real instanceof vm.SyntheticModule) {
        if (!installedEdges.has(referencing)) installedEdges.set(referencing, new Map());
        installedEdges.get(referencing).set(specifier, real);
      }
      return real;
    } } // (m-hard-ask, design/component-source.md) runtime: the compiler's runtime, real in every attempt // (design/new-unit-installed.md)
    return fake(specifier, names, resolved.kind ?? null);
  }
  // (lane hs-builtin-class, design/hs-builtin-class.md) a builtin of Node whose members touch no world (fakes/pure.mjs) is
  // linked as Node's own module: its pure members are Node's values (a class extended at load is the real class), each of
  // its other members, and a call of a pure one that is not pure by its arguments or that is handed a value of lean's
  // world, the module's handle as before (the module then a faked one: `world`). One linking per load, so the default and
  // a named export are one value in every importer. LEAN_BREAK=hs-builtin-class: every builtin a model or a handle, as before
  const itselfLinks = new Map(); // by the specifier as imported: `events` and `node:events` keep their own handles, as before
  function itself(specifier, names) {
    const key = specifier.replace(/^node:/, '');
    let linked = itselfLinks.get(specifier);
    if (!linked) {
      let handle = null;
      const world = () => { if (!handle) { fakeNames.add(specifier); kinds.set(specifier, 'builtin'); noteWorld(env, 'builtin', specifier, 'load', BUILTIN_MODELLED.has(specifier.startsWith('node:') ? specifier : `node:${specifier}`) ? 'model' : 'handle'); handle = env.module(specifier); } return handle; }; // (lane hs-newunit-world2) a modelled module's world members: its model (fakes/index.mjs), as fake() links it
      linked = linkPure(specifier, world); itselfLinks.set(specifier, linked);
    }
    noteWorld(env, 'builtin', specifier.startsWith('node:') ? specifier : `node:${specifier}`, 'load', 'itself');
    const keys = [...new Set(['default', ...names])];
    return new vm.SyntheticModule(keys, function () { const was = env.linking; env.linking = !broken('w9dj-link-reads'); try { for (const key of keys) this.setExport(key, linked.get(key)); } finally { env.linking = was; } }, { context: host.ctx, identifier: `node:${key}` });
  }
  // (lane w9cs) a name the module's evaluation reads that no scope declares and the sandbox does not give: wherever the
  // module loads, its host set the name, so the name is the world's (exec/run.mjs loadDefining does the same for the pair
  // path): the repository's own definition when it declares and defines it (exec/repo-map.mjs, w9cp), else the fake
  // `global:<name>`, set on the global object, and the module evaluated again from its start; one more name per pass
  const g = vm.runInContext('globalThis', host.ctx);
  registerSandbox(host.ctx);
  const defines = (name) => !!definingFile(name, path.dirname(file));
  const freeNameOf = (error) => { const e = error instanceof LoadFailure ? error.original : error; let m; try { m = e && e.name === 'ReferenceError' && /^([A-Za-z_$][\w$]*) is not defined$/.exec(String(e.message)); } catch { m = null; } return m && !Object.prototype.hasOwnProperty.call(g, m[1]) && freeNameAnswered(m[1], { defines }) ? m[1] : null; }; // (`g` is read through the bridge proxy, whose `in` draws a bridge name present: the own property tells)
  // (lane hs-newunit-world, design/hs-newunit-world.md) the names answered by a handle: the load's world a test states
  // before the unit's module evaluates (new-test.mjs loadPreamble). LEAN_BREAK=hs-newunit-world-load-globals: none kept
  const heldGlobals = new Set();
  const hostGlobal = (name) => { const b = bootstrapGlobal(env, host.ctx, name, path.dirname(file)); if (b && b.value !== undefined) { noteWorld(env, 'bootstrap', name, 'load', 'repository'); return b.value; } noteWorld(env, globalKind(name, { defines }), name, 'load', 'handle'); if (!broken('hs-newunit-world-load-globals')) heldGlobals.add(name); return env.fake(`global:${name}`); };
  const traceMark = env.trace.length, pendingMark = env.pending.length;
  // (lane w9do, design/w9do-load-answers.md) what lean answered the reads the module's own load made (fake.mjs readAnswer):
  // a value a test restates at load (new-unit.mjs loadAsk). LEAN_BREAK=w9do-load-answers: none kept, as before
  env.loadAnswers = broken('w9do-load-answers') ? null : [];
  env.loadCoercions = []; // (lane m-tail-proof, design/load-coercions.md) the handles this load coerced, with lean's primitive
  const retry = (name) => { g[name] = hostGlobal(name); cache.clear(); edges.length = 0; env.trace.length = traceMark; env.pending.length = pendingMark; if (env.loadAnswers) env.loadAnswers.length = 0; };
  for (const name of runFreeHeld) if (!Object.prototype.hasOwnProperty.call(g, name)) g[name] = hostGlobal(name); // (lane h28-newfile) a name a call met, held before the module evaluates
  const originalFiles = new Set(), metUnmocked = new Set(); let inOriginal = false; // (lane m-mock-factory)
  async function originalOf(specifier) {
    const referencing = moduleFor(file);
    let dep; inOriginal = true;
    try { dep = await link(specifier, referencing); if (dep.status === 'unlinked') await dep.link(link); if (dep.status === 'linked') await evaluateBounded(dep, ms); }
    finally { inOriginal = false; }
    if (dep.status === 'errored') throw dep.error;
    if (typeof dep.identifier === 'string' && path.isAbsolute(dep.identifier)) originalFiles.add(path.resolve(dep.identifier));
    const ns = dep.namespace, value = {}, linked = itselfLinks.get(specifier) ?? null;
    for (const k of Object.keys(ns)) value[k] = ns[k];
    if (linked) { let names = []; try { names = Object.keys(createRequire(import.meta.url)(specifier)); } catch { names = []; } for (const k of names) if (!(k in value)) value[k] = linked.get(k); }
    const nameOf = (name) => { if (name in value) return value[name]; if (linked) return linked.get(name); if (!fakeNames.has(specifier)) return undefined; const was = env.linking; env.linking = !broken('w9dj-link-reads'); try { return env.module(specifier)?.[name]; } finally { env.linking = was; } };
    return { value, member: nameOf }; // the local is not named `member`: that name is declared.mjs's import (no-hidden-imports)
  }
  env.loading = true; linkedUsed.clear();
  // (lane m-mock-factory, design/mock-original.md) a test file's module mock factories that read the module they replace
  // run here (extra.beforeLink: new-tests.mjs runPrFactories), before the file links and with the load's state in
  // place, handed `original(specifier)`: what this load links for the specifier from the test file with no mock (the
  // mocks are not in extra.modules yet), linked and evaluated as a dynamic import is. The value is a plain object of the
  // module's names: a repository file's exports, an installed package's, a builtin's every name (Node's own pure
  // members, the world's handle for the rest, linkPure), a faked package's the test binds; `member(name)` answers a
  // name it lacks (a faked package's handle, a builtin's). The originals' files are kept apart (originals) from an
  // importer that meets one of them unmocked (metUnmocked)
  if (extra.beforeLink) await extra.beforeLink({ original: originalOf });
  let phase = 'link';
  try {
    for (let pass = 0; ; pass++) { // one pass per free name the world answers (FREE_PASSES at most), as run.mjs loadDefining
    phase = 'link';
    const mod = moduleFor(file);
    try { await mod.link(link); } // the Node linker checks actual local exports, including re-export chains and cycles
    catch (error) { if (linkedUsed.size && pass < FREE_PASSES && !absentExport(error, edges, activeReading)) { for (const sp of refusedBy(error)) linkedRefused.add(sp); linkedUsed.clear(); cache.clear(); edges.length = 0; keepActs(env, traceMark); env.pending.length = pendingMark; if (env.loadAnswers) env.loadAnswers.length = 0; continue; } /* (m-hard-ask) a linked workspace source or installed ES package that cannot link: the fake again */ const at = pass < ABSENT_PASSES ? absentExport(error, edges, activeReading) : null; if (!at) throw error; (absentExports.get(at.target) ?? absentExports.set(at.target, new Set()).get(at.target)).add(at.name); cache.clear(); edges.length = 0; keepActs(env, traceMark); env.pending.length = pendingMark; if (env.loadAnswers) env.loadAnswers.length = 0; continue; }
    phase = 'evaluation';
    // (lane w9bg) a script's body observed as its unit's run (scriptCases): the world answers it as it answers a call,
    // every request entered among the answers, the body awaited until it settles or waits on work no turn runs
    if (extra.body) {
      env.loading = false; if (newProbes) env.siteState.hits = new Set(); // the statements the body completes
      let state = 0, failure;
      try { evaluateBounded(mod, ms).then(() => { state = 1; }, (e) => { state = 2; failure = e; }); } catch (e) { state = 2; failure = e; }
      for (let turn = 0; turn < BODY_TURNS * 4 && !state; turn++) await new Promise((r) => setImmediate(r));
      { const free = state === 2 && pass < FREE_PASSES ? freeNameOf(failure) : null; if (free) { env.loading = true; retry(free); continue; } }
      return { exports: {}, fakes: [...fakeNames], real: [...realNames], loadTrace: [], graph: [...cache.keys()], environmentEntries: environmentMark, runner, body: state === 1 ? { state: 'fulfilled' } : state === 2 ? { state: 'rejected', error: failure } : { state: 'pending', at: lastWorld(env) } };
    }
    let evaluation;
    try { evaluation = evaluateBounded(mod, ms); if (!mod.leanAwaitFlag) await evaluation; }
    catch (error) { const free = pass < FREE_PASSES ? freeNameOf(error) : null; if (free) { retry(free); continue; } if (linkedUsed.size && pass < FREE_PASSES) { for (const sp of refusedBy(error)) { linkedRefused.add(sp); if (!linkedKept.has(sp)) linkedKept.set(sp, keptReason(error, sp)); } linkedUsed.clear(); cache.clear(); edges.length = 0; keepActs(env, traceMark); env.pending.length = pendingMark; if (env.loadAnswers) env.loadAnswers.length = 0; continue; } throw error; }
    let body = null; // a body that awaits at its top level: 'pending' (it waits on the world still), or the error it rejected with after its first await
    if (mod.leanAwaitFlag) {
      let state = 0, failure;
      evaluation.then(() => { state = 1; }, (e) => { state = 2; failure = e; });
      for (let turn = 0; turn < BODY_TURNS && !state; turn++) await new Promise((r) => setImmediate(r)); // the world's answers settle in turns
      if (state === 2 && !mod.namespace[`${mod.leanAwaitFlag}_at`]()) { const free = pass < FREE_PASSES ? freeNameOf(failure) : null; if (free) { retry(free); continue; } throw failure; } // it failed before its first await: the load's failure, classified below
      if (state === 0) { body = { state: 'pending', at: lastWorld(env) }; env.timers.queue.length = 0; } // what it armed while loading is its paused continuation: never resumed inside a unit's observation
      else if (state === 2) body = { state: 'rejected', reason: String(failure?.message ?? failure).slice(0, 200) };
    }
    const slot = mod.namespace[mod.leanUnitSlot];
    const loadTrace = env.trace.slice(environmentMark); // (lane w9dj) the module's own load, past the environment's install
    const out = { exports: { ...mod.namespace, __lean_units: typeof slot === 'function' ? slot() : slot }, fakes: [...fakeNames], real: [...realNames], loadTrace, decorated: env.decorated ?? null, graph: [...cache.keys()], links, kinds, environmentEntries: environmentMark, runner, syntheticBindings, held: () => heldBindings(cache), modelled: loadTrace.filter((t) => env.fakeModels?.byPath.get(t.path)).map((t) => t.path), /* (lane w9cq) read off the models' memo of the load's own lookups: env.modelOf would make a model the load never made */ loadAnswers: env.loadAnswers ?? [], loadCoercions: env.loadCoercions ?? [], heldGlobals: [...heldGlobals], ...(body ? { body } : {}) };
    out.hostReference = (name, value) => {
      const desc = Object.getOwnPropertyDescriptor(g, name);
      return !!desc && Object.hasOwn(desc, 'value') && desc.value === value;
    };
    // Keep reads on the live module namespace; out.exports is its load-time snapshot.
    out.bindingValue = (name) => mod.namespace[name];
    out.originals = [...originalFiles]; out.metUnmocked = [...metUnmocked]; // (lane m-mock-factory)
    Object.defineProperty(out, 'repoModules', { value: () => [...cache].filter(([f]) => path.resolve(f) !== path.resolve(file) && !/[\\/]node_modules[\\/]/.test(f)), enumerable: false }); // (lane m-hard-ask, design/new-unit-installed.md) boundOutcome
    Object.defineProperty(out, 'unitText', { value: () => { for (const [f, m] of cache) if (path.resolve(f) === path.resolve(file)) return m.leanJs ?? null; return null; }, enumerable: false });
    if (mod.leanCallbacks) (env.callbackUnits ??= new Map()).set(out.exports, mod.leanCallbacks);
    // (lane hs-load-closers-2, design/hs-load-closers-2-call-links.md) every package the loader has linked by name so far,
    // read after a call: a module the call imports dynamically links its packages then (importModuleDynamically, link)
    Object.defineProperty(out, 'linked', { value: () => [...fakeNames], enumerable: false });
    let exporters = null; Object.defineProperty(out, 'exporters', { value: () => (exporters ??= exportersOf(cache)), enumerable: false }); // (lane m-tail-proof, design/value-kind-form.md)
    // (lane w9do) the load's requests read once, by whoever asks first (unitWorld, the case's record: caseRecord)
    let ask = null; Object.defineProperty(out, 'ask', { get: () => (ask ??= loadAsk(out, new Set(out.fakes))), enumerable: false });
    if (realGraph() && !broken('load-time-world') && !body && !env.machineActs?.length &&
        !out.fakes.length && !env.installedState?.outsideInstall && !env.worldOpCount && !env.envReads?.size &&
        !env.pending.length && !loadTrace.length && !quietCoreUsed().length && !identityReads().length) {
      out.loadWorld = target => readLoadWorld(cache.get(path.resolve(target)), installedEdges.get(cache.get(path.resolve(target))));
    }
    env.lastLoad = out;
    return out;
    }
  } catch (error) {
    if (phase === 'evaluation') {
      const original = error instanceof LoadFailure ? error.original : error;
      const message = original?.message ?? String(original);
      let environmentClass = error instanceof LoadFailure ? error.environmentClass : null;
      if (!environmentClass && /\b(?:require|module|exports|__dirname|__filename) is not defined\b/.test(message)) environmentClass = 'CommonJS wrapper';
      if (!environmentClass && /\b(?:describe|it|test|expect|jest|vi|beforeEach|afterEach|beforeAll|afterAll) is not defined\b/.test(message)) environmentClass = 'test-runner globals';
      if (!environmentClass && /\b[A-Za-z_$][\w$]* is not defined\b/.test(message)) environmentClass = 'platform global';
      if (!environmentClass) environmentClass = env.trace.length || env.calls.size ? 'fake answering at module evaluation' : 'module evaluation';
      throw new LoadFailure(original, { phase, environmentClass });
    }
    if (error instanceof LoadFailure) throw error;
    const missing = error?.message?.match(RUNTIME_MESSAGES.absentExport);
    const link = missing && edges.find(edge => edge.specifier === missing[1]);
    if (link?.commonjs) throw new LoadFailure(error, { phase, environmentClass: 'CommonJS wrapper', link });
    throw new LoadFailure(error, { phase, ...(link ? { link: { ...link, export: missing[2] } } : { environmentClass: 'module preparation' }) });
  } finally { env.loading = false; env.loadAnswers = null; env.loadCoercions = null; }
}

// (lane w9cq, design/w9cq-load-time-world-values.md) the module bindings that hold a handle of lean's world once the graph
// has loaded (`export const schema = z.object(...)`): the handle's path -> the first source module and export name that
// hold it, so a test states the handle as that binding (new-test.mjs boundOf)
// (lane m-tail-proof, design/value-kind-form.md) every function an evaluated module of the load exports, by the module's file
// and the export's name (the first export that holds it): a class a value's prototype names, as a test imports it
function exportersOf(cache) {
  const out = new Map();
  for (const [abs, m] of cache) {
    if (!(m instanceof vm.SourceTextModule) || m.status !== 'evaluated') continue;
    let ns; try { ns = m.namespace; } catch { continue; }
    for (const k of Object.keys(ns)) {
      if (k.startsWith('__lean')) continue;
      let v; try { v = ns[k]; } catch { continue; }
      if (typeof v === 'function' && !out.has(v)) { let fake = false; try { fake = v.__isFake === true; } catch { fake = true; } if (!fake) out.set(v, { file: abs, name: k }); }
      if (k === 'default' || typeof v !== 'object' || v === null) continue;
    }
    let d; try { d = ns.default; } catch { d = null; } // a CommonJS module's exports, the namespace's default
    if (d && typeof d === 'object') { for (const k of Object.keys(d)) { let v; try { v = d[k]; } catch { continue; } if (typeof v === 'function' && !out.has(v)) { let fake = false; try { fake = v.__isFake === true; } catch { fake = true; } if (!fake) out.set(v, { file: abs, name: k }); } } }
  }
  return out;
}
function heldBindings(cache) {
  const held = new Map();
  for (const [abs, m] of cache) {
    if (!(m instanceof vm.SourceTextModule) || m.status !== 'evaluated') continue;
    let ns; try { ns = m.namespace; } catch { continue; }
    for (const k of Object.keys(ns)) {
      if (k.startsWith('__lean')) continue;
      let v; try { v = ns[k]; } catch { continue; }
      let fake = false; try { fake = !!v && (typeof v === 'object' || typeof v === 'function') && v.__isFake === true; } catch { fake = false; }
      if (fake && !held.has(v.__fakePath)) held.set(v.__fakePath, { file: abs, name: k });
    }
  }
  return held;
}

// ----- (lane w9bg, design/w9bg-scripts.md) a script: a module that exports nothing -----
// No runner imports a binding of a script, so no test calls its units by name; the module's body is what runs them (a
// script reads its environment, builds requests and makes them, through the functions it defines). A test of such a unit
// imports the script itself under the stubs of lean's answers to the body's requests and asserts the requests it made.
// The cases are the body's own runs: the module evaluated SCRIPT_RUNS times, each in an environment seeded as an input
// is, the world answering the body as it answers a unit's call (every request entered among its answers, fake.mjs
// answerOf), the statements of the unit the body's calls complete recorded by the unit's probes.
// LEAN_BREAK=new-test-script: a script's unit is refused as before (not exported)
export const SCRIPT_RUNS = 40;
export function isScript(sf) {
  for (const st of sf.statements) {
    if (ts.isExportDeclaration(st) || ts.isExportAssignment(st)) return false;
    if (ts.canHaveModifiers(st) && (ts.getModifiers(st) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) return false;
  }
  let commonjs = false; // `module.exports = …`, `exports.x = …`: a CommonJS module exports through its wrapper
  const w = (n) => { if (commonjs) return; if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression) && (n.expression.text === 'exports' || (n.expression.text === 'module' && n.name.text === 'exports'))) commonjs = true; else ts.forEachChild(n, w); };
  w(sf);
  return !commonjs;
}
// the body's runs as cases (new-test.mjs writeNewTest `script`): the outcome is the import's (it completed, or the error
// it rejected with); a body that still waits after its turns (a timer it armed, a promise no answer settles) carries what
// it waits on as armed work, which no stub fires (worldOf refuses it, with that reason)
export async function scriptCases({ abs, options, ms, sources, seed, runs = SCRIPT_RUNS }) {
  const cases = [];
  for (let i = 0; i < runs; i++) {
    const env = Environment.writer(seed, i); env.answers = [];
    let loaded; try { loaded = await loadCandidate(abs, env, options, ms, sources, { body: true }); } catch (e) { return { cases, refused: `the script did not link: ${String(e?.message ?? e).slice(0, 160)}` }; }
    const b = loaded.body;
    if (b.state === 'rejected' && (b.error instanceof BudgetError || b.error?.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT')) continue; // lean's bound, not the body's outcome
    const graph = graphWorld(loaded, sources); // the module graph's world a stub does not answer (a global read without a trap)
    const pending = [...env.pending.map((x) => x.op), ...(b.state === 'pending' ? [`nothing the body awaits at ${b.at}`] : [])];
    cases.push({ i, script: true, step: null, args: [], ...(env.machineActs?.length ? { acts: env.machineActs.slice() } : {}), /* (lane r3-no-real-act) */ reached: newProbes ? newProbes.statements.filter((t) => env.siteState.hits?.has(t)) : null, outcome: b.state === 'rejected' ? { threw: render(b.error) } : { returned: { $undefined: true } }, drives: [], thenable: true, sync: false,
      world: { answers: env.answers, trace: env.trace.slice(loaded.environmentEntries ?? 0).map(({ op, path: p, args }) => ({ op, path: p, args })), pending, graph } }); // (lane w9dj) past the environment's install: the setup's requests are the runner's
    env.answers = null;
  }
  return { cases };
}

// why the new unit's runner gave no result (lane w9bb): the bound lean stopped it at, with what that budget is made of, the
// CPU and wall time spent and the load; else its exit and the last words of its stderr (a heap's FATAL ERROR, an uncaught
// error), never an empty `exited 1:`. LEAN_BREAK=w9bb-runner-reason: the spawn's own message and the stdout, as before
// (lane m-speed, design/memory-stop.md) a runner child the engine stopped at its heap limit: V8's fatal report ends
// 'Allocation failed - JavaScript heap out of memory' (the same words on Node 20.19, 22.22 and 24.22 whatever came first:
// reached heap limit, ineffective mark-compacts, invalid table size) and the process aborts (SIGABRT). The unit ends ASK
// under that name, never a runner's exit of the code. LEAN_BREAK=memory-stop: the exit and its last words, as before
export const HEAP_EXHAUSTED = RUNTIME_MESSAGES.heapExhausted; // (lane m-reach) the runtime-message table
const memoryStopOf = (signal, status, stderr) => (!broken('memory-stop') && (signal === 'SIGABRT' || status === 134) && HEAP_EXHAUSTED.test(String(stderr ?? '')) ? String(stderr).split('\n').find((l) => RUNTIME_MESSAGES.fatalLine.test(l))?.trim().slice(0, 200) ?? 'JavaScript heap out of memory' : null);
export function runnerReason(child, { n, ms, seconds }) {
  if (broken('w9bb-runner-reason')) return child.stop ? 'spawnSync ' + process.execPath + ' ETIMEDOUT' : child.error?.message ?? `candidate runner exited ${child.status}: ${child.stdout}`;
  const s = child.stop;
  if (s) return `runner-bound: the candidate runner passed its ${s.why} bound of ${s.seconds} s (max(30 s, (n ${n} + ${TRIAL_RUNS} trial runs) x ${ms} ms + 10 s)) after ${s.wallSeconds} s of wall time and ${s.cpuSeconds} s of CPU time, one-minute load ${s.load} on ${s.cores} cores`;
  if (child.error) return `candidate runner did not start: ${child.error.message}`;
  { const m = memoryStopOf(child.signal, child.status, child.stderr); if (m) return `stopped on memory: the runner child passed its heap limit (${m})`; }
  const cause = stderrCause(child.stderr);
  return `candidate runner exited ${child.status ?? child.signal}${cause ? `: ${cause}` : ' with no stderr'}${String(child.stdout ?? '').trim() ? `; stdout: ${String(child.stdout).trim().slice(0, 200)}` : ''}`;
}

// only proven local linkage failures refuse; evaluation under the simulated world stays undecided
function loadFailure(base, failure, inputs, bound) {
  const error = failure instanceof LoadFailure ? failure.original : failure;
  const message = error?.message ?? String(error);
  const phase = failure.phase ?? 'preparation';
  let environmentClass = failure.environmentClass;
  if (error instanceof BudgetError || error?.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') environmentClass = 'load budget';
  const refuse = phase === 'link' && failure.link?.local && !environmentClass;
  if (!refuse) environmentClass ??= 'module preparation';
  return { ...base, verdict: refuse ? 'REFUSE' : 'ASK', kind: 'load', phase, ...(environmentClass ? { environmentClass } : {}), ...(failure.link ? { link: failure.link } : {}), loaded: false, inputs,
    reason: `${base.file}: ${refuse ? '' : `ASK(${environmentClass}): `}${message}`, error: String(error?.stack ?? error), bound };
}

// the bound of one new unit's child, in seconds: the n draws and the parameter trials at ms each, and the writer's reach
// search's share of the unit's seconds on top (lane w3d). One formula for both paths: the unit's own child (runNew) and
// the file's child that runs every unit of a file (runNewFile), which gets it once per unit
export const newUnitSeconds = ({ n, ms, unitSeconds }) => Math.max(30, ((n + TRIAL_RUNS) * ms + 10000) / 1000) + (broken('new-test-search') ? 0 : unitSecondsValue(unitSeconds) * SEARCH_SHARE);
// (why a package stays a stand-in) the record: each package of this second attempt lean's handle answered, with why
const REAL_HELD_MAX = 24;
function realHeldRecord() {
  const all = [...realHeldSeen].map(([module, kind]) => ({ module, kind, reason: linkedKept.get(module) ?? realHeldWhy.get(module) ?? 'the loader did not ask the install for it' })).sort((x, y) => x.module.localeCompare(y.module));
  return { kind: 'new:real-held', modules: all.slice(0, REAL_HELD_MAX), ...(all.length > REAL_HELD_MAX ? { more: all.length - REAL_HELD_MAX } : {}), claim: 'the packages this second attempt with the real graph still answered with lean\'s handle, each with why; no claim about the unit' };
}
export async function runNew(opts) {
  lastEnvironment = null; resetNoted(); realHeldSeen.clear(); runFreeHeld.clear();
  oldSide = oldSideOf(opts.oldTree); bothSeen.clear(); // (lane m-hard-survivors-both-unresolved)
  setUnitShare(opts.shareSeconds ?? null); walkStoreDir = walkStoreOn() && typeof opts.walkStore === 'string' ? opts.walkStore : null; walkRegistry.length = 0; walkStats = { taken: 0, kept: 0 }; // (lane m-speed, design/verdict-first.md) the unit's CPU share, its mutants bounded by what is left of it
  if (stageClock.on) { stageClock.take(); stageClock.enter('start'); }
  const r = await runNewInner(opts);
  if (walkStoreDir && process.permission && vm.SourceTextModule && r && typeof r === 'object') r.reachWalks = walksToKeep(); // (walk-store) the child's finished walks, to its parent
  if (MEASURE_SEARCH && stageClock.on && r && typeof r === 'object') r.records = [...(r.records ?? []), { kind: 'new:stage-cpu', unit: opts.unit, ...stageClock.report() }]; // (design/stage-cpu.md) the measuring aid alone
  if (stageClock.on && vm.SourceTextModule && process.permission) console.error(`lean new-unit-trace ${JSON.stringify({ unit: opts.unit, verdict: r?.verdict ?? null, phases: stageClock.take(), ...(graphStore ? { graph: { ...graphStats } } : {}), ...(walkStoreDir ? { walks: { ...walkStats, kept: walkRegistry.length } } : {}) })}`); // (lane m-speed) the measuring aid (new-test.mjs stageClock): the child's stages
  // (lane w9cy) the row names the environment the unit ran under (exec/environment.mjs environmentRow): the runner, its
  // config, the kind, the setup files loaded, the globals and aliases taken from it; a child's row carries its own
  if (realGraph() && !broken('real-held-why') && realHeldSeen.size && r && typeof r === 'object') r.records = [...(r.records ?? []), realHeldRecord()];
  // (lane m-hard-survivors-both-unresolved) the modules neither version resolves, each the environment's
  if (bothSeen.size && r && typeof r === 'object') r.records = [...(r.records ?? []), { kind: 'new:both-unresolved', modules: [...bothSeen.values()],
    claim: 'neither version of the code resolves these modules (the old version of the importing file imports the same specifier, and no path the resolution looked for is a file of the old tree): each is the environment\'s, a handle whose answers lean draws, never the module\'s own code' }];
  if (lastEnvironment && r && typeof r === 'object' && !r.records?.some((x) => x?.kind === 'new:environment')) { const row = environmentRow(lastEnvironment.reading, { ...lastEnvironment.did, entryGuards: notedGuards() }); /* (lane w9dl) the guards of every load of the run */ if (row) { r.records = [...(r.records ?? []), { kind: 'new:environment', environment: row }]; if (r.bound && typeof r.bound === 'object') r.bound.environment = row; } }
  return r;
}
// (lane hs-eval-units) the block of tests a unit is, when it is one: runnerBlock's steps, and the config that collects the
// file (new-tests.mjs collectedBy: its name, or a test script's config whose include names it); null for any other unit
function testBlock(file, unit) {
  if (!file || !unit || broken('hs-eval-units')) return null;
  let sf; try { sf = ts.createSourceFile(path.resolve(file), fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true); } catch { return null; }
  let b; try { b = runnerBlock(sf, topLevelFunctions(sf).get(unit)); } catch { return null; }
  if (!b?.steps) return null;
  const c = collectedBy(file);
  return c.collected ? { ...b, config: c.config, via: c.via } : null;
}
// the block's run: the file's tests under the runner model (new-tests.mjs runTests, the PR tests' rule: a failure is a
// fact only when the run asked nothing of the world), the block's tests read. The verdict is NEW: the unit has no parent,
// and its record is the block's tests with their outcomes (new:test-block) and every failure as new:test
async function blockRun({ base, abs, unit, block, options, ms, seed, sources }) {
  const tests = await runTests({ candidate: abs, unit, testFiles: [abs], ms, seed, load: (file, env, extra) => loadCandidate(file, env, options, ms, sources, { ...extra, noDraw: true }), graphWorld: (loaded) => graphWorld(loaded, sources, TEST_MODULES), options, block, named: block.config, runnerKind: lastEnvironment?.reading?.runner === 'vitest' ? 'vitest' : null });
  const records = [...tests.records];
  const ran = tests.block ?? [];
  records.push({ kind: 'new:test-block', block: block.steps.map((s) => `${s.kind} ${JSON.stringify(s.name)}${s.k > 1 ? ` (#${s.k})` : ''}`).join(' > '), line: block.line, ...(block.config ? { config: path.relative(path.dirname(abs), block.config), via: block.via } : {}), tests: ran, claim: 'the tests the unit registers, run under lean\'s runner model with the file\'s other tests in their order: each test\'s outcome; a failure is a fact (new:test) only when the run asked nothing of the world' });
  if (!ran.length && !tests.records.some((r) => r.kind === 'new:coverage')) records.push({ kind: 'new:coverage', phase: 'test', reason: 'the block registered no test when its file ran under the runner model' });
  return { ...base, verdict: 'NEW', loaded: true, inputs: 0, seed, fakes: [], faults: 0, traceShape: [], records, tests: tests.summary, bound: { ms, seed, runner: 'lean\'s runner model (exec/new-tests.mjs)' } };
}
// the compiler options a new unit's loads read (its project's, the aliases relative to their defining config): one
// function for the child's run and the parent's compile of the graph (compiledGraph), so both read the same
function unitOptions(abs, project) {
  const config = project === false ? null : typeof project === 'string' ? projectConfigOf(abs, project) : projectConfigOf(abs);
  const options = loadProgramOptions(abs, config).options;
  // project aliases remain relative to their defining config when workspace paths add a baseUrl
  if (config) {
    const raw = ts.readConfigFile(config, ts.sys.readFile);
    if (!raw.error) {
      const parsed = ts.parseJsonConfigFileContent(raw.config, ts.sys, path.dirname(config));
      const base = parsed.options.baseUrl ?? parsed.options.pathsBasePath ?? path.dirname(config);
      for (const [key, targets] of Object.entries(parsed.options.paths ?? {})) options.paths[key] = targets.map(target => path.resolve(base, target));
    }
  }
  return options;
}
async function runNewInner(opts) {
  const { candidate, unit, n = 200, seed = 1, ms = 2000, project = true } = opts;
  fixtureModules = [candidate, opts.sourceName ?? null];
  recordedCalls = recordedSource(opts); recordedNames = [candidate, opts.sourceName ?? null, opts.candidateAlias ?? null];
  readsAs(candidate, opts.sourceName ?? null); // (lane hs-test-environment) the module's tests are found by its repository name
  const base = { candidateOnly: true, unit, file: candidate, assumptions: { externalPackages: 'declared packages, their aliases and resolved node_modules targets are recording fakes; declared packages need no installation', sourceImports: 'local and aliased source resolve with TypeScript; named exports link with Node', undeclaredPackages: 'Node supplies the error; missing external packages are ASK, not repository linkage refusals', dynamicImports: 'literal specifiers are resolved before inputs; computed specifiers are checked only when drawn', loadVerdicts: 'REFUSE only for local linkage; generated/build output and all evaluation failures are ASK with their environment class; test modules are excluded before loading', observation: 'bounded inputs under fakes, no equality or correctness claim' } };
  if (!candidate || !unit) return { ...base, verdict: 'ASK', reason: '--candidate and --unit are required', loaded: false, inputs: 0 };
  // (lane hs-eval-units, design/hs-eval-units.md) a unit that is a block of tests (a callback a test-runner call registers,
  // in a file the repository's runner collects) is checked as the runner checks it: its file's tests run under the runner
  // model (testBlock); any other unit of a test module is out of scope, as before. LEAN_BREAK=hs-eval-units: no block
  const block = testBlock(candidate, unit);
  helperReach = !block && testHelper(candidate, opts.sourceName ?? null);
  // (lane r3-entry, design/entry-collect.md) a unit of a test file an entry collects that is no runner block (a helper its
  // tests call): the file's evaluation registers its tests on the runner's globals, so its loads take them, as the runner
  // gives them. LEAN_BREAK=entry-collect: none, as before
  fileGlobals = !block && !broken('entry-collect') && collectedByEntry(opts.sourceName ? path.join(path.dirname(path.resolve(candidate)), path.basename(opts.sourceName)) : candidate) ? { file: path.resolve(candidate), globals: runnerGlobalsFor(opts.sourceName ? path.join(path.dirname(path.resolve(candidate)), path.basename(opts.sourceName)) : candidate) } : null;
  if (testModule(candidate) && !block && !helperReach) return { ...base, verdict: 'ASK', kind: 'scope', phase: 'scope', environmentClass: 'test module', reason: `ASK(test module): ${candidate}`, loaded: false, inputs: 0 };
  if (!Number.isInteger(n) || n < 1) return { ...base, verdict: 'ASK', reason: 'n must be a positive integer', loaded: false, inputs: 0 };
  // the unit's code runs in a child of its own, under the lane B worker's sandbox (design/sandbox-boundary.md): the
  // worker's flags (the permission model, its read trees, the network flag of the mode), its reduced environment, and vm
  // modules, enabled only for this runner. Only a process that already holds both runs the unit itself (that child)
  if (!vm.SourceTextModule || !process.permission) {
    let graph = null; try { graph = compiledGraph(candidate, unitOptions(path.resolve(candidate), project)); } catch { graph = null; } // (lane m-speed, design/compiled-graph.md)
    if (graph) opts = { ...opts, compiledGraph: graph };
    const box = workerSandbox(opts); // the project's list (sandbox-list.mjs) holds this child as it holds the worker
    // the draws and the parameter trials (lane w9k) bound the runner's CPU time, the paired lane B's rule (run.mjs
    // boundedChild, lane w9bb); a stop or an exit with no result is ASK with the budget it hit or the child's own last words
    const seconds = newUnitSeconds({ n, ms, unitSeconds: opts.unitSeconds });
    const child = await boundedChild(process.execPath, [...workerFlagsFrom(box.flags), '--experimental-vm-modules', here, JSON.stringify({ ...opts, sandboxList: undefined, ...(box.spawn ? { sandboxSpawn: box.spawn } : {}) })], { seconds, env: workerEnv(), maxBuffer: 16 * 1024 * 1024 });
    if (child.stderr) process.stderr.write(child.stderr);
    try { const r = JSON.parse(child.stdout); if (box.entry) r.sandboxList = box.entry(r.sandboxSpawned); delete r.sandboxSpawned; if (r.reachWalks) { keepWalks(walkStoreOn() ? opts.walkStore : null, r.reachWalks); delete r.reachWalks; } return r; }
    catch { return { ...base, verdict: 'ASK', reason: runnerReason(child, { n, ms, seconds }), ...(child.stop ? { bound: { ...child.stop, n, ms, trialRuns: TRIAL_RUNS } } : {}), loaded: false, inputs: 0 }; }
  }
  const bound = { n, seed, ms, fakes: 'demand-driven proxies, seeded primitives, frozen clock', inputs: 'from parameter types with boundary values first' };
  if (netMode() === 'deny') denyNetwork(); // the network-denied mode (net-deny.mjs), under the permission model of this child; the result's sandbox entry says what holds it
  if (opts.sandboxSpawn) guardSpawn(opts.sandboxSpawn); // the programs the project's list allows, named when refused
  const abs = path.resolve(candidate);
  let options, envDrawn = null; // (lane m-envload) envDrawn: the values lean drew for the unit's module, else null
  const sources = new Map();
  if (opts.compiledGraph && !broken('compiled-graph')) { try { graphStore = new Map(JSON.parse(fs.readFileSync(opts.compiledGraph, 'utf8'))); } catch { graphStore = null; } } // (lane m-speed) the parent's compile of the graph
  try {
    options = unitOptions(abs, project); verifyOptions = options;
    if (block) return await blockRun({ base, abs, unit, block, options, ms, seed, sources });
    newProbes = newUnitProbes(abs, unit); setProbes(newProbes ? new Map([[abs, newProbes.entry]]) : null);
    stageClock.leave(); stageClock.enter('load');
    const env0 = new Environment(seed * 7919);
    try { await loadCandidate(abs, env0, options, ms, sources); }
    catch (e0) {
      // (lane m-envload, design/env-draw.md) the load stopped after it read an environment value: lean draws a value of the form the code asks for, loads the module again with it, and every later load of the unit's module takes the same (options.envDraws); the written test sets it before it loads the module (the load's answers, new-test.mjs). LEAN_BREAK=env-draw: the load's failure is the row, as before
      if (broken('env-draw') || !env0.envReads?.size) throw e0;
      const found = await drawSearch({ names: [...env0.envReads.keys()], texts: moduleTexts(abs), tryLoad: async (draws) => { const t = new Environment(seed * 7919); t.envDraws = draws; let ok = true; try { await loadCandidate(abs, t, options, ms, sources); } catch { ok = false; } return { ok, reads: t.envReads ?? new Map() }; } });
      if (!found?.draws) throw e0;
      options.envDraws = found.draws; envDrawn = { by: 'lean', draws: Object.fromEntries(found.draws), sources: Object.fromEntries(found.sources), loadedUnder: Object.fromEntries([...found.draws].map(([k, v]) => [k, [v]])), forms: found.forms, trials: found.trials.length };
      await loadCandidate(abs, new Environment(seed * 7919), options, ms, sources);
    }
  } catch (e) { const r = loadFailure(base, e, 0, bound); return { ...r, records: [coverage('load', r.reason)] }; }
  stageClock.leave(); stageClock.enter('reading');
  let spec, reading, decl, nullable = false, exactOptional = false, aidSites = null;
  try {
    reading = typeof opts.loaded === 'function' ? opts.loaded() : opts.loaded ?? loadProgram(candidate, { project });
    spec = attachFixtures(specOf(candidate, unit, { project, loaded: reading, packageValues: 'stand-in', guardTargets: true }), fixtureModules, unit, { project }); if (MEASURE_SEARCH) aidSites = lastSiteNotes().slice(); // (design/guard-targets.md); aidSites: the measuring aid
  } catch (e) { return { ...base, verdict: 'ASK', reason: `spec: ${e.message}`, loaded: true, inputs: 0, bound, records: [coverage('spec', `the declaration could not be read: ${e.message}`)] }; }
  try {
    decl = declaration(reading.sf, unit, reading.checker);
    // the project's own null discipline: without strictNullChecks null and undefined are values of every declared type
    const own = reading.projectFile ? parseProjectConfig(reading.projectFile)?.options : null;
    nullable = !!own && !(own.strictNullChecks ?? own.strict ?? false);
    exactOptional = !!own?.exactOptionalPropertyTypes;
  } catch { decl = null; }
  const declared = decl?.overloaded ? null : spec.declared; // an overloaded unit is admitted through its overloads, which this reading does not take one by one
  const plan = declared ? edgePlan(declared) : [];
  const edges = Math.min(plan.length, Math.floor(n / 2)); // the edge inputs come first, at most half the inputs: the generator's draws keep the rest
  let faults = 0;
  const madeInputs = new Set(), instancesSeen = new Map(), drawnRendered = new Set(); let madeReturned = 0, twinInputs = 0; // (design/guard-targets.md) the inputs made from the unit's guards, and those that returned
  const shapes = new Map(), fakes = new Set(), faultExamples = [];
  const throwsSeen = []; // (lane m-hard-ask-first-throw) each draw's throw, read for new:draws firstThrow
  let loadWorld, freshLoads = 0;
  const book = recordBook();
  if (envDrawn) book.add({ kind: 'new:env-drawn', ...envDrawn, claim: drawnWords({ draws: new Map(Object.entries(envDrawn.draws)), sources: new Map(Object.entries(envDrawn.sources)) }) }); // (lane m-envload)
  resetIdentityReads(); // (m-hard-ask) the runtime's identity this unit's run reads (fakes/process.mjs)
  resetQuietCoreReads(); // (m-hard-ask) the core-object members its load reads quietly (fake.mjs)
  const worldAll = [], heldGlobals = new Set(); let lastKinds = null; // (lane w9cs) the world rows of every input's environment (new:world); the faked modules' kinds
  // (lane w9cl, design/w9cl-untyped-js-parameter.md) a JavaScript parameter declared with no type is checked against the
  // type its uses propose (exec/proposed.mjs): the record states it, so a comment can name the type its facts rest on
  for (const p of spec.proposed ?? []) if (p.type || p.withdrawn) book.add(p.withdrawn ? { kind: 'new:proposed-type', param: p.name, type: null, proposed: p.proposedType, from: p.from, uses: p.uses, withdrawn: p.withdrawn, claim: 'a type proposed from how the code uses the value, withdrawn (lane w9cl2): it would narrow a contract the program declares, or add a type error the program does not have; the parameter keeps its previous reading' } : { kind: 'new:proposed-type', param: p.name, type: p.type, from: p.from, uses: p.uses, ...(p.contract ? { contract: p.contract } : {}), claim: 'the parameter declares no type; this type, proposed from how the code uses the value, is the declaration its inputs are drawn from and admitted by: a claim about intent, never proved' }, `proposed-type ${p.param}`);
  const bases = []; // closed calls that returned a value (the parameter trials, lane w9k)
  const cases = []; // every closed call, as a test restates it (new-test.mjs): its input, its outcome, the statements it completed
  const reach = { inputs: 0, admitted: 0, closed: 0, notAdmitted: 0, world: 0, worldOps: new Map(), graphWorld: null, standIn: { inputs: 0, closed: 0, world: 0 } }; // standIn (lane w9av): the inputs admitted only through lean's handle for a type it cannot read
  const refused = []; let refusedReason = null; // the inputs whose drawn world the module's evaluation refused
  const newCuts = []; // (m-hard-ask, design/clock-cuts.md) the inputs a clock cut in the new unit's draws, each its bound (one side: the candidate)
  let harnessStops = 0, harnessFirst = null; // (lane m-speed, design/load-cpu-bound.md) the inputs the call's wall guard stopped under its CPU bound: the machine's, no observation
  // (lane w9ct) the unit's behaviour record: every drawn input, admitted or not, with what it completed; the writer
  // reads it beside the cases and names the statements no input completes (design/w9ct-behaviour-records.md)
  const record = beginRecord({ unit, file: abs, side: 'candidate', leanHead: opts.recordHead ?? 'unknown', seed, tag: 'C', statements: newProbes ? newProbes.entry.reach.filter((r) => newProbes.statements.includes(`C:s${r.id}`)) : [], branches: newProbes?.entry.table ?? [] });
  const stop = (extra) => { addStop(record, 'draw', extra.reason); return { ...base, verdict: 'ASK', loaded: true, faults, bound, ...extra, records: [...book.list(), coverage('draw', extra.reason)], declaration: declarationRecord(decl, reach, nullable, edges), ...(record ? { behaviour: record.summary ?? null } : {}) }; };
  const callPlan = !broken('callable-route') && (unit.includes('.') || unit.includes('#')) ? publicCall(reading,unit,FREE_PASSES) : null;
  let route;
  const proveRoute = async (virtual, check) => {
    const old = newProbes;
    try {
      newProbes = newUnitProbes(virtual, unit, sourceText(virtual));
      if (!newProbes) return null;
      setProbes(new Map([[virtual, newProbes.entry]]));
      const fresh = new Map();
      return await check(newProbes, (file, env, extra) => loadCandidate(file, env, options, ms, fresh, {...extra, noDraw:true}));
    } finally { newProbes = old; setProbes(old ? new Map([[old.abs,old.entry]]) : null); }
  };
  const mutableExports = broken('written-argument-state') ? [] : (reading?.sf?.statements ?? [])
    .filter((st) => ts.isVariableStatement(st) && st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) &&
      (st.declarationList.flags & ts.NodeFlags.Let))
    .flatMap((st) => st.declarationList.declarations.filter((v) => ts.isIdentifier(v.name)).map((v) => v.name.text));
  stageClock.leave(); stageClock.enter('draws');
  for (let i = 0; i < n; i++) {
    const env = Environment.writer(seed, i); env.shapes = spec;
    let loaded;
    try { loaded = await loadCandidate(path.resolve(candidate), env, options, ms, sources); }
    catch (e) {
      // the module loaded in the first environment (above) and its evaluation refuses this input's drawn world (a script
      // whose top level throws when a drawn variable is absent): not an input the unit can be called on, so it is skipped
      // and counted, never the unit's verdict; every input refused is the load's ASK, as before (lane w9ab)
      if (e instanceof LoadFailure && e.phase === 'evaluation' && !(e.original instanceof BudgetError) && !broken('await-units')) { refused.push(i); refusedReason ??= loadFailure(base, e, i, bound).reason; if (refused.length < n) continue; }
      const r = loadFailure(base, e, i, bound); return { ...r, records: [...book.list(), coverage('load', r.reason)] };
    }
    if (loaded.loadWorld) {
      const observed = loaded.loadWorld(abs);
      if (loadWorld === undefined) loadWorld = observed;
      else if (JSON.stringify(loadWorld) !== JSON.stringify(observed)) loadWorld = [];
      freshLoads++;
    } else loadWorld = [];
    if (callPlan) {
      const current = observedCall(callPlan, loaded, env, unit);
      if (route === undefined) route = current;
      else if (route?.member !== current?.member || route?.binding !== current?.binding) route = null;
    }
    for (const f of loaded.fakes) fakes.add(f);
    if (loaded.kinds) lastKinds = loaded.kinds; // (lane w9cs) the kind of each faked module, for the writer's stubs
    for (const g of loaded.heldGlobals ?? []) heldGlobals.add(g); // (lane hs-newunit-world) the globals the load held a handle for
    if (loaded.body && !bound.moduleBody) bound.moduleBody = loaded.body; // the module's top level waits at an await, or rejected after it: its units ran all the same (lane w9ab)
    // the module graph holds world values when it links a package lean fakes, its evaluation asked the world, or its code
    // names a global the sandbox answers with a handle (a test of a handle's truth or type runs no trap, so no trace sees it)
    // (lane w9k) the unit's own reach decides when it is read; the module graph's rule stands where it is not
    if (reach.graphWorld === null) { let own = null; try { own = unitWorld(reading, unit, loaded, options); } catch { own = null; } reach.rule = own ? 'unit' : 'graph'; reach.graphWorld = own ?? graphWorld(loaded, sources); }
    const picked0 = pickUnit(loaded.exports, spec, env);
    if (!picked0) return { ...base, verdict: 'ASK', loaded: true, inputs: i, reason: `unit ${unit} not callable`, bound, records: [...book.list(), coverage('draw', `unit ${unit} not callable`)] };
    let sync = false, thenable = false; // a throw before the call returned, or a promise it returned: a rejection is a fault too
    const picked = { ...picked0, call: (args) => { let r; try { r = picked0.call(args); } catch (e) { sync = true; throw e; } try { thenable = !!r && (typeof r === 'object' || typeof r === 'function') && typeof r.then === 'function'; } catch { /* a value that refuses its members */ } return r; } };
    await new Promise(r => setImmediate(r));
    env.trace.length = 0; env.pending.length = 0; pastLoad(env);
    const step = i < edges ? plan[i] : null;
    const drawn = inputsFor(spec, seed, i, env);
    const inputs = step ? edgeInput(drawn, step) : drawn;
    // (design/guard-targets.md) the pair path's instance draws on the odd inputs: a parameter the unit tests with
    // `instanceof` is handed an instance of the class (the runtime table, its own constructor, else its prototype)
    let instanced = false;
    if (!broken('guard-instances') && instanceInput(i)) { try { const fn = unitFunctionOf(loaded.exports, spec); const tests = fn ? instanceTestsOf(fn) : []; if (tests.length) { const slot = Object.keys(loaded.exports ?? {}).find((k) => k.endsWith('_classes') && typeof loaded.exports[k] === 'function'); env.instanceClasses = slot ? loaded.exports[slot]() : {}; env.ctxGlobal ??= env.ctx ? vm.runInContext('globalThis', env.ctx) : undefined; instanced = giveInstances(env, inputs, tests, (t, f) => `instance#arg${t.param}.${[...t.path, f].join('.')}`); } } catch { instanced = false; } }
    // (design/guard-targets.md) an input made from the unit's guards: a turn of the guard-target tier, or an instance given
    const madeTurn = !broken('guard-targets') && changedTurn(spec, i) !== null;
    // (the lead's condition 2) a made input whose rendered value equals an earlier draw's is a twin: counted apart, never as made
    const renderedKey = (madeTurn || instanced) && !broken('guard-targets') ? JSON.stringify(inputs.map((x) => render(x))) : null;
    if (renderedKey !== null && drawnRendered.has(renderedKey)) twinInputs++;
    else if (madeTurn || instanced) madeInputs.add(i);
    else drawnRendered.add(JSON.stringify(inputs.map((x) => render(x))));
    for (const m of env.instancesMade ?? []) instancesSeen.set(`${m.cls}|${m.how}`, m); env.instancesMade = [];
    env.argPool = inputs.filter(x => x && (typeof x === 'object' || typeof x === 'function') && x.__isFake);
    const shown = inputs.map((x) => render(x)); // the input as the record names it, before the call may write into it
    if (newProbes) env.siteState.hits = callHits(env); // the statements the call completes, not the load
    env.callAnswers = new Map(); // what each call of a fake answered (lane w9am: a callback's spy answers the same)
    handedDraws(env, spec.handedParams, { standIns: true });
    if (!broken('new-test-world')) env.answers = []; // (lane w9al) the world's answers to this call, its drives' included, in request order (fake.mjs answerOf)
    env.timeoutStop = null; worldDeadline.stop = null; // (lane m-speed, design/load-cpu-bound.md) which bound stops this input, if one does
    // (m-hard-ask, design/new-unit-starts.md) the draw's own meets (the pairs its gates compared and did not meet: a keyed
    // read whose table holds keys the id does not name), recorded as a member's draw records them (drawMeets), so the
    // reach search starts from a draw whose run recorded one and lists them first. LEAN_BREAK=new-unit-meet-starts: none
    // only the unit's keyed reads and lookups (the key a drawn table holds): a compare's meet stays the search's own
    const ownMeets = broken('new-unit-meet-starts') ? null : drawMeets(); if (ownMeets) { ownMeets.arm(env); env.siteState.meetOnly = new Set(newProbes.entry.meets.filter((m) => m.kind === 'keyed' || m.kind === 'lookup').map((m) => `${newProbes.abs}:${m.k}`)); }
    const observation = injectedCut('candidate', i) ?? await observe({ env, unit: picked }, spec, inputs, ms); // (m-hard-ask) the tests' injected cut first
    const answers = env.answers ?? []; env.answers = null;
    // (lane h28-newfile) a call that threw the ReferenceError of a free name the host sets: the name is held from the
    // load on, and this input is drawn again under it (heldFreeOf)
    { const free = heldFreeOf(observation.raw?.threw); if (free) { runFreeHeld.add(free); if (ownMeets) env.siteState.meetOnly = null; i--; continue; } }
    if (ownMeets) { const h = env.siteState.meetHolds ?? 0; bound.meetHolds = { draws: (bound.meetHolds?.draws ?? 0) + 1, max: Math.max(bound.meetHolds?.max ?? 0, h), total: (bound.meetHolds?.total ?? 0) + h }; } // (m-hard-ask, design/new-unit-starts.md) the values the draws' meet sites held, per call at most
    if (ownMeets) { env.siteState.meetOnly = null; ownMeets.keep({ from: i, changes: [] }, env, !!observation.outcome && Object.hasOwn(observation.outcome, 'threw'), answers); } // (m-merge-lean, candidate 37) a harness stop (a clock cut) carries no outcome
    const withMeets = (w) => { if (ownMeets) { Object.defineProperty(w, 'meets', { value: ownMeets.of({ from: i, changes: [] }), enumerable: false }); Object.defineProperty(w, 'armed', { value: true, enumerable: false }); } return w; }; // armed (design/replay-armed.md): the draw's run was armed
    // (lane m-speed, design/load-cpu-bound.md) a stop by the call's wall guard under its CPU bound is the harness's: no
    // observation of the code, the input skipped and counted (as an input the load refused), the draws go on; any other
    // timeout names the bound that stopped it (the call's CPU or the await's scaled wall). LEAN_BREAK=load-cpu-bound: as before
    const stopBy = !broken('load-cpu-bound') && observation.harness ? env.timeoutStop ?? worldDeadline.stop ?? null : null;
    if (observation.harness === 'timeout' && !broken('clock-cuts')) { newCuts.push({ input: i, parent: null, candidate: stopBy?.memory ? 'call, memory' : stopBy?.guard ? 'call, starved' : stopBy?.bound ?? observation.cutBy ?? 'unknown' }); bound.clockCuts = clockCutsRecord(newCuts, i + 1, null); } // (m-hard-ask, design/clock-cuts.md)
    if (stopBy?.guard) { harnessStops++; harnessFirst ??= `input ${i}: the call used ${stopBy.cpuMs} ms of CPU in ${stopBy.wallMs} ms of wall, under its CPU bound of ${stopBy.ms} ms`; if (i < n - 1 || refused.length + harnessStops < n) continue; if (harnessStops === n) return stop({ inputs: i, reason: `harness: wall guard on every input (${harnessStops} of ${n}): the machine kept the unit's calls from a core, no observation of the code (first, ${harnessFirst})`, harnessStops: { inputs: harnessStops, first: harnessFirst } }); continue; }
    if (stopBy && observation.harness === 'timeout') observation.harness = stopBy.bound === 'call' ? (stopBy.memory ? `timeout (the call's memory bound: ${stopBy.memory.usedMb} MB of the heap in use, ${stopBy.memory.grownMb} MB of them built in this call; the heap's limit ${stopBy.memory.limitMb} MB)` : `timeout (the call's CPU bound of ${stopBy.ms} ms: ${stopBy.cpuMs} ms of CPU)`) : `timeout (the await's wall bound of ${stopBy.wallMs} ms${stopBy.unsettled ? ' with nothing armed to settle it' : ''}, the machine's load factor ${stopBy.loadFactor})`;
    if (observation.harness) { addInput(record, inputEntry(record, { i, family: step ? 'edge' : 'seeded', step, args: shown, admitted: 'unknown', observation, hits: env.siteState?.hits ?? null, asked: true })); return stop({ inputs: i, reason: `input ${i}: ${observation.harness}` }); }
    const threw = Object.hasOwn(observation.outcome, 'threw');
    if (!threw && madeInputs.has(i)) madeReturned++;
    if (threw) { faults++; if (faultExamples.length < 3) faultExamples.push({ input: i, error: observation.outcome.threw }); if (!broken('first-throw') && throwsSeen.length < 64) { try { throwsSeen.push(throwOf(observation.raw?.threw, abs, opts.testsRoot ?? path.dirname(abs))); } catch { /* a throw that refuses to be read */ } } }
    for (const [key, value] of env.cache) if (value && value.__isFake) fakes.add(key);
    // (lane hs-load-closers-2, design/hs-load-closers-2-call-links.md) a package the loader linked by name while the call ran
    // (the packages of a module the unit imports dynamically, linked when the import runs) is a package the run linked by
    // name, as one the load linked is: its specifier is the writer's (`specifiers`), so a case's call of its member is
    // stubbed by a module mock (new-test.mjs surfaceOf), which the runner applies to the dynamic import too (vi.mock and
    // jest.mock hoist over the test file's whole module graph). Before, only the load's own packages were named; a request
    // of a package linked at the call was `a package the run did not link by name`.
    // LEAN_BREAK=hs-load-closers-2-call-links: the load's packages alone, as before
    if (!broken('hs-load-closers-2-call-links')) for (const f of loaded.linked?.() ?? []) fakes.add(f);
    const shape = { outcome: threw ? 'threw' : 'returned', trace: observation.trace.map(({ op, path }) => ({ op, path })), pending: observation.pending.map(x => x.op) };
    for (const { path: p } of observation.trace) { const k = pathKind(p); if (k) noteWorld(env, k.kind, k.name, 'run', k.answer); } // (lane w9cs) the run's reads by provenance (the record's new:world rows)
    worldAll.push(worldRows(env));
    const key = JSON.stringify(shape); const entry = shapes.get(key) ?? { ...shape, inputs: 0 }; entry.inputs++; shapes.set(key, entry);
    // the declaration's reading of this input (design/w1h-new-units.md): a record is a fact only about a call the
    // declaration admits and the world did not answer
    reach.inputs++;
    let ok = !declared ? 'unknown' : broken('admitted-input') ? 'yes' : admitted(declared, inputs, { nullable, exactOptional });
    // (lane w9av) an input admitted only through a stand-in, lean's handle for a type it cannot read (declared.mjs
    // unresolvedHandle): its closed call is a case of the test alone, never a fact
    // LEAN_BREAK=w9av-stand-in: a stand-in input is admitted as any other, and its call is a fact
    const standIn = ok !== 'yes' && !!declared && admitted(declared, inputs, { nullable, exactOptional, standIn: true }) === 'yes';
    if (standIn && broken('w9av-stand-in')) ok = 'yes';
    const only = standIn && ok !== 'yes'; // a case of the test alone
    const world = broken('closed-call') ? [] : [...reach.graphWorld, ...observation.trace.map(({ op, path }) => `${op} ${path}`)];
    addInput(record, inputEntry(record, { i, family: step ? 'edge' : 'seeded', step, args: shown, admitted: ok === 'yes' ? 'yes' : standIn ? 'stand-in' : !declared ? 'unknown' : 'no', observation, hits: env.siteState?.hits ?? null, asked: world.length > 0 }));
    if (ok !== 'yes' && !standIn) { reach.notAdmitted++; if (declared) refusedParams(reach, declared, inputs, { nullable, exactOptional }, reading, unit); continue; }
    if (only) reach.standIn.inputs++; else reach.admitted++;
    // every admitted call is a case (new-test.mjs, callCase): the same record whether the unit itself or (lane w9be) an
    // exported caller of it was drawn
    const caseOf = () => {
      const c = callCase({ i, step, shown, env, observation, decl, threw, thenable, sync, world, answers, graph: reach.graphWorld });
      if (c && !only && !broken('written-argument-state') && !threw && observation.raw?.returned === undefined &&
          !world.length && !observation.drives?.length && !observation.pending?.length) {
        const writes = changedArgumentValues(shown, observation.heap);
        if (writes.length) c.argumentWrites = writes;
        if (mutableExports.length && shown.every((v) => v === null || ['number', 'string', 'boolean'].includes(typeof v))) {
          const updates = [];
          for (const name of mutableExports) {
            const value = loaded.bindingValue(name);
            if ((value === null || typeof value === 'string' || typeof value === 'boolean' || (Number.isFinite(value) && !Object.is(value, -0))) &&
                !Object.is(loaded.exports[name], value)) updates.push({ name, value });
          }
          if (updates.length) c.exportWrites = updates;
        }
      }
      return c;
    };
    if (world.length) {
      if (only) reach.standIn.world++; else reach.world++; for (const w of world.slice(0, 3)) reach.worldOps.set(w, (reach.worldOps.get(w) ?? 0) + 1);
      if (broken('new-test-cases')) continue;
      const c = caseOf(); if (c) cases.push(withMeets(withRunRecord({ ...c, ...(only ? { standIn: true } : {}) }, c)));
      continue;
    }
    if (only) reach.standIn.closed++; else reach.closed++;
    if (!broken('new-test-cases')) { const c = caseOf(); cases.push(withMeets(withRunRecord({ ...c, ...(only ? { standIn: true } : {}) }, c))); } // (lane w9cb) the head's case record (callCase), w9av's stand-in mark on it
    if (only) continue; // (lane w9av) a stand-in's call is no fact
    const named = { input: i, args: shown, ...(step ? { edge: declared.params[step.param]?.name ?? `arg${step.param}` } : {}) };
    const wide = declared.params.some((p, k) => p.spec?.all && !(p.optional && inputs[k] === undefined)); // admitted only because a parameter's type is any or unknown, which admit every value: a validator's own rejection reads so
    if (threw) {
      if (declaredThrow(decl, observation.raw?.threw)) continue; // a throw the declaration names (`@throws {T}`, `asserts`, `never`) is the declared behaviour
      const missing = platformGap(observation.raw?.threw);
      if (missing) { book.add(coverage('draw', `the unit reads the global \`${missing}\`, which lean's sandbox does not define (${missing in globalThis ? 'Node holds it' : 'the build or the host defines it, or no binding does'})`), `coverage global ${missing}`); continue; } // lean's sandbox, not the unit
      const error = thrownText(observation.raw?.threw, observation.outcome.threw);
      const built = broken('fault-origin') ? 'engine' : builtBy(observation.raw?.threw); // (lane w9k) the unit's own `throw new E(...)`, or an error the engine raised
      book.add({ kind: 'new:fault', ...named, ...(wide ? { wide: true } : {}), error, built, how: !sync && thenable ? 'rejected' : 'threw', claim: 'on this input, which the declared parameter types admit, the unit threw (or its promise rejected); no claim that the unit is wrong to' }, `fault ${error.name ?? ''} ${template(withoutInputs(rawMessage(observation.raw?.threw) ?? error.message ?? JSON.stringify(error), inputs))}`); // one record per error and message template: a message that quotes the input is one outcome
      continue;
    }
    if (observation.drives?.length && !broken('shape-drives')) continue; // the observer drove functions the unit handed out (run.mjs driveWindow), after the return: they may have written into the value
    const promised = (decl?.returns && !decl.inferred ? /^Promise(?:Like)?</.test(decl.returns.replace(/\s+/g, '')) : false) || spec.isAsync;
    if (promised !== thenable) continue; // the awaited value is what the declaration's argument types; a promise the type does not name is not read
    const value = observation.raw?.returned;
    if (holdsElement(value)) continue; // a rendered element is lean's own representation of JSX, not the value React would return
    const shapeRead = !(broken('declared-shape') || !decl || decl.inferred || decl.voidLike || !declared?.returns);
    if (shapeRead && member(declared.returns, value, declared.defs, { nullable, side: 'output' }) === 'no') {
      book.add({ kind: 'new:shape', ...named, returned: render(value), declared: decl.returns, mismatch: mismatch(declared.returns, value, declared.defs, { nullable, side: 'output' }), claim: 'on this input the unit returned a value that is not one of its declared return type' }, `shape ${value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value}`); // one record per kind of value returned outside the type, its first input named
      continue;
    }
    // (lane w9k) NaN out of an input that holds none: no number the call was handed is NaN or infinite, and the value it
    // returned is NaN or holds one (a field or element, within three levels of plain arrays and objects). -0 is not read:
    // it equals 0 under every comparison but Object.is and a division, so a -0 is a fact no reader acts on
    const nan = broken('nan-fact') || decl?.voidLike ? null : nanAt(value);
    if (nan !== null && finiteInputs(inputs)) { book.add({ kind: 'new:nan', ...named, returned: render(value), at: nan, claim: 'on this input, which holds no NaN and no infinite number, the unit returned NaN (or a value holding NaN at `at`)' }, `nan ${nan.replace(/\[\d+\]/g, '[]')}`); continue; }
    if (value !== undefined) bases.push({ i, step, shown, returned: rendered(value), after: inputs.map(rendered) }); // a closed call that returned a value: a candidate base of the parameter trials below
  }
  // (design/observed-members.md) a case an observed-in-runner test may hold (inputs it states, an outcome it returned) is
  // run twice more on the same inputs, the world's answers drawn again (other environment seeds): its outcomes there are
  // `varied`, and the writer asserts only the members equal on the three runs (new-test.mjs observedMembers), so a plain value
  // computed from a world answer is never stated. At most OBSERVED_INPUTS cases, the writer's own count.
  // LEAN_BREAK=observed-members: no second run
  if (!broken('observed-members')) {
    let left = OBSERVED_INPUTS;
    for (const c of cases) {
      if (left <= 0) break;
      if (c.via || c.receiver || c.standIn || !Array.isArray(c.args) || !Object.hasOwn(c.outcome ?? {}, 'returned') || typeof c.i !== 'number') continue;
      left--;
      const outs = [];
      for (const vs of VARIED_SEEDS) try {
        const i = c.i, env = Environment.writer(seed + vs, i); env.shapes = spec; if (vs === VARIED_SEEDS[VARIED_SEEDS.length - 1]) env.handlesOnly = true;
        const loaded = await loadCandidate(path.resolve(candidate), env, options, ms, sources);
        const picked = pickUnit(loaded.exports, spec, env); if (!picked) continue;
        await new Promise((r) => setImmediate(r));
        env.trace.length = 0; env.pending.length = 0; pastLoad(env);
        const step = i < edges ? plan[i] : null, drawn = inputsFor(spec, seed, i, env), inputs = step ? edgeInput(drawn, step) : drawn;
        env.argPool = inputs.filter((x) => x && (typeof x === 'object' || typeof x === 'function') && x.__isFake);
        if (newProbes) env.siteState.hits = callHits(env);
        env.callAnswers = new Map(); handedDraws(env, spec.handedParams, { standIns: true });
        if (!broken('new-test-world')) env.answers = [];
        env.timeoutStop = null; worldDeadline.stop = null;
        const o = await observe({ env, unit: picked }, spec, inputs, ms);
        if (!o.harness && o.outcome) outs.push(o.outcome);
      } catch { /* a run that failed: the writer asserts no member of this case */ }
      if (outs.length === VARIED_SEEDS.length) c.varied = outs;
    }
  }
  // (lane r3-replay, design/recorded-replay.md) the recorded calls of the unit are its first cases: each revived and run as
  // a draw is, after the draws (their seeds, numbers and clock as with none), and put before them, so the written test's
  // first cases are the repository's own calls. A method's are its receivers' (memberCases). LEAN_BREAK=recorded-replay: none
  // (lane r3-replay) with no recorded call of the unit handed in, lean's own observation of the repository's tests that
  // reach its module (observed.mjs observeCalls, the pair path's late phase) is the source: the same form, the same cases.
  // It finds the tests as the pair path does (observed.mjs findTests: a walk of the package folder, no run when none
  // reaches the module) and runs them under a quarter of the unit's seconds (OBSERVE_SHARE). LEAN_BREAK=recorded-observe:
  // the file alone. Opt-in, off by default (the lead, 2026-11-16): on six real new units it recorded 0 calls (the tests
  // that ran never loaded the unit's real module: a faked workspace package, a test that starts a real binary, a runner
  // condition), at a quarter of the unit's seconds; LEAN_NEW_UNIT_OBSERVE=1 turns it on (design/recorded-replay.md)
  if (process.env.LEAN_NEW_UNIT_OBSERVE === '1' && !broken('recorded-replay') && !broken('recorded-observe') && !recordedOf(recordedCalls, { unit, names: recordedNames }).length) {
    stageClock.leave(); stageClock.enter('observed');
    let seen; try { seen = await observeCalls({ parent: null, candidate, unit, aliases: opts.candidateAlias ? [opts.candidateAlias] : [], prTests: opts.tests ?? [], seed, ms, project, maxCalls: n, budgetMs: unitSecondsValue(opts.unitSeconds) * 1000 * OBSERVE_SHARE, loader: { loadCandidate, setVirtual, runTests } }); } catch (e) { seen = { calls: [], files: [], error: String(e?.message ?? e).slice(0, 160) }; }
    bound.observed = { calls: seen.found?.recorded ?? 0, kept: seen.calls.length, files: seen.files.length, ...(seen.skipped ? { skipped: seen.skipped } : {}), ...(seen.stopped ? { stopped: seen.stopped } : {}), ...(seen.error ? { error: seen.error } : {}) };
    recordedCalls = [...recordedCalls, ...seen.calls.map((c) => ({ unit, file: null, args: c.args, this: c.this, construct: c.construct, outcome: c.outcome, test: c.test, testFile: c.file, nested: c.nested, from: 'observed' }))];
  }
  if (!spec.isMethod && reach.graphWorld && !broken('recorded-replay')) { const own = await recordedCases({ file: candidate, spec, decl, unit, seed, options, ms, sources, graph: reach.graphWorld }); if (own.length && !broken('new-test-cases')) cases.unshift(...own); bound.recorded = { calls: recordedOf(recordedCalls, { unit, names: recordedNames }).length, cases: own.length }; }
  // (lane w9k) a parameter the returned value does not depend on: each base input run again, then with that parameter
  // alone replaced by a different drawn value; when every trial returns the same value and leaves the other arguments
  // as the base left them, the record names the parameter (new:unread when the body never names it, new:ignored when it
  // does). A base whose second run differs from its first refuses the trials: the unit is not deterministic here
  // the bases: the first input of each distinct returned value, then the rest in order, at most BASES. One returned value
  // on every closed call shows no parameter's effect at all (a predicate the draws never satisfy): no trial is made
  const outcomes = new Set(bases.map((b) => b.returned));
  const chosen = [...bases.filter((b, k) => bases.findIndex((x) => x.returned === b.returned) === k), ...bases.filter((b, k) => bases.findIndex((x) => x.returned === b.returned) !== k)].slice(0, BASES);
  if (!broken('ignored-param') && declared && chosen.length >= MIN_TRIALS && (outcomes.size > 1 || broken('trials-constant'))) {
    stageClock.leave(); stageClock.enter('trials');
    for (const r of await parameterTrials({ candidate, unit, options, ms, sources, spec, seed, n, declared, nullable, exactOptional, bases: chosen, reading })) book.add(r, `${r.kind} ${r.param ?? ''}`);
  }
  // the PR's own tests that call the unit (new-tests.mjs): each is run against the candidate under the same sandbox
  stageClock.leave(); stageClock.enter('pr-tests');
  let tests = null;
  if (opts.tests?.length && !broken('pr-tests')) {
    // a test read at its checkout path imports the unit's file there: that file is the candidate when its bytes are the candidate's
    const aliases = opts.candidateAlias && path.resolve(opts.candidateAlias) !== abs && (() => { try { return fs.readFileSync(opts.candidateAlias).equals(fs.readFileSync(abs)); } catch { return false; } })() ? [path.resolve(opts.candidateAlias)] : [];
    // (lane hs-new-code) each test's run names the unit's own statements it completed (`reach`, new-tests.mjs)
    const reachKeys = broken('hs-new-pr-tests') ? null : newProbes?.statements ?? null; // LEAN_BREAK=hs-new-pr-tests
    if (reachKeys) { newProbes.aliases = new Set(aliases.map((a) => path.resolve(a))); for (const a of newProbes.aliases) sources.delete(a); } // compiled again, with the probes
    tests = await runTests({ candidate: abs, aliases, unit, testFiles: opts.tests.map((t) => path.resolve(t)), ms, seed, load: (file, env, extra) => loadCandidate(file, env, options, ms, sources, { ...extra, noDraw: true }), graphWorld: (loaded) => graphWorld(loaded, sources, TEST_MODULES), options, reach: reachKeys });
    for (const r of tests.records) book.add(r, `${r.kind} ${r.file}:${r.test}`);
    const prTests = reachKeys ? prTestsRecord(tests.outcomes, opts.testsRoot) : null;
    if (prTests) book.add(prTests, 'pr-tests');
  }
  // (new-unit tests) a test for the unit from its closed calls: the record new:proposed-test, or a coverage record naming why none
  stageClock.leave(); stageClock.enter('writer');
  if (!broken('new-test')) {
    let proposed;
    const writerNotes = [];
    // (lane w9be) an exported caller of an unexported unit drawn as the unit is, the unit's own probes counting what it completes
    const budget = { until: null }; const receiverBudget = () => { budget.until ??= receiverUntil(); return budget; }; // (lane w9bj) one bound for all of the unit's receiver draws
    const drawCaller = (caller, recipe = null) => callerCases({ candidate, caller, reading, project, options, ms, sources, seed, n, nullable, exactOptional, fakes, budget: receiverBudget, recipe }); // (lane hs-survivor-search) `recipe`: one draw again with its changes
    // (lane w9bj) a member unit drawn on receivers a test builds (memberCases); LEAN_BREAK=new-test-receiver: none
    const drawMember = spec.isMethod && declared && !broken('new-test-receiver') ? () => memberCases({ candidate, member: unit, spec, decl, declared, reading, project, options, ms, sources, seed, n, nullable, exactOptional, fakes, budget: receiverBudget() }) : null;
    try {
      const exported = exportKind(reading, unit);
      // (lane w9bg) the body's runs are a script's unit's cases; (lane w9bh) a script has no export, so its unit never goes to callers
      const script = exported === false && !broken('new-test-script') && isScript(reading.sf) ? await scriptCases({ abs, options, ms, sources, seed, runs: Math.min(n, SCRIPT_RUNS) }) : null;
      // (lane w3d) the reach search on the unit's own statements, when the closed calls leave some uncompleted
      // (lane hs-member-search) a class member's search runs on its receivers' draws (memberSearch)
      // (lane hs-writer-reach) a top-level unit no export names is searched too: its own draws are a test's cases under the
      // export the proposal adds (new-test.mjs needsExport), and its run picks it as they do (run.mjs pickUnit __lean_units)
      const searchOwn = broken('new-test-search') ? null : (exported || (exported === false && !script && !broken('hs-writer-reach-unexported'))) && !spec.isMethod ? ownSearch({ abs, spec, decl, declared, edgeSteps: plan.slice(0, edges), seed, n, ms, options, sources, nullable, exactOptional, graph: reach.graphWorld ?? [], unitSeconds: opts.unitSeconds }) : spec.isMethod && declared && drawMember ? memberSearch({ candidate, spec, decl, declared, reading, project, options, ms, sources, seed, n, nullable, exactOptional, unitSeconds: opts.unitSeconds }) : null;
      proposed = await writeNewTest({ candidate: abs, note: value => writerNotes.push(value), publicCall: route, proveRoute, loadWorld: freshLoads === n && n > 1 && loadWorld?.length ? loadWorld : null, sourceName: opts.sourceName ?? null, unit, spec: Object.defineProperty({ ...spec, exported }, 'fixtures', { value: spec.fixtures, enumerable: false }), script, decl, declared, handedParams: spec.handedParams ?? null, nullable, exactOptional, cases, record, specifiers: [...fakes].filter((f) => !/^(?:module|global):/.test(f)), specifierKinds: lastKinds, heldGlobals: [...heldGlobals].sort(), statements: newProbes?.statements ?? null, lines: newProbes?.lines ?? null, seed, n, ms, options, sources, load: (file, env, extra) => loadCandidate(file, env, options, ms, sources, { ...extra, noDraw: true }), reading, project, drawCaller, drawMember, searchOwn }); }
    catch (e) { proposed = { kind: 'new:coverage', phase: 'test', reason: `the test writer failed: ${String(e?.message ?? e).slice(0, 200)}${failurePlace(e)}` }; }
    // (m-hard-ask, design/real-or-fake.md) a run that read the runtime's identity: an expected value may state the runner's
    // Node release, which the checker pins per repository, so no test is written and the row names the reads
    if (proposed?.kind === 'new:proposed-test' && identityReads().length) proposed = { kind: 'new:coverage', phase: 'test', reason: `the run read the runtime's ${identityReads().map((n) => `process.${n}`).join(', ')}: a test would state the Node release of this machine, which the checker pins per repository` };
    // (m-hard-ask, the lead's (iii)) a unit that used a member its load read quietly: an expected value would state lean's
    // handle, not the runner's value, so no test is written and the row names the members used
    { const seen = JSON.stringify([book.list(), worldAll]), used = [...new Set([...quietCoreUsed(), ...quietCoreReads().filter((m) => new RegExp(`(?:module:(?:node:)?|\b)${m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[.(\\[#]`).test(seen))])].sort(); // the uses the cases' requests name (they run in the runner's child)
      if (proposed?.kind === 'new:proposed-test' && used.length) proposed = { kind: 'new:coverage', phase: 'test', reason: `the run used ${used.join(', ')}, which its load read as lean's handle: a test would state that handle's answer, not the runner's value` }; }
    if (!realGraph() && !broken('load-time-world') && (proposed?.kind === 'new:coverage' || proposed?.observed)) {
      const bindings = requestedBindings(reading, unit, fakes, FREE_PASSES);
      if (bindings.length) book.add({kind:'new:load-request', bindings}, 'load bindings');
    }
    if (proposed) {
      book.add(proposed, `${proposed.kind} proposed`);
      if (proposed.kind === 'new:proposed-test') {
        for (const note of writerNotes) book.add(note, note.kind);
      }
    }
    if (provisionalReads().length) book.add({ kind: 'new:provisional', members: provisionalReads(), claim: 'members a copy of a core object read at load, answered by a stand-in of their real kind: a written test counts only if a second value of each moves nothing and the repository\'s runner passes it' }, 'new:provisional'); // (the lead's quiet by confirmation)
    if (quietCoreReads().length) book.add({ kind: 'new:quiet', members: quietCoreKinds(), claim: 'core-object members the load read as lean\'s handle and never used: the test does not exercise them' }, 'new:quiet'); // (m-hard-ask, the lead's (iii))
  }
  // (lane hs-new-code, design/hs-new-code.md) what the draws did, as the row carries it to DA: a unit that threw on every
  // input it ran is never decided by a test of it (harness/da/outcomes.py). LEAN_BREAK=hs-new-draws: no record
  const returnedDraws = Math.max(0, n - refused.length - faults);
  const firstThrow = !broken('first-throw') && faults > 0 && returnedDraws === 0 && throwsSeen.length ? (({ kind, ...first }) => ({ ...first, same: throwsSeen.filter((t) => t.kind === kind).length, of: throwsSeen.length }))(throwsSeen[0]) : null; // (lane m-hard-ask-first-throw)
  // (m-merge-lean, design/written-reach.md) what the written test reached, beside the draws: the draws' words stay true to
  // the draws, and the cases the writer's search kept that reached the body say how their input was made
  const written = broken('written-reach') ? null : book.list().find((x) => x?.kind === 'new:proposed-test' && x.written)?.written ?? null; // the written test's record, as the book holds it
  const writtenSaid = written?.reachedBody ? `; the written test reached the body in ${written.reachedBody} of its ${written.cases} case(s) (${Object.entries(written.reachedBy).filter(([, v]) => v).map(([k, v]) => `${v} ${k}`).join(', ')})${written.reachedBy.stateWritten ? `; reached by a state written directly: ${(written.stateMembers ?? []).join(', ') || 'a member'}` : ''}` : '';
  // (design/guard-targets.md) the inputs made from the unit's guards: how many, how many returned, the guards' lines, and
  // how each instance was built (the runtime table, its own constructor, a real builtin, an object of its prototype: a fake)
  const guardLines = [...new Set((spec?.changed ?? []).flatMap((t) => t.lines ?? []))].sort((a, b) => a - b);
  const madeFromGuard = (madeInputs.size || twinInputs) && !broken('guard-targets') ? { made: madeInputs.size, returned: madeReturned, ...(twinInputs ? { twins: twinInputs } : {}), ...(guardLines.length ? { lines: guardLines } : {}), ...(instancesSeen.size ? { instances: [...instancesSeen.values()] } : {}) } : null;
  const madeSaid = madeFromGuard ? `; ${madeFromGuard.made} input(s) made from the guard${guardLines.length ? (guardLines.length > 1 ? 's at lines ' : ' at line ') + guardLines.join(', ') : 's'}, ${madeFromGuard.returned} returned` : '';
  if (!broken('hs-new-draws')) book.add({ kind: 'new:draws', ...(MEASURE_SEARCH && aidSites?.length ? { aidSites } : {}), drawn: n, refused: refused.length, faults, returned: returnedDraws, ...(firstThrow ? { firstThrow } : {}), ...(written ? { written } : {}), ...(madeFromGuard ? { madeFromGuard } : {}), claim: `of ${n} drawn inputs, ${refused.length} skipped (the module's evaluation refused their world), ${faults} threw, the rest returned${madeSaid}${writtenSaid}${spec?.patternsNotRead?.length ? `; not read: the guard's pattern ${spec.patternsNotRead.map((p) => `${p.pattern} (imported as ${p.name})`).join(', ')} holds a construct the pattern sampler does not read` : ''}` }, 'draws');
  if (harnessStops) { bound.harnessStops = { inputs: harnessStops, first: harnessFirst }; book.add(coverage('draw', `${harnessStops} of ${n} inputs stopped by the harness's wall guard (the machine kept the call from a core, under its CPU bound): no observation (first, ${harnessFirst})`)); }
  if (refused.length) { bound.refusedWorlds = { inputs: refused.length, first: refused[0], reason: refusedReason }; book.add(coverage('load', `${refused.length} of ${n} inputs skipped: the module's evaluation refused their drawn world (first, input ${refused[0]}: ${refusedReason})`)); }
  { const rows = mergeWorldRows(worldAll); if (rows) book.add({ kind: 'new:world', rows: rows.sort((a, b) => b.n - a.n).slice(0, 48), claim: 'the world values this unit\'s inputs met, by provenance kind, name, when (load, run) and what lean answered; no claim about the unit' }, 'world'); } // (lane w9cs, design/w9cs-world-model.md rule 5)
  if (realGraph() && [...linkedKept.keys()].some((m) => fakes.has(m))) book.add({ kind: 'new:kept', modules: [...linkedKept].filter(([m]) => fakes.has(m)).map(([module, reason]) => ({ module, reason })).sort((x, y) => x.module.localeCompare(y.module)), claim: 'the modules this second attempt kept as lean\'s handles: a real module that throws at load stays a handle, and so does every importer that reads it at load' }); // (m-hard-ask, design/real-or-fake.md) the keep
  if (!reach.closed) book.add({ ...coverage('draw', decl?.overloaded ? 'the unit is overloaded: its callers are admitted by its overload signatures, which this reading does not take one by one' : !declared ? 'the declaration was not read' : reach.admitted === 0 ? `no drawn input is one the declared types say they admit (${reach.notAdmitted} of ${reach.inputs}: a parameter type lean reads as opaque, a type parameter, or a draw wider than the declaration)${standInText(reach)}` : `every admitted input reached the world (${reach.world} of ${reach.admitted}): ${[...reach.worldOps.keys()].slice(0, 4).join('; ')}`), ...(reach.params ? { params: refusedSummary(reach.params) } : {}) }, 'coverage draw');
  // (design/written-reach.md, the lead's ruling of 24 Nov) a written test that reaches the body by setting a member of the
  // receiver pins what the code does on that state, and its planted changes prove it can fail: the row stays NEW and says
  // how the body was reached (new:draws written and its claim). It would be open only when the value written cannot be a
  // value of the member by its declared type; this reading cannot tell that, so no such row is open
  const stateOnly = false;
  // (design/guard-targets.md, the wrong-decision rule) the only draws past the guards were made from them, and the written
  // test holds no case of them: it walks the refused path alone, so the row asks, naming the guard and the count
  const madeUnwritten = !stateOnly && !!madeFromGuard && madeFromGuard.returned > 0 && returnedDraws === madeFromGuard.returned && !(written?.reachedBy?.madeFromGuard > 0);
  const askWhy = stateOnly ? `reached only by a state written directly: ${(written.stateMembers ?? []).join(', ') || 'a member'}`
    : madeUnwritten ? `${madeFromGuard.returned} input(s) made from the guard${guardLines.length ? (guardLines.length > 1 ? 's at lines ' : ' at line ') + guardLines.join(', ') : 's'} returned${madeFromGuard.instances ? ' (' + madeFromGuard.instances.map((m) => m.cls + ': ' + m.how).join('; ') + ')' : ''}, and the written test holds no case of them: it asserts the refused path alone` : null;
  return { ...base, verdict: askWhy ? 'ASK' : 'NEW', ...(askWhy ? { reason: askWhy } : envDrawn ? { reason: drawnWords({ draws: new Map(Object.entries(envDrawn.draws)), sources: new Map(Object.entries(envDrawn.sources)) }) } : {}), loaded: true, inputs: n, seed, fakes: [...fakes].sort(), faults, faultExamples, traceShape: [...shapes.values()], bound, records: book.list(), declaration: declarationRecord(decl, reach, nullable, edges), ...(record ? { behaviour: record.summary ?? null } : {}), ...(tests ? { tests: tests.summary } : {}), ...(networkDenied() ? { sandbox: sandboxEntry() } : {}), ...(opts.sandboxSpawn ? { sandboxSpawned: spawnRefusals() } : {}) };
}

// a call as a test restates it (new-test.mjs): its input, its outcome, the statements of the probed unit it completed; the
// drives of what it handed out (lane w9am), whose requests are the case's world too (lane w9as: the stubs answer them in
// request order); the calls of a callback it was handed (lane w9am), which the test's spy answers; when it asked the world
// or its reach names it, what the world answered (lane w9al). A case's value is the one the call returned, before the
// drives called what it handed out (they may write into it). A closed call that drew Math.random carries its draws in its
// world. (lane w9bh) One shape for the unit's own calls and for an exported caller's (lane w9be callerCases)
// ----- (lane hs-writer-timers, design/hs-writer-timers.md) the timers of a case, on the clock its observation began at -----
// lean's virtual clock (fake.mjs arm, run.mjs onClock and runTimers) fires the timers a call armed in due order: while the
// unit awaits and nothing else moves, and after the call settled. The trace holds each firing (`fire setTimeout [due]`);
// the case's world holds the clock it began at, so each firing is an instant of the call's own time line, and the timers
// left armed (an interval's next turn, a loop's turn past the budget, a timer a throwing call left) with their instants:
// the writer restates the firings with the runner's fake timers (new-test.mjs timerPlan). LEAN_BREAK=hs-writer-timers: none
const timersFrom = new WeakMap();
// (lane m-hard-ask-first-throw) the first throw of a new unit whose every draw threw, as its row carries it (new:draws
// `firstThrow`): the message as thrown (an own data property, 200 characters at most), its class, its site (the first frame
// outside lean's own files: `program` when it is the unit's own file, `loaded` when it is another file of the checkout the
// unit loaded, `world` when no frame of the checkout holds it, a frame of lean's world or of the runtime), who raised it
// (`world-fault`: a fault lean's world raised; `missing`: a name or a module the run does not give; `world-shape`: a member
// of a value of the wrong shape, read or called; `program`: the code's own throw), and how many of the draws that threw
// threw that same kind (`same` of `of`). Read from the draws already made; no run more. LEAN_BREAK=first-throw: no field
const LEAN_OWN_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..') + path.sep; // lean's own code: its exec folder and the files beside it, never a folder of programs under it (tests/pairs)
const leanOwn = (f) => f.startsWith(LEAN_OWN_DIR) && (f.startsWith(LEAN_OWN_DIR + 'exec' + path.sep) || !f.slice(LEAN_OWN_DIR.length).includes(path.sep));
const ownData = (e, k) => { try { const d = e && (typeof e === 'object' || typeof e === 'function') ? Object.getOwnPropertyDescriptor(e, k) : null; return d && Object.hasOwn(d, 'value') && typeof d.value === 'string' ? d.value : null; } catch { return null; } };
// the stack V8 keeps on the error: an own data property, or the engine's own accessor (a getter of native code, never one the program wrote)
const ownStack = (e) => { const v = ownData(e, 'stack'); if (v !== null) return v; try { const d = e && typeof e === 'object' ? Object.getOwnPropertyDescriptor(e, 'stack') : null; if (d?.get && /\{\s*\[native code\]\s*\}\s*$/.test(Function.prototype.toString.call(d.get))) { const s = d.get.call(e); return typeof s === 'string' ? s : null; } } catch { /* a value that refuses */ } return null; };
const protoName = (e) => { try { for (let p = e; p; p = Object.getPrototypeOf(p)) { const d = Object.getOwnPropertyDescriptor(p, 'name'); if (d && typeof d.value === 'string' && d.value) return d.value; } } catch { /* a value that refuses */ } return null; };
export function throwOf(e, unitFile, root) {
  const message = (ownData(e, 'message') ?? (typeof e === 'string' ? e : e === null || e === undefined ? String(e) : typeof e)).slice(0, 200);
  const name = (e !== null && typeof e === 'object') || typeof e === 'function' ? protoName(e) ?? 'Object' : typeof e;
  const frames = String(ownStack(e) ?? '').split('\n').slice(1).map((l) => /\(?((?:file:\/\/)?\/[^()\s]+?):(\d+):\d+\)?\s*$/.exec(l.trim())).filter(Boolean).map((m) => ({ file: m[1].replace(/^file:\/\//, ''), line: Number(m[2]) }));
  const own = frames.find((f) => !leanOwn(f.file) && !f.file.startsWith('node:') && !/[\\/]node_modules[\\/]/.test(f.file));
  const frame = !own ? 'world' : path.resolve(own.file) === path.resolve(unitFile) ? 'program' : 'loaded';
  const site = own ? { file: root ? path.relative(root, own.file) : path.basename(own.file), emittedLine: own.line, frame } : { frame }; // emittedLine: the line of lean's compiled text of the file (its marks above), no source line: lean keeps no map
  const by = /^fault: /.test(message) ? 'world-fault' : /is not defined|Cannot find module|does not provide an export|is not exported|Cannot resolve/.test(message) ? 'missing' : /Cannot read propert|Cannot set propert|is not a function|is not iterable|is not a constructor|Cannot convert|Cannot destructure|of undefined|of null/.test(message) ? 'world-shape' : 'program';
  return { message, name, site, by, kind: `${by}:${name}:${message.replace(/\d+/g, 'N').replace(/(['"`]).*?\1/g, 'Q').slice(0, 80)}` };
}
async function observe(side, spec, args, ms) { const from = side.env?.timers?.now ?? 0; const o = await observeRun(side, spec, args, ms); if (o && typeof o === 'object') timersFrom.set(o, from); return o; }
function timersOf(env, observation, requests) {
  if (broken('hs-writer-timers') || !env?.timers || !timersFrom.has(observation)) return null;
  const fired = requests.some((t) => t.op === 'fire'), queue = env.timers.queue;
  if (!fired && !queue.length) return null;
  const from = timersFrom.get(observation);
  return { from, pending: queue.map((e) => ({ kind: e.kind, at: e.due - from, ...(e.interval ? { interval: e.interval } : {}), ...(e.turn ? { turn: true } : {}) })) };
}
// (lane hs-newunit-world3, design/hs-newunit-world3.md rule 7) the functions of a file the writer's loader runs, each marked
// at its body's start: `<state>.ran.add(key)` (the marks' state, env.siteState), the key the body's place in the file's text
// (`fnKey`: line, column and its first characters, the same the reach walk computes on the checker's text), every key the
// emit marked kept beside the file's sites (`keys`). A reach entry inside a function no run entered names nothing the case
// met (new-test.mjs loadsOf); an entry whose function the loader never marked keeps its stop.
export function fnKey(sf, body) { const pos = body.getStart(sf), lc = sf.getLineAndCharacterOfPosition(pos); return `${lc.line + 1}:${lc.character}:${sf.text.slice(pos, pos + 24)}`; }
function ranMarks(keys, stateName, file) {
  return (context) => {
    const f = context.factory;
    const add = (k) => f.createLogicalAnd(f.createPropertyAccessExpression(f.createIdentifier(stateName), 'ran'), f.createCallExpression(f.createPropertyAccessExpression(f.createPropertyAccessExpression(f.createIdentifier(stateName), 'ran'), 'add'), undefined, [f.createStringLiteral(`${file}|${k}`)]));
    return (sf) => {
      const osf = ts.getOriginalNode(sf); // the file as read (an earlier transformer may have updated the node)
      const visit = (node) => {
        const out = ts.visitEachChild(node, visit, context);
        const o = ts.getOriginalNode(node);
        if (!ts.isFunctionLike(out) || !out.body || !o || !o.body || o.body.pos < 0 || o.getSourceFile?.() !== osf) return out;
        let k; try { k = fnKey(osf, o.body); } catch { return out; }
        keys.push(k);
        if (ts.isBlock(out.body)) { const body = f.updateBlock(out.body, [f.createExpressionStatement(add(k)), ...out.body.statements]); return ts.isArrowFunction(out) ? f.updateArrowFunction(out, out.modifiers, out.typeParameters, out.parameters, out.type, out.equalsGreaterThanToken, body) : ts.isFunctionDeclaration(out) ? f.updateFunctionDeclaration(out, out.modifiers, out.asteriskToken, out.name, out.typeParameters, out.parameters, out.type, body) : ts.isFunctionExpression(out) ? f.updateFunctionExpression(out, out.modifiers, out.asteriskToken, out.name, out.typeParameters, out.parameters, out.type, body) : ts.isMethodDeclaration(out) ? f.updateMethodDeclaration(out, out.modifiers, out.asteriskToken, out.name, out.questionToken, out.typeParameters, out.parameters, out.type, body) : ts.isConstructorDeclaration(out) ? f.updateConstructorDeclaration(out, out.modifiers, out.parameters, body) : ts.isGetAccessorDeclaration(out) ? f.updateGetAccessorDeclaration(out, out.modifiers, out.name, out.parameters, out.type, body) : ts.isSetAccessorDeclaration(out) ? f.updateSetAccessorDeclaration(out, out.modifiers, out.name, out.parameters, body) : (keys.pop(), out); }
        if (ts.isArrowFunction(out)) return f.updateArrowFunction(out, out.modifiers, out.typeParameters, out.parameters, out.type, out.equalsGreaterThanToken, f.createParenthesizedExpression(f.createCommaListExpression([add(k), out.body])));
        keys.pop(); return out;
      };
      return ts.visitNode(sf, visit);
    };
  };
}
// (lane hs-newunit-world3, design/hs-newunit-world3.md) the statements a case completes, each with where it completed them:
// the call itself ('') or a drive of a function the unit handed out (`drive#<k>`, the tag fake.mjs driveOf sets when the
// drive draws its first argument). A drive the writer sets aside (new-test.mjs stubRunView: a function a stub runs, or one
// handed to a call that faulted) is no call the test makes, so a statement only it completed is none the test completes.
// Kept beside the case's `reached`, not enumerable (no record holds it). LEAN_BREAK=hs-newunit-world3-drive-reach: none kept
class DriveHits extends Set {
  constructor(env) { super(); this.env = env; this.by = new Map(); }
  add(k) { const d = this.env.answerDrive ?? ''; let s = this.by.get(k); if (!s) this.by.set(k, (s = new Set())); s.add(d); return super.add(k); }
}
function callHits(env) { env.answerDrive = undefined; env.dynamicCalls = 0; return broken('hs-newunit-world3-drive-reach') ? new Set() : new DriveHits(env); }
// (lane m-speed, design/load-binding-readers.md) the case's run record above is not enumerable (no record holds it), so a
// copy of the case (`{ ...c, standIn: true }`, a searched case's own record) dropped it, and new-test.mjs neverRan had no
// record to answer an entry with: each copy takes it from the case it copies. LEAN_BREAK=case-run-record: dropped, as before
export const RUN_RECORD = ['reachedIn', 'ranFunctions', 'dynamicImports', 'unreadBindings', 'heldAtLoad', 'exportersAtLoad', 'requestsAtLoad'];
export function withRunRecord(to, from) {
  if (!to || !from || to === from || broken('case-run-record') || broken('reach-steps-once')) return to;
  for (const k of RUN_RECORD) if (from[k] !== undefined && !Object.hasOwn(to, k)) Object.defineProperty(to, k, { value: from[k], enumerable: false });
  return to;
}
function withDriveReach(env, newProbes, c) {
  const h = env.siteState?.hits;
  if (!broken('load-observed') && env.lastLoad) {
    const {loadTrace, real, fakes, kinds} = env.lastLoad;
    const opaqueModule = fakes?.find(name => kinds?.get(name) !== 'builtin' && !isBuiltin(name));
    const load = {load:loadTrace, real, opaque:opaqueModule !== undefined, opaqueModule};
    Object.defineProperty(c, 'requestsAtLoad', {value:load});
  }
  // (lane m-tail-proof, design/run-held-standins.md) the specifiers this input's load answered with lean's handle (the
  // loader's fakes: every module of the unit's graph that imported one), for the test's stand-ins
  if (!broken('value-kind-form') && typeof env.lastLoad?.exporters === 'function' && !Object.hasOwn(c, 'exportersAtLoad')) Object.defineProperty(c, 'exportersAtLoad', { value: env.lastLoad.exporters, enumerable: false }); // (lane m-tail-proof, design/value-kind-form.md) where each class the load's modules export comes from
  if (!broken('run-held-unit-standins') && Array.isArray(env.lastLoad?.fakes) && !Object.hasOwn(c, 'heldAtLoad')) Object.defineProperty(c, 'heldAtLoad', { value: env.lastLoad.fakes.filter((spec) => askedAtLoad(env.lastLoad.loadTrace, spec)), enumerable: false }); // (m-hard-ask) asked of at load only
  if (newProbes && h instanceof DriveHits && Array.isArray(c.reached)) Object.defineProperty(c, 'reachedIn', { value: new Map(c.reached.map((t) => [t, [...(h.by.get(t) ?? [''])]])) });
  if (env.siteState?.ran && env.siteState.fnKeys) Object.defineProperty(c, 'ranFunctions', { value: { ran: env.siteState.ran, keys: env.siteState.fnKeys, ...(env.siteState.linked ? { linked: env.siteState.linked } : {}) } }); // (lane hs-newunit-world3 rule 7) the functions the env's load and calls entered (a union: never fewer than the case's own)
  if (newProbes && h instanceof DriveHits) Object.defineProperty(c, 'dynamicImports', { value: { load: env.dynamicAtLoad ?? 0, call: env.dynamicCalls ?? 0 } }); // (lane hs-newunit-world3) the dynamic imports that ran: read by new-test.mjs loadsOf for a computed one of the reach
  return c;
}
// (lane m-hard-ask, design/new-unit-installed.md) an outcome value that is the same object as a binding a module of the
// repository exports (not the unit's own file: a mutant changes that one with the unit) is that binding: the record
// replaces it by a handle `binding:<name>@<file>` and names the binding (`realBound`), and the writer states it by
// importing the binding (new-test.mjs boundOf's held entries), whatever made the value: a real package's schema built at
// load, a frozen table, a class. Read through plain objects and arrays, 4 levels, as the record's render reads them.
// LEAN_BREAK=new-unit-installed: none
function boundOutcome(env, raw, rendered) {
  if (!realGraph() || !env.lastLoad?.repoModules || !rendered || typeof rendered !== 'object') return null;
  const byValue = new Map();
  for (const [file, m] of env.lastLoad.repoModules()) {
    let ns = null; try { ns = m.status === 'evaluated' ? m.namespace : null; } catch { ns = null; }
    if (!ns) continue;
    for (const name of Object.keys(ns)) { if (name === 'default' || name.startsWith('__lean')) continue; let v; try { v = ns[name]; } catch { continue; } if (v && (typeof v === 'object' || typeof v === 'function') && !byValue.has(v)) { let fake = false; try { fake = v.__isFake === true; } catch { fake = true; } if (!fake) byValue.set(v, { file, name }); } }
  }
  if (!byValue.size) return null;
  const found = [];
  const plain = (v) => { try { if (Array.isArray(v)) return true; const pr = Object.getPrototypeOf(v); return pr === null || pr === Object.prototype || (Object.getPrototypeOf(pr) === null && pr.constructor?.name === 'Object'); } catch { return false; } };
  const walk = (v, at, depth, seen) => {
    if (!v || (typeof v !== 'object' && typeof v !== 'function') || seen.has(v) || depth > 4) return;
    seen.add(v);
    const b = byValue.get(v); if (b) { found.push({ at, ...b, value: v }); return; }
    if (typeof v !== 'object' || !plain(v)) return;
    let keys; try { keys = Array.isArray(v) ? [...v.keys()] : Object.keys(v); } catch { return; }
    for (const k of keys) { let d; try { d = Object.getOwnPropertyDescriptor(v, k); } catch { continue; } if (d && Object.hasOwn(d, 'value')) walk(d.value, [...at, k], depth + 1, seen); }
  };
  walk(raw, [], 0, new Set());
  if (!found.length) return null;
  const copy = (x) => (Array.isArray(x) ? x.map(copy) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, copy(y)])) : x);
  let out = copy(rendered); const realBound = [];
  for (const f of found) {
    const key = `binding:${f.name}@${f.file}`;
    if (!f.at.length) { out = { $fake: key }; realBound.push({ key, file: f.file, name: f.name, value: f.value, at: [] }); continue; }
    let at = out; for (const k of f.at.slice(0, -1)) at = at && typeof at === 'object' ? at[k] : undefined;
    const last = f.at[f.at.length - 1];
    if (!at || typeof at !== 'object' || !Object.hasOwn(at, last)) continue;
    at[last] = { $fake: key }; realBound.push({ key, file: f.file, name: f.name, value: f.value, at: f.at });
  }
  return realBound.length ? { returned: out, realBound } : null;
}
// The heap already describes the arguments after the call. Only restate trees of
// literal data. An alias, special value, instance or truncated draw needs its own representation.
function changedArgumentValues(before, graph) {
  if (!graph || !before.some((v) => v && typeof v === 'object')) return [];
  const seen = new Set();
  const missing = Symbol();
  const read = (value, depth) => {
    if (value === null || typeof value === 'boolean' || typeof value === 'string' || Number.isFinite(value)) return value;
    if (depth > 8 || !value || !Number.isInteger(value.$ref) || seen.has(value.$ref)) return missing;
    seen.add(value.$ref);
    const node = graph.heap[value.$ref];
    if (!node || !['array', 'record'].includes(node.kind)) return missing;
    if (node.kind === 'array' && Object.keys(node.edges).length !== node.edges.length) return missing;
    const out = node.kind === 'array' ? [] : Object.create(null);
    for (const [key, leaf] of Object.entries(node.edges)) {
      if (key.startsWith('$') || key === '__proto__') return missing;
      const item = read(leaf, depth + 1);
      if (item === missing) return missing;
      out[key] = item;
    }
    return out;
  };
  const sortedData = (value) => JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v);
  const writes = [];
  for (const [index, root] of graph.roots.entries()) {
    const after = read(root, 0);
    if (after === missing || /"\$[a-zA-Z]|"__proto__":/.test(JSON.stringify(before[index]) ?? '')) return [];
    if (root && typeof root === 'object' && sortedData(before[index]) !== sortedData(after))
      writes.push({ index, after });
  }
  return writes;
}

function caseRecord(call) {
  const rec0 = caseRecordOf(call);
  // (lane m-hard-ask) the variables this case read unset, as the repository's test configuration leaves them (fakes/process.mjs)
  // (lane m-merge-lean) the copies below keep the case's run record (withRunRecord): a spread drops it (it is not enumerable),
  // and new-test.mjs neverRan then had no record to answer a load binding's entry with: since env-unset-at-load (72f510bdb2)
  // a case that read a variable unset was such a copy, so a binding set at load whose readers never ran no longer admitted
  // the unit unless the load also asked the world something (tests/load-binding-readers.mjs). LEAN_BREAK=case-run-record: dropped
  const rec = rec0 && call.env?.envUnset?.size && !broken('env-unset-at-load') ? withRunRecord({ ...rec0, envUnset: [...call.env.envUnset].sort() }, rec0) : rec0;
  const { env, observation, threw } = call;
  if (threw || !rec?.outcome || !Object.hasOwn(rec.outcome, 'returned')) return rec;
  const b = boundOutcome(env, observation.raw?.returned, rec.outcome.returned);
  if (!b) return rec;
  // the drives the record keeps are those the unit's own values reach: a function the stated outcome holds, one in the
  // unit's arguments or in what the unit itself handed the world (a request no drive made), and, from those, what their
  // drives returned or handed the world. A function only the bound value reaches (its methods, what a drive of one of
  // them made or passed on) is the binding's code, which the test holds by its import
  const idOf = (d) => /^#(\d+)/.exec(d.$fn ?? '')?.[1];
  const fnIds = (v, out, depth = 0) => { if (!v || typeof v !== 'object' || depth > 12) return out; if (typeof v.$fn === 'string' && /^#\d+$/.test(v.$fn)) out.add(v.$fn.slice(1)); for (const x of Array.isArray(v) ? v : Object.values(v)) fnIds(x, out, depth + 1); return out; };
  const byDrive = (p) => (typeof p === 'string' ? /^drive#(\d+)/.exec(p)?.[1] ?? null : null);
  const reqs = [...(Array.isArray(rec.world?.trace) ? rec.world.trace : []), ...(Array.isArray(rec.world?.answers) ? rec.world.answers : [])];
  const reach = fnIds([b.returned, rec.args, rec.receiver, rec.callbacks], new Set());
  // a function the unit's own file defines is the unit's wherever it sits (a callback the unit passed into the package,
  // which the package keeps in the bound value): its text is a piece of the unit's module text
  const unitText = env.lastLoad?.unitText?.() ?? null;
  const boundFns = []; // where in a bound value such a function sits: the test reaches it through the binding's import
  const routeIn = (root, fn) => { const seen = new Set(), queue = [[root, []]]; for (let qi = 0; qi < queue.length && seen.size < 5000; qi++) { const [v, at] = queue[qi]; if (v === fn) return at; if (!v || typeof v !== 'object' || seen.has(v) || at.length > 6) continue; seen.add(v); let keys; try { keys = Array.isArray(v) ? [...v.keys()] : Object.keys(v); } catch { continue; } for (const k of keys) { let d; try { d = Object.getOwnPropertyDescriptor(v, k); } catch { continue; } if (d && Object.hasOwn(d, 'value')) queue.push([d.value, [...at, k]]); } } return null; };
  if (unitText) for (const d of rec.drives ?? []) { const k = idOf(d); if (k === undefined || reach.has(k)) continue; const fn = escapeEntry(env, Number(k))?.fn; let t = null; try { t = typeof fn === 'function' ? Function.prototype.toString.call(fn) : null; } catch { t = null; } if (!(t && t.length > 8 && !/\{ \[native code\] \}$/.test(t) && unitText.includes(t))) continue; reach.add(k); for (const rb of b.realBound) { const at = routeIn(rb.value, fn); if (at && at.length) { boundFns.push({ fn: `#${k}`, key: rb.key, at, route: [...rb.at, ...at] }); break; } } }
  for (const t of reqs) if (byDrive(t?.path) === null) fnIds([t.args, t.returns, t.answer], reach);
  for (let grew = true; grew;) {
    grew = false; const before = reach.size;
    for (const d of rec.drives ?? []) { const k = idOf(d); if (k === undefined || !reach.has(k)) continue; for (const x of [d, ...(d.again ?? [])]) fnIds([x.returned, x.threw], reach); }
    for (const t of reqs) { const k = byDrive(t?.path); if (k !== null && reach.has(k)) fnIds([t.args, t.returns, t.answer], reach); }
    grew = reach.size > before;
  }
  const drives = (rec.drives ?? []).filter((d) => { const k = idOf(d); return k === undefined || reach.has(k); });
  const ours = (p) => { const k = byDrive(p); return k === null || reach.has(k); };
  const world = rec.world ? { ...rec.world, ...(Array.isArray(rec.world.trace) ? { trace: rec.world.trace.filter((t) => ours(t.path)) } : {}), ...(Array.isArray(rec.world.answers) ? { answers: rec.world.answers.filter((a) => ours(a?.path)) } : {}), ...(Array.isArray(rec.world.driveSpans) ? { driveSpans: rec.world.driveSpans.filter((x) => { const k = /^#(\d+)/.exec(x?.fn ?? '')?.[1]; return k === undefined || reach.has(k); }) } : {}) } : rec.world;
  return withRunRecord({ ...rec, outcome: { ...rec.outcome, returned: b.returned }, realBound: b.realBound.map(({ value, at, ...x }) => x), ...(boundFns.length ? { boundFns } : {}), ...(rec.drives ? { drives } : {}), ...(rec.world ? { world } : {}) }, rec);
}
// Match one dependency's actual load call against the host leaves of its literal arguments.
function recordedLoadCall(load, note) {
  if (!load || !note) return null;
  const { spec, name, leaves } = JSON.parse(note.slice('host argument '.length));
  const path = `module:${spec}.${name}`;
  const trace = load.loadTrace.filter((t) => !linkerOrRunner(t, load));
  const took = load.loadAnswers.filter((a) => a.importCall === path);
  if (trace.length === 1 && trace[0].op === 'call' && trace[0].path === path && took.length === 1) {
    const args = trace[0].args;
    // Only literal records, primitive leaves, and references to the named host.
    // Reject every other marker in the rendering, including truncated values.
    const seen = new Set();
    const known = (value, steps) => {
      const index = leaves.findIndex((l) => JSON.stringify(l.steps) === JSON.stringify(steps));
      if (index >= 0) {
        const host = leaves[index].host;
        let raw = took[0].rawArgs;
        for (const step of steps) {
          const desc = raw && Object.getOwnPropertyDescriptor(raw, step);
          if (!desc || !Object.hasOwn(desc, 'value')) return false;
          raw = desc.value;
        }
        if (!load.hostReference(host, raw) || typeof value?.$fake !== 'string' || Object.keys(value).length !== 1) return false;
        seen.add(index); return true;
      }
      return value === null || ['number', 'string', 'boolean'].includes(typeof value) ||
        (value && typeof value === 'object' && !Array.isArray(value) &&
         Object.entries(value).every(([key, v]) => !key.startsWith('$') && known(v, [...steps, key])));
    };
    if (args.every((a, i) => known(a, [i])) && seen.size === leaves.length)
      return { spec, name, args, hosts: leaves, identity: took[0].identity, prototype: took[0].prototype };
  }
  return null;
}
function caseRecordOf({ i, step, shown, env, observation, decl, threw, thenable, sync, world, answers, graph, requests, callbacks }) {
  // (lane w9do) what this input's own load answered that a test restates at load, and what closed its load stubs: each
  // input loads the module afresh, under its own draws (new-test.mjs loadsOf, stubsOf)
  let importValues = null;
  if (graph?.load?.notes && [...graph.load.notes.keys()].some((entry) => entry.startsWith('host identity ')) && env.lastLoad?.syntheticBindings) {
    importValues = [];
    for (const [spec, mod] of env.lastLoad.syntheticBindings) {
      if (mod.status !== 'evaluated') continue;
      for (const name of env.lastLoad.links.get(spec) ?? []) {
        const value = mod.namespace[name];
        if (typeof value === 'function' && value.__isFake === true && typeof value.__fakePath === 'string') {
          importValues.push({ spec, name, identity: value.__fakePath });
        }
      }
    }
  }
  const argsNotes = [...(graph?.load?.notes?.keys() ?? [])].filter((entry) => entry.startsWith('host argument '));
  const importCall = argsNotes.length === 1 ? recordedLoadCall(env.lastLoad, argsNotes[0]) : null;
  const ask = graph?.load && env.lastLoad ? env.lastLoad.ask : null;
  const madeCase = withDriveReach(env, newProbes, { i, step, ...(importValues ? { importValues } : {}), ...(argsNotes.length ? { importCall } : {}), ...(env.machineActs?.length ? { acts: env.machineActs.slice() } : {}), /* (lane r3-no-real-act) */ ...(env.envUnset?.size && !broken('env-unset-at-load') ? { envUnset: [...env.envUnset].sort() } : {}), /* (design/program-facts.md) the variables read unset at load */ ...(ask && (ask.answers.length || ask.closed.length || ask.made?.length || ask.globals?.length || ask.coerced?.length) ? { load: { answers: ask.answers, closed: ask.closed, ...(ask.coerced?.length ? { coerced: ask.coerced } : {}), ...(ask.made?.length ? { made: ask.made } : {}), ...(ask.globals?.length ? { globals: ask.globals } : {}) } } : {}), args: shown, reached: newProbes ? newProbes.statements.filter((t) => env.siteState.hits?.has(t)) : null, taken: newProbes && env.siteState.hits ? [...env.siteState.hits].filter((h) => !newProbes.statements.includes(h)) : null, outcome: threw ? { threw: render(observation.raw?.threw), declared: !!declaredThrow(decl, observation.raw?.threw) } : { returned: observation.drives?.length ? observation.outcome.returned : render(observation.raw?.returned) }, drives: drivesOf(observation.drives, env), ...(callbacks?.length ? { callbacks } : {}), thenable, sync,
    ...(world.length || answers.length || requests.length ? { world: { answers, trace: requests.map(({ op, path: p, args }) => ({ op, path: p, args })), pending: [...observation.pending.map((x) => x.op), ...(observation.drives ?? []).flatMap((d) => (Array.isArray(d.pending) ? d.pending.map((x) => x?.op ?? 'pending') : d.pending ? ['pending'] : []))], graph, ...((t) => (t ? { timers: t } : {}))(timersOf(env, observation, requests)), ...(observation.drives?.length && !broken('hs-world-callbacks') ? { driveSpans: observation.drives.map((d) => ({ fn: d.$fn, n: requestsOf({ drives: [d] }).length, pending: Array.isArray(d.pending) ? d.pending.length : d.pending ? 1 : 0 })) } : {}) } } : {}) }); // (lane hs-newcode-callbacks) each drive's requests and armed work, in requestsOf's order: a drive set aside takes them with it
  if (MEASURE_SEARCH && madeCase && observation.raw && Object.hasOwn(observation.raw, 'threw')) { const e = observation.raw.threw; Object.defineProperty(madeCase, 'threwText', { value: e && typeof e === 'object' && typeof e.message === 'string' ? `${e.name ?? 'Error'}: ${e.message}` : String(e), enumerable: false }); } // (design/search-trace.md) the measuring aid: the raw thrown error's words, kept off the case's own keys
  return madeCase;
}
// the case of an admitted call, or null when the call asked the world and is no case. A call that asked the world is a
// case (lane w9al); LEAN_BREAK=new-test-world keeps only a case whose every request is a callback's (lane w9am). A
// callback's calls beside requests the world's stubs answer are read with `others` (lane w9as), unless one lane is off
// (lane hs-drive-args, design/hs-drive-args.md) a function lean drew as an argument of a drive of a function the unit handed
// out (`drive#<k>.arg<i>#fn`: the middleware's `next`, a visitor's continuation) is a callback of the case as one drawn for the
// unit's own parameter is: the test passes a spy where the drive passed it, answering what lean's fake answered in call order,
// and asserts its calls (new-test.mjs handedBody). Its calls are the spy's, not the world's.
// LEAN_BREAK=hs-drive-args-spies: such a call is a request no stub answers, as before
// `withDriveFns`: what the case's callbacks are read from (callCase, and new-test.mjs killsOf on a mutant's replay, alike)
export const withDriveFns = (shown, drives) => (broken('hs-drive-args-spies') ? shown : [shown, ...(drives ?? []).map((d) => [d.args ?? [], ...(d.again ?? []).map((x) => x.args ?? [])])]);
function callCase(call) {
  const { shown, env, observation, world, graph } = call;
  const requests = requestsOf(observation);
  const joint = !broken('new-test-world') && !broken('new-test-callback-stubs');
  const handed = withDriveFns(shown, observation.drives); // (lane hs-drive-args) the drives' drawn functions too
  if (!world.length) return caseRecord({ ...call, requests, callbacks: callbackCalls(handed, requests, env, { others: joint }) ?? [] });
  const callbacks = graph.length && !joint ? null : callbackCalls(handed, requests, env, { others: joint });
  return !broken('new-test-world') || callbacks?.some((c) => c.calls.length) ? caseRecord({ ...call, requests, callbacks }) : null;
}

// (lane hs-member-search, design/hs-member-search.md) the meets of the writer's draws and searches, as the pair path keeps
// them (run.mjs keepMeets): per recipe, the primitive pairs its run compared and did not meet (the unit's meet sites,
// newUnitProbes) and the world changes that meet them (a primitive inside an answer: a receiver's field, an entry of a Map
// the world answered, run.mjs worldLeavesOf), with the parsed leaves of the world taking the parser's strings
// (search.mjs worldMeetChanges `parsed`). A recipe's changes list the world's first, then its input leaves', those that
// meet a pair among them (changesOf `meets`). `start`: a drawn case's own meets, its search's first changes
// (lane hs-writer-reach, design/hs-writer-reach.md) and the unblock moves of a run that threw, as the pair path keeps them
// (run.mjs keepBlock): the answers the call consumed from the world's untyped menu and its seeded faults (env.answered,
// from the arm on: the load's and the construction's are no stop of the call), each set to a handle or taken back
// (search.mjs unblockChanges), first; a change that took the run further (it no longer threw, or consumed more of the
// world) is climbed (`further`, searchInputs). LEAN_BREAK=hs-writer-reach: no unblock move, as before
// (lane hs-newcode-tests, design/hs-newcode-tests.md) a handle's member the run read as a list (its length, or iterated:
// fake.mjs listShape, `{ op: 'list', path, size }` in env.answers) holds lean's drawn elements on every draw, so a branch
// taken only on no element (`xs.filter(...).length > 0` false, a loop that runs no turn, `xs.every(...)` vacuous) is never
// reached on a recipe that holds the member a handle (an unblock move set it so: the untyped menu's own empty list is
// then never drawn there). Each such path the run read with elements (the run's writer record, handed to the keep) is a
// change of the recipes climbed from it: the world answers it with the empty list (fake.mjs WORLD_KINDS 'list'), as an
// unblock move is set, in the meets' tier.
// LEAN_BREAK=hs-newcode-tests-empty-list: no such change
const EMPTY_LISTS_PER_RUN = 3;
const VARIED_SEEDS = [1000003, 2000006]; // (design/observed-members.md) the second runs' environment seeds: the same inputs, the world's answers drawn again twice (the last answering every request a handle, so a falsy answer two draws gave alike by chance moves there)
const listedPaths = (answers) => { if (broken('hs-newcode-tests-empty-list')) return []; const out = []; for (const a of answers ?? []) if (a.op === 'list' && a.size > 0 && !a.drive && typeof a.path === 'string' && !a.path.startsWith('drive#') && /[.[]/.test(a.path) && !out.includes(a.path) && out.length < EMPTY_LISTS_PER_RUN) out.push(a.path); return out; };
const emptyListChanges = (paths) => paths.map((p) => ({ at: ['world', p], op: 'world-kind', value: 'list', tier: MEET_TIER, emptyList: true }));
const ownFieldsOf = (picked) => { try { const r = picked?.receiver; return typeof r?.__own === 'function' ? r.__own() : null; } catch { return null; } }; // (the lead, design/collection-holds.md)
// (design/drive-throw-unblock.md) a run whose unit returned but whose drive threw (a function the unit handed out, driven
// by lean's observer, threw on an answer of the world) stopped there as a thrown call stops: its last answers are the
// search's unblock moves (search.mjs unblockChanges) and its climb (`further`) reads the stop. Before, only the
// outcome's throw counted. LEAN_BREAK=drive-throw-unblock: the outcome's throw alone
const driveThrew = (o) => !broken('drive-throw-unblock') && (o?.drives ?? []).some((d) => d && typeof d === 'object' && Object.hasOwn(d, 'threw'));
// (design/held-values.md) the search run's changes, on the case it made: the writer judges a searched case before the
// kept case carries its recipe (new-test.mjs heldChangesOf reads them). LEAN_BREAK=held-values: none
const heldOn = (k, recipe) => { if (k && typeof k === 'object' && !broken('held-values') && recipe?.changes?.length) Object.defineProperty(k, 'heldChanges', { value: recipe.changes, configurable: true, writable: true }); return k; };
const searchMeets = () => {
  const by = new Map(), blocks = new Map(), lists = new Map(), sites = new Map(), key = (recipe) => JSON.stringify(recipeText(recipe)); // sites (design/new-unit-read-steps.md): the compared sites each recipe's run read
  return {
    arm(env) { env.siteState.meets = []; env.siteState.meetHeld = null; env.siteState.meetCall = {}; env.siteState.meetHolds = 0; env.siteState.answered0 = env.answered.length; env.siteState.writerTruth = true; }, // writerTruth (design/truth-receivers.md "The writer's path only"): the hook mu's read steps and falsy answers are the writer's // meetCall: this call's stamp (run.mjs siteOf)
    keep(recipe, env, threw = false, answers = null, own = null) { // own: the receiver's own fields (a constructed receiver keeps them real), for holdsChanges // answers: the run's writer record (env.answers, taken off the environment before the keep)
      const pairs = env.siteState.meets ?? []; env.siteState.meets = null; const world = [...worldMeetChanges(worldLeavesOf(env), pairs, env.untyped ?? new Set(), env.shapes?.parsed ?? null, env.shapes?.texts ?? null), ...holdsChanges(env, pairs, own), ...(broken('truth-writer-changes') ? [] : truthReceiverChanges({ env }))]; /* (design/truth-receivers.md "The writer uses the truth changes") what the hook mu noted: the pair path's own changes. LEAN_BREAK=truth-writer-changes: none */ /* (the lead, design/collection-holds.md) a collection of the world or of the receiver takes the looked-up object */ if ((pairs.length || world.length) && !this.blockOnly) by.set(key(recipe), { pairs, world }); // blockOnly: a start's own run (its unblock moves) keeps no meets: a start's meets are the draw's (startMeets), as before
      if (!broken('new-unit-read-steps')) sites.set(key(recipe), new Set(env.siteState.metSites ?? []));
      if (!broken('hs-writer-reach')) blocks.set(key(recipe), { threw: !!threw, answered: env.answered.slice(env.siteState.answered0 ?? 0).map(({ path, kind, alts }) => ({ path, kind, ...(alts ? { alts } : {}) })) });
      { const ls = listedPaths(answers).filter((p) => !(recipe.changes ?? []).some((c) => c.op === 'world-kind' && c.value === 'list' && c.at[1] === p)); if (ls.length) lists.set(key(recipe), ls); }
    },
    of(recipe) { return by.get(key(recipe)) ?? null; },
    start(from, mt) { const k = key({ from, changes: [] }); if (mt && !by.has(k)) by.set(k, mt); },
    known(recipe) { return blocks.has(key(recipe)); },
    // (design/new-unit-read-steps.md) a recipe one change further compared at a site the recipe it extends never compared at
    // (the pair path's newRead, run.mjs newReadOf). LEAN_BREAK=new-unit-read-steps: never
    newRead(recipe) { if (!recipe.changes.length || broken('new-unit-read-steps')) return false; const now = sites.get(key(recipe)), prev = sites.get(key({ from: recipe.from, changes: recipe.changes.slice(0, -1) })); return !!now && !!prev && [...now].some((x) => !prev.has(x)); },
    further(recipe) { if (!recipe.changes.length) return false; const now = blocks.get(key(recipe)), prev = blocks.get(key({ from: recipe.from, changes: recipe.changes.slice(0, -1) })); return !!now && !!prev && prev.threw && (!now.threw || now.answered.length > prev.answered.length); },
    changes(recipe, inputs, spec, literals) { const mt = this.of(recipe), bl = blocks.get(key(recipe)); return [...(bl && !broken('hs-writer-reach-unblock') ? unblockChanges(bl.answered, bl.threw) : []), ...emptyListChanges(lists.get(key(recipe)) ?? []), ...(mt?.world ?? []), ...changesOf(inputs, spec.params, spec.defs, literals, { lists: true, meets: mt?.pairs ?? null, paths: spec.paths ?? null })]; },
  };
};
// a recipe's world changes applied to the answers an environment makes (run.mjs mountSides does the same on the pair path):
// the edits are read when an answer is drawn (fake.mjs edited), and an answer the load already made takes them too
// (lane hs-survivor-search) and its world-kind changes (a world call made to fail, a seeded fault taken back: fake.mjs
// faultDraw) set as the pair path's mountSides sets them (env.worldSet)
const applyWorldEdits = (env, recipe) => { env.worldEdits = worldEditsOf(recipe); if (env.worldEdits) for (const [p, v] of env.cache) if (env.worldEdits.has(p)) env.cache.set(p, env.edited(p, v)); const kinds = broken('hs-survivor-search') ? [] : (recipe?.changes ?? []).filter((c) => c.op === 'world-kind').map((c) => [c.at[1], c.value]); if (kinds.length) env.worldSet = new Map(kinds); };
// (lane w3d, design/w3d-writer-reach.md) the writer's reach search (new-test.mjs reachSearch) on the unit itself: its plan
// reads the statements no case completed as the changed lines of the pair path's search (search.mjs unitBranches), so its
// targets are those statements and the conditions guarding them, its literals those conditions' first (`near`, `inner`)
// and the loops that hold them (`grow`); a run is one call as runNew draws it (draw `from`, its edge step, its environment
// seed), the recipe's changes applied to the input, admitted by the declared types; changes are the input's leaves by the
// declared parameter types (search.mjs changesOf, lists on). The bounds are the pair path's: the n inputs drawn, SEARCH_SHARE
// of the unit's seconds in CPU time. null when the unit has no probes or no declaration to change its input by
function ownSearch({ abs, spec, decl, declared, edgeSteps, seed, n, ms, options, sources, nullable, exactOptional, graph, unitSeconds }) {
  const P = newProbes;
  if (!P || !declared || !spec.params?.length) return null;
  const inputsOf = (from, env) => { const step = from < edgeSteps.length ? edgeSteps[from] : null; const drawn = inputsFor(spec, seed, from, env); return { step, inputs: freshInput(step ? edgeInput(drawn, step) : drawn) }; };
  const meets = searchMeets();
  return {
    maxInputs: n, ms: unitSecondsValue(unitSeconds) * 1000 * SEARCH_SHARE,
    holding(start, end) {
      let selected = null;
      for (const row of P.rows) {
        if (row.start > start || row.end < end || !P.statements.includes(`C:s${row.id}`)) continue;
        if (!selected || row.end - row.start < selected.end - selected.start) selected = row;
      }
      return selected ? `C:s${selected.id}` : null;
    },
    plan(missed) {
      const ids = new Set(missed.map((t) => Number(t.slice(t.indexOf(':s') + 2))));
      const lines = new Set(P.rows.filter((r) => ids.has(r.id)).map((r) => r.line)); // a statement's first line: the conditions above it, and its own
      const b = unitBranches(P.sf, P.unit, P.entry.table, lines, P.rows, true);
      return { targets: [...missed, ...b.targets.map((t) => `C:${t}`)], literals: { ...b.literals, loops: b.loops } };
    },
    further: (recipe) => meets.further(recipe),
    newRead: (recipe) => meets.newRead(recipe), // (design/new-unit-read-steps.md)
    startMeets: (from, mt) => meets.start(from, mt), // (m-hard-ask, design/new-unit-starts.md) a drawn case's own meets, its search's first changes
    async changes(recipe, literals, { blocks = false, own = false } = {}) {
      // (design/survivor-clock-meets.md) a survivor's start (own): its own run once, its meets kept (the clock's among
      // them); a draw's meets alone hold no clock meet. LEAN_BREAK=survivor-clock-meets: the draw's, as before
      if (own && !recipe.changes.length && !broken('survivor-clock-meets')) { const ok = JSON.stringify(recipeText(recipe)); if (!(meets.ownRan ??= new Set()).has(ok)) { meets.ownRan.add(ok); try { await this.run(recipe); } catch { /* the start's run: its moves stay the draw's */ } } }
      if (blocks && !recipe.changes.length && !meets.known(recipe) && !broken('hs-writer-reach')) { meets.blockOnly = true; try { await this.run(recipe); } finally { meets.blockOnly = false; } } // (lane hs-writer-reach) a start's own run: what it consumed of the world and whether it threw (its unblock moves), no meets
      const env = Environment.writer(seed, recipe.from); env.shapes = spec;
      const { inputs } = inputsOf(recipe.from, env);
      if (!applyRecipe(inputs, recipe)) return [];
      return meets.changes(recipe, inputs, spec, literals);
    },
    async run(recipe, rejected) {
      const env = Environment.writer(seed, recipe.from); env.shapes = spec;
      let loaded; try { loaded = await loadCandidate(abs, env, options, ms, sources); } catch { rejected?.('load-failed'); return null; }
      const picked0 = pickUnit(loaded.exports, spec, env); if (!picked0) { rejected?.('not-callable'); return null; }
      let sync = false, thenable = false;
      const picked = { ...picked0, call: (args) => { let r; try { r = picked0.call(args); } catch (e) { sync = true; throw e; } try { thenable = !!r && (typeof r === 'object' || typeof r === 'function') && typeof r.then === 'function'; } catch { /* a value that refuses its members */ } return r; } };
      await new Promise((r) => setImmediate(r));
      env.trace.length = 0; env.pending.length = 0; pastLoad(env);
      const { step, inputs } = inputsOf(recipe.from, env);
      if (!applyRecipe(inputs, recipe)) { rejected?.('move-not-applicable'); return null; }
      env.inputsNow = inputs; // (design/member-holds.md) the run's inputs, where a holds change names its object (`in:`)
      if (Number.isInteger(recipe.world) && !broken('writer-full-world')) { enterWorld(env, spec, recipe.from, inputs, recipe.world); env.quietFaults = true; } // (design/writer-full-world.md) a full-world draw of the writer: every untyped read a handle, no seeded fault (the other draws fault)
      env.argPool = inputs.filter((x) => x && (typeof x === 'object' || typeof x === 'function') && x.__isFake);
      const shown = inputs.map((x) => render(x));
      env.siteState.hits = new Set(); env.callAnswers = new Map();
      handedDraws(env, spec.handedParams, { standIns: true });
      if (!broken('new-test-world')) env.answers = [];
      meets.arm(env); applyWorldEdits(env, recipe); // (lane hs-member-search) the run's meet pairs recorded, the recipe's world changes applied
      const observation = await observe({ env, unit: picked }, spec, inputs, ms);
      const answers = env.answers ?? []; env.answers = null;
      meets.keep(recipe, env, (!!observation.outcome && Object.hasOwn(observation.outcome, 'threw')) || driveThrew(observation), answers, ownFieldsOf(picked0)); /* (the lead, 29 Nov) a stopped observation holds no outcome: the next line turns it away, this read must not throw first (the draw loop's twin guards it the same way) */
      if (observation.harness) { rejected?.('observation-stopped'); return null; }
      // (lane hs-writer-reach) an input admitted only through a stand-in (lean's handle for a type it cannot read) is a
      // case of the test alone, as runNew's draw of it is (lane w9av): marked so, never a fact
      const strict = admitted(declared, inputs, { nullable, exactOptional }) === 'yes', only = !strict && !broken('hs-writer-reach') && !broken('hs-writer-reach-stand-in') && admitted(declared, inputs, { nullable, exactOptional, standIn: true }) === 'yes';
      if (!strict && !only) { rejected?.('declared-input'); return null; }
      const world = broken('closed-call') ? [] : [...graph, ...observation.trace.map(({ op, path: p }) => `${op} ${p}`)];
      const c = callCase({ i: recipe.from, step, shown, env, observation, decl, threw: Object.hasOwn(observation.outcome, 'threw'), thenable, sync, world, answers, graph });
      return { case: heldOn(c && only ? withRunRecord({ ...c, standIn: true }, c) : c, recipe), hits: new Set(env.siteState.hits) };
    },
  };
}

// (lane hs-member-search, design/hs-member-search.md) the writer's reach search on a class member (new-test.mjs
// reachSearch): ownSearch's plan (the statements no usable case completed and the conditions guarding them); a run is one
// memberCall on the receiver kind and draw the recipe's `from` names (an object receiver's draw is RECEIVER_DRAWS past the
// constructed one's, as memberCases indexes its cases), the recipe's changes applied to the member's arguments and to the
// world's answers (the receiver's fields among them), its case built as memberCases builds one; the changes are the
// arguments' leaves by their declared types and the run's meets (searchMeets); a drawn case's own meets are its start's
// first changes (`startMeets`). A constructor unit has none: its call is the construction. The bounds are ownSearch's.
// LEAN_BREAK=hs-member-search: no member is searched, its receivers' draws are its cases alone, as before
function memberSearch({ candidate, spec, decl, declared, reading, project, options, ms, sources, seed, n, nullable, exactOptional, unitSeconds }) {
  const P = newProbes;
  if (!P || !declared || broken('hs-member-search') || ctorUnit(spec)) return null;
  const ctor = spec.isStatic ? null : constructorOf({ candidate, reading, project, cls: spec.className });
  const plan = edgePlan(declared), edges = Math.min(plan.length, Math.floor(n / 2));
  const kindOf = (from) => (spec.isStatic ? 'static' : from >= RECEIVER_DRAWS ? 'object' : 'constructed'), drawOf = (from) => from % RECEIVER_DRAWS;
  const meets = searchMeets(), graphs = new Map();
  const argsOf = (recipe) => { const i = drawOf(recipe.from); return { file: candidate, kind: kindOf(recipe.from), spec, ctor, seed, i, step: i < edges ? plan[i] : null, options, ms, sources, nullable, exactOptional, recipe }; };
  return {
    member: true, maxInputs: n, ms: unitSecondsValue(unitSeconds) * 1000 * SEARCH_SHARE,
    startMeets: (from, mt) => meets.start(from, mt),
    plan(missed) {
      const ids = new Set(missed.map((t) => Number(t.slice(t.indexOf(':s') + 2))));
      const lines = new Set(P.rows.filter((r) => ids.has(r.id)).map((r) => r.line));
      const b = unitBranches(P.sf, P.unit, P.entry.table, lines, P.rows, true);
      return { targets: [...missed, ...b.targets.map((t) => `C:${t}`)], literals: { ...b.literals, loops: b.loops } };
    },
    further: (recipe) => meets.further(recipe),
    newRead: (recipe) => meets.newRead(recipe), // (design/new-unit-read-steps.md)
    async changes(recipe, literals, { blocks = false, own = false } = {}) {
      // (design/survivor-clock-meets.md) a survivor's start (own): its own run once, its meets kept (the clock's among
      // them); a draw's meets alone hold no clock meet. LEAN_BREAK=survivor-clock-meets: the draw's, as before
      if (own && !recipe.changes.length && !broken('survivor-clock-meets')) { const ok = JSON.stringify(recipeText(recipe)); if (!(meets.ownRan ??= new Set()).has(ok)) { meets.ownRan.add(ok); try { await this.run(recipe); } catch { /* the start's run: its moves stay the draw's */ } } }
      if (blocks && !recipe.changes.length && !meets.known(recipe) && !broken('hs-writer-reach')) { meets.blockOnly = true; try { await this.run(recipe); } finally { meets.blockOnly = false; } } // (lane hs-writer-reach) a start's own run (its unblock moves), no meets
      const i = drawOf(recipe.from), env = Environment.writer(seed, i); env.shapes = spec;
      const drawn = inputsFor(spec, seed, i, env), inputs = freshInput(i < edges ? edgeInput(drawn, plan[i]) : drawn);
      if (!applyRecipe(inputs, memberRecipeOf(recipe))) return [];
      const found = await meets.changes(recipe, inputs, spec, literals);
      if (kindOf(recipe.from) !== 'constructed' || !ctor?.spec || broken('ctor-moves')) return found;
      const ce = Environment.writer(seed, i); ce.shapes = ctor.spec; // (design/ctor-moves.md) the constructor's arguments as memberCall draws them
      const ctorArgs = inputsFor(ctor.spec, seed + CTOR_SEED, i, ce, 'ctor'); if (!applyRecipe(ctorArgs, ctorRecipeOf(recipe))) return found;
      return [...(found ?? []), ...ctorLeafMoves(ctorArgs, literals, recipe)];
    },
    async run(recipe, rejected) {
      const kind = kindOf(recipe.from);
      if (kind === 'constructed' && ctor?.refused) { rejected?.('constructor-unavailable'); return null; }
      if (kind === 'object' && spec.branded) { rejected?.('receiver-not-admitted'); return null; }
      let r; try { r = await memberCall({ ...argsOf(recipe), meets }); } catch { rejected?.('member-run-failed'); return null; }
      if (!r || r.skip || r.observation.harness) {
        rejected?.(r?.skip ? 'receiver-not-admitted' : 'member-run-unavailable');
        return null;
      }
      const strict = admitted(declared, r.inputs, { nullable, exactOptional }) === 'yes', loose = !strict && standInAdmits(declared, r.inputs, { nullable, exactOptional });
      if (!strict && !loose) { rejected?.('declared-input'); return null; }
      if (!graphs.has(kind)) { let w = null; try { w = unitWorld(reading, spec.unit, r.loaded, options); if (w && kind === 'constructed' && ctor?.spec) { const c = unitWorld(reading, `${ctor.name}.constructor`, r.loaded, options, { own: true }); w = c ? joinWorld(w, c) : null; } } catch { w = null; } graphs.set(kind, w ?? graphWorld(r.loaded, sources)); } // the member's reach once per kind, a constructed receiver's constructor's joined, as memberCases reads it
      const graph = graphs.get(kind);
      const world = broken('closed-call') ? [] : [...graph, ...r.observation.trace.map(({ op, path: p }) => `${op} ${p}`)];
      const step = argsOf(recipe).step;
      const c = callCase({ i: recipe.from, step, shown: [...r.shown, ...(r.receiver.args ?? [])], env: r.env, observation: r.observation, decl, threw: Object.hasOwn(r.observation.outcome, 'threw'), thenable: r.thenable, sync: r.sync, world, answers: r.answers, graph });
      if (!c) return null;
      c.args = r.shown; c.i = recipe.from; c.draw = drawOf(recipe.from);
      c.receiver = r.receiver; c.left = r.left; c.changed = r.changed; if (r.standIn || loose) c.standIn = true;
      if (r.methods.length) c.methods = r.methods;
      if (r.standIn) Object.defineProperty(c, 'builtOnStandIn', { value: true });
      Object.defineProperty(c, 'replay', { value: (file) => memberCall({ ...argsOf(recipe), file, armed: true }), enumerable: false }); // the mutant loop's run: the same draw, the same changes, no meets kept
      return { case: heldOn(c, recipe), hits: new Set(r.env.siteState.hits ?? []) };
    },
  };
}
// (lane w9be, design/w9be-unexported-helpers.md) an exported caller of an unexported unit, drawn as runNew draws the unit
// (its own declaration, the same seeds, the same admission) while the probes stay the unit's: each admitted call is a case
// whose `reached` lists the statements of the unit the call completed through the caller. Nothing here is a record of the
// caller's own: its faults and shapes are its own row's
// (lane hs-survivor-search) `recipe`: the one draw `recipe.from` called again with the recipe's changes (its input's and
// the world's, applyWorldEdits), as the writer's survivor search asks (new-test.mjs survivorSearch); a member caller has none
const callerGraphs = new WeakMap(); // reading -> caller -> the caller's reach (the world a draw's case holds)
async function callerCases({ candidate, caller, reading, project, options, ms, sources, seed, n, nullable, exactOptional, fakes, budget = null, recipe = null }) {
  let spec, decl = null;
  try { spec = attachFixtures(specOf(candidate, caller, { project, loaded: reading, packageValues: 'stand-in' }), fixtureModules, caller, { project }); } catch (e) { return { cases: [], reason: `its declaration could not be read: ${String(e?.message ?? e).slice(0, 80)}` }; }
  try { decl = declaration(reading.sf, caller, reading.checker); } catch { decl = null; }
  const declared = decl?.overloaded ? null : spec.declared;
  if (!declared) return { spec, cases: [], reason: decl?.overloaded ? 'overloaded' : 'its declaration was not read' };
  // (lane w9bj) a member caller is called on a receiver a test builds (memberCases)
  if (recipe && spec.isMethod) return { spec, cases: [] };
  if (spec.isMethod && !broken('new-test-receiver')) return memberCases({ candidate, member: caller, spec, decl, declared, reading, project, options, ms, sources, seed, n, nullable, exactOptional, fakes, budget: budget ? budget() : null });
  const plan = edgePlan(declared), edges = Math.min(plan.length, Math.floor(n / 2));
  const cases = []; let graph = null, admittedCalls = 0;
  for (let i = recipe ? recipe.from : 0; i < (recipe ? recipe.from + 1 : n); i++) {
    const env = Environment.writer(seed, i); env.shapes = spec;
    let loaded; try { loaded = await loadCandidate(path.resolve(candidate), env, options, ms, sources); } catch { continue; }
    if (!recipe) for (const f of loaded.fakes) fakes?.add(f);
    if (graph === null && recipe) graph = callerGraphs.get(reading)?.get(caller) ?? null; // (lane hs-survivor-search) a draw called again reads the reach its first draws read
    if (graph === null) { let own = null; try { own = unitWorld(reading, caller, loaded, options); } catch { own = null; } graph = own ?? graphWorld(loaded, sources); if (reading && typeof reading === 'object') { if (!callerGraphs.has(reading)) callerGraphs.set(reading, new Map()); callerGraphs.get(reading).set(caller, graph); } }
    const picked0 = pickUnit(loaded.exports, spec, env);
    if (!picked0) return { spec, cases, reason: 'not callable' };
    let sync = false, thenable = false;
    const picked = { ...picked0, call: (args) => { let r; try { r = picked0.call(args); } catch (e) { sync = true; throw e; } try { thenable = !!r && (typeof r === 'object' || typeof r === 'function') && typeof r.then === 'function'; } catch { /* a value that refuses its members */ } return r; } };
    await new Promise(r => setImmediate(r));
    env.trace.length = 0; env.pending.length = 0; pastLoad(env);
    const step = i < edges ? plan[i] : null;
    const drawn = inputsFor(spec, seed, i, env);
    const inputs = recipe ? freshInput(step ? edgeInput(drawn, step) : drawn) : step ? edgeInput(drawn, step) : drawn; // a recipe's draw as the mutant loop makes it again (new-test.mjs killsOf)
    if (recipe && !applyRecipe(inputs, recipe)) break;
    env.argPool = inputs.filter(x => x && (typeof x === 'object' || typeof x === 'function') && x.__isFake);
    const shown = inputs.map((x) => render(x));
    if (newProbes) env.siteState.hits = callHits(env);
    env.callAnswers = new Map(); // (lane w9bh) the caller's call as runNew makes the unit's: its fakes' answers, its handed draws (lane w9am)
    if (!broken('new-test-through-cases')) handedDraws(env, spec.handedParams, { standIns: true });
    if (!broken('new-test-world')) env.answers = [];
    if (recipe) applyWorldEdits(env, recipe);
    const observation = await observe({ env, unit: picked }, spec, inputs, ms);
    const answers = env.answers ?? []; env.answers = null;
    if (observation.harness) break;
    const ok = broken('admitted-input') ? 'yes' : admitted(declared, inputs, { nullable, exactOptional });
    if (ok !== 'yes') continue;
    admittedCalls++;
    const world = broken('closed-call') ? [] : [...graph, ...observation.trace.map(({ op, path }) => `${op} ${path}`)];
    const call = { i, step, shown, env, observation, decl, threw: Object.hasOwn(observation.outcome, 'threw'), thenable, sync, world, answers, graph };
    // (lane w9bh) LEAN_BREAK=new-test-through-cases: the caller's call recorded as lane w9be had it (drives a boolean, no
    // callbacks, the call's own requests only), as no direct unit's case is
    const c = broken('new-test-through-cases') ? { ...caseRecord({ ...call, requests: observation.trace, callbacks: null }), drives: !!observation.drives?.length } : callCase(call);
    if (c) cases.push(c);
  }
  // (lane r3-replay) the caller's recorded calls first: the probes are the unit's, so each case's `reached` is the unit's
  // statements its run completed through the caller (a unit no test can call is reached through its caller's real calls)
  if (!recipe && graph && !broken('recorded-replay')) cases.unshift(...await recordedCases({ file: candidate, spec, decl, unit: caller, seed, options, ms, sources, graph }));
  return { spec, cases, admitted: admittedCalls };
}

// ----- (lane w9bj, design/w9bj-methods.md) a class member, called on a receiver a test builds -----
// lean's draws call a method on a proxy receiver whose every field is a typed fake (run.mjs pickUnit); no test can make
// that object, so no case of a method was ever restated. Here the receiver is one a test builds, in two kinds, each drawn
// over the same draws as the unit's own arguments:
//   constructed  the class's constructor called on arguments drawn from its own declared parameter types and admitted by
//                them (declared.mjs admitted), its requests of the world entered before the method's (a constructor that
//                reads a file is answered as a call is, and the test stubs it); the method is then called on the instance
//   object       when the constructor admits no draw: a plain object of the class's prototype whose fields are drawn by
//                their declared types as the method reads them, each read entered as an answer of the receiver
//                (`get this.<field>`), so the test writes the object of the values the method read, its service fields'
//                calls as mocks (the input stubs of lane w9al, rooted at `this`)
//   static       a static member: no receiver, called on the class
// The constructed cases come first (their index is the draw), then the object ones (RECEIVER_DRAWS plus the draw): the
// test keeps a constructed case where one completes a statement, an object case only where none does. A kind no receiver
// can take is never drawn; its reason is kept (`receivers`), and the writer's reason names it when no case is left.
// Each case carries `receiver: { kind, class, args?, fields? }` and `left`, the receiver's own fields after the call (when the
// member changes its receiver on some draw),
// and a `replay` (not enumerable) the mutant loop runs the same draw with. LEAN_BREAK=new-test-receiver: no member is
// drawn on a receiver, a member stays the member limit
export const RECEIVER_DRAWS = 50000;
export const RECEIVER_MS = 30000; // the CPU time a unit's receiver draws may take, every member caller and kind together (design/w9bj-methods.md, design/w9cx-cpu-bounds.md), as KILL_MS bounds the mutants; (lane w9dv, design/w9dv-receiver-draws.md) the draws' own time, the reading of a member's reach aside, and each caller's kind draws once at least
// (lane w9cx) the receiver draws' bound: RECEIVER_MS of the thread's CPU (exec/cpu-clock.mjs boundNow), the wall a far guard
const receiverUntil = () => ({ at: boundNow() + RECEIVER_MS, wall: Date.now() + RECEIVER_MS * FAR_GUARD });
const CTOR_SEED = 7; // the constructor's draws are seeded apart from the method's (the same seed would draw the same values for both)
// (lane h32-ctor, design/ctor-moves.md) a constructed receiver's constructor arguments are places of the member's search:
// a change whose place is `ctor<k>` (the k-th constructor argument, then the path of a leaf in it) applies to the drawn
// constructor arguments before their admission and the construction (memberCall); the member's own changes apply to its
// own inputs as before. The search offers, per leaf of the drawn constructor arguments (a record's, by the declared types
// the draw followed; never a handle's), the other boolean, and the strings and numbers the targets' conditions name.
// LEAN_BREAK=ctor-moves: no such change is offered, as before
const CTOR_PLACE = /^ctor(\d+)$/;
const isCtorChange = (c) => typeof c?.at?.[0] === 'string' && CTOR_PLACE.test(c.at[0]);
const memberRecipeOf = (recipe) => (recipe && recipe.changes.some(isCtorChange) ? { ...recipe, changes: recipe.changes.filter((c) => !isCtorChange(c)) } : recipe);
const ctorRecipeOf = (recipe) => ({ changes: (recipe?.changes ?? []).filter(isCtorChange).map((c) => ({ ...c, at: [Number(CTOR_PLACE.exec(c.at[0])[1]), ...c.at.slice(1)] })) });
const CTOR_LEAF_DEPTH = 3, CTOR_LEAF_VALUES = 4;
function ctorLeafMoves(ctorArgs, literals, recipe) {
  const out = [], have = new Set((recipe?.changes ?? []).filter(isCtorChange).map((c) => JSON.stringify([c.at, c.value])));
  const strings = (literals?.strings ?? []).slice(0, CTOR_LEAF_VALUES), numbers = (literals?.numbers ?? []).slice(0, CTOR_LEAF_VALUES);
  const offer = (at, value) => { if (!have.has(JSON.stringify([at, value]))) out.push({ at, op: 'set', value, tier: 0, source: 'ctor' }); };
  const walk = (v, at, depth) => {
    if (typeof v === 'boolean') { offer(at, !v); return; }
    if (typeof v === 'string') { for (const s of strings) if (s !== v) offer(at, s); return; }
    if (typeof v === 'number') { for (const n of numbers) if (n !== v) offer(at, n); return; }
    if (!v || typeof v !== 'object' || v.__isFake || Array.isArray(v) || depth >= CTOR_LEAF_DEPTH) return;
    for (const k of Object.keys(v)) walk(v[k], [...at, k], depth + 1);
  };
  (ctorArgs ?? []).forEach((v, k) => walk(v, [`ctor${k}`], 0));
  return out;
}
// how the module exports the class a member belongs to: its name, 'default', or false
// the name a module exports a top-level binding under (a function, a constant, a class), `false` when under none: an
// `export` on its declaration (`decl`), `export default name`, `export { name as x }`, and a CommonJS module's
// exports. One reader for a function and a class (the lead): a class read through its own copy of the first three
// forms knew no CommonJS export, so every member of a class a CommonJS module exports (`exports.X = X`) was
// "a member of a class its module does not export" (197 members in 14 files of one pull request of the 447).
// `commonjs: false`: the three ES forms alone
export function exportedName(sf, name, decl = null, { commonjs = true } = {}) {
  const mods = (n) => (n && ts.canHaveModifiers(n) ? ts.getModifiers(n) ?? [] : []);
  if (mods(decl).some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) return mods(decl).some((m) => m.kind === ts.SyntaxKind.DefaultKeyword) ? 'default' : name;
  for (const st of sf.statements) {
    if (ts.isExportAssignment(st) && !st.isExportEquals && ts.isIdentifier(st.expression) && st.expression.text === name) return 'default';
    if (ts.isExportDeclaration(st) && st.exportClause && ts.isNamedExports(st.exportClause) && !st.moduleSpecifier) for (const el of st.exportClause.elements) if ((el.propertyName ?? el.name).text === name) return el.name.text;
  }
  if (commonjs) {
  // (lane w9ea) a CommonJS module's exports (commonJsFacade exports them by these names): `module.exports = name`,
  // `module.exports = { key: name }`, `exports.key = name`, `module.exports.key = name`. LEAN_BREAK=w9ea-commonjs: none
  if (!broken('w9ea-commonjs') && moduleFormat(sf.fileName) === 'commonjs' && usesWrapper(sf)) {
    const exportsOf = (e) => (ts.isIdentifier(e) && e.text === 'exports') || (ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.expression) && e.expression.text === 'module' && e.name.text === 'exports');
    const isName = (e) => e && ts.isIdentifier(e) && e.text === name;
    for (const st of sf.statements) {
      const e = ts.isExpressionStatement(st) && ts.isBinaryExpression(st.expression) && st.expression.operatorToken.kind === ts.SyntaxKind.EqualsToken ? st.expression : null;
      if (!e) continue;
      if (ts.isPropertyAccessExpression(e.left) && exportsOf(e.left.expression) && isName(e.right)) return e.left.name.text;
      if (exportsOf(e.left) && isName(e.right)) return 'default';
      if (exportsOf(e.left) && ts.isObjectLiteralExpression(e.right)) for (const p of e.right.properties) {
        if (ts.isShorthandPropertyAssignment(p) && p.name.text === name) return name;
        if (ts.isPropertyAssignment(p) && isName(p.initializer) && (ts.isIdentifier(p.name) || ts.isStringLiteralLike(p.name))) return p.name.text;
      }
    }
  }
  }
  return false;
}
// LEAN_BREAK=class-commonjs-export: a class's export read by the ES forms alone, as before
export function classExport(sf, cls) {
  return exportedName(sf, cls, sf.statements.find((st) => ts.isClassDeclaration(st) && st.name?.text === cls) ?? null, { commonjs: !broken('class-commonjs-export') });
}
const classNode = (sf, cls) => sf.statements.find((st) => ts.isClassDeclaration(st) && st.name?.text === cls) ?? null;
// a member no code outside the class may name: TypeScript's `private`/`protected` (the test reads it by its key, `self["m"]`)
export function hiddenMember(sf, unit) {
  const u = topLevelFunctions(sf).get(unit); const m = u?.node;
  return !!m && ts.canHaveModifiers(m) && (ts.getModifiers(m) ?? []).some((x) => x.kind === ts.SyntaxKind.PrivateKeyword || x.kind === ts.SyntaxKind.ProtectedKeyword);
}
// the constructor a test calls: the class's own, or the nearest one its `extends` chain declares in the same file; a
// class with no constructor and no base is built with none. `refused` names why no constructor is drawn
// An implicit constructor forwards its arguments. Follow only source-class bindings
// in the project. An alias from a package or a declaration file cannot prove how
// the runtime receiver is built.
function localZeroBase(expression, reading) {
  const { checker, program } = reading;
  const visited = new Set();
  while (ts.isIdentifier(expression)) {
    let symbol = checker.getSymbolAtLocation(expression);
    if (!symbol) return false;
    if (symbol.flags & ts.SymbolFlags.Alias) {
      const binding = symbol.declarations?.[0];
      const clause = binding && (ts.isImportSpecifier(binding) ? binding.parent.parent : binding);
      const source = clause && ts.isImportClause(clause) && clause.parent.moduleSpecifier;
      if (!source || !ts.isStringLiteral(source) || !/^\.\.?\//.test(source.text) || clause.isTypeOnly || binding.isTypeOnly) return false;
      symbol = checker.getAliasedSymbol(symbol);
      const resolved = resolveFrom(source.text, expression.getSourceFile().fileName, program.getCompilerOptions()).resolvedModule;
      if (!resolved || program.getSourceFile(resolved.resolvedFileName) !== symbol.valueDeclaration?.getSourceFile()) return false;
    }
    const base = symbol.valueDeclaration;
    if (!base || !ts.isClassDeclaration(base) || base.getSourceFile().isDeclarationFile || program.isSourceFileFromExternalLibrary(base.getSourceFile()) || visited.has(base)) return false;
    if (base.modifiers?.some(m => m.kind === ts.SyntaxKind.DeclareKeyword) || ts.getDecorators(base)?.length) return false;
    visited.add(base);
    const constructors = base.members.filter(ts.isConstructorDeclaration);
    if (constructors.length) {
      const [ctor] = constructors;
      return constructors.length === 1 && !!ctor.body && !ctor.parameters.length &&
        !ctor.modifiers?.some(m => m.kind === ts.SyntaxKind.PrivateKeyword || m.kind === ts.SyntaxKind.ProtectedKeyword);
    }
    const parent = base.heritageClauses?.find(c => c.token === ts.SyntaxKind.ExtendsKeyword);
    if (!parent) return true;
    expression = parent.types[0].expression;
  }
  return false;
}

function constructorOf({ candidate, reading, project, cls }) {
  const units = topLevelFunctions(reading.sf);
  for (let name = cls, seen = new Set(); name && !seen.has(name);) {
    seen.add(name);
    const node = classNode(reading.sf, name);
    if (!node) return { refused: `its constructor is inherited from ${name}, a class of another module, which lean does not draw here` };
    if ((node.modifiers ?? []).some((m) => m.kind === ts.SyntaxKind.AbstractKeyword)) return { refused: `${name} is abstract: no test constructs it` };
    const own = node.members.find((m) => ts.isConstructorDeclaration(m) && m.body);
    if (own) {
      if (own.modifiers?.some((m) => m.kind === ts.SyntaxKind.PrivateKeyword || m.kind === ts.SyntaxKind.ProtectedKeyword)) return { refused: `the constructor of ${name} is not public` };
      if (!units.get(`${name}.constructor`)) return { refused: `the constructor of ${name} is not a unit lean reads` };
      let spec, decl = null;
      try { spec = attachFixtures(specOf(candidate, `${name}.constructor`, { project, loaded: reading, packageValues: 'stand-in' }), fixtureModules, `${name}.constructor`, { project }); } catch (e) { return { refused: `the constructor of ${name} could not be read: ${String(e?.message ?? e).slice(0, 80)}` }; }
      try { decl = declaration(reading.sf, `${name}.constructor`, reading.checker); } catch { decl = null; }
      if (decl?.overloaded || !spec.declared) return { refused: `the constructor of ${name} is ${decl?.overloaded ? 'overloaded' : 'not declared'}` };
      return { spec, name };
    }
    if (node.members.some((m) => ts.isConstructorDeclaration(m))) return { refused: `the constructor of ${name} is declared without a body` };
    const ext = node.heritageClauses?.find((h) => h.token === ts.SyntaxKind.ExtendsKeyword)?.types[0]?.expression;
    if (!ext) return { spec: null, name }; // no constructor anywhere: `new C()`
    if (!ts.isIdentifier(ext)) return { refused: `its constructor is inherited from \`${ext.getText(reading.sf).slice(0, 40)}\`, which lean does not draw here` };
    if (!classNode(reading.sf, ext.text) && !broken('receiver-lineage') && localZeroBase(ext, reading))
      return { spec: null, name: cls, localZeroBase: true };
    name = ext.text;
  }
  return { refused: 'its constructor chain loops' };
}
// ----- (lane r3-replay, design/recorded-replay.md) a recorded call run as a draw is -----
// the classes a revived instance is made on: the module's own (its exports and its top-level units) by name
function classesOfLoaded(loaded) {
  const m = new Map();
  for (const src of [loaded?.exports ?? {}, loaded?.exports?.__lean_units ?? {}]) { try { for (const [k, v] of Object.entries(src)) if (typeof v === 'function' && v.prototype) { m.set(k, v); if (v.name) m.set(v.name, v); } } catch { /* exports that refuse their keys */ } }
  return m;
}
const OBSERVE_SHARE = 0.25; // (lane r3-replay) the share of a new unit's seconds lean's own observation of its tests may take, as the pair path's OBSERVED_SHARE
const fakesOf = (xs) => xs.filter((x) => x && (typeof x === 'object' || typeof x === 'function') && x.__isFake);
// the values of a recorded call as the test prints them, in its order (the receiver's state, its construction's and its
// earlier calls' arguments, the call's): an object met more than once is one binding of the test (`{ $ref, value }` where
// first printed, `{ $ref }` after: new-test.mjs toSource), so the test hands the same object where the run did.
// LEAN_BREAK=recorded-identity: each printed by value
const REF_BASE = 100; // past the numbers render's own shared values take
const plainShown = (v) => { const p = Object.getPrototypeOf(v); return p === null || p === Object.prototype; };
function shownShared(groups) {
  if (broken('recorded-identity')) return groups.map((g) => g.map((x) => render(x)));
  const count = new Map();
  const walk = (v) => {
    if (!v || typeof v !== 'object' || v.__isFake) return;
    count.set(v, (count.get(v) ?? 0) + 1); if (count.get(v) > 1) return;
    if (Array.isArray(v)) v.forEach(walk); else if (v instanceof Map) for (const [k, x] of v) { walk(k); walk(x); } else if (v instanceof Set) v.forEach(walk); else if (plainShown(v)) Object.values(v).forEach(walk);
  };
  for (const g of groups) g.forEach(walk);
  const refs = new Map(); for (const [o, k] of count) if (k > 1) refs.set(o, REF_BASE + refs.size);
  if (!refs.size) return groups.map((g) => g.map((x) => render(x)));
  const done = new Set();
  const inner = (v) => (Array.isArray(v) ? v.map(show) : v instanceof Map ? { $map: [...v].map(([k, x]) => [show(k), show(x)]) } : v instanceof Set ? { $set: [...v].map(show) } : v && typeof v === 'object' && !v.__isFake && plainShown(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, show(x)])) : render(v));
  const show = (v) => { if (!refs.has(v)) return inner(v); const $ref = refs.get(v); if (done.has(v)) return { $ref }; done.add(v); return { $ref, value: inner(v) }; };
  return groups.map((g) => g.map(show));
}
// a free function's (or a caller's) recorded call: the module loaded in an environment of its own index, the arguments
// revived (one object per `$id`), the call observed as a draw's is
async function recordedFnCall({ file, spec, rc, q, seed, options, ms, sources }) {
  const env = Environment.writer(seed, RECORDED_INDEX + q); env.shapes = spec;
  const loaded = await loadCandidate(path.resolve(file), env, options, ms, sources);
  const picked0 = pickUnit(loaded.exports, spec, env);
  if (!picked0) return { skip: 'not callable', loaded };
  let sync = false, thenable = false;
  const picked = { ...picked0, call: (args) => { let r; try { r = picked0.call(args); } catch (e) { sync = true; throw e; } try { thenable = !!r && (typeof r === 'object' || typeof r === 'function') && typeof r.then === 'function'; } catch { /* a value that refuses its members */ } return r; } };
  await new Promise((r) => setImmediate(r));
  env.trace.length = 0; env.pending.length = 0; pastLoad(env);
  const inputs = reviveCall(rc, env, spec, q, classesOfLoaded(loaded), new Map(), `rec#${q}`);
  env.argPool = fakesOf(inputs);
  const [shown] = shownShared([inputs]);
  if (newProbes) env.siteState.hits = callHits(env);
  env.callAnswers = new Map(); handedDraws(env, spec.handedParams, { standIns: true });
  if (!broken('new-test-world')) env.answers = [];
  const observation = await observe({ env, unit: picked }, spec, inputs, ms);
  const answers = env.answers ?? []; env.answers = null;
  return { env, loaded, observation, inputs, shown, answers, sync, thenable, left: null };
}
// the cases of a free function's recorded calls (the unit's own, or a caller's whose probes are the unit's): each a case
// as a draw's is, its index past the draws' (RECORDED_INDEX), its replay the same call on the mutant
async function recordedCases({ file, spec, decl, unit, seed, options, ms, sources, graph }) {
  const out = [];
  if (spec?.isMethod) return out;
  for (const [q, rc] of recordedOf(recordedCalls, { unit, names: recordedNames }).entries()) {
    const args = { file, spec, rc, q, seed, options, ms, sources };
    let r; try { r = await recordedFnCall(args); } catch { continue; }
    if (r.skip || r.observation.harness) continue;
    const world = broken('closed-call') ? [] : [...graph, ...r.observation.trace.map(({ op, path: p }) => `${op} ${p}`)];
    const c = callCase({ i: RECORDED_INDEX + q, step: null, shown: r.shown, env: r.env, observation: r.observation, decl, threw: Object.hasOwn(r.observation.outcome, 'threw'), thenable: r.thenable, sync: r.sync, world, answers: r.answers, graph });
    if (!c) continue;
    c.draw = RECORDED_INDEX + q; c.recorded = { test: rc.test, file: rc.testFile };
    Object.defineProperty(c, 'replay', { value: (f) => recordedFnCall({ ...args, file: f }), enumerable: false });
    out.push(c);
  }
  return out;
}
// a member's recorded call on the receiver its test made. With the construction recorded, the receiver is built by it and
// takes its earlier calls in order (its private fields, closures and internal slots are then the real ones); with none, an
// object of the prototype holding the receiver's recorded own fields. The receiver's line in the written test restates
// the same (new-test.mjs receiverLine, kind `recorded`)
async function recordedMemberCall({ file, spec, rc, q, seed, options, ms, sources }) {
  const env = Environment.writer(seed, RECORDED_INDEX + q); env.shapes = spec;
  const loaded = await loadCandidate(path.resolve(file), env, options, ms, sources);
  const Cls = (loaded.exports.__lean_units ?? {})[spec.className] ?? loaded.exports[spec.className];
  if (typeof Cls !== 'function') return { skip: 'not callable', loaded };
  await new Promise((r) => setImmediate(r));
  env.trace.length = 0; env.pending.length = 0; pastLoad(env);
  if (newProbes) env.siteState.hits = callHits(env);
  env.callAnswers = new Map();
  if (!broken('new-test-world')) env.answers = [];
  const ids = new Map(), classes = classesOfLoaded(loaded), at = `rec#${q}`, name = spec.member, making = ctorUnit(spec);
  const revived = (xs, where) => xs.map((a, k) => revive(a, env, `${at}.${where}${k}`, classes, 0, ids));
  let self = null, ctorArgs = null, state = null; const calls = [];
  const ctorAt = making || spec.isStatic ? -1 : rc.before.map((b) => b.construct).lastIndexOf(true);
  if (spec.isStatic) self = Cls;
  else if (ctorAt >= 0) {
    ctorArgs = revived(rc.before[ctorAt].args, 'new.arg');
    env.argPool = fakesOf(ctorArgs);
    try { self = guardedCall(env, () => Reflect.construct(Cls, ctorArgs), ms); } catch (e) { env.answers = null; return { skip: 'ctorThrew', error: String(e?.message ?? e).slice(0, 120), loaded }; }
    if (rc.this && typeof rc.this === 'object' && Object.hasOwn(rc.this, '$id') && !broken('recorded-identity')) ids.set(rc.this.$id, self);
    for (const [j, b] of rc.before.entries()) {
      if (j <= ctorAt || b.construct) continue;
      const fn = (() => { try { return self[b.member]; } catch { return undefined; } })();
      if (typeof fn !== 'function') { env.answers = null; return { skip: 'beforeNotCallable', error: `the receiver's earlier call ${b.member} is no method of it`, loaded }; }
      const args = revived(b.args, `before${j}.arg`);
      env.argPool = [...(env.argPool ?? []), ...fakesOf(args)];
      try { const r = guardedCall(env, () => Reflect.apply(fn, self, args), ms); if (r && typeof r.then === 'function') await Promise.resolve(r).catch(() => {}); } catch { /* the call threw in the test too, or here: the receiver keeps what it did */ }
      calls.push({ member: b.member, args });
    }
  } else if (!making) {
    if (!rc.this || typeof rc.this !== 'object') { env.answers = null; return { skip: 'noReceiver', loaded }; }
    self = Object.create(Cls.prototype); fillReceiver(self, rc.this, env, at, classes, ids);
    try { state = {}; for (const k of Object.keys(self)) state[k] = self[k]; } catch { state = null; }
  }
  const inputs = revived(rc.args, 'arg');
  const access = !broken('new-test-static-and-getter');
  const picked = making ? { call: (args) => { self = Reflect.construct(Cls, argsFor(spec, args)); }, receiver: null }
    : { call: (args) => (access && spec.accessor === 'get' ? self[name] : access && spec.accessor === 'set' ? ((self[name] = argsFor(spec, args)[0]), undefined) : self[name](...argsFor(spec, args))), receiver: null };
  let sync = false, thenable = false;
  const call = { ...picked, call: (args) => { let r; try { r = picked.call(args); } catch (e) { sync = true; throw e; } try { thenable = !!r && (typeof r === 'object' || typeof r === 'function') && typeof r.then === 'function'; } catch { /* a value that refuses its members */ } return r; } };
  env.argPool = [...(env.argPool ?? []), ...fakesOf(inputs)];
  const printed = shownShared([state ? [state] : [], ctorArgs ?? [], ...calls.map((x) => x.args), inputs]);
  const shown = printed[printed.length - 1], ctorShown = ctorArgs ? printed[1] : null, stateShown = state ? printed[0][0] : null;
  calls.forEach((x, j) => { x.args = printed[2 + j]; });
  const own = () => { const o = {}; if (!self || spec.isStatic) return o; for (const k of Object.keys(self)) { try { o[k] = JSON.stringify(render(self[k])); } catch { o[k] = '?'; } } return o; };
  const before = own();
  handedDraws(env, spec.handedParams, { standIns: true });
  const observation = await observe({ env, unit: call }, spec, inputs, ms);
  const answers = env.answers ?? []; env.answers = null;
  const after = own(), left = {};
  for (const [k, v] of Object.entries(after)) { try { left[k] = JSON.parse(v); } catch { left[k] = { $deep: true }; } }
  const changed = making ? !!self : Object.keys(after).some((k) => before[k] !== after[k]);
  const receiver = spec.isStatic ? { kind: 'static', class: spec.className } : { kind: 'recorded', class: spec.className, ...(making ? { made: true } : {}), ...(ctorShown ? { args: ctorShown } : {}), ...(stateShown ? { state: stateShown } : {}), calls };
  return { env, loaded, observation, inputs, shown, answers, receiver, left, changed, sync, thenable, standIn: false, methods: [] };
}
// one draw of a member on a receiver of the kind: the module loaded in a fresh environment seeded as the draw, the
// receiver built, the arguments drawn and the call observed; `skip` when the draw is no call (a constructor's arguments
// its types do not admit, a constructor that threw: the draw has no receiver)
async function memberCall({ file, kind, spec, ctor, seed, i, step, options, ms, sources, nullable, exactOptional, recipe = null, meets = null, keepAs = recipe, armed = false }) { // armed (design/replay-armed.md): a replay of a run that was armed // (lane hs-member-search) recipe: a search's changes on the arguments and the world's answers; meets: a meet keeper (searchMeets) armed for the call, its record kept under keepAs
  const env = Environment.writer(seed, i); env.shapes = spec;
  // the constructor's arguments are drawn, and judged by its declared types, before the module is loaded: a draw its
  // types do not admit costs no load. (lane w3e) An argument of a type the program cannot resolve admits lean's handle as
  // a stand-in, as the unit's own draws do (runNew, lane w9av): the receiver is built on it, and its case is the test's
  // alone (`standIn`). A constructor unit draws no receiver: its call is the construction (below)
  let ctorArgs = [], standIn = false;
  const making = kind === 'constructed' && ctorUnit(spec);
  if (kind === 'constructed' && ctor.spec && !making) {
    env.shapes = ctor.spec; ctorArgs = inputsFor(ctor.spec, seed + CTOR_SEED, i, env, 'ctor'); env.shapes = spec;
    if (recipe && !broken('ctor-moves')) { const cr = ctorRecipeOf(recipe); if (cr.changes.length && !applyRecipe(ctorArgs, cr)) return { skip: 'changeNotApplied', loaded: null }; } // (design/ctor-moves.md) before the admission and the construction
    const ok =admitted(ctor.spec.declared, ctorArgs, { nullable, exactOptional });
    standIn = ok !== 'yes' && standInAdmits(ctor.spec.declared, ctorArgs, { nullable, exactOptional });
    if (ok !== 'yes' && !standIn) return { skip: 'ctorNotAdmitted', loaded: null };
  }
  const t0 = boundNow(); // (lane w9dv) the draw's making: the module's load and the receiver's construction (`built`)
  const loaded = await loadCandidate(path.resolve(file), env, options, ms, sources);
  const Cls = (loaded.exports.__lean_units ?? {})[spec.className] ?? loaded.exports[spec.className];
  if (typeof Cls !== 'function') return { skip: 'not callable', loaded };
  await new Promise((r) => setImmediate(r));
  env.trace.length = 0; env.pending.length = 0; pastLoad(env);
  if (newProbes) env.siteState.hits = callHits(env); // the statements the receiver's making and the call complete
  env.callAnswers = new Map();
  if (recipe) applyWorldEdits(env, recipe); // (lane hs-member-search) the search's world changes: the receiver's fields among the answers they edit
  if (!broken('new-test-world')) env.answers = []; // the constructor's requests first, then the call's (fake.mjs answerOf)
  const name = spec.member;
  let self = null, base = null, receiver, picked;
  if (kind === 'static') {
    picked = pickUnit(loaded.exports, spec, env);
    if (!picked) { env.answers = null; return { skip: 'not callable', loaded }; }
    receiver = { kind, class: spec.className };
  } else if (making) {
    // (lane w3e) the constructor unit: the call is `new C(args)`, the instance it builds the receiver whose fields are the
    // outcome (`left`); the call itself returns nothing a test asserts
    receiver = { kind, class: spec.className, made: true };
    if (ctor.localZeroBase) Object.defineProperty(receiver, 'localZeroBase', { value: true });
    picked = { call: (args) => { self = Reflect.construct(Cls, argsFor(spec, args)); }, receiver: null };
  } else if (kind === 'constructed') {
    const ctorShown = ctorArgs.map((x) => render(x));
    env.argPool = ctorArgs.filter((x) => x && (typeof x === 'object' || typeof x === 'function') && x.__isFake);
    try { self = guardedCall(env, () => Reflect.construct(Cls, ctor.spec ? argsFor(ctor.spec, ctorArgs) : []), ms); }
    catch (e) { env.answers = null; return { skip: 'ctorThrew', error: String(e?.message ?? e).slice(0, 120), loaded }; }
    receiver = { kind, class: spec.className, args: ctorShown }; if (ctor.spec?.declared) Object.defineProperty(receiver, 'declared', { value: ctor.spec.declared }); // (lane hs-coerced-handles) the constructor's declared parameters, the places of its handles (new-test.mjs placeOf); not enumerable: the record is unchanged
  } else {
    // the object: the prototype's own members are the class's; a field the method reads is drawn by its declared type
    // (as pickUnit's proxy draws it) and entered as the receiver's answer; a field the call writes is the object's own
    base = Object.create(Cls.prototype); const fields = [];
    self = new Proxy(base, {
      get(t, p) {
        if (p === '__isFake') return false;
        if (typeof p === 'symbol' || Object.hasOwn(t, p) || ownLook(() => p in t)) return Reflect.get(t, p, self); // (lane m-world-restate) lean's own test, no request
        env.record('get', `this.${p}`);
        const v = env.member('this', p, spec.receiver);
        if (!fields.includes(p)) fields.push(p);
        if (env.answers && !env.loading) env.answers.push({ op: 'get', path: `this.${p}`, shown: { returns: render(v) } });
        return v;
      },
      set(t, p, v) { return Reflect.set(t, p, v, self); },
    });
    receiver = { kind, class: spec.className, fields };
  }
  // a getter is read and a setter assigned (LEAN_BREAK=new-test-static-and-getter: each called, as a method is)
  const access = !broken('new-test-static-and-getter');
  if (!picked) picked = { call: (args) => (access && spec.accessor === 'get' ? self[name] : access && spec.accessor === 'set' ? ((self[name] = argsFor(spec, args)[0]), undefined) : self[name](...argsFor(spec, args))), receiver: null };
  let sync = false, thenable = false;
  const call = { ...picked, call: (args) => { let r; try { r = picked.call(args); } catch (e) { sync = true; throw e; } try { thenable = !!r && (typeof r === 'object' || typeof r === 'function') && typeof r.then === 'function'; } catch { /* a value that refuses its members */ } return r; } };
  const built = boundNow() - t0;
  const drawn = inputsFor(spec, seed, i, env);
  const inputs = recipe ? freshInput(step ? edgeInput(drawn, step) : drawn) : step ? edgeInput(drawn, step) : drawn;
  if (recipe && !applyRecipe(inputs, memberRecipeOf(recipe))) { env.answers = null; return { skip: 'changeNotApplied', loaded }; } // (lane hs-member-search) a search's change that does not apply: no call
  if (meets) meets.arm(env); // the call's meet pairs, not the load's or the construction's
  // (design/replay-armed.md) a replay draws as its case's run drew: that run was armed (writerTruth: the writer's draw rules,
  // drive-draws-answered and bound-receivers, act there), so the replay is too, its meets kept nowhere.
  // LEAN_BREAK=replay-armed: the replay unarmed, as before
  else if (armed && !broken('replay-armed')) env.siteState.writerTruth = true;
  env.argPool = [...(env.argPool ?? []), ...inputs.filter((x) => x && (typeof x === 'object' || typeof x === 'function') && x.__isFake)];
  const shown = inputs.map((x) => render(x));
  const ownRendered = new Map(); // (lane m-tail-proof, design/value-kind-form.md) the last reading's rendered fields, which keep the kind of value they stood for (fake.mjs renderedAs)
  const own = () => { const o = {}; ownRendered.clear(); const at = base ?? self; if (!at || kind === 'static') return o; for (const k of Object.keys(at)) { try { const r = render(at[k]); ownRendered.set(k, r); o[k] = JSON.stringify(r); } catch { o[k] = '?'; } } return o; };
  const before = kind === 'object' ? {} : own();
  env.inputsNow = inputs; // (design/member-holds.md) the run's inputs, where a holds change names its object (`in:`)
  // (design/member-holds.md) the receiver's own fields as values (a collection its constructor built is real), for the search's
  // holds changes (run.mjs holdsChanges `own`): the members a test builds a receiver for had none. A change at `this.<field>`
  // applies before the call, as pickUnit's holdOwn does on the pair path. LEAN_BREAK=member-holds: no field reaches holdsChanges,
  // no change applies
  const ownValues = () => { const at = base ?? self; if (!at || kind === 'static' || making || broken('member-holds')) return null; const o = {}; for (const k of Object.keys(at)) { try { o[k] = at[k]; } catch { /* a getter that throws holds no value */ } } return o; };
  if (!broken('member-holds') && kind !== 'static' && !making && (base ?? self)) {
    const at = base ?? self;
    for (const { keys, value } of env.worldEdits?.get('this') ?? []) if (typeof value === 'string' && value.startsWith(HOLDS_MARK) && keys.length === 1 && typeof keys[0] === 'string' && Object.prototype.hasOwnProperty.call(at, keys[0])) env.holdIn(at[keys[0]], value.slice(HOLDS_MARK.length), `this.${keys[0]}`);
  }
  handedDraws(env, spec.handedParams, { standIns: true });
  const methods = kind === 'static' || making ? null : ownCalls(env, Cls, base ?? self, name);
  let observation; try { observation = await observe({ env, unit: call }, spec, inputs, ms); } finally { methods?.done(); }
  const answers = env.answers ?? []; env.answers = null;
  if (meets && keepAs) meets.keep(keepAs, env, Object.hasOwn(observation.outcome ?? {}, 'threw') || driveThrew(observation), answers, ownFieldsOf(picked) ?? ownValues()); // (design/member-holds.md) the receiver's own fields; (lane hs-member-search) what the call compared and did not meet, and the world changes that meet it
  // the receiver's own fields after the call (`left`), and whether the call changed any of them
  const after = own(), left = {};
  for (const [k, v] of Object.entries(after)) { try { left[k] = !broken('value-kind-form') && ownRendered.has(k) ? ownRendered.get(k) : JSON.parse(v); } catch { left[k] = { $deep: true }; } } // the rendered field itself (the same JSON), its kind kept
  const changed = making ? !!self : Object.keys(after).some((k) => before[k] !== after[k]); // (lane w3e) what a constructor builds is its outcome
  // (lane m-world-restate) a receiver constructed from a class that extends a class of the world: the instance is the one
  // the world's class made (fake.mjs subclassInstance), lean's handle with the class's own members on it, which no literal
  // of a test restates (the test's object of its fields lacks the class's methods)
  const worldMade = kind === 'constructed' && !broken('m-world-made-receiver') && isFake(self);
  return { env, loaded, observation, inputs, shown, answers, receiver, left, changed, sync, thenable, standIn, built, methods: methods?.calls ?? [], ...(worldMade ? { worldMade } : {}) };
}
// ----- (lane w9eq, design/w9eq-receiver-method-stub.md) the receiver's own methods the call ran -----
// A member's call may call a method of its own receiver (`this.m(...)`: the class's, or a base class's, a method of the
// prototype, not a field holding a function). Each such call is recorded, in call order (`depth` 0: one the member made
// itself; 1 and on: one made inside another such call's run): its name, its arguments, the receiver's own fields its run changed (`wrote`), the requests and answers its own run added (`from`/`to`: positions in the
// draw's trace and answers, both emptied before the receiver was built), and its outcome, a value returned or thrown, or a
// promise's settled value (`resolves`/`rejects`; `pending` when it never settled in the call). The test writer stubs such a
// call where its run asked the world where no stub answers (new-test.mjs methodStubs). The recorder is the instance's own
// non-enumerable member for the call's length (the receiver's own keys the case asserts are unchanged), removed after.
// LEAN_BREAK=w9eq-method-calls: none is recorded
const quietShown = (v, depth = 0, seen = new Set()) => { // a value as render shows it, a function as an opaque mark (render would number it as an escape the call handed out)
  if (typeof v === 'function' && !isFake(v)) return { $fn: 'held' };
  if (!v || typeof v !== 'object' || isFake(v) || depth > 6) return render(v);
  if (seen.has(v)) return { $cycle: true };
  if (!Array.isArray(v) && !plainObject(v)) return render(v);
  seen.add(v);
  try { return Array.isArray(v) ? v.map((x) => quietShown(x, depth + 1, seen)) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, quietShown(x, depth + 1, seen)])); } catch { return { $deep: true }; } finally { seen.delete(v); }
};
// the receiver's own fields as one comparable text each (no escape numbered, no accessor run): what a call's run changed
const fingerprint = (v, depth = 0, seen = new Set()) => {
  if (typeof v === 'function') return isFake(v) ? `fake:${v.__fakePath}` : 'fn';
  if (!v || typeof v !== 'object') return JSON.stringify(render(v));
  if (isFake(v)) return `fake:${v.__fakePath}`;
  if (depth > 4 || seen.has(v)) return '…';
  seen.add(v);
  try {
    if (v instanceof Map) return `Map(${[...v].slice(0, 200).map(([k, x]) => `${fingerprint(k, depth + 1, seen)}=>${fingerprint(x, depth + 1, seen)}`).join(',')})`;
    if (v instanceof Set) return `Set(${[...v].slice(0, 200).map((x) => fingerprint(x, depth + 1, seen)).join(',')})`;
    if (Array.isArray(v)) return `[${v.slice(0, 200).map((x) => fingerprint(x, depth + 1, seen)).join(',')}]`;
    return `{${Object.keys(v).slice(0, 200).map((k) => { const d = Object.getOwnPropertyDescriptor(v, k); return `${k}:${d && 'value' in d ? fingerprint(d.value, depth + 1, seen) : 'get'}`; }).join(',')}}`;
  } catch { return '?'; } finally { seen.delete(v); }
};
const fieldsOf = (at) => { const o = new Map(); try { for (const k of Object.keys(at)) { const d = Object.getOwnPropertyDescriptor(at, k); o.set(k, d && 'value' in d ? fingerprint(d.value) : 'get'); } } catch { /* a receiver that refuses its keys */ } return o; };
const promiseLike = (v) => { try { return !!v && !isFake(v) && Object.prototype.toString.call(v) === '[object Promise]'; } catch { return false; } };
const ownCallScope = new AsyncLocalStorage(); // the receiver method's call a run is inside of, across its awaits
function ownCalls(env, Cls, at, unitName) {
  if (broken('w9eq-method-calls') || !at) return null;
  const names = new Map();
  // (lane m-world-restate) the walk is lean's own look: a prototype of the world on the chain (a package class the class
  // extends) ends the walk and lists nothing as a request: its members are the world's, recorded by its own traps when
  // the unit calls them, never a method of the receiver's own class
  ownLook(() => { for (let p = Cls.prototype; p && p !== Object.prototype && (broken('m-world-own-look') || !isFake(p)); p = Object.getPrototypeOf(p)) {
    for (const k of Object.getOwnPropertyNames(p)) {
      if (k === 'constructor' || k === unitName || names.has(k)) continue;
      const d = Object.getOwnPropertyDescriptor(p, k); if (d && typeof d.value === 'function') names.set(k, d.value);
    }
  } });
  const calls = [], installed = [];
  const mark = () => [env.trace.length, env.answers?.length ?? 0];
  for (const [k, fn] of names) {
    if (Object.hasOwn(at, k)) continue; // the instance's own member of that name (a field) is no prototype method
    const wrapped = function (...args) {
      const outer = ownCallScope.getStore(); // a call inside another one's run: recorded too, by its depth (a spy of the method answers it as well)
      const rec = { name: k, depth: outer ? outer.depth + 1 : 0, args: args.map((x) => quietShown(x)), from: mark() };
      calls.push(rec);
      const was = fieldsOf(at);
      const close = (how, v) => { rec.to = mark(); rec.outcome = { [how]: quietShown(v) }; delete rec.pending; const now = fieldsOf(at); rec.wrote = [...new Set([...was.keys(), ...now.keys()])].filter((f) => was.get(f) !== now.get(f)); };
      let r;
      try { r = ownCallScope.run(rec, () => fn.apply(this, args)); } catch (e) { close('throws', e); throw e; }
      if (!promiseLike(r)) { close('returns', r); return r; }
      rec.pending = true; rec.to = mark();
      r.then((v) => close('resolves', v), (e) => close('rejects', e));
      return r;
    };
    try { Object.defineProperty(at, k, { value: wrapped, configurable: true, writable: true, enumerable: false }); installed.push(k); } catch { /* a frozen receiver: its calls stay unrecorded */ }
  }
  return { calls, done: () => { for (const k of installed) { try { delete at[k]; } catch { /* already gone */ } } } };
}
// (lane w3e, design/w3e-class-members.md) a constructor unit (`C.constructor`): its call is the construction.
// LEAN_BREAK=new-test-constructor-unit: it is drawn as a method is, called on an instance built first (`self.constructor(...)`)
export const ctorUnit = (spec) => !!spec?.isMethod && !spec.isStatic && spec.unit?.split('.')[1] === 'constructor' && !broken('new-test-constructor-unit');
// (lane w3e) arguments the declared types admit only through lean's handle for a type they cannot read (declared.mjs
// unresolvedHandle, lane w9av): on the receiver path as on the unit's own draws. LEAN_BREAK=new-test-receiver-stand-in: none
const standInAdmits = (declared, args, opts) => !broken('new-test-receiver-stand-in') && admitted(declared, args, { ...opts, standIn: true }) === 'yes';
// (lane w9dv) a stop's measured draws: what one draw took in the share, and when one draw alone outran the share, how
// much of it was the making (the module's load and the receiver's construction) before the call
const drawTimes = (t, share) => {
  if (!t.draws) return '';
  const one = t.cpu / t.draws, s = (x) => `${(x / 1000).toFixed(x < 10000 ? 2 : 1)} s`;
  return one > share ? `; one draw took ${s(one)}, more than the share of ${s(Math.max(0, share))}${t.built ? `, ${s(t.built)} of it the module's load and the receiver's construction` : ''}` : `; a draw took ${s(one)}`;
};
// (lane hs-member-search, design/hs-member-search.md) a member's drawn case records its own meets as a search run does (the
// pairs its gates compared and did not meet, the world changes that meet them), so the search that starts from the draw
// lists them among its first changes (memberSearch startMeets) and a path's start is a draw whose run recorded one
// (new-test.mjs reachSearch). LEAN_BREAK=hs-member-search-start-meets: no draw records its meets, as before
const drawMeets = () => (newProbes?.entry?.meets?.length && !broken('hs-member-search-start-meets') && !broken('hs-member-search') ? searchMeets() : null);
// `budget` (one per unit, shared by its member callers): `until`, the instant its receiver draws stop
async function memberCases({ candidate, member, spec, decl, declared, reading, project, options, ms, sources, seed, n, nullable, exactOptional, fakes, budget = null }) {
  budget ??= { until: receiverUntil() };
  const plan = edgePlan(declared), edges = Math.min(plan.length, Math.floor(n / 2));
  const exported = classExport(reading.sf, spec.className), hidden = hiddenMember(reading.sf, member);
  const making = ctorUnit(spec); // (lane w3e) a constructor unit: the construction is the call, on the constructed kind alone
  const info = { name: spec.member, isStatic: !!spec.isStatic, accessor: spec.accessor ?? null, hidden, class: spec.className, exported, ...(making ? { ctor: true } : {}) };
  const cases = [], receivers = {}; let admittedCalls = 0, graph = null, ctorWorld = [];
  const ctor = spec.isStatic ? null : constructorOf({ candidate, reading, project, cls: spec.className });
  const kinds = spec.isStatic ? ['static'] : making ? ['constructed'] : ['constructed', 'object'];
  // (lane r3-replay, design/recorded-replay.md) the member's recorded calls first, each on the receiver its test made: the
  // construction and the receiver's earlier calls replayed in their order on one object (recorded.mjs sequenceOf), or, with
  // no construction recorded, an object of the prototype holding the fields the receiver had at the call. The drawn kinds
  // follow as before. LEAN_BREAK=recorded-replay: none
  const recs = broken('recorded-replay') ? [] : recordedOf(recordedCalls, { unit: member, names: recordedNames });
  if (recs.length) {
    const tally = receivers.recorded = { draws: 0, admitted: 0 }; let recGraph = null;
    for (const [q, rc] of recs.entries()) {
      const args = { file: candidate, spec, seed, options, ms, sources, rc, q };
      let r; try { r = await recordedMemberCall(args); } catch (e) { tally.failed = (tally.failed ?? 0) + 1; tally.error ??= String(e?.message ?? e).slice(0, 120); continue; }
      tally.draws++; for (const f of r.loaded?.fakes ?? []) fakes?.add(f);
      if (r.skip) { tally[r.skip] = (tally[r.skip] ?? 0) + 1; if (r.error) tally.error ??= r.error; continue; }
      if (recGraph === null) { let w = null; try { w = unitWorld(reading, member, r.loaded, options); } catch { w = null; } recGraph = w ?? graphWorld(r.loaded, sources); }
      const { observation, env } = r; if (observation.harness) { tally.harness = observation.harness; break; }
      tally.admitted++; admittedCalls++;
      const world = broken('closed-call') ? [] : [...recGraph, ...observation.trace.map(({ op, path }) => `${op} ${path}`)];
      const c = callCase({ i: RECORDED_INDEX + q, step: null, shown: [...r.shown, ...(r.receiver.args ?? [])], env, observation, decl, threw: Object.hasOwn(observation.outcome, 'threw'), thenable: r.thenable, sync: r.sync, world, answers: r.answers, graph: recGraph });
      if (!c) continue;
      c.args = r.shown; c.i = RECORDED_INDEX + q; c.draw = c.i; c.receiver = r.receiver; c.left = r.left; c.changed = r.changed; c.recorded = { test: rc.test, file: rc.testFile, before: rc.before.length };
      Object.defineProperty(c, 'replay', { value: (file) => recordedMemberCall({ ...args, file }), enumerable: false });
      cases.push(c);
    }
  }
  for (const kind of kinds) {
    const refused = kind === 'constructed' ? ctor.refused : kind === 'object' && spec.branded ? `${spec.className} holds a private name (#): only an instance its constructor makes carries it, and an object of its prototype does not` : null;
    const tally = receivers[kind] = { draws: 0, admitted: 0, ...(refused ? { refused } : {}) };
    if (refused) continue;
    // the plain object only where the constructed receiver leaves a need: no admitted call, a probed statement no
    // constructed call completed, or a constructor whose own reach asks the world the member's does not (a test would be
    // refused for it). LEAN_BREAK=new-test-receiver-need: always drawn
    if (kind === 'object' && receivers.constructed && !receivers.constructed.refused && !broken('new-test-receiver-need')) {
      // (lane w9ed) a receiver constructed on a stand-in completes a statement for no test yet: its case may hold the
      // stand-in in its outcome (a getter of a constructor argument), which no literal restates, so it leaves the need open
      // (a stand-in among the member's own arguments does not: the plain object is called on the same ones).
      // LEAN_BREAK=w9ed-stand-in-need: it counts as any other
      // (lane m-world-restate) a receiver the world's class made leaves the need open as well: the plain object of the class's
      // prototype is the receiver a test builds. LEAN_BREAK=m-world-made-receiver: it counts as any other
      const done = new Set(cases.filter((c) => (!c.builtOnStandIn || broken('w9ed-stand-in-need')) && !c.builtOnWorld).flatMap((c) => c.reached ?? [])), probed = newProbes?.statements ?? [];
      const why = !receivers.constructed.admitted ? null : probed.some((t) => !done.has(t)) ? null : ctorWorld.length ? null : 'not needed';
      if (why) { tally.skipped = 'every probed statement completed on a constructed receiver'; continue; }
    }
    graph = null; // each kind its own reach: an object of the prototype never runs the constructor
    // the constructed kind takes at most half of what is left when an object kind may follow; the object kind the rest
    // (lane w9dv, design/w9dv-receiver-draws.md) a share (one caller's kind) draws what fits it, measured: its first draw
    // always, however little of the shared bound is left, and a later one only when the share's own draws so far say it
    // ends inside the share (LEAN_BREAK=w9dv-draw-share: none past the bound, each begun while the bound holds, as
    // before); the bound counts the draws' own time, not the reading of the member's reach (LEAN_BREAK=w9dv-draw-clock)
    const now = boundNow(); let until = kind === 'constructed' && !spec.branded ? now + Math.max(0, budget.until.at - now) / 2 : budget.until.at; const share = until - now;
    const shares = !broken('w9dv-draw-share'), clock = !broken('w9dv-draw-clock'), timed = { cpu: 0, draws: 0, built: 0 };
    for (let i = 0; i < n; i++) {
      const floor = shares && i === 0; // the share's first draw: never none
      const next = shares && timed.draws ? timed.cpu / timed.draws : 0; // a draw's measured CPU in this share
      if (!floor && boundNow() + next > until) { tally.budget = `stopped after ${i} of ${n} draws: the unit's receiver draws take ${RECEIVER_MS / 1000} s at most${shares ? drawTimes(timed, share) : ''}`; break; }
      if (!floor && Date.now() > budget.until.wall) { tally.budget = `stopped after ${i} of ${n} draws: wall guard (${FAR_GUARD} times the receiver draws' ${RECEIVER_MS / 1000} s)`; break; }
      const step = i < edges ? plan[i] : null;
      const args = { file: candidate, kind, spec, ctor, seed, i, step, options, ms, sources, nullable, exactOptional };
      const own = drawMeets(), from = (kind === 'object' ? RECEIVER_DRAWS : 0) + i; // (lane hs-member-search) the draw's own meets, kept for its search's start
      const d0 = boundNow();
      let r; try { r = await memberCall({ ...args, meets: own, keepAs: own && { from, changes: [] } }); } catch (e) { tally.failed = (tally.failed ?? 0) + 1; tally.error ??= String(e?.message ?? e).slice(0, 120); continue; } finally { timed.cpu += boundNow() - d0; timed.draws++; }
      if (r?.built !== undefined) timed.built = Math.max(timed.built, r.built);
      tally.draws++;
      for (const f of r.loaded?.fakes ?? []) fakes?.add(f);
      if (r.skip) { tally[r.skip] = (tally[r.skip] ?? 0) + 1; if (r.error) tally.error ??= r.error; continue; }
      if (graph === null) { // the member's reach, and a constructed receiver's constructor's own run (its observed requests aside)
        const g0 = boundNow(), w0 = Date.now(); // (lane w9dv) the reading's time is no draw's: the bounds move past it
        let w = null; try { w = unitWorld(reading, member, r.loaded, options); if (w && kind === 'constructed' && ctor.spec && !making) { const c = unitWorld(reading, `${ctor.name}.constructor`, r.loaded, options, { own: true }); ctorWorld = c ? c.filter((x) => !w.includes(x)) : ['the constructor\'s reach was not read']; w = c ? joinWorld(w, c) : null; } } catch { w = null; }
        graph = w ?? graphWorld(r.loaded, sources);
        if (clock) { const spent = boundNow() - g0; until += spent; budget.until.at += spent; budget.until.wall += Date.now() - w0; }
      }
      const { observation, env } = r;
      if (observation.harness) { tally.harness = observation.harness; break; }
      // (lane w3e) the member's own arguments as the unit's own draws are judged: a stand-in admits lean's handle for a type
      // the declarations cannot read, its call a case of the test alone, counted apart
      const strict = admitted(declared, r.inputs, { nullable, exactOptional }) === 'yes', loose = !strict && standInAdmits(declared, r.inputs, { nullable, exactOptional });
      if (!strict && !loose) { tally.notAdmitted = (tally.notAdmitted ?? 0) + 1; continue; }
      const standIn = r.standIn || loose;
      tally.admitted++; admittedCalls++; if (standIn) tally.standIn = (tally.standIn ?? 0) + 1;
      const world = broken('closed-call') ? [] : [...graph, ...observation.trace.map(({ op, path }) => `${op} ${path}`)];
      const c = callCase({ i, step, shown: [...r.shown, ...(r.receiver.args ?? [])], env, observation, decl, threw: Object.hasOwn(observation.outcome, 'threw'), thenable: r.thenable, sync: r.sync, world, answers: r.answers, graph });
      if (!c) continue;
      // the callbacks lean drew for the constructor's arguments are the case's own too (shown beside the call's)
      c.args = r.shown; c.i = (kind === 'object' ? RECEIVER_DRAWS : 0) + i; c.draw = i;
      c.receiver = r.receiver; c.left = r.left; c.changed = r.changed; if (standIn) c.standIn = true;
      if (r.methods.length) c.methods = r.methods; // (lane w9eq) the receiver's own methods the call ran
      if (own) Object.defineProperty(c, 'meets', { value: own.of({ from, changes: [] }), enumerable: false }); // (lane hs-member-search) the start's first changes
      if (r.standIn) Object.defineProperty(c, 'builtOnStandIn', { value: true }); // (lane w9ed) the receiver's constructor took a stand-in
      if (r.worldMade) Object.defineProperty(c, 'builtOnWorld', { value: true }); // (lane m-world-restate) the receiver is the world's made instance
      Object.defineProperty(c, 'replay', { value: (file) => memberCall({ ...args, file, armed: !!own }), enumerable: false }); // (design/replay-armed.md) the draw's run was armed when it kept its meets
      cases.push(c);
    }
  }
  // a member that changed its receiver on some draw: each case asserts the receiver's fields after the call (an unchanged
  // receiver is then a fact too); one that never did asserts none
  const writes = cases.some((c) => c.changed);
  for (const c of cases) { if (!writes) delete c.left; delete c.changed; }
  return { spec, cases, admitted: admittedCalls, receivers, member: info };
}

// the records of a unit no parent holds (design/w1h-new-units.md): `new:fault`, `new:shape`, `new:test`, `new:coverage`.
// One record per distinct outcome (the error, the returned shape, the test), with the first input that showed it and the
// count of inputs that did; at most RECORDS per kind, the rest counted
const RECORDS = 5;
function recordBook() {
  const byKey = new Map(), list = [], over = {};
  return {
    add(r, key) { const had = byKey.get(key); if (had) { had.inputs = (had.inputs ?? 1) + 1; return; } if (list.filter((x) => x.kind === r.kind).length >= RECORDS) { over[r.kind] = (over[r.kind] ?? 0) + 1; return; } const rec = { ...r, inputs: 1 }; byKey.set(key, rec); list.push(rec); },
    list: () => [...list, ...Object.entries(over).map(([kind, more]) => ({ kind, more, note: `${more} further distinct outcome(s) of this kind, not listed` }))],
  };
}
const coverage = (phase, reason) => ({ kind: 'new:coverage', phase, reason });

// ----- lane w9k: outcome facts of a unit no parent holds, past a throw and a shape -----
const BASES = 6, MIN_TRIALS = 4, DONORS = 3, TRIAL_PARAMS = 4, TRIAL_RUNS = BASES * (1 + TRIAL_PARAMS * DONORS);
// a plain object of any realm (the sandbox's values are its own realm's): its prototype is an Object.prototype, or null
const plainObject = (v) => { try { const p = Object.getPrototypeOf(v); return p === null || (Object.getPrototypeOf(p) === null && Object.hasOwn(p, 'hasOwnProperty')); } catch { return false; } };
const rendered = (v) => JSON.stringify(render(v)); // a value as one comparable text
const isFake = (v) => { try { return !!(v && v.__isFake); } catch { return true; } };
// where a value holds NaN: '' for the value itself, else the first path (`.a`, `[0]`) within three levels of plain arrays
// and objects; null when it holds none
function nanAt(v, depth = 0, at = '') {
  if (typeof v === 'number') return Number.isNaN(v) ? at : null;
  if (!v || typeof v !== 'object' || depth >= 3 || isFake(v)) return null;
  let entries = [];
  try { entries = Array.isArray(v) ? v.slice(0, 50).map((x, k) => [`[${k}]`, x]) : plainObject(v) ? Object.entries(v).slice(0, 50).map(([k, x]) => [`.${k}`, x]) : []; } catch { return null; }
  for (const [k, x] of entries) { const r = nanAt(x, depth + 1, at + k); if (r !== null) return r; }
  return null;
}
// whether an input holds no NaN, no infinite number and no invalid date, within four levels (a handle's members are read
// through its traps, and a closed call read none)
function finiteInputs(inputs) {
  const ok = (v, depth) => {
    if (typeof v === 'number') return Number.isFinite(v);
    if (!v || typeof v !== 'object' || depth >= 4 || isFake(v)) return true;
    try {
      if (Object.prototype.toString.call(v) === '[object Date]') return Number.isFinite(v.getTime());
      const xs = Array.isArray(v) ? v.slice(0, 200) : v instanceof Map || Object.prototype.toString.call(v) === '[object Map]' ? [...v.entries()].flat() : Object.prototype.toString.call(v) === '[object Set]' ? [...v] : Object.values(v).slice(0, 200);
      return xs.every((x) => ok(x, depth + 1));
    } catch { return false; }
  };
  return inputs.every((x) => ok(x, 0));
}
// whether the unit's body names its parameter k (a binding pattern reads its argument; `arguments` may read any): null
// when the declaration's node is not read
function namesParameter(reading, unit, k) {
  const u = reading?.sf ? topLevelFunctions(reading.sf).get(unit) : null;
  const param = u?.params?.[k]; const body = u?.body ?? u?.fn?.body;
  if (!param || !body) return null;
  if (!ts.isIdentifier(param.name)) return true;
  const sym = reading.checker.getSymbolAtLocation(param.name);
  let hit = false;
  const w = (n) => { if (hit) return; if (ts.isIdentifier(n) && (n.text === 'arguments' || (n !== param.name && n.text === param.name.text && (!sym || reading.checker.getSymbolAtLocation(n) === sym)))) { hit = true; return; } ts.forEachChild(n, w); };
  w(body);
  for (const p of u.params) if (p !== param && p.initializer) w(p.initializer); // a later parameter's default may read it
  return hit;
}
// the parameter trials: for each declared parameter (its name not `_`-led, not a rest), each base input is run again and
// then with that parameter alone replaced by a drawn value that renders differently (a donor input's value at the same
// position, drawn in the same environment after the base's own draw, so both runs draw the same), each in a fresh
// environment seeded as the base was. A trial counts when the replaced input is one the declaration admits and the call
// asked the world nothing; the parameter is a record when MIN_TRIALS trials count and every one returned the base's value
// and left every other argument as the base left it. A base that does not return its first value again refuses them all
async function parameterTrials({ candidate, unit, options, ms, sources, spec, seed, n, declared, nullable, exactOptional, bases, reading }) {
  const run = async (b, k, donorIndex) => {
    const env = Environment.writer(seed, b.i); env.shapes = spec;
    const loaded = await loadCandidate(path.resolve(candidate), env, options, ms, sources);
    const picked = pickUnit(loaded.exports, spec, env); if (!picked) return null;
    await new Promise((r) => setImmediate(r));
    env.trace.length = 0; env.pending.length = 0; pastLoad(env);
    const drawn = inputsFor(spec, seed, b.i, env);
    const inputs = b.step ? edgeInput(drawn, b.step) : drawn;
    const donor = donorIndex === null ? null : inputsFor(spec, seed, donorIndex, env)[k];
    if (donorIndex !== null) { if (isFake(donor) || rendered(donor) === b.after[k] || rendered(donor) === rendered(inputs[k])) return { same: true }; inputs[k] = donor; }
    if (donorIndex !== null && admitted(declared, inputs, { nullable, exactOptional }) !== 'yes') return { refused: 'not admitted' };
    env.argPool = inputs.filter((x) => x && (typeof x === 'object' || typeof x === 'function') && x.__isFake);
    const shown = inputs.map((x) => render(x));
    const o = await observe({ env, unit: picked }, spec, inputs, ms);
    if (o.harness) return { refused: o.harness };
    if (o.trace.length || o.drives?.length) return { refused: 'world' };
    if (Object.hasOwn(o.outcome, 'threw')) return { shown, threw: true };
    return { shown, returned: rendered(o.raw?.returned), after: inputs.map(rendered) };
  };
  for (const b of bases) { const again = await run(b, 0, null); if (!again || again.threw || again.returned !== b.returned || JSON.stringify(again.after) !== JSON.stringify(b.after)) return []; } // the same input, the same outcome, or no trial
  const out = [];
  for (let k = 0; k < Math.min(declared.params.length, TRIAL_PARAMS); k++) {
    const p = declared.params[k]; const name = p.name ?? `arg${k}`;
    if (/^_/.test(name) || p.rest) continue;
    let trials = 0, depends = false, example = null;
    for (const [t, b] of bases.entries()) {
      let r = null;
      for (let a = 0; a < DONORS; a++) { r = await run(b, k, n + 1 + t + BASES * (k + TRIAL_PARAMS * a)); if (!r?.same) break; }
      if (!r || r.same || r.refused) continue;
      if (r.threw || r.returned !== b.returned || r.after.some((x, j) => j !== k && x !== b.after[j])) { depends = true; break; }
      trials++; if (!example) example = { input: b.i, args: b.shown, variant: r.shown, returned: JSON.parse(b.returned) };
    }
    if (depends || trials < MIN_TRIALS) continue;
    const read = namesParameter(reading, unit, k);
    out.push(read === false
      ? { kind: 'new:unread', param: name, index: k, trials, ...example, claim: `the body never names the parameter \`${name}\`; on ${trials} drawn inputs, replacing it alone left the returned value and the other arguments unchanged` }
      : { kind: 'new:ignored', param: name, index: k, trials, ...example, claim: `on ${trials} drawn inputs the declaration admits, replacing \`${name}\` alone left the returned value and the other arguments unchanged` });
  }
  return out;
}
// how the module exports the unit: its own name, 'default', or false (a top-level binding no export names)
export function exportKind(reading, unit) {
  try {
    const sf = reading?.sf; if (!sf) return null;
    const u = topLevelFunctions(sf).get(unit); const node = u && (u.node ?? u.fn); if (!node) return null;
    const name = unit.includes('.') ? unit.split('.')[0] : unit;
    const decl = ts.isVariableDeclaration(node) ? node.parent.parent : node;
    return exportedName(sf, name, decl);
  } catch { return null; }
}
// (lane w9av) the draw phase's reading of a refused input, parameter by parameter: each parameter's declared type as
// written, how many refused inputs it answered 'yes', 'no' or 'unknown', and where (refusalAt) it did not say 'yes'
function refusedParams(reach, declared, inputs, opts, reading, unit) {
  if (!reach.params) {
    let nodes = null; try { const u = reading?.sf ? topLevelFunctions(reading.sf).get(unit) : null; nodes = u ? [...u.params] : null; if (nodes && declared.params[0]?.name === 'this' && !(nodes[0] && ts.isIdentifier(nodes[0].name) && nodes[0].name.text === 'this')) nodes.unshift({ type: ts.getJSDocThisTag(u.fn)?.typeExpression?.type }); } catch { nodes = null; } // (lane w9cb) a JSDoc `@this {T}` receiver (lane w9bs spec.mjs) is the first declared slot, its type the tag's
    reach.params = declared.params.map((p, k) => ({ name: p.name ?? `arg${k}`, type: (() => { const n = nodes?.[k]; const tn = n ? n.type ?? (n.kind ? ts.getJSDocType(n) : null) : null; return tn ? tn.getText(reading.sf).replace(/\s+/g, ' ').slice(0, 120) : null; })(), kind: p.spec?.kind ?? null, yes: 0, no: 0, unknown: 0, at: new Map() }));
  }
  declared.params.forEach((p, k) => {
    const row = reach.params[k];
    if (p.optional && inputs[k] === undefined) { row.yes++; return; }
    const r = refusalAt(p.spec, inputs[k], declared.defs, { ...opts, side: 'input' }, p.name ?? `arg${k}`);
    if (!r) { row.yes++; return; }
    row[r.answer]++;
    const key = JSON.stringify(r); row.at.set(key, (row.at.get(key) ?? 0) + 1);
  });
}
// the stand-in inputs as the draw record names them: how many, how many closed (a case of the test alone), how many
// reached the world and what they asked first
const standInText = (reach) => (!reach.standIn.inputs ? '' : `; ${reach.standIn.inputs} admitted only through a stand-in, lean's handle for a type it cannot read (no fact rests on one): ${reach.standIn.closed} closed, a case of the test alone, ${reach.standIn.world} reached the world${reach.standIn.world ? `: ${[...reach.worldOps.keys()].slice(0, 4).join('; ')}` : ''}`);
const refusedSummary = (rows) => rows.map(({ at, ...row }) => ({ ...row, at: [...at.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => ({ ...JSON.parse(k), inputs: n })) }));
function declarationRecord(decl, reach, nullable, edges) {
  return { returns: decl?.returns ?? null, inferred: decl ? decl.inferred : null, throws: decl?.throws ?? null, jsdoc: decl?.jsdoc ?? null, strictNullChecks: !nullable, edgeInputs: edges,
    inputs: { drawn: reach.inputs, admitted: reach.admitted, closed: reach.closed, notAdmitted: reach.notAdmitted, world: reach.world, ...(reach.standIn.inputs ? { standIn: { ...reach.standIn } } : {}) }, ...(reach.rule ? { worldRule: reach.rule } : {}) };
}
// the globals the sandbox answers with a handle (run.mjs sandbox): a program that names one can branch on it with no trap.
// `Buffer` is Node's own in the sandbox (run.mjs sandbox), no handle: its answers are the platform's (lane w9k;
// LEAN_BREAK=real-buffer reads it as a handle again)
// (lane w9cs) a world global is one the sandbox answers with a model or a typed fake (world.mjs isWorldGlobal: the
// sandbox's own table and the platform set), never a hand list of names
const worldGlobal = (name) => isWorldGlobal(name) || (name === 'Buffer' && broken('real-buffer'));
// (lane w9co, design/w9co-platform-globals.md) a platform global lane B answers with its typed fake (exec/fakes/web/
// platform.mjs: `document`, `location`), named as the object of a member read, a callee, the target of `new` or a tag:
// each use is a read of the fake, a request the run records, as a package binding's trapped use is. A use that holds it
// as a value (`const d = document`, `typeof document`, `if (document)`) stays the stop.
// LEAN_BREAK=w9co-platform-reach: every naming of one is the stop, as before.
// (lane w9co2) only where the fake exists: the unit's environment holds the browser's objects (exec/environment.mjs
// hostObjects, the kind its test configuration states); under node the name is the world's, the stop as before.
// (lane w9cs, design/w9cs-world-model.md rule 3) generalised to every world global the sandbox answers (process, fetch, the
// storage, the platform's objects): a naming through a trap is a request the run records, never a stop.
// LEAN_BREAK=w9cs-world-trap: every naming of one is the stop, as before
// (lane hs-newcode-load) `used`: the naming is a trap use, directly or through a const alias (unitWalk aliasTrap)
// (lane hs-world-globals, design/hs-world-globals.md) `typeof <platform object>` where the environment holds the platform's
// objects reads `'object'` on every input, in lean's sandbox (the typed fake) and in the runner's (jsdom's, a browser's)
// alike: no world value, so no stop (`if (typeof navigator !== 'undefined')`, three.js GLTFLoader's parser). Under node
// the object is absent and the reading stays the stop, as before. LEAN_BREAK=hs-world-globals-typeof: the stop, as before
const platformTypeof = (n) => !broken('hs-world-globals-typeof') && !!n.parent && ts.isTypeOfExpression(n.parent) && platformAnswered(n.text);
const platformTrap = (n, used = trapUse(n)) => (used || platformTypeof(n)) && (platformAnswered(n.text) ? BEHAVIOURAL && !broken('w9co-platform-reach') && hostObjects(activeReading) && trapAnswered(n.text) : trapAnswered(n.text));
// (lane w9bg) `process.env.NAME` (or `process.env[k]`): a member read of the environment, a trap that answers the
// variable (fake.mjs, process model), which a test stubs by its value (new-test.mjs surfaceOf `env`); the global named
// so is no world value read without a trap. LEAN_BREAK=new-test-env: every naming of process is world, as before
// (lane hs-world-globals, design/hs-world-globals.md) a platform object named as the object of a member read whose declared
// type is a primitive (`navigator.userAgent`, `document.title`), where the environment holds the platform's objects: the
// load's answer of it is restated (fake.mjs readAnswer, loadAsk), so a constant made from it is noted with the load's
// stubs (taintedNames RESTATED). LEAN_BREAK=hs-world-globals-member: none, as before
const RESTATED = 'restated';
const platformRead = (n) => { const p = n.parent; return !!p && ts.isPropertyAccessExpression(p) && p.expression === n && !(ts.isCallExpression(p.parent) && p.parent.expression === p) && BEHAVIOURAL && hostObjects(activeReading) && !!platformMember({ op: 'get', path: `global:${n.text}.${p.name.text}` }); };
const envRead = (n) => !broken('new-test-env') && n.text === 'process' && ts.isPropertyAccessExpression(n.parent) && n.parent.expression === n && n.parent.name.text === 'env' && (ts.isPropertyAccessExpression(n.parent.parent) || ts.isElementAccessExpression(n.parent.parent)) && n.parent.parent.expression === n.parent;
// (lane hs-load-closers-2, design/hs-load-closers-2-load-made.md) the run past the load: the trace and the armed work are the
// call's own, and the count of each fake's calls and constructions goes on from the load's. A handle a call or `new` answers is
// named by that count (fake.mjs: `new <path>#k`, `<path>()#k`) and kept per name, so a count started again at the call named
// the call's first `new Store()` `#1`, the name of the store the module built at load, and the fake answered the call with that
// very handle: the unit met one object where the program makes two. LEAN_BREAK=hs-load-closers-2-load-numbering: the count
// starts again at the call, as before
export const pastLoad = (env) => { if (broken('hs-load-closers-2-load-numbering')) env.calls.clear(); }; // exported (lane w9g7): the writer's replay of a case counts on from the load too (new-test.mjs replayCase)
// the reads loading made past the linker's own: a call, a write or a read of the program's own at load is the program
// asking the world. (lane w9dj, design/w9dj-link-reads.md) the linker's reads are marked on the trace (fake.mjs record
// `link`: the loader's synthetic modules read their exports once per importer, so a binding two files import is read
// twice, both the linker's), and the runner's own surface (its modules, the globals the test configuration declares for
// it: new-tests.mjs ofRunner) is the runner's; neither is a request of the program. LEAN_BREAK=w9dj-link-reads: the
// reads are told by position (the first `get module:<package>.<name>` is the linker's, a second importer's read the
// program's), as before
const linkerOrRunner = (t, loaded) => !!t.link || ofRunner(t.path, loaded.runner);
// (lane hs-newunit-world4, design/hs-newunit-world4.md) a decorator of a package lean fakes, applied at load (`@Service()`,
// `@Column({ ... })`): lean's __decorate calls it and keeps the class or member the program wrote (its answer is never the
// program's), and no fault is drawn at load, so the application and the factory call whose answer was applied hold no
// value the program reads: no request of the world a result rests on. A later read of the world the decorator stood for
// (a container's `get`) is its own entry when it runs. LEAN_BREAK=hs-newunit-world4-decorators: both are load requests, as before
const decoratorEntry = (t, loaded) => {
  if (broken('hs-newunit-world4-decorators')) return false;
  const d = loaded.decorated; if (!d?.size || t.op !== 'call') return false;
  if (d.has(t.path)) return true;
  for (const a of d) if (a.startsWith(`${t.path}()#`) && /^\d+$/.test(a.slice(t.path.length + 3))) return true;
  return false;
};
// (lane p-load-world, design/load-drives.md) a function the module hands a package's call while it loads (a validator
// `z.string().refine((v) => new Date(v) <= new Date())`, a listener `chrome.runtime.onMessage.addListener(fn)`, a component
// `React.forwardRef((props, ref) => ...)`) is run once by lean's fake at the call, on handles of the world (fake.mjs request,
// the trace's `drive`), so the requests it makes are lean's drive, not the module's load: the package itself does not run
// it while the module loads (a refine runs when a value is parsed, a listener when a message comes, a render when React
// renders), nor does the test's stub of the package (handleStub's handle runs no function it is handed). Such a request
// is no question of the load: it neither names the load nor closes the load stubs. A write on the world inside it (a set,
// a define, a delete) is a change the world keeps, and stays one, as before. LEAN_BREAK=load-drives: every request of a
// load-time drive is the load's, as before
const DRIVE_WRITES = new Set(['set', 'define', 'delete']);
const loadDrive = (t) => !!t.drive && !DRIVE_WRITES.has(t.op) && !broken('load-drives');
function loadReads(loaded, faked, heritage = null) {
  const linkReads = new Set(), out = [];
  for (const t of loaded.loadTrace ?? []) {
    const { op, path: p } = t;
    if (linkerOrRunner(t, loaded) || loadDrive(t)) continue;
    if (decoratorEntry(t, loaded)) continue;
    if (heritage?.size && op === 'get' && p.endsWith('.prototype') && heritage.has(p.slice(0, -'.prototype'.length))) continue; // (lane hs-newunit-world4) the engine's read of an extended fake class (heritagePaths)
    if (!broken('w9ek-console-load') && consoleRequest(op, p)) continue; // (lane w9ek) the console is the platform's: loading asked the world nothing by it
    if (processListener(op, p)) continue;
    if (broken('w9dj-link-reads')) { const link = op === 'get' && [...faked].some((f) => p.startsWith(`module:${f}.`) && !p.slice(`module:${f}.`.length).includes('.')); if (link && !linkReads.has(p)) { linkReads.add(p); continue; } }
    out.push(`loading: ${op} ${p}`); if (out.length >= 3) break;
  }
  return out;
}
// the bindings of a file a package reaches: its imports of a package lean fakes, and the module constants initialised
// from them, transitively
// (lane w9cs) a module whose model is quiet (path: a function of its arguments alone, exec/fakes) taints nothing: a
// constant made from it is the program's own value. The loader's own names (`__dirname`, `__filename`: the file's place,
// lean's own) taint the constants made from them, each named by its kind (`tainted.kinds`)
// (m-merge-lean, design/load-builtin-answers.md) syntax alone: the identifier is the callee of a builtin value call of the
// counted table (exec/load-builtins.mjs), bound by an import of the file (`homedir()` from a named import, `os.homedir()`
// from a namespace or default import). LEAN_BREAK=load-builtin-answers: none
function builtinCallOf(n, sf) {
  if (broken('load-builtin-answers')) return false;
  const called = (e) => !!e.parent && ts.isCallExpression(e.parent) && e.parent.expression === e;
  const calledMember = ts.isPropertyAccessExpression(n.parent) && n.parent.expression === n && ts.isIdentifier(n.parent.name) && called(n.parent) ? n.parent.name.text : null;
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !ts.isStringLiteralLike(st.moduleSpecifier) || !st.importClause || st.importClause.isTypeOnly) continue;
    const spec = st.moduleSpecifier.text, c = st.importClause, nb = c.namedBindings;
    if (nb && ts.isNamedImports(nb)) for (const el of nb.elements) if (el.name.text === n.text && called(n)) return !!loadBuiltinOf(`module:${spec}.${(el.propertyName ?? el.name).text}`);
    if (calledMember && ((c.name && c.name.text === n.text) || (nb && ts.isNamespaceImport(nb) && nb.name.text === n.text))) return !!loadBuiltinOf(`module:${spec}.${calledMember}`);
    if (c.name?.text === n.text || (nb && ts.isNamespaceImport(nb) && nb.name.text === n.text) || (nb && ts.isNamedImports(nb) && nb.elements.some((el) => el.name.text === n.text))) return false; // bound by an import: no host global
  }
  return !!calledMember && HOST_GLOBAL_SPECS.has(n.text) && !!loadBuiltinOf(`module:${n.text}.${calledMember}`); // a host global's calledMember, free in the file
}
function taintedNames(sf, faked, worldName = null) { // worldName(identifier) -> the kind of a world global it names free (unitWorld), or null
  const tainted = new Set(); const kinds = new Map(), specs = new Map(); tainted.kinds = kinds; tainted.specs = specs; // (lane w9ev) specs: each tainted name's own package (the import that binds it, or the one its initialiser mentions)
  const add = (name, kind, spec = null) => { tainted.add(name); if (!kinds.has(name)) kinds.set(name, kind); if (spec && !specs.has(name)) specs.set(name, spec); };
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !ts.isStringLiteralLike(st.moduleSpecifier) || !faked.has(st.moduleSpecifier.text) || quietModule(st.moduleSpecifier.text) || !st.importClause || st.importClause.isTypeOnly) continue;
    const kind = faked.kindOf?.(st.moduleSpecifier.text) ?? 'package', spec = st.moduleSpecifier.text;
    const own = (name) => builtinItself(spec) && pureMember(spec, name); // (lane hs-builtin-class) a binding linked as Node's own value taints nothing
    const c = st.importClause; if (c.name && !own('default')) add(c.name.text, kind, spec);
    const nb = c.namedBindings; if (nb && ts.isNamespaceImport(nb) && !own('default')) add(nb.name.text, kind, spec); if (nb && ts.isNamedImports(nb)) for (const el of nb.elements) if (!el.isTypeOnly && !own((el.propertyName ?? el.name).text)) add(el.name.text, kind, spec);
  }
  let hitSpec = null; // (lane w9ev) the package of the tainted name an initialiser mentions, set by `mentions`, read by the loop below
  const loaderName = (n) => ts.isIdentifier(n) && LOADER_NAMES.has(n.text) && (n.text === '__dirname' || n.text === '__filename') && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n);
  // a world global read free in a module constant's initialiser (`const EXT = chrome.runtime.id`, `const WIN = process.platform
  // === 'win32'`, `const DEV = typeof __DEV__ !== 'undefined' && __DEV__`): the constant holds a value lean's world answered
  // at load, with no trap at the read, named by the global's kind. (lane w9dr) A member the global's model does not answer
  // (`const STEPS = [Math.PI, Math.floor(x)]`, `Date.UTC(…)`: world.mjs realmMember) is the realm's own: no taint
  // (lane hs-world-globals, design/hs-world-globals.md) a platform object's member typed a primitive (`navigator.userAgent`,
  // `document.title`: platformRead) is a read the load's answers restate (loadAsk): a constant made from such reads alone is
  // of its own kind (RESTATED), answered by the load's stubs, never a world value the stubs miss; any other world name wins
  let restated = false;
  const mentions = (node) => { let hit = null; hitSpec = null; restated = false; const w = (n) => { if (hit || ts.isFunctionLike(n) || ts.isClassLike(n) || typeNode(n)) return; if (ts.isIdentifier(n) && !memberName(n) && builtinCallOf(n, sf)) { restated = true; return; } /* (m-merge-lean, design/load-builtin-answers.md) a builtin value call the test restates */ if (ts.isIdentifier(n) && tainted.has(n.text) && !memberName(n)) { if (kinds.get(n.text) === RESTATED) restated = true; else { hit = kinds.get(n.text) ?? 'package'; hitSpec = specs.get(n.text) ?? null; } } else if (loaderName(n)) hit = 'loader'; else if (worldName && ts.isIdentifier(n) && !memberName(n) && !bindsName(n) && !envRead(n)) { const k = worldName(n); if (k && platformRead(n)) restated = true; else if (k && !realmRead(n)) hit = k; else ts.forEachChild(n, w); } else ts.forEachChild(n, w); }; if (node) w(node); return hit ?? (restated ? RESTATED : null); };
  for (let grew = true; grew;) { grew = false; for (const st of sf.statements) if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name) && !tainted.has(d.name.text)) { const k = mentions(d.initializer); if (k) { add(d.name.text, k, hitSpec); grew = true; } } }
  return tainted;
}
// (lane w9dr) a global read as the object of a member its model does not answer (`Math.PI`, `Math['floor']`, `Date.UTC`):
// the realm's own value, handed on by the sandbox untouched (world.mjs realmMember)
const realmRead = (n) => { const p = n.parent; if (!p || p.expression !== n) return false; const m = ts.isPropertyAccessExpression(p) ? p.name.text : ts.isElementAccessExpression(p) && ts.isStringLiteralLike(p.argumentExpression) ? p.argumentExpression.text : null; return m !== null && realmMember(n.text, m); };
// (lane hs-builtin-class, design/hs-builtin-class-type-names.md) a type the initialiser names (`[...] as const satisfies
// ReadonlyArray<keyof T>`, `new Map<string, Job>()`): erased by the compiler, no value read at load.
// LEAN_BREAK=hs-builtin-class-type-names: a type's names are read as values, as before
const typeNode = (n) => n.kind >= ts.SyntaxKind.FirstTypeNode && n.kind <= ts.SyntaxKind.LastTypeNode && !broken('hs-builtin-class-type-names');
// (lane hs-builtin-class) the names a file's import and export declarations take from a module by name
const importedNames = (sf, spec) => { const out = []; for (const st of sf?.statements ?? []) { if (!st.moduleSpecifier || st.moduleSpecifier.text !== spec) continue; const b = st.importClause?.namedBindings ?? st.exportClause; if (b && (ts.isNamedImports(b) || ts.isNamedExports(b))) for (const e of b.elements) out.push((e.propertyName ?? e.name).text); } return out; };
// (lane hs-builtin-class) the name an import declaration's binding takes from its module: a specifier's own name, `default`
// for a default or a namespace import (the module's object)
const importedName = (d) => (d && (ts.isImportSpecifier(d) || ts.isExportSpecifier(d)) ? (d.propertyName ?? d.name).text : 'default');
// a use of a value that runs a trap when it runs (a callee, a member's object, `new`'s target, a tag): a trace entry
// (lane w9g9, design/w9g9-jsx-tag.md) a component named as a JSX tag (`<Minus />`, `</Minus>`): the sandbox's JSX runtime
// names it in the element tree and never reads it as a value (run.mjs jsxValue: a fake tag is its path, a component is
// rendered later where its element is placed), so the reach needs no trap at the read; the test restates the package
// by its stub, as for any binding the trace names. Before, `a package binding \`Minus\` is read without a trap` refused
// every case of a unit rendering an icon of a package the checkout lacks. LEAN_BREAK=w9g9-jsx-tag: a tag is a value read, as before
const jsxTag = (n, p) => !broken('w9g9-jsx-tag') && (ts.isJsxOpeningElement(p) || ts.isJsxSelfClosingElement(p) || ts.isJsxClosingElement(p)) && p.tagName === n;
// (lane hs-newunit-world3, design/hs-newunit-world3.md) the right operand of `instanceof` (`body instanceof IncomingMessage`):
// the engine reads the operand's `Symbol.hasInstance` and `prototype` through the fake's traps (fake.mjs: the trace holds
// `get <binding>.prototype`), so the read is a request the run records, as a callee's is. LEAN_BREAK=hs-newunit-world3-instanceof:
// a value read without a trap, as before
const instanceOfRight = (n, p) => !broken('hs-newunit-world3-instanceof') && ts.isBinaryExpression(p) && p.operatorToken.kind === ts.SyntaxKind.InstanceOfKeyword && p.right === n;
// (design/program-facts.md, the handed-function rule) a module binding whose value is a function or a class, read as a
// value (put into an object, passed as an argument: `randomId: randomUUID`): the read hands the module's own callable
// over, no request; each call or construction of it is trapped where it happens, as a direct call is. Its declared type
// decides; for a core module whose type the program does not read, the runtime's own value. LEAN_BREAK=handed-function-binding
const handedFunction = (n, checker) => {
  if (broken('handed-function-binding') || !checker) return false;
  try {
    const t = checker.getTypeAtLocation(n);
    if (t.getCallSignatures().length > 0 || t.getConstructSignatures().length > 0) return true;
    const sym = checker.getSymbolAtLocation(n), d = sym?.declarations?.[0];
    if (d && ts.isImportSpecifier(d)) { let imp = d; while (imp && !ts.isImportDeclaration(imp)) imp = imp.parent; const spec = imp && ts.isStringLiteralLike(imp.moduleSpecifier) ? imp.moduleSpecifier.text : null; if (spec && isBuiltin(spec)) { const v = createRequire(import.meta.url)(spec.startsWith('node:') ? spec : `node:${spec}`)[(d.propertyName ?? d.name).text]; return typeof v === 'function'; } }
    return false;
  } catch { return false; }
};
const trapUse = (n) => { const p = n.parent; return !!p && (instanceOfRight(n, p) || (ts.isCallExpression(p) && p.expression === n) || (ts.isPropertyAccessExpression(p) && p.expression === n) || (ts.isElementAccessExpression(p) && p.expression === n) || (ts.isNewExpression(p) && p.expression === n) || (ts.isTaggedTemplateExpression(p) && p.tag === n) || jsxTag(n, p)); };
// an identifier that names a member or a declaration, not a value the code reads
const memberName = (n) => { const p = n.parent; return !!p && ((ts.isPropertyAccessExpression(p) && p.name === n) || (ts.isPropertyAssignment(p) && p.name === n) || ts.isPropertyDeclaration(p) || ts.isMethodDeclaration(p) || ts.isPropertySignature(p) || ts.isMethodSignature(p) || ts.isImportSpecifier(p) || ts.isImportClause(p) || ts.isNamespaceImport(p) || ts.isExportSpecifier(p) || ts.isQualifiedName(p) || ts.isJsxAttribute(p) || ts.isBindingElement(p) && p.propertyName === n || ts.isLabeledStatement(p) || ts.isBreakOrContinueStatement(p)); };
const bindsName = (n) => { const p = n.parent; return !!p && (ts.isVariableDeclaration(p) || ts.isParameter(p) || ts.isFunctionDeclaration(p) || ts.isClassDeclaration(p) || ts.isBindingElement(p) || ts.isFunctionExpression(p) || ts.isClassExpression(p) || ts.isEnumDeclaration(p) || ts.isEnumMember(p) || ts.isTypeAliasDeclaration(p) || ts.isInterfaceDeclaration(p) || ts.isTypeParameterDeclaration(p)) && p.name === n; };
const inType = (n) => { for (let p = n.parent; p && !ts.isSourceFile(p); p = p.parent) { if (p.kind >= ts.SyntaxKind.FirstTypeNode && p.kind <= ts.SyntaxKind.LastTypeNode) return true; if (ts.isHeritageClause(p) && p.token === ts.SyntaxKind.ImplementsKeyword) return true; if (ts.isTypeAliasDeclaration(p) || ts.isInterfaceDeclaration(p)) return true; if (ts.isStatement(p) || ts.isClassElement(p)) return false; } return false; };
// (lane m-world-restate, design/m-world-load-closed.md) a module constant's initialiser that reads nothing but literals,
// the language's and the runtime's own values (globalKind 'intrinsic': Set, Uint8Array, Buffer, JSON; a member of a host
// global its model does not answer: Math.floor, Date.UTC), names it binds itself (a parameter of a function it holds) and
// other module constants of the program so made: the runner computes the same value at its own load, so the constant
// holds no value of the world, whatever else the load asked. `'/'.charCodeAt(0)`, `new Set([SLASH])`, `new
// Int32Array(new SharedArrayBuffer(4))`. Anything else (an import of a package or a builtin, a world global, a call of a
// function of the program, a `let`) stays the world's, as before. LEAN_BREAK=m-world-load-closed: every initialiser that
// runs at load is the world's, as before
// (lane m-world-restate) an object a closed constant holds is closed only while no load-time code writes it: a top-level
// statement, a static initialiser or a constant's initialiser of a module the load evaluates, and the bodies of the
// program's functions such code calls, followed by name through the module's own declarations and its relative imports
// (depth 4). A write is an assignment, a delete or a ++/-- through it, a method called on it (`TABLE.push(x)`), or the
// object handed to a call. Matched by name across the files the graph loads: a name the files read for another binding
// counts as a write too (it can only keep a binding the world's). LEAN_BREAK=m-world-load-closed-writes: no write is looked for
const loadWrites = (files) => {
  const names = new Set(), seenFn = new Set();
  const nameOf = (e) => { while (e && (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e) || ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e) || ts.isAsExpression(e))) e = e.expression; return e && ts.isIdentifier(e) ? e.text : null; };
  const fnDecls = new Map(); // a function's name -> its bodies in the graph's files (by name: a call followed into any body so named)
  for (const sf of files) for (const st of sf.statements) {
    if (ts.isFunctionDeclaration(st) && st.name && st.body) (fnDecls.get(st.name.text) ?? fnDecls.set(st.name.text, []).get(st.name.text)).push(st.body);
    if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name) && d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer))) (fnDecls.get(d.name.text) ?? fnDecls.set(d.name.text, []).get(d.name.text)).push(d.initializer.body);
  }
  const visit = (n, depth, inFn) => { // inFn: inside a body a load-time call runs (its nested functions too: conservative)
    if (!inFn && ts.isFunctionLike(n)) return;
    if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment && !ts.isIdentifier(n.left)) { const m = nameOf(n.left); if (m) names.add(m); }
    if (ts.isDeleteExpression(n)) { const m = nameOf(n.expression); if (m) names.add(m); }
    if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && (n.operator === ts.SyntaxKind.PlusPlusToken || n.operator === ts.SyntaxKind.MinusMinusToken) && !ts.isIdentifier(n.operand)) { const m = nameOf(n.operand); if (m) names.add(m); }
    if (ts.isCallExpression(n) || ts.isNewExpression(n)) {
      if (ts.isCallExpression(n) && (ts.isPropertyAccessExpression(n.expression) || ts.isElementAccessExpression(n.expression))) { const m = nameOf(n.expression.expression); if (m) names.add(m); }
      for (const a of n.arguments ?? []) { const m = nameOf(a); if (m) names.add(m); }
      const callee = ts.isIdentifier(n.expression) ? n.expression.text : null;
      if (callee && depth < 4 && !seenFn.has(callee)) { seenFn.add(callee); for (const body of fnDecls.get(callee) ?? []) visit(body, depth + 1, true); }
    }
    ts.forEachChild(n, (x) => visit(x, depth, inFn));
  };
  for (const sf of files) for (const st of sf.statements) {
    if (ts.isFunctionDeclaration(st) || ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st) || ts.isImportDeclaration(st)) continue;
    visit(st, 0, false);
  }
  return names;
};
// the program's source files the unit's module graph holds: the start file and every file its static imports and
// re-exports reach, through the checker's own resolution (each a program source file, none of a package)
const importGraphFiles = (checker, start) => {
  const out = [], seen = new Set(), todo = [start];
  while (todo.length && out.length < 2000) {
    const f = todo.pop(); if (!f || seen.has(f)) continue; seen.add(f); out.push(f);
    for (const st of f.statements) {
      const spec = (ts.isImportDeclaration(st) || ts.isExportDeclaration(st)) && st.moduleSpecifier ? st.moduleSpecifier : null;
      if (!spec) continue;
      let sym; try { sym = checker.getSymbolAtLocation(spec); } catch { sym = undefined; }
      const t = sym?.declarations?.find((d) => ts.isSourceFile(d)); if (t && sourceOf(t)) todo.push(t);
    }
  }
  return out;
};
export const ASKS_ONLY = 'loading asked the world, restated by the stubs at load'; // (lane m-world-restate) the load's own requests, noted on their own account
const loadClosedOf = (checker, loadFiles = () => []) => {
  const memo = new Map();
  let written = null;
  const writtenAtLoad = (d) => { if (broken('m-world-load-closed-writes')) return false; written ??= loadWrites(loadFiles()); return ts.isIdentifier(d.name) && written.has(d.name.text); };
  // (m-merge-lean, design/load-builtin-answers.md) a name that is the callee of a builtin value call of the counted table
  // (exec/load-builtins.mjs): an import of the builtin called by its member's name (`homedir()`), the builtin's namespace
  // read for that member and called (`os.homedir()`), or a host global's member called (`process.cwd()`). The written test
  // restates the call's answer before it imports the unit (new-test.mjs stubsOf), so the value is the runner's too.
  // LEAN_BREAK=load-builtin-answers: the world's, as before
  const restatedBuiltinCall = (n, sym) => {
    if (broken('load-builtin-answers')) return false;
    const called = (e) => ts.isCallExpression(e.parent) && e.parent.expression === e;
    const decl = sym && (sym.flags & ts.SymbolFlags.Alias) ? sym.declarations?.[0] : null;
    let imp = decl; while (imp && !ts.isImportDeclaration(imp)) imp = imp.parent;
    const spec = imp && ts.isStringLiteral(imp.moduleSpecifier) ? imp.moduleSpecifier.text : null;
    if (spec && ts.isImportSpecifier(decl) && called(n)) return !!loadBuiltinOf(`module:${spec}.${(decl.propertyName ?? decl.name).text}`);
    const calledMember = ts.isPropertyAccessExpression(n.parent) && n.parent.expression === n && ts.isIdentifier(n.parent.name) && called(n.parent) ? n.parent.name.text : null;
    if (spec && calledMember && (ts.isNamespaceImport(decl) || ts.isImportClause(decl))) return !!loadBuiltinOf(`module:${spec}.${calledMember}`);
    if (!decl && calledMember && HOST_GLOBAL_SPECS.has(n.text)) return !!loadBuiltinOf(`module:${n.text}.${calledMember}`);
    return false;
  };
  const closed = (node, depth = 0) => {
    if (!node) return true;
    if (broken('m-world-load-closed') || !checker || depth > 12) return false;
    const lo = node.getStart(), hi = node.getEnd(), sf = node.getSourceFile();
    let ok = true;
    const w = (n) => {
      if (!ok) return;
      if (ts.isIdentifier(n) && !memberName(n) && !bindsName(n) && !inType(n) && !typeNode(n)) {
        let sym; try { sym = checker.getSymbolAtLocation(n); } catch { sym = undefined; }
        if (restatedBuiltinCall(n, sym)) return; // (m-merge-lean, design/load-builtin-answers.md) a builtin value call the test restates before the import
        if (sym && (sym.flags & ts.SymbolFlags.Alias)) { try { sym = checker.getAliasedSymbol(sym); } catch { ok = false; return; } }
        const d = sym?.valueDeclaration ?? sym?.declarations?.[0];
        if (d && d.getSourceFile() === sf && d.getStart() >= lo && d.getEnd() <= hi) return; // a name the initialiser binds itself
        if (!d || d.getSourceFile().isDeclarationFile) { // a global, as the runtime gives it
          if (n.text === 'undefined' || globalKind(n.text) === 'intrinsic' || realmRead(n)) return;
          ok = false; return;
        }
        if (!sourceOf(d.getSourceFile())) { ok = false; return; }
        if (ts.isVariableDeclaration(d) && d.initializer && ts.isVariableDeclarationList(d.parent) && (d.parent.flags & ts.NodeFlags.Const) && ts.isVariableStatement(d.parent.parent) && ts.isSourceFile(d.parent.parent.parent)) {
          if (!memo.has(d)) { memo.set(d, false); memo.set(d, closed(d.initializer, depth + 1) && !writtenAtLoad(d)); } // a cycle reads as open
          if (!memo.get(d)) ok = false;
          return;
        }
        // a function or a class of the program whose whole text is so made (its constructor, its fields, its methods): what
        // it computes when the load calls or constructs it is the runner's too (`new Wtf8Decoder()`, `codeOf('/')`)
        if ((ts.isFunctionDeclaration(d) || ts.isClassDeclaration(d)) && ts.isSourceFile(d.parent)) {
          if (!memo.has(d)) { memo.set(d, false); memo.set(d, closed(d, depth + 1)); }
          if (!memo.get(d)) ok = false;
          return;
        }
        ok = false; return; // an import of a package or a builtin, a `let`, a member of another object: the world's, as before
      }
      ts.forEachChild(n, w);
    };
    w(node);
    return ok;
  };
  // (lane m-world-restate) a `let` or `var` whose initialiser is closed and that no load-time code of its file assigns (an
  // assignment inside a function runs when the function is called: the unit's own run, traced as any other; `let cache;
  // function get() { return cache ??= new TextEncoder(); }`). A statement of the file's top level that assigns it keeps
  // the binding the world's, as before
  // (lane m-world-restate) a top-level statement that only registers a listener on the process (`process.on('exit',
  // () => { for (const c of live) c.kill(); })`), with arguments so made: the registration asks the world nothing
  // (processListener, lane w9ek) and the listener runs only when the process fires it, never in the unit's call
  closed.listener = (st) => {
    if (broken('m-world-load-closed') || !checker || !ts.isExpressionStatement(st)) return false;
    const c = st.expression;
    if (!ts.isCallExpression(c) || !ts.isPropertyAccessExpression(c.expression) || !ts.isIdentifier(c.expression.expression)) return false;
    const path = `module:${c.expression.expression.text}.${c.expression.name.text}`;
    if (!PROCESS_LISTENER.test(path)) return false;
    let sym; try { sym = checker.getSymbolAtLocation(c.expression.expression); } catch { sym = undefined; }
    const d = sym?.valueDeclaration ?? sym?.declarations?.[0];
    if (d && !d.getSourceFile().isDeclarationFile) return false; // a binding of the program named `process`
    return c.arguments.every((a) => closed(a));
  };
  closed.binding = (st) => {
    if (broken('m-world-load-closed') || !checker) return false;
    const decls = st.declarationList.declarations;
    if (!decls.every((d) => ts.isIdentifier(d.name) && closed(d.initializer) && !writtenAtLoad(d))) return false; // an object load-time code writes stays the world's
    if (st.declarationList.flags & ts.NodeFlags.Const) return true;
    const syms = new Set(decls.map((d) => { try { return checker.getSymbolAtLocation(d.name); } catch { return undefined; } }).filter(Boolean));
    let assigned = false;
    const isTarget = (e) => { if (!ts.isIdentifier(e)) return false; let sy; try { sy = checker.getSymbolAtLocation(e); } catch { sy = undefined; } return !!sy && syms.has(sy); };
    const w = (n) => {
      if (assigned || ts.isFunctionLike(n) || (ts.isClassLike(n) && n !== st)) return;
      if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment && isTarget(n.left)) { assigned = true; return; }
      if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && (n.operator === ts.SyntaxKind.PlusPlusToken || n.operator === ts.SyntaxKind.MinusMinusToken) && isTarget(n.operand)) { assigned = true; return; }
      ts.forEachChild(n, w);
    };
    for (const o of st.getSourceFile().statements) if (o !== st) w(o);
    return !assigned;
  };
  return closed;
};
const runsAtLoad = (node) => { let hit = false; const w = (n) => { if (hit || ts.isFunctionLike(n) || ts.isClassLike(n) && n !== node) return; if (ts.isCallExpression(n) || ts.isNewExpression(n) || ts.isTaggedTemplateExpression(n) || ts.isAwaitExpression(n)) { hit = true; return; } ts.forEachChild(n, w); }; if (node) w(node); return hit; };
// the top-level statement or class member a declaration belongs to: a root of reach.mjs
function rootOf(d) {
  for (let p = d; p && !ts.isSourceFile(p); p = p.parent) {
    if (p.parent && ts.isClassLike(p.parent) && ts.isClassElement(p) && p.parent.parent && ts.isSourceFile(p.parent.parent)) return p;
    if (p.parent && ts.isSourceFile(p.parent)) return p;
  }
  return null;
}
const sourceOf = (f) => !f.isDeclarationFile && !/[\\/]node_modules[\\/]/.test(f.fileName);
// (lane w9eh, design/w9eh-load-member-read.md) a source file of a package the unit's load linked as lean's fake, which
// the load did not evaluate (loadCandidate `graph`): the checker reads the package's own source (a tsconfig path, a
// workspace), but the run links the package as a fake, so none of that code runs: a read of its member is a request of
// the fake, which its trap sees and the test's stub of the package answers. The walk does not read it. A file of no
// faked package (a file only a type names, a package loaded under another path) is read as before; so is every file
// when there is no graph, or the unit's file is outside it (a load under another name). LEAN_BREAK=w9eh-unlinked-files:
// every source file is read, as before
const manifestNames = new Map(); // a folder -> the name of the nearest package.json at or above it (null: none)
function packageNameOf(dir) {
  if (manifestNames.has(dir)) return manifestNames.get(dir);
  let name = null; const m = path.join(dir, 'package.json');
  if (fs.existsSync(m)) { try { name = JSON.parse(fs.readFileSync(m, 'utf8')).name ?? null; } catch { name = null; } }
  else { const up = path.dirname(dir); name = up === dir ? null : packageNameOf(up); }
  manifestNames.set(dir, name); return name;
}
function unlinkedOf(loaded, startFile) {
  if (broken('w9eh-unlinked-files') || !loaded?.graph?.length) return () => false;
  const linked = new Set(loaded.graph.map((f) => path.resolve(f)));
  if (!linked.has(path.resolve(startFile.fileName))) return () => false;
  const faked = [...(loaded.fakes ?? [])];
  return (f) => { if (!sourceOf(f) || linked.has(path.resolve(f.fileName))) return false; const name = packageNameOf(path.dirname(path.resolve(f.fileName))); return !!name && faked.some((s) => s === name || s.startsWith(`${name}/`)); };
}
// (lane w9ex, design/w9ex-unloaded-files.md) a source file the unit's load never linked, that no dynamic import of the
// reach links either: the checker reaches it through an import the compiler erases (`import type`, a name used only as
// a type), so no module of it was evaluated under the unit. Its members may still run under the unit (an instance
// handed in, a method called on it: their bodies are read as before, lane w9au), but its load-time code never runs
// under the unit: a class's heritage clause and decorators, a static initialiser or block, a top-level statement that
// is no declaration, and the notes that read loading's own requests into them (`loading asked the world`). A package
// lean faked is unlinked whole (unlinkedOf, above). `loadedAtCall`: the files a dynamic import of the reach links when
// the unit runs it, with every file their value imports reach (unitWalk linksAtCall). Every file is read as loaded when
// the load linked nothing or not the unit's own file (the graph is unknown), as before.
// LEAN_BREAK=w9ex-unloaded-files: every file the walk reaches is read as loaded, as before
function unloadedOf(loaded, startFile, loadedAtCall) {
  if (broken('w9ex-unloaded-files') || !loaded?.graph?.length) return () => false;
  const linked = new Set(loaded.graph.map((f) => path.resolve(f)));
  if (!linked.has(path.resolve(startFile.fileName))) return () => false;
  return (f) => sourceOf(f) && !linked.has(path.resolve(f.fileName)) && !loadedAtCall.has(f);
}
// (lane w9ex) a node whose code runs when its file loads, not when a member of the file is called: a class's heritage
// clause, a decorator, a static initialiser or block, a top-level statement that is no declaration (an expression, a
// branch, a loop, a try, a default export of a call)
const atLoad = (n) => {
  if (ts.isHeritageClause(n) || ts.isDecorator(n) || ts.isClassStaticBlockDeclaration(n)) return true;
  if (ts.isPropertyDeclaration(n) && n.modifiers?.some((x) => x.kind === ts.SyntaxKind.StaticKeyword)) return true;
  if (!n.parent || !ts.isSourceFile(n.parent) || !ts.isStatement(n)) return false;
  if (ts.isExportAssignment(n)) return runsAtLoad(n.expression);
  return !(ts.isImportDeclaration(n) || ts.isExportDeclaration(n) || ts.isFunctionDeclaration(n) || ts.isVariableStatement(n) || ts.isClassDeclaration(n) || ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n) || ts.isEnumDeclaration(n) || ts.isModuleDeclaration(n) || ts.isEmptyStatement(n) || ts.isImportEqualsDeclaration(n));
};
// (lane w9cs) a symbol every declaration of which is ambient (a `declare` statement of the program, a `declare global`
// block, a declaration file): a type for a value the host holds, no value of the program's own
const ambientDecl = (d) => { for (let p = d; p && !ts.isSourceFile(p); p = p.parent) { if (ts.canHaveModifiers(p) && (ts.getModifiers(p) ?? []).some((m) => m.kind === ts.SyntaxKind.DeclareKeyword)) return true; if (ts.isModuleDeclaration(p) && (p.flags & ts.NodeFlags.GlobalAugmentation)) return true; } return false; };
const ambientOnly = (sym) => !!sym.declarations?.length && sym.declarations.every((d) => !sourceOf(d.getSourceFile()) || ambientDecl(d));
// (lane w9cs) the kind a tainted binding carries (taintedNames), as the reach's text names it
const kindText = (kind) => (kind === 'package' ? 'package' : kind === RESTATED ? 'platform member' : kind === 'loader' ? 'loader' : kind === 'asset' ? 'asset module' : kind === 'host' || kind === 'platform' || kind === 'bridge' ? `${kind} global` : `${kind} module`);
const bindingKind = (taint, name) => kindText(taint.kinds?.get(name) ?? 'package');
// (lane w9ev, design/w9ev-binding-spec.md) the package a tainted binding came from (taintedNames `specs`): the one stub at
// load that restates a read of it without a trap. Before, the note named every package import of the file, or none when
// one of them was never linked (an import the compiler erases, a type used without `import type`), and none made the
// entry a closer of the load stubs. LEAN_BREAK=w9ev-binding-spec: the file's imports, all or none, as before
const ownSpecs = (taint, name, faked) => { if (broken('w9ev-binding-spec')) return null; const s = taint.specs?.get(name); return s && faked.has(s) && !quietModule(s) ? [s] : null; };
// (lane w9au) an import the checker does not follow (no declaration behind it: a checkout without an install, a builtin
// without Node's declarations), read as lean's loader links it (resolveModule): a Node builtin, a world surface lean's
// node fakes answer by name ({builtin}); a package lean fakes ({package}); a source file the loader reads ({file}); else
// why it resolves to nothing ({why}), so the refusal names its cause. LEAN_BREAK=reach-builtins: a builtin is not read
// as a surface; LEAN_BREAK=reach-packages: a package is not read as one lean fakes; LEAN_BREAK=reach-reason: no cause
function importSurface(spec, fromAbs, options) {
  const bare = spec.replace(/^node:/, '');
  if (isBuiltin(spec) && (spec.startsWith('node:') || isBuiltin(bare))) { if (!broken('reach-builtins')) return { builtin: spec.startsWith('node:') ? spec : `node:${spec}` }; }
  else if (options) {
    let r = null, failure = null;
    try { r = resolveModule(spec, fromAbs, options); } catch (e) { failure = e; }
    if (r?.external) { if (!broken('reach-packages')) return { package: spec }; }
    else if (r?.file) return { file: r.file, why: `the loader reads ${path.basename(r.file)}, which the checker's program does not hold` };
    else if (failure) {
      const link = failure.link ?? {};
      if (lackingAnswered(failure.worldKind) && !broken('reach-packages')) return { package: spec, kind: failure.worldKind }; // (lane w9cs) a module the world answers with a handle (world.mjs lackingKind): read as a package lean fakes, its kind named
      const relative = spec.startsWith('.') || path.isAbsolute(spec);
      const why = failure.environmentClass === 'build asset' ? `'${spec}' is a build asset` : failure.environmentClass === 'missing generated output' ? `'${spec}' names generated output the checkout does not hold` : relative ? `no file '${spec}' beside ${path.basename(fromAbs)}` : link.local ? `the tsconfig path for '${spec}' names no file` : `no tsconfig path for '${spec}', and no package '${spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]}' is declared or installed`;
      return { why };
    }
  }
  if (isBuiltin(spec)) return { why: `'${spec}' is a Node builtin without its declarations` };
  return { why: `package '${spec}' has no declarations the checker reads` };
}
// the world one unit's run can read without a trap (lane w9k): what the code it reaches names (reach.mjs, followed
// across the program's source files through the imports and members it uses), not the whole module graph. World: a
// package binding (an import of a package lean fakes, or a module constant initialised from one) read other than as a
// callee, a member's object, `new`'s target or a tag; a global the sandbox answers with a handle; a dynamic import; an
// import the checker cannot follow. When loading asked the world anything past the linker's reads, a module binding the
// run may read that loading could have set is world too: a `let` or `var`, a constant or class whose initialiser runs
// code at load, and any file of the reach holding a top-level statement that is no declaration. null: the unit's
// declaration is not read, and the graph's rule (graphWorld) stands. LEAN_BREAK=unit-reach: the graph's rule always
// (lane w9dv, design/w9dv-receiver-draws.md) the walk reads the load only through what loading asked and the packages the
// run linked (their kinds), so one reading of a unit serves every load that asked the same: each receiver kind and each
// draw of a member, read once. LEAN_BREAK=w9dv-reach-once: read again per kind, as before
const reachMemo = new WeakMap(); // reading -> options -> key -> the walk's result
// (lane m-speed, design/walk-store.md) a walk read to its end (complete, nothing deferred, not stopped early) is plain data:
// its entries, notes, places, bindings, closers. The child hands each such walk to its parent (runNew `reachWalks`), which
// keeps it in the run's store; a later unit's child whose walk has the same key (the walk's own memo key, the candidate's
// path, the compiler options, the switches, this code) and whose read files hold the same texts takes it instead of
// walking again: the members of one class each joined the same constructor walk (three.js#34402: 16 VXGINode members).
// LEAN_BREAK=walk-store (or reach-steps-once): every child walks, as before
const walkStoreOn = () => !broken('walk-store') && !broken('reach-steps-once');
let walkStoreDir = null; const walkRegistry = []; let walkStats = { taken: 0, kept: 0 };
let codeKey = null; const codeOf = () => (codeKey ??= createHash('sha256').update(['new-unit.mjs', 'new-test.mjs', '../reach.mjs'].map((f) => { try { return fs.readFileSync(new URL(f, import.meta.url), 'utf8'); } catch { return f; } }).join('\0')).digest('hex'));
const fullWalkKey = (key, reading, options) => JSON.stringify([key, path.resolve(reading.sf.fileName), JSON.stringify(options ?? null), [...breakList()].sort(), codeOf()]);
const walkFile = (dir, k) => path.join(dir, `${createHash('sha256').update(k).digest('hex').slice(0, 40)}.json`);
const textHash = (t) => createHash('sha256').update(t).digest('hex');
function walkData(w) { if (!w || w.fromStore || w.complete !== true || w.early || w.resume || (w.deferred?.length ?? 0) || !w.files) return null; return { entries: w.entries, notes: [...w.notes], ranOnly: [...(w.ranOnly ?? [])], fnOf: [...(w.fnOf ?? [])].map(([e, s]) => [e, [...s]]), bindsOf: [...(w.bindsOf ?? [])], unloadedAt: [...(w.unloadedAt ?? [])], loadSpecs: w.loadSpecs instanceof Set ? { $set: [...w.loadSpecs] } : w.loadSpecs ?? null, readOn: w.readOn ?? null, closedBy: w.closedBy?.() ?? null, files: [...w.files].map((f) => [path.resolve(f.fileName), textHash(f.text)]) }; }
function storedWalk(k) {
  if (!walkStoreDir) return null; let d; try { d = JSON.parse(fs.readFileSync(walkFile(walkStoreDir, k), 'utf8')); } catch { return null; }
  if (d.key !== k) return null; for (const [f, h] of d.data.files) { let t; try { t = fs.readFileSync(f, 'utf8'); } catch { return null; } if (textHash(t) !== h) return null; }
  const x = d.data; walkStats.taken++;
  return { entries: x.entries, notes: new Map(x.notes), ranOnly: new Set(x.ranOnly), fnOf: new Map(x.fnOf.map(([e, s]) => [e, new Set(s)])), bindsOf: new Map(x.bindsOf), unloadedAt: new Set(x.unloadedAt), deferred: [], loadSpecs: x.loadSpecs && Array.isArray(x.loadSpecs.$set) ? new Set(x.loadSpecs.$set) : x.loadSpecs, complete: true, early: false, readOn: x.readOn, resume: null, closedBy: () => x.closedBy, readDeferred: () => true, fromStore: true };
}
export function walksToKeep() { const out = []; for (const { k, w } of walkRegistry) { const data = walkData(w); if (data) out.push({ key: k, data }); } return out; }
export function keepWalks(dir, walks) { if (!dir || !Array.isArray(walks)) return 0; let n = 0; for (const { key, data } of walks) { const f = walkFile(dir, key); if (fs.existsSync(f)) continue; const t = `${f}.${process.pid}.tmp`; try { fs.writeFileSync(t, JSON.stringify({ key, data })); fs.renameSync(t, f); n++; } catch { /* the store is a speed-up only */ } } return n; }
function unitWorld(reading, unit, loaded, options = null, { own = false } = {}) {
  if (broken('unit-reach') || !reading?.checker || !reading.sf) return null;
  if (broken('w9dv-reach-once')) return unitWalk(reading, unit, loaded, options, { own });
  const faked = new Set(loaded.fakes);
  // (int7 merge) what loading asked, as w9do's loadAsk reads it (its specs, the requests that closed the stubs, its answers)
  const askOf = (a) => (a ? [a.specs ? [...a.specs].sort() : null, a.closed ?? null, a.answers ?? null] : null);
  const key = JSON.stringify([unit, own, [...faked].sort(), loadReads(loaded, faked), askOf(loaded.ask ?? loadAsk(loaded, faked)), [...(loaded.kinds ?? new Map())].sort(), broken('w9eh-unlinked-files') ? null : [...(loaded.graph ?? [])].sort()]); // (lane w9eh) the files the load linked: the walk reads no other
  if (!reachMemo.has(reading)) reachMemo.set(reading, new Map());
  const byOptions = reachMemo.get(reading); if (!byOptions.has(options)) byOptions.set(options, new Map());
  const memo = byOptions.get(options);
  if (!memo.has(key)) { const k = walkStoreOn() && walkStoreDir ? fullWalkKey(key, reading, options) : null; const got = k ? storedWalk(k) : null; const w0 = got ?? unitWalk(reading, unit, loaded, options, { own, walk: true }); memo.set(key, w0); if (k && !got && w0) walkRegistry.push({ k, w: w0 }); }
  const w = memo.get(key);
  return w && wrapWalk(w, loaded);
}
// (lane m-speed, design/walk-queue.md) the reach walk's queue: owners taken first in, first out. An array's shift() moves
// every element left, and enqueue pushes the whole closure of each root (duplicates included), so on three.js#34402
// the resumed walk spent 26.4 of its 36.4 s in its own loop. Here a head index takes the next owner, and a push of an
// owner the walk already walked (`skip`) is not kept: the walk skipped such a copy when it came to it, so every owner is
// walked in the same order (a copy of one still waiting is kept: its first copy may be deferred, and the later copy's
// place is where the original walk reads it on). A bound's putting an owner back is the head stepping back.
// LEAN_BREAK=walk-queue (or reach-steps-once): the array's own push, shift and unshift, as before
export function walkQueue(skip = () => false) {
  const items = []; let head = 0; let kept = 0;
  const fast = !broken('walk-queue') && !broken('reach-steps-once');
  return {
    get length() { return items.length - head; },
    get kept() { return kept; }, // the pushes held (tests/walk-queue.mjs)
    push(...os) { for (const o of os) { if (fast && skip(o)) continue; items.push(o); kept++; } return items.length - head; },
    shift() { if (!fast) return items.shift(); if (head >= items.length) return undefined; const o = items[head]; items[head++] = undefined; if (head > 4096 && head * 2 > items.length) { items.splice(0, head); head = 0; } return o; },
    unshift(o) { if (!fast) return items.unshift(o); if (head > 0) items[--head] = o; else items.unshift(o); return items.length - head; },
  };
}
function unitWalk(reading, unit, loaded, options = null, { own = false, walk = false } = {}) { // (lane w9bj) `own`: the unit's own run only (reach.mjs ownOwners), its start's carried code left to whoever runs it; (lane w9dv) `walk`: the walk's own result, wrapped by unitWorld per load
  const u = topLevelFunctions(reading.sf).get(unit);
  const start = u?.node ? rootOf(u.node) ?? u.node : null;
  if (!start) return null;
  const checker = reading.checker;
  const faked = new Set(loaded.fakes);
  const realLoaded = new Set(!realGraph() ? [] : loaded.real ?? []); // (design/new-unit-installed.md) packages the run read from the install
  const asked = loadReads(loaded, faked);
  const loadClosed = loadClosedOf(checker, () => importGraphFiles(checker, start.getSourceFile())); // (lane m-world-restate) a module constant the runner computes the same
  // (lane m-world-restate) a closed binding left unnoted: where a package's stub at load answers every request of the load
  // (loadSpecs), those requests are noted once on their own account (ASKS_ONLY), so the test stubs the packages at load as
  // it did when the stub hung on the binding's note; the entry refuses nothing (new-test.mjs worldOf passes it over where
  // the runner writes no stub at load). Returns true: the caller leaves its own note out
  let asksNoted = false;
  const asksOnly = () => { if (!asksNoted && Array.isArray(loadSpecs) && loadSpecs.length) { asksNoted = true; note(`${ASKS_ONLY} (${loadText})`, loadSpecs); } return true; };
  asksOnly.when = (f) => f() && asksOnly();
  // (lane w9cq) each entry with the packages a test stubs at load to answer it (null: no module stub answers it): what
  // loading asked is answered by every package loading asked, when each is a package the run linked by name; a package
  // binding read without a trap by the package it is (or, a module constant made from packages, the packages its file
  // imports). LEAN_BREAK=w9cq-load-stubs: no entry is noted, so each stays a refusal of the writer (new-test.mjs worldOf)
  const notes = new Map(), ask = loaded.ask ?? loadAsk(loaded, faked), loadSpecs = ask.specs, loadText = loadNamed(asked, ask); // (lane w9do) every request that closes the load stubs, named
  // The entries shown stay the first three (a repeated one counted), as before. Past them the walk goes on only while
  // every entry so far is one a stub at load answers (`open`), only through owners of the files it had reached by then
  // (reading a new file binds it for the checker: seconds each), and for at most REACH_OWNERS owners; a walk stopped by
  // either bound did not read the reach whole (`capped`), and no case of the unit is stubbed at load.
  // (lane w9ds, design/w9ds-reach-resume.md) Both bounds keep the draws' budget: the walk runs in the unit's first draw. A
  // walk so stopped while every entry so far is answered keeps where it stopped, and the writer resumes it after the draws
  // (`resume(over)`, new-test.mjs loadsOf): past the file bound and the owner bound, to its end or until the writer's own
  // bound (`over`) says stop. The entries shown stay the first three. LEAN_BREAK=w9ds-reach-resume: no walk is resumed
  const note = (entry, specs) => { const k0 = fnOfNode(lastAt), k = k0 === '' ? bindToken(walking) ?? '' : k0; if (k !== k0) { if (!viaBind.has(entry)) viaBind.set(entry, new Set()); viaBind.get(entry).add(walking); } if (!fnOf.has(entry)) fnOf.set(entry, new Set()); fnOf.get(entry).add(k); placeUnloaded(k); if (out.length < 3) out.push(entry); const was = notes.has(entry) ? notes.get(entry) : []; notes.set(entry, was && specs ? [...new Set([...was, ...specs])] : null); if (!notes.get(entry) && !STUB_NAMES.test(entry) ) { if ([...fnOf.get(entry)].every((x) => x !== '') && !broken('hs-newunit-world3-ran-functions')) held = true; else open = false; } }; // (lane hs-newunit-world3 rule 7) an entry inside function bodies alone may be answered per case (loadsOf neverRan): it holds the draws' walk where it stood (as a closing entry did: lane B reads that walk), and the writer's resume reads on past it
  const ranOnly = new Set(); // (lane hs-newunit-world3) entries answered only where no dynamic import ran
  // (design/unloaded-bodies.md) the places of the entries (fnOf keys) inside a function of a file the load's graph does not
  // hold (outsideLoad): no module of it was evaluated by the load, so its functions exist in a case's run only if a later
  // link made them (a dynamic import at the call), which the case's own loader records (new-test.mjs neverLoaded).
  // LEAN_BREAK=unloaded-bodies: none recorded, so such an entry keeps its stop, as before
  const unloadedAt = new Set();
  // (design/unloaded-owners.md) the writer's resumed walk (`lifted`: its own bound, past the draws' walk lane B reads) does
  // not read an owner of a file the load's graph does not hold: no function of it exists in a case's run unless the case's
  // loader evaluated the file (a dynamic import at the call), which new-test.mjs loadsOf reads against the files kept here
  // (`deferred`); for such a case the walk reads the deferred owners on (readDeferred), under the writer's bound.
  // LEAN_BREAK=unloaded-owners: every owner is read, as before
  const deferred = new Map(); // a source file -> its owners the resumed walk set aside
  let readAll = false; // the deferred owners read on (readDeferred): nothing more is set aside
  const deferOwner = (o) => { if (lifted === null || readAll || broken('unloaded-owners')) return false; const f = o.getSourceFile(); if (f === start.getSourceFile() || !outsideLoad(f)) return false; if (!deferred.has(f)) deferred.set(f, []); deferred.get(f).push(o); return true; };
  const placeUnloaded = (k) => { if (k && lastAt && !broken('unloaded-bodies') && outsideLoad(lastAt.getSourceFile())) unloadedAt.add(k); };
  let held = false; // (lane hs-newunit-world3 rule 7) the draws' walk held at an entry inside function bodies alone
  let open = !broken('w9cq-load-stubs'), past = null, capped = false, lifted = null; const read = new Set(); // the files whose owners the walk read; `lifted`: the writer's bound of a resumed walk
  const full = () => { if (out.length < 3) return false; past ??= { walked: walked.size, files: new Set(read) }; return !open || capped || (held && lifted === null); };
  // (lane w9ds, design/w9ds-reach-resume.md) past the first three entries the walk reads only files it had read, up to
  // REACH_OWNERS owners (the draws' budget); a walk so stopped names where (cappedAt, lane w9do), and the writer may resume
  // it past both bounds under its own bound (`lifted`). LEAN_BREAK=w9ds-reach-resume: no walk is resumed
  // (lane w9dy2, design/w9dy2-installed-measure.md) the first stretch, before three entries, has its bound too: at most
  // REACH_FIRST_OWNERS owners in the draws (`early`). A walk so stopped is not read whole whatever its entries so far: the
  // reach carries FIRST_UNREAD, so no call of the unit counts as closed on it, and the writer reads it on (loadsOf) to the
  // same end the unbounded walk had. LEAN_BREAK=w9dy2-first-bound: no bound before the first three entries
  const beyond = (o) => { if (!past) { if (capped) return true; if (lifted ? lifted() : !broken('w9dy2-first-bound') && walked.size >= REACH_FIRST_OWNERS) { capped = true; early = true; cappedAt = lifted ? 'at the writer\'s own bound of the resumed walk' : `before its first three entries, past ${REACH_FIRST_OWNERS} owners`; } return capped; } if (!open || capped) return false; const f = o.getSourceFile(); if (lifted ? lifted() : (!past.files.has(f) || walked.size - past.walked >= REACH_OWNERS)) { capped = true; cappedAt = lifted ? 'at the writer\'s own bound of the resumed walk' : !past.files.has(f) ? `at ${path.basename(f.fileName)}, a file it had not read` : `past ${REACH_OWNERS} owners`; } return capped; }; let cappedAt = null, early = false;
  const importedMemo = new Map(); // one reading per file: a file's imports are resolved once, however many reads note it
  const importedSpecs = (f) => { if (importedMemo.has(f)) return importedMemo.get(f); const specs = []; for (const st of f.statements) if (ts.isImportDeclaration(st) && ts.isStringLiteralLike(st.moduleSpecifier) && st.importClause && !st.importClause.isTypeOnly && fakedIn(f).has(st.moduleSpecifier.text)) specs.push(st.moduleSpecifier.text); const r = specs.every((x) => faked.has(x)) ? specs : null; importedMemo.set(f, r); return r; };
  // (lane w9au) an import of a file the run did not link is what the loader would link it as (importSurface)
  const surfaces = new Map();
  const surfaceOf = (spec, f) => { const k = `${f.fileName}\0${spec}`; if (!surfaces.has(k)) surfaces.set(k, importSurface(spec, f.fileName, options)); return surfaces.get(k); };
  const fakedIn = (f) => ({ has: (spec) => { if (realLoaded.has(spec)) return false; /* (design/new-unit-installed.md) the install's own value taints no binding made from it */ if (faked.has(spec)) return true; if (spec.startsWith('.') || path.isAbsolute(spec)) return false; const s = surfaceOf(spec, f); return !!(s.package || s.builtin); }, kindOf: (spec) => loaded.kinds?.get(spec) ?? surfaceOf(spec, f).kind ?? (surfaceOf(spec, f).builtin ? 'builtin' : 'package') });
  const reaches = new Map(), taints = new Map();
  const reachFor = (f) => { if (!reaches.has(f)) reaches.set(f, makeReach(checker, f)); return reaches.get(f); };
  // (lane w9cs) a global named free in the file: the sandbox's host table, the platform set, a bridge name the host sets
  const worldName = (n) => { let sym; try { sym = checker.getSymbolAtLocation(n); } catch { sym = undefined; } if (sym && !ambientOnly(sym)) return null; const k = globalKind(n.text); return k === 'host' || k === 'platform' || k === 'bridge' ? k : null; };
  const taintOf = (f) => { if (!taints.has(f)) taints.set(f, taintedNames(f, fakedIn(f), worldName)); return taints.get(f); };
  const out = [], walked = new Set(), roots = new Set(), files = new Set();
  let lastAt = null; const fnOf = new Map(); // (lane hs-newunit-world3 rule 7) each entry's places: the function body holding the node it names ('' at load-time code)
  const fnOfNode = (n) => { for (let p = n?.parent; p && !ts.isSourceFile(p); p = p.parent) if (ts.isFunctionLike(p) && p.body && n.pos >= p.body.pos) { try { return `${path.resolve(p.getSourceFile().fileName)}|${fnKey(p.getSourceFile(), p.body)}`; } catch { return ''; } } return ''; };
  // (lane m-speed, design/load-binding-readers.md) a read at load-time code that only sets a module binding: a top-level
  // variable statement whose initialisers only read (no call, `new`, tag, assignment, update, delete, await, yield, function
  // or class) reaches a case only through the bindings it declares, so its entry's places are the places reading them
  // (`readers`, met as the walk reads the reach; a reader in another such declaration followed through it; one in any other
  // load-time code is '' and keeps the stop), which new-test.mjs neverRan answers per case as it answers an entry inside a
  // function body (hs-newunit-world3 rule 7). Until expanded the place is a token neverRan never answers. Off with
  // reach-steps-once (the walk read whole is what reaches such reads). LEAN_BREAK=load-binding-readers: '' as before
  const bindOn = !broken('load-binding-readers') && !broken('reach-steps-once');
  let walking = null; const readers = new Map(), viaBind = new Map(), bindIds = new Map(), bindsOf = new Map();
  const opaque = new Set(); // (the lead's condition 1) a file whose namespace the reach holds as a value (passed, spread, a computed member, a dynamic import's namespace kept): its bindings are read where no reference says, '' for each
  const readsOnly = (e) => { let ok = true; const v = (x) => { if (!ok) return; if (ts.isCallExpression(x) || ts.isNewExpression(x) || ts.isTaggedTemplateExpression(x) || ts.isSpreadElement(x) || ts.isSpreadAssignment(x) || ts.isObjectBindingPattern(x) || ts.isArrayBindingPattern(x) || ts.isTemplateExpression(x) || ts.isDeleteExpression(x) || ts.isAwaitExpression(x) || ts.isYieldExpression(x) || ts.isFunctionLike(x) || ts.isClassLike(x) || (ts.isBinaryExpression(x) && x.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && x.operatorToken.kind <= ts.SyntaxKind.LastAssignment) || ((ts.isPrefixUnaryExpression(x) || ts.isPostfixUnaryExpression(x)) && (x.operator === ts.SyntaxKind.PlusPlusToken || x.operator === ts.SyntaxKind.MinusMinusToken))) { ok = false; return; } ts.forEachChild(x, v); }; v(e); return ok; };
  const pureDecl = (o) => !!o && ts.isVariableStatement(o) && !!o.parent && ts.isSourceFile(o.parent) && o.declarationList.declarations.every((d) => ts.isIdentifier(d.name) && (!d.initializer || readsOnly(d.initializer)));
  const bindToken = (o) => { if (!bindOn || !pureDecl(o)) return null; if (!bindIds.has(o)) bindIds.set(o, `load-binding:${bindIds.size}`); return bindIds.get(o); };
  const readAt = (n, d) => { if (!bindOn || inExportSpecifier(n)) return; const P = rootOf(d); if (!P || !pureDecl(P) || P === walking) return; const k = fnOfNode(n); if (!readers.has(P)) readers.set(P, new Set()); readers.get(P).add(k !== '' ? k : pureDecl(walking) ? walking : ''); };
  const inExportSpecifier = (n) => { for (let x = n.parent; x && !ts.isSourceFile(x); x = x.parent) if (ts.isExportSpecifier(x) || ts.isImportClause(x) || ts.isImportSpecifier(x) || ts.isNamespaceImport(x) || ts.isExportDeclaration(x) || (ts.isImportEqualsDeclaration(x) && x.name === n)) return true; return false; }; // an import or an export names a binding, its references read it (the checker's alias chain resolves each to its declaration)
  const placesOf = (P, seen = new Set()) => { if (seen.has(P)) return []; seen.add(P); const out = opaque.has(P.getSourceFile()) ? [''] : []; for (const r of readers.get(P) ?? []) { if (typeof r === 'string') out.push(r); else out.push(...placesOf(r, seen)); } return out; };
  const expandBinds = () => { for (const [e, Ps] of viaBind) { const tokens = new Set([...Ps].map((P) => bindIds.get(P))); const kept = [...(fnOf.get(e) ?? [])].filter((x) => !tokens.has(x) && !x.startsWith('load-binding:')); const ps = new Set(kept); for (const P of Ps) { const r = placesOf(P); if (!r.length) ps.add(bindIds.get(P)); for (const x of r) ps.add(x); } fnOf.set(e, ps); bindsOf.set(e, [...Ps].map((P) => ({ bindings: P.declarationList.declarations.map((d) => d.name.text), at: `${path.basename(P.getSourceFile().fileName)}:${P.getSourceFile().getLineAndCharacterOfPosition(P.getStart()).line + 1}`, readers: placesOf(P).length }))); } }; // a declaration no reader reads keeps its token: neverRan never answers it
  const at = (n) => { lastAt = n; return `${path.basename(n.getSourceFile().fileName)}:${n.getSourceFile().getLineAndCharacterOfPosition(n.getStart()).line + 1}`; };
  const queue = walkQueue((o) => walked.has(o));
  const unlinked = unlinkedOf(loaded, start.getSourceFile()); // (lane w9eh) a source file of a package lean faked that the unit's load never linked: no code of it runs
  const loadedAtCall = new Set(); // (lane w9ex) the source files a dynamic import of the reach links when the unit runs it
  const unloaded = unloadedOf(loaded, start.getSourceFile(), loadedAtCall); // (lane w9ex) a file the load never linked: its members may run under the unit, its load-time code never does
  // (lane hs-newcode-load, design/hs-newcode-load-unloaded-package.md) a package that a file the load never linked imports
  // (a file reached through a type, or one a dynamic import of the reach links when the unit runs it) is linked when that
  // file loads, as the loader links every package (resolveModule: lean's recording fake): a read of its binding without a
  // trap is the fake's, and the test's stub of that package answers it, as it answers a package the load linked (w9cq; a
  // hoisted module mock answers a later import too). Before, the entry named no package (the load had linked none by that
  // name), so it closed the load stubs. LEAN_BREAK=hs-newcode-load-unloaded-package: no package, as before
  const outsideLoad = unloadedOf(loaded, start.getSourceFile(), new Set()); // a source file the load's graph does not hold (the graph known)
  const atFileLoad = (spec, f) => (spec !== null && !faked.has(spec) && !broken('hs-newcode-load-unloaded-package') && outsideLoad(f) && !quietModule(spec) && surfaceOf(spec, f).package && ['package', 'undeclared'].includes(surfaceOf(spec, f).kind ?? 'package') ? [spec] : null);
  const stubbedIn = (f) => ({ has: (s) => faked.has(s) || !!atFileLoad(s, f) }); // the packages a stub at load restates for a read in file f
  // (lane hs-newcode-load, design/hs-newcode-load-alias-trap.md) a world global held under a const alias whose every use is a
  // trap use (`const scope = global as any; if (!scope.x) scope.x = …; return scope.x`, typeorm's getMetadataArgsStorage) is
  // the same object read through the same traps as a direct member read (`global.x`, w9cs rule 3: a request the run
  // records, which the writer restates or refuses at run), so the naming is a trap use too. The alias is a const binding of
  // the naming itself (through `as`, `!`, parentheses, `satisfies`), every reference to it in its scope (the checker's
  // symbol) is a callee, a member's object, `new`'s target or a tag, and it has one at least. Any other use (handed on,
  // compared, `typeof`) keeps the stop, and so does any alias in a file the load linked. LEAN_BREAK=hs-newcode-load-alias-trap:
  // a held global is a stop, as before
  const aliasTrap = (n, f) => {
    if (broken('hs-newcode-load-alias-trap') || !outsideLoad(f)) return false; // (a file the load linked: its code ran under lean's run, the stop stands as before, w9eh new_unit_test_load_linked_source)
    let e = n; while (e.parent && (ts.isAsExpression(e.parent) || ts.isNonNullExpression(e.parent) || ts.isParenthesizedExpression(e.parent) || ts.isTypeAssertionExpression(e.parent) || (ts.isSatisfiesExpression && ts.isSatisfiesExpression(e.parent))) && e.parent.expression === e) e = e.parent;
    const d = e.parent; if (!d || !ts.isVariableDeclaration(d) || d.initializer !== e || !ts.isIdentifier(d.name) || !ts.isVariableDeclarationList(d.parent) || !(d.parent.flags & ts.NodeFlags.Const)) return false;
    let sym; try { sym = checker.getSymbolAtLocation(d.name); } catch { sym = undefined; } if (!sym) return false;
    const scope = d.parent.parent?.parent; if (!scope) return false; // the block or the file the declaring statement stands in
    let uses = 0, held = false;
    const look = (x) => { if (held) return; if (ts.isIdentifier(x) && x !== d.name && x.text === d.name.text) { let s2; try { s2 = checker.getSymbolAtLocation(x); } catch { s2 = undefined; } if (s2 === sym) { uses++; if (!trapUse(x)) held = true; } } ts.forEachChild(x, look); };
    look(scope);
    return !held && uses > 0;
  };
  // (lane hs-newcode-load, design/hs-newcode-load-walk-stub-names.md) a host global the writer stubs by name (new-test.mjs
  // stubbedByName, w9es: Date the clock, Math the random spy, process a member) named in a file the load's graph does not
  // hold: none of that file ran under lean's run, so no value of the global sits in its state where no trap sees it, and
  // whatever a case runs of it reads the global through the run's traps, which the stubs follow (w9es). The entry carries
  // no package and closes nothing. In a file the load linked (its code ran: a held value may be kept), it closes the load
  // stubs as before (w9eh new_unit_test_load_linked_source, w9ei new_unit_test_reach_closers).
  // LEAN_BREAK=hs-newcode-load-walk-stub-names: it closes them everywhere, as before
  // A default argument used solely in strict identity comparisons observes the host reference,
  // never a member of that host. Keep its provenance so admission still requires recorded imports.
  const isIdentityComparison = (x) => ts.isBinaryExpression(x.parent) &&
    [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(x.parent.operatorToken.kind);
  const identityOnly = (n) => {
    const param = n.parent;
    if (!faked.size || !stubbedByName(n.text) || broken('import-value-replay')) return false;
    if (isIdentityComparison(n)) return true;
    if (!ts.isParameter(param) || param.initializer !== n || !ts.isIdentifier(param.name) || !param.parent.body) return false;
    const sym = checker.getSymbolAtLocation(param.name);
    if (!sym) return false;
    let used = false, valid = true;
    const inspect = (x) => {
      if (!valid) return;
      if (ts.isIdentifier(x) && x !== param.name && x.text === param.name.text && checker.getSymbolAtLocation(x) === sym) {
        used = true;
        valid = isIdentityComparison(x);
      }
      ts.forEachChild(x, inspect);
    };
    inspect(param.parent);
    return used && valid;
  };
  const namedOutside = (n, f) => (!broken('hs-newcode-load-walk-stub-names') && outsideLoad(f) && stubbedByName(n.text) ? [] : null);
  // (lane hs-newcode-load, design/hs-newcode-load-loader-place.md) a loader name (__filename, __dirname) read free in a file
  // of the reach other than the unit's own is that file's own place: lean's loader binds it to the file's path (world.mjs
  // wrapperPrelude, run.mjs's CommonJS wrapper), and the test's runner gives the same file the same place when the test
  // imports it (vitest and jest; new-test.mjs loadsOf refuses it in node:test and mocha, whose ES modules have no such
  // name). So the entry names no world value: no stub answers it (no package) and it closes nothing. The unit's own file
  // is loaded under the candidate's name, so its place is lean's own, as before. LEAN_BREAK=hs-newcode-load-loader-place:
  // the entry closes the load stubs, as before
  // (lane hs-newunit-world3, design/hs-newunit-world3.md) a module constant made from the loader's names alone
  // (`const CLI_DIR = join(__dirname, '..')`, `const packageJsonPath = join(CLI_DIR, 'package.json')`: its initialiser
  // names no binding of a package, no world global, only `__dirname`/`__filename` and constants made so) in a file of the
  // reach other than the unit's own is that file's own place, as the loader name itself is (placeOf): the runner gives the
  // same file the same place, so the read names no world value and closes nothing. What the code then does with the path
  // (a file read, a stat) is a request of its own, judged as every request is. LEAN_BREAK=hs-newunit-world3-loader-consts:
  // the entry closes the load stubs, as before
  const loaderOnly = (df, name, seen = new Set()) => {
    if (seen.has(name)) return true; seen.add(name);
    const t = taintOf(df); if (t.kinds?.get(name) !== 'loader') return false;
    let init = null; for (const st of df.statements) if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name) && d.name.text === name) init = d.initializer;
    if (!init) return false;
    let ok = true;
    const w = (x) => { if (!ok || ts.isFunctionLike(x) || ts.isClassLike(x)) return; if (ts.isIdentifier(x) && !(ts.isPropertyAccessExpression(x.parent) && x.parent.name === x) && !(ts.isPropertyAssignment(x.parent) && x.parent.name === x)) { if (t.has(x.text)) { if (!loaderOnly(df, x.text, seen)) ok = false; } else if (!LOADER_NAMES.has(x.text) && worldGlobal(x.text)) ok = false; } ts.forEachChild(x, w); };
    w(init);
    return ok;
  };
  const loaderConst = (df, name) => (!broken('hs-newunit-world3-loader-consts') && path.resolve(df.fileName) !== path.resolve(start.getSourceFile().fileName) && loaderOnly(df, name) ? [] : null); // the declaring file's place: the unit's own file is loaded under the candidate's name, its place lean's own
  const placeOf = (n, f) => (!broken('hs-newcode-load-loader-place') && (n.text === '__filename' || n.text === '__dirname') && path.resolve(f.fileName) !== path.resolve(start.getSourceFile().fileName) ? [] : null);
  // A host reference inside literal arguments of a top-level call to a named
  // package import. Cross-check its path against the actual load request below.
  const loadCallArgument = (n) => {
    if (broken('import-value-replay') || !stubbedByName(n.text)) return null;
    let arg = n;
    while (ts.isPropertyAssignment(arg.parent) && arg.parent.initializer === arg &&
           ts.isObjectLiteralExpression(arg.parent.parent)) arg = arg.parent.parent;
    const call = arg.parent;
    if (!ts.isCallExpression(call) || !call.arguments.includes(arg) || !ts.isIdentifier(call.expression)) return null;
    const initializerDeclaration = call.parent;
    if (!ts.isVariableDeclaration(initializerDeclaration) || initializerDeclaration.initializer !== call ||
        !ts.isVariableStatement(initializerDeclaration.parent.parent) || !ts.isSourceFile(initializerDeclaration.parent.parent.parent)) return null;
    const binding = checker.getSymbolAtLocation(call.expression)?.declarations?.find(ts.isImportSpecifier);
    if (!binding) return null;
    const spec = binding.parent.parent.parent.moduleSpecifier.text;
    const name = (binding.propertyName ?? binding.name).text;
    if (!loaded.syntheticBindings?.has(spec)) return null;
    const leaves = [];
    const visit = (x, steps) => {
      if (ts.isObjectLiteralExpression(x)) {
        const keys = new Set();
        return x.properties.every((p) => {
          if (!ts.isPropertyAssignment(p) || !(ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) ||
              keys.has(p.name.text) || p.name.text === '__proto__') return false;
          keys.add(p.name.text);
          return visit(p.initializer, [...steps, p.name.text]);
        });
      }
      if (ts.isIdentifier(x) && stubbedByName(x.text)) {
        const sym = checker.getSymbolAtLocation(x);
        if (sym && !ambientOnly(sym)) return false;
        leaves.push({ steps, host: x.text });
        return true;
      }
      return ts.isStringLiteral(x) || ts.isNumericLiteral(x) || [ts.SyntaxKind.NullKeyword, ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword].includes(x.kind);
    };
    if (!call.arguments.every((x, i) => visit(x, [i]))) return null;
    // Use a side-effect-free host reference of this VM. The trace's actual
    // argument shape and the export's own answer are checked afresh per draw.
    return { spec, name, leaves };
  };
  const noteGlobal = (n, file) => {
    const write = !outsideLoad(n.getSourceFile()) && pageWriteReference(n);
    if (write) { note(write, []); return; }
    if (identityOnly(n)) note(`host identity ${n.text} (${at(n)})`, []);
    else {
      const arg = loadCallArgument(n);
      if (arg) note(`host argument ${JSON.stringify(arg)}`, [arg.spec]);
      else note(`names ${n.text} (${at(n)})`, placeOf(n, file) ?? namedOutside(n, file));
    }
  };
  // (lane w9ex) a module the unit loads dynamically links what its value imports reach (a side-effect import, an export
  // from, an import-equals of a module): their load-time code runs then, so none of them is unloaded
  const linksAtCall = (sf) => {
    const todo = [sf];
    while (todo.length) {
      const f = todo.pop(); if (!sourceOf(f) || loadedAtCall.has(f)) continue; loadedAtCall.add(f);
      for (const st of f.statements) {
        const spec = ts.isImportDeclaration(st) && (!st.importClause || !st.importClause.isTypeOnly) ? st.moduleSpecifier : ts.isExportDeclaration(st) && !st.isTypeOnly && st.moduleSpecifier ? st.moduleSpecifier : ts.isImportEqualsDeclaration(st) && ts.isExternalModuleReference(st.moduleReference) ? st.moduleReference.expression : null;
        if (!spec) continue;
        let s; try { s = checker.getSymbolAtLocation(spec); } catch { s = undefined; }
        const t = s?.declarations?.find((d) => ts.isSourceFile(d)); if (t) todo.push(t);
      }
    }
  };
  const enqueue = (root) => { if (!root || roots.has(root)) return; roots.add(root); const f = root.getSourceFile(); if (!sourceOf(f) || unlinked(f)) return; files.add(f); const owners = own && root === start ? reachFor(f).ownOwners(root) : reachFor(f).owners(root); for (const o of owners ?? f.statements) queue.push(o); };
  // (lane w9er, design/w9er-dynamic-import.md) a dynamic import of a literal specifier reaches what a static import of it
  // reaches: the loader links and evaluates the module when the unit runs it (importModuleDynamically), so a source
  // module's statements are walked (the owners of the names the file takes of it, dynamicReads; every statement when the
  // namespace is held or goes where the text does not follow) and a package's or a builtin's namespace is lean's fake,
  // read through its trap (nothing to note). A specifier no program file and no package answers is an import lean cannot
  // follow, as a static one is. LEAN_BREAK=w9er-dynamic-import: every dynamic import is refused outright, as before
  const dynamicImport = (n, spec, f) => {
    let sym; try { sym = checker.getSymbolAtLocation(n.arguments[0]); } catch { sym = undefined; }
    const target = sym?.declarations?.find((d) => ts.isSourceFile(d)) ?? null;
    if (!target) { const s = faked.has(spec) ? { package: spec } : surfaceOf(spec, f); if (!s.package && !s.builtin) note(`an import lean cannot follow: '${spec}' (${at(n)})${s.why && !broken('reach-reason') ? `: ${s.why}` : ''}`, null); return; }
    if (!sourceOf(target) || unlinked(target)) return; // a package's declarations: the namespace is the fake's; a file the load never linked: none of it runs
    linksAtCall(target); // (lane w9ex) the module and what its value imports reach load when the unit runs the import
    const reads = dynamicReads(f, spec);
    if (reads.spaces.size || reads.open || !reads.names.length) { if (bindOn) opaque.add(target); for (const st of target.statements) enqueue(st); return; }
    let exports = []; try { exports = checker.getExportsOfModule(sym); } catch { exports = []; }
    for (const name of reads.names) {
      const e = exports.find((x) => x.name === name); if (!e) continue;
      let t = e; if (e.flags & ts.SymbolFlags.Alias) { try { t = checker.getAliasedSymbol(e); } catch { t = e; } }
      for (const d of t.declarations ?? []) { const df = d.getSourceFile(); if (!sourceOf(df) || unlinked(df)) continue; enqueue(rootOf(d)); readAt(n, d); }
    }
  };
  enqueue(start);
  const walkOn = () => {
  while (queue.length && !full()) {
    const o = queue.shift();
    if (walked.has(o)) continue;
    if (deferOwner(o)) continue;
    if (beyond(o)) { queue.unshift(o); break; } walked.add(o); read.add(o.getSourceFile()); walking = o; // (lane w9ds) the owner a bound stopped at is the first a resumed walk reads
    const f = o.getSourceFile();
    if (asked.length && rootOf(o) === o && !unloaded(f)) { // (lane w9ex) an unloaded file's load-time code never ran under the unit: loading's requests reached none of it
      if (ts.isVariableStatement(o) && (!(o.declarationList.flags & ts.NodeFlags.Const) || o.declarationList.declarations.some((d) => runsAtLoad(d.initializer))) && !(loadClosed.binding(o) && asksOnly())) note(`a module binding the call reads was set at load, and loading asked the world (${at(o)}; ${loadText})`, loadSpecs);
      if (ts.isClassDeclaration(o) && (o.heritageClauses?.some((h) => runsAtLoad(h)) || o.members.some((m) => ts.isPropertyDeclaration(m) && m.modifiers?.some((x) => x.kind === ts.SyntaxKind.StaticKeyword) && runsAtLoad(m.initializer)) || o.members.some((m) => ts.isClassStaticBlockDeclaration(m))) && !(asksOnly.when(() => !o.members.some((m) => ts.isClassStaticBlockDeclaration(m)) && (o.heritageClauses ?? []).every((h) => h.types.every((t) => loadClosed(t.expression))) && o.members.every((m) => !(ts.isPropertyDeclaration(m) && m.modifiers?.some((x) => x.kind === ts.SyntaxKind.StaticKeyword)) || loadClosed(m.initializer))))) note(`a class the call reaches runs code at load, and loading asked the world (${at(o)}; ${loadText})`, loadSpecs);
    }
    const w = (n) => {
      if (full()) return;
      if (unloaded(f) && atLoad(n)) return; // (lane w9ex) the file's load-time code (a heritage clause, a decorator, a static initialiser, a top-level statement): never run under the unit
      if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword) { // (lane w9er) a literal specifier: the module a static import of it is (dynamicImport); a computed one, or under the break, refused as before
        const arg = n.arguments[0], spec = arg && ts.isStringLiteralLike(arg) ? arg.text : null;
        // (lane hs-newunit-world3, design/hs-newunit-world3.md) a computed specifier the walk cannot follow is an unknown only
        // where it runs: lean's loader sees every dynamic import that runs (importModuleDynamically), at load or in the call,
        // so the entry closes the load stubs only for a case whose load or call ran one (new-test.mjs loadsOf `ranOnly`); in a
        // method the unit never runs (a registry's loader of plugins), it names nothing the case met.
        // LEAN_BREAK=hs-newunit-world3-computed-import: it closes the load stubs, as before
        if (spec === null && !broken('w9er-dynamic-import') && !broken('hs-newunit-world3-computed-import')) { const e = `imports a module whose name is computed (${at(n)})`; ranOnly.add(e); note(e, []); }
        else if (broken('w9er-dynamic-import') || spec === null) note(`imports a module ${spec === null ? 'whose name is computed' : 'dynamically'} (${at(n)})`, null);
        else dynamicImport(n, spec, f);
      }
      if (ts.isIdentifier(n) && !bindsName(n) && !inType(n)) {
        const member = memberName(n);
        let sym; try { sym = checker.getSymbolAtLocation(n); } catch { sym = undefined; }
        if (!sym || ambientOnly(sym)) { if (!member && worldGlobal(n.text) && !envRead(n) && !platformTrap(n, trapUse(n) || aliasTrap(n, f))) noteGlobal(n, f); } // (lane w9cs) a name declared only ambiently (`declare const chrome`, a .d.ts) is the host's
        else if (sym.flags & ts.SymbolFlags.Alias) {
          if (!member || ts.isPropertyAccessExpression(n.parent)) {
            const imp = sym.declarations?.[0]; let decl = imp; while (decl && !ts.isImportDeclaration(decl) && !ts.isExportDeclaration(decl) && !ts.isImportEqualsDeclaration(decl)) decl = decl.parent;
            const spec = decl?.moduleSpecifier && ts.isStringLiteralLike(decl.moduleSpecifier) ? decl.moduleSpecifier.text : null;
            let target = null; try { target = checker.getAliasedSymbol(sym); } catch { target = null; }
            const targets = (target?.declarations ?? []);
            const surface = spec !== null && !faked.has(spec) && !targets.length ? surfaceOf(spec, f) : null;
            if (spec !== null && realLoaded.has(spec)) { /* (design/new-unit-installed.md) the install's own value, loaded in the run: no world read */ }
            else if (spec !== null && builtinItself(spec) && pureMember(spec, importedName(imp))) { /* (lane hs-builtin-class) Node's own value, linked as itself: no world read */ }
            else if (spec !== null && (faked.has(spec) || surface?.package)) { const kind = loaded.kinds?.get(spec) ?? surface?.kind ?? 'package'; if (!member && !trapUse(n) && !handedFunction(n, checker) && !quietModule(spec)) note(`${/^[aeiou]/.test(kindText(kind)) ? 'an' : 'a'} ${kindText(kind)} binding \`${n.text}\` is read without a trap (${at(n)})`, faked.has(spec) && (kind === 'package' || kind === 'undeclared') ? [spec] : atFileLoad(spec, f)); } // (lane w9cs) a module the world answers, by its kind; a stub at load restates a package's (w9cq), not a build output's
            else if (surface?.builtin) { if (!member && !trapUse(n) && !handedFunction(n, checker)) note(`a ${surface.builtin} binding \`${n.text}\` is read without a trap (${at(n)})`, null); }
            else if (!targets.length) { if (!member) note(`an import lean cannot follow: \`${n.text}\` (${at(n)})${surface?.why && !broken('reach-reason') ? `: ${surface.why}` : ''}`, null); }
            else for (const d of targets) {
              const df = d.getSourceFile();
              if (unlinked(df)) continue; // (lane w9eh) a declaration in a file the load never linked: none of it runs
              if (ts.isSourceFile(d)) { if (bindOn && !inExportSpecifier(n) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.expression === n && ts.isIdentifier(n.parent.name))) opaque.add(df); if (sourceOf(df)) for (const s of df.statements) enqueue(s); continue; } // a namespace import: the module's statements
              if (!sourceOf(df)) { if (!member && !trapUse(n) && !handedFunction(n, checker)) note(`a package binding \`${n.text}\` is read without a trap (${at(n)})`, spec !== null && faked.has(spec) ? [spec] : atFileLoad(spec, f)); continue; }
              enqueue(rootOf(d)); readAt(n, d);
              const name = d.name && ts.isIdentifier(d.name) ? d.name.text : null;
              if (name && taintOf(df).has(name) && !trapUse(n) && !handedFunction(n, checker)) note(`${/^[aeiou]/.test(bindingKind(taintOf(df), name)) ? 'an' : 'a'} ${bindingKind(taintOf(df), name)} binding \`${n.text}\` is read without a trap (${at(n)})`, bindingKind(taintOf(df), name) === 'package' ? ownSpecs(taintOf(df), name, stubbedIn(df)) ?? importedSpecs(df) : taintOf(df).kinds?.get(name) === RESTATED ? loadSpecs : loaderConst(df, name));
            }
          }
        } else {
          for (const d of sym.declarations ?? []) {
            const df = d.getSourceFile();
            if (unlinked(df)) continue; // (lane w9eh) a member of a class of a package lean faked, read in its source: the fake's trap answers it
            if (!sourceOf(df)) { if (!member && worldGlobal(n.text) && !envRead(n) && !platformTrap(n, trapUse(n) || aliasTrap(n, f))) noteGlobal(n, f); continue; } // a global the platform declares
            readAt(n, d); if (df !== f) enqueue(rootOf(d)); // a member of another file's class, a value of another file
            else if (!member && taintOf(df).has(n.text) && rootOf(d) && ts.isSourceFile(rootOf(d).parent) && !trapUse(n) && !handedFunction(n, checker)) note(`${/^[aeiou]/.test(bindingKind(taintOf(df), n.text)) ? 'an' : 'a'} ${bindingKind(taintOf(df), n.text)} binding \`${n.text}\` is read without a trap (${at(n)})`, bindingKind(taintOf(df), n.text) === 'package' ? ownSpecs(taintOf(df), n.text, stubbedIn(df)) ?? importedSpecs(df) : taintOf(df).kinds?.get(n.text) === RESTATED ? loadSpecs : loaderConst(df, n.text));
          }
        }
      }
      ts.forEachChild(n, w);
    };
    w(o);
  }
  if (asked.length && !early) for (const file of files) for (const st of file.statements) { // (lane w9dy2) a walk stopped before its first entries reads the top level at its resumed end
    if (full()) break;
    if (unloaded(file)) break; // (lane w9ex) an unloaded file's top level never ran under the unit
    if (ts.isImportDeclaration(st) || ts.isExportDeclaration(st) || ts.isFunctionDeclaration(st) || ts.isVariableStatement(st) || ts.isClassDeclaration(st) || ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st) || ts.isEnumDeclaration(st) || ts.isModuleDeclaration(st) || ts.isEmptyStatement(st) || ts.isImportEqualsDeclaration(st) || (ts.isExportAssignment(st) && !runsAtLoad(st.expression))) continue;
    if (loadClosed.listener(st) && asksOnly()) continue; // (lane m-world-restate) a process listener registered with arguments so made
    note(`a top-level statement of a file the call reaches runs at load, and loading asked the world (${at(st)}; ${loadText})`, loadSpecs);
  }
  expandBinds();
  };
  walkOn();
  // (lane w9ds) a walk a bound stopped while every entry so far was answered: the writer may read it on to its end;
  // (lane w9dv) the walk's raw result is memoised per unit and wrapped per load (wrapWalk), so the resume runs once and
  // nulls itself, and every load wrapped after it reads the walk as read on (`complete` is live);
  // (lane w9dy2) a walk stopped before its first entries (`early`) is resumed whatever they are: its entries carry
  // FIRST_UNREAD until then, and the resume records where the draws' bound stopped the first stretch (`readOn`, read by
  // the load that resumed and by every wrap after it); the wrap that resumed reads its entries again, in place
  const entriesOf = () => [...new Set(out), ...(early ? [FIRST_UNREAD] : [])];
  const raw = { entries: entriesOf(), notes, ranOnly, fnOf, bindsOf, files, unloadedAt, get deferred() { return [...deferred.keys()].map((f) => path.resolve(f.fileName)); }, loadSpecs, get complete() { return open && !capped && (!held || lifted !== null); }, get early() { return early; }, readOn: null, resume: null, closedBy: null };
  raw.readDeferred = (over) => { if (!deferred.size) return open && !capped; readAll = true; lifted = over; capped = false; for (const os of deferred.values()) queue.push(...os); deferred.clear(); walkOn(); raw.entries = entriesOf(); return open && !capped; }; // (design/unloaded-owners.md)
  raw.resume = (capped || held) && (open || early) && !broken('w9ds-reach-resume') ? (over) => { const stopped = early ? cappedAt : null; lifted = over; capped = false; early = false; walkOn(); raw.resume = null; raw.entries = entriesOf(); if (stopped) raw.readOn = { stopped, whole: !capped }; return open && !capped; } : null; // (lane w9dy2) `readOn`: where the draws' bound stopped the first stretch, and whether the writer read it to its end
  // (lane w9do rule 1) the requests that closed the load stubs, kept beside the entries whenever an entry rests on the load,
  // so a refusal on any entry names them (new-test.mjs worldOf): the load's own requests (loadAsk), every entry of the reach
  // no stub at load answers, and a walk its bounds stopped before it read the reach whole (read when wrapped: after a resume too)
  raw.closedBy = () => {
    if (broken('w9do-load-reasons') || ![...notes.keys()].some((e) => e.includes('and loading asked the world ('))) return null;
    const by = [...ask.closed, ...[...notes].filter(([e, v]) => v === null && !STUB_NAMES.test(e) && !e.includes('the load stubs are closed by')).map(([e]) => e), ...(capped ? [`the reach not read whole (its walk stopped ${cappedAt ?? `past ${REACH_OWNERS} owners`})`] : [])];
    return by.length ? by : null;
  };
  if (walk) return raw;
  return wrapWalk(raw, loaded);
}
// (lanes w9dv, w9ds, w9do, w9dy2) a walk's raw result wrapped for one load: its entries with `load` (withLoad: complete, resume,
// early) and the load's closers (`closedBy`, read when read: lane w9ei), so a wrap after a resume sees the walk as read on; the wrap that
// resumes reads the walk's entries again in place and takes its `readOn`
export function wrapWalk(w, loaded) { // exported for tests/new-unit-test.mjs (w9dv-resume-wraps)
  const r = withLoad([...w.entries], { notes: w.notes, ranOnly: w.ranOnly, fnOf: w.fnOf, bindsOf: w.bindsOf, unloadedAt: w.unloadedAt, deferredOf: () => w.deferred, readDeferred: (over) => { const ok = w.readDeferred(over); r.length = 0; r.push(...w.entries); return ok; }, loadSpecs: w.loadSpecs, loaded, complete: w.complete, early: w.early,
    resume: w.resume ? (over) => { const ok = w.resume || broken('w9dv-resume-wraps') ? w.resume(over) : w.complete; r.length = 0; r.push(...w.entries); if (w.readOn && r.load) r.load.readOn = w.readOn; return ok; } : null }); // the raw resume runs once per unit and nulls itself: a wrap made before another wrap resumed it reads the walk as read on (LEAN_BREAK=w9dv-resume-wraps: it calls the resume again, as before the fix)
  if (w.readOn && r.load) r.load.readOn = w.readOn;
  // (lane w9ei, design/w9ei-reach-resume-budget.md) the closers read when the writer reads them, so after the resume
  // (loadsOf): a walk the resume read on names what stopped it then (an entry no stub answers, or the writer's own bound),
  // never the draws' bound it no longer stands at. LEAN_BREAK=w9ei-resume-closers: read at the wrap, as before
  if (broken('w9ei-resume-closers')) { const by = w.closedBy?.(); if (by) Object.defineProperty(r, 'closedBy', { value: by, enumerable: false }); }
  else Object.defineProperty(r, 'closedBy', { get: () => w.closedBy?.() ?? undefined, enumerable: false });
  return r;
}
const REACH_FIRST_OWNERS = 2048; // (lane w9dy2) the owners the walk reads in the draws before its first three entries
const FIRST_UNREAD = `the reach not read whole (its walk stopped before its first three entries, past ${REACH_FIRST_OWNERS} owners)`;
const REACH_OWNERS = 64; // (lane w9cq) the owners the walk reads past its first three entries (design/w9cq-load-time-world-values.md)
const STUB_NAMES = /^names fetch \(/; // a global the writer stubs by name (new-test.mjs STUB_GLOBALS): it does not close the walk
// (lane w9cq) the packages loading asked past the linker's reads, each by the specifier the run linked it under; null
// when loading asked anything else (a global, the clock, a builtin no import names), which no module stub answers
// (lane w9do, design/w9do-load-answers.md) read whole: `specs` (null when any entry closes the load stubs), `closed` (every
// entry that closes them, `op path` once each: rule 1, the refusal names them all) and `answers` (rule 2: a read of a
// behavioural model a test restates before it imports the unit: an environment variable, `{ kind: 'env', name, value }`
// (value undefined: absent), or a member of a host global the sandbox models, `{ kind: 'member', global, member, value }`,
// each as lean answered it at load (fake.mjs readAnswer); the read of the namespace on the way (`process.env`) is no request
// of its own). Any other request of a model (a file read, a spawn, a call) or of no faked module keeps closing them (rule 3).
// LEAN_BREAK=w9do-load-answers: no read is restated, as before
// (lane w9ek, design/w9ek-console-load.md) a request of the console at load: a read of it or of a method (`console.warn`
// held as a value) or an output line (a bundle's deprecation warning printed as it loads, three.js build/three.tsl.js). The
// console is the platform's under lean (its console model, world.mjs) and under the repository's runner alike: the request
// asks the world nothing a test must stub, as a console call at run is a script's output (new-test.mjs isOutput, lane
// w9bg). LEAN_BREAK=w9ek-console-load: the request closes the load stubs, as before
const CONSOLE_READ = /^module:console(?:\.[A-Za-z_$][\w$]*)?$/;
const CONSOLE_LINE = /^module:console\.(?:log|info|warn|error|debug|trace|group|groupEnd|groupCollapsed|table|dir|dirxml|time|timeEnd|timeLog|count|countReset|assert)$/;
const consoleRequest = (op, p) => (op === 'get' && CONSOLE_READ.test(p)) || (op === 'call' && CONSOLE_LINE.test(p));
// (the lead, design/installed-packages.md "Measured") a listener a file registers on the process while it loads
// (`process.on('exit', ...)`, `once`, `addListener`, `prependListener`, `setMaxListeners`): the platform's own event
// registration. Its answer is the process itself and no value of the world flows from it into a binding, so loading
// asked the world nothing by it, as by the console (lane w9ek). Counted with real packages on: 14 of the 36 units of 14
// pull requests refused for 'a module binding the call reads was set at load' named `process.on` alone.
// LEAN_BREAK=process-listener-load: a request of the world, as before
const PROCESS_LISTENER = /^module:process\.(?:on|once|addListener|prependListener|prependOnceListener|setMaxListeners)(?:\(\)#\d+)?$/;
const processListener = (op, p) => (op === 'get' || op === 'call') && PROCESS_LISTENER.test(p) && !broken('process-listener-load');
// (lane p-load-world, design/load-made-writes.md) a write at load of a plain value (a primitive, a list or record of them)
// on a handle a package member's call or construction made while loading (`Input.displayName = "Input"` on what
// `React.forwardRef(...)` answered: `set module:react.forwardRef()#1.displayName`, or the typed answer below it, `#1#fn`)
// asks the world nothing: its value is the program's own, lean's fake records it and keeps nothing (fake.mjs set), and the
// test's stub drops it at load too (handleStub `forward`: no literal is set before the case). Such a write neither closes
// the load stubs nor marks the handle as one the load asked something of (`atLoad`). A write of a function (a handler the
// world may call) or of a value holding a handle, and a write anywhere else (a global, the process), close them as before.
// LEAN_BREAK=load-made-writes: every write closes the load stubs, as before
// (lane p-load-world) a value that is itself a read of a faked package (`Toast.displayName = Primitive.Viewport.displayName`,
// lean's handle `module:<spec>.Viewport.displayName`) is the package stub's handle in the test: restated as a plain value is
const stubbedValue = (v, faked) => !!v && typeof v === 'object' && typeof v.$fake === 'string' && Object.keys(v).length === 1 && !!faked && [...faked].some((f) => v.$fake.startsWith(`module:${f}.`));
const madeWrite = (t, made, faked = null) => t.op === 'set' && !broken('load-made-writes') && (plainValue(t.args?.[0]) || stubbedValue(t.args?.[0], faked)) && made.some((m) => BELOW_HANDLE.some((x) => t.path.startsWith(`${m.path}${x}`)));
// (lane p-load-world, design/load-clock.md) a module that reads the clock while it loads (`DATE: new Date()` in a module
// constant, `const startedAt = Date.now()`) holds lean's instant, which no stub restates: the read closed the load stubs.
// The runner's fake clock restates it as the environment variables are restated (w9do rule 2): the test sets the system
// time to lean's instant (CLOCK_EPOCH + the clock's reading at load, fake.mjs clock `loadAnswers`) before it imports the
// unit and puts the real clock back once it has (new-test.mjs stubsOf `load`). Only a load that read the clock once (one
// `new Date()` or `Date.now()` of its own: a read inside a load-time drive, lean's alone (load-drives), is not the test's):
// two reads took two instants, which a frozen clock does not give. LEAN_BREAK=load-clock: the read closes the load stubs, as before
const clockRead = (t) => (t.op === 'new' && t.path === 'Date' && !(t.args ?? []).length) || (t.op === 'call' && t.path === 'Date.now');
function loadClock(loaded, trace) {
  if (broken('load-clock') || broken('w9do-load-answers')) return null;
  const all = (loaded.loadTrace ?? []).filter(clockRead), took = (loaded.loadAnswers ?? []).filter((a) => a.clock !== undefined);
  const own = trace.filter(clockRead); if (own.length !== 1 || all.length !== took.length) return null;
  return { kind: 'clock', value: CLOCK_EPOCH + took[all.indexOf(own[0])].clock }; // the k-th read took the k-th instant; a drive's read (load-drives) is not the test's
}
// (lane p-load-world, design/held-global-loads.md) a global no scope declares that the load read (a browser extension's
// `chrome`, a bundler-injected `__APP_CONFIG__`) is answered by lean's handle (loadCandidate hostGlobal, `heldGlobals`), and
// the test states the same handle before the unit's module evaluates where the runner holds no value of that name
// (new-test.mjs loadPreamble, lane hs-newunit-world). What the load asks below it (`get global:chrome.runtime.onMessage`,
// `call global:chrome.runtime.onMessage.addListener`) is then the preamble's handle's, as what it asks of a faked package
// is the package stub's: neither a closer nor an answer. A write on it (set, define, delete) and a request of any other
// global close the load stubs as before; so does a held global under node:test and mocha (no preamble: new-test.mjs loadsOf).
// LEAN_BREAK=held-global-loads: every request of a held global closes the load stubs, as before
const HELD_OPS = new Set(['get', 'call', 'new']);
function heldNavigation(t, held) {
  if (broken('held-global-loads') || !held.size || !HELD_OPS.has(t.op)) return null;
  const m = /^global:([A-Za-z_$][\w$]*)(?:$|[.#(])/.exec(t.path);
  return m && held.has(m[1]) ? m[1] : null;
}
function loadAsk(loaded, faked) {
  const linkReads = new Set(), specs = new Set(), modelled = new Set(loaded.modelled ?? []), closed = new Set(), answers = new Map(), made = [], counts = new Map(); // (lane hs-load-closers-2) `made`: the handles the load's calls and constructions of a package member answered
  const whole = (loaded.loadTrace ?? []).filter((t) => !linkerOrRunner(t, loaded)), trace = whole.filter((t) => !loadDrive(t)); // (lane w9dj) the linker's read, the runner's surface: no request of the program; (lane p-load-world) nor a load-time drive's
  // (lane p-load-world, design/load-drives.md) a handle is named by the count of every call of its path the fake answered,
  // a load-time drive's among them (`whole`), and a handle a drive made is one too: a plain value written on it is no question
  const nth = new Map(), seen = new Map(), driveMade = [];
  for (const t of whole) if (t.op === 'call' || t.op === 'new') { const n = (seen.get(`${t.op} ${t.path}`) ?? 0) + 1; seen.set(`${t.op} ${t.path}`, n); nth.set(t, n); if (loadDrive(t)) driveMade.push({ path: t.op === 'new' ? `new ${t.path}#${n}` : `${t.path}()#${n}` }); }
  const restated = (t, k) => {
    if (broken('w9do-load-answers') || t.op !== 'get') return null;
    const shown = (loaded.loadAnswers ?? []).filter((a) => a.path === t.path).map((a) => a.shown?.returns);
    if (!shown.length || shown.some((v) => JSON.stringify(v) !== JSON.stringify(shown[0]))) return null; // one value, as every read of it answered
    const v = shown[0], absent = !!v && typeof v === 'object' && Object.hasOwn(v, '$undefined');
    // a namespace read on the way to a member the load read next (`process.env` before `process.env.HOME`)
    if (v && typeof v === 'object' && Object.hasOwn(v, '$fake') && trace.slice(k + 1).some((b) => b.path.startsWith(`${t.path}.`))) return { nav: true };
    const env = /^module:process\.env\.([^.]+)$/.exec(t.path);
    if (env) return typeof v === 'string' || absent ? { kind: 'env', name: env[1], value: absent ? undefined : v } : null;
    const m = memberStub({ op: 'get', path: t.path }) ?? platformMember({ op: 'get', path: t.path }); // (lane hs-world-globals, design/hs-world-globals.md) a platform object's member typed a primitive (`navigator.userAgent`), defined on the runner's object before the import
    return m && plainValue(v) ? { kind: 'member', global: m.global, member: m.member, value: v } : null;
  };
  const clock = loadClock(loaded, trace); // (lane p-load-world) the one instant the load read of the clock, restated
  const held = new Set(loaded.heldGlobals ?? []), globals = new Set(); // (lane p-load-world, design/held-global-loads.md)
  trace.forEach((t, k) => {
    const { op, path: p } = t;
    if (clock && clockRead(t)) { answers.set('clock', clock); return; }
    if (!broken('w9ek-console-load') && consoleRequest(op, p)) return; // (lane w9ek) the console is the platform's: neither a closer nor an answer
    if (processListener(op, p)) return;
    const spec = modelled.has(p) ? null : [...faked].filter((f) => p === `module:${f}` || p.startsWith(`module:${f}.`)).sort((a, b) => b.length - a.length)[0];
    if (!spec) { // a behavioural fake answered it (a file read, the process), or no module the run linked did: a value no handle stub restates, unless the test restates the read
      const g = heldNavigation(t, held); if (g) { globals.add(g); return; } // (lane p-load-world) a global the load held a handle for: the preamble's handle
      // (m-merge-lean, design/load-builtin-answers.md) a builtin value call of the counted table (exec/load-builtins.mjs) the
      // load made: its read before the call is no question, and the call is an answer when each of its calls at load has
      // its model's plain value. LEAN_BREAK=load-builtin-answers: a closer, as before
      const lb = broken('load-builtin-answers') ? null : loadBuiltinOf(p);
      if (lb && op === 'get' && trace.slice(k + 1).some((b) => b.op === 'call' && b.path === p)) return;
      if (lb && op === 'call') {
        const shown = (loaded.loadAnswers ?? []).filter((a) => a.op === 'call' && a.path === p).map((a) => a.shown?.returns), n = trace.filter((b) => b.op === 'call' && b.path === p).length;
        if (shown.length === n && shown.every((v) => plainValue(v))) { answers.set(`builtin:${p}`, { kind: 'builtin', spec: lb.spec, member: lb.member, values: shown }); return; }
      }
      const r = restated(t, k);
      if (!r) closed.add(`${op} ${p}`); else if (!r.nav) answers.set(r.kind === 'env' ? `env:${r.name}` : `member:${r.global}.${r.member}`, r);
      return;
    }
    if (broken('w9dj-link-reads') && op === 'get' && !p.slice(`module:${spec}.`.length).includes('.') && !linkReads.has(p)) { linkReads.add(p); return; }
    const listed = op === 'keys' && !broken('hs-load-closers-2-keys') && p.startsWith(`module:${spec}.`); // (lane hs-load-closers-2, design/hs-load-closers-2-keys.md) a key listing of a member of the package: the stub's handle lists none, as lean's handle does (new-test.mjs stubbedMember)
    if (madeWrite(t, made, faked) || madeWrite(t, driveMade, faked)) return; // (lane p-load-world) a plain value written on a handle the load made: no question
    if (op !== 'get' && op !== 'call' && op !== 'new' && !listed) { closed.add(`${op} ${p}`); return; } // a write, a listing of the namespace, a fault: the stub restates no such answer
    specs.add(spec);
    // (lane hs-load-closers-2, design/hs-load-closers-2-load-made.md) a named member of the package called or constructed at
    // load answers a handle named by its count (fake.mjs: `new <path>#k`, `<path>()#k`): a value the load made, which a module
    // binding may hold (`const store = new Store()`). `atLoad`: the load itself asked something of it
    const member = p.slice(`module:${spec}.`.length);
    if ((op === 'call' || op === 'new') && p.startsWith(`module:${spec}.`) && /^[A-Za-z_$][\w$]*$/.test(member) && !broken('hs-load-closers-2-load-made')) {
      const n = broken('load-drives') ? (counts.get(`${op} ${p}`) ?? 0) + 1 : nth.get(t); counts.set(`${op} ${p}`, n); // (lane p-load-world) the fake's own count (`nth`), a drive's calls of the path counted
      const handle = op === 'new' ? `new ${p}#${n}` : `${p}()#${n}`;
      made.push({ path: handle, spec, member, ctor: op === 'new', atLoad: trace.slice(k + 1).some((b) => BELOW_HANDLE.some((x) => b.path.startsWith(`${handle}${x}`)) && !madeWrite(b, [{ path: handle }])) });
    }
  });
  const coerced = (loaded.loadCoercions ?? []).filter((c) => [...faked].some((f) => c.path === `module:${f}` || c.path.startsWith(`module:${f}.`))); // (lane m-tail-proof, design/load-coercions.md)
  return { specs: closed.size ? null : [...specs], closed: [...closed], answers: [...answers.values()], made, globals: [...globals], ...(coerced.length ? { coerced } : {}) };
}
// a value a test writes as itself: a primitive, or a list or record of them (no handle of lean's world, no function)
const BELOW_HANDLE = ['.', '(', '#', '[', '<']; // a request on a handle or below it, by its path
const plainValue = (v, d = 0) => (v === null || ['string', 'number', 'boolean'].includes(typeof v) ? true : d > 8 || typeof v !== 'object' ? false : Array.isArray(v) ? v.every((x) => plainValue(x, d + 1)) : Object.keys(v).every((k) => !k.startsWith('$') && plainValue(v[k], d + 1)));
// (lane w9do) the entry's text names the load's first request (loadReads) and, when the load stubs are closed, every
// request that closes them (rule 1). LEAN_BREAK=w9do-load-reasons: the first request only, as before
const loadNamed = (asked, ask) => (ask && !ask.specs && ask.closed.length && !broken('w9do-load-reasons') ? `${asked[0]}; the load stubs are closed by: ${ask.closed.join(', ')}` : asked[0]);
// (lane w9cq) a reach's entries with what answers them at load (the notes above), the packages each module stub exports
// and the module bindings that hold a world handle; kept beside the entries (the array is what every reader reads)
// (lane w9ds) `resume`: a walk a bound stopped with every entry so far answered; its `load` says `complete: false` until the
// writer reads it on (resumeReach), and nothing reads its notes before then
function withLoad(entries, { notes, ranOnly = null, fnOf = null, bindsOf = null, unloadedAt = null, deferredOf = null, readDeferred = null, loadSpecs, loaded, complete, resume = null, early = false }) {
  if ((broken('w9cq-load-stubs') && !early) || (!complete && !resume)) return entries;
  let held = null;
  Object.defineProperty(entries, 'load', { value: { notes, ...(ranOnly?.size ? { ranOnly } : {}), ...(fnOf?.size ? { fnOf } : {}), ...(bindsOf ? { bindsOf } : {}), ...(unloadedAt ? { unloadedAt } : {}), loadSpecs, links: loaded.links ?? new Map(), get held() { held ??= loaded.held ? loaded.held() : new Map(); return held; }, complete, resume, ...(early ? { early: true } : {}), fakes: [...(loaded.fakes ?? [])] }, enumerable: false }); // (lane w9ek rule 2) `fakes`: the packages the load linked as fakes, read by new-test.mjs worldOf
  if (deferredOf) Object.defineProperties(entries.load, { deferred: { get: deferredOf, enumerable: true }, readDeferred: { value: readDeferred, enumerable: false } }); // (design/unloaded-owners.md) read after the resume
  return entries;
}
// (lane w9ds) a reach read whole: at once, or by resuming the walk once (the outcome kept on the reach, so every case of the
// unit shares one walk). `over`: the writer's bound, read before each owner the resumed walk reads
export function resumeReach(load, over) {
  if (!load) return false;
  if (load.complete === undefined || load.complete) return true; // a reach before this lane's field, or one read whole at once
  if (!load.resume) return false;
  const r = load.resume; load.resume = null; load.complete = !!r(over);
  return load.complete;
}
// (design/joined-places.md) the places of each entry of two reaches: a place either side noted
const joinedPlaces = (x, y) => { const out = new Map(); for (const m of [x, y]) for (const [e, ps] of m ?? []) out.set(e, new Set([...(out.get(e) ?? []), ...ps])); return out; };
// (lane w9cq) two reaches joined (a member's and its constructor's): the entries of both, each note kept
export function joinWorld(a, b) {
  const out = [...new Set([...a, ...b])];
  const joinedBy = () => (a.closedBy || b.closedBy ? [...new Set([...(a.closedBy ?? []), ...(b.closedBy ?? [])])] : undefined);
  if (!broken('w9ei-resume-closers')) Object.defineProperty(out, 'closedBy', { get: joinedBy, enumerable: false }); // (lane w9ei) each side's closers read after its resume
  else if (a.closedBy || b.closedBy) Object.defineProperty(out, 'closedBy', { value: joinedBy(), enumerable: false }); // (lane w9do)
  if (!a.load || !b.load) return out;
  const join = () => { const notes = new Map(a.load.notes); for (const [k, v] of b.load.notes) notes.set(k, notes.has(k) && notes.get(k) && v ? [...new Set([...notes.get(k), ...v])] : notes.has(k) ? null : v); return notes; };
  // (lane w9ds) a resumable side: the joined reach is complete when both are, its notes joined again after the resume
  const load = { notes: join(), loadSpecs: a.load.loadSpecs, links: a.load.links, get held() { return a.load.held; } };
  // (design/joined-places.md) each entry's places (fnOf) and those in unloaded files (unloadedAt), both sides', read when
  // the writer reads them (after a resume too), so new-test.mjs neverRan judges a member's entries as it judges a lone
  // unit's. LEAN_BREAK=joined-places: the joined reach has none, so every entry of it keeps its stop, as before
  Object.defineProperty(load, 'deferred', { get: () => [...new Set([...(a.load.deferred ?? []), ...(b.load.deferred ?? [])])], enumerable: true }); // (design/unloaded-owners.md) the files either side's resumed walk set aside
  load.readDeferred = (over) => { const ok = [a, b].map((x) => (x.load.readDeferred ? x.load.readDeferred(over) : true)).every(Boolean); load.notes = join(); out.length = 0; out.push(...new Set([...a, ...b])); return ok; };
  if (a.load.bindsOf || b.load.bindsOf) Object.defineProperty(load, 'bindsOf', { get: () => new Map([...(a.load.bindsOf ?? []), ...(b.load.bindsOf ?? [])]), enumerable: true }); // (load-binding-readers) the bindings each side's entries sit at
  if (!broken('joined-places')) Object.defineProperties(load, { fnOf: { get: () => joinedPlaces(a.load.fnOf, b.load.fnOf), enumerable: true }, unloadedAt: { get: () => new Set([...(a.load.unloadedAt ?? []), ...(b.load.unloadedAt ?? [])]), enumerable: true } });
  // (lane w9dy2) a side stopped before its first entries: both read on, the joined entries read again in place
  if (a.load.complete === false || b.load.complete === false) Object.assign(load, { complete: false, ...(a.load.early || b.load.early ? { early: true } : {}), resume: (over) => { const ok = [resumeReach(a.load, over), resumeReach(b.load, over)].every(Boolean); load.notes = join(); out.length = 0; out.push(...new Set([...a, ...b])); return ok; } });
  Object.defineProperty(out, 'load', { value: load, enumerable: false }); // never a spread: `held` reads the graph's exports, only when a handle is bound
  return out;
}
// whether the module graph holds a world value a program could read without a trap. A package lean fakes is linked as a
// handle, and a handle's truth, type or identity is read with no trap, so no trace sees it. The link is harmless when
// every use of every binding the package reaches traps: its imports, and the module constants initialised from them
// (the bindings it taints), are used only as a callee, the object of a member read, the target of `new` or a tag, each
// a trace entry when it runs. Any other use, a re-export of one, a top-level statement other than a declaration that
// names one, or a dynamic import of the package keeps the graph a world graph. Loading asks nothing but the linker's reads:
// a value the world answered at load (through a helper, a clock read, a random read) may be kept where no trap guards it.
// LEAN_BREAK=closed-call switches the whole check off (new-unit.mjs)
// (lane hs-newunit-world4, design/hs-newunit-world4.md) in a test file (`runner`: the runners' modules), a package binding
// handed as the class a throw or instance matcher reads (`toThrow(C)`, `toThrowError(C)`, `toBeInstanceOf(C)`, `expect.any(C)`,
// `assert.throws(fn, C)`, `assert.rejects(p, C)`) is read by the runner model through lean's fake by its path (new-tests.mjs
// madeBy: an instance lean made by `new` of it is of it), no request and no value of the world: a repository test with the
// package installed reads the package's class there. LEAN_BREAK=hs-newunit-world4-class-operand: a read without a trap, as before
// (lane hs-newunit-world4) the decorators of an emitted `__decorate([d1, d2], target, ...)` call: lean's __decorate applies
// them and keeps what the program wrote (loadReads decoratorEntry), so a package binding among them names no world value
// the program holds. LEAN_BREAK=hs-newunit-world4-decorators: a mention as any other
const decoratorList = (n) => decoratorList.on && ts.isArrayLiteralExpression(n) && !!n.parent && ts.isCallExpression(n.parent) && n.parent.arguments[0] === n && ts.isIdentifier(n.parent.expression) && n.parent.expression.text === EMIT_HELPERS.decorate;
Object.defineProperty(decoratorList, 'on', { get: () => !broken('hs-newunit-world4-decorators') });
const CLASS_MATCHERS = new Set(['toThrow', 'toThrowError', 'toBeInstanceOf']);
const classOperand = (n) => {
  if (broken('hs-newunit-world4-class-operand')) return false;
  const p = n.parent; if (!p || !ts.isCallExpression(p) || !ts.isPropertyAccessExpression(p.expression)) return false;
  const m = p.expression.name.text, at = p.arguments.indexOf(n);
  if (CLASS_MATCHERS.has(m) || (m === ASSERT_API.classAny && ts.isIdentifier(p.expression.expression) && p.expression.expression.text === ASSERT_API.expectGlobal)) return at === 0 && p.arguments.length === 1;
  return ASSERT_API.classSecond.includes(m) && at === 1;
};
// (lane hs-newunit-world4, design/hs-newunit-world4.md) the fake classes a class of the graph extends (`class E extends
// UserError`, `extends pkg_1.Base` in emitted CommonJS), by their paths (`module:<pkg>.<Class>`): the engine reads the
// heritage's `prototype` once at load (a recorded request whose answer becomes the prototype's parent), and every later read
// through the chain (an inherited member, `super(...)`, a static) is a trap of the fake, recorded when it runs. So that read
// holds no world value the program reads untrapped, and the class is the program's own binding (its heritage alone names
// the package: no top-level mention, no taint). LEAN_BREAK=hs-newunit-world4-heritage: a load request and a mention, as before
function heritagePaths(loaded, sources, faked) {
  const paths = new Set(); if (broken('hs-newunit-world4-heritage')) return paths;
  for (const abs of loaded.graph ?? []) {
    const sf = sources.get(abs)?.sf; if (!sf) continue;
    const named = new Map(), spaces = new Map();
    for (const st of sf.statements) {
      if (ts.isImportDeclaration(st) && ts.isStringLiteralLike(st.moduleSpecifier) && faked.has(st.moduleSpecifier.text) && st.importClause && !st.importClause.isTypeOnly) {
        const spec = st.moduleSpecifier.text, nb = st.importClause.namedBindings;
        if (nb && ts.isNamedImports(nb)) for (const el of nb.elements) if (!el.isTypeOnly) named.set(el.name.text, `module:${spec}.${(el.propertyName ?? el.name).text}`);
        if (nb && ts.isNamespaceImport(nb)) spaces.set(nb.name.text, `module:${spec}`);
      }
      if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) { const i = d.initializer; if (ts.isIdentifier(d.name) && i && ts.isCallExpression(i) && ts.isIdentifier(i.expression) && i.expression.text === 'require' && i.arguments.length === 1 && ts.isStringLiteralLike(i.arguments[0]) && faked.has(i.arguments[0].text)) spaces.set(d.name.text, `module:${i.arguments[0].text}`); }
    }
    const w = (n) => {
      if (ts.isHeritageClause(n) && n.token === ts.SyntaxKind.ExtendsKeyword) for (const t of n.types) { const e = t.expression; const at = ts.isIdentifier(e) ? named.get(e.text) : ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.expression) && spaces.has(e.expression.text) ? `${spaces.get(e.expression.text)}.${e.name.text}` : null; if (at) { paths.add(at); (paths.nodes ??= new Set()).add(e); } }
      ts.forEachChild(n, w);
    };
    w(sf);
  }
  return paths;
}
function graphWorld(loaded, sources, runner = new Set()) {
  const faked = new Set(loaded.fakes.filter((f) => !runner.has(f)));
  const heritage = heritagePaths(loaded, sources, faked);
  const heritageUse = (n) => !!heritage.nodes && (heritage.nodes.has(n) || (!!n.parent && heritage.nodes.has(n.parent) && ts.isPropertyAccessExpression(n.parent) && n.parent.expression === n));
  // what loading asked the world may be kept anywhere (a constant built through a helper)
  const out = loadReads(loaded, faked, heritage);
  for (const abs of loaded.graph ?? []) {
    const sf = sources.get(abs)?.sf; if (!sf) continue;
    const where = path.basename(abs);
    const declared = new Set(), named = new Set();
    const tainted = new Set();
    const fakedSpecifier = (n) => n && ts.isStringLiteralLike(n) && faked.has(n.text);
    for (const st of sf.statements) {
      if (ts.isImportDeclaration(st) && fakedSpecifier(st.moduleSpecifier) && st.importClause) {
        const own = (name) => builtinItself(st.moduleSpecifier.text) && pureMember(st.moduleSpecifier.text, name); // (lane hs-builtin-class) Node's own value: no handle
        const c = st.importClause; if (c.name && !own('default')) tainted.add(c.name.text);
        const nb = c.namedBindings; if (nb && ts.isNamespaceImport(nb) && !own('default')) tainted.add(nb.name.text); if (nb && ts.isNamedImports(nb)) for (const el of nb.elements) if (!own((el.propertyName ?? el.name).text)) tainted.add(el.name.text);
      }
      if (ts.isExportDeclaration(st) && fakedSpecifier(st.moduleSpecifier)) out.push(`re-exports ${st.moduleSpecifier.text} (${where})`);
    }
    const mentions = (node) => { let hit = false; const w = (n) => { if (hit) return; if (decoratorList(n)) return; if (ts.isIdentifier(n) && tainted.has(n.text) && !(runner.size && classOperand(n)) && !heritageUse(n)) hit = true; else ts.forEachChild(n, w); }; if (node) w(node); return hit; };
    // (lane hs-newunit-world4) a decorated class is emitted as `let C = class C { ... }`: its body runs when called, as a class
    // declaration's (skipped below), so only its heritage taints the binding
    // (lane h28-newfile, design/script-runtime-global.md rule 2) a function's body runs when it is called, as a function
    // declaration's: an initialiser that is a function taints nothing. LEAN_BREAK=function-constant-body: its body taints
    const fnValue = (e) => { let x = e; while (x && (ts.isParenthesizedExpression(x) || ts.isAsExpression(x) || ts.isSatisfiesExpression?.(x) || ts.isNonNullExpression(x))) x = x.expression; return !!x && (ts.isArrowFunction(x) || ts.isFunctionExpression(x)); };
    const initMentions = (e) => (!broken('function-constant-body') && fnValue(e) ? false : decoratorList.on && e && ts.isClassExpression(e) ? !!e.heritageClauses?.some((h) => mentions(h)) : mentions(e));
    if (tainted.size) for (let grew = true; grew;) { grew = false; for (const st of sf.statements) if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name) && !tainted.has(d.name.text) && initMentions(d.initializer)) { tainted.add(d.name.text); grew = true; } }
    // a binding the package reaches, exported, is read by its importers, whose uses this file's walk does not see
    if (tainted.size) for (const st of sf.statements) {
      const exported = !!st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
      if (exported && ts.isVariableStatement(st) && st.declarationList.declarations.some((d) => ts.isIdentifier(d.name) && tainted.has(d.name.text))) out.push(`exports a package binding (${where})`);
      if ((ts.isExportDeclaration(st) && !st.moduleSpecifier && st.exportClause && ts.isNamedExports(st.exportClause) && st.exportClause.elements.some((el) => tainted.has((el.propertyName ?? el.name).text))) || (ts.isExportAssignment(st) && mentions(st.expression))) out.push(`exports a package binding (${where})`);
    }
    if (tainted.size) for (const st of sf.statements) {
      if (ts.isImportDeclaration(st) || ts.isFunctionDeclaration(st) || ts.isVariableStatement(st) || ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st)) continue;
      if (ts.isClassDeclaration(st) && !st.heritageClauses?.some((h) => mentions(h))) continue; // a class body runs when called; its heritage when it loads
      if (mentions(st)) out.push(`a top-level statement names a package binding (${where}:${sf.getLineAndCharacterOfPosition(st.getStart(sf)).line + 1})`);
    }
    const walk = (n) => {
      if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword && (!n.arguments.length || !ts.isStringLiteralLike(n.arguments[0]) || faked.has(n.arguments[0].text))) out.push(`imports a package dynamically (${where})`);
      if (ts.isIdentifier(n)) {
        const p = n.parent;
        const isName = p && ((ts.isPropertyAccessExpression(p) && p.name === n) || (ts.isPropertyAssignment(p) && p.name === n) || ts.isPropertyDeclaration(p) || ts.isMethodDeclaration(p) || ts.isImportSpecifier(p) || ts.isImportClause(p) || ts.isNamespaceImport(p) || (ts.isExportSpecifier(p) && p.propertyName === n && false));
        const binds = p && (ts.isVariableDeclaration(p) || ts.isParameter(p) || ts.isFunctionDeclaration(p) || ts.isClassDeclaration(p) || ts.isBindingElement(p)) && p.name === n;
        if (binds) declared.add(n.text);
        else if (!isName && worldGlobal(n.text) && !envRead(n) && !platformTrap(n)) named.add(n.text);
        if (!isName && !binds && tainted.has(n.text)) {
          const traps = (ts.isCallExpression(p) && p.expression === n) || (ts.isPropertyAccessExpression(p) && p.expression === n) || (ts.isElementAccessExpression(p) && p.expression === n) || (ts.isNewExpression(p) && p.expression === n) || (ts.isTaggedTemplateExpression(p) && p.tag === n);
          const initialiser = ts.isVariableDeclaration(p) && p.initializer === n && ts.isVariableStatement(p.parent?.parent) && p.parent.parent.parent === sf; // a module constant that is the binding itself: tainted in turn, its own uses read
          if (!traps && !initialiser && !(runner.size && classOperand(n)) && !heritageUse(n)) out.push(`a package binding \`${n.text}\` is read without a trap (${where}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1})`);
        }
      }
      ts.forEachChild(n, walk);
    };
    walk(sf);
    for (const g of named) if (!declared.has(g)) out.push(`names ${g} (${where})`);
  }
  return [...new Set(out)];
}
// a message with what it quotes and its numbers taken out: `Unexpected token 'x', "x..." is not valid JSON` is one template
const template = (m) => String(m).replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`/g, '<q>').replace(/-?\d+(?:\.\d+)?/g, '<n>');
// a message with the input's own text taken out (`cannot plan this statement: <the input>` is one outcome over its inputs)
function withoutInputs(m, inputs) {
  let out = String(m); const seen = new Set();
  const strings = (v, d = 0) => { if (typeof v === 'string') { if (v.trim().length >= 1) seen.add(v); } else if (v && typeof v === 'object' && d < 3 && !v.__isFake) { try { for (const x of Array.isArray(v) ? v.slice(0, 20) : Object.values(v).slice(0, 20)) strings(x, d + 1); } catch { /* none */ } } };
  for (const x of inputs) strings(x);
  for (const x of [...seen].sort((a, b) => b.length - a.length)) out = out.replace(new RegExp(`(?<![\\w$])${x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w$])`, 'g'), '<in>'); // where it stands as a token
  return out.replace(/:\s*$/, ': <in>');
}
const rawMessage = (e) => { try { return e && typeof e === 'object' && typeof e.message === 'string' ? e.message : null; } catch { return null; } };
// a thrown value as a record names it: an error by its name and message (lean's own paths rendered as tokens), else rendered
function thrownText(raw, rendered) {
  try { if (raw && typeof raw === 'object' && typeof raw.message === 'string') return { name: String(raw.name ?? 'Error'), message: render(raw.message.slice(0, 300)) }; } catch { /* a value that refuses its members */ }
  return { value: rendered };
}
// a ReferenceError naming a global Node holds: the sandbox lacks it (a gap of lean's world, never the unit's fault)
function platformGap(thrown) {
  if (broken('platform-gap')) return null;
  // (lane w9k) any name: one Node holds, or one the build or the host defines (React's `__DEV__`); a misspelt binding is
  // the compiler's to name. LEAN_BREAK=undefined-global reads only the names Node holds
  try { const m = thrown && thrown.name === 'ReferenceError' && /^([A-Za-z_$][\w$]*) is not defined$/.exec(String(thrown.message)); return m && (m[1] in globalThis || !broken('undefined-global')) ? m[1] : null; } catch { return null; }
}
// an error the unit's own code built (`new Error(m)`, a class extending one: fake.mjs programConstructor), else one the
// engine raised (a property of undefined, an unknown encoding, an invalid date)
const builtBy = (thrown) => { try { return thrown && typeof thrown === 'object' && programBuilt.has(thrown) ? 'program' : 'engine'; } catch { return 'engine'; } };
const holdsElement = (v, d = 0) => { if (!v || typeof v !== 'object' || d > 3) return false; try { if (Object.hasOwn(v, '$el')) return true; return Array.isArray(v) ? v.some((x) => holdsElement(x, d + 1)) : false; } catch { return true; } };

// every unit of one file in one child (the census's new-unit pass, exec/new-census.mjs; the bench's development facts):
// the file's program is read once, and each unit's result is a line of its own as it ends, so a child stopped at its
// bound keeps the units it finished. The child's bound is the unit's own bound (newUnitSeconds) once per unit it is
// given, plus the file's load: a unit gets the allowance it has in a child of its own, however wide the file (a fixed
// 300 s cut a unit of a 30-unit file). A caller may still name a shorter `seconds`
export const newFileSeconds = (opts) => opts.seconds ?? Math.ceil(opts.units.length * newUnitSeconds(opts) + 60);
export function runNewFile(opts) {
  const { candidate, units } = opts;
  const seconds = newFileSeconds(opts);
  const box = workerSandbox(opts);
  const done = new Map();
  // a child that dies (out of memory on a drawn size, past its bound) is resumed past the unit it was running: that unit
  // is harness coverage with the child's end, the units after it run in a fresh child
  for (let left = units.filter((u) => !done.has(u)); left.length; left = units.filter((u) => !done.has(u))) {
    const child = spawnSync(process.execPath, [...workerFlagsFrom(box.flags), ...closedFlags(), '--experimental-vm-modules', here, JSON.stringify({ ...opts, units: left, sandboxList: undefined, batch: true, ...(box.spawn ? { sandboxSpawn: box.spawn } : {}) })], { encoding: 'utf8', env: workerEnv(), timeout: seconds * 1000, maxBuffer: 64 * 1024 * 1024 });
    for (const line of (child.stdout ?? '').split('\n')) { if (!line.trim()) continue; try { const r = JSON.parse(line); if (r && r.unit && left.includes(r.unit)) done.set(r.unit, r); } catch { /* a line the stop cut */ } }
    const next = left.find((u) => !done.has(u));
    if (!next) break;
    const tail = (child.stderr ?? '').split('\n').filter((l) => l.trim() && !/ExperimentalWarning|trace-warnings/.test(l));
    const why = child.error?.code === 'ETIMEDOUT' ? `the file's child passed its bound of ${seconds} s` : `the file's child ended (${child.status ?? child.signal})${tail.find((l) => /FATAL ERROR/.test(l)) ? ': ' + tail.find((l) => /FATAL ERROR/.test(l)).trim() : ''}`;
    done.set(next, { candidateOnly: true, unit: next, file: candidate, verdict: 'ASK', loaded: false, inputs: 0, reason: `harness: ${why}`, records: [{ kind: 'new:coverage', phase: 'harness', reason: why }] });
  }
  return units.map((unit) => done.get(unit));
}

if (isEntry(import.meta.url)) {
  scrubEnv(); absentOutsideReads(); runnerProfile();
  const opts = JSON.parse(process.argv[2]);
  if (!opts.batch) {
    const r = realmRefused(opts) ?? realmResult(await inUnitRun(() => runNew(opts))); // (m-hard-ask) the realm's account; the run is the unit's: its late errors are records (run.mjs inUnitRun)
    // (lane r3-late, design/late-after-run.md) an error that escapes after the run is the unit's, named in its result; the
    // child prints its result and ends as it would have (LEAN_WORKER_CRASH_TEST=late-rejection: one such rejection, as
    // exec/worker.mjs makes it)
    if (process.env.LEAN_WORKER_CRASH_TEST === 'late-rejection') Promise.reject(new Error('the worker crash test: a rejection after the run'));
    await new Promise((res) => setImmediate(res));
    const late = takeAfterRunErrors();
    console.log(JSON.stringify(late.length && r && typeof r === 'object' ? { ...r, bound: { ...(r.bound ?? {}), lateAfterRun: late } } : r));
  }
  else {
    let loaded = null; try { loaded = loadProgram(opts.candidate, { project: opts.project ?? true }); } catch { /* each unit says so */ }
    for (const unit of opts.units) { if (realmDirty()) break; /* (m-hard-ask, design/realm-guard.md) a changed child runs no further unit: the parent resumes the rest in a fresh child */ let r; try { r = realmRefused({ unit }) ?? realmResult(await inUnitRun(() => runNew({ ...opts, unit, units: undefined, batch: undefined, ...(loaded ? { loaded } : {}) }))); } catch (e) { r = { candidateOnly: true, unit, file: opts.candidate, verdict: 'ASK', reason: `harness: ${String(e?.message ?? e).slice(0, 200)}`, records: [{ kind: 'new:coverage', phase: 'harness', reason: String(e?.message ?? e).slice(0, 200) }] }; } process.stdout.write(JSON.stringify({ ...r, unit }) + '\n'); }
  }
}

// (lane hs-pre-unit, design/hs-pre-unit.md) what a file reads of a module it imports dynamically, read once per parsed
// file and specifier (dynamicReadsOnce walks the whole file): the loader links the same parsed files on every load of a
// unit's run (one load per case, per mutant, per search step), and each link of each import walked the referencing file
// again (CloudSessionManager.send's writer: 20 of its 48 busy seconds). A pure reading of the file's text; each caller
// gets its own copy. A function's own map: this file's main block (above) runs before a const here is set.
// LEAN_BREAK=hs-pre-dynamic-reads: walked at each link, as before. Exported for tests/hs-pre-unit.mjs (`walks`: the walks so far)
export function dynamicReads(sf, specifier) {
  if (broken('hs-pre-dynamic-reads')) return dynamicReadsOnce(sf, specifier);
  const byFile = (dynamicReads.memo ??= new WeakMap());
  let bySpecifier = byFile.get(sf); if (!bySpecifier) byFile.set(sf, bySpecifier = new Map());
  if (!bySpecifier.has(specifier)) bySpecifier.set(specifier, dynamicReadsOnce(sf, specifier));
  const r = bySpecifier.get(specifier);
  return { names: [...r.names], spaces: new Set(r.spaces), open: r.open };
}
// (lane hs-pre-unit, design/hs-pre-unit.md) a compiled module's V8 code cache: the loader makes a module of the same
// emitted text in a fresh context on every load of a unit's run (one per case, per mutant, per search step), and V8 parsed
// and compiled it again each time (CloudSessionManager.send's writer: the module constructor 7.4 s of its 48 busy s). The
// first load's module gives its code cache (createCachedData), the later ones hand it to V8 (cachedData), which checks it
// against the text and compiles afresh where it does not fit (cachedDataRejected): what the module does is the same.
// LEAN_BREAK=hs-pre-code-cache: compiled at each load, as before
function codeCacheOf(compiled) { return compiled.codeCache && !broken('hs-pre-code-cache') ? { cachedData: compiled.codeCache } : {}; }
function keepCodeCache(compiled, mod) {
  if (compiled.codeCache !== undefined || broken('hs-pre-code-cache')) return;
  try { compiled.codeCache = mod.createCachedData(); } catch { compiled.codeCache = false; }
  keepCodeCache.made = (keepCodeCache.made ?? 0) + 1; // the caches made in this process (a function's own count: the main block above runs first)
}
export function codeCachesMade() { return keepCodeCache.made ?? 0; } // exported for tests/hs-pre-unit.mjs
