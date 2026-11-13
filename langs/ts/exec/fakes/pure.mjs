// (lane hs-builtin-class, design/hs-builtin-class.md) the builtins of Node that touch no world, member by member: a
// member listed here is linked as Node's own value at load (new-unit.mjs loadCandidate), so a class of it extended at load
// is the real class, its instances real, their methods the real ones; every other member of the module (and every module
// not listed) stays what it was: lean's model (fakes/index.mjs MODULES) or its recording handle.
//
// A member touches no world when what it does reads or writes nothing outside the values the program hands it: no file,
// no network, no child process, no clock, no randomness, no environment variable, no process state (exit, argv, the
// warning channel, the host's process-wide defaults), and it schedules no work on the host's queues (process.nextTick,
// timers, immediates), whose turns lean's own clock and turns (env.timers) do not see. The repository's runner runs the
// same Node builtin, so a test needs no stub for such a member: lean's answer and the runner's are Node's own.
//
// Each entry: `true` (pure), or a function of the call's arguments that says whether this call is pure (a member whose
// default reads the world: parseArgs without `args` reads process.argv; assert's `ok` without a message reads the caller's
// source file to build one). A call that is not pure, and a call handed a value of lean's world (a handle: `promisify(exec)`
// with exec lean's child_process handle), answers as the world did before: through the module's handle, recorded.
// Modules modelled in fakes/index.mjs (path, url, buffer, crypto, …) keep their models; their pure members already answer
// by Node's own functions there. LEAN_BREAK=hs-builtin-class: every builtin is linked as before (a model or a handle)
const PURE = {
  // EventEmitter's on/emit/once run the program's listeners synchronously, in-process. World: setMaxListeners without
  // targets (the host's process-wide default), EventEmitterAsyncResource (async_hooks), the domain hooks (init, usingDomains)
  events: {
    why: 'an in-process listener registry; listeners run synchronously',
    members: { default: true, EventEmitter: true, once: true, on: true, getEventListeners: true, getMaxListeners: true, listenerCount: true, addAbortListener: true, errorMonitor: true, captureRejectionSymbol: true, captureRejections: true, defaultMaxListeners: true, setMaxListeners: (a) => a.length >= 2 },
  },
  // World: debuglog/debug (NODE_DEBUG), deprecate (the warning channel), styleText (the stream's TTY and NO_COLOR),
  // getCallSites (the host's frames), callbackify (process.nextTick), debounce/throttle/aborted (timers, scheduling),
  // transferableAbort* (worker messaging), markPromiseAsHandled, setTraceSigInt
  util: {
    why: 'formatting, inspection, deep equality, promise adapters and type tests of the values handed in',
    members: { format: true, formatWithOptions: true, inspect: true, inherits: true, isDeepStrictEqual: true, promisify: true, types: true, isArray: true, stripVTControlCharacters: true, toUSVString: true, TextEncoder: true, TextDecoder: true, MIMEType: true, MIMEParams: true, parseEnv: true, diff: true, getSystemErrorName: true, getSystemErrorMap: true, getSystemErrorMessage: true, _extend: true, parseArgs: (a) => !!a[0] && typeof a[0] === 'object' && Array.isArray(a[0].args) },
  },
  'util/types': { why: 'type tests of the value handed in', members: '*' },
  string_decoder: { why: 'decodes the bytes handed in', members: { StringDecoder: true } },
  querystring: { why: 'parses and formats the text handed in', members: '*' },
  punycode: { why: 'encodes and decodes the text handed in', members: '*' },
  // assert's message for a call without one reads the caller's source file (lib/internal/assert/utils.js getErrMessage)
  assert: { why: 'compares the values handed in; throws an AssertionError', members: { default: (a) => a.length >= 2 && a[1] !== undefined, ok: (a) => a.length >= 2 && a[1] !== undefined, AssertionError: true, fail: true, equal: true, notEqual: true, deepEqual: true, notDeepEqual: true, deepStrictEqual: true, notDeepStrictEqual: true, strictEqual: true, notStrictEqual: true, partialDeepStrictEqual: true, match: true, doesNotMatch: true, throws: true, rejects: true, doesNotThrow: true, doesNotReject: true, ifError: true } },
  // (lane hs-newunit-world2, design/hs-newunit-world2.md) modules lean models (fakes/index.mjs: a server, a socket), whose
  // in-memory members the model does not answer: those members are Node's own, every other member stays the model's
  // (`model: true`). node:net: an address list and an address checked against it, the address-family tests of a text;
  // world: servers, sockets, connections, the process-wide family defaults (getDefaultAutoSelectFamily*, set*).
  // node:http and node:https: the method and status tables and the header validators; world: servers, agents, requests.
  // LEAN_BREAK=hs-newunit-world2-modelled: a modelled module keeps its model for every member, as before
  net: { why: 'an in-memory address list and the address tests of the text handed in', model: true, members: { BlockList: true, SocketAddress: true, isIP: true, isIPv4: true, isIPv6: true } },
  http: { why: 'the method and status tables, the header validators of the text handed in', model: true, members: { METHODS: true, STATUS_CODES: true, validateHeaderName: true, validateHeaderValue: true } },
};
PURE['assert/strict'] = { ...PURE.assert, members: { ...PURE.assert.members } };
PURE.assert.members.strict = PURE['assert/strict'].members.strict = (a) => PURE.assert.members.ok(a);

