# run-ends: where the runs of the draws ended (m-loadfail, 2026-11-24)

## What was missing
A row whose changed statement no input reached carries the reach key (targets, reached, notReached) and, in its reason, a few words for some
causes (a guard, every input threw before it). For 82 of 177 unreached pieces of the figure folders (older heads' rows) the record says nothing of
WHY the runs stopped. The runs know it: each input's two observations end in a statement, by a throw, a return, a stop of the harness.

## The key
bound.runEnds (exec/run.mjs endOfRun, runEndsOf; runPair keeps the store, runPairOnce's draws loop counts each input before any early return):
{ inputs: the inputs compared, ends: [{ side, file, line, cause, text?, inputs }] (the 8 largest, moreEnds: the rest) }. cause:
- threw: the error's name and message (the raw error, not its rendering), the statement it was thrown at (file, line; the file of an imported class too);
- returned: the statement the run completed last;
- exit: a process exit (text: process.exit(code));
- never settled: a call the harness cut as an await no call settles (the cut names it);
- time: the watchdog cut the call ("cut by <what>"; "unknown" when the cut names nothing);
- budget: the environment's count (budgetStopOf); stack: a call stack overflow; harness stop: any other stop, its words.
pr.mjs: r.runEnds = the same, beside r.reach, on a row whose reach record shows the change not all reached. Read by no verdict, no reason, no cache key.
LEAN_BREAK=run-ends: nothing recorded. tests/run-ends.mjs (15 checks; --break red).

## Not covered
Rows of units that run another way (a module unit, a new unit, class programs, environment programs) carry no runEnds. The record writer of the figure
folders keeps a fixed set of row keys (advice, coverage, file, laneA, laneB, lines, reach, reason, unit, verdict, witness, witnesses): runEnds must be added
to it by its owner for a stored row to hold it.
