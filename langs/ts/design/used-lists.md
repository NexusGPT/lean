# used-lists: past reach, the list a later loop reads is moved, with the later lookup's join in one input (helper h29-lists, 28 Nov)

## The gap

past-reach (design/past-reach.md) goes on past reach, aimed at what reads what the changed statement wrote, and
past-empty (design/past-empty.md) offers an answered list empty there. Both act only on the lists the search moves at
all: exec/run.mjs worldListsOf keeps at most 8 of a run's answered lists of primitives, the shallowest and latest
answered first. A unit that asks many calls after an early one loses the early answer's lists, and when a later loop
reads one of them (a second loop that overwrites what the changed loop wrote, under the same key), that list never gets
a move: not `[v]`, not `[]`.

Read on a real trace (trial hs211a of 28 Nov, 126 tries, the first wave's saved copy): an early typed answer holds four
lists; only the one the changed loop reads gets list moves (19), the one the overwriting loop reads gets none, and no
try of the 126 names it. Read on the stand-in tests/fixtures/used-lists/many_answers at seed 1 (before the rule): the
overwriting loop's list `cleared` gets no move in 25 tries; the same pair with four calls fewer moves it 4 times.

Two more stops showed on the stand-in once the list was moved, each general:

- The list move alone reads equal past reach (the later lookup still finds no key): it was no step, so the join was
  never tried in the same input. past-empty made the EMPTIED list a step; the same holds for its other moves: a loop
  that overwrites unless its list holds the id needs the id put in, not taken out.
- The join tried first, from the entry before the list move, reads equal (the overwrite still holds), is idle, and
  idle-moves then skips it from every entry of the same start at the same reached targets, the list's step included.

## The rules

1. `used-lists`: exec/search.mjs `usedListAt(path, keys)` is true when a use chain (any `<tag>>` entry of GUARD_CHAINS:
   what reads what a changed statement wrote, with its containers) holds the list's place whole (chainMatch, as
   listFor's `use`). worldListsOf keeps such a list past the cap too (at most 8 more), marked `past`; worldListRead
   marks its moves `pastList`, and searchInputs listFor drops them unless they are at a chain read past reach, as it
   drops past-empty's empties. The search before reach is as before (the trace with the rule off is the base's).
2. `use-list-steps`: past reach, any world list move at a use chain is a step (useStep), not only the emptied list.
3. `use-step-idle`: an entry kept for a use step carries the step's change in its idle key (`e.uses`), so a change idle
   before the step is tried once more from it.

Paths and chains only: no repository, package, unit or member name is read.

## Measured (machine 1, --n 100, --no-project)

See the helper's handoff (work/da-v4/helpers-28nov/w2-lists/handoff.md) for the files. Stand-in many_answers seed 1:
base PASS-bounded, 25 tries, `cleared` moved 0 times; used-lists alone 29 tries, 4 moves, PASS-bounded; with
use-list-steps 41 tries, the step kept, the join never tried again, PASS-bounded; all three WITNESS at try 7 (the recipe
holds `cleared = [""]` and `lots[0] set "ve4v0"`).

Not covered: a changed statement the draws reach already (stop `every target reached after the aimed draws` or `... by
the draws`) returns before past reach starts, so none of these rules acts there (seeds 2, 3, 4 of the stand-in).

## Test

tests/used-lists.mjs (`--break` all three, `--break=<name>` one).
