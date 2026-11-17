# A stated case survives its round trip (lane r3-round-trip, 2026-11-17)

**Why.** lean's draws run the unit under its marks: statements, branches, meets, captures. A mark that changes what the
code does makes lean record an outcome JavaScript never gives. The optional chain that d83aa6b905 fixed was one: lean
threw where the engine returns. The self-check of a written test runs under lean's runner model on the same marked
code, so it passes such a case.

**The rule.** A stated case is written only when its printed input, run alone on the unit's code as written, gives the
outcome lean recorded. "As written" means the plain emit: none of lean's marks, probes or captures (`loadCandidate`
`extra.plain`, cached apart).

- It applies to the cases that ask no world: no world answer, no stand-in, no receiver, no drive, no callback, and every
  argument plain data. For those, the case's own test under lean's runner model is the unit alone on the printed input.
- A case that fails is dropped and counted in the record: `roundTrip: { tried, dropped, first }`, where `first` is the
  first difference.
- The round trip shares REOBSERVE_MS of CPU time with reobserve.
- The printed input is the one the test states, so a printer that misstates the input lean ran fails here too.
  The self-check already ran the printed text, but on the marked code.

**Switch.** `LEAN_BREAK=round-trip`: no case is round-tripped, as before.

**Test.** tests/round-trip.mjs:

- under `LEAN_BREAK=meet-chain` (the mark fault put back), `hit` keeps no throw case, and its record counts 12 of 30
  dropped;
- with the marks as they are, `hit` and a plain `clamp` round-trip 30 of 30 cases and drop none;
- with meet-chain and round-trip both off, the throw case is written again.

## A load that asks the world (2026-11-17, the first merge)

At the merge, new_unit_test_load_files `stampOf` gained a proposed test where the check wants none. stamp.ts returns a
file's mtime read at load, an answer of the world. The plain run loads the module again and draws a new mtime, so all 30
cases differed from the record and were dropped. With none left, the observed form wrote a test the unit never had.

Two rules now:

- A difference drops a case only when lean's own run, loaded afresh with its marks, gives the recorded outcome again.
  A load that asks the world gives a new answer to both runs, so the round trip says nothing of the case
  (`roundTrip.inconclusive`).
- The round trip only removes cases. With none left, the refusal stands as it is, and no observed test replaces it.

On whether to round-trip a unit whose load asks the world at all: it still runs, but it cannot drop a case on the
world's account. The plain run asks the world again in its own load; it replaces nothing lean recorded, because the
sources cache keys the plain emit apart. Switch: `LEAN_BREAK=round-trip-load` restores both behaviours.
