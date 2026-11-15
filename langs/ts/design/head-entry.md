# head-entry: a changed declaration head is a changed statement

## What was missing

lane B counts the changed statements its inputs completed (exec/search.mjs `reachTable`: the statements inside a function
a changed line holds, each with a probe). A change confined to a function's declaration head holds no statement: a
parameter added, removed, renamed or made a rest, a default changed, a constructor parameter's property modifier, `async`
added or dropped, a generator's `*`. Such a unit has `targets 0`, and reach-row.mjs `reachRule` turns its PASS-bounded row
into ASK "changed code the runs never reached: the change holds no statement lane B marks, so no run says it was
evaluated", whatever the runs did: the row can never be decided by the runs.

Read in the 14 files of the 447 pull requests whose last open piece carries those words (diffs merge_base..head in the
dossier, nomark-diffs.log): parameters added to `getViewTransitionFormatContext` (react#36917, 2 files), `async` dropped
from `getFeatureFlag` (cline#13799, 1 file). Each acts at the call, before any statement of the body runs.

## The rule

`headChanges(sfP, sfC)` reads each unit of `topLevelFunctions` present in both versions and compares the text of what
binds at the call: per parameter its rest `...`, its name or pattern, `=` and its default, a constructor parameter's
property modifiers; the function's `async` and `*`. Never a type annotation, `export`, a decorator or a method's
accessibility word (they run nothing at the call). A unit whose head text differs, on a line the change holds, gets one
more changed statement on each side: the body's first statement with a point (through a leading block or `try`),
completed when that statement completes; none when that statement is already a target (its probe already says the call
got there).

## Count

Of the 141 files whose last open piece is `proof/unreached-change`, 14 carry "the change holds no statement lane B marks";
3 of them are head changes this rule reads (react#36917 x2, cline#13799). The others: 5 hold no token that runs (a finding
for reach-row.mjs, in the dossier), 1 a decorator change, 5 a test file's nested callbacks. Not measured on the benches.

## Limits

- Only named units (`topLevelFunctions`); a nested arrow or callback whose head changed is not read.
- A unit whose body's first statement has no point (an empty body, a `super(...)` call first) gets no target.
- The point says the call entered the body; whether the head's change made a difference is the runs' comparison.
- The target belongs to no hunk (its `changedOwn` is empty): it counts in the reach record only, and a witness is
  attributed to a hunk by the edit's own statements, as before. A changed signature is an input map
  (design/hs-signature-pair.md); giving the target the head's lines turned tests/hs-signature-pair.mjs part 2 red.

## Switch

`LEAN_BREAK=head-entry`: no head targets, as before. Test: `tests/head-entry.mjs` (3 checks; 2 fail on 5e72b5803f and
under `--break`; the third, a type annotation's change adds no target, holds on both).
