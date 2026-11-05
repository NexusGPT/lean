# w9cs3-writer-world: the test writer under the repository's runner and the world model's answers (2026-11-05)

Branch `lane/w9cs3-writer-world` from the shared head cc324c1c28 (unchanged at the end: `git -C /root/runs/merge-w9aj
rev-parse HEAD` = cc324c1c288162a5d6a94bcdd7d02ad0e79c1a35, nothing to merge). Design note: `langs/ts/design/w9cs3-writer-world.md`.
Work files: `/root/da-bench/w9cs3/` (scripts `work/scripts/{census.py,cand-one.py,one.py,battery.sh}`, outputs `out/`,
real-runner runs `work/realrun/`, checkout `checkouts/cline__cline#13799` at the instance's `commit` 90a2c3dd, blobless).

## 1. Census (before-table): every NEW unit of the two runs' lean records

Runs: before `/root/da-bench/hour/s75-ba9f05c29a-daeb79909582-1`, after `/root/da-bench/hour/s75-cc324c1c28-dac7578e2a57-1`.
Command: `python3 -I /root/da-bench/w9cs3/work/scripts/census.py <before> <after> > census.json 2> census.md` (exit 0).
A unit's fate is its `new:proposed-test` record, else the writer's own `new:coverage` phase-test record (a runTests record,
which names the PR's test file, only when the writer wrote none). 76 NEW unit-sides; 68 same, **3 lost, 5 gained**.

Lost, by reason class: **1 class, 3 sides**: `surface call module:vitest.*` (cline#13799 ~m1, ~m2, ~m3, unit `request` of
`apps/vscode/scripts/repro-cloud-session.mjs`: "30 a call that asks the world where no stub answers (... call
module:vitest.beforeEach: a request no answer restates)"). Gained: 5 sides, all cline#13827~m3 (`paths.ts`
claudeCodeProjectsDir, codexHomeDir, nonEmpty, opencodeDataDir, userHome; the world model's `names process` answered).

| PR | file | unit | sides | before: ba9f05c29a | after: cc324c1c28 | change |
|---|---|---|---|---|---|---|
| cline__cline#13799 | `apps/vscode/scripts/repro-cloud-session.mjs` | `request` | 2 (m1, m3) | test, 6 cases | coverage: 30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a  | **lost** |
| cline__cline#13799 | `apps/vscode/scripts/repro-cloud-session.mjs` | `request` | 1 (m2) | test, 5 cases | coverage: 30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a  | **lost** |
| cline__cline#13827 | `sdk/packages/core/src/services/session-import/paths.ts` | `claudeCodeProjectsDir` | 1 (m3) | coverage: 30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a  | test, 2 cases | **gained** |
| cline__cline#13827 | `sdk/packages/core/src/services/session-import/paths.ts` | `codexHomeDir` | 1 (m3) | coverage: 30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a  | test, 4 cases | **gained** |
| cline__cline#13827 | `sdk/packages/core/src/services/session-import/paths.ts` | `nonEmpty` | 1 (m3) | coverage: through claudeCodeProjectsDir, codexHomeDir, opencodeDataDir, 90 call(s), 90 of them asking lean's world, none a test can restate: 90 a call | test, 3 cases | **gained** |
| cline__cline#13827 | `sdk/packages/core/src/services/session-import/paths.ts` | `opencodeDataDir` | 1 (m3) | coverage: 30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a  | test, 3 cases | **gained** |
| cline__cline#13827 | `sdk/packages/core/src/services/session-import/paths.ts` | `runtimeEnvironment` | 1 (m3) | coverage: the unit runtimeEnvironment is not exported and no exported caller completes a statement of it on a drawn input: tried claudeCodeProjectsDir | coverage: the unit runtimeEnvironment is not exported and no exported caller completes a statement of it on a drawn input: tried claudeCodeProjectsDir | same |
| cline__cline#13827 | `sdk/packages/core/src/services/session-import/paths.ts` | `userHome` | 1 (m3) | coverage: through claudeCodeProjectsDir, codexHomeDir, opencodeDataDir, 75 call(s), 75 of them asking lean's world, none a test can restate: 75 a call | test, 5 cases | **gained** |
| cline__cline#13857 | `apps/examples/desktop-app/sidecar/cloud-sessions.ts` | `CloudSessionManager.abort` | 4 (c1, m1, m2, m3) | coverage: 31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold a value of lean's world; 30 a  | coverage: 31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold a value of lean's world; 30 a  | same |
| cline__cline#13857 | `apps/examples/desktop-app/sidecar/cloud-sessions.ts` | `CloudSessionManager.assertSessionActive` | 4 (c1, m1, m2, m3) | coverage: 15 call(s), 15 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold a value of lean's world; 14 a  | coverage: 15 call(s), 15 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold a value of lean's world; 14 a  | same |
| cline__cline#13857 | `apps/examples/desktop-app/sidecar/cloud-sessions.ts` | `CloudSessionManager.createInnerSession` | 4 (c1, m1, m2, m3) | coverage: 31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold a value of lean's world; 30 a  | coverage: 31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold a value of lean's world; 30 a  | same |
| cline__cline#13857 | `apps/examples/desktop-app/sidecar/cloud-sessions.ts` | `CloudSessionManager.createInnerSessionOnce` | 4 (c1, m1, m2, m3) | coverage: 31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold a value of lean's world; 30 a  | coverage: 31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold a value of lean's world; 30 a  | same |
| cline__cline#13857 | `apps/examples/desktop-app/sidecar/cloud-sessions.ts` | `CloudSessionManager.delete` | 4 (c1, m1, m2, m3) | coverage: 31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold a value of lean's world; 30 a  | coverage: 31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold a value of lean's world; 30 a  | same |
| cline__cline#13857 | `apps/examples/desktop-app/sidecar/cloud-sessions.ts` | `CloudSessionManager.pendingPrompts` | 4 (c1, m1, m2, m3) | coverage: 31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold a value of lean's world; 30 a  | coverage: 31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold a value of lean's world; 30 a  | same |
| cline__cline#13857 | `apps/examples/desktop-app/sidecar/cloud-sessions.ts` | `CloudSessionManager.queueCommand` | 4 (c1, m1, m2, m3) | coverage: 7 call(s), 7 of them asking lean's world, none a test can restate: 7 a call that asks the world where no stub answers (needs a stub of a sur | coverage: 7 call(s), 7 of them asking lean's world, none a test can restate: 7 a call that asks the world where no stub answers (needs a stub of a sur | same |
| cline__cline#13857 | `apps/examples/desktop-app/sidecar/cloud-sessions.ts` | `CloudSessionManager.removePendingPrompt` | 4 (c1, m1, m2, m3) | coverage: 31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold a value of lean's world; 30 a  | coverage: 31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold a value of lean's world; 30 a  | same |
| cline__cline#13857 | `apps/examples/desktop-app/sidecar/cloud-sessions.ts` | `CloudSessionManager.send` | 4 (c1, m1, m2, m3) | coverage: 31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold a value of lean's world; 30 a  | coverage: 31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold a value of lean's world; 30 a  | same |
| cline__cline#13857 | `apps/examples/desktop-app/sidecar/cloud-sessions.ts` | `CloudSessionManager.updateModel` | 4 (c1, m1, m2, m3) | coverage: 31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold a value of lean's world; 30 a  | coverage: 31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold a value of lean's world; 30 a  | same |
| cline__cline#13857 | `apps/examples/desktop-app/sidecar/cloud-sessions.ts` | `CloudSessionManager.updatePendingPrompt` | 4 (c1, m1, m2, m3) | coverage: 31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold a value of lean's world; 30 a  | coverage: 31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold a value of lean's world; 30 a  | same |
| cline__cline#13857 | `apps/examples/desktop-app/sidecar/cloud-sessions.ts` | `CloudSessionManager.updateTitle` | 4 (c1, m1, m2, m3) | coverage: 31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold a value of lean's world; 30 a  | coverage: 31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold a value of lean's world; 30 a  | same |
| cline__cline#13857 | `apps/examples/desktop-app/sidecar/cloud-sessions.ts` | `mergePromptEvidence` | 4 (c1, m1, m2, m3) | coverage: the unit mergePromptEvidence is not exported and no exported caller completes a statement of it on a drawn input: tried CloudSessionManager. | coverage: the unit mergePromptEvidence is not exported and no exported caller completes a statement of it on a drawn input: tried CloudSessionManager. | same |
| mrdoob__three.js#35267 | `src/nodes/lighting/PointShadowNode.js` | `getPointShadowDepthFn` | 3 (m1, m2, m3) | coverage: the unit getPointShadowDepthFn is not exported and no exported caller completes a statement of it on a drawn input: tried PointShadowNode.ge | coverage: through PointShadowNode.getShadowFilterFn, 6 call(s), 6 of them asking lean's world, none a test can restate: 6 a handed-out function whose  | same |
| n8n-io__n8n#42038 | `packages/cli/src/modules/n8n-packages/io/manifest-entry.ts` | `encodeIdSegment` | 4 (c1, m1, m2, m3) | coverage: the unit encodeIdSegment is not exported and no exported caller completes a statement of it on a drawn input: tried createManifestEntry (0 a | coverage: the unit encodeIdSegment is not exported and no exported caller completes a statement of it on a drawn input: tried createManifestEntry (0 a | same |
| n8n-io__n8n#42038 | `packages/cli/src/modules/n8n-packages/io/manifest-entry.ts` | `entityIdOfSegment` | 4 (c1, m1, m2, m3) | test, 4 cases | test, 4 cases | same |
| n8n-io__n8n#42038 | `packages/cli/src/modules/n8n-packages/io/manifest-entry.ts` | `idPathSegment` | 4 (c1, m1, m2, m3) | coverage: the unit idPathSegment is not exported and no exported caller completes a statement of it on a drawn input: tried createManifestEntry (0 adm | coverage: the unit idPathSegment is not exported and no exported caller completes a statement of it on a drawn input: tried createManifestEntry (0 adm | same |

The other refusal classes on the after-run, by count of sides (none changed between the heads, none lost): 44 "a call whose
arguments or outcome hold a value of lean's world" + "the unit's reach" (cline#13857 CloudSessionManager.*, 12 units on 4
sides; reach entry `a module binding ... set at load, and loading asked the world (index.ts:200; loading: get
module:node:crypto.randomUUID)` or `a package binding HUB_CLIENT_TOOL_APPROVAL_CAPABILITY is read without a trap`); 13 "not
exported and no exported caller completes a statement"; 3 three.js `getPointShadowDepthFn` (reach: a host global binding
`floats`).

