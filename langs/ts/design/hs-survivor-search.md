# A surviving mutant and the search that tells it apart (lane hs-survivor-search)

## The gap

The writer (exec/new-test.mjs writeNewTest) plants mutants in a unit no parent holds (killsOf, mutate.mjs sitesOf) and
replays every usable case on each one; a mutant no case tells apart is reported (`mutants.sites` with no killer,
`statements.survivors` per line). It never looked for a case that would tell one apart: the cases are the draws, the
reach search (reachSearch, aimed at statements no case completed) and the re-observation. A test whose cases all take one
path through a changed literal reads the same on the unit and on the mutant that changes it.

n8n#41805~h2: `readInitializationMarker` runs `setupStep('resolve-workspace-root', …)` then
`setupStep('read-initialization-marker', …)`; `setupStep` wraps the step's failure in an error that names the step. The
one kept case fails inside the second step (a seeded fault at `AsyncLocalStorage#1.getStore`), so the test asserts
`… failed during read-initialization-marker: …` on the pull request and on the bench's mutant that renames the first step
alike; lean's own string mutant of line 496 survives. A case whose first world call fails (`getWorkspaceRoot` rejecting)
throws the first step's name.

## The rule

Each survivor is a pair: the unit and its own mutant. After the mutant loop, for each mutant no case killed
(survivorSearch), the writer searches for a case that tells the two apart, with the moves the pair path's searches make:

1. **World moves** (faultMoves; the moves of search.mjs searchWorld/unblockChanges/catchTries, fake.mjs faultDraw): from a
   usable case, each world call it made, in the order it made them, made to fail (`fault:<path>()#k := fault`); a call
   the seeded draw made fail is taken back (`:= ok`). An earlier step fails where the case failed later or not at all.
2. **Input moves** (a unit with its own search, new-unit.mjs ownSearch): the input's leaf changes to the literals of the
   conditions guarding the survivor's statement (ownSearch.plan of that statement, tier 0 of search.mjs changesOf).

The starts are the usable cases that complete the survivor's statement, then the others (at most SURVIVOR_STARTS = 3); a
run is the case's draw again with the move: through the exported caller it came by (new-unit.mjs callerCases `recipe`,
one draw) or the unit's own run (ownSearch.run). The world-kind changes are set on the writer's environment as the pair
path's mountSides sets them (new-unit.mjs applyWorldEdits → `env.worldSet`; the mutant loop's replay the same,
replayCase `worldKinds`). A run is kept when:

- the writer's gates admit it as every case (admit: its world restated by stubs, its outcome printable), its load answers
  as the test's do (one import per test, lane w9do);
- its replay on the survivor tells them apart (replayCase: the mutant loop's own comparison of outcome, requests,
  callbacks, drives), and its replay on the unit gives it again (replayCase null);
- its statements never raise the unit's bar (a dropped case leaves the test held to the bar it had);
- the test holding it passes lean's runner model (the self-check, before the final one; else the search's cases are
  dropped, their kills taken back, `searched.dropped` and the first failure named).

A kept case kills its survivor and every other survivor it tells apart, joins the usable cases (re-observed, selected,
stubbed and self-checked as every case is: selectCases keeps each killed mutant's first killer). A survivor no move tells
apart stays listed. The kill count is reported (`mutants.searched`: survivors, told, tried, kept, refused, unsettled, the
move per site), never required.

Bounds: the mutant loop's own clock (KILL_MS of CPU time per unit, killsOf `clock`): the search spends what the loop
leaves, no new budget; at most SURVIVOR_TRIES = 24 runs per survivor. The record holds no time reading (two runs stay
byte-equal).

What was exposed: search.mjs is unchanged (recipeText, the change shape `{ at: ['world', p], op: 'world-kind', value }`
were already exported). new-unit.mjs: `callerCases({ recipe })` runs the one draw `recipe.from` with its changes (a
member caller has none), the caller's reach read once per caller (callerGraphs); `applyWorldEdits` sets the recipe's
world-kind changes. killsOf's per-case replay is `replayCase(virtual, c)`, the same comparison, shared with the search.

## Breaks

- `hs-survivor-search`: no survivor is searched (both pairs red).
- `hs-survivor-search-faults`: no world call is made to fail (new_unit_test_survivor_fault red).
- `hs-survivor-search-literals`: no input change to a guard's literal (new_unit_test_survivor_literal red).
- `hs-survivor-search-check`: the search's cases stay even when the test with them fails lean's runner model.

## Pairs

- `new_unit_test_survivor_fault`: a two-step setup helper no export names, reached through its exported caller; the
  survivors are the two step names' string mutants; the search keeps `resolveRoot` failing and `readEntry` failing.
- `new_unit_test_survivor_shared_load`: the fault pair's steps traced through a module the call loads at its first run;
  the searched cases fail beside the drawn one under one import and are dropped (the guard; red under `-check`).
- `new_unit_test_survivor_literal`: `grade(score)` with `score >= 90`; the operator and boundary mutants survive the
  draws; the search keeps `grade(90)`.

## Measured

See /root/lanes/hs-survivor-search/final.md (n8n#41805~h2 through pr.mjs on the pull request and on the mutant; the
census of survivors on a sample of the base runs' proposed tests).

## Tried and not kept (714d70c9ae, reverted in the next commit)

Input moves from the unit's literals read off its source (the survivor's lines first, tiers 0 and 1), applied to a
caller's draw by the caller's parameters too; each start run once through the unit's own search so its meets lead the
changes; member units searched on their receiver cases; a survivor case's world edits applied on its replay. On the
census sample (14 proposed tests of n8n#41890/41990/42094) they made 481 more runs (452 → 933) and told no further
survivor apart in a kept case: the meet moves told 10 of buildAlwaysAllowKey's survivors apart, but the cases set a world
answer to a package constant the test's module stub does not restate, so lean's runner model failed them and the guard
dropped them; the writer's own draws already meet a primitive compare (hs-writer-meets). Their CPU cost (3 to 13 s per
unit) bought nothing measured, so they are not landed. Kept from it: a survivor case never raises the bar.
