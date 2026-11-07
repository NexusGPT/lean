# A member the changed code tests for truth that the declared type does not declare (lane hs-truth-keys)

## The gap

A gate on a subclass's discriminant or a wider shape's flag (`if (texture.isCompressedTexture)`, `if ((s as any).isRound)`,
`o.flag && …`) reads a member the input's declared type does not hold. Only the subclass declares it, in a module the
unit may never import. The input search had no move that made such a test hold:

- an **opaque leaf the reads shaped** (an untyped or unresolved parameter, `spec.mjs shapeOpaque`: a JS parameter whose
  JSDoc type the program cannot resolve) carries the truthiness boundary `[draw, null, undefined, false, 0, '']`. The draws
  give it a handle (truthy) or a falsy value, but `search.mjs leafValues` gives an opaque leaf no value at all, so a drawn
  input that passed the guards before the gate with a falsy flag is offered only `delete` there;
- a **declared record's undeclared member** is never a field (`refineSpec` `record` refines the declared fields only). The
  open-datatype rule (design/open-datatype.md) draws one extra key, the first name in the unit's text that the type does
  not declare, as a string. When that is another name (a message string, another member), the flag is never drawn and no
  move sets it.

On three.js#35082~h3 (lane hs-meet-callees §6), `texture.isCompressedTexture` guards the mipmap loop that holds the edit.
The search's best entry (draw 12) holds `isCompressedTexture: 0`, and its 30 tries change every other field of the texture.

## The rule (`LEAN_BREAK=hs-truth-keys` breaks all of it)

1. **Truth keys** (`search.mjs unitBranches` → `literals.near.truths`, `truthKeys`; merged over both sides in
   `searchPlan`). This is syntax only. The member names read as `x.k` or `x['k']` that a target condition tests for truth.
   The target conditions are the conditions whose arms hold a changed line, which are the gates of the changed statements.
   A name counts when it is the condition itself or an operand of its `&&`, `||` or `!`.
2. **The move** (`changesOf` `truthMove`). A leaf at such a key gets `set true` in the meets' tier (`MEET_TIER`), when two
   things hold. First, it holds a falsy primitive or is absent. Second, its type gives it no truthy value of its own: every
   option of its spec is `opaque`, `undefined` or `null`. A declared boolean, number, string or literal already has its
   own values in `leafValues`.
3. **Undeclared members** (`spec.mjs refineSpec` `record` → `undeclaredTruths`, not enumerable, so neither the spec's
   serialised form nor its draws change). The members the unit's reads test for truth (`usage.mjs` `truthy`) that the
   declared record does not declare. `changesOf` sets one to `true` in the meets' tier when it is a truth key and the drawn
   record does not hold it truthy.

The move is named by the shape it reads (a truth test in a gate, a leaf with no truthy value), never by a file. It is the
same on both sides. A subclass's other fields are not drawn: past the flag, the other leaves the gate's arm reads are the
search's ordinary moves.

Not built: a world answer's member. A handle's members are handles, so they are truthy already. A falsy answer at a
truth-tested member comes only from the untyped menu's primitives, and no pair or id here needed it.

## The pair (`tests/pairs/search_truth_keys`)

`upload(tex: Texture)` writes a texture's levels only when `(tex as any).isCompressed`. The interface `Texture` declares
`width`, `height` and `levels`. A guard before the gate throws `'empty texture'`, so the open-datatype key is that string
and not the flag. The candidate's loop runs one past the end.

| state | lane B |
| --- | --- |
| base 60dfeda11c | PASS-bounded |
| rule | WITNESS (source: search, `arg0.isCompressed set true` on draw 4) |
| `LEAN_BREAK=hs-truth-keys` | PASS-bounded |

## Measured

See /root/lanes/hs-truth-keys/final.md (the census, the bench run on the ids).
