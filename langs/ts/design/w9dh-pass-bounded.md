# w9dh: the boundary of a changed ordered comparison, set as the world's answer

Lane w9dh, 2026-11-05. Census and measurements: `lane/w9dh-pass-bounded-result.md`.

## The gap

A mutant that moves an ordered comparison (`>` made `>=`, `<` made `<=`, a literal moved) differs from its parent on
one value of the operand: the number it is compared against. When that operand is a value the world answers (a member
of a package lean fakes, a receiver field read through a fake, `this.object.count`), no draw holds the number: the fake
answers from its menu (a handle, absent, null, a list, `''`, `0`, `false`, `true`), and the world search's infection
step tries only the leaf changes of the input (tier 0) and the answers a changed numeric conversion takes (w9aj,
`changedConversions`). So every draw takes the same branch on both sides, no input infects, and the run is
PASS-bounded with the world search's `stop: "no input infects"` after 0 tries.

## The rule

`exec/compared.mjs comparedTable` gains one row per read an ordered comparison (`<`, `<=`, `>`, `>=`) holds against a
number: the number itself as the answer kind (`zero` or `lit:<n>`), tagged with the comparison's line (`cmp`). The
number is a numeric literal, a negated one, a file-level `const` whose initializer folds from literals by `+ - * /`
(`60 * 1000`), or such a fold in place; anything else (a length, a read, the clock) gives no row. The read is any form
the table already keys (a member `a.k`, `a['k']`, a call `m()`, a local assigned from one).

`changedConversions` reads a `cmp` row as it reads a `conv` row: only when its line is a changed line of that side. Both
sides' tables are read, so a moved literal gives both boundaries. `searchPlan` merges them into the plan's
`conversions` and `searchWorld worldInfect` sets an answer read under such a key to each listed value, on the draws in
turn, within the infection's half of the budget, after the input's leaf changes: the same step w9aj built, now fed by
one more rule. A `cmp` row is never a guide (`guideOf` skips it): the guided moves of a climb are unchanged.

Not covered (the census's other A1 forms): an operand that is arithmetic over the clock (`Date.now() - t < TTL`), a
relation between two world values (`indexOf(stack, message) === 0`), a list one element too short for a loop's extra
iteration, and an operand that is an input leaf (the input search's own literal and boundary changes; see the
`search_boundary` note in the result file).

## Break

`LEAN_BREAK=w9dh-world-boundaries`: no `cmp` row, so the infection has nothing to set (pair `boundary_world`: WITNESS
-> PASS-bounded). `w9aj-world-conversions` now empties only the conversion rows (its gate moved from `worldInfect` into
the plan, where it already was); each break leaves the other mechanism's rows.

# w9dh, second rule: a host hook held absent on every draw, read as an answer of the world

## The gap

`exec/bridge.mjs` hands a global the sandbox lacks a bridge fake on about three draws in four, except the names on
`BRIDGE_DENY` (the hooks a browser extension sets: `__REACT_DEVTOOLS_GLOBAL_HOOK__`, the Redux and Vue devtools hooks),
which are absent on every draw so that an app's own mount takes the branch it takes without the extension. A unit that
rests on such a hook (the extension's own backend, `connectToDevTools`: `if (hook == null) return;`) then leaves at that
guard on every input. The read is a plain `undefined` from the global object, not an answer of the world, so the world
search's climb past the exit (w9bd) has nothing to move: PASS-bounded with no input reaching the change.

## The rule

A read through the global object by name (`window.X`, `globalThis.X`, `global.X`) of a name the draws hold absent on
every input (`BRIDGE_DENY`) and the sandbox does not hold is an answer of the world at `global:X`, recorded among the
run's answers with the kind it took (absent by default). Every draw is as before (absent). A world recipe may set it
present (`fake`: the bridge fake at `global:X`) or `null`, the same on both sides, as it sets any answer a run consumed;
`'X' in window` is true when the recipe set it present. The past-exit climb tries the latest answer first, so a run
that left at the hook's guard gets the hook present on its first move.

Not covered: a bare free identifier (`typeof __REACT_DEVTOOLS_GLOBAL_HOOK__`, `__DEV__`), which the context's global
object answers without a trap (react#37778~h3), and the guards past the hook (react#37076~h3: `!isAppActive()`).

## Break

`LEAN_BREAK=w9dh-absent-global`: the read is no answer and is never set (pair `absent_hook_world`: WITNESS -> PASS-bounded).
