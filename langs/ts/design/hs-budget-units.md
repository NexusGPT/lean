# A pull request of many units inside its time budget (lane hs-budget-units)

pr.mjs stops at `--time-budget` (1,200 CPU seconds of its process group under the checker's 1,800) and every unit not
begun reads `skipped:budget` ("not reached"). Two mechanisms, each with its break row.

## What the census said (machine 3, `/root/lanes/hs-budget-units/runs/census1`)

`measure/cen.py` ran the budget-stopped bench parents as bench/hour.py runs a side (lean only, one unit at a time, a
5,400 s lean timeout so units past 1,200 s are measured too), with `LEAN_PHASE_CLOCK=1` and the measuring aid of
f8435831a9 (`lean unit-cpu <cpu0> <cpu1> <unit>`: the group CPU at a unit's start and end).

- 110 units, 5,985 CPU s; median 27 s a unit. 17 units above the 120 s bound: the bound is lane B's worker's, and a
  unit's CPU also holds lane A's child processes, the new-unit writer's runner children and lean's own readings.
- The CPU before the first unit (head reading, lint, typed): 61 to 504 s of the 1,200 (cold lowering cache for a new
  lean commit; n8n#42094 lint 191 s). Not this lane's files.
- After lane B's WITNESS, check.mjs still translated both sides and stated the theorem, to answer one question (did
  the declaration change, theorem.py's interface check). n8n#41825's parent: 8 WITNESS units, 158 s in lane B, 183 s
  in lane A after it; n8n#42038: 6 units, 150 s and 87 s. Over 41,048 stored rows (hard + easy records) a lane B
  WITNESS ended ASK:interface in 3 distinct units, each a declaration that changed.
- react#36921's 344 ASK rows are artifact rows: no lane runs for them, they cost nothing.
- Callers are not waste: on the hard parents 169 callers ran, 66 caller WITNESS rows were kept.

## Mechanism 1: lane A after a WITNESS only on a changed declaration (check.mjs sameInterface)

Where the unit's declaration is the same on both sides (kind, modifiers, decorators, each parameter's written type,
decorators, optionality, rest-ness and default, the written return type, and the checker's whole signature with
inferred types and names, never truncated), no translation can withhold the lemma as an interface change, so the
WITNESS is the answer and lane A is not run. Anything else (a unit not found, an error, any difference) runs lane A
as before. `LEAN_BREAK=hs-budget-witness-interface`.

What proves it wrong: a row whose lane B is WITNESS and whose verdict before was ASK:interface (or a mapped WITNESS
with a different certificate) that now reads a plain WITNESS. The bench arms list every changed row.

## Mechanism 2: two passes (pr.mjs firstPassSeconds, exec/run.mjs firstPass)

When the budget left at the first unit, shared over the units, gives each less than its bound, every unit runs first
under a cap: the larger of that share and a quarter of the bound, on the CPU of the unit's own processes (its lane B
worker, the runner children boundedChild starts for it; stretched by the core's slowdown and lean's reading of the
types, not by calls at their own bound). A unit past the cap writes no row (check.mjs runs no other lane) and joins
the queue again for a second pass, whole, after its group's first pass (changed, then callers, then heap). The shares
inside a unit stay shares of its whole seconds, so a unit that ends under the cap ends as one pass ends it: the rows
that change are only the units reached or not. `rows.stop.passes` = { first, capped, second }. `--first-pass-seconds`
fixes the cap (`off`: one pass). `LEAN_BREAK=hs-budget-two-pass`.

What proves it wrong: the cost of a capped unit is spent twice (its cap, then its whole run). With the census's
distribution (36 of 94 units under 30 s, using 378 s between them; 58 above) a 30 s first pass over every unit costs
more than the budget on the largest parents, and the second pass then reaches fewer of the costly units than one
pass would have: a hit in a costly unit (a WITNESS found at 80-100 s) is lost. The bench arms count rows decided and
hits per arm; if the two passes decide fewer rows or lose a hit, the mechanism is wrong at this cap.

## Order (Q2)

pr.mjs runs the typed-decided units first (no lane), then the changed units in ledger order, then callers, then the
heap. The changed units already go before callers; the two passes keep that order inside each group.

## A budget in wall seconds over the cores (not the fix)

A budget of W wall seconds over the c cores a pull request holds gives at most W x c CPU seconds; under the bench's
4 units at once the 1,200 CPU s are about 300 wall s at full use. The owner's line (median under 2 minutes of wall,
90 percent under 5) is a wall line; the run's budget stays CPU and does not grow by default.
