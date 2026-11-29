# answer-echo and call-past: a reached cleanup call shows its work (helper h30-catch, 29 Nov)

## What was read

The hard-set pair of design/arm-steps.md: the planted line drops a cleanup call `await cleanup(holder, key)` in a catch.
On an older lean (trial hs232a, helper h28-notcause) the search reached the catch with the call running on the parent
side, and that try read `equal`; the search then stopped (`every changed statement and split reached`). The callee
(another file of the repository, real code) removes the entry stored under `key` in a map of the holder, and only when
that entry is of the kind an earlier setup call stored. The setup stores it under a member of what the world answered
the unit's own call with `key`. A drawn answer carries a drawn text there, never `key`, so the cleanup finds nothing and
the two sides agree. Two things stand in the way, each general:

1. A reached changed statement that is a call alone has no use chains (design/past-reach.md: it writes no local), so
   the search stops on reach although nothing of the callee's work was varied.
2. No change makes a world answer carry what the unit asked for: a service asked for a key answers a record with that
   key in it, and the unit (or its callee) stores by the answer's key and looks up by its own.

## The rules

1. `call-past` (exec/search.mjs guardChains, pastOpen): a changed statement that is an expression statement whose
   expression (past `await`, parentheses, `!`, `as`) is a call with at least one argument gets the tag `<tag>!` (no
   chains); a reached target with it opens past reach (PAST_REACH tries) as one with use chains does.
2. `answer-echo` (exec/run.mjs answerEchoes, keepMeets, the search's changes; exec/search.mjs listFor): for the k-th
   world call of a path (`env.trace`, op `call`) with a non-empty text argument, a text leaf of its answer
   (`<path>()#<k>`, run.mjs worldLeavesOf, any member below it), or a member below it that the world answered with a
   handle or undefined that no read went past (no cached path below it), takes that text (at most two texts a call,
   ECHOES = 8 changes a run, the latest calls first). The change is a meet (`meet`, never inert) marked `echo`, kept in
   its own map (`echoBy`): a run with echoes alone is no meet run, so the starts' order (drawHits `meets`) is as before.
   An echo is offered, and first (`whole` -2), past reach or once a call statement target (`<tag>!`) of a hunk with
   no witness is reached: it is made for a reached call whose run showed no difference; before that it is no change
   of the entry. (Offered past reach alone, seed 2 of the stand-in reached the call and stopped on the stall bound
   while two other targets of the hunk stayed unreached: past reach never opened, no echo was tried.)

Syntax, the world's own trace and its cache only: no repository, package, unit or member name is read.

## What was measured (stand-in tests/fixtures/reached-call/dispatch, unit `route`, --n 30, seed 1)

The pair: the parent's catch calls the same-file `closeSlot(h, key)` (line 109), which deletes the slot `openSlot`
stored under `link.site.key` (`link` = the world's `hub.open(key)`) and closes its session; the candidate does not.

| switches off | seed 1 | seed 2 | seed 3 |
|---|---|---|---|
| none | WITNESS, field heap (the candidate's slots keep the entry), 19 tries | WITNESS, 12 | WITNESS, 155 |
| arm-steps | PASS-bounded, unreached, 150 | unreached, 247 | WITNESS, 202 |
| answer-echo | reached, no difference, 46 | reached, no difference, 34 | WITNESS, 154 |
| call-past | reached, no difference, 17 | reached, no difference, 34 | reached, no difference, 137 |
| all three | PASS-bounded, unreached, 150 | unreached, 247 | reached, no difference, 184 |

The witnessing change is `world new module:@acme/links.LinkHub#1.open()#1.site.key = "string"` (the key the input
handed to `open`) on the entry that completed line 109.

## Test

tests/reached-call.mjs: the pair on seeds 1 and 2; `answerEchoes` on a hand-made world (a typed answer's text member, a member answered
undefined, no echo for a call without a text argument); the `<tag>!` chain on the fixture's text. `--break` turns the
three rules off (red); `--break=<name>` one.
