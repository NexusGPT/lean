# hs-eval-units: a block of tests no parent holds runs under the runner model

Lane hs-eval-units, on lane/w9fx (ff342b76f8). Pair `new_unit_test_block`; break rows `hs-eval-units`,
`hs-eval-units-config`, `hs-eval-units-options`.

## The gap

A unit lean names `describe('x')#1`, `it('y')#1` is a callback handed to a test-runner registration call
(common.mjs callbackUnits names a callback by its holder call). It runs only when the runner runs it.

- With a parent (the file is changed, not new), lane B's loader (run.mjs) captures the callback when the holder call is
  evaluated and calls it with the runner's API as world fakes: a changed assertion is a WITNESS at the argument the
  matcher is handed (`module:vitest.expect()#2.toBe` with -1 on the parent and 1 on the candidate, the assertion's line).
  That path is not changed here.
- Without a parent (the whole file is new in the pull request), the unit goes to exec/new-unit.mjs runNew. Its loader
  never registers callback instances ("a callback or a literal member is reached through its holder, never by name"), so
  `pickUnit` finds nothing: `unit describe('x')#1 not callable`. A file named as a test (`.test.`, `.spec.`, a
  `__tests__` folder) never gets that far: every unit of it is `ASK(test module)`.

Census (the hard base runs w9ez and w9fs, the easy base run s75-int13): the `not callable` rows on a runner-call unit
are google-gemini__gemini-cli#26338~h1 and ~h2 (one file, `evals/auto_memory_contract.eval.ts`, new in the PR). They are
also the only mutants of the three runs whose planted edit lies in a test-like file. A runner-call unit in a new
file named as a test is `ASK(test module)` on 34 rows of the hard set (14 mutants, 23 files, 12 PRs: cline#13652, #13831, #14078;
gemini-cli#27631, #28167, #28305; n8n#41805, #41825, #41883, #41890, #41990, #42094).

## The rule

A unit is a **block of tests** when:

1. it is a callback, and every holder call on its chain (`describe('a')#1/it('b')#1`) is a registration call of the
   runner's API: `describe`/`suite`/`context` (a suite) or `it`/`test`/`specify` (a test), with any member chain
   (`.skip`, `.only`, `.concurrent`, `.each(…)`);
2. the callee's root is the runner's own binding: imported from a runner module (`vitest`, `@jest/globals`,
   `node:test`, `bun:test`), or a name the file never declares (the runner's global);
3. the file is one the repository's runner collects (new-tests.mjs `collectedBy`): by its name, or by the `include`
   (vitest) / `testMatch` (jest) of a config that a test script of an ancestor manifest hands the runner (`vitest run
   --config evals/vitest.config.ts`, include `**/*.eval.ts`), read from the folder the script runs in.

new-tests.mjs `runnerBlock` reads the block off the source: one step per holder call, each step's kind, its literal
name, and its order `k` among the registrations of the same kind and name in its scope. The runner registers them in
that order. A step whose name is computed or comes from a table is not mapped, and the unit stays as before.

The block is checked as the runner checks it (new-unit.mjs `blockRun`): the file runs under lean's runner model
(new-tests.mjs runTests, the rule the PR's own tests already follow), with its environment read from the config that
collects it (run.mjs installEnvironment `named`: its globals, aliases, setup files). The tests whose registration chain
matches the steps are the block's (`inBlock`). The verdict is NEW (the unit has no parent):

- `new:test-block`: the block (`suite "Auto Memory Contract"`), its line, the config and script that collect the
  file, and each test with its outcome (`passed`, `failed`, `skip`, `todo`, `world`, `not modelled`, `unsettled`). Each
  test also carries `registeredOn`: the world reads its file made since the registration before it. A test registered
  or skipped on what `process.env` answered rests on lean's world, not on the repository's run.
- `new:test` for each failure in a run that asked nothing of the world. This is the PR-tests fact (design/w1h-new-units.md),
  with its claim naming the unit as the registering block.
- the runner's coverage records (the test reached the world, a feature not modelled, a module mock).

The runner model also reads vitest's options form `it(name, { timeout, skip, todo }, fn)` and
`describe(name, options, fn)`. Before this lane, an options object was a Gap (`test options`), and a file that registered
a test in that form did not load. This changes the PR-tests path as well: such a file's tests now run.

## The pair (`new_unit_test_block`, candidateOnly)

`checks.eval.ts` is collected by the `test:evals` script's `--config evals.vitest.config.ts` (`**/*.eval.ts`), and
`sum.test.ts` by its name. They test a local `sum`:

| row | base (ff342b76f8) | rule | hs-eval-units | -config | -options |
|---|---|---|---|---|---|
| checks.eval.ts describe('sum')#1 | ASK not callable | NEW: new:test `sum > adds a negative` (expected -1 to be 1), block passed/failed/skip | ASK not callable | ASK not callable | NEW, file did not load: no new:test |
| checks.eval.ts it('adds itself')#1 | ASK not callable | NEW: new:test `adds itself` | ASK not callable | ASK not callable | NEW, no new:test |
| sum.test.ts describe('sum')#1 | ASK(test module) | NEW: new:test `sum > adds two numbers` | ASK(test module) | NEW (green) | NEW (green) |

The pair passes (6 checks) with the rule, fails 6 of 6 under `hs-eval-units`, 4 under `hs-eval-units-config` and 2 under
`hs-eval-units-options`.

A nested test's unit (`describe('sum')#1/it('adds a negative')#2`) is covered by its enclosing suite (check.mjs
`enclosingUnitName`, `covered-by`). runnerBlock reads its chain all the same.

## What was measured (by hand, check.mjs in the pr.mjs replay form, on alternates checkouts of the PR commits)

- gemini-cli#26338 (PR head, ~h1, ~h2), `describe('Auto Memory Contract')#1`: ASK `not callable` → NEW with four
  tests, each `world`. Loading `@google/gemini-cli-core` (aliased by the eval config to its source) asks the world
  (`process.env`, `ajv.default`), and the tests' bodies drive a live model. The record shows each planted edit: in h1 the
  first two tests are registered in swapped order; in h2 the first test's registration no longer reads
  `process.env.RUN_EVALS` (ALWAYS_PASSES short-circuits the gate). Every other test's registration rests on that read,
  which lean's world answers with a truthy handle, so all four register as `it` on every side. No outcome is a fact, so
  no comment, and neither id is a hit.
- The `ASK(test module)` rows on four PR heads (gemini-cli#27631, #28167, #28305; n8n#41990): seven blocks, 44 tests.
  All go ASK → NEW, with 25 tests passed and 19 world, 1 to 2 s each. There is no failure, so no `new:test` fact
  on a PR head.

## What stays open

- A fact on a block is placed by the checker on the unit's first line (da/record.py new_unit_facts, `lo`). A failing
  test deep inside a long `describe` is then more than five lines from a planted line in it. Placing a fact at the
  test's registration needs the checker to read a line the record names.
- What the repository's run sets in the environment: variables a test script assigns (`cross-env RUN_EVALS=1`) are
  not yet the block's environment, and lean's world answers every other variable. A registration gated on a variable
  (`it.skip` unless `RUN_EVALS`) is recorded as resting on the world (`registeredOn`), never read as skipped.
