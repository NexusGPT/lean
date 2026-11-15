# lint-routed-only: the lint before the first unit translates the units it was asked for

## What was missing

pr.mjs reads each changed file's lint over the spans of the units its edits route to (changedUnits: one lintFile call
over those spans) and keeps, for each routed unit, only the findings that belong to it (findingUnit). The lint's
lowering (lower.mjs lowerFile) translates in its phase 4 every unit its spans admit, the nested callbacks no edit routes
to included, and those translations' refusals go to findings changedUnits then drops. Measured on n8n#42216's
agent-runtime.test.ts (12,264 lines), the whole file's lint: 125.61 CPU s, phase 4 90.586 s over 350 translations.

## The rule

A caller of the lint may name its units (`opts.units`); phase 4 translates only those (each with the same-file units it
calls, as before: the translator takes them in its own translation). Phases 1 to 3 (the admission) are unchanged for
every unit of the spans. changedUnits names the routed units it reads. The lowering cache keys on the names.

## Why the rows stay

A routed unit's findings are its own: its phase 4 translation is its own call (translate with `only: [unit]`), and
changedUnits keeps only the findings findingUnit gives that unit. A nested unit's own row exists only when an edit
routes to it, and then it is named and translated. Checked by n8n#42216's whole run, switch off and on, every row
compared (the dossier); and by tests/lint-routed-only.mjs (the named unit's findings equal the whole lint's for it).

## Measured

n8n#42216, one checkout and one tree, switch off then on (pr.mjs, `--time-budget 1200 --unit-jobs 2`): lint 183494 ->
133858 ms, changed-files 217280 -> 167869 ms; reached 55 -> 56 of 808; 1603 rows: 1583 equal, 2 skipped -> ran, 17 nested
rows of that newly run owner taking its verdict (their own `refused:` coverage the same), and 1 types unit whose typed
reading had stopped at its share of the budget (ASK) and now reads PASS-typed (the share's clock is the run's: the lint
gave it time back). No row decided with the switch off is undecided with it on; no nested refused row is lost.

## Switch

`LEAN_BREAK=lint-routed-only`: every admitted unit translated, as before. Test: `tests/lint-routed-only.mjs`.
