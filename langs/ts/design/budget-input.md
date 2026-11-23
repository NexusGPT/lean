# budget-input: an input both sides stop at the environment's count on ends that input, not the unit

## What was missing

The environment stops a run at 20,000 operations on its trace (exec/fake.mjs `TRACE_GUARD`). In lane B's draws
(exec/run.mjs `runInput`) a side that stopped there has the harness words `budget: more than 20000 environment
operations`, and any harness word on either side ended the unit: ASK `input i: parent budget: ...`, however many inputs
had agreed before. A timed-out input, and an input on which both sides exhausted the stack, are skipped instead (they
prove nothing; the others still decide).

## What walks past 20,000 operations (read on real cases, in-process trace probe, lane tree)

- immich#32498 `web/src/lib/services/user-admin.service.ts` `generatePassword`, input 9: 10,001 reads and 10,000 calls
  of `module:crypto.getRandomValues`, a loop the drawn length sizes. Honest work proportional to the input.
- three.js#34610 `src/renderers/common/RenderObjects.js` `RenderObjects.createRenderObject`, input 16: thousands of
  `removeEventListener` calls and `callback-throw` records on the argument's dispose listeners: the cascade of callbacks
  lean drives (each driven listener hands more). Work of lean's harness on the input, finite.
- facebook/react#37168 `ReactFiberCommitWork.js` `disappearLayoutEffects`, input 4: 7,829 reads of
  `shared/ReactFeatureFlags.enableProfilerTimer` and a walk of `arg0.child...sibling` chains: recursion over the world's
  fake fiber tree, finite (the fake tree is bounded in depth) but wide.
- cline#14014 `apps/examples/desktop-app/webview/hooks/use-chat-session.ts` `useChatSession`, input 0: 3,836 effect runs,
  2,301 cleanups, 6,914 reads of a fake WebSocket's `readyState`: a reconnect effect re-running against a socket the world
  never opens; the closest to a spin.
So the count is a cap on finite work in three of four cases, and in none is the stop the unit's behaviour: the input
was not observed in full on either side.

## The rule

When both sides of a drawn input stop at the environment's count, the input is skipped (recorded in
`bound.budgetSkipped`, and counted in `bound.skipped`), and the draws go on; a witness among the other inputs counts, and
with none the reach rule and the other inputs decide as for any skipped input. One side alone at the count, the other
complete, stays ASK as before (the sides may differ there). A stop before any input completed on both sides also stays
ASK as before: measured on cline#14014 `useChatSession` (input 0 stops), skipping there made every input run to the
count and the unit ended spin-bound at its 120 s CPU bound instead of ASK at once. The count itself is unchanged; no
bound is raised.

## Limits

- A unit every input of which stops at the count stays ASK (`every input timed out` words, as for timeouts).
- Only lane B's draws; the search's own runs and the late phases keep their handling.

## Switch

`LEAN_BREAK=budget-input`. Test: `tests/budget-input.mjs` (a unit that makes 30,000 fetch requests on every odd n and differs on negative n: input 0
completes, input 1 stops; lane B WITNESS with the odd inputs named in `bound.budgetSkipped`; ASK `input 1: parent
budget` under `--break` and on the commit before).

## Every budget stop (lane m-hard-ask, 22 Nov)
- exec/budget-stops.mjs names every budget stop lean raises (12; tests/budget-stops.mjs finds each `new BudgetError(` of exec/
  in it). BUDGET_STOP reads the table; the rule is as before: both sides stopped by a budget stop on that input, and at least
  one input completed on both sides. LEAN_BREAK=budget-stops: the first two stops only.
- bound.budgetSkipped = { inputs, first, byStop: { <stop>: n }, compared, drawn, reason }. A same-verdict with skipped inputs
  says "compared on K of N inputs (S skipped: both sides stopped at lean's budget: <stops>)".
- A callback the world drives that overflows the stack is also driven later by lean: when that drive overflows too, the unit
  asks by callback-undriven (pair budget_stop_callback): the skip is counted, the verdict is the other rule's.
- THE FLOOR (the lead's word of 22 Nov): the inputs compared after the budget skips must reach COMPARED_FLOOR (exec/run.mjs,
  two thirds of the inputs drawn, read through comparedFloorOf: the one floor of "inputs really compared", the cut draws'
  too). Under it the unit asks: "compared on K of N inputs, under the floor of F: S skipped: both sides stopped at lean's
  budget: <stops>" (pair budget_stop_awaits: 19 of 30, floor 20). At the floor or above: PASS-bounded with the words above
  (pair budget_stop_awaits_floor). LEAN_BREAK=budget-skips-floor: PASS-bounded at any count, as before.
  Both sides have a test: tests/budget-stops.mjs check 2 reads budget_stop_awaits_floor (at the floor: bounded), the pair
  budget_stop_awaits holds the unit under it (ASK); both by the lead's word of 23 Nov.
- THE MEASURE OWED: the stored rows keep no words of a budget skip (no bound, no "compared on"), so how many decided files
  the floor opens cannot be read from them. It is measured on whole pull requests when the branch is in a candidate:
  every file that moves from bounded to open is read.
