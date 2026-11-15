# held-undeclared: a repository module lean's loader held as a handle is the writer's handle (lane q-runner)

## What was missing
lean's loader links a specifier it reads no file for as a handle: an `undeclared` one (no manifest declares it, no install
holds it: a workspace's own path `react-client/src/ReactFlightReplyClient` as the bench's react rows read it, a framework
alias `$lib/queries/client` that SvelteKit's plugin sets and lean does not read) and a workspace package whose install entry
is a link to the checkout's own source (the same react path read with the workspace links re-pointed: kind `package`).
Every case's expected value is the unit's outcome with that handle in place. The writer mocked such a module only when a
case called one of its members; otherwise the runner, which maps it to the real file (a moduleNameMapper, a plugin's
alias, the workspace link), loaded the repository's module, whose load lean never ran:
- react (renderer forks): `ReactFlightDOMClientEdge.js` imports `react-client/src/ReactFlightReplyClient`, whose load
  imports `react-client/src/ReactFlightClientConfig`, the fork that throws "This module must be shimmed by a specific
  renderer" when the test does not enter through a renderer's entry point (react's setupHostConfigs.js). The text mocked
  `ReactFlightClient` (a case calls `createResponse`) but not ReplyClient: every case failed at the import.
- immich (`$lib/` alias): `config-admin.query.ts` imports `$lib/queries/client`, whose load calls
  `createQueryClient()` -> `getPublicConfigQuery()` -> `queryOptions(...)`, a member the test mocks bare (a case calls it):
  `Cannot destructure property 'queryKey' of 'undefined'`.

## The count (b1-a-full even, rs-b-full odd; files whose every open piece is a runner-failed proposed test, `work/mine.py`)
Tests whose unit's world rows hold an `undeclared` specifier answered with a handle at load and whose text does not mock it
(`work/undecl.py`): even 17 failed tests (immich#32498 x2: 1 file this cause alone holds; react-devtools-shell x9 and
#36944/#37050/#35986: other causes hold them, below), odd 13 failed tests (react#35731 x6, #37315 x5, #35277 x2: the 8 react
fork files of the count are among them).

## The rule (exec/new-test.mjs heldUndeclared, workspaceSource, runnerStates, heldUndeclaredAt)
- Writer (`loadWorld.lacking`): a specifier the unit's run faked whose loader kind is `undeclared`, or `package` with an
  install entry that is a workspace's link to the checkout's own source (a symlink whose target holds no `node_modules`
  segment; read by lstat/readlink, as lean's workers run under Node's permission model), is mocked as a package the install
  lacks: lean's handle for every name its importers bind (handleStub; jest's virtual module, the unit required after the
  mocks). A specifier a setup file the runner loads names itself (a setup's `vi.mock('x')`) keeps the runner's answer.
- Module test (moduleLoadWorld `held`, no loader kinds at hand): a bare specifier no manifest declares, no install on the
  way up holds, that something of the runner maps (runnerLacks false) and that lean's own reading sends to no file (the
  config aliases lean reads, tsconfig `paths`), not named by a setup file.
- The observed form is unchanged: its outcome is the runner's, with the repository's own modules.

## Limits
- A module lean did read (a relative import, an alias lean resolves) is the repository's own in the test, as before.
- A published package lean held as a handle keeps the writer's form (the original's other names, design/hs-proposed-runs.md).
- react-devtools-shell's `react`/`react/jsx-runtime` rows are also `undeclared` handles, but their tests fail on lean's
  element shape (`$el`), not on a load: a mocked `react` would not give the runner's elements. Not touched; `$el` stays open.
- The module test's static reading can name a specifier lean's loader did resolve another way; its claim (the module
  evaluates and exports the keys lean saw) then holds against lean's handle as before.

## Switch
`LEAN_BREAK=held-undeclared`: none of it, as before.
Test: `node tests/held-undeclared.mjs` (9 checks: the kinds, the workspace link, the pair `new_unit_held_undeclared`
read as a pull request: the writer's test and the module test mock `host-fork`), `--break` 3 red; runner-lacks's setup pair
(a setup file mocks the specifier: no lean mock) stays green.

## Measured by hand
- The pair's texts in the tool vitest 3.2.4 with the pair's own plugin config: on, `price` 5/5 pass; off, its file fails
  "This module must be shimmed by a specific renderer".
- immich#32498 (sparse blobless checkout of `web/` at the PR's base and head, the bench's install
  30620f7f9dc865ea03052d7a copied from machine 3, `@immich/sdk` built from the head's source, `pr.mjs --units`, lean's texts
  in the repository's own vitest and config): off, getAdminConfigQuery and getAdminConfigDefaultsQuery fail
  `Cannot destructure property 'queryKey' of 'undefined'` (the bench's words), the module test passes; on, 3 of 3 files pass.
- react#35731 (two-commit repo of packages/ and scripts/, the bench's install 105c86027e6a804c31a424ca with its workspace
  links re-pointed at the checkout, the checker's command `node scripts/jest/jest-cli.js --testRegex … --runTestsByPath`,
  the proposal's export edit applied as the checker applies it), createResponseFromOptions of parcel ClientBrowser.js,
  parcel ClientEdge.js, unbundled ClientEdge.js (the three react#35731 files the cause alone holds) and turbopack/webpack
  ClientEdge.js: off, all five fail "This module must be shimmed by a specific renderer" (ReactFlightClientConfig.js:20,
  loaded by ReactFlightReplyClient.js:42); on, all five pass (1/1, 1/1, 2/2, 2/2, 2/2).
- react#37315 (same recipe, install 539e405a51f8e2fbdb3cf582), encodeReply of the five files of the count (parcel
  ClientBrowser, parcel/turbopack/unbundled/webpack ClientEdge), lean's texts in react's jest: held-undeclared and
  lacking-every-name off, 1 of 5 files pass (parcel ClientBrowser, through mocks-first) and 4 fail "This module must be
  shimmed by a specific renderer"; on, 5 of 5 files pass (2/2 cases each).
- CPU (moduleLoadWorld plus the writer's check on every specifier of the load, on vs off, environment read first): parcel
  ClientEdge.js 169 vs 147 ms, unbundled ClientEdge.js 102 vs 92 ms, immich config-admin.query.ts 61 vs 9 ms.
