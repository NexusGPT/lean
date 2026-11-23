# env-draw: a module whose load stops on an environment value is loaded again with a value lean draws (lane m-envload)

Switch: `LEAN_BREAK=env-draw`. Code: `exec/env-draw.mjs` (the forms, the search), `exec/run.mjs mountSides` (the pair path),
`exec/new-unit.mjs runNew` (the new-unit path), `exec/new-test.mjs stubsOf` (the written test), `exec/fakes/process.mjs read`.
Tests: `node tests/env-draw.mjs` (pairs `env_draw_*` and stand-in repositories through `pr.mjs`; `--break` must fail).

## The fault

A module that throws at load when an environment variable is absent (a guard `if (!KEY) throw`, a parse of a number or an
address, a comparison with literals) never loaded in lean's run:

- on the new-unit path the row was `ASK(module evaluation): <the module's own message>`, coverage `failed:loader`: every unit of
  the file unchecked (the lead's count: 7 of 52 new units);
- on the pair path the load's stop was kept (w9ep rule 6) and the unit ran on what the load defined before the stop: a binding
  the stop left undefined. A change that shows only through that binding read PASS-bounded (a missed difference).

## The rule

When a module's load stops and the load read at least one environment variable (the process model notes each read while a
module loads: `env.envReads`), lean:

1. takes the names read, in the order read;
2. reads the forms the code asks for from the text of the module and the repository modules it imports (at most
   `ENV_DRAW_FILES`): a string literal the code compares the value with (`===`, `!==`, `case`, an array's `includes`), an
   address (`new URL(`), a number (`Number(`, `parseInt`, `isFinite`, with the numbers compared against and the next one);
3. draws, in that order, a literal, an address, a number, else the text `drawn`; one candidate rank for all the names read so
   far, the module loaded again on EVERY side with the same assignment (a trial load per side: `trialLoads`, `tryLoad`);
   a load that goes further and reads another variable adds it at the same rank; at most `ENV_DRAW_TRIALS` loads;
4. keeps the first assignment under which every side's load ends. A value is kept for what it does (the loads end), never for
   its look. No assignment: nothing is drawn and the row is what it was.

Both sides load again with the same value, every input of the run takes it (`envPlan` on the pair path, `options.envDraws` on
the new-unit path). The row says so: `environment value drawn by lean: NAME="v" (the module's load stopped without it; it was
loaded again on both sides with the same value)`; the record carries `envDrawn` (by, draws, forms, trials) and, on the pair
path, `envDrawTrials`. On the new-unit path the written test sets the variable before it imports the unit (the load-answers
mechanism of w9do, `stubsOf` atLoad, now also for a case whose call never reached the world), and the self-check loads the test's
own file without the draws (`noDraw`): a test that forgets to set the value fails its own check.

No variable, package or repository is named in the rule; the forms are the code's own text. A module that reads no variable
never enters it (control: pair `env_draw_control`, stand-in `control-no-env`).

## What was handled before

The pair path draws an environment value for a read whose key and module the world answers (`process.env[name]` through a
helper, `new URL(process.env.X)`: the world's seeded draws, per input, loaded or not): those rows are unchanged; no draw by
lean is claimed for them.

## The wrong-decision case (for the lead's ruling; nothing decided here)

A drawn value the deployment never holds can show a difference no user sees. Four stand-ins (work/wrong, out/wrong-final.log):
`real.*` (the change is the same under every value the guard admits) and `drawn_only.*` (the change shows only when MODE is
`alpha`), each with the guard's literals in both orders, so lean draws `alpha` in one order and `omega` in the other.
What the rows read: all four are WITNESS and say `drawn by lean: MODE=...`. The input search, which already sets a world value
to a literal of the program, moved MODE to `alpha` in `drawn_only.omega_first`: the witnessed input loaded under `alpha`
though lean drew `omega`, and the row now says so (`the witnessed input loaded under MODE="alpha", a value the input search
set`; pair `env_draw_literal_search`). So a difference that exists only under `alpha` is found whichever literal is drawn
first; whether `alpha` is a value the deployment holds is what no run of lean reads.

## Bounds (design/constants.md)

`ENV_DRAW_CANDIDATES` 6, `ENV_DRAW_TRIALS` 12, `ENV_DRAW_FILES` 8, `ENV_DRAW_NAMES` 8, `ENV_DRAW_PRESENT` `drawn`.

## Limits

- A guard no candidate satisfies (a pattern test on the value) stays as before (pair `env_draw_unsatisfied`).
- `import.meta.env` and a read through the whole `process.env` object (`{ ...process.env }`) are not drawn.
- The module-unit path (`runModuleUnit`, a module observed as one unit) is not changed.
