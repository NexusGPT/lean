# hs-pr-test-mocks: a PR's own tests that replace a module, a global or the clock

## The gap

A unit no parent holds is checked against its declaration, and the tests the PR adds that name it are part of that
declaration (design/w1h-new-units.md rule 5; exec/new-tests.mjs runTests). A test file that named the runner's mock API
(`MOCKS`: vi/jest `.mock`, `.hoisted`, `.spyOn`, `.useFakeTimers`, `.stubEnv`, `.stubGlobal`, `.mocked`, …) was refused
before it loaded: `the file replaces a module, a global or the clock (<first match>): its tests are not the unit's
behaviour alone`. The runner model already held the mock API (makeMocks, lane w9al), but only lean's own proposed tests
and the observation path ran with it (`mocks: true`); new-unit.mjs runs a PR's tests without it (lines 817 and 1022).

On the 89 PRs of the hard set (hard-all-w9g29-prec-vm2 records): 229 NEW units, 118 with a phase-test coverage record,
77 records (15 test files, 10 PRs) refused this way: vi.spyOn 46, vi.mock 14, vi.useFakeTimers 7, vi.hoisted 7,
vi.stubEnv 3 (the first match only). The 46 spyOn records are cline#14078's CloudSessionManager members, whose two test
files spy on members of local objects (`vi.spyOn(hub, 'connect').mockRejectedValue(...)`) and poll with `vi.waitFor`.
Another 11 (n8n#41890) ran and reached the world inside a mock: `mock<Repo>()` of vitest-mock-extended was lean's
package fake, so `repo.find.mockResolvedValue` read a member of a handle's undefined.

## The rule

A PR's test file runs under the runner's mock API, in a PR form (runTests `pr`, makeMocks `pr`). The rule of rule 5
holds as it did: a test's verdict counts only when what it replaced is known and restated; a replacement the model
cannot restate keeps the file's tests out, named (`not modelled: …`), never as a failure.

- **Spies.** `vi.spyOn(obj, key)` writes the spy on the object. A member the model cannot write (a module namespace's
  export, a frozen object, a handle of lean's world, whose member stays the world's whatever is written) and an
  accessor's spy (`spyOn(o, k, 'get')`) are not modelled.
- **Module mocks and hoisted values (prMocks, installPrMocks).** The runner hoists the top-level `vi.hoisted(cb)` and
  `vi.mock(spec, factory)` above the file's imports, runs the hoisted callbacks once, and links the factory's object in
  place of the module the specifier names for every importer (vitest and jest key a mock by the resolved module).
  Restated: the hoisted statements and the factories are compiled in the unit's own context (the loader's vm
  context, `env.ctx`, so an error class a factory makes is the unit's and the test's alike) and run once, before the file
  links, under the test call's bound (guardedCall). The file's own `vi.hoisted` calls are answered the kept values in
  source order. Each factory object is linked under every specifier by which the test's module graph imports the mocked
  module: a walk of the repository files the test file reaches by its imports (`ts.preProcessFile`, TypeScript's
  resolution with the project's options, at most WALK_FILES = 4000 files, a mocked file not entered). A builtin is
  linked under both names (`node:fs`, `fs`).
  Not modelled, named: a mock with no factory (the runner's automock), a factory that takes the original
  (`importOriginal`), an async factory, a factory or hoisted callback that names the file's own top-level binding (the
  runner's hoisting leaves it uninitialised, or the factory closes over a scope lean's copy does not hold), JSX in a
  factory, a specifier lean resolves to no module, a specifier that names another module from another importer, two
  mocks of one specifier, a factory that throws or returns no object, a `vi.mock` or `vi.hoisted` the file does not
  hoist (inside a block), and, after the load, a mocked repository file the loader still loaded as itself (an importer
  the walk did not see, or an alias the walk resolves otherwise).
  A mock of the unit's own module replaces the unit: refused as before (`vi.mock of the unit's own module …`).
- **The environment (envWorld).** The trace is read as the runner's process holds it. A variable of `process.env` the
  run wrote itself (the test's `vi.stubEnv` or assignment, a hoisted callback, the unit's own write) or the test
  configuration sets (`env.environmentEnv`, lane w9eu) is that value, so its later read asks the world nothing. Reading
  the env object itself is no request, since each member read is its own entry. A variable never written is the shell's,
  so its read is the world's, as before. After `vi.unstubAllEnvs` a variable is the shell's again. The load's trace is
  read the same way before graphWorld, so a module that reads at load a variable the hoisted code set is closed.
- **Fake timers.** As lane hs-writer-timers models them. A PR test that moves timers it never installed (a
  configuration may install them: jest's `fakeTimers.enableGlobally`), or sets the system time without them, is not
  modelled, never the model's `timers are not faked` failure.
- **`vi.waitFor` / `vi.waitUntil`** call the callback once per host turn (the fake clock moved by the interval when
  timers are faked, as vitest does) within the runner's own count of tries (timeout / interval, at most 200). A
  callback that never holds there is not modelled: the model's turns are not the runner's milliseconds.
- **The runners' mock objects (mockExtended).** `vitest-mock-extended` and `jest-mock-extended`, restated from the
  library's own source (vitest-mock-extended 3.1.0 lib/index.cjs): `mock(impl, opts)` is a proxy whose member read the
  object does not hold makes and keeps a spy (`then` and the library's marks excepted); also `mockDeep`, `mockFn`,
  `calledWith` (the latest given first; a matcher's `asymmetricMatch`, else identity), the matchers, `captor`, and
  `mockClear`/`mockReset`. Any other export is not modelled.
- A `new:test` record of a PR test names what the file replaced through (`replaces`: the API matches, and the
  mock-object package).

## The bounds

Factories and hoisted code run under guardedCall's bound (the test call's, max(5 × ms, 5000) ms). The importer walk
reads at most 4000 files, then the post-load check stands alone. waitFor tries at most 200 times. No draw, no seed:
the rule is deterministic.

## The breaks (tests/break.mjs)

- `hs-pr-test-mocks`: the PR form is off, and a file naming the mock API is refused before it loads, as before.
- `hs-pr-test-mocks-keys`: a factory object is linked under the test's own specifier alone.
- `hs-pr-test-mocks-hoisted`: a hoisted callback is not modelled.
- `hs-pr-test-mocks-env`: every `process.env` entry is the world's.
- `hs-pr-test-mocks-extended`: the mock-object packages are lean's package fake.

## The pairs (red on c2be3f5677, green here, red under each listed break)

| pair | shape | breaks |
|---|---|---|
| new_unit_test_pr_mocks_spy | spy on a member of an object the module holds; a namespace export's spy not modelled | hs-pr-test-mocks |
| new_unit_test_pr_mocks_module | factory mock of `../rates` met by the unit's `./rates`; `node:fs` met by `fs`; automock not modelled | hs-pr-test-mocks, hs-pr-test-mocks-keys |
| new_unit_test_pr_mocks_hoisted | hoisted spy handed to a factory; a factory closing over the file's binding not modelled | hs-pr-test-mocks, hs-pr-test-mocks-hoisted |
| new_unit_test_pr_mocks_timers | useFakeTimers + advanceTimersByTime on a debounce | hs-pr-test-mocks, hs-writer-timers |
| new_unit_test_pr_mocks_env | vi.stubEnv read closed; the read after unstubAllEnvs is the world's | hs-pr-test-mocks, hs-pr-test-mocks-env |
| new_unit_test_pr_mocks_env_load | a module reading process.env at load, set by the test's vi.hoisted | hs-pr-test-mocks, hs-pr-test-mocks-env, hs-pr-test-mocks-hoisted |
| new_unit_test_pr_mocks_objects | vitest-mock-extended `mock<Repo>()` with `calledWith` | hs-pr-test-mocks, hs-pr-test-mocks-extended |

The pair new_unit_pr_tests (lane w1h) keeps its row: a mock of the unit's own module stays refused.

## What was measured

The 75 units of the 89 PRs that carry the 77 refusal records and the 25 `reached the world` records, run before
(c2be3f5677) and after (dec0d3a491), seed 1, by check.mjs as pr.mjs calls it (the writer off on both sides):

- the 77 refusals (50 units): units with a closed test went 0 → 27, closed tests 0 → 432 (all passed, no `new:test` on
  a PR head). Of the records, 4 have no coverage left, 59 keep a `reached the world` record for some tests (the units'
  own modules read packages lean fakes or unset shell variables at load), 12 are not modelled (7 factories closing over
  the file's own `mock*` binding, 3 `importOriginal`, 1 `.vue` file), and 2 mock the unit's own module;
- n8n#41890, failed inside a mock (13 records): units with a closed test went 0 → 8, closed tests 0 → 37;
- google-gemini__gemini-cli#26338~h1/~h2: unchanged, `reached the world` (`GEMINI_DEBUG_LOG_FILE`, which nothing sets,
  and `ajv` at load).

Method and per-class detail: /root/lanes/hs-pr-test-mocks/final.md.
