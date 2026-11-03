# w9bk cpu-budget: result

Lean 9168ebf6b2 plus this lane (branch `lane/w9bk-cpu-budget`). Design note: `langs/ts/design/w9bk-cpu-budget.md`
(every clock found, and what each one became). Every run here was at `nice -n 15`, with `LEAN_Z3=/opt/dafny/z3/bin/z3-4.12.1
LC_ALL=en_US.UTF-8 LEAN_WORKER_HEAP_MB=6144`, at the machine's load (one-minute 84 to 250 on 32 cores), one at a time.

## What changed

- `ci/group-clock.mjs` (new): the CPU seconds of pr.mjs's process group. The group is the session pr.mjs leads, else its
  process group. It reads `/proc/<pid>/stat` utime+stime plus cutime+cstime, keeps vanished processes, and falls back
  to `ps` where `/proc` is absent. It reads at most once per `CPU_POLL_MS`, and counts from pr.mjs's own start.
- `pr.mjs`: under `LEAN_BUDGET_CLOCK=cpu`, `--time-budget` is that clock. The stop reason names it: `time-budget (cpu N s
  of B, wall W s, load L on C cores)`. Under a time budget the stop record carries `clock`, `cpuSeconds`, `wallSeconds`,
  `load` and `cores`. A worker the supervisor stopped gets a stop record of its own.
- `ci/supervise.mjs`: under the variable, the worker's deadline is the same clock, with a far wall guard (FAR_GUARD x),
  a stall guard (under 1 s of CPU in 600 s of wall) and a kill of the worker's whole tree. The outcome names the guard.
- `exec/cpu-bounds.mjs` (new): `CPU_POLL_MS` and `FAR_GUARD`, which `exec/run.mjs` re-exports, so one constant serves
  both the unit bound and the run budget.
- Without the variable the wall clock stays. The only other change is the stop record's new fields under a time budget.

Mechanisms (each behind `LEAN_BREAK`, registered in `tests/break.mjs`, red under its break):
`budget-clock-cpu`, `budget-clock-group-base`, `budget-clock-worker`, `budget-clock-report`.

`budget-clock-group-base` was not in the brief. It came from a measurement: a pr.mjs sharing its process group with a
driver counted the driver's earlier reaped runs (22 s of CPU before its first unit). See the design note.

## Validators (verbatim)

`node tests/w9bk-cpu-budget.mjs`:

```
| budget-clock-cpu | a run of spinning units under --time-budget 8 --unit-seconds 4 runs the first and stops on its group's CPU, the reason naming the clock | exit 0, 186 s of wall; stop {"reason":"time-budget (cpu 28 s of 8, wall 184 s, load 219 on 32 cores)","reached":1,"total":3,"clock":"cpu","cpuSeconds":28,"wallSeconds":185,"load":218.7,"cores":32} | PASS |
| (no break) | the same run without LEAN_BUDGET_CLOCK stops by the wall clock, as before | exit 0; stop {"reason":"time-budget","reached":0,"total":3,"clock":"wall","cpuSeconds":3,"wallSeconds":29,"load":217.3,"cores":32} | PASS |
| budget-clock-cpu | the group's clock counts an orphaned grandchild that spins 3 s and vanishes, not the wall its group lived | clock cpu: past 2 s true, past 27 s (its wall less 2) false; {"clock":"cpu","cpuSeconds":4,"wallSeconds":29,"load":216,"cores":32} | PASS |
| budget-clock-group-base | a process that leads no session counts its group from its own start: not the 3 s its driver reaped before, but its own 3 s | group {"by":"pgrp","id":1511705,"before":3.07}: past 2 s at its start false, after its own 3 s true; {"clock":"cpu","cpuSeconds":3,"wallSeconds":6,"load":193.7,"cores":32} | PASS |
| budget-clock-worker | a supervised child that sleeps 4 s burning no CPU outlives a deadline of 2 s | worker exit {"state":"incomplete-artifact","exit":0,"signal":null} | PASS |
| budget-clock-worker | a supervised child that spins (with a spinning child of its own) is killed at 2 s of the group's CPU, its child with it | worker exit {"state":"timeout","exit":null,"signal":"SIGKILL","clock":"cpu","guard":"cpu","reason":"worker-timeout (cpu 3 s of 2, wall 5 s, load 179 on 32 cores)","cpuSeconds":3,"wallSeconds":5,"load":178.6,"cores":32}; its spinning child killed; 6 s of wall | PASS |
| budget-clock-worker | a supervised child that sleeps on is stopped by the stall guard (3 s here), not by its deadline | worker exit {"state":"timeout","exit":null,"signal":"SIGKILL","clock":"cpu","guard":"stall","reason":"worker-stalled (cpu 0 s in 3 s of wall, under 1 s; cpu 0 s of 100, wall 3 s, load 172 on 32 cores)","cpuSeconds":0,"wallSeconds":3,"load":172.1,"cores":32}; 4 s of wall | PASS |
| budget-clock-report | the stop record carries the clock, the CPU and wall seconds, the load and the cores | cpu run {"reason":"time-budget (cpu 21 s of 8, wall 42 s, load 128 on 32 cores)","reached":1,"total":3,"clock":"cpu","cpuSeconds":21,"wallSeconds":42,"load":128.4,"cores":32}; wall run {"reason":"time-budget","reached":1,"total":2,"clock":"wall","cpuSeconds":13,"wallSeconds":19,"load":117.4,"cores":32} | PASS |
| (no break) | two runs of a calm change under the CPU clock are byte-equal but for the measured seconds and load | byte-equal; verdicts d PASS-proved, e WITNESS; stop {"reason":"none","reached":2,"total":2,"clock":"cpu","cpuSeconds":19,"wallSeconds":30,"load":106.1,"cores":32} | PASS |
w9bk-cpu-budget: 9 checks, 0 failed
```

