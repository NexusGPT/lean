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

## A search still climbing (the lead, 27 Nov)

The pass above takes a unit lane B's bound CUT. A unit that had the run's whole per-unit bound and whose search stopped
on its time bound while it was still reaching new targets had no second turn, even in a run that ended with most of
its budget unspent. Measured on the hard set (27 Nov): one unit reaches 9 of its 10 changed statements at the bound
(94 s used of a 90 s ceiling, unit 120 s, about 0.9 s a try) and its run ends with 420 CPU seconds spent; with the unit
at 240 s (an experiment, one constant) the planted change is found. In the whole run h108-c53, 11 of 825 unit rows with
a search record stop on time with no witness and a changed statement unreached.

Rule (pr.mjs climbingRow, drawsPass): a row joins the pass when its verdict is ASK, its search stopped on `time bound`,
the search kept an input or a turn reached its target (it was climbing, not stalled), and a changed statement is still
unreached. Its second turn takes an even share of what the budget has left among the units still to go, at most
CLIMB_TURN (2) times the run's own per-unit bound, never past the budget, and only where that share is over the bound
of its first turn (kept per unit as it starts). The unit runs again from its start: the first turn's search is not
carried. Its new row stands and names both passes (`drawsPass.climbing`); the run counts them (`stop.drawsPass.climbing`).
A cut unit's second turn is unchanged (at most the run's own bound).

Switch `LEAN_BREAK=climb-pass`. Test: tests/draws-pass.mjs, the climb checks: an injected climb
(`LEAN_LEDGER_TEST_FAULT=climb-at:<unit>:<k>`, a count, never a time) with the rule removed (the row stays, no pass),
with it (decided on a bound over 120 s), and twice (again, said so).

What it costs: a run with such a unit and budget left spends up to twice the per-unit bound more on it. It raises no
budget: the time of a pull request stays under the budget the caller gave.
