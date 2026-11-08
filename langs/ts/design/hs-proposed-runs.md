# hs-proposed-runs: a module mock of the proposed test starts from the original

Lane hs-proposed-runs, on f5f21933c2 (`lane/w9fw`). Pair `tests/pairs/new_unit_test_mock_original`, break row
`hs-proposed-runs`.

## The gap

The checker runs each proposed test with the repository's runner and renders the comment only when that run passes. On
cline#13857~m2 every `CloudSessionManager_*` test of `apps/examples/desktop-app/sidecar/cloud-sessions.ts` "ran no case
(exit 1)", while the plain function `mergePromptEvidence`'s test passed. Reproduced with the checker's own run
(`harness/oracles.py --kinds proposed --keep`, checker 0e7e0fedc1, the cached bun install, the workspace builds), then by
hand in the kept candidate tree with the checker's generated config. Real vitest 4.1.11 says:

```
 FAIL  sidecar/cloud-sessions.CloudSessionManager_send.lean.test.ts > CloudSessionManager.send
Error: [vitest] No "AGENT_UNEXPECTED_REASONING_TOKENS_EVENT" export is defined on the "@cline/shared" mock. Did you forget to return it from "vi.mock"?
 ❯ sidecar/cloud-sessions.ts:2:1
 ❯ sidecar/cloud-sessions.CloudSessionManager_send.lean.test.ts:11:38
      Tests  8 skipped (8)
```

The `beforeAll` import of `./cloud-sessions` throws, every case is skipped, and the JSON report lists none as run:
"ran no case". The member tests mock `@cline/shared` (stubbed at load: loadsOf, handleStub), the plain function's test
mocks nothing, which is why only the members failed.

The mechanism: `vi.mock(spec, factory)` replaces the package for **every module of the run's graph**, not for the unit's
file alone, and vitest wraps the factory's object in a proxy that throws for any name not `in` it
(`startVitestModuleRunner` callFunctionMock: `!(prop in target)` → the error above). lean's factory holds the names lean's
graph binds (stubsOf: `links` of every importer lean loaded, plus the unit's imports). `@cline/core` is a package of the
unit's file that lean's tree lacks (a workspace package with no build there, so lean faked it and never read its
imports); in the checker's tree it is built (`builds`: `bun run build` of sdk/packages/*), linked outside node_modules,
so vitest inlines it and it meets the mock. It imports names of `@cline/shared` that no file of lean's graph binds.

lean's runner model cannot catch this. The importer that needs the other names is a package lean's tree does not hold,
and every importer lean does load is already in `links`. So the text has to be right where lean cannot see the graph:
the factory must answer the names of importers lean never saw.

Census (`measure/scripts/census.py`, the base runs' oracle records): easy s75-int13, 28 proposed tests, 20 pass, 8 ran
no case, all of them this shape (cline#13857 c1/m1/m2/m3, `updatePendingPrompt` and `removePendingPrompt`, each mocking
`@cline/shared`). Hard w9ez, 118 proposed tests, 92 pass. Of the rest, 4 ran no case in this shape (cline#14078~h1, every
test mocking `@cline/shared`). The others are different shapes: 4 jest tests of react#36253~h1 ("This module must be
shimmed by a specific renderer", a module whose load throws, no mock), 8 n8n#41990 (`sh: 1: vitest: not found`, exit
127, the install's package), 8 failing cases of cline#13652 h2/h3 (assertion differences), and 2 with no runner
(Checkmate#3288, three.js#34402).

## The rule

new-test.mjs `overOriginal`, used by both module-mock writers (handleStub for a package stubbed at load, stubsOf for a
package whose members a case calls):

- vitest: `vi.mock(spec, () => { …; return vi.importActual(spec).catch(() => ({})).then((real) => (over)); })`. The
  factory stays parameterless and returns the promise, which vitest awaits (`importOriginal` is the same call). The
  first form measured, `async (importOriginal) => …`, passed real vitest too, but it broke the suite's own reading of a
  load stub (tests/new-unit-test.mjs `loadOk`, the prefix `vi.mock("<spec>", () => { const handle = `: 7 checks), so
  the rule writes this form. jest is left as before. Its mock is no refusing proxy (a name the factory lacks reads `undefined`), and no
  jest run of a mocked package is in either set (every mocked proposed test of the base runs is vitest), so no jest form
  was measured.
- `over` is `{ ...real, ...m, default }`: lean's names (handles, mock functions) over the original's. The unit's file
  reads lean's stubs as before. Every other module reads the original's names.
- For a package stubbed with handles, `over` is also wrapped so that `in` answers every string name and a name the
  original lacks reads lean's handle. This is the case where the original does not load (not installed, not built), the
  world lean's own run assumed. The default stays lean's handle (a read through it is the unit's).

The first form tried, a module object whose every name is lean's handle, fails on cline: `@cline/core` spreads a
`@cline/shared` constant at load (`TypeError: function is not iterable`). A handle does not stand in for a real package's
values, so the rule uses the original's own values.

The runner model (new-tests.mjs mockModules) runs this form of lean's own text: `vi.importActual` is
answered for a proposed test (`texts.has(file)`: the factory's `vi.importActual` rejects) and the factory's promise is
awaited. `importActual` rejects because lean's world holds no
original for a package it answered, so the factory keeps lean's names alone and the model's run is the run it was. A
PR's test file keeps its refusals (`vi.importActual` not modelled, `an async module mock factory`). The model gains no strict-name refusal. Every importer it loads is in `links`, so a refusal there would
never fire and would have no measured effect.

## The pair

`new_unit_test_mock_original`: `Queue.push` reads a binding `@acme/di` set at load (stubbed at load), `sizeLabel` calls
`store-kit`'s `countOf` (a mock function), and `@acme/remote` is imported beside them, never on a unit's path. In lean's
tree none of the three is installed. In `measure/realrun` (and `realrun3`) they are workspace packages linked from
node_modules, and `@acme/remote` imports `TOKENS`, `Inject`, `openStore` and `VERSION` at load.

| state | lean (`tests/run.mjs --pair`) | real vitest 4.1.11 / 3.2.4 on the texts |
|---|---|---|
| base f5f21933c2 | proposed, names alone: the records check fails (2 of 4) | 2 files fail, no test: `No "TOKENS" export is defined on the "@acme/di" mock`, `No "openStore" export is defined on the "store-kit" mock` |
| rule | 4 of 4, self-check 3/3 and 2/2 passed | 5 of 5 passed (both versions) |
| LEAN_BREAK=hs-proposed-runs | 2 of 4 fail again | (the base texts) |

## Measured

See the lane's final.md: cline#13857~m2 by hand (check.mjs, then real vitest in the checker's kept candidate tree) and
the bench run on the target and regression ids.
