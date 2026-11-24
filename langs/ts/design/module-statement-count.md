# module-statement-count: the loads that completed each changed statement of a module unit

## What was there (aa68a47663, stand-ins)

A module unit runs the top-level statements at each load; a mark enters each top-level statement (exec/run.mjs moduleMarks,
`state.enter`). The reach record (`bound.reach`, source "module marks") said whether SOME compared load went past a changed
statement (a set), never how many, and a changed statement nested in a top-level if, loop, try, switch or block had no mark:
it was "never reached" whatever the loads did.

| stand-in (the change sits ...) | verdict then | the row said |
|---|---|---|
| (a) in a straight statement | PASS-bounded | a whole-load count only (clockCuts.completedBoth, same-keys) |
| (b) in a branch no load takes | ASK | "not reached: parent 3 (nested)" |
| (c) in a branch some loads take (Math.random() < 0.2) | ASK | the same words: wrong, 5 loads took it |
| (d) after a statement both loads fail at (same error) | ASK | "0 of 1 ... not reached", no why |
| (d) the changed statement is the failing one | ASK | "0 of 2 ... not reached": wrong, it ran up to its failure |
| (d) before the failing statement | PASS-bounded | |
| (e) in a function the module calls at load | the function unit's row: WITNESS or its own | no module row |

## What it does

- Each statement of a list nested in a top-level if, loop, try, switch or block is entered by `state.nest(file, first line)`
  (a no-op unless observed; functions and classes inside are left alone). `moduleChanged` names, for a changed nested
  statement, the first line of the innermost listed statement that holds its first changed line (`mark`).
- Each compared load (both sides observed in full) adds one to the count of every top-level statement it completed and of
  every nested statement it entered: `bound.reach.statements: [{ side, line, nested?, loads }]`. A load that ended in the
  program's own failure (a top-level throw with no call into lean's world before it, `e.ownThrow`) ran the statement it
  failed in as far as it can run: it counts, as the ones before it (`passedOf`).
- A changed statement no compared load completed is not reached, as before, and its `why` is named in the row's words:
  "the loads ended in their own failure (<error>) before it" (every compared load ended in the same own failure and the
  statement lies after it), "inside a branch or loop no compared load entered", else "no compared load completed it".
- The row's `reach.completing` for a module unit is the smallest count over its changed statements (`min`, `drawn` the
  loads run); it has no `of`: the floor of completing inputs (design/completing-floor.md) reads it. Under the floor the row
  is ASK "compared on K input(s) that reach the change ...". The whole-load count of design/same-keys.md stays only where
  no statement count exists (a nested statement with no mark: a statement that is the body of an if with no braces).
- LEAN_BREAK=module-statement-count: no nested mark, no count, no own-failure rule, as before.

## Bound and cost

One call of a no-op per nested statement entered at a load; no new load; the loads are the unit's own draws.

## Open

A changed statement that is the unbraced body of a nested if or loop has no mark (the list element is the if itself): its
changed line falls on the enclosing statement's mark. Await-ended loads (a rejected top-level await) read as before.
