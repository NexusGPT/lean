# The written test's kills (lane m-hard-survivors-written-kills, the lead's ruling of 23 Nov)

A test lean writes for a new unit passed, and its row said how many planted changes "it" killed. Two causes made that
say less than it seemed (out/wt of the lane, read on accca69ab1):
- nothing was planted in a pass-through to a collaborator or a construction from the input;
- the kill was lean's own replay of its cases against the change, not the written text failing (a thrown message
  asserted by `toThrow("<message>")`, a part of the message, passes against a change of that message).

## 1. Planting where nothing was planted (exec/mutate-hard.mjs, the counted table HARD_KINDS)
Four kinds, listed after every site of the other kinds (their indices unchanged); LEAN_BREAK=hard-kind:<kind>:
| kind | the change | equivalent (a survivor that is no weak test) |
|---|---|---|
| answer-dropped | a returned call on a member of an object (awaited or not) keeps its call and returns undefined: `(<call>, undefined as any)` | the answer is undefined on every input |
| collaborator-argument | an argument (not a literal: the literal kinds plant those) of a call on a member of an object, of a string, number or boolean type: + "x", + 1, negated | the callee ignores it and nothing reads the call's arguments |
| dropped-await | `await <call>` becomes `(<call> as any)`: the promise in place of its value, the types kept | not planted where equivalent: a returned await outside a try, an await statement whose value nothing reads |
| collection-element | in an array literal: the first element, and the second of a two-element entry, of a string, number or boolean type: + "x", + 1, negated; another first element swapped with the second | no input builds an element (an empty list): a gap of the inputs, not of the change |
A mutant is not type-checked in the mutant loop (as before), so `undefined as any` stands where the type does not admit it.

The collection case (item 4 of the ruling): the draws did hold a non-empty list; the writer keeps one case per statement
reached and one per killing case, and with nothing planted the empty list alone reached the one statement. With the
collection-element kind the non-empty case kills it and is kept: no change of the draws.

## 2. A kill is the written text failing (exec/new-test.mjs)
- After the test's final text passes the self-check, the text runs under lean's runner model against each planted
  change (checkOf `against` the change's virtual file, as the literal route runs a case's text), within the mutant
  loop's bound (`kills.clock`). The record's `mutants` keep `killed` (lean's replay of its cases) and add `confirmed`
  (the changes the text fails on); each site says `confirmed`: true, false, 'not run' (the bound cut the runs:
  `confirmStop` names it), or the run's own stop. LEAN_BREAK=written-kills: no confirming run.
- The text: a thrown message is asserted whole under the expect dialects, by a pattern anchored at both ends,
  `toThrow(/^<message>$/)`; a string matcher is a part of the message and passed against a changed message. node:assert's
  `{ message }` already compared it whole. LEAN_BREAK=whole-message: the string, as before.
  - Replaced on 24 Nov (the lead): the first form was an error object, `toThrow(new <Class>(<message>))`, on the reading
    that every runner compares an error object by its message. A real runner compares it by more (the hard set: lean's
    written test of a new unit failed in the repository's own runner for an error of the program's own class, and two
    planted changes the test caught before were missed). A pattern is read the same by every runner and by lean's model.
  - A message whose source is an expression (a place of lean's own copy restated, design/hs-own-location.md) keeps the
    string: a pattern literal cannot hold an expression.
- Cost (LEAN_UNIT_TRACE, the confirming runs nest in the test-check stage): 13 to 146 ms of CPU a unit on the nine
  stand-in forms (out/wt/cost.tsv of the lane), bounded by the mutant loop's clock (KILL_MS, or the unit's share).

## 3. Why nothing was killed (record new:proposed-test, mutants.none)
- `none: "no site"`: no change could be planted in the unit (planted 0, no budget stop);
- `none: "budget"`: the mutant loop was not run, or stopped before any change (planted 0, `budget` names it);
- `none: "survived"`: changes were planted and none was killed: by the written text where the confirming runs ran
  (`confirmed` 0), by lean's count where they did not.
- No `none` when a change was killed (confirmed where it ran). `confirmed` and the `statements` as today.
- The row's verdict is as before (NEW); the checker in use reads none of these keys. The bar (the file left open) is
  the checker's, on the lead's word, from the rows of the lane's out/wt/rows. LEAN_BREAK=written-none: no `none`.
