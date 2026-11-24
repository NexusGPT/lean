# same-keys: every bounded pass says what it rests on, module units included

## What was wrong

A bounded pass is "no difference on the inputs drawn". Two keys say what those inputs were: `clockCuts` (the inputs a clock
cut on a side, design/clock-cuts.md) and `reach.completing` (the inputs that complete the changed statements,
design/completing-floor.md). A count of the lead's on one stored run (lean 9690d4aa67, 47 pull requests): of the bounded
passes of named units 27 carried clockCuts and 8 did not; of 84 module units none did; no typed pass did.

## What exists at aa68a47663 (stand-ins, read from the code and from runs)

- Module units: exec/run.mjs (the module unit's draw loop, `moduleCuts`) sets `bound.clockCuts` for them; it is not in
  candidate 39 (9690d4aa67 holds no `moduleCuts`; accca69ab1 and aa68a47663 do). A module stand-in's row carries it
  there (inputs 0, ran 30, completedBoth 30). It had no K: the behaviour record names changed statements of named units.
- Named units: `bound.clockCuts` is set once, after the draws (exec/run.mjs, the draw loop's end). The bounded PASS rows built
  without that line are the rows of a run ended by the unit's bound: the draws-only row (a later phase cut:
  `held.drawsOnly`, built from the held record, which carried no clockCuts) and the draws-cut row (`held.partial`).
  Both took only `{ killed: { bound, phase, input, side } }` from the kill: the key was there, with no counts (a stand-in
  of tests/phase-keeps.mjs, stop-at:world: `clockCuts = { killed }`, no `inputs`, no `ran`). Earlier lean versions kept not
  even that (the 8 of 35 are UNVERIFIED as to path: the stored run's lean is not at hand).
- PASS-typed rows draw nothing (the emitted JavaScript is compared, or the types): no clockCuts and no K, rightly.

## What changes

- The held draws-only record and the held partial record carry the draws' own `clockCutsRecord` (the inputs cut, the inputs
  ran, completedBoth); the kill's record joins it, never replaces it.
- reach-row.mjs `sameKeys(row)`, called after reachRule for every row: a row that is still PASS-bounded and has no
  clockCuts with counts gets `clockCuts: { recorded: false, why }` (words: covered by the enclosing unit; lane B kept no
  bound; no count of the cuts); a module unit gets `reach.completing = { min: completedBoth, drawn: ran, of: 'module
  evaluations both sides observed in full' }` (a module is evaluated whole per input: its K is the evaluations observed in
  full on both sides; the completing floor does not read it: `of` marks it); any other row without a K gets
  `completingWhy` (covered by; no reach record; no behaviour record). No verdict changes.
- LEAN_BREAK=same-keys: as before.

## Test

tests/same-keys.mjs (suite row, and `--break` red); pair same_keys (a module unit and a named unit, both PASS-bounded).

## Later (design/module-statement-count.md)

A module unit whose changed statements carry per-statement counts (reach.statements) takes its K from them (the smallest count, no "of" key; the completing floor reads it). The whole-load count above stays the fallback where no statement count exists.
