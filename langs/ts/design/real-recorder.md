# real-recorder: a unit's calls recorded in the repository's own runner, inside the checker's sandbox (lane m-hard-survivors, 16 Nov)

Replaces lane/real-recorded 6b5978be8e, which started vitest from lean's parent process. The tests are code a pull request
chose, so they run only inside the checker's sandbox (harness/build_sandbox.py), never started by lean.

## The cause

lean's inputs are its draws and its own model's observation of the repository's tests (design/w9cz-inputs-from-observation.md).
A draw does not pass the unit's validation, holds no receiver in a real state, and enters no guard that real use enters.
lean's model of the runner stands in for packages and stops at the first feature it lacks. The replay of recorded calls
exists (lane r3-replay, exec/recorded.mjs, design/recorded-replay.md). What was missing is the recording in the real runner.

## The mechanism

1. **The plan** (`exec/record-plan.mjs plan`, lean's side; it starts no process). For one side's tree, the unit and the
   module's path, it writes under the run's temp folder (`<tmp>/lean-record/<side>/`):
   - the module's text with one statement at its end that hands the unit's class or function to the recorder. A class gives
     its construction (`C.constructor`) and every method of its prototype and every static one (`C.m`), so a receiver's
     construction and its earlier calls are recorded beside the unit's own. A function gives itself;
   - the runner's setup file: `exec/recorder.mjs`, inlined (it imports nothing), installed as a global before any test
     module loads, each test starting a new id space, the calls written to `$LEAN_RECORD_OUT` per test process;
   - for vitest, a config that loads the repository's own config through vite's `loadConfigFromFile` (as vitest does, so
     its imports resolve from its own folder). The config adds the setup file and a `load` hook that serves the wrapped
     text for the module's path and real path. vite's cache is in the temp folder.
   It prints `{ runner, cwd, argv, files, env, outDir }`: the runner's own words (after `node`), the test files that reach
   the module (import-graph.mjs findTests; the PR's own first, then those that name the unit, nearest first, at most 12),
   and the variables (`LEAN_RECORD_OUT`, `CI=1`: no snapshot is written).
2. **The run** is the checker's: `build_sandbox.py run --tree <side tree> --tmp <the same tmp> -- ...`, network closed,
   writes only in the tree and the temp folder, reads only there and in the toolchain. Every file the plan wrote is in
   that temp folder. In the end state the checker's related-test run of a pull request (oracles.py, which already prepares
   one tree per side with the install and the workspace builds) carries these words and variables, so one run serves
   coverage and calls (agreed shape sent to m-merge-da).
3. **The calls** (`exec/record-plan.mjs collect`) from each side are appended to one file in `lean-recorded-calls/v1`, the
   form exec/recorded.mjs reads (check.mjs and pr.mjs `--recorded <file>`, LEAN_RECORDED_CALLS). Per call: `unit`,
   `file`, `args`, `this`, `construct`, `outcome`, `test`, `testFile`, `side`, and:
   - `seq`: the call's place in its test over every wrapped call, given at the call's entry. The call is stored at entry
     and its outcome is filled when it returns or settles, so a parent comes before its nested calls;
   - `parent`: the seq of the recorded call it was made inside (null at the top);
   - `receiver`: the `$id` of the object it was called on (a construction: of the object it made);
   - `$id` on every object captured by value (an instance, a Map, a Set, an error, a typed array, a plain object, where it sits among
     the fields), the same for one object over the calls of one test. A cycle inside one capture is the bare `{ $id }`.
     Arrays carry none. A value lean cannot render (a function, a promise, a platform object) stays a `$handle`.
4. **The replay** is lean's own (exec/recorded.mjs, observed.mjs revive with `ids`): each recorded call runs on both
   versions. The witness names the call it came from (`witness.observed: { file, test }`). An answer recorded from the
   real world is a starting value lean may vary, never a fixed one.

## The runner table (`RUNNERS` in exec/record-plan.mjs)

| runner | setup file | module text | built |
|---|---|---|---|
| vitest | `test.setupFiles` of a config that loads the repository's | a vite `load` hook | yes |
| jest | `--setupFilesAfterEnv` | a transformer that wraps the module | no |
| node:test | `--import` | a `module.register` load hook | no |
| mocha | `--require` / `--import` | a `module.register` load hook | no |

One runner built, three not built. A tree whose test files reach the module with no vitest install says so (`runner: null`
with the reason), and nothing is recorded.

## Switch and test

`LEAN_BREAK=real-recorder`: no run is planned, no calls file is made. `tests/real-recorder.mjs` builds a parent tree and
a candidate tree for a registry whose `release(key, entry)` returns only when the Map its constructor built holds that
very entry. The test fills it through `add` and mocks a helper with `importOriginal`, which lean's model does not follow.
Per side: plan, the sandbox run (bwrap on machine 1), collect; then `check.mjs --recorded`. Checks: release recorded on
both sides; seq, receiver and the entry's `$id` in the argument and in the receiver's Map; the construction and `add`
recorded; WITNESS. Measured on 16 Nov: on, 4 checks pass (WITNESS on input 30, the witness names registry.test.ts and the
test). `--break`: 4 of 4 fail. With the reader off (`recorded-calls`) or identity off (`recorded-identity`), the witness
check fails (PASS-bounded).

## Not yet

- What the awaited world answered during a call is not recorded.
- jest, node:test and mocha (the table).
- The checker's hand-over: oracles.py's related-test run does not carry the plan yet (with m-merge-da).
- The cline units: the kept checkouts lack the workspace builds that oracles.py makes (see design/real-recorded.md's
  measure, on lane/real-recorded). They are to be run on a tree oracles.py prepares.

## The checker's mode (16 Nov, after the hand-over with m-merge-da)

- `record-plan.mjs attach --tree --tmp --modules a.ts,b.ts [--cwd] [--base-config] --side`: the checker's own related
  coverage command runs, with `--config <lean's>` in place of the config it named (`--base-config`, else the default of
  `--cwd`) and `LEAN_RECORD_OUT` in its env. Every top-level class and function of the changed modules is wrapped
  (`wrapAll`). The planner executes nothing of the tree: it reads the modules as text and names the config by its path. The
  config and the setup are loaded only by the runner, in the sandbox.
- `collect --by-unit <dir>`: one file per module (both sides), so a unit's calls travel with its receivers' construction
  and earlier calls; `index.json` maps `<module>::<unit>` to its file. The files the tested processes wrote are read
  as data only: `JSON.parse`, each file at most 32 MB, all at most 128 MB, a malformed file or call left out.
- The checker's side is `harness/recorder.py` (research/open-code-review/d3), its test `tests/test_recorder.py`.

## The world's answers during a call (16 Nov)

exec/recorder.mjs watches, for the length of a recorded call, the functions in its receiver's and arguments' own fields
(two levels), each replaced by a Proxy of itself, and puts back each one when the call returns or its promise settles.
Their answers go into the call's `answers` ({path, args, outcome}, at most 40, the call's $id space). The class's own
methods are recorded as calls and are not watched. LEAN_BREAK=recorded-answers (the planner's setup): none is watched.
The test is the harness's tests/test_recorder_node.py. lean's reader does not take the field yet: it is proposed to the
replay's owner.

## jest and mocha (16 Nov)

RUNNERS holds four entries: vitest (a config that loads the command's own), node:test and mocha (one hand-over through
NODE_OPTIONS --import), and jest (a config that loads the command's own, a transform for the changed modules that serves
their wrapped text to the repository's own transform, a setup file). A CommonJS module's exports take the wrapper
through the recorder's exported(). The checker's tests are tests/test_recorder_{node,mocha,jest}.py (harness/recorder.md).
