# guard-targets: a new unit's own guards shape its draws, as a changed unit's do (m-merge-lean, the lead's ruling of 23 Nov)

**Gap.**
- A changed unit's draws hold the changed-path tier (gen.mjs `changedTurn`): the values of its changed comparisons are
  written into the leaves they read, lengths included.
- A new unit had no changed comparison, so it got no such tier.
- A parameter it tests with `instanceof` was a recorded fake, never an instance.
- On the stand-ins of out/guards-nc, the forms g (a range and a length), n (`instanceof` a project class) and o
  (`instanceof` a runtime class) passed their guard on 0 of 30 draws. The changed path reached each of them.

**One mechanism.**
- **The targets.** spec.mjs `guardTargets` is `changedTargets` with no other side.
  - For a new unit (specOf `guardTargets: true`), every comparison inside a condition of its own body is a target.
  - A changed unit keeps its changed comparisons, as before.
  - Both feed the same tier (gen.mjs `changedTurn`, `reachChanged`).
  - Each target keeps its guard's line (`lines`).
  - A value the leaf's declared type does not admit is never made (the spec's existing filter).
- **The instances.** The new path's odd draws take the pair path's instance draws (instances.mjs `giveInstances`). The
  unit file's `instanceof` operands are read back after its evaluation (the compile's class slot). An instance is built
  in one of these ways, in order:
  1. a class of the counted table exec/runtime-instances.json is built for real in the side's realm;
  2. a project class whose constructor declares no parameter is built by its own constructor;
  3. any other class is an object of its prototype, and the row says so: "an object of its prototype (a fake)".
- **The record.** new:draws gains `madeFromGuard: {made, returned, lines?, instances?}`. Its claim says "K input(s) made
  from the guard(s) at line(s) L, R returned".
- **The written test.** It counts its cases made from a guard (`written.reachedBy.madeFromGuard`).

**The wrong-decision rules.**
- Inputs made from the guards are the only draws past them, and the written test holds no case of them: then the test
  asserts the refused path alone, and the row is ASK: "K input(s) made from the guard(s) ... returned (...), and the
  written test holds no case of them: it asserts the refused path alone".
- Where it holds one (g), the written test asserts both a refused and an accepted case (tests/guard-targets.mjs).

**Not built.** A project class whose constructor takes parameters is not built by its constructor: its arguments would
come from that constructor's declared types in its own file, which this path does not read. It is an object of its
prototype, said as a fake.

**Test.** tests/guard-targets.mjs, with the pairs tests/fixtures/guard-targets: the new range and length, the new
`instanceof` of a runtime class and of a project class, and the changed range (the pair path unchanged). Switches:
LEAN_BREAK=guard-targets and guard-instances.
