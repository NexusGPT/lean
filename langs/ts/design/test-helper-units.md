# test-helper-units: a module of a test folder that registers no case is code

**What was missing.** exec/new-unit.mjs refused every new unit of a file whose path holds `__tests__/` or `.test.`/`.spec.`
(`testModule`) before loading: `ASK(test module)`. The ledger's own rule of a test file is by content (ci/ledger.mjs
`artifactClass`, lane da-file-kind): a file is a test only when its module scope registers cases (a module-scope call
of describe/it/test/..., or a binding of an assertion module), so a helper in a tests folder (fixtures, an in-memory
client, a factory) is code. Lane w9ea already loads such helpers under a test's load; a unit of the helper itself was
still out of scope by the folder's name.

**Count** (rs-a-full + rs-b-full, files whose only open piece is `proof/asked`: 14): 10 are `ASK(test module)`; 7 of
them are helpers this rule admits (n8n#42249 `__tests__/helpers.ts`, #42251 `__tests__/fixtures/agent-package-fixtures.ts`,
#42505 and #42507 `__tests__/test-utils/in-memory-skill-source-client.ts`, #42655 `__tests__/utils/git-remote-fixture.ts`,
react#35630 `__tests__/utils/IntersectionMocks.js`, react#35204 a compiler fixture under `__tests__/fixtures/`). The
other 3 (+1) are helpers inside a `.test.` file (a test file: unchanged). A NEW row is decided by the checker when lean's
proposed test passes in the repository's runner, a PR test that reaches it passes, or the runner's coverage ran it; an
ASK row only by the last. Whether these files flip is therefore the batch pass's measure, not mine.

**Rule.** `testHelper(file, name)`: the file's path holds a test folder, neither the repository name nor the path is a
test file's name, and `artifactClass(name, text)` is `source` (no case registered). Such a unit passes the scope gate
and runs as any new unit. `helperReach`: during its run the loader refuses only test files by name (as w9ea does under
a test's load), so the helper's imports of its folder's other helpers load.

**Limits.** A helper function inside a test file (a `.test.` file that registers cases) stays `ASK(test module)`. A
helper whose own evaluation throws is ASK(module evaluation), as any module (pair new_unit: `__tests__/excluded.ts`
now reads that way; the two `excluded.{spec,test}.ts` stay test modules).

**Switch.** `LEAN_BREAK=test-helper-units`. Test `node tests/test-helper-units.mjs` (pair `tests/pairs/test_helper_units`:
a helper's new function importing a sibling helper = NEW; control: a test file's own helper stays ASK(test module)) 2 pass,
`--break` 1 red. Pairs new_unit (its 5 reds are the same with the switch off), new_unit_test_helper_module, new_unit_test_block green.

**By hand** (pr.mjs `--units`, commits-only repository; before = `LEAN_BREAK=test-helper-units`): n8n#42505
`in-memory-skill-source-client.ts` `.handles`, `.describe`, `.location`: ASK(test module) -> NEW, 30 inputs each, a
proposed test each (`new:proposed-test`).
