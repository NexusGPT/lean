# A guard's stop leaves the host as it was (lane m-hard-survivors-guard-restore)

**The fault.** A guard that ends a call by vm's timeout (exec/run.mjs guardedCall; exec/new-unit.mjs evaluateBounded, the
module's evaluation) ends execution without running a single `finally` inside the call. A window of lean's own that is
open there, a host value set and put back in its `finally`, stays set for the rest of the worker. three.js#34379 in the
reach run (lean cf2255d1b9, the pull request in company): exec/fake.mjs callerFile sets `Error.prepareStackTrace =
(_, fs) => fs` to read the frames; a stop inside that window left it set, every later `new Error().stack` of the unit's
worker was an array, and every input threw the program's own `stack.split is not a function` (three.js
StackTrace.js): ASK, 0 of 3 reached, where the pull request alone gave WITNESS 3 of 3. A reading: the compact row keeps no
timeout record; the error, the window and the guard are read in the code.

**The list** (a search of lean's own code for every assignment to a host object, tests/host-windows.mjs): three host
states are set for a while where a guarded call can be on the stack: `Error.prepareStackTrace` and `Error.stackTraceLimit`
(fake.mjs callerFile, transitions.mjs callerFile) and `process.env.LEAN_INSTALLED_PACKAGES` (new-unit.mjs installedReal,
reached by a require the program makes). Eight more are set for good or only outside a guarded call (HOST_NOT_HELD, each
with its reason). The recording window's prototype patches are closed by guardedCall's own `finally` (closeWindow), which
runs outside the call; transitions.mjs already resets its `inside` flag at each window's opening for the same reason.

**The rule.** One table, exec/host-state.mjs HOST_HELD: each guard takes the table's values at the call's start
(holdHostState) and puts back every value the call left changed in its own host-side `finally` (restoreHostState). A
call that ends normally changes nothing in the table, so nothing is put back.

**The guard against the next one.** tests/host-windows.mjs finds every host assignment of lean's own code by the same
search and fails on one in neither table, and on a table row the search no longer finds.

**Switch.** `LEAN_BREAK=guard-host-state`: nothing is held, as before. Tests `node tests/guard-host-state.mjs` (a stop
inside callerFile's window by the injected spin `LEAN_LEDGER_TEST_FAULT=spin-in:caller-file`, a stop inside a process.env
window, a control with no stop; `--breaks`: both stops red) and `node tests/host-windows.mjs`.
