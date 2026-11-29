# A member a compare reads on a primitive the world answered (the lead, 29 Nov)

## What was measured

A trace of an open case of the hard set (run hs461a, measuring aid on): the unit binds a name to what a function of the
world answers, tests the name for truth, then compares two of its members with a number (`s.added > 0`, `s.removed > 0`).
The function has no declared return type in lean's world, so its answer comes from the untyped menu. On the entry the
search worked from, the menu answered null; a meet then set the answer to a text, which passed the truth test. From
there 35 of 178 tries reached the compares, and each of them held `undefined ~ 0`: a text has no such member. The search
offered the member at input records and at handles (`absentMeetChanges`, plain objects only) and never at the answer
itself. The order compare never stood at its boundary, so `>` and `>=` gave the same outcome on every try.

## The rule

- `siteState.mk` (the receiver of a member a compare or a switch reads, search.mjs meetTable `held`) also records a
  receiver that is a text, a number or a boolean, with the member's name, when the primitive holds no such member
  (`primLacks`: not its own, not its kind's): `siteState.heldPrims`, at most 16 a run.
- `absentMeetChanges` reads them when a gate compared an absent value (a pair whose own side is undefined, the same
  condition as for a plain input object). The place of the primitive is found by value among the run's untyped answers
  (`env.untyped`, `env.cache`), as a meet places a value; the latest two answers that hold it are taken.
- Each place takes the object kind of the world's menu (`KIND_SETS.object`: a handle whose members and calls are
  answers of the world), once, climbed, in the tier of a kind test's change: `{ at: ['world', path], op: 'world-kind',
  value: 'rec' }`. It replaces the earlier change at the same place (search.mjs `extend`), so the text is gone.
- From there nothing is new: the member is an answer of the world at its own path, where a meet sets a compared value
  (an absent side of an order compare: design/absent-bounds.md) and a hunk proposal is placed (run.mjs readPlace).

## Why the object kind and not a written record

The first form (commit dfb4f74677) wrote a plain record holding the compared members at the gate's values. The whole
suite on it (c88a) showed the cost at the pair fake_crypto under the recording proxy: the answer of a digest became
`{"length":64}`, the parent passed its length test and called `hex.slice`, which a plain record does not hold, and the
two sides differed by a TypeError of lean's own making. The verdict was right, the witness a poor one. A handle answers
every member and call the unit makes, as the world's untyped answers do everywhere else.

## What it does not claim

- A typed answer is never changed: the place must be in `env.untyped`. A declared text stays a text.
- A primitive that holds the member (`text.length`) is no receiver of this rule: the compare met a real value.
- An input's leaf is not changed: its declared type admits no object there.
- The rule does not make the first step (an answer the menu gave as null, taken to a truthy value): on the measured
  case a meet made it. A truth test of an untyped answer that no meet moves is a separate cause.

LEAN_BREAK=primitive-receivers: no receiver is recorded and no kind is offered, as before.
tests/primitive-receivers.mjs: the two parts on written values (9 checks), red with the switch.
