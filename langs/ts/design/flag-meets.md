# A flag test meets its flag (p-reach-guards, 2026-11-15)

## What was missing
A flag test `usage & GPUBufferUsage.INDEX`, `(child.flags & Update) === NoFlags`, `const isIndex = usage & INDEX; if
(isIndex && !isStorage)` decides a gate by the bits of one value. The meets knew one form of it: `(x & F) === 0` with a
literal 0 (meetTable `absorb`), which meets the operand with 0. A test read for its truth, held in a local, or compared
with a name whose value is 0 recorded nothing, and the drawn values do not hold flags: a boundary number (0, 1, -1,
2^53) or a negative holds every high bit or none, so a gate that wants one flag and not another (`isIndex &&
!isStorage`) was never opened, and a gate that wants two (`isIndex && isStorage`) only by chance.

## The rule
Every `&` of a meet span that no absorb compare probes is a `flag` site (search.mjs meetTable). Its left is held
(`state.fl`), its right with it (`state.fr`), its result recorded against both (`state.fe`, run.mjs); nothing is coerced
by the probe, each value goes back unchanged. flagPairsOf (search.mjs) makes, per operand that is a number or a handle,
the value that turns the test's outcome:
- the other operand a known flag F (a nonzero 32-bit number): `v | F` where the test gave 0, `v & ~F` where it gave nonzero;
- the other operand unknown (a handle the world answered, such as a platform constant lean fakes): every flag (-1) or none (0);
- `all`: the flips of the operand at the run's other flag tests so far, applied in turn (keyed by the operand's value),
  so one change gives a value both of two wanted flags.
A number operand pairs by its value (meetValues: an input leaf or a world answer holding it takes the flip); a handle by
its path (handleMeets, worldMeetChanges). A bigint never meets.

## Count
The guards of proof/unreached-change, file level, rs-a-full and rs-b-full (scripts/ucount.py, gdump.py, bind.cjs in the
lane folder): a flag test is the named guard of 1 bench piece (react#35556 `(child.flags & Update) === NoFlags`), in a
file a second guard also holds (`!state.paired`): no bench file flips on it alone. And the hard set's three.js#34734~h3 (`isIndexBuffer && isStorageBuffer`, locals of `usage & GPUBufferUsage.INDEX`), where it
works with design/search-free-globals.md (neither alone reaches the planted line).

## Limits
- A flag compared with a nonzero mask (`(x & M) === M`) gets the single flips only (`v | M` turns it).
- A bigint flag set: none.
- The flip of a handle operand against a handle flag is -1 or 0, never one flag alone.

## Switch and test
`LEAN_BREAK=flag-meets`. `tests/flag-meets.mjs`: `isIndex && !isStorage` on flags 1<<22 and 1<<23 with a `{number}`
parameter: no draw opens it; the search's flip does (WITNESS); under the break PASS-bounded.
