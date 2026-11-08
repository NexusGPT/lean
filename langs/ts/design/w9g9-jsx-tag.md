# Lane w9g9: a package component used as a JSX tag

## The gap
The reach (exec/new-unit.mjs unitWalk) refuses a unit whose source reads a package binding without a trap: a value handed on, copied or compared, which no stub can restate from the trace. A component of a package used as a JSX tag (`<Minus />`, lucide-react's icons in cline#13831 WindowControls) was such a read: `a package binding `Minus` is read without a trap (:100)`, every case refused. Six units of the public corpus stop there (lane hs-test-environment's census).

## The rule
The sandbox's JSX runtime (exec/run.mjs jsxValue) names a tag in the element tree and never reads it: a fake tag is its path (`{ $fake: 'module:icon-kit.Minus' }`), a component is rendered later where its element is placed. So a binding named as a JSX tag (opening, self-closing or closing element, `tagName`) is a use the runtime records, like a callee, a member's object, `new`'s target or a template tag (trapUse jsxTag), and the reach walks on. The test restates the package by its stub, as for any binding the trace names.

LEAN_BREAK=w9g9-jsx-tag: a tag is a value read, as before.

## Pair
`new_unit_test_jsx_tag`: Controls renders `<Minus />` of icon-kit (declared, not installed) when n > 0. Red on 3fed57bcbe (refused at the reach), a proposed test with the rule, red under the break.

## Measured
cline#13831~h2 by hand (the writer path, NEW=1, on the checkout with cline's install linked, lean 3fed57bcbe against b812b31ab7): the stop moves from `a package binding Minus is read without a trap (:100)` to `names window (desktop-client.ts:167)` (the global object as an `in` operand), with a load-time call of tailwind-merge.extendTailwindMerge and the react:state:0 hook behind it; 30 of 30 cases still refused, the planted line 65 not reached. The six corpus units that stopped at a JSX tag (lane hs-test-environment's census) are the next measure.
