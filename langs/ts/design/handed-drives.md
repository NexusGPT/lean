# handed-drives (lane h30-share)

## What was read
A new unit of a hard-set pull request (trace trial hs272a, 28 Nov): its writer's search carried world answers through
the three passes of the unit's loop and reached its return, and every input that returned was refused "unreached:
drive #0" (exec/new-test.mjs handedBody). The written test kept only inputs that threw inside the loop, so the return
stayed unreached and a mutant of the loop's bound (`<` to `<=`) could not be told apart.

## The mechanism, found on a stand-in
tests/fixtures/handed-drives/mix.js: the module builds callable values (a function with members, as a node builder
makes them); the unit hands one to a method of an object it was handed, in each pass of a loop. lean records the
functions of the unit's realm that escape into the world and drives each (exec/run.mjs driveWindow): here the handed
values' members and what those return (the drives list starts at #3; the world's call arguments hold #0 to #2), down
to lean's drive depth. The test can call a drive only through a path from the outcome; none of these has one, so each
returning input was refused: first "unreached: drive #3", and with that skipped, "drive depth (a function handed out by
3 nested drives)".

## The rule
A case whose world received a function of the unit's realm as an argument of a call leaves out every drive that no
path from the outcome reaches and that asked nothing of the world (no request, no armed work, in any of its forms;
driven or left undriven at lean's depth or budget). Such a drive is lean's own probe: the case never calls it. The
call's argument is asserted by its type (`expect.any(Function)`). A drive the outcome reaches, or one that asked the
world, is handled as before.

## Switch
LEAN_BREAK=handed-drives: refused, as before.

## Measured (stand-in, check.mjs --n 30, on ebe9822f06 plus this rule; on the base 36513e755b plus this rule alone the test reads the same: 3 checks pass, and under --break 2 of 3 fail with 112 tries all refused)
- --break: search 116 tries, 116 refused, stop "time bound" (29.5 s CPU); written test 1 case, statements reached 3 of
  6, the return unreached; mutants planted 18, killed 3, the loop-bound mutant survives.
- with the rule: search 2 tries, stop "every target branch reached"; written test 2 cases, its check 2 of 2 passed,
  statements 6 of 6; mutants planted 18, killed 18, the loop-bound mutant killed by the searched case, confirmed by the
  test's own run.

## Bounds
A case that hands a callback to the world which the world would call in a real run (a listener) and that lean's world
did not call is now written without driving it, where it was refused before: the test asserts the registration by type
only. The neighbour tests on the lane say whether any pinned case moved.
