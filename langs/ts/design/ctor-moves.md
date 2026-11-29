# ctor-moves: a constructed receiver's constructor arguments are places of the member's search

Switch `LEAN_BREAK=ctor-moves`. Code: exec/new-unit.mjs `ctorLeafMoves`, `memberRecipeOf`, `ctorRecipeOf` (beside
`CTOR_SEED`), `memberSearch.changes`, `memberCall`; exec/new-test.mjs `survivorSearch` (`fenced`). Check:
tests/ctor-moves.mjs on tests/fixtures/ctor-moves.

## What was read

A hard-set new-code case (a class member, new code). The written test builds the receiver with the constructor's
arguments: twelve injected services (lean's handles) and one typed settings record drawn with real leaves. The
member's last statement throws when its defaulted flag holds and two settings flags are both off, and it is never
completed. The writer's reach search made 226 tries: 223 changed the member's own arguments, 3 the world, none a
constructor argument.

The code: `memberSearch.changes` draws and changes the member's inputs only. `memberCall` draws the constructor's
arguments (`inputsFor(ctor.spec, seed + CTOR_SEED, i, env, 'ctor')`), admits them and constructs, and applies the
recipe to the member's inputs only. The survivor search's fence (`fenced`) keeps the member's argument moves only, for
a constructed receiver: "the receiver is the constructor's own, never a field set after it". A change of a
constructor ARGUMENT keeps that reason whole: the receiver is still the constructor's own.

## The rule

A constructed receiver's constructor arguments are places of the member's search. A change whose place is `ctor<k>`
(then a leaf's path) applies to the drawn constructor arguments before their admission and the construction
(`memberCall`, `ctorRecipeOf`). The member's own changes apply to its inputs as before (`memberRecipeOf`).
`memberSearch.changes` offers, after the meets' changes, one move per leaf of the drawn constructor arguments: a
boolean's other value; the strings and the numbers the targets' conditions name (at most CTOR_LEAF_VALUES = 4 each);
leaves of records only (never a handle's), at most CTOR_LEAF_DEPTH = 3 deep. The case shows the changed arguments, so
the written test builds the receiver with them. The survivor search's fence admits such a move.

exec/search.mjs (applyRecipe, recipeText) is unchanged. A constructor change passes it as a `set` whose first place is
a string (`ctor<k>`), so its text reads `argctor<k>.<leaf> set <value>`. That text is distinct from a member argument's.

## Measured (tests/fixtures/ctor-moves, `--n 30`)

- LEAN_BREAK=ctor-moves (as ecd18321db): 9 cases, statements 4 of 5. Gap: "no input completes line 30 (`throw new
  Error('archive not enabled');`): the condition at line 29 (`needsArchive && !this.settings.archiveEnabled &&
  !this.settings.draftsEnabled`) never took its true branch; it reads this.settings". Search: 270 tries, last change
  on a member argument 265, on the world 5, on a constructor place 0. Every constructed start's tries end "returned".
- The rule: 10 cases, statements 5 of 5. Search: 7 tries (2 member argument, 5 constructor place), stop "every target
  branch reached". Try 7, `argctor2.draftsEnabled set false` on a start whose flag holds: "threw Error: archive not
  enabled". The written test builds `new DeskController(input_ctor0, input_ctor1, { archiveEnabled: false,
  draftsEnabled: false, retries: -361 })`; the self-check passes 10 of 10.
