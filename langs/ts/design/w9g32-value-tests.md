# w9g32: the tests inside a value, and the members a chain needs together

## The gap
The search aims at the conditions of the branch table. A statement that returns, declares or assigns a value built from
tests (a type guard: return typeof p.owner === string && typeof p.n === number) has no arm, so its tests were no target:
their compared members got no move, and every mutant of such a line survived (gemini-cli#28167 isEgressEvent: 8 of 24
mutants killed, the 16 survivors on the returned chain). And a chain of tests over several members holds only when each
member does: one change per run never met them all.

## The rule
- search.mjs unitBranches: the expressions of return statements, declarations and assignments on a target line join the
  target conditions for comparedMembers, truthKeys and ownKeys (never for the branch targets). VALUE_TESTS = 16.
- search.mjs changesOf memberMoves: beside one change per compared key, one change that sets every compared key the
  object may take to its first deciding value (together: true), in the meets tier; the same for a leaf held undefined.
- new-test.mjs survivorSearch (lane w9g31): the meets-tier member, own and truth changes are moves of a survivor.

## Breaks
w9g32-value-tests, w9g32-members-together, w9g31-survivor-meets: each alone leaves mutants of the pair alive.

## Pair
new_unit_test_value_tests: isTicket, 8 of 16 before, 16 of 16 after.

## Measured
The twelve real units (measure/scripts/twelve.sh, n 30, seed 1): in the lead run record runs/twelve-w9g32.log.
