# idle-moves: a move that bought nothing is never climbed, and costs one try a start (m-hard-ask, 2026-11-21)

## What was lost
- The kind meets (c73128abc2) add, on an untyped object, a change per kind test of each of its members, in the meets'
  tier. On the pair search_idle_meet (seed 3) the input search spent its tries on one start's kind changes: each read
  equal and completed no target branch, and many were climbed. The collection meet that witnesses (the id set to a key
  draw 5's Map holds) came at try 142 (c73128abc2) and 167 (candidate 30), against 63 on candidate 23c. Under a unit's
  CPU bound the search's share ends first: the hard-set case this pair stands for loses its search witness (draw 35,
  the id set to a key its Map holds) on candidates 26 and 27.

## The rule (exec/search.mjs searchInputs), each part with a switch of its own
- IDLE: a move whose run reads equal, completes no target branch it had not, reaches no new compared site (further,
  newRead) and hits no branch outcome no input hit before (moved). New statements that complete no target do not count.
- idle-moves-climb: an idle move is never a base to climb from, whatever its run's block ran (deeper).
- idle-moves-once: the same change (place, operation, value) idle once from a start is not tried again from that
  start's other entries. Per start, not across starts: a change's effect depends on the start's drawn values. Across
  starts it lost joint_own_methods' witness (the own-methods instance idle from start 1 and needed from start 7).
- idle-moves-breadth: a kept climb that reached no new compared site (no further, no newRead) waits below every start
  not opened yet. A climb with a new compared site, and an input that completes a new target, stay on top. Applied to
  every climb it brought the pair to 55 tries but raised the next-conjunct pairs' tries 2 to 14 times.
- idle-moves-kinds: within a tier the kinds of change (each meet's operation, the kind meets, a plain value) take turns.
- (m-merge-lean, candidate 34) idle-moves-once leaves the unblock changes out. The answer such a change sets is the one
  the entry's own earlier changes made the run reach, so the same change from a deeper entry of one start goes further:
  pair new_unit_test_unblock_reach, a chain of calls each past the last. The writer's test completed 2 of 4 statements with
  the part on, and 4 of 4 with unblock changes left out. LEAN_BREAK=idle-moves-once-unblock: as on 5fbad880d2.
- LEAN_BREAK=idle-moves: none of it, as before.

## Checks
- Pair search_idle_meet (tests/pairs, bSeed 3): lane B WITNESS; bTries: the input search finds the witness within 80
  tries (bound.search.tried, the search's own count: 71 with the rule), and with LEAN_BREAK=idle-moves it does not (167).
- tests/run.mjs: `bSeed` (lane B's seed for the pair's lane B runs) and `bTries` ({ unit: { max, break } }).
