// The bridge fake: what lane B hands for a global the host application sets and lean's sandbox does not (a desktop
// app's preload bridge, `window.api`, `window.electron`). Owner's decision (2026-10-31, board row 664561c3): lean's fake
// for an unset global answers calls and calls back, behind an allow list and a deny list kept here. The contract is
// design/bridge-fake.md:
//
// - a member read of the global object (`window.X`, `globalThis.X`, `global.X`) that the sandbox does not hold is a
//   bridge fake when X is on the allow list, or on neither list and declared by no default lib (a lib-declared name,
//   `navigator`, `localStorage`, is a host name the sandbox leaves absent, design/lib-globals.md); whether the host set
//   it is drawn per input (bridgePresent), so its absence is met too;
// - a property read of a bridge fake is a bridge fake (never a drawn null or empty answer);
// - a call answers a thenable that resolves, after the current turn, to the bridge fake at the call's path; it never
//   throws and never rejects;
// - a function handed to it as an argument is called once, after the turn, with one bridge fake argument;
// - a bridge fake renders as its path (`{ $fake: path }`) in every outcome, the thenable as the value it resolves to.
//
// Both sides of a pair receive the same fakes in the same order (paths and call counters per environment, the same
// turn), so a difference between them is the app's. Each call and each fired callback is counted on the environment
// (env.bridge), and the render row reports them (bound.render.bridge).
import { programSources } from './called.mjs';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { ts } from '../common.mjs';
import { render } from './fake.mjs';
import { broken } from '../break.mjs';

// names never handed a bridge fake although no lib declares them: hooks a browser extension sets, absent in an app's
// own mount, so `window.__REDUX_DEVTOOLS_EXTENSION__ && ...` takes the branch the app takes without the extension
export const BRIDGE_DENY = new Set(['__REDUX_DEVTOOLS_EXTENSION__', '__REDUX_DEVTOOLS_EXTENSION_COMPOSE__', '__REACT_DEVTOOLS_GLOBAL_HOOK__', '__VUE_DEVTOOLS_GLOBAL_HOOK__']);
// names handed a bridge fake although a lib declares them: none today; a host name an app's host replaces would go here
export const BRIDGE_ALLOW = new Set([]);

// every global value name a default lib file of the TypeScript lean runs declares (`declare var|let|const|function|
// class|namespace|enum`), read once per process: the DOM's `location`, `onclick`, `addEventListener` among them
let libNames = null;
export function libGlobalNames() {
  if (libNames) return libNames;
  libNames = new Set();
  const dir = path.dirname(ts.sys.getExecutingFilePath());
  for (const f of fs.readdirSync(dir)) {
    if (!/^lib\..*\.d\.ts$/.test(f)) continue;
    const text = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const m of text.matchAll(/^declare\s+(?:var|let|const|function|abstract\s+class|class|namespace|enum)\s+([A-Za-z_$][\w$]*)/gm)) libNames.add(m[1]);
  }
  return libNames;
}
export const isBridgeName = (name) => typeof name === 'string' && /^[A-Za-z_$][\w$]*$/.test(name) && (BRIDGE_ALLOW.has(name) || (!BRIDGE_DENY.has(name) && !libGlobalNames().has(name)));

