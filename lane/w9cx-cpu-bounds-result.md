# w9cx-cpu-bounds: result

## 1. Census

### Every clock read that stops work in `langs/ts/exec/*.mjs` and `pr.mjs` (shared head ecc30c5919)

| file:line (head) | what it stops | its bound / share | clock before | after this lane |
|---|---|---|---|---|
| exec/search.mjs:621, 641, 665 `searchInputs` | the input search | `maxMs` = `SEARCH_SHARE` 0.25 x unit seconds (30 s at 120 s) | wall (`now = Date.now`) | CPU of the thread; stop `time bound`, or `wall guard` past 10x the bound |
| exec/run.mjs:1867 `unitStart`, 2056 `searchMs` | past a witness, the search by `REACH_CEILING` since the unit began | min(0.25, 0.75 - spent) x unit seconds | wall | CPU since the unit began |
| exec/search.mjs:741, 750 `searchWorld` | the world search | `maxMs` = unit seconds / 4 (run.mjs:2111) | wall | CPU; `time bound` / `wall guard` |
| exec/run.mjs:1798 `extraDraws.over` | the draws past the first witness | `WITNESS_SHARE` 0.25 x unit seconds | wall | CPU from the first witness; summary carries `bound: {clock, cpuMs}`, stop `wall guard` if the guard ended it |
| exec/new-unit.mjs:596, 822, 843, 845 | the receiver draws of a member unit (w9bj) | `RECEIVER_MS` 30 s, the constructed kind half of what is left | wall | CPU instant, wall instant 10x further as the guard |
| exec/new-test.mjs:627, 634, 637 `killsOf` | the mutant loop of a proposed test | `KILL_MS` 60 s | wall | CPU (`clockBound`), budget text names the wall guard when it fired |
| exec/run.mjs:97-98 settle wait | an awaited unit with nothing armed | `IDLE_MS` 200 ms x load factor | wall | unchanged: a wait on host I/O burns no CPU (guard) |
| exec/run.mjs:950-951 `guardedCall` | one synchronous call | `--ms` 2000; wall x load factor and CPU both past it | wall + CPU | unchanged (already CPU-aware) |
| exec/run.mjs:959 `withTimeout` | one async call's await | `--ms` x load factor | wall | unchanged: a hung await burns no CPU (guard) |
| exec/run.mjs:1476-1482 `boundedChild` | a runner child (w9bb) | its seconds of CPU, wall guard 10x | CPU | unchanged |
| exec/run.mjs:1624-1634 `runPair` worker | the unit's lane B worker (w9bb) | unit seconds of CPU x contention, wall guard 10x | CPU | unchanged |
| exec/run.mjs:2000 `runPrograms maxCpuMs` | the environment programs | unit seconds / 4 | CPU | unchanged |
| exec/repr.mjs:230-240, exec/new-census.mjs:29-60 | nothing (report seconds) | - | - | - |
| exec/new-tests.mjs:211, exec/run.mjs:690-708 | nothing (the sandbox's own fake clock) | - | - | - |
| pr.mjs:75, 576, 687-689 `performance.now` | nothing (phase lines); pr.mjs's budgets are w9bk's CPU clock | - | - | - |

### The rows that differed with the load (quick-w9cl-2af5634965-1 against quick-c8eb6a1eef-lead-1)

`hour.md`'s against line: comment set DIFFERS on 4 of 27: three.js#35012~m2 ("neither": not timeout-, not
budget-class), three.js#35267, #35267~m1, #35267~m3 (timeout-class: "a unit lean could not finish" #35267~m2, ~m3).
Outcome differs on the intersection: three.js#35012~m2 only (WITNESS at load 41.9, PASS-bounded at load 82.3).

Per side, from each run's `cause/instances/<id>/lean/<id>.json` (`cpu_s`, `stop.wallSeconds`, `stop.load`; a = the base
c8eb6a1eef, b = w9cl 2af5634965; the sides with a lean record in both):

