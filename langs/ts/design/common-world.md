# common-world: one world for the two sides of an input (the lead, 27 Nov)

## What it fixes

lean runs the parent and the candidate on one input, each in its own environment, and lean's world answers what they
ask (exec/fake.mjs). Some answers depend on what the side asked before:
- a primitive's value is drawn from the side's demand index (`primitive`): the n-th demand of the side;
- a seeded fault is rationed by a table the process keeps (`faultDraw`, fault-once), which the first side's run changes.

So when one side makes a request the other does not (a read the change removed, an added call), every later answer of
that side can differ from the other side's answer to the SAME request. The two results then differ by the world, not by
the change: `String(first); return String(second)` against `return String(second)` read WITNESS, "s1ud" against "sk9u".

Candidate 52 recorded each side's effective choices and answered ASK when the sides held different choices for one
request (`the replay world is not common`). That withdrew the false difference, and with it every real difference found
on such an input: the hard set lost two hits it had (a boundary and a number conversion, both found on the planted
hunk), and a third case carried the same mark.

## The rule

The two sides of one mount share a ledger (exec/world-choices.mjs `commonWorld`, `WorldChoices.shared`). A request is
(kind, place, occurrence), as in the recorded choices. The first side that makes a request draws its effective choice
and writes it; the other side takes that choice for the same request. A choice a replay mounted comes first, as before;
a request the mounted plan does not hold is shared the same way. A request only one side makes keeps that side's draw.

Where: each mount of a pair (exec/run.mjs mountSides), a module unit's pair, a replay's pair, a class program's pair
(exec/programs.mjs).

A side mounted aside is in the same world. The candidate with one hunk reverted (attribution by reversion) is compared
with the candidate's observation of the pair's run, so it takes the choices of that pair: a copy of the pair's ledger
(attributionFor hands it; what the sibling asks beyond it is its own draw and is not written back). Before this part,
the sibling drew its own and an inert hunk read as a cause (pair three_hunks: `keep = 1` to `keep = 1 * 1` reverted
gave another returned text). The witness control's two replays (a pair mounted aside) share a ledger as the first
run did. A side mounted aside mounts no replay plan and records nothing, as before.

Claims, and what would prove each wrong:
1. Two sides that make the same requests in the same order get the answers they got before (their draws were equal
   already). Wrong if a pair with equal request sequences changes its verdict.
2. The recorded choices of a new witness never conflict: `mergeChoices` meets one value per request. Wrong if a row of a
   run with the rule holds `worldChoices.conflict`.
3. A difference that came from the world alone is gone; a difference of the change stays and replays. Wrong if the pair
   shifted_differs is not WITNESS, or shifted_same shows two different returned values.

The ASK of candidate 52 stays for a record that holds a conflict (an older record, or the rule off).

4. A hunk whose reversion changes nothing is no cause of a site. Wrong if the pair three_hunks names its inert hunk for
   the outcome.

Pairs: tests/fixtures/common-world (shifted_same, shifted_differs, extra_later, two_hunks, three_hunks). Test: tests/common-world.mjs.
LEAN_BREAK=common-world: no ledger, as before. LEAN_BREAK=common-world-aside: a side mounted aside draws its own (the
first part alone: the inert hunk of three_hunks reads as a cause of the outcome).
