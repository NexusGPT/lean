# Where a run's processor time goes (lane m-hard-survivors-unit-bound, build 1: the accounting)

**Why.** A pull request of more units than its run budget holds loses whole files, and the stored rows said nothing of
where a unit's time went: no per-unit CPU, no phase times, no order (the lead, 23 Nov). The accounting writes them, read
from the clocks the run already uses, and no decision reads them.

**The keys** (all named `timing` or `cpuSeconds`, the names the tests that compare two runs mask as run-local):
- the row's `timing`: `order` (the unit's place in the run's order), `startedSeconds` (since the units began),
  `wallSeconds`, `boundSeconds` (lane B's CPU bound for the unit, its allowance), `readingTypes` (lane B's worker's
  reading of the project's types, from certificate.timing.readingsB), `coldLoad` (where lane B kept one), `laneB` (the
  worker's thread CPU per step name: `start`, `inputs`, `lane B` = the draws, `observed`, `search`, `world`,
  `environment programs`, `races`, `sequences`, `module`, `finite`, `hunk sequences`, `unreached turns`; a killed
  worker's from its last crumb, the rest of its sampled CPU named `<phase> (to the end)`), `laneBWorker` (the worker's
  CPU as the parent sampled it), `laneBWorkerOwn` (the worker's own CPU for the unit, process.cpuUsage), `lanes` (the
  CPU of each lane key run synchronously: `translate`, `theorem`, `localEqual`, `correspondence`: this process's own
  and its waited children's);
- the certificate's `cpuSeconds`: those lane keys and `laneBPhaseSeconds`, `laneBWorkerCpuSeconds`,
  `laneBWorkerOwnCpuSeconds`, `laneBUnitSeconds` (runPair's timing sink, never lane B's own record: two runs of
  exec/run.mjs stay byte-equal);
- the report's `timing.phaseSeconds`, beside the stop record (not in it: tests/draws-pass.mjs compares two runs' stops):
  `run` (this process's own CPU per pr.mjs phase: `lint`, `changed-files`, `typed`, `callers`, `unit-key`, `units`, …),
  `units` (the sums of the rows' keys), `mainOwnCpuSeconds`, `childrenCpuSeconds` (its waited children: exact),
  `laneBWorkersCpuSeconds`, `otherChildrenCpuSeconds` (the solver, the translators, the typed reading's child: the
  children less the lane B workers), `groupCpuSeconds` (a group clock sampled at each unit's end).

**What it cannot split.** A lane awaited while other units run (lane B's call, Dafny, the counterexample) is not timed by
CPU per unit: its window holds the children other units reaped meanwhile. Their sum is the run's `otherChildrenCpuSeconds`.

**Switch.** `LEAN_BREAK=phase-seconds`: none of it.
