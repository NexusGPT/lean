# survivor-moves: the survivor search's moves where it had none (m-hard-ask, 23 Nov, the lead's M2; M5 not built)

## The fault

The survivor search (exec/new-test.mjs survivorSearch, lane hs-survivor-search) tells a surviving planted change apart
by rerunning a usable case with one move: a world call the case made, made to fail, or (for a unit with its own search)
an input leaf changed to a literal the guarding conditions give (search.mjs changesOf). A case that makes no world call
and whose leaves changesOf gives no value for (a parameter of no declared leaf type, compared by the survivor's own
statement; a parameter the draws already hold at every literal) has no move: the record says `tried: 0`. On the stored
records 22 of 58 caught-none units are such (the helper's out/cf/split.tsv); a switch over four strings on an
`unknown` parameter reproduces it (killed 0 of 5, tried 0).

## The rule

Where a start has no move at all, and only there:
- M2: each parameter set to each literal of the plan of the survivor's statement (its own condition's literals and the
  guarding conditions': the plan's `strings` and `numbers`).
Every run passes the writer's gates as every case does: the declared types admit the value (admit), the same load, the
unit gives the case again on a replay (replay null: a value that is not stable is never kept), the kept case re-observed
and self-checked in lean's runner model. The moves count against SURVIVOR_TRIES and the mutant loop's clock as every
move does. The record's `searched` gains `bySource` (the runs each added kind made) only where one was made.

A start that had moves before reads as before.

M5 (a parameter's empty values for a survivor no condition guards) is NOT built: on declared types the draws already give
the empty values (a nullable record, an empty string, an empty list: no stand-in of a typed unit came out red), and the
two units of the records it was for are untyped JavaScript, which has no own search for a move to run through (ownSearch
needs a declaration). Its rule would need the reach search's run for an untyped unit: a separate change.

Switch: LEAN_BREAK=survivor-own-moves. Test: tests/survivor-moves.mjs.
