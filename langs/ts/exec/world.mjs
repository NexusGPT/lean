// One model of a value from the outside world (design/w9cs-world-model.md, lane w9cs).
//
// A world value is one kind of thing wherever lean meets it: `{ kind, name, at, answer }`. Its PROVENANCE (`kind`,
// `name`) is decided by a declaration or a resolution, never by a list of a repository's names:
//   global   `host`      a name the sandbox answers with a model of its own (process, console, fetch, the clock, the
//                        storage, the platform's objects): HOST_ROWS, the sandbox's own table
//            `intrinsic` the language's own (Object, Promise, Math): no world value
//            `platform`  a host object TypeScript's lib.dom.d.ts declares and Node lacks (fakes/web/platform.mjs, w9co)
//            `absent`    a name a default lib declares that the sandbox leaves undefined on purpose (design/lib-globals.md)
//            `bridge`    a name no default lib declares: an app's bridge, a build define, a host's own (exec/bridge.mjs)
//            `bootstrap` a name the repository declares and one pure file of it defines (exec/repo-map.mjs, w9cp)
//            `loader`    the module wrapper's own: __dirname, __filename, require, module, exports
//            `test-runner` describe, it, vi: a test module, which the model leaves to the runner
//   module   `builtin` (node:*), `package` (a manifest declares it), `undeclared` (no manifest does: a host runtime's
//            `bun`, `vscode`, or a package the checkout lacks), `generated` (a path of the repository a build writes and
//            the checkout lacks), `asset` (css, svg), `mapped` (the repository's own map, w9cp), `missing` (a relative
//            file the checkout lacks that no build writes: the repository's own linkage, the one kind lean refuses)
// `at` is `load` (the module graph's evaluation) or `run` (the unit's call). The ANSWER is what lean hands the program:
// `model`, `typed`, `handle`, `repository`, `absent`, or `refuse` with a reason that names the kind.
//
// The rule set, one function per consumer, all reading these rows:
//   the loader   lackingKind: every kind but `missing` is answered (a handle for a module the checkout lacks, the fake
//                `global:<name>` for a free name), never a load failure (new-unit.mjs loadCandidate; run.mjs already did)
//   the reach    trapAnswered: a naming of a world global through a trap (a member read, a call, `new`, a tag) is a
//                request the run records, no stop; a use that holds the value is the stop (new-unit.mjs unitWorld)
//   the writer   memberStub: a member of a host global read or called is restated by its value or a spy (new-test.mjs)
//   the record   noteWorld / worldRows: every world value a run met, by kind, name, at and answer, so the census after any
//                change is read from lean's own records by kind (new:world on a NEW row)
// LEAN_BREAK=w9cs-world-loader: the new-unit loader fails as before on every kind; LEAN_BREAK=w9cs-world-trap: every naming
// of a host global is a stop; LEAN_BREAK=w9cs-world-member: no member stub; LEAN_BREAK=w9cs-world-record: no rows.
import { isComponent } from '../components.mjs';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { isBuiltin } from 'node:module';
import { libGlobalNames, isBridgeName, BRIDGE_DENY } from './bridge.mjs';
import { platformNames } from './fakes/web/platform.mjs';
import { MODELLED, memberOf } from './fakes/index.mjs';
import { broken } from '../break.mjs';

