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

## What a skip of each stop means, and what it can hide (the lead's question of 23 Nov)
THE PROBE FIRST (lane B, exec/run.mjs --n 30, two stand-in pairs: on the inputs above 1000 the sides run without end;
the other inputs return 7 on both sides):
| pair | the two sides past 1000 | on 01c6ff80a4 (before the table) | on this branch (ffbc39223a) |
| diff-args | a console write without end, "a"+n on the parent, "b"+n on the candidate: both stop at the environment's count, their calls before it differ | PASS-bounded, 6 inputs skipped | PASS-bounded, 6 skipped, compared 24 of 30 |
| diff-stop | the parent awaits a timer without end, the candidate writes to the console without end: two different stops | ASK, input 1, the parent's timer budget | PASS-bounded, 6 skipped (byStop names the parent's stop only) |
So the skip HIDES a difference the stop caused: with the first rule already (diff-args, on 01c6ff80a4 and on the lean
heads that wrote the stored rows), and with the table for a pair of different stops (diff-stop, new on this branch).
THE RULE AS BUILT (read in exec/run.mjs; the two runs above show it): an input is skipped when the parent's harness words match ANY stop of the table and the candidate's
match ANY stop of the table (exec/run.mjs, the BUDGET_STOP line in inputSearch), and one input before it completed on both
sides. It does NOT check that both sides stopped at the SAME stop, and it does NOT compare what each side did before its
stop (the world operations, their order, their arguments). So a side that stops one step later than the other, or at
another stop, or after other world calls, is a difference the skip hides. This holds for the 2 stops of the first rule
(environment operations, allocation) as well as for the 10 the table added. One line a stop:
- environment operations: more than TRACE_GUARD (20,000) world operations on that input (LOAD_TRACE_GUARD, 200,000, while loading). Both
  stopped: each made at least that many world operations. Can hide: the operations before the stop differ, or one side
  needs fewer operations than the other to stop (a loop the change lengthens).
- computed operations: more than 20,000 operations fake.mjs Env.compute recorded. Same as the line above.
- allocation: one allocation past ALLOCATION_BOUND (10,000,000: an Array, a buffer, a string the input sizes). Can hide: the two
  sizes differ (the words hold the size and the maker, the rule does not compare them), or the work before it differs.
- stack overflow in a callback: a callback the world drives recursed past the stack. Can hide: the depth or the calls
  before the overflow differ. The later drive (callback-undriven) asks only when that drive overflows too.
- timer instants while awaiting: more than AWAIT_FIRES (50) timer instants passed while the unit awaited. Can hide: the await
  site differs (the words name it, the rule does not compare it), or the world calls before it differ.
- timers fired: more than the timer loop's limit of timers fired. Can hide: the timers' work before the limit differs.
- fake path length: a fake value's path passed 400 characters (recursion through the world). Can hide: which path, and
  the work before it.
- module state: the walk of the module's state passed MODULE_OBJECTS (4,000). Can hide: the state walked before the stop.
- class methods: a class with more than DRIVE_METHODS methods. My reading, not run: it does not depend on the input, so
  the first input stops on both sides before any input completes and the unit asks as before (no skip).
- reachable objects: the object graph passed MAX_OBJECTS (4,000, exec/graph.mjs). Can hide: the graph before the stop differs.
- scheduled releases: more than maxSteps releases in one execution (exec/program.mjs). Can hide: the releases before it.
- load CPU bound: the module's load passed its CPU bound (exec/new-unit.mjs). My reading, not run: mostly input-independent
  (the first input stops, the unit asks); where the load reads the input, the load's work before the bound is not compared.
WHAT CLOSES IT (not built; for the lead's ruling; the two pairs above are its red): skip an input only when both sides stopped at the SAME stop with the
SAME words, and the world operations recorded up to the stop are the same on both sides, in order and with their
arguments (the comparison lane B already makes of two completed traces, cut at the stop); any other pair of stops asks
as one side's stop does today.
- THE PAIR OF STOPS (the lead's repair (a) of 23 Nov): an input both sides stopped at two DIFFERENT stops is skipped as before
  (both hold a stop of the table), and byStop counts it under the pair, "<parent's stop> / <candidate's stop>" (pair
  budget_stop_two_stops: "timer instants while awaiting / environment operations"); the reason's words list the pair too.
  LEAN_BREAK=budget-stop-pair: the parent's stop alone, as before. tests/budget-stops.mjs check 5.
