# Object identity in the value reading, the guard and the conformance bridge (lane w9de, 2026-11-05)

An object or an array has an identity apart from its contents (ECMA-262 6.1.7). `===`, `!==`, `==` and `!=` on two
objects (7.2.15 IsStrictlyEqual; 7.2.14 reduces `==` on two objects to the same test), `Object.is` (20.1.2.13
SameValue), and an array's `includes` (SameValueZero), `indexOf` and `lastIndexOf` (IsStrictlyEqual) over object
elements are identity tests. A copy (spread, `concat`, `slice`, `map`, `filter`, `Array.from`, a literal,
`Object.assign` into a literal, `structuredClone`) is a new identity; one object at two places of an input is one
identity at both places, so a write through one place shows through the other.

The heap core holds identity itself (a `Ref` per object, `Ref` equality, an input's shared object one cell). The value
reading does not: an object is a Dafny value, its contents, so two objects with equal contents are one value. Before
this lane every identity slot of the value reading compared contents: a copy and its source were equal (`b === a` read
true where Node reads false), and the conformance bridge built two trees for one shared input. The census on the last
full conformance run (`/root/runs/int3-conf/model.json`, 729 executable units, 98 disagree, 387 (input, side) rows):
the class array identity held 9 units (9% of the disagreeing units) and 220 rows (57% of the rows); aliased arguments 1
unit and 1 row.

## The reading (translate/identity.mjs, used by translate.mjs and heap.mjs)

Each operand's origin, in the function the test runs in:

- a parameter never rebound there (any assignment, destructuring target or for-of/in target rebinds it), read
  directly or through names bound once to it (`const b = a`; a `let` never rebound);
- `this` in a method;
- an allocation the expression makes (an array or object literal, a built-in `new`, a program class's `new` whose
  constructor returns nothing and that extends nothing, `structuredClone`, the library table's fresh arrays), keyed by
  its site, read directly or through names bound once to it; a rest parameter is a new array per call;
- `Object.assign(t, ...)` is `t`'s origin; `sort`, `reverse`, `fill`, `copyWithin`, `Map.set`, `Set.add` return their
  receiver's.

Anything else (an element, a field, a call's result, a name of an enclosing function, a module constant) has no
origin. The test is decided when both operands have an origin: the same origin is identical (true); two origins of
which one is an allocation are distinct (false: a new object is no object that existed before it, two sites are two
objects; a callback is a function of its own, so an outer allocation is no origin inside it, where the callback may be
handed that very object). Otherwise the test is one uninterpreted `ext_identical_<A>_<B>` over the two values, the
same term on both sides of a lemma; a search over an array literal is decided element by element where the elements
settle it, else it is `exists i :: identical(xs[i], x)` (indexOf, lastIndexOf: the first such index through
`FindIndex`), so `xs.includes(b)` and `xs.some((x) => x === b)` are one term. Decided tests keep their operands'
evaluation when an operand is more than a name.

## The guard (heap.mjs refCompare)

An uninterpreted test over values is not identity: a copy and its source are one value, so `identical(copy, b)` and
`identical(source, b)` are one term. The identity guard already withheld every value-reading lemma with `===` on two
objects; an undecided `Object.is` or search slot of an object is now exposed the same way (`identity comparison of two
references`). A decided slot is exact and is not exposed. Before, `Object.is` was an opaque call over values and a
search compared contents, with no guard: `[copy].includes(a)` against `[a].includes(a)` proved (pair identity_copy,
its break rows).

## The bridge (conformance/bridge.mjs sharedWritten, pair.mjs prepare)

The value reading holds each place of an input as a tree of its own. A read-only unit sees the same contents at every
place, so the trees answer as Node does. A unit the value reading writes through a parameter (it rebinds the parameter
and returns it after its result, `mutatedNames`) does not: an input where an object that parameter reaches is also
reached at another place (another argument, a field, an element) is outside the value reading's domain, counted with
its reason, never compared as two trees. The heap core's inputs are filled with their sharing (heap.mjs fill) and are
not affected.

## The datatype encoding

Unchanged: no identity field in the value reading's datatypes. Origins decide what can be decided statically; what
cannot is uninterpreted and guarded. An identity per value would make every record and array comparison of the value
reading an identity comparison, which the heap core already is.

## Checks

- `tests/model-identity.mjs` (and `--break`, red: 15 checks fail under `LEAN_BREAK=model-identity`): each slot's
  translation, the guard, `sharedWritten`, and the conformance step on identity_alias (the aliased written input
  outside the domain, no disagreement).
- Pairs identity_copy (three lane-A break rows: `Object.is`, `includes`, `indexOf` over a copy prove under the break, a
  false PASS-proved) and identity_alias (aliased writes, identity against contents; lane B WITNESS on every unit).
- The conformance step: the 10 known entries of the two classes retired (known-findings.json `about`).
