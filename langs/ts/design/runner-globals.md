# Each test runner's own globals (lane r3-runner-globals, 2026-11-16)

## What was missing

Lean's runner model gave a test file the names every dialect shares: describe, it, test, expect and the hooks. A
runner's own globals were unbound, so a test file that uses them stopped at load.

- QUnit's global `QUnit` object existed only as the `qunit` module, so a file stopped with "QUnit is not defined".
- Mocha's aliases (context, specify, suite and the rest) were unbound.
- Jasmine's (spyOn, fail, fit and the rest) were unbound, so a test failed with "spyOn is not defined".
- A block written as `QUnit.module(...)` was also not read as a runner's block, so a new unit of it was out of scope.

## The rule

The runner model adds the globals of each runner the file's package declares. A runner is declared by a dependency or a
script of a package.json, from the file's folder up to the repository's root.

- QUnit: its `QUnit` object.
- Mocha: context, specify, suite, setup, teardown, suiteSetup, suiteTeardown, xit, xspecify, xdescribe, xcontext.
- Jasmine: fdescribe, fit, xdescribe, xit, spyOn, fail, pending, jasmine.createSpy.

A name the declared runner does not give stays unbound, as under that runner. `QUnit.module` is read as a suite, and
`QUnit.test` (with only, skip and todo) as a test.

Collecting test files that only an entry page runs is not part of this lane.

## Switch and test

`LEAN_BREAK=runner-globals`: the shared names alone, as before.

`tests/runner-globals.mjs` runs one block per dialect on `fixtures/runner-globals`. Each passes 2 tests. Before the
change all three were red: QUnit out of scope, mocha registering no test, jasmine "spyOn is not defined". They are red
again under `--break`.
