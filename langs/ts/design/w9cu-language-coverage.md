# w9cu: the language lean's proof lane reads, measured construct by construct

Lane A (the lint, the lowering and the translator, sharing `common.mjs normaliseApplyCalls`) reads a subset of
JavaScript and TypeScript. A construct outside it is a refusal (`coverage refused:<rule>`), and the unit's verdict is
lane B's alone. Until now each construct was one lane (w9cn: `var`). This note is the program instead: one census of
every refusal, one order taken from it, one design line per construct read, and one coverage table every later
construct joins as a row, so the subset's growth is measured, never argued.

## The census (how a row is counted)

- **Units.** Every unit lean decided on the 266 dev pull requests (the calibration fire table's `input_prs`), the easy
  set and the hard set. A row whose unit is `covered-by` another is counted with its owner.
- **Dev set: re-linted at the lean under test.** The frozen calibration records were made by lean dbe9a32fbe, 511 commits
  before ba9f05c29a (the opacity ladder since grades many findings into opaque steps instead of refusing). So each dev
  unit is read again: the pull request's head commit checked out in full (no install, as the checker's harness runs
  lean), `loadMany` over the record's files, `lintFile` over the record's unit spans. `lintFile` reads the lowering's
  record (`lower.mjs lowerFile`), so a refusal the translator makes at emission is counted with the lint's. Script:
  `lane/w9cu-language-coverage-census_head.mjs` (copy of the work script).
- **Easy and hard sets: lean's own records** at c8eb6a1eef (easy, `s75-c8eb6a1eef-…`) and c509c4c9a9 (hard,
  `hard-c509c4c9a9-…`), the refused rows' advice (pr.mjs keeps the first 8 findings).
- **Per rule**: *first* (the unit's first refusal, its `coverage` rule), *alone* (the unit's refusing rules are this one
  only: reading the construct admits the unit), *at all*. Counts are of distinct units: a pull request's file and unit,
  its mutants counted once.
- **Class owner**: ts-strict (w9cr), read-after-call (w9cm), untyped-js (w9cl), global-read and unresolved-module (w9cs),
  var (w9cn). Every other rule is a language construct and this program's.

## The order

The language constructs in the census' order of distinct units stopped alone (the result file holds the table). The
first is `type-assertion`; within it the census splits the refusals by the slot the held value reaches, and the first
lever taken is the one that stops the most units alone and the most benchmark truth units: a held value handed to, or
returned from, a same-file callee that is not a plain leaf.

## Coverage table

One row per construct read. `before` and `after` are the census' counts at the parent commit of the row and at its own
commit (dev: distinct units whose first refusal is the rule / units stopped by it alone / units fully admitted), on the
dev units the base re-lint names the rule in (rows 1-2: 61 units of 800 re-linted, w9cu's result file section 6; rows 3-5:
the local sample, the 301 dev units of the 16 dev pull requests whose full checkout was on the machine, linted at the
before tree 160bcce549 and at each row's commit, w9cu2's result file section 2).