| side | cpu a | cpu b | b/a cpu | wall a | wall b | b/a wall | load a | load b |
|---|---|---|---|---|---|---|---|---|
| bluewave-labs__Checkmate#3185~m1 | 11.1 | 12.3 | 1.11 | 14 | 44 | 3.14 | 42.4 | 132.4 |
| bluewave-labs__Checkmate#3185~m2 | 11.2 | 12.7 | 1.13 | 13 | 39 | 3.00 | 44 | 130.3 |
| bluewave-labs__Checkmate#3185~m3 | 23.1 | 26.7 | 1.16 | 23 | 91 | 3.96 | 44.5 | 145.1 |
| bluewave-labs__Checkmate#3257~m1 | 13.0 | 13.7 | 1.05 | 14 | 41 | 2.93 | 44.5 | 112.8 |
| bluewave-labs__Checkmate#3257~m2 | 13.9 | 14.5 | 1.04 | 19 | 45 | 2.37 | 45.4 | 120.5 |
| bluewave-labs__Checkmate#3257~m3 | 22.7 | 27.1 | 1.19 | 43 | 118 | 2.74 | 53.6 | 149 |
| bluewave-labs__Checkmate#3718~c1 | 39.4 | 52.3 | 1.33 | 29 | 230 | 7.93 | 26.3 | 138.7 |
| bluewave-labs__Checkmate#3718~m1 | 33.9 | 42.6 | 1.26 | 25 | 67 | 2.68 | 28.9 | 125.6 |
| bluewave-labs__Checkmate#3718~m2 | 33.7 | 42.4 | 1.26 | 25 | 71 | 2.84 | 29.4 | 125.6 |
| bluewave-labs__Checkmate#3718~m3 | 36.3 | 47.2 | 1.30 | 40 | 206 | 5.15 | 40 | 143.5 |
| facebook__react#37104~m1 | 231.1 | 217.8 | 0.94 | 205 | 665 | 3.24 | 36.4 | 79.8 |
| facebook__react#37104~m2 | 262.2 | 219.5 | 0.84 | 232 | 1038 | 4.47 | 38.2 | 87.9 |
| facebook__react#37104~m3 | 263.9 | 216.0 | 0.82 | 230 | 1205 | 5.24 | 38.9 | 89.5 |
| mrdoob__three.js#35012~m2 | 211.8 | 236.2 | 1.12 | 180 | 999 | 5.55 | 41.9 | 82.3 |
| mrdoob__three.js#35267~m1 | 210.1 | 194.9 | 0.93 | 291 | 475 | 1.63 | 54.3 | 71 |
| mrdoob__three.js#35267~m2 | 207.5 | 180.6 | 0.87 | 283 | 464 | 1.64 | 54.3 | 72.5 |
| mrdoob__three.js#35267~m3 | 218.0 | 179.9 | 0.83 | 290 | 469 | 1.62 | 62.1 | 72.5 |
| sveltejs__svelte#18661~m1 | 75.2 | 79.6 | 1.06 | 61 | 98 | 1.61 | 40.5 | 66.5 |
| sveltejs__svelte#18661~m2 | 71.3 | 83.8 | 1.18 | 60 | 311 | 5.18 | 40.2 | 87.1 |
| sveltejs__svelte#18661~m3 | 78.2 | 86.5 | 1.11 | 81 | 300 | 3.70 | 43.9 | 90.2 |

CPU b/a 0.82 to 1.33; wall b/a 1.61 to 7.93. The three.js#35012~m2 witness comes from the world search (record
`source: world`, 7 tries, 4 climbs on this lane's tree alone); the world search's quarter was a wall bound.

## 2. The mechanism

