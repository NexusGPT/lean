# share-search (lane h33-budget)

## What was read
A hard-set pull request of 65 units under a 4800 s CPU budget (trial hs173a): both sides stop "time-budget (cpu 4944 s
of 4800)" with 47 of 65 units reached, so the bench scores neither side. 4944 s over 47 units is about 105 s a unit,
against a share of about 74 s (4800 over 65). The record holds no cost by stage. The code shows why a new unit can pass
its share: the share (pr.mjs shareSeconds, design/verdict-first.md) bounds only the mutant loop and the survivor search.
The writer's searches take SEARCH_SHARE of the unit's seconds, and in the new unit's child those seconds are run.mjs's
default (120 s), not the pull request's fair bound (pr.mjs setUnitSeconds sets it in its own process only): a planted
unit of that pull request read a search bound of 30000 ms while its run's fair bound was 20 s.

## The rule
Under a pull request's CPU budget, a new unit's seconds are at most its share of the budget (what is left over the
units not begun, as pr.mjs computes it at the unit's start). Every bound taken of the unit's seconds (its searches,
SEARCH_SHARE of them; the child's own seconds) is then taken of the share, so a unit's first turn fits its share and
the budget reaches every unit. No share (a unit run alone): as before. exec/new-unit.mjs runNew (shareBound).

## Switch
LEAN_BREAK=share-search: the unit's seconds, as before.

## Measured (stand-in tests/share-search.mjs: six new units of one shape, each search running to its bound on costly
tries; CPU budget 120 s; LEAN_UNIT_TRACE ms)
- --break: stop "time-budget (cpu 148 s of 120)", 6 of 8 units reached (tallyE, tallyF skipped:budget); each unit's
  search bound 30000 ms, search 26909 to 30047 ms; mutants planted 0 in every reached unit; statements 36 over the six.
- with the rule: stop "none", 8 of 8 reached; search bounds 4583 down to 2500 ms (the share falls as the budget is
  spent), search 4714 down to 2654 ms; mutants planted 24, 24, 24, 24, 23, 21; statements 54 over the six (9 of 9 in
  every unit, the same per unit as before where a unit was reached).

## A pull request with few units
shareBound takes `Math.min(unitSecondsValue(opts.unitSeconds), Number(opts.shareSeconds))`: a unit whose share is larger
than its seconds keeps its seconds, so its searches keep their bound as before. tests/share-search.mjs pins it: one unit
under a 1000 s budget reads a search bound of 30000 ms (SEARCH_SHARE of the 120 s default).

## What a unit can lose
A search cut from its bound of the default seconds to a quarter of the share: a statement only a long climb reaches
stays unreached. On the stand-in no unit lost a statement; on a real pull request it is measured only by a whole run.
