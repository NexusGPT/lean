# New code gets a decision (lane hs-new-code)

## What a decision on new code is

A piece the parent does not hold has no old version: "the behaviour did not change" is not the question, and no
equality proposition exists (design/new-units.md: an invented empty parent would assert one the request does not
contain). What DA can stand behind is a statement about the new piece alone, each made from a run, never from a reading
of intent:

- **a new function or method**: a test lean wrote from the unit's own runs (exec/new-test.mjs, the record
  `new:proposed-test`) passed in the repository's own runner (the checker's kind `proposed`), and the unit did not throw
  on every input lean drew (a test of a unit that only throws asserts the throw and states no value it returns).
- **a new module's evaluation** (the module unit `(module)` of an added file): lean evaluated the module on each of its
  seeded environments with no throw, its requests at load and the work it armed are named (the record `new:module`),
  and the module loaded in the repository's runner: a test lean wrote that imports the file passed there (the module's
  own test, rule 2b, or a test of one of its units: the import evaluated the module with no throw, under the runner's
  own resolution and setup).
- **a new file's types** (the types unit `(types)`): its declarations emit no JavaScript. The head with the types unit's
  own text taken out emits byte-equal JavaScript in the file and in every file that imports it (the typed reading of
  lane hs-edits-outside, its `reverts`): what runs is the file's other pieces, each decided on its own.

The obligation every rule keeps: a new unit whose test fails in the runner, that throws on every input lean draws, or
whose module does not load (throws at load), is never "checked". DA's side of the decisions is
harness/da/outcomes.py (`lean_pieces`): this note is lean's side, the records the decisions read.

## Rule 1: an added file's types unit, read by its own text taken out

The ledger routes an added file line by line (one edit per line, each routed by its own syntax: ci/ledger.mjs
routeChanges), so the types unit's own text is the union of the edits routed to it. `ownEditsOut` (pr.mjs) makes the
head with each such edit's characters made spaces (its line breaks kept, every other statement in its place); the
change is handed to the typed reading as `{ parent: null, head, reverts: { '(types)': text } }`. ci/ledger.mjs
ownHunksText (lane hs-edits-outside) does not serve: an added file is one hunk, shared with every unit, put back whole
(the empty file). typed.mjs reads an added file with `reverts` as it reads a changed file's pseudo-units
(`addedReverts`): the reach is the file and every file that imports it in the head's program (its head side alone: the
parent program has no such file, and its absence there no longer sends the reach to every file), and the unit is erased
exactly when the head with its text taken out emits the head's JavaScript in each. pr.mjs:793 makes it PASS-typed, the
reason `new file: its type declarations emit no JavaScript ...` (typedReason, `t.added`); otherwise ASK `new file: no
parent emit to compare with; without this unit's text the emit differs in <files>`.

**Proof obligation.** PASS-typed holds when the head without the unit's text emits byte-equal JavaScript (comments
removed) under the project's own options for every file of the reach. Then those declarations change no JavaScript that
runs, given the rest of the head; the rest are the file's other units, each read by its own lanes.

**Where they DO change what runs, lean says so** (pair `new_types_reach`): ids.ts is added with `type Id = number`;
index.ts, changed in the same pull request, reads it in a decorated field under emitDecoratorMetadata (`design:type`
Number; Object without the alias). The types unit stays ASK naming index.ts. `--break w1f-closure` (the file's own emit
alone) makes it a false PASS-typed: the reach keeps it honest. `--break hs-new-types`: ASK `new file: no parent emit`
as before (pair `new_types_erased`).

## Rule 2: an added file's evaluation is recorded, and a top-level throw is its outcome

`newModuleUnit` (exec/run.mjs) ran the evaluation n times and returned NEW with counts the row never carried (its
compact row keeps `records` only). It now returns the record `new:module` (`moduleRecord`): `inputs`, `faults` (the
evaluations that threw), `threw` (the first, at its statement), `requests` and `armed` (distinct op and path, most
first, MODULE_NAMED of them and a count of the rest) and `exports` (the keys). A claim of what lean saw, no verdict.

A module whose top level throws did not show it: the loader keeps a throw of the unit's own module on the environment
(`env.loadThrew`, lane w9ep keepThrow, so a unit defined before the throw can still run) and returns, and
`observeModule` read the outcome as `evaluated`. It now reads `env.loadThrew` as the outcome `{ threw }`. This is the
paired module unit's reading too: an edit that makes a module throw at load, its exports unchanged, was PASS-bounded,
a false "the same" (pair `new_module_record`, index.ts: `JSON.parse('{}')` to `JSON.parse('{')` at the top level); it is
a WITNESS. `--break hs-module-throw`: broken.ts reads 0 faults and index.ts PASS-bounded; `--break hs-new-module`: no
record.

