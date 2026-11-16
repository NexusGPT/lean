# held-witness and gate-costliest (lane m-speed, 2026-11-16, board L-race 4261eb81)

## What was lost
- n8n#42349~h2 holds its witness after draw 5, at about 65-75 s of a 120 s unit. Input 5 alone costs about 56 s of CPU.
- The world search past the witness then started. Its gate allowed two AVERAGE draws, about 5 s, and its first try
  from input 5 cost about 60 s. Lane B passed its 120 s bound, the parent killed the worker, and the unit read ASK.
- So the witness the worker held was lost. b12 is faster overall, so its draws end sooner and the gate opened more
  often: ASK 10 times in 11 against about 1 time in 3 on b11. The proof run at --unit-seconds 300 is WITNESS on both
  trees.

## held-witness: a held result is never lost to a later optional stage
- Before each optional stage past a witness, exec/run.mjs hands the parent the result it holds (onHeld, worker.mjs
  sends {held}). The stages covered: the input search past the witness, the world search past the witness, and the
  witness control.
- When lane B's bound kills the worker after that (runPair killAt), the unit ends with the held result.
  bound.held.before names the stage, and bound.stoppedPastWitness gives the bound's words.
- A held witness that the control has not checked yet says so: control "not run: the unit's bound stopped the run
  first".
- Not covered:
  - a PASS-bounded or proved result. On this path it is not held before an optional stage, because the input and world
    searches are part of what a PASS-bounded claims. It is assembled only after them.
  - the programs, races, environment and front-end paths, which return at once.
- LEAN_BREAK=held-witness: nothing is handed; a kill reads ASK, as before.

## gate-costliest: the stage past a witness is gated by the costliest input
- fits() (the input and world searches past a witness) needs two runs of the COSTLIEST input the draws ran (drawMax),
  not two of the mean.
- The witness control replays an input only when the unit's bound leaves two runs of that input's draw. Otherwise it
  is inconclusive: "the unit's bound leaves no time for two replays of this input (k s of CPU each)".
- LEAN_BREAK=gate-costliest: the mean, and the control always runs.

## Tests (tests/held-witness.mjs)
1. A witness held, after which the worker spins until the bound kills it (LEAN_HELD_TEST=spin-after-hold): lane B is
   WITNESS with held.before and stoppedPastWitness. With the switch off it is ASK spin-bound.
2. One costly input (about 4 s a run) witnessed near the end of a 15 s unit: the control names it inconclusive. With
   the switch off the control runs it.
--break fails both.
