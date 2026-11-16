# allocation-guard-once (lane m-speed)

## What it fixes
The sandbox global (exec/run.mjs sandbox) hands the unit the host's own Array, String, Object, Buffer and the rest.
ALLOCATION_GUARD (lane m-tail-proof, design/allocation-bound.md) runs in every new context and wraps Array.from,
Array.prototype.fill, String.prototype.repeat, padStart and padEnd. Those objects are the host's, so each new context
wrapped the previous context's wrapper:
- After N loads each method was a chain of N closures. Each closure held its context alive through its own `stop`, and
  every call walked the chain, in the sandbox and in lean's own host code.
- Measured on three.js#34402 sampleDirectional, a new unit: 653 contexts made, 653 reachable after forced GC, heap
  4.3 GB. Heap-snapshot path: GC roots -> NativeContext -> host Array -> `from` -> closure -> context, context to
  context.
- m-hard-ask's cline#13974 resolveTraceSamplingKey, a pair unit: 756 loads, 10 GB.

## The mechanism
- Those five methods are guarded once, from host code (guardHostBuiltins), with the same conditions as before. The
  wrapper is a host function, so it holds no context.
- Its stop is one host function (allocationStop) holding no state of any run: it throws the same BudgetError ("an
  allocation of N by X, past the bound of L"). A throw lands in whichever run is calling, so the bound is the active
  run's by construction. The lead asked for a mutable holder each run sets and clears; a stop with no per-run state
  needs none, and it can never charge a dead run or miss a live one.
- Each context's own guard leaves a method already holding Symbol.for('lean.allocationGuard') as it is. It still wraps
  the context's own intrinsics (ArrayBuffer, the typed arrays), which die with the context.

## Switch
LEAN_BREAK=allocation-guard-once: each context wraps the previous context's wrapper, as before.

## Proof
- tests/allocation-guard-once.mjs, in one process with run.mjs sandbox():
  - 49 of 50 contexts are finalized once dropped (0 of 50 under --break);
  - the bound fires in the 2nd and in the 50th context.
- tests/allocation-bound.mjs: still green, still red under LEAN_BREAK=allocation-bound.
- The 23 checks, and memory and CPU before and after: see the dossier.

## What it does not fix
In the new-unit path, every load creates a vm.SourceTextModule per module, and Node 24.22.2 never frees one (200 of
200 kept in a plain probe, whatever the options). So the new-unit path's heap still grows about 5.9 MB per load on
sampleDirectional. That is a separate unit.
