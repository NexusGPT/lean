# A replay draws as its case's run drew (replay-armed, 30 Nov)

## What was read

On the real record (rate-limit middleware, lean ddc4b29bf3), every mutant of the unit read as killed by the searched case
900000 with "other requests of the world". Seven of them, among them the planted conversion at the header, were not
confirmed by the written test. Stand-in tests/fixtures/replay-armed/gate.ts (my text): a handed-out function guarded by
`t.state === 'over' && t.count === 3 && t.zone === 'north'` on an untyped argument, then the header
`Math.ceil(Math.max(0, left) / 1000)`. Before this rule: 19 planted, 19 killed by case 900000, 12 confirmed. Every site's
first differing request (aid `differs`) is the same: at index 2 the replay reads `drive#0.call2.arg0.state` where the
case read `drive#0.call1.arg0.count`. The replay did not take the case's edit of `state`, so the guard failed on the
first call.

## Cause

Rule 1 (design/drive-draws-answered.md, fake.mjs drawn) applies a recipe's change at a drive member, and bound-receivers
(fake.mjs answer) changes the menu. Both act only where siteState.writerTruth is set, and only meets.arm sets it. The
case's run is armed: a searched run, or a draw that keeps its meets. A mutant's replay never was (new-unit.mjs memberCall
with no meets; new-test.mjs replayCase). So the replay drew otherwise, and its requests differed whatever the mutant.

## The rule

A kept case records whether its run was armed. A member's replay closure passes `armed`: true for a searched run, and
for a draw true when it kept its meets. An own unit's case is armed when its draw kept meets (`withMeets`) or it holds a
recipe. The replay sets writerTruth the same, keeping no meets. LEAN_BREAK=replay-armed: the replay is unarmed, as
before.

## Measured

On the stand-in (`--n 30`): 19 planted, 13 killed, 12 confirmed. The header's numeric-conversion, arithmetic, boundary 0
and boundary 1000 are survivors, which the survivor search now receives. The one kill left unconfirmed is `&&` to `||`
on the guard, killed by draw 0 with other requests, a real difference in what the unit asks. Under the switch: 19 of 19
killed, as before. tests/replay-armed.mjs checks (1) the four header changes are planted and (2) none is an unconfirmed
kill. --break fails (2).

The dropped-effect and boundary-3 sites are still killed by 900000 with a `differs` past the guard (index 8 and 3):
confirmed kills, left as they are.
