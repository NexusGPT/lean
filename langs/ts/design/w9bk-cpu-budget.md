# w9bk: pr.mjs's whole-run budgets count CPU time of its process group

Under a one-minute load of 100 to 160 on 32 cores the hourly count lost sides to time-outs: the count on 3e3ec12356
completed 60 of 75 bugs (8 bug sides and 3 parent PRs out of time: cline#13857, n8n#42038, node#66159). The per-unit
bounds already counted CPU time (lane bench-scoring, lane w9bb: `exec/run.mjs` `watchCpu`, `boundedChild`). pr.mjs's
whole-run budgets were still wall clocks, so the same work under load stopped earlier. Doubling the wall limits for one
run only moved a constant. A CPU budget does not stretch with load at all.

Every mechanism (`budget-clock-cpu`, `budget-clock-group-base`, `budget-clock-worker`, `budget-clock-report`) has a `LEAN_BREAK` name (tests/break.mjs) and a check in `tests/w9bk-cpu-budget.mjs`, red under its
break. Nothing changes without `LEAN_BUDGET_CLOCK=cpu` in the environment (the checker sets it), except the stop record's
new fields under a time budget (`budget-clock-report` below).

## Every clock found, and what it became

Whole-run clocks (they cut whole-run work):

| where | what it was | what it is |
|---|---|---|
| `pr.mjs` prWorker `started = performance.now()` and the check before each unit (`performance.now() - started >= timeBudget * 1000`) | `--time-budget`: wall seconds since the worker began | under `LEAN_BUDGET_CLOCK=cpu`: CPU seconds of pr.mjs's process group since pr.mjs began (`budget-clock-cpu`) |
| `pr.mjs` prReport `timeoutMs` (`taskMap.size x (unitSeconds + dafnySeconds + 30) + 60`, or `timeBudget + unitSeconds + dafnySeconds + 60`) and `ci/supervise.mjs` supervise's `setTimeout(... child.kill('SIGKILL'), timeoutMs)` | the worker's deadline: a wall timer that killed the worker process alone (its children kept running) | under the variable: the same seconds of the group's CPU, a far wall guard of FAR_GUARD (10) times, a stall guard, the worker's whole tree killed (`budget-clock-worker`) |
| `ci/supervise.mjs` `worker.json` `deadline` | the wall instant of the deadline | under the variable: `clock: 'cpu'`, `cpuSeconds`, `farWallDeadline`, `stallSeconds` |

No other clock in `pr.mjs`, `ci/supervise.mjs` or `exec/*.mjs` cuts whole-run work. The clocks below were read and
left alone. They bound one unit, one call or one child, or they only report a duration:

- `exec/run.mjs` runPair (`started`, `wallGuard`, `killAt`) and `boundedChild` (`wallAt`): the per-unit and per-runner
  bounds, already CPU-time with a far wall guard (w9bb). Untouched.
- `exec/run.mjs` `guardedCall` (`Date.now() - t0 > ms && cpuSpentMs(u0) > ms`), `withTimeout` and the drive loop's
  `IDLE_MS` (`wallAllowance`): per-call watchdogs, stretched by the measured contention. The stretch is capped at
  CONTENTION_CAP (3), or at the load factor up to FAR_GUARD where no baseline exists. The vm watchdog interrupts the
  call at `wallAllowance(ms)` of wall, and an interrupted call is a timeout whatever CPU it spent. This is the one wall
  clock the measured parents met: n8n#42038's `promotion-change.service.ts` `(module)` was PASS-bounded at idle and
  ASK `failed:timeout` (lane B: `input 0: parent timeout`) under a load of about 107 at nice 15. The module's
  evaluation, a large import graph loaded under the watchdog, ran out of stretched wall before it ran out of `ms` of
  CPU. The cause is read from the code path, not rerun at idle. It is per-call, so this lane leaves it alone. It is the
  next clock to generalise: on an interrupt whose CPU is under `ms`, run the input again on a fresh environment with a
  longer allowance, rather than stretching every call further (the cap exists because a spinning call allocates for
  its whole allowance).
- `exec/run.mjs` `extraDraws` (`first ??= Date.now()`, WITNESS_SHARE of the unit's seconds) and the input search's
  `searchMs` (`unitMs x REACH_CEILING - (Date.now() - unitStart)`): per-unit shares of wall time inside lane B. They are
  wall clocks, and under load they shorten the extra draws and the search of one unit (a verdict's breadth, not a
  whole-run cut). Named here for a later lane. Measured: three changed units of cline#13857 report a different first
  witness under a load of about 110 than at idle (the same verdict and coverage). The baseline's own lean, rerun at
  that load, gives the loaded witnesses (lane/w9bk-cpu-budget-result.md). Moving them to the worker's own thread CPU (`process.threadCpuUsage`)
  is the same change as this one, at the unit's scale.
- `exec/capped.mjs` spawnCollect's Dafny wall cap (3 x the time limit + 60 s, 2,220 s at Dafny's 720 s): the outer kill
  of a solver that ignores its own limit, never a verdict's bound.
- `check.mjs` `run(cmd, args, timeoutMs)` (`dafny --version`, 20 s), `pr.mjs` `dafny --version` (20 s), `solve/z3.mjs`
  `--version` (20 s), `solve/fp.mjs` (`(seconds + 15) x 1000` around one Z3 call): one call each.
- Durations only: `exec/new-census.mjs`, `exec/repr.mjs`, `typed.mjs`, `lower.mjs`, `check.mjs` timing, `census*.mjs`.

## The group's clock (`ci/group-clock.mjs`)

**The group.** It is the session pr.mjs leads (the checker starts pr.mjs with `start_new_session`). When pr.mjs leads no
session (a shell job), it is pr.mjs's process group. The ledger worker, lane B's workers, the runner children, Dafny and
Z3 stay in that session: lean starts none of them detached.

**From pr.mjs's start (`budget-clock-group-base`).** The clock counts from pr.mjs's start, not the group's. `groupOf`
records the CPU the group's other members already held when pr.mjs read it (`before`), and the clock leaves that out.
In a session pr.mjs leads that is 0. A pr.mjs sharing a process group with a driver is the case that needed it: the
driver's `cutime` holds every run it reaped before this one. A driver that replays the intake test's budget runs one after another
(`tests/fixtures/pr-intake/test.mjs`, lines 78-98) read 22 s of CPU before the first unit of its third run. With the baseline it read 5 s, the run's
own start. Mates that run beside pr.mjs from then on are counted, so the budget can only come out shorter, never longer.

**The reading.** On Linux, every `/proc/<pid>/stat` whose session (or group) id is the group's. Each process counts
`utime + stime` (all its threads) plus `cutime + cstime` (the children it has waited for, so a child that lived and died
between two readings is still counted). A process that has vanished since the last reading keeps its last reading,
unless the member that reaped it is still here and holds it in its `cutime`. A parent and child that vanish together
follow the parent: when the parent was reaped by a live member, the child was in the parent's `cutime`. Each process is
keyed by pid and start time, so a reused pid is a new process. The sum never goes backwards. Where `/proc` is absent:
`ps -A -o pid=,ppid=,pgid=,sess=,cputimes=` (procps), else `time=`. There a vanished process is its last reading (ps has
no reaped time). Where neither answers, the budget falls back to the wall clock and says so once on stderr. The group
is read at most once per `CPU_POLL_MS` (1 s). That constant and `FAR_GUARD` now live in `exec/cpu-bounds.mjs`, which
`exec/run.mjs` re-exports, so one constant serves both the unit bound and the run budget, and the supervisor does not
load the runner.

What is lost: an orphan (its parent died first, it was reaped outside the group) that vanishes keeps only its last
reading. That is up to one second of its CPU. A full /proc scan costs about 0.1 s at 870 processes under a load of 250.

## `budget-clock-cpu`: `--time-budget` is the group's CPU

`prWorker` reads `budgetClock('budget-clock-cpu', { group, startedMs })` before each unit, as it read the wall clock.
The group and pr.mjs's start instant (`performance.timeOrigin`) reach the worker through its options file (`_budget`).
On the CPU clock the stop reason names the clock and its readings: `time-budget (cpu 2412 s of 2700, wall 1950 s, load
131 on 32 cores)`. On the wall clock it stays `time-budget`. The budget is still checked before each unit, so a run ends
within its budget plus the unit in flight. That unit's own bound is CPU too.

**Measured idle ratio.** The group's CPU is higher than wall time even on an idle machine. Node's compiler and
collector threads, Dafny's .NET runtime and Z3 all run beside the main thread. The idle-time baseline
(s75-9873874f64-dab363-1) spent 706 s CPU in 458 s wall on cline#13857, 456 in 267 on n8n#42038 and 318 in 170 on
node#66159, ratios 1.5 to 1.9. So a budget number carried over from the wall clock buys less work at idle. The checker
picks the number. The note is for whoever sets it.

## `budget-clock-worker`: the worker's deadline

`supervise(dir, { ..., budget })` reads the same group every `CPU_POLL_MS` under the variable:

- past `timeoutMs` of the group's CPU: `worker-timeout (cpu N s of D, wall W s, load L on C cores)`;
- past FAR_GUARD x `timeoutMs` of wall (a group that burns no CPU and never ends): `worker-timeout by the far wall
  guard, 10 times the deadline (...)`;
- the group's CPU advanced by less than `STALL_CPU_S` (1 s) in `STALL_S` (600 s) of wall: `worker-stalled (cpu 0 s in
  600 s of wall, under 1 s; ...)`. No budget the group could reach would ever stop it.

Each stop kills the worker and every process under it (`exec/capped.mjs killTree`: SIGSTOP down the tree, then
SIGKILL). The wall timer killed the worker alone, and its runner and Dafny children ran on, orphaned. The outcome
(`worker-exit.json`) carries `clock`, `guard`, `reason`, `cpuSeconds`, `wallSeconds`, `load` and `cores`. A task the
stop left without a row is `failed:timeout` with that reason. On the wall clock the timer and its outcome are as before.

## `budget-clock-report`: the stop record names its clock

Under a `--time-budget` the report's `stop` carries `clock: 'cpu' | 'wall'`, `cpuSeconds` and `wallSeconds` since
pr.mjs began, `load` (one-minute) and `cores`. That holds for a run that stopped and for one that did not, so
`instruments_lean.timeout_kind` and hour.md can tell a CPU stop from a wall stop and read what a run spent. When the
supervisor stopped the worker, the report's `stop` is the supervisor's: `reason`, `clock`, `guard` and the readings.
Before, that stop was missing. Without a time budget the stop is unchanged (`{ reason, reached, total }`).

## Checks (`tests/w9bk-cpu-budget.mjs`)

Each pr.mjs and each supervised child runs in its own session, as the checker starts pr.mjs.

- spinning units under `LEAN_BUDGET_CLOCK=cpu --time-budget 8 --unit-seconds 4` run the first unit and stop with the
  cpu reason. The brief's `--time-budget 2` stops before any unit: pr.mjs's own start (two Node processes reading
  TypeScript) is about 3 s of CPU. With 8, the spinning unit is what spends the budget.
- the same without the variable stops by the wall clock (`time-budget`, clock `wall`);
- the group's clock counts an orphaned grandchild that spins 3 s and vanishes, and not the wall its group lived;
- a process that leads no session counts from its own start: not the 3 s its driver reaped before, but its own 3 s;
- a supervised child sleeping 4 s outlives a 2 s deadline. A spinning child, with a spinning child of its own, is
  killed at 2 s of CPU, its child with it. A sleeping child is stopped by the stall guard;
- the stop record carries the clock and its readings on both clocks;
- two runs of a calm change under the CPU clock are byte-equal on the rows as the checker reads them (its ROW_KEYS and
  its cleaning of the run's temporary paths), on the order and on the stop without the measured values.