| # | construct (rule) | reading | commit | first before -> after | alone before -> after | admitted | truth units |
|---|---|---|---|---|---|---|---|
| 1 | type-assertion: a held value through a same-file callee of any form | `common.mjs heldVariantUnit`, `heldCall`; `translate.mjs heldVariantCall`, `unitArgs` | e0d47f4621 | 42 -> 37 | 39 -> 34 | 3 | gemini-cli#27971 moves to its next slot (lever 2); n8n#42608~h2 is ts-strict at ba9f05c29a |
| 2 | non-null-assertion: `x!` handed to the outside | `common.mjs nonNullHanded`; `translate.mjs` case NonNullExpression | 7219cba547 | 13 -> 13 | 11 -> 11 | 0 (findings 44 -> 35) | none in the sets |
| 3 | type-assertion: an array a held value enters is an array of Any; an assertion to an unresolved type holds nothing | `common.mjs heldOf` (`elementWritesOf`, `heldCallbackCall`, the array literal, `unresolvedT`), `carried`; `translate.mjs lambda(..., resultType)` | ce2dafea8a | 9 -> 8 (local sample, below) | 8 -> 8 | 0 (1 unit moves to unresolved-module alone) | gemini-cli#27971 `hardenHistory` moves to key-order; `scrubHistory`, `scrubContents` admitted (lint, PR checkout) |
| 4 | key-order: a callee's parameter reads the order only on a path that reaches a record | `translate.mjs paramReadsOrder` (`fieldOnly` on the whole path, `handedOn`) | ce2dafea8a | 5 -> 5 (local sample) | 4 -> 4 | 0 in the sample | cline#13857 (easy, 4 instances): `updateModel`, `ensureAttached`, `applySessionModel` admitted (3 units x 4 instances); `createInnerSession(Once)` move to a store into a container (lint, PR checkout); no truth unit |
| 5 | type-assertion: a primitive held value in a library operation of its own family | `common.mjs libraryFamilySlot` | caebdcf24a | 8 -> 3 (local sample, with rows 3-4) | 8 -> 3 | 4 (gemini-cli#27631; 1 more moves to copied-argument) | none in the sets |

## 1. type-assertion: a held value through a same-file callee of any form

A value whose type nothing checked (an `as` that narrows, an any or unknown value: HELD, `design/type-assertions.md`)
handed to a same-file callee, or returned by one, is read by reading the callee once more at Any for that call
(`heldCall`, `heldVariantCall`): the held parameters at Any, the result Any when it is held under that reading. That
second reading took only a pure plain leaf (a top-level function or function const with plain parameters calling no
same-file unit), so every other callee made the caller refused: "calls a function whose result is asserted without a
check". The census' commonest such callees are a helper calling another helper (gemini-cli `scrubPart`), a method on
`this` (n8n `convertCredentialToOptions`), and a factory with a default parameter (test `makeMonitor(overrides = {})`).

The reading now: the second reading is the callee's own emission (`emitUnit` under `variantMode`), so it reads every
form the first reading reads.
- **Same-file calls inside the callee** are read as the first reading reads them; a held value the callee hands on is
  read once more in turn. A callee on a cycle of same-file calls (`onSameFileCycle`) stays refused: its second reading
  would need the fuel recursive units take.
- **Parameters**: a held argument goes to a plain named parameter, read at Any; every other parameter is built as the
  ordinary call builds it (`unitArgs`: optional, default, rest). A held argument to an optional, default, rest or
  destructured parameter stays refused (its slot is an Option or a sequence of the declared type).
- **A method on `this`** of a top-level class is read once more when no subclass may replace it (`thisRequest` false,
  `common.mjs sealedMember`: `private`, a `#name`, or `@sealed`/`@final`, and no class of the file redeclares it); one a
  subclass may replace stays refused,
  since the method that runs may not be this one (`fixtures/escapes/ts/held_overridable_method.ts`). A method called on
  another receiver, or a static method, is not read once more (`heldCall` returns null, so the caller's slot decides).
- **The world**: a callee that threads the world is called with it, its result hoisted as the ordinary call's is; the
  caller's world reading (`worldAfter`, `worldEnd`, `worldUsed`, `worldWrites`) is kept around the second emission.
- **Still refused**: a callee that writes a parameter (its outputs are bound back by the ordinary call), a recursive
  callee, one the heap core reads, a numeric-opaque unit, and a callee the translator emits as a Dafny method outside
  `--core`; a generic, async or generator callee.

Why it is sound: the second reading is the callee's body with the held values at Any, so every operation on them is an
uninterpreted application, and the caller reads the call's value at Any wherever the body's result is held. Nothing
reads a held value at its declared type on the way. Under `LEAN_BREAK=held-variant-forms` these callees are called by
their declared reading, and `b && true = b` proves three rows of `held_callee_forms` that lane B witnesses ("abc" &&
true is true): the false proofs this reading closes.

Pairs: `held_callee_forms` (a callee calling another unit, a default parameter, a private method; the break),
`held_callee_args` (a held argument beside a default parameter). Both were red on ba9f05c29a (the translator refused the
parent file).

## 2. non-null-assertion: `x!` handed to the outside as it is

`x!` checks nothing at run time: the emit drops it, so the value is x, absent or present. lean read `x!` only where the
unit's own flow tests the value first (a parameter or local in a return, a declaration, an expression statement or an if
condition: the payload read under the statement's test); every other `x!` was refused. At head the census' commonest
such `x!` is an argument of a call to another module (a query builder's `eb('id', '=', options.id!)` in immich, inside
a callback the unit makes).

The reading: where the value of `x!` goes to a slot whose only reader is the outside (`common.mjs outsideSlot`, the
test type assertions already use: an argument, alone or inside a literal or an array written in the call, of a call
whose callee has no body this program reads), the outside is handed x itself. The translator hands an uninterpreted
function of the option, `ext_nonnull_<Option<T>>_as_<T>(x)`, never its payload. The lint and the translator share the
one test (`nonNullHanded`).

Why it is sound: the handed term is a function of the whole option, so two calls are equal only when the options are;
nothing reads the payload, and no fact of T enters about an absent value. Under `LEAN_BREAK=nonnull-read` the handed
value is a constant that stops reading x, and `send(o.id!)` against `send(o.name!)` is proved: the false proof the
reading closes (pair `nonnull_handed`, which lane B witnesses: "<undefined>" against "<a>").

What it does not read: `x!` read by the unit itself (a member read `x!.f`, an operand, a same-file callee's parameter,
a field written in place) stays refused unless the payload reading's test applies; and an `x!` on a local in a return or
a declaration keeps the payload reading (absent: an unknown outcome), so the two readings of one value are not proved
equal to each other.

## 3. type-assertion, lever 2: an array a held value enters is an array of Any (lane w9cu2)

The refused slots: a held value pushed into a local array (`out.push(v)`, `out[i] = v`), an element or a spread source
of an array literal (`[v, x]`, `[...held]`), and a library callback's result that makes the elements of the call's
result (`ps.map((p) => scrubPart(p))`). Each put the held value into a sequence whose Dafny element type was the
declared one, so lean refused it (type-assertion: "this slot reads it as its declared type").

The reading (`common.mjs`; one test for the lint and the translator, as before): the array is HELD in turn, its real type
an array of Any (`heldArray`), so every element keeps its real value and every operation on an element is the
uninterpreted one on Any.
- **An element written into a local** (`elementWrite`, `elementWritesOf`): `xs[i] = v`, or a library method of the array
  whose parameter is the array's own element type parameter (`push(...items: T[])`, `unshift`, `fill(value: T)`: read
  from the declaration, not from a list of names). A function-local array with a held element write is an array of Any
  (`heldOf`, the identifier case, beside `writesOf`'s `=` writes).
- **An array literal** with a held element, an any or unknown element in a typed slot, or a held spread source.
- **A library call whose result is made of a callback's results** (`callbackResultCall`, `heldCallbackCall`): the
  method's declared result is `U[]` (or `U`) for a type parameter U of the method that the callback's declared result
  names and no other parameter names (`map`, `Array.from(xs, mapfn)`; `reduce`, whose callback also receives U, is not
  one). When the callback's result is held, the call's result is an array of Any (or Any).
- The held array then goes where a held value goes (a local, the unit's result, a same-file callee read once more, an
  outside call, a field of a held literal, a spread source of another literal). Its `length` (a field whose type holds
  nothing opaque) is the array's own; an element read is Any. A method taking a callback on a held array stays refused:
  the callback's parameter is declared at the element type.
- The translator reads a held array as `seq<Any>`, as it reads a declared `any[]`: the elements are converted in by
  `ext_Any_of_<T>` (a checked element) or kept (a held one), and the array reaches a slot of its declared type only where
  a held value is carried, by the one uninterpreted conversion both sides apply (`ext_cast_seq_Any_seq_<T>`).
- `translate.mjs`, `map`'s helper: an expression callback's value is read at the element type the helper reads it at
  (`lambda(..., resultType)`), so the lambda's type and the helper's agree whenever the callback's value is read at
  another type than its own (a held value: the conversion goes through the same `typeAssertion` test).

Why it is sound: a held element is read at its real type in a sequence of Any, so no operation on it is the declared
type's; a checked element converted into Any is an uninterpreted function of its value, so two arrays are equal only when
their elements are. The local's other readers read the same `seq<Any>` (one decision, `assertionHeld`, for the storage
and the read type). Under `LEAN_BREAK=held-elements` the arrays keep their declared element type while the slots stay
admitted, and `b && true = b` proves the four bumped rows of `held_elements`, which lane B witnesses ("abc" && true is
true): the false proofs this reading closes.

**An assertion whose target is read at Any.** `x as unknown as Part`, where `Part` names a type of a package the
checkout has not installed, has the checker's error type as its target, and the translator reads that type at Any (the
environment's). lean held such a value anyway, and refused it in slots with no declared type to carry it (a callback's
result handed to an unresolved receiver's method: gemini-cli `scrubPart`, in every unit that maps over a history's
parts). Its real type and its read type are both Any, so `heldOf` no longer holds an assertion whose target is the error
type (alone or with null and undefined: `unresolvedT`), beside `any` and `unknown`. This rule only relaxes a refusal
where both readings agree, so it has no break; pair `unresolved_target` is red on the base (no parent file) and green.

