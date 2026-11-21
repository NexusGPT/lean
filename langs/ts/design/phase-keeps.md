# phase-keeps: a later phase never costs an earlier phase its result (m-hard-ask, 2026-11-21)

## What was lost
- With the fair unit share (pr.mjs fairUnitSeconds) a heavy unit gets about 20 s where the old lean gave 120 s. Six
  units of node#66154 (machine 3, lean 23c) were killed by lane B's CPU bound in the world phase ("the worker was
  killed at world (input 0..2)"), after their draws had run to the end. Each row read ASK spin-bound: the draws'
  verdict was lost to a later, optional phase.
- The world phase without a witness had no fit test and ran its quarter of the unit (worldMs) whatever was left: only
  past a witness was it held to what is left of REACH_CEILING (shareFits, Math.min with worldLeft).

## (a) the world phase is held to what is left of the bound
- exec/run.mjs: the world phase starts only when what is left of REACH_CEILING holds two runs of the costliest draw
  (worldFits: the fit past a witness, now for every unit), and its clock is Math.min(worldMs, worldLeft) for every unit.
- A world phase this stops before it starts is named: bound.world = { tried: 0, stop: "not started: the unit's bound
  leaves k s of CPU before its ceiling, under two runs of the costliest draw (d s each)" }.
- A unit with time for both phases is unchanged: worldLeft is above worldMs and the fit holds.
- LEAN_BREAK=phase-keeps-world: without a witness the world phase starts whatever is left and runs its quarter.

## (b) the draws' verdict is handed before the later phases start
- When the draws are complete and found no difference, the worker hands the parent (onHeld, as held-witness does) the
  draws' own verdict before any later phase: a PASS-bounded with drawsOnly, bound.held.drawsOnly, the draws' reach
  record (bound.search, stop "draws only: the phases past the draws did not finish") and the records compared on the
  draws (bound.behaviour, the agreement reason).
- When lane B's bound kills the worker after that, runPair's killAt ends the unit with the held verdict. Its reason
  begins "draws only: the later phase <phase> did not finish (...)". bound.laterPhaseCut gives { phase, input, bound,
  unitSeconds, cpuSeconds, wallSeconds, words } (the phase and input from the worker's last crumb, the bound's words).
- How the parent knows the draws were complete: the hold is sent only at that point, so a worker killed during its draws
  has handed nothing and its row is ASK spin-bound, as before.
- Not held (the row stays as before): a draw that differs (the WITNESS hold of held-witness covers it), a harness stop,
  a load that differs, an unloadable module, a rendered unit, every input stopped at a guard.
- LEAN_BREAK=phase-keeps: nothing is held; a kill past the draws reads ASK spin-bound.

## A same-on-inputs is never kept over a difference a later phase found
- A later phase's run whose two sides differ withdraws the hold at once, before its replay: withdrawDraws in the input
  search's and the world search's run, and in keepSite for any kept site. The parent then holds nothing, and a kill
  reads ASK, as before. A witness the later phase keeps is handed by the held-witness rule at the next stage.
- The environment programs and the races (exec/program.mjs) withdraw through rt.onDiffer at each divergence, before
  fast-check's shrinking and the replay. A program that finds a difference reruns many programs before it returns. A kill
  in that window, before the withdrawal was built, left "draws only" over a difference a program had found: a hidden
  difference. Measured on the withdrawal pair at seed 7: no lane B run differs (its trace has no run with status diff),
  a program does, and the kill lands in the programs phase.
- A difference that is not confirmed later (the replay differs) has withdrawn the hold all the same: the row reads ASK
  at a kill, the conservative side.
- LEAN_BREAK=phase-keeps-withdraw: no withdrawal; a kill before the replay reads draws only.

## The checker's reading of such a row
- The keys: bound.laterPhaseCut (present only on a kept draws-only row: phase, input, bound, unitSeconds, cpuSeconds,
  wallSeconds, words) and bound.held.drawsOnly === true. The reason starts "draws only: the later phase <phase> did not
  finish".
- The word: "same on the drawn inputs; a later search did not finish". It is never counted as a full same: it is lane
  B's bounded PASS on the draws alone, without the input search, the world search, the late phase or the programs the
  unit owed. The reach rule (reach-row.mjs) still applies to it: its reach record is the draws'.

## Checks
- tests/phase-keeps.mjs, six checks, none depending on a number of seconds fitting. The worker is ended by the test's
  injected stop, exec/run.mjs LEAN_PHASE_KEEPS_TEST (off unless set): `stop-at:<phase>` (the parent's killAt at the first
  crumb of that phase, as lane B's bound ends it), `stop-after-difference` (killAt once a later phase saw the two sides
  differ: the worker tells it as crumb.seen, after the withdrawal), `no-bound` (the parent never ends the worker).
  1. (a) no-bound, 6 s: the draws leave less than two runs of their costliest draw below REACH_CEILING, a ratio a busy
     machine does not change (it slows every draw alike), so the world phase does not start and lane B keeps the draws'
     PASS-bounded;
  2. (b) stop-at:world: the draws' PASS-bounded, draws only, bound.laterPhaseCut.phase world;
  3. stop-at:lane B: ASK spin-bound, as before;
  4. a difference on the draws: WITNESS;
  5. and 6. stop-after-difference on the withdrawal pair at seed 4 (the input search differs) and seed 7 (a program
     differs): ASK, never draws only.
- `--break` (all three switches) or `--break=<switch>` (one) fails. tests/run.mjs runs the test and one --break row per
  switch (phase-keeps-world-break, phase-keeps-break, phase-keeps-withdraw-break); tests/break.mjs registers the three.

## Why the first form of the test failed on a busy machine (the test, not the mechanism)
- The first form placed each kill by seconds: draws of about 8.4 s of CPU under a 9 s bound. With the core's other
  hyperthread busy (the suite at JOBS 31, or one spinner on the sibling of the test's core) the same draws cost more CPU
  than the bound (the kill words name no stretch: the measured contention stayed 1), and the worker was killed in its draws (lane B,
  input 10): ASK, the answer lean owes a unit killed before its draws are complete. The seed-4 withdrawal check's kill
  landed in the search before its run differed: draws only, the answer owed when no difference was seen. Each answer is
  the mechanism's right answer for where the kill landed; the test expected another phase.