// whether the host set the name on this input: a fact of the world (design/lib-globals.md), drawn by the seed and the name,
// the same on both sides of one input; set on about three inputs in four, so a mount that rests on it runs, and absent
// on the others, so the app's own absent branch (`window.api?.x`, `if (!window.api) return`) runs too
export const BRIDGE_PRESENT = 0.75;
export const bridgePresent = (env, name) => createHash('sha256').update(`${env.seed}:bridge:${name}`).digest().readUInt32BE(0) / 4294967296 < BRIDGE_PRESENT;
// the global object the unit's code sees by name (`window`, `globalThis`, `global`): the sandbox's own object, with a
// bridge fake for a bridge name it does not hold and the input sets; a write lands on the object, after which the name is
// the app's value
// (lane w9dh, design/w9dh-pass-bounded.md) a name the draws hold absent on every input (a hook a browser extension sets,
// BRIDGE_DENY) that the sandbox does not hold is read as an answer of the world, absent: every draw takes the branch the
// app takes without it, as before, and the world search may set it present (a bridge fake) or null, the same on both
// sides, as it sets any answer a run consumed, so a unit that rests on the hook (the extension's own backend) is run past
// its guard. LEAN_BREAK=w9dh-absent-global: the read is no answer, never set
const worldAbsent = (env, t, prop) => typeof prop === 'string' && BRIDGE_DENY.has(prop) && !(prop in t) && !env.loading && !broken('w9dh-absent-global');
function absentAnswer(env, prop) {
  const p = `global:${prop}`, set = env.worldSet?.get(p);
  env.answered?.push({ path: p, kind: set ?? 'undefined' });
  return set === 'fake' ? bridgeFake(env, p) : set === 'null' ? null : undefined;
}
// (lane hs-faults, design/hs-faults-world-reach.md; w9eo's rule read again) a bare name a loaded file tests with
// `typeof` (`typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ === 'undefined'`, a host's or an extension's hook, a bundler's define
// tested before it is read) is a name the program asks the host whether it holds: when the file declares no binding of
// it (an ambient `declare` is a type, no binding), the sandbox does not hold it and no default lib declares it (or the
// deny list holds it), it is an answer of the world, absent, as w9dh's read through the global object is: every draw
// takes the branch it takes without it, as before, and the world search may set it present or null, the same on both
// sides. Present it is a world handle (fake.mjs fake), whose members are the world's varied answers, which the search
// moves as it moves any other (a bridge fake's members are handles on every read: a guard on one, `hook.isDisabled`,
// would never be passed). Read from the file's syntax, not its text: a `typeof x` in a comment or a string, or of a
// name the file binds (a parameter, a local), is none. Recorded once per run, as an answer is; a write makes it the
// program's value. While a module loads it is absent (the world's varied answers are for what the unit asks at run
// time). LEAN_BREAK=hs-faults-typeof-global: such a read is no answer, the name absent on every run
const typeofCache = new Map(); // (lead, lane w9fj) per file the names of its last source: loadInner runs on every mount of a side, the parse once per source (compileWithSites keeps its own the same way)
export function typeofNames(src, file = 'x.ts') {
  if (typeof src !== 'string' || !src.includes('typeof')) return [];
  const cached = typeofCache.get(file); if (cached && cached.src === src) return cached.names;
  let sf; try { sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, false, /x$/.test(file) ? ts.ScriptKind.TSX : ts.ScriptKind.TS); } catch { return []; }
  const tested = new Set(), bound = new Set();
  const ambient = (n) => (ts.canHaveModifiers(n) ? ts.getModifiers(n) : undefined)?.some((m) => m.kind === ts.SyntaxKind.DeclareKeyword);
  const bind = (n) => { if (!n) return; if (ts.isIdentifier(n)) bound.add(n.text); else if (ts.isObjectBindingPattern(n) || ts.isArrayBindingPattern(n)) for (const e of n.elements) if (!ts.isOmittedExpression(e)) bind(e.name); };
  const walk = (n) => {
    if (ts.isTypeOfExpression(n)) { let e = n.expression; while (ts.isParenthesizedExpression(e)) e = e.expression; if (ts.isIdentifier(e)) tested.add(e.text); }
    if (ts.isVariableStatement(n) && ambient(n)) return; // `declare const X: T`: a type, the host's binding
    if ((ts.isFunctionDeclaration(n) || ts.isClassDeclaration(n) || ts.isEnumDeclaration(n) || ts.isModuleDeclaration(n)) && ambient(n)) return;
    if (ts.isVariableDeclaration(n) || ts.isParameter(n) || ts.isBindingElement(n)) bind(n.name);
    else if ((ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isClassDeclaration(n) || ts.isClassExpression(n) || ts.isEnumDeclaration(n)) && n.name) bound.add(n.name.text);
    else if (ts.isImportClause(n) && n.name) bound.add(n.name.text);
    else if (ts.isImportSpecifier(n) || ts.isNamespaceImport(n) || ts.isImportEqualsDeclaration(n)) bound.add(n.name.text);
    ts.forEachChild(n, walk);
  };
  walk(sf);
  const names = [...tested].filter((x) => !bound.has(x) && !['undefined', 'arguments', 'globalThis'].includes(x));
  typeofCache.set(file, { src, names });
  return names;
}
function typeofAnswer(env, name) {
  const p = `global:${name}`, set = env.worldSet?.get(p);
  if (env.answered && !env.answered.some((a) => a.path === p)) env.answered.push({ path: p, kind: set ?? 'undefined' });
  return set === 'fake' ? env.fake(p) : set === 'null' ? null : undefined;
}
export function typeofGlobals(env, g, src, file) {
  if (broken('hs-faults-typeof-global')) return [];
  const out = [];
  for (const name of typeofNames(src, file)) {
    if (name in g || (libGlobalNames().has(name) && !BRIDGE_DENY.has(name))) continue;
    Object.defineProperty(g, name, { configurable: true, enumerable: false, get: () => (env.loading ? undefined : typeofAnswer(env, name)), set: (v) => { Object.defineProperty(g, name, { value: v, writable: true, configurable: true, enumerable: true }); } });
    out.push(name);
  }
  return out;
}
// (design/program-facts.md, the program-state rule) a property of the global object that the program's own code assigns
// (`<expr>.NAME = …` or `<expr>['NAME'] = …` in a program file the run loaded) and the runtime does not define is program
// state, not the host's: it reads undefined until the program writes it, then what was written (the object holds it), on
// both paths. Read off the loaded program texts (called.mjs), once per text. LEAN_BREAK=global-program-state: a bridge
// name, as before
const writesMemo = new Map();
function programWrites(name) {
  if (broken('global-program-state')) return false;
  for (const [abs, src] of programSources()) {
    let names = writesMemo.get(abs);
    if (!names || names.src !== src) { const set = new Set(); for (const m of String(src).matchAll(/\.\s*([A-Za-z_$][\w$]*)\s*=(?![=>])|\[\s*['"]([A-Za-z_$][\w$]*)['"]\s*\]\s*=(?![=>])/g)) set.add(m[1] ?? m[2]); names = { src, set }; writesMemo.set(abs, names); }
    if (names.set.has(name)) return true;
  }
  return false;
}
export function bridgeGlobal(env, g) {
  const named = (t, prop) => !(prop in t) && isBridgeName(prop) && !programWrites(prop) && bridgePresent(env, prop);
  return new Proxy(g, {
    get(t, prop, receiver) { if (named(t, prop)) return bridgeFake(env, `global:${prop}`); if (worldAbsent(env, t, prop)) return absentAnswer(env, prop); return Reflect.get(t, prop, receiver); },
    has(t, prop) { return prop in t || named(t, prop) || (worldAbsent(env, t, prop) && env.worldSet?.get(`global:${prop}`) === 'fake'); },
  });
}

const counts = (env) => (env.bridge ??= { calls: new Set(), callbacks: new Set() });
// the bridge fake at `path`: one object per path per environment
export function bridgeFake(env, path) {
  const cache = (env.bridgeCache ??= new Map());
  if (cache.has(path)) return cache.get(path);
  const target = function bridgeTarget() {};
  const p = new Proxy(target, {
    get(t, prop) {
      if (prop === '__isFake') return true;
      if (prop === '__fakePath') return path;
      if (prop === '__isBridge') return true;
      if (prop === 'then') return undefined; // the settled value is never thenable: awaiting it yields it
      if (prop === Symbol.toPrimitive || prop === 'valueOf' || prop === 'toString') return () => path; // its text is its path
      if (prop === Symbol.iterator) return function* () {}; // no real values: it iterates as an empty list
      if (prop === 'constructor') return Object;
      if (typeof prop === 'symbol') return undefined;
      env.record('get', `${path}.${prop}`);
      return bridgeFake(env, `${path}.${prop}`);
    },
    set(t, prop, value) { env.record('set', `${path}.${String(prop)}`, [render(value)]); return true; },
    has(t, prop) { env.record('has', `${path}.${String(prop)}`); return true; },
    deleteProperty(t, prop) { env.record('delete', `${path}.${String(prop)}`); return true; },
    apply(t, thisArg, args) {
      env.record('call', path, args.map((x) => render(x)));
      const k = (env.calls.get(path) ?? 0) + 1; env.calls.set(path, k);
      const at = `${path}()#${k}`; counts(env).calls.add(at);
      args.forEach((a, i) => {
        if (typeof a !== 'function' || a.__isFake || /^class\s/.test(Function.prototype.toString.call(a))) return;
        const cb = `${at}#cb${i}`;
        Promise.resolve().then(() => { // after the turn, once, with one fake argument
          counts(env).callbacks.add(cb);
          try { const r = a(bridgeFake(env, `${cb}.arg0`)); if (r && typeof r.then === 'function') r.then(undefined, () => {}); }
          catch (e) { env.record('callback-throw', cb, [String(e && e.message)]); }
        });
      });
      return thenable(env, at);
    },
    construct(t, args) { env.record('new', path, args.map((x) => render(x))); const k = (env.calls.get(path) ?? 0) + 1; env.calls.set(path, k); counts(env).calls.add(`new ${path}#${k}`); return bridgeFake(env, `new ${path}#${k}`); },
    getPrototypeOf() { return Function.prototype; },
    ownKeys(t) { env.record('keys', path); return Reflect.ownKeys(t); },
  });
  cache.set(path, p);
  return p;
}
// a call's answer: the bridge fake at the call's path, thenable; `then` resolves it after the current turn (held by the
// race explorer's scheduler when one runs), `catch` and `finally` are a promise's
function thenable(env, at) {
  const settled = bridgeFake(env, at);
  let promise = null;
  const later = () => { if (!promise) { const p = Promise.resolve().then(() => settled); promise = env.scheduler ? env.scheduler.hold(p, at) : p; } return promise; };
  return new Proxy(settled, {
    get(t, prop, receiver) {
      if (prop === 'then') return (onF, onR) => later().then(onF, onR);
      if (prop === 'catch') return (onR) => later().catch(onR);
      if (prop === 'finally') return (f) => later().finally(f);
      return Reflect.get(t, prop, receiver);
    },
  });
}
// the render row's counts: the bridge calls answered and the callbacks fired on this environment, by path
export const bridgeCounts = (env) => ({ calls: [...(env.bridge?.calls ?? [])], callbacks: [...(env.bridge?.callbacks ?? [])] });
