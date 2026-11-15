# load-trace-guard: the module unit's load is bounded by its time, not by the run's count

## What was missing

The environment stops a run at 20,000 operations on its trace (exec/fake.mjs `Environment.record`, `BudgetError`). The
count is a guard against a run that asks the world without end. The same count applied while a module loads. A load is
one evaluation of the module's top level, and while it runs every answer of the world is a handle. A module that walks a
data table at load and calls an imported function on each row does finite work that can pass 20,000 operations: two
operations per row (the read of the imported name, its call).

Read on a real case (cline, `sdk/packages/llms/src/models.ts`, the odd half): the load reads and calls
`@cline/shared.isTranscriptionModel` once per row of the model catalog. Measured with the guard raised: 12,300 reads and
12,300 calls, 24,688 operations in all. The run stopped at 20,000: lane B gave `input 0: candidate budget: more than 20000
environment operations`. On the module unit, lean's row reason is lane A's fixed words (`lane A translates functions; the
module unit ... is read by lane B alone`, pr.mjs: `lanes.A.detail ?? lanes.B.reason`), so the checker counted it
`proof/module-level`. On a function unit of such a module, each input's load fails and the row says `parent: load failed:
more than 20000 environment operations` (`proof/load-failed`).

## The count

`proof/module-level` holds 7 files alone (lastpiece.py over rs-a-full and rs-b-full: 3 even, 4 odd). By hand on the base
tree (check.mjs `--n 30 --seed 1`), lane B's reason on each of the 7 module units is this budget; with this mechanism
each of the 7 is a WITNESS (cline#14206 `index.browser.ts`, `index.ts`, `providers.ts`; cline#14359 `index.ts`,
`models.ts`; cline#14461 `index.ts`; cline#14879 `providers/builtins.ts`). Two more module units go from the same ASK to a
verdict in files that hold other open pieces (immich#32268 `app.module.ts` WITNESS, cline#15100 `ai-sdk.ts` PASS-bounded
with its 3 changed statements reached). Raw lines: the lane's `batch1.final.txt`, `batch2.txt`, `hand-*-c14359.txt`.

## The rule

While the module unit's own load runs, the trace's count guard is `LOAD_TRACE_GUARD` (200,000 operations): the module
unit's observation is its load (exec/run.mjs `observeModule` sets `env.wholeLoad`), and so is its warm load, which
compiles the import graph outside the first input's bound (`warmCompile`). Every other run keeps `TRACE_GUARD` (20,000),
a function unit's load included. The load's own time bound still stops a load that spins.

The warm load matters: with the run's count there, it stopped at the table and compiled 30 of the 63 files of cline's
`sdk/packages/llms/src/index.ts` graph; the first timed load then compiled the rest inside its 2,000 ms bound and the
module unit ended `input 0: candidate timeout` (by hand on commit 98f7fe48cf of this lane, before this was folded in).

Past the load, the run's count is its own operations: the entries the module unit's load recorded that are still on the
trace are set aside (`Environment.traceGuard`, a WeakSet of the load's entries, counted once per trace when the run first
passes 20,000, again when the trace was emptied or cut). Without this, a continuation the load armed (a `.then` at load)
made the first request after a 24,000-operation load with the trace already past 20,000, and the module unit ended
`harness: pending: module (input 0): more than 20000 environment operations` (tests/load-trace-guard.mjs, red on the
first step of this mechanism, commit 6eddf85099).

## Why not a function unit's load

The first step (6eddf85099) raised the guard for every load. Measured by hand on two kinds of case, it made things worse
for function units:
- immich `server/src/workers/api.ts` and `maintenance.ts`, unit `bootstrap`: the load now completed, a continuation the
  load armed called `process.exit(1)` after the run had ended, and check.mjs exited 1 with no verdict (`lean: unhandled
  rejection outside a unit run: ProcessExit`); the base tree says ASK `load failed`.
- cline `ai-sdk.ts` `emitAiSdkEvents`: every input paid the 24,000-operation load, and the unit ended spin-bound at its
  120 s bound instead of failing fast.
A function unit's load stays under the run's count: its ASK `load failed: more than 20000 environment operations` is
unchanged.

## Limits

- A module unit's load past 200,000 operations still stops on the budget. The largest load measured here is 24,723.
- A module unit whose load completes now is compared: a load that evaluates one more module (an export added from a new
  file) is a WITNESS, the module's requests at load differ. That is a real difference in what the module's evaluation does.
- A function unit of such a module stays ASK `load failed`; no file whose last open piece is such a unit flips.
- `computed` operations (quiet models) keep their own 20,000 guard; no case here reached it.

## Switch

`LEAN_BREAK=load-trace-guard`: the run's count while loading too, and the load's entries counted as the run's, as before.
Test: `tests/load-trace-guard.mjs` (the unit's file imports a module whose load calls an imported function on 12,000
rows and arms a continuation that makes one more request, then a second module: its module unit WITNESS with the guard
and its warm load compiles all 3 files; the budget stop with `--break` or the switch off; a function of it keeps the
budget stop at its load, the limit).
