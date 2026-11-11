# A proposed test is adequate by what its text states (lane hs-hard-new-tests)

## The gap

A unit no parent holds gets a test lean writes (exec/new-test.mjs writeNewTest). lean measures the test by its own
mutants (killsOf: sites of mutate.mjs, each case replayed on each mutant) and searches for a case that tells a survivor
apart (survivorSearch, design/hs-survivor-search.md). Three things made that measure claim more than the text holds:

1. **A kill the text does not state.** The replay tells a mutant apart by the case's outcome, its requests of the world
   (each fake's calls with their arguments), its callbacks, drives and receiver. The text states a fake's calls with
   their arguments only when every argument of every call prints as a value (callsOf `printable`, all or nothing); one
   argument lean cannot restate (the case's own input handle, a typed array's view the render gives as a plain object)
   leaves only `toHaveBeenCalledTimes`. On the 40-PR run (lead-loop40-d494-w9g39) 160 of the 430 kills of the 82 proposed
   tests are "other requests of the world", and 21 of the 28 tests that count a fake's calls state no argument of some
   called fake (57 of 175 called-fake assertions): a mutant that changes a number handed to the world is "killed" and
   the text reads the same on it.
2. **Kinds never planted.** The writer plants with `hard: false`: no conversion (`Math.floor`/`trunc`, `parseInt`/
   `Number`), loop bound, deep comparison, dropped cleanup, callback effect or order of effects is ever part of the
   measure, so no search aims at one.
3. **A survivor searched from the wrong case, with the wrong moves.** The search starts from the first usable cases that
   complete the survivor's statement, and its input moves are the literals of the statement's guards (tier 0). A value
   computed on an unguarded line (a conversion, an offset) shows only where the unit goes on to use it, and only on
   inputs at its boundary; the start that never reaches the use and the guard literals that do not exist find nothing.

## The rule

A proposed test is adequate for a mutant when its **text** reads differently on the mutant. Four parts, each general:

- **(args) Each call's arguments, one by one** (callsOf, expect dialects; node:test as before but with the case's
  handles named). Per case, a level: 0, every argument a value prints, the case's own handles by their names (inputArgs,
  as lane hs-writer-stops names them for a callback); 1, a primitive or a handle of the case, any other object as
  `expect.anything()`; 2, the count alone (as before for an unprintable call). A case starts at 0; where its text fails
  lean's runner model it steps down a level and is checked again (the re-observation, the survivor cases' joint check,
  the final self-check) before anything else happens to it: what a text states never costs a case.
- **(kinds) Every operator lean has.** The writer plants the hard kinds too (sitesOf `hard`), each kind once first as
  before, within MUTANTS and KILL_MS.
- **(moves) A survivor searched where its value is used, across the input search's tiers.** The starts are the cases
  completing the survivor's statement that complete the most statements (where the unit goes on to use the value),
  then the rest as before; after the guard literals and the meets, every numeric `set` change the input search proposes
  for the start (search.mjs changesOf: the unit's literals, the type's boundaries, a conversion's family, the neighbours),
  by tier. Within SURVIVOR_TRIES per survivor and the mutant loop's clock.
- **(lead) A searched case leads the test.** selectCases puts a survivor search's case first: it is the case that holds
  a boundary no drawn case held, and the head of the text is what a reader (and a comment's excerpt) sees first.

## What would prove it wrong

- A proposed test lost (a unit with a test before and none after, or fewer cases) where the only change is the text's
  call arguments: the levels exist to make that impossible; any such row in the measure is a defect of this rule.
- A searched case kept whose text fails the repository's runner where lean's runner model passed it.
- No change in what the texts state on the 40-PR run's tests that count a fake's calls (the census counts before and
  after), or no survivor told apart that the draws missed: then the rule bought nothing measured.
- A hit of the hard set lost, or a pull request pushed past lean's time budget by the extra mutants and moves.

## Breaks

- `hs-hard-new-tests-args`: a fake's arguments all or nothing, as before (pair new_unit_test_call_args red).
- `hs-hard-new-tests-kinds`: the writer plants no hard kind (pair new_unit_test_conversion_survivor red).
- `hs-hard-new-tests-tiers`: a survivor's moves are the guard literals and meets alone (pair new_unit_test_conversion_survivor red).
- `hs-hard-new-tests-starts`: a survivor's starts in the usable cases' order (pair new_unit_test_conversion_survivor red).
- `hs-hard-new-tests-lead`: the draws' order alone (pair new_unit_test_conversion_survivor red).

## Measured

See /root/lanes/hs-hard-new-tests/final.md.
