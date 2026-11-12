# hs-newcode-reach: the test lean writes for a new unit reaches its statements

Lane hs-newcode-reach, 2026-11-12. The writer's reach search (new-test.mjs reachSearch over new-unit.mjs ownSearch /
memberSearch, design/w3d-writer-reach.md, hs-writer-reach.md, hs-member-search.md) aims at every statement of a new unit
no kept case completes, with the pair path's moves (search.mjs: meets, the world's answers, unblock moves).

## 1. A function unit's search keeps its start's meets (landed)

The search's starts are the unit's own draws. A member's search gets their meets from its receiver cases (memberCases
records each draw's meets; startMeets hands them to the search). A function's draws (runNew) keep none, and the start's
own run in ownSearch (the run that records its unblock moves) was made with `blockOnly`, which keeps no meets. So a
function's search had meets only on recipes that already held a change: where the parameter's declared type gives no
leaf a literal to change to (`unknown`, `any`, an opaque type), the search had no change at all and stopped at
"no change left" after 0 tries, with the statement behind `switch (value) { case "ready": ... }` or `value === "x"`
unreached.

Rule: the start's own run of a function unit keeps its meets as every other run of the search does. Its gates' pairs
(equalities, lookups, switch cases, order boundaries: search.mjs meetTable) are then the start's first changes, in the
meets' tier, exactly as a member's are through startMeets.

What would prove it wrong: a unit whose start run's meets mislead the search off a path a change of the declared type
would have taken first. The meets sit in their own tier (MEET_TIER) before the input's leaf changes on both paths
already (the member search and the pair path), so the order is the one the other two searches use.

Red first: tests/pairs/new_unit_switch_unknown (cline#13855 parseCloudProvisioningPhase shape: a switch on an `unknown`
parameter returning it on the listed strings). Base: the text holds only `parsePhase(undefined)`, line 9 unreached,
search tried 0. Head: 3 of 3 statements, the case `parsePhase("provisioning")`.
LEAN_BREAK=hs-newcode-reach-start-meets: as before.

## 2. Measured and not landed: a compare of a handle with another object (identity meet)

`editor?.document !== change.document` (typescript-go#3436~h3 AutoInsert.onDidChangeTextDocument line 61): one side is a
package's handle, the other a handle or an object the input holds. search.mjs meetPairOf records primitive pairs only, so
no change ever made the two sides one object. A wrapped meet probe in new-unit.mjs (a compared pair of a handle and an
object found inside the call's inputs, the world then answering the handle's path with that object) made the search
reach the guarded statements on a pair (34 replays reached them). But every such case was then refused by the writer:
"get module:<pkg>.<member>: a value read from the package (a stub of a module answers calls)". A package's member read
as a value has no stub form in the writer, and the stub would also have to hold the input's own object (identity), not a
copy of its literal. On the 38 pull requests that refusal stops 1 NEW row (svelte#17662 Async_if_chain), and it appears
in 2 of the 108 hard records. A move whose every case the writer refuses has no measured effect, so it is not landed. The
patch and its pair are kept beside the lane (/root/lanes/hs-newcode-reach/same-handle-dropped.patch,
new_unit_same_handle.dropped) for the lane that writes package value stubs.
