# The row says what lean did for a hunk the draws left with no witness (lane m-hard-survivors-parity-cost, 23 Nov)

A rendered unit's hunk sequences (design/hs-host2-hunk-sequences.md) run past the draws' witnesses while a hunk has none;
their record was lane B's `bound.hunkSequences`, on no row the checker keeps. The row that pr.mjs prints now carries
`hunkSearch` whenever the unit has a hunk plan (no verdict reads it; LEAN_BREAK=hunk-search-key: none):
- `hunks`: the plan's count; `left`: the hunks with no witness at the end, `{ id, lines: { parent, candidate } }`, at
  most 8 (`leftCut` says the rest);
- `sequences`: bound.hunkSequences as it is (ran, goals, attributed, per input the paths walked, the hunks witnessed
  and its stop; the stop; the error), its inputs at most 4 (`inputsCut`);
- per input of `sequences`, `attempts`: why its walked paths attributed no step: per path where the parent and the
  candidate differ (at most 6), the steps that differ (at most 4) with where the two first differ (`apart`: the
  observation's key, a list's first differing index, `trace[14]`), and per hunk tried how its reverted candidate ran:
  `stopped` (its run threw) or, per differing step, `same` (it equals the candidate there: the hunk's reversion changes
  nothing at the step) or where it differs from the candidate (`apart`, `broke` when only the reverted side names an
  undeclared name);
- `gate`, when the sequences did not start and a hunk is left: the first condition of their gate that failed, in its
  order: not rendered; no witness; no command depth; a harness stop (its words); no hunk left; the switch
  hs-host2-hunk-sequences ("not reached" when none of these, the unit having ended before the gate);
- `draws`: the draws counted;
- the row's `timing.hunkSearch` (the seconds stay off the certificate and off hunkSearch: two runs of one input differ
  on them; every second of a row is under its timing): the unit's
  seconds, the ceiling the sequences may reach (REACH_CEILING of them), the seconds used when the record was made, the
  draws' measured CPU and mean, and `room`: the fit's (fitsPath) room and need at its first and last decision, and
  whether it fit. They travel as the phase seconds do (the worker's crumb, runPair's timing sink laneBHunkCost, the
  check's own key); off with LEAN_BREAK=phase-seconds as those are.
