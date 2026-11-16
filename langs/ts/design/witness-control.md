# witness-control (lane m-speed, 2026-11-16)

## What it fixes
A WITNESS must be a difference of the change. A difference of the harness was taken as one:
- state the loads carry, so the candidate (loaded after the parent) saw other values;
- a value read a different number of times per load.
nodejs#66159~h1 and ~h3 under the per-context guard chain had the same witness at a line neither mutant changes. In the
345 run b10-152746, 26 of 257 WITNESS rows had a witnessing input that ran no changed line, and 45 rows cannot tell
(their witness has no `reached` record).

## The rule (exec/run.mjs, before the drawn path's WITNESS)
- Each kept witness of a drawn input is replayed twice on the same versions. Each side runs on a fresh environment as
  the draws mount it (aside: no fact recorded).
- A side whose two replays differ differs from itself on that input. The witness is dropped.
- A witness whose input ran no changed statement is kept only when its control is clean. Its row says so in
  `note`.
- Three clean witnesses that ran a changed line are enough. Later witnesses keep their place, marked `unchecked`.
- With no witness left, the unit is ASK: "harness: the same version differs from itself on input i (the parent ...):
  not a witness".
- bound.witnessControl gives the counts: witnesses, held, selfDiffers (with input and sides), noChangedLine, and
  unchecked.

## Not covered
- The witnesses of other paths: programs, races, environment programs, front-end renders, and the module unit path.
- A witness from search or world inputs (not a drawn index). It is marked `not replayable`, and dropped only when it ran
  no changed line.

## Switch and test
- LEAN_BREAK=witness-control: every difference is a witness, as before.
- tests/witness-control.mjs:
  - two versions that do the same, apart from a count kept on the host's Array, give ASK "the same version differs
    from itself";
  - a real change gives WITNESS with a clean control;
  - --break fails both.
