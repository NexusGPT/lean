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
//
// (lane m-hard-survivors-host-truth, design/host-truth.md) the TRUE values: the table's values when this module loads.
// Every module that opens a window imports this one, so ESM evaluates it first, before any window can open
// (tests/host-windows.mjs checks the imports). A guard that finds a held value other than the true one at its START
// notes it (hostNotes on the row: the state, the stage lean's step names, whether the value is one of lean's own windows'
// values, how many times), and sets back the true value only when the found value is lean's own: the unit's context
// hands the program the HOST's Error (run.mjs programConstructor(Error)), so a program can set the host's
// Error.prepareStackTrace itself, and its own setting is kept between its calls. At the END, a value the call left is
// set back to the true one only when it is lean's own. LEAN_BREAK=host-truth: no true value, no note: as dae36b719d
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
  { name: 'Object[Symbol.hasInstance]', file: 'exec/realm-join.mjs', why: 'set once for the process (the host Object answers instanceof for a value whose chain holds a context\'s Object.prototype), never put back' },
  { name: 'process.stderr.write', file: 'check.mjs', why: 'the translate server silences its own output around translateCommand: no guarded call is on the stack' },
  { name: 'process.exitCode', file: 'exec/replay-witness.mjs', why: 'the replay command files (exec/replay-witness.mjs, exec/replay-batch.mjs) set it as their last statement, after every unit has run, so that the piped answer lines drain before the process ends: no guarded call is on the stack' },
];

const read = (s) => { try { return s.get(); } catch { return undefined; } };
const TRUE = new Map(HOST_HELD.map((s) => [s.name, read(s)])); // the values before any window of lean's own
// lean's own windows' values, by identity (a function) or by value: each window's module registers what it sets
const OWN = new Map(HOST_HELD.map((s) => [s.name, []]));
export function ownValue(name, value, window) { OWN.get(name)?.push({ value, window }); return value; }
const ownOf = (name, v) => (OWN.get(name) ?? []).find((o) => Object.is(o.value, v))?.window ?? null;
export const trueValueOf = (name) => TRUE.get(name);
// the notes of the run (per unit: run.mjs resets them where a unit's run starts)
const notes = new Map();
let stageOf = () => null;
export function setStageSource(fn) { stageOf = fn; }
export function resetHostNotes() { notes.clear(); }
export function takeHostNotes() { const out = [...notes.values()]; notes.clear(); return out; }
// the values at the call's start (after setting back lean's own leftovers to the true ones); null under the switch
export function holdHostState(stage = undefined) {
  if (broken('guard-host-state')) return null;
  const truth = !broken('host-truth');
  return HOST_HELD.map((s) => {
    let v = read(s);
    if (truth && !Object.is(v, TRUE.get(s.name))) {
      const own = ownOf(s.name, v), st = stage ?? stageOf() ?? null, key = `${s.name}\0${st}\0${own ?? ''}`;
      const n = notes.get(key) ?? { state: s.name, stage: st, value: own ? 'lean' : 'other', ...(own ? { window: own } : {}), count: 0 }; n.count++; notes.set(key, n);
      if (own) { try { s.set(TRUE.get(s.name)); v = TRUE.get(s.name); } catch { /* a value the host refuses stays */ } }
    }
    return [s, v];
  });
}
// at the call's end: a value the call left changed is set back, to the true value when it is lean's own (a window a stop
// left open), and kept when it is not (the program set it in its own call); under host-truth: to the start value, as
// before. The count of those set back
export function restoreHostState(held) {
  if (!held) return 0;
  const truth = !broken('host-truth');
  let n = 0;
  for (const [s, v] of held) {
    const now = read(s); if (Object.is(now, v)) continue;
    if (truth) { if (!ownOf(s.name, now)) continue; try { s.set(TRUE.get(s.name)); n++; } catch { /* stays */ } }
    else { try { s.set(v); n++; } catch { /* a value the host refuses stays */ } }
  }
  return n;
}