Pairs: `held_elements` (push, literal element, map through a same-file callee, spread; four held rows proved, four
bumped rows not proved and witnessed by lane B; the break), `unresolved_target`. Both red on the shared head.

What stays refused: a held value written into a field in place (`o.f = v`), a held spread source of an object literal, a
held argument to a parameter that is no plain named one, a callback over a held array, and a held value pushed into a
parameter's array (the caller's array: its element type is the caller's). A local array another name aliases
(`const b = a; b.push(v)`) is read by the opaque step, as before (`ext_block_opaque_…`).

## 4. key-order, lever 1: a callee's parameter reads the order only on a path that reaches a record (lane w9cu2)

A record handed to a same-file function is handed with its key order where the callee's parameter may reach a reader of
the order (`translate.mjs paramReadsOrder`, design/handed-key-order.md): the order is the caller's to hand, since the
callee reads its parameter as an object it did not build. The test took every use of the parameter for a reader except
one field read of a value that holds no record (`o.n`). So `o.remote.metadata.modelId = m` (a write two fields deep),
`o.inner.k.length` (a read through a field that holds a record) and `helper(o)` (a hand to another same-file function)
each made the parameter a reader. The caller then had to name the argument's order. For an object it did not build
(a parameter, a field: `own`), any reordering the unit may run before the hand refused it. In the benchmark records this
is the commonest key-order refusal: cline#13857's `CloudSessionManager` hands `connection` to `applyModel`, which writes
`connection.remote.metadata.modelId`, and to `applySessionModel`, which hands it on to `applyModel` (4 units x 4
instances, every one refused:key-order).

