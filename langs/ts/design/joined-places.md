# joined-places: a member's reach joined with its constructor's keeps the places of its entries (lane q-bindings)

## What was missing
A member unit on a constructed receiver is judged on its own reach joined with its constructor's (new-unit.mjs
joinWorld, lane w9cq). The join kept the entries and their package notes and dropped every other field of each side's
load record, among them `fnOf`: the function body each entry's read stands in (lane hs-newunit-world3 rule 7,
unitWalk `fnOf`). new-test.mjs neverRan reads `fnOf` to answer an entry whose every place is inside a function no run of
the case entered; with no `fnOf` it answered nothing, so rule 7 never applied to a member of a class with a constructor,
which is most members of the n8n and immich services and controllers.

## The count (447 public pull requests, b1-a-full even / rs-b-full odd)
The rule opens nothing alone in the corpus rows read: it is the half of unloaded-bodies (design/unloaded-bodies.md) that
lets a member's entries be judged by their places. By hand it is needed for every unit unloaded-bodies flips (all are
members of a constructed receiver).

## The rule
The joined load record has `fnOf` (each entry's places, both sides', a place either side noted) and `unloadedAt` (both
sides', design/unloaded-bodies.md), read when the writer reads them, so after a resumed walk too. An entry one side noted at load-time code (`''`)
keeps that place in the join, so rule 7 still keeps its stop there.

## Limits
- `ranOnly` and `fakes` of the sides are still not joined (a computed import of a member's reach is answered as if no
  dynamic import ran; worldOf's package-free bound reads a joined load as linking no fake). Both drop a stop rather than
  keep one; they are left as they were for the lead to judge, not changed here.

## Switch
`LEAN_BREAK=joined-places`: the joined record has no places, every entry of a member's reach keeps its stop, as before.
Test: `node tests/joined-places.mjs` (pair new_unit_test_joined_places green), `--break`: red.

## Measured by hand
Alone it flips no unit read by hand: the n8n members whose entries it lets rule 7 judge stand in files no load of the case
evaluated, which rule 7 does not answer. With unloaded-bodies: see design/unloaded-bodies.md (n8n#42332
SkillsController.listVersions and getVersion, n8n#42644 SkillSourceController.checkNow: no test before, a passing
proposed test after).
