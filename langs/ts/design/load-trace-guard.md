# load-trace-guard: a module's load is bounded by its time, not by the run's count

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

Files whose last open pieces carry this cause (lastpiece.py over rs-a-full and rs-b-full, then the hidden lane B reason
read by hand with check.mjs on the base tree): see the lane's dossier for the per-file list and the before and after.

## The rule

While a module loads (`env.loading`), the trace's count guard is `LOAD_TRACE_GUARD` (200,000 operations); a unit's run
keeps `TRACE_GUARD` (20,000). The load's own time bound still stops a load that spins. A function unit's trace is
emptied after the load (exec/run.mjs), so its run's count starts from zero as before.

## Limits

- A load past 200,000 operations still stops on the budget. The largest load measured here is 24,723 operations.
- A load that completes now is compared: a module unit whose load changed (a new import evaluated, an export added) is
  a WITNESS, the module's requests at load differ. That is a real difference in what the module's evaluation does.
- `computed` operations (quiet models) keep their own 20,000 guard; no case here reached it.

## Switch

`LEAN_BREAK=load-trace-guard`: the run's count while loading too, as before. Test: `tests/load-trace-guard.mjs` (a module
whose load calls an imported function on 12,000 rows; its module unit and a function of it: WITNESS with the guard,
the budget stop with `--break` or the switch off).
