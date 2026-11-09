# hs-writer-reach: the unblock moves on the writer's reach search

Lane hs-writer-reach (2026-11-09, base `lane/w9g22` 6ff39c07b7). Files: `exec/new-unit.mjs` (searchMeets, ownSearch,
memberSearch), `exec/new-test.mjs` (reachSearch's runs report `further`, its changes ask for the start's own run).
Pair `new_unit_test_unblock_reach`; break rows `hs-writer-reach`, `hs-writer-reach-unblock`, `hs-writer-reach-stand-in`.

## The shape

The writer has a reach search (lane w3d, `new-test.mjs reachSearch`): the statements no usable case completed are its
targets, and it climbs from the closed calls with the pair path's `searchInputs`. Its changes were the input's leaves
by the declared types and the meets of the run (lane hs-member-search). The pair path's search makes one more kind of
move that the writer's lacked: the **unblock** moves of a run that threw (design/w9bm-world-decided.md, `search.mjs
unblockChanges`). The call stopped at an answer of the world's untyped menu (a member read as `null` and then read
further, an empty value) or at a seeded fault (about one call in twelve). The answer that stopped it is set to a handle,
or the fault is taken back, and a move that takes the run further (it no longer threw, or it consumed more of the
world) is climbed.

With an input of a type lean cannot read (a stand-in, lean's handle), the unit's own calls on that input all go to the
world. A chain of such calls (a node graph builder's `x.mul(y).add(z).toVar()`, a service's `await this.svc.get()`
read further) stops on one of these answers in every one of the 30 draws. The statements past it stayed unreached and
the bar refused the test, or the test was proposed without the planted line.

There was a second gap behind the first one. `ownSearch.run` (a function unit's search run) kept a searched input only
when the declared types admit it strictly. runNew keeps the same draw as a case of the test alone when only a stand-in
admits it (lane w9av), and `memberSearch` already did the same. So on a unit whose parameters are all stand-ins, the
search's runs were never cases: three.js#34402~h1 reported "tried 0" before this lane, and "tried 9, 0 cases" with the
unblock moves alone.

## The rule

- `searchMeets` (shared by ownSearch and memberSearch) keeps, per recipe, what the call consumed of the world from the
  arm on (`env.answered` past `siteState.answered0`: the load's and the construction's answers are no stop of the
  call) and whether it threw. Its `changes` put `unblockChanges(answered, threw)` first, in the meets' tier, before the
  world meets and the input leaves. `further(recipe)` is the pair path's keepBlock test: the recipe's parent threw, and
  this run no longer throws or consumed more of the world.
- reachSearch's runs return `further`, so searchInputs climbs an unblock move as it does on the pair path
  (`o.c.unblock ? r.further`). A start (a drawn case, `changes: []`) has no kept block yet: its changes run it once
  first (`changes(recipe, literals, { blocks: true })`, asked by reachSearch alone; the survivor search's calls are
  unchanged). That run keeps no meets (`blockOnly`, 41ce24d14f): a start's meets stay the draw's (hs-member-search
  startMeets), so LEAN_BREAK=hs-member-search-start-meets still removes them all. The first version kept them and
  masked that row.
- `ownSearch.run` admits a searched input that only a stand-in admits, marked `standIn` (a case of the test alone,
  never a fact), as runNew and memberSearch do.

A kept case meets the same gates every case meets (admit, the replay, the self-check). The moves are syntax-free:
they read what the world answered, never a name.

## Measured

- Pair `new_unit_test_unblock_reach` (blendLayers): on the base and under each break row, "no test proposed" (the
  draws all stop in the chain: 30 faults); with the rule, a test with every statement reached and the self-check green.
- three.js#34402~h1 sampleDirectional (writer path by hand, seed 1): 6/10 statements → 9/10 (61, 62, 64 now reached;
  58, the planted line, reached on both). See the lane's final.md for the per-id chain, the PR/mutant text and the dev
  facts.

## Break rows another rule masks

`LEAN_BREAK=hs-writer-marks` on `new_unit_test_writer_marks` now passes: with the writer marks off, rule 1's unblock
move reaches the same statements by another route. The row is red again as `hs-writer-marks,hs-writer-reach-unblock`
(the convention for a row two mechanisms keep).

## Rule 2: the reach search on a unit no export names

A top-level function no export names, that no exported caller completes, is tested on its own draws under the export
the proposal adds (new-test.mjs needsExport, lane w9dq). Its draws were never searched: `ownSearch` was built only for
an exported unit, and reachSearch ran only when the cases were not a caller's (`!through`). Now the search runs on such
a unit too: `ownSearch` for `exported === false` (not a script), and reachSearch when the cases are the unit's own
draws under needsExport. Its runs pick the unit as the draws do (run.mjs pickUnit `__lean_units`). Pair
`new_unit_test_unexported_reach` (quoteFor: a branch behind four literal compares at once): on the base and under
`LEAN_BREAK=hs-writer-reach-unexported`, below the bar; with the rule, every statement. cline#13652~h3
resolveContainedProjectedPath: 9/15 → 13/15 statements (the catch branch 139-143); the holding line 144 stays
unreached (final.md).

LEAN_BREAK=hs-writer-reach: neither part of rule 1. `hs-writer-reach-unblock`: no unblock move. `hs-writer-reach-stand-in`: a
stand-in-only searched input is no case.
