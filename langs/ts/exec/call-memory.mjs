// (the lead, design/call-memory.md) One call of the unit is bounded in memory as it is in time. The marks of the unit's
// file route every call it makes through one hook (callee-trace.mjs factHook); while a guarded call runs (run.mjs
// guardedCall), that hook reads the heap once every CALL_MEMORY_EVERY calls. A call that has built more than
// CALL_MEMORY_GROWTH of the heap's limit, with more than CALL_MEMORY_SHARE of the limit in use, is stopped there: the
// stop is thrown at this mark and at every later one of the call (a catch of the unit's never ends it), and guardedCall
// reads it when the call ends, however it ended: the observation is a clock cut named `call, memory`, as a call past its
// CPU bound is `call`. Outside a guarded call the hook reads nothing. LEAN_BREAK=call-memory: nothing is read, as before
// (a call that fills the heap ends the worker: stopped on memory, every input of the unit lost).
import v8 from 'node:v8';
import { broken } from '../break.mjs';

export const CALL_MEMORY_EVERY = 1024; // marked calls between two readings of the heap (a power of two)
export const CALL_MEMORY_SHARE = 0.6; // the share of the heap's limit in use at which a call can be stopped
export const CALL_MEMORY_GROWTH = 0.3; // the share of the limit the call itself must have built (its lowest reading to this one)
export class CallMemoryStop extends Error {}

const state = { depth: 0, n: 0, base: null, stop: null };
const mb = (bytes) => Math.round(bytes / 1048576);
// a guarded call starts: the outermost one opens a new count (a call made inside it, a driven callback, shares it).
// Returns the number of guarded calls that were open, which the call's end puts back
export const callMemoryEnter = () => { const open = state.depth; if (open === 0) { state.n = 0; state.base = null; state.stop = null; } state.depth = open + 1; return open; };
// a guarded call ends: the stop that was raised inside the outermost call that is running, or null. The number of open
// calls is PUT BACK to what this call found, never counted down: the engine's stop of a call runs no `finally` of a
// guarded call made inside it (node:vm ends the whole stack; run.mjs holdHostState says the same of the host state), so
// a call made inside a stopped one never ends here, and a count that is counted down would stay one too high for good:
// the marks would then read the heap outside every call, against a lowest reading that is never renewed, and a stop
// once raised would be thrown at every later mark of the process. LEAN_BREAK=call-memory-count: counted down, as that
export const callMemoryLeave = (open) => { if (broken('call-memory-count') || !Number.isInteger(open)) { if (state.depth > 0) state.depth--; } else state.depth = open; return state.stop; };
// the hook of every marked call: nothing outside a guarded call; inside, the stop once raised, else a reading every
// CALL_MEMORY_EVERY calls. The base is the lowest reading of the call, so what a collection frees is never counted as built
export function callMemoryProbe() {
  if (state.depth === 0) return;
  if (state.stop !== null) throw new CallMemoryStop(state.stop.words);
  if ((++state.n & (CALL_MEMORY_EVERY - 1)) !== 0 || broken('call-memory')) return;
  const s = v8.getHeapStatistics(), used = s.used_heap_size, limit = s.heap_size_limit;
  if (state.base === null || used < state.base) state.base = used;
  if (used > limit * CALL_MEMORY_SHARE && used - state.base > limit * CALL_MEMORY_GROWTH) {
    const usedMb = mb(used), grownMb = mb(used - state.base), limitMb = mb(limit);
    state.stop = { usedMb, grownMb, limitMb, calls: state.n, words: `lean's memory bound of one call: ${usedMb} MB of the heap in use, ${grownMb} MB of them built in this call (the heap's limit ${limitMb} MB)` };
    throw new CallMemoryStop(state.stop.words);
  }
}
export const callMemoryStateForTests = () => ({ ...state });
