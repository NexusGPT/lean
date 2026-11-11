# hs-unit-cost: what a unit's check costs, and when its search may stop

Lane hs-unit-cost, on 3fbd7a044c (`lane/w9g39`).

## What a second buys (written before the rules)

A unit's lane B is a pipeline (exec/run.mjs runPairOnce): its input plan, the observed calls, a class unit's programs,
the n draws, the input search (exec/search.mjs searchInputs), the world search, the unreached targets' turns
(searchInputs resume, lane hs-unreached-budget), the hunk sequences; lane A after it. A run buys evidence when it
completes a target no run completed (a changed statement, a branch outcome of a changed condition, a split) or when the
sides differ. Past the first witness the verdict is settled: what is left to buy is a witness for a hunk that has none.
A "same" is worth the changed statements its runs completed (lane hs-reach-honest), so seconds that climb toward an
unreached changed statement may still buy a decision, and seconds that re-run completed code buy none. A stop is stated
in that evidence: (a) which hunks hold a witness, (b) which changed statements were completed, (c) whether the runs still
gain. Seconds stay the bound of last resort.

## The census

60 units of the lead's runs lead-budget10-w9g38 and lead-loop40-85fa95b77b-m1, chosen by seed 20261111 across lane B's
verdicts and repositories (measure/select.py), each pull request's units run alone the way the bench runs a side
(measure/cen.py: hour.run_side, install linked from the cache, `pr.mjs --units`, one unit at a time, lean only), with
LEAN_UNIT_TRACE=1: per unit the worker's thread CPU per phase and per compared run its CPU, the targets it completed first
and whether the sides differed (exec/run.mjs traceRun, one stderr line, never in a record). 74 units traced (callers and
nested units with them), 1,375 worker CPU s (measure/analyze.py, census.md).

| lane B now | units | worker CPU s | past the settled point | share |
|---|---|---|---|---|
| WITNESS | 10 | 224 | 106 | 47 % |
| PASS-bounded | 14 | 206 | 79 | 39 % |
| ASK, REFUSE, NEW (no search) | 21 | 363 | 10 | 3 % |

Settled point: a WITNESS's first run whose sides differed; a PASS-bounded's last run that completed a target no run had.

Where it went past that point:
- The unreached targets' turns ran on 7 units, 2,522 tries, 111 CPU s, and completed no target on any of them (no
  statement, no branch outcome, no split; svelte#17662 `Fragment` 600 tries, 38 s, both changed statements completed;
  n8n#42224 `SkillImporter.writerFor` 468 tries, 35 s, past its witness).
- Past a first witness (9 WITNESS units with runs) the input search, the world search and the turns took 94 s; every
  hunk any of them holds was witnessed by a draw: no search past a witness witnessed a hunk.
- The rest is not the search: the draws (`lane B`, 387 s; react#36357's callers 13 to 29 s each, 30 draws of a large
  module), the input plan (`inputs`, 226 s), class programs and observed calls (immich#32464 `getForOcr`: 23 + 15 s).
  A draw is the n inputs a PASS-bounded names; completing every target is no evidence the sides are equal on the next
  value, so the draws keep their number.

## The rules

1. **The turns climb toward a difference the runs have not shown** (exec/search.mjs `aims`): searchInputs takes
   `statements` (searchPlan's changed statements); a turn's target is a changed statement no input completed or a split
   no input reached (the input on which the two sides answer a changed condition differently), past a witness one of a
   hunk with no witness yet (`goals`, now kept live by the pair path's onDiff); never a plain branch outcome of code whose
   every changed statement some input completed. Such an outcome runs the same arm on both sides (its condition's
   disagreement is the split, its arm's changed statements are targets of their own), and it had the first search's
   whole stall bound (maxInputs tries with no new target) already. A search with no such target left keeps no resume; the
   summary's stop names it (`every changed statement and split reached`). Without `statements` (the writer's searches, a
   unit with no statement target) every unreached target takes turns, as before. LEAN_BREAK=hs-unit-cost-turns.
   The first form of this rule dropped splits too: the lead's checks body caught it (pair observed_stubbed under
   LEAN_BREAK=w9cz-observed: the base's turn on the `>=` / `>` split gives a WITNESS, that form PASS-bounded). Splits stay
   turn targets; on the census every split left unreached was on a WITNESS unit, where rule 2 ends the turns anyway.
2. **Past a witness, a search runs only while a hunk of the unit has none** (exec/run.mjs `searchLeft`): the input
   search starts past the draws' witness only with such a hunk; its onDiff ends it (`every hunk witnessed`) when the
   last one is witnessed; the turns run only with one left. The world search and the hunk sequences already ran past a
   witness only for such hunks (lanes w9cw, hs-host2): one rule for every search. The draws past the witness keep their
   own bound (WITNESS_SHARE) and their sites. A file pair with no hunk plan searches past a witness as before.
   LEAN_BREAK=hs-unit-cost-witnessed.

What no stop may do: a unit with a changed statement no input completed keeps its turns (rule 1 aims at exactly those),
so a "same" never ends early with the change unreached; a split no input reached keeps its turns; a hunk with no witness
keeps every search (rule 2).

## Checks

tests/hs-unit-cost.mjs: pair cost_turns_completed (`sign`, modelled on Fragment: the split reached, plain outcomes no
typed input takes left; 360 turn tries on 3fbd7a044c, none with rule 1, PASS-bounded either way), pair cost_witnessed_hunks (`fee`: 612 tries past a draw's witness on 3fbd7a044c, none with rule 2, WITNESS
either way), search_unreached_budget (a turn still finds the witness of a changed statement no draw completes) and observed_stubbed
under LEAN_BREAK=w9cz-observed (a turn still finds the witness of a split no draw reaches). Each
mechanism's break turns its own check red; on 3fbd7a044c both checks are red (measure/red-on-base.txt).
