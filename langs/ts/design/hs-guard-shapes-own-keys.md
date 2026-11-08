# hs-guard-shapes: own-property tests as search moves

## The gap

A guard that tests an object for owning a key (`ObjectPrototypeHasOwnProperty(err, 'error')`,
`Object.hasOwn(o, 'k')`, `o.hasOwnProperty('k')`, `Object.prototype.hasOwnProperty.call(o, 'k')`, `Reflect.has(o, 'k')`,
`'k' in o`) reads the key's presence and nothing of its value. The reach search (exec/search.mjs changesOf) changes a
leaf to the unit's literals, a type's members and boundaries, a truth key to `true` (hs-truth-keys); it adds a field
only when the declared (or read-refined) record declares it. A key the record does not declare, read only through an
own-property test, is never a leaf: no draw holds it and no move adds it, so the guard falls the same way on every
input. The draws' representation reshaper (exec/repr.mjs `extra-key`) adds one undeclared name the unit mentions, the
first one: a unit that mentions other names before the tested key never gets it.

## Census

Over every PASS-bounded row of the two base runs (hard-all-w9fs-225fd49646, s75-w9fs-225fd49646; no dev run under
`/root/da-bench/hour` holds records), 75 reasons name a guard never flipped; one guard is an own-property test
(node#66159~h2, `ObjectPrototypeHasOwnProperty(err, 'error') &&` at 1994 and its twin `'suppressed'` at 1998). The full
table is in `/root/lanes/hs-guard-shapes/final.md`.

## The rule

unitBranches reads, in each target condition (the conditions whose arm or own text holds a changed line), the keys of
every own-property test whose key is a string literal (`ownKeys`: a call of a function named `hasOwn`,
`hasOwnProperty` or `…HasOwnProperty`, its `.call` form, `Reflect.has`, and `in`). changesOf, on every plain object of
the input: a key it holds is deleted; a key it lacks is set, to the first value its declared field admits when the
record declares it, else `true` (the test reads no value). Both in the meets' tier. Syntax only; no name of a unit, a
file or a repository. LEAN_BREAK=hs-guard-shapes-own-keys: no key is read.

## The pair

`tests/pairs/search_own_keys`: `labelsOf(err: Failure)` lists `cause` when `err` owns it; the candidate unshifts where
the parent pushes. The unit mentions `title` and `text` before `cause`, so the reshaper's extra key is not `cause`.
d720abb994: lane B PASS-bounded (`the condition at line 9 … never took its true branch`); with the rule WITNESS
(`arg0.cause set true`); under the break PASS-bounded.

## Measured

node#66159~h2 by hand (check.mjs, merge base against the mutant file, n 30 seed 1): d720abb994 PASS-bounded, 558
tries, lines 1996 and 2000 never completed; with the rule WITNESS in 279 tries, witnesses at 1996 (`arg0.error set
true`) and 2000 (`arg0.suppressed set true`).
