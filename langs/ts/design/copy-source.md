# copy-source: a member absent on a spread copy is a member of what was spread (helper h28-unreached, 28 Nov)

## The gap

Code that normalizes fetched rows copies them: `{ ...row, meta: { ...(row.meta && typeof row.meta === 'object' ?
row.meta : {}), seen: true } }`, then compares a member of the copy (`row.meta.url === url`). The copy is a new plain
object: no input holds it and no answer of the world is it, so the absent-member meet (run.mjs absentMeetChanges,
inputPathsOf) finds no place for `url`. And when the spread value is a handle the world answered (`meta := rec`, a
kind meet), the copy holds none of its members: a handle has no own keys (design/hs-load-closers-2-keys.md), so a
member edit of the handle does not reach the copy either.

Read on a real trace (trial hs211a of 28 Nov, a missed hard-set case whose planted line sits behind a filter of a fetched
list): the title and the record kinds are met, no try ever sets the member compared on the spread `metadata` copy. The
stand-in tests/fixtures/copy-source/spread_member shows the same line: 300 tries, reached 0 of 9.

## The rule

- exec/search.mjs meetTable, site `copy`: an object literal with a spread of a value that is no object literal. The
  transform hands the spread value to `state.cs` and the made object to `state.cp`; exec/run.mjs holds copy -> source by
  identity (siteState.copies, the run's own record).
- exec/run.mjs absentMeetChanges: a held receiver that no input holds and that is such a copy (followed through at most
  three copies) is read as its source: a source the world answered (a handle, by its path, or a plain answer, by the
  path whose answer it is) takes a plain record holding the member, with the primitives it held
  (`{ at: ['world', path], op: 'world-kind', value: 'lit:{...}' }`); an input object takes the member at its place.
- kind-placed (design/kind-placed.md) reads such a change under the kind set's path as its sign too: the `:= rec` try
  whose copy's member now has a place is a step.

Syntax and identity only: no repository, package, unit or member name is read. Switch `LEAN_BREAK=copy-source`.

## Measured (stand-in, machine 1, --n 30, seed 1, --no-project)

- On: WITNESS, tried 35, reached 7 of 9; the recipe ends `meta := lit:{"url":"vc3h"}` (try 35), the try before is the
  `meta := rec` marked `k` (try 34).
- `LEAN_BREAK=copy-source`: PASS-bounded, reached 0 of 9, tried 300.
- A first form gave the handle a member edit (`meta.url = ...`): try 35 set it and the run still returned at the end
  (the spread copies no member of a handle); replaced by the record form before any commit.

## Test

tests/copy-source.mjs, the pair tests/fixtures/copy-source/spread_member.
