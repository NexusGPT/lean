# hs-edits-outside2: an edit outside every unit lean reads gets a decision

Lane hs-edits-outside (design/hs-edits-outside.md) gave the edits outside every listed unit three pseudo-units (module,
types, deferred) read by their own hunks, and gave an instance field's edit to its class's constructor unit. This lane
takes the edits the deferred unit still holds: on the lead's run of 38 whole pull requests (lean 51fa017bb4) 16 files,
191 deferred edits (census: /root/lanes/hs-edits-outside2/final.md, `shape.mjs`).

## Shapes, broadest first

| shape | files of the 38 | edits | rule |
|---|---|---|---|
| A. inside an arrow-function class field, in an object literal, a call or a statement of its body | 10 | 136 | rule 1 |
| A'. the same in a class with no written constructor | 1 | 5 | named (below) |
| B. Flow type statements of a `@flow` file (`import typeof`, `declare export default`) | 4 | 6 | rule 2 |
| C. a private method (`#m`) | 1 | 25 | named |
| D. a function behind parentheses or `as` (`const f = (async () => {...}) as T`) | 1 | 17 | named |
| E. function values of an object literal handed to a module-level call | 2 | 8 | named |

## Rule 1: an edit anywhere inside an instance field is its class's constructor unit's

`ci/ledger.mjs routeChanges`. Before, the field route (fieldConstructor) was asked only when the edit's narrowest
syntactic class was `class field`. An arrow-function field (`store = (id) => { const rec = { id, at: ... }; ... }`, a
method written as a field) holds object literals, calls and statements whose narrowest class is `object-literal member`
or `module-level statement`; those edits went to the deferred unit, whose one reading is the typed reading of its own
hunks (ASK unless erased). Every such edit lies inside the field all the same, and runs only through the object the
constructor builds: the constructor unit constructs both sides' objects and lane B drives every function the object
holds (design/callbacks.md: an undriven one is ASK callback-undriven, never a PASS). So the route asks fieldConstructor
for every deferred class. The constructor unit's own-hunk typed reading (pr.mjs, rule 1 of hs-edits-outside) still
decides an erased edit (a cast inside the literal) PASS-typed.

Proof obligation: the edit's code runs only when the field's function runs, which only an object the class's
constructor built holds; the constructor unit's comparison covers the instance whole and the functions it holds driven.
Behaviour-changing pair `tests/pairs/edits_field_inner`: a key's value inside a literal of an arrow field is WITNESS on
the constructor (the repository's `save` is handed different records); a cast inside a literal is PASS-typed with the
constructor; a class with no written constructor keeps the deferred unit's ASK. `LEAN_BREAK=edits-field-inner`: the
first two go back to the deferred unit (4 checks red).

## Not decided here, with the reason

- A' (implicit constructor): no `C.constructor` unit is listed for a class whose constructor is not written; listing
  one needs a unit with no declaration node, which every reader of a unit (spec.mjs, translate.mjs, heap.mjs: `u.fn`,
  `u.body.statements`) assumes. The field's own unit (`C.field`) needs exec/run.mjs pickUnit to take the member off a
  constructed instance (it reads `Cls.prototype[member]`): not this lane's file.
