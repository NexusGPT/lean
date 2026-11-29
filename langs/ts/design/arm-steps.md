# arm-steps: a try that left a target arm is no step (helper h30-catch, 29 Nov)

## What was read

Trace trial hs147a (lean 34dd2f71d7, machine 3) and the cause rerun hs149a, on a hard-set pair whose planted line drops
a cleanup call inside the catch of an async callback, in one command branch of a dispatcher of some fifty commands.
lean's own row: one turn on the statement (`P:s0`, 120 tries, `input bound`, not reached); 124 of 150 tries change the
members of a list the world answered in ANOTHER command's branch. The trace parts (search.mjs traceKeep: try, start,
status, flags, fresh, changes in the recipe, last change, end) show why: from the start the search worked on, the
second try set the command to an earlier command's literal (a meet: the run had compared the command with that
literal), its run ran more statements (flags `fdr`), and it was kept as a step: every later try holds that change.

The rule that kept it (search.mjs, the step condition after each try): a meet change whose run went deeper or read a
new compared site is climbed (lane hs-meet-callees: "a gate past which the run had thrown, met: what is past it comes
next"). The start's own run took the branch that holds the changed statement and threw at the branch's first guard;
meeting an earlier branch's compare took the run out of that branch, into one where it ran longer.

## The rule

`arm-steps` (exec/search.mjs, the step condition): a try that completes no target branch outcome not reached before
(`fresh` empty) and whose run no longer hits a target branch outcome its entry's run hit (`T` holds only the outcomes
whose arm holds changed lines, so such a run left changed code) is no step for the reasons that keep a meet, an unblock
or a climb (deeper, a new read, further, a climb mark). A repair step and a past-reach use step are kept as before. A
try that leaves one target arm and completes a fresh target is kept as before (the fresh path).

Syntax and branch outcomes only: no repository, package, unit or member name is read.

## What was measured

Stand-in tests/fixtures/reached-call/dispatch (unit `route`, 17 op branches, --n 30, seed 1), all three rules of
design/answer-echo.md on, this one off: PASS-bounded, `every unreached target had its turn`, tried 150, line 109 not
completed, the real record's own line (`no input completes line 109 (await closeSlot(h, key);): the condition at line
108 (committed && before !== key) never took its true branch (parent)`). With it on the statement is reached at try 17
(the start's own key set by chain-absent-keys, then the world's fault taken back, then the answer's member made).

## Test

tests/reached-call.mjs (the pair: WITNESS, the hunk witnessed, line 109 completed, heap field); `--break=arm-steps` red.
