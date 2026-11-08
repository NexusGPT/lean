# Lane w9g13: a no-body status swapped for another is dead

## The gap
A mutant that turns `response.status === 204` into `response.status === 205` in `status === 204 ? undefined : await response.json().catch(() => undefined)` changes no behaviour: the Fetch standard gives a null body to the statuses 101, 103, 204, 205 and 304, so `json()` rejects at either status and the catch yields `undefined`, the status arm's own value. Lean's proof rungs (rungs.mjs rewritten) read code shapes alone (nan-number, end-iteration) and had no fact of a standard, so the mutant stayed unproved and unreported (cline#13799~m3, the easy set's last reachable miss by proof).

## The rule
rungs.mjs `nullBodyStatus`, a rewrite of the rung `rewritten`: two conditionals equal but for the compared literal, both literals no-body statuses, the compared value `R.status` with R a name typed the default library's `Response` or a `const` bound to `await fetch(...)` with `fetch` the global (a JS file, or a run with no project, where the type is unknown), the status arm V and the body arm `R.json().catch(() => V)` (awaited or not) equal on both sides. The evidence names the standard's fact as an assumption. `!==` with the arms swapped reads alike. LEAN_BREAK=hs-dead-change-null-body: the rewrite is off.

## The pair
`dead_change_null_body`: readBody(response: Response), 204 against 205. Base 579101bce3: no proof (the unit differs where no rewrite applies); with the rule PASS-proved by `rewritten`; under the break no proof.

## Measured
(filled by the lead: cline#13799~m3 by hand on the merge base against the mutant; the easy set's full run on the final candidate.)
