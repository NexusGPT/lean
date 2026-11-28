# reobserved-reach: the statements only a dropped case completed are searched again (the lead, 28 Nov)

## The gap

The written-test search (exec/new-test.mjs reachSearch) closes a statement when a case the gate admits completes it:
a later try that completes it again finds nothing new and is no case.

A case that holds lean's handle is afterwards run alone on its literal inputs (the re-observation, lane w9eb): when the
unit does something else there (a member of an empty record is undefined, where the handle answered), the case is
dropped. Its statements stay closed for the search, which ended before. A try that completed the same statements on
literal values (a text where the unit calls a text method: design/method-kinds.md) was no case, and the test missed
statements the search could hold. On the stand-in: 2 of 5 re-observed cases dropped, lines 23 to 26 missed.

## The rule

After the re-observation, when a dropped case completed statements that no usable case completes, the search runs once
more on what the usable cases leave (the same starts, changes and bounds, its own share of time). In that pass a case
closes a statement only when its own re-observation holds (reachSearch `verify`): the test of the case alone passes on
its literal inputs under lean's runner model, or the case is re-drawn on its literals (lane hs-literal-redraw). A case
that fails is counted refused, with the reason "re-observed", and its statements stay targets. The cases the pass
keeps join the usable ones and are selected and re-observed as every case is.

The record: `search.again` = { statements, tried, kept, refused, stop } (and the pass's trace with the measuring aid).

One more pass, never a loop. Switch `LEAN_BREAK=reobserved-reach`.

## Test

tests/reobserved-reach.mjs on tests/fixtures/method-kinds (3 checks; `--break` fails the first two).
