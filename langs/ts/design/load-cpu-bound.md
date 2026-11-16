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

## The call and the await (exec/run.mjs guardedCall and withTimeout, granted)
In the new-unit child the load factor was never read (readLoadFactor runs only in runPairInFlight, lane B). So the call
bound (vm's timeout of wallAllowance(ms)) and the await bound were an unscaled 2000 ms wall there. guardedCall's catch of
vm's timeout also skipped its CPU rule, and both bounds threw the same `__timeout__`, so a record could not say which
one stopped an input (PlainCubeTextureNode.setupUV, "input 0: timeout").
- A call: vm's timeout is ms times the load factor read at the call (at an idle machine ms, so a call that spins stops
  as soon and as cheaply as before). When it fires, the thread's CPU decides:
  - at 0.9 of ms or over: a timeout of the code;
  - under it: the call was starved of a core, the harness's stop (`guard`, with the wall and the factor). No
    observation; the input is skipped (new-unit.mjs), never rerun in the environment the stopped call changed (its
    world requests and module state stay).
  A call that ends is a timeout when its CPU passed ms. The stop is noted on env.timeoutStop.
- An await: its bound stays the wall (an await that never settles burns no CPU), scaled by the load factor now read at
  the bound. A timeout inside it is noted on worldDeadline.stop: bound 'await', the wall, the factor. That covers its
  own timer, the world past its deadline, and the idle wait's Unsettled ("with nothing armed to settle it").
- new-unit.mjs clears both before each input. A guard stop is no observation: the input is skipped and counted with
  the inputs the load refused, and the draws go on. Any other timeout's reason names its bound: "timeout (the call's
  CPU bound of N ms: M ms of CPU)" or "timeout (the await's wall bound of N ms, the machine's load factor F)".
- A first version gave a call ms x FAR_GUARD of wall: a call that spins then ran 10 times longer than before. The lead
  asked for the scaled wall and the CPU decision on firing; the rerun of a starved call was left out (see above).

## Switch
LEAN_BREAK=load-cpu-bound: vm's `timeout` of ms on the wall for the load, the call's wall allowance and stop, and the
await's factor as last read, as before.

## Proof
- tests/load-cpu-bound.mjs:
  - a load whose thread waits 3 s without CPU (Atomics.wait) and then runs a short loop is decided (NEW with a test);
  - a load of 2e9 iterations (about 3 s of CPU) is stopped as the load budget, its text naming the CPU bound;
  - in this process: a call that spins is a timeout of the code at about its bound of wall (301 ms for 300 at factor
    1); a call starved of a core (3 s blocked, 300 ms bound) is the harness's stop;
  - through a unit: an await nothing settles stops at the scaled wall, its record naming the await's bound;
  - --break fails all 5 checks.
- three.js#34402 clean at 3780, alone and beside a busy loop on every core: see the dossier.
