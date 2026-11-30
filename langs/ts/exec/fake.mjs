// Lane B fakes: the environment both versions run against.
//
// A fake is a proxy that stands for anything the function reaches outside its own file: an imported module, a
// value returned by an external call, a field of the receiver. Every operation on it is recorded on the trace
// (get, call, construct, set) with the path of the value and a rendering of the arguments. Primitive demands
// (arithmetic, string joining, truth tests) are answered from a seeded generator so both versions see the same
// numbers and strings for the same demand sequence. A fake is never thenable: `await fake` yields the fake. (The
// bridge fake for an unset global, exec/bridge.mjs, answers a call with a thenable: design/bridge-fake.md.)
//
// The trace is the oracle: two versions that ask the environment the same things in the same order, and return
// structurally equal outcomes, agree. A candidate that asks something new, or reads a field the parent never read,
// diverges on the trace.
import { pathOfFrame } from './file-url.mjs'; // (lane m-world-restate, design/file-url.md)
import { createRequire as createRequireForShape, isBuiltin as isBuiltinForShape } from 'node:module';
// (lane m-hard-ask, design/real-or-fake.md) in a second attempt (the real graph: LEAN_REAL_ATTEMPT=1) a core module's own
// shape is the runtime's while the module graph loads: listing its keys (an interop helper copying `require('process')`,
// `Object.keys(console)`) lists the runtime module's own names, each read through the handle as before; a member the
// runtime's module lacks (`process.prototype`) is absent, as in Node; a field lean's model holds (`process.platform`, and
// in a second attempt the runtime's identity, exec/fakes/process.mjs) is the model's answer.
// None is a request of the world. A function member keeps lean's model or handle: reading it asks nothing, a call is a
// request as before. LEAN_BREAK=core-module-shape: a key listing and every member a request, as before
const shapeRequire = createRequireForShape(import.meta.url);
// the core-object members a second attempt read quietly at load (the lead's (iii)): reset per unit by new-unit.mjs
const ACT_PATH = /^(?:module|global):(?:node:)?process\.(?:kill|exit|reallyExit|abort)$|^module:(?:node:)?child_process\.(?:spawn|spawnSync|exec|execSync|execFile|execFileSync|fork)$/; // the act rule's acts (new-test.mjs PROCESS_ACT)
const QUIET_CORE = new Map(), QUIET_PATHS = new Set(), QUIET_USED = new Set(); // member -> its real kind; the handle paths; the members used
const CORE_KINDS = new Map();
const PROVISIONAL = new Map(); // member -> { member, kind, first, second }: the stand-ins of a copy's members (the lead's quiet by confirmation)
export const provisionalReads = () => [...PROVISIONAL.values()].sort((a, b) => (a.member < b.member ? -1 : 1));
// a stand-in of a value's kind, two values of it: read by kind only (typeof, an array's first element's typeof), never by value
function provisionalOf(v) {
  const t = typeof v;
  if (t === 'number') return { kind: 'number', make: (i) => i, show: (i) => i };
  if (t === 'string') return { kind: 'string', make: (i) => (i ? 'b' : 'a'), show: (i) => (i ? 'b' : 'a') };
  if (t === 'boolean') return { kind: 'boolean', make: (i) => !!i, show: (i) => !!i };
  if (Array.isArray(v)) { const e = typeof v[0]; const el = e === 'number' ? (i) => i : e === 'string' ? (i) => (i ? 'b' : 'a') : (i) => ({ lean: i }); return { kind: `array of ${v.length ? e : 'unknown'}`, make: (i) => (i ? [el(1)] : []), show: (i) => (i ? `[${JSON.stringify(el(1))}]` : '[]') }; }
  if (v && t === 'object') return { kind: 'object (own prototype)', make: (i) => (i ? Object.assign(Object.create(null), { lean: 1 }) : Object.create(null)), show: (i) => (i ? '{ lean: 1 }' : '{}') };
  return null; // undefined, a bigint, a symbol: no stand-in; the read stays as below
} // path -> Map(member -> its real kind), read once from the real core object (typeof only, never its value)
function coreKind(path, core, prop) { let m = CORE_KINDS.get(path); if (!m) { m = new Map(); CORE_KINDS.set(path, m); } if (!m.has(prop)) { let v; try { v = core[prop]; } catch { v = undefined; } m.set(prop, v !== null && typeof v === 'object' ? (v.toString === Object.prototype.toString && v.valueOf === Object.prototype.valueOf && v[Symbol.toPrimitive] === undefined ? 'object' : 'object-own-coercion') : typeof v); } return m.get(prop); } // the members, and the handle paths, read quietly
export const quietCoreReads = () => [...QUIET_CORE.keys()].sort();
export const quietCoreKinds = () => [...QUIET_CORE].sort(([a], [b]) => (a < b ? -1 : 1)).map(([m, k]) => `${m} (${k})`);
export const resetQuietCoreReads = () => { QUIET_CORE.clear(); QUIET_PATHS.clear(); QUIET_USED.clear(); PROVISIONAL.clear(); };
export const quietCoreUsed = () => [...QUIET_USED].sort();
function coreShape(env, path) {
  if (process.env.LEAN_REAL_ATTEMPT !== '1' || broken('new-unit-installed') || broken('core-module-shape')) return null;
  const m = /^module:(?:node:)?([a-z_][a-z0-9_/]*)$/.exec(String(path)); if (!m || !isBuiltinForShape(m[1])) return null;
  try { return shapeRequire(`node:${m[1]}`); } catch { return null; }
}
import { createHash } from 'node:crypto';
import { isBuiltin } from 'node:module';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generator, worldTurn } from './gen.mjs';
import { modelAt } from './fakes/index.mjs';
import { pureMember } from './fakes/pure.mjs'; // (lane r3-no-real-act) a builtin's member that touches no world
import * as behavioural from './fakes/web/index.mjs';
import { platformMember } from './fakes/web/platform.mjs'; // (lane hs-world-globals) a platform object's member typed a primitive

// Behavioural fakes (exec/fakes/, briefs w2-world.md): a module or a global answered by a small stateful model of its
// behaviour (fetch as a table of requests, localStorage as a record) instead of the recording proxy. The trace stays the
// oracle: every fake still records its requests to the world; the fake adds the value flow. LEAN_FAKES=recording turns
// them off, every specifier answered by the recording proxy as before (the `--break` of every fake's pair).
export const BEHAVIOURAL = process.env.LEAN_FAKES !== 'recording';
// the behavioural fake for a specifier (`fs`, `node:path`, or `global:<name>` for a global), or null: the recording proxy answers
export function behaviouralFake(env, specifier) { return BEHAVIOURAL ? behavioural.lookup(env, specifier) : null; }
// every global the behavioural fakes hold, by name: the sandbox's globals take them over its own (exec/run.mjs sandbox)
export function behaviouralGlobals(env) { return BEHAVIOURAL ? behavioural.globalsOf(env) : {}; }
import { libraryFake, libraryTypeFake } from './fakes/lib/index.mjs';
import { callsMember, boundForMethods, compiledSource, testStandIns } from './called.mjs';
import { broken } from '../break.mjs'; import { ownValue } from './host-state.mjs'; // (lane m-hard-survivors-host-truth) imported before any window of this module can open
import { hostHolds } from './world.mjs'; // (lane m-hard-ask-world-holds) what a host member can hold
import { runnerSurface } from './environment.mjs'; // (lane m-hard-survivors, design/runner-faults.md) a runner's own API never faults