## 2. Mechanism (design/w9cs3-writer-world.md)

Rule 1, the runner's own surface is the runner's (`LEAN_BREAK=new-test-runner-surface`, `exec/new-test.mjs runnerSurfaceOf,
ofRunner, pastRunner, runnerRuns/runnerDrives`, `exec/new-tests.mjs RUNNER_MODULES`). Read, never listed per repository: the
runner's modules (those lean's runner model answers with the runner's API), the globals the test configuration declares
for the runner (environment.mjs `globals.runner`), and the setup files the configuration names, whose requests are read by
loading the setup alone as loadCandidate does; a case whose trace starts with exactly those requests is read past them.
From it: no stub of a runner request; a function handed to the runner (a hook) is the runner's to call, no drive; a runner
module is never stubbed at load (the setup's load-time read of `vitest` used to make w9cq's `loadsOf` write
`vi.mock("vitest", handle)`); a fault lean drew on a runner call is no case; the mutant loop compares only the requests the
test asserts (a mutant that drops a hook registration is not counted killed).

Rule 2, every other answered call becomes the test's stub (`LEAN_BREAK=new-test-world-stubs`, `madeHandle`, `inputsOf`,
`thrownMatcher`; runner model `isA`, afterEach after a failure). A call of a surface the test stubs that lean's world answered
with the handle that request made (a lacking package's factory answering a client) is restated as an object of lean's
answers to the requests the unit made of it, handed back by the call's stub (surface `answered-handle`). Measured under the
real vitest 3.2.4 (section 4), two more things a proposed test needs to pass under the runner with the same answers were
wrong and are fixed in the same switch: an error the engine raised (lean renders it without a message, fake.mjs:533) was
asserted `toThrow("")`, which vitest reads as an exactly empty message (`/^$/`, @vitest/expect dist/index.js toThrow), now
`toThrow(TypeError)` / `assert.throws(fn, TypeError)`; lean's runner model read `toThrow("")` as any message under vitest
(now as vitest does, given the dialect), matched `toThrow(TypeError)` by `instanceof` across the sandbox's and the test's
realms (now along the prototype chain by the built-in class's name), and ran `afterEach` only after a passing test (the
runners run it after a failure too; a failed case leaked its mock calls into the next).

## 3. Red first, then green

Pairs (new): `new_unit_test_runner_surface` (report.ts `post`: a script under a vitest setup that registers a beforeEach
calling a package and `vi`, the cline#13799 shape; hooks.ts `resetAfter`: a unit registering an afterEach itself),
`new_unit_test_world_stubs` (metrics.ts `track`: METRICS_PREFIX read and metrics-sdk, declared and not installed, whose
`createClient` answers the client the unit calls). Red on the shared head's code (before the change, commands in
`out/red-*.json`): post "24 a call that asks the world where no stub answers (... call module:vitest.beforeEach: a request no
answer restates)"; resetAfter "the unit hands the world a function, which a stub would have to run" (call
module:vitest.afterEach); track "completes 4 of 7 statements (missed: lines 11, 13, 15): below the bar" (every case whose
factory answered a handle refused: "the world answered a value no test restates").