`exec/cpu-clock.mjs` (`cpuMs`, `boundNow`, `clockBound`); the census's six bounds read it (table above, last column).
The record: `bound.clock: 'cpu'` on the search's and the world search's bound (and the witness draws' summary), and
`cpuMs` there when a time bound or the wall guard stopped the work. Design note `langs/ts/design/w9cx-cpu-bounds.md`.

### Check lines, verbatim (on the merged tree 4394ac79ac, load 16)

```
| cpu-bounds | readMechanic alone and beside 2 spinning process(es) on core 31: the rows byte-equal, the walls differ | byte-equal; wall 2558 ms alone, 7216 ms hogged; alone: PASS-bounded; search input bound tried 100 {"inputs":100,"ms":1000,"clock":"cpu"}; world no change left tried 50 {"inputs":100,"ms":1000,"clock":"cpu"}; hogged: PASS-bounded; search input bound tried 100 {"inputs":100,"ms":1000,"clock":"cpu"}; world no change left tried 50 {"inputs":100,"ms":1000,"clock":"cpu"} | PASS |
| cpu-bounds | the record names the clock: bound.search.bound and bound.world.bound carry clock cpu (and the CPU ms spent when their time stopped them) | search {"inputs":100,"ms":1000,"clock":"cpu"}; world {"inputs":100,"ms":1000,"clock":"cpu"} | PASS |
w9cx-cpu-bounds: 2 checks, 0 failed
| cpu-bounds | readMechanic alone and beside 2 spinning process(es) on core 31: the rows byte-equal, the walls differ | LEAN_BREAK=cpu-bounds: DIFFER; wall 2507 ms alone, 6619 ms hogged; alone: PASS-bounded; search input bound tried 100 {"inputs":100,"ms":1000,"clock":"wall"}; world no change left tried 50 {"inputs":100,"ms":1000,"clock":"wall"}; hogged: PASS-bounded; search time bound tried 64 {"inputs":100,"ms":1000,"clock":"wall"}; world no change left tried 50 {"inputs":100,"ms":1000,"clock":"wall"} | RED as it must be |
| cpu-bounds | the record names the clock: bound.search.bound and bound.world.bound carry clock cpu (and the CPU ms spent when their time stopped them) | LEAN_BREAK=cpu-bounds: search {"inputs":100,"ms":1000,"clock":"wall"}; world {"inputs":100,"ms":1000,"clock":"wall"} | RED as it must be |
w9cx-cpu-bounds --break: 2 checks, 0 failed
```

On the shared head (before this lane), `node tests/w9cx-cpu-bounds.mjs --tree /root/runs/merge-w9aj/langs/ts` at ecc30c5919:

```
| cpu-bounds | readMechanic alone and beside 2 spinning process(es) on core 31: the rows byte-equal, the walls differ | DIFFER; wall 3841 ms alone, 8663 ms hogged; alone: PASS-bounded; search input bound tried 100 {"inputs":100,"ms":1000}; world no change left tried 50 {"inputs":100,"ms":1000}; hogged: PASS-bounded; search wall-time bound tried 49 {"inputs":100,"ms":1000}; world wall-time bound tried 42 {"inputs":100,"ms":1000} | FAIL |
| cpu-bounds | the record names the clock: bound.search.bound and bound.world.bound carry clock cpu and the CPU ms spent | search {"inputs":100,"ms":1000}; world {"inputs":100,"ms":1000} | FAIL |
w9cx-cpu-bounds --tree /root/runs/merge-w9aj/langs/ts: 2 checks, 2 failed
```
and at 43f5e7c8ad: `w9cx-cpu-bounds --tree /root/runs/merge-w9aj/langs/ts: 2 checks, 2 failed` (exit 1).

### The required checks (merged tree 4394ac79ac; `nice 15`, heap 3 GB)

```
tests/opaque-unit.mjs --break exit 1 :: FAIL step signature {"id":"block_x","ins":["World","U"],"out":"(World, Option<int>, U)"}
tests/w9bk-cpu-budget.mjs exit 0 :: w9bk-cpu-budget: 9 checks, 0 failed
tests/search-inputs.mjs exit 1 :: Node.js v24.22.2
tests/search-inputs.mjs --break exit 1 :: Node.js v24.22.2
tests/new-unit-test.mjs exit 1 :: Node.js v24.22.2
tests/w9bb-hard-ask.mjs exit 0 :: w9bb-hard-ask: 7 checks, 0 failed
tests/w9bd-early-exit.mjs exit 0 :: w9bd-early-exit: 19 checks pass
tests/w9bf-reach-limits.mjs exit 0 :: w9bf-reach-limits: 35 checks pass
tests/w9bm-world-decided.mjs exit 0 :: w9bm-world-decided: 26 checks, 0 failed
tests/w9bs-bounded-runs.mjs exit 0 :: w9bs-bounded-runs: 20 checks pass
tests/w9bu-merge.mjs exit 0 :: w9bu-merge: 13 checks pass
tests/w9ac-compare-literals.mjs exit 0 :: w9ac-compare-literals: 22 checks pass
tests/w9aj-numeric-conversion.mjs exit 0 :: w9aj-numeric-conversion: 23 checks pass
```
- search-inputs: `AssertionError [ERR_ASSERTION]: search_boundary: check.mjs WITNESS, the certificate's witness from the
  search (PASS-bounded, null; ...)`: the same assertion fails on the shared head ecc30c5919 (pre-existing; this lane's
  tree passes the assertions before it, among them `search_nested_literals: two runs with the search byte-equal`).
- new-unit-test: the shared head 43f5e7c8ad's own file does not parse (`tests/new-unit-test.mjs:131 [new-reach, the
  record lists ... SyntaxError: Unexpected token '-'`, and line 134 `?? }`), on the head as here. The file as it was
  before the merge (ad50066cdb), run against the merged code: `new-unit-test: 65 checks, 0 failed`.
- A first version wrote `cpuMs` on every record: w9bd-early-exit `FAIL two runs equal`, w9ac-compare-literals and
  search-inputs' byte-equal assertion failed; `cpuMs` is now written only on a time stop, and the three pass.

## 3. Measurements

### CPU against wall on one unit (absent_number readMechanic, n 200, 2 s unit, search share 500 ms, nice 15, 3 runs each)

| tree | alone: search inputs tried | beside a 4-process hog (unpinned) |
|---|---|---|
| shared head ecc30c5919 (wall) | 68, 65, 57 | 28, 32, 38 |
| this lane (CPU) | 97, 95, 96 | 86, 88, 85 |

Idle, in-process, CPU clock: 100, 95, 96, 100. CPU time is not a count of work: a search that runs into its share
still stops at a slightly different input from run to run, and a hog sharing the core raises CPU time 20 to 28 %. The
CPU clock makes a unit whose work fits its share with about 1.3x margin independent of the load; the wall clock needed
a margin of the load itself (1.6x to 8x on the quick set).

### The sides, pinned to cores 30,31, alone and beside 4 spinning processes on the same cores (the hog stopped at 10 minutes)

| side (unit) | tree | hog | verdict | wall s | search stop, tried | world stop, tried | row sha (cpuMs and the clock field aside: equal within a tree) |
|---|---|---|---|---|---|---|---|
| three.js#35012~m2 (getUniformFromNode) | head ecc30c5919 | 0 | WITNESS | 81.7 | all reached by draws, 0 | divergence, 7 | a53ea983968d0e32 |
| | head | 4 | WITNESS | 655.2 | all reached by draws, 0 | divergence, 7 | a53ea983968d0e32 |
| | lane ad50066cdb | 0 | WITNESS | 80.0 | all reached by draws, 0 | divergence, 7 | fc25c396a4a8f3de |
| | lane | 4 | WITNESS | 660.2 | all reached by draws, 0 | divergence, 7 | fc25c396a4a8f3de |
| n8n#42117~h3 (FolderImporter.plan) | head | 0 | WITNESS | 110.0 | input bound, 30 | - | 45d4f604fa07500d |
| | head | 4 | WITNESS | 705.2 | input bound, 30 | - | 45d4f604fa07500d |
| | lane | 0 | WITNESS | 125.0 | input bound, 30 | - | 83757e4225b4c3d0 |
| | lane | 4 | WITNESS | 680.1 | input bound, 30 | - | 83757e4225b4c3d0 |

Byte-equal under the hog on this lane, and on the head too: neither unit's search comes near its 30 s share (the world
search's divergence at its 7th try, the search at its input bound of 30), so a 8x wall moves neither. The flip of
three.js#35012~m2 in quick-w9cl-2af5634965-1 (PASS-bounded, 999 s of wall for the side) did not reproduce for the unit
alone under this hog on either tree; the side as pr.mjs runs it (every unit of the file, 236 s CPU) was not run here.
The giant parent side was not run under the hog: a whole pr.mjs side takes 200+ s of CPU, at 4x to 8x pinned wall past
the brief's 10 minutes of hog per check. `scripts/side.py` in `/root/da-bench/w9cx/work` runs single units only. The
quick set below covers every side at the machine's own load.

### The quick set on this lane's head (`bash /root/runs/quick-branch.sh w9cx /root/lanes/w9cx-cpu-bounds/tree 4394ac79ac`, LIFT present, no other quick run live, 15:25-15:50, load 12-18)

```
quick-w9cx-4394ac79ac-1 exit 0: 4394ac79ac M rendered 19 of 20 (95.0 %), record 17 of 20, completed 17 of 20, wall 24.7 min
Raw: quick-w9cx-4394ac79ac-1 completed 17, record 17, rendered 19; quick-c8eb6a1eef-lead-1 completed 17, record 17, rendered 19. Outcome differs on the intersection: none.
$ python3 -I /root/runs/gate-decide.py /root/da-bench/lead-quick/hour/quick-w9cx-4394ac79ac-1 /root/da-bench/lead-quick/hour/quick-c8eb6a1eef-lead-1
MOVE: outcomes equal on the intersection, M precision 0.6333 vs base 0.6333, comment sets differ (9 neither)
```
- determinism (run.py a against b): 27 of 27 byte-equal.
- The 9 "neither" sides (svelte#18661, ~m2, ~m3; three.js#35012~m2; Checkmate#3257, ~m3; Checkmate#3185, ~m1, ~m2)
  are the same 9 the shared head's own run `quick-lead-statement-lines-43f5e7c8ad-1` lists against the base: the
  head's changes since c8eb6a1eef, not this lane's.
- Timeout-class: the 4 three.js#35267 sides, `a unit lean could not finish` (the `(module)` unit, lane B ASK, coverage
  `failed:timeout`: a per-call bound's `timeout`, not a spin-bound and not a stop of this lane's). The same sides time
  out in the base run c8eb6a1eef and in quick-w9cn-resolved-f2ddb887d4-1, and not in w9ci, w9cm, w9cr or the head's own
  run: they flap from run to run on trees without this lane. A per-call bound (`withTimeout`, wall x load factor) is the
  next clock to look at; this lane left it as a guard.

Per-side CPU against the base run (bar: within 1.1x):

| side | cpu a | cpu b | b/a cpu | wall a | wall b | b/a wall | load a | load b|
|---|---|---|---|---|---|---|---|---|
| bluewave-labs__Checkmate#3185~m1 | 11.1 | 8.4 | 0.76 | 14 | 6 | 0.43 | 42.4 | 17.8|
| bluewave-labs__Checkmate#3185~m2 | 11.2 | 8.4 | 0.75 | 13 | 6 | 0.46 | 44 | 17.9|
| bluewave-labs__Checkmate#3185~m3 | 23.1 | 19.2 | 0.83 | 23 | 12 | 0.52 | 44.5 | 17.7|
| bluewave-labs__Checkmate#3257~m1 | 13.0 | 6.8 | 0.52 | 14 | 4 | 0.29 | 44.5 | 16.8|
| bluewave-labs__Checkmate#3257~m2 | 13.9 | 8.8 | 0.63 | 19 | 6 | 0.32 | 45.4 | 16.8|
| bluewave-labs__Checkmate#3257~m3 | 22.7 | 17.4 | 0.77 | 43 | 10 | 0.23 | 53.6 | 17.7|
| bluewave-labs__Checkmate#3718~c1 | 39.4 | 33.2 | 0.84 | 29 | 22 | 0.76 | 26.3 | 17.6|
| bluewave-labs__Checkmate#3718~m1 | 33.9 | 28.7 | 0.85 | 25 | 18 | 0.72 | 28.9 | 16.7|
| bluewave-labs__Checkmate#3718~m2 | 33.7 | 27.8 | 0.82 | 25 | 18 | 0.72 | 29.4 | 16.5|
| bluewave-labs__Checkmate#3718~m3 | 36.3 | 28.6 | 0.79 | 40 | 18 | 0.45 | 40 | 17.4|
| facebook__react#37104~m1 | 231.1 | 227.0 | 0.98 | 205 | 166 | 0.81 | 36.4 | 15|
| facebook__react#37104~m2 | 262.2 | 263.2 | 1.00 | 232 | 195 | 0.84 | 38.2 | 13.3|
| facebook__react#37104~m3 | 263.9 | 274.6 | 1.04 | 230 | 202 | 0.88 | 38.9 | 16.6|
| mrdoob__three.js#35012~m2 | 211.8 | 186.3 | 0.88 | 180 | 124 | 0.69 | 41.9 | 16.4|
| mrdoob__three.js#35267~m1 | 210.1 | 163.8 | 0.78 | 291 | 135 | 0.46 | 54.3 | 12.7|
| mrdoob__three.js#35267~m2 | 207.5 | 169.3 | 0.82 | 283 | 141 | 0.50 | 54.3 | 15|
| mrdoob__three.js#35267~m3 | 218.0 | 172.4 | 0.79 | 290 | 142 | 0.49 | 62.1 | 16.8|
| sveltejs__svelte#18661~m1 | 75.2 | 59.7 | 0.79 | 61 | 37 | 0.61 | 40.5 | 16.3|
| sveltejs__svelte#18661~m2 | 71.3 | 61.2 | 0.86 | 60 | 38 | 0.63 | 40.2 | 15.9|
| sveltejs__svelte#18661~m3 | 78.2 | 62.5 | 0.80 | 81 | 38 | 0.47 | 43.9 | 17.2|

CPU 0.52x to 1.04x the base on every side: within the bar. The run's load was 12-18 against the base's 26-62.
