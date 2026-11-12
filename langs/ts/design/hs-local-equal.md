# Local congruence: a unit proved equal from its differing expressions (lane hs-local-equal)

Code: `langs/ts/local-equal.mjs` (`localEqual`), called by `check.mjs` (`localProof`) wherever lane A ends without a
proof and without an interface difference: the translation refused a construct (`translate-parent`/`translate-candidate`),
theorem.py failed, the lemma is unproved, unproved through a callee, withheld by the identity guard (`ASK:identity`), or
a number-bearing unit's doubles reading is unknown. Not after a WITNESS, not under an adapter (another claim), not when
lane B's record contradicts a library row, not after a solver counterexample lane B could not confirm.
Tests: `tests/hs-local-equal.mjs` (9 pairs proved, 15 refused, 2 break rows), pairs `local_equal_untranslated`
(PASS-proved; PASS-bounded under `LEAN_BREAK=hs-local-equal`) and `local_equal_refused` (PASS-bounded; PASS-proved
under `LEAN_BREAK=hs-local-equal-trust`).

## The claim

The parent unit `f` and the candidate unit `g` are equal (same result, same throws, same effects in the same order, for
every input and every state) when:

1. **The module outside the unit corresponds** (rungs.mjs `common`, `sourceGuard`, and the module tree with the unit
   masked equal): the same compiler directives, no reflection on source or scope (`eval`, `Function`, `arguments`,
   descriptors, `import.meta`, `with`), the changed function only ever invoked (never a value a reader could print or
   compare), the same resolution directory and compiler options. Without this a unit's observation can carry code outside
   its text: Checkmate#3398's `CheckController.constructor` changed only in its parameter's type, but the instance it
   returns holds the class's methods, which changed (lean's WITNESS there is right).
2. **The unit's two trees align except at sites.** Trees are compared as the engine evaluates them: grouping parentheses,
   type assertions (`as`, `!`, `satisfies`, `<T>`), type nodes, a trailing comma, and a literal's spelling (`'a'`/`"a"`,
   `0x10`/`16`) are dropped; the optional-chain flag is kept (`(a?.b).c` is not `a?.b.c`). A site is a pair of
   expressions whose evaluated trees differ, holding no function, class, JSX, `await` or `yield`; any other difference (a
   statement, a declaration, a binding, code inside an expression) refuses. Two sides whose evaluated trees are equal
   are proved by that alone (erasure).
3. **Each pair of sites is equal in every case of its operands' values.** The model (below) evaluates both sides of the
   site over a case split; in each case both must end the same way, with the same events in the same order. A site
   whose proof fails is widened to its enclosing expression, up to 4 levels (a callee alone is no value the call uses:
   `isNaN` and `Number.isNaN` differ, their calls on a number do not).

Why 1-3 suffice: run both units on one input in one state. Up to the first site the two runs execute the same text in
the same state, so they are in the same state there. A site's evaluation (3) makes the same events (the same operations
on the same values, in order) and yields an equal value (or the same truth in a test position, or the same throw); every
operand of the site denotes the same value on both sides, because it is the same text evaluated in the same state, at
the same point of the same event order. After the site both runs continue in the same state with the same value, and
the same argument holds at the next site. By induction over the run, the observations are equal. Code outside the unit
that the unit calls is the same code (1).

## The model of a site

- **Operands.** A maximal sub-expression the model does not take apart. A binding no code of the unit writes (a const,
  or a parameter or local of the unit assigned nowhere in it, closures of the unit included) is a variable: one value
  per run, read without effect, the same variable on both sides (named by its declaration's index in the unit; sites
  never declare, so the index is the same on both sides). Anything else (a property read, a call, a binding something may
  write, an expression outside the model) is an event: it may run code, so it is its own value at each evaluation, and
  the two sides' event lists must be equal entry by entry (operation, the terms of its operands).
- **Values.** A kind and a term. Kinds: undefined, null, true, false, NaN, zero (+0 and −0), a non-zero number, the empty
  string, a non-empty string, a zero / non-zero bigint, a symbol, an object, a function. undefined, null, true, false, ''
  and NaN are one value each (every NaN behaves alike under the operations modelled); the others carry a term (a
  variable, an event, a literal, an operation of terms). Two values are equal when their kind is one value and the same,
  or their terms are the same.
