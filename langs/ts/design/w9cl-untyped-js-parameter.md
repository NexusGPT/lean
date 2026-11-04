# w9cl: a JavaScript parameter with no declared type gets a type proposed from its uses

`exec/proposed.mjs`, read by `exec/spec.mjs specOf`. A parameter of a JavaScript unit with no TypeScript annotation and
no JSDoc type was `any`: lane B drew lean's handle for it (a record of the fields it reads, when the usage shaped it),
and the declaration a unit no parent holds is checked against (`spec.declared`, `exec/declared.mjs`) admitted every
value, so a throw on a handle was a fault admitted only because the parameter is any (`wide`). The proof lane refuses
the unit by name (`untyped-js`, `common.mjs untypedJsUnit`) and still does: a proposal is a claim about intent, never a
proof basis.

## What changes

- **The declaration.** A grounded proposal replaces `any` in `spec.declared`: a drawn input is admitted only when it is a
  value of the proposed type (`declared.mjs member`, as for a declared type). A leaf no use types is `unknown` there
  (`all`: every value). A caller's type JavaScript inferred keeps its `any` leaves as `unknown`.
- **Lane B's draw.** The proposal is an option beside the handle lane B drew before (a union): no draw it made is lost.
  For a unit read against its parent (`run.mjs`, usage-shaped), only the for-in dictionary is added beside the shaped
  draw, drawn first while walking.
- **The record.** `spec.proposed` (not enumerable) lists each untyped parameter with its proposal or none; a unit no parent
  holds records `new:proposed-type` (`param`, `type`, `from`, `uses`, the claim) so a comment can name the type its facts
  rest on. The rows of a changed unit are pr.mjs's (a merge lane's file): the hunk that would carry it is in the result.
- **A parameter nothing grounds** (never read, only tested for truth, only handed on) has no proposal: it stays `any`,
  and the unit's refusal keeps its named reason.

## The rules, one per use kind (the precedence is this order)

- `call-site`: a same-file call of the unit passing a typed argument: the argument's type, literals widened; several
  callers: their union. An untyped argument, `{}` or `[]` grounds nothing.
- `sibling-jsdoc`: a `@param {T} name` on another function of the file for the same name: T, when every such tag agrees.
- `property`: a read `p.f`: a record holding f (required; `?` when the unit tests it with `in`), f typed by its own uses.
- `method-call`: a call `p.m(..)`: a record whose m is a function of the called arity.
- `number-method`: a call of a method only Number.prototype holds (`toFixed`, `toPrecision`, `toExponential`): number.
- `call`: a call `p(..)`: a function of that arity.
- `operator`: arithmetic, ordering, unary minus or plus, an argument of a Math function: number.
- `string-method`: a string method on p (usage.mjs STRING_ONLY), a prefix or suffix test: string.
- `literal`: a compare with a literal: its type; `null` and `undefined` join another kind, never alone.
- `typeof`: a `typeof p === "k"` test: each tested kind (`object`: a dictionary of unknown when no read shapes it).
- `array`: numeric indexing, iteration, an array method: an array of the element's uses.
- `length`: `.length` alone: string or an array.
- `conversion`: p handed to a numeric conversion (`Number`, `parseInt`, `parseFloat`, ...): string.
- `for-in`: `for (k in p)` with `p[k]` read: a dictionary. Its keys are the strings the loop tests k with: a compared
  literal, a prefix or suffix (with `k` beside it), an `includes` text, a conversion's texts when k is converted
  (`exec/conversions.mjs`), one sample of a pattern k is matched with (`exec/regex-sample.mjs`, seeded), that sample with
  a suffix or prefix the loop tests inside the pattern's branch when the pattern still matches it, and `k0`. Each key a
  test names takes the value the branch that test governs reads (`byKey`): a string method on `p[k]` or on an alias
  (`const v = p[k]`), a `typeof v` test in the branch's condition, a for-in over the alias (its own dictionary, one level
  deeper). A negated test whose branch only leaves (`if (!m) continue;`) governs the statements after it. A key with no
  such branch takes the dictionary's value: the union of what every alias's uses say.

Nothing here reads a repository's name, a file's name or a unit's name: only the unit's syntax and the checker's types.

## Breaks (tests/break.mjs)

- `w9cl-proposed-type`: no proposal; every untyped parameter stays `any`, drawn as before, none recorded.
- `w9cl-dict-keys`: a keyed dictionary draws `k0`, `k1`, ... as any other (`exec/gen.mjs`).
- `w9cl-key-branches`: every key of a proposed dictionary takes the dictionary's own value.

Pairs `untyped_js_proposed` (the use kinds, the record, the admission: a unit that only reads `data.toFixed` after a
number compare no longer claims a fault on a handle) and `untyped_js_for_in` (byDay, totals: WITNESS, PASS-bounded under
the first two breaks). `tests/w9cl-untyped-js.mjs` checks each rule and fails under `--break`. three.js#34309~h3 is
PASS-bounded under each of the three breaks and WITNESS with all three on (the result file).

## Soundness

A proposal only narrows what a unit no parent holds is admitted on (fewer inputs admitted, never more: `any` admitted
all) and adds draws to lane B (a union beside the old draw). A WITNESS is a difference between the two versions on a
drawn input, whatever the input's type; a new-unit fact now rests on the proposed type, which its record names.
