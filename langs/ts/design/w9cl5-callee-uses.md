# w9cl5: a parameter's uses read through the same-file callees it is handed to

Lane B's usage reading (`exec/usage.mjs`) gives each parameter a tree of what the unit reads off it. lane w9cl's
proposal (`exec/proposed.mjs`) and the usage-shaped draw (`exec/spec.mjs`) are built from that tree. When the parameter
is handed to a same-file function and only that function tests it, the test has to reach the tree, or the draw never
gets past it.

## The class

An untyped parameter whose shape is tested only inside a callee. Before this lane the reading lost the test in three
ways:

1. **An alias made by assignment.** A local bound only at its declaration's initializer. `let s; try { s = e.stack }
   catch {}` (a getter that may throw is read inside `try`) made no alias, so `if (s)` and `typeof s === 'string'` said
   nothing of `e.stack`. This holds in the unit and in a callee alike.
2. **A callee's callee.** Callees were read one level below the unit, so a test two calls down was lost.
3. **A callee handed a second value.** Each callee was read once, so `f(a); f(b)` read `f` for `a` alone.

## The rules

- **assigned** (`w9cl5-assigned`): `x = chain` binds a local the walk has bound to nothing yet, as a declaration's
  initializer binds it.
- **depth** (`w9cl5-depth`): callees are read to `CALLEE_DEPTH` (3) levels, once per binding of their parameters (the
  chains handed, and `this`), at most `MAX_CALLEE_READS` (64) readings per unit.
- **the nearest reading decides** (part of depth): the unit and its first-level callees give a value its shape. The
  deeper reading fills only a node the nearer one leaves unshaped (no read beyond truthiness or a null or undefined
  test). Without this, a deeper callee that handles every kind of value overrides the kind a nearer callee tests for:
  node's `formatValue` tests every typeof and reads `byteLength`, `href` and `buffer`. formatError's `err.stack` then
  went from the string `getStackString` tests to a record-first union, and `ctx` gained 14 fields.

`LEAN_BREAK=w9cl5-callee-uses` turns all of it off.

## Where it lands

The tree feeds both the usage-shaped draw and the proposal. `proposed.mjs` needs no change: for the pair's `stackLine`,
`err` is proposed as `{ stack: string }` (`{ stack: unknown }` under the break).

## Measured

The census and the full numbers are in `lane/w9cl5-callee-uses-result.md`.

- Of 150 untyped parameters, 40 are handed to a same-file callee, and 11 trees gain.
- On formatError (node#66159), 28 inputs of 30 get past `getStackString` instead of 6.
- No benchmark verdict moves. The edit's difference needs a list `keys`, which spec.mjs's walk never draws there: a
  list's `.length` boundary is drawn as strings, and `keys`'s walk digit lies beyond n.

## Not landed: uncurried methods

`IndexOf(list, k)` read as `list.indexOf(k)` (node's primordials, `uncurry(X.prototype.m)`). With the walk as it is,
it draws `keys` as a string. Its witnesses on formatError were the PR's own block, and it cut node#66159~h2's reach
(28 to 2 inputs past line 2006). It is held on a local branch until spec.mjs draws a list's length boundary as lists.
