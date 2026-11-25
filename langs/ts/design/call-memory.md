# call-memory: one call of the unit is bounded in memory, as it is in time

Switches: `LEAN_BREAK=call-memory`, `LEAN_BREAK=call-memory-count`. Test: `tests/call-memory.mjs`. Code: `exec/call-memory.mjs`, `exec/callee-trace.mjs`
factHook, `exec/run.mjs` guardedCall and cutKind, `exec/new-unit.mjs` (the words of a stopped input).

## What was missing

A call of the unit has a CPU bound (design/w9cx-cpu-bounds.md, design/load-cpu-bound.md) and no memory bound. The
allocation bound (design/allocation-bound.md) guards the built-ins that allocate by a number an input names; its own
limits say what stays open: "a loop pushing n times ... meets the call's time bound instead". That holds only while
the heap is larger than what the loop builds before the bound.

The case, lean's own fixture `tests/fixtures/hard_mutants`, unit `parseAll(items, errors)`: the unit walks `items` and
pushes what does not parse onto `errors`. Lane B also draws the same array for both parameters; the loop then never
ends. The parent pushes the string it read, builds nothing new, and ends at its CPU bound of 2 s. A head that pushes
`s + "x"` builds a longer string each turn: about 70,000 turns fill 2.4 GB before the 2 s pass. V8 aborts the lane B
worker (SIGABRT), and every input of the unit is lost: ASK `stopped on memory` (design/memory-stop.md). With the
worker heap of a machine that runs units in parallel (LEAN_WORKER_HEAP_MB, 2,434 MB under the suite's 31 jobs) this
was the one red row of the whole suite since 24 Nov: `tests/hard-mutants-fixture.mjs`, mutant `parseAll#6`.

## The rule

The loader already routes every call the unit's file makes through one hook (callee-trace.mjs factMarks and factHook:
the call sites of lane B's facts). While a guarded call runs (run.mjs guardedCall), that hook reads the heap once every
`CALL_MEMORY_EVERY` (1,024) calls. A call is stopped when both hold:

- more than `CALL_MEMORY_SHARE` (0.6) of the heap's limit is in use;
- the call itself built more than `CALL_MEMORY_GROWTH` (0.3) of the limit: the reading less the lowest reading of this
  call, so what a collection frees during the call is never counted as built, and garbage a former call left is not
  this call's.

The stop is thrown at that mark and at every later mark of the call, so a `catch` of the unit's does not end it.
guardedCall reads the stop when the call ends, however it ended (a return, a throw, the engine's timeout), and the
observation is a timed-out one: a clock cut (design/clock-cuts.md) whose bound is named `call, memory`, beside `call`
(the CPU bound) and `call, starved`. A new unit's stopped input says `timeout (the call's memory bound: ...)`.
What the stopped call built is garbage from then on; the worker lives and the draws go on.

The count of open guarded calls is put back by a call's end to what the call found at its start; it is never counted
down (`LEAN_BREAK=call-memory-count`: counted down). The engine's stop of a call ends the whole stack and runs no
`finally` of a guarded call made inside the stopped one (measured on node:vm: an outer timeout of 100 ms around an inner
call leaves the inner `finally` unrun). Counted down, one such stop leaves a call open for good: the marks then read
the heap outside every call, the lowest reading is never renewed, so memory lean's own structures build over many
inputs counts as built by "the call", and a stop once raised is thrown at every later mark of the process.

The constants are shares of the limit the engine states (`v8.getHeapStatistics().heap_size_limit`), so the rule holds
for every worker heap. One reading costs microseconds; 1,024 calls between two readings keep the hook's cost at one
addition a call.

## Limits

- A loop that builds memory with no call in the unit's own file between two turns (an indexed write, a string
  `+=`), code of another file, and code that runs outside a guarded call (a continuation after an await) are not read:
  such a call still ends at its time bound, or the worker ends on its heap as before.
- The stop is lean's, never the program's behaviour: both sides stopped (by time or by memory) is an input with no
  observation; one side alone is read as a timed-out side is.
- The reading is of the whole heap of the worker's process, which lean's own structures share.
