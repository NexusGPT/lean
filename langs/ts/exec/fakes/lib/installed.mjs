// (the lead, design/installed-packages.md) The repository's own install of a package, loaded into one side's sandbox as a
// vendored package is (load.mjs): the package's files, read from the node_modules the unit's package resolves it in, are
// compiled in the side's context, so every global the package reads is the global the unit reads (the seeded clock and
// generator, the virtual timers, lean's process), and a core module it requires is the world's (env.module: lean's fs,
// lean's http). The package's own code is the package's; its contact with the world is lean's world, recorded as the
// unit's is. A vendored row (index.mjs ROWS) was this for six packages by name; this is the same reading for any
// package the repository installed, so a binding a file sets at load from a package (`const names = tinycolor.names`),
// a schema a package builds, a class a package exports are what they are in the repository, never a stand-in whose
// answer no test can restate.
// Refused, and the recording proxy answers as before: no install (the package does not resolve from the unit's
// package), an ES module or a native addon among the files the load reaches (this loader compiles CommonJS), a package
// of the rendering protocol (it requires `react`: lean's renderer is the model of that), a load past the caps (FILES,
// BYTES), a load that throws. A refused load leaves no module of its own in the side's cache.
// LEAN_BREAK=installed-packages (or LEAN_INSTALLED_PACKAGES=0): no package is loaded from an install, as before.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire, isBuiltin } from 'node:module';
import { broken } from '../../../break.mjs'; // the one --break convention (A6; names in tests/break.mjs)
// (lane m-hard-ask, design/new-unit-installed.md, real on demand) whether this run is a unit's second attempt with the real
// graph: installed packages, workspace sources and ES packages loaded for real. A unit's first attempt never is; pr.mjs
// gives a second attempt, after every unit of the pull request had its first, to a unit left undecided for a reason real
// code can change (LEAN_REAL_ATTEMPT=1 in the attempt's environment). LEAN_BREAK=new-unit-installed: never
export const realGraph = () => !broken('new-unit-installed') && process.env.LEAN_REAL_ATTEMPT === '1';

