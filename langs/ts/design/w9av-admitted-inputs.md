# A new unit whose declared types admit none of lean's draws gets inputs (lane w9av)

`runNew` (`exec/new-unit.mjs`) keeps a call as a fact only when the declaration admits its input
(`exec/declared.mjs admitted`: every argument `member(...) === 'yes'`) and the call asked no world. The test writer
(`exec/new-test.mjs`, `design/new-unit-test.md`) restates only those closed calls. Before this lane, 28 NEW units of
the 8 dev PRs had no admitted input at all. This note gives the cause, the three rules that remove it, and what stays
out.

## The cause (census, `lane/w9av-admitted-inputs-result.md`)

The draw-phase coverage record now names, per declared parameter, where a refused input was not admitted
(`declared.mjs refusalAt`, `new-unit.mjs refusedParams`, the record field `params`). On the 8 dev PRs, every refusal of
the 28 units is an `unknown`, never a `no`. All 28 have a parameter whose declared type the program cannot resolve: a
package type (express `Request`, `@opentelemetry` `Span`), when the bench's checkout installs no package, or a JSDoc
name nothing declares (three.js `Node<float>`, `Renderer`). The checker reads such a name as its error type.
`spec.mjs` reads the error type as `{ kind: 'opaque' }`, and only a type the author wrote as `any` or `unknown` is
`all`. `member` answers `unknown` for every value of it, including lean's own handle. Five units also have one of two
other gaps:

- a leaf past spec.mjs's depth bound (`depth > 5`). `req.appContext.security.subject.role` is cut to an opaque before
  lean reads whether it is a string;
- a named type with no members lean reads (`PublishAppDto`, whose members come from a base it cannot resolve).

## Rule 1: an unresolved type admits lean's handle (`w9av-unresolved`)

A service, a class or a function type already admits lean's handle at the input side (`member`: a fake built to the
declaration as an input). An unresolved type names a value lean cannot read, as such a type does. Lean's handle stands
for that value: every read of the handle is a trap, so it is a request of the world, and a call stays closed only when
the unit never reads the argument. A plain draw for the type (a number, a record) still answers `unknown`, so no claim
rests on a value lean made up for a type it cannot see. `spec.mjs` marks the error type `unresolved` (not
enumerable, so the serialised spec and lane B's draw are unchanged), and `declared.mjs unresolvedHandle` reads the mark.

The handle is a **stand-in** (`member(..., { standIn: true })`, `new-unit.mjs runNew`), not an admitted input. A test
of its truth, type or identity runs no trap, and a value of the real type may answer otherwise. So no fact rests on a
stand-in (`w9av-stand-in`):

- its closed call is a case of the test alone, as w9am's callback cases are (`case.standIn`): no fault, shape, nan,
  or parameter-trial base;
- it counts apart from the admitted inputs (`declaration.inputs.standIn: { inputs, closed, world }`);
- the draw record keeps saying `no drawn input is one the declared types say they admit (...)` and appends
  `; N admitted only through a stand-in, lean's handle for a type it cannot read (no fact rests on one): C closed, a
  case of the test alone, W reached the world: <what they asked>`.

The pair `new_unit_fault` (g) `opaque(x: Missing)`, which always throws, keeps its expectation: no fault, and the draw
record above. Under `LEAN_BREAK=w9av-stand-in` the stand-in is admitted like any other input, and the fault comes back.

What this buys: the call is drawn on a value that stands for the argument, and the world gate decides as it does for
every other input. On the dev PRs most such units read the argument (`req.headers`, `span.attributes`), so their draw
record now names the world read, where before it said only that no input was admitted.

## Rule 2: an object type lean reads no member of admits lean's handle (`w9av-unread-type`)

The same reasoning holds for two more opaque readings:

- an object type past the depth or budget bound, marked `cut` by `spec.mjs cutSpec`. Only a non-list object, or a
  union of non-list objects and the absent values, is marked;
- a named type with no members (`{}`, an empty interface, a class whose members come from an unresolved base).

Each holds objects lean reads nothing of, and the handle is an object. It is a stand-in there too: a case of the test
alone. These stay `unknown`:

- an opaque of any other kind;
- a unique symbol lean cannot name;
- a type parameter;
- a list.

For those, the handle is no value of the type.

## Rule 3: the depth bound cuts structure, never a leaf (`w9av-cut-leaves`)

The bound stops the walk into a structure. A leaf has no structure, so `cutSpec` reads it as it is read everywhere
else: a string (a template literal type or `Uppercase<string>` stays narrowed), a number, a boolean, a bigint, a
literal, an enum, or a union of literals. Lane B's draw reads the same spec, so it now draws a string at such a leaf
where it drew a handle. A unit that reads the leaf gets closed calls, and a test (fixture `deepName`).

## The writer (`new-test.mjs usableCase`, `WHY.input`)

An argument that holds lean's handle has no source (`toSource` throws on `$fake`), so the writer cannot build it.
When the call is otherwise plain, the refusal now says so: `an input the test cannot build (an argument holds a handle
lean drew for a type it cannot build)`. Before, it said `a call whose arguments or outcome hold a value of lean's
world`. An outcome that holds a handle keeps the old reason.

## Checks

`tests/new-unit-test.mjs` holds one check per rule (`w9av-unresolved`, `w9av-stand-in`, `w9av-cut-leaves`,
`w9av-unread-type`), each red under its break; the fixture is
`tests/fixtures/new-unit-test/admitted.ts`. The pair `tests/pairs/new_unit_test_inputs` is candidate-only with verdict
NEW: `deepName` gets a proposed test, while `spanLabel` and `tagged` name the input the test cannot build. The pair
`new_unit_fault` (g) holds the stand-in's limit: no fault.

## What stays out

- A unit that reads its unresolved argument asks the world. Getting its value would take the package's declarations
  in the checkout (an install), or a stub the test writes.
- A proposed test's input record may carry the structural extra key lane B draws (`length` beside `name`, spec.mjs's
  open-key draw). It runs, but `tsc` flags an object literal's unknown key. This is the writer's open type-check item
  (w9al), unchanged.
- A nested `any` or `unknown` field (a record field typed `any`) still reads as an opaque that admits nothing. Only a
  parameter's top is `all`. No unit of the census has one.