The reading: the test reads the whole use. A use observes no order when it is
- a path of named fields from the parameter (`o.a.b`, `o['a'].b`, `o?.a`) read for a value that holds no record;
- a write of a field at the end of such a path (`o.a.b = v`, `o.a.n++`, `delete o.a.b`): a write hands nothing on;
- an argument of another same-file call whose own parameter observes none (the same test for that callee; a cycle of
  such calls counts as a reader).
A path read for a record, a method called on a part, any other use, still reads.

Why it is sound: the order reaches an outside reader only through a use that hands the object or a part holding a
record somewhere; none of the three forms does. A write's reordering is not lost: the caller reads the callee's writes
at the call (`reorderedTypes` walks the callees), so a later hand of the same object to the outside still finds it
(`own`). Under `LEAN_BREAK=param-path-order` a path read for a record is taken as order-free, and `encInner(o)` (which
hands `o.inner` to `JSON.stringify`) proves two literal orders equal, directly and through `encVia`. Lane B witnesses both
(`{"k":"a","m":"b"}` against `{"m":"b","k":"a"}`): the false proofs the path's type test closes.

Pair `key_order_param_path`: deepRead, written, handedOn proved (before: not proved, not proved, refused); viaInner,
viaInnerOn not proved and witnessed; the break. Red on the shared head (the translator refused the parent file).

