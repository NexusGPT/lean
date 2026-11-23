# unit-budget: lean sets its own run budget from its units

Lane m-hard-survivors-unit-budget, from candidate 23c (0ddf4c395f). Switch: `LEAN_BREAK=unit-budget`.
Test: `tests/unit-budget.mjs`, pairs `unit_budget_many`, `unit_budget_small`.

## The gap

The checker's limit for a pull request is set before lean has read it. A pull request never run before has no stored
count of its units, so the checker can only hand the flat limit: a run of more units than the base budget holds at the
fair floor stops at its budget with units unread ("stop at unit k of N").

## The rule (pr.mjs unitBudgetOf, unitBudgetTop)

The checker hands two numbers: `--time-budget` (the base) and `--time-budget-max` (the ceiling). Once the units are
listed (the stop record is made), the run's budget becomes `min(ceiling, max(base, units x floor))`. The floor is the
share fairUnitSeconds never gives under: FAIR_FLOOR wall seconds, x CPU_PER_WALL on the CPU clock. A run whose units the
base holds keeps the base and writes no new field: its record is the one this lean wrote before. A raised budget is named
in the stop record, `stop.budget`: base, ceiling, units, floorSeconds, need, ran (the budget it ran with), holds (the units
it holds at the floor), fits (false when the ceiling holds fewer units than there are). Without `--time-budget-max` the rule
does nothing (an older checker).

The supervisor's deadline for the worker follows the same rule over the supervisor's own tasks (each listed unit is a
task, so their number bounds the worker's units): a run of few units keeps today's deadline.

## The reading time

Lean measures it at the moment it sets the budget and prints it on stderr (`lean unit-budget: ... the reading took N s of
it`). It is not in the sum and not in the record: the budget then is a function of the units, the base and the ceiling
alone, so two runs of the same pull request write the same `stop.budget`. What the reading costs comes out of the units'
room: under the ceiling a run of units x floor gets units x floor less its reading; the checker's margin before the kill
(BUDGET_MARGIN_S) covers the time after the budget, not the reading.

## What it does not do

It does not change the per-unit bound or the fair share's rule; it only gives the share more to divide.

## The typed reading's share (the second commit of this lane)

The typed reading takes TYPED_SHARE (0.25) of the run's budget, and it runs before the units are listed (pr.mjs, the
`typed` phase), so the budget set from the units came too late for it: a pull request of many units ran its units on the
raised budget and its types files on the base's share ("the typed reading stopped at its share of the run's time
budget: this file was not read"). Now its share is of the budget the same rule gives over the supervisor's tasks (each
listed unit is a task: `unitTasks`, the count unitBudgetTop reads), handed to the worker: unitBudgetOf over that count,
else the base. A run whose units the base holds keeps the base's share and writes the record it wrote before.
LEAN_BREAK=unit-budget turns both off together.

Pair typed_share_many (tests/unit-budget.mjs): a types file and two changed units, --time-budget 1, --time-budget-max
200. On e0de533a50 its types unit reads "the typed reading stopped at its share"; with the rule it is PASS-typed. The
small pair's stop and rows equal e0de533a50's.

## One count, and the deadline at the ceiling (the third commit of this lane)

The first real pull request of the repaired run (47 units, base 1,200 CPU s, ceiling 4,800) ended "worker-timeout (cpu
1861 s of 1860 …)" with 20 rows, ten fewer than without the rule: the supervisor's deadline was set by the same rule over
ITS tasks, while the worker set its budget over its own 47 units (the changed units and the callers that get a row,
which only the worker lists). The note's claim that the supervisor's tasks bound the worker's units was wrong; so was
the typed share's count, which was the supervisor's.

- The deadline (unitBudgetTop): with a ceiling handed, the ceiling. The checker kills at the ceiling anyway (--kill-at),
  and no count can make it short of what the worker sets. Chosen over a message from the worker to the supervisor: it is
  one number known before the worker starts.