`node tests/new-unit-test.mjs` checks (mine, 3) green and each red under `--break`:

| mechanism | check | green | --break |
|---|---|---|---|
| new-test-runner-surface | report.ts post | 4 cases, check 4/4 world 0, 9 of 10 killed | RED: the beforeEach refusal |
| new-test-runner-surface | hooks.ts resetAfter (dropping the registration survives) | 2 cases, check 2/2 | RED: the handed-function refusal |
| new-test-world-stubs | metrics.ts track | 7 cases, 7/7 statements, check 7/7 world 0, 8 of 10 killed, surfaces answered-handle, env | RED: below the bar |

Battery on the lane head 4f2fda8dc9, one at a time, `JOBS=1`, `nice -n 15` (`bash /root/da-bench/w9cs3/work/scripts/battery.sh
<tree> out/bat2`, logs in `/root/da-bench/w9cs3/out/bat2/`):

| run | result |
|---|---|
| `tests/run.mjs --pair` x34: new_unit_test_runner_surface, new_unit_test_world_stubs, new_unit, new_unit_test_load, new_unit_test_imports, env_* (7), world_* (18), observed_* (4) | 34 of 34 exit 0 |
| `node tests/new-unit-test.mjs` | 77 checks, 0 failed (exit 0) |
| `node tests/new-unit-test.mjs --break` | 57 checks, 1 failed (exit 1): `new-reach` "the record lists the lines ..." stays green under its break (lines [], listed 0); the same on the shared head (detached worktree of cc324c1c28 under `/root/da-bench/w9cs3/base`, same command: 1 checks, 1 failed); my 3 rows RED (caught) |
| `node tests/w1h-new-units.mjs` / `--break` | exit 0 / exit 1 with "3 run(s) wrong" (new_unit_test under pr-tests, closed-test, platform-gap not flipping); the shared head gives the same 3 (`out/base-w1h-break.log`) |
| `node tests/w9cz-inputs-from-observation.mjs` | every check passed (exit 0) |
| `node tests/opaque-unit.mjs --break` | exit 1 (as wanted) |

