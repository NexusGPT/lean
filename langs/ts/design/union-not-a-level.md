# A union is no level of structure (lane d-hard-cause, 2026-11-15)

## What was missing
exec/spec.mjs reads a parameter's declared type to a bound of five levels (`depth > 5`, then cutSpec: past it a leaf
is still read, an object type is lean's opaque stand-in). Each union option was read one level down (`spec(x, depth +
1)`), so every optional field (`x?: T` is `T | undefined` under strict) spent a level of the bound with no structure
behind it. A plan type of a few optional records (`input?: { credentialRequest?: { requirements?: Req[] } }`) reached
the bound two or three levels early: the list's element came out of the reading as `{}`, and the search's drawn element
of the list (gen.mjs elementDraw) held `{}` where the record's own lists were (`usedBy: {}`). A loop over `usedBy` then
threw on every input the search built, and the changed statement behind it was never reached.

## Count
- The hard set: n8n#42117~h2 (cause `witness/edit-not-a-cause`): the planted pair (the pull request's head against the
  mutant, the cause stage's own run) reached 0 of 2 changed statements, with the install linked or not; the search
  built 197 inputs whose requirement held `usedBy: {}`.
- The 447 pull requests: 141 files are open with `proof/unreached-change` as their last reason (rs-a-full 78, rs-b-full
  63). How many of them stop at this bound is not counted (it needs a lean run per unit); by hand on n8n#42276 below.

## The rule
A union's options are read at the union's own depth (spec.mjs `spec`, the `TF.Union` branch). Records, lists, maps,
promises and function results still spend a level each; the node budget (20,000 shape nodes) bounds the reading as
before. `LEAN_BREAK=union-not-a-level`: each option one level down, as before.

## Measured (by hand, check.mjs at the cause stage's budgets: --n 30 --seed 1 --dafny-seconds 30)
| unit | before (5e72b5803f) | after (this rule and cut-record-leaves) |
|---|---|---|
| n8n#42117~h2 `ImportOrchestrator.apply`, PR head against the mutant | PASS-bounded, 0/2 reached | PASS-bounded, 2/2 reached (line 468) |
| n8n#42276 `buildPreview` (promotion-preview.ts), base against head | PASS-bounded, 0/2 | PASS-bounded, 2/2: the file's one open piece is decided |
| n8n#42276 `PromotionChangeService.getPreview` | PASS-bounded, 0/3 | PASS-bounded, 2/3 |
| n8n#42276 `N8nPackagesService.writeExport`, `walkSnapshotCollections` | 1/3, 3/10 | unchanged |
Each of the two rules alone leaves n8n#42117~h2 at 0/2 (both switches measured).

## Limits
- n8n#42117~h2 is still no WITNESS: once line 468 runs, the value it writes shows only through a list of records the
  world answers empty (`workflowImporter.apply().outcomes`); the search grows the world's lists of primitives only.
- Not measured: the bench's cost of the deeper readings (more fields drawn per input); the lead's batch pass.

## Test
`tests/union-not-a-level.mjs` (run with cut-record-leaves off): the element of an optional list behind two optional
records is a record with its list field, and its drawn element holds a list. `--break`: red.
