# observed-members: an observed-in-runner test also asserts the members no world value shaped

## The gap

A new unit whose outcome holds a value only lean's world gave (a package binding, a value a package made at load: a
validation schema) gets the observed-in-runner form (design/observed-in-runner.md): the test runs lean's stated inputs
in the repository's runner twice and asserts only "the same outcome twice" and "returns on one at least". It states no
value, so two versions that differ in a member their inputs alone compute (`ttl || 30` against `ttl ?? 30` on ttl 0)
get the same text and both pass. Seen on the hard set: Checkmate#3288~h1 useSettingsForm, whose outcome holds
`schema: settingsSchema` (zod, made at load) beside `defaults`, computed from the input alone; the input with
`checkTTL: 0` was there, the assertion was not.

## The rule

A member of a case's outcome is asserted, as the value lean observed, when all three hold:
1. it is plain at every depth: null, a boolean, a string, a finite number, arrays and objects of those (no handle of the
   world, nothing the observed form's shape writes another way: undefined, NaN, -0, a class instance, an element tree);
2. it does not move when the world's answers are varied: exec/new-unit.mjs runs the case twice more on the same inputs
   with other environment seeds, the last of them answering every run-time request with a handle (fake.mjs
   `handlesOnly`: a concrete falsy answer two draws gave alike by chance moves there), and only a member equal on the
   three runs is kept. A plain value computed from a world answer (a number read from a module constant, a time) falls
   out here;
3. it is no object handed back unchanged from an input, and the whole outcome is no input returned as it was (that
   states nothing).
The test asserts each kept member on the runner's first observation of its input, when that input returned there
(`if ('returned' in first[k]) expect(first[k].returned?.["m"]).toEqual(<value>)`), at most OBSERVED_MEMBERS (24). The
record (`observed.members`) counts the members asserted and names each one left out with why: holds a world value;
moved when the world answers were varied; returned unchanged from an input; a value the observed form does not restate;
no second run with the world answers varied.

The provisional-variation mechanics of design/real-or-fake.md (a second value of a core-object member's kind, in a
second attempt) do not fit here: they vary members a copy of a core object reads, in pr.mjs's second attempts, not the
answers lean's world gives a new unit's draws. The variation here reuses the draw loop's own steps on another seed.

Nothing reads a repository, a bug, a mutation kind or a unit's name.

Switch: LEAN_BREAK=observed-members (no second run, no member asserted, as before). Test: tests/observed-members.mjs
(5 checks on two versions of one fixture unit; 3 red on 47bbd31611 and with the switch off).
