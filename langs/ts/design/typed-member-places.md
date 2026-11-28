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
1. guardChains: a chain whose first step is `name()`, where `name` is a function the file imports by name (neither a
   parameter nor a local of the unit), carries, non-enumerable (`world`), the world path of the call's first answer:
   `module:<specifier>.<imported name>()#1` (fake.mjs request names it so). The steps are unchanged, so every other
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
- tests/typed-member-places.mjs: 5 checks, 0 failed, exit 0; `--break`: 3 failed, exit 1.
- The real case: see the helper's handoff (trace trials hs400a onward).

## Limits
- Only the first call's answer (`#1`); a hook called twice in one run has its later answers unchanged.
- Only named imports; a default or namespace import (`ns.f(x)`) gives no place.
- One value (null); a member that must be a particular truthy value is the meets' work (a compare records a pair).
