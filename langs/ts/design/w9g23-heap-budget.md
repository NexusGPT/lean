# Lane w9g23: a time budget for the enumerated heaps

## The gap
`inputPlan` (exec/run.mjs) enumerates the small heaps of a unit's record shapes once (exec/korat.mjs `enumerateHeaps`), before the first draw. The walk stopped on two counts only: 20000 assignments or 48 builders. On a wide spec (a constructor of 37 parameters, most of them record-typed services) each assignment builds dozens of objects and serialises their graph, and the walk took about 133 s of CPU: inside the unit's 120 s bound, so the unit ended before any input ran (n8n#42024~h3, measured by lane hs-signature-pair at the default bound; its by-hand measure needed a 600 s bound).

## The rule
The cost of one assignment is the pool it builds plus the slots it applies: `shapes * k + slots`. The odometer's cap on assignments is scaled so that `cost * cap` stays under HEAP_WORK (400000 by default; `LEAN_HEAP_WORK` sets it), never below the breadth-first prefix (every slot drawn once, which always completes) and never above the count cap of 20000. A small spec (a few shapes, cost under 20) keeps its 20000 assignments and its heaps unchanged; the wide constructor (cost in the hundreds) walks about a thousand. Deterministic: no clock in the rule, so the same spec gives the same heaps on every machine; a wall-time budget (tried first, dropped) would have made lean's inputs depend on the machine. The result records `cost`, `assignmentsCap`, `ms` and `stopped: 'work'` when the cap ended it. LEAN_BREAK=hs-heap-budget: the counts alone.

## The test
exec/korat.test.mjs: a spec of 40 distinct two-slot shapes, one parameter each, with a work budget of 50000: the cap falls to the prefix's length, the walk stops there with `stopped: 'work'` and at least 40 builders, and runs twice to the same heaps; under the break (a child process with LEAN_BREAK=hs-heap-budget) the cap is the count and a count ends the walk.

## Measured
(filled by the lead: n8n#42024~h3 on the bench with and without the budget; the quick checks for a draw-order change on the pairs: the enumerated heaps that fit in 5 s are the same, in the same order, so no pair with a small spec changes.)
