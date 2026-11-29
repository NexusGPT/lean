# A drive's throw is a stop of the search's run (drive-throw-unblock, 29 Nov)

## What was read

exec/new-unit.mjs gives `meets.keep` the outcome's throw only (ownSearch.run and memberCall). A unit that hands out a
function returns it; lean's observer drives it (exec/run.mjs driveOne), and a drive that throws on an answer of the world
is recorded as the drive's `threw`, never the outcome's. So the search's unblock moves (search.mjs unblockChanges) and
its climb (`further`) never read such a stop. On n8n#41825~h3 (my branch lane/h30-drive, trial hs511a) this rule with
held-values took the case past its line 147 (12 of 20 statements, a searched case kept).

## The rule

A run whose drive threw (a record of `observation.drives` holding `threw`) counts as a thrown run for `meets.keep`.

## Measured (stand-in tests/fixtures/drive-draws/throttle.ts, --n 30)

- Base: 26 tries, no unblock move. Rule alone: 55 tries. With drive-draws-answered: 151 tries, unblock moves on the held
  value's answers (`world this.books[held].get()#k := fake`, `world fault:this.books[held].get()#k.undo()#1 := ok`).
  Statements 10 of 18 in every arm.

Switch `LEAN_BREAK=drive-throw-unblock`. Test `tests/drive-throw-unblock.mjs`.