import { isBuiltin } from 'node:module';
import { MODELLED, fakesOff } from './index.mjs';
import { broken } from '../../break.mjs';

// the rows a reader checks: each module's entry and its pure members
export const PURE_BUILTINS = PURE;
const bare = (spec) => (typeof spec === 'string' ? spec.replace(/^node:/, '') : null);
export const pureModule = (spec) => { const b = bare(spec); return b !== null && Object.hasOwn(PURE, b) ? PURE[b] : null; };
// a member's entry: true, a predicate of the call's arguments, or null (it touches the world). The module's object (its
// interop default, a namespace import) is lean's own object whose every member is read as its export, so it holds no
// world value of its own; a default that is a function (events' EventEmitter, assert's ok) is that member
const entryOf = (spec, name) => {
  const m = pureModule(spec); if (!m) return null;
  if (m.members === '*') return name === 'default' || Object.hasOwn(process.getBuiltinModule(bare(spec)), name) ? true : null;
  if (Object.hasOwn(m.members, name)) return m.members[name];
  return name === 'default' ? true : null;
};
// whether a binding of the module is linked as Node's own (a pure member, one pure by its arguments, the module's object):
// a read of it is no read of lean's world (new-unit.mjs unitWalk, taintedNames, graphWorld)
export const pureMember = (spec, name) => entryOf(spec, name) !== null;

// a specifier lean links as Node's own module (new-unit.mjs loadCandidate): one the table names that no model answers (a
// modelled module keeps its model, fakes/index.mjs, unless its row says otherwise). LEAN_FAKES=recording: none, every builtin a handle
// (lane hs-newunit-world2) a modelled module whose row says the model answers the rest (`model: true`) is linked so too:
// its listed members Node's own, every other member the model's, as the handle answers an unmodelled module's world members
const modelledRest = (spec) => !broken('hs-newunit-world2-modelled') && pureModule(spec)?.model === true;
export const linkedItself = (spec) => !broken('hs-builtin-class') && !fakesOff() && typeof spec === 'string' && isBuiltin(spec) && !!pureModule(spec) && (!MODELLED.includes(bare(spec)) || modelledRest(spec));
// a binding of such a module that is Node's own value: no world binding (the reach walk), no stub's handle (new-test.mjs)
export const ownMember = (spec, name) => linkedItself(spec) && pureMember(spec, name);
// (lane hs-newunit-world2) the members of such a module pure on every call (an entry `true`, not a predicate of the call's
// arguments), read through its object (`net.isIP` of `import net from 'node:net'`): a mock's default states them as Node's own
export const ownNames = (spec) => { if (!linkedItself(spec) || broken('hs-newunit-world2-default')) return []; const m = pureModule(spec); const real = process.getBuiltinModule(bare(spec)); return (m.members === '*' ? Object.keys(real) : Object.keys(m.members).filter((k) => m.members[k] === true)).filter((k) => k !== 'default' && Object.hasOwn(real, k)).sort(); };