- **Operations** (ECMA-262 2024 section numbers):
  `!` and the truth of a test (ToBoolean 7.1.2: an object is truthy; `document.all` is outside the model);
  `&&`, `||`, `??` (13.13: the right side runs only when the left decides it); `?:`;
  `===` / `!==` (IsStrictlyEqual 7.2.15: NaN is never equal, +0 equals −0, kinds of different types differ, one-value
  kinds by kind, the same term (not NaN) is equal, else an unknown truth named by the sorted pair of terms, the same on
  both sides);
  `==` / `!=` (IsLooselyEqual 7.2.14: null and undefined equal each other and nothing else; operands of one type are
  compared strictly; operands of different types (a conversion, an object's valueOf) make the compare an operand);
  `typeof` (13.5.3; an object kind that may be a function is a term); `void`;
  property reads and calls: on null or undefined a TypeError (13.3.2), through `?.` the whole chain is undefined (13.3.9);
  a call of a non-function kind throws; the read and the call are events;
  `isNaN` (19.2.3: ToNumber first, so undefined is NaN, null/booleans/'' are not, a non-empty string is an unknown truth,
  a symbol or bigint throws, an object runs its valueOf: an event), `Number.isNaN` (21.1.2.4: no conversion), `Boolean`
  (20.3.1.1), each only when it is the default library's global (a local `isNaN` is an operand).
- **Cases.** Depth-first over the kinds of each variable, each event's result, and each unknown truth, when first read;
  a slot both sides read is one choice. At most 4096 cases a site.

## What the proof assumes, and when a type is used

The kinds of an operand are those of its checker type only when the type is true of the value; else every kind.
- A TypeScript file (`.ts`, `.tsx`, `.mts`, `.cts`). A JavaScript file's types are guesses: every operand takes every
  kind (`untyped_js` refused).
- `strictNullChecks` (or `strict`) on; else undefined and null join every type.
- A binding: its declared type holds no `any`, `unknown`, type parameter, index or conditional type (an operand typed
  `any` takes every kind: `any_operand` refused). A value narrowed from such a type takes every kind: `value instanceof
  Date` on `unknown` narrows to Date, but an object with an own `getTime` returning a string passes the guard
  (n8n#42766~h1; `isnan_narrowed_unknown` and the pair `local_equal_refused` refused). A binding whose type the checker
  inferred from its initializer is trusted only when the initializer is (a literal, or a trusted read).
- A property read: its receiver's type is trusted (recursively) and the member is no private name and is not read by
  an index (an element read takes every kind: with `noUncheckedIndexedAccess` off `xs[0]` is typed as present and may be
  undefined; `unchecked_index` refused). The declared shape of a trusted value is the inputs-hold-their-types
  assumption lane B draws under.
- An event (a property read, a call, a binding something may write) takes its declared type (the property's, the
  signature's return), never the type at the read: TypeScript narrows a second read of `o.a` by a test of the first
  (`o.a !== undefined && o.a.b`), and a getter may answer the second read otherwise (`reread_property_narrowed`
  refused). A binding no code of the unit writes holds one value a run, so its narrowed type is used.
- A call: only when TypeScript checked every return against its type — the callee resolves to a function with a body
  in a TypeScript source file and a written return type, and a method's receiver is trusted. A declaration with no
  body (the default library, a package's .d.ts, `declare function`) is a claim nobody checked: `JSON.stringify` is typed
  `string` and returns `undefined` for `undefined` (the census's one false proof, n8n#42766 `hostValueToJson`:
  `safeStringify(v) ?? 'undefined'`, `const safeStringify = JSON.stringify`; rows `nullish_after_json_stringify`,
  `nullish_after_declared_only`), and a Date's `getTime` may be an own property (`isnan_library_return`).
- check.mjs asks only where the unit's declaration is unchanged as a caller sees it (`sameInterface`): a changed
  parameter type is answered as an interface change (n8n#42251 `agentBodyIssues`, a `Pick<>` narrowed, stays
  PASS-bounded).
- Never through an assertion (`as`, `!`, `<T>`): an assertion states a type the checker does not check
  (`isnan_string`, `loose_string_number` refused).
- The same operation on the same values in the same state gives the same result (the events are compared, not run).
The certificate (`lanes.A.localEqual`) names each site (line, both texts, test or value position), its cases, the kinds
each operand took, these assumptions and the model's file.

**What would prove it wrong**: a value of a declared type that is not of that type where none of the refusals above
applies (a declaration file that lies about a package's return, a `JSON.parse` result held in a typed binding through
an annotation — `const x: number = JSON.parse(s)` is checked by TypeScript as `any` to number, so the binding's declared
type is `number` and is trusted: the proof assumes it); a user-defined type guard (`isNum(x): x is number`) that lies — the narrowing it gives within a declared union is used, and TypeScript does not check the guard's body; a getter or Proxy that answers one read differently on two runs
in the same state; `document.all`; an engine message that prints the expression's text where two sides spell one
operation differently (a `TypeError: x.y is not a function` is compared by the callee's evaluated text, so two callees
spelled differently are never one throw).

## What congruence does not cover: the loop bound (three.js#34734~h3)

`for (let i = 0; i < array.length; i++)` against `i <= array.length` is a difference in a statement's test whose
consequence is one more iteration, at `i === array.length`. Proving it needs: (a) the extra iteration's body reads
`array[i]` past the end and that read is `undefined` (no indexed property on the prototype chain: `array` must be known to
be an array or typed array by construction, here `new Uint32Array(...)`/`new Uint16Array(...)` in a branch of the same
function), (b) the body does nothing with `undefined` (`undefined === 0xffff` is false, the write does not run), and (c)
the loop ends after it. rungs.mjs `endIteration` (lane hs-dead-change) does (b) and (c) for a name declared an array; the
three.js file is JavaScript (no declared type) and `array` is assigned in a branch, so (a) needs a reading of the value's
construction across assignments. The census (final.md) found no such pair on the 447 pull requests (0 operator swaps on
identical operands of any kind), so it is not built.

## Measured reach (447 pull requests, final.md)

7944 changed units; 3092 differ only inside expressions, but 122 of them read the same leaves on both sides, and none
swaps an operator on identical operands. The mechanism proves what is in that class and true by types; final.md gives
the count on real code (`measure/scripts/reach.mjs`) and the fast-loop checks.
