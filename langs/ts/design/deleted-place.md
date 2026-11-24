# deleted-place: a side that lost lines has the change at the place of the loss

## What was wrong

A removed statement leaves no line on the candidate. `changedLines` (exec/search.mjs) gives each side the lines the diff
changes on it; a pure deletion gives the candidate none (and a pure insertion gives the parent none). Every mechanism that
aims at "the lines this side changed" read that empty set as "this side changed nothing here":

- the catch starts (`catchTries`, run.mjs `catchAltsOf`): a try counts only when its catch clause touches the side's own
  changed lines, and a call is given the alternative `fault` only when BOTH sides' answers carry it, so a cleanup removed
  from a catch left no start on the candidate and no call of the try was ever made to fail;
- the branch arms and the values the draws aim at (`unitBranches`, `valueSites`), the functions probed (`sideProbes`
  spans), the loops whose counts a changed line sits behind (`loopsOf`), the neighbours of a changed statement the faults
  aim at (`changedStatements`).

The stand-in that showed it (pair deleted_place, `cleanupRethrow`): `release(h); throw e;` in a catch, the candidate drops
the call. 2 of the 30 draws entered the catch (the seeded fault of one call in twelve made the handed-in callback throw),
both with a handle already closed, so the removed call changed nothing there: PASS-bounded on 2 inputs. The 18 draws that
held an open handle never made the callback fail, and nothing combined the two. The same unit with the call ADDED in the
candidate read the same. A replaced statement (`void 0;` in its place) was a WITNESS, since the candidate then held a
changed line inside the catch.

## What exists at aa68a47663 (the sweep, a pure deletion of `bump(st)` at seven places; each run twice, identical)

| place | verdict | which aimed mechanism had a target |
|---|---|---|
| inside a catch (callback throws; handed record numeric) | WITNESS | the draws' own seeded fault; no catch start |
| inside a catch (handed handle boolean: pair deleted_place) | PASS-bounded on 2 inputs | none: catchStarts 0 |
| inside one branch of an if | WITNESS | the draws (the branch is reached by the drawn literal) |
| inside a loop body | WITNESS | the draws |
| inside a handed-out callback | PASS-bounded on 30 inputs | not a missing target: both lines completed on all 30; a separate gap (below) |
| inside a finally | WITNESS | the draws |
| last statement before a return | WITNESS | the draws |
| inside a class method | WITNESS | the draws |

Where the place is easy to reach the draws decide it and no aimed mechanism is asked; where the place is behind a fault or a
rare value, the aimed mechanisms are the only way in, and for a pure deletion they had no target.

## The rule

`changedLines` gives a side that lost lines (a hunk that holds none of its lines) a **gap**: the pair [the line before the
loss, the line after it], kept on that side's changed set as `gaps` (not a member of the set). `touches(range, lines)`
reads a gap as a change inside every range that holds both of its lines. One rule, so every mechanism that asks `touches`
(the catch starts, the branch arms and weights, the values, the functions probed, the callee spans) has a target for a
deletion. `loopsOf` and the guards `!changed.size` of `catchTries`, `changedStatements` and `loopsOf` read a gap as a
change. The simple statements that flank a gap are NOT taken as changed statements (a version of this lane did, as a
target of the statement faults; no stand-in of the sweep or the pair needed it: every verdict was the same without it,
so it was dropped): a neighbour is never made "changed".

Chosen: the gap between the two flanking lines, not the statement before or after alone and not the whole block. A
statement after the gap is no changed statement (the reach targets, the hunks and the witnesses read the lines as before:
nothing is added to the changed set, so no "unreached" target appears for code the edit did not touch), and a range that
holds only one flank (the try block when the removed statement was its last one) is not the range that lost the
statement.

## Bound

The catch starts stay at CATCH_STARTS = 3 draws a unit, each call of the try failed one at a time (`catchAlts`). On the
pair: `cleanupRethrow` one try to the witness; `localHandle` (the cleanup of a local that dies with the throw) 3 starts and
5 tries in all, PASS-bounded as before.

## Switch

`LEAN_BREAK=deleted-place`: no gap, as before. tests/deleted-place.mjs (suite row `deleted-place`, and `--break` red),
pair deleted_place.

## Wrong-decision cases

- A difference that shows only when a call that never fails in real code is made to fail: the catch starts already make such
  starts for a replaced statement; the same rule applies, no new one; the witness's record names the failed call as today.
- An effect on a value that dies with the throw (localHandle): the same starts are made and nothing differs: PASS-bounded.
- A catch no input enters (deadCatch): no start, ASK "never reached" as before.

## Open

A statement deleted inside a function the unit hands out and a caller drives (sweep: PASS-bounded on 30 inputs although the
deleted line completed on all of them): its effect on a handed-in value is not read as a difference. Not a missing target;
recorded here, not repaired in this lane.
