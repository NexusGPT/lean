# past-empty: past reach, a list a later read loops over may be empty (helper h28-unreached, 28 Nov)

## The gap

past-reach (design/past-reach.md) goes on past reach, aimed at what reads what the changed statement wrote. A later
statement that writes the same local under the same key is such a read: a map the changed loop body fills
(`m.set(id, 'a')`) and a second loop over another list fills again (`m.set(id, 'b')`). When the second loop's list holds
the same id, the changed write is overwritten and the two sides read equal on every input that reaches it.

Read on a real trace (trial hs211a of 28 Nov, the try that completes the planted loop body): the world's typed answer
the second loop reads holds the met id by its own draw (`"incomplete":["0"]`, `"stubbed":["0","-1",...]`); no try of
126 changes that list; past reach tries the later lookup's join and the input lists' pop, shift and dup. The moves a
world list of primitives has (design/hs-typed-lists.md) make it one or two elements long, each a met value: never
empty, so no move takes the id out. Read on the stand-in tests/fixtures/past-reach/later_lookup at seed 2: try 25 past
reach sets the second loop's list to `[""]`, the met id, and keeps it (it ran more statements).

## The rule

exec/search.mjs worldListRead: a world list of primitives that holds elements also offers the empty list
(`{ op: 'world', value: [], empties: true }`). searchInputs listFor keeps that change only when it is at a chain read
past reach (`use`: past reach, a chain of what reads what the reached statement wrote); everywhere else it is dropped, so
the search before reach is as before. Past reach it goes first with the later lookup's joins, and it is a step (kept as a
start, as a join is): the difference needs the emptied list AND the join in one input, and each alone reads equal.
Paths and chains only: no repository, package, unit or member name is read.

Switch `LEAN_BREAK=past-empty`: no such move.

## Measured (later_lookup, machine 1, --n 30, --no-project)

- First form (the move alone, ordered and kept as any change at a use chain): seeds 2, 3, 7, 8 PASS-bounded on and off;
  the empty list was tried once on each (seed 8: try 161, from an entry whose run ends on a seeded fault).
- This form, on: seed 8 WITNESS (tried 163; the recipe holds the emptied list and the join), off: PASS-bounded (tried
  176). Seeds 2, 3, 7, 11, 14: PASS-bounded on and off (their answered outcome list is empty: no join to make).
  Seeds 1, 4, 5, 6, 9, 10, 12, 13: WITNESS with and without the first form (no empty move was tried there).

## Test

tests/past-empty.mjs.
