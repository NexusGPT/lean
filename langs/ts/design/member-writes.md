# A write on a member of a restated handle's member is the literal's own (lane p-hard-newunit, 2026-11-15)

## What was missing
`this._boxMesh.material = material`, `this.volume.bounces = value`, `this._head.previous = item`: the unit writes a member
of an object it read from a handle the test restates (the receiver's field, read as lean's handle or a record). The
test's literal holds that field as an object (inputsOf), so the write lands on it. worldOf's sets allowed a write only on
a restated handle itself (`set this.x`) and refused this one: "a request no stub answers by itself".

## Count (refusedall.py / refusedlist.py, every proposed test's world.refused)
7 refusals in 7 units: typescript-go#3430 linkedMap.js `trimOld`, `addItemFirst`, `addItemLast`; three.js#34402 VXGINode.js
`set bounces`, `set directionalRadiance`; three.js#34585 PMREMGenerator.js `_renderCube`, `_textureToCubemap`. Most are in
files that are already decided, or held elsewhere.

## The rule
worldOf sets, `memberHeld`: the written object's path is a member path (segments) below a restated root, and the case
read it, answered by an object (one of lean's handles or a record; no tagged value). Then the write is the literal's own.
A write read back still refuses, as before ("a member the unit writes on a handle of lean's and reads back").

## Limits
A write on an object the case never read (only written through) is still refused. A write on a tagged value (a Map,
a Date) too.

## Switch and test
`LEAN_BREAK=member-writes`. `tests/member-writes.mjs` (2 checks on worldOf: the write passes, a read-back stays refused;
`--break` fails the first).

## Measured by hand (check.mjs --candidate, --n 30, off = LEAN_BREAK=member-writes)
- three.js#34585 `PMREMGenerator._renderCube` (8e96621232): off no test ("40 call(s) … none a test can restate"); on 4
  cases, 9 of 9 statements, 13 of 13 mutants, lean's runner model passes 4 of 4.
- three.js#34585 `PMREMGenerator._textureToCubemap`: 9 → 10 of 11 statements, but 24 → 21 of 24 mutants killed. The 3
  mutants at lines 358/363 were killed off by a reach-search case (index 50009). On, the usable cases complete more, so the
  search takes another path and never draws that case: an effect of the search order, not a lost case.
- typescript-go#3430 LinkedMap.trimOld / addItemFirst / addItemLast: unchanged (their cases stop at reads elsewhere).
- three.js#34402 VXGINode setters: unchanged (no test either way: a call that asks the world where no stub answers).
- Regression list (12 units of three.js#34368, typescript-go#4642): byte-identical texts off vs on.
