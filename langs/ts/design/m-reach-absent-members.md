# m-reach-absent-members: a member a compare reads, absent from the drawn object (lane m-reach)

## The gap

A guard compares a member of an input object with a value: `switch (deletedFiber.tag) { case HostComponent: ... }`,
`n.kind === LEAF` in a callee. When the drawn object lacks the member (its declared type does not name it, or the draw
made the object for another position of the same shape), the read is `undefined`, the meet probe records the pair
`(undefined, HostComponent)`, and no input leaf holds that `undefined`: the member is no leaf. Lane hs-meet-callees made
such a pair a change for one place only: the receiver of a call's argument `f(o.k)` (`held`, run.mjs absentMeetChanges:
the plain input object that lacks `k` takes the met value). A compare's or a switch's own member read was not held, so
the change was never offered. On run15 (lean 47bbd31611) react#37168's three units (`commitDeletionEffectsOnFiber`,
`disappearLayoutEffects`, `reappearLayoutEffects`) stop at `case HostComponent` / `case HostText` on a fiber the draw
built without `tag`.

## The rule

search.mjs meetTable: the receiver of a member read that is a side of a compare (`o.k === X`, `!==`, `==`, `!=`) or a
switch's discriminant (`switch (o.k)`) is a `held` site named `k`, as an argument's `o.k` is (the receiver an identifier
or a member chain, no optional chain, a named member). The run holds it (`state.mk`), and absentMeetChanges offers the
plain input object that lacks `k` the values the run's compares met, as for an argument. The unit's spans and the callee
files' spans alike. Syntax gives the place, the run gives the object and the value; nothing names a member or a file.

`LEAN_BREAK=m-reach-absent-members`: no such site, as before.

## What it claims, and what would prove it wrong

Claim: a unit whose guard compares a member its drawn object lacks now gets the member set to the compared value, and the
code past the guard is reached. The witness's input is the drawn object with one more member, a value the declared type
does not name (an extra key: the contract family `extra-key` of lane-b-reach.md, a value a structural type admits).
Wrong if (1) a decided unit of the measured set loses its decision (more changes take tries other changes needed);
(2) a WITNESS whose input sets a member the declared type names with another type (absentMeetChanges sets only a member
the object does not hold).

## Pair and test

`tests/pairs/world_absent_member`: `visit(node: { name: string }, out)` hands the node to `isLeaf` (kinds.ts:
`n.kind === LEAF`); the parent pushes the name, the candidate the name with a slash. 47bbd31611 and the break:
PASS-bounded (every input returns at the guard). With the rule: WITNESS (`arg0.kind set 7`).
`tests/m-reach-absent-members.mjs` (and `--break`).

## Measured

See /root/lanes/m-reach/out/progress.md.
