# allocation-bound: an input never makes the unit's realm build an array, string or buffer past a fixed size

## What was missing

Lane B draws numbers for a unit's parameters and fields. A unit that sizes an allocation by such a number
(`Array.from({ length: options.selfConsistencyRuns })`) builds what the draw says: a drawn count of 2^31 took the lane B
worker's whole heap in seconds and V8 aborted it (`FATAL ERROR: invalid table size Allocation failed - JavaScript heap out
of memory`, SIGABRT). Every input of the unit was lost with it, and the row said only that the worker exited.

Read on the real case gemini-cli#27570 `evals/llm-judge.ts` `LLMJudge.judgeYesNo`: the crumb before the abort was the class
programs phase (in process), and a probe of every host Map and Set past a million entries saw none: the growth was the
unit's own array in the sandbox realm. A ten-line class with the same line reproduces it at input 27 (1.6 GB).

## The rule

The unit's own realm (exec/run.mjs `sandbox`, its vm context) guards the built-ins that allocate by a number an input can
name: `Array.from` of an array-like whose `length` is past `ALLOCATION_BOUND` (10,000,000), `Array.prototype.fill` of an
array that long, `String.prototype.repeat`, `padStart` and `padEnd` to such a length, an `ArrayBuffer` of such a byte
count, and each typed-array constructor given such a length. The bound is one constant: 10,000,000 elements at 8 bytes,
80 MB, a fiftieth of the lane B worker's heap (4,096 MB at least). `new Array(n)` allocates no elements (a sparse array)
and is not guarded; filling it is. Past the bound the call throws the environment's budget stop (`budget: an allocation of N by <what>, past the
bound of 10000000`): a harness stop, so an input on which both sides stop there is skipped and named
(`bound.budgetSkipped`, budget-input), and one side alone is ASK, as for the operation count. Lean's host realm and its
heap bound are unchanged.

## Limits

- Allocations by other paths (`[...Array(n)]`, a loop pushing n times) are not guarded; a loop that runs that long meets the call's time bound instead.
- A unit whose catch swallows the stop sees it as a thrown error, as it would the operation count's.

## Switch

`LEAN_BREAK=allocation-bound`. Test: `tests/allocation-bound.mjs` (a method building `Array.from({ length: options.runs })`,
the head reorders the result: PASS-bounded with the huge-count input skipped; the worker dies with SIGABRT on fda986b7c6
and with `--break`).
