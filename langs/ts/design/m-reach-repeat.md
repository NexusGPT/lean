# m-reach-repeat: a climb that reaches no new place is a repetition (lane m-reach)

## The gap

The input search (exec/search.mjs searchInputs) climbs a change that reached no target when its run went "further" (an
unblock change: more of the world answered, or no throw) or "deeper" (a meet change: more statements ran than the recipe
it extends). Both are counts. A loop's next turn, a recursion's next level and a text one occurrence longer all raise the
count without reaching any code the entry had not run, and each climb opens the same change again, one step longer. The
budget ends inside one entry. Hand runs on lean 47bbd31611 (n 30, seed 1, LEAN_SEARCH_LOG=1; /root/lanes/m-reach/out/hand):

| unit | tries | spent where |
|---|---|---|
| react#37168 commitDeletionEffectsOnFiber | 198, time bound | 137 on draw 3, recipes up to 132 changes `world arg2.child.child...:= fake` (the deletion walk one level deeper per climb) |
| svelte#18330 find_matching_bracket | 630 | all on draw 0, text meets growing `"\n\n\n..."` |
| react#35559 startGestureTransition | 915 | `navigator.userAgent` grown `ChromeChromeChrome...` |

## The rule

run.mjs placesOf: the places a run reached, both sides: the probe outcomes it hit and, for each function call it made,
the statement where that call last stood (the statement marks' frames, `siteState.frames`). Each search run returns them.
searchInputs: a climb (no fresh target, kept for `further`, `deeper` or `climb`) whose run reached no place its entry's
run did not is a repetition; the entry it makes counts one more repetition than its entry, a novel climb counts none.
Past REPEAT_CLIMBS (2) repetitions in a row the climb is not made, and the tries go to the entry's other changes and to the
other entries. Two, because a world list holds at most three elements: a climb that answers each element in turn reaches
the code after the loop at the third. Nothing names a unit, a file or a kind of change.

`LEAN_BREAK=m-reach-repeat`: every such climb is made, as before.

## What it claims, and what would prove it wrong

Claim: the tries a repetition chain spent go to changes and entries the search never reached before its bound, so a unit
whose reaching change sits there is reached. Wrong if (1) a decided unit of the measured set loses its decision (a chain
of more than two repetitions was the way to it: a loop over more than three elements the search must each set, a
recursion whose depth itself decides); (2) the tries of a unit are not fewer on its repetition entry (the rule never
fires).

## Test

`tests/m-reach-repeat.mjs` (and `--break`): searchInputs on a synthetic unit: draw 0's one change runs deeper every time
at the same places; draw 1's change reaches the target. With the rule: reached after 4 draw-0 tries. Under the break and
on 47bbd31611: 30 draw-0 tries, input bound, not reached.

## Measured

react#37168 by hand (lean with this rule and m-reach-absent-members): commitDeletionEffectsOnFiber WITNESS (544 tries, the
longest recipe 22 changes); under LEAN_BREAK=m-reach-repeat PASS-bounded (234 tries, time bound). The fast count:
/root/lanes/m-reach/out/progress.md.
