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
dev units the base re-lint names the rule in (61 units of 800 re-linted; result file section 6).

| # | construct (rule) | reading | commit | first before -> after | alone before -> after | admitted | truth units |
|---|---|---|---|---|---|---|---|
| 1 | type-assertion: a held value through a same-file callee of any form | `common.mjs heldVariantUnit`, `heldCall`; `translate.mjs heldVariantCall`, `unitArgs` | e0d47f4621 | 42 -> 37 | 39 -> 34 | 3 | gemini-cli#27971 moves to its next slot (lever 2); n8n#42608~h2 is ts-strict at ba9f05c29a |
| 2 | non-null-assertion: `x!` handed to the outside | `common.mjs nonNullHanded`; `translate.mjs` case NonNullExpression | 7219cba547 | 13 -> 13 | 11 -> 11 | 0 (findings 44 -> 35) | none in the sets |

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

## Next (in the census' order)

- type-assertion lever 2: a held value as a callback's result, an array element or a field written in place (the
  gemini-cli#27971 truth unit's next slot): the sequence's or the record's element type at Any wherever the held value
  flows, a change of data types rather than of one slot.
- key-order (14 alone at head): a record handed to the outside read with its key order; the subcases are a record from
  a same-file call, a class instance, a choice (result file section 1).
- non-null-assertion, the rest: `x!` read by the unit itself outside the payload reading's statements.
