# typed-child: the typed reading runs in a child process that exits

## What was missing

pr.mjs's ledger worker keeps the head readings, one TypeScript program per tsconfig with every changed file as a root, on
each file (`entry.keyReading`) for the whole run: the units' cache keys (`keySide`) and their advice (`lintFile`) read them
again. The typed reading (typed.mjs `typedReading`) then built its own programs per tsconfig, emit on, in the same process.
On n8n#42216 (`LEAN_MEM_TRACE`, the phase lines of 02b8b484fc, `LEAN_MEM_PROBE` noting each program): after head-reading 6
live programs hold 10,590 distinct source files (1,981 MB, the parse registry holding the same 10,590 trees); lint ends at
2,832 MB; the typed reading's packages/cli program (4,840 files) took the worker to its 4 GB limit and V8 aborted it
(`Ineffective mark-compacts near heap limit`): 1,878 rows `failed:crash`, all 20 units of agent-plan.service.ts among
them. With the parse registry off (`LEAN_BREAK=w9ee-shared-parse`) the curve and the death are the same: the programs hold
the trees, the registry only shares them.

## The rule

The typed reading runs in a child process (`typed-child.mjs`): pr.mjs writes its arguments (the changes' texts, the wanted
files, the budget clock's group and start) to a temporary file, the child runs `typedReading` under the same budget clock
(the process group's CPU, which the child is part of) and writes the result's entries, and exits; its programs go with it.
A child that ends without a result leaves every change unread with its exit named (`the typed reading's process ended
without a result (<signal or exit>): this file was not read`), never a crash of the run. The result is the same Map the
reading made in process: a pure change of where the work runs, rows equal.

## Measured on n8n#42216 (pr.mjs, --time-budget 1200, the lane tree)

- Before (in process, the earlier runs of this lane): the worker dies after 289 s; 1,878 rows `failed:crash`.
- After: the run completes in 1,608 s wall; 0 rows `failed:crash`; 1,596 rows (175 WITNESS, 143 NEW, 21 PASS-typed, 4
  PASS-bounded, 194 ASK, the rest skipped at the budget `stop at unit 117 of 791`, refused, removed or artifacts). In
  agent-plan.service.ts: `(types)` PASS-typed; the other units `skipped:budget` (named); `decode` removed. Peak RSS (the
  process tree's largest) 4.47 GB, about the same: the head readings still fill the parent near its limit (3.67 GB heap at
  the units).

## Limits

- The parent still keeps the head readings for the whole run; a pull request of several large projects may still fill it
  during the units. Releasing a file's reading when its units are done is the next step, not built here.
- The parse registry's bound is still counted in text characters (`heap_size_limit / 64`), not in tree weight; not changed.
- No other pull request's rows were compared before and after (n8n#42224 not run).

## Switch

`LEAN_BREAK=typed-child`: the reading in the worker itself, as before. Test: `tests/typed-child.mjs` (pr.mjs prReport on a
type-only change: the typed reading runs in one child, its pid in the LEAN_MEM_TRACE file, and the types unit is
PASS-typed; red with `--break`).
