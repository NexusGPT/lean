# load-cpu-bound (lane m-speed)

## What it fixes
A new unit's module load ran under vm's `timeout: ms` (ms = 2000), which counts the wall
(exec/new-unit.mjs: a dependency's evaluation, a script body's, the module's own). On a loaded machine a load that needs
0.3 s of CPU waits for a core, passes 2 s of wall and is stopped: "ASK(load budget): Script execution timed out after
2000ms". A decided unit becomes ASK because of the machine, not its code. On three.js#34402 at 3780 this hit 3 units in 3
runs (VXGINode._setupMaterial, GrowableFloat32Array.result, VXGIVolume._createDirectionalKernel), and none in the 10 runs
before.

## The mechanism
evaluateBounded(mod, ms) follows the rule run.mjs guardedCall has for a call:
- vm's wall timeout stays, at FAR_GUARD x ms, only as a guard against a hang.
- The evaluation runs on the child's main thread, so the thread's CPU (cpu-clock.mjs cpuMs) read around it is the load's
  own.
- Over ms of that CPU, the load is over budget (BudgetError: the same 'load budget' class and ASK as before, its text
  "the load passed its CPU bound of N ms (M ms of CPU)").
- When the wall guard fires with the CPU under ms, the stop is the harness's: HarnessWallGuard, "harness: wall guard
  (...)", not the load-budget class.

## Not in this unit
The call bound (run.mjs guardedCall) and the await bound (run.mjs withTimeout) run in the new-unit child with an unscaled
wall: readLoadFactor() is called only in runPairInFlight (lane B). guardedCall's catch of vm's timeout also skips its CPU
check. The one input row seen ("input 0: timeout", PlainCubeTextureNode.setupUV) was stopped by one of the two; the
record does not say which. Both are in exec/run.mjs, asked of the lead.

## Switch
LEAN_BREAK=load-cpu-bound: vm's `timeout` of ms on the wall, as before.

## Proof
- tests/load-cpu-bound.mjs:
  - a load whose thread waits 3 s without CPU (Atomics.wait) and then runs a short loop is decided (NEW with a test);
  - a load of 2e9 iterations (about 3 s of CPU) is stopped as the load budget, its text naming the CPU bound;
  - --break fails both (the 2000 ms wall stops each).
- three.js#34402 clean at 3780, alone and beside a busy loop on every core: see the dossier.
