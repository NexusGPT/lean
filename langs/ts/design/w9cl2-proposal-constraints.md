# w9cl2: a proposed parameter type adds no constraint the program does not hold

Lane w9cl (design/w9cl-untyped-js-parameter.md) proposes a type for every JavaScript parameter that declares none
(exec/proposed.mjs proposeParams). The proposal becomes `spec.declared`, and lane B draws from it beside its handle. A
proposal is a hypothesis about a parameter. It may narrow what lean draws. It may never change what the program means,
and never what the program's own type check accepts. Two rules bound it. Both are in exec/proposed.mjs and are applied
by exec/spec.mjs specOf, before the proposal is used.

## Rule 1: a position with a declared contract keeps it (`contractsOf`, `contractOf`)

A parameter's contract is the parameter type that the unit's position declares, read through the spec's own type
checker (the program lean already reads the file with). These positions have one:
- **override**: a class method whose class extends another that has a member of the same name. A static method reads
  the base constructor's static side.
- **implements**: a class method whose class implements an interface (`implements`, or JSDoc `@implements`) that has a
  member of the same name.
- **slot**: one of these:
  - a function expression or arrow whose position types it (TypeScript's contextual type: a callback argument of a
    typed call, an initializer of a typed binding, a typed property);
  - an object-literal method whose literal is contextually typed;
  - a unit handed by name to such a position anywhere in the file (an argument, an initializer, an assigned value).
- **declaration**: a signature that a declaration file (`.d.ts`) holds for the unit's own symbol.

A signature whose declaration is the unit itself is the unit's own reading, never a contract.

The rule, for each proposed parameter with a contract:
- **The contract types the parameter** (every signature's type for it is a type, not `any` or `unknown`): the
  parameter takes the contract's type (one signature's, or their union). The proposal's type is replaced and recorded
  as `contract: { from, at, was }`. Lane B draws from the contract's type beside its handle, as it drew from the
  proposal.
- **The contract declares nothing for the parameter** (`any` or `unknown`): the contract accepts every value. A
  proposal can only be narrower, so it is withdrawn (`withdrawn: { rule: 'contract', from, at }`). The parameter keeps
  its previous reading (`any`).

A contract that passes nothing at the parameter's position (a base method with fewer parameters) is no contract for it.

## Rule 2: a proposal that adds a diagnostic is withdrawn (`withdrawnBy`)

The unit's file is type-checked with the remaining proposals written in place, and compared with the same file without
them.

**The written proposal.** Each proposal is written as an inline `/** @type {T} */` on its parameter, where T is the
proposal's spec as lean admits it (exec/declared.mjs), and no more:
- a leaf that no use types is `any`;
- a function is `(...args: any[]) => any` (it is admitted whatever its arity);
- a record is open: `[k: string]: any; [k: symbol]: any` beside its fields (design/open-datatype.md: a key the type
  does not name may be present);
- a dictionary whose value depends on its key (`byKey`, lane w9cl's for-in rule) is written with each such key and its
  value, and `any` for the rest. TypeScript has no type that pairs a loop's key with the value read under its test.

**Arity.** Every untyped parameter of the unit also takes an initializer of `any`. In a JavaScript file, a type on one
parameter makes every parameter required (TypeScript's JS rule). The program does not say that, so the arity stays as
it was.

**The comparison.**
- **Options.** Both readings run with the program's options, but with `noImplicitAny` and `strictNullChecks` off. The
  question is whether a proposal contradicts a type the program holds. A strictness the program itself does not meet
  contradicts nothing: a value TypeScript leaves implicitly any, or an absent value under strict null checks. Once a
  parameter is typed, these surface in code the proposal does not touch.
- **What counts as added.** A diagnostic is added when the file without proposals has none of its code at the same
  place (the edit offsets are mapped back), or when it lies inside a written type. A diagnostic at the same place can
  reprint its message with the new parameter type; it is still the file's own.
- **The program.** It is rebuilt over the same roots, reusing every other file's source. The relaxed base is built once
  per program and file. Results are remembered per file text, unit and proposals.

**Attribution.** A diagnostic names a parameter when:
- it lies inside that parameter's written type;
- it is at a read of the parameter, or of a name its binding pattern binds;
- it is at an argument a same-file call of the unit passes in that position;
- or its message quotes the parameter's name.

A named diagnostic withdraws the proposals it names. An unnamed one withdraws every proposal of the unit. The
proposals left are checked once more, and any diagnostic they still add withdraws them all. A withdrawn proposal is
recorded as `withdrawn: { rule: 'diagnostic', code, message }`, and the parameter keeps its previous reading (`any`).

## The record

`new:proposed-type` (exec/new-unit.mjs, a unit no parent holds) states:
- a kept proposal, with `type`, `from`, and `contract` when rule 1 replaced it;
- a withdrawn proposal, with `type: null`, `proposed` (the withdrawn type), and `withdrawn` (the rule and, for rule 2,
  the TS code).

The two hooks lane w9cl left are applied:
- exec/run.mjs puts the kept and withdrawn proposals on lane B's bound (`bound.proposed`);
- pr.mjs gives each one a `new:proposed-type` row record whose reason names the type, or the withdrawal and its code.

## Break rows

| row | what it undoes | flips |
|---|---|---|
| `w9cl2-contract` | `contractsOf` reads no contract: a proposal stands where an overridden or implemented member, a typed slot or a declaration file declares the parameter | pair proposal_constraints Label.put, Label.pad, shown (3 rows); tests/w9cl2-proposal-constraints.mjs part `contract` |
| `w9cl2-diagnostic` | `withdrawnBy` type-checks nothing: a proposal that adds a type error the program does not have stands | pair proposal_constraints label (1 row); tests/w9cl2-proposal-constraints.mjs part `diagnostic` |

Under `w9cl2-contract` alone, Label.put's narrower proposal (string) is still withdrawn, by rule 2 (TS2416). That is
the second rule covering the first; the row still flips, because the parameter no longer takes the base's type.

## What it does not do

- It reads no repository's name, and no instance of any set.
- It does not make a proposal wider to fit a diagnostic. A conflicting proposal is withdrawn, and the parameter keeps
  what it had before lane w9cl.
- The proof lane is unchanged. An untyped unit is still refused (`untyped-js`), and a proposal is never a proof basis.