export class BudgetError extends Error {}
// (lane m-tail-proof, design/load-trace-guard.md) the count guard of the environment's trace: TRACE_GUARD operations of a
// unit's run (a run that asks the world without end stops there); while the module unit's own load runs (its observation
// is the load: `wholeLoad`, set by exec/run.mjs observeModule), LOAD_TRACE_GUARD. A load is one
// evaluation of the module's top level, bounded by the load's own time bound; a module that walks a data table at load
// and calls an imported function on each row (a catalog of 12,300 models filtered by a package's predicate: 24,600
// operations) is finite work, and stopping it at the run's count left the module unread. LEAN_BREAK=load-trace-guard:
// the run's count while loading too, as before
export const TRACE_GUARD = 20000, LOAD_TRACE_GUARD = 200000;
// the entries a load recorded: past the load, a run's own operations are counted without the load's still on the trace
// (a continuation the load armed, a unit's call before the trace is emptied), so a load past TRACE_GUARD never stops
// the first request after it
const loadEntries = new WeakSet();
// (lane w9ep, design/w9ep-fake-fidelity.md) A handle of the world handed to a platform function at a position the
// platform declares a primitive (a model's `params`, exec/fakes/common.mjs entries: `path.dirname(p: string)`) stands for a
// value of that kind, as the world that made it holds one there: a string is the handle's own string (its seeded
// coercion, the one `${h}` reads), a number its number, a boolean true (a handle is an object). The real function then
// computes on it, as Node computes on what the world holds, never refusing lean's own handle (`The "path" argument must
// be of type string. Received function`). A position of any other kind keeps the handle. LEAN_BREAK=w9ep-declared-kinds:
// the handle is handed as it is, as before
// (lane q-world-tests, design/made-error-message.md) the arguments a fake class's construction was handed, by the instance
// lean made (`new module:<pkg>.<Class>#k`): a throw matcher reads a lacking package's error by the message its `new` was
// given (new-tests.mjs madeMessage). The instance's own reads stay the world's
const madeArgs = new WeakMap();
const madeWith = (inst, args) => { if (inst !== null && (typeof inst === 'object' || typeof inst === 'function')) madeArgs.set(inst, args); return inst; };
export const constructedWith = (v) => (v !== null && (typeof v === 'object' || typeof v === 'function') ? madeArgs.get(v) ?? null : null);
export function declaredArgs(kinds, args) {
  if (!kinds || broken('w9ep-declared-kinds')) return args;
  const rest = kinds.length && typeof kinds.at(-1) === 'string' && kinds.at(-1).endsWith('...') ? kinds.at(-1).slice(0, -3) : null;
  return args.map((a, i) => {
    const kind = i < kinds.length - (rest ? 1 : 0) ? kinds[i] : rest;
    if (!kind || !a || (typeof a !== 'object' && typeof a !== 'function') || a.__isFake !== true) return a;
    return kind === 'string' ? String(a) : kind === 'number' ? Number(a) : kind === 'boolean' ? true : a;
  });
}
const EMPTY_LIST = Symbol('an empty list');
const depthOf = (path) => (path.match(/[.\[(]/g) || []).length;
// (lane hs-drive-handed, design/hs-drive-handed.md) the size of a path for its budgets: its characters, a step's name
// counted as at most KEY_CHARS of them. The budgets stand for a walk's steps (a recursion, a chain that never ends); a
// member read by a computed key (`req[counter.name]`, the key one of the unit's own long strings, `'x'.repeat(1000)`) is
// one step whatever its name's length. LEAN_BREAK=hs-drive-handed-key-steps: every character, as before
const KEY_CHARS = 32;
const pathSize = (path) => (broken('hs-drive-handed-key-steps') ? path.length : path.replace(/[^.\[(]{33,}/g, (m) => m.slice(0, KEY_CHARS)).length);
// (lane w9bs) the depth, and the path length, past which a member the world answers is null (answer): above any chain of
// reads a unit writes out, below the path budget (fake: 400 characters), so a walk ends at a leaf before the budget stops
// the input. LEAN_BREAK=fake-finite-depth
export const FAKE_DEPTH = 24, FAKE_PATH = 300;
export const CB_DEPTH = 40; // the nesting of callbacks the world runs: a callback handed to a fake past it is not run (the tree ends there)
// (lane w9em, design/w9em-send-draws.md) a symbol lean drew (gen.mjs, a fresh `Symbol(...)`), by the path it was drawn
// at: both sides and every replay of a draw draw it at the same path, so the render names it the same, and a test declares
// it once (new-test.mjs toSource) and passes it. A symbol the world made (a package's, a well-known one) is in no entry
export const drawnSymbols = new WeakMap();
export function makeRng(seed) {
  // the seed is scrambled first: two xorshift states from nearby seeds give nearly the same first outputs, so every
  // run's first draw (the branch of a union, an optional's presence) would fall the same way for every input
  let s = (seed >>> 0) ^ 0x9e3779b9; s = Math.imul(s ^ (s >>> 16), 0x85ebca6b) >>> 0; s = Math.imul(s ^ (s >>> 13), 0xc2b2ae35) >>> 0; s ^= s >>> 16; s >>>= 0; s = s || 1;
  const next = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  for (let i = 0; i < 4; i++) next();
  return next;
}

const MUTATORS = new Set(['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'set', 'add', 'delete', 'clear', 'fill', 'copyWithin', 'assign', 'write', 'save', 'create', 'update', 'remove', 'send', 'emit', 'log', 'warn', 'error', 'info']);

// (lane hs-other) two timers of one arming: the same statement armed them (the site lean marks), or, unmarked, the same
// callback text; a timer whose callback arms such a timer again is a loop (run.mjs runTimers keeps its next turn pending)
const sameTimer = (a, b) => a.kind === b.kind && (a.site && b.site ? a.site.file === b.site.file && a.site.start === b.site.start && a.site.end === b.site.end : !a.site && !b.site && String(a.fn) === String(b.fn));

// (lane m-hard-survivors, design/fault-once.md) the call sites (a fake's call path, its call count dropped) whose seeded fault
// ended a run of the unit being checked (run.mjs noteFaultEnd, on the draws' and the search's runs): a seeded fault there is
// not drawn again in that unit's runs; a world recipe's explicit fault still stands. Cleared when a unit's runs start
export const FAULT_ENDED = new Set();
// (16 Nov fix) the rationing holds only while a target of the unit is still unreached (FAULT_RATION.active, set by run.mjs
// from the runs' hits; false for a unit with no target and once every target is reached: faults are drawn as before), and
// even then a rationed site keeps its seeded fault on one input in FAULT_SHARE: a witness may need that fault later, with
// other draws and answers around it (one fault run per site is not the fault's whole space). 8: a rationed site faults on
// one input in 96 (the draw's one in twelve, kept on one seed in eight): a few times over a unit's runs of a few hundred,
// not on every other input (measured: 4 lost gemini-cli#27971~h1, which needs the site's ordinary answer; 8 keeps it). The finite (decided) exploration clears
// the record first (run.mjs), so a decided pass never rests on runs from which a fault was withheld
export const FAULT_RATION = { active: false }; export const FAULT_SHARE = 8;
// the varied answer's menu (Environment.answer), by kind: what a world recipe may set a path to
export const WORLD_KINDS = ['fake', 'null', 'undefined', 'list', 'empty', 'zero', 'false', 'true'];
// (lane hs-state, design/hs-state-later-steps.md) the texts the platform's JSON parser admits: a unit that parses JSON
// meets them among its strings, and a drawn read of a member it parses takes one (run.mjs parsedJsonKeys, drawn below)
export const JSON_TEXTS = ['{}', '[]'];
const KIND_SET_VALUES = new Set(['rec', 'items']); // (lane m-hard-ask-typeof-kind) the world-kind sets kindSet answers
const MEET_SHARE = 0.5; // (lane hs-writer-meets) the share of the writer's draws a compared read meets its value on
const WORLD_VALUES = { null: () => null, undefined: () => undefined, list: () => [], empty: () => '', zero: () => 0, false: () => false, true: () => true };
// (lane hs-guard-shapes, design/hs-guard-shapes-class-answers.md) `cls:<name>`: the world answers a read with an instance
// of the class a target condition tests it against (`x instanceof C`, `x.constructor === C`; search.mjs classTests):
// the class is the module's value of the name the test writes (instances.mjs classShim), else the unit's realm's global
// of that name, so the test's own `C` is the instance's constructor. A built-in (native code) is constructed with no
// argument, its internal slots its own; a class of the program is an object of its prototype (its constructor never
// runs, as an instance draw's never does, instances.mjs). Null when no class of that name is there, or it refuses.
// LEAN_BREAK=hs-guard-shapes-class-answers: none (search.mjs makes no such change)
const nativeClass = (f) => { try { return /\{\s*\[native code\]\s*\}\s*$/.test(Function.prototype.toString.call(f)); } catch { return false; } };
// (lane hs-reach-joint, design/hs-reach-joint.md) `<name>~own`: an instance of the class whose methods are its own members
// answered by the world, as an object of a subclass that overrides them is (`class D extends Date { getTime() {...} }`):
// a test of the class passes, and what the unit calls on it then is the world's answer at `own:<name>.<method>()#k`, so
// the class test and the method's answer are set in one change (a condition `isNaN(value.getTime())` against
// `Number.isNaN(...)` after `value instanceof Date` parts only where both hold). The methods are the prototype's own
// functions, the class's and its bases' up to Object.prototype; lean's own reading of the value (a render, the search's
// reading) calls the class's own function, so only the program's calls are the world's. LEAN_BREAK=hs-reach-joint-own: none (search.mjs makes no such change)
// The iteration of its contents (CONTENT_METHODS) stays the class's own: lean observes and records a collection through
// it (graph.mjs edges reads a Map's `entries()`), so a world answer there is no collection the record could show
export const OWN_INSTANCES = new WeakSet();
const CONTENT_METHODS = new Set(['entries', 'values', 'keys', 'forEach']);
const ownInstance = (env, x, name) => {
  const keys = new Map(); // method -> the class's own function (what lean's own reading of the value calls: a render, the search's reading)
  for (let p = Object.getPrototypeOf(x); p && p !== Object.prototype && keys.size < 64; p = Object.getPrototypeOf(p)) for (const k of Object.getOwnPropertyNames(p)) { if (k === 'constructor' || CONTENT_METHODS.has(k) || keys.has(k)) continue; const d = Object.getOwnPropertyDescriptor(p, k); if (d && typeof d.value === 'function') keys.set(k, d.value); }
  for (const [k, own] of keys) Object.defineProperty(x, k, { value: function (...args) { return isRendering() || isReading() ? Reflect.apply(own, this, args) : Reflect.apply(env.fake(`own:${name}.${k}`), this, args); }, writable: true, configurable: true, enumerable: false });
  OWN_INSTANCES.add(x);
  return x;
};
// (lane m-reach, design/m-reach-class-meets.md) the prototype a recipe gives a handle (`proto:<name>` at its path, search.mjs
// classMeetChanges): the class of that name in the side's realm (the unit file's instanceof operands, the classes the
// loader met, a global). The handle stays the world's: only its prototype is the class's, so `instanceof` holds and every
// member the program reads is answered as before. LEAN_BREAK=m-reach-class-meets: none
const protoAt = (env, path) => {
  const set = env.worldSet?.get(path);
  if (typeof set !== 'string' || !set.startsWith('proto:') || broken('m-reach-class-meets')) return null;
  const name = set.slice(6);
  let C = env.instanceClasses?.[name] ?? env.loadedClasses?.get(name);
  if (typeof C !== 'function' && env.ctx && /^[A-Za-z_$][\w$]*$/.test(name)) { try { C = vm.runInContext(`typeof ${name} === 'function' ? ${name} : undefined`, env.ctx); } catch { C = undefined; } }
  return typeof C === 'function' && !C.__isFake && C.prototype && typeof C.prototype === 'object' ? C.prototype : null;
};
export function classAnswer(env, name) {
  if (typeof name === 'string' && name.endsWith('~own')) { const x = classAnswer(env, name.slice(0, -4)); return x && typeof x === 'object' ? ownInstance(env, x, name.slice(0, -4)) : null; }
  let args = []; { const m = /^([A-Za-z_$][\w$]*):(\[.*\])$/.exec(name); if (m && !broken('builtin-instances')) { name = m[1]; try { const a = JSON.parse(m[2]); if (Array.isArray(a)) args = a; } catch { /* no arguments */ } } } // (lane m-hard-ask-shape-gaps) `cls:<name>:<arguments>`: a built-in constructed with the table's arguments
  let C = env.instanceClasses?.[name];
  if (typeof C !== 'function' && env.ctx && /^[A-Za-z_$][\w$]*$/.test(name)) { try { C = vm.runInContext(`typeof ${name} === 'function' ? ${name} : undefined`, env.ctx); } catch { C = undefined; } }
  if (typeof C !== 'function' || C.__isFake || !C.prototype || typeof C.prototype !== 'object') return null;
  if (!broken('builtin-draw') && nativeClass(C) && C.name === 'Promise' && !args.length) args = [(r) => r(undefined)]; // (build B) a Promise's maker takes an executor
  try { return nativeClass(C) ? Reflect.construct(C, args) : Object.create(C.prototype); } catch { return null; }
}
const WELL_KNOWN = new Set(Object.getOwnPropertyNames(Symbol).map((k) => Symbol[k]).filter((s) => typeof s === 'symbol')); // the language's own protocol keys, shared by every realm
const worldKind = (v) => (v && (typeof v === 'object' || typeof v === 'function') && v.__isFake ? 'fake' : v === null ? 'null' : v === undefined ? 'undefined' : Array.isArray(v) ? 'list' : v === '' ? 'empty' : v === 0 ? 'zero' : v === false ? 'false' : v === true ? 'true' : 'other');
const DRIVE_MEMBER = /^drive#\d+(?:\.call\d+)?\.arg\d+(?:\.[^.[\]#]+|\[\d+\])+$/; // (design/drive-draws-answered.md) a member read through a drive's argument
const HOLDS_MARK = '\u0000holds:'; // (the lead, design/collection-holds.md) run.mjs holdsChanges writes it: the collection holds the run's object at the path after the mark
const OWN_HANDLE_MARK = '\u0000own-handle'; // (p-reach-guards, design/own-deref-unblock.md) run.mjs ownDerefChanges writes it
const entryKey = (k) => !!k && typeof k === 'object' && Object.hasOwn(k, 'map'); // (lane hs-member-search) a Map's entry among an edit's keys
const isMap = (h) => { try { return Object.prototype.toString.call(h) === '[object Map]'; } catch { return false; } };
// a member of a builtin whose own work touches no world (fakes/pure.mjs: promisify, EventEmitter, format) is answered by
// lean only because it was handed a value of lean's world (`promisify(exec)`): it does nothing to the machine itself, and
// what it wraps is noted when it is called
const standIn = (env, where) => { const m = /^module:((?:node:)?[A-Za-z_][\w/]*)((?:\.default)?)\.?([A-Za-z_$][\w$]*)?/.exec(where); if (m && isBuiltin(m[1]) && !(m[3] && /^module:[^()#]*$/.test(where) && pureMember(m[1], m[3]))) env.noteAct(where, 'a call into a builtin module that lean answered with a stand-in'); }; // (lane r3-no-real-act)
export class Environment {
  // (lane w9ff) the seed an answer draws from: the load's own while modules load, when one is set
  get drawSeed() { return this.loading && this.loadSeed !== null ? this.loadSeed : this.seed; }
  // (lane w9ff) an environment of the test writer's draws: input i's seed for the call, the unit's for the load
  // (LEAN_BREAK=w9ff-load-seed: the input's for both, as before)
  static writer(seed, i) { const env = new Environment(seed * 7919 + i); if (!(process.env.LEAN_BREAK ?? '').split(',').includes('w9ff-load-seed')) env.loadSeed = seed * 7919; env.writerDraws = true; return env; } // writerDraws (lane hs-writer-meets): the test writer's, where a compared read meets its value (meetOf)
  // (lane r3-no-real-act, design/no-real-act.md) an act on the machine outside the test's own folder that lean's world
  // answered while it drew the case: a model says so where it holds the state (fs: its tree changed outside a folder the
  // run made with mkdtemp; process.exit; a server's listen; fetch), and a call into a builtin module that no model answers
  // (lean's stand-in: child_process, process.kill, net.connect, fs.chmod) is one, as nothing says it is a read. `at`: the
  // load or the call. LEAN_BREAK=no-real-act (or no-real-kill): none noted
  noteAct(where, act) { if (isRendering() || broken('no-real-act') || broken('no-real-kill')) return; (this.machineActs ??= []).push({ path: where, act, at: this.loading ? 'load' : 'run' }); if (this.machineActs.length > 50) this.machineActs.splice(25, this.machineActs.length - 50); }
  constructor(seed = 1) {
    this.seed = seed;
    this.trace = [];       // [{op, path, args}]
    this.pending = [];     // timers and jobs armed and not run
    this.timers = { now: 0, queue: [], nextId: 1 }; // the virtual clock: armed callbacks with their due instant; run.mjs fires them in due order (ties by arm order), intervals re-arm, a cleared one leaves no trace
    this.demand = 0;       // count of primitive demands, drives the generator
    this.rng = makeRng(seed);
    this.cache = new Map(); // path -> fake, so the same handle is one handle
    this.calls = new Map(); // path -> number of calls so far
    this.loading = false;   // true while modules load: every answer is a handle
    this.wholeLoad = false; // (design/load-trace-guard.md) the module unit's observation, whose load is the whole run: its load takes LOAD_TRACE_GUARD
    this.clockSeed = null;  // (lane w9ff) the seed the clock's stream was made from
    this.loadSeed = null;   // (lane w9ff, design/w9ff-load-seed.md) when set, the seed the load's answers draw from: the writer's draws load a unit's module under one seed per unit, so every case shares the load a test sets
    this.cbDepth = 0;       // nesting of callbacks the environment is running
    this.shapes = null;     // the unit's spec (defs, literals, strings, regexes, receiver, imports): typed answers draw from it
    this.world = null;      // a full-world input (enterWorld): its turn and the caller's keys, else null
    this.scheduler = null;  // the race explorer's hold (program.mjs): every promise the world answers waits for its release; null is the default schedule
    this.handedLog = null;  // while a render is checked for purity, the world's writes to the objects it was handed (handedMark)
    this.worldSet = null;   // the world search (search.mjs searchWorld): path -> the kind of answer a recipe sets there, else the seeded one
    this.worldEdits = null; // (lane w9bm) the input search's meet changes (search.mjs worldMeetChanges): path -> [{ keys, value }], a primitive inside that answer set, on both sides alike
    this.answered = [];     // the varied answers this run consumed, in order: [{ path, kind }] (the world search's moves)
    this.callAnswers = null; // (lane w9am) while a unit no parent holds is observed for a test: `<path>()#<k>` -> what a call of a fake answered and whether it wrote into what it was handed (new-unit.mjs callbackCalls)
    this.answers = null;    // (lane w9al) while a list, every request of the unit with what the world answered it, in request order (answerOf)
  }
  // clock answers advance with the seeded history and are recorded beside port requests
  clock(path, args = [], op = 'call', precise = false) {
    { const s = this.drawSeed; if (this.clockSeed !== s) { this.clockSeed = s; this.clockRng = makeRng(this.replaySalt ? (s ^ 0x636c6f63 ^ this.replaySalt) : s ^ 0x636c6f63); } } // (lane w9ff) the clock's stream follows the draw seed: the load's while loading, the input's after
    const step = this.clockHeld ? (this.clockHeld.drawn.length ? this.clockHeld.drawn.shift() : this.clockHeld.spare()) : this.clockRng(); // (lane hs-render-pure) the purity check's second render reads the instants the first read (clockMark)
    this.clockDrawn?.push(step);
    const tick = 1 + Math.floor(step * 17);
    if (broken('clock-timeline')) {
      this.clockMillis = (this.clockMillis ?? (this.drawSeed >>> 0) % 1000000) + tick;
    } else {
      const seed = this.drawSeed >>> 0;
      this.clockOrigin ??= seed % 1000000 + (1 + seed % 1000) / 1024;
      this.timers.now += tick;
      const instant = this.clockOrigin + this.timers.now;
      this.clockMillis = precise ? instant : Math.floor(instant);
    }
    this.record(op, path, args.map((x) => render(x)));
    if (this.answers && !this.loading && !broken('new-test-world')) this.answers.push({ op, path, args: args.map((x) => render(x)), clock: this.clockMillis, ...driveTag(this) }); // (lane w9al) the instant handed, before the reader's epoch
    else if (this.loading && this.loadAnswers) this.loadAnswers.push({ op, path, clock: this.clockMillis }); // (lane p-load-world, design/load-clock.md) the instant a read of the clock at load took (new-unit.mjs loadAsk)
    return this.clockMillis;
  }
  // (lane hs-render-pure, design/hs-render-pure.md) the clock is the world's: two renders from the same state render at
  // the same instant. clockMark() before the first render journals its clock steps; clockHold(mark) before the second
  // starts the clock where the first found it and answers the same steps in order (a read past them steps on a spare
  // stream, never the run's); clockRelease(held) leaves the clock where the first render left it, as if the second never ran
  clockMark() { const m = { millis: this.clockMillis, seed: this.clockSeed, now: this.timers.now, origin: this.clockOrigin, drawn: [] }; this.clockDrawn = m.drawn; return m; }
  clockHold(m) {
    const after = { millis: this.clockMillis, now: this.timers.now, origin: this.clockOrigin };
    this.clockDrawn = null;
    if (m.seed == null || m.seed === this.clockSeed) { this.restoreClock(m); this.clockHeld = { drawn: m.drawn.slice(), spare: makeRng((this.drawSeed ^ 0x72656e64) >>> 0) }; } // the stream the first render stepped (or began); a mark taken under another stream (a load in between) holds nothing
    return after;
  }
  restoreClock(mark) {
    this.clockMillis = mark.millis;
    if (!broken('clock-timeline')) { this.timers.now = mark.now; this.clockOrigin = mark.origin; }
  }
  clockRelease(after) { this.clockHeld = null; this.clockDrawn = null; this.restoreClock(after); }
  // A typed answer: the value at `path` generated from its declared shape, seeded by (seed, path) so the same question
  // has the same answer on both sides and in any order. A method member is a callable fake that answers its return
  // type; a service is a fake with typed members.
  typed(path, tspec, optional = false) {
    driveOf(this, path);
    if (tspec?.kind === 'promise') { const value = this.typed(path, tspec.of); const v = Promise.resolve(value); const held = this.scheduler ? this.scheduler.hold(v, path) : v; return namePromise(this, held, path, { value }); } // under the race explorer a promise the world answers is held until the scheduler releases it; otherwise it resolves at once, in call order
    if (this.cache.has(path)) return this.cache.get(path);
    if (!tspec) return this.answer(path);
    if (tspec.kind === 'service' && tspec.awaits) return this.typed(path, tspec.awaits); // a thenable answers what awaiting it yields
    if (tspec.kind === 'service' && !Object.keys(tspec.members ?? {}).length) return this.answer(path); // a handle with no typed member: the varied answer
    if (tspec.kind === 'method' || tspec.kind === 'service' || tspec.kind === 'class') return this.fake(path, tspec);
    if (tspec.kind === 'opaque') return this.answer(path); // a shape the spec could not read: the varied answer (a handle, null, an empty list, ...), so null checks and empty cases still run
    // (the lead, design/reach-gates.md) a bare type parameter names no shape either (`get<T>(type: Constructable<T>): T` called from a
    // file whose call lean did not resolve): what the world answers there is whatever the caller asked for, a service as
    // often as a value, so it is the varied answer too, which the statement's own use shapes (calledHere) and the world
    // search can move; the input pool of a type parameter (gen.mjs: 0, 'a', true, ...) is for a value the unit is handed,
    // and as an answer it made `Container.get(Service).method()` a TypeError on every draw, with no answer to take back.
    // LEAN_BREAK=tparam-answers: the pool's value, as before
    if (tspec.kind === 'tparam' && !broken('tparam-answers')) return this.answer(path);
    if (tspec.kind === 'field') return this.typed(path, tspec.spec, tspec.optional);
    if (tspec.kind === 'function') return this.fake(`${path}#fn`, tspec.returns ? { kind: 'method', returns: tspec.returns } : null);
    const sh = this.shapes ?? {};
    const drawnSeed = createHash('sha256').update(`${this.drawSeed}:typed:${path}`).digest().readUInt32BE(0);
    const h = this.choices?.take('typed',path,drawnSeed) ?? drawnSeed;
    const g = generator(h, sh.defs ?? {}, sh.literals ?? [], 0, sh.strings ?? [], sh.regexes ?? [], null, null, undefined, null, null, { pool: this.inputPool ?? null, grows: false, parsed: sh.parsed ?? null, fixtures: sh.fixtures ?? null }); // (lane w9em) the input's pool its arguments made, read; a string the unit parses; (lane hs-fixture-inputs) the package's harvested records and field values
    (this.typedSpecs ??= new Map()).set(path, tspec); // (lane hs-typed) the declared shape of the answer: run.mjs worldListsOf reads a list's element type from it
    const v = this.edited(path, optional && g.rng() < 0.3 ? undefined : g.gen(tspec, 0, this, path));
    this.cache.set(path, v);
    return v;
  }
  // (lane w9bm) an answer with the search's meet changes at its path applied (search.mjs worldMeetChanges): a primitive
  // inside it (keys) or the answer itself (no keys) takes the value; a holder no longer there leaves it as it was
  // (the lead, design/collection-holds.md) the collection `h` takes the run's object at path `ref`: a Set adds it, a list
  // appends it, a Map (a WeakMap, a WeakSet alike) maps it to a value like its own values, a handle when it has none
  holdIn(h, ref, path) {
    if (!h || typeof h !== 'object' || h.__isFake) return;
    try {
      const inAt = (at) => { let v = this.inputsNow?.[at[0]]; for (const k of at.slice(1)) v = v == null ? undefined : v[k]; return v; }; // (design/member-holds.md) `in:[k, ...keys]`: the run's own input at that place
      const x = ref.startsWith('in:') ? inAt(JSON.parse(ref.slice(3))) : ref.startsWith('lit:') ? JSON.parse(ref.slice(4)) : this.held(ref), tag = Object.prototype.toString.call(h);
      if (x === undefined) return;
      if (tag === '[object Set]') Set.prototype.add.call(h, x);
      else if (tag === '[object WeakSet]') WeakSet.prototype.add.call(h, x);
      else if (tag === '[object Map]') { if (!Map.prototype.has.call(h, x)) { const first = Map.prototype.values.call(h).next(); Map.prototype.set.call(h, x, first.done ? this.fake(`${path}[held]`) : first.value); } }
      else if (tag === '[object WeakMap]') { if (!WeakMap.prototype.has.call(h, x)) WeakMap.prototype.set.call(h, x, this.fake(`${path}[held]`)); }
      else if (Array.isArray(h) && !Array.prototype.includes.call(h, x)) Array.prototype.push.call(h, x);
    } catch { /* a frozen collection keeps its elements; a primitive is no key of a weak collection */ }
  }
  edited(path, v) {
    const es = this.worldEdits?.get(path);
    if (!es) return v;
    for (const { keys, value: set } of es) {
      const value = Array.isArray(set) ? set.slice() : set; // (lane hs-typed) a list the search set (search.mjs worldListChanges): a copy per run, so the unit's writes to it stay in its run
      if (set === OWN_HANDLE_MARK && !keys.length) { if ((v === null || v === undefined) && !broken('own-deref-unblock')) v = this.fake(path); continue; } // (p-reach-guards, design/own-deref-unblock.md) a field the unit dereferenced while the world answered it null: a handle
      if (typeof set === 'string' && set.startsWith(HOLDS_MARK)) { // (the lead, design/collection-holds.md) the collection at this place holds the run's object at `ref`
        let h = v; for (const k of keys) { if (!h || typeof h !== 'object' || h.__isFake) { h = null; break; } h = entryKey(k) ? (isMap(h) ? Map.prototype.get.call(h, k.map) : null) : h[k]; }
        this.holdIn(h, set.slice(HOLDS_MARK.length), path);
        continue;
      }
      if (!keys.length) { v = value; continue; }
      // (lane hs-member-search) a key `{ map: k }` steps into a Map's entry (run.mjs worldLeavesOf); a plain key into a field or an element
      let h = v; for (const k of keys.slice(0, -1)) { if (!h || typeof h !== 'object' || h.__isFake) { h = null; break; } h = entryKey(k) ? (isMap(h) ? Map.prototype.get.call(h, k.map) : null) : h[k]; }
      const last = keys.at(-1);
      if (h && typeof h === 'object' && !h.__isFake) try { if (!entryKey(last)) h[last] = value; else if (isMap(h)) Map.prototype.set.call(h, last.map, value); } catch { /* a frozen holder keeps its value */ }
    }
    return v;
  }
  // A call into the world may change the objects it is handed (SEMANTICS.md, reachable mutation): on a seeded draw (the
  // same on both sides for the same call) every writable primitive field of each plain object handed (an argument, the
  // receiver of a view's method) takes another value of its kind, so a read the candidate moves across the call, or
  // a field it restores, is seen. The draw is per call and per position, so a call that writes nothing runs too; the
  // receiver of a view's method is always written (the few enumerated heaps that make an any value a record are the
  // only inputs that show a write through it, and a fake receiver stands for the call that writes nothing)
  writeHanded(path, values, always = null) {
    if (this.loading) return 0;
    let wrote = 0;
    values.forEach((o, i) => {
      if (!o || typeof o !== 'object' || o.__isFake || Array.isArray(o) || Object.isFrozen(o) || (Object.getPrototypeOf(o) !== Object.prototype && Object.getPrototypeOf(o) !== null)) return;
      const h = createHash('sha256').update(`${this.drawSeed}:write:${path}:${i}`).digest();
      if (o !== always && h.readUInt32BE(0) / 4294967296 >= 0.5) return;
      for (const k of Object.keys(o)) {
        const d = Object.getOwnPropertyDescriptor(o, k);
        if (!d || !Object.hasOwn(d, 'value') || !d.writable) continue;
        const v = d.value, nv = typeof v === 'number' ? (Number.isFinite(v) ? v + 1 : 0) : typeof v === 'string' ? `${v}~` : typeof v === 'boolean' ? !v : undefined;
        if (nv !== undefined) { o[k] = nv; wrote++; this.handedLog?.push({ o, k, was: v, now: nv }); } // seen through the object, by every name of it; journaled while a render is checked for purity (handedMark)
      }
    });
    return wrote;
  }
  // The world's writes to handed objects since a mark, as a journal (exec/run.mjs, the purity check): a render that hands
  // an object to the world sees the world's write, and the check's second render must start from the state the first
  // started from, its world writing the same again (the calls are counted from the same index), or the world's own write
  // reads as the component's impure render. Undone in reverse, each field only while it still holds the world's value:
  // a field the unit wrote after the world is the unit's, never undone, so its own write to what it was handed still shows.
  handedMark() { const outer = this.handedLog; this.handedLog = []; return outer; } // returns the enclosing journal, handed back to handedTake
  handedTake(outer) { const log = this.handedLog ?? []; this.handedLog = outer; return log; }
  handedUndo(log) { for (let i = log.length - 1; i >= 0; i--) { const { o, k, was, now } = log[i]; if (Object.is(o[k], now)) o[k] = was; } }
  handedRedo(log) { for (const { o, k, was, now } of log) if (Object.is(o[k], was)) o[k] = now; }
  // an object the unit holds as an any value too (exec/korat.mjs): its own fields are the object's, a member it lacks
  // is a fake whose call may write the object (its receiver) and what it is handed
  view(path, obj) {
    const env = this;
    (this.viewReceivers ??= new Map());
    return new Proxy(obj, {
      get(t, prop, receiver) {
        if (typeof prop === 'symbol' || prop in t) return Reflect.get(t, prop, receiver);
        if (prop === 'then' || prop === '__isFake' || prop === '__fakePath') return undefined;
        env.record('get', `${path}.${prop}`);
        env.viewReceivers.set(`${path}.${prop}`, t);
        return env.fake(`${path}.${prop}`);
      },
    });
  }
  // the behavioural model of the member a fake path names (exec/fakes/index.mjs), or null: a declared specifier of Node
  // core answers from its model, every other path from the recording proxy alone; the proxy records the operation either way
  modelOf(path) { return modelAt(this, path); }
  // whether a call faults: about one call in twelve, decided by the seed and the call's path
  faultDraw(path) {
    const effective = v => this.choices?.take('fault', path, v) ?? v;
    if (runnerSurface(String(path))) return false; // (lane m-hard-survivors, design/runner-faults.md) a call of a test runner's own API is the harness, not the world: no seeded fault
    if (!broken('fault-once') && FAULT_RATION.active && this.worldSet?.get(`fault:${path}`) === undefined && FAULT_ENDED.has(String(path).replace(/\(\)#\d+$/, '')) && createHash('sha256').update(`${this.drawSeed}:fault-share:${path}`).digest().readUInt32BE(0) % FAULT_SHARE !== 0) return effective(false); // (lane m-hard-survivors, design/fault-once.md) this call site's fault already ended a run of the unit: the fault case is observed; its other answers are drawn now
    const set = this.worldSet?.get(`fault:${path}`); // a world recipe's choice for this call (search.mjs searchWorld): 'fault' or 'ok'
    const h = set === undefined ? createHash('sha256').update(`${this.drawSeed}:fault:${path}`).digest() : null;
    if (isRendering()) return false; // (lane hs-render-requests) a render's reach into a fake never faults
    const fault = effective(set === undefined ? !this.quietFaults && h.readUInt32BE(0) / 4294967296 < 1 / 12 : set === 'fault'); // quietFaults (lane w9bf, exec/drives.mjs): an input of a unit whose change sits in a function it hands out, run with no seeded fault
    if (fault) this.answered.push({ path: `fault:${path}`, kind: 'fault' }); // a fault is an answer of the world too: the world search may take it back
    else if (set === undefined && !this.loading && this.catchMove?.()) this.answered.push({ path: `fault:${path}`, kind: 'ok', alts: ['fault'] }); // (lane w9eo) a call in a try block whose catch holds a change (search.mjs catchTries): the world search may make it fail
    return fault;
  }
  // a member of a handle: typed when the handle's shape names it, a plain answer otherwise
  member(path, prop, tspec) {
    const m = tspec && tspec.kind === 'service' && tspec.members && Object.hasOwn(tspec.members, prop) ? tspec.members[prop] : null;
    return m ? this.typed(`${path}.${prop}`, m) : this.answer(`${path}.${prop}`);
  }
  // arm a timer: kind timeout | interval | immediate | frame | idle; the pending record is the observation (a cleared
  // timer removes it, so a timer that never fires is unobservable, as it is to the outside world)
  arm(kind, fn, ms, args = []) {
    const t = this.timers; const id = t.nextId++;
    const delay = kind === 'immediate' ? 0 : kind === 'frame' ? 16 : kind === 'idle' ? 1 : Math.max(0, Number(ms) || 0);
    const entry = { site: this.siteState?.current?.site ?? null, id, kind, fn, args, due: t.now + delay, interval: kind === 'interval' ? Math.max(1, Number(ms) || 0) : null, order: id, fired: 0 };
    if (t.firing && kind !== 'interval' && sameTimer(t.firing, entry)) entry.turn = true; // (lane hs-other) a timer its own callback arms again (a poll that re-arms in its finally): a loop's next turn (run.mjs runTimers)
    t.queue.push(entry);
    this.pending.push(withSite({ op: { timeout: 'setTimeout', interval: 'setInterval', immediate: 'setImmediate', frame: 'requestAnimationFrame', idle: 'requestIdleCallback' }[kind], ms: kind === 'immediate' ? undefined : delay, id }, this.siteState?.current?.site));
    return id;
  }
  clearTimer(id, op = 'clearTimeout') {
    const t = this.timers; const i = t.queue.findIndex((e) => e.id === id);
    if (i < 0 && t.firing && t.firing.id === id) { t.firing.cleared = true; return; } // the timer whose callback is running (run.mjs runTimers): armed in this run, so nothing is recorded, and an interval is not re-armed (Node: clearInterval in its own callback stops it)
    if (i < 0) { this.record('call', op, [typeof id === 'number' ? id : render(id)]); return; } // a handle this run did not arm (a field, an argument, a value from the world): clearing it is a request to the world, observed; a candidate that drops it differs
    t.queue.splice(i, 1); const j = this.pending.findIndex((e) => e.id === id); if (j >= 0) this.pending.splice(j, 1); // armed and cleared in this run: nothing, as it is to the outside world
  }
  // an operation on a quiet model (exec/fakes: a function of its arguments alone, path.join, a digest, a stated os
  // constant): no request to the world, so not on the trace the two sides are compared by; kept in `computed`, and in
  // the witness record's events (record.mjs sees every operation on a fake)
  compute(op, path, args) {
    if (isRendering()) return; // (lane hs-render-requests)
    this.worldOpCount = (this.worldOpCount ?? 0) + 1; // (lane m-merge-lean) every call into lean's world counts: a load's own throw is told from one that met the world (exec/run.mjs loadInner)
    (this.computed ??= []).push(withSite({ op, path, args: args ?? [] }, this.siteState?.current?.site));
    if (this.computed.length > 20000) throw new BudgetError('more than 20000 computed operations');
  }
  record(op, path, args) {
    pastDeadline(this);
    if (QUIET_PATHS.size && typeof path === 'string') for (const q of QUIET_PATHS) if (path === q || path.startsWith(`${q}.`) || path.startsWith(`${q}(`) || path.startsWith(`${q}[`) || path.startsWith(`${q}#`)) { QUIET_USED.add(q.replace(/^module:(?:node:)?/, '')); break; } // (m-hard-ask, the lead's (iii)) a use of a member read quietly
    if (isRendering()) return; // (lane hs-render-requests) a render's own reach into a fake is no request
    this.worldOpCount = (this.worldOpCount ?? 0) + 1; // (lane m-merge-lean) every call into lean's world counts: a load's own throw is told from one that met the world (exec/run.mjs loadInner)
    // (m-hard-ask) a request that starts, signals or ends a process is never the linker's quiet read, even inside an
    // installed package's own load: the act rule (new-test.mjs PROCESS_ACT) reads it in the load record
    const act = typeof path === 'string' && ACT_PATH.test(path) && !broken('real-act-recorded');
    const named = broken('own-names-trace') ? (args ?? []) : (leanNamesCalls.record++, leanNamesOut(args ?? [])); // (lane m-hard-ask-own-names) a fake may hand the trace a value it built without the render (the fetch fake's request shape): lean's own names in it made one, as in a rendered value
    const entry = withSite({ op, path, args: named, ...(this.linking && !act ? { link: true } : {}), ...(this.loadDrive ? { drive: true } : {}) }, this.siteState?.current?.site); this.trace.push(entry); // (lane p-load-world) `drive`: a request of a function lean's fake ran while the module loaded // (lane w9dj) `link`: the linker's read (new-unit.mjs fake: a synthetic module's exports read at link), never the program's
    if (this.loading && this.wholeLoad) loadEntries.add(entry);
    if (this.trace.length > TRACE_GUARD) this.traceGuard();
  }
  // (design/load-trace-guard.md) the trace past TRACE_GUARD: while loading, the load's own guard; else the run's operations,
  // the load's entries still on the trace set aside (counted once per trace: again when it was emptied or cut)
  traceGuard() {
    if (broken('load-trace-guard')) throw new BudgetError(`more than ${TRACE_GUARD} environment operations`);
    if (this.loading && this.wholeLoad) { if (this.trace.length > LOAD_TRACE_GUARD) throw new BudgetError(`more than ${LOAD_TRACE_GUARD} environment operations`); return; }
    let c = this.loadCount;
    if (!c || this.trace.length < c.len || this.trace[0] !== c.first) c = this.loadCount = { len: this.trace.length, first: this.trace[0], n: this.trace.reduce((k, e) => k + (loadEntries.has(e) ? 1 : 0), 0) };
    if (this.trace.length - c.n > TRACE_GUARD) throw new BudgetError(`more than ${TRACE_GUARD} environment operations`);
  }
  primitive(kind, path) {
    pastDeadline(this);
    // deterministic per (seed, demand index): the same demand sequence gives the same value on both sides
    const demand = isRendering() ? 'render' : this.demand++;
    const index = demand === 'render' ? demand : this.choices?.take(kind,path,demand) ?? demand;
    const h = createHash('sha256').update(`${this.drawSeed}:${index}:${kind}:${path}`).digest(); // (lane hs-render-requests) a render's demand moves no draw of the unit's
    const u = h.readUInt32BE(0) / 4294967296;
    if (kind === 'number') return Math.floor(u * 200) - 50;
    if (kind === 'string') return `s${h.readUInt16BE(4).toString(36)}`;
    return u > 0.5;
  }
  // (lane m-hard-ask-typeof-kind) the world's answer a kind test met (search.mjs KIND_SETS): `rec` a plain record whose
  // members are answers of the world (the handle a declared object type draws, fake `object`); `items` a list of one
  // element, the world's answer at `<path>.0` (a handle unless the recipe sets that path too)
  kindSet(path, set) {
    if (set === 'rec') return this.fake(path, null, 'object');
    const p = `${path}.0`, s = this.worldSet?.get(p);
    if (s !== undefined && !KIND_SET_VALUES.has(s)) return [this.answer(p)];
    const el = s !== undefined ? this.kindSet(p, s) : this.fake(p);
    if (!isReading()) this.answered.push({ path: p, kind: worldKind(el) });
    (this.untyped ??= new Set()).add(p);
    return [el];
  }
  // (lane m-hard-ask-shape-gaps) the body text an outside call returns (an adapter's reply: fetch's row) is an answer of the
  // world like any other: its path is listed (answered, untyped) and a recipe's edit at that path replaces the drawn text
  // with the text the search chose (search.mjs replyChanges: the JSON texts the unit's reads of the parse shape). Only a
  // text stands there: a body is text. The drawn text otherwise, as before. LEAN_BREAK=reply-body-moves: the drawn text
  replyText(path, drawn) {
    if (broken('reply-body-moves') || typeof path !== 'string') return drawn;
    if (this.cache.has(path)) return this.cache.get(path);
    let v = this.edited(path, drawn);
    if (typeof v !== 'string') v = drawn;
    this.cache.set(path, v);
    if (!isReading()) this.answered.push({ path, kind: worldKind(v) });
    (this.untyped ??= new Set()).add(path); (this.replyPaths ??= new Set()).add(path);
    return v;
  }
  // the elements of the list a fake stands for: two, none past depth 8 (a fake tree is finite); on a full-world input
  // 1, 2 or 3 by its turn, so a unit that tells one element from several meets both
  listSize(path) { return depthOf(path) > 8 ? 0 : this.world ? 1 + (this.world.turn % 3) : 2; }
  // What a request answers: mostly another fake, sometimes a concrete empty or falsy value, so that null checks,
  // empty lists and error branches run. The choice depends on the seed and the path only, so both sides see the same
  // answer to the same question; a field read twice answers the same way.
  answer(path) {
    if (this.cache.has(path)) return this.cache.get(path);
    // while a module loads (schemas, decorators, constants), and for a module's own members, the answer is always
    // a handle: varied answers are for what the unit itself asks at run time
    { const v = this.meetOf(path); if (v !== undefined) { this.cache.set(path, v); if (!isReading()) this.answered.push({ path, kind: worldKind(v) }); (this.untyped ??= new Set()).add(path); return v; } } // (lane hs-writer-meets) a read the unit compares with a value, on the writer's draws: that value (meetOf), a callback handle's member too
    if (!this.loading && path.startsWith('module:') && !path.includes('(') && !broken('module-state-answers')) return this.moduleState(path); // (p-reach-guards, design/module-state-answers.md)
    if (this.loading || (path.startsWith('module:') && !path.includes('('))) return this.fake(path);
    if (path.startsWith('drive#')) return this.drawn(path); // a read through a drive's argument draws like the argument
    const leaf = (depthOf(path) > FAKE_DEPTH || pathSize(path) > FAKE_PATH) && !broken('fake-finite-depth'); // (lane w9bs) a fake tree is finite, as its lists are (listSize): past FAKE_DEPTH reads a member is a leaf (null), on every input, so a walk along the world's links (`n = n.parentNode || n.host`) ends there, not at the path budget
    if (this.world) { const m = path.match(/\.([A-Za-z_$][\w$]*)$/); const v = this.edited(path, m && this.world.keys.has(m[1]) ? this.world.keys.get(m[1]) : leaf ? null : this.fake(path)); this.cache.set(path, v); (this.untyped ??= new Set()).add(path); return v; } // a full-world input: every read a handle, a field named like a key the caller passed holds that key
    const h = createHash('sha256').update(`${this.drawSeed}:answer:${path}`).digest();
    const u = h.readUInt32BE(0) / 4294967296;
    const d = depthOf(path);
    let v;
    const set = d === 0 ? undefined : this.worldSet?.get(path); // a world recipe's answer: one of the same menu, on both sides alike
    if (set !== undefined) v = KIND_SET_VALUES.has(set) ? this.kindSet(path, set) : set === 'fake' || set.startsWith('proto:') ? this.fake(path) : set.startsWith('ref:') ? this.held(set.slice(4)) : set.startsWith('lit:') ? JSON.parse(set.slice(4)) : set.startsWith('num:') ? Number(set.slice(4)) : set.startsWith('cls:') ? classAnswer(this, set.slice(4)) : WORLD_VALUES[set](); // `lit:<json>`: a literal a guard compares the read against (exec/compared.mjs), outside the menu; `num:<text>` a number JSON cannot hold (NaN, -0; exec/conversions.mjs)
    else {
      let choice;
      if (leaf) choice = 'null';
      else if (d === 0 || u < 0.55 || this.calledHere(path) || this.handlesOnly) choice = 'fake';
      else if (u < 0.65) choice = 'null';
      else if (u < 0.72) choice = 'undefined';
      else if (u < 0.79) choice = 'list';
      else if (u < 0.85) choice = 'empty';
      else if (u < 0.90) choice = 'zero';
      else if (u < 0.95) choice = 'false';
      else choice = 'true';
      choice = this.choices?.take('menu',path,choice) ?? choice;
      // (design/bound-receivers.md) the answer of a call the running statement binds to a name a method is later called
      // on is a handle or a falsy value, never a truthy non-object (an empty list, true) that passes a truth test and then
      // throws `x.m is not a function` on lean's account. The writer's path only (siteState.writerTruth); the pair path's
      // twin waits for its own measurement. LEAN_BREAK=bound-receivers: the menu's value, as before
      if ((choice === 'list' || choice === 'true') && this.siteState?.writerTruth && !broken('bound-receivers')) { const m = /\.([A-Za-z_$][\w$]*)\(\)#\d+$/.exec(path); if (m && boundForMethods(this.siteState?.current?.site, m[1])) choice = 'fake'; }
      v = choice === 'fake' ? this.fake(path) : WORLD_VALUES[choice]();
    }
    v = this.edited(path, v);
    this.cache.set(path, v);
    if (d > 0) { if (!isReading()) this.answered.push({ path, kind: worldKind(v) }); (this.untyped ??= new Set()).add(path); } // (lane w9bm) untyped: the paths answered from the untyped menu, where a meet may set any primitive
    return v;
  }
  // (lane hs-reach-chains, design/hs-reach-chains.md) the object the run holds at a path (search.mjs worldMeetChanges
  // `ref:<path>`, an object met in a lookup): the handle made there (an input's, the receiver's, an answer's), the same
  // object the unit holds; a path the run has not answered yet takes a handle of its own
  held(p) { return this.cache.has(p) ? this.cache.get(p) : this.fake(p); }
  // (p-reach-guards, design/module-state-answers.md) a member of a module lean answers (`module:<spec>.<name>`, deeper
  // `module:shared/Internals.default.T.gesture`) read while the unit runs is that module's state or its build flag
  // (`disableLegacyMode`, `Internals.T` a transition or null): a handle, as before, on every draw; and a world answer
  // the search may set (`untyped`, `answered`; a recipe's world edits and world-kind sets apply), so a gate on it
  // (`transition !== null`, `if (transition.gesture) throw`) takes its other outcome by the meets and the world search.
  // A member the running statement calls stays a handle. LEAN_BREAK=module-state-answers: a handle the search never sets
  moduleState(path) {
    let v = this.fake(path);
    if (this.calledHere(path)) return v;
    // (lane m-hard-ask-world-holds, design/world-holds.md) a member of a module lean could not load (the environment's
    // module: run.mjs loadOrEnvironment, env.unloadable) has no known shape: its handle, which no set or edit moves, so a
    // difference through it stays one lean cannot show (run.mjs unloadableOnly). LEAN_BREAK=world-holds: settable, as before
    const held = !broken('world-holds');
    if (held && this.unloadable?.size) for (const spec of this.unloadable.keys()) { const base = `module:${spec}`; if (path.startsWith(base) && (path.length === base.length || '.(#['.includes(path[base.length]))) return v; }
    const handle = v;
    const set = this.worldSet?.get(path);
    if (set !== undefined) v = KIND_SET_VALUES.has(set) ? this.kindSet(path, set) : set === 'fake' || set.startsWith('proto:') ? v : set.startsWith('ref:') ? this.held(set.slice(4)) : set.startsWith('lit:') ? JSON.parse(set.slice(4)) : set.startsWith('num:') ? Number(set.slice(4)) : set.startsWith('cls:') ? classAnswer(this, set.slice(4)) : (WORLD_VALUES[set] ?? (() => v))();
    v = this.edited(path, v);
    if (held && !hostHolds(path, v)) v = handle; // (lane m-hard-ask-world-holds) a value the host member cannot hold (an environment value null): the set does not stand
    this.cache.set(path, v);
    if (!isReading()) this.answered.push({ path, kind: worldKind(v) });
    (this.untyped ??= new Set()).add(path);
    return v;
  }
  // (lane hs-reach-chains, design/hs-reach-chains.md) a member of a handle under a symbol key that is no protocol of the
  // language (not one of Symbol's own: `Symbol.iterator`, `Symbol.toPrimitive`, ...) is the program's own state behind a
  // key its module made (`event[event_symbol]`, a stream's `dest[kState]`): a member read like a named one, the world's
  // varied answer at `<path>[Symbol(<description>)]` (answer: a handle, null, an empty list, ...; the search's moves and
  // meets set it), the same on both sides (each side's module makes its own symbol of that description). A plain handle
  // of a type lean reads whole declares no such member: `undefined` unless the search set it, as for a named member it
  // does not declare. Before, every such read was `undefined` and no move could set it. Lane B's runs only: no request of
  // the trace, none of the writer's records (a test cannot restate it), none while modules load.
  // LEAN_BREAK=hs-reach-chains-symbol-members: `undefined`, as before
  symbolMember(path, prop, declares = null) {
    if (WELL_KNOWN.has(prop) || this.loading || isReading() || this.writerDraws || this.answers || broken('hs-reach-chains-symbol-members')) return undefined;
    const at = `${path}[${String(prop)}]`;
    if (declares) return this.edited(at, undefined);
    return this.answer(at);
  }
  // (lane hs-planted-reach, design/hs-planted-reach.md) a cell of the unit's own module (cells.mjs) at the call's first
  // read: the value it holds (its load value, or what the load's own code set), unless the search set another there (a
  // world change at `cell:<file>.<name>`: a meet's value, worldEdits; a kind of the menu, worldSet). The read is an
  // answer of the untyped menu's kind (answered, untyped), so the meets may set any primitive there; no request of the
  // trace: by itself it changes no observation. A cell that starts holding a value keeps its type (`let count = 0`
  // holds numbers only: a counter the program increments is never `undefined`, and the two sides may spell the
  // increment apart there), so an answer of another type the search set is refused and the read is the value held;
  // a cell that starts absent (`let node`, `= null`) may hold anything, and is an untyped leaf. Once per path and run
  cell(path, v) {
    if (this.cache.has(path)) return this.cache.get(path);
    const kind = v === null || v === undefined ? null : typeof v, keeps = (x) => !kind || (x !== null && x !== undefined && typeof x === kind);
    const set = this.worldSet?.get(path);
    let x = v;
    if (set !== undefined) { const y = KIND_SET_VALUES.has(set) ? this.kindSet(path, set) : set === 'fake' || set.startsWith('proto:') ? this.fake(path) : set.startsWith('lit:') ? JSON.parse(set.slice(4)) : set.startsWith('num:') ? Number(set.slice(4)) : set.startsWith('cls:') ? classAnswer(this, set.slice(4)) : WORLD_VALUES[set](); if (keeps(y)) x = y; }
    const e = this.edited(path, x); if (keeps(e)) x = e;
    this.cache.set(path, x);
    if (!isReading()) this.answered.push({ path, kind: worldKind(x) });
    if (!kind) (this.untyped ??= new Set()).add(path); // a typed start: the meets set it only to a value of its own type (worldMeetChanges)
    return x;
  }
  // (lane hs-writer-meets, design/hs-writer-meets.md) on the test writer's draws, an untyped answer of a member the unit
  // compares with a value (spec.mjs meets, compared.mjs writerMeets) is that value on MEET_SHARE of the draws, by the seed
  // and the path on a hash of its own (every other answer draws as before): a literal it is compared against, or, read as
  // a lookup's key, a name an object of the unit may be keyed by: a string literal of its reach (compared.mjs
  // writerMeets names) or a key of the input's own objects (gen.mjs inputKeys). A member the running statement calls stays a
  // function. Lane B's runs make no such draw (its own search moves the world: search.mjs searchWorld `lit:`, the meets).
  // undefined: no meet, the menu answers
  meetOf(path) {
    if (!this.writerDraws || broken('hs-writer-meets') || this.loading || this.world || depthOf(path) === 0 || path.startsWith('drive#') || (path.startsWith('module:') && !/[(#]/.test(path)) || this.worldSet?.has(path) || this.calledHere(path)) return undefined; // a drive's argument draws from the unit's pools already (drawn); a module's own member is its export, a handle
    const meets = this.shapes?.meets; const k = meets && path.slice(path.lastIndexOf('.') + 1).replace(/#\d+$/, ''); const m = k && meets.get(k); // a member's name, a call's `m()` (compared.mjs pathKey)
    if (!m) return undefined;
    const xs = [...m.values, ...(m.lookup ? [...(meets.names ?? []), ...(this.inputKeys ?? []).filter((x) => !meets.names?.includes(x))] : [])];
    if (!xs.length) return undefined;
    const h = createHash('sha256').update(`${this.drawSeed}:meet:${path}`).digest();
    return h.readUInt32BE(0) / 4294967296 < MEET_SHARE ? xs[h.readUInt32BE(4) % xs.length] : undefined;
  }
  // A member the running statement calls and reads nowhere else (called.mjs; design/w9bd-early-exit.md,
  // fake-callable-member): the world answers it a handle, a function whose call answers as every world call does (a
  // handle, a dead value by its draw, a fault on its seeded draw), never a dead value the call would throw on as `x is not
  // a function`, the world's refusal and not the program's. A typed member keeps its declared type (typed); a world
  // recipe's answer stands (the world search may still set it absent). LEAN_BREAK=fake-callable-member: the menu alone.
  calledHere(path) {
    if (broken('fake-callable-member')) return false;
    const m = /\.([A-Za-z_$][\w$]*)$/.exec(path);
    return !!m && callsMember(this.siteState?.current?.site, m[1]);
  }
  // A drawn argument of a drive (exec/run.mjs driveWindow) and every answer read through it: about two times in five a
  // fake (an object of the world, whose reads draw again), otherwise a value of the unit's own pools (the strings and
  // numbers its source compares against, spec.mjs) or a plain edge (null, undefined, true, false, 0, '', an empty
  // list); chosen by the seed and the path only, so both sides are handed the same values, and another input (another
  // seed) hands other ones: a callback that compares against a constant meets that constant on some input.
  drawn(path, here = true) { // here: whether a statement of the unit is reading it now (calledHere); a fill drawn before the function runs is not (instances.mjs)
    driveOf(this, path);
    if (this.cache.has(path)) return this.cache.get(path);
    if (this.loading || depthOf(path) > 8) return this.fake(path);
    const sh = this.shapes ?? {};
    const pool = [...(sh.strings ?? []), ...(sh.literals ?? []), null, undefined, true, false, 0, '', EMPTY_LIST];
    const bits = createHash('sha256').update(`${this.drawSeed}:drawn:${path}`).digest().readUInt32BE(0);
    const u = (this.choices?.take('drawn',path,bits) ?? bits) / 4294967296;
    const parsed = sh.jsonKeys?.length && depthOf(path) > 0 && sh.jsonKeys.includes(/\.([A-Za-z_$][\w$]*)$/.exec(path)?.[1]); // (lane hs-state) a member the unit hands to JSON.parse: a JSON text one time in five
    let v = u < 0.4 || (here && this.calledHere(path)) ? this.fake(path) : parsed && u < 0.6 ? JSON_TEXTS[Math.floor(((u - 0.4) / 0.2) * JSON_TEXTS.length)] : pool[Math.min(pool.length - 1, Math.floor(((u - 0.4) / 0.6) * pool.length))];
    if (v === EMPTY_LIST) v = [];
    // (design/drive-draws-answered.md) a member read through a drive's argument (`drive#k[.callj].argi.<member>...`) is an
    // answer of the world like any other: listed as answered and untyped (no type reached it), and the recipe's change
    // at its path applies (a kind, as answer() applies it; an edit, as every answer takes it), so the moves the search
    // has for a world answer (unblock after a throw, the truth changes, a compare's meet) reach it. What is drawn is
    // unchanged. LEAN_BREAK=drive-draws-answered: none of it, as before
    // the writer's path only (siteState.writerTruth, armed by the writer's meets, as the truth rules read it): on the pair
    // path such a change turned pair library_parse's verdict (tests/reply-parse-reads.mjs red)
    if (here && !this.loading && this.siteState?.writerTruth && !broken('drive-draws-answered') && DRIVE_MEMBER.test(path)) {
      const set = this.worldSet?.get(path);
      if (set === 'fake') v = this.fake(path); else if (set !== undefined && KIND_SET_VALUES.has(set)) v = this.kindSet(path, set);
      v = this.edited(path, v);
      if (!isReading()) this.answered.push({ path, kind: worldKind(v) });
      (this.untyped ??= new Set()).add(path);
    }
    // (design/survivor-clock-meets.md) a recipe's change at a drive's call answer (`drive#k.arg0.until.getTime()#1`), the
    // place a clock meet names: applied on every writer run (writerDraws: the case's run, its rerun and a mutant's replay
    // alike), never on the pair path. LEAN_BREAK=survivor-clock-meets: the drawn value, as before
    else if (!this.loading && this.writerDraws && !broken('survivor-clock-meets') && /\)#\d+$/.test(path) && this.worldEdits?.has(path)) v = this.edited(path, v);
    this.cache.set(path, v);
    return v;
  }
  // `shape` (lane w9ed, design/w9ed-stand-in-shape.md): 'object' for a handle drawn for a declared object type
  // (declared.mjs standInShape), else the handle as before: a callable proxy
  fake(path, tspec = null, shape = null) {
    if (pathSize(path) > 400) throw new BudgetError('a fake path longer than 400 characters (unbounded recursion through the environment)');
    if (tspec?.module) { const lib = libraryTypeFake(this, path, tspec); if (lib) return lib; } // a value of a library type a model knows (exec/fakes/lib, design/w2d-library-rows.md): the model over this proxy
    const key = path;
    if (this.cache.has(key)) return this.cache.get(key);
    const typedMember = tspec && tspec.kind === 'service' && tspec.members ? (prop) => Object.hasOwn(tspec.members, prop) : () => false;
    const env = this;
    // (lane w9ed) a handle of an object type is a plain object, as every value of the type is: not callable (a host function
    // that checks its argument's kind sees an object), its prototype Object's, no iteration and no `length` but a member
    // read, coerced by Object.prototype's own toString and valueOf (the literal a test builds coerces so), and, for a type
    // lean reads whole (spec.mjs `declares`, not `open`), a member the type does not declare is absent: the read is
    // recorded and answers undefined (LEAN_BREAK=w9ed-declared-members: a handle, as for a type lean cannot read whole)
    const plain = shape === 'object';
    const declares = plain && tspec?.kind === 'service' && Array.isArray(tspec.declares) && !tspec.open && !broken('w9ed-declared-members') ? new Set(tspec.declares) : null;
    const target = plain ? {} : function fakeTarget() {};
    // a plain handle's own keys are none, as the literal's; (lane hs-load-closers-2, design/hs-load-closers-2-keys.md) a
    // callable handle's none either: its path is lean's own bookkeeping (read through the get trap above), no member of the
    // world, so a key listing of it (`Object.keys`, `Object.values`, a spread, a for-in) lists what a test's handle stub
    // lists: nothing. LEAN_BREAK=hs-load-closers-2-handle-keys: the path an enumerable key of a callable handle, as before
    Object.defineProperty(target, '__fakePath', { value: path, enumerable: !plain && broken('hs-load-closers-2-handle-keys'), writable: true, configurable: true });
    let defined = null; // (lane w9bm) the properties the unit defined on this handle (the defineProperty trap)
    const core = coreShape(env, path); let self = null; // (m-hard-ask) a core module's own shape, in a second attempt
    const handler = {
      get(t, prop, receiver) {
        if (prop === '__isFake') return true;
        if (prop === '__fakePath') return path;
        pastDeadline(env);
        if (defined && defined.has(prop)) return Reflect.get(t, prop, receiver); // (lane w9bm) a property the unit defined on the handle: what it defined (an accessor's getter runs on the handle)
        if (core && env.loading && typeof prop === 'string' && !(prop in core)) { env.compute('get', `${path}.${prop}`); return undefined; } // (m-hard-ask) a member the runtime's own module lacks: absent, as in Node
        if (prop === 'then') return handedThen(receiver); // never thenable, but an answer awaited after the callbacks its call ran (settleAfterHanded)
        if (prop === 'catch' || prop === 'finally') { return (h) => { env.record('call', `${path}.${prop}`, [typeof h === 'function' ? render(h) : String(h)]); return receiver; }; } // a promise-shaped chain on a fake: the handler is recorded by its handle (and driven like every escaped function), the fake flows on
        if (plain && (prop === Symbol.toPrimitive || prop === 'valueOf' || prop === 'toString') && !typedMember(prop)) return Reflect.get(t, prop, receiver); // (lane w9ed) an object's own coercion (Object.prototype's), no seeded answer
        if (plain && prop === Symbol.iterator) return undefined; // (lane w9ed) an object is no list: its `length` and `forEach` are members like any other (below)
        if (!plain && prop === Symbol.toPrimitive) return fakeMember(`${path}[Symbol.toPrimitive]`, (h) => coerced(env, path, 'toPrimitive', h === 'string' ? env.primitive('string', path) : env.primitive('number', path)));
        if (!plain && prop === 'valueOf') return fakeMember(`${path}.valueOf`, () => coerced(env, path, 'valueOf', env.primitive('number', path)));
        if (!plain && prop === 'toString') return fakeMember(`${path}.toString`, () => coerced(env, path, 'toString', env.primitive('string', path)));
        if (!plain && prop === Symbol.iterator) return function* () { const n = env.listSize(path); listShape(env, path, n); for (let i = 0; i < n; i++) yield listElement(env, `${path}[${i}]`, env.answer(`${path}[${i}]`)); }; // a fake tree is finite: deep levels are empty; (lane w9ec) the shape and each element the writer's record
        if (prop === Symbol.asyncIterator) return undefined;
        // (lane m-hard-ask, design/real-or-fake.md, the lead's (iii)) in a second attempt at load, a data member of a core object
        // that lean does not model (process.release, moduleLoadList, _events: a package copying process) is lean's handle, read
        // quietly; only a use of it is a request (a deeper read, a call, a coercion to a primitive, code lean does not hold
        // reading it): the handle's own traps. The row names each member read so (quietCoreReads). LEAN_BREAK=core-quiet-members
        // (the lead: right by construction) only a member whose real kind is an object is quiet, read once from the real core
        // object at its first read (typeof only): its handle is one stable plain object, so === and typeof agree with the runner
        const kind = core && env.loading && typeof prop === 'string' && Object.hasOwn(core, prop) ? coreKind(path, core, prop) : null; // a primitive (title, pid, version) is never quiet: its read stays as before
        // any other member lean does not model (a primitive, an object with its own coercion) is a request even inside an
        // installed package's own load, never the linker's quiet read: its answer is lean's, not the runner's
        // (the lead's quiet by confirmation) a member a copy of the core object reads (the names a key listing gave, each once
        // after it) that is not a plain object: a stand-in of its real kind (read once from the real object, by kind only),
        // provisional: pr.mjs gives it a second value of the same kind and keeps a written test only if nothing moved, and
        // then only once the repository's runner passes it. A member lean's model answers (the platform, the runtime's
        // identity) is provisional too when a copy reads it: the copy holds no stated value. LEAN_BREAK=provisional-members
        if (kind && kind !== 'object' && kind !== 'function' && !(env.modelOf(`${path}.${prop}`)?.object) && env.coreCopies?.get(path)?.delete(prop) && !broken('core-quiet-members') && !broken('provisional-members')) { if (kind === 'undefined') { env.compute('get', `${path}.${prop}`); return undefined; } /* the real kind is undefined: exact by kind */ const pv = provisionalOf(core[prop]); if (pv) { const member = `${path.replace(/^module:(?:node:)?/, '')}.${prop}`; PROVISIONAL.set(member, { member, kind: pv.kind, first: pv.show(0), second: pv.show(1) }); env.compute('get', `${path}.${prop}`); return pv.make(process.env.LEAN_PROVISIONAL_VARIANT === '1' ? 1 : 0); } }
        if (kind && kind !== 'object' && kind !== 'function' && !env.modelOf(`${path}.${prop}`) && !broken('core-quiet-members')) { const was = env.linking; env.linking = false; try { env.record('get', `${path}.${prop}`); } finally { env.linking = was; } return readAnswer(env, `${path}.${prop}`, env.answer(`${path}.${prop}`)); }
        if (kind === 'object' && (!env.modelOf(`${path}.${prop}`) || (!env.modelOf(`${path}.${prop}`).object && env.coreCopies?.get(path)?.delete(prop))) && !broken('core-quiet-members')) { /* a copy reads a modelled plain object too (process.versions): quiet, so the copy states nothing */ QUIET_CORE.set(`${path.replace(/^module:(?:node:)?/, '')}.${prop}`, kind); QUIET_PATHS.add(`${path}.${prop}`); env.compute('get', `${path}.${prop}`); return env.fake(`${path}.${prop}`, null, 'object'); }
        if (typeof prop === 'string') { const m = env.modelOf(`${path}.${prop}`); if (m) { const own = !m.quiet && core && env.loading; env[m.quiet || own ? 'compute' : 'record']('get', `${path}.${prop}`); const v = m.value ? m.value() : env.fake(`${path}.${prop}`); if (!m.quiet && !own) readAnswer(env, `${path}.${prop}`, v); return v; } } // a member a behavioural fake holds: its field's value, or a fake whose call the model answers; (m-hard-ask) in a second attempt a member it holds read at load (a field, or a function before any call) asks nothing
        if (core && env.loading && typeof prop === 'string' && Object.hasOwn(core, prop) && typeof core[prop] === 'function') { env.compute('get', `${path}.${prop}`); return env.fake(`${path}.${prop}`); } // (m-hard-ask) a function member read at load: the read asks nothing (a call of it is a request, as before) // a member a behavioural fake holds: its field's value, or a fake whose call the model answers
        if (typeof prop === 'string' && typedMember(prop)) { env.record('get', `${path}.${prop}`); return readAnswer(env, `${path}.${prop}`, env.member(path, prop, tspec)); }
        if (declares && typeof prop === 'string' && !declares.has(prop)) { env.record('get', `${path}.${prop}`); return readAnswer(env, `${path}.${prop}`, broken('hs-planted-reach-handle-members') ? undefined : env.edited(`${path}.${prop}`, undefined)); } // (lane w9ed) a member the type does not declare; (lane hs-planted-reach) unless the search set it (a compared member's value)
        if (!plain && typeof prop === 'string' && Object.hasOwn(ITERATION, prop) && !env.loading) return iterationMethod(env, receiver, path, prop); // an iteration method: the fake is read as an array when the call hands it a callback
        if (!plain && prop === 'length') return listShape(env, path, env.listSize(path)); // the length of the array a fake stands for is its drawn shape and asks nothing of the world, as the iterator asks nothing: a loop that reads it once (forEach) and one that reads it per step (a counted for) make the same requests
        if (prop === 'constructor') return Object;
        if (typeof prop === 'symbol') return env.symbolMember(path, prop, declares);
        env.record('get', `${path}.${String(prop)}`);
        return readAnswer(env, `${path}.${String(prop)}`, plain ? env.answer(`${path}.${String(prop)}`) : listLookup(env, receiver, path, prop, env.answer(`${path}.${String(prop)}`)));
      },
      set(t, prop, value) { env.record('set', `${path}.${String(prop)}`, [render(value)]); if (typeof prop === 'string') env.modelOf(`${path}.${prop}`)?.set?.(value); if (typeof value === 'function' && !value.__isFake && env.knownCallables) env.knownCallables.push({ path: `${path}.${String(prop)}`, fn: value }); return true; }, // a handler assigned to the environment: a program may call it later
      has(t, prop) { env.record('has', `${path}.${String(prop)}`); if (defined && defined.has(prop)) return true; if (declares && typeof prop === 'string') return declares.has(prop); /* (lane w9ed) a type lean reads whole has the members it declares */ const m = typeof prop === 'string' ? env.modelOf(`${path}.${prop}`) : null; return m?.has ? !!m.has() : false; },
      deleteProperty(t, prop) { env.record('delete', `${path}.${String(prop)}`); if (typeof prop === 'string') env.modelOf(`${path}.${prop}`)?.delete?.(); if (defined && defined.delete(prop)) Reflect.deleteProperty(t, prop); return true; },
      // (lanes w9bs, w9bm; design/w9cc-merge.md) Object.defineProperty or Reflect.defineProperty on a handle of the world
      // (a proxy on an event, a getter installed on a request): a write the world sees, as `set` is, recorded as `define`
      // with its value or the accessors it installs (`accessor:get,set`), and the property is the handle's own from then
      // on (the get above), until deleted. Without the trap the define fell on the proxy's hidden target, unrecorded and
      // unread. LEAN_BREAK=fake-define or LEAN_BREAK=w9bm-define-on-handle: as before, no trap
      defineProperty(t, prop, desc) {
        if (broken('fake-define') || broken('w9bm-define-on-handle')) return Reflect.defineProperty(t, prop, desc);
        env.record('define', `${path}.${String(prop)}`, [desc && Object.hasOwn(desc, 'value') ? render(desc.value) : `accessor:${['get', 'set'].filter((k) => typeof desc?.[k] === 'function').join(',')}`]);
        if (!Reflect.defineProperty(t, prop, { ...desc, configurable: true })) return false;
        (defined ??= new Set()).add(prop);
        return true;
      },
      apply(t, thisArg, args) { return env.answers && !env.loading && !env.modelOf(path)?.quiet ? answerOf(env, { op: 'call', path, args }, (entry) => handler.request(t, thisArg, args, entry)) : handler.request(t, thisArg, args); }, // (lane w9al) a quiet model's call is no request: the real module computes the same
      request(t, thisArg, args, entry = null) { // `entry` (lane hs-newcode-callbacks): the writer's record of this call (answerOf), which names the callbacks run
        const model = env.modelOf(path); let handedRuns = null, ranHanded = 0; // (lane q-world-tests) the promises of the callbacks this call ran (settleAfterHanded)
        env[model?.quiet ? 'compute' : 'record']('call', path, args.map((x) => render(x)));
        if (model?.call) { // a behavioural fake answers from its state (exec/fakes): the call is recorded as every call is; a call that can fail still faults on its seeded draw, as the model's own failure (a rejected promise, an error handed to the callback)
          const k = (env.calls.get(path) ?? 0) + 1; env.calls.set(path, k);
          if (!model.pure && !env.loading && env.cbDepth === 0 && env.faultDraw(`${path}()#${k}`)) { env.record('fault', path, []); const error = new Error(`fault: ${path}`); programBuilt.add(error); if (model.onFault) return model.onFault(error, args, k, path); throw error; }
          if (env.loading && env.loadAnswers && model.pure && !broken('load-builtin-answers')) { const v = model.call(declaredArgs(model.params, args), thisArg, k, path, entry); env.loadAnswers.push({ op: 'call', path, shown: { returns: render(v) } }); return v; } // (m-merge-lean, design/load-builtin-answers.md) a pure model's answer at load, for the test that restates it
          return model.call(declaredArgs(model.params, args), thisArg, k, path, entry); // `entry` (lane hs-http-server): the writer's record, where a model names the functions it ran
        }
        if (!model?.quiet) standIn(env, path); // (lane r3-no-real-act) no model answers it: the stand-in is lean's, the act is unknown
        // called with a real function first (a class or member decorator, a wrapper): the callee keeps what it was
        // given, so the result is undefined and the decorated class stays the class
        if (env.loading && args.length && typeof args[0] === 'function' && !args[0].__isFake) { // a wrapper or a decorator run while the module loads
          env.loadDrive = (env.loadDrive ?? 0) + 1; // (lane p-load-world, design/load-drives.md) what the functions run here request is lean's drive, tagged on the trace (record `drive`)
          try { for (const a of args) if (typeof a === 'function' && !a.__isFake && a.length <= 2 && !/^class\s/.test(Function.prototype.toString.call(a))) { try { const r = a(env.fake(`${path}#cb.arg0`), env.fake(`${path}#cb.arg1`)); if (r && typeof r.then === 'function') r.catch(() => {}); } catch (e) { env.record('callback-throw', path, [String(e && e.message)]); } } } finally { env.loadDrive--; }
          // the result is a callable fake: a decorator factory's product can be applied by __param, and the loader's
          // own __decorate never lets a decorator's result replace the class
        }
        const k = (env.calls.get(path) ?? 0) + 1; env.calls.set(path, k); // every call is its own transition: two reads of a clock are two values
        if (entry && !env.loading && !broken('hs-world-callbacks')) entry.ran ??= []; // (lane hs-newcode-callbacks) the generic fake: the functions it runs are named below (none when it faults or nests past CB_DEPTH)
        const wrote = env.writeHanded(`${path}()#${k}`, [...args, env.viewReceivers?.get(path)], env.viewReceivers?.get(path)); // the call may change what it is handed
        // a call into the world may fault: on a seeded draw (the same on both sides for the same call) it throws, so that
        // catch paths and error handling run and a dropped or changed handler is a difference the trace shows
        if (!env.loading && env.cbDepth === 0 && env.faultDraw(`${path}()#${k}`)) { env.record('fault', path, []); const error = new Error(`fault: ${path}`); programBuilt.add(error); if (tspec?.returns?.kind === 'promise') { const r = Promise.reject(error); return namePromise(env, env.scheduler ? env.scheduler.hold(r, `${path}()#${k}`) : r, `${path}()#${k}`, { reason: error }); } throw error; }
        // at run time a callback argument is invoked once with fakes, so its own reads reach the trace
        if (!env.loading) {
          const cbs = [];
          for (const [at, a] of args.entries()) {
            if (typeof a === 'function' && !a.__isFake) cbs.push([a, '', at]);
            else if (a && typeof a === 'object' && !a.__isFake && !Array.isArray(a) && (optionsBag(a) || broken('handed-instances'))) for (const k of Object.keys(a)) if (typeof a[k] === 'function' && !a[k].__isFake) cbs.push([a[k], '.' + k, at, k]); // (the lead, design/handed-instances.md) a plain object alone is an options bag; an instance of a class keeps its fields
          }
          for (const [a, tag] of cbs) if (env.knownCallables && !/^class\s/.test(Function.prototype.toString.call(a))) env.knownCallables.push({ path: path + tag, fn: a }); // a callback handed to the environment: a program may fire it again
          for (const [a, tag, at, key] of cbs) if (a.length <= 2 && !/^class\s/.test(Function.prototype.toString.call(a))) { ranHanded++; const r = runHanded(env, path, a, tag, at, key, entry); if (r) (handedRuns ??= []).push(r); }
        }
        const answer = tspec && tspec.kind === 'method' ? env.typed(`${path}()#${k}`, siteReturns(tspec, args)) : env.answer(`${path}()#${k}`); // the declared return type answers, else the varied answer
        const settled = handedRuns ? settleAfterHanded(answer, handedRuns, !!env.answers) : answer; // (lane m-world-restate) named only on the writer's runs (env.answers)
        // Preserve the generic dependency's own answer at load. An opaque answer is
        // identified by its actual cached reference. No unit result enters this record.
        if (env.loading && env.loadAnswers?.length === 0 && !broken('import-value-replay') && !model &&
            !wrote && !env.loadDrive && settled === answer && typeof answer === 'function') {
          const key = `${path}()#${k}`;
          if (env.cache.get(key) === answer && answer.__isFake === true && answer.__fakePath === key &&
              Object.getPrototypeOf(answer) === Function.prototype) {
            env.loadAnswers.push({ importCall: path, identity: key, prototype: 'Function.prototype', rawArgs: args });
          }
        }
        env.callAnswers?.set(`${path}()#${k}`, { value: answer, wrote, ran: ranHanded }); // ran (design/handed-instances.md): the handed functions this call ran
        return settled;
      },
      construct(t, args, nt) { const made = env.answers && !env.loading && !env.modelOf(path)?.quiet ? answerOf(env, { op: 'new', path, args }, () => handler.made(t, args)) : handler.made(t, args); return subclassInstance(made, nt, p, args); },
      made(t, args) { const model = env.modelOf(path); env[model?.quiet ? 'compute' : 'record']('new', path, args.map((x) => render(x))); if (!model?.construct && !model?.quiet) standIn(env, path); if (model?.construct) return model.construct(args); const k = (env.calls.get(path) ?? 0) + 1; env.calls.set(path, k); if (tspec && tspec.kind === 'class') return madeWith(env.typed(`new ${path}#${k}`, tspec.instance), args); return madeWith(env.fake(`new ${path}#${k}`), args); },
      getPrototypeOf() { const pr = protoAt(env, path); if (pr) return pr; return plain ? Object.prototype : Function.prototype; }, // (lane m-reach, design/m-reach-class-meets.md) an object of the class a class test asked for
      ownKeys(t) { if (core && env.loading) { env.compute('keys', path); if (!broken('core-quiet-members')) (env.coreCopies ??= new Map()).set(path, new Set(Object.keys(core))); return [...new Set([...Reflect.ownKeys(t), ...Object.keys(core)])]; } env.record('keys', path); return Reflect.ownKeys(t); },
      getOwnPropertyDescriptor(t, prop) { const own = Reflect.getOwnPropertyDescriptor(t, prop); if (!own && core && env.loading && typeof prop === 'string' && Object.hasOwn(core, prop)) return { configurable: true, enumerable: true, get: () => self[prop] }; return own; },
    };
    const p = new Proxy(target, handler); self = p;
    this.cache.set(key, p);
    return p;
  }
  // the module fake: `require('x')` gives a fake whose members are fakes; default export is itself
  // a library with a fake (exec/fakes/lib, design/w2d-library-rows.md) answers with its behavioural module; LEAN_LIBRARY_FAKES=0 keeps the proxy
  module(name) { return libraryFake(this, name) ?? this.fake(`module:${name}`, this.shapes?.imports?.[name] ?? null); }
}

// (lane hs-typed-world, design/hs-typed-world.md) the answer type of a call of a typed member that the program calls at
// several places (spec.mjs callMember `sites`): the sites of the file whose code makes the call (the nearest frame of
// the call's stack outside lean's own code: a project file lean loaded, named by the absolute path it was compiled under; any
// other file is the unit's own, which each side loads under its own name, so both sides take its sites alike), the
// first whose literal arguments the call's own arguments equal, else that file's first; with no site of the file, the
// member's returns. LEAN_BREAK=hs-typed-world-sites: the member's returns on every call
const LEAN_CODE = path.dirname(path.dirname(fileURLToPath(import.meta.url))); // langs/ts
const OWN_CODE = ['exec', 'vendor', 'translate'].map((d) => path.join(LEAN_CODE, d) + path.sep); // lean's own code loaded by path (its modules load as file: URLs, never absolute paths); a pair's files under tests/ are a program's
// the injected stop of tests/guard-host-state.mjs (LEAN_LEDGER_TEST_FAULT=spin-in:caller-file): the window spins once open, so a
// guard's timeout surely ends the call inside it, read once when the module loads
const SPIN_IN_CALLER_FILE = process.env.LEAN_LEDGER_TEST_FAULT === 'spin-in:caller-file';
// (lane m-hard-survivors-host-truth) the window's two values, lean's own, registered by identity
const FRAMES_HOOK = ownValue('Error.prepareStackTrace', (_, fs) => fs, 'exec/fake.mjs callerFile');
ownValue('Error.stackTraceLimit', 40, 'exec/fake.mjs callerFile');
// the injected leak of tests/host-truth.mjs (LEAN_LEDGER_TEST_FAULT=leak-at-load): the window's hook set when this module
// loads, outside any guard, and never put back (the path a guard's own hold cannot see)
if (process.env.LEAN_LEDGER_TEST_FAULT === 'leak-at-load') Error.prepareStackTrace = FRAMES_HOOK;
export function callerFile() {
  const limit = Error.stackTraceLimit, prepare = Error.prepareStackTrace;
  let frames = [];
  try { Error.stackTraceLimit = 40; Error.prepareStackTrace = FRAMES_HOOK; if (SPIN_IN_CALLER_FILE) for (;;) { /* the injected stop's target */ } frames = new Error().stack; } catch { frames = []; } finally { Error.stackTraceLimit = limit; Error.prepareStackTrace = prepare; }
  for (const f of Array.isArray(frames) ? frames : []) { let n = null; try { n = f.getFileName(); } catch { n = null; } if (!n || !path.isAbsolute(n) || OWN_CODE.some((d) => n.startsWith(d))) continue; return n; }
  return null;
}
function siteReturns(tspec, args) {
  if (!tspec.sites || broken('hs-typed-world-sites')) return tspec.returns;
  const from = callerFile();
  const here = tspec.sites.filter((x) => x.file === (from && tspec.sites.some((y) => y.file === from) ? from : null));
  // (the lead, design/reach-gates.md) a key `{ named }`: the argument handed is a class or a function of that name; an
  // `exact` site answers only a call its key matches (spec.mjs: the sites of a member whose answer is a type parameter)
  // a class of a module lean stands in for is a handle: its name is the last member of the handle's path
  const nameOf = (a) => { try { return a.__isFake === true ? String(a.__fakePath ?? '').split('.').pop().replace(/[#(].*$/, '') : a.name; } catch { return null; } };
  const eq = (a, v) => (v && typeof v === 'object' && Object.hasOwn(v, 'named') ? typeof a === 'function' && nameOf(a) === v.named : a === v);
  return (here.find((x) => x.args.every(([i, v]) => eq(args[i], v))) ?? here.find((x) => !x.exact))?.returns ?? tspec.returns;
}

// (lane w9al) The answers of the world, as a test restates them (new-unit.mjs runNew, new-test.mjs stubsOf): while
// `env.answers` is a list, each request of the unit (a call or `new` of a fake, a read of a fake's member, the clock,
// Math.random, fetch) is entered in request order with its arguments as rendered and what the world answered: `returns`,
// `throws`, or, for a promise the world made, `resolves`/`rejects` with its settled value. A request handed a function of
// the unit is marked `callback` (the world runs it: no stub restates that). The entry is made when the request starts, so a
// request a callback makes inside another is entered after it. LEAN_BREAK=new-test-world: nothing is entered.
// an error the world raised keeps its own fields (Node's code, errno, syscall, path), which a unit reads to tell errors apart
const answerValue = (v) => { const r = render(v); if (!isError(v) || !r || typeof r !== 'object') return r; const own = {}; try { for (const k of Object.keys(v)) if (k !== 'message' && k !== 'stack' && ['string', 'number', 'boolean'].includes(typeof v[k])) own[k] = v[k]; } catch { /* a value that refuses its keys gives none */ } return Object.keys(own).length ? { ...r, $fields: own } : r; };
export function answerShown(v) {
  if (promiseName(v)) { const n = promiseNames.get(v); return Object.hasOwn(n, 'reason') ? { rejects: answerValue(n.reason) } : { resolves: answerValue(n.value) }; }
  return { returns: render(v) };
}
const handsFunction = (args) => args.some((a) => (typeof a === 'function' && !a.__isFake) || (a && typeof a === 'object' && !a.__isFake && !Array.isArray(a) && (() => { try { return Object.values(a).some((x) => typeof x === 'function' && !x.__isFake); } catch { return false; } })()));
// (lane hs-newcode-callbacks) the drive a writer's answer was made in (run.mjs driveOne draws `drive#<k>.arg0` first, then
// runs the function): the answers past it are that drive's, so the writer can set a drive's answers aside with its requests
// (new-test.mjs worldStubDrives). Only the writer's runs keep answers (env.answers), so lane B's runs are unchanged
const DRIVE_FIRST = /^(drive#[^.]+)\.arg0$/;
function driveOf(env, path) { if (env.answers && typeof path === 'string') { const m = DRIVE_FIRST.exec(path); if (m) env.answerDrive = m[1]; } }
const driveTag = (env) => (env.answerDrive && !broken('hs-world-callbacks') ? { drive: env.answerDrive } : {});
export function answerOf(env, { op, path, args = [] }, run) {
  if (!env.answers || broken('new-test-world')) return run(null);
  const entry = { op, path, args: args.map((x) => render(x)), ...(handsFunction(args) ? { callback: true } : {}), ...driveTag(env) };
  env.answers.push(entry);
  let v; try { v = run(entry); } catch (e) { entry.shown ??= { throws: answerValue(e) }; throw e; }
  entry.shown ??= answerShown(v);
  return v;
}
// (lane w9ec, design/w9ec-handle-lists.md) A handle read as a list: its length read, or iterated (for…of, a spread,
// Array.from, destructuring). The list's shape (listSize) and its elements (`answer(path[i])`) are lean's draw, so the
// writer's record holds them as it holds a member read: `{ op: 'list', path, size }` when the shape is read, and an
// element yielded is a read of `path[i]` with its answer (an element read by index, `path.0`, is a member read already).
// Entered in `env.answers` alone, never on the trace: a loop reading `length` per step and a forEach reading it once ask
// the world the same, so the two sides' traces stay what they were. LEAN_BREAK=w9ec-list-reads: none is entered
const COERCED_MIN = 3, COERCED_KEPT = 256; // a coerced text shorter than this is too common to tell whose it is; the texts kept a run
const listed = (env) => env.answers && !env.loading && !broken('new-test-world') && !broken('w9ec-list-reads');
function listShape(env, path, size) { if (listed(env)) env.answers.push({ op: 'list', path, size, ...driveTag(env) }); return size; }
function listElement(env, path, v) { if (listed(env)) env.answers.push({ op: 'get', path, shown: { returns: render(v) }, ...driveTag(env) }); return v; }
// (lane hs-coerced-handles, design/hs-coerced-handles.md) a handle the unit coerced to a primitive (`n > 3`, `0 + n`,
// String(label), a template, an explicit `valueOf()`/`toString()`): the seeded primitive lean answered, by the coercion
// that asked (`toPrimitive`, `valueOf`, `toString`), in the writer's record alone, as a list's shape is: never on the trace
// the two sides are compared by. The writer restates the handle as that primitive (new-test.mjs inputsOf `$coerce`).
// LEAN_BREAK=hs-coerced-handles-record: no record, as before
function coerced(env, path, via, v) {
  // (m-merge-lean, design/parser-coerced.md) the text a handle gave when coerced to a string, by its path, so a built-in
  // parser handed a string that holds it can be met at that path (run.mjs parseSeen, search.mjs parseMeetCoerced).
  // LEAN_BREAK=parser-coerced: none kept
  if (typeof v === 'string' && v.length >= COERCED_MIN && !broken('parser-coerced')) { const m = (env.coercedTexts ??= new Map()); if (m.size < COERCED_KEPT || m.has(v)) { const s = m.get(v) ?? new Set(); s.add(path); m.set(v, s); } }
  if (QUIET_PATHS.size && [...QUIET_PATHS].some((q) => path === q || path.startsWith(`${q}.`) || path.startsWith(`${q}(`) || path.startsWith(`${q}[`))) env.record('get', `${path}[Symbol.${via === 'toPrimitive' ? 'toPrimitive' : via}]`); // (m-hard-ask, the lead's (iii)) a coercion of a member read quietly is a use
  if (env.answers && !env.loading && !broken('new-test-world') && !broken('hs-coerced-handles-record')) env.answers.push({ op: 'coerce', path, via, shown: { returns: v }, ...driveTag(env) });
  // (lane m-tail-proof, design/load-coercions.md) a handle coerced while a module loads: the primitive lean answered, by the
  // handle's path, for the stand-in a test writes to answer the same coercion. LEAN_BREAK=load-coercions: none kept
  else if (env.loading && env.loadCoercions && !broken('load-coercions') && env.loadCoercions.length < 200) env.loadCoercions.push({ path, via, returns: v });
  return v;
}
function readAnswer(env, path, v) {
  if (env.answers && !env.loading && !broken('new-test-world')) env.answers.push({ op: 'get', path, shown: { returns: render(v) }, ...driveTag(env) });
  else if (env.loading && env.loadAnswers && (env.fakeModels?.byPath.get(path) || platformMember({ op: 'get', path }))) env.loadAnswers.push({ op: 'get', path, shown: { returns: render(v) } }); // (lane w9do) a read of a behavioural model the module's load made, with what lean answered it (new-unit.mjs loadAsk); (lane hs-world-globals) a platform object's member typed a primitive, lean's drawn value of its type
  return v;
}

// A function the unit handed a world call, run once at the call on two handles of the world (`<call>#cb<tag>.arg0`,
// `.arg1`), as the generic fake runs every function it is handed and as a behavioural model runs a listener it is handed
// (exec/fakes/http.mjs: a request handler). A callback that recurses through the environment (a visitor over fakes,
// `forEachChild(node, visit)`) meets a finite world: past CB_DEPTH nested callbacks the fake runs no further callback, as
// its iterator yields nothing past depth 8, so the visitor returns at the leaves, the same on both sides
// (design/fake-recursion.md). (lane hs-newcode-callbacks, design/hs-newcode-callbacks.md) the run named on the call's
// record (`entry.ran`, when the writer keeps one): which argument, the handles it was handed, whether it threw; the
// writer's stub runs it so (new-test.mjs worldOf, ranOnce)
// (lane q-world-tests, design/fake-subclass-instance.md) `super(...)` of a class the program extends from a lacking
// package's class (`class Greet extends Command`, `class FooError extends UserError`) reaches the fake's construct trap
// with the subclass as `new.target`. The fake's construction (a handle) was returned as it is, and the engine made it the
// subclass's `this`: the subclass's own methods, fields and identity were gone (`command.run()` answered the fake's
// `run`, `instanceof Greet` false). The instance is now an object of the subclass (its prototype `new.target.prototype`):
// what the subclass's prototypes and the instance itself hold is theirs, every other member is the fake construction's
// (a world read on its path, `new module:<pkg>.<Class>#k`, as before); `__isFake`/`__fakePath` are the construction's, so
// the made-class and made-message readings see it. A `new` of the fake class itself is unchanged.
// LEAN_BREAK=fake-subclass-instance: the construction alone, as before
const ownsFakePath = (q) => { try { return Object.prototype.hasOwnProperty.call(q, '__fakePath'); } catch { return false; } };
function subclassInstance(made, nt, cls, args) {
  if (!nt || nt === cls || typeof nt !== 'function' || ownsFakePath(nt) || !isFakeHandle(made) || broken('fake-subclass-instance')) return made; // a fake new.target (the class itself, another handle of it; own path, not a subclass's inherited one): unchanged, nothing read
  let proto; try { proto = nt.prototype; } catch { return made; }
  if (proto === null || (typeof proto !== 'object' && typeof proto !== 'function') || ownsFakePath(proto)) return made;
  const theirs = (prop) => { for (let q = target; q; q = Object.getPrototypeOf(q)) { if (ownsFakePath(q)) return false; if (Object.prototype.hasOwnProperty.call(q, prop)) return true; } return false; };
  const target = Object.create(proto);
  const inst = new Proxy(target, {
    get(t, prop, receiver) { return theirs(prop) ? Reflect.get(t, prop, receiver) : made[prop]; },
    has(t, prop) { return theirs(prop) || prop in made; },
    set(t, prop, value, receiver) { return theirs(prop) ? Reflect.set(t, prop, value, receiver) : Reflect.defineProperty(t, prop, { value, writable: true, enumerable: true, configurable: true }); }, // the instance's own field (`this.x = ...` in the subclass)
  });
  return madeWith(inst, args);
}
// (lane q-world-tests, design/handed-callback-settles.md) A call of the world that ran a callback it was handed
// (runHanded) and got a promise back from it: the package holds its answer until the callback settles, as a lock, a
// transaction or a retry wrapper does (`await lock.acquire(key, async () => { config = await build(); })`, then
// `config.x`). The answer, a handle, is awaited after those promises (its `then`, once), and a declared Promise (a typed
// answer) is chained after them, so the unit reads what its own callback wrote; a handle never awaited is unchanged. The
// callback's outcome is not the answer's (a rejection inside it is the callback's, recorded as before). LEAN_BREAK=handed-callback-settles: the handle settles at once, as before
const handedSettles = new WeakMap();
function settleAfterHanded(answer, runs, writer = false) {
  if (broken('handed-callback-settles')) return answer;
  if (isFakeHandle(answer)) { handedSettles.set(answer, Promise.allSettled(runs)); return answer; }
  if (answer instanceof Promise || (answer && typeof answer === 'object' && Object.prototype.toString.call(answer) === '[object Promise]')) {
    const p = answer.constructor.resolve(Promise.allSettled(runs)).then(() => answer); p.catch(() => {});
    // (lane m-world-restate, design/m-world-handed-settles.md) the chained promise settles as the world's promise did: it keeps
    // that promise's name and value, so the writer reads the answer (`resolves`) where it read an unnamed promise, a value no
    // test restates. LEAN_BREAK=m-world-handed-settles: unnamed, as before
    if (writer && promiseNames.has(answer) && !broken('m-world-handed-settles')) promiseNames.set(p, promiseNames.get(answer)); // the writer's runs only: lane B's pair runs compare a named promise by its label, and keep theirs
    return p;
  } // a declared Promise (typed answer): the same promise, after the callbacks
  return answer;
}
function handedThen(receiver) {
  const wait = handedSettles.get(receiver); if (!wait) return undefined;
  return (resolve, reject) => wait.then(() => { handedSettles.delete(receiver); resolve(receiver); }, reject);
}
// (the lead, design/handed-instances.md) an options bag: a plain object, its prototype the root one (of any realm) or none
const optionsBag = (o) => { const p = Object.getPrototypeOf(o); return p === null || Object.getPrototypeOf(p) === null; };
export function runHanded(env, path, a, tag, at, key, entry) {
  if (env.cbDepth >= CB_DEPTH) return;
  env.cbDepth++;
  const ran = entry?.ran ? { at, ...(key !== undefined ? { key } : {}), handles: [`${path}#cb${tag}.arg0`, `${path}#cb${tag}.arg1`] } : null;
  if (ran) entry.ran.push(ran);
  try { const r = a(env.fake(`${path}#cb${tag}.arg0`), env.fake(`${path}#cb${tag}.arg1`)); if (r && typeof r.then === 'function') { r.catch(() => {}); return r; } }
  catch (e) { if (e instanceof BudgetError) throw e; if (e instanceof RangeError) throw new BudgetError('stack overflow inside a callback'); env.record('callback-throw', path + tag, [String(e && e.message)]); if (ran) ran.threw = true; }
  finally { env.cbDepth--; }
}

// The iteration methods a fake answers like an array. Called with a function, the fake is read as an array: its length
// and its elements are reads of the fake (`get X.length`, `get X.0`, ...), the same reads an indexed loop over it makes,
// and the callback runs over those elements in order, as Array.prototype runs it over an array-like. A throw inside the
// callback is the unit's throw, never caught here; `some`, `every` and `find` stop where a real array stops. Called
// otherwise (a service's `find(query)`), the member is the fake's plain answer, read and called as before. While a
// module loads the member is the plain answer too.
// (lane hs-reach-chains, design/hs-reach-chains.md) An object met in a lookup by identity (`path.indexOf(node)`,
// `list.includes(this)`, `seen.has(o)`): the argument a handle (an input's, the receiver's, an answer of the world's),
// the collection's elements handles too. The meet (search.mjs worldMeetChanges): an element the world answered may be
// that very object (`into` := `ref:<the argument's path>`), and an argument the world answered may be one of the elements
// (`refs`), so the lookup finds it at the place it has. Null when neither side is a handle. LEAN_BREAK=hs-reach-chains-object-meets: none
const MEET_REFS = 3;
export function objectMeetOf(x, keys) {
  if (!isFakeHandle(x) || broken('hs-reach-chains-object-meets')) return null;
  const refs = []; for (const k of keys) if (isFakeHandle(k) && k !== x && refs.length < MEET_REFS && !refs.includes(String(k.__fakePath))) refs.push(String(k.__fakePath));
  if (!refs.length || keys.includes(x)) return null;
  return { a: undefined, at: String(x.__fakePath), bs: [], refs, into: refs, ref: String(x.__fakePath), lookup: true };
}
const isFakeHandle = (x) => !!x && (typeof x === 'object' || typeof x === 'function') && x.__isFake === true;
// (lane hs-reach-chains) a handle read as a list, its lookup member the world answered as a function: called with an
// object (no text, no number: what only a list's lookup takes), the lookup is the list's own over its elements (read
// as forEach reads them), recorded as a meet of the run (objectMeetOf); with anything else the world's function answers,
// as before. The member's read is the world's as before. LEAN_BREAK=hs-reach-chains-object-meets: the world's function
const LOOKUPS = new Set(['indexOf', 'includes', 'lastIndexOf']);
function listLookup(env, self, path, prop, member) {
  if (typeof member !== 'function' || !LOOKUPS.has(prop) || env.loading || broken('hs-reach-chains-object-meets')) return member;
  const key = `${path}.${prop}`, memo = (env.lookupMethods ??= new Map());
  if (memo.has(key) && memo.get(key).member === member) return memo.get(key).method;
  const method = function (...args) {
    const x = args[0];
    if (x === null || (typeof x !== 'object' && typeof x !== 'function')) return Reflect.apply(member, this, args);
    const n = elementsOf(self), xs = []; for (let k = 0; k < n; k++) xs.push(self[k]);
    const ms = env.siteState?.meets; if (Array.isArray(ms) && ms.length < 64) { const m = objectMeetOf(x, xs); if (m && !ms.some((y) => y.at === m.at && y.refs && y.refs.join() === m.refs.join())) ms.push(m); }
    const i = prop === 'lastIndexOf' ? xs.lastIndexOf(x) : xs.indexOf(x);
    return prop === 'includes' ? i >= 0 : i;
  };
  memo.set(key, { member, method });
  return method;
}
const elementsOf = (self) => { const n = Number(self.length); return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; };
const ITERATION = {
  forEach(self, [cb, thisArg]) { const n = elementsOf(self); for (let k = 0; k < n; k++) Reflect.apply(cb, thisArg, [self[k], k, self]); return undefined; },
  map(self, [cb, thisArg]) { const n = elementsOf(self), out = []; for (let k = 0; k < n; k++) out.push(Reflect.apply(cb, thisArg, [self[k], k, self])); return out; },
  filter(self, [cb, thisArg]) { const n = elementsOf(self), out = []; for (let k = 0; k < n; k++) { const v = self[k]; if (Reflect.apply(cb, thisArg, [v, k, self])) out.push(v); } return out; },
  some(self, [cb, thisArg]) { const n = elementsOf(self); for (let k = 0; k < n; k++) if (Reflect.apply(cb, thisArg, [self[k], k, self])) return true; return false; },
  every(self, [cb, thisArg]) { const n = elementsOf(self); for (let k = 0; k < n; k++) if (!Reflect.apply(cb, thisArg, [self[k], k, self])) return false; return true; },
  find(self, [cb, thisArg]) { const n = elementsOf(self); for (let k = 0; k < n; k++) { const v = self[k]; if (Reflect.apply(cb, thisArg, [v, k, self])) return v; } return undefined; },
  flatMap(self, [cb, thisArg]) { const n = elementsOf(self), out = []; for (let k = 0; k < n; k++) { const r = Reflect.apply(cb, thisArg, [self[k], k, self]); if (Array.isArray(r)) out.push(...r); else out.push(r); } return out; },
  reduce(self, args) {
    const [cb] = args; const n = elementsOf(self); let k = 0, acc;
    if (args.length >= 2) acc = args[1];
    else { if (n === 0) throw new TypeError('Reduce of empty array with no initial value'); acc = self[0]; k = 1; }
    for (; k < n; k++) acc = Reflect.apply(cb, undefined, [acc, self[k], k, self]);
    return acc;
  },
};
function iterationMethod(env, self, path, name) {
  const key = `${path}.${name}`;
  const memo = (env.iterationMethods ??= new Map()); // one function per member, so a member read twice is one value
  if (memo.has(key)) return memo.get(key);
  const method = function (...args) {
    if (typeof args[0] === 'function' && !args[0].__isFake) return ITERATION[name](self, args);
    env.record('get', key);
    const member = env.answer(key);
    if (typeof member !== 'function') throw new TypeError(`${name} is not a function`);
    return Reflect.apply(member, this, args);
  };
  memo.set(key, method);
  return method;
}

// A promise object the world answers (a typed call or field, a faulted call) or the input holds is named by its
// creation: `promise#N from <path>`, N the order in which its path first made a promise in this run, the path the
// fake's own (call counter included). Two runs that hand the outside, or return, a different promise object at the
// same position differ, even when both settle to the same value; the name never depends on a memory address, so one
// side's runs are deterministic. A promise the unit makes itself (an async function's result, a `.then` product, a
// `new Promise`) stays anonymous.
const promiseNames = new WeakMap(); // promise -> { label, value } or { label, reason }
export function namePromise(env, p, path, settled) {
  if (!p || typeof p !== 'object' || promiseNames.has(p)) return p;
  let label = `promise from ${path}`;
  if (env) { const seq = (env.promiseSeq ??= new Map()); if (!seq.has(path)) seq.set(path, seq.size + 1); label = `promise#${seq.get(path)} from ${path}`; }
  promiseNames.set(p, { label, ...settled });
  return p;
}
// the name of a promise the world or the input made, or null (not a promise, or one the unit made)
export const promiseName = (v) => (v && (typeof v === 'object' || typeof v === 'function') && typeof v.then === 'function' ? promiseNames.get(v)?.label ?? null : null);

// An error is observed by its class and own fields, and by its message only when the PROGRAM built it (owner, 29 Oct):
// an error the engine raises (`null.size`, a failed JSON.parse, a bad RegExp) carries a message ECMA-262 leaves to the
// implementation, V8 prints source text into it (its CallPrinter: `n.toUpperCase is not a function`), so the text is no
// outcome; a message a `new Error(m)` wrote is program data. The sandbox hands the unit its Error classes wrapped in
// programConstructor (exec/run.mjs sandbox): an error made through them, `new`, called, or as the `super()` of a class
// extending them, is marked program-built; every other value with the internal [[ErrorData]] slot was raised by the
// engine, in either realm (the context's intrinsics raise `TypeError`s of their own realm; a host built-in handed to the
// unit, JSON or RegExp, raises the host's). The fake world's own faults (a drawn `fault:` error) are lean's text and are
// marked too. The wrapper forwards everything else: `instanceof`, the prototype chain, the statics; `Error.prototype.constructor`
// stays the engine's own class, so `e.constructor === Error` inside the unit reads false where a bare engine reads true.
export const programBuilt = new WeakSet();
const isError = (v) => v instanceof Error || Object.prototype.toString.call(v) === '[object Error]';
export const programConstructor = (C) => new Proxy(C, {
  construct(t, args, nt) { const e = Reflect.construct(t, args, nt); if (isError(e)) programBuilt.add(e); return e; },
  apply(t, self, args) { const e = Reflect.apply(t, self, args); if (isError(e)) programBuilt.add(e); return e; },
});
const engineRaised = (v) => !programBuilt.has(v);
// A V8 stack frame line: four spaces, `at`, then a location the engine writes (`file:line:column`, `<anonymous>`,
// `native`, `index N`, `unknown location`). A stack names the file and the columns of the copy that ran, which differ
// between a parent and a candidate by construction; the header (class and message) is the Error's behaviour, the frames
// are not. A line that only starts with `at` and has no such location is the unit's own text and stays.
const FRAME = /^ {4}at [^\n]*(?::\d+:\d+\)?|<anonymous>\)?|\(native\)|\(index \d+\)|\(unknown location\))$/;
// Where lean put the two copies is not a behaviour of the unit. A path the unit reads (`__filename`, `__dirname`,
// `import.meta.url`, a file name inside a message) names the directory each side was loaded from, and the two differ by
// construction (a temporary folder beside the project, a candidate file under another name). `setRoots` is told both
// sides' directories once per pair; a rendered string shows each as `<root>`, and each side's unit file, when the two
// are named differently, as `<unit file>`. A path of another place is untouched.
let rootPatterns = [];
export function setRoots({ dirs = [], files = [] } = {}) {
  const make = (list, token) => {
    const all = [...new Set(list.filter((x) => typeof x === 'string' && x.length > 1 && x !== '/'))].sort((a, b) => b.length - a.length);
    return all.length ? { re: new RegExp(`(?<![A-Za-z0-9_.~-])(?:${all.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![A-Za-z0-9_-])`, 'g'), token } : null;
  };
  rootPatterns = [make(files, '<unit file>'), make(dirs, '<root>')].filter(Boolean);
}
export const withoutRoots = (s) => { for (const { re, token } of rootPatterns) s = s.replace(re, token); return s; };
// (lane m-hard-ask-own-names, design/own-names.md) the ONE function that makes lean's own names one name in a value the two
// sides are compared by: a string as the render shows it (withoutFrames, then withoutRoots: the exact directories and unit
// files this pair was loaded from, setRoots), an array or a plain record by each element and own data property, anything
// else as it is. Only plain data is walked (an own data property, never a getter, never a fake or a host object), and a
// value with nothing to change is returned as the same object. Used by the render (every rendered string) and by
// Env.record (every trace entry's arguments, which a fake may build without the render: the fetch fake's request shape).
// LEAN_BREAK=own-names-trace: the trace's arguments as given, as before (the render keeps its own form).
export function leanNamesOut(v, seen = new Set()) {
  if (typeof v === 'string') return withoutRoots(withoutFrames(v));
  if (!v || typeof v !== 'object' || v.__isFake || seen.has(v)) return v;
  const proto = Object.getPrototypeOf(v);
  if (!Array.isArray(v) && proto !== Object.prototype && proto !== null) return v;
  seen.add(v);
  try {
    if (Array.isArray(v)) { let out = null; for (let i = 0; i < v.length; i++) { const d = Object.getOwnPropertyDescriptor(v, i); if (!d || !('value' in d)) continue; const x = leanNamesOut(d.value, seen); if (x !== d.value) { out ??= v.slice(); out[i] = x; } } return out ?? v; }
    let out = null;
    for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(v))) { if (!('value' in d) || !d.enumerable) continue; const x = leanNamesOut(d.value, seen); if (x !== d.value) { out ??= { ...v }; out[k] = x; } }
    return out ?? v;
  } finally { seen.delete(v); }
}
export const leanNamesCalls = { record: 0 }; // (own-names) the trace entries whose arguments went through leanNamesOut (tests/own-names.mjs)
export function withoutFrames(s) {
  if (!s.includes('\n    at ')) return s;
  const lines = s.split('\n'), kept = lines.filter((l, i) => i === 0 || !FRAME.test(l));
  return kept.length === lines.length ? s : kept.join('\n');
}

// A rendering of a value for the trace and for outcome comparison: fakes by path, objects structurally, a function by its
// handle (escapeHandle below: never its text; what it does is the drive's observation, exec/run.mjs driveWindow).
// With `share` (renderDrawn), an object reached more than once is named: its first sight is `{ $ref: k, value }`, every
// later sight `{ $ref: k }`, so two positions holding one object show the same name; without it, nothing changes.
// (lane hs-render-requests) lean's own rendering is no request of the unit's: a value's accessor that render evaluates (an
// error's `message` getter that stringifies a field, a `toJSON` a stringify reaches) may call into a fake, and that call is
// neither recorded, nor drawn from the world's demand, nor faulted. A fault thrown inside render ended the run (the worker's
// loop drained at `fault: drive#k.arg1.path[1].toJSON`, or the runner exited 1 from a ZodError's message getter) and the
// unit was lost as ASK. LEAN_BREAK=hs-render-requests: the traps answer a render's call as a unit's, as before
let rendering = 0, looking = 0;
// (lane m-world-restate, design/m-world-own-look.md) lean's own look into a value of the world: the writer's receiver asks
// whether a name is the class's (`name in receiver`, which walks the prototype chain into a package class lean's world
// answers) and lists the class's methods to record their calls. Neither is a request of the unit's: as a render's reach,
// it is not recorded, not faulted and draws nothing of the unit's demand. LEAN_BREAK=m-world-own-look: recorded, as before
export const ownLook = (fn) => { looking++; try { return fn(); } finally { looking--; } };
export const isRendering = () => (rendering > 0 && !broken('hs-render-requests')) || (looking > 0 && !broken('m-world-own-look'));
// (lane m-merge-lean-render-total) the kinds of value a run met that the render cannot show without changing them (an
// iterator: reading it advances it; a WeakRef, a WeakMap: their content is not enumerable; a kind of internal slots with
// no reading; a property whose getter throws). Each is rendered as the mark { $unreadable: <kind> } and recorded here
// for the unit's run: exec/run.mjs claims no same while one was met (the row asks, naming the kinds). A mark is equal to
// itself in the rendering, so it never reads as a difference: a false difference is no more allowed than a false same.
const unreadableSeen = new Set();
export const resetUnreadable = () => { unreadableSeen.clear(); iteratorBoundSeen.length = 0; };
// (lane m-hard-ask-driven-iterator) an iterator lean itself stepped on both sides, every step read equal, and not done
// when its steps ended: lean knows this call's observation is incomplete, so no same is claimed (the mark 'an iterator
// not done at the bound'), and the row keeps why: where it was stepped and how many steps (run.mjs `bound.iterators`)
const iteratorBoundSeen = [];
export const noteIteratorBound = (where, steps) => { unreadableSeen.add('an iterator not done at the bound'); iteratorBoundSeen.push({ where, steps }); };
export const iteratorBounds = () => iteratorBoundSeen.slice();
export const unreadableKinds = () => [...unreadableSeen].sort();
const renderTotal = () => !broken('render-total');
const unreadable = (kind, extra = {}) => { unreadableSeen.add(kind); return { $unreadable: kind, ...extra }; };
export const noteUnreadable = (kind) => { unreadableSeen.add(kind); }; // a kind met outside a rendering (run.mjs driveCall)
// (lane m-merge-lean-render-whole) three of those kinds read whole, each by a rule of its value kind and its own switch:
// - a property whose getter throws (render-getter-throws): the throw is the property's value, `{ $throws: <thrown> }`
// - a record whose tag is only its own label (render-tagged-plain): an own Symbol.toStringTag data property and a
//   realm's Object.prototype (or none) as its prototype, as the JSON namespace: no internal slots, its properties and
//   `$tag` are all of it
// - an iterator lean itself steps (render-stepped): a drive's returned iterator (run.mjs driveCall), a command's
//   retained one (program.mjs): its steps are its reading, so it is `{ $iterator: <kind> }` beside them; one not done
//   when its steps end keeps the mark ('an iterator not done at the bound'), since what it yields after is unread
let stepped = null; // the iterator renderStepped renders
export function renderStepped(v) { if (broken('render-stepped')) return render(v); stepped = v; try { return render(v); } finally { stepped = null; } }
// (lane m-hard-ask-driven-iterator) an iterator the unit returned that lean stepped (run.mjs, its steps in the outcome): every
// later rendering of it (the heap graph's outcome root) is the stepped one's, `{ $iterator }`, as renderStepped's is
const steppedByLean = new WeakSet();
export const markStepped = (v) => { if (v && typeof v === 'object') steppedByLean.add(v); };
// (lane m-merge-lean-weak-count) a WeakMap or a WeakSet is read whole only when the render knows it is whole
// (render-weak-keys). The sandbox's own WeakMap and WeakSet (exec/run.mjs sandbox) count their live entries here: a set
// of a new key, an add of a new value, a delete that removed one. The render reads a counted one by the keys the same
// rendering reaches (has and get change nothing): `{ $weakmap: [[key first-sight number, value]] }`, `{ $weakset:
// [numbers] }`. When the entries it reached are all the map holds, that is its reading; when fewer (an entry under a
// key a closure holds, or a key the collector took, which leaves the count high), the map keeps the mark, as does one
// the sandbox did not make (no count). LEAN_BREAK=render-weak-keys: every WeakMap and WeakSet the mark, as before
export const weakCounts = new WeakMap();
export const countWeak = (m, d) => { weakCounts.set(m, (weakCounts.get(m) ?? 0) + d); };
let walk = null; // the outermost render's reach: each object, function and fake it met, by first sight; the counted maps it met
const weakPlace = (out, v, depth, set) => { const o = { ...out, [set ? '$weakset' : '$weakmap']: [], size: weakCounts.get(v) }; walk.weak.push({ map: v, o, depth, set, done: new Set() }); return o; };
// a rendering made of many render calls (exec/graph.mjs names the heap's nodes itself and renders each leaf alone) is one
// session: the objects it names are reached (noteReached), and the counted maps it met settle when it ends
export function renderingAll(fn) {
  if (walk !== null || !renderTotal() || broken('render-weak-keys')) return fn();
  walk = { order: new Map(), weak: [] }; rendering++;
  try { const r = fn(); if (walk.weak.length) settleWeak(new Set(), null); return r; } finally { rendering--; walk = null; }
}
export const noteReached = (v) => { if (walk && v !== null && (typeof v === 'object' || typeof v === 'function') && !walk.order.has(v)) walk.order.set(v, walk.order.size); };
function settleWeak(seen, share) { // an entry's value may reach a key or a map more: again until a round adds nothing
  for (let grew = true, rounds = 0; grew && rounds < 64; rounds++) {
    grew = false;
    for (let i = 0; i < walk.weak.length; i++) {
      const w = walk.weak[i], has = w.set ? WeakSet.prototype.has : WeakMap.prototype.has;
      for (const [k, at] of [...walk.order]) {
        if (w.done.has(k)) continue; w.done.add(k);
        let in_ = false; try { in_ = has.call(w.map, k); } catch { in_ = false; }
        if (!in_) continue;
        if (w.set) w.o.$weakset.push(at);
        else { let x; try { x = render(WeakMap.prototype.get.call(w.map, k), w.depth + 1, seen, share); } catch { x = unreadable('WeakMap'); } w.o.$weakmap.push([at, x]); }
        grew = true;
      }
    }
  }
  for (const w of walk.weak) {
    const list = w.set ? w.o.$weakset : w.o.$weakmap;
    list.sort((a, b) => (w.set ? a - b : a[0] - b[0]));
    if (list.length !== weakCounts.get(w.map)) { const kind = w.set ? 'WeakSet' : 'WeakMap'; unreadableSeen.add(kind); w.o.$unreadable = kind; } // not all of it is reached: no same over it
  }
}
const labelOnly = (v) => { try { const d = Object.getOwnPropertyDescriptor(v, Symbol.toStringTag), p = Object.getPrototypeOf(v); return !!d && 'value' in d && typeof d.value === 'string' && (p === null || Object.getPrototypeOf(p) === null); } catch { return false; } };
// (lane h28-ask, design/render-program-class.md) an object whose tag a class OF THE PROGRAM names (a Symbol.toStringTag
// its prototype holds: a stream writer, a reader, a controller written in the code under check) has no internal slots:
// every constructor on its prototype chain, up to a realm's Object.prototype, is a function of a sandbox realm (its
// prototype chain reaches a sandbox's Function.prototype, bindRealm), not native code, and its text declares no private
// name (`#x`, a field reflection cannot read; the loader emits ES2020, where it is a WeakMap reached through the
// compiler's `__classPrivateFieldGet`/`__classPrivateFieldSet`, so that emit is read as a private name too). Its state is then what lean already renders of any instance of a class
// (its own properties, the hidden and symbol-keyed ones included, and its prototypes' data), so it is read whole: the
// tag as `$tag`, never the mark { $unreadable }. A built-in, a class that extends one, a fake, or a class with a private
// name keeps the mark (no same is claimed). LEAN_BREAK=render-program-class: the mark, as before
const PRIVATE_NAME = /(^|[^\w$])#[A-Za-z_$]|__classPrivateField(Get|Set|In)\b/;
const sandboxFunction = (f) => { try { for (let q = Object.getPrototypeOf(f), i = 0; q && i < 16; q = Object.getPrototypeOf(q), i++) if (realmEnvs.has(q)) return true; } catch { return false; } return false; };
const programClassOnly = (v) => {
  if (broken('render-program-class')) return false;
  try {
    let p = Object.getPrototypeOf(v), levels = 0;
    for (; p && Object.getPrototypeOf(p) !== null && levels < 16; p = Object.getPrototypeOf(p), levels++) {
      const d = Object.getOwnPropertyDescriptor(p, 'constructor');
      if (!d || !('value' in d) || typeof d.value !== 'function' || d.value.__isFake || nativeText(d.value) || !sandboxFunction(d.value)) return false;
      if (PRIVATE_NAME.test(Function.prototype.toString.call(d.value))) return false;
    }
    return levels > 0 && !!p && Object.getPrototypeOf(p) === null;
  } catch { return false; }
};
const builtinPrototype = (p) => { try { const d = Object.getOwnPropertyDescriptor(p, 'constructor'); return !!d && typeof d.value === 'function' && /\{\s*\[native code\]\s*\}$/.test(Function.prototype.toString.call(d.value)); } catch { return true; } };
const symbolKey = (k) => (Symbol.keyFor(k) !== undefined ? `@@for:${Symbol.keyFor(k)}` : `@@${k.description ?? ''}`);
export function render(v, depth = 0, seen = new Set(), share = null) {
  const outer = walk === null && renderTotal() && !broken('render-weak-keys');
  if (outer) walk = { order: new Map(), weak: [] };
  rendering++;
  try { const r = renderValue(v, depth, seen, share); if (outer && walk.weak.length) settleWeak(seen, share); return r; } finally { rendering--; if (outer) walk = null; }
}
// (lane w9g34, design/w9g34-search-reads.md) the same rule for every reading lean itself does of a live value outside a
// render. The search reads a draw to propose its changes (search.mjs changesOf compares a held value with a proposed one
// by its JSON text, and a stringify reaches a handle's `toJSON`): that call is no request of the unit's either, so it is
// neither recorded, nor drawn, nor faulted. A fault thrown there left the harness and the unit was lost as ASK
// (`harness: pending: world (input 19): fault: arg0.k1.k1.toJSON`). reading(f) runs f as a render runs.
// LEAN_BREAK=w9g34-search-reads: f runs as the unit's own code does, as before
let harnessReads = 0;
export const reading = (f) => { if (broken('w9g34-search-reads')) return f(); rendering++; harnessReads++; try { return f(); } finally { rendering--; harnessReads--; } };
export const isReading = () => harnessReads > 0; // a member such a reading reaches is answered as the unit's read would be (the same seed and path), and is no answer the world search may take back
function renderValue(v, depth, seen, share) {
  if (v === null) return null;
  if (v === undefined) return { $undefined: true };
  const t = typeof v;
  if (t === 'number') return Number.isNaN(v) ? { $nan: true } : v === Infinity ? { $infinity: 1 } : v === -Infinity ? { $infinity: -1 } : Object.is(v, -0) ? { $negativeZero: true } : v;
  if (t === 'boolean') return v;
  if (t === 'string') return leanNamesOut(v); // (own-names) the one function, as the trace's arguments
  if (t === 'bigint') return { $bigint: v.toString() };
  if (t === 'symbol') { // a symbol by its description: its identity is no value the other side can hold (each side draws and makes its own)
    if (broken('w9em-drawn-symbols')) return { $symbol: v.description ?? null };
    if (Symbol.keyFor(v) !== undefined) return { $symbol: v.description ?? null, for: true }; // (lane w9em) a registered symbol: `Symbol.for` of its key is the same symbol
    const at = drawnSymbols.get(v); return at === undefined ? { $symbol: v.description ?? null } : { $symbol: v.description ?? null, at }; // (lane w9em) a drawn one by where it was drawn
  }
  if (walk && !walk.order.has(v)) walk.order.set(v, walk.order.size); // (render-weak-keys) by first sight
  if (t === 'function') return v.__isFake ? { $fake: v.__fakePath } : escapeHandle(v);
  if (v.__isFake) return { $fake: v.__fakePath };
  if (depth > 6) return { $deep: true };
  if (share && share.multi.has(v)) { if (share.ids.has(v)) return { $ref: share.ids.get(v) }; share.ids.set(v, share.ids.size); return { $ref: share.ids.get(v), value: renderBody(v, depth, seen, share) }; }
  if (seen.has(v)) return { $cycle: true };
  seen.add(v);
  return renderBody(v, depth, seen, share);
}

// an element tree rendered element by element: the depth bound of render restarts at every element, so a deep tree keeps its
// shape where render alone cuts a deep element's children to one {$deep} object; a value inside a prop keeps the bound. The one
// definition, read by lane B's outcome (exec/run.mjs) and the op-tree patch (patch.mjs): the two print the same tree.
export const renderTree = (v) => (Array.isArray(v) ? v.map(renderTree) : v && typeof v === 'object' && !v.__isFake && Object.hasOwn(v, '$el') ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, k === 'children' && Array.isArray(v.children) ? v.children.map(renderTree) : k === 'rendered' ? renderTree(v.rendered) : render(v[k])])) : render(v));
// a thrown value's message read safely: an accessor that throws answers undefined (lane hs-render-requests: the timeout
// sentinel's check `e.message === '__timeout__'`, the first line of the observation's catch, ran the accessor and its throw
// left the catch; the worker's loop drained and the unit was ASK)
export const messageText = (e) => { try { const m = e && e.message; return typeof m === 'string' ? m : undefined; } catch { return undefined; } };
export const isTimeout = (e) => messageText(e) === '__timeout__';
// (lane hs-load-rest2, design/hs-load-rest2.md) the deadline of the unit's work lane B is waiting on (run.mjs withTimeout:
// a promise the unit returned, its continuations): past it the world answers nothing more. A continuation runs from the
// host's microtask queue, outside the vm timeout of the call that started it, and a synchronous loop there (a `while`
// that advances a drawn date by a drawn interval until it passes the clock: Checkmate#3398 isInMaintenanceWindow) held the
// worker until the unit's CPU bound killed it, and every input of the unit was lost (spin-bound). Past the deadline a
// read of a fake, a coercion or a request throws the call's timeout, so a loop that touches the world ends at the call's
// own bound and its input is skipped as a timed-out input is; the observation is a timeout even when the unit caught the
// throw (worldRefused). LEAN_BREAK=hs-world-deadline: the world answers on, as before
export const worldDeadline = { at: 0 };
const pastDeadline = (env) => { if (!worldDeadline.at || env.loading || Date.now() <= worldDeadline.at || broken('hs-world-deadline')) return; env.worldRefused = true; if (worldDeadline.detail) env.refusalDetail = { ...worldDeadline.detail, trigger: 'world deadline' }; throw new Error('__timeout__'); };
// an error's message, as its own getter answers it: a getter that throws (a ZodError whose issues hold what JSON cannot
// print) names the throw instead of ending the run (lane hs-render-requests; the break: the read as before, uncaught)
function messageOf(v) {
  if (broken('hs-render-requests')) return typeof v.message === 'string' ? leanNamesOut(v.message) : v.message; // (own-names) the one function
  try { const m = v.message; return typeof m === 'string' ? leanNamesOut(m) : m; } catch (e) { return { $unreadable: String(e && e.message || e).slice(0, 120) }; }
}
// (lane m-hard-survivors, design/thrown-record.md) where an error was thrown, for the behaviour record's "first:" only:
// its own message (an engine-made one too: the record is no outcome, so the implementation's words may stand there) and
// the first stack frame outside lean's own files, its file relative to the working directory and its kind (`builtin`: a
// `node:` module or an engine frame with no file; `package`: under node_modules; `repository`: any other file). Never
// enumerable on the rendered error, so no observation, comparison or written test reads it
const LEAN_DIR = (() => { try { return path.dirname(path.dirname(fileURLToPath(import.meta.url))); } catch { return null; } })();
// (lane m-hard-survivors, design/thrown-record.md) a call or construction of an import the module does not export, where the
// module is the test configuration's stand-in (called.mjs testStandIns): `binding_1.name is not a function`, the binding's
// specifier read from the file's own import of the name (called.mjs keeps the source text): "the test configuration's stand-in for <spec>
// has no export <name>: <file>". Under LEAN_BREAK=thrown-record with the rest of the record
const standInOf = (at) => {
  // (lane m-hard-survivors-one-argument-fix) since read parity the message is the program's callee text: the binding before the
  // name is optional (`setLogger is not a function`). LEAN_BREAK=thrown-record-callee-text: the emitted member form only, as before
  const m = (broken('thrown-record-callee-text') ? /(?:\(0 , )?([A-Za-z_$][\w$]*)\.([A-Za-z_$][\w$]*)\)? is not a (?:function|constructor)/ : /(?:\(0 , )?(?:([A-Za-z_$][\w$]*)\.)?([A-Za-z_$][\w$]*)\)? is not a (?:function|constructor)/).exec(String(at?.message ?? '')); if (!m || !at.file) return null;
  const src = compiledSource(path.isAbsolute(at.file) ? at.file : path.resolve(at.file)); if (!src) return null;
  let spec = null; // the import that binds the name: `import { name } from 'spec'` (or `name as x`), else a namespace import compiled to the binding
  for (const im of src.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g)) if (im[1].split(',').some((x) => x.trim().split(/\s+as\s+/)[0].trim() === m[2])) { spec = im[2]; break; }
  if (!spec) for (const im of src.matchAll(/import\s+\*\s+as\s+([A-Za-z_$][\w$]*)\s+from\s*['"]([^'"]+)['"]/g)) if (m[1] === im[1] || m[1] === `${im[1]}_1`) { spec = im[2]; break; }
  if (!spec || !testStandIns.has(spec)) return null;
  return `the test configuration's stand-in for ${spec} has no export ${m[2]}: ${testStandIns.get(spec)}`;
};
function thrownAt(e) {
  let stack; try { stack = typeof e.stack === 'string' ? e.stack : null; } catch { stack = null; }
  const message = (() => { try { const m = e.message; return typeof m === 'string' ? m.slice(0, 160) : undefined; } catch { return undefined; } })();
  if (!stack) return message === undefined ? null : { message };
  for (const line of stack.split('\n').slice(1)) {
    const m = /^\s*at (?:.*?\()?(.*?):(\d+):(\d+)\)?\s*$/.exec(line); if (!m) continue;
    let file = broken('file-url-frames') ? m[1].replace(/^file:\/\//, '') : pathOfFrame(m[1]); // (lane m-world-restate) a module's frame is its encoded URL
    if (LEAN_DIR && file.startsWith(LEAN_DIR + '/')) continue; // lean's own frame: the harness, not the program
    const kind = /^node:/.test(file) || !file.includes('/') ? 'builtin' : /\/node_modules\//.test(file) ? 'package' : 'repository';
    let rel = file; try { const cwd = process.cwd(); if (file.startsWith(cwd + '/')) rel = file.slice(cwd.length + 1); } catch { rel = file; }
    const at = { message, file: rel, line: Number(m[2]), kind }; if (!broken('thrown-record')) { const st = standInOf({ ...at, file }); if (st) at.standIn = st; } return at;
  }
  return { message };
}
// (lane m-tail-proof, design/value-kind-form.md) the kind of value a rendered object stood for, beside the rendered form
// and never in it (no comparison, record or text of lean reads it): a typed array and its elements, an ArrayBuffer or a
// SharedArrayBuffer and its bytes, an error's own fields, an instance's class (its constructor, its name), an iterator.
// The test writer reads it to state the value as the code's own API shows it (new-test.mjs toSource).
// LEAN_BREAK=value-kind-form: nothing kept
export const renderedAs = new WeakMap();
const dataAt = (o, k) => { for (let p = o, i = 0; p && i < 32; p = Object.getPrototypeOf(p), i++) { const d = Object.getOwnPropertyDescriptor(p, k); if (d) return 'value' in d ? d.value : undefined; } return undefined; };
const kindOf = (out, as) => { if (!broken('value-kind-form')) renderedAs.set(out, as); return out; };
const ownFields = (v, depth, seen, share) => { const o = {}; try { for (const k of Object.keys(v).sort()) if (!['message', 'stack', 'name'].includes(k)) o[k] = render(v[k], depth + 1, seen, share); } catch { return null; } return o; };
function renderBody(v, depth, seen, share) {
  if (Array.isArray(v)) return v.map((x) => render(x, depth + 1, seen, share));
  const tag = (() => { try { return Object.prototype.toString.call(v); } catch { return ''; } })();
  if (tag === '[object ArrayBuffer]' || tag === '[object SharedArrayBuffer]') { let bytes = null, all = null; try { all = new Uint8Array(v); bytes = v.byteLength <= 4096 ? Array.from(all) : null; } catch { bytes = null; } const shown = !renderTotal() ? {} : bytes ? { $buffer: tag.slice(8, -1), bytes } : all ? { $buffer: tag.slice(8, -1), length: v.byteLength, sha256: createHash('sha256').update(all).digest('hex') } : unreadable(tag.slice(8, -1)); return kindOf(shown, { kind: 'buffer', name: tag.slice(8, -1), length: v.byteLength, bytes }); } // (render-total) its bytes are its content: shown, by hash past 4096
  // (lane m-merge-lean-render-whole) the table reads in every fakes mode: under the recording proxy a URL was the mark
  if (BEHAVIOURAL || (renderTotal() && !broken('render-platform-slots'))) for (const r of behavioural.RENDERERS) { const out = r(v, (x) => render(x, depth + 1, seen, share)); if (out !== undefined) return out; } // a platform object whose state is in internal slots (a URL, a Headers, a Response): rendered by that state, never as `{}`
  if (renderTotal() && tag === '[object RegExp]') { let text = null; try { text = RegExp.prototype.toString.call(v); } catch { return unreadable('RegExp'); } return { $regex: text, ...(roundTrip() && v.lastIndex ? { lastIndex: v.lastIndex } : {}) }; } // (render-total) by its tag: a literal of the unit's realm fails `instanceof RegExp` (the form below), and was `{}`
  if (v instanceof Date) return { $date: Number.isNaN(v.getTime()) ? 'invalid' : v.toISOString() };
  if (v instanceof Map) return { $map: [...v.entries()].map(([k, x]) => [render(k, depth + 1, seen, share), render(x, depth + 1, seen, share)]) };
  if (v instanceof Set) return { $set: [...v].map((x) => render(x, depth + 1, seen, share)) };
  if (isError(v)) { const o = { $error: v.constructor?.name ?? 'Error', ...(engineRaised(v) ? {} : { message: messageOf(v) }) }; const at = thrownAt(v); if (at) Object.defineProperty(o, '$at', { value: at, enumerable: false }); const f = ownFields(v, depth, seen, share); if (f) kindOf(o, { kind: 'error', fields: f, name: v.constructor?.name, ctor: typeof v.constructor === 'function' ? v.constructor : null }); return o; } // (lane m-hard-survivors, design/thrown-record.md) where it threw: off the observation (not enumerable), for the record only; // the class and its own fields; a program-built message is program data; an engine-made message is implementation-defined (ECMA-262) and no outcome (owner 29 Oct, row f0d879ac); the stack never (design/stack-text.md)
  if (v instanceof RegExp) return { $regex: String(v), ...(roundTrip() && v.lastIndex ? { lastIndex: v.lastIndex } : {}) }; // (lane r3-roundtrip) a global or sticky expression's position is its state too
  if (typeof v.then === 'function') { const n = promiseNames.get(v); return n ? { $promise: n.label, settled: Object.hasOwn(n, 'reason') ? { rejected: render(n.reason, depth + 1, seen, share) } : render(n.value, depth + 1, seen, share) } : { $promise: true }; } // a promise the world or the input made is named by its creation; one the unit made is anonymous
  const out = {};
  for (const k of Object.keys(v).sort()) { const x = render(v[k], depth + 1, seen, share); if (k === '__proto__' && roundTrip()) Object.defineProperty(out, k, { value: x, enumerable: true, writable: true, configurable: true }); else out[k] = x; } // (lane r3-roundtrip) an own `__proto__` key is a field, never the rendered object's prototype
  // (lane m-hard-ask-site-not-compared) a plain object of lean's own realm is the harness's record (a trace event, an
  // outcome, a site), never a value the unit made (the unit runs in its own vm realm, its literals of that realm's
  // Object.prototype): its properties that are not enumerable are lean's bookkeeping (the call site's line and text,
  // `withSite`; a completion's site), kept out of the comparison by that very mark before render-total. They are not
  // shown. LEAN_BREAK=render-own-bookkeeping: shown, as render-total first made it
  const harnessRecord = Object.getPrototypeOf(v) === Object.prototype && !broken('render-own-bookkeeping');
  if (renderTotal() && !harnessRecord) { // (render-total) the own properties Object.keys leaves out: not enumerable, or keyed by a symbol
    const hidden = {}, symbols = {};
    let keys = []; try { keys = Reflect.ownKeys(v); } catch { keys = []; }
    for (const k of keys) {
      if (typeof k === 'string' && Object.prototype.propertyIsEnumerable.call(v, k)) continue;
      let d = null; try { d = Object.getOwnPropertyDescriptor(v, k); } catch { d = null; }
      if (!d) continue;
      let x; try { if ('value' in d || !d.get) x = 'value' in d ? render(d.value, depth + 1, seen, share) : { $undefined: true }; else { let got, threw = null; try { got = d.get.call(v); } catch (e) { threw = { e }; } x = !threw ? render(got, depth + 1, seen, share) : broken('render-getter-throws') ? unreadable('a property whose getter throws') : { $throws: render(threw.e, depth + 1, seen, share) }; } } catch { x = unreadable('a property whose getter throws'); }
      if (typeof k === 'symbol') symbols[symbolKey(k)] = x; else hidden[k] = x;
    }
    if (Object.keys(hidden).length) out.$hidden = Object.fromEntries(Object.keys(hidden).sort().map((k) => [k, hidden[k]]));
    if (Object.keys(symbols).length) out.$symbols = Object.fromEntries(Object.keys(symbols).sort().map((k) => [k, symbols[k]]));
    // the data a prototype that is not a standard one holds (`Object.create({ p: 1 })`): an object reads it as its own.
    // A class's methods are its units' (never data here); a standard prototype ends the walk: the realm's
    // Object.prototype (its own prototype null) or one whose own `constructor` is a built-in (Uint8Array.prototype)
    const data = {};
    try {
      let p = Object.getPrototypeOf(v), steps = 0;
      while (p && Object.getPrototypeOf(p) !== null && !builtinPrototype(p) && steps++ < 4) {
        for (const k of Reflect.ownKeys(p)) {
          if (k === 'constructor') continue;
          const d = Object.getOwnPropertyDescriptor(p, k);
          if (!d || !('value' in d) || typeof d.value === 'function') continue;
          const name = typeof k === 'symbol' ? symbolKey(k) : k;
          if (!Object.hasOwn(data, name)) data[name] = render(d.value, depth + 1, seen, share);
        }
        p = Object.getPrototypeOf(p);
      }
    } catch { /* a prototype that refuses its reading: its data is not shown */ }
    if (Object.keys(data).length) out.$proto = Object.fromEntries(Object.keys(data).sort().map((k) => [k, data[k]]));
  }
  if (broken('value-kind-form')) return out;
  try {
    if (ArrayBuffer.isView(v) && !/DataView/.test(tag) && v.length <= 1000) { const own = Object.getPrototypeOf(v)?.constructor?.name; return kindOf(out, { kind: 'typed', name: tag.slice(8, -1), values: Array.from(v, (x) => render(x, depth + 1, seen, share)), ...(roundTrip() && typeof own === 'string' && own && own !== tag.slice(8, -1) ? { from: own } : {}) }); } // (lane r3-roundtrip) `from`: a subclass of the typed array (a Buffer), made by its own `from`
    if ((v === stepped || steppedByLean.has(v)) && renderTotal()) return kindOf({ ...out, $iterator: tag.slice(8, -1) || 'iterator' }, { kind: 'iterator' }); // (render-stepped) its steps read it
    if (typeof dataAt(v, 'next') === 'function' && typeof dataAt(v, Symbol.iterator) === 'function') return kindOf(renderTotal() ? { ...out, ...unreadable('an iterator (reading it would advance it)') } : out, { kind: 'iterator' }); // read through descriptors: no getter of the program runs
    const proto = Object.getPrototypeOf(v);
    // (lane r3-roundtrip, design/value-round-trip.md) the prototype is part of the value: an object of no prototype is
    // restated as one; an object whose state is in internal slots (its tag is not Object's: a boxed primitive, a DataView,
    // a WeakMap) is restated by its constructor where one call does (a box by its primitive, a view by its bytes) and has
    // no source otherwise, never `{}`. LEAN_BREAK=value-round-trip: the plain form, as before
    if (roundTrip() && proto === null) return kindOf(out, { kind: 'no-prototype' });
    if (roundTrip() && tag !== '[object Object]' && tag !== '[object Arguments]') { const sk = slotsKind(v, tag.slice(8, -1), depth, seen, share); if (!renderTotal() || tag === '[object Module]') return kindOf(out, sk); return kindOf(sk.kind === 'box' ? { ...out, $box: sk.value } : sk.kind === 'view' ? { ...out, $view: sk.bytes } : (tag === '[object WeakMap]' || tag === '[object WeakSet]') && walk && weakCounts.has(v) ? weakPlace(out, v, depth, tag === '[object WeakSet]') : (labelOnly(v) && !broken('render-tagged-plain')) || programClassOnly(v) ? { ...out, $tag: sk.name } : { ...out, ...unreadable(sk.name) }, sk); } // (render-total) a box by its primitive, a view by its bytes, a module namespace by its exports (its fields); any other kind of slots: a mark
    if (proto && Object.getPrototypeOf(proto) !== null && typeof proto.constructor === 'function' && proto.constructor.name) return kindOf(out, { kind: 'instance', name: proto.constructor.name, ctor: proto.constructor });
  } catch { /* a value whose reading throws keeps its plain form */ }
  return out;
}

// The input as drawn: every position rendered before either side runs, so a witness replayed from its certificate starts
// where both runs started (a call that writes its arguments changes them after this rendering, never in it). Positions
// that hold one object, and an object that holds itself, keep that sharing: the object is named by `$ref` in order of
// first sight (render's `share`). The objects counted are the ones render walks into: fakes, dates, errors, regular
// expressions and promises are leaves, named by what they are.
export function renderDrawn(args) {
  const count = new Set(), multi = new Set();
  const visit = (v) => {
    if (v === null || typeof v !== 'object' || v.__isFake || v instanceof Date || isError(v) || v instanceof RegExp || typeof v.then === 'function') return;
    if (count.has(v)) { multi.add(v); return; }
    count.add(v);
    if (Array.isArray(v)) v.forEach(visit);
    else if (v instanceof Map) for (const [k, x] of v) { visit(k); visit(x); }
    else if (v instanceof Set) for (const x of v) visit(x);
    else for (const k of Object.keys(v)) visit(v[k]);
  };
  args.forEach(visit);
  const share = { multi, ids: new Map() };
  return args.map((a) => render(a, 0, new Set(), share));
}

// (lane r3-roundtrip) the form of an object whose state is in internal slots
const BOXES = new Set(['Number', 'String', 'Boolean', 'BigInt']);
function slotsKind(v, name, depth, seen, share) {
  try {
    if (BOXES.has(name)) return { kind: 'box', name, value: render(v.valueOf(), depth + 1, seen, share) };
    if (name === 'DataView' && v.byteLength <= 4096) return { kind: 'view', bytes: Array.from(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) };
  } catch { /* a value that refuses its reading: no source */ }
  return { kind: 'slots', name };
}
export const roundTrip = () => !broken('value-round-trip') && !broken('value-kind-form');
export function stable(v) { return JSON.stringify(render(v)); }

// ----- escaped functions: a handle per side, driven, never read (design/callbacks.md) -----
// A function value of the unit that reaches an observation (an argument of a request, a field it sets, a value it
// returns or throws, a prop of its tree, a cleanup, a handler handed to `.catch`) is shown as a HANDLE: its side's
// number for that function object, in order of first sight after the module loaded, so two positions holding one
// function show one number and the same code on both sides numbers its functions alike. What the function does is
// observed by calling it (exec/run.mjs driveWindow): every function first seen inside an observation window is driven
// once at its end, on the same drawn arguments on both sides, and the drive's result, requests and throw are the
// observation. A function's side is its realm (each side's sandbox has its own Function.prototype) or, for a function
// lean's harness makes for one side (a state setter, a dispatch), the side that made it. A function of no side is
// lean's own or the host's (a built-in handed on: `Math.max`): it is named, never driven, the same code on both sides.
const realmEnvs = new WeakMap();  // a sandbox realm's Function.prototype -> its environment
const hostOwners = new WeakMap(); // a function the harness made for one environment -> that environment
let windowEnv = null;             // the environment whose observation window is open: the side of a function whose realm chain leaves the sandbox (a class extending a host built-in such as Error)
export function bindRealm(fnProto, env) { if (fnProto) realmEnvs.set(fnProto, env); }
export function ownFunction(fn, env) { if (typeof fn === 'function') hostOwners.set(fn, env); return fn; }
const nativeText = (f) => { try { return /\{\s*\[native code\]\s*\}\s*$/.test(Function.prototype.toString.call(f)); } catch { return true; } };
function sideOf(fn) {
  const own = hostOwners.get(fn); if (own) return own;
  let p; try { p = Object.getPrototypeOf(fn); } catch { return null; }
  for (let i = 0; p && i < 16; i++) { const e = realmEnvs.get(p); if (e) return e; try { p = Object.getPrototypeOf(p); } catch { return null; } }
  return windowEnv?.escapes?.window && !nativeText(fn) ? windowEnv : null;
}
const escapesOf = (env) => (env.escapes ??= { ids: new Map(), list: [], window: null });
// a function the fake world itself hands the unit (a fake's valueOf, toString or Symbol.toPrimitive; a drawn coercible
// object's methods, a drawn thenable's then: exec/repr.mjs) is the world's, rendered by its name on every rendering: it is
// never the unit's own function, so it takes no handle. Inside an observation window it was numbered as an escape
// (sideOf's window fallback reads a host-realm closure as the window's), and outside one it read as host:toString, so
// the render-purity check saw two different trees of one state.
const worldFns = new WeakMap();
export const worldFunction = (name, fn) => { worldFns.set(fn, name); return fn; };
const fakeMember = worldFunction;
export function escapeHandle(fn) {
  const world = worldFns.get(fn); if (world) return { $fn: `fake:${world}` };
  const env = sideOf(fn);
  if (!env) return { $fn: `host:${fn.name || 'anonymous'}` };
  const reg = escapesOf(env);
  let k = reg.ids.get(fn);
  if (k === undefined) { k = reg.list.length; reg.ids.set(fn, k); reg.list.push({ fn, driven: false }); }
  if (reg.window && !reg.window.seen.has(k)) { reg.window.seen.add(k); reg.window.order.push(k); }
  return { $fn: `#${k}` };
}
// the numbering starts after the module loaded: what the module handed out while loading is not the unit's (a decorator
// given its class), and a module whose top level hands out one function more must not renumber the unit's functions
export function resetEscapes(env) { if (env.escapes && !env.escapes.window) env.escapes = null; }
// an observation window: every function first rendered between open and close is driven at its close
export function openEscapes(env) { escapesOf(env).window = { seen: new Set(), order: [] }; windowEnv = env; }
// (m-hard-ask, design/handed-out.md) a function the unit handed out that holds a changed line (the loader's mark): noted
// while a window is open; at the window's close each noted function no rendering numbered is numbered after the rendered
// ones, so it is driven with them, its entry marked handedOut. LEAN_BREAK=handed-out-drive: not noted
export function noteHanded(fn, meta = null) { if (typeof fn === 'function' && windowEnv?.escapes?.window && !broken('handed-out-drive')) { (windowEnv.handedPending ??= []).push(fn); if (meta) (windowEnv.handedMeta ??= new WeakMap()).set(fn, meta); } return fn; } // meta: the function's lines and file (the loader's mark)
export function closeEscapes(env) {
  const reg = escapesOf(env); const w = reg.window;
  if (w && env.handedPending?.length) { for (const fn of env.handedPending) { if (reg.ids.has(fn)) continue; const k = reg.list.length; reg.ids.set(fn, k); reg.list.push({ fn, driven: false, handedOut: true }); w.seen.add(k); w.order.push(k); } env.handedPending = []; }
  reg.window = null; if (windowEnv === env) windowEnv = null; return w ? w.order : [];
}
export const escapeEntry = (env, k) => env.escapes?.list[k] ?? null;
// a stretch of the run whose functions the observation never shows (the render-purity check's second render): numbered, not driven
export function pauseEscapes(env) { const reg = escapesOf(env); const w = reg.window; reg.window = null; return w; }
export function resumeEscapes(env, w) { escapesOf(env).window = w; }
// a rendering with its handles renamed by first sight: two renderings of runs that made their own closures compare by
// where each function stands, not by which object it is (the two renders of one state)
export function canonHandles(v) {
  const names = new Map();
  const walk = (x) => (Array.isArray(x) ? x.map(walk) : x && typeof x === 'object' ? (typeof x.$fn === 'string' && x.$fn.startsWith('#') && Object.keys(x).length === 1 ? { $fn: `#${names.has(x.$fn) ? names.get(x.$fn) : (names.set(x.$fn, names.size), names.size - 1)}` } : Object.fromEntries(Object.entries(x).map(([k, y]) => [k, walk(y)]))) : x);
  return walk(JSON.parse(JSON.stringify(v)));
}
// (lane hs-fn-identity, design/hs-fn-identity.md) a record of renderings laid out for comparison with the other side's:
// the members both hold first, in their order, then the members this side alone holds. Walked by canonHandles, a
// function is named by where it stands among what both sides hold; a member only one side holds (an export the head
// adds) is a difference of its own and no longer renumbers the shared members after it
export function sharedFirst(v, other) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
  const has = (k) => !!other && typeof other === 'object' && Object.hasOwn(other, k), keys = Object.keys(v);
  return Object.fromEntries([...keys.filter(has), ...keys.filter((k) => !has(k))].map((k) => [k, v[k]]));
}
// the internal key of a handle for a reader (a witness names where the driven function is): its text hash, never compared
export const escapeKey = (env, k) => { const e = escapeEntry(env, k); return e ? fnHash(e.fn) : null; };

// Undecided is not a difference. A drive that could not run (exec/run.mjs driveWindow: the budget spent, a timeout, a
// stop of the harness) is `{ $fn, undriven: why }`; from the first such record on either side the two sides' drives are
// undecided, never a difference. `undecidedDrives(a, b)` -> the reasons when the two observations differ only there (each
// observation of a sequence is read the same way), else null; `undrivenOf(o)` -> the first reason an observation holds.
const undrivenList = (ds) => (Array.isArray(ds) ? ds.filter((d) => d && d.undriven).map((d) => d.undriven) : []);
export function undrivenOf(o) {
  if (!o || typeof o !== 'object') return null;
  if (Array.isArray(o)) { for (const x of o) { const r = undrivenOf(x); if (r) return r; } return null; }
  return undrivenList(o.drives)[0] ?? null;
}
function maskDrives(x, y) {
  const cut = (ds, i) => (Array.isArray(ds) ? [...ds.slice(0, i), { undecided: true }] : ds);
  const first = (ds) => (Array.isArray(ds) ? ds.findIndex((d) => d && d.undriven) : -1);
  const i = first(x?.drives), j = first(y?.drives);
  if (i < 0 && j < 0) return [x, y];
  const at = Math.min(...[i, j].filter((n) => n >= 0));
  return [{ ...x, drives: cut(x.drives, at) }, { ...y, drives: cut(y.drives, at) }];
}
export function undecidedDrives(a, b) {
  const pair = (x, y) => (Array.isArray(x) && Array.isArray(y) && x.length === y.length ? x.map((v, i) => maskDrives(v, y[i])) : [maskDrives(x, y)]);
  const pairs = pair(a, b);
  const reasons = [...new Set([a, b].flatMap((o) => (Array.isArray(o) ? o : [o]).flatMap((v) => undrivenList(v?.drives))))];
  if (!reasons.length) return null;
  return pairs.every(([x, y]) => JSON.stringify(x) === JSON.stringify(y)) ? reasons : null;
}

// The detector of a text-only witness (tests/run.mjs, the proof-hunt step): a WITNESS must rest on an observable the
// specification defines (outcome, trace, tree, a drive); with every `src` of a `$fn` rendering removed, the two
// observations must still differ. True when they differ and stop differing once function text is removed.
export function restsOnFunctionText(parent, candidate) {
  const strip = (v) => (Array.isArray(v) ? v.map(strip) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => !(k === 'src' && Object.hasOwn(v, '$fn'))).map(([k, x]) => [k, strip(x)])) : typeof v === 'string' && /^fn:[0-9a-f]{12}$/.test(v) ? 'fn' : v); // `fn:<hash>`: the trace form a fake's `.catch` handler had
  const a = JSON.stringify(parent ?? null), b = JSON.stringify(candidate ?? null);
  return a !== b && JSON.stringify(strip(JSON.parse(a))) === JSON.stringify(strip(JSON.parse(b)));
}

// the hash of a function's own source text, comments and whitespace folded: an internal key only (escapeKey), never
// part of an observation
const functionSources = new Map();
export function rememberFunctionSource(marked, original) { functionSources.set(marked, original); }
export function withSite(record, site) { return Object.defineProperty(record, 'site', { value: site ?? null }); }

export function fnHash(f) { try { const emitted = Function.prototype.toString.call(f); const src = (functionSources.get(emitted) ?? emitted).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').replace(/\s+/g, ' '); return createHash('sha256').update(src).digest('hex').slice(0, 12); } catch { return 'native'; } }

// A full-world input (gen.mjs worldTurn, design/world-reach.md): the world answers every untyped read with a handle,
// never a dead value, so a chain of reads through injected services reaches its end; a field whose name is the name of a
// primitive the caller passed (a parameter, or a field of a record parameter) holds that value, as the record the world
// keeps for the caller's key carries the key; and a handle read as a list holds 1, 2 or 3 elements by turn. Typed answers
// draw from their declared types as on every input, and calls still fault on their seeded draw. Both sides of an input
// get the same world; the other inputs are untouched.
export function enterWorld(env, spec, i, inputs, at = null) { // `at` (design/writer-full-world.md): the tier's turn given, for a draw past the tier's own indices
  const turn = at ?? worldTurn(spec, i); if (turn === null) return;
  const keys = new Map(); const prim = (v) => v !== null && v !== undefined && ['string', 'number', 'boolean', 'bigint'].includes(typeof v);
  (spec.params ?? []).forEach((p, k) => { const v = inputs[k]; if (prim(v) && /^[A-Za-z_$][\w$]*$/.test(p.name ?? '') && !keys.has(p.name)) keys.set(p.name, v); });
  for (const v of inputs) if (v && typeof v === 'object' && !v.__isFake && !Array.isArray(v)) { try { for (const [k, x] of Object.entries(v)) if (prim(x) && !keys.has(k)) keys.set(k, x); } catch { /* a value that refuses its keys gives none */ } }
  env.world = { turn, keys };
}
