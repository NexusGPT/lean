# The module test stands in for what lean's run held (lane m-tail-proof)

**Problem.** The module test of an added file (new-test.mjs writeModuleTest) chose its stand-ins by a static reading.
That reading stood in only for the packages the install lacks (moduleLoadWorld `lacking`) and for the undeclared
specifiers held by the runner's map (`held`). Lean's run holds more:
- its loader (run.mjs sandbox `req`) answers every bare specifier that is not mapped to a file of the repository with
  the environment, as a handle, a library fake or a decorated package;
- this includes a declared, installed workspace package.

So the runner loaded such a package for real, while lean never ran it. The package's own imports then met the test's
handles. For example, a workspace package's top-level code called `${ref(0).value}` on a stood-in framework. In the
runner, that coercion threw "Cannot convert object to primitive value" before any case ran.

**Rule.** The test stands in for exactly the modules lean's run held where the unit's module graph met them:
- every held specifier is stood in;
- no other specifier is stood in.

**How.**
- In run.mjs, the loader notes per importing file:
  - the repository files it loaded (`loadedEdge`): a relative import, or a mapped alias;
  - the bare specifiers it answered with the environment (`heldEdge`).
- `heldFrom(env, start)` walks that graph from the unit's file.
- observeModule returns the held set as a non-enumerable field, outside the compared observation.
- newModuleUnit takes the union over its inputs.
- In new-test.mjs, writeModuleTest replaces the static set with `runHeldWorld(held)`. This leaves out:
  - a builtin;
  - the runner's own modules (TEST_MODULES);
  - a loader model (react, which lean runs as React).

  The imported names come from the files that import each specifier.
- A package imported only by a held package's own files is never met, because the held package is not loaded.

**Switch.** `LEAN_BREAK=run-held-standins` gives the static reading, as before.

**Test.** tests/run-held-standins.mjs uses a fixture with three installed, declared packages:
- `wpkg`, imported by the unit;
- `deep`, imported by a file the unit imports;
- `inner`, imported only by `wpkg`.

Expected results:
- with the switch on, the test stands in for `deep` and `wpkg` only, with the names imported;
- with the switch off, it stands in for none, and the test is red.

## The unit test (the lead: same rule as the module test)

The load of a unit (new-unit.mjs loader) names the specifiers it answered with lean's handle (`fakes`). Each case keeps
them as a run record, `heldAtLoad` (withDriveReach; RUN_RECORD, so a copy of the case keeps them too).

stubsOf already stands in for the packages a case asks of (loadsOf) and the ones the install lacks. It now stands in for
every other held specifier as well. It leaves the same ones to the runner as the module test does: a builtin, the
runner's own modules and a loader model. The stand-in carries the load's coercions (design/load-coercions.md).

Why: a case whose call asks nothing of a held package still loaded it as lean's handle. Its outcome came from that
handle. For example, `label(3) -> 14` used a key built at load from `${store.version}`. In the runner the real package
would answer instead (11).

**Switch.** `LEAN_BREAK=run-held-unit-standins`.

**Test.** tests/run-held-unit-standins.mjs: 3 checks; red under --break.