`node tests/w9bk-cpu-budget.mjs --break`:

```
| budget-clock-cpu | a run of spinning units under --time-budget 8 --unit-seconds 4 runs the first and stops on its group's CPU, the reason naming the clock | LEAN_BREAK=budget-clock-cpu: exit 0, 17 s of wall; stop {"reason":"time-budget","reached":0,"total":3,"clock":"wall","cpuSeconds":3,"wallSeconds":16,"load":116,"cores":32} | RED as it must be |
| budget-clock-cpu | the group's clock counts an orphaned grandchild that spins 3 s and vanishes, not the wall its group lived | LEAN_BREAK=budget-clock-cpu: clock wall: past 2 s true, past 12 s (its wall less 2) true; {"clock":"wall","cpuSeconds":0,"wallSeconds":14,"load":121.8,"cores":32} | RED as it must be |
| budget-clock-group-base | a process that leads no session counts its group from its own start: not the 3 s its driver reaped before, but its own 3 s | LEAN_BREAK=budget-clock-group-base: group {"by":"pgrp","id":1598080,"before":0}: past 2 s at its start true, after its own 3 s true; {"clock":"cpu","cpuSeconds":6,"wallSeconds":25,"load":132.6,"cores":32} | RED as it must be |
| budget-clock-worker | a supervised child that sleeps 4 s burning no CPU outlives a deadline of 2 s | LEAN_BREAK=budget-clock-worker: worker exit {"state":"timeout","exit":null,"signal":"SIGKILL"} | RED as it must be |
| budget-clock-worker | a supervised child that spins (with a spinning child of its own) is killed at 2 s of the group's CPU, its child with it | LEAN_BREAK=budget-clock-worker: worker exit {"state":"timeout","exit":null,"signal":"SIGKILL"}; its spinning child left running; 3 s of wall | RED as it must be |
| budget-clock-worker | a supervised child that sleeps on is stopped by the stall guard (3 s here), not by its deadline | LEAN_BREAK=budget-clock-worker: worker exit {"state":"incomplete-artifact","exit":0,"signal":null}; 24 s of wall | RED as it must be |
| budget-clock-report | the stop record carries the clock, the CPU and wall seconds, the load and the cores | LEAN_BREAK=budget-clock-report: cpu run {"reason":"time-budget (cpu 31 s of 8, wall 179 s, load 126 on 32 cores)","reached":1,"total":3}; wall run {"reason":"time-budget","reached":0,"total":2} | RED as it must be |
w9bk-cpu-budget --break: 7 checks, 0 failed
```

