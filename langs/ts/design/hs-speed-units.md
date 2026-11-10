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

A limit this leaves (the lead, on reading the lane): a program that reads its own source by `__filename` (or
`import.meta.url`) now reads, on the parent side, the file of that one name, which in a pull-request checkout is the
head's text; before, it read the parent's copy. A unit whose behaviour is its own file's text read as data would compare
equal there. No such unit is known in the 447; the name's equality is what every other reader needs (a snapshot's key, a
state cell's path).

## Measured (the commands and files: /root/lanes/hs-speed-units/final.md)

- n8n#42388: exit 1 with no report (RangeError in the ledger's write) -> exit 0, 180 rows; its largest rows 64.7 MB ->
  6.2 MB.
- cline#14501, the same tree with hs-speed-pool-deadline off against on: a supervisor kill (1 unit failed:timeout, 74
  'not started') -> the worker's own budget stop, CPU 1,409 -> 1,388 s.
- Checkmate#3425 (units no parent holds): wall 836 -> 312 s against the base, 611 -> 299 s with hs-speed-runner-slot off
  against on; the same CPU and rows.
- The helper's 12 pull requests, lean only, base 68c8eea66d against 1f9b04c160: rows the same on 10, n8n#42388 allowed,
  typescript-go#4185 two rows of budget reach (run-to-run variance by a same-tree A/B); CPU 8,754 -> 8,769 s, wall
  6,290 -> 5,209 s.
- Lane B workers' readings of the types: 10.5 % of the workers' CPU on the 12 (not built: sharing them needs a process
  that serves several units, across the per-unit sandbox).
- Not reached: a load that spends the budget inside one lint call (cline#14117's use-chat-session.ts, more than 750 s
  cold); the budget read between files or parts of a file did not stop it and was taken back (d18b1064a6).
