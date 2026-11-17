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

## Second step (2026-11-16 evening)
- **An inconclusive replay is named, and its witness is kept.** Checkmate 3975~c1: the control read the run's own
  earlier stop (input 9 had passed the allocation bound) as the replay's, so every replay looked inconclusive and the
  witness was lost. Each replay now starts with no stop of its own. An inconclusive control is listed in
  witnessControl.inconclusive (input, why), and its witness is kept with a note. Only a replay that differs drops a
  witness. On today's lean, 3975~c1 is WITNESS with a clean control.
- **The programs path (exec/programs.mjs).** The program that diverged, once reduced, is run twice more on fresh
  instances of both versions. A side whose two runs differ, or a divergence at another command, makes the programs
  stage ASK ("the same version differs from itself on program p"), and the draws then decide the unit. A replay that
  cannot run is named inconclusive. The witness carries `control`.
- **Tests** (tests/witness-control.mjs, now 4 checks):
  - after an earlier input's allocation stop, the control is clean (red at 2653462a1f);
  - a class method whose versions differ only by state the loads carry: the programs stage reads "differs from itself"
    and there is no WITNESS (red at 2653462a1f).
- **Still not covered:** the module unit path, races, environment programs, front-end renders.

- **The module unit path** (exec/run.mjs runModuleUnit): each witnessing input's evaluation is run twice more on each
  version. A version whose two evaluations differ is dropped as a witness; a replay that cannot run is named
  inconclusive and its witness kept. tests/witness-control.mjs check 5: a module whose versions differ only by state the
  loads carry gives ASK "differs from itself" (WITNESS before; red first). Still not covered: races, environment programs,
  front-end renders.

## Third step: a witness found through a drive (2026-11-17, batch 14)
- reach_instanceof keyActions was ASK on batch 13 ("harness: no witness held: every witnessing input ran no changed
  statement and could not be replayed"). Its one witness is a search input. The changed line, in the handed-out
  callback's concise body, ran inside the drive, but the reached record counted changed STATEMENTS only, and a concise
  arrow body holds none. The control then dropped the witness, which could not be replayed.
- **reach-changed-arms** (exec/search.mjs searchPlan changedArms, exec/run.mjs reachedOf): an outcome whose arm holds a
  changed line counts as reached at that line. This covers a concise arrow body, a conditional's arm, or a driven
  callback.
- **witness-keep-unreplayable** (exec/run.mjs, the control): only a replay that differs drops a witness. One that cannot
  be replayed is kept and marked unchecked, whatever its reached record.
- tests/witness-drive.mjs, 3 checks:
  - keyActions WITNESS;
  - its reached record names line 13;
  - with reach-changed-arms off the witness is still kept.
  --break (both switches off) fails all 3.

## The keep taken back (2026-11-17, the lead)
- platform_extends' label row gave a WITNESS born of load. The witness could not be replayed, so the control kept it,
  and the step cache served it to later runs.
- A witness that cannot be replayed AND whose reached record names no changed line is dropped again, as before
  960afe602e. reach-changed-arms stays, and keeps reach_instanceof green alone.
- The keep comes back as the rule only once search and world witnesses can be replayed. Until then it is opt-in:
  LEAN_WITNESS_KEEP_UNREPLAYABLE=1.

## Fourth step: search and world witnesses are replayed (2026-11-17)
- A search or world witness keeps what a replay needs in replayOf: the recipe from its draw, and for a world witness
  the world's answers as given. The control runs it again twice on each version (mountSides with that recipe and
  world, aside) and reads the same three outcomes as for a drawn input: clean, self-differs or inconclusive.
- "not replayable" remains only for a witness with no recipe kept.
- LEAN_BREAK=witness-replay-search: none is replayed, as before.
- tests/witness-replay-search.mjs: reach_instanceof's search witness reads clean (it read "not replayable" before).
- tests/witness-drive.mjs check 3: with reach-changed-arms off, the search witness is replayed, reads clean and is kept.
- Not built: a red-first fixture for a search witness whose world answer varies between two runs of the same version.
  Two attempts gave a drawn witness or no witness (logs 1702-1703).
