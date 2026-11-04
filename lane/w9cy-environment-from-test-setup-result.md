# w9cy-environment-from-test-setup: result

Worker model: Claude Fable 5.1 (claude-fable-5-1). No model in any path that finds or writes a finding; the 44 AACR
instances were never read. Branch `lane/w9cy-environment-from-test-setup`, started from f2ddb887d4, merged on the shared
head 2c29e5ef69 (which holds lane w9co's platform set); lane head: see `git log`. Design:
`langs/ts/design/w9cy-environment-from-test-setup.md`. Work dir `/root/da-bench/w9cy/work` (scripts, logs, the census
skeletons `skel/`, `census-before.json`, `ids.jsonl`, `after-sample.jsonl`).

The machine's disk sat under the 40 GB line all day (df / 45 GB at start, 32 GB after my 4.8 GB blobless stores, 15 GB
at the end from the lead's runs), so: no battery was run (no `new_unit_facts.py` run, no quick set), the per-PR
skeleton extraction for the census was stopped at 203 of 407 ids and the rest read off the w9ct checkouts of the same
repository (marked `~` in table 1a), and the stores were removed. Every number below comes from single checks and from
lean's own records. Section 5 lists exactly what to run when the disk and `/root/runs/LIFT` allow it.

## 1. The census, before (the reading of every repository, and which reasons it answers)

Script: `langs/ts/design/w9cy-census.mjs` (run by `scripts/census.sh`); input: for each id of the dev split (296 PRs
with a frozen record, 251 ok), the easy set (75) and the hard set (36), the tree of its head commit (a skeleton written
by `scripts/skeleton.py` from a blobless fetch: every path of the commit, the manifests, test configs, setup files and
the unit files with their contents; or a w9ct checkout of the same repository where the disk line stopped the
extraction) and lean's own record (`d3/calib/records/lean/<pr>.json`, `/root/da-bench/hour/s75-…/cause/instances`,
`/root/da-bench/hour/hard-…/cause/instances`). For each row of a record the reading of its file's package is taken
(`exec/environment.mjs environmentOf`), and each refusal or ASK reason text is read for its symptom (`X is not defined`
at load, `Cannot find module 'S'`, `names X (…)`, generated output, a test module, the wrapper's names) and for what
answers it: the reading (w9cy), the repository's map (w9cp), a world kind (w9cs), the runner (a test module, a runner
global the config does not declare), or the repository's own linkage.

### 1a. The reading per repository (one row per distinct runner, config and kind; `files` = unit files of the records read under it; `~` = read off a w9ct checkout of the same repository)

