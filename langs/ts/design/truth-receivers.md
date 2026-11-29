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
- Real case: trial hs502a (lean 70b28edc4c): the change `module:zod.z.object()#25.parse()#1 := rec` is tried (try 235)
  and the runs still end at the unit's end with no compare note at the planted line: the handle's member is answered
  falsy by the menu. See "A member the world answered falsy".

## A member the world answered falsy (switch LEAN_BREAK=truth-answers)

- Read: hs502a, the try `...parse()#1 := rec` ends `returned @281` equal, no compare note at 256, and no try sets the
  handle's member read at the `&&`. A handle's member is an answer of the world from the untyped menu (fake.mjs
  `answer`): on that path the menu gave a falsy value.
- Rule: hook `mu` also notes, when the receiver is a handle, the member's path if its answer is falsy and untyped
  (siteState.truthAnswers); truthReceiverChanges gives that path the object kind (`:= rec`), once, climbed.
- Stand-in tests/fixtures/truth-receivers/member_falsy (the module_parse pair with the member named so that the menu
  answers it falsy; of six names tried three give that line: slots, cells, frames): on WITNESS both hunks, tried 108,
  last change `...parse()#1.slots := rec`, compare `@32 number 0 ~ number 0` (/root/fast/h0r-mslots-r4.json); off
  (LEAN_BREAK=truth-answers) hunk 32 "reached, no difference within the bound", tried 397 (/root/fast/h0r-mslots-r4off.json).
  cells and frames on: WITNESS, tried 108 each (/root/fast/h0r-mcells-r4.json, /root/fast/h0r-mframes-r4.json).
- Test tests/truth-answers.mjs.

## Only a test that guards a change (switch LEAN_BREAK=truth-guards; helper h31-truth, 29 Nov)

- Read: trace trials of another hard-set unit, each alone (the lead, machine 2): with the reply rules and diff-steps-asks
  WITNESS after 2742 tries; with truth-receivers added ASK, 1844 tries, "every unreached target had its turn", fewer
  changed statements reached. The first 300 traced tries are the same on both. The unit tests members of an untyped
  answer for truth in code past its changed block (`if (a.isX || a.isY)`), guarding no changed line, and the same answer
  is the one the witness chain needs as an object; the tail of the ASK run holds `<that answer> := rec` (try 1596) and
  a first-come object-kind change is climbed once per start and place (kind-climb-once). Which turn it took is not in the
  stored trace (tries 301 to 1544 are not kept): the cause there is a hypothesis.
- Rule: meetTable (exec/search.mjs) emits a `truth` site only when the code the test guards (the right of `&&` / `||`,
  the branches of `if` and `?:`, the parent of `!`) touches a changed line of the side (sideProbes hands `changed`).
  The planted `&&` this rule was built for guards its changed compare: kept.
- Stand-in tests/fixtures/truth-receivers/unguarded (--n 30, seed 1; four answer names, all the same line): with the rule
  0 tries set `:= rec`; with LEAN_BREAK=truth-guards 46, 39, 38, 43 of 630 tries do, all at answers only a truth test that
  guards no change reads (/root/fast/h0r-q*-on.json, /root/fast/h0r-q*-off.json). Both PASS-bounded, 630 tries (the gate
  is closed on purpose: the test counts the tries spent, not a verdict).
- Test tests/truth-guards.mjs. tests/truth-receivers.mjs and tests/truth-answers.mjs stay green with it.

## A truth test read is a step (switch LEAN_BREAK=truth-read-steps; helper h32-truth, 29 Nov)

