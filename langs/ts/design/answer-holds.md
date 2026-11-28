# answer-holds: a looked-up plain object the world answered is named by its place

Switch `LEAN_BREAK=answer-holds`. Code: exec/run.mjs `holdsChanges` (`answerRef`). Check: tests/answer-holds.mjs on
tests/fixtures/method-kinds.

## What was read

A lookup that misses becomes a search change: the collection takes the looked-up value (design/collection-holds.md).
The change must name the value for the next run: a handle by its path, an object of the inputs by its place (`in:`,
design/member-holds.md), a primitive by its literal. A plain object that an ANSWER of the world gave had no name: the
reply of a stub that lean drew as a record or a list (`text.charAt(...)` on a handle, answered `[]`). No change was
proposed from that run, and a guard on the collection holding the value was never met from it.

Read on the stand-in with the search's log and a reading line in holdsChanges (28 Nov): at the kept state past the
identity guard the pair was (the receiver's Set, an object) with no name, three runs out of twenty; the one run whose
pair was a literal was a try the search does not start from. Without the identity guard a drawn input reaches the
lookup with a handle and the change comes at once.

## The rule

The object's place is known: the path whose answer it is (`env.cache`). The change names that path, and the next run's
collection takes what that place answers (exec/fake.mjs holdIn: `held(<path>)`, the place's handle, which the unit then
gets from the stub as well). A module's own table is no such place, as the walk of the world's collections reads none.
The written test states the change by the name of the reply's literal (design/member-holds.md "A held value the test
names").

Identity only: no repository, package, unit or member name is read.

## Measured on the stand-in

tests/fixtures/method-kinds, unit `AutoInsert.onDidChangeTextDocument`, on the tree that holds held-refs: with the
switch off the written test reaches 9 of 10 statements (line 28 never completed) and kills 17 of 22 mutants; with the
rule 10 of 10 and 20 of 22. The two survivors are the order compare of line 25 (`>` against `>=`: no case has the
compared member equal to 0).
