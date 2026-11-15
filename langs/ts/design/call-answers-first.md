# call-answers-first: the unit's own world answers before the drives'

## What was missing

The searches move the lists of primitives a run's world answered (exec/run.mjs `worldListsOf`, at most 8, read for the
input search's and the world search's list changes): the shallowest first, and among those the latest answered first.
After the unit's call, lean drives every function the observation shows (`driveWindow`: a returned object's methods, a
constructed object's, callbacks), and those drives ask the world too. Their answers are the latest, so they led the
kept lists. Whenever a drive ran further, its lists pushed the unit's own out of the 8, or behind them in the world
search's infect phase (each draw's m-th change in turn, half the budget). The changed code's own list was then never moved.

Found on n8n#41943~h1 (lean alone, unit1.sh) once node-timer-handles made the timers answer a Timeout-like handle. A
drive of a constructed class whose cleanup timer calls `.unref()` had thrown at the timer after 6 trace steps; with the
handle it ran 68 steps and answered many more lists (drives 7 -> 22). The world search's first change on the decisive
draw moved from `NodeHelpers.getConnectionTypes()#1 = ["main"]` (WITNESS) to `new ssh2.Client#1.on()#2 = ["main"]`
(records agree). The record and the comparison were not involved: the witness field, `heap`, differs once the right list
is moved. Any object lean hands a unit that works better than before (a timer handle, a model of a host object) makes the
drives run further and has the same effect.

## The rule

`observe` marks the world cache's size when the call's observation ends, before the drives (`env.callEndAt`, once per
environment). `worldListsOf` ranks a list answered before the mark ahead of one answered after it; within each group, the
order is as before (shallowest first, then the latest first).

## Count

n8n#41943~h1 with node-timer-handles on: PASS-bounded -> WITNESS (29.2 s); with this switch off, PASS-bounded again
(45.9 s). The 345 planted bugs: the dossier's gate.

## Limits

- Lists only. Other searches that read a run's answers latest first (exec/search.mjs `classChanges`, `unblockChanges`)
  are not changed.
- A run with no mark (a module unit, a writer's run) keeps the old order.

## Switch

`LEAN_BREAK=call-answers-first`: one order, the latest first, as before. Test: `tests/call-answers-first.mjs` (3 checks;
2 fail under `--break`, the third, the old order with no mark, holds on both).
