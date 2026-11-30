# host-output: a write to the host's output is no request of the world and taints no later test

Switch `LEAN_BREAK=host-output`. Code: exec/new-tests.mjs `runTests` (`hostOutput`, the `asked` filter). It reads lean's
host table, exec/world.mjs `HOST_ROWS`: a row whose `stub` is `output` (today `console`). Check: tests/host-output.mjs on
tests/fixtures/host-output.

## What was read

- A hard-set new-code case (trace run on own-acts). The cases that return are still dropped at re-observation: "the test
  reached the world (an earlier test or hook reached the world (get module:console.error))". The written text holds no
  console line.
- lean's console is a model of the sandbox (exec/fakes/console.mjs: "the model answers what Node's console answers,
  `undefined`, and never faults"). Every get and call of it is recorded on the trace.
- Two other places already treat such a request as no request of the world:
  - at load (design/w9ek-console-load.md, new-unit.mjs `consoleRequest`);
  - in a script's run (new-test.mjs `isOutput`).
- The runner model did not. Every trace entry left in `asked` made a failing test 'world'. After the first test with
  an asked entry, `tainted` made every later test of the file a world test too ("once the file's state holds a world
  value, every later result may rest on it").
- A console call answers `undefined` and leaves no state a later test reads, so the taint it set protected nothing.
  The re-draw of a changed asserted value needs 'failed', so it never applied.

## The rule

A `get` or a `call` of a host object whose row in lean's host table is an output (`HOST_ROWS[name].stub === 'output'`)
is left out of `asked`. It is no request of the world and no taint. The list of such host objects is the table's (tool
knowledge); the rule reads no name.

These stay as they are:
- a write to the output (a test's own `vi.spyOn(console, 'error')`);
- a read of any other host value (an environment variable, a platform object).

## Measured (tests/host-output.mjs; the runner model as the writer's self-check runs it)

- bc86e13444 (own-acts, before this rule): output-then-fails reads 'world', "the test reached the world (an earlier test
  or hook reached the world (get module:console.error))", the why of the real case. env-then-fails stays 'world',
  spy-then-fails reads 'world', and output-then-passes reads 'passed'.
- The rule: output-then-fails reads 'failed', and the three controls are unchanged.