- One count: the budget is set ONCE, before the typed reading, from the worker's own count of its deciding units (the
  changed units the intake lists: check or refused, not nested). The typed reading's share is of that budget. The
  callers that get a row run after the changed units on what is left: the floor is owed to the changed units only. A
  caller CAN decide a file: the checker reads a caller's WITNESS as its callee's file changed (da/outcomes.py
  seen_through_callers, the word changed-through-caller; instruments_lean.py keeps a caller row when it is a WITNESS).
  What the count leaves out, counted on the restart's records (adopted lean 0ddf4c395f, 274 pull requests,
  records-21nov-all2): 478 caller rows not reached for the budget, in 23 pull requests; 242 of them in a file whose own
  unit row is open; 56 such callee files, 18 of them open in the attest for lean's reasons only. Those 18 are the most a
  floor for callers could give there (each only if its callers reach a WITNESS). The stop record's budget names the
  count of changed units.
- A stopped worker: the worker keeps its stop beside the run (stop-progress.json, at the stop's making and at each unit),
  and the supervisor's stop record of a worker it stops carries reached, total and the budget from it.
- LEAN_BREAK=unit-budget turns all of it off: the base, the base's deadline, no note.

Pair unit_budget_callers (tests/unit-budget.mjs): two changed units and forty unchanged callers that get rows, --time-budget
15, --time-budget-max 400. On 759b52d67c the run ends "worker-timeout" with no reached or total; with the rule it ends by
its own budget (set from the 2 deciding units), its stop counting all 42. The injected hang (LEAN_LEDGER_TEST_FAULT
hang-at) shows a stopped worker's stop keeping reached 1, total 4 and the budget.

## The unit count: the need counts every unit the run begins (m-hard-ask, 23 Nov)

THE PROBE FIRST. A stand-in pull request of many unit kinds was run through pr.mjs on the counted clock, with a turn of 20,
which is the floor. Its files:
- calc.ts: three changed functions; a changed function nested in one of them; a changed module statement; a changed
  class method; a changed type; nine unchanged callers.
- extra.ts: an added file with two new functions.
- use.ts: an unchanged caller in another file.
The arguments were --time-budget 15 --time-budget-max 400.

| kind of unit | in the budget's count (01c6ff80a4) | begun by the run |
| changed function, class member (and the constructor the class's change routes to), module unit, types unit | yes | yes, first (the changed group) |
| function of an added file (new code) | yes (a changed unit of the intake) | yes, in the changed group |
| function nested in a changed one | no | no row of its own (it is read through its enclosing unit) |
| unchanged caller in the same file | NO | YES, after the changed group (the callers group) |
| unchanged caller in another file | no | no row |
| heap units | no | none listed (the group is empty) |

On 01c6ff80a4 the budget counted 9 units, 180 s. The run listed 18 and stopped by its own budget at 9 of 18. The stop
said "fits": true, while all 9 callers were never begun. A real run of 23 Nov shows the same shape: a need of 382 x 60 =
22,920 s, under a ceiling of 24,000, and 509 of 808 units begun.

THE RULE: once the callers are listed (after the typed reading), the budget is raised to min(ceiling, max(base,
(deciding units + callers) x floor)). The stop record's budget names:
- units: the deciding units, as before;
- callers;
- need, ran, holds and fits, all over both counts.

The typed reading's share stays that of the first budget, because it runs before the callers are listed. With
LEAN_BREAK=unit-budget-callers, the deciding units alone count, as before (LEAN_BREAK=unit-budget turns this off as well).

Tests: tests/unit-budget.mjs, with the pair unit_budget_callers_fit (2 changed units and 6 callers, ceiling 400):
- the need counts 8 and all 8 are begun;
- on 01c6ff80a4 the run stopped at 4 of 8 (two checks red);
- under the switch it is red again.
The pair unit_budget_callers (2 units and 40 callers) now runs to its ceiling: need 840, ran 400, fits false, 40 of 42
begun. Its check that names the deciding units (units === 2) holds. Its words "set once" are no longer true when callers
are listed: the budget is set a second time.

What the ceiling still leaves: when (units + callers) x floor passes the ceiling, the run begins what the ceiling holds.
The stop record says so (fits false). How the time is shared across units under the ceiling is a note of its own (not
built).