// a value of lean's world among a call's arguments: a handle, or one held by an array or a plain object (two levels)
const holdsWorld = (v, d = 0) => {
  if (!v || (typeof v !== 'object' && typeof v !== 'function')) return false;
  if (v.__isFake === true) return true;
  if (d >= 2 || typeof v === 'function') return false;
  let proto; try { proto = Object.getPrototypeOf(v); } catch { return false; }
  if (!Array.isArray(v) && proto !== null && Object.getPrototypeOf(proto) !== null) return false; // a class instance: the program's own
  try { for (const x of Array.isArray(v) ? v.slice(0, 50) : Object.values(v).slice(0, 50)) if (holdsWorld(x, d + 1)) return true; } catch { return false; }
  return false;
};

// the module as one load links it: `get(name)` the export (Node's own, layered, or the world's handle member). `world()`
// makes the module's handle (the caller notes it a faked module) the first time a member or a call needs it. Node's
// module is shared by the host, so a write the program makes to one of its exports (`EventEmitter.defaultMaxListeners
// = 20`, `inspect.defaultOptions = …`) lands on a layer of this load, never on the host's object
export function linkPure(spec, world) {
  const real = process.getBuiltinModule(bare(spec));
  const proxies = new Map(); // a real export -> its layered proxy, so the default and a named export are one value
  const top = new Map(); // the exports by name, for `EventEmitter.EventEmitter` (a module export read through another)
  for (const k of Object.keys(real)) top.set(real[k], k);
  if (typeof real === 'function') top.set(real, 'default');
  const layered = (v, name) => {
    if (!v || (typeof v !== 'object' && typeof v !== 'function')) return v;
    if (proxies.has(v)) return proxies.get(v);
    const layer = new Map(), entry = entryOf(spec, name);
    const p = new Proxy(v, {
      get(t, k, r) { if (layer.has(k)) return layer.get(k); const x = Reflect.get(t, k, r === p ? t : r); const n = typeof k === 'string' && top.get(x); return n ? exportOf(n) : x; },
      set(t, k, x, r) { if (r === p) { layer.set(k, x); return true; } return Reflect.defineProperty(r, k, { value: x, writable: true, enumerable: true, configurable: true }); },
      defineProperty(t, k, d) { if (d.configurable === false || d.get || d.set) return false; layer.set(k, d.value); return true; },
      deleteProperty(t, k) { layer.set(k, undefined); return true; },
      apply(t, self, args) { return pass(entry, args) ? Reflect.apply(t, self, args) : Reflect.apply(worldOf(name), self, args); },
      construct(t, args, nt) { return nt !== p || pass(entry, args) ? Reflect.construct(t, args, nt === p ? t : nt) : Reflect.construct(worldOf(name), args); },
    });
    proxies.set(v, p);
    return p;
  };
  const pass = (entry, args) => (entry === true || (typeof entry === 'function' && entry(args))) && !args.some((a) => holdsWorld(a));
  const worldOf = (name) => (name === 'default' ? world() : world()[name]); // the handle's default is the module's handle itself (new-unit.mjs loadCandidate fake)
  const exportOf = (name) => {
    if (entryOf(spec, name) === null) return worldOf(name); // a member that touches the world: the handle's, as before
    if (name === 'default') return typeof real === 'function' ? layered(real, 'default') : namespace(); // a function default: its entry reads its calls
    return layered(real[name], name);
  };
  // the module's object (an interop default, a namespace import): each member read as its export is
  let ns = null;
  const namespace = () => (ns ??= new Proxy(Object.create(null), {
    get: (_t, k) => (typeof k === 'string' ? exportOf(k) : undefined),
    has: (_t, k) => typeof k === 'string' && (k in real),
    ownKeys: () => Object.keys(real), getOwnPropertyDescriptor: (_t, k) => (typeof k === 'string' && k in real ? { value: exportOf(k), writable: false, enumerable: true, configurable: true } : undefined),
  }));
  return { get: exportOf };
}
