# w9et: the statement bar is what lean reached

Lane w9et. The bar for a proposed test (a decision of 2026-11-03: reach all, any kills): the test executes every statement of
the function lean can reach; the kill count is reported, not required. The writer held a unit called directly to a
stricter bar, every listed statement: a statement no input completed (a defensive branch, a condition no draw and no
search input makes true, dead code) counted as missed, and the unit got no test. gemini-cli#28305~h1 (`formatToolLogChain`):
16 of 17 statements reached, the 17th (`return lines.join('\n')`) reached by no input (every input that took its guard threw
before it), so no test was proposed. A unit reached through a caller, or through its receiver's fields, was already held to
the statements lean reached (`reachedAny`).

## The rule

`missed` = the statements some input completed (`reachedAny`: every draw and the search's inputs) that the kept cases do
not complete; `unreached` (no input at all) is reported in the record beside the test, never held against it, whatever
way the unit is called. A statement only a refused case completes is still missed: the bar stands where lean reached and
the test does not. `LEAN_BREAK=w9et-bar-reachable`: every listed statement of a unit called directly, as before.

## Pair

`tests/pairs/new_unit_test_bar_reachable`: `clamp` holds a branch no number takes (`typeof n === 'string'` on a number).
Before: `new:coverage` (completes 4 of 5 statements: below the bar). With the rule: `new:proposed-test`, `unreached` naming
the line. Under the break: no test again.

## A script's unit

Lane w9bg held a script's unit to the statements its body runs complete under the stubs (`new-test-script-reach`: the lines
after a timer no stub fires were the bar, no test). The same rule applies: those lines are `unreached`, reported beside
the test, and the test asserts the runs that completed. The check moved with it.
