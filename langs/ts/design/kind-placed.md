# kind-placed: a kind set whose run compares a member of the object it made is a step (helper h28-unreached, 28 Nov)

## The gap

Code that reads a fetched row often copies it first and replaces a member that is no object by an empty record:
`{ ...row, ctx: row.ctx && typeof row.ctx === 'object' ? row.ctx : {} }`, then compares a member of it,
`row.ctx.url === url`. On a drawn answer `ctx` is no record, the copy holds `{}`, and the compare reads `undefined`
against the argument: a pair with no place (the `{}` is the program's own). The kind test meets it: the search sets the
world's answer at `ctx` to a record (typeof-kind-meets, `:= rec`, a climb). On that run the compare reads a member the
record answers, a handle, so the run holds a meet at `ctx.url`. But the run ran no statement more and compared at no new
site (the same compare, now through the record), so the try was idle and was not kept, and its meet was never tried.

Read on the stand-in tests/fixtures/kind-placed/default_copy (the shape of the row copy of a missed hard-set case whose
planted line sits behind a filter of a fetched list): 300 tries, the three
`ctx := rec` tries carry no mark and no try ever sets `ctx.url`; reached 0 of 9 targets.

## The rule

exec/run.mjs `placedOf`: the result of a try whose last change is a world-kind set (`{ at: ['world', p], op:
'world-kind' }`) carries `placed` when the run's meet pairs hold a pair at a path under `p` (a member of the object the
set made, `p.<k>`) that the base's run (the recipe less its last change) had no pair at. exec/search.mjs: such a climb is
no idle move, and it is not put below the starts not opened yet (idle-moves-breadth): its meet is the next step, as a
kept try at a frontier chain is (design/read-chain-order.md "A kept try at a frontier chain"). The trace marks it `k`.
Paths and the run's own pairs only: no repository, package, unit or member name is read.

Switch `LEAN_BREAK=kind-placed`: no such sign, as before.

## Measured (stand-in, machine 1, --n 30, seed 1, --no-project)

- rule on: the try `ctx := rec` is marked `k` (try 8), the next try sets `ctx.url` to the argument and reaches the guard
  `hit[0]` on both sides (fresh 2, try 9); reached 2 of 9.
- `LEAN_BREAK=kind-placed`: reached 0 of 9, no try sets `ctx.url`.

## What it does not do

The copy `{ ...row }` of a row the world answered as a handle holds none of the handle's members (a handle has no own
keys): `hit[0].id` is undefined on the copy, so the next statement throws (`reading 'length'`) and the changed line of
the stand-in stays unreached. A spread copy of a handle is not built here.

## Test

tests/kind-placed.mjs, the pair tests/fixtures/kind-placed/default_copy.
