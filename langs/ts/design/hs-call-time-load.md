# hs-call-time-load: the cases of one file, each on its own load of the unit

## The gap

lean draws every case on a fresh load of the unit's module (new-unit.mjs runNew: `loadCandidate` per input). A module the
call imports (`await import('./x')` inside the call) is linked and evaluated by that call (loadCandidate
importModuleDynamically), so its top level's requests (a construction, a call of a package's member) are among each
case's requests; the writer restates them in each case's stubs and asserts them (stubsOf, callsOf).

The test imports the unit once: at the file's top, or in its first hook (`beforeAll`, lane w9do / hs-newcode-load). The
runner's module registry keeps what the first case's call loaded, so in a later case the dynamic import answers from the
registry, the module's top level does not run again, and that case's restated load requests never happen: `expected spy
to have been called 2 time(s) (calls [])`. The same holds for any state the first case's run leaves in a module: lean drew
the later case on a module no case had touched. lean's runner model (new-tests.mjs) keeps its registry across the cases
of one file as the runners do, so the self-check fails such a test (no test, or, lane hs-survivor-search, the searched
case dropped by its guard).

n8n#41805~h2: `isSandboxWorkspaceInitialized` → `setupStep` → `traceSandboxOperation` (tracing/sandbox-tracing.ts:26)
imports `./langsmith-tracing.js` in the call; its top level constructs two `AsyncLocalStorage` and calls
`createRequire(__filename)` (langsmith-tracing.ts:70, 80, 83). The survivor search found the case that tells the planted
mutant (line 496 `'resolve-workspace-root'` → `"read-initialization-marker"`) apart (`fault getWorkspaceRoot()#1`), and
the guard dropped it.

## The census (the two w9fs base runs, hard-all and s75, mutant-side records)

208 `new:proposed-test` records (182 vitest, 16 jest, 10 node:test); 55 import the unit in the first hook (all cline
CloudSessionManager members, all multi-case, all passing their self-check: no call-time load fails them); none holds a
searched case (the search is newer than the runs). 6 records refuse a written test because it fails the self-check
(cline#13652~h2/h3 loadPackageComponents 2 cases, discoverAgentPluginSkillFile 4; n8n#41990~h2/h3 formatLine 4).
41805~h2 had no proposed test in those runs (the call-links and load-made rules of lane hs-load-closers-2 are newer).

## The rule (form (a), the registry reset)

Where the text whose cases share one load fails lean's runner model and holds more than one case, the writer writes the
text whose cases each load the unit afresh and runs it; it is kept when every case passes (new-test.mjs writeNewTest
`ownLoads`, at the survivor guard's joint check and at the final self-check):

- the import moves into a `beforeEach` that first calls `vi.resetModules()` (testText `fresh`, loadLines `reset`); the
  load's environment values are set and put back around the import as before; a test that imported the unit at its top
  imports it there instead (the `let` bindings of lane w9do), and so does every module binding a bound handle names;
- vitest keeps its module mocks across the reset (vitest 5 `resetModules`: `mock:` entries are skipped), so the test's
  own `import * as stub_x` is the mock every fresh load links, and lean's runner model does the same (new-tests.mjs
  makeMocks `resetModules`, lane w9bg: every module but the test file's evaluates afresh; `extra.modules` holds the
  mocks outside the registry);
- a handle the unit's load made that a case restates (lane hs-load-closers-2 `leanMade`) is answered again on every load:
  the mock's `leanLoad()`, called in the beforeEach before the import, starts the load's order again and sets its answer
  as the implementation again (vitest 2 and jest reset a `vi.fn(impl)` to none in the afterEach's `resetAllMocks`,
  vitest 3+ back to `impl`; the text does not depend on which).

A text that passes with shared loads is unchanged (byte-equal): the fresh form is written only after the shared one
fails. A test of one case is the same either way.

The dialects: vitest takes (a). jest's `resetModules` empties the mock registry too (jest-runtime clears
`_mockRegistry`): after it the test's own imports of a mock are no longer the objects the unit links, so (a) needs every
stub import taken again per case; not written here, jest keeps the shared load. node:test has no registry reset for ES
modules; form (b), the first-case rule (the requests a module makes when the call first loads it belong to the first case
of the file, later cases restate and assert none), needs each request's attribution to the load that made it, which the
case record does not carry (fake.mjs answers hold no load mark; new-unit.mjs, fake.mjs are outside this lane): open.

## The pairs

`tests/pairs/new_unit_test_call_time_load`: describeUser imports ./directory in its call; directory.ts's top level calls
`connect('users')` of db-kit.

- on the base (cdc36b6cf5): the 5-case test fails the self-check (selected 5, passed 2): no test, red;
- with the rule: 5 cases, `vi.resetModules()` in a beforeEach, passing lean's runner model and vitest 5.0.1 (5 passed;
  the shared-load text fails the same 3 in vitest): green;
- `LEAN_BREAK=hs-call-time-load`: as on the base, red.

`tests/pairs/new_unit_test_survivor_shared_load` (lane hs-survivor-search's guard) changes its expectation: the two
searched cases now stay (told 2, dropped 0, 3 cases; vitest 5.0.1 passes the 3, and fails 2 of them with the shared
import); under `LEAN_BREAK=hs-call-time-load` the guard drops them, as before.

`LEAN_BREAK=hs-call-time-load-load-made` (no `leanLoad`) has no pair of its own; n8n#41805~h2 measures it.

## Measured

See the lane's final.md: n8n#41805~h2 through the bench path (pr.mjs, merge base → PR head and → the mutant committed,
the cached install linked).
