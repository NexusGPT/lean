# A stand-in takes the shape lean reads of its declared type (lane w9ed)

A stand-in is lean's handle for a parameter whose type lean cannot read (`declared.mjs` `unresolvedHandle`, lane w9av).
Before this lane every handle was one callable proxy (`fake.mjs` `fake`). A host function that checks its argument's
kind saw a function where an object was declared. Node's `Event` refuses a function as its options, so every draw of
react#36253~h1 `LegacySyntheticEvent.constructor` threw a TypeError. The test's literal (an object) did not throw, and
since w9eb each case was dropped as "a stand-in's outcome". The census (`/root/lanes/w9ed-stand-in-shape/final.md`)
found 83 stand-in parameters over three runs: 74 named but unresolved types, 5 types with no readable member, 2 object
literal types, 2 unions. None of them was called by the unit. All were read member by member or handed on whole.

## Rule 1: the shape (`declared.mjs` `standInShape`, drawn by `gen.mjs`, built by `fake.mjs`)

The shape comes from the declared type, read as far as lean reads it, and from the unit's own uses where the type says
nothing.

| declared type | shape |
|---|---|
| a service (an interface or class instance lean reads members of) | object |
| a type cut at spec.mjs's bound, or named with no member, and no call or construct signature | object |
| the same, with a call or construct signature | function |
| a name the program cannot resolve, which the unit calls or constructs (usage.mjs `called`, or the parameter named as a callee) | function |
| the same, which the unit only reads members of or hands on whole | object |
| the same, read as a primitive or a list (a string method, arithmetic, `typeof`, a compared constant, an element) | the handle as before |
| a position whose uses spec.mjs did not read, and every other spec | the handle as before |

spec.mjs records the facts as non-enumerable fields, so the serialised spec does not change: `uses` on an unresolved
spec, `callable` on a cut one, and `declares`/`open` on a service.

- **An object** is a proxy over a plain object. It is not callable. Its prototype is `Object.prototype`. It has no
  `Symbol.iterator`, and `length` and `forEach` are ordinary member reads. Its own keys are none, as the literal's are.
  It coerces through Object.prototype's `toString`/`valueOf`, not a seeded answer.
- **A function** is the fake a declared function type draws (`arg1#fn`), so the writer passes a spy for it (lane w9am).
- **The handle as before** stays callable and iterable, and coerces by its seeded answers.

Members are one more handle, as before. A member read is still recorded the same way on both sides, so the trace is
equal on the parent and the candidate for the same draw.

`LEAN_BREAK=w9ed-stand-in-shape` turns the shape off: every handle is the callable proxy.
`LEAN_BREAK=w9ed-called-stand-in` turns off the function shape only.

## Rule 2: a member the type does not declare (`fake.mjs`, `LEAN_BREAK=w9ed-declared-members`)

For a service lean reads whole, a read of a member the type does not declare is recorded and answers `undefined`, and
`in` answers what the type declares. "Whole" means `declares` lists every property and the service is not `open`: no
base the program cannot resolve, and no index signature.

A type with a base lean cannot resolve may hold the member through that base. There, the read is answered as for a
type lean cannot read: a handle, or one of the world's plain answers. A stand-in of an unresolved type has no declared
list, so any member is a handle.

Pair `new_unit_test_stand_in_members`: `Port` (read whole) gives `label: undefined`. `WidePort extends BasePort` (from a
package that is not installed) keeps the world's answer.

## Rule 3: the literal follows the same shape (`new-test.mjs`)

The writer already builds an object literal of the members read. Its call members are mocks, and its read members are
values. Two refusals stood where an object answers by itself:

- **A member held as a value** (`heldMember`, `LEAN_BREAK=w9ed-held-member`). Example: Event's `bubbles`, which lean
  answered with a handle and the host only tests for truth. It is now one more input handle, restated as an object of
  its own reads (`{}`) and marked `answered-handle`.
- **An input's own keys and `in` tests** (`literalAnswers`, `LEAN_BREAK=w9ed-literal-keys`). Lean records these as
  `keys arg0` and `has arg0.m`. They are now answered by the literal itself.

Both are re-observed on the literal before the case is kept (w9eb `reobserve`). A case whose outcome on lean's handle
differs from the literal's is dropped. Example: `String(label)` where `label` was a handle gives `s168d` against
`[object Object]`.

These changes are in `inputOf`/`worldOf`. Lane w9ec's list literal is in `inputsOf`. The two meet only in the nested
roots `inputsOf` already prints (`{ $ref }`); neither change edits the other's lines.

## Rule 4: a constructed receiver admitted only through a stand-in leaves the need open (`new-unit.mjs` memberCases)

With the shape, a constructor that hands a stand-in to `Event` now succeeds, so its constructed receivers complete
every statement of a member, and the plain-object receiver was skipped (lane w9bj's need rule). A getter of the
constructor's argument (react `get_nativeEvent`) then returns the stand-in, which no literal restates, and lost the
test it had. A case admitted only through a stand-in completes a statement for no test yet, so it does not count
toward the need. `LEAN_BREAK=w9ed-stand-in-need` turns this off. Pair: `new_unit_test_stand_in_object`
`Configured.get_current`.

## Open

- **World answers keep the callable proxy.** A service the world answers (`env.typed`) and a member handle of an
  unknown type both do. Only drawn inputs take the shape.
- **An unresolved type handed to a host function that calls it** (`arr.map(param)`) reads as an object. That case
  throws on both the stand-in and the literal alike. Lean's uses do not see the host's call.
