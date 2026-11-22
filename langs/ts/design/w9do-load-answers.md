# w9do: a behavioural model's answer at load is restated by the test, and a refusal names what closed the load stubs

Lane w9do, on the load stubs of w9cq (design/w9cq-load-time-world-values.md) and the link reads of w9dj
(design/w9dj-link-reads.md).

## The gap

w9cq stubs at load the packages a module's load asked, so a unit that reads a module binding its load set from a
package gets a test. Its reader, `loadAskedSpecs`, gave up on the whole load at the first request that was not a
package's: a behavioural model's (lean's fs, os, crypto or process model) or one of no faked module. The writer then
refused every case on the first reach entry, which names the load's first request, not the one that closed the stubs.

cline#13857 (m1, m2; `CloudSessionManager.send`) is the case the lead measured. The refusal names
`get module:@cline/shared.FeatureFlag.CODE_CLOUD_AGENTS`, a package read a w9cq stub answers. The requests past the
linker's reads (lane w9dj) are:

    get module:@cline/shared.FeatureFlag.CODE_CLOUD_AGENTS   (package)
    get module:process.env                                   (process model, the namespace)
    get module:process.env.CLINE_SIDECAR_PORT                (process model, a variable)
    get module:process.env                                   (process model)
    get module:process.env.CLINE_SIDECAR_HOST                (process model)

They come from `sidecar/types.ts:176-180`:
`SIDECAR_PORT = Number(process.env.CLINE_SIDECAR_PORT) || 3126` and `SIDECAR_HOST = process.env.CLINE_SIDECAR_HOST?.trim() || "127.0.0.1"`.
The closer is the environment, not the package.

## The rules

1. **The refusal names every request that closed the load stubs** (new-unit.mjs `loadAsk`, `loadNamed`, unitWorld
   `closedBy`; new-test.mjs `loadClosers`).
   - `loadAsk` reads the whole load trace. It returns the packages (`specs`), the closing requests (`closed`, each
     `op path` once) and the restated answers (`answers`).
   - The entry text keeps its first request and appends the list:
     `(settings.ts:2; loading: get module:process.env; the load stubs are closed by: call module:node:os.cpus)`.
     Since design/load-builtin-answers.md the home folder's call at load (`os.homedir()`) is restated, not a closer.
   - The load's requests are not the only closers. A reach entry no stub at load answers (a builtin binding read
     without a trap, a dynamic import) closes them too. So does a walk its bounds stopped (w9cq's `REACH_OWNERS`, or
     a file the walk had not read, named). `closedBy` lists all three kinds whenever an entry of the reach rests on
     the load.
   - The reach array keeps the list as a non-enumerable `closedBy`. The writer appends it to whichever entry its
     refusal shows, so the list appears even when the entry shown is another one (a builtin binding read without a
     trap).
   - The list is on the row in `new:coverage`'s `surfaces` (the reason's own text is cut at 240 characters; `surfaces`
     is not).
   - An input whose own load closed the stubs when the first input's did not names its own (`c.load.closed`).
2. **A load-time answer a test can restate is restated as a load stub** (fake.mjs `readAnswer`, new-unit.mjs
   `loadCandidate` `loadAnswers`/`ask`, `caseRecord` `load`; new-test.mjs `loadsOf`, `stubsOf` `load`, `testText`
   `loadLines`, `writeNewTest`).
   - fake.mjs records a read's answer while the module loads (`env.loadAnswers`, one guarded line). Before, it kept
     only the answers after the load (`!env.loading`).
   - Restated: an environment variable (`get module:process.env.X`, a string or absent) and a host global's member
     that `memberStub` names (`process.platform`, `process.argv`), when its value prints as itself. A namespace read
     on the way to one (`get module:process.env`) is no request of its own.
   - Each input loads the module afresh under its own draws, so each case carries its own load answers (`c.load`).
     The test imports the unit once, so `writeNewTest` keeps the cases whose loads answered as most usable cases'
     loads did (the first case's on a tie). The others are counted as `loadOther`.
   - The test declares the bindings it calls as `let` (typed `typeof import('./x').name` in TypeScript). In the
     file's first hook (`beforeAll`; `before` in node:test and mocha) it sets each value as lean answered it,
     imports the unit dynamically, and puts the values back in a `finally`. A module binding a bound handle names
     (w9cq `heldImports`) is imported in the same hook, since a static import would load the graph first.
   - node:test and mocha have no module mock. A package's load stub stays refused there; a load answered by
     environment or host values alone is stubbed the same way.
   - The self-check (`runTests`) runs the text under lean's runner model. The hook's writes go to the sandbox's
     process model, and the unit loads under them.
3. **A load-time answer no test restates keeps the refusal**, now named by rule 1. This covers a call of a model (a
   file read, `os.homedir()`, `fs.existsSync`, `fs.realpathSync`), a write, a key listing, a read whose answers
   differ, a value holding a handle, and a request of no faked module (a global, the clock).

Not done: a quiet or pure model call at load (`os.homedir()`, `os.tmpdir()`, `fs.existsSync` on the fake tree), the
clock and Math.random at load. The census found none of them closing a measured unit's load stubs. Restating a
builtin's call at load also needs a partial module mock (the rest of `node:os` kept), which the per-case module stub
does not write today. These stay closers, named by rule 1.

## Measured

cline#13857 m1 and m2 (hour run w9do-1, lean 9fde81365c): 0 of 2 rendered. With rule 2 the environment no longer
closes the load stubs (the reason's "closed by" list is empty). With rule 1 widened, `CloudSessionManager.send`'s
refusal names the closer that remains: `the reach not read whole (its walk stopped at hub.ts, a file it had not read)`.
That bound is w9cq's cost bound on the walk, not this lane's. `mergePromptEvidence` is refused earlier: no drawn call
through `send` completes a statement of it (line 944).

## Breaks

- `LEAN_BREAK=w9do-load-answers`: no load answer is kept or restated, so the environment closes the load stubs as
  before.
- `LEAN_BREAK=w9do-load-reasons`: the entry names the load's first request only, as before.

Checks: the pair `new_unit_test_load_answers` (endpoint.ts: cline's shape, a test with env load stubs and a package
stub; home.ts: an `os.homedir()` constant, refused, naming the call) and tests/new-unit-test.mjs (w9do rows).