## Rule 2b: a test of an added module's evaluation, for the repository's runner

A new module DA can decide needs a run of it in the repository's runner. A test of one of its units imports it, but a
module whose units got no passing test, or that has none (a constants file, a schema file, a barrel of re-exports), had
no such run. `writeModuleTest` (exec/new-test.mjs), called by newModuleUnit: one case that resets the runner's module
registry, imports the module afresh at the place a unit's test would take (placeOf, beside the file or in its
`__tests__`), and asserts every key lean saw it export (`expect.arrayContaining`: the runner's namespace may hold more,
`default` or `__esModule`). The record is a `new:proposed-test` of the unit `(module)`, so the checker runs it as any
proposal (oracles.proposals_of, kind proposed). Written only when lean's evaluations never threw and the module exports
a key: a module that exports nothing is a script, its import runs its work. vitest and jest dialects; another runner
gets a `new:coverage` naming it. Under a real vitest (the checker's install cache), limits.ts's test passes and the same
test of broken.ts fails on its JSON.parse (measure/scratch/vt1, this lane). `--break hs-new-module-test`: none written.

## Rule 3: what a new unit's draws did

`new:draws` (exec/new-unit.mjs): `drawn` (n), `refused` (the inputs whose world the module's evaluation refused),
`faults` (the inputs that threw), `returned` (the rest). (Its count field is not `inputs`: the record book keeps its own
count of a record's repeats there.) DA reads it: a unit that threw on every input that ran is never decided by a test
of it (outcomes.py `threw_on_every_draw`). Pair `new_draws`: `refuse` (always throws) 30 faults, `half` 30 returned;
`--break hs-new-draws`: no record.

## Rule 4: the PR's own tests that reach a new unit

lean runs the PR's test files that name a new unit under its runner model (exec/new-tests.mjs runTests, lane w9cz). It
now asks each test's `reach`: the unit's own statement keys (newUnitProbes), so each test's outcome names the unit's
statements its run completed. The PR's test imports the checkout's file, not lean's copy of it (`candidateAlias`, the
same bytes): the copy is compiled again with the unit's probes, which report under the unit's own file name, so a
test's run through the checkout's file counts. The record `new:pr-tests` lists, per test file (relative to the
checkout, pr.mjs `testsRoot`), the tests that named the unit (`named`), those whose run completed one of its
statements (`reached`) and those that passed under lean's model (`passed`). DA decides the unit by such a file when
`reached` > 0 and the repository's runner ran the file on the new side with no failing case (outcomes.py
`pr_test_passed`, decision `new-unit-pr-test-passed`); a test that only names the unit, or a file the runner failed,
decides nothing. Pair `new_pr_tests`: half.test.ts calls `half` (reached 1) and names `twice` without calling it
(reached 0). `--break hs-new-pr-tests`: no reach asked, no record.

## What no rule here decides, and why

- A new module that exports nothing (a script), or whose runner is neither vitest nor jest: no test of its evaluation is
  written, and it stays `proof/new-code` unless a test of one of its units passed (detail `no test that imports the
  module passed in the runner`).
- The importers of a new file asking for an export it lacks: each importer's own unit reads it (its load fails,
  `proof/import-missing`); the new module's pieces do not.
- A PR test file lean could not run under its model (a mock it does not model, a file that did not load): no test of
  it reached the unit in lean's run, so it decides nothing for the unit, whatever the runner did.

## Breaks (tests/break.mjs, driven by tests/hs-new-code.mjs)

- `hs-new-types` on `new_types_erased`: the types unit ASK.
- `w1f-closure` on `new_types_reach`: a false PASS-typed.
- `hs-new-module` on `new_types_erased`, `new_module_record`: no `new:module` record.
- `hs-module-throw` on `new_module_record`: 0 faults on broken.ts, index.ts PASS-bounded.
- `hs-new-draws` on `new_types_erased`, `new_draws`: no `new:draws` record.
- `hs-new-module-test` on `new_module_record`: no test of limits.ts's evaluation, no coverage record on broken.ts.
- `hs-new-pr-tests` on `new_pr_tests`: no `new:pr-tests` record.
