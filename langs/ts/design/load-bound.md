# load-bound: a test whose case is a module's load

## What was missing

For a new module, lean proposes a test of the module's evaluation: the case imports the module afresh and checks its
exports (exec/new-test.mjs `writeModuleTest`). In vitest's form the import runs inside the case
(`vi.resetModules(); await import(...)`). The runner gives a case the bound of a call (5,000 ms by default). A cold
import makes the runner transform and link the module's whole graph; on a large package that takes longer, and the case
ends `Test timed out in 5000ms` although the module loads.

Counted on the even half of the 447 pull requests (fin11-a, proposed tests that did not pass in the repository's
runner): 36 module tests end with `Test timed out` (n8n packages/cli and editor-ui, immich web); one measured run took
9.3 s as a whole.

## The rule

The case of a module test states the load's own bound as the case's last argument (`LOAD_BOUND_MS`, 120 s, one place).
The bound limits the runner's work to load the graph; the assertion is unchanged, so a module that throws at load or
lacks an export still fails.

## Limits

- jest's form imports the module statically at the file's top: no case bound applies there, nothing changes.
- A module whose load truly hangs fails after 120 s instead of 5 s; the checker's own cap on the run still applies.

## Switch

`LEAN_BREAK=load-bound`. Test: `tests/load-bound.mjs`.
