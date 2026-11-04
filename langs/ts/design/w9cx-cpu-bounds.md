# Every bound inside a unit's run is CPU time (lane w9cx-cpu-bounds, 2026-11-04)

## What

The bounds between one call's bound (`guardedCall`, already wall and CPU) and the whole run's budget (CPU time of the
process group since w9bk) read the wall clock: the input search's share (`SEARCH_SHARE`, and past a witness
`REACH_CEILING` since the unit began), the world search's quarter, the draws past a witness (`WITNESS_SHARE`), the
receiver draws (`RECEIVER_MS`) and the mutant loop (`KILL_MS`). Under load the wall stretches (the bench runs lean at
nice 15; on the quick set a side's wall was 1.6x to 8x its idle wall while its CPU was 0.82x to 1.33x), so the same tree
tried fewer inputs at a higher load and gave another verdict (three.js#35012~m2 `getUniformFromNode`: WITNESS at load
42, PASS-bounded at load 82).

`exec/cpu-clock.mjs` is the one clock of these bounds: `cpuMs()` is the CPU time of the thread that runs the work
(`process.threadCpuUsage`, the process's where Node has none), `boundNow()` reads it, and `clockBound(ms)` is a bound of
`ms` from now whose `over()` says `bound` past `ms` of CPU time and `wall guard` past `FAR_GUARD` (10, exec/cpu-bounds.mjs)
times `ms` of the wall: work that burns no CPU and never ends is still stopped, and the record says that it was the
guard. Every constant keeps its value; what it measures changed.

- `exec/search.mjs searchInputs`, `searchWorld`: the stop is `time bound` (was `wall-time bound`) or `wall guard`;
  `bound` carries `clock: 'cpu'` and `cpuMs`, the CPU milliseconds the search spent.
- `exec/run.mjs`: `unitStart` and the reach ceiling read `boundNow()`; `extraDraws` holds a `clockBound` from the first
  witness, its summary carries `bound: { clock, cpuMs }` and the stop `wall guard` when the guard ended the draws.
- `exec/new-unit.mjs` receiver draws: `until` is a CPU instant, with a wall instant `FAR_GUARD` times further.
- `exec/new-test.mjs killsOf`: a `clockBound(KILL_MS)`.

Left on the wall, as guards of work that waits rather than computes: the settle wait of an awaited unit (`IDLE_MS`,
stretched by the load factor: host I/O burns no CPU), an async call's `withTimeout` (a hung await burns none), and the
far wall guards of the per-unit and per-child CPU bounds (w9bb). `exec/repr.mjs`, `exec/new-census.mjs`, `check.mjs`
and `pr.mjs`'s phase lines only report seconds.

`LEAN_BREAK=cpu-bounds`: every one of these bounds reads the wall clock again (`clock: 'wall'` in the record).

## What it does not do

CPU time is not a count of work: the same inputs take a few percent more or less CPU from run to run (JIT, GC), and
more when another process shares the core (SMT, caches; a hog time-sliced on the same core raised the search's CPU 20 to
28 % in the check). A unit whose search needs about its whole share still stops at a slightly different input from run
to run (absent_number `readMechanic` at a 2 s unit: 95 to 100 inputs idle, 85 to 88 beside a 4-process hog, against
57 to 68 and 28 to 38 on the wall clock). What the CPU clock gives is that a unit whose work fits its share on an idle
core still fits it under load, and the margin it needs is the CPU slowdown of a shared core (about 1.3x), not the
machine's load (1.6x to 8x of wall). A bound that never moves would count work (inputs, or the probes' events), not
time.

## Check

`tests/w9cx-cpu-bounds.mjs`: absent_number `readMechanic` (PASS-bounded; its input search and world search both run long)
at `--n 100` and a 4 s unit, so the two searches take about half their 1 s CPU shares, run in a child pinned to one
core, alone and then beside `LEAN_TEST_HOG` (default 2) spinning processes pinned to the same core: the rows are
byte-equal but for `cpuMs`, and the hogged wall is longer. Red on the shared head (search 100 -> 49 inputs, world 50 ->
42 under the hog) and under `--break`.