(`--break` runs only the mechanism rows. "0 failed" means every mechanism went red.) The red-first run before the
wiring, with the clock module present but nothing reading it, was `w9bk-cpu-budget: 8 checks, 7 failed`. The one check
that passed was the grandchild clock check, which tests the module itself.

The other validators, each line verbatim (exit codes in parentheses):

```
w9bb-hard-ask: 7 checks, 1 failed          (exit 1; run 1, load ~110)
w9bb-hard-ask: 7 checks, 1 failed          (exit 1; run 2, load 111)
w9bb-hard-ask: 7 checks, 0 failed          (exit 0; run 3, load 136)
w9l-bounded-and-moves: 26 checks pass      (exit 0)
new-unit-test: 38 checks, 0 failed         (exit 0)
ok   new_unit_facts: 30 checks, 0 failed / the pair is green   (tests/w9k-new-code.mjs, exit 0)
w9ab-world-calls: 3 checks, 0 failed       (exit 0)
w9ac-compare-literals: 22 checks pass      (exit 0)
w9aj-numeric-conversion: 23 checks pass    (exit 0)
PASS                                       (tests/w9aq-lint-flush.mjs, exit 0)
FAIL step signature {"id":"block_x","ins":["World","U"],"out":"(World, Option<int>, U)"}   (tests/opaque-unit.mjs --break, exit 1 as required)
```

No `tests/w9bg*.mjs` or `tests/w9a[lmsu]*.mjs` file exists at this head. w9bg's checks are in `tests/new-unit-test.mjs`
(38 checks, above).

**w9bb's one failure is a load flake in `w9bb-runner-bound`.** It failed in runs 1 and 2: `spinning child: runner-bound:
the candidate runner passed its far wall-clock guard (10 times the CPU-time) bound of 10 s ... after 10 s of wall time
and 1 s of CPU time`. A nice-15 spinner with a 1 s CPU bound got under 1 s of CPU in its 10 s far guard. The base
commit 9168ebf6b2 passed it once at load 91 (`... passed its CPU-time bound of 1 s ... after 2 s of wall time`). This
tree passed it in run 3 at load 136 (`after 4 s of wall time`). The only change this lane made in that path is where
`CPU_POLL_MS` and `FAR_GUARD` are defined, with the same values.

**The intake test (`tests/fixtures/pr-intake/test.mjs`) fails on this host at its line 51, on the base commit too.**
Its preview audit rejects the `z3 --version` spawn that `checkPin` makes for every pr.mjs run (`Error: Preview started a
lane: spawnSync /opt/dafny/z3/bin/z3-4.12.1`). So its budget assertions (lines 78-98) never run. I ran them on their own
(`/root/lanes/w9bk-cpu-budget/hook/intake-budgets.mjs`), on both clocks: `intake budgets: ok` (wall: `time-budget`,
`unit-budget` at 2; cpu: `time-budget (cpu 5 s of 1, wall 31 s, load 172 on 32 cores)`, `unit-budget` at 2; with no
budget the stop stays `{ reason: 'none', reached: 5, total: 5 }`). A preview under `--time-budget 0` started no process
but git and the pin's z3, on both clocks. `ci/supervise.test.mjs`: 1 pass, 0 fail.

## The three parents (measured)

The checker's own command (`instruments_lean.run_pr`: `--n 30 --dafny-seconds 30 --fresh --units <the baseline's units>`,
heap 12288 MB, a session of its own) plus `LEAN_BUDGET_CLOCK=cpu --time-budget 2700`, at nice 15, one at a time. CPU is
`RUSAGE_CHILDREN`, as the checker's `run_group` reads it. The report's own `stop.cpuSeconds` (the group clock) is in
brackets. Rows are compared with the idle-time baseline `/root/da-bench/hour/s75-9873874f64-dab363-1/records/pr/lean/<sid>.json`
(lean 9873874f64) on verdict, coverage and the first witness (input, field, both sides' outcomes), keyed by (file, unit,
caller). Driver: `/root/lanes/w9bk-cpu-budget/measure.py`, `compare.py`.