// ----- the sandbox's own table: the globals it answers with a model (exec/run.mjs sandbox, exec/fakes/web) -----
// name -> the model that answers it, and the stub a proposed test states a member of it with: `member` (a member read
// is set to its value, a call is spied: new-test.mjs memberStub), `global` (the global itself is stubbed by name: a call),
// `output` (a console line the test lets print, new-test.mjs isOutput: never a member stub), `clock`, `random`, `timer`,
// `storage`, `object` (the global object by its names: exec/bridge.mjs). (lane w9dr) `answers`: a row whose model is the
// realm's own object with named members overridden (exec/run.mjs sandbox: Math with `random`, Date with `now`, its
// construction and its call) lists the members the model answers; every other member (Math.PI, Math.floor, Date.UTC)
// is the realm's own, handed on untouched (realmMember). A row without `answers` is the world's whole
export const HOST_ROWS = {
  // holds (lane m-hard-ask-world-holds): what a member's members can be; `env`: each environment value is text or absent
  process: { model: 'process', stub: 'member', holds: { env: 'text-or-absent' } }, console: { model: 'console', stub: 'output' }, crypto: { model: 'crypto', stub: 'member' },
  performance: { model: 'clock', stub: 'member' }, Date: { model: 'clock', stub: 'clock', answers: ['now'] }, Math: { model: 'random', stub: 'random', answers: ['random'] },
  fetch: { model: 'network', stub: 'global' },
  setTimeout: { model: 'timer', stub: null }, setInterval: { model: 'timer', stub: null }, setImmediate: { model: 'timer', stub: null }, requestAnimationFrame: { model: 'timer', stub: null }, requestIdleCallback: { model: 'timer', stub: null }, queueMicrotask: { model: 'timer', stub: null },
  localStorage: { model: 'storage', stub: null, write: 'setItem' }, sessionStorage: { model: 'storage', stub: null, write: 'setItem' },
  AbortSignal: { model: 'timer', stub: null },
  window: { model: 'object', stub: null }, globalThis: { model: 'object', stub: null }, global: { model: 'object', stub: null }, self: { model: 'object', stub: null },
};
// (lane m-hard-ask-world-holds, design/world-holds.md) whether a world path's value is one its host row holds: a path
// `module:<host>.<member>.<key>` (or `module:node:<host>[.default].<member>.<key>`) of a row with `holds[<member>]`
// takes only such values (`text-or-absent`: a string or undefined); any other path holds anything (true)
const HOLDS = { 'text-or-absent': (v) => typeof v === 'string' || v === undefined };
export function hostHolds(p, v) {
  const m = /^module:(?:node:)?([A-Za-z_$][\w$]*)(?:\.default)?\.([A-Za-z_$][\w$]*)\.([^.()#[\]]+)$/.exec(String(p));
  if (!m || !Object.hasOwn(HOST_ROWS, m[1]) || !isBuiltin(m[1])) return true;
  const kind = HOST_ROWS[m[1]].holds?.[m[2]];
  return !kind || HOLDS[kind](v);
}
export const LOADER_NAMES = new Set(['__dirname', '__filename', 'require', 'module', 'exports']);
export const TEST_RUNNER_NAMES = new Set(['describe', 'it', 'test', 'expect', 'jest', 'vi', 'beforeEach', 'afterEach', 'beforeAll', 'afterAll', 'suite', 'QUnit', 'mocha']);
let intrinsicNames = null;
const intrinsics = () => (intrinsicNames ??= new Set([...Object.getOwnPropertyNames(vm.runInNewContext('globalThis')), 'undefined', 'arguments', 'NaN', 'Infinity']));
// the names one built sandbox holds (exec/run.mjs sandbox: Node's own classes it hands on, the web fakes, the platform
// set), registered by the first loader that builds one; a name Node holds that the sandbox does not is a host name
// the sandbox leaves absent (design/lib-globals.md), not a world value
let sandboxNames = null;
export function registerSandbox(ctx) { if (!sandboxNames && ctx) { try { sandboxNames = new Set(Object.getOwnPropertyNames(vm.runInContext('globalThis', ctx))); } catch { /* no context */ } } }

// the provenance kind of a global name (see the head of this file); `defines(name)` tells whether the repository
// declares and defines it (exec/repo-map.mjs definingFile), when the caller holds a project
export function globalKind(name, { defines = null } = {}) {
  if (typeof name !== 'string' || !/^[A-Za-z_$][\w$]*$/.test(name)) return null;
  if (LOADER_NAMES.has(name)) return 'loader';
  if (TEST_RUNNER_NAMES.has(name)) return 'test-runner';
  if (Object.hasOwn(HOST_ROWS, name)) return 'host';
  if (intrinsics().has(name)) return 'intrinsic';
  if (defines && defines(name)) return 'bootstrap';
  if (platformNames().has(name)) return platformNames().get(name).kind === 'object' ? 'platform' : 'intrinsic'; // a host class is a real constructor of the program's realm: a value, no request (w9co)
  if (sandboxNames ? sandboxNames.has(name) : name in globalThis) return 'intrinsic'; // Node's own (Buffer, URL, TextEncoder, Event): the sandbox hands the host's, pure of the world
  if (BRIDGE_DENY.has(name)) return 'absent';
  if (libGlobalNames().has(name)) return 'absent';
  if (isBridgeName(name)) return 'bridge';
  return null;
}
// (lane w9dr, design/w9dr-realm-members.md) a member of a host global its row's model does not answer (HOST_ROWS
// `answers`): the realm's own value (Math.PI, Math.floor, Date.UTC), no request of the world, so a value made from it
// is the program's own. A read of the global itself, held or called, stays the world's. LEAN_BREAK=w9dr-realm-members:
// every member of a host global is the world's, as before
export const realmMember = (name, member) => !broken('w9dr-realm-members') && typeof member === 'string' && Object.hasOwn(HOST_ROWS, name) && Array.isArray(HOST_ROWS[name].answers) && !HOST_ROWS[name].answers.includes(member);
// a world global the run answers: a naming of it through a trap is a request the run records (the reach's rule 3)
export const isWorldGlobal = (name) => { const k = globalKind(name); return k === 'host' || k === 'platform' || k === 'loader'; }; // the loader's names hold lean's own place: a value no test restates. A bridge name read in a unit is not a stop: at run it is the platform's gap (new-unit.mjs platformGap), answered by presence in the pair path; a module constant made from one at load is tainted by its kind (new-unit.mjs taintedNames)
export const trapAnswered = (name) => !broken('w9cs-world-trap') && isWorldGlobal(name);
// a free name at load the loader answers (the fake `global:<name>`, or the repository's own definition): a bridge name,
// a platform name the sandbox lacks on this input, a bootstrap name; never the wrapper's, the runner's or a lib name the
// sandbox leaves absent on purpose
export function freeNameAnswered(name, opts = {}) {
  if (broken('w9cs-world-loader')) return false;
  const k = globalKind(name, opts);
  return k === 'bridge' || k === 'bootstrap' || k === 'platform';
}

// ----- the modules -----
// (lane hs-components) a component (components.mjs) is its importer's world as an asset is: its own behaviour is its own
// unit; the importer's observation is what it hands the component (the props, the slots)
export const assetModule = (file) => /\.(css|scss|sass|less|svg|png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|md|txt|html|wasm)(\?.*)?$/i.test(file) || isComponent(String(file).replace(/\?.*$/, ''));
export const generatedOutput = (file) => /(?:^|[/\\])(?:__generated__|generated|dist|build)(?:[/\\]|$)|\.(?:generated|bundle)(?:\.[^/\\]+)?$/i.test(file);
export const installedPath = (file) => /(?:^|[/\\])node_modules(?:[/\\]|$)/.test(file);
// (lane hs-cov-load, design/hs-cov-load.md rule G) a path the repository's own `.gitignore` files exclude: what a build
// step writes (a generated client, a compiled schema) and the checkout never holds, by the repository's own statement,
// not by a folder's name. Git's rules: the files from the repository's root (a folder holding `.git`, or a lean source
// snapshot's root, marked `.lean-snapshot` by ci/supervise.mjs materializeSources) down to the path's folder, each pattern against the path from
// its own folder (one with a `/` before its end anchored there, one without against any name), the last match deciding,
// `!` re-including, a trailing `/` matching folders only, and nothing re-included below an excluded folder. No root found:
// nothing is said to be ignored. LEAN_BREAK=hs-ignored-output: never
const ignoreFiles = new Map(); // folder -> its patterns
function ignorePatterns(dir) {
  if (ignoreFiles.has(dir)) return ignoreFiles.get(dir);
  let text = ''; try { text = fs.readFileSync(path.join(dir, '.gitignore'), 'utf8'); } catch { /* none */ }
  const out = [];
  for (let line of text.split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue;
    line = line.replace(/(?<!\\)\s+$/, '');
    const neg = line.startsWith('!'); if (neg) line = line.slice(1);
    if (line.startsWith('\\')) line = line.slice(1);
    const dirOnly = line.endsWith('/'); if (dirOnly) line = line.replace(/\/+$/, '');
    if (!line) continue;
    const anchored = line.includes('/'); if (line.startsWith('/')) line = line.slice(1);
    let re = '';
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '*' && line[i + 1] === '*') { if (line[i + 2] === '/') { re += '(?:.*/)?'; i += 2; } else { re += '.*'; i += 1; } }
      else if (c === '*') re += '[^/]*';
      else if (c === '?') re += '[^/]';
      else if (c === '[') { const j = line.indexOf(']', i + 1); if (j > i) { re += '[' + line.slice(i + 1, j).replace(/^!/, '^').replace(/\\/g, '\\\\') + ']'; i = j; } else re += '\\['; }
      else re += c.replace(/[.+^${}()|\\]/g, '\\$&');
    }
    out.push({ neg, dirOnly, anchored, re: new RegExp(anchored ? `^${re}$` : `(?:^|/)${re}$`) });
  }
  ignoreFiles.set(dir, out);
  return out;
}
const repositoryRootOf = (file) => { for (let d = path.dirname(path.resolve(file)); ; ) { if (fs.existsSync(path.join(d, '.git')) || fs.existsSync(path.join(d, '.lean-snapshot'))) return d; const up = path.dirname(d); if (up === d) return null; d = up; } };
export function ignoredOutput(file) {
  if (broken('hs-ignored-output') || !file) return false;
  const abs = path.resolve(file), root = repositoryRootOf(abs);
  if (!root) return false;
  const parts = path.relative(root, abs).split(path.sep);
  if (!parts.length || parts[0] === '..') return false;
  // each prefix of the path, folders first: an excluded folder excludes everything below it
  for (let k = 1; k <= parts.length; k++) {
    const isDir = k < parts.length; let ignored = false;
    for (let j = 0; j < k; j++) { // the .gitignore of root/parts[0..j)
      const dir = path.join(root, ...parts.slice(0, j)), rel = parts.slice(j, k).join('/');
      for (const p of ignorePatterns(dir)) if ((!p.dirOnly || isDir) && p.re.test(rel)) ignored = !p.neg;
    }
    if (ignored) return true;
  }
  return false;
}
// the kind of a module specifier the loader could not resolve to a file of the checkout: `generated`, `asset`,
// `builtin`, `undeclared`, or `missing` (a relative file no build writes: the one kind the loader refuses).
// `declared`: the caller found a manifest declaring the package (resolveModule's external) -> `package`
export function lackingKind(spec, { declared = false, aliasTarget = null, local = false } = {}) {
  const relative = spec.startsWith('.') || path.isAbsolute(spec);
  if (assetModule(spec) || (aliasTarget && assetModule(aliasTarget))) return 'asset';
  if (generatedOutput(spec) || (aliasTarget && generatedOutput(aliasTarget))) return 'generated';
  if (relative || local) return 'missing'; // `local`: a tsconfig alias to a source file of the tree that is not there (new-unit.mjs sourceSpecifier)
  if (isBuiltin(spec)) return 'builtin';
  if (declared) return 'package';
  return 'undeclared';
}
// whether the loader answers a module of this kind with a handle instead of failing the load (the loader's rule 1)
export const lackingAnswered = (kind) => !broken('w9cs-world-loader') && kind !== 'missing';
// (lane w9ep, design/w9ep-fake-fidelity.md) what `require.resolve(spec)` answers for a module the loader answers as the
// world's (a package, declared or not, the checkout does not install): the file where Node finds it once installed, the
// package's folder under the node_modules beside the nearest manifest from the requiring file, as an import of it is
// answered by a handle and never fails the load. A builtin resolves to its own name, as Node answers. A relative file
// stays the loader's to find. LEAN_BREAK=w9ep-resolve-installed: no answer (MODULE_NOT_FOUND at load, as before)
export function installedAt(spec, from) {
  if (broken('w9ep-resolve-installed') || typeof spec !== 'string' || !spec || spec.startsWith('.') || path.isAbsolute(spec)) return null;
  if (isBuiltin(spec)) return spec;
  let dir = path.dirname(from);
  for (let d = dir; ; ) { if (fs.existsSync(path.join(d, 'package.json'))) { dir = d; break; } const up = path.dirname(d); if (up === d) break; d = up; }
  return path.join(dir, 'node_modules', spec);
}
// the kind of a module specifier the loader linked: builtin, package (declared), or the above
export function moduleKind(spec, { declared = false, mapped = false } = {}) {
  if (mapped) return 'mapped';
  if (isBuiltin(spec) && !spec.startsWith('.')) return 'builtin';
  return declared ? 'package' : lackingKind(spec);
}
export const BUILTIN_MODELLED = new Set(MODELLED.map((m) => `node:${m}`));
// a module whose model is quiet (exec/fakes common.mjs entries `quiet: true`: path, a function of its arguments alone):
// its answers are computations, not requests, and a value made from it is the program's own
const quiet = new Map();
export function quietModule(spec) {
  if (typeof spec !== 'string') return false;
  if (!quiet.has(spec)) { let q = false; try { const at = memberOf(`module:${spec}`); q = !!at && !!at.model({ seed: 1, record() {}, compute() {} }).quietModule; } catch { q = false; } quiet.set(spec, q); }
  return quiet.get(spec);
}
// the provenance of a fake path the run recorded (`module:<spec>.<member>`, `global:<name>`, `arg0.x`, `this.x`): the
// kind and the root name, for the record's rows (new-unit.mjs runNew)
export function pathKind(p) {
  if (typeof p !== 'string') return null;
  if (p.startsWith('module:')) {
    const spec = p.slice(7); const m = /^(@[^/.(#]+\/[^/.(#]+|[^/.(#]+)(\/[^.(#]+)?/.exec(spec); const root = m ? m[0] : spec;
    if (Object.hasOwn(HOST_ROWS, root)) return { kind: 'host', name: root, answer: 'model' };
    const bare = root.replace(/^node:/, '');
    if (root.startsWith('node:') || isBuiltin(bare)) return { kind: 'builtin', name: root, answer: BUILTIN_MODELLED.has(`node:${bare.split('/')[0]}`) ? 'model' : 'handle' };
    return { kind: 'package', name: root, answer: 'handle' };
  }
  if (p.startsWith('global:')) { const name = p.slice(7).split(/[.(#[]/)[0]; const k = globalKind(name); return { kind: k === 'intrinsic' || !k ? 'bridge' : k, name, answer: k === 'host' ? 'model' : k === 'platform' ? 'typed' : 'handle' }; }
  if (/^(?:Date|Date\.now|performance\.now|process\.hrtime)/.test(p)) return { kind: 'host', name: p.split(/[.(]/)[0], answer: 'model' };
  if (p === 'Math.random') return { kind: 'host', name: 'Math', answer: 'model' };
  if (/^(?:arg\d+|ctor\d+|this\b|drive#)/.test(p)) return { kind: 'input', name: p.split(/[.(#[]/)[0], answer: 'handle' };
  if (p.startsWith('state:')) return { kind: 'state', name: p.slice(6).split('.')[0], answer: 'handle' };
  return null;
}

// ----- the wrapper's values in a module loaded as ESM (new-unit.mjs loadCandidate) -----
// `__dirname` and `__filename` are the loader's own (the file's place), bound at the module's start when the module reads
// them free; a module that declares them keeps its own. `require`, `module` and `exports` stay the wrapper's: a module
// that needs them is CommonJS, which the ESM loader names (`loader` kind) rather than answers
export function wrapperPrelude(js, abs) {
  if (broken('w9cs-world-loader')) return '';
  const names = ['__filename', '__dirname'].filter((n) => new RegExp(`(?<![\\w$.])${n}(?![\\w$])`).test(js) && !new RegExp(`\\b(?:const|let|var|function|class|import)\\s+(?:\\{[^}]*\\b)?${n}\\b`).test(js));
  if (!names.length) return '';
  return `const ${names.map((n) => `${n} = ${JSON.stringify(n === '__filename' ? abs : path.dirname(abs))}`).join(', ')};`;
}

// ----- the writer's member stub: a member of a host global read or called (new-test.mjs surfaceOf) -----
// `module:process.platform` read: `{ kind: 'member', global: 'process', member: 'platform', op: 'get' }` (the test sets the
// member to lean's value and puts it back); `module:process.cwd` called: op 'call' (the test spies it). `process.env.X` is
// the env row's (new-test.mjs, lane w9bg). A member of a member (`process.stdout.write`) is not a stub of one object
export function memberStub(a) {
  if (broken('w9cs-world-member')) return null;
  const m = /^module:([A-Za-z_$][\w$]*)\.([A-Za-z_$][\w$]*)$/.exec(a.path);
  if (!m || !Object.hasOwn(HOST_ROWS, m[1]) || HOST_ROWS[m[1]].stub !== 'member') return null;
  if (m[1] === 'process' && m[2] === 'env') return null;
  if (a.op !== 'get' && a.op !== 'call') return null;
  return { kind: 'member', global: m[1], member: m[2], op: a.op };
}

// ----- the record -----
// every world value a run met: kind, name, at, answer, with a count (noteWorld); read back as rows (worldRows)
export function noteWorld(env, kind, name, at, answer) {
  if (broken('w9cs-world-record') || !env) return;
  const rows = (env.worldRows ??= new Map());
  const key = `${kind}\0${name}\0${at}\0${answer}`;
  const row = rows.get(key);
  if (row) row.n++; else rows.set(key, { kind, name, at, answer, n: 1 });
}
export const worldRows = (env) => (env?.worldRows?.size ? [...env.worldRows.values()] : null);
// the rows of several environments (one per input), merged by kind, name, at and answer
export function mergeWorldRows(list) {
  const out = new Map();
  for (const rows of list) for (const r of rows ?? []) { const k = `${r.kind}\0${r.name}\0${r.at}\0${r.answer}`; const o = out.get(k); if (o) o.n += r.n; else out.set(k, { ...r }); }
  return out.size ? [...out.values()] : null;
}
