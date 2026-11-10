# da-speed: where a whole pull request's time goes, and three mechanisms that bound it

Lane da-speed (2026-11-10). Measured on 12 whole pull requests of the checker's frozen calib records (4 killed there,
4 near the p90 of CPU, 4 near the median; 9 repositories), each run as bench/hour.py runs a parent side (checkout,
lean = pr.mjs over every changed unit, the rule differential and the repository checks on every changed file), with
LEAN_PHASE_CLOCK=1 and /usr/bin/time -v. The table and the scripts: /root/lanes/da-speed/final.md and measure/.

## The costs

1. **One unit after another.** prWorker ran each unit's task to its end before the next began. Most of a unit's wall
   is its lane B worker, a process of its own (exec/run.mjs runPair forks exec/worker.mjs: its own load of lean, its own
   type program, the runs): about 8 to 30 s for a unit the lint refused, while the ledger worker waited idle.
2. **A let read again at every read.** common.mjs letRefs walked the whole function of a bare `let` (getSymbolAtLocation
   on every identifier) each time one of its reads was asked about (payloadRead, absenceCarried, strandedLetReads), so a
   let read r times in a function of f nodes cost r x f lookups. react#37050's store-test.js (`let store;` read about a
   thousand times inside a 4,000-line describe callback): the lint phase alone passed 600 s; the run was killed at its
   worker's CPU deadline before its first unit, and the checker's rule step, which runs lean's lint on the same file,
   spent another 722 s.

## The mechanisms

- `da-speed-unit-pool` (pr.mjs prWorker, exec/run.mjs runPair): the units run in a pool of `--unit-jobs` (default the
  cores the process may use, at most 4). One in-process slot is handed on in order: a unit holds it for all its work
  in this process (its key, lane A, a run in-process: a unit no parent holds, the module unit) and gives it up only
  while its lane B worker runs, so no two units' in-process work ever overlaps and up to `--unit-jobs` workers run at
  once. Each row keeps its place (a caller's row joins in the order's place). The budgets do not move: the time budget
  is the CPU of the whole process group, each unit keeps its own bound. runPair now settles at the worker's `close`
  (after the IPC channel gave every message) and ignores a message read after its end: with the parent busy in
  another unit's in-process work, the worker's exit was read before its verdict (the unit was ASK "exited before a
  verdict") and a late crumb re-armed the far wall guard, holding the process open.
- `da-speed-let-refs` (common.mjs letRefs): a let's references are read once per checker (a WeakMap by checker, then
  by declaration): the same list every reader asked for.

Checks: tests/da-speed.mjs (fixture tests/fixtures/da-speed-lets; a four-function repository run by pr.mjs with the
pool and without), each break red on its own check and never on the decisions.
