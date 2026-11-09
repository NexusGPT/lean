# Lane w9g23: a time budget for the enumerated heaps

## The gap
`inputPlan` (exec/run.mjs) enumerates the small heaps of a unit's record shapes once (exec/korat.mjs `enumerateHeaps`), before the first draw. The walk stopped on two counts only: 20000 assignments or 48 builders. On a wide spec (a constructor of 37 parameters, most of them record-typed services) each assignment builds dozens of objects and serialises their graph, and the walk took about 133 s of CPU: inside the unit's 120 s bound, so the unit ended before any input ran (n8n#42024~h3, measured by lane hs-signature-pair at the default bound; its by-hand measure needed a 600 s bound).

## The rule
The walk also stops at a wall-time budget, HEAP_MS (5 s by default; `LEAN_HEAP_MS` sets it): in the breadth-first prefix, in the odometer, and in the discovery of the slots. The builders made so far are the heaps; the generated inputs follow them as before. The result records `ms` and `stopped: 'time'` when the budget ended it. LEAN_BREAK=hs-heap-budget: no time stop.

## The test
exec/korat.test.mjs: a 24-parameter spec of a two-slot record with a 30 ms budget stops with `stopped: 'time'`, builders in hand, within a second, by time and not by a count; under the break (a child process with LEAN_BREAK=hs-heap-budget) the same walk ends on a count.

## Measured
(filled by the lead: n8n#42024~h3 on the bench with and without the budget; the quick checks for a draw-order change on the pairs: the enumerated heaps that fit in 5 s are the same, in the same order, so no pair with a small spec changes.)
