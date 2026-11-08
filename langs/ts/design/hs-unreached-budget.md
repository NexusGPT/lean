# hs-unreached-budget: the seconds a unit does not spend go to the targets no input reached

Lane hs-unreached-budget, on ff342b76f8 (`lane/w9fx`).

## The gap

A unit's searches end at fixed bounds: the input search at its stall bound (search.mjs `searchInputs`: `tried - gainedAt
>= maxInputs`, lane w9dt) or its CPU share (SEARCH_SHARE of the unit's seconds), the world search at its own. A unit
whose search stalls stops there, whatever its seconds: on the cause stage's A runs of cline#14359~h3, n8n#42117~h2 and
n8n#42438~h3 the input search stopped at 30 tries with no target gained, the unit at 25 to 41 s of its 90 s reach
ceiling, and the changed statement unreached. Lane hs-hunk-witness found 14359 a WITNESS at 8 times the search bounds.

## The rule

1. **A stalled search keeps its state** (search.mjs `searchInputs` `resume`, not enumerable on its result): a search
   that stops at its stall bound or its share's clock with targets unreached returns `resume(ms)`, which goes on from
   where it stopped: the same stack, kept inputs, seen recipes, inert leaves.
2. **The unreached targets take turns, in rounds.** In a round each unreached target takes one turn, the targets with
   the most entries at their frontier (an entry that evaluated the target's condition and took the other outcome)
   first. A turn puts its frontier entries on top and ends when its target is reached or at maxInputs tries since its
   last new target: one target never takes the rest. Rounds go on while targets are left, SEARCH_RENEWALS rounds with
   no new target at most (the first search's own far cap). The writer's start turns (lane hs-member-search) yield by
   their count alone inside the turns.
3. **The time is the unit's unspent seconds, under the unit's bound, and only the outer bound.** The pair path (run.mjs
   `runPair`) resumes after every other phase (the draws, the input search, the world search, the hunk sequences) with
   what is left of TURNS_CEILING (0.9) of the allowance the parent's bound enforces (the unit's seconds, lean's reading
   of the project's types, each call at its own bound), in the worker's **process** CPU as that bound counts it (at
   REACH_CEILING in the thread's CPU the process read a quarter more: its helper threads), turned into the thread's
   clock by their measured ratio; only with two draws' worth left (lane w9fd's fit). A try starts only with RESUME_TRIES
   (2) of the search's own measured tries' worth left. The last tenth of the bound is the margin for a witness's replay,
   the records after the turns (1.8 s of process CPU measured on cline#14359~h3) and the parent's 1 s CPU poll. The
   turns end by their counts, so a run the time never stopped is byte-equal from run to run. The writer (new-test.mjs
   `reachSearch`) resumes with what is left of the search's own share: the writer child's bound holds that share, and
   the test's text and runs after the search keep their time.
4. **The record**: `bound.search.resumed` (tries, targets reached, rounds, the turns; the CPU only when the time stopped
   them). `LEAN_RECORD_CPU=1` adds `bound.seconds` (the thread's and the process's CPU at the records, the unit's
   seconds, the ceiling), a measuring aid off by default.

What was tried first and changed (measured): turns with a share of the time each, over every unreached target and
four fixed rounds, with the CPU at the records always written. The CPU readings, and the time shares that made the
turns' length follow the clock, broke the runs' reproducibility (tests/w9cw-hunk-witnesses.mjs,
tests/w9ez-aligned-trace.mjs and new-unit-test's writer check: two runs no longer byte-equal); the turns of targets
behind an unreached guard spent most rounds (cline#14359~h3: 36 turns of 7 to 18 tries each, the gate !id one target of
nine); and the thread clock let the process reach 109 to 114 s of a 120 s bound. Then turns on the targets with a
frontier alone (a target no entry evaluated waiting for its guard): on 14359 the frontier entries of the `!id` gate
cannot change the omitted `args`, and 240 tries there gained nothing; the input that passes it comes from an entry that
never evaluated the gate (draw 0, another command). With every target's turn, time unbound (`--unit-seconds 400`),
`!id` falls at try 302 and the witness at try 345, near 105 s of process CPU: past REACH_CEILING of the allowance
(about 95 s), inside its last tenth's margin.

The rule reads the search's own state, the unit's clock and its measured costs; never a repository, a file or a unit.
`LEAN_BREAK=hs-unreached-budget`: no resume, the search ends at its bound as before.

## The pair

`tests/pairs/search_unreached_budget`: `grade(r: Row)` over twenty counts; the changed return runs only for
`r.a7 - 1 === r.a7 && r.a12 - 1 !== r.a12`. No literal spells such a count and no draw of the 30 takes it, so the search
reaches it only among the number edges after every count's first edges were tried. Base and break row: PASS-bounded
(stall bound at 30 tries, 4 of 8 targets, under 2 s of CPU). Rule: WITNESS (source search, `arg0.a7 set
-9007199254740992`, at try 194, the second round).

## Measured

See `/root/lanes/hs-unreached-budget/final.md` (the by-hand A runs and the writer run, with the unit's seconds used).
