# observed-share: the observation's CPU share holds inside a test file

## What was missing

Lane B's late phase observes the repository's tests that reach the unit (exec/observed.mjs observeCalls) under a CPU
share (a quarter of the unit's seconds, run.mjs latePhase). The share was read between test files only, and one file's
cases all ran inside exec/new-tests.mjs runTests: on the planted bug n8n-io__n8n#41959~h2 the observation ran about 67 to
113 CPU s against its 30 s share (unit1.sh, LEAN_UNIT_TRACE=1), near the unit's 120 s bound.

## The rule

observeCalls hands runTests a stop hook; runTests reads it before each test case, and when the share is spent ends the
file there with a coverage record naming it (`the observation's CPU share of N s was spent inside this file`). The calls
the cases before it made are kept. Nothing else of runTests changes (a caller with no hook runs every case).

## Measured

- n8n-io__n8n#41959~h2 (unit1.sh): switch on WITNESS 42.5 s (the phase 28.4 CPU s, the second test file stopped after
  8 of its 17 cases); LEAN_BREAK=observed-share WITNESS 85.3 s (the phase 72.8 CPU s).
- n8n#41959, the clean pull request, switch off then on on one checkout: 31 rows, all equal; CPU at the end 421 -> 313 s.

## Limits

- A case already running when the share ends runs to its end (its own bound is the case's).
- The cases not run give no calls: the replays past the draws read fewer of the repository's calls on a file that long.

## Switch

`LEAN_BREAK=observed-share`: the share is read between files only, as before. Test: `tests/observed-share.mjs`.
