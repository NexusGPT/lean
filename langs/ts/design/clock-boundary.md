# clock-boundary: an order compare of a parsed time meets the TEXT at the boundary (helper h29-clock, 28 Nov)

Switch `LEAN_BREAK=clock-boundary`. Code: exec/run.mjs `parsedTime` (the sandbox's `Date.parse` and `new Date(text)`),
`siteState.rr` (the order compare's probe), `timeText`. Test: tests/clock-boundary.mjs on tests/fixtures/clock-boundary.

## What was read

A missed hard-set case (trace trials hs210a to hs213a, 28 Nov) has its planted edit in `Date.parse(<a record's text>)
<= Date.now()` turned to `<`: the two differ only when the parsed time EQUALS the clock's reading. The boundary meet of
an order compare (design/hs-meet-kinds.md, search.mjs `boundaryPairsOf`) computes that number, but it is met at a leaf
that holds the operand's NUMBER (search.mjs `meetValues`, `Object.is(m.a, v)`). The operand here is a parse: the leaf
holds a text, so no leaf takes the boundary. The parsed leaves' own texts (design/hs-member-search.md: an epoch day, a
far future day, a text no parser reads) are fixed: none is the clock's reading. bound-numbers (design/bound-numbers.md)
acts on the writer's runs alone and on handles, so the pair path gets nothing either.

## The rule

- The sandbox's `Date.parse(s)` and `new Date(s)` with one text hold the parsed number -> the text, for the run
  (`siteState.parsedTimes`, at most 16, held only while the run records meets, emptied where the pair path empties its
  meets, run.mjs; the written-test path's arm in new-unit.mjs does not empty it).
- At an order compare (`siteState.rr`), each boundary pair whose operand is such a number adds a pair on the TEXT:
  `{ a: <the text>, bs: <the boundary numbers, written as ISO 8601 date texts>, bound: true, parsed: 'date' }`. The
  leaf holding the text (an input leaf or a world leaf, `meetValues`) takes the boundary text and one millisecond either
  side, in the meets' tier. `bound` keeps it one way: a leaf holding a boundary text never takes the parsed text back.
- The clock's reading in a run is fixed by the draw seed and the clock reads before it (fake.mjs `clock`), so a text
  set to the reading of one run meets the same reading on the next run that reads the clock as often.

Any order compare whose one operand is a parsed date text is met this way: the other side may be the clock, another
parsed time or any number the run computed. Syntax and identity only: no repository, package, unit or member name is
read.

## Measured (stand-ins, machine 1, --n 30, seed 1, --no-project)

| pair | base c4cf5874e0 | with the rule | LEAN_BREAK=clock-boundary |
| --- | --- | --- | --- |
| input_text (`isSpent`, a member of the argument) | PASS-bounded, tried 270, reached 14 of 16 | WITNESS, tried 6, `arg0.validUntil set "2023-11-14T22:13:27.923Z"` | PASS-bounded, tried 270, reached 14 of 16 |
| world_text (`LeaseDesk.state`, a member of an answered record) | PASS-bounded, tried 270, reached 14 of 16 | WITNESS, tried 5, `world this.book.lookup()#1.endsAt = "2023-11-14T22:13:27.928Z"` | PASS-bounded, tried 270, reached 14 of 16 |

## Not covered

- A compare of Date objects (`new Date(s) <= new Date()`): the probe's sides are objects, no boundary pair is made.
- A number parsed from a text by another parser (`Number(s)`, `parseInt`): not held.
