# pr-quiet-faults: a pull request's own tests meet no seeded fault

Lane p-pr-tests (2026-11-15).

## What was missing

DA decides a new unit by the pull request's own test file when lean's run of that file reached the unit (a test completed
a statement of it: `new:pr-tests` `reached`) and the repository's runner passed the file (harness/da/outcomes.py
`pr_test_passed`). On the two halves of the 447 (rs-a-full, rs-b-full) the open new-code files whose PR test file the
runner passed but lean's run did not reach the unit: **24 even + 7 odd files alone** (72 + 39 pieces; census
`prreach.py`, lane folder). Of their test-phase records, 80 name a drawn fault as the failure (`the test reached the world
and failed (fault: module:@n8n/di.Container.get)`, `fault: module:multer.memoryStorage`, `fault:
module:@cline/shared.decodeJwtPayload`).

The fault is lean's input search's probe of the program's error paths: about one call in twelve into a fake throws
`fault: <path>` on a seeded draw (exec/fake.mjs `faultDraw`). The runner model ran the PR's tests on the same environment,
so a test whose set-up calls a lacking package's functions (a container, a store, a decoder) threw in `beforeEach` or in
its first lines, before it called the unit. The repository's runner, with the package installed, meets no such fault.

## The rule

exec/new-tests.mjs `quietPrFaults`: a test file run as the pull request's own (`pr`: no lean-written mocks, no
observation) runs on an environment with `quietFaults` set: no seeded fault on any call. Every call is still recorded on
the test's trace, so a test that fails after one stays the world's ("the test reached the world"), exactly as before; no
failure becomes a `new:test` fact by this rule, and a passed test was a pass before too. What changes is only how far the
test's run goes: its set-up completes and it may reach the unit.

## Test

`node tests/pr-quiet-faults.mjs`: pair `new_unit_pr_tests_quiet_faults` (a `beforeEach` registering 40 names in a lacking
package, then a test of the program's own `total`): red before the rule (`fault: module:service-registry.Registry.register`,
no `reached`), green with it (`new:pr-tests` files `[{named 1, reached 1, passed 1}]`), red again with
`LEAN_BREAK=pr-quiet-faults`.

## Limits

- Lean's own written tests (`mocks`) and observations keep their faults as before; the input search too.
- A test that reaches a fake where the program's own value is needed (a DI container's `get(C)` answering lean's handle,
  not `new C()`) still never runs the unit: the call answers a handle, and the unit's method is never the one called.
- A file whose tests never call the unit (cline#14417 `CloudSessionApi.delete`) is not reached whatever the faults.

## Switch

`LEAN_BREAK=pr-quiet-faults`: faults drawn on the PR's tests' calls, as before.
