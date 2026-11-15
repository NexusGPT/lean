# absent-export: a named import its local module lacks, under a runner that links by property

**What was missing.** lean's new-unit loader links ES modules as Node does (`vm.SourceTextModule.link`): a named import
the target module does not provide fails the link, and the unit is `REFUSE: The requested module 'm' does not provide
an export named 'x'`. The repository's runner does not link that way. vitest runs each module through vite's transform,
which reads an import as a property of the module's namespace at each use (`__vi_import_0__.x`); jest (without native
ESM) runs babel's CommonJS transform (`_m.x`). Under both, an absent name is `undefined` where it is read, and the
module loads. Common shapes: a test config aliasing a workspace package to a stub that states fewer names (cline's
`@cline/core` -> `src/test/cline-core-vitest-stub.ts`), a fork module the build swaps in (react's `./ReactFlightClientConfig`).

**Count** (rs-a-full + rs-b-full, files whose only open piece is the reason): cline `@cline/core ... does not provide`:
3 files under proof/import-missing (#15026, #15243) and 4 under proof/loader (#15024, #13799 x3, mostly added files);
react fork modules under jest: 8 files under proof/import-missing (#35650, #35730, #36156, #36950, #35661, #36357, #37147,
#37315). By hand: cline#15024 flips its units to NEW; cline#15026 links and loads, then its two units pass the runner's
CPU bound (no install linked by hand); react#36156 links, then the fork stub throws at evaluation (see by hand).

**Rule.** exec/new-unit.mjs `absentExport`: when the link fails with "does not provide an export named X", the
environment's runner is vitest, or jest with no `--experimental-vm-modules` in its NODE_OPTIONS, X is an identifier
(not `default`) and every link edge of that specifier reaches one local source module (not a CommonJS facade), X is
appended to that module as `export var X;` and the load starts again (cache cleared, as the free-name passes do), at
most ABSENT_PASSES (24) names. The name reads `undefined` at use, as under the runner.

**Limits.** No runner, node:test, mocha, jest with native ESM: the link refuses, as Node does (pair control). A name a
star re-export would bring in is never absent (Node did not fail). React's jest setup replaces the fork module with a
renderer's fork (jest.mock in its setup files), which this rule does not model: there the absent name is `undefined`,
where the runner would see the fork's value; the unit's draws that read it compare as the runner's stub would.

**Switch.** `LEAN_BREAK=absent-export`. Test `node tests/absent-export.mjs` (pair `tests/pairs/absent_export`: app/ a
vitest project aliasing `core-lib` to a stub = NEW; plain/ no runner = REFUSE) 2 pass, `--break` 1 red. Pairs new_unit
(the 5 reds pre-existing), new_unit_test_helper_module green.

**By hand** (pr.mjs `--units` on a checkout of the head, no install; before = `LEAN_BREAK=absent-export`):
- cline#15024 `apps/vscode/src/sdk/cline-session-factory.ts` isLocalNetworkUrl, resolveProviderFetch: REFUSE -> NEW (30 inputs, a proposed test each)
- cline#15026 `apps/vscode/src/sdk/SdkController.ts` performRestoreCheckpoint, performEditMessageAndRegenerate: REFUSE -> ASK runner-bound (the module now loads; the run then passes its CPU bound)
- react#36156 `packages/react-client/src/ReactFlightClient.js` resolveErrorDev: REFUSE -> ASK(fake answering at module
  evaluation): "This module must be shimmed by a specific renderer." The link passes; the fork stub then throws at its
  own evaluation, as react's jest setup never lets it (it jest.mocks the stub with a renderer's fork). The 8 react files
  stay open until the setup's module replacement is read (exec/environment.mjs: a setup file's `jest.mock(path, factory)`
  whose factory requires another repository file); not built here.
