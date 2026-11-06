# w9eo: a world call in a try whose catch changed may fail

Lane w9eo-hard-guards. The hard set on 2fce8ea180 (`hard-all-int9-2fce8ea180-dacccf409802-2`) holds 13
`no-witness/pass-bounded` and 16 `witness/edit-not-a-cause` units. The census (lane B on each, one.py, n 30, seed 1, on
2f7b2f46fe; the lane's final.md) reads, per unit, the guard between the inputs and the edit, what its condition reads,
and why the input search and the world search did not take it.

## What the census shows

| value class the guard wants | ids |
|---|---|
| a throw inside a try whose catch holds the change | n8n#41972~h2, cline#14359~h3, react#37778~h3 (n8n#42125~h2 is a WITNESS already) |
| a typed answer's contents (a list's length or elements, a primitive a handle method declares) | n8n#41943~h1, n8n#41943~h2, n8n#42117~h2 |
| state an earlier step leaves (a singleton's field, a module binding another export sets, a reservation) | cline#13974~h1, react#37137~h3, n8n#42125~h3, svelte#18330~h3, react#37076~h3 |
| a thrown error or seeded fault before the guard, a chain past the bound | cline#14501~h2, three.js#35082~h3, Checkmate#3398~h3, three.js#34502~h2 |
| a host object, a symbol key, a rendered unit | node#66154~h2, svelte#17728~h1, Checkmate#3185~h3, gemini-cli#29612~h3 |
| a number against a clock read (lane w9eg's ordered meet closes it) | cline#15041~h3 |
| equivalent or near, or not lean's search | svelte#17885~h2, node#66159~h2, three.js#34734~h3, typescript-go#4493~h2, cline#14117~h2, gemini-cli#27570~h2, n8n#42438~h3, typescript-go#4185~h3 |

No unit is stopped at the comparison. A dropped cleanup, a callback's call or an effect after the exit is a world call
on the trace, a drive (run.mjs driveWindow runs after a return and after a throw), the receiver or a module binding.
Every miss is reach.

## The rule

A changed line inside a catch clause runs only when its try block throws. lean's world throws on a seeded draw (fake.mjs
faultDraw, one call in twelve), so whether a draw that reaches the try enters the handler is chance. The world search
takes a seeded fault back (`fault` → `ok`), but it never made a call fail.

- `catchTries` (exec/search.mjs, sideProbes): the try blocks of the file whose catch clause holds a changed line, as
  line spans. Syntax only, each side with its own changed lines.
- `catchMove` (exec/run.mjs): the running statement lies in such a block.
- `faultDraw` (exec/fake.mjs): a call that did not fault, made while `catchMove` holds, is recorded in the run's answers
  as `{ path: 'fault:<call>', kind: 'ok', alts: ['fault'] }`.
- `worldMoves` (exec/search.mjs): an answer that carries `alts` is moved to those (here: made to fail, the same on both
  sides). The unblock changes (w9bm) skip it: it is not what stopped the run.

The climb keeps the move when the run goes further or first runs the change, as every exit climb move. The rule reads a
shape of the code (a try with a changed catch) and of the run (the running statement); it names no file, repository or
unit. Budgets are unchanged. `LEAN_BREAK=w9eo-catch-faults`: no span, no such answer.

## Pair

`tests/pairs/search_catch_faults`: `persist(store, x)` drops `x` against `x + 1` in the catch of a try that saves, past
three truth tests on a typed store's methods. The store is a typed handle, so no member of it is a move; the three draws
that pass the guards hold no seeded fault of the save.

| | persist |
|---|---|
| 2f7b2f46fe | PASS-bounded (world: 4 tries, no input infects) |
| this lane | WITNESS (world: 1 try, the save made to fail) |
| `LEAN_BREAK=w9eo-catch-faults` | PASS-bounded |

## Measured

n8n#41972~h2 (`storeInbound`: the catch's `deleteManyByBinaryDataId` dropped) goes PASS-bounded → WITNESS on one.py,
and through hour.py with the cause stage (final.md). Under the break it is PASS-bounded again.

## Tried and not landed

Three more rules were built test-first, each with a red-green-red pair, and measured on the 29. None moved a hard id, so
none is landed. The patch is in the lane's measure folder (`all-four-rules-be0580a54d.patch`).

- A typed answer of a primitive, literal or list type as a world move.
- An exit climb steered by its frontier guard, with a move kept when it passes that guard.
- A bare name tested by `typeof` as an absent world answer. With it, react#37778~h3's climb passes three guards; the
  last guard is `__DEV__`, which the repository's jest setup sets false.

## Open

- cline#14359~h3: the rule's moves are there, but the world search's 30 tries run out across three exit climbs before
  the throw after `runtimeCommitted = true`.
- react#37778~h3: blocked by `__DEV__` (the environment's value).
- The typed-list contents class (n8n#41943, n8n#42117~h2) and the earlier-step state class.
