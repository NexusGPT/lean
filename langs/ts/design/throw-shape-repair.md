# throw-shape-repair: a run that throws a shape error repairs the place the read reaches

Lane m-hard-survivors, 16 Nov. Switch `LEAN_BREAK=throw-shape-repair`. Test `tests/throw-shape-repair.mjs`.

## The gap

Of 58 unreached-change pieces whose stop says every input throws or leaves before the guard (16 Nov count, thrown
record), 22 of the 40 that still throw first throw a shape error: a member read on null or undefined, a call or
construction of something that is no function, a property written on a primitive. Every input throws there, so the
guard past it is never evaluated, and no search change was aimed at that read.

## The rule

`shapeReads` (exec/search.mjs, once per plan, both sides): every read `X.m`, call `X.m()`, construction `new X.m()` and
write `X.p = v` in the unit and in the functions of its own file it calls by name (one step), with X's chain through
const locals and for-of variables to a parameter, the receiver or a module name (guardChains' reading). run.mjs
`shapeErrorOf` (in keepBlock, for draws and search runs alike) reads the run's own thrown TypeError: the member of a read
of null or undefined, the name called or constructed that is not a function or constructor, the property created on a
primitive. `shapeRepairChanges` (in the search's change list, run.mjs `changes`): for each chain that reads, calls or
writes that member, the place it reaches on the run's inputs: null or undefined there becomes a handle of no declared
type (callable, constructible, every member present); a primitive a member is read or written on becomes a plain
object; a plain object at the chain's end that lacks the member it calls or constructs gets a handle at that member; a
receiver chain (`this.k`) becomes the world's handle at that path. In the meets' tier and marked `unblock`, so a repair
that takes the run further is climbed and the next shape error repairs the next read; SHAPE_REPAIRS_PER_RUN (6).

Syntax and the run's own error only: no repository, bug or member name is read.

## Null or absent, per kind of place (the count's first unknown, from the code)

An input member of a declared record: the draws give a required member a value of its type and leave an optional one
absent or present (gen.mjs); a member the type allows null for may be drawn null. A member of an untyped or `any`
input: drawn from the reads (spec.mjs usage shapes) or absent. A world answer: a handle by default; null, undefined or
a primitive only from a typed answer of that kind or the untyped menu (fake.mjs). A call's answer on a world handle is
again a handle. So a read of undefined on an input is mostly an absent member; on a world answer it is a typed or
menu answer.

## Limits

A chain through a call's result (`this.pool.get(id).release()`) reaches a world answer, not an input: that answer is
repaired only by unblockChanges' handles of the run's last answers. A bare call of a local bound to a call's result
(`const h = lookup(); h()`) is not read.
