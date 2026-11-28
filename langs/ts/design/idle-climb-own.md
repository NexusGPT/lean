# idle-climb-own: a change marked `climb` is climbed once, idle or not

Switch `LEAN_BREAK=idle-climb-own`. Code: exec/search.mjs `searchInputs` (`ownClimb`, read where the idle-move rule
holds an idle move back from climbing). Check: tests/idle-climb-own.mjs on tests/fixtures/idle-climb-own.

## What was read

A hard-set pair (run h108f76, 28 Nov; trace trial hs250a on lean 28011bf93a): a unit `(value: unknown)` that tests
`value instanceof Date` and then `isNaN(value.getTime())` in one version, `Number.isNaN(value.getTime())` in the other.
They differ only when `getTime` answers what is no number, which an own member of the object may (TypeScript never checks
a method's declared return at run time; tests/hs-local-equal.mjs refuses the proof for this very shape). The search made
the instance whose methods the world answers (`arg0 instance Date~own`, fake.mjs classAnswer, design/hs-reach-joint.md)
twice; both tries read equal, and no try set a world answer of `getTime` (trace: `0 tries whose last change names
'getTime'`). Lane B found no difference (416 compared, 0 apart).

The own instance's change is marked `climb`: hs-reach-joint climbs it once, whatever it reached, so that its methods'
answers (leaves its own run first consumed) take the conversion changes next (search.mjs conversionChanges: the answer
read under the key of a changed numeric conversion set to each value the family disagrees on). Its run reads equal
(the world's plain answer for `getTime` is a number) and new nowhere: the idle-move rule (design/idle-moves.md, part
`climb`: an idle move is never a base to climb from) held it back. The two rules met, and the idle one won.

## The rule

A change marked `climb` is climbed once a start (its `climbOnce`), whether its run was idle or not: the idle part
`climb` does not hold it. Every other idle move is held back as before; the other idle parts (once, breadth, kinds)
are unchanged, so the climb still waits below the starts not opened yet when it read no new compared site.

## Measured (`--n 30 --seed 1`)

| stand-in | LEAN_BREAK=idle-climb-own | rule on |
|---|---|---|
| tests/fixtures/idle-climb-own | PASS-bounded, 151 tries, stop "every unreached target had its turn" | WITNESS, 21 tries, changes `arg0 instance Date`, `arg0 instance Date~own`, `world own:Date.getTime()#1 := lit:"abc"` |
| zz-probe-wide/ha-bigint (the same unit, a dependency that adds a member to a builtin prototype) | PASS-bounded (before the rule) | WITNESS, the same three changes |

What the fixture's exact shape carries: a rewrite in other words (the method's answer kept in a local, the label a
text; /root/fast/ha-stage/idle-climb-own2) reads WITNESS with and without the switch, because there the world's
plain answer for `getTime` on the own instance is a handle, not a number (parent `"unset"`, candidate `"at si01"`),
so the own instance alone parts the two tests; in this fixture the own instance alone reads equal, and only the
climb to a text answer of `getTime` parts them.
