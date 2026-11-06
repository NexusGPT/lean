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
