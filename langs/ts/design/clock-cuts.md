# The inputs a clock cut, kept in the row (lane m-hard-survivors, 21 Nov)

## Why

A row can read "same on the inputs tried" after a clock cut inputs on both sides. In a pair run, lane B skips an input
on which a side timed out (exec/run.mjs, the draw loop: `skipped`). Where both sides timed out, it decides the row on
the other inputs. The record keeps only `bound.skipped`, and the row's words never say it. Before changing what such a
row says, the count must be known on real pull requests.

## What is kept

No verdict, no word and no order of inputs changes.

- `observe` gives a timed-out observation a property that is not enumerable, `cutBy`, which names the bound that cut
  it. Because it is not enumerable, it never enters an observation's comparison or a record. The names:
  - `call`: the call bound, guardedCall, `env.timeoutStop`;
  - `call, starved`: the call bound, where the thread's CPU stayed under 0.9 of it;
  - `await`: the await bound, withTimeout, `worldDeadline.stop` set during this observation;
  - `await, unsettled`: a promise nothing settles;
  - `world deadline`: the world answered nothing past the call's bound;
  - `unknown`.
- The draw loop lists each input on which a side timed out. The unit's lane B record keeps
  `bound.clockCuts = { inputs, bothSides, oneSide, byBound, ran, first }`:
  - `ran` is the inputs the draws ran;
  - `byBound` counts the sides by bound;
  - `first` is up to five inputs, each `{ input, parent, candidate }`, with null for a side that did not time out.
- pr.mjs `save` copies it to the row's own key `clockCuts`.

## Not covered

- Inputs cut in the search, in the late searches and in the extra pairs. Only the draw loop's cuts are counted.
- A row that ends before the record is made, at a harness stop or an early return. That row has no key.

## Switch

LEAN_BREAK=clock-cuts: no key, as at 97c1a9fb3e.

## Test

tests/clock-cuts.mjs, pair tests/fixtures/clock-cuts/both-timeout: both sides spin on the drawn input 0.

## Second form (m-hard-ask, 22 Nov, from 20d227c51c)

- `bound.clockCuts` (the row's key) keeps beside its counts `cut`: every input a clock cut in the draws' order, its
  place (`input`), the bound on each side, null for a side that ran (at most 64, then `moreCut`); and `completedBoth`,
  the inputs both sides observed in full.
- A kill at lane B's bound: `clockCuts.killed = { bound, phase, input, side }`, on the spin-bound ASK row and on a row
  the draws kept (draws only, design/phase-keeps.md).
- A new unit's draws (exec/new-unit.mjs runNew): each input a clock cut, the candidate side alone (a stop by the call's
  wall guard under its CPU bound is `call, starved`), in the new unit's `bound.clockCuts`.
- The tests' injected cut: LEAN_TEST_CLOCK_CUT=<parent|candidate|both>:<input>[:<bound>] observes that side of that
  input as cut (a timed-out observation, its bound named), with no time spent and no call counted at its bound.
- Not kept: an input the load refused (its count is the new unit's `new:draws` refused, lane B's `bound.skipped`), the
  search's own stop (the reach words, design/reach-words.md).
- LEAN_BREAK=clock-cuts-all: the first form. tests/clock-cuts-injected.mjs: six checks, every one a count; `--break` red.

## Module units (m-hard-ask, 22 Nov)
The module unit's draws (exec/run.mjs runModuleUnit) keep the same record: each input one side or both timed out on, by side
and bound (`unknown` when the evaluation names none), the inputs run and the inputs completed on both sides. It is on the
bound before every return past the draws, and on a harness stop's ASK. On the reach run's records (rep3) 47 of the 75
PASS-bounded rows were module units with no record. tests/clock-cuts-module.mjs reads it by an injected cut.

## Input cost at the unit processor bound

On a CPU kill the existing clockCuts.killed.detail gives the phase, completed paired draws and search inputs, the current input and the costliest completed one. A module input has no positional arguments. Preparation can stop before any input exists. Size is the type and top-level length from the captured arguments, without string contents, keys or object traversal. CPU seconds refer to the worker; the parent watchdog supplies the last reading for the interrupted input. A statement span is the most recent available at a worker breadcrumb on that side. It is null if no span was transmitted before the kill. LEAN_BREAK=cpu-cut-inputs removes this detail. Regular verdicts and their evidence use the same rules with either setting.
