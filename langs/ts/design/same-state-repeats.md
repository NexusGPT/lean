# same-state-repeats: a change that moved nothing is not tried again from the same state

Lane m-hard-survivors, 16 Nov. Switches `LEAN_BREAK=same-state-repeats` and `LEAN_BREAK=start-repeats`. Test
`tests/reach-order.mjs` (part 2).

## The gap

On the bugs whose changed line no input runs, most tries repeat a change already tried (the reach tables: 26 of 53,
45 of 85, 232 of 270, 308 of 390, 358 of 391, 442 of 510), on longer recipes whose runs hit the same outcomes.

## The rule

In searchInputs: a change (not a hunk proposal) whose run reached no new target and moved no outcome from its entry is
recorded stale under a key; a change with a stale key is not run again. Two keys, each its own switch:
`same-state-repeats` keys the change's text and the entry's hit set (a longer recipe whose run hit something new is
another state and gets the change again); `start-repeats` keys the change's text and the recipe's start (once per
start). Both on: either key drops. A dropped change is logged under LEAN_SEARCH_LOG (`lean search-drop`).

## Limits

A change that moves nothing from a state can still matter with another change after it on the same state; the rule
gives it no second try from that state. The 23 single-bug checks are the measure of that loss.