| repository | set | runner | config (wrapper) | kind (from) | setup files | runner globals | declared | aliases | tsconfig paths / imports / workspace | files |
|---|---|---|---|---|---|---|---|---|---|---|
| Checkmate | dev | None | None | node (no test configuration: the sandbox defaults) | 0 | 0 | - | 0 | 0 / 0 / 0 | 1 |
| Checkmate | dev | jest | server/jest.config.ts | node (testEnvironment of jest.config.ts) | 0 | 14 | - | 6 | 1 / 0 / 0 | 2 |
| Checkmate | dev | jest | server/jest.config.ts | node (testEnvironment of jest.config.ts) | 0 | 14 | - | 5 | 1 / 0 / 0 | 10 |
| Checkmate | dev | vitest | client/vite.config.ts | node (vitest's default (a part of the config is a call lean does not read)) | 0 | 0 | __APP_VERSION__ | 1 | 1 / 0 / 0 | 7 |
| Checkmate | dev | vitest | client/vite.config.ts | node (vitest's default (a part of the config is a call lean does not read)) | 0 | 0 | - | 1 | 1 / 0 / 0 | 5 |
| Checkmate | easy | jest | server/jest.config.ts | node (testEnvironment of jest.config.ts) | 0 | 14 | - | 6 | 1 / 0 / 0 | 6 ~ |
| Checkmate | easy | vitest | client/vite.config.ts | node (vitest's default (a part of the config is a call lean does not read)) | 0 | 0 | __APP_VERSION__ | 1 | 1 / 0 / 0 | 16 ~ |
| Checkmate | hard | vitest | client/vite.config.ts | node (vitest's default (a part of the config is a call lean does not read)) | 0 | 0 | __APP_VERSION__ | 1 | 1 / 0 / 0 | 1 |
| cline | dev | vitest | apps/cli/vitest.config.ts | node (test.environment of vitest.config.ts) | 1 | 0 | - | 9 | 12 / 0 / 9 | 1 |
| cline | dev | vitest | apps/examples/desktop-app/vitest.config.ts | jsdom (docblock of window-controls-dialog.test.tsx) | 0 | 0 | - | 1 | 10 / 0 / 9 | 1 |
| cline | dev | vitest | apps/examples/desktop-app/vitest.config.ts | jsdom (docblock of composio-connectors-view.test.tsx) | 0 | 0 | - | 1 | 11 / 0 / 9 | 1 |
| cline | dev | vitest | apps/examples/desktop-app/vitest.config.ts | jsdom (docblock of quit-hold-handler.test.tsx) | 0 | 0 | - | 1 | 11 / 0 / 9 | 1 |
| cline | dev | vitest | apps/examples/desktop-app/vitest.config.ts | jsdom (docblock of settings-view.test.tsx) | 0 | 0 | - | 1 | 11 / 0 / 9 | 1 |
| cline | dev | vitest | apps/examples/desktop-app/vitest.config.ts | node (test.environment of vitest.config.ts) | 0 | 0 | - | 1 | 10 / 0 / 9 | 8 |
| cline | dev | vitest | apps/examples/desktop-app/vitest.config.ts | node (test.environment of vitest.config.ts) | 0 | 0 | - | 1 | 11 / 0 / 9 | 5 |
| cline | dev | vitest | apps/vscode/vitest.config.ts | node (test.environment of vitest.config.ts) | 1 | 0 | - | 18 | 10 / 0 / 9 | 2 |
| cline | dev | vitest | apps/vscode/vitest.config.ts | node (test.environment of vitest.config.ts) | 1 | 0 | - | 20 | 10 / 0 / 9 | 2 |
| cline | dev | vitest | apps/vscode/vitest.config.ts | node (test.environment of vitest.config.ts) | 1 | 0 | - | 21 | 10 / 0 / 9 | 1 |
| cline | dev | vitest | sdk/packages/core/vitest.config.ts | node (test.environment of vitest.config.ts) | 0 | 0 | - | 0 | 11 / 0 / 9 | 11 |
| cline | dev | vitest | sdk/packages/llms/vitest.config.ts | node (test.environment of vitest.config.ts) | 0 | 0 | - | 2 | 0 / 0 / 9 | 2 |
| cline | dev | vitest | sdk/packages/shared/vitest.config.ts | node (test.environment of vitest.config.ts) | 0 | 0 | - | 0 | 0 / 0 / 9 | 7 |
| cline | dev | vitest | sdk/packages/ui/vitest.config.ts | jsdom (docblock of agent-command-output.test.tsx) | 0 | 0 | - | 0 | 0 / 0 / 9 | 1 |
| cline | dev | vitest | sdk/packages/ui/vitest.config.ts | node (test.environment of vitest.config.ts) | 0 | 0 | - | 0 | 0 / 0 / 9 | 2 |
| cline | dev | vitest | vitest.config.ts | node (vitest's default) | 0 | 0 | - | 0 | 0 / 0 / 9 | 9 |
| cline | easy | vitest | apps/examples/desktop-app/vitest.config.ts | node (test.environment of vitest.config.ts) | 0 | 0 | - | 1 | 10 / 0 / 9 | 4 |
| cline | easy | vitest | apps/vscode/vitest.config.ts (scripts/build-tests.js) | node (test.environment of vitest.config.ts) | 1 | 0 | - | 21 | 10 / 0 / 9 | 3 |
| cline | easy | vitest | apps/vscode/webview-ui/vite.config.ts | jsdom (test.environment of vite.config.ts) | 1 (defines acquireVsCodeApi, matchMedia) | 15 | - | 7 | 1 / 0 / 9 | 3 |
| cline | easy | vitest | sdk/packages/core/vitest.config.ts | node (test.environment of vitest.config.ts) | 0 | 0 | - | 0 | 11 / 0 / 9 | 6 |
| cline | easy | vitest | vitest.config.ts | node (vitest's default) | 0 | 0 | - | 0 | 0 / 0 / 9 | 3 |
| cline | hard | vitest | apps/examples/desktop-app/vitest.config.ts | node (test.environment of vitest.config.ts) | 0 | 0 | - | 1 | 10 / 0 / 9 | 1 |
| cline | hard | vitest | apps/vscode/vitest.config.ts (scripts/build-tests.js) | node (test.environment of vitest.config.ts) | 1 | 0 | - | 21 | 10 / 0 / 9 | 2 |
| cline | hard | vitest | vitest.config.ts | node (vitest's default) | 0 | 0 | - | 0 | 0 / 0 / 9 | 1 |
| react | dev | jest | compiler/packages/babel-plugin-react-compiler/jest.config.js | node (jest's default) | 0 | 14 | - | 0 | 0 / 0 / 1 | 4 |
| react | dev | jest | fixtures/flight/package.json | jsdom (testEnvironment of package.json) | 2 | 14 | - | 2 | 0 / 0 / 1 | 1 |
| react | dev | jest | fixtures/flight/package.json | jsdom (testEnvironment of package.json) | 2 | 14 | - | 2 | 0 / 0 / 1 | 1 |
| react | dev | jest | package.json (scripts/jest/jest-cli.js) | node (jest's default: the wrapper scripts/jest/jest-cli.js picks the config) | 0 | 14 | - | 0 | 0 / 0 / 1 | 55 ~ |
| react | dev | node:test | None | node (node --test: Node) | 0 | 0 | - | 0 | 0 / 0 / 1 | 1 |
| react | easy | jest | package.json (scripts/jest/jest-cli.js) | node (jest's default: the wrapper scripts/jest/jest-cli.js picks the config) | 0 | 14 | - | 0 | 0 / 0 / 1 | 6 |
| react | hard | jest | package.json (scripts/jest/jest-cli.js) | node (jest's default: the wrapper scripts/jest/jest-cli.js picks the config) | 0 | 14 | - | 0 | 0 / 0 / 1 | 2 |
| gemini-cli | dev | vitest | None | node (vitest's default) | 0 | 0 | - | 0 | 0 / 0 / 1 | 9 |
| gemini-cli | dev | vitest | packages/cli/vitest.config.ts | node (test.environment of vitest.config.ts) | 1 (defines IS_REACT_ACT_ENVIRONMENT) | 15 | - | 1 | 0 / 0 / 1 | 1 |
| gemini-cli | dev | vitest | packages/core/vitest.config.ts | node (vitest's default) | 1 | 0 | - | 0 | 1 / 0 / 1 | 8 |
| gemini-cli | easy | vitest | packages/core/vitest.config.ts | node (vitest's default) | 1 | 0 | - | 0 | 1 / 0 / 1 | 6 |
| gemini-cli | hard | vitest | None | node (vitest's default) | 0 | 0 | - | 0 | 0 / 0 / 1 | 2 |
| gemini-cli | hard | vitest | packages/cli/vitest.config.ts | node (test.environment of vitest.config.ts) | 1 (defines IS_REACT_ACT_ENVIRONMENT) | 15 | - | 1 | 0 / 0 / 1 | 2 |
| gemini-cli | hard | vitest | packages/core/vitest.config.ts | node (vitest's default) | 1 | 0 | - | 0 | 1 / 0 / 1 | 2 |
| immich | dev | None | None | node (no test configuration: the sandbox defaults) | 0 | 0 | - | 0 | 0 / 0 / 1 | 5 |
| immich | dev | vitest | e2e/vitest.config.ts | node (vitest's default) | 0 | 0 | - | 0 | 1 / 0 / 1 | 2 |
| immich | dev | vitest | server/test/vitest.config.mjs | node (vitest's default (a part of the config is a call lean does not read)) | 0 | 15 | - | 0 | 2 / 0 / 1 | 5 |
| immich | dev | vitest | web/vite.config.ts | happy-dom (test.environment of vite.config.ts) | 1 (defines matchMedia) | 15 | - | 2 | 0 / 0 / 1 | 5 |
| immich | dev | vitest | web/vite.config.ts | happy-dom (test.environment of vite.config.ts) | 1 (defines matchMedia) | 15 | - | 1 | 3 / 6 / 1 | 1 |
| immich | hard | vitest | e2e/vitest.config.ts | node (vitest's default) | 0 | 0 | - | 0 | 1 / 0 / 1 | 1 |
| immich | hard | vitest | web/vite.config.ts | happy-dom (test.environment of vite.config.ts) | 1 (defines matchMedia) | 15 | - | 2 | 0 / 0 / 1 | 1 |
| typescript-go | dev | None | None | node (no test configuration: the sandbox defaults) | 0 | 0 | - | 0 | 0 / 0 / 2 | 15 |
| typescript-go | dev | None | None | node (no test configuration: the sandbox defaults) | 0 | 0 | - | 0 | 0 / 0 / 3 | 9 |
| typescript-go | dev | node:test | None | node (node --test: Node) | 0 | 0 | - | 0 | 0 / 3 / 2 | 5 |
| typescript-go | dev | node:test | None | node (node --test: Node) | 0 | 0 | - | 0 | 0 / 3 / 3 | 5 |
| typescript-go | dev | node:test | None | node (node --test: Node) | 0 | 0 | - | 0 | 0 / 0 / 3 | 1 |
| three.js | dev | None | None | node (no test configuration: the sandbox defaults) | 0 | 0 | - | 0 | 0 / 0 / 0 | 29 |
| three.js | easy | None | None | node (no test configuration: the sandbox defaults) | 0 | 0 | - | 0 | 0 / 0 / 0 | 13 |
| three.js | hard | None | None | node (no test configuration: the sandbox defaults) | 0 | 0 | - | 0 | 0 / 0 / 0 | 4 |
| n8n | dev | node:test | None | node (node --test: Node) | 0 | 0 | - | 0 | 0 / 0 / 1 | 1 |
| n8n | dev | vitest | packages/@n8n/agents/vite.config.ts | node (test.environment of vite.config.ts) | 1 | 15 | - | 0 | 0 / 0 / 1 | 3 |
| n8n | dev | vitest | packages/@n8n/api-types/vite.config.ts | node (test.environment of vite.config.ts) | 0 | 15 | - | 0 | 0 / 0 / 1 | 6 |
| n8n | dev | vitest | packages/@n8n/backend-services/vitest.config.ts | node (test.environment of vitest.config.ts) | 1 | 15 | - | 0 | 0 / 0 / 1 | 1 |
| n8n | dev | vitest | packages/@n8n/cli/vitest.config.ts | node (test.environment of vitest.config.ts) | 0 | 15 | - | 0 | 0 / 0 / 1 | 2 |
| n8n | dev | vitest | packages/@n8n/config/vite.config.ts | node (test.environment of vite.config.ts) | 0 | 15 | - | 0 | 0 / 0 / 1 | 1 ~ |
| n8n | dev | vitest | packages/@n8n/db/vite.config.ts | node (test.environment of vite.config.ts) | 0 | 15 | - | 0 | 0 / 0 / 1 | 3 ~ |
| n8n | dev | vitest | packages/@n8n/decorators/vitest.config.ts | node (test.environment of vitest.config.ts) | 0 | 15 | - | 0 | 0 / 0 / 1 | 2 |
| n8n | dev | vitest | packages/@n8n/engine/vitest.config.ts | node (test.environment of vitest.config.ts) | 0 | 15 | - | 0 | 0 / 0 / 1 | 1 |
| n8n | dev | vitest | packages/@n8n/expression-runtime/vitest.config.ts | node (vitest's default) | 0 | 0 | - | 0 | 0 / 0 / 1 | 2 |
| n8n | dev | vitest | packages/@n8n/expression-runtime/vitest.config.ts | node (vitest's default (a part of the config is a call lean does not read)) | 0 | 0 | - | 0 | 0 / 0 / 1 | 1 |
| n8n | dev | vitest | packages/@n8n/imap/vite.config.ts | node (test.environment of vite.config.ts) | 0 | 15 | - | 0 | 0 / 0 / 1 | 1 |
| n8n | dev | vitest | packages/@n8n/inbound-auth/vite.config.ts | node (test.environment of vite.config.ts) | 0 | 15 | - | 1 | 1 / 0 / 1 | 1 |
| n8n | dev | vitest | packages/@n8n/instance-ai/vite.config.ts | node (test.environment of vite.config.ts) | 0 | 15 | - | 1 | 1 / 0 / 1 | 2 |
| n8n | dev | vitest | packages/@n8n/nodes-langchain/vite.config.ts | node (test.environment of vite.config.ts) | 1 | 15 | - | 3 | 6 / 0 / 1 | 2 |
| n8n | dev | vitest | packages/@n8n/permissions/vite.config.ts | node (test.environment of vite.config.ts) | 0 | 15 | - | 1 | 1 / 0 / 1 | 1 |
| n8n | dev | vitest | packages/@n8n/telemetry/vite.config.ts | node (test.environment of vite.config.ts) | 0 | 15 | - | 0 | 0 / 0 / 1 | 1 |
| n8n | dev | vitest | packages/cli/vitest.config.ts | node (test.environment of vitest.config.ts) | 4 | 15 | - | 11 | 5 / 0 / 1 | 19 ~ |
| n8n | dev | vitest | packages/core/vite.config.ts | node (test.environment of vite.config.ts) | 1 | 15 | - | 2 | 2 / 0 / 1 | 1 |
| n8n | dev | vitest | packages/frontend/@n8n/i18n/vite.config.ts | jsdom (test.environment of vite.config.ts) | 1 | 15 | - | 2 | 0 / 0 / 1 | 5 |
| n8n | dev | vitest | packages/frontend/editor-ui/vitest.config.mts | jsdom (test.environment of vitest.config.mts) | 1 (defines matchMedia) | 15 | - | 6 | 34 / 0 / 1 | 1 |
| n8n | dev | vitest | packages/frontend/editor-ui/vitest.config.mts | jsdom (test.environment of vitest.config.mts) | 1 (defines matchMedia) | 15 | - | 6 | 32 / 0 / 1 | 6 ~ |
| n8n | dev | vitest | packages/modules/apps/backend/vitest.config.ts | node (test.environment of vitest.config.ts) | 0 | 15 | - | 0 | 0 / 0 / 1 | 1 |
| n8n | dev | vitest | packages/nodes-base/vite.config.ts | node (test.environment of vite.config.ts) | 1 | 15 | - | 4 | 4 / 0 / 1 | 3 ~ |
| n8n | dev | vitest | packages/quality/environments/containers/vitest.config.ts | node (test.environment of vitest.config.ts) | 0 | 0 | - | 0 | 0 / 0 / 1 | 1 |
| n8n | dev | vitest | packages/quality/testing/playwright/vitest.config.ts | node (vitest's default) | 0 | 0 | - | 0 | 0 / 0 / 1 | 3 ~ |
| n8n | dev | vitest | packages/workflow/vitest.config.ts | jsdom (docblock of native-evaluation-parity.test.ts) | 0 | 0 | - | 0 | 1 / 0 / 1 | 1 |
| n8n | dev | vitest | packages/workflow/vitest.config.ts | node (vitest's default) | 0 | 0 | - | 0 | 1 / 0 / 1 | 1 ~ |
| n8n | dev | vitest | vitest.workspace.ts | node (vitest's default) | 0 | 0 | - | 0 | 0 / 0 / 1 | 6 ~ |
| n8n | easy | vitest | packages/@n8n/agents/vite.config.ts | node (test.environment of vite.config.ts) | 1 | 15 | - | 0 | 0 / 0 / 1 | 4 |
| n8n | easy | vitest | packages/@n8n/api-types/vite.config.ts | node (test.environment of vite.config.ts) | 0 | 15 | - | 0 | 0 / 0 / 1 | 3 |
| n8n | easy | vitest | packages/@n8n/cli/vitest.config.ts | node (test.environment of vitest.config.ts) | 0 | 15 | - | 0 | 0 / 0 / 1 | 6 |
| n8n | easy | vitest | packages/@n8n/permissions/vite.config.ts | node (test.environment of vite.config.ts) | 0 | 15 | - | 1 | 1 / 0 / 1 | 3 |
| n8n | easy | vitest | packages/cli/vitest.config.ts | node (test.environment of vitest.config.ts) | 4 | 15 | - | 11 | 5 / 0 / 1 | 10 |
| n8n | easy | vitest | packages/frontend/@n8n/i18n/vite.config.ts | jsdom (test.environment of vite.config.ts) | 1 | 15 | - | 2 | 0 / 0 / 1 | 3 |
| n8n | easy | vitest | packages/frontend/editor-ui/vitest.config.mts | jsdom (test.environment of vitest.config.mts) | 1 (defines matchMedia) | 15 | - | 6 | 32 / 0 / 1 | 6 |
| n8n | hard | node:test | None | node (node --test: Node) | 0 | 0 | - | 0 | 0 / 0 / 1 | 1 |
| n8n | hard | vitest | packages/@n8n/agents/vite.config.ts | node (test.environment of vite.config.ts) | 1 | 15 | - | 0 | 0 / 0 / 1 | 2 |
| n8n | hard | vitest | packages/@n8n/api-types/vite.config.ts | node (test.environment of vite.config.ts) | 0 | 15 | - | 0 | 0 / 0 / 1 | 2 |
| n8n | hard | vitest | packages/@n8n/cli/vitest.config.ts | node (test.environment of vitest.config.ts) | 0 | 15 | - | 0 | 0 / 0 / 1 | 1 |
| n8n | hard | vitest | packages/@n8n/config/vite.config.ts | node (test.environment of vite.config.ts) | 0 | 15 | - | 0 | 0 / 0 / 1 | 2 |
| n8n | hard | vitest | packages/@n8n/db/vite.config.ts | node (test.environment of vite.config.ts) | 0 | 15 | - | 0 | 0 / 0 / 1 | 1 |
| n8n | hard | vitest | packages/@n8n/expression-runtime/vitest.config.ts | node (vitest's default) | 0 | 0 | - | 0 | 0 / 0 / 1 | 1 |
| n8n | hard | vitest | packages/@n8n/expression-runtime/vitest.config.ts | node (vitest's default (a part of the config is a call lean does not read)) | 0 | 0 | - | 0 | 0 / 0 / 1 | 1 |
| n8n | hard | vitest | packages/@n8n/instance-ai/vite.config.ts | node (test.environment of vite.config.ts) | 0 | 15 | - | 1 | 1 / 0 / 1 | 2 |
| n8n | hard | vitest | packages/@n8n/nodes-langchain/vite.config.ts | node (test.environment of vite.config.ts) | 1 | 15 | - | 3 | 6 / 0 / 1 | 1 |
| n8n | hard | vitest | packages/@n8n/telemetry/vite.config.ts | node (test.environment of vite.config.ts) | 0 | 15 | - | 0 | 0 / 0 / 1 | 1 ~ |
| n8n | hard | vitest | packages/cli/vitest.config.ts | node (test.environment of vitest.config.ts) | 4 | 15 | - | 11 | 5 / 0 / 1 | 9 |
| n8n | hard | vitest | packages/core/vite.config.ts | node (test.environment of vite.config.ts) | 1 | 15 | - | 2 | 2 / 0 / 1 | 1 |
| n8n | hard | vitest | packages/frontend/@n8n/i18n/vite.config.ts | jsdom (test.environment of vite.config.ts) | 1 | 15 | - | 2 | 0 / 0 / 1 | 3 |
| n8n | hard | vitest | packages/frontend/editor-ui/vitest.config.mts | jsdom (test.environment of vitest.config.mts) | 1 (defines matchMedia) | 15 | - | 6 | 34 / 0 / 1 | 1 |
| n8n | hard | vitest | packages/frontend/editor-ui/vitest.config.mts | jsdom (test.environment of vitest.config.mts) | 1 (defines matchMedia) | 15 | - | 6 | 32 / 0 / 1 | 2 |
| n8n | hard | vitest | packages/quality/testing/playwright/vitest.config.ts | node (vitest's default) | 0 | 0 | - | 0 | 0 / 0 / 1 | 1 ~ |
| n8n | hard | vitest | vitest.workspace.ts | node (vitest's default) | 0 | 0 | - | 0 | 0 / 0 / 1 | 2 |
| node | dev | None | None | node (no test configuration: the sandbox defaults) | 0 | 0 | - | 0 | 57 / 0 / 0 | 14 ~ |
| node | easy | None | None | node (no test configuration: the sandbox defaults) | 0 | 0 | - | 0 | 57 / 0 / 0 | 3 |
| node | hard | None | None | node (no test configuration: the sandbox defaults) | 0 | 0 | - | 0 | 57 / 0 / 0 | 1 |
| svelte | dev | vitest | vitest.config.js | jsdom (docblock of test.ts) | 0 | 0 | - | 1 | 0 / 0 / 1 | 1 |
| svelte | dev | vitest | vitest.config.js | node (vitest's default) | 0 | 0 | - | 1 | 0 / 0 / 1 | 25 ~ |
| svelte | easy | vitest | vitest.config.js | node (vitest's default) | 0 | 0 | - | 1 | 0 / 0 / 1 | 3 |
| svelte | hard | vitest | vitest.config.js | node (vitest's default) | 0 | 0 | - | 1 | 0 / 0 / 1 | 5 |

### 1b. The refusal and ASK reasons of the records, and what answers each (units = distinct id, file, unit)

| set | repository | symptom (from the record's text) | answered by | answer | units |
|---|---|---|---|---|---|
| dev | Checkmate | build-injected env at load | w9cs (bridge kind) | a build define | 1 |
| dev | Checkmate | free global at load | w9cy | runner global (jest, declared) | 4 |
| dev | Checkmate | test module | the runner | a test module | 5 |
| dev | Checkmate | unresolved package at load | w9cs (undeclared/package kind) | a package the checkout does not install | 3 |
| dev | cline | test module | the runner | a test module | 19 |
| dev | cline | unresolved package at load | w9cs (undeclared/package kind) | a package the checkout does not install | 4 |
| dev | cline | unresolved package at load | w9cy | alias of the test configuration lean cannot follow: the alias '@shared/proto/cline/models' of resolve.alias sends '@shared/proto/cli | 2 |
| dev | cline | unresolved package at load | w9cy | alias of the test configuration (resolve.alias) | 1 |
| dev | gemini-cli | generated output at load | w9cs (generated kind) | a build output the checkout lacks | 1 |
| dev | gemini-cli | test module | the runner | a test module | 5 |
| dev | gemini-cli | unresolved package at load | w9cs (generated kind) | a build output the checkout lacks | 1 |
| dev | gemini-cli | unresolved package at load | w9cs (undeclared/package kind) | a package the checkout does not install | 1 |
| dev | immich | free global at load | w9cy | runner global (vitest, declared) | 16 |
| dev | immich | free global at load | w9cs (bridge kind) | the world's (a bridge name) | 1 |
| dev | immich | test module | the runner | a test module | 4 |
| dev | immich | unresolved package at load | w9cs (undeclared/package kind) | a package the checkout does not install | 5 |
| dev | n8n | free global at load | w9cy | runner global (vitest, declared) | 87 |
| dev | n8n | free global at load | the runner | runner global, not declared (vitest, globals not set) | 3 |
| dev | n8n | free global at load | w9cs (platform kind) | a browser host object under kind node | 2 |
| dev | n8n | test module | the runner | a test module | 52 |
| dev | n8n | unresolved package at load | w9cs (undeclared/package kind) | a package the checkout does not install | 1 |
| dev | n8n | wrapper name at load | w9cs (loader kind) | the loader's own name | 8 |
| dev | node | free global at load | w9cp | bootstrap global (loaded) | 33 |
| dev | node | wrapper name at load | w9cs (loader kind) | the loader's own name | 2 |
| dev | react | free global at load | w9cs (bridge kind) | the world's (a bridge name) | 28 |
| dev | react | free global at load | w9cy | runner global (jest, declared) | 3 |
| dev | react | test module | the runner | a test module | 6 |
| dev | react | unresolved package at load | w9cs (undeclared/package kind) | a package the checkout does not install | 2 |
| dev | react | wrapper name at load | w9cs (loader kind) | the loader's own name | 2 |
| dev | svelte | free global at load | w9cs (platform kind) | a browser host object under kind node | 2 |
| dev | svelte | test module | the runner | a test module | 3 |
| dev | svelte | unresolved package at load | w9cs (undeclared/package kind) | a package the checkout does not install | 1 |
| dev | three.js | free global at load | w9cs (bridge kind) | the world's (a bridge name) | 3 |
| dev | typescript-go | test module | the runner | a test module | 4 |
| dev | typescript-go | unresolved package at load | w9cs (generated kind) | a build output the checkout lacks | 77 |
| dev | typescript-go | unresolved package at load | w9cs (undeclared/package kind) | a package the checkout does not install | 19 |
| easy | cline | reach stop on a global | w9cs (host kind) | a host global the sandbox models | 57 |
| easy | cline | test module | the runner | a test module | 11 |
| easy | n8n | test module | the runner | a test module | 6 |
| easy | three.js | reach stop on a global | w9cs (platform kind) | a browser host object under kind node | 3 |
| hard | gemini-cli | generated output at load | w9cs (generated kind) | a build output the checkout lacks | 1 |
| hard | gemini-cli | test module | the runner | a test module | 1 |
| hard | gemini-cli | unresolved package at load | w9cs (generated kind) | a build output the checkout lacks | 1 |
| hard | n8n | import the reach cannot follow | w9cs (undeclared/package kind) | a package the checkout does not install | 7 |
| hard | n8n | reach stop on a global | w9cs (host kind) | a host global the sandbox models | 1 |
| hard | n8n | test module | the runner | a test module | 30 |
| hard | n8n | wrapper name at load | w9cs (loader kind) | the loader's own name | 2 |
| hard | svelte | unresolved package at load | w9cs (undeclared/package kind) | a package the checkout does not install | 1 |
| hard | three.js | reach stop on a global | w9cs (platform kind) | a browser host object under kind node | 1 |

### 1c. Units per set by who answers the reason

| set | answered by | units |
|---|---|---|
| dev | the runner | 101 |
| dev | w9cp | 33 |
| dev | w9cs (bridge kind) | 33 |
| dev | w9cs (generated kind) | 78 |
| dev | w9cs (loader kind) | 12 |
| dev | w9cs (platform kind) | 4 |
| dev | w9cs (undeclared/package kind) | 36 |
| dev | w9cy | 113 |
| easy | the runner | 17 |
| easy | w9cs (host kind) | 57 |
| easy | w9cs (platform kind) | 3 |
| hard | the runner | 31 |
| hard | w9cs (generated kind) | 1 |
| hard | w9cs (host kind) | 1 |
| hard | w9cs (loader kind) | 2 |
| hard | w9cs (platform kind) | 1 |
| hard | w9cs (undeclared/package kind) | 8 |

The names the reading answers (set, name, rows): dev describe 50; dev vi 30; dev beforeAll 23; dev beforeEach 6; dev @shared/proto/cline/models 2; dev vscode 1; dev vitest 1

Rows with no reading: 63 (file absent from the tree: 63)


Reading of the tables:

- **The reading answers 113 dev units**, all of one shape: a free name at load that is the runner's own API
  (`describe` 50, `vi` 30, `beforeAll` 23, `beforeEach` 6 rows) in a package whose config declares the runner's
  globals: n8n (87 units; its packages merge `@n8n/vitest-config`, a workspace package whose `createBaseInlineConfig`
  sets `globals: true` and `environment: 'node'`, which the reading follows into the workspace package's source),
  immich (16; `globals: true` in `web/vite.config.ts` and `server/test/vitest.config.mjs`), Checkmate's server (4, jest)
  and react (3, jest). These rows are units in the PRs' test files (`load failed: describe is not defined` in the pair
  path of the frozen records, lean dbe9a32f). The shared head of today already answers such a name as a bridge fake
  after a failed evaluation (run.mjs loadDefining, lane w9j), so the frozen cell overstates what moves: section 5
  measures the same units on the shared head and on the lane tree. Three more are config aliases (cline `vscode` to a stub file; `@shared/proto/cline/models` to a generated
  file the checkout lacks, named as such).
- **The easy and hard sets hold no unit the reading answers**: their reach stops are host names (`process`, `fetch`:
  57 easy units, w9cs's host kind) and a browser object under a node-kind package (three.js, no test configuration), and
  their loads fail on generated output, undeclared packages and the wrapper's names (w9cs's kinds), or on test modules.
- **Every other cell is another lane's kind**, named as such (w9cp's bootstrap global: node's `primordials`, 33;
  w9cs's generated kind: typescript-go's `dist/` imports, 77; bridge names: react's `chrome`, `opaque`, 31).
- n8n's three "runner global, not declared" units are under a vitest config the reading could not follow to a
  `globals` value (`packages/@n8n/expression-runtime/vitest.config.ts`: its config is a call lean does not read).
- Rows with no reading (63): files the records name that no tree holds (deleted files, `dangerfile.js`, workflow YAML).

## 2. The mechanism

`langs/ts/exec/environment.mjs` (new): one reading per package, read off the repository's files and nothing else (the
design note lists each field and its source). `exec/run.mjs sandbox installEnvironment`: the kind's host globals (every
host object lib.dom.d.ts declares under jsdom or happy-dom, beyond what the sandbox and w9co's set already hold:
`navigator`), the runner's globals and the declared values set before the unit's module evaluates; the setup files
loaded first, in the config's order; `bound.environment` on every pair row. `exec/repo-map.mjs repositoryModule`: the
config's aliases are the loader's resolution, before tsconfig `paths` and the `imports` map. `exec/new-unit.mjs
loadCandidate`: the same environment installed before the module graph links, the aliases in `resolveModule`, a
`new:environment` record on every NEW row. Breaks (tests/break.mjs): `w9cy-environment-kind`,
`w9cy-environment-setup`, `w9cy-environment-alias`, `w9cy-environment-record`.

Red on the shared head 2c29e5ef69, green on the lane tree (lane B through `exec/run.mjs --n 30 --no-project`;
`scripts/pairs-b.sh`, `scripts/pairs-breaks.sh`, logs `logs/pairs-breaks2.log`, `logs/shared-pairs.log`):

| pair | unit | shared head 2c29e5ef69 | lane tree | under its break | what the row shows |
|---|---|---|---|---|---|
| env_jsdom_document | heading | ASK (parent: load failed: navigator is not defined) | WITNESS | ASK (w9cy-environment-kind) | jsdom + `globals: true`: a load-time read of `navigator` and a `beforeEach` call load; the row: kind jsdom, 15 runner globals, globalsRead navigator, beforeEach |
| env_jsdom_document | sameHeading | ASK | PASS-bounded | ASK | |
| env_setup_global | scaled | PASS-bounded (the change hidden: `__MODE__` a fake, never 'strict') | WITNESS | PASS-bounded (w9cy-environment-setup) | the setup file sets `__MODE__`, `__STEP__`; the row: setup test/setup.ts loaded, defines [__MODE__, __STEP__] |
| env_setup_global | step | PASS-bounded | PASS-bounded | PASS-bounded | |
| env_config_alias | level | WITNESS (false: `@lib/clamp` a fake) | PASS-bounded | WITNESS (w9cy-environment-alias) | vitest `resolve.alias`; the row: aliases 1, aliased [@lib/clamp] |
| env_config_alias | levelOff | WITNESS | WITNESS | WITNESS | |
| env_no_config | heading | WITNESS | WITNESS | WITNESS | no runner: the shared head's rows; the row: runner null, kind node |
| env_no_config | twice | PASS-bounded | PASS-bounded | PASS-bounded | |
| env_jest_mapper | scaled | PASS-bounded (`__MODE__` unset: the beta branch never runs) | PASS-bounded (clamp the repository's own through moduleNameMapper) | WITNESS (w9cy-environment-alias: a false witness) | jest: moduleNameMapper, setupFilesAfterEnv |
| env_jest_mapper | label | PASS-bounded (the change hidden: `__FEATURE__` a fake, never 'beta') | WITNESS | PASS-bounded (w9cy-environment-kind) | jest `globals.__FEATURE__ = 'beta'`, testEnvironment jsdom |

The new-unit path on the same pairs (check.mjs --candidate, candidateOnly rows of the pairs): env_jsdom_document
heading NEW (before the merge of w9co: ASK(platform global) at the load; on the shared head: the free-name retry of the
new-unit loader is w9cs's, not landed, so ASK), env_setup_global scaled NEW with a proposed test (1 passed, 0 failed:
the setup's value needs no stub), env_config_alias levelOff NEW with a proposed test, env_jest_mapper label NEW,
env_no_config twice NEW; each row carries `new:environment`.

## 3. The check lines (verbatim, `scripts/checks.sh`, logs `logs/check-*.log`), on the lane tree merged on 2c29e5ef69

```
### w9cy-green: node tests/w9cy-environment.mjs
exit 0 (w9cy: 6 + reading checks, 0 failed)
### w9cy-break: node tests/w9cy-environment.mjs --break
exit 0 (w9cy: 6 checks under their breaks, 0 failed)
### pair-env_jsdom_document: node tests/run.mjs --pair env_jsdom_document
exit 0 (| TOTAL | 2 checks | ALL PASS |)
### pair-env_setup_global: node tests/run.mjs --pair env_setup_global
exit 0 (| TOTAL | 2 checks | ALL PASS |)
### pair-env_config_alias: node tests/run.mjs --pair env_config_alias
exit 0 (| TOTAL | 2 checks | ALL PASS |)
### pair-env_no_config: node tests/run.mjs --pair env_no_config
exit 0 (| TOTAL | 4 checks | ALL PASS |)
### pair-env_jest_mapper: node tests/run.mjs --pair env_jest_mapper
exit 1 (| TOTAL | 2 checks | 1 FAILED |)
### lib-break-env: bash -c for p in env_jsdom_document env_setup_global env_config_alias env_jest_mapper; do node tests/lib-break.mjs --pair $p --jobs 2; done
exit 0 (lib-break: 2 rows, 0 failed)
### opaque-unit-break: node tests/opaque-unit.mjs --break
exit 1 (FAIL step signature {"id":"block_x","ins":["World","U"],"out":"(World, Option<int>, U)"})
### w9co: node tests/w9co-platform-globals.mjs
exit 0 (w9co: 2 checks, 0 failed)
### w9cp: node tests/w9cp-repository-loader.mjs
exit 0 (w9cp-repository-loader: 7 checks, 0 failed)
### w9cr: node tests/w9cr-strictness.mjs
exit 0 (w9cr-strictness: 4 checks, 0 failed)
### w9bb: node tests/w9bb-hard-ask.mjs
exit 0 (w9bb-hard-ask: 7 checks, 0 failed)
### w9bd: node tests/w9bd-early-exit.mjs
exit 0 (w9bd-early-exit: 19 checks pass)
### w9bf: node tests/w9bf-reach-limits.mjs
exit 0 (w9bf-reach-limits: 35 checks pass)
### w9bk: node tests/w9bk-cpu-budget.mjs
exit 0 (w9bk-cpu-budget: 9 checks, 0 failed)
### w9bm: node tests/w9bm-world-decided.mjs
exit 0 (w9bm-world-decided: 26 checks, 0 failed)
### w9bs: node tests/w9bs-bounded-runs.mjs
exit 0 (w9bs-bounded-runs: 20 checks pass)
### w9bu: node tests/w9bu-merge.mjs
exit 0 (w9bu-merge: 13 checks pass)
### new-unit-test: node tests/new-unit-test.mjs
exit 0 (new-unit-test: 66 checks, 0 failed)
ALL CHECKS DONE
```

`node tests/opaque-unit.mjs --break` exits 1 as wanted (the drop-read switch removes one read; its FAIL line is the
expected red). `tests/w9cs-world-model.mjs` is not on the shared head (lane w9cs has not landed): not run; `tests/w9co-
platform-globals.mjs` green (2 checks); `tests/w9cp-repository-loader.mjs` green (7); `tests/new-unit-test.mjs` green
(66); `tests/w9b*.mjs` green (w9bb 7, w9bd 19, w9bf 35, w9bk 9, w9bm 26, w9bs 20, w9bu 13); `tests/w9cr-strictness.mjs`
green (4). The five pairs through `tests/run.mjs --pair <name>` (JOBS=2): ALL PASS each (`env_jest_mapper` after its
record row was fixed: `logs/check-pair-env_jest_mapper2.log`, 2 checks ALL PASS). `tests/lib-break.mjs --pair env_*`:
every break row flips (1, 1, 1 and 2 rows, 0 failed). `tests/w9cy-environment.mjs`: 6 checks + 6 reading checks green;
`--break`: 6 checks red under their mechanism (`logs/w9cy-test-green3.log`, `logs/w9cy-test-break3.log`, run after the
last change to the reading).

## 4. The ids (`scripts/ids.sh`: easy through `easy-one.py`, hard through `scripts/one.py` on the w9ct checkouts; `ids.jsonl`)

| id | set | shared head 2c29e5ef69 | lane tree | seconds (shared / lane) | note |
|---|---|---|---|---|---|
| cline__cline#13857~m1 | easy | NEW | NEW | 40.4 / 23.1 | the unit mergePromptEvidence is not exported and no exported caller completes a statement of it on a drawn inp |
| cline__cline#13857~m2 | easy | NEW | NEW | 25.6 / 28.9 | 31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold  |
| n8n-io__n8n#41825~h3 | hard | ASK | ASK | 132.3 / 114.5 | callback-undriven: on 2 input(s) a function the unit handed out could not be driven (budget: a fake path longe |
| n8n-io__n8n#41990~h3 | hard | ASK | ASK | 68.3 / 40.7 |  |
| n8n-io__n8n#41890~h1 | hard | WITNESS | WITNESS | 72.0 / 164.9 |  |
| google-gemini__gemini-cli#27631~h3 | hard | WITNESS | WITNESS | 14.6 / 19.9 |  |
| cline__cline#14303~h1 | hard | WITNESS | WITNESS | 8.4 / 45.0 |  |
| facebook__react#36253~h1 | hard | WITNESS | WITNESS | 40.9 / 39.8 |  |
| bluewave-labs__Checkmate#3288~h1 | hard | WITNESS | WITNESS | 78.8 / 20.9 |  |
| google-gemini__gemini-cli#26338~h1 | hard | ASK | ASK | 19.6 / 45.1 |  |
| google-gemini__gemini-cli#26338~h2 | hard | ASK | ASK | 16.0 / 12.7 |  |
| google-gemini__gemini-cli#26338~h3 | hard | ASK | ASK | 12.0 / 13.4 |  |

No verdict moves on the ids: none of their symptoms is the environment's (the census says so: the easy and hard sets
hold no unit the reading answers; cline#13857's units stop on `process`/`fetch`, w9cs's host kind; 41990~h3 and 26338's
units are harness stops on a script and on generated output, w9cs's). The seconds differ with the machine's load (60 to
75 on 32 cores): no CPU reading was possible on the three largest parents under that load, beyond the per-run seconds
above (n8n#41890: 72 against 165; Checkmate#3288: 79 against 21; both directions, noise).


## 5. After: the units the reading answers, run (`scripts/after.py`, `after-sample.jsonl`)

The dev corpus cannot be rerun here (no checkouts, the disk under the line), so the cell the reading answers is measured
on a sample: the dev units of that cell whose file exists, with the unit, in a w9ct checkout of the same repository
(6 of the 17 such files; the callback units `vi.mock(...)#1` left out). Each runs through `check.mjs` with the file as
parent and a copy of it as candidate (the same text: lane A proves; lane B's verdict says whether the module loads and
the unit runs), on the shared head and on the lane tree:

| dev PR | file | unit | frozen record (dbe9a32f) | shared head 2c29e5ef69 (lane B) | lane tree (lane B) | seconds shared / lane | the row |
|---|---|---|---|---|---|---|---|
| bluewave-labs__Checkmate#3460 | server/test/monitorService.test.ts | createMonitorsRepositoryMock | ASK (load failed: describe is not defined) | PASS-bounded | PASS-bounded | 82.5 / 24.8 | jest, jest.config.ts, 14 runner globals, globalsRead describe |
| immich-app__immich#32464 | server/test/medium/specs/services/ocr.service.spec.ts | setup | ASK (load failed: beforeAll is not defined) | ASK (parent: load failed: more than 20000 environment operations) | ASK (callback-undriven: on 30 input(s) a function the unit handed out could) | 81.3 / 67.2 | vitest, test/vitest.config.mjs, 15 runner globals, globalsRead beforeAll,describe |
| immich-app__immich#32523 | server/test/medium/specs/repositories/person.repository.spec.ts | otherPeopleOf | ASK (load failed: beforeAll is not defined) | ASK (parent: load failed: more than 20000 environment operations) | PASS-bounded | 55.6 / 59.3 | vitest, test/vitest.config.mjs, 15 runner globals, globalsRead beforeAll,describe |
| n8n-io__n8n#41825 | packages/cli/src/public-api/__tests__/public-api-rate-limit.test.ts | activateApp | ASK (load failed: beforeEach is not defined) | PASS-bounded | PASS-bounded | 56.2 / 37.8 | vitest, vitest.config.ts, 15 runner globals, globalsRead vi,expect,beforeEach,describe |
| n8n-io__n8n#42038 | packages/cli/src/modules/n8n-packages/__tests__/export-stable-targets.integration.test.ts | exportTo | ASK (load failed: beforeAll is not defined) | ASK (parent: load failed: more than 20000 environment operations) | PASS-bounded | 230.3 / 233.9 | vitest, vitest.config.ts, 15 runner globals, globalsRead expect,beforeAll,afterAll,beforeEach,afterEach,describe |
| n8n-io__n8n#42112 | packages/modules/apps/backend/src/__tests__/apps.service.test.ts | createService | ASK (load failed: describe is not defined) | PASS-bounded | PASS-bounded | 240.2 / 54.0 | vitest, vitest.config.ts, 15 runner globals, globalsRead describe |

Reading: the frozen records refused all 6 at the load (`describe`/`beforeAll` not defined). The shared head of today
loads 3 (the free-name retry hands a bridge fake after a failed evaluation) and fails 3 past the environment-operation
budget while loading (`more than 20000 environment operations`: every free name found costs one more evaluation of the
module from its start, and the hook callbacks the test file's top level hands to the runner's fakes run on every
pass). Under the reading the runner's globals and the setup files are in place before the first evaluation: 5 of 6
load and run (PASS-bounded on the identical copy, 1.5 to 4.4 times faster on the three that loaded on both, under a load of 60 to 75), and the
sixth (immich `setup`) runs to a callback it hands out that lean cannot drive, a world row, no longer a load failure.
The row names the reading on every lane-tree run (runner, config, kind node, 14 or 15 runner globals, which were read).

## 6. Not run, and exactly what to run

- **`bench/new_unit_facts.py` on the 20 dev PRs of worker w3, before and after** (a battery: 20 blobless checkouts of
  about 1 GB each under `--work`, 2 jobs): not run, the disk stayed under the 40 GB line (13 to 32 GB free) all day.
  Before: `cd /root/runs/truth-main/research/open-code-review/d3 && LC_ALL=en_US.UTF-8 LEAN_Z3=/opt/dafny/z3/bin/z3-4.12.1 NODE_OPTIONS=--max-old-space-size=3072 nice -n 15 python3 -I bench/new_unit_facts.py --lean /root/runs/merge-w9aj --set dev --only $(tr -d '\n' < /root/da-bench/w3/picked.txt) --out /root/da-bench/w9cy/work/nuf-before --work /root/da-bench/w9cy/work/nuf-work --jobs 2 --load-max 64`;
  after: the same with `--lean /root/lanes/w9cy-environment-from-test-setup/tree --out /root/da-bench/w9cy/work/nuf-after`;
  then the stop reasons by `classify.py` of `/root/da-bench/w3/` on both `out` folders (tests written, the stop
  reasons), and the `new:environment` rows of the after records for the census by runner and kind.
- **The quick set at MOVE**: not run (one battery at a time, the lead's quick runs `quick-w9cp-5508c2f451-1` and
  `quick-w9cs-resolved-1128ce1a89-1` were going without `hour.md`, and the disk). To run, with `/root/runs/LIFT` present
  and no other quick run going: `bash /root/runs/quick-branch.sh w9cy /root/lanes/w9cy-environment-from-test-setup/tree <short sha of the lane head>`,
  then `python3 -I /root/runs/gate-decide.py /root/da-bench/lead-quick/hour/quick-w9cy-<sha>-1 /root/da-bench/lead-quick/hour/quick-c8eb6a1eef-lead-1` (MOVE wanted), and the per-side CPU of the three largest parents from the run's `hour.md`.
- **The after-census over the dev corpus** (the same reasons, the units that now run): needs the 266 checkouts; the
  per-PR skeletons under `work/skel` serve the reading (static) but not a run. With the disk back: `scripts/census.sh
  <lean tree> <out.json>` on records written by a run of the lane tree (`new_unit_facts.py` records carry
  `new:environment`; pair rows `bound.environment`).
- **`tests/w9cs-world-model.mjs`**: lane w9cs is not on the shared head; its rows were not run. The hook for it: a
  package the reading says is absent is `lacking` (w9cs), a present one is w9bz's row (`packages.present` on the reading).

## 7. Files

Owned: `langs/ts/exec/environment.mjs` (new), `langs/ts/exec/run.mjs` (import, `installEnvironment`, the `req` alias
line, the bound line, the sandbox's return), `langs/ts/exec/repo-map.mjs` (the config alias source), `langs/ts/exec/
new-unit.mjs` (`activeReading`/`lastEnvironment`, `resolveModule`'s alias line, `loadCandidate`'s install,
`runNew`'s record), `langs/ts/tests/break.mjs` (4 rows), `langs/ts/tests/pairs/env_{jsdom_document,setup_global,
config_alias,no_config,jest_mapper}`, `langs/ts/tests/w9cy-environment.mjs`, `langs/ts/design/w9cy-environment-from-
test-setup.md`, `langs/ts/design/w9cy-census.mjs`, this file. Not touched: `exec/world.mjs` (not on the head),
`exec/search.mjs`, `pr.mjs`, the checker.