The first battery (`out/bat1`) ran while I changed the tree and was stopped; its one red (the runner-surface pair) was
run.mjs's generic NEW-row condition on the first fixture (section 5), fixed in the fixture before bat2.

## 4. Measured

The two ids, and every unit that lost a test (the third side, ~m3), candidate-only, the writer's path (no parent, as pr.mjs
runs a file the PR adds): `python3 -I /root/da-bench/w9cs3/work/scripts/cand-one.py <lean tree> <id> <out>`. (`one.py`, the
brief's script, runs the PR head against the mutant: lane B's pair path, which never reaches the writer: WITNESS on both
trees for ~m1 and ~m2, unchanged, `out/one-*.line`.)

| id (planted line) | shared head cc324c1c28 | this lane | reached statements (planted line in) | mutants killed | real vitest 3.2.4: candidate / original file |
|---|---|---|---|---|---|
| cline#13799~m1 (16, `"application/json"` -> `x`) | no test (the beforeEach reason) | test, 6 cases, self-check 6/6 world 0 | 13, 22, 23, 24, 26 of 5 (16 inside the `fetch` statement 13-21, whose headers the test asserts) | 9 of 12 | 6/6 pass / 5 of 6 fail |
| cline#13799~m2 (22, `===` -> `!==`) | no test | test, 5 cases, 5/5 world 0 | same (22) | 9 of 12 | 5/5 pass / 1 of 5 fails |
| cline#13799~m3 (22, `204` -> `205`) | no test | test, 6 cases, 6/6 world 0 | same (22) | 9 of 12 | 6/6 pass / 6/6 pass (the 204/205 boundary is a survivor in the record: no case returns 204 or 205) |

