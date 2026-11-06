# A handle iterated, indexed or measured is a list of its elements (lane w9ec)

The writer (`exec/new-test.mjs`) restates a handle of lean's world (an input handle, a receiver's, one a stubbed call
answered) as a literal built from the reads lean recorded (`inputsOf`). Lane w9eb found the cause of its self-check
stops: a handle iterates as its drawn elements (`fake.mjs` `Symbol.iterator`, `listSize`) and answers `length` from its
drawn shape, and neither was recorded. The literal held the members read by name and nothing of the elements, so on the
literal `for (const x of doc.nodes)` threw "not iterable" or `.length` read undefined, and w9eb's re-observation dropped
the case ("a handle's outcome"). This note gives the rules that restate such a handle.

## Rule 1: a list read is a recorded read of the handle (`w9ec-list-reads`)

`fake.mjs` `listShape`/`listElement`. A `length` read and an iteration (`for…of`, a spread, `Array.from`,
destructuring) enter `{ op: 'list', path, size }` in the writer's record, and each element the iterator yields enters
as a read of `path[i]` with its answer. An element read by index (`path.0`, also what the iteration methods `map`,
`forEach`, … read) was a member read already. The shape and the elements are lean's draw, so they are facts a test can
restate.

The entries go into `env.answers` only (the writer's record, live only while a unit no parent holds is observed). They
are not put on the trace. The brief asked for `env.record`, but a counted loop reads `length` once per step and a
`forEach` reads it once. A recorded `length` would make the two differ on lane B's trace, and a refactoring between them
would read as a WITNESS. With the entries kept out, the trace is the same on both sides and the same as before, and no
answer changes.

## Rule 2: a node read as a list prints as an array (`w9ec-list-literal`)

`inputOf` reads the path below a restated handle as segments: members by name and elements by index (`[i]` as the
iterator yields one, `.i` as an index read names it). `inputsOf` builds the handle's tree, and a node with a recorded
shape or an element read prints as an array:

- its length is the recorded shape;
- each element is restated by its own reads, recursively (an element never read prints as `{}`);
- members read by name are assigned onto the array: `Object.assign([...], { title: ... })`.

A handle read by name alone stays an object literal. A map-like handle (`get`, `has`, `entries()`) already restates
through its members: a call is a mock with lean's answers, and a handle that `entries()` answered is a list by this rule.
So no `Map` literal is needed. An element read past the recorded length that answered something refuses the case
(`an element read past the list's length (n)`): no array gives both answers.

A stub call that was handed a handle the literal holds (an element the unit passes on) is asserted with that
expression: `toHaveBeenNthCalledWith(1, input_…_listFiles_1[0])`.

## Rule 3: a handle held unread is an empty object (`w9ec-held-handle`)

A member or an element that answered a handle the unit read nothing of (an element it counts, hands on or tests for
truth) is that handle unread, `{}`, the same way an input handle never read is. Before, this refused the case ("the
unit holds a handle the argument answered as a value").

## Rule 4: a read below a handle the world made is that handle's (`w9ec-made-reads`)

In `worldOf`, a read below a restated handle (`parse()#1.nodes`) goes to that handle's literal first. Before, it was
taken for a package's binding: a load stub's handle answered it, and the read was skipped so the literal lacked it, or
it was refused as a package handle held as a value. w9cs3's rule 2 intended these reads to be restated, and the order of
the checks prevented it.

## What stays the guard

w9eb's re-observation is unchanged. A case whose restated literal does not give lean's outcome is dropped, as before.

## Not this rule: drawn arrays

Where the declared type is an array or an iterable of a type lean reads, `gen.mjs`/`declared.mjs` already draw a literal
list, and the case prints it by value. These rules are for handles, which are types lean cannot read or values the world
answered.

## Open

- **A handle coerced to a primitive.** `String(x)`, a template, or arithmetic on a handle reads `Symbol.toPrimitive`,
  `valueOf` or `toString`, which lean answers from its seeded primitives (`env.primitive`) with no record. The literal
  `{}` prints `[object Object]`, and the case is dropped. This is the same class: a use of the handle answered from the
  draw and not recorded. The fix would be to record each coercion's answer in order and restate the node with a
  `[Symbol.toPrimitive]` that returns them.
- **An outcome holding an element.** A unit that returns one of the handle's elements (`find`, `filter`) is still
  refused as "a value of lean's world". The expression map that rule 2 builds for the stub assertions
  (`input_R.items[0]`) could print such an outcome too.
