# load-clock: the clock read at load is restated by the runner's fake Date (lane p-load-world)

## What was missing
A module constant made from the clock while the module loads (`DATE: new Date()` in immich's server/src/decorators.ts
`DummyValue`, imported by every controller) holds lean's instant. loadAsk took the read as a request no stub restates
(`the load stubs are closed by: new Date`), so no unit whose reach holds such a constant got a test. The w9do rule 2
already restates two kinds of load reads before the test imports the unit (environment variables, platform members); the
clock is a third that every runner can set.

## The count (447 public pull requests, rs-a-full / rs-b-full)
`new Date` at load closes the load stubs of 3 of the 45 alone files: immich#31456 person.controller.ts (its only closer),
immich#32194 access.repository.ts (beside a load-time drive's requests, design/load-drives.md) and Checkmate#3975
IncidentModal.tsx (beside `__CHECKMATE_CONFIG__` reads and a package constant read without a trap).

## The rule
fake.mjs `clock` keeps the instant of each clock read made while loading (`loadAnswers`, `{ clock }`). new-unit.mjs
`loadClock`: a load whose own trace (past the linker, the runner and load-time drives) reads the clock once (`new Date()`
with no argument, or `Date.now()`) is answered `{ kind: 'clock', value: CLOCK_EPOCH + instant }`; the read neither names
nor closes the load stubs. new-test.mjs stubsOf: the load hook sets `vi.useFakeTimers({ toFake: ['Date'] })` /
`jest.useFakeTimers()` and `setSystemTime(value)` before the dynamic import of the unit and `useRealTimers()` once it has
loaded, as it sets the load's environment variables. loadsOf: node:test and mocha keep the refusal.

## Limits
- Two clock reads at load took two instants, which a frozen clock does not give: the stubs stay closed.
- `performance.now`, `process.hrtime` and `Date()` called as a function are not restated.
- The kept cases share one load (writeNewTest keeps the cases whose loads answered alike); each case's own clock reads are
  restated by the case, as before.

## Switch
`LEAN_BREAK=load-clock`: the read closes the load stubs, as before. Test: `node tests/load-clock.mjs` (4 checks),
`--break` fails 2.

## Measured by hand (`check.mjs --n 30`, lane tree)
- immich#31456 (head 6bfad99826) server person.controller.ts PersonController.mergePeople: before, refused, closed by
  `new Date`; after, a proposed test, 36 usable calls, 3 cases, 3 of 3 pass in lean's runner model, surfaces `load:clock`.
- immich#32194 (head 7aaf279561) access.repository.ts PasskeyAccess.checkOwnerAccess (with load-drives): the load stubs
  stand; the next stop is a receiver stand-in's outcome the test's literal does not give (another cause).
- The proposed test's run by the repository's own vitest is not measured here (no install on machine 1).
