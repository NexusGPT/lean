# read-chain-order: a start's changes at the frontier guard's read chain first

Lane m-hard-survivors, 16 Nov. Switch `LEAN_BREAK=read-chain-order`. Test `tests/reach-order.mjs` (part 1).

## The gap

On the inputs the search starts from, most tries go to places the next unreached guard does not read (the reach
tables: about half of the tries change a place the unit's own text never names). The changes that opened a path were
at the exact chain the next guard reads: the list a call answers that the unit loops over, the input list whose
elements the guard tests, the member chain the guard compares. The search's order (tiers, then each leaf's turn) does
not know the guard.

## The rule

`guardChains` (exec/search.mjs, once per plan): for each target condition, every member, element or call chain it
reads, its root followed through the unit's locals (a const bound to a chain, a for-of variable over one), closures of
the unit included, to a parameter (`param:i`), the receiver (`this`) or a module name. Stored per target tag
(GUARD_CHAINS). In searchInputs, when an entry's changes are ordered: the guards at the entry's frontier (targets not
reached whose other outcome the entry's run took) give their chains; a change whose whole place is the start of such a
chain (it sets the place the guard reads, or a container the guard reads through) goes before every other change,
then the tiers as before, then the length of the match. `placeSteps` reads a change's place: an input path as
`param:i` and its keys, a world path as its dotted steps (a call's answer count dropped).

Syntax only: no repository, bug, unit name or member name is read.

## Unpacked names (the lead, 27 Nov)

A name a binding pattern unpacks leads to the place it was unpacked from, key by key: a const pattern
(`const { input } = plan`, nested, a list element as `[]`), a parameter's pattern (`({ document, reason })` is
`param:i` and the key), a for-of pattern (`for (const { id } of xs)` is the collection, `[]`, the key). A rest
element and a computed key are not read. Before, the chain of such a name was the bare name, and no change's place
matched it. Switch `LEAN_BREAK=unpacked-chains`.

## A statement's containers (the lead, 27 Nov)

A changed statement that is a target of its own (no condition guards it) inside a loop over a computed collection,
or inside the callback of a list method, runs when that collection holds an element. Its chains are the read chains
of each enclosing for-of or for-in collection (a call's arguments included, a `new` expression's too) and of the
receiver of each enclosing list-method callback, up to the unit. An unreached statement target that has chains is at
the frontier of every entry: its chains order the entry's changes as a frontier guard's do.
Read on a real trace (the measuring aid, 27 Nov): the planted line was the body of a loop over a call result; the
call took a member of a twice-unpacked parameter and a list a stand-in answers; of 270 tries the first on either
place was try 65. Switch `LEAN_BREAK=statement-chains`. Test `tests/reach-order.mjs` parts 1c, 1d, 1e.

## A kept try at a frontier chain (the lead, 28 Nov)

idle-moves-breadth puts a kept climb that reached no new compared site below every start not opened yet. A try whose
change set the very place a frontier chain reads (its place is the start of a chain of the entry's frontier) is not
such a climb: its own meets are the next step. It goes on top, as a try that read a new site does.
Read on a real trace (the measuring aid, 28 Nov): the answered list the unreached loop reads took the met id at try
63 (it ran more statements, no new site); the entry waited below the other starts; the compared member the loop
needs next was proposed from a sibling entry at try 106; the two never met in one recipe within 400 tries.
Switch `LEAN_BREAK=front-keep`. Test `tests/reach-order.mjs` part 1f.

## Limits

A computed key is a `[]` step: `source[kState].state` matches any element read of `source` and then `state`. The
placement part (a change set at a symbol-keyed member of an input, `arg0[kState].state`) is not built: a recipe's path
is JSON and holds no symbol, so lean cannot write a symbol-keyed member of a plain input today; a world answer at a
symbol-keyed member of a handle is written (`world arg0[Symbol(kState)] = ...` in the logs). A guard that waits on a
same-file function's result (the singleton case) has no chain to an input or an answer and is not helped.
