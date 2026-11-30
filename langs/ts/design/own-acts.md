# own-acts: what the written test's own set-up does is the test's act, not a request of the world

Switch `LEAN_BREAK=own-acts`. Code: exec/new-tests.mjs `runTests` (`setUp`, `ownActs`, the `asked` filter). Check:
tests/own-acts.mjs on tests/fixtures/own-acts.

## What was read

A hard-set new-code case (a unit that builds nodes with ids from a module counter). In its trace run, the cases that
return are dropped at re-observation with "the test reached the world and failed (expected {... id: 989 ...". The
one-case test's only trace entry is `define global:navigator.userAgent`. It is made by the test text's own `beforeAll`:
the writer's restatement of what the module's load read (exec/new-test.mjs, w9do rule 2). That hook takes the member's
descriptor, defines it, imports the unit, then defines it back or deletes it; an environment variable is restated the
same way. The runner model reset the trace per test, ran the hooks and the test, and called a failing test with any
asked entry 'world' (`outcome: world && !outcome.passed ? 'world' : ...`). The re-draw of a changed asserted value
(hs-literal-redraw) needs 'failed', so it never applied.

## The rule

The runner model runs each `beforeAll` and `beforeEach` hook through `setUp`. The entries a hook's run made on a path
that the same run writes twice (`set`, `define` or `delete`: a write, then the write that restores) are the test's own
acts. They are left out of `asked`. A failing test whose only entries are such acts reads 'failed', and the re-draw
applies. A request the code makes of a value no hook sets stays 'world', and so does a hook's write that is never put
back. No name is read: the evidence is the hook writing the same place twice.

Limit: a hook that restores in ANOTHER hook (a define in `beforeAll`, the restore in `afterAll`) is not seen as
restoring; its entries stay the world's.

## Measured (tests/own-acts.mjs, the runner model as the writer's self-check runs it: mocks on, no static world)

- fdb2de1b87: `restored-fails` (the hook sets an environment variable, imports, restores; the assertion fails) reads
  'world', "the test reached the world (get module:process.env.METER_REGION; set module:process.env.METER_REGION; get
  module:process.env.METER_REGION)". The controls read as below.
- The rule: `restored-fails` reads 'failed'. The controls are unchanged: `code-asks-fails` (the code reads a variable no
  hook sets) stays 'world', `unrestored-fails` (the hook sets and never puts back) stays 'world', and `restored-passes`
  stays 'passed'.
