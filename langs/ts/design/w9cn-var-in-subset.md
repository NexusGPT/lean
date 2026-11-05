# w9cn: `var` joins the subset with function scope

`var` was refused: the lint wrote `var` is outside the subset; use let or const` and the unit went to lane B alone
(`refused:var`). Now `var` is read with its real semantics. `var-scope.mjs` lowers the text that the lint, the lowering
(`lower.mjs`) and the translator read. It runs first in `common.mjs normaliseApplyCalls`, the one normalisation all
three share. Lane B runs the file as written, so its semantics are the engine's own.

## The cases, one line each

- **Plain**: `var` becomes `let` in place, three letters for three, so no position moves. This applies when each name
  of the list has this one declaration, and every use comes after the list and inside the block or case clause that
  holds it (inside the loop, for a loop header). A hoisted function declaration may read it only when every mention of
  that function comes after the list. When the list is in a loop or is a loop's header, no closure may read it and
  every declarator needs an initializer.
- **Read before the declaration**: the binding is a `let` at the top of the function, right after the body's `{`, with
  start value `= undefined`. Its type says `| undefined` (the TypeScript annotation, the checker's type, or the JSDoc
  `@type`). Each declaration becomes an assignment.
- **Redeclaration**: one `let` for the name, at the top or locally (below). Every `var` of the name, the first one
  included, becomes an assignment to it.
- **A loop's `var` shared by closures, or read after the loop**: one binding for the function, never one per turn.
  `for (var i = 0; c; u)` becomes `let i = 0;for (           ; c; u)`, the header's declarations moved just before
  the loop. A `var` in a loop body is one `let` outside the loop, and each turn's declaration assigns it.
- **Read outside its block** (`if (c) { var a = 1 } use(a)`): one `let` before the statement that holds the
  declaration. That statement sits in the innermost block holding every use, and no loop of the function may hold
  that block; otherwise the `let` goes at the top of the function.
- **Module level**: a module binding. Plain, it is `export let` / `let` in place. Hoisted, its `let` goes after the
  module's leading imports, on the last import's line. Imports are hoisted, so this is the top of what runs. Text put
  before a statement's leading comment would take the comment off that statement (a JSDoc `@import` or `@param`, which
  TypeScript reads). A module with no import and a leading comment has no such place, and its `var` stays refused.
- **Start value**: a `var` holds undefined until assigned. Lane A reads a `let` with no start value as an unknown value
  (`ext_uninit`), not as undefined. So a hoisted binding says `= undefined` wherever a read may come before every
  declaration, and always for an untyped JavaScript binding. A typed binding with no early read keeps its declared
  type and no start value, so TypeScript's own definite-assignment check reads it as it read the `var`.
- **Name already bound** by a parameter or a function declaration: no `let`; each `var` assigns that binding.
- **Destructuring**: plain, it becomes `let {a} = o`. Hoisted, it becomes `({a} = o)`. A for-in/of header over a
  pattern stays `var` (refused).
- **Namespace blocks** (`namespace N { var x }`): stay `var` (refused).

## Positions and lines

- Line breaks are kept: inserted text holds none, and a blanked span keeps its newlines. The check is a throw in
  `lowerVarScopes`.
- A hoisted binding is declared on the line of its scope's `{`, of the statement it precedes, or of the module's last
  import. Each declaration is assigned on its own line. So the reach probes, the statement list and every finding keep
  the lines as written.
- An insertion moves the positions after it. `lowerVarScopes` returns `toOriginal`, and `common.mjs writtenOffset(sf, o)`
  maps a lowered offset back. Two readers compare against the written text: the lint's quoted `text` (`ownText`), and
  `callbackUnits`' range match to the written callback units. Both read through it. Every other reader reads the
  lowered program alone.

## What it does not read

- A cycle of imports that calls an exported function of this module during this module's evaluation, before the module
  `var` it reads ran. The plain test counts an export as a mention after the list.
- Closures made in a loop body: the translator reads such a loop as one opaque block (its own limit, not `var`'s). The
  pair `var_scope`'s loopShared is lane B's PASS-bounded, its lemma not proved.

## Checks

- Pairs:
  - `var_scope`: read before, redeclared, after a loop, closures in a loop, module level, after a block, and a
    let-reading candidate (WITNESS).
  - `var_scope_let`: a redeclaration, and its let-reading candidate.
  - Both were red on c8eb6a1eef: the translator refused the parent file.
- Break: `LEAN_BREAK=var-scope` reads every `var` as a `let` where it stands. `var_scope_let`'s let-reading candidate is
  then proved, a false PASS-proved.
