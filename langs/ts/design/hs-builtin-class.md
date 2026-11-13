# hs-builtin-class: a builtin's class or function at load, pure by its behaviour

## The gap

A new unit whose module, or a module it loads, extends or reads a class of a Node builtin at load got no test when lean
has no model of that builtin. new-unit.mjs loadCandidate linked every builtin specifier through `fake`: a model of
fakes/index.mjs MODULES where one exists (fs, path, url, crypto, timers, process, console, buffer, os, http, https, net),
else lean's recording handle (env.module). For a handle:

- a class read at load is a handle, and `class TypedEmitter extends EventEmitter` gets a handle for its prototype chain;
  `super()` answers the proxy's construct, so every instance is a handle and every method a world read no stub restates;
- the reach walk (unitWalk) notes the heritage `EventEmitter` "a binding read without a trap" (a heritage clause is no
  trap use: no callee, no member's object, no `new` target). The entry names no package a stub at load restates (a
  builtin is no package), so it closes the load stubs.

n8n#42216~h3: after hs-load-files removed the fs closers, the writer's stop was "the load stubs are closed by: a package
binding `EventEmitter` is read without a trap (packages/@n8n/backend-common/src/typed-emitter.ts:9)".

Census (final.md): in the two base runs, the builtins answered by a handle at load are node:events (42216, by hand),
node:util (41990, 13857, 14078, 41805), node:string_decoder (13652), node:assert/strict (41805), and world ones
(child_process, module, async_hooks, zlib). Members read: `EventEmitter` (extended), `StringDecoder` (constructed in a
class field), `promisify` (called at load on lean's child_process handle), `isDeepStrictEqual`, `parseArgs`.

## The rule

**A builtin of Node whose behaviour touches no world is Node's own module in lean's sandbox, member by member**
(exec/fakes/pure.mjs, the table; new-unit.mjs loadCandidate `itself`).

A member touches no world when what it does reads or writes nothing outside the values the program hands it: no file,
no network, no child process, no clock, no randomness, no environment variable, no process state (exit, argv, the
warning channel, the host's process-wide defaults), and it schedules no work on the host's queues (process.nextTick,
timers, immediates), whose turns lean's clock and turns (env.timers) do not see. The repository's runner has the same
builtin, so lean's answer and the runner's are Node's own and the proposed test needs no stub for it: the specifier is no
faked module (loaded.fakes), so new-test.mjs loadsOf/stubsOf never state one.

The table (exec/fakes/pure.mjs `PURE`), checkable member by member:

| module | pure (Node's own) | pure by its arguments | world (lean's handle, as before) | why |
|---|---|---|---|---|
| events | EventEmitter (default), once, on, getEventListeners, getMaxListeners, listenerCount, addAbortListener, errorMonitor, captureRejectionSymbol, captureRejections, defaultMaxListeners | setMaxListeners (with targets) | setMaxListeners without targets (the host's default), EventEmitterAsyncResource (async_hooks), init, usingDomains | an in-process listener registry; listeners run synchronously |
| util | format, formatWithOptions, inspect, inherits, isDeepStrictEqual, promisify, types, isArray, stripVTControlCharacters, toUSVString, TextEncoder, TextDecoder, MIMEType, MIMEParams, parseEnv, diff, getSystemError{Name,Map,Message}, _extend | parseArgs (with `args`; without, it reads process.argv) | debuglog, debug (NODE_DEBUG), deprecate (the warning channel), styleText (the stream's TTY, NO_COLOR), getCallSites, callbackify (process.nextTick), debounce, throttle, aborted (timers), transferableAbort*, markPromiseAsHandled, setTraceSigInt, parseArgs without `args` | formatting, inspection, equality, adapters and type tests of the values handed in |
| util/types | every member | | | type tests |
| string_decoder | StringDecoder | | | decodes the bytes handed in |
| querystring | every member | | | parses and formats the text handed in |
| punycode | every member | | | encodes and decodes the text handed in |
| assert, assert/strict | AssertionError, fail, equal, notEqual, (not)deep(Strict)Equal, (not)strictEqual, partialDeepStrictEqual, match, doesNotMatch, throws, rejects, doesNotThrow, doesNotReject, ifError | ok, the default, strict (with a message; without, Node reads the caller's source file to make one) | CallTracker, Assert | compares the values handed in |
| stream, stream/* | | | every member | in-process, but its work is scheduled on process.nextTick, which lean's turns do not see |
| path, url, buffer, crypto, console, … | | | | modelled (fakes/index.mjs MODULES): kept as before; their pure members already answer by Node's own function there |
| fs, net, http, https, child_process, os, process, timers, worker_threads, dns, tls, zlib, module, async_hooks, … | | | every member | the world: modelled or a handle, as before |

How the module is linked (fakes/pure.mjs `linkPure`, one linking per load and specifier):

1. **A pure member** is Node's value, behind a layer: a write the program makes to it (`EventEmitter.defaultMaxListeners =
   20`, `inspect.defaultOptions = …`, a static assigned through a subclass) lands on the load's layer, never on the host's
   object, which lean's own process shares. A subclass's own static write is defined on the subclass. `EventEmitter.
   EventEmitter`, the default and the named export are one value.
2. **A call** of a pure member runs Node's function unless its entry says the call is not pure (parseArgs without `args`,
   `assert(x)` without a message) or one of its arguments holds a value of lean's world (a handle, directly or in an array
   or a plain object two levels down): then the call goes to the module's handle, recorded, exactly as before
   (`promisify(execFile)` with execFile lean's child_process handle keeps its `call module:node:util.promisify`). A
   construction `new C(...)` reads the same; a subclass's `super()` always constructs the real class.
3. **A member that touches the world** is the module's handle member, as before. The handle is made when the first
   such member is linked or called, and only then is the specifier a faked module (its row `handle`); a module linked
   only as itself has the row `answer: itself`.
4. **The module's object** (an interop default, a namespace import) is lean's own object whose every member is read as its
   export (1 to 3).

The reach walk and the graph rule read the same table: a binding imported as a member the table links as Node's own
(unitWalk's alias branch, taintedNames, graphWorld) is no world binding, so its read without a trap is noted nowhere.

**The proposed test** states no stub for a module linked only as itself (it is no faked module). A module both pure and
world (node:util: a case calls styleText, a world member, and the unit also uses isDeepStrictEqual) is stubbed for its
world members only: a name the table links as Node's own that no case calls is the module's own value in the mock too
(new-test.mjs stubsOf and handleStub: vitest's factory lays lean's names over the original; jest states
`jest.requireActual(spec).x`, node:test `process.getBuiltinModule(spec).x`). Under lean's runner model, whose
`vi.importActual` has no original (new-tests.mjs), the loader answers a pure name the mock does not state with Node's own
value (new-unit.mjs link, the mocked branch), so lean's self-check runs what the repository's runner runs. Before, the mock
stubbed every name the unit imports, so the test asserted lean's handle answer for a pure function
(`compareRows([], [2, 10, 2, 100, 9]) -> "same:0"`).

Kept as before: every builtin the table does not name, every world member, every model; lane B (run.mjs's loader);
LEAN_FAKES=recording (every builtin a handle). LEAN_BREAK=hs-builtin-class: every builtin a model or a handle.

## Why real code in the unit's run is fine for a test, and what lean's trace no longer sees

A real EventEmitter's `on`/`emit` run Node's code, which calls the program's listeners synchronously: what the unit does
with them (a listener that sets a value, a handler that throws) is the program's own code, run under lean's probes and
traps as any other program code. The proposed test runs the same Node code under the repository's runner, so a case
lean observed is the case the runner sees.

What leaves the trace: the calls and reads of the pure members themselves (`call module:node:events.EventEmitter`,
`get …#1.on`), which were never requests of the world but lean's own answers. No world read is lost: a member whose
behaviour reads the world stays a handle, and a pure member handed a world value answers through the handle. One host
effect stays outside lean's view: an emitter's MaxListenersExceededWarning is written to lean's own stderr through the
host's process (an output, no read). The instances are of the host's realm (`instance instanceof Object` is false inside
the sandbox, as for any host value lean hands the program).

## The pair

`tests/pairs/new_unit_test_builtin_class` (node tests/run.mjs --pair new_unit_test_builtin_class):

- `relay`: a subclass of EventEmitter (emitter.ts, extended at load) made and driven by the unit: proposed test, no stub
  (`relay(-1) -> -2`);
- `decodeBoth`: a StringDecoder constructed in a class field, isDeepStrictEqual held as a value: proposed test, no stub;
- `compareRows` (mixed.ts): styleText (world) stubbed, isDeepStrictEqual (pure) the original's: the mock is
  `{ styleText: vi.fn() }`;
- `traced` (counter-case): debuglog called at load reads the environment: refused as before (loading: call
  module:node:util.debuglog).

| state | result |
|---|---|
| base bbedc795d5 | 3 of 8 FAILED: relay and decodeBoth refused ("the unit's reach: a builtin module binding `EventEmitter` (`isDeepStrictEqual`) is read without a trap"); compareRows's mock stubs isDeepStrictEqual; traced refused as on the branch |
| branch | 8 checks, ALL PASS |
| LEAN_BREAK=hs-builtin-class | 3 of 8 FAILED (relay, decodeBoth refused again; compareRows's mock stubs isDeepStrictEqual) |

## Measured

See final.md (lane hs-builtin-class), 'Before and after per id'.
