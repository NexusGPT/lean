# hs-speed-units: nothing a run finished is lost, and more of a pull request's units finish

Lane hs-speed-units (2026-11-10), after lane da-speed (design/da-speed.md: the unit pool). Measured numbers and the
commands that give them: /root/lanes/hs-speed-units/final.md and measure/.

## What lost every row

- **A worker killed inside its load.** cline#14117 and react#37778 (lean 541791447c, the lead's whole-e3 run): the
  supervisor killed the worker at its CPU deadline before it committed any unit row. Nothing was finished, so nothing
  was lost; every unit read failed:timeout as if it had been running.
- **A worker killed while its pool ran.** n8n#42024: killed at 1,411 CPU s (the budget 1,200 + one unit's 120 + lane A's
  30 + 60), the rows it had committed stood; every unit not finished, begun or not, read failed:timeout. The deadline
  left room for one unit past the budget, the pool runs up to --unit-jobs at once.
- **A report longer than a string.** n8n#42388: every unit ran, then `JSON.stringify` of the whole report passed V8's
  longest string (RangeError: Invalid string length) and the run failed. The rows were 64 MB each: a caller's
  certificate held lane B's whole result, 8 witnesses each with its two observations and a 3-4 MB record.

## The mechanisms

| mechanism | where | LEAN_BREAK |
|---|---|---|
| a task never started reads skipped:budget ('not started'), the one in flight failed:timeout | ci/supervise.mjs reconcileTasks | hs-speed-unstarted |
| a nested row is committed with its enclosing unit's row | pr.mjs commitNested | hs-speed-nested-commit |
| the deadline under a time budget leaves room for the pool's units in flight | pr.mjs prReport | hs-speed-pool-deadline |
| the time budget holds in the load: past it no further file is linted, and a file's units are linted LINT_CHUNK (48) at a time with the budget read between the parts; units not read are skipped:budget ('not read') and the stop says so (`inLoad`) | pr.mjs changedFiles, changedUnits, prWorker | hs-speed-load-budget |
| a report or ledger is written a member at a time (JSON.stringify's bytes); the worker's facts file holds no row | ci/supervise.mjs writeJSON, pr.mjs ledgerWorker | hs-speed-report-rows |
| a certificate's lane B holds witnesses in check.mjs's form (no observations, no record) | pr.mjs certificateLaneB | hs-speed-row-bound |
| a unit gives the pool's slot up while its runner child runs | exec/run.mjs boundedChild, exec/record.mjs sessions | hs-speed-runner-slot |
| the two sides' own files go by one name, a side copy by the file it stands for | exec/run.mjs nameOf | hs-speed-side-names |

Each has its check in tests/hs-speed-units.mjs; each break turns its own check red and no other.

## Names are lean's, never the program's

A side's temporary copy (`.lean_base_<pid>_m.js`, `.lean_head_<pid>_m.js`; a pair's parent.ts and candidate.ts) entered
what a run observes wherever lean named a file by its path: the world path of a module state cell the program never set
(`state:<file>.<name>`), which also seeds the world's answer, so each side drew a different answer; the loader's own
`__filename` and `import.meta.url`; an unloadable module's file; a compile failure's message. svelte#18988's batch.js
module unit was a WITNESS made of these names alone. nameOf gives every such name: the two sides' own files the
candidate's repository name, any other copy the file it stands for (registerSide, or the dotted pattern).
