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
| C2. text the emit never carries: overload signatures, abstract members, `declare`, a `.d.ts` (447 census) | 0 | 0 | rule 3 |
| I. the body of a function called where it is written (an enum's or namespace's emit, an IIFE) (447 census) | 0 | 0 | rule 4 |
| C. a private method (`#m`) | 1 | 25 | rule 5 |
| A''. a decorated field (TypeORM `@Column(...)`, `@Env(...)`) (447 census: 19 files) | 0 | 0 | rule 6 |
| D. a function behind parentheses or `as` (`const f = (async () => {...}) as T`) | 1 | 17 | rule 7 |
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

## Rule 2: a `declare` statement of a JavaScript file is a Flow declaration, blanked

`exec/flow-syntax.mjs flowReading`. JavaScript has no `declare`; TypeScript reads one in a JavaScript file only to
report it; Flow reads `declare export default (c: Config) => API;` (react's reconciler and Flight entry files) as a
declaration of types its stripper removes. TypeScript's parser takes some such statements whole, so lane w9ea's
stripper (which blanks only where TypeScript's parse fails) kept it, and TypeScript emits it as a default export: the
edit was code no evaluation runs (the arrow's parameter), the deferred unit's ASK. Every `declare` statement of a
JavaScript text is blanked as the other Flow annotations are, its lines kept; a text that would not parse after is
returned as it was. Every reading through `flowStripped` (the ledger, the programs, the loader) reads one text: the
edit holds no compiled token (no executable change). Pair `edits_flow_declare`; `LEAN_BREAK=hs-flow-declare`: the
deferred unit's ASK again.

## Rule 3: text the emit carries nothing of is type-only

`ci/ledger.mjs syntaxContext`. The types unit took type aliases, interfaces and type-only imports and exports; it did
not take a `declare` statement or field, an abstract member, a function-like declaration with no body (an overload's
signature, an ambient function), an index signature, or a declaration file's statements. Those are class members (a
token no evaluation runs: the deferred unit's) or module statements (the module unit's). In the deferred unit they
shared one reading with every other deferred edit of the file, so one emitted edit beside them made them all ASK. As
type-only (priority over every other class: the node holds no code) they are the types unit's, PASS-typed when their
own hunks put back emit the head's JavaScript. `export default` with `declare` is left out (TypeScript emits it).
Pair `edits_erased_forms` (an overload, an abstract member, a `declare const`: PASS-typed; a `.d.ts` class: the types
unit's ASK, since a declaration file has no emit of its own and typed.mjs reads only a file's own emit: its importers'
emit is the reading it needs, typed.mjs, not this lane's). `LEAN_BREAK=edits-erased-forms`: 8 checks red.

## Rule 4: a function called where it is written runs with the code around it

`ci/ledger.mjs treeReading`. A token of a function's body was always left to a later call. A function expression that
is the callee of a call where it is written (`(function (E) {...})(E || (E = {}))`, TypeScript's emit of an enum or
a namespace; `(async () => {...})()`; `(function () {...}).call(this)`) runs when the code around it runs: at module
level, at the module's evaluation. Its body's tokens are the evaluation's, so an edit there is the module unit's (both
evaluations compared in init order), PASS-typed by its own hunks when erased. An async body past its first await runs
on the evaluation's own jobs; whether a run completed the changed statement is the module unit's reach marks'
(design/hs-reach-honest.md: an unreached PASS is ASK). A generator's body runs only when iterated: left as before.
Pair `edits_iife_load` (an enum's member value: WITNESS; a cast in an arrow called at load: PASS-typed).
`LEAN_BREAK=edits-iife-load`: 4 checks red.

## Rule 5: a private member is read through the listed units of its class that reach it

`ci/ledger.mjs routeChanges privateReaders`. A private method or accessor (`#m`) is no unit: classMethodUnits lists
members named by an identifier, and no code outside the class can call `#m` (lane B calls a unit from outside). It
runs only through the class's own members: the listed units whose text names `#m`, or names another private member
that does (transitively). Its edit is theirs: the first in source order reads it (`field`: pr.mjs reads the unit by
its own hunks, the edits routed to it from outside its text, pr.mjs:728), every one is linked. Lane B runs the
reader on both sides' modules, so a run through the private member compares it; whether a run completed its changed
statements is the reach marks' (an unreached PASS is ASK). A private member no listed unit reaches stays the
deferred unit's. Pair `edits_private_readers` (direct: WITNESS; through another private member: WITNESS; a cast:
PASS-typed). `LEAN_BREAK=edits-private-readers`: 6 checks red.

## Rule 6: a member's decorators are evaluated when its class is defined

`ci/ledger.mjs treeReading`. Every token of a class member was left to a later call. A member's decorators, and the
name and type of the member they decorate, are evaluated where the class is defined: TypeScript emits
`__decorate([Column({...}), __metadata('design:type', String)], User.prototype, 'name', void 0)` after the class, a
parameter's decorator as `__param(0, Inject(X))`; the standard decorators run at the class's definition too. So those
tokens carry the class's own flag (the module's evaluation for a class at module level); the member's initializer
(construction), body and parameters stay left to later. An edit of a decorator (a column's options, an added decorated
column) is the module unit's: the world's decorator is called at load with other arguments, a WITNESS. A decorator of
the project's own whose effect lands in another module's state (a registry) shows no difference in this module's
evaluation, and the module unit's reach marks hold no statement inside a class member (exec/run.mjs moduleChanged cuts
instance fields): ASK "never reached", never a PASS-bounded. Pair `edits_decorated_load`; `LEAN_BREAK=
edits-decorated-load`: 4 checks red.

## Rule 7: a function behind parentheses, `as` or `satisfies` is the unit of its const

`common.mjs unitOf`. A const was a unit only when its initializer was the arrow or function expression itself;
`export const load = (async (...) => {...}) satisfies PageLoad` (SvelteKit's loaders, 23 files on the 447) and
`const f = (async (...) => {...}) as typeof fetch` hold the function all the same: parentheses, `as`, `satisfies` and
`<T>` are grouping and types, the binding's value is the function (moduleLiterals looks through the same wrappers for a
literal). unitOf looks through them; the unit is the function, its node the statement, as before. An initializer that
calls the function (`(() => {...})()`) is no function value: rule 4's. Pair `edits_wrapped_fn` (`satisfies`: WITNESS;
`as`: WITNESS). `LEAN_BREAK=edits-wrapped-fn`: 4 checks red. (common.mjs's top-level unit list: the brief named the
list of literal members and class fields; this is the same list's const entry, flagged for the lead by lane
hs-edits-outside and not taken since.)

