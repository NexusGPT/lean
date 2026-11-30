# stage-cpu (lane h33-budget): a measuring aid, the CPU of a new unit by stage

## Why
A hard-set pull request of 65 units stops at its 4800 s CPU budget with 47 or 48 units reached, whatever its searches
are bounded to (share-search, taken back: the same 47 to 48 units). Its record holds no cost by stage, so where a
unit's time goes is not known. This aid measures it; no decision reads it.

## What it records (LEAN_MEASURE_SEARCH=1 only)
- exec/new-test.mjs stageClock is on under the aid (as under LEAN_UNIT_TRACE=1). Each stage is charged its own thread
  CPU (`phases`, exclusive: a stage inside another is not counted twice), and also its whole time with what runs
  inside it (`inclusive`). The re-observation is a stage of its own (`reobserve`), around the same function as before.
- exec/new-unit.mjs loadCandidate counts each load of the unit's module and its CPU (`loads`: count, ms), whatever stage
  made it.
- runNew adds the record `{ kind: 'new:stage-cpu', unit, phases, inclusive, loads, sumMs, threadMs, processMs }` to
  the unit's row: sumMs is the sum of the phases, threadMs the thread CPU since the unit's start, processMs the
  child's process CPU over the same span (other threads too).
- pr.mjs adds the sum over the run's records to its stop (`stop.stageCpu`).
Without the aid nothing changes: no record (a CPU reading in a record breaks two runs' byte-equality).

## Proof
tests/stage-cpu.mjs: a pull request of two new units under the aid. Every unit's row holds the record, its phases sum
to its thread CPU (within 1 %), the loads are counted, and the run's stop holds the sum. Without the aid
(--break: LEAN_MEASURE_SEARCH unset) no record. Measured, the unit with the costly search (ms): search 24921,
test-check 12813, mutants 5980, survivor-search 42124 (confirm 9130 inside it), loads 1044 in 2660, sum 86376, thread
86377, process 90212.
