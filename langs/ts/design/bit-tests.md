# bit-tests: a flag test `a & FLAG` a target condition reads

## What was missing

A condition true only when an input carries a flag bit: `usage & GPUBufferUsage.INDEX`, `mode & FLAGS.X`, held by the
condition itself or by a local it reads (`const isIndex = usage & GPUBufferUsage.INDEX; ... if (isIndex && isStorage)`).
The flag side is most often a constant the unit does not write as a literal (a host's flag table, a module's), so the
input search's value moves (the unit's literals, the safe-integer boundaries, by one, the compared values) do not aim at
the bit. A leaf with a numeric comparison of its own gets the safe-integer boundary 2^53 - 1, whose ToInt32 is -1 (all
bits), by accident; a leaf with none, such as a parameter typed by a JSDoc name no file declares, gets no value move at
all. And the input search marks a leaf inert, on every entry, once two of its changes moved nothing: changes tried on
the draws, before a class change opened the way to the test, made the leaf inert for the entry that needed it.

Read on three.js#34734~h3 (`WebGPUAttributeUtils.createAttribute`, lean 5e72b5803f plus free-name-every-run, by hand
with the fast loop's command): line 143 `if ( isIndexBuffer && isStorageBuffer )` with `isIndexBuffer = ( usage &
GPUBufferUsage.INDEX )`, `usage` the parameter `@param {GPUBufferUsage} usage`. The input that entered the Uint16Array
branch (a world class change) held `usage` NaN (thrown values of a debug copy: `usage=NaN ... idx=0 st=0`); the search
made no move on `usage` (0 of 406 tries). With the rule: `arg1 set -1` after the class change completes line 145 on both
sides (search targets reached 22 -> 32 of 33, the changed statements 2 of 2).

## The rule

`bitTests` (exec/search.mjs, syntax only): for each target condition, each bitwise `&` (`&=`) in it and in the
declarations and assignments of the locals it reads (READ_HOPS deep), each non-literal side followed to what it reads
(`subjectsOf`: a parameter by index, a member by name): `{ param }` or `{ key }`, BIT_TESTS (8) at most. In changesOf, a
leaf at such a parameter or key takes -1 (every bit) and BIT_ALL = 2^31 - 1 (every bit but the sign, for a test that
also needs the leaf positive), where its type admits the value, in the meets' tier and marked `meet`, so an inert mark
from the draws does not hold it back.

## Count

The stored records do not keep the unit's conditions, so the files are counted by a source scan of the units the 141
files' open pieces name (dossier, section "counts by source scan").

## Limits

- The flag's own value is the world's when it is a host's (a fake's seeded number); -1 meets any nonzero flag, a flag
  the world answers 0 stays unmet.
- A test that needs a bit absent (`(x & F) === 0`) is met by the leaf's other values, not by these.
- A member key on a handle the input holds (a fake) is not set: only a plain leaf of the input.

## Switch

`LEAN_BREAK=bit-tests`: no flag tests in the plan, no move. Test: `tests/bit-tests.mjs` (2 checks; both fail on 5e72b5803f
and under `--break`).
