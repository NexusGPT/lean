# skip-steps: a try skipped for its outcome is still a step

Switch `LEAN_BREAK=skip-steps`. Code: exec/search.mjs `searchInputs` (`SKIP_STEPS`, `skipSteps`, read where a try of
status `skip` was dropped). Check: tests/skip-steps.mjs on tests/fixtures/skip-steps.

## What was read

A hard-set pair (an untyped stream pipe; trace trial hs254a, 28 Nov, with the aid that names a skipped try's cause):
the search passed both brand tests with world changes on symbol keys (`try 40 from 1: skip fdr fresh 4 changes 3 |
world arg1[Symbol(kType)] = "..." => returned @1810; skip: parent timeout unsettled: the unit awaits at an unmarked
statement a promise no world ca...`), twice. Status `skip` (a side's harness stop) was dropped before anything else
(`if (r.status === 'skip') continue;`), so its fresh targets never made it a base: no change was built on it, and the
state test past the brands (`dest[kState].state === 'writable' &&`, never false) was never met. The row reads "changed
code the runs never reached: 0 of 3".

## The rule

A skipped try that completed a target branch no input had completed is pushed as a climb entry (at most SKIP_STEPS = 8
a search). It is never a witness (its outcome is not compared) and its targets are not counted reached; only its
changes' children run, each judged as any try.

## Measured (tests/fixtures/skip-steps, `--n 30 --seed 1`)

LEAN_BREAK=skip-steps: ASK "no input reached the body: every one of the 30 inputs threw at a guard", 37 tries, stop "no
change left". Rule on: WITNESS in 18 tries, changes `world arg0[Symbol(kBrand)] = "source"`,
`world arg1[Symbol(kBrand)] = "sink"`, `world arg1[Symbol(kInner)].mode = "closing"`.

## An expected-red test turned green (the lead, 29 Nov)

tests/w9ey-hunk-sites.mjs was expected red since e38e763879 (past the cap a hunk holds a second witness, by reversion
beside by site, while the rule keeps a hunk's first only). With this rule the test passes (8 checks; the whole suite
c85a and three runs alone); with LEAN_BREAK=skip-steps it fails with its old line, and with each other rule of 28 Nov
switched off it passes. On that fixture the search no longer makes the second witness. The rule that keeps a hunk's
first witness was not changed, so the finding is absent on this fixture, not repaired in general. The test left
tests/suite-table.json `expected`.
