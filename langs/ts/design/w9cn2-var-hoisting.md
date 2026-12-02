# w9cn2: `var` is read with JavaScript's own scope, and the lint still names it

Lane w9cn (`var-scope.mjs`, design/w9cn-var-in-subset.md) lowered every `var` in `common.mjs normaliseApplyCalls`, the
one normalisation the lint, the lowering and the translator share. Its reading was JavaScript's (hoisted, one binding
per function), but the lowering also took the `var` away from the lint: no finding was left for the advice, the
converter or the escape fixture, and three suite rows went red (`escape for_desugar_var`, `advice var_conditional`,
`convert var`). The merge was reverted (473b47d30f). This lane keeps the one reading and fixes what it lost and what it
did not state.

## The reading (var-scope.mjs)

1. **Hoisting.** A `var` binds its name for its whole function (or the module). It is `undefined` until assigned. A
   list that `let` reads the same way is a `let` where it stands (one declaration, every use after it and inside its
   block, no hoisted reader, no closure or missing start value in a loop). Any other list is one `let` for the
   function: at the top, or just before the statement that holds it when no read can come first and no loop holds
   the block. Each declaration becomes an assignment.
2. **Start value.** The hoisted `let` says `= undefined` (and `| undefined` in its type) wherever a read may see the
   binding unassigned with nothing checking it:
   - a read before every declaration;
   - a type that holds `undefined`, `any` or `unknown`, or no type at all (TypeScript checks definite assignment only
     for a type without `undefined`: TS2454);
   - a JavaScript file the program does not check.

   This is new in w9cn2. w9cn added the start value only for a textually early read or an untyped JavaScript binding.
   So `if (n > 0) { var label: number | undefined = n * 2 } return label === undefined ? -1 : label` read `label` as
   lane A's unknown (`ext_uninit`) where JavaScript gives `undefined`. That unit is the pair `var_hoisting`'s
   afterBlock (node: afterBlock(0) is -1). A typed binding TypeScript checks keeps its type and no start value: every
   read the check passes comes after an assignment, and the lint's `definite-assignment` rule takes the reads it does
   not check (closures).
3. **One binding per function.** Two `var`s of a name are one `let`. A `var` in a loop body or header that the loop
   reads across turns (no start value, closures, a read after the loop) is one `let` outside the loop.
4. **What stays `var`**, refused by the lint with the reason in its message. Each is a rule of JavaScript's that the
   lowering does not state; none names a program:
   - a direct `eval` in the function (sloppy eval declares `var`s at run time, ECMA-262 19.2.1.3);
   - inside a `with` (its object is read before the binding, 9.1.1.2);
   - the name of a parameter of a function whose parameters hold a default or a computed key (the body's `var` is a
     second binding that starts as the parameter's value, 10.2.11 step 28);
   - the name of the catch binding around it (the `var` assigns the catch binding there, B.3.4);
   - a pattern or start value in a for-in/of header;
   - a module-level `var` with no place before what runs;
   - a namespace block.

   A lowering that throws leaves every `var` as written. The lint then refuses each one; it does not crash.

## The lint, the advice and the converter

- `normaliseApplyCalls` keeps a record per source file: `varReading(sf)` returns `lowered` (each list read with its
  scope, as written) and `kept` (each list left `var`, with why).
- The gate's `var` refusal says why the list stays outside: `` `var` is outside the subset here: <why>; use let or const ``.
- With `--advice` (the editor, the converter), each lowered `var` is an advisory finding: rule `var`, label
  `conditional`, at the statement as written. It stops nothing. The converter's `convert/var.mjs` decides its own
  precondition at the site. It rewrites `var` to `let` where the declaration stands when that is behaviour-equal, and
  lists the rest. The `convert var` row's `next` is now PASS-proved (it was PASS-bounded when `var` was refused).

## The escape fixture

The old `fixtures/escapes/ts/for_desugar_var.ts` had a `for (var i = 0; ...)` counter read only inside the loop, with
no closure. `let` reads it identically: node gives the same result on every input
(`/root/da-bench/w9cn2/work/js/for_desugar.mjs`). Refusing it would refuse a unit whose reading lean states, which is
the recorded answer (false, the unit stays refused). That unit is now the pair `var_hoisting`'s forCounter, admitted. The
escape fixture now holds a `var` lean does not read: a for-header counter named like a defaulted parameter, whose
default closure reads the parameter (node: `total([1, 2, 3], 10)` is 14; one binding would give 8).

The census fixtures (`tests/fixtures/census-message`, `census-report`) used a plain `var` as a convenient lint
refusal. They now hold the defaulted-parameter form, so they still test the census's refusal reporting.

## Checks

- Pairs:
  - `var_hoisting`: a read after the block, a read before the declaration (straight and in a loop), a loop body's
    `var` with no start value, closures over a loop's `var`, a for-header counter. Each has the JavaScript value node
    gives in its `why`, and two let-reading candidates are WITNESS.
  - `var_hoisting_break`: the breaks.
  - w9cn's `var_scope` and `var_scope_let` are unchanged and green. Each of their rows agrees with node.
- Breaks:
  - `LEAN_BREAK=var-hoist` (rule 1): no start value. afterBlock and readBefore are then not proved.
  - `LEAN_BREAK=var-one-binding` (rule 2): a loop's `var` is a `let` per turn. carriedLet is then proved, a false
    PASS-proved (node: 5 against 3).
  - w9cn's `var-scope` stays.
- Suite rows: `escape for_desugar_var` (lint and translate refuse, naming the defaulted parameter), `advice
  var_conditional` (`var` conditional), `convert var` (same text, applied and proved, wrong refuted), `convert
  labels`, `census-example-message`, `census report`, `refusal-path-space`.

## Not read

- A translator gap: a read TypeScript narrows to `never` (`x === undefined ? 0 : x` right after `let x = undefined`)
  is emitted as `ext_Any_as_int_Any(x.value)`, a Dafny type error. The hand-written `let` form hits it too, so it is
  not `var`'s. The pair's readBefore uses `start ?? -1`.
- Lane A reads a loop that makes closures as one opaque block. Closures over a loop's `var` are therefore decided by
  lane B (PASS-bounded / WITNESS) and never proved.
