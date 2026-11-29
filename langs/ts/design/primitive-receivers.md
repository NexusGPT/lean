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
- Each place takes a plain record that holds every member recorded for that primitive, at one of the gate's other
  values: `{ at: ['world', path], op: 'world-kind', value: 'lit:{"k":b,...}' }`, in the meets' tier, at most
  `MEET_ABSENT` records a place and `2 * MEET_ABSENT` a run, beside the changes the function already gave.
- A record replaces the earlier change at the same place (search.mjs `extend`), so the text the meet set is gone.

## What it does not claim

- A typed answer is never changed: the place must be in `env.untyped`. A declared text stays a text.
- A primitive that holds the member (`text.length`) is no receiver of this rule: the compare met a real value.
- An input's leaf is not changed: its declared type admits no record there.
- The rule does not make the first step (an answer the menu gave as null, taken to a truthy value): on the measured
  case a meet made it. A truth test of an untyped answer that no meet moves is a separate cause.

LEAN_BREAK=primitive-receivers: no receiver is recorded and no record is offered, as before.
tests/primitive-receivers.mjs: the two parts on written values (10 checks), red with the switch.
