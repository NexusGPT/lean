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

## 24 Nov: what the lead's word added

- **A bound on what is read.** `moduleTexts` reads at most `ENV_DRAW_FILES` files and skips a file over `ENV_DRAW_FILE_BYTES` (or one that cannot be read: the error is its reason); the record's `forms.filesSkipped` counts them. Stand-in `big-file-beside`.
- **The candidates are tied to the variable** (`tiedForms`). The identifiers the read is bound to (`const X = ...process.env.NAME...`, a destructuring, one step further through a plain assignment), and the comparisons, array tests, `switch` cases, conversions (`Number`, `parseInt`, `isFinite`) and constructions (`new URL`) applied to the read or to those identifiers, give that variable's literals, number and address. The literals of any other comparison come after. Stand-in `unrelated-comparisons`. A pattern test of the variable (`/^(a|b)$/.test(X)`, `X.match(/^(a|b)$/)`) gives its alternatives only where the pattern is a plain anchored alternation of literals; any other pattern stays open (stand-ins `pattern-alternation`, `pattern-digits`).
- **One candidate per name, an odometer over the names.** The load that stops on the last name it read advances that name; a name with none left starts again and the name before it advances (`drawSearch`), within `ENV_DRAW_TRIALS`. Stand-ins `two-forms-number-first`, `two-forms-literal-first`.
- **The lead's ruling on the found difference** (24 Nov): an environment value is an input of the module, as an argument is of a function; a WITNESS under a drawn or searched value stands as a found difference, no ASK; the reviewer reads the condition. The record says where the value came from: `envDrawn.sources` (a literal the module compares it with, an alternative of a pattern, a number or an address the module makes of it, simply present) and `envDrawn.witnessLoadedUnder` (a value the input search set); the row's words say it. `envDrawn.loadedUnder` lists the distinct values the compared inputs loaded every variable read at load under.
- **A pass under a drawn value** carries the coverage word `failed:env-drawn-pass` (pr.mjs coverageOf; switch `env-draw-pass-word`), a word the checker class `failed:*` reads as not checked, until the lead rules on the pass-side table (the number above a bound the code tests: the drawn `1` never reaches it).
- **import.meta.env** on the pair path (`metaMarks`, `installEnvironment`; switch `meta-env-pair`) is the runner's object (new-unit.mjs `metaEnvOf`'s twin), whose other keys are the process model's reads: the one reader of environment reads. On the new-unit path it already was.
- **The module unit's path** (the `(module)` row, `runModuleUnit`) reads WITNESS today on the stand-in at 12 of 12 seeds (out/modunit-seeds-base.log): no build.

## 24 Nov, the lead's word on the pass side: every tied value is a configuration

The pass-side table (out/table-pass-1.log) showed a wrong "fine": the unit's change showed only above a bound the code tests, every
compared input loaded under the first assignment (LIMIT="1"), and the row read a bounded pass. The rule (`exec/run.mjs
runPairConfigs`, switch `env-configs`, `exec/env-draw.mjs tiedValues`):

- After the first assignment under which every load ends, lean also loads under every other value the code compares the variable
  with (each tied literal, an alternative of a plain pattern, the bound a number is tested against and the value past it), one
  variable at a time, within `ENV_DRAW_CANDIDATES` configurations (the first assignment counts as one), and runs the unit's inputs
  under each configuration whose loads end on both sides (a nested run with the values given, no search: `opts.envConfig`).
- A found difference under any configuration is the row: it says the configuration, where the value came from, and the first
  assignment under which the unit passed (`found under the configuration LIMIT="101" (a number the module compares it with ...)`).
- A configuration whose load ends on one side alone is a difference of the two loads (the row is that ASK). One whose load ends
  on both sides is not compared and does not open the row by itself.
