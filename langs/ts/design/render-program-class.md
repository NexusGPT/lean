# render-program-class: an object of a class of the program is read whole, its tag named

Switch `LEAN_BREAK=render-program-class`. Code: exec/fake.mjs `programClassOnly` (with `sandboxFunction`,
`PRIVATE_NAME`), read in `renderBody` where an object whose tag is not Object's was marked. Check:
tests/render-program-class.mjs on tests/fixtures/render-program-class.

## What was read

A hard-set pair (run h108f76, 28 Nov; a stream pipe of a runtime's own web streams, untyped JavaScript) read ASK:
"what lane B compares holds WritableStreamDefaultWriter, which lean cannot read without changing it: no same is
claimed" (exec/run.mjs, the render-total rule). The writer is a class of the code under check: its prototype holds a
`Symbol.toStringTag` data property, its state is symbol-keyed own fields (`this[kState] = {...}`), it declares no
private name. exec/fake.mjs gave every object whose tag is not `[object Object]`, and that is no box, no view, no weak
collection and no label-only record, the mark `{ $unreadable: <tag> }`, so the kind of a built-in with internal slots
(no reading) and the kind of an ordinary object a class of the program made (its tag a label only) were one.

## The rule

An object whose prototype chain, up to a realm's `Object.prototype`, has on each level a `constructor` that is

- a function of a sandbox realm (its own prototype chain reaches a sandbox's `Function.prototype`, `bindRealm`),
- not native code and no fake,
- whose text declares no private name (`#x`; the loader emits ES2020, where a private name is a WeakMap reached
  through `__classPrivateFieldGet` / `__classPrivateFieldSet` / `__classPrivateFieldIn`, read as a private name too),

holds no internal slot: its state is what lean already renders of any object of a class (its own properties, the
hidden and symbol-keyed ones, its prototypes' data). It is rendered as such with its tag as `$tag`, never marked. A
built-in, a class that extends one, a fake, a class with a private name: the mark, as before (no same is claimed).

What the rule does not read, as for any object lean renders before it: a state a closure or a module value holds for
the object and no property reaches. A module WeakMap keyed by the object is marked already (measured below).

## Measured (stand-ins, tests/fixtures/zz-probe-wide/ha-writer, `--n 30 --seed 1`)

| pair | before (LEAN_BREAK=render-program-class) | rule on |
|---|---|---|
| parent / same (equal, written apart) | ASK: holds SinkWriter | PASS-bounded |
| hidden / hidden2 (private field) | ASK: holds HiddenWriter | ASK: holds HiddenWriter (after the emit test; without it PASS-bounded, a false same) |
| parent / candidate (state set apart) | WITNESS | WITNESS |
| weak-t / weak-t2 (state in a module WeakMap, apart) | ASK: holds KeptWriter, WeakMap | ASK: holds WeakMap |

The first private-name test read only `#x`: the hidden pair read PASS-bounded. The loader's ES2020 emit replaces `#x`
by a WeakMap and helper calls, so the test reads that emit too; the hidden pair is ASK again.
