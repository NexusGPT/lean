# whole-files-first: the files with the fewest lane units run first (lane q-time-file, 2026-11-15)

## What was missing
DA decides a file only when every unit of it is decided. pr.mjs ran the changed units in the ledger's order of their
files (the typed reading's free units first, by a separate sort since removed: this rule runs them first). A pull request whose budget cannot hold every unit
stops inside the files that come first: a large added file early in the order takes the budget, and the small files
after it are never begun (`skipped:budget`, DA's proof/not-reached "budget"). cline#14116: the 60-unit
`remote-environments.ts` ran before the 2-unit `remote-helper-entry.ts` and the 9-unit `remote-helper.ts`; the budget
ended inside the large file and neither small file got a unit.

## The count (scored results of 2026-11-15 morning, b1-a-full even half, rs-b-full odd half)
Files where a time piece (proof/not-reached "budget" or proof/cpu-bound) is the last open piece: 37 even, 41 odd.
On the 20 + 17 pull requests that stopped at their time budget, the stored rows give per file its lane units and the
ones skipped. Run with the same count of lane units, smallest file first (every unit the same cost, the simulation's
one assumption): files with no unit skipped 66 -> 90 (even), 29 -> 42 (odd). A whole file is not a decided file (its
units may still be ASK): this is the ceiling, not the gain.

## The rule
`wholeFilesFirst(tasks, free)` (pr.mjs): a file's cost is the count of its changed units
that need a lane (a unit the typed reading decides is free); the free units keep their place first, then the files by
cost, ascending. Stable: files of one cost keep the ledger's order, units keep their order in their file. Callers and the
heap group are not touched. With a budget that holds every unit nothing changes but the order of the rows' runs (each
row keeps its place in the report).

## Measured by hand (machine 1, the asked files' units, CPU clock, --unit-jobs 3, no installs linked)
Without the installs a run is cheaper than the bench's, so the budget is lowered until it binds; before and after
run the same budget one after the other. Files with no unit skipped:

| pull request | budget | before (switch off) | after |
|---|---|---|---|
| cline#14206 | 1200 | 4 of 5 (24 of 27 units) | 4 of 5 (19 of 27): compat.ts whole instead of local-provider-service.ts |
| cline#14116 | 600 | 3 of 6 (30 of 77) | 5 of 6 (38 of 77): remote-helper-entry.ts (NEW 2), remote-helper.ts |
| three.js#34402 | 600 | 1 of 5 (13 of 69) | 2 of 5 (19 of 69): ContextNode.js (NEW, WITNESS) |

8 -> 11 whole files. The CPU the rule adds: one sort of the task list, 0.07 ms for 296 tasks.

## Limits
- The cost is the count of units, not their CPU: an added file's unit (a runner child) costs more than a changed one's.
  A file of few heavy units may still take the budget before a file of many light ones.
- A large file the budget could not finish anyway loses the units it did reach before; those rows (a WITNESS in it)
  are rows a planted-bug bench may score. The hard set's budgets hold every unit at its floor (bench sized-budget), so
  there the order only moves when a unit runs.
- fair-unit-time still shares what is left among every unit not begun, those of files the budget cannot finish too.

## Switch and test
`LEAN_BREAK=whole-files-first`: the ledger's order, as before. `tests/whole-files-first.mjs`: the order of a task list,
and a two-file pull request (three changed functions in `a.ts`, one in `b.ts`) under `--unit-budget 1`: `b.ts` is the
file decided; with the switch off it is `a.ts:f`.
