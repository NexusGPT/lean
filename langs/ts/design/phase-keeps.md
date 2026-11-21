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
- A later phase's run whose two sides differ withdraws the hold at once, before its replay (withdrawDraws in the input
  search's and the world search's run, and in keepSite for any kept site). The parent then holds nothing and a kill
  reads ASK, as before. A witness the later phase keeps is handed by the held-witness rule at the next stage.
- A phase that compares outside lane B's runs (the environment programs, program.mjs) cannot withdraw before it
  returns; its WITNESS returns at once, and a kill inside its own replay leaves the row marked draws only.
- So a kept row always says "draws only": the checker's word for it is the draws' word, a bounded PASS on the drawn
  inputs alone, never a full same over the phases the unit owes. A reader keys on bound.laterPhaseCut (or
  bound.held.drawsOnly).

## Checks
- tests/phase-keeps.mjs: (a) at a 9 s bound the world phase does not start and lane B keeps the draws' PASS-bounded;
  (b) with (a) off the world phase is cut and the row is the draws' PASS-bounded with bound.laterPhaseCut; a unit
  killed during its draws stays ASK spin-bound; a difference on the draws stays a WITNESS. `--break` fails (a) and (b).
