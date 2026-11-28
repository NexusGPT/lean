# hs-coerced-handles — a coerced handle restates its coercion; a re-draw only where the literal is a value of its place

## The shape

lean's callable handle answers a coercion with a seeded primitive (exec/fake.mjs `get` trap: `[Symbol.toPrimitive]` with
the hint's kind, `valueOf` a number, `toString` a string, `env.primitive`). The language coerces through
`[Symbol.toPrimitive]` (`n > 3`, `0 + n`, `String(label)`, a template); `valueOf`/`toString` are reached when called by
name. None of it was recorded: not on the trace (the get trap returns before `record`), not in the writer's `env.answers`.
The writer restates a handle as the literal of the reads recorded of it (new-test.mjs inputsOf), so a handle the unit
only coerced was `{}`, which coerces as an object ("[object Object]", NaN): the test's run met another value than lean's.
Since lane hs-literal-redraw such a case was re-drawn on that junk (`"0[object Object]"`, `" ([object Object])"`).

## The mechanism

1. **The coercion recorded** (exec/fake.mjs `coerced`): each coercion answer pushes `{ op: 'coerce', path, via, shown:
   { returns } }` into `env.answers` (the writer's record) alone, never the trace the two sides are compared by, as a
   list's shape is (lane w9ec). LEAN_BREAK=hs-coerced-handles-record.
2. **The coercion restated** (new-test.mjs `inputOf` op 'coerce', `worldOf`, `inputsOf` `$coerce`, `coercionsOf`): a
   coercion of a handle the test restates (an input, a member of one, a handle a stub made or handed a function) is that
   literal's; of another handle, no request (as before). A node whose only reads are coercions with one answer (or equal
   ones) is that primitive (`label: "s168d"`); otherwise the object of its reads holds each coercion that asked
   (`[Symbol.toPrimitive]`, `valueOf`, `toString`) answering lean's answers in call order, the last past them
   (`{ [Symbol.toPrimitive]: ((xs) => () => (xs.length > 1 ? xs.shift() : xs[0]))([-28, 114]) }`).
   LEAN_BREAK=hs-coerced-handles: no coercion read (worldBeyond drops the entries), as before.
3. **The re-draw's type guard** (new-test.mjs `literalPlaceRefused`, called first in writeRoute `redraw`): inputsOf
   records each handle printed as an object or list literal (`c.restatedObjects`, by path). Its place is read through the
   declarations: `arg<k>` the unit's (or, through a caller, the caller's) parameter, `ctor<k>` the receiver's constructor
   parameter (new-unit.mjs memberCall puts the constructor's declaration on the receiver, not enumerable), then each
   member by `memberSpecOf` (a record's field, a service's member, a dictionary's value, an element; a member of `any`,
   `unknown` or of a type lean cannot resolve is `any`). The case is re-drawn only when every such place admits the
   literal (`admitsLiteral`: an object at a record, a service, a dictionary, `any`/`unknown`/unresolved; a list at an
   array, a tuple, `any`); a primitive-typed place, a function type, a type parameter, or a place the writer has not read
   (a handle a stub made or ran a callback on, a handle the load made: the path is no `arg`/`ctor`/drive path) refuses it.
   A drive's argument (`drive#k[.callj].argN`) stands at the handed-out function's declared parameter, as handedBody's
   driveAdmitted read it (`c.drivePlaces`: `admits` before `spec`, a rest parameter's element, past an open declaration
   `any`); a union's member is the options' that hold it (the literal is a value of those options). The first commit
   (9499e6cbe7) read drive arguments as unread places and a union member only where every option held it: three.js#35267~m3
   lost its test (untyped 12); f48fa231f3 reads them so and the id keeps its test: the case is dropped as before, counted `reobserved.untyped` (first reason `untypedFirst`).
   The receiver the test builds (`this`) is an object of its fields. LEAN_BREAK=hs-coerced-handles-redraw-types.
   Since design/reply-places.md (28 Nov) a handle a stub made below one of these places is read at the declared
   return of what was called (switch `reply-places`); a handle the load made stays a place not read.

## Point 4 (the masked break row)

hs-load-closers-2-load-numbering (pair new_unit_test_load_made): under the break lean names the call's `new Store()` as the
load's store; the case's single-case check fails, and lane hs-literal-redraw re-drew it to the run's `false`. With rule 3
the case's literal holds `new module:store-kit.Store#1`, a handle the load made, whose place's type the writer never read:
no re-draw, the defect surfaces (the pair fails under the row; under the row plus hs-coerced-handles-redraw-types it is
masked again). This separates by where the literal stands, not by the general shape the brief proposed ("the first
difference lies at a value fed by a restated handle"): a numbering defect at a handle of an `arg` place of an object type
would still be re-drawn. A guard "no handle restated by a literal: never re-draw" was written and removed: no pair moves
on it (the load_made case restates the store).

## Pairs

- new_unit_test_stand_in_members: describeWide/describeBag's `label` (coerced by String) restated `"s168d"`, un-redrawn.
- new_unit_test_route_fallback (redesigned): total keeps its sum on the input (`tree.sum` written and read back, which no
  literal restates), so the callers' route still gives no test once n is restated by its coercion; the fallback writes
  the own route's test. (Before the redesign, with rule 2 of the mechanism (the coercion restated), total's callback n restated as `-28, 114` gave the callers'
  route a valid test.)
- new_unit_test_literal_redraw (redesigned): a member `kind` lean answers as a function and the literal as `{}` takes the
  same branch; the case is re-drawn to `callable: false, of: "object"` and keeps line 14 (red under hs-literal-redraw:
  missed 14); its mutants judged by the case's run, 10 of 11 (red under hs-literal-redraw-kills: 11 of 11).
- new_unit_test_load_made: under hs-load-closers-2-load-numbering red again.
