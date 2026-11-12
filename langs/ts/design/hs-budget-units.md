# A pull request of many units inside its time budget (lane hs-budget-units)

pr.mjs stops at `--time-budget` (1,200 CPU seconds of its process group under the checker's 1,800) and every unit not
begun reads `skipped:budget` ("not reached"). Two mechanisms landed (each with its break row); one built, measured wrong by the census and taken back.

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

## Mechanism 3: a refused unit's correspondence proof after lane B (pr.mjs)

A unit the lint refused runs lane B (runPair) and may be proved equal by the correspondence rungs (certifyCorrespondence)
only when lane B is neither WITNESS, NEW nor REFUSE and holds no library or handler defect. The proof was read first,
for every refused unit; it is now read after lane B and only in that case, so the row is the same by construction.
`LEAN_PHASE_CLOCK` prints `lean phase correspondence <ms>`. `LEAN_BREAK=hs-budget-correspondence-after`.

What proves it wrong: any row that changes on a refused unit (the bench arms list them).

## A finding, not built: callers nested in a changed unit

On both census parents run whole, the callers that ran without a row were `it(...)` callbacks nested inside a
changed `describe(...)` (n8n#41825: 5 of them, 113-120 s each; n8n#42038: 5, 80-91 s each); in the stored hard and
easy records no caller nested in a changed unit holds a kept row. Callers run after every changed unit, so on a
budget-stopped run they are never reached and dropping them decides nothing more there; on a run that finishes they
are its wall.

## Mechanism 2, built and taken back: two passes (6fa7c2ff09, 59b9743e47; reverted)

Built: when the budget left, shared over the units, gave each less than its bound, every unit ran first under a cap on
its own processes' CPU (the larger of the share and a quarter of the bound); a unit past it wrote no row and ran again
whole in a second pass. The rows of a unit under the cap were one pass's by construction.

Refuted by the census before the bench (measure/analyze.py: the run's pool of 4 slots, the group-CPU budget checked
before each unit, each unit's measured CPU at one core; a capped unit costs its cap and then its whole CPU), rows
decided on the two parents the census ran whole:

| parent | one pass | two passes, cap 15 / 30 / 60 s | shortest first, no waste (the bound of any order) |
|---|---|---|---|
| n8n#41825 (31 units) | 13 | 9 / 11 / 13 | 16 |
| n8n#42038 (24 units) | 14 | 12 / 11 / 7 | 14 |

A capped unit's CPU is spent twice; the units are not heavy-tailed enough (median 27 s, 58 of 94 above 30 s) for the
cheap ones to pay for it, and even the best order there is decides 0 to 3 more rows. The order is not the lever: the
CPU each unit spends is.

## Order (Q2)

pr.mjs runs the typed-decided units first (no lane), then the changed units in ledger order, then callers, then the
heap. The changed units already go before callers; the two passes keep that order inside each group.

## A budget in wall seconds over the cores (not the fix)

A budget of W wall seconds over the c cores a pull request holds gives at most W x c CPU seconds; under the bench's
4 units at once the 1,200 CPU s are about 300 wall s at full use. The owner's line (median under 2 minutes of wall,
90 percent under 5) is a wall line; the run's budget stays CPU and does not grow by default.