The test is the shape the previous head proposed (env set per case and put back, `fetch` stubbed with lean's responses,
the request asserted with its headers). The real-vitest runs (`work/realrun/cline`, node_modules read from the oracle
install `/root/da-installs/oracles/17c39503293ef7bbf68a0d01`, cache under my dir) ran without the repository's own setup
file (it needs cline's packages installed). The pairs' three proposed tests ran under the real vitest with a setup file that
registers a beforeEach calling `vi` (`work/realrun/pairs`): 13 of 13 pass, the restated client (vi.mock of the uninstalled
metrics-sdk) included; before the throw fix, 3 of 13 failed there (`toThrow("")`) while lean's self-check passed them.

Quick set: `bash /root/runs/quick-branch.sh w9cs3-writer-world /root/lanes/w9cs3-writer-world/tree 4f2fda8dc9` (the script
takes no `--jobs`/`--no-lock`; it runs hour.py with `--jobs 4 --no-lock`), started 09:02 UTC at a one-minute load of 29.66.
**Not complete:** every instance finished by 09:27 (log `/root/da-bench/lead-quick/quick-w9cs3-writer-world-4f2fda8dc9-1.out`),
then at 09:52 hour.py received a SIGTERM from outside (its `stop_run` handler: "hour: stopped; the processes working under
... were killed", exit 143; not sent by me; the five-minute load was 107 at the time), so no `hour.md`, no ledger, no MOVE
line. What the run kept, read directly (lean records of 13 of the 20 instances; the 7 of facebook__react#37104 m1-m2-m3...,
three.js#35012~m2, svelte#18661 m1-m3 lost with the stop): against the shared head's quick run
`quick-integrate-1-cc324c1c28-1`, **all 57 lean rows of the 13 instances have the same verdict**, and the set's 3 NEW unit
sides have the same writer fate and reason (`census.py` on the two runs: 3 same, 0 lost, 0 gained). The quick set holds no
unit whose world the writer's change touches (no cline id); the run is a regression check, partial. Not rerun: the load stayed
over 30 (41 to 107) after the stop.

## 5. Not done, findings for other owners

- new-unit.mjs (not mine): the setup's load-time requests are in `loaded.loadTrace`, so `loadReads`/`loadAskedSpecs` read a
  package whose setup asks the world at load as "loading asked the world" for every function unit of it, its own module graph
  asking nothing (the pair's report.ts draw reason: `loading: get module:vitest.beforeEach`). The writer side is closed here
  (rule 1 item 3); the reach should read the load trace past the setup the same way (`pastRunner`).
- new-unit.mjs: `loadAskedSpecs` returns null when loading read a behavioural model (`node:crypto.randomUUID` at load,
  cline#13857, 48 sides, no test on either head), so no load stub answers it; a value taken at load from a model is rule 2's
  next surface, in the reach's notes.
- tests/run.mjs's generic NEW-row condition (`traceShape` inputs sum = `inputs`) does not hold for a script with inputs whose
  module evaluation refused the drawn world (11 of 30 skipped: 19 vs 30); my fixture gives the token a default instead.
