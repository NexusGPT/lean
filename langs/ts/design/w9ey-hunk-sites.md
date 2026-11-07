# w9ey: the sites' cap ends lane B only when every hunk has a witness

Lane w9ey, on lane w9ex's head. The hard set on int11 (`hard-all-int11-2f7b2f46fe-da08ee907c3f-1`, 49 of 108) holds
15 `witness/edit-not-a-cause` and 3 `witness/wrong-line` units, and lost svelte#18326~h2 against the run on int9: both
runs held eight witnesses of `flatten`, all attributed to the pull request's own hunk (candidate lines 41-54); on int9
one of the eight stood at the planted hunk (line 81, by site), on int11 none did. The eight differ only in the draw
order. The cause stage then marks the edit's hunk no cause of the difference and the comment is not rendered at it.

## What ended lane B

`keepDifference` (sites.mjs) holds one witness per site and answers true at WITNESS_SITES (8) sites. Every caller read
that answer as the end of lane B: the draws broke, and the input search and the world search run only while the cap is
not held (`!extra.full`). Lane w9cw gave both searches the hunks with no witness yet as their goals, but a unit whose
first hunk differs on every input at many sites (a changed request each input makes, a changed label per branch) fills
the cap in the draws, and the goals are never sought.

## The rule

The cap ends lane B only when every hunk of the unit has a witness (run.mjs `keepSite`, `hunksLeft`):

- past the cap, a new site is held only for a hunk with no witness yet (sites.mjs `hold`); a further site of a hunk
  already witnessed is counted and not held, so the witness list stays within the cap plus one per hunk left;
- the draws go on to their own bound (WITNESS_SHARE of the unit's seconds past the first witness, the budget of n);
- the input search and the world search run for the hunks left, as their goals (lane w9cw), within their own bounds
  (SEARCH_SHARE, the quarter of the world search, REACH_CEILING of the unit's seconds);
- `extra.full` says the cap is held and no hunk is left: the stop reason `8 sites held` keeps its text.

A file pair with no hunk plan (a module unit, a unit the plan does not cover) stops at the cap as before. The rule reads
the unit's hunks and the witnesses' attributions (lane w9cw), never a repository, a file or a unit.

## Cost

A unit whose hunk no input can reach spends the draws' share and the searches' shares where it stopped at the cap
before; the unit's own bound (REACH_CEILING) holds. The verdict is WITNESS either way.

## Pair and checks

| check | before | this lane | under `LEAN_BREAK=w9ey-hunk-sites` |
|---|---|---|---|
| hunk_sites (tests/w9ey-hunk-sites.mjs): eight label hunks fill the cap on the first input, the boundary's hunk needs the search | boundary unwitnessed, no search | every hunk witnessed; the boundary's witness the input search's, at its line | boundary unwitnessed, no search |
| hunk_single, hunk_inert, hunk_masked, hunk_exit (tests/w9cw-hunk-witnesses.mjs) | pass | pass | pass |

## Measured

The three-id measure on w9ex (`only3-w9ex`) and the hard set on the next candidate.
