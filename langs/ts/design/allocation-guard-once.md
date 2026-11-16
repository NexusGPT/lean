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

## reads (lane m-speed, 2026-11-16): the guard must not change what the code observes
- **The finding.** In batch 11, nodejs#66159~h1 and ~h3 read PASS-bounded. With LEAN_BREAK=allocation-guard-once,
  and on batch 10, they read WITNESS. Both WITNESS runs give the same witness: input 5, where the parent throws
  RangeError at inspect.js:2048 (`StringPrototypeRepeat(' ', ctx.indentationLvl)`) and the candidate returns.
- **Why that witness is the harness's, not the change's.** The two mutants change different lines (1944 and 2032). On
  this input neither changed line is reached: lean's own reason says no input completes it. The two sides therefore run
  the same code, and the difference comes from the harness. Two different changes giving the same witness at the same
  unrelated line point the same way.
- **The cause.** Every wrapper read its argument twice: once in `Number(c)`, then again in the native's ToNumber (and
  likewise `String(this)` and `a.length`). Lean's fake count answers each read. Under LEAN_BREAK=allocation-guard-once
  every context wraps the previous wrapper again, so the parent and the candidate, loaded in different contexts, called
  the count a different number of times and saw different values. One host wrapper (allocation-guard-once) gives both
  sides the same number of reads, so the false WITNESS is gone. That is why the two cases read PASS-bounded there.
- **The fix, this switch.** The host wrappers read each argument once, in the native's order: ToString(this), then the
  count or length, which is handed to the native already read. A length is read from its data property, never through a
  getter or a proxy's traps. A this the native refuses (null, undefined, a Symbol) goes straight to the native. The
  bound is kept.
- tests/allocation-guard-reads.mjs: 8 checks. LEAN_BREAK=allocation-guard-reads fails 4 of them: the double reads, and
  padStart's order (length before this).
- nodejs#66159~h1 and ~h3 still read PASS-bounded with the fix, as they did without it. Lean found no input that
  reaches either change, so PASS-bounded is the honest verdict.
