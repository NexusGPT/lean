# An observation of a clock no runner fakes is no evidence (lane r3-observed-stable, 2026-11-16)

On the lead's observed-in-runner (42f43a21bd, design/observed-in-runner.md).

## The defect

An observed-in-runner test states a unit's outcome as two calls of one version on the same inputs agreeing. When the
drawn calls read a clock no runner fakes (performance.now, process.hrtime: lean's writer classes them "a clock no runner
fakes by itself"), the two calls differ, or agree by luck when the clock did not move between them.

The test fixtures/observed-stable shows the luck. Unit `epoch` reads a coarse clock, `Math.floor(performance.now() /
1e7)`. On the writer before this lane its observed test was proposed, and it passed when run for real under Node. A
passing test is decided evidence, yet the unit's outcome depends on time. `sinceStart` and `hr` fail when run for real,
so they gave no decision; that was only because their clocks moved.

## The rule (chosen: refuse, not compare more often)

A drawn call whose requests include such a clock read is dropped from the observed test. With no case left, no observed
test is written, and the refusal says why: "no observation stands: each of the N drawn call(s) read a clock no runner
fakes, so the same version would differ from itself between two calls (or agree by luck)".

Why refuse instead of comparing three or more times, or across a delay:

- Any number of comparisons can agree by luck on a coarse clock.
- A delay long enough to move every clock is unbounded.
- Lean already knows from its own run which calls read such a clock. surfaceOf names it, and now flags it (`clock: true`).

Date, Math.random and a file read are not part of this rule. The writer stubs them in its ordinary tests (fake timers,
a mock), so they never reach the observed form; the fixture's twins of them got ordinary tests.

## Switch and test

`LEAN_BREAK=observed-stable`: every drawn case is observed, as before.

`tests/observed-stable.mjs`:

- sinceStart, hr and epoch get no observed test, and the refusal says why;
- twice, a stable unit in the same file, keeps its test;
- drift keeps an observed test of its steady calls, with `observed.clockDropped` > 0;
- under `--break` the observed tests come back, and each is run for real under Node: epoch's passes by luck, the other
  two fail.

## The record's field (2026-11-17)

The checker's guard must not rest on the sentence alone, so the observed test's record says it in a field too. The
sentence stays as it is.

- `observed.clockDropped`: the number of drawn cases dropped because they read such a clock. 0 means none of them read
  one. It is written on every observed test while the rule is on.
- `observed.clockRead`: written only under `LEAN_BREAK=observed-stable`. It is true when any drawn case read such a clock
  (the old writer kept those cases).
- When every drawn case read one, no observed test is written. The refusal record keeps `observedDropped: N` and the
  sentence.

The fixture's unit `drift` reads the clock on half its inputs, and the other half asks the environment's key list, which
no test restates. Its observed test keeps the second half, and `observed.clockDropped` counts the first half.
`tests/observed-stable.mjs` asserts both fields: clockDropped > 0 on drift, and under `--break` clockRead true on drift,
sinceStart and hr.

## What the checker should prove on its side

A test that runs the old writer's observed file for epoch (fixtures/observed-stable) through run_proposed in the fixture
sandbox, twice, and shows that a pass there is not taken as a decision while the record says the unit read an unfaked
clock. With this lane no such file is written, so the checker's test guards against a writer that still writes one.
