# truth-receivers: a member a truth test reads on a primitive or a list the world answered makes the answer an object (helper h30-reply, 29 Nov)

Switch `LEAN_BREAK=truth-receivers`. Code: exec/search.mjs meetTable site `truth` (hook `mu`), exec/run.mjs `mu`,
`truthReceiverChanges` (read by `absentMeetChanges`). Check: tests/truth-receivers.mjs on
tests/fixtures/truth-receivers/module_parse.

## What was read

A trace trial of a missed hard-set pair (hs501a, the reply rules and diff-steps-asks on): the planted order compare sits
behind `cfg.m && Object.keys(cfg.m).length > 0`. `cfg` is what a schema's parse answers, and the schema's module is one
lean answers, not runs (`module:<package>.<builder>()#N.parse()#1`). The world gave that call a truthy value from its
untyped menu that holds no member `m`: the runs pass `!cfg` and return at the unit's end, the `&&` reads `m` absent on
every run, and the compare never runs (no traced try holds a compare note at that line). The only tries at that answer
were list kinds of the menu.

design/primitive-receivers.md gives the object kind to an answer whose member a COMPARE reads absent, and states that a
truth test is a separate cause. This is that cause.

## The rule

- meetTable site `truth`: a member read `o.k` that is the operand of a truth test (the left of `&&` or `||`, the
  condition of `if` or `?:`, the operand of `!`) probes its receiver (`state.mu`).
- run.mjs `mu`: a receiver that is a text, a number, a boolean (primLacks) or a list that holds no such member is noted
  (siteState.truthPrims, 16 a run).
- `absentMeetChanges` (with or without an absent compared value) adds `truthReceiverChanges`: the place of that value among
  the run's untyped answers (by value, the latest PRIM_PLACES) takes the object kind of the world's menu
  (`KIND_SETS.object`, a handle), once, climbed, in the tier of a kind test's change, as primitive-receivers does.
- From there the member is an answer of the world at its own path; the handle's own keys are none, so a key count is 0:
  the order compare stands at its boundary.

Syntax and world paths only: no repository, package, unit or member name is read. A typed answer is never changed (the
place must be in `env.untyped`).

## Measured (stand-in, machine 1, --n 30, seed 1, --no-project)

- On: WITNESS, both hunks witnessed, tried 99, kept 2; the last change `module:./shapes-a.k.record()#2.parse()#1 := rec`,
  compare note `@32 number 0 ~ number 0` (/root/fast/h0r-va-r3on2.json).
- Off (LEAN_BREAK=truth-receivers): hunk 32 "reached, no difference within the bound", tried 397, kept 2; the only try at
  that answer `:= items` (/root/fast/h0r-va-r3off.json).
- The stand-in's draw decides whether the module's answer is a handle, falsy, or truthy without members; of six module
  names tried (h0r-va to h0r-vf) two give the record's line (truthy, no member: va, vd), two a handle (vc, ve: already
  WITNESS), two a falsy answer (vb, vf). The fixture keeps the name of va.
- Real case: see the helper's handoff (trace trial).