## Not decided here, with the reason

- A' (implicit constructor): no `C.constructor` unit is listed for a class whose constructor is not written; listing
  one needs a unit with no declaration node, which every reader of a unit (spec.mjs, translate.mjs, heap.mjs: `u.fn`,
  `u.body.statements`) assumes. The field's own unit (`C.field`) needs exec/run.mjs pickUnit to take the member off a
  constructed instance (it reads `Cls.prototype[member]`): not this lane's file. On the 447's census: 41 files (32
  with no superclass, 9 derived).
- A static field (18 files on the 447): its initializer runs at the class's definition, so the module unit would hold
  it, but the module unit renders an exported class as a function and compares none of its own properties: routed
  there, `static max = 5` to `6` is PASS-bounded (measured again on 5dc94dac09: a false PASS). The comparison is
  exec/run.mjs's (`comparable`, the export rendering): an exported class's own static properties (its own property
  names but `length`, `name`, `prototype`) rendered beside it would let the route land. Kept the deferred unit's ASK.
- E/F (a function inside an object literal or passed to a module-level call: `createSlice({ reducers: { k: (s, a) =>
  ... } })`, `wrapper({ k: () => ... })`; 46 files on the 447): a unit there needs lane B to take the function from the
  call's argument at run time (exec/run.mjs: the callback units' capture reads a function passed as an argument itself).
