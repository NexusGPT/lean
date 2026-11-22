// (lane m-hard-survivors-guard-restore, design/guard-host-state.md) the host state lean's own code sets for a while.
// A guard that ends a call by vm's timeout (run.mjs guardedCall, new-unit.mjs evaluateBounded) ends execution without
// running a single `finally` inside the call: a window of lean's own that was open there (it set a host value and put
// it back in its `finally`) stays open for the rest of the worker. three.js#34379 in the reach run: fake.mjs callerFile's
// `Error.prepareStackTrace = (_, fs) => fs` stayed set, so every later `new Error().stack` was an array of frames and
// every input of the unit threw the program's own `stack.split is not a function`. Each guard takes HOST_HELD at the
// call's start (holdHostState) and puts back every value a stop left changed in its own host-side `finally`
// (restoreHostState). HOST_NOT_HELD names the host state lean sets that no guard needs to hold (set for good, or only
// outside any guarded call). tests/host-windows.mjs finds every host assignment of lean's own code by the same search and
// fails on one in neither table. LEAN_BREAK=guard-host-state: nothing held, as before
import { broken } from '../break.mjs';

const envState = (k) => ({ name: `process.env.${k}`, get: () => (Object.hasOwn(process.env, k) ? process.env[k] : undefined), set: (v) => { if (v === undefined) delete process.env[k]; else process.env[k] = v; } });

export const HOST_HELD = [
  { name: 'Error.prepareStackTrace', get: () => Error.prepareStackTrace, set: (v) => { Error.prepareStackTrace = v; }, windows: ['exec/fake.mjs callerFile', 'exec/transitions.mjs callerFile'] },
  { name: 'Error.stackTraceLimit', get: () => Error.stackTraceLimit, set: (v) => { Error.stackTraceLimit = v; }, windows: ['exec/fake.mjs callerFile', 'exec/transitions.mjs callerFile'] },
  { ...envState('LEAN_INSTALLED_PACKAGES'), windows: ['exec/new-unit.mjs installedReal'] },
];

export const HOST_NOT_HELD = [
  { name: 'globalThis.__leanLateHooks', file: 'exec/run.mjs', why: 'set once for the process (the late hooks), never put back' },
  { name: 'globalThis.__leanPrograms', file: 'common.mjs', why: 'set once, under LEAN_MEM_PROBE only' },
  { name: 'process.env.LEAN_FAKES', file: 'exec/fakes/protocol.mjs', why: 'set once when the module loads, under its break' },
  { name: 'process.env.LEAN_REACH', file: 'exec/repr.mjs', why: 'a measuring tool sets it around a whole runPair: no guarded call is on the stack' },
  { name: 'process.stdout.write', file: 'check.mjs', why: 'the translate server silences its own output around translateCommand: no guarded call is on the stack' },
  { name: 'process.stderr.write', file: 'check.mjs', why: 'the translate server silences its own output around translateCommand: no guarded call is on the stack' },
];

// the values at the call's start; null under the switch
export function holdHostState() {
  if (broken('guard-host-state')) return null;
  return HOST_HELD.map((s) => { let v; try { v = s.get(); } catch { v = undefined; } return [s, v]; });
}
// puts back each value the call left changed; the count of those put back
export function restoreHostState(held) {
  if (!held) return 0;
  let n = 0;
  for (const [s, v] of held) { let now; try { now = s.get(); } catch { continue; } if (!Object.is(now, v)) { try { s.set(v); n++; } catch { /* a value the host refuses stays */ } } }
  return n;
}