- A bounded pass names the configurations it compared and the inputs compared under each (`envDrawn.configurations`, the row's
  words). A tied value not compared (past the bound, or the unit's time ended before it) opens the row: coverage
  `failed:env-drawn-pass`, its why naming the variable, the values and how many the code holds (`envDrawn.notCompared`,
  `tiedHeld`). A pass that compared every tied configuration carries the usual coverage and the record's key
  (`envDrawn.complete`).
- The cost, on the stand-ins (wall seconds of a unit run alone, a loaded machine): one configuration 4.2 s, two 7.3 s, four
  14.5 s, six 21.3 s (out/table-pass-3.log). Each configuration gets the unit's whole input set.
- The behaviour record of the row is the first assignment's run; the configurations' counts are in `envDrawn.configurations[].inputs`
  and are not summed into it.

## 24 Nov: the three paths of a configuration, and how the unit's time is shared

Stand-ins joined to tests/env-draw.mjs (fixtures/env-draw/configs): `one_side` (the candidate's guard refuses a value the parent's accepts: the configuration is a difference of the two loads, the row is that ASK, `found ... a difference of the two loads under the configuration MODE="b"`: this path was right), `neither_side` (both guards refuse a value the code compares: not compared, named, the row not opened; RED before: the nested run's unit ran on what the stopped load defined (w9ep rule 6) and read a WITNESS from a state the program never reaches; the load-ended check now comes first), `time_ends` (the time seam `opts.configStepMs`: each run counts as that many ms of the unit's time: the row is open and names the configurations not compared with the unit's seconds used).
The unit's bound is CPU time of the whole worker (design/w9cx-cpu-bounds.md) and covers the first assignment's run and every configuration together; they are not a share of it each. A configuration takes the unit's whole input set (about as much CPU as the first run). Before each configuration runPairConfigs stops when the CPU spent plus the last run's CPU passes the bound: the rest are `not compared: the unit's time ended` and open the row. Measured (out/cost-share.log, a unit of about 53 s a configuration, 200 inputs, bound 120 s): one configuration 53 s; two 112 s; four configurations: before the repair 131 s and the worker killed by the bound at the third (ASK spin-bound: the first assignment's pass lost too: the check measured wall time from after the first run, a defect of this lane); after it 106 s, two configurations compared, two not compared, the row open. So a unit that fits its time with one configuration ends on time with four, but compares only as many as fit; a unit using over half its time with one cannot be compared under a second. No change of the bound without the lead's word.

## A read at a call (the lead's ruling of 24 Nov)

**The fault.** The join made `import.meta.env.<name>` on the pair path a read of the process model. The model draws a
value at each call for a name nothing sets (undefined on 4 inputs of 10, a string on 6). A unit that reads such a name
at a call then ran under values that changed from input to input. The input search cannot aim an environment value, so
it lost a changed line it reached before: on the hard set one planted change (a call deleted inside an effect callback
of a component) read "the difference needs other hunks, not the edit"; the search tried 270 inputs and kept none, where
it kept one after 41 tries before the join. The rerun of that case on each commit of the day names the join; the rerun
with `meta-env-pair` off finds the line again.

**The rule** (exec/run.mjs sandbox, `__lean_metaEnv`). A name is the process model's only when something set or fixed it:
- the load read it (the piece's own aim: a load that stops on an environment value; a call then reads what the load read);
- the environment sets it (installEnvironment), or lean drew it for the load (`envDraws`);
- the program itself wrote it.
Any other name read at a call is undefined on every input, as before the join. The runner's own keys stand.

**What it costs, said on the row.** A change that shows only under a value nothing sets is not reached: the row is
open and names the condition (`the condition at line N never took its false branch`), never a pass. `process.env` at a
call is drawn as before (lane w9eu): this ruling is about `import.meta.env` on the pair path alone.

**Open.** Values of the environment at a call are an input like any other; the sound way to try them is the one the
load has (the values the code compares the name with, as configurations), or a search that can aim them. Not built.

**Switch.** `LEAN_BREAK=meta-env-call`: every read is the process model's, as the join had it.
**Test.** tests/meta-env-call.mjs (4 checks; `--break` fails the first two).