What stays refused (the next key-order levers, by weight in the records): a built record stored into a container the
unit holds, which marks the container's element type as reordered for every own object reaching it (cline
`createInnerSession`); a choice between records of different key orders that is no plain test (n8n#41890, #41951); a
`new` of a same-file class whose constructor makes its keys in an order the reading does not hold (n8n#41825); the result
of a same-file call or of a `flatMap` (n8n#41875, #42038).

## 5. type-assertion, lever 3: a primitive held value in a library operation of its own family (lane w9cu2)

A string asserted to a union of string literals (`name as BaseEvalHelper`) or a number asserted to a union of number
literals is held at its real type, the string or the number (`heldOf`: a source of one primitive family is read as
itself). Handed to an operation of the default library whose parameter is the union (`HELPERS.has(name as Helper)`,
`KEYS.includes(k as Key)`), it was refused: "this slot reads it as its declared type". In the local census (section 6 of
the result file) this stops five units of one gemini-cli file, four of them through the type-guard helper they call
(`isBaseEvalHelper(name): name is BaseEvalHelper`).

The reading (`common.mjs libraryFamilySlot`, called by `carried`): such an argument is carried when its real type is
one primitive family and the parameter's type is of that same family. The translator reads a union of string literals as
`string` and one of number literals as `int`, which is the real value's own Dafny type, and it reads a library operation
exactly over that type (`name in items`). So the slot reads the real value as JavaScript does.

Why it is sound: the only reading of the narrower union that the translator makes is a `switch` over a value typed by
the union, taken as exhaustive when its cases name every literal (`translate.mjs`, "a literal union exhausted by case
literals"). A library operation makes no such reading. A same-file callee's parameter (read once more at Any, `heldCall`),
a field or an element of the union type (where other code may switch over it) and lean's own number operations
(`lean-number.d.ts`) are not taken. The rule only carries a value whose real and declared readings are one Dafny type, so
there is no false proof for a break to show.

Pair `held_library_family`: isHelper and isSmall proved, isSmallBumped not proved (witnessed by lane B). Red on the
shared head (the translator refused the parent file).

## 6. key-order and copied-argument: a `new` of an imported class is the outside constructor's object (lane w9cu3)

The census' `new` sub-case of key-order ("a `new X`, whose constructor makes its keys in an order this reading does not
hold": six units on the hard set, among them the truth unit of n8n#42311~h3) was not a class of the file at all. Every
such `X` was imported. `keyOrderOf` took the name's first declaration, and an imported name's first declaration is its
import specifier: a node of this file that declares no class. So the test "a class of this file" held, and
`classKeyOrder` had no class to read.

The reading (`translate.mjs classDeclOf`): the name is the binding it denotes, the alias resolved as `common.mjs
originOf` resolves it. A class of another module is the outside constructor's object (`own`, as an outside call's answer
is); an unresolved import has no declaration and is `own` as well. A class of this file keeps `classKeyOrder`.

The same units then stopped at copied-argument: such an object, nested in a value handed to a call that may keep it
(`new HttpProvider(got, new AdvancedMatcher(jmespath))`), had no part in the handed skeleton ("a new object whose inner
identities this reading does not fix"). Only literals, library classes and element-keeping copies had one. The outside
constructor's object holds the outside's function of the world and of its arguments. The constructor is an effect call
that hands each argument through `handedArg` (an existing object bare, a fresh one as `handed_fresh`, a named site by its
number), so the `new`'s own value names every identity inside it. Its part is now the class (`outsideClassNew`), named by
the binding it denotes (`common.mjs importIdentity`), not by its text. A class of this file (its constructor is this
program's), a library class (`fixedFresh`, as before) and a constructor read without the world are not this form.

Why it is sound: the alias resolution changes which declaration is read, never what a declaration means. An imported
instance is handed as the outside's object, exactly as an outside call's answer is, and the caller's own test
(reorderings before the hand) still applies to it. The skeleton part adds no identity the value does not carry: two
handed terms are equal only when the constructor's call terms are, and those carry the arguments' identity terms. Neither
rule has a false proof for a break to show. `LEAN_BREAK=import-new-class` and `LEAN_BREAK=outside-new-parts` refuse the
units again, and the pairs go red (no theorem). Pair `handed_outside_new` holds the identity rows: wrapping a copy of the
kept cell (`new Wrap({ s: e.s })`) is not proved and lane B witnesses it, because the copy is handed to the constructor as
a fresh object.

Pairs: `key_order_imported_class` (an imported instance handed alone and inside a literal; a literal reordered around it,
and swapped constructor arguments, not proved and witnessed), `handed_outside_new`. Both red on cc324c1c28.

What stays refused: an outside instance whose argument is a name holding another new object, nested inside a named site
(`new PageSpeedProvider(httpProvider, …)` inside the array handed to `new ProviderRegistry([...])`: copied-argument, "a new
object a name holds", Checkmate#3979's `buildWorker`). The skeleton names a site's interior only where it holds no named
part.

## 7. key-order: the result of a same-file call is the record its callee's returns build (lane w9cu3)

`keyOrderOf` refused every record a same-file call returns ("the result of the same-file call f, a record it builds in an
order this reading does not hold"): four units in the records, among them n8n#41972~h2's truth unit `storeInbound`, which
hands `buildAttachmentFileLocation(…)`, an outside builder's answer, to the outside.

The reading (`translate.mjs calleeKeyOrder`): the callee's returns are read in the callee, with `currentUnit` the callee:
- every return gives one order; a return holding no record (`undefined`, a primitive, an any value) takes any, as a
  choice already reads it; returns of two orders, or a choice in the callee's body (its test is the callee's, not a term
  of the caller), are refused;
- each plain parameter is the caller's argument, read in the caller (`opts.params`); a default the callee makes is read
  in the callee; a destructured or rest parameter handed a record the caller built is refused;
- an own part inside the result is the caller's own object only where the caller reorders nothing its type reaches
  before the hand (`own`, at the caller's hand: every reordering in the callee runs before it);
- not read: a this-call a subclass may replace (`thisRequest`, as `reachedCallee`), a call through `.call` or `.apply`, a
  generator, a callee on a cycle of such reads.

Why it is sound: the order beside the value is the one the callee's text builds, read on each side from that side's own
callee. A changed callee is also another term: copied-argument names a same-file call's handed result by the code the
callee reaches (`handed_call_<hash>`). A caller's literal through a parameter is handed with its order at the callee's
own call (same-file-key-order, lane w9y). So the reading admits; it closes no false proof of its own.
`LEAN_BREAK=callee-result-order` refuses the result again, and pair `key_order_callee_result` goes red (no theorem). Its
rows: `built` (the callee's literal reordered) and `viaHelper` (the same result handed through a same-file helper) are not
proved and are witnessed by lane B; `throughParam` (the caller's literal reordered through a parameter) is not proved and
witnessed; `builtLocal`, `maybeBuilt` (a record or `undefined`) and `located` (an outside builder's answer) are proved.

What stays refused: a method of an exported class a subclass may replace (n8n#41959 `this.llmVisibleMessages()`), and a
callee whose returns differ in order or depend on a choice.

## 8. type-assertion: a held value written into a field no code of the file reads (lane w9cu3)

A held value written into a field in place (`live.promptsInQueue = mapped`, `o.n = x as number`) was refused:
"this slot reads it as its declared type". outsideSlot (w1g) took only an argument of an outside call. On the hard set this
form stops cline#14078's `applyQueueSnapshot` and `performTransportRehydration` (`promptsInQueue`) and three units through
`loadArchivedMessages` (`messages`).

The reading (`common.mjs unreadFieldWrite`, called by `outsideSlot`, so the lint, the translator and `nonNullHanded` take
one test): the right side of a plain `=` write of a named field is the outside's slot when no code of this file reads the
field. A read is any use of the field's declaration in the file other than a plain write target, a literal's own key or a
declaration: a member read by name or by a literal key, a compound or update write, a destructuring (a binding pattern or
an assignment pattern naming it). Any enumeration of an object of a type holding the field also counts as a read: a spread,
`Object.values`, `entries` or `assign`, a for-in, a computed key. An any or unknown object counts as holding it. The
translator writes the record with `ext_Any_as_<T>(v)`, the outside slot's conversion (`convertToD`), and stores it as
before.

Why it is sound: the field's readers are other files' code, which reads the value as it is. No statement of this file
reads it as its declared type, so the uninterpreted conversion is the only reading of it here, and two records are equal
only when the written values are. `LEAN_BREAK=assertion-read` (lane w1g: the outside slot's conversion stops reading its
value) proves `setOther` of pair `held_unread_field`, which writes the other argument and which lane B witnesses: the false
proof the conversion closes. `LEAN_BREAK=unread-field` takes no field write for an outside slot, and the pair goes red (no
theorem).

Escape fixture `type_assertion.ts` (`o.n = x as number` into a field nothing in its file read) is admitted by this reading.
It is re-cut to the shape still refused: the unit reads the field back (`return o.n + 1`), a declared-type reading.

What stays refused: a field this file reads (`live.messages`, read at lines 1156 and 1363 of cline#14078's file), and an
element store.

## 9. Investigated, not landed: `x!` read by the unit itself (lane w9cu3)

The real reading of `x!` that the unit reads itself is the erased `x`. On absence, each operation does what it does on
`undefined`: a member read, a call, an element read, a for-of or an array spread throw a TypeError; `+` gives NaN or a
string; a template gives "undefined"; an object spread adds nothing. The census' units of this kind (hard: n8n#41943's
`handleNodeErrorOutput`, `sourceData!.previousNode` inside a try in a loop; typescript-go#4642, `this.toPath!` handed to a
same-file constructor) need the first group. That group is a throw in the middle of an expression. The value reading has no
channel for it: `translate.mjs` refuses `reduce` without an initial value for the same reason ("which this reading of a
value has no channel for"). Hoisting the test before the statement, as the payload reading does, would drop the effects
the statement runs before the read. So the operation side is a throw channel in the value reading's expressions, which is
a change to the reading itself, not to one construct. The number side (`undefined + 1` is NaN) is lane w9db-number-model's.
Neither is landed here.

## Next (in the census' order)

- key-order, the rest: an own object whose type an `unknown` slot reaches, where the unit stores a built record into a
  container (cline#14078 `handleEvent`, `performTransportRehydration`: `typeReaches` through `Record<string, unknown>`);
  a choice between records of different key orders that is no plain test (n8n#41951, #42094, cline#13652).
- copied-argument, behind section 6: a named new object inside a named site (Checkmate#3979 `buildWorker`).
- non-null-assertion: the throw channel of section 9.
- type-assertion, the rest: a held value written into a field the file reads, a held spread source of an object literal
  (n8n#41805 `compactEnv`'s `Object.entries(merged)`), a callback over a held array (its parameter at Any).