| parent | completed | stop | CPU s (group) | wall s | load | baseline (idle) CPU / wall, stop | rows equal |
|---|---|---|---|---|---|---|---|
| node#66159 | yes, 30 of 30 | none | 343.2 (343) | 1630.7 | 187 → 104 | 317.6 / 170.1, none | yes: 4 of 4 |
| n8n#42038 | yes, 24 of 24 | none | 689.5 (688) | 3448.6 | 107 → 107 | 455.5 / 266.8, none | 34 of 35: one differs (below) |
| cline#13857 | yes, 34 of 34 | none | 1233.3 (1232) | 3503.0 | 132 → 84 | 706.4 / 458.1, **time-budget at 29 of 34** | 35 equal; 5 differ only by the baseline's stop; 3 witnesses differ (below) |

None stopped on the budget. The group clock agrees with the kernel's own account of the session to within 1.5 s on all
three.

**n8n#42038, `packages/cli/src/modules/promotions.ee/promotion-change.service.ts` `(module)`**: PASS-bounded in the
baseline, ASK `failed:timeout` here (lane B: `input 0: parent timeout`). That is the per-call watchdog `exec/run.mjs`
`guardedCall`. Its vm timeout interrupts the module's evaluation at `wallAllowance(2000 ms)`, a stretch capped at
CONTENTION_CAP 3, or at the load factor where no baseline exists. An interrupted call is a timeout whatever CPU it
spent. This parent's module loads a large import graph, and under load 107 at nice 15 it ran out of stretched wall
first. The cause is read from the code path, not rerun at idle. It is a per-call wall bound, not a whole-run one, so this
lane leaves it alone. It is named in the design note as the next clock to generalise.

**cline#13857.** The baseline stopped on its wall budget at unit 30 of 34. The five caller rows it skipped
(`skipped:budget`) ran here. `handleApprovalRequested` and `storePendingApproval` are WITNESS (checked). `forwardEvent`,
`subscribeToInnerSession` and `subscribeToInnerSession/connection.client.subscribe()#0` found no caller witness and are
omitted from the report, as lean omits such a caller row. Three changed units keep their verdict (WITNESS) and coverage
(`refused:key-order`, `refused:promise-all-order`, `refused:type-assertion`) but their first witness differs:

- `CloudSessionManager.ensureAttached`: same input; the candidate's throw differs (`CloudSessionError ...
  session_not_found` vs `Error: Cloud session connection was disposed`); 5 witness sites both.
- `CloudSessionManager.ensureConnection`: input `["", {createInner: true}]` vs `["code-cloud-sidecar", {createInner:
  false}]`, field outcome vs receiver; witness sites 6 vs 8.
- `CloudSessionManager.performTransportRehydration`: input `["", arg1]` vs `["error", arg1]`, field outcome vs
  receiver; witness sites 6 vs 4.

This lane cannot change a row a run reaches. The clock decides only whether a unit runs, and a unit that runs is
computed by the same per-unit code. To name the cause of the three, I reran those three units (`--units`, 11 tasks with
their callers) on **the baseline's own lean 9873874f64**, with `LC_ALL=C` as the checker runs it and the wall clock,
at today's load (107 → 137; 549 s CPU, 1354.5 s wall). All three gave **exactly the witnesses of this lane's run, not
the idle baseline's** (the same input, field and outcomes, as the comparison script reads them). So the difference is
not lean's 42 commits since 9873874f64, not the locale, and not this lane: the first witness of these units depends on
the machine's load. The likely carriers are the wall-clock shares inside one unit's lane B, `exec/run.mjs` `extraDraws`
(WITNESS_SHARE of the unit's seconds, `Date.now()`) and the input search's `searchMs` (`unitMs x REACH_CEILING -
(Date.now() - unitStart)`). With less CPU per wall second they search less before the first witness is chosen. They are
listed in the design note as per-unit clocks for a later lane. The verdicts and coverages of all three are unchanged.

Rows equal to the baseline, then: node#66159 yes (4 of 4). n8n#42038 no: one row, the per-call watchdog under load.
cline#13857: every row the baseline reached keeps its verdict and coverage; three first witnesses differ by load (shown
above with the baseline's own lean); five caller rows the baseline never reached now ran.
