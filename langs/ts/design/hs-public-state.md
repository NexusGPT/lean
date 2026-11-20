# hs-public-state: a constructed receiver's fields that a caller can write

Lane m-hard-ask-public-state, from candidate 22 (b1a7dea8b7). Switch: `LEAN_BREAK=hs-public-state`. Pair: `receiver_public_state`.

## The fault

Lane hs-constructed-receiver (04d1e3b419, design/hs-constructed-receiver.md) runs a method on an instance that the
class's own constructor built, when the method reads state only that constructor builds. Of the instance it keeps the
fields the constructor alone assigns a value it builds itself (`items: string[] = []`). Every other field stays the
world's.

A kept field that a caller can write is still public state. Any code that holds the instance may set or fill it between
the construction and the call (`q.items = [...]`, `q.items.push(x)`). Kept on every draw, it holds the constructor's
value on every input, so a method whose result depends on what a caller put there never runs on such a state.

`library_members_refused` `Queue.takeChanged` shows this. shift became pop on `items`, which is empty on every draw, so
both versions return undefined and the row reads PASS-bounded. The pair expects WITNESS, and the row was WITNESS before
04d1e3b419. A search between a421c232c8 (the commit that added the row) and lean 17 a3b6ff497c, with the row alone, names
04d1e3b419 as the first bad commit.

## The rule

`constructedState` (exec/instances.mjs) also returns `open`: the kept fields the unit reads that a caller can write. A
field qualifies when it is declared with no `private` or `protected` modifier, or when it has no declaration at all and
only `this.f = ...` makes it (every JavaScript field). `constructedReceiver` (exec/run.mjs) keeps an open field on even
draws only. On odd draws (`instanceInput`, the same parity as the instance draws), the world answers it, as it answers
every other field. `mountSides` hands the draw to the receiver as `env.receiverDraw`. A caller that sets no draw keeps
every field, as before.

`private` and `protected` fields, and module bindings, are unchanged: only the class's own code writes them.

## Break

`LEAN_BREAK=hs-public-state`: `open` is empty, so every kept field is the constructor's on every draw, as before.
`receiver_public_state` `Stack.top` reads PASS-bounded under the break and WITNESS without it.

## What the draw gives an open field

On an odd draw, the receiver answers a read of an open field from its spec, as it answers every other field (fake.mjs
`member`). The draw depends on the field's type:

- **A field with a type.** A value of that type is drawn (`typed`). The type is either declared (`items: number[]`
  gives a list of numbers) or inferred by the checker from the constructor's own assignment in plain JavaScript
  (`this.items = []` gives a list whose elements are the varied answer, and `this.cache = new Map()` gives a map).
- **A field with no type to read.** This is a field typed any (`this.state = JSON.parse(...)`), including one that the
  unit's reads refine into `union(record, opaque)`. Such a field is not answered by the world. It stays the
  constructor's value on every draw. If the world answered it, it would take the varied answer (a handle, or null,
  undefined, [], '', 0, false or true, with null among the refined boundary values): a state the constructor never
  leaves and no typed caller builds. Pair `receiver_public_state_js` `Store.ready` shows this: it drops a null check,
  and the result is PASS-bounded.

An open field that the world answers is a request on the trace, like any field of a plain receiver. So a change in how
many times a method reads such a field also shows as a difference, as `push_apply_refused` `Bag.addAll` states for the
plain receiver.

What this leaves unseen: a method that depends on an open field with no type to read (typed any) is still read on
the constructor's state only, as before this lane.
