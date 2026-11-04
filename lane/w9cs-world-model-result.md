# w9cs-world-model: one model of a value from the outside world (result)

Start: the shared head ba9f05c29a. Branch `lane/w9cs-world-model`. No model in any path that finds or writes a finding.
The 44 AACR instances (`bench/aacr_heldout`) were never read. Records, scripts and logs live under
`/root/da-bench/w9cs/work` only. Design: `langs/ts/design/w9cs-world-model.md`.

## 1. The census, before any change

Script: `/root/da-bench/w9cs/work/scripts/census.py` (its tables: `census-before.md`, `census-before.json`). It reads
lean's own records only and classifies every world read a record names by **provenance kind** × **when** (load, run) ×
**how lean answers it today**, counting entries (one per named read) and units (distinct PR, file, unit).

The record sets:

| set | source | lean | rows | units | units with a world read named |
|---|---|---|---|---|---|
| dev266 | the dev corpus' 266 PRs, `d3/calib/records/<pr>.json` (source `lean`: the row's reason; source `rule`: `rule:global-read`, `rule:unsupported-call`, `rule:unsupported-member`, `rule:untyped-js`) | the corpus' (older than c509) | 4698 | 3897 | 988 |
| easy | `/root/da-bench/hour/s75-c509c4c9a9-da77b5b345b0-1/cause/instances/*/lean`, 75 records | c509c4c9a9 | 2243 | 2075 | 26 |
| hardc509 | `/root/da-bench/hour/hard-c509c4c9a9-da44f7c3da13-1/.../lean`, 36 records | c509c4c9a9 | 1153 | 1152 | 49 |
| hard9168 | `/root/da-bench/hour/hard-9168ebf6b2-da19c7c3d606-1/.../lean`, 32 records | 9873874f64 (each record's own `lean.version`) | 3035 | 2949 | 169 |
| dev8 | w9cq's census of the 8 dev PRs' NEW units, `/root/da-bench/w9cq/work/dev8` | d3848894c4 | 148 | 148 | 114 |

The provenance kinds the records name (the texts are lean's own; the kind is read off the name, the specifier or the
path, never off a repository's name):

- **global**: `platform` (a name lib.dom declares and Node lacks: `document`, `Window`, `Event`), `host` (the sandbox
  gives it: `process`, `require`, `Buffer`, `console`), `bridge` (no lib declares it: `chrome`, `opaque`, an app's
  bridge), `build` (`__DEV__`, `import.meta.env`), `bootstrap` (the repository declares and defines it: `primordials`),
  `loader` (the module wrapper's: `__dirname`, `__filename`, `require.resolve`), `test-runner` (`describe`, `vi`: a test
  module, outside the model).
- **module**: `package` (declared; `decorator` when the package is a DI container), `undeclared-package` (no manifest
  declares it), `runtime-package` (`bun`, `vscode`, `electron`), `generated` (a file of the repository the checkout lacks
  under `generated/`, `dist/`, `build/`), `alias/generated` (an alias or a `_packages/.../dist` path the checkout lacks),
  `builtin` (`node:*`; `file` for `fs`, `env` for `process`, `network` for `http`, `random` for `crypto`).
- **what the run drew**: `input-handle` (a handle drawn for a parameter type lean cannot read), `handle-in-value` (an
  outcome holding a world handle), `module-state` (lint: module state read), `load-asked` (the load asked the world and a
  fake's answer broke it: a budget, a fake class extended, a drawn JSON).
- **pr-test-stub**: the PR's own test replaces a module, a global or the clock (the repository states the world itself).

The answers today: `load-failure` (ASK at the load), `refusal:reach` (the unit's static reach stops the test writer),
`refusal:writer` (the writer refuses the case), `refusal:lane-A (lint)` (the subset refuses the unit), `handle` (the
recording proxy), `faked-module` (a behavioural model: fs, process, path, crypto), `stub` (a stub states it).

### 1a. Units per provenance kind × answer today (units; entries in `census-before.md`)

| provenance kind | when | answer today | dev266 | easy | hardc509 | hard9168 | dev8 |
|---|---|---|---|---|---|---|---|
| platform-global | load | load-failure | 22 | | | 7 | |
| platform-global | run | refusal:reach | | 1 | | | 10 |
| platform-global | run | refusal:lane-A (lint) | 8 | | | | |
| host-global | run | refusal:reach (`names process`, `names require`) | | 15 | 1 | 5 | 10 |
| host-global | run | refusal:lane-A (lint) | 6 | | | | |
| network (`fetch`) | run | refusal:reach (`names fetch`) | | 13 | | | |
| bridge-global | load | load-failure | 4 | | | | 3 |
| bridge-global | run | refusal:lane-A (lint) | 22 | | | | |
| build-global | load | load-failure | 7 | | | | |
| build-global | run | refusal:lane-A (lint) | 10 | | | | |
| bootstrap-global | load | load-failure | 33 | | | 3 | |
| loader-global | load | load-failure | 25 | | 2 | 15 | |
| test-runner-global | load | load-failure | 106 | | | | |
| test-runner-global | run | refusal:lane-A (lint) | 182 | | | | |
| package | load | handle (a load read) | | 1 | 6 | 9 | 45 |
| package | load | refusal:reach (binding set at load; statement names a package) | | 1 | 4 | 4 | 43 |
| package | load | load-failure (a package checks its world) | 22 | | | | |
| package | run | handle | | | 3 | 6 | 6 |
| package | run | refusal:reach (binding read as a value) | | 7 | 18 | 22 | 39 |
| package | run | refusal:writer (a handle held as a value) | | | 10 | | 2 |
| decorator | load | handle | | | | | 24 |
| decorator | load | refusal:reach | | | 3 | 3 | 7 |
| undeclared-package | load | load-failure | 2 | | | 2 | 7 |
| undeclared-package | run | refusal:reach (import the checker cannot follow) | | | 4 | 9 | |
| runtime-package | load | load-failure | 21 | | | 2 | |
| runtime-package | load | refusal:reach | | | 1 | | |
| generated | load | load-failure | 1 | | 1 | 58 | 3 |
| generated | load | refusal:reach | | | | | 5 |
| alias/generated | load | load-failure | 82 | | | 5 | 3 |
| builtin | load | faked-module / refusal:reach | | 3 | | 5 | 3 |
| builtin | run | faked-module / refusal:reach | | | | 4 | 6 |
| file | load | faked-module / refusal:reach | | | 2 | 1 | |
| env | load | refusal:reach | | 1 | 6 | | |
| random (`crypto`) | load | faked-module | | | | | 28 |
| module-state | run | refusal:lane-A (lint) | 105 | | | | |
| load-asked | load | load-failure | 63 | 6 | 1 | 23 | |
| input-handle | run | handle | | 13 | 12 | 6 | 16 |
| handle-in-value | run | refusal:writer | | 12 | 21 | | 18 |
| pr-test-stub | run | stub (the PR's own test) | | 2 | 5 | 14 | 8 |
| package/builtin call, member (lint) | run | refusal:lane-A | 87, 29 | | | | |
| untyped-js (lint) | run | refusal:lane-A | 242 | | | | |

### 1b. The reading

- **Every kind is answered one way on one surface and another way on the next.** A bare specifier the checkout does
  not hold is a handle in the pair path (`run.mjs` `req`: every bare specifier is `env.module`) and a load failure in
  the new-unit path (`new-unit.mjs` `resolveModule`: `ASK(undeclared external package)`); a relative import of a build
  output is a handle in the pair path (`resolveRelative` null, then `env.module`) and `ASK(missing generated output)`
  in the new-unit path (hard9168: 58 units, the largest cell); a free global at load is the fake `global:<name>` in the
  pair path (`loadDefining`'s retry) and `ASK(platform global)` in the new-unit path (dev266: 22 + 4 + 7 + 33); the
  wrapper's `__dirname` is CommonJS's in the pair path and `ASK(CommonJS wrapper)` under the ESM loader (hard9168: 15).
- **The reach stops on names, not on provenance.** `names process`, `names fetch`, `names document` stop a unit whose
  every use of the name is trapped (easy: 15 + 13 units; dev8: 20), although lean answers each with a model (process,
  fetch) or a typed fake (document, w9co) and the writer already restates `process.env.X` (w9bg).
- **The writer's stubs are per surface.** A package member called has a stub; a package member read as a value, a
  class constructed, a host global's member read (`process.platform`), a value a module took at load (w9cq), a handle
  in an outcome (hardc509: 21; dev8: 18) each had or still has its own refusal text.
- **Lane A's lint names the same kinds** (`rule:global-read`: `X cannot be resolved` for a platform, host, bridge or
  build global; `module state`), with no provenance in the text.
- **The in-flight lanes each close one cell**: w9co platform globals (platform-global), w9cq load-time values
  (package/load, decorator/load, package/run binding read as a value), w9cp the repository's map and bootstrap global
  (bootstrap-global, mapped modules), w9bz packages from the installed tree. Each is a row of the table below, not a
  surface of its own.

### 1c. The benchmark symptoms, before (lean's own records; the id's row)

| id | set | the row | the world read | kind | answer today |
|---|---|---|---|---|---|
| cline#13857~m2 | easy | `CloudSessionManager.send` NEW | `names process (index.ts:1317)`; 31 calls asking lean's world | host-global, run | refusal:reach |
| Checkmate#3288~h1 | hardc509 | `useSettingsForm` NEW | `settingsSchema` read without a trap; loading: get module:zod.z.object | package, load | refusal:reach / writer |
| cline#14303~h1 | hardc509 | `compressRemoteHelper` NEW | a top-level statement names a package binding (bun.$) | runtime-package, load | refusal:reach |
| n8n#41805~h1 | hardc509 | `N8nSandboxServiceSandbox.recover` NEW | `SandboxServiceError` read without a trap | package, run | refusal:reach |
| n8n#41825~h3 | hardc509 | `createEnforceLimitsMiddleware` NEW | loading: call module:@n8n/di.Service; 54 handed-out outcomes hold a handle | decorator, load | refusal:reach / writer |
| n8n#41990~h3 | hardc509 | `startSink` NEW | loading: get module:node:fs.from | file, load | faked-module, then refusal:writer |
| gemini-cli#27631~h3 | hardc509 | `collectEvalCalls` NEW | get module:typescript.ScriptTarget.Latest held as a value | package, run | refusal:writer |
| react#36253~h1 | hard9168 | `LegacySyntheticEvent` ASK | `ASK(platform global): Event is not defined` | platform-global, load | load-failure (closed on c8eb6a1eef by w9bb) |
| node#66154~h2 | hard9168 | `lib/internal/webstreams/readablestream.js` ASK | `ASK(platform global): primordials is not defined` | bootstrap-global, load | load-failure |
| gemini-cli#26338~h1 | hard9168 | `packages/core/src/commands/memory.ts` ASK | `ASK(missing generated output): Cannot find module '../../generated/git-commit.js'` | generated, load | load-failure |

## 2. The model

See `langs/ts/design/w9cs-world-model.md`: one world value `{ provenance, at, declared, recorded, answer }`, one table
of rows (`exec/world.mjs`), one rule set read by the loader, the reach, the writer and the record.
