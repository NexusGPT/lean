# w3d: the writer's reach search

A unit no parent holds gets a test from its closed calls (design/new-unit-test.md) only when the kept cases complete every
statement lean reached: the bar, reach all. The draws are seeded and blind to the unit's conditions, so a statement behind
a test of a literal, a boundary or a list's contents that the draws never meet together stays uncompleted, and the test is
refused below the bar (`a test from the closed calls completes k of n statements of the unit`). The pair path has a
reach-guided input search for the same gap (exec/search.mjs searchInputs, design/w3c-search-inputs.md, w9i-reach.md); the
new-unit path drew once and never searched.

## The rule

When the usable cases leave statements of the unit uncompleted, the pair path's search runs on the unit's own branches
(exec/new-test.mjs reachSearch, exec/new-unit.mjs ownSearch). The search itself is unchanged; this lane supplies its four
inputs:

- **targets**: the statements no usable case completed, and the conditions that guard them. The uncompleted statements'
  first lines are read as the search's changed lines (search.mjs unitBranches with guards): the targets are the branch
  outcomes whose condition or arm holds such a line and the operands inside those conditions, the steps toward it.
- **literals**: those of the guarding conditions first (`near`, tier 0), then the unit's; the loops holding an uncompleted
  statement (`grow`).
- **starts**: the closed calls (no world, the unit's own, not a caller's, a receiver's or a script's), one per path they
  took (the statements and branch outcomes they hit), the rarest path first. The draws are seeded and most take the
  common path; the draw that went where few went (a condition's operand true where the others found it false) is the one
  nearest the uncompleted statements. searchInputs keeps this order among starts of equal gain.
- **run**: one call of the unit as runNew draws it: draw `from` (its environment seed, its edge step), the recipe's
  changes applied to a fresh copy of the input (`freshInput`: an edge step's value is the plan's own object, which a
  change made in place would carry into every later run of that draw), admitted by the declared types.

A searched input becomes a case of the test when it completes a target statement no case completed, asked nothing of the
world (a closed call), passes every gate a drawn case passes (writeNewTest `admit`: values that print, stubs, drives), and
gives the same case on a second run (the replay). Each kept case carries its recipe; the mutant loop (killsOf) replays the
draw with the same changes. The cases are then selected, the mutants planted and the self-check run as before, on the
fuller set.

Bounds: the pair path's. At most `n` inputs (the draws' count), `SEARCH_SHARE` of the unit's seconds in CPU time of the
thread; the candidate-only child's bound grows by that share. The search runs only when a gap exists.

The record: `search` on the proposed test and on the coverage record (targets, the uncompleted statements and how many the
search completed, the inputs tried and kept, the replays, the stop, the bound, each kept recipe), and each kept input in
the behaviour record (family `search`).

`LEAN_BREAK=new-test-search`: no search, the writer judges the draws alone (tests/new-unit-test.mjs search rows; pair
new_unit_test_search: 4 of 6 statements below the bar, 6 of 6 with the search).

## What it does not reach

A statement that no input of the declared parameters reaches stays below the bar, by design:
- a unit with no parameter (nothing to change), or one whose branch is decided by the world (a build-defined global such
  as `__DEV__`, an answer of a module): the world's reading is lane w9cs3's;
- a statement dead on the candidate (a mutant's loop bound that always throws before the return): no input completes it,
  and the refusal is the right outcome.
