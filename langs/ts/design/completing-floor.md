# completing-floor: a bounded pass names the inputs that complete its change, and asks under a floor

## What was wrong

A bounded pass is "no difference on the inputs drawn", and it is evidence only about the changed statements those inputs
completed (design/hs-reach-honest.md: the row's reach record says WHICH changed statements were completed). It said nothing
of HOW MANY inputs completed them. The reason already carried the number in words ("the records agree on the K input(s)
that complete line N"), but no rule read it: a pass on one input read the same as a pass on thirty. The stored rows of the
eight figure folders (the lead's records of 20 to 22 Nov: 2,295 bounded-pass rows, 931 distinct pull-request, file and
unit): 426 name a K; 86 of those a K under 5 (49 distinct), 68 a K of 1 or 2; 16 of the 86 are the only deciding row of
their file. The stand-in that showed it, pair deleted_place `cleanupRethrow` before design/deleted-place.md: 2 draws
entered the catch, both with a handle already closed, and the row said PASS-bounded.

## The rule

The row's `reach.completing` (reach-row.mjs `completingOf`) is read from lane B's behaviour record: the changed statements
whose status is `agree` (the records agree on the inputs that complete them), each with its inputs, and `min` the smallest;
`drawn` the inputs drawn. A bounded PASS whose changed statements were all completed (reachRule's other test) but whose
`min` is under the floor reads ASK:

    compared on K input(s) that reach the change (the floor is F): <side> <line>: <inputs>, ...; <the old reason>

F is the smaller of COMPLETING_FLOOR (5, design/constants.md) and the inputs drawn (a run of 3 inputs cannot be asked for
5). `LEAN_COMPLETING_FLOOR=<n>` sets it (0: no floor; the count stays on the row). `row.reachCase` is `few-inputs` and
`row.before` the verdict before. LEAN_BREAK=completing-floor: no count on the row and no floor, as before.

Where no count exists the rule has nothing to read, and says nothing: a module unit (its record is the module's
evaluation, `bound.reach`, no behaviour record: 1,768 of the 1,869 rows with no K) and a covered-by row (its enclosing
unit decides). Those rows rest on lane B's run of the module alone, or on the unit that covers them.

## Words (a new word that changes a verdict)

"compared on K input(s) that reach the change" is new. A row with it is an ASK of case `few-inputs`; the checker in use
reads an ASK it does not know as open. One real row is in the lane's report (a stand-in's report.json row).

## Wrong-decision cases

- An equal unit whose changed statement only one input can complete (a guard on a rare value): ASK though equal. It is
  honest: one input is what the pass rests on; the search's moves that reach the change are named by the row's `words`.
- The floor does not make a witness: a unit whose difference lives behind a rare path stays ASK until the search finds it
  (design/deleted-place.md found one such family: a catch no draw made fail).

## Switch and test

`LEAN_BREAK=completing-floor`; tests/completing-floor.mjs (suite row, and `--break` red), pair completing_floor.
