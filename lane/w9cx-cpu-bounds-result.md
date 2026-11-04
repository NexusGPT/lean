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
