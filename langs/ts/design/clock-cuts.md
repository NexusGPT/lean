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
