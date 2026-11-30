# redraw-own-fields: a re-drawn instance by its own fields; a round that changes no text ends the re-draw (lane h34-ownacts, round 3)

## What was seen

Run hs191a (three.js 34402 h1): in unit sampleDirectional, 4 cases are dropped with outcome 'failed', and none is
re-drawn. The run's value holds an instance of a class whose prototype carries a data field. lean renders such an
instance as its own fields plus `$proto`, the prototype's data (fake.mjs render).

## The cause

The re-draw (exec/new-test.mjs writeRoute `redraw`) puts the run's value in place of the old one (redrawnValue). redrawnValue
keeps an object whose keys hold a `$` tag as it is. toSource prints an instance as its class only through renderedAs, a
map keyed by the object that fake.mjs rendered. The test run's value is not that object, so plainSource prints `$proto` as
a field. The real value has no such own field, so every round fails the same way. After REDRAWS (6) rounds, or when the
re-observation clock runs out, the case is dropped.

## The rules

1. `redraw-own-fields`: in the expect dialects, a re-drawn value is asserted by toEqual (redrawnAt, line about 2766).
   toEqual compares own enumerable keys and ignores the object's type, in the runners and in lean's runner model
   (exec/new-tests.mjs equals, non-strict). So an object whose only `$` key is `$proto` is restated by its own fields, and
   the prototype's data, which toEqual never compares, is left out. The assert dialects use deepStrictEqual, which compares
   prototypes, so they are left as before.
2. `redraw-same-text`: a round whose rebuilt text is the text that just failed ends the re-draw before it runs. Each check
   loads the unit's module fresh (a module counter starts at the same value on each run), so the same text fails the same
   way. Before, it ran until REDRAWS rounds or the clock, and the clock is shared with the rest of the re-observation.

LEAN_BREAK=redraw-own-fields and LEAN_BREAK=redraw-same-text bring back the behaviour from before each rule.

## Proof

tests/redraw-own-fields.mjs runs lean's checker on tests/fixtures/redraw-own-fields/marks.ts, a stand-in written for this
lane. It has an internal class and an exported class, each with prototype data, and a control with no instance. All three
read a type that is declared and not installed, and a module counter numbers their results.
