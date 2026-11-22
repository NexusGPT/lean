# draws-pass: a second turn for a unit its fair share ended

Lane m-hard-survivors-unit-budget, above c72f97563d. Switch: `LEAN_BREAK=draws-pass`. Test: `tests/draws-pass.mjs`, pairs
`draws_pass_heavy`, `draws_pass_broke`, `unit_budget_small`; the suite's rows `draws-pass`.

## The loss

The fair share (pr.mjs fairUnitSeconds) gives each unit an even share of what is left of the run's budget, never under
the floor of 20 s, so every unit has its turn. The old lean gave a unit 120 s. A unit whose draws need more than its share
is ended by lane B's bound ("spin-bound: lane B passed its CPU-time bound of 20 s per unit ... killed at lane B (input N)")
even when the run ends with budget left. On the restart's records: 19 files open for that cut alone, 7 of them in pull
requests that had budget left after the last unit (31 to 828 CPU s).

## The rule (pr.mjs drawsPass)

The first pass is unchanged. When every unit has had its turn and the run's budget has room, each unit whose row lane B's
bound ended (killed during its draws, or in a later phase: this tree has no phase-keeps) runs again:
- in the first pass's order (the order whole-files-first gives: the files of fewest units first). Their first CPU is no
  measure: each used its whole share;
- with an even share of what the budget has left among the units still to go, never above the run's own per-unit bound
  (fairBound), never past the budget: the budget is the one the run has (with the unit budget, the one it set from its
  deciding units); nothing is raised for the pass;
- only where that share is more than the bound it was ended at.

Its new row stands, decided or cut again, and names both passes in `row.drawsPass` (firstBoundSeconds, secondSeconds,
firstReason, cutAgain). The run names the pass in `stop.drawsPass` (cut, budgetLeftSeconds, ran, decided, cutAgain, notRun,
order). A run with no such unit writes nothing new. A run that stopped at its budget, or has none left, makes no second
pass and says so (`skipped`).

The ledger takes one artifact an attempt: a row the first pass cut is held (holdArtifact, as the real attempts hold
theirs), a save of the second pass commits nothing, and every held row is committed once after the pass, as it then
stands, whatever ended the pass. A WITNESS of the second pass with an open hunk passes the hunk pass as a first row does.
One stderr line names what the pass found (`lean draws-pass: ...`), never the record.

## The stand-in: an injected cut, a count

What makes a unit cut is its time, and a time is no red or green on a shared machine (the first stand-in, a heavy loop,
gave a cut at one load and none at another). `LEAN_LEDGER_TEST_FAULT=cut-at:<unit>:<k>` ends the named unit's first k turns
as lane B's bound ends a unit (the row lane B writes then: ASK, failed:spin-bound, "killed at lane B (input 0)"), the
existing hang fault's form. tests/draws-pass.mjs:
- cut-at:a:1, rule removed (LEAN_BREAK=draws-pass): `a` stays cut, no pass is named;
- cut-at:a:1: the pass runs `a` again on a larger share and it is decided; its row names both passes; stop.drawsPass
  counts 1 cut, 1 run, 1 decided; the other rows equal the run with the rule removed;
- cut-at:a:2: `a` is cut again; its row says so; the stop counts 1 run, 1 cut again;
- draws_pass_broke (--time-budget 1): the run stops at its budget with units left: no second pass, and the stop says so;
- unit_budget_small: no unit cut: the stop and the rows equal the run with the rule removed.

## What it does not do

It raises no budget and gives a unit no more than the run's own per-unit bound (120 s at most): a unit whose draws need
more stays cut, its row naming both passes.
