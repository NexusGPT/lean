# A collection may hold the looked-up object (the lead, 2026-11-15)

## The cause
A guard asks a collection for one of the call's own objects: `this.active.has(snapshot)`, `stores.get(counter)`,
`seen.includes(node)`. The collection is the receiver's field or an answer of the world; the object is an input or
another answer. The draws fill the collection apart from the argument, or the constructor leaves it empty, so the lookup
misses on every input and the code behind it never runs. The meets knew two cases: a primitive key (it takes the
collection's keys, or a list takes it), and an object when the collection already holds handles (one side becomes the
other, by reference). A collection that holds no handle recorded no meet at all. Traced on one unit of the hard set
(a method guarded by `!this.activeSnapshots.has(baseSnapshot)`): 180 runs, 0 pairs.

## The mechanism
Such a lookup records a pair that names the collection and the argument's path (search.mjs meetPairOf: `holds`, `ref`).
The change of the run (run.mjs holdsChanges): the collection takes the object at that path on the next run. The
collection is found by identity in two places: among the world's answers (an answer itself, a field of a plain answer,
a value of a Map), and among the receiver's own fields, which a constructed receiver keeps real (hs-constructed-receiver).
The change is `{ at: ['world', path, ...keys], op: 'world', value: HOLDS_MARK + ref }`: a string, because the search
tells its changes apart by value. The world applies it where its edits apply (fake.mjs edited, holdIn); the receiver's
own field takes it before the call (the unit handle, holdOwn). A Set adds the object, a list appends it, a Map maps it
to a value like its own values (a handle when it has none), a WeakMap and a WeakSet alike. Both sides get the same edit.

## Two objects compared by identity
The same gap one step earlier: a guard compares two objects (`editor.document !== document`), one an answer of the
world, one an input's member. Two handles recorded no meet (a meet needed a primitive on one side). Now the pair names
both paths and the world's answer may be the other side's very object, by the reference change the lookups already
use, only at a path the search may set. `LEAN_BREAK=handle-identity-meets`.

## What it does not do
- State that needs a sequence of the class's own calls to build (a counter another method increments, a row another
  method writes): not this mechanism.
- Nothing when the collection already holds the object, or when the reference meets apply.

## Off switch and test
`LEAN_BREAK=collection-holds`. `tests/collection-holds.mjs`: a method guarded by `this.live.has(item)` on a receiver
whose constructor makes the Set; the pair is told apart; under the break it is not.

## Measured
See the commit message: the hard-set misses of the reach class, then all 345 planted bugs, lean alone.
