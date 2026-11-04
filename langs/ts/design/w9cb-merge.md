# w9cb: the admitted inputs (w9av) merged onto the shared head (w9bh + w9bs + w9bk)

Lane w9av (`design/w9av-admitted-inputs.md`) was built on 5d6fef8ef1. The head it merges onto (878aadabb6) holds, on
top of that base:

- w9bh's merged case record and through-callers path (`design/w9bh-merge.md`: w9as, w9bg, w9be);
- w9bs's mechanisms (`jsdoc-this`, the world walk);
- w9bk's budgets.

Git conflicted in `exec/new-unit.mjs` and `tests/new-unit-test.mjs`. `declared.mjs`, `spec.mjs`, `new-test.mjs` and
`tests/break.mjs` merged with no conflict. Two of those places still disagreed in meaning (items 3 and 4). w9av's side
takes the head's shapes everywhere. Every w9av mechanism stays behind its own `LEAN_BREAK` (`w9av-unresolved`,
`w9av-stand-in`, `w9av-unread-type`, `w9av-cut-leaves`), and the merge adds no break of its own.

## The shapes the sides disagreed on

1. **The case record of runNew's call** (new-unit.mjs runNew).
   - w9av's side had the old inline `caseOf(callbacks)`. It pushed a case that asked the world only when its requests
     were a callback's calls (`world: true`). It marked a stand-in's closed case `standIn: true`.
   - The head builds every case through w9bh's `callCase` (the head's record: drives an array, callbacks, the world's
     answers). Under `new-test-world`, any call that asked the world is a case.
   - **Merged: the head's `callCase`, with w9av's counts and mark on top.** A stand-in input counts in
     `reach.standIn.{inputs,closed,world}`, not in `admitted`, `closed` or `world`. Its case, closed or world, carries
     `standIn: true`. A stand-in's closed call still stops before the fact readings (`if (only) continue`), so no fact
     rests on one.
   - w9av marked only the closed case, because on its base a world case with no callback was no case. On the head it
     is one, so it gets the mark too. No reader branches on the mark: the writer's refusal reads the arguments
     (item 3).
2. **A caller's draw** (new-unit.mjs `callerCases`, w9be through w9bh). It admits by `admitted(...)` alone, with no
   stand-in. **Merged: left as the head has it.** A stand-in is w9av's rule for runNew's draw of the unit, and its
   census is runNew's. A caller whose own parameter type is unresolved draws no case of the helper, as before. (See
   "What stays out".)
3. **The writer's input reason** (new-test.mjs `usableCase`). w9av split the head's `world` refusal: a case whose
   arguments hold lean's handle is refused as `input` (`an input the test cannot build`), not `world`. On w9av's base
   it read `holdsWorld(c.args)`.
   - On the head, `plain` already reads `c.argsShown ?? c.args`: an argument handle the call read member by member is
     rebuilt as an object of the world's answers (w9al `inputArgs`, set by `worldOf` before `usableCase`).
   - **Merged: `holdsWorld(c.argsShown ?? c.args) ? 'input' : 'world'`**, the same view `plain` reads. Only a handle
     the test still cannot build is called an input it cannot build.
4. **The census's parameter types** (new-unit.mjs `refusedParams`).
   - w9av names each declared parameter's type as written, by index into the function's parameter nodes.
   - On the head, w9bs (`spec.mjs`, `jsdoc-this`) puts a JSDoc `@this {T}` receiver at slot 0 of
     `declared.params`. The node list has no node for it, so every row after it would show the next parameter's type.
   - **Merged: when `declared.params[0]` is `this` and the first node is not a `this` parameter, the node list gets a
     slot for the receiver**, and that slot's type is the `@this` tag's type expression. A stand-in for an unresolved
     `@this` type is admitted as any parameter's (`declared.mjs member` reads the receiver's spec like any other).
5. **The test file's header and fixtures** (tests/new-unit-test.mjs).
   - The head's header (w9al … w9bh) is kept whole.
   - w9av's four mechanism lines are added under their own lane heading.
   - w9av's "plain checks" paragraph is dropped. It was the base's text, which the head had already rewritten.
   - The fixture names: the head's three lines, with `admitted` added. w9av's checks call
     `run(unit, admitted, m, 12)`, which matches the head's `run(unit, file, m, n, project)`.

6. **A stand-in's closed call in the writer: refused, or a test on lean's input stub** (new-test.mjs `writeNewTest`
   gates, w9al `inputHandles` / `inputArgs`). This is the one disagreement in behaviour, not only in shape.
   - On w9av's base the writer had no input stubs. A case whose argument is lean's handle was refused: `an input the
     test cannot build`. w9av's checks `w9av-unresolved` and `w9av-unread-type`, and its pair `new_unit_test_inputs`
     (`spanLabel`, `tagged`), said so.
   - The head (w9al) restates an argument handle `argN` as an input stub: an object of the answers lean gave its
     member reads, `{}` for one never read. The case's self-check runs the unit on that stub.
   - **Merged: the head's input stub.** A stand-in that is never read is `const input_arg0 = {};` in the test, and the
     self-check passes:
     - `spanLabel`: 3 of 3;
     - `tagged`: 2 of 2, `input_arg0` and `input_arg1_a_b_c_d_e_held`.
   - This is the route w9av's own note leaves open ("a test only if the test built a stand-in argument and the
     self-check verified it"). The head already holds that mechanism for an argument lean answers member by member.
   - A stand-in is still no fact (`w9av-stand-in`: `spanRequired` claims no fault). The test is a case of the test
     alone, checked by its self-check.
   - w9av's `input` reason stays for a handle no input stub restates. With the head's gates first, that is mostly a
     case under `new-test-world`, where no stub is made.
   - The two checks and the pair now assert the test and the stub. Under their own breaks they are still red: no
     stand-in, so no closed call and no test.

## What stays out

- **Stand-ins through callers** (item 2). A helper reached only through an exported caller whose parameter type is
  unresolved draws no case. With a stand-in, the case's argument would be lean's handle, which the writer refuses as
  `input` unless the call read it member by member.
- Everything w9av's note lists as open:
  - the 25 units that read their unresolved argument;
  - the 3 stand-in-closed units' tests;
  - a nested `any` / `unknown`;
  - lane B's structural extra key.