export const INSTALLED_FILES = 1500, INSTALLED_BYTES = 24 * 1024 * 1024;
// (measured 2026-11-14, four forms: design/installed-packages.md "Measured") OFF unless LEAN_INSTALLED_PACKAGES=1: with real
// packages the calls a unit makes into a package leave the trace (only the package's own contact with the world is
// recorded), and six planted bugs whose difference was the order or the arguments of such calls were no longer seen;
// the coverage sample gained one file. It comes back on when the package boundary is recorded too.
export const installedOn = () => process.env.LEAN_INSTALLED_PACKAGES === '1' && !broken('installed-packages');
class Refused extends Error {}
const INSTALLED = /[\\/]node_modules[\\/]/;
const RENDERING = /^(?:react|react-dom|react-native|scheduler)(?:\/|$)/;
// (measured 2026-11-14, instq: 20 of 140 proposed tests lost, none gained, with every core module the world's) the core
// modules that only compute: no file, no socket, no clock, no process state. A package gets Node's own, as it gets
// Node's own Array: `class X extends EventEmitter`, `util.inherits`, `util.inspect`, a querystring parse are the
// package's computation, and a handle there (lean's recording proxy) breaks the class or the value built on it.
const COMPUTING = new Set(['events', 'util', 'util/types', 'querystring', 'string_decoder', 'assert', 'assert/strict', 'punycode']);
// (lane m-hard-ask, design/new-unit-installed.md) core modules that only compute, under new-unit-installed: a path's string
// functions, a URL parser, a byte buffer, a stream with no source (the world enters through fs or net, which stay out)
const COMPUTING_MORE = new Set(['path', 'path/posix', 'url', 'buffer', 'stream', 'stream/web']);
const hostRequire = createRequire(import.meta.url);
const texts = new Map(), cachedData = new Map(), types = new Map(); // per process: a file's text, its compiled code, a folder's module type
// whether a .js file is CommonJS: the nearest package.json's `type`
function commonJs(file) {
  if (file.endsWith('.cjs') || file.endsWith('.json')) return true;
  if (!file.endsWith('.js')) return false;
  for (let dir = path.dirname(file); ; dir = path.dirname(dir)) {
    if (!types.has(dir)) { let t = null; try { t = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).type ?? 'commonjs'; } catch { t = null; } types.set(dir, t); }
    if (types.get(dir) !== null) return types.get(dir) !== 'module';
    if (path.dirname(dir) === dir || path.basename(dir) === 'node_modules') return true;
  }
}
// (lane m-hard-ask, design/new-unit-installed.md) a global the package's own code names through `globalThis` or `global`
// and the sandbox does not hold is absent, as under Node: a package that keeps its own registry on the global object
// (`globalThis.__x ?? (globalThis.__x = make())`) makes it, where the sandbox's bridge answered the read with the world's
// handle and the unit's load "asked the world". What the sandbox holds reads as before; a write goes to the global
// object. Bare names keep the sandbox's rule. LEAN_BREAK=new-unit-installed: the global object itself, as before
const globalViews = new WeakMap();
function packageGlobal(env) {
  const g = vm.runInContext('globalThis', env.ctx);
  if (globalViews.has(g)) return globalViews.get(g);
  const own = (k) => typeof k !== 'string' || Object.prototype.hasOwnProperty.call(g, k);
  const view = new Proxy(g, { get: (t, k) => (own(k) ? Reflect.get(t, k) : undefined), has: (t, k) => own(k) && Reflect.has(t, k), set: (t, k, v) => Reflect.set(t, k, v) });
  globalViews.set(g, view);
  return view;
}
function load(env, state, file, fresh) {
  if (state.trackLoadWorld && !INSTALLED.test(file)) state.outsideInstall = true;
  if (state.modules.has(file)) return state.modules.get(file);
  if (!commonJs(file)) throw new Refused(`${path.basename(file)} is not CommonJS`);
  if (!texts.has(file)) texts.set(file, fs.readFileSync(file, 'utf8'));
  const text = texts.get(file);
  state.files++; state.bytes += text.length;
  if (state.files > INSTALLED_FILES || state.bytes > INSTALLED_BYTES) throw new Refused(`the load reaches more than ${INSTALLED_FILES} files or ${INSTALLED_BYTES} bytes`);
  const mod = { exports: {}, id: file, filename: file, loaded: false };
  state.modules.set(file, mod); fresh.push(file);
  if (file.endsWith('.json')) { mod.exports = JSON.parse(text); mod.loaded = true; return mod; }
  const viewed = realGraph(), key = viewed ? `${file}\0global` : file;
  const fn = vm.compileFunction(text.replace(/^#!.*/, ''), ['exports', 'require', 'module', '__filename', '__dirname', ...(viewed ? ['globalThis', 'global'] : [])], { parsingContext: env.ctx, filename: file, cachedData: cachedData.get(key), produceCachedData: !cachedData.has(key) });
  if (fn.cachedDataProduced && fn.cachedData) cachedData.set(key, fn.cachedData);
  const near = createRequire(file);
  const resolve = spec => {
    let file;
    try { file = near.resolve(spec); return file; }
    finally { if (state.trackLoadWorld && (!file || !INSTALLED.test(file))) state.outsideInstall = true; }
  };
  const req = (spec) => {
    if (typeof spec !== 'string' || RENDERING.test(spec)) {
      if (state.trackLoadWorld) state.outsideInstall = true;
      throw new Refused(typeof spec !== 'string' ? 'a computed require' : `it requires ${spec}: a package of the rendering protocol`);
    }
    if (isBuiltin(spec)) {
      if (state.trackLoadWorld) state.outsideInstall = true;
      const name = spec.startsWith('node:') ? spec.slice(5) : spec;
      if ((COMPUTING.has(name) || (realGraph() && COMPUTING_MORE.has(name))) && !broken('installed-computing-core')) return hostRequire(`node:${name}`);
      return env.module(name); // the world's: lean's model or its recording proxy
    }
    let to; try { to = resolve(spec); } catch (e) { const err = new Error(`Cannot find module '${spec}'`); err.code = 'MODULE_NOT_FOUND'; throw err; } // an optional require the package guards with try/catch
    return load(env, state, to, fresh).exports;
  };
  req.resolve = resolve;
  fn.call(mod.exports, mod.exports, req, mod, file, path.dirname(file), ...(viewed ? [packageGlobal(env), packageGlobal(env)] : []));
  mod.loaded = true;
  return mod;
}
// (measured 2026-11-14, inst-on3: `node:util.promisify`, `events` read by the project's own files) a core module that
// only computes is computation for the unit's own imports as for a package's: Node's own, no stand-in.
// LEAN_BREAK=installed-computing-core: lean's recording proxy, as before
export function computingModule(spec) {
  if (!installedOn() || typeof spec !== 'string' || broken('installed-computing-core')) return null;
  const name = spec.startsWith('node:') ? spec.slice(5) : spec;
  return COMPUTING.has(name) ? hostRequire(`node:${name}`) : null;
}
// the module a bare specifier names in the install of the unit's package, or null (the recording proxy answers)
export function installedModule(env, spec) {
  if (!installedOn() || !env.ctx || !env.packageRoot || typeof spec !== 'string') return null;
  // (m-hard-ask, design/real-or-fake.md, why a package stays a stand-in) each package this gives no value names why
  const why = (w) => { (env.installedWhy ??= new Map()).set(spec, w); return null; };
  if (RENDERING.test(spec)) return why('lean\'s own renderer answers it');
  if (spec.startsWith('.') || spec.startsWith('#') || path.isAbsolute(spec) || isBuiltin(spec) || /^[a-z][\w-]*:/.test(spec)) return null;
  const state = (env.installedState ??= { modules: new Map(), files: 0, bytes: 0, loaded: [], refused: [] });
  let entry;
  try { entry = createRequire(path.join(env.packageRoot, 'package.json')).resolve(spec); } catch { return why('it does not resolve from its importer\'s package folder'); }
  if (!INSTALLED.test(entry)) return why('it resolves outside node_modules (a workspace source, which the loader reads itself)'); // a workspace package's source is the loader's own reading, never this
  state.trackLoadWorld = realGraph() && !broken('load-time-world');
  const fresh = [], before = [state.files, state.bytes];
  // what the package asks of the world while it loads (a version read, a debug flag, a class of a core module it
  // extends) is its own start-up, the same in the repository's runner, where the package loads for real: marked `link`
  // on the trace as the linker's reads are (fake.mjs record), never the unit's request. What it asks when the unit
  // calls it is the unit's request, recorded as any other. LEAN_BREAK=installed-load-quiet: unmarked
  // and no seeded fault falls on a call it makes while it loads (fake.mjs faultDraw, one call in twelve): a fault there
  // refused the whole package by chance (undici: `fault: module:diagnostics_channel.channel`)
  const was = env.linking, quiet = env.quietFaults;
  if (!broken('installed-load-quiet')) { env.linking = true; env.quietFaults = true; }
  try {
    const mod = load(env, state, entry, fresh);
    state.loaded.push(spec);
    if (state.trackLoadWorld) state.lastEntry = entry;
    return mod.exports;
  } catch (e) {
    if (!(e instanceof Refused) && (e?.name === 'BudgetError' || e?.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT')) throw e; // lean's own bounds are the run's
    for (const f of fresh) state.modules.delete(f);
    [state.files, state.bytes] = before;
    state.refused.push({ spec, why: String(e?.message ?? e).slice(0, 160) });
    return why(`the install refused it: ${String(e?.message ?? e).split('\n')[0].slice(0, 160)}`);
  } finally { env.linking = was; env.quietFaults = quiet; }
}