- Read (the lead, from a record of the writer's search on a new class member): the last statement runs when a defaulted
  flag parameter is true and members read through a field of `this` are falsy; a try that turns the flag true ends
  "equal" and returns, and the search does not go on from it. The hook `mu` noted the truth reads but entered no site in
  `metSites`, the read steps of `newRead` (design/new-unit-read-steps.md).
- Rule: hook `mu` enters `<file>:truth:<site>` in `metSites` whenever it runs while meets are recorded, on both paths.
  A change after which the run reads a truth test its entry never read is a read step.
- Stand-in tests/fixtures/truth-receivers/writer_flags (`Desk.guard`, six negated members of a typed settings field),
  measured at the rule's commit: on, the try `arg1 set true` that returns is marked a read step (`r`); off, it is not;
  the statement stays unreached with this rule alone (284 tries either way).
- Stand-in tests/fixtures/truth-receivers/writer_steps (eight `if (!state.<m>) return` guards in a row), all truth
  rules on: on, 18 of 18 statements, 17 tries; LEAN_BREAK=truth-read-steps, 17 of 18, 272 tries (/root/fast/h2t-steps-*.json).
- Test tests/truth-read-steps.mjs (writer_steps: its first form read the `r` mark on writer_flags, where truth-falsy now
  completes the statement without turning the flag in the search).

## The writer uses the truth changes (switch LEAN_BREAK=truth-writer-changes; helper h32-truth, 29 Nov)

- Read: the writer's meets keep (exec/new-unit.mjs searchMeets) built its world changes from compared pairs and lookups
  (worldMeetChanges, holdsChanges) and never read what the hook `mu` noted (siteState.truthPrims, truthAnswers).
- Rule: keep adds `truthReceiverChanges({ env })` (exec/run.mjs, now exported: one function, a second caller) to the
  recipe's world changes.
- Stand-in tests/fixtures/truth-receivers/writer_steps (`Probe.check`, eight `if (!state.<m>) return` guards on an
  untyped source's answer, then a throw), with the other truth rules on: on, 18 of 18 statements, 17 tries; off, 14 of
  18, 338 tries, "no change left". With truth-read-steps off instead: 17 of 18, 272 tries (/root/fast/h2t-steps-*.json).
- Test tests/truth-writer-changes.mjs.

## The other way (switch LEAN_BREAK=truth-falsy; helper h32-truth, 29 Nov)

- Read: truth-answers gives the object kind to a handle's member a truth test read falsy. A negated test
  (`!this.f.m`) needs the opposite: the member read truthy, and no rule offered its falsy answer.
- Rule: hook `mu` notes, for an object receiver, a member it reads truthy: a handle's member path when that path is an
  untyped answer, or the key under the answer that holds the record (found by identity in the run's answers) when the
  member is a boolean (siteState.truthFalsy). truthReceiverChanges offers `= undefined` at the untyped path and `= false`
  at the typed key (a declared boolean admits only its other value; a typed text or number is left alone: its falsy
  values are not the type's other truth value of a flag), climbed, in the tier of a kind test's change. Both paths read
  it through truthReceiverChanges; on the pair path truth-guards' narrowing still holds (the test must guard a change).
- Stand-in tests/fixtures/truth-receivers/writer_flags (six negated declared booleans of the receiver's settings field,
  after a flag parameter): with all truth rules on, 5 of 5 statements, 3 tries (`world this.settings.<m> = false` three
  times, the flag already true on that draw); with LEAN_BREAK=truth-falsy, 4 of 5, 284 tries, "every unreached target
  had its turn" (/root/fast/h2t-six2-r3.json, /root/fast/h2t-six2-x-truth-falsy.json).
- Test tests/truth-falsy.mjs.

## The writer's path only, and a first read is a step for any change (the lead's ruling, 29 Nov evening)

- truth-read-steps and truth-falsy act on the writer's path only: the hook `mu` enters truth sites in `metSites` and
  notes `truthFalsy` only when the writer's meets armed it (`siteState.writerTruth`, set by new-unit.mjs
  `searchMeets.arm`). On the pair path the hook and truthReceiverChanges give what they gave before these rules. The pair
  path's twin waits for its own measurement.
- Read: exec/search.mjs searchInputs climbed a try on `newRead` only for a meet change. A change of a member's argument
  (`arg1 set true`) or of a constructor leaf is no meet change, so its run's first read of the next truth test was noted
  (`r` in the trace) and dropped: the writer's search did not go on from it.
- Rule (switch LEAN_BREAK=read-steps-any): searchInputs takes an option `readSteps`; only the writer's reach search
  (exec/new-test.mjs) passes it. Under it a try that is no meet change and no unblock move, whose run read a site its
  entry never read (`newRead`), is a step, counted against NEW_READ_DEPTH like a meet change's. The pair path passes
  nothing and is unchanged.
- Measured (stand-ins of my own, --n 30, seed 1, the object route off: LEAN_BREAK=truth-writer-changes, as
  tests/ctor-moves.mjs runs), tries with the step / without: k1 10 / 85, g4 84 / 157, g2 143 / 207, g1 152 / 180,
  d4 78 / 110, f8 77 / 77, g5 175 / 171, six2 112 / 111; every one completes the statement either way. With the object
  route on, all eight complete in 2 to 8 tries and the step changes nothing (/root/fast/h2t-*-twon.json, -twoff.json,
  -on.json, -off.json).
- Test tests/read-steps-any.mjs on tests/fixtures/truth-receivers/ctor_flags (= k1).
