# A route whose cases yield no test, a case that fails the runner model (lane hs-writer-route-fallback)

## The gap

`exec/new-test.mjs` writeNewTest picked one route to an unexported unit's test and kept to it:

- the route (lane w9be: its exported callers' cases, `throughCallers`; lane w9dq: its own drawn calls under the export
  the proposal adds, `needsExport`) was chosen by reach (lane hs-writer-marks: the own calls only when they complete
  strictly more of the unit's listed statements), and every `return cover(...)` after that choice ended the unit: no
  case restatable (`noneLeft`), below the bar (lane w9et), the self-check failed;
- the self-check (`checkOf` under lean's runner model) refused the whole text when one kept case's test failed, however
  many passed and whatever the bar they met; the case-by-case drops before it were the re-observation of a stand-in's or
  a literal's outcome (lane w9eb) and the survivor cases (lane hs-survivor-search).

Lane hs-jsdoc-types measured the cost: typed draws moved the reach, the route moved, and three units lost their test
(three.js#34402 isVoxelizable and n8n#42145 recordReadFile: the callers now reach the unit as far as its own calls do,
the callers' cases are not restatable, the own calls' test, the base's, is never tried; three.js#34585 `_getMaterial`:
one of three caller cases fails under the runner model and the text goes).

## The rule

1. **A route whose cases give no test does not end the unit** (`writeNewTest` → `writeRoute(args, pick)`). Where both
   routes exist (the callers reach the unit, `throughCallers` not refused, and the file can export it, `exportEdits`
   non-empty, with the unit's own draws), the route not taken is `pick.other`. When the route taken returns no
   `new:proposed-test`, the other route is written with the same draws (the callers drawn once, `pick.through`), its
   cases judged by the same gates, held to its own bar, self-checked under its own virtual files (`_r1`). Its test is
   the unit's, with `route: { taken, first: { route, reason } }`; when it gives none, the first route's refusal stands
   as before, with `otherRoute: { route, reason }` beside it and the unit's behaviour record as the first route left
   it. Either order: the callers first, then the own calls under the export (the needs-export refusal text says the
   callers' cases gave no test, and why); or the own calls first (they complete more), then the callers.
2. **A failing case is dropped alone** (the self-check loop). `runTests` reports every selected test's outcome
   (`outcomes`, in run order); `testText` names each case's test (`names`). When the whole text fails and some of its
   cases passed, the first case whose test did not pass (in run order: a later failure may rest on the state the
   first one's run left) is out of `usable`; a mutant it killed is replayed on the cases the test still holds
   (`killsAgain`, within the mutant loop's bound) and its kill taken back when none of them kills it; the cases are
   selected again from the ones the test held (`selectCases` `from`), a new case joining only where the statements or
   a mutant need it (`extras: false`: no new case for a distinct error alone, which would fail as the dropped one did);
   the bar is unchanged (`reachedAny`: a statement only dropped cases completed refuses the test, below the bar); the
   text is built and checked again (each case its own load, lane hs-call-time-load, still tried). No drop when none or
   every case failed (the text fails as a whole), nor past CASES drops. The record names every dropped case
   (`droppedCases`: its index, test name, caller, outcome and why), on the proposed test or on the refusal.

Both read the shape (two routes; a run's per-test outcomes), never a file, a repository or a unit.

## Pairs (LEAN_BREAK rows in tests/break.mjs)

- `new_unit_test_route_fallback` (weight.ts: an unexported unit reached through the callback its one exported caller
  hands an input's method; the caller's 30 cases rest on lean's handle of the input, none restatable; the own calls
  under the export make the test, 3 of 3). Base 91923aeb13: 1 of 2 FAILED; rule: ALL PASS;
  `LEAN_BREAK=hs-writer-route-fallback`: 1 of 2 FAILED.
- `new_unit_test_case_drop` (entry.ts, jest: an unexported unit through its exported caller, whose error names a count
  its module keeps; lean draws each call on a fresh load, the test imports the module once; 5 cases kept, 3 fail, the 2
  left complete the 3 statements). Base: 1 of 2 FAILED; rule: ALL PASS; `LEAN_BREAK=hs-writer-case-drop`: 1 of 2 FAILED.

## Measured

See /root/lanes/hs-writer-route-fallback/final.md.
