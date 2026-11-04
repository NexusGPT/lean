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

## 2. The model (`exec/world.mjs`, design `langs/ts/design/w9cs-world-model.md`)

One world value `{ kind, name, at, answer }`: the provenance kind is read off a declaration or a resolution
(`globalKind`: the sandbox's own table `HOST_ROWS`, a fresh realm's intrinsics, the sandbox's registered names, w9co's
platform set, the default libs, exec/bridge.mjs; `lackingKind` / `moduleKind`: the loader's resolution), never off a
repository's name. Four consumers read the rows:

- **the loader** (`exec/new-unit.mjs loadCandidate`): a module the checkout lacks that is the world's (`generated`,
  `asset`, `undeclared`) is a handle, as the pair path always answered it (`lackingAnswered`); a free name at load the
  host sets (a `bridge` name, a `bootstrap` name the repository defines, w9cp) is set on the global object and the module
  evaluated again, as `run.mjs loadDefining` does (`freeNameAnswered`, one name per pass); the wrapper's `__dirname` and
  `__filename` are bound at the module's start (`wrapperPrelude`). The one kind refused stays `missing` (a relative
  file no build writes); a test module stays the runner's.
- **the reach** (`unitWorld`, `graphWorld`): `HANDLE_GLOBALS` is gone; a world global is one the sandbox answers
  (`isWorldGlobal`), a naming of it through a trap is no stop (`trapAnswered`, w9co's `platformTrap` generalised); a
  module constant made at load from a world value with no trap at the read is tainted by the value's kind (`a bridge
  global binding`, `a loader binding`, `a host global binding`, `a generated module binding`), as a package's binding is
  tainted by its import; a module whose model is quiet (`path`) taints nothing; a name declared only ambiently
  (`declare const chrome`) is the host's.
- **the writer** (`exec/new-test.mjs`): a member of a host global read or called is the `member` stub (`memberStub`:
  defined on the object to lean's value or to a spy, put back however the case ends); a stub of a build output the
  checkout lacks is refused by its kind (the repository's runner cannot resolve the file here); an undeclared package is
  stubbed as a declared one; w9cq's load stubs and bound handles are kept as rows.
- **the record**: a NEW row carries `new:world` (`noteWorld`, `pathKind`): every world value the inputs met by kind,
  name, when and answer, counted; the census script reads it (`census.py --certs`).

The in-flight lanes' branches are merged in as rows: w9co (`exec/fakes/web/platform.mjs`, the platform set; its
`platformTrap` is now the general trap rule), w9cq (`loadsOf`, `boundOf`, `handleStub`: the `load` and `binding`
stubs), w9cp (`exec/repo-map.mjs`: `bootstrapGlobal` is the loader's `bootstrap` row in `loadCandidate`; its `run.mjs`
hook for the pair path is still the lead's, below).

### 2a. Pairs, red on ba9f05c29a (worktree `/root/da-bench/w9cs/work/base`, the same files) then green

| pair | unit | ba9f05c29a | lane head |
|---|---|---|---|
| world_lacking | label | ASK(missing generated output): Cannot find module './generated/version.js' | NEW, a test from the closed call (the generated module's call refused as a stub by its kind), new:world: generated, undeclared, asset |
| world_lacking | width | ASK(missing generated output) | NEW, a test with `vi.mock("measure-kit")` (the undeclared package) |
| world_lacking | buildTag | ASK(missing generated output) | NEW, refused: `a generated module binding \`BUILD_ID\` is read without a trap` |
| world_lacking | bannerFor | ASK(missing generated output) | NEW, refused: `an asset module binding \`banner\` is read without a trap` |
| world_wrapper | assetPath | ASK(CommonJS wrapper): __dirname is not defined | NEW, refused: `a loader binding \`ROOT\` is read without a trap` (lean's own place is no value a test asserts) |
| world_wrapper | sameFolder | ASK(CommonJS wrapper) | NEW, refused: `names __filename` |
| world_free_global | tag | ASK(platform global): chrome is not defined | NEW, refused: `a bridge global binding \`DEV\` is read without a trap` |
| world_free_global | key | ASK(platform global) | NEW, refused: `a bridge global binding \`EXTENSION\` is read without a trap` |
| world_free_global | host | ASK(platform global) | NEW, a test (`typeof Window`: the platform set, w9co) |
| world_host_trap | shellFor | NEW, refused: `names process (candidate.ts:9)` | NEW, a test with `Object.defineProperty(process, "platform", { value: "linux", ... })` and its restore |
| world_host_trap | relativeToCwd | NEW, refused: `names process (candidate.ts:13)` | NEW, a test with `process_cwdStub = vi.fn().mockReturnValueOnce("/app")` defined on `process`, its calls asserted |
| world_host_trap | hasProcess | NEW, refused: `names process` | NEW, refused: `names process` (a value use: the stop kept) |

The base lines, verbatim (`/root/da-bench/w9cs/work/base/langs/ts/check.mjs --candidate ... --unit ... --n 30 --json`):

    world_lacking label ASK /root/da-bench/w9cs/work/pairs-base/world_lacking/candidate.ts: ASK(missing generated output): Cannot find module './generated/version.js'
    world_wrapper assetPath ASK /root/da-bench/w9cs/work/pairs-base/world_wrapper/candidate.ts: ASK(CommonJS wrapper): __dirname is not defined
    world_free_global tag ASK /root/da-bench/w9cs/work/pairs-base/world_free_global/candidate.ts: ASK(platform global): chrome is not defined
    world_host_trap shellFor NEW None
        new:coverage test 30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's reach: names process (cand
    world_host_trap relativeToCwd NEW None
        new:coverage test 30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's reach: names process (cand

On the lane head (`tests/run.mjs --pair <name>`, JOBS=2, nice 15):

    world_lacking      | TOTAL | 8 checks | ALL PASS |
    world_wrapper      | TOTAL | 4 checks | ALL PASS |
    world_free_global  | TOTAL | 6 checks | ALL PASS |
    world_host_trap    | TOTAL | 6 checks | ALL PASS |

### 2b. Breaks (tests/break.mjs: `w9cs-world-loader`, `w9cs-world-trap`, `w9cs-world-member`, `w9cs-world-record`)

    node tests/w9cs-world-model.mjs            w9cs: 11 checks, 0 failed          (exit 0)
    node tests/w9cs-world-model.mjs --break    w9cs: 6 checks under their breaks, 0 failed   (exit 0; each row red under its LEAN_BREAK)

### 2c. The `exec/run.mjs` hunk for the lead (merge lane w9ci holds the file)

Branch `lane/w9cs-world-model-hook` (worktree `/root/da-bench/w9cs/work/hook`), commit 57f4bbc383 on the lane head:
w9cp's hook (the sandbox asks `exec/repo-map.mjs` for mapped modules and bootstrap globals, its hunk verbatim) plus
the pair row's provenance rows: `bound.provenance = [{ kind, name, at, answer, n }]` from the mounted sides' traces
(`world.mjs pathKind`, `noteWorld`, `mergeWorldRows`), and a free global answered at load noted by its kind. The patch:
`/root/da-bench/w9cs/work/run-hook-w9cs.patch` (69 lines). On that worktree:

    node tests/run.mjs --pair w9cp_bootstrap_global     | TOTAL | 4 checks | ALL PASS |
    check.mjs --parent/--candidate world_host_trap shellFor --n 8:  PASS-proved, bound.provenance [{"kind": "host", "name": "process", "at": "run", "answer": "model", "n": 2}]

Without the hunk (the lane branch as it is) the pair path is unchanged from ba9f05c29a but for nothing: every change
of this lane is in `exec/world.mjs`, `exec/new-unit.mjs`, `exec/new-test.mjs` and the fakes w9co added.

## 3. The checks on the lane head (battery `/root/da-bench/w9cs/work/suites.sh`, nice 15, JOBS=2, heap 3 GB; outputs under `/root/da-bench/w9cs/work/suites/`)

    opaque-break exit 1 :                                            (node tests/opaque-unit.mjs --break)
    w9cs exit 0 : w9cs: 11 checks, 0 failed
    w9cs-break exit 0 : w9cs: 6 checks under their breaks, 0 failed
    w9co exit 0 : w9co: 2 checks, 0 failed
    w9co-break exit 0 : w9co: 2 checks under their breaks, 0 failed
    w9cp exit 1 : w9cp-repository-loader: 7 checks, 3 failed          (the three pair-path rows need the run.mjs hook: section 2c; green on the hook worktree, section 3a)
    w9cp-break exit 1 : w9cp-repository-loader: 7 checks, 5 failed (LEAN_BREAK=w9cp-map,w9cp-bootstrap)   (same)
    new-unit-test exit 1 : new-unit-test: 73 checks, 1 failed        (the Timer receiver row: its expected text was `names performance (members-timer.ts:7)`; under the model a trapped `performance.now()` is no reach stop and the writer refuses the clock surface by name, `call performance.now: a clock no runner fakes by itself`; the row now accepts either, and passes: below)
    new-unit-test-break exit 1 : new-unit-test --break: 54 checks, 2 failed   (`reach-resolve` later: an alias not followed is now an undeclared module the world answers, its trapped use no stop, so the row is plain and the gauge row keeps the mechanism's break; `new-test-output`: console's row is `output`, never a member stub; both rerun below)
    pair-new_unit_test_load exit 0 : | TOTAL | 12 checks | ALL PASS |
    pair-new_unit_platform exit 0 : | TOTAL | 4 checks | ALL PASS |
    pair-platform_reads exit 0 : | TOTAL | 7 checks | ALL PASS |
    pair-platform_extends exit 0 : | TOTAL | 4 checks | ALL PASS |
    pair-w9cp_imports_map exit 1 : | TOTAL | 3 checks | 1 FAILED |     (needs the hook; section 3a)
    pair-w9cp_bootstrap_global exit 1 : | TOTAL | 4 checks | 2 FAILED |  (needs the hook; section 3a)
    pair-w9cp_bootstrap_world exit 0 : | TOTAL | 2 checks | ALL PASS |
    pair-new_unit_test_inputs exit 0 : | TOTAL | 6 checks | ALL PASS |
    lib-break-platform_reads exit 0 : lib-break: 4 rows, 0 failed
    lib-break-platform_extends exit 0 : lib-break: 3 rows, 0 failed
    w9bb-hard-ask exit 0 : w9bb-hard-ask: 7 checks, 0 failed
    w9bm-world-decided exit 0 : w9bm-world-decided: 26 checks, 0 failed
    w9bk-cpu-budget exit 0 : w9bk-cpu-budget: 9 checks, 0 failed
    w9bs-bounded-runs exit 0 : w9bs-bounded-runs: 20 checks pass
    w9k-new-code exit 1 : 1 run(s) wrong                              (devOnly: a bridge name read in a unit had become a reach stop; reverted to the platform's gap as before, commit 7b70d6d704; rerun: `ok   new_unit_facts: 30 checks, 0 failed`, the pair is green)
    w9ab-world-calls exit 0 : w9ab-world-calls: 3 checks, 0 failed
    w1h-new-units exit 0 : every pair green
    w9ca-reading-store exit 0 : w9ca-reading-store: 4 checks, 0 failed
    conformance exit 0 : | FAKE-CONFORMANCE TOTAL | 642 fake(s) under exec/fakes, 642 pass | 12 of 12 good fixtures pass | 3 of 3 wrong fixtures refused | 2008 clauses, 29346 checks | seed 1 | ALL PASS |

The three rows rerun after their fixes (`tests/new-unit-test.mjs --only ...`):

    | reach-resolve | a workspace package is read from its source, named by its manifest's build entry (dist/main.js from src/main.ts): what the source reads is seen | RED (caught) | ...
    | new-test-output | a console line the script prints is let through: the run that completes is a case | RED (caught) | ...
    new-unit-test --break: 2 checks, 0 failed
    | reach-resolve | ... what the source reads is seen | PASS | every admitted input reached the world (24 of 24)
    | new-test-output | a console line the script prints is let through: the run that completes is a case | PASS | cases 5: ...
    | new-test-receiver | no receiver a test builds: the reason names what stopped each kind (a constructor asking the world where no stub answers; a private name) | PASS | 24 call(s), 24 of them asking lean's world, none a ...
    new-unit-test: 3 checks, 0 failed

## 3b. The benchmark symptoms, before and after, lean alone (`/root/da-bench/w9cs/work/measure.sh`; base = ba9f05c29a, head = the lane commit of the run, 7b70d6d704 for the id rows, cf07ddbe87 for the gemini-cli file rows; machine load 50-130 throughout)

The pair path (w9bx's runner through `one-keep.py`: `check.mjs --parent <file> --candidate <mutant> --unit`, n 30; the
lane's changes are in the new-unit path, and the pair path's hunk is the lead's, so no change is expected here):

| id | unit | base | head |
|---|---|---|---|
| Checkmate#3288~h1 | useSettingsForm | WITNESS 45.7 s | WITNESS 37.4 s |
| cline#14303~h1 | compressRemoteHelper | WITNESS 28.4 s | WITNESS 11.2 s |
| n8n#41805~h1 | N8nSandboxServiceSandbox.recover | WITNESS 20.4 s | WITNESS 20.7 s |
| n8n#41825~h3 | createEnforceLimitsMiddleware | ASK 151.2 s | ASK 181.6 s |
| n8n#41990~h3 | startSink | ASK 146.1 s | ASK 109.3 s |
| gemini-cli#27631~h3 | collectEvalCalls | WITNESS 25.4 s | WITNESS 126.0 s (load 130 at that minute) |
| react#36253~h1 | LegacySyntheticEvent.constructor | WITNESS 51.5 s | WITNESS 75.9 s |
| node#66154~h2 | readableStreamPipeTo | PASS-bounded 225.4 s | PASS-bounded 190.9 s (w9cp's hook, section 2c, is what moves this id: its report measured 124 -> 170 s with the parent's `primordials` real) |
| gemini-cli#26338~h1 | describe('Auto Memory Contract')#1 | ASK 48.9 s (a test module) | ASK 110.0 s (a test module) |

The new-unit path (`hard-cand.py`: `check.mjs --candidate <mutant> --unit`, the candidate alone, n 30; the records' own
texts):

| id | unit | base | head |
|---|---|---|---|
| Checkmate#3288~h1 | useSettingsForm | NEW, no test: `30 a call whose arguments or outcome hold a value of lean's world (needs a stub)` | NEW, **a test proposed**: 2 cases, check passed 2, world 0; surfaces `load:zod`, bound `settingsSchema` (w9cq's rows) |
| cline#14303~h1 | compressRemoteHelper | NEW, no test: `the unit's reach: a top-level statement names a package binding (build-sidecar-bin:130)` | the same (the graph rule: `bun.$` at the module's top level; the `bun` module is answered at load, the statement's value is not stated) |
| n8n#41805~h1 | N8nSandboxServiceSandbox.recover | NEW, no test: `a package binding \`SandboxServiceError\` is read without a trap` | NEW, no test, the next kind named: `late-error process: a request no stub answers by itself; fire setTimeout: a request no stub answers by itself` (the class is stated at load, w9cq; the timer is the `timer` row, no stub) |
| n8n#41825~h3 | createEnforceLimitsMiddleware | NEW, no test: 55 handed-out outcomes hold a handle; 4 no stub; 1 a handle in the outcome | the same |
| n8n#41990~h3 | startSink | NEW, no test: `no closed call ... every drawn input reached the world or was not admitted` | the same |
| gemini-cli#27631~h3 | collectEvalCalls | NEW, no test: `get module:typescript.ScriptTarget.Latest: the unit holds a handle of the package as a value` | NEW, no test, the next kind named: `call module:typescript.createSourceFile: the world answered a value no test restates` (the enum is stated, w9cq; the parsed source is a handle) |
| gemini-cli#26338~h1 | describe('Auto Memory Contract')#1 | ASK(test module) | ASK(test module): the instance's unit is a test module's; the file rows are below |
| react#36253~h1 | LegacySyntheticEvent.constructor | NEW, no test: no admitted receiver (0 of 30 constructor draws admitted) | the same (w9bb closed `Event`; the receiver's arguments are the open kind) |

The easy id (`easy-one.py`, `check.mjs --candidate` on the PR head with the mutant, checkout `/root/da-bench/w9cq/work/cline`):

| id | unit | base | head |
|---|---|---|---|
| cline#13857~m2 | CloudSessionManager.send | NEW, no test: `30 a call that asks the world where no stub answers (... the unit's reach: names process (index.ts:1317))` 78.9 s | NEW, no test, the `names process` stop gone, the next kind named: `the unit's reach: a module binding the call reads was set at load, and loading asked the world (...)` 33.8 s |

**gemini-cli#26338's file rows** (the hour record's `failed:loader` rows: `packages/core/src/services/memoryService.ts`,
`ASK(missing generated output): Cannot find module '../../generated/git-commit.js'` on 58 units of the hard set),
`check.mjs --candidate <checkout>/packages/core/src/services/memoryService.ts --unit <u> --n 30` on the parent's
checkout (`/root/lanes/w9o-hard36/co/google-gemini__gemini-cli#26338`):

| unit | base | head 7b70d6d704 | head cf07ddbe87 |
|---|---|---|---|
| snapshotFiles | ASK(missing generated output) | ASK(load budget): Script execution timed out after 2000ms | **NEW**: the module graph loads (431 modules, 686 trace operations at load); no test: `not exported and no exported caller completes a statement of it (tried startMemoryService, 30 admitted calls)`; new:world: builtin node:path 3090, node:fs 2040, node:crypto 1290, package zod 690, @google/genai 540 ... |
| diffFileSnapshots | ASK(missing generated output) | ASK(load budget): more than 20000 environment operations | **NEW**, the same reach reading |

What the budget was (`/root/da-bench/w9cs/work/dbg-26338.mjs`, the trace of one load at 7b70d6d704): 20001 operations
before any unit ran, the top entries `get module:node:path.defineProperty` 83, `get module:node:fs.defineProperty` 49,
`get module:node:path.push` 45, `.map` 44, `.filter` 38, `.trim` 37, `get module:node:fs.join` 37: the ESM loader's
synthetic module for a faked import exported every property name used anywhere in the importing file and read each at
link. cf07ddbe87 exports the names the importer binds from the specifier and the members it reads on a namespace of
it: the same load is 686 operations. A general cost of the loader, found through the generated row, not a point fix.

### 3c. The wall per side

The seconds above are one.py's (the pair path on the three largest ids): n8n#41825~h3 151.2 -> 181.6 s, n8n#41990~h3
146.1 -> 109.3 s, node#66154~h2 225.4 -> 190.9 s; the machine's load average was 50 to 130 through both sides (other
lanes' batteries), so the spread is the machine's. The model's own cost is one `globalKind` or `lackingKind` call per
name or specifier (a set lookup; the platform set is w9co's, read once per process) and one `noteWorld` per trace entry
of a NEW run (a map increment). No pair-path change is on the lane branch, so the pair path's wall is ba9f05c29a's.

### 3d. The second battery (`/root/da-bench/w9cs/work/suites2.sh`; the lane head for the row fixes, the hook worktree 84cbae2647 for w9cp)

    new-unit-test-break exit 0 : new-unit-test --break: 53 checks, 0 failed
    w9k-break exit 0 : every break turns red
    hook-w9cp exit 0 : w9cp-repository-loader: 7 checks, 0 failed
    hook-w9cp-break exit 1 : w9cp-repository-loader: 7 checks, 5 failed (LEAN_BREAK=w9cp-map,w9cp-bootstrap)   (its convention: the five mechanism rows FAIL under the break, the two rows that expect the break's WITNESS PASS; w9cp's own report reads the same)
    hook-pair-w9cp_imports_map exit 0 : | TOTAL | 3 checks | ALL PASS |
    hook-pair-w9cp_bootstrap_global exit 0 : | TOTAL | 4 checks | ALL PASS |
    hook-pair-w9cp_bootstrap_world exit 0 : | TOTAL | 2 checks | ALL PASS |
    hook-pair-world_host_trap exit 0 : | TOTAL | 6 checks | ALL PASS |
    hook-w9cs exit 0 : w9cs: 11 checks, 0 failed
    hook-opaque-break exit 1 :                                        (node tests/opaque-unit.mjs --break on the hook worktree)

### 3e. The census after, on four dev PRs (`/root/da-bench/w9cs/work/census.sh`: `bench/new_unit_facts.py --set dev --only cline#13827,immich#32498,svelte#18881,gemini-cli#26655 --jobs 2`, base ba9f05c29a 5 min, head 5ff2750cc8 4 min; records `census-base/`, `census-head/`; tables `census-after.md`)

The four PRs are the dev8 PRs whose NEW units the loader and reach rows touch (section 1a, dev8 column): cline#13827
(`names process` / `names require` stops), immich#32498 (an undeclared `$lib` alias at load), svelte#18881 (`Window`
at load), gemini-cli#26655 (a build output at load). 37 units; the ones that changed, by unit:

| PR | file | unit | base ba9f05c29a | head |
|---|---|---|---|---|
| cline#13827 | paths.ts | claudeCodeProjectsDir | NEW, no test: `the test reached the world: loading: get module:node:path.homeDir ...` | NEW, **a test proposed** (new:world: builtin, host, input) |
| cline#13827 | paths.ts | codexHomeDir | NEW, no test (the same) | NEW, **a test proposed** |
| cline#13827 | paths.ts | opencodeDataDir | NEW, no test (the same) | NEW, **a test proposed** |
| cline#13827 | paths.ts | nonEmpty | NEW, no test: `through claudeCodeProjectsDir, codexHomeDir, opencodeDataDir, 90 call(s), 90 of them asking lean's world, none a test can restate` | NEW, **a test proposed** |
| cline#13827 | paths.ts | userHome | NEW, no test: `through ..., 75 call(s), 75 of them asking lean's world` | NEW, **a test proposed** |
| gemini-cli#26655 | evals/llm-judge.ts | LLMJudge.constructor | ASK(missing generated output) | NEW, a test proposed (new:world: builtin, generated, loader, package): a constructor unit's one case, `new LLMJudge({})` then `self.constructor(...)` throws, the writer's receiver rule as before this lane, counted here only as a row that loads and runs |
| gemini-cli#26655 | evals/llm-judge.ts | LLMJudge.judgeYesNo | ASK(missing generated output) | ASK: harness: the file's child ended (SIGABRT): FATAL ERROR: invalid table size Allocation failed - JavaScript heap out of memory (the module loads now; the unit's run blows the 3 GB heap: a bound of the run, section "Risks") |
| immich#32498 | config-admin.query.ts | getAdminConfigDefaultsQuery, getAdminConfigQuery, updateAdminConfigMutation | ASK(undeclared external package): Cannot find module '$lib/managers/event-manager.svelte' | NEW, no test, the reach named as for the PR's other query files: `28 a handed-out function whose outcome holds a value of the world` (new:world: package, undeclared) |
| svelte#18881 | tests/runtime-runes/samples/*/_config.js | html (3 files) | ASK(platform global): Window is not defined | NEW, no test: `the unit html is not exported and no exported function of its file calls it; called at the module's top level` (new:world: builtin, loader, package) |

The other 25 units are unchanged (the same verdict and the same reason text; two are test modules, ASK on both).
Counts over the 37 units:

| | base | head |
|---|---|---|
| load failure (ASK at the load) | 7 | 0 |
| ASK, a harness bound | 0 | 1 |
| NEW with a proposed test | 0 (formatNodesForLlm is below the bar) | 6 (5 of cline#13827 with member and env stubs; LLMJudge.constructor's is the receiver rule's degenerate case) |
| NEW, no test, the reason naming a world kind | 27 | 28 |
| ASK(test module) | 2 | 2 |

Every proposed test passed its self-check under lean's runner model (`check` failed 0, world 0). The tests of
cline#13827's helpers restate `process.platform`, `process.env.*` and `os.homedir()` as member and env stubs and the
quiet `path` model's values as plain strings.
