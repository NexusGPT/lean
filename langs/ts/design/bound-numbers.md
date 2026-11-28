# bound-numbers and survivor-arg-places: an order compare of a handle with a number is separated

Switches `LEAN_BREAK=bound-numbers`, `LEAN_BREAK=survivor-arg-places`. Code: exec/run.mjs `siteState.rr`;
exec/new-test.mjs survivorSearch `fenced`. Check: tests/bound-numbers.mjs on tests/fixtures/method-kinds (with
design/survivor-start-draw.md).

## What was read

The boundary meets of an order compare (design/hs-meet-kinds.md) move a NUMBER operand to the compare's boundary, where
`>` and `>=` part. A side that is lean's handle (a member of a value whose type lean cannot read:
`change.rangeLength > 0`) is no number: the compare recorded no meet, the handle answered the compare by a number of
lean's own drawing, and a `>=` in place of the `>` answered alike on every input. Read on the hard set (28 Nov): the
written test of a new method reached such a compare, lean's own boundary mutant on that line survived, and the test was
the same text on the two versions.

A first form (`bound-kinds`: the handle is met as a number, then the boundary meets apply on the next run) was built
and taken back: two steps, and the search against a surviving mutant goes one step deep.

## The rules

- bound-numbers: in an order compare with a handle on one side and a finite number N on the other, the handle's place
  (its path) takes N, N - 1 and N + 1: a meet with a place and values, which search.mjs worldMeetRead turns into world
  answers at that path. One step.
- survivor-arg-places: the search against a surviving mutant keeps a constructed receiver's moves to the method's
  arguments (design/member-survivor-search.md, the fence: no test pins a field of an object the constructor built). A
  world answer below an argument that is lean's handle (`arg0.contentChanges.1.rangeLength = 0`) is part of that
  argument, written inside its literal: it passes the fence. A field of the receiver and a place of a package stay
  fenced.

## Not on the pair path

The compare probe is shared with the path that compares two versions. There the rule changed four suite checks
(28 Nov, whole suite on the first tree that held it): pairs `observed_none`, `observed_opaque` and `fake_fetch` read
WITNESS where PASS-bounded was pinned, and tests/w9cz-inputs-from-observation.mjs lost its witness on the observed
call (the test's own values) to a witness on lean's handle that the search finds earlier. All four pass at the
commit before the rule, and `observed_none` passes on the head with the switch off. A witness on a handle where
an observed call exists is a weaker thing to show a reader, and the rule has no measured gain on that path. So
the probe adds the meet only on a run that keeps the writer's record (`env.answers`). Open: the order in which a
pair tries its observed inputs and its handle changes; with the observed ones first the rule could act there too.

Syntax and identity only: no repository, package, unit or member name is read.

## Measured on the stand-in

tests/fixtures/method-kinds, unit `AutoInsert.onDidChangeTextDocument`, on the tree that holds held-refs and
answer-holds: 20 of 22 mutants killed, the survivors `operator (>)` and `boundary (0)` of line 25; with the three rules
22 of 22 and a case of the test holds `rangeLength: 0`. Each switch alone brings the two survivors back.
