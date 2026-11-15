# runner-surface: a name a stand-in module does not state

## What was missing

lean follows a pull request's own test files in its model of the test runner (exec/new-tests.mjs). The runner's module
(`vitest`, `@jest/globals`, `bun:test`, `node:test`) and a test's module mocks are stand-in objects, linked as modules whose
export names are the object's keys (exec/new-unit.mjs `link`). A test file, or a module it loads, that binds a name the
stand-in does not hold failed at the link: `the test file did not load: The requested module 'x' does not provide an export
named 'y'`. Every test of the file was lost, the ones that never use the name among them.

Counted on the even half of the 447 pull requests (scored result fin11-a, new units still open): 81 units carry this
message; 23 distinct (pull request, module, name) triples; 47 units name a runner's module (`vitest`: `vitest`,
`onTestFinished`; `bun:test`: `mock`), the others a module the test mocks or the build aliases.

## The rule

1. The real runners do not fail a missing name at the link. vitest reads a mock's export when the code reads it and fails
   there; jest hands `undefined`. So a bound name a stand-in does not state links to a gap member: calling it, building
   with it or reading a member of it raises lean's gap (`not modelled: ...`). A test that never uses the name runs as
   before; a test that uses it gets no verdict from lean's model (never a pass, never a failure).
2. Two names the runners state as plain aliases are held: vitest's `vitest` is the `vi` object (vitest 4.1.7:
   `const vitest = createVitest(); const vi = vitest`), and bun:test's `mock(fn)` makes a mock function as `jest.fn(fn)`
   (bun-types 1.4.0 `mock: { <T>(Function?: T): Mock<T>; module(...) ... }`); `mock`'s other members are gaps.

## Limits

- A test that reads a gap member without using it (hands it on, compares it) sees a function where vitest would fail the
  read. The model gives such a test its own outcome; the repository's runner decides a proposed test in the checker.
- A name a real module (not a stand-in) lacks still fails the link: that is the repository's own linkage.

## Switches

`LEAN_BREAK=runner-surface` (the two aliases), `LEAN_BREAK=runner-surface-unstated` (the gap member).
Test: `tests/runner-surface.mjs`.
