# A pair's refusal or the observed test that replaced it (lane r3-observed-two-form, 2026-11-17)

On the lead's observed-in-runner (42f43a21bd, design/observed-in-runner.md), with the lead's approval of the same two-form
update as 1bc3ced29b (tests/new-unit-test.mjs).

Since 42f43a21bd, a unit whose drawn calls no test can restate gets a test observed in the repository's runner, where a
refusal stood. Fifteen pair entries still wanted the refusal ("records new:coverage ... no new:proposed-test"). Each
turned green with LEAN_BREAK=observed-in-runner.

## The rule

`tests/records-match.mjs recordsMatch` reads a candidateOnly entry's `records` and `absent` as tests/run.mjs did. An entry
marked `orObserved` also takes the observed form:

- every proposed test is observed;
- each wanted new:coverage record of the test phase (or of no phase) that no record matches is the refusal the test
  replaced;
- every observed test's `observed.instead` names that refusal's reason. The entry's string `orObserved` is the surface
  when the wanted refusal names none (world_globals_members canCopy: `get global:navigator.clipboard`);
- the other wanted records, such as the draw stage's coverage, are read as written.

Under LEAN_BREAK=observed-in-runner the observed form is not taken.

## Test

`tests/observed-two-form.mjs` runs every marked entry as the suite runs it, then reads the result four ways:

- as written, the observed form matches;
- with one name of the surface mutated, the check fails;
- strict, the check fails;
- on a run under LEAN_BREAK=observed-in-runner, the refusal itself matches strict.

## Not marked

Three entries stay red with the switch off, so they wait for their owners:

- new_unit_test_load_linked_source sessionTitle: c92bd345e7 (hs-newunit-world3-ran-functions).
- new_unit_test_partial_print decoded: 83fbca3ed5 (new-test-partial).
- new_unit_test_reach_closers describeTarget: 72f510bdb2 (env-unset-at-load).
