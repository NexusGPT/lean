# w9ek: a request of the console at load is the platform's (2026-11-06)

Owner's rules, verbatim: "make sure you are not overfitting (NEVER)… structural fixes every time, with no regression";
"All of the landed in lean should have actual measured impact, without that I do not care about it".

## The observation

In the hard set's run `hard-all-27bf5b3451-daa096cf11ab-1`, every NEW unit of three.js#34402 (20 units, three files
under `examples/jsm/lighting/vxgi/`) was refused with "the unit's reach: ... loading: get module:console.warn; the load
stubs are closed by: get module:console.warn, call module:console.warn". The files import `three/tsl`, which the loader
links for real to the repository's built bundle `build/three.tsl.js`; at its line 285 the bundle prints a deprecation
line (`console.warn(...)`) as it loads. Under lean the console is a model of the sandbox (`world.mjs`: `console: { model:
'console', stub: 'output' }`), so the load's trace held a `get` and a `call` of `module:console.warn`. `loadReads` named
them as what loading asked the world, and `loadAsk` closed the load stubs on them (a function is no plain value a member
stub restates). Every case of every unit in those files was refused on that.

## The rule

A request of the console at load, a read of it or of a method (`console.warn` held as a value) or an output line (a call
of `log`, `info`, `warn`, `error`, `debug`, `trace`, `group`, `table`, `dir`, `time`, `count`, `assert` and their kin),
asks the world nothing a test must stub: the console is the platform's under lean and under the repository's runner
alike, as a console call at run is a script's output (lane w9bg, `new-test.mjs isOutput`). `exec/new-unit.mjs`
`consoleRequest`: `loadReads` names no such request, `loadAsk` neither closes the load stubs on it nor answers it.
LEAN_BREAK=w9ek-console-load: as before.

## Checks and measure

- Pair `new_unit_test_console_at_load` (a file that warns on the console as it loads and holds `console.warn` as a
  value; the unit calls it): red on be8f5e19b7 (no test: "a top-level statement of a file the call reaches runs at load,
  and loading asked the world (candidate.ts:5; loading: get module:console.warn)"), green with the rule, red under the
  break. `node tests/new-unit-test.mjs`: 95 checks, 0 failed.
- three.js `intersectVolume` (VXGIConeTracer.js, the 35267 checkout holding the same files) on the writer path: before,
  refused on the console closer; after, the refusal moves to the next cause, "the reach not read whole (its walk stopped
  before its first three entries, past 2048 owners)", the bundle's own size.

## Rule 2: a package-free load needs no walk of the reach

With rule 1, `intersectVolume` moved to "the reach not read whole (its walk stopped before its first three entries,
past 2048 owners)". The walk had reached the repository's own built bundle `build/three.core.js` (linked for real,
through the self-reference `three/tsl`), where it named `fetch` (a global the writer stubs by name) and then met the
draws' bound. The writer's resume (lane w9dy2) ran to its own budget (`REACH_RESUME_MS`, 20 s of CPU) and stopped
again: the bundle's graph is larger than the budget reads.

The walk exists for the load: which packages a test stubs at load (lane w9cq), and what loading asked that no stub
answers (lane w9do). A load that linked no package as a fake, and whose requests closed no stub, has nothing for the walk
to find that the test needs: no module is stubbed at load, and the case's own trace holds every request of its run (a
global the reach names but the run never asked is no request of these inputs; one it asked is in the trace, judged by
`surfaceOf`). So the reach is not walked (`exec/new-unit.mjs unitWorld`, `UNWALKED`), and the record says so
(`world.reach` on `new:proposed-test`). LEAN_BREAK=w9ek-package-free-reach: walked, as before.

- Pair `new_unit_test_package_free_reach` (a unit importing the repository's own module only): the record carries
  `world.reach` with the rule, not under the break (red first: the line was absent).
- three.js `intersectVolume` after rule 2: "a test from the closed calls completes 1 of 11 statements of the unit:
  below the bar" — the next cause is its inputs: shader nodes lean cannot build (a stand-in reaches 1 statement). That
  class (an opaque-typed input drawn through the repository's own factory, `float(1)`, `vec3(...)`) is open.
