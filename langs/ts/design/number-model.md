# One reading of a number in every model lean runs (lane w9db, 2026-11-05)

A JavaScript number is a binary64 double (ECMA-262 6.1.6.1): it has a -0 of its own, and every result is rounded to
nearest, ties to even, so an integer past 2^53 is the double nearest it. Lean runs four readings of a unit's numbers:
the Dafny theorem (lane A, the faithful reading of doubles.md), the FP reading (translate/smt-fp.mjs, binary64 itself),
the executable model (the Dafny model compiled to JavaScript, run against Node by conformance/), and the counterexample
bridge (solve/counterexample.mjs: a Dafny model's input replayed in Node). This note is the rule they share and where
each one keeps it.

## The rule

- **The exact reading only where it is the binary64 one.** A number is exact (a Dafny int) only under the faithful
  obligations (doubles.md, rule C: integral sources, |v| <= 2^53, never -0, never NaN). On such values the exact
  result IS the double. Every other number operation is uninterpreted (`Math.__lean_<op>`). No path may leave an
  operation on a number the faithful reading did not see as one: that is an exact sum where Node rounds.
- **A -0 is a value of its own wherever a value is carried.** Inside the Dafny theorem the int has one zero, and the
  faithful reading keeps every value that may be -0 out of the exact operations and every observer of the sign
  (Object.is over a non-exact number, a division, a key) either uninterpreted or unplaced, so the theorem never
  equates two results Node tells apart by the sign. The executable model carries the sign it is handed.
- **A model value handed to Node is the double binary64 rounds it to.** Never a BigInt for a number, never a quotient
  of two rounded doubles.

## Where each reading keeps it

| reading | file | what |
|---|---|---|
| Dafny theorem | translate/faithful.mjs `typeAt` | `arguments[k]` is the k-th parameter with its declared type (common.mjs `argumentsIndexParam`, the predicate the translator's `typeOf` reads too), and an operation the checker types `any` over two number operands is a number (as translate.mjs `anyRetype`): `arguments[0] + b` is the double operation `a + b` is. Before, the faithful reading saw `any` and left the sum, and the translator then read it as the exact `a + b` (operands_arguments). Break: `number-arguments`. |
| Dafny theorem | translate/translate.mjs `call`, common.mjs `heldOf` | a faithful operation over a value read at Any (a held value; a callee's second reading at Any for a held argument) is the operator over Any (`ext_op_plus_Any`, as the binary reading reads `v + by` there), and its result is held as the binary rule holds it. Before, the operation's declared number slot refused the held value and the whole file fell back to the exact text with every unit unplaced: 3 files, 31 units of the suite (held_callee_args, type_assertions). Break: `number-held-op`. |
| executable model | conformance/bridge.mjs `intOf`, `negZero`, `modelDouble`, `keyZero`; model.mjs `canon`; heap.mjs `jsPrim` | a -0 handed to an int or real enters as BigNumber's own -0. Dafny's runtime BigNumber keeps the sign through `+ - *` and negation exactly as IEEE-754 does (-0 + 0 is 0, -0 * 5 is -0, -0 - 0 is -0; measured, conformance/number.test.mjs), and `==`, `<` read it as 0, as `===` and `<` do. Out of the model a zero is -0 or 0 by its sign, compared under SameValue; a Map or Set key or element is +0 (Map.prototype.set, Set.prototype.add: SameValueZero); `canon` names -0 apart, so a part with no body is applied to -0 and to 0 as two arguments in the product check. Break: `number-zero-sign`. |
| cause | conformance/cause.mjs | a difference of the sign is a signed zero either way: `signed zero: Node -0, the model 0` and `signed zero: the model -0, Node 0`. |
| counterexample bridge | solve/counterexample.mjs `jsOf`, exec/binary64.mjs `rationalDouble` | a model integer a unit reads as a number is `Number(v)` (ToNumber of a BigInt: round to nearest, ties to even), never the BigInt; a rational is rounded once, correctly (checked against Number's own decimal parse on 40,008 values). Break: `number-cex-exact`. |
| FP reading | translate/smt-fp.mjs, solve/fp.mjs | binary64 already (`(_ FloatingPoint 11 53)`, RNE; a model decodes through a Float64Array, -0 kept): unchanged. |

## What is left

- Object.is over two numbers the model holds exactly is `==` in the executable model, so at a -0 handed in it answers
  true where Node answers false. The Dafny theorem is sound there (the other side's `===` is `__lean_eq`, not
  congruent; the FP reading reads Object.is as SMT `=`, SameValue). An executable SameValue would need the translator
  to name it apart from `===` (a `Math.__lean_same`); no pair of the suite reaches it.
- A proof of one program against its own ensures (no `--core`) keeps the exact reading by design (doubles.md): it is
  not an equivalence and no conformance runs on it.
