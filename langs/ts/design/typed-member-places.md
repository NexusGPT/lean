# A member of a world answer has a place (helper h29-typed, 28 Nov 2026)

## What was read
- First-wave trials hs230a, hs231a, hs232a (machine 2, `hrpeek.py <trial> <case> runEnds|worldChoices`): a component
  unpacks members of the answer of an imported hook (`const { a, b } = f(x)`). The world answers that call with ONE typed
  choice (`["typed", "module:<specifier>.<name>()#1", ...]`): the hook's inferred return type is a record, so the
  generator draws a plain object. The gate `if (a)` on an unpacked member was truthy on every draw, 0 of 300 traced tries
  named the member or the call, and the code past the gate (a callback holding the changed line) never ran.
- search.mjs guardChains gave the gate's chain as `f()`, `a`: the steps past a call are the world's, so no consumer of
  the chains (chain-absent-keys, read-chain-order) had a place to change; the meets record compares only, never a truth
  test; run.mjs readPlace names a place only for a fake, a drive argument or a `get` of a cached path (a member of a plain
  answer is read with no `get`).

## The rule (`LEAN_BREAK=typed-member-places`, exec/search.mjs)
1. guardChains: a chain whose root is a binding the file imports by name (neither a parameter nor a local of the
   unit), called directly (`f()`, `a`) or through members (`svc.read()`, `a`), carries, non-enumerable, `world =
   { path, keys }`: the world path of that call's first answer, `module:<specifier>.<imported name>[.<member>...]()#1`
   (fake.mjs request names it so), and the chain's steps past the call. The steps are unchanged, so every other
   reader of the chains reads what it read before.
2. searchInputs listFor: for each frontier chain (a target not reached whose other outcome the entry took, or an
   unreached statement target) that carries a place and whose keys hold no element or call step, a world change
   `{ at: ['world', <path>, ...keys], op: 'world', value: null }` in the meets' tier. fake.mjs `edited` sets the member
   of the plain answer by its keys; on a handle (an untyped answer) it changes nothing. Null is the absent value: it
   turns a truth test of the member and takes a nullish arm.

## Measured
Stand-in tests/fixtures/typed-member-places/pick (written for this rule; `--project` its own tsconfig, n 30, seed 1):
- rule off: PASS-bounded, `no input completes line 11 (return {): the condition at line 6 (chosenId) never took its
  false branch`, 0 of 300 traced tries name the member (the record's own line of the real case: the member's gate is
  never turned).
- rule on: WITNESS at the first search try, change `world module:./hooks/useChooser.js.useChooser()#1.chosenId = null`.
Stand-in tests/fixtures/typed-member-places/pager (JSX; the gate before an imported list component, the changed compare
inside the `renderItem` callback handed to it, on the answer of the hook's other member):
- rule off: PASS-bounded, `no input completes line 22 (...): the condition at line 20 (step.id === 'end') never took
  its false branch`: the form of the real case's line (the callback's own guard never turned, because no input passed
  the member's gate and the callback was never driven).
- rule on: WITNESS in 43 search tries (input: a fault taken back, then `...useChooser()#1.chosenId = null`); the
  callback is driven and the meets of `countsOf()#1.added` find the boundary.
Stand-in typed2svc (probe, a method of an imported object, `chooser.read(plan)`): switch off PASS-bounded with the same
line; on WITNESS, change `world module:./hooks/useChooser.js.chooser.read()#1.chosenId = null`.
Taken back: a namespace import (`import * as ns`; `ns.f(x)`). On its stand-in the world answers the call from the
untyped menu, not a typed record (the base is a WITNESS already, with the rule on and off): no gain, so no place.
- tests/typed-member-places.mjs: see the helper's handoff for the counts (no args exit 0; `--break` exit 1).
- The real case: see the helper's handoff (trace trials hs400a onward).

## Limits
- Only the first call's answer (`#1`); a hook called twice in one run has its later answers unchanged.
- Only named imports; a default or namespace import (`ns.f(x)`) gives no place.
- A world answer the call makes past the first call step (`f().g()`, `a`) gives no place.
- One value (null); a member that must be a particular truthy value is the meets' work (a compare records a pair).
