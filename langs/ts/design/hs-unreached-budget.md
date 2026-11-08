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
2. **The unreached targets take turns.** The targets left, in the order of the entries at their frontier (the entries
   that took the other outcome of the target's condition; most first). A turn's entries at its frontier go on top; the
   turn ends when its target is reached, at maxInputs tries since its last new target, or at its share of the time (what
   is left over the turns left, so a turn that ends early leaves its time to the later ones). Rounds of turns go on while
   targets and time are left, SEARCH_RENEWALS rounds at most (the first search's own far cap).
3. **The time is the unit's unspent seconds, under the unit's bound.** The pair path (run.mjs `runPair`) resumes after
   every other phase (the draws, the input search, the world search, the hunk sequences) with what is left of
   REACH_CEILING of the worker's CPU (lean's reading of the project inside it, as lane w9fd2 reads it), only with two
   draws' worth left (lane w9fd's fit); inside, a try starts only with two of the search's own measured tries' worth
   left (RESUME_TRIES). The quarter above the ceiling stays the margin for a witness's replay and the records. The
   writer (new-test.mjs `reachSearch`) resumes with what is left of the search's own share: the writer child's bound
   holds that share, and the test's text and runs after the search keep their time.
4. **The record**: `bound.search.resumed` (ms given, CPU spent, tries, targets reached, rounds, the turns) and
   `bound.seconds` (the worker's CPU at the records, the unit's seconds, the ceiling).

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
