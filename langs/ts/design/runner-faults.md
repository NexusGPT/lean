# runner-faults: no seeded fault on a test runner's own API (lane m-hard-survivors; note written from the code by lane m-reach, 18 Nov)

Code: exec/environment.mjs (RUNNER_GLOBALS, RUNNER_PACKAGES, runnerSurface), read by exec/fake.mjs faultDraw. Cited by
exec/environment.mjs:56, exec/fake.mjs (import and faultDraw) and tests/runner-faults.mjs.

## The rule (as the code holds it)

Lean's world seeds a fault on about one call in twelve (fake.mjs faultDraw), so a unit's error paths run. A call of a test
runner's own API is the harness the test file is written against, not that world, so it never faults: faultDraw answers
"no fault" for a path that runnerSurface names, whatever a configuration says:

- `global:<name>` (a call, a member or a read of it) where `<name>` is a global some runner gives (RUNNER_GLOBALS: vitest,
  jest, mocha, node:test: describe, it, test, expect, vi, jest, the hooks, mocha's aliases);
- `module:<package>` or a member, call or path under it (`.`, `#`, `(`) where `<package>` is a runner's own package
  (RUNNER_PACKAGES: vitest, @jest/globals, bun:test, node:test, qunit, mocha, @playwright/test).

Both lists are counted tables (langs/ts/toolcount.mjs). LEAN_BREAK=runner-faults: they fault as any call.
