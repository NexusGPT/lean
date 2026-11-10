# w9g31: an `unknown` or `any` below a parameter's top admits every value

## The gap

A unit no parent holds is checked against its declaration (design/w1h-new-units.md): the declared types of its
parameters say which inputs it admits (exec/declared.mjs `member`), and only a closed call (an admitted input, no world
read) is a case of the proposed test (exec/new-test.mjs). A parameter typed `unknown` or `any` was marked `all`
(exec/spec.mjs declaredParams: every value is one of it), and so were the members of an untyped JavaScript pattern
(anyLeaves). An `unknown` or `any` anywhere else (a dictionary's value, `Record<string, unknown>`; a field; a list's
element) stayed a bare `opaque`, and `member` answered 'unknown' for every value at that position: a call on such an
input was never closed.

The search (lane hs-compared-members) shapes inputs at exactly those positions: `input.server.command` compared with
`typeof … !== 'string'` gets the move `arg0.server.command set 'lean'`, the run reaches the statements behind the
condition, and the writer refuses the case because the declaration reading does not admit the input. Measured on
cline/cline#13652 `resolveStdioTransport` (`input: { server: Record<string, unknown> }`): 3 of 38 statements, 1 case,
2 of 24 mutants killed, the search's 345 changes all refused.

## The rule

In `spec()` (exec/spec.mjs), an `any` or `unknown` type that is not the checker's error type (an unresolved name, which
names nothing and stays `unresolved`) is `{ kind: 'opaque' }` with the non-enumerable `all`, wherever it sits. The
serialised spec is unchanged (the property is not enumerable, as `unresolved` is). `member` then answers 'yes' there, as
it did for a whole parameter; the edge values of an `all` leaf (`undefined, null, 0, '', NaN, {}, []`, declared.mjs) are
drawn at nested positions too. TypeScript's own rule: every value is assignable to `unknown` and to `any`, at any depth.

What reads `all`: exec/declared.mjs (`member` :63 and :68, `refusalAt` :129, `standInShape` :50, the edge values :170);
exec/new-test.mjs :1677/:1688/:1706 already treat a bare opaque as `any` for the test's types; exec/new-unit.mjs :979
(`wide`) reads a parameter's top only, unchanged.

## What it subsumes

`anyLeaves` (spec.mjs, lane hs-newcode-tests) marks the members of an untyped JavaScript pattern parameter `all` on a
clone of the declared spec, and the specs a proposal or a contract gives (`typeSpec`), with an enumerable property. It
stays: a `structuredClone` of a spec drops a non-enumerable mark, and a proposed type's spec is cloned into
`declaredParams` (:320), so the enumerable mark is what survives there. The pair `new_unit_test_pattern_any` is now held
by both marks: it goes red only when both are off (`LEAN_BREAK=w9g31-nested-any,hs-newcode-tests-pattern-any`), which is
how the checks body runs it from this lane on.

## Bounds

None new: the change is the mark on a leaf the reading already had. A `cut` leaf (a type past the structure budget) and
an `unresolved` one keep their reading.

## Breaks

- `w9g31-nested-any`: a nested `any`/`unknown` stays bare; the pair's `return command.trim()` stays unreached (red).

## Pairs

- `new_unit_test_nested_unknown`: `commandOf(input: { server: Record<string, unknown> })`, `typeof command !== 'string'`
  then `return command.trim()`. Before (37f31ec50e): 1 case, 3 of 4 statements (line 10 unreached), 3 of 5 mutants,
  search `tried 13, kept 0, no change left`. After: 2 cases, 4 of 4, 5 of 5, search `tried 1, kept 1, every target
  branch reached`.

## What was measured

The twelve real units of lane hs-compared-members (measure/scripts/twelve.sh, n 30, seed 1), before (37f31ec50e, the
lane's table) and after: in the lead's run record (`/root/lanes/w9g31/measure/runs`). The quick set and the checks body
before the merge gate; the 75-bug slice and the hard set on the merged head.
