# A spied callback's answer is restated (spied-answers, 30 Nov)

## What was read

Real record hs171a (n8n#41825~h3 on lane/h32-drive dd7e88aefa): 29 tries end "refused: world: a value of the world"; the
first of start 8, try 1, changes only `world fault:drive#6.arg2#fn()#1 := ok` (the callback `next` the handed-out
function was driven with no longer faults) and is refused so, and every later try of that start builds on it, the try
with a new target (try 5) included. The words are handedBody's printer (exec/new-test.mjs `src`, tag `world`); among the
values it prints with that tag are the spied callbacks' answers (`answers = cb.calls.map(... src(x.returned))`). A spied
callback whose call lean's world answered with a handle had no way to be stated: the spy's answer printed a value of the
world, and a read below that answer (`get drive#0.arg1#fn()#1.open`) was a request no stub answers by itself. Reproduced
on a stand-in of my own (tests/fixtures/spied-answers/gate.ts): the second form, 13 tries refused with those words.

## The rule

A handle a spied callback's call answered (`<callback path>(...)#k`) is one more handle the stubs gate restates as the
literal of the reads the case made of it (worldOf `made`, inputsOf); the spy's answer prints through the same names, so
the spy returns that literal. Nothing else changes.

## Measured (stand-in, --n 30)

Off (LEAN_BREAK=spied-answers): 5 of 8 statements, 6 of 17 mutants killed, 13 tries refused "driveWorld: get
drive#0.arg1#fn()#1.open: a request no stub answers by itself". On: 8 of 8, 17 of 17, the check passes 2 of 2, no refusal.
Whether it removes the real record's "a value of the world" refusals is not measured (the real case's `next()` answer is
not read, the printer's form): the lead's run decides.

Switch `LEAN_BREAK=spied-answers`. Test `tests/spied-answers.mjs`.
