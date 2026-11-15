# callback-capture: a callback unit of a file the PR adds is called as its one instance

**What was missing.** A callback unit (common.mjs `callbackUnits`: a function handed to a module-level call,
`forwardRef((props, ref) => ...)`, `defineStore('s', () => ...)`, `Fn(() => ...)`, `app.get('/', handler)`) has no
name a caller reads it by. Lane B's loader (run.mjs compileWithSites `callbackMarks`) wraps each such function
expression in `capture(<unit>, fn)`, which records the very function handed on and returns it, and run.mjs `pickUnit`
calls the one instance made. The new-unit loader (exec/new-unit.mjs loadCandidate) had no capture, so every callback
unit of a file the pull request adds was `unit <name> not callable` (lane hs-eval-units found it and left it open).

**Count** (rs-a-full + rs-b-full): 8 files whose only open piece is `proof/not-callable`, all callback units of added
files (cline#15097 kbd.tsx, #14410 stories, #13799 repro script; three.js#34379 BRDF_EON.js; n8n#42094, #42091
assistantAgentThreads.store.ts; gemini#28167 app.ts; Checkmate#3288 zod `.transform()`), and 12 more files where it sits
beside proof/new-code. A NEW row is decided by the checker when a PR test that reaches it passes, the runner's coverage
ran it, or lean's proposed test passes; an ASK row by the coverage alone. Whether they flip is the batch pass's measure.

**Rule.** exec/new-unit.mjs `callbackCapture(sf, src)`: the file's callback units (not nested: a nested one is its
enclosing unit's) keyed by their function node's position; a transformer, first in the emit's `before` list so the
positions are the parse's own, wraps each in `<registry>.capture(<unit>, fn)`. Each module binds its own registry in
its scope (`const __lean_callbacks = globalThis.__lean_callbacks[<file>]`); the loader assigns the registry object on
the context's global (assigned, never read first: the sandbox answers a name it lacks with a handle, which is what made
the first form of this rule capture nothing). The entry module's registry is the load's `env.callbackUnits` entry, so
pickUnit (shared with lane B) calls the one instance, refuses `callback-multiple-instances` / `callback-not-created`.

**Limits.** A callback made more than once (inside a loop or a function called twice) has no one instance: ASK as before.
A callback whose module-level call never runs it does not change: the instance is the function value, not a call of it.

**Switch.** `LEAN_BREAK=callback-capture`. Test `node tests/callback-capture.mjs` (pair `tests/pairs/callback_capture`:
`route('/double')#1` and `[1, 2].map()#0` NEW, the nested `each()#1` covered by its enclosing callback) 4 pass;
`--break` 2 red. Pairs new_unit (5 pre-existing reds), new_unit_test_block, new_unit_test_helper_module,
new_unit_test_inputs green; tests/runner-surface.mjs green.

**By hand** (pr.mjs `--units`; before = `LEAN_BREAK=callback-capture`):
- cline#15097 `sdk/packages/ui/components/kbd.tsx` forwardRef()#0@1, forwardRef()#0@2: not callable -> NEW, 30 inputs each
- n8n#42094 `assistantAgent/assistantAgentThreads.store.ts` defineStore('assistantAgentThreads')#1: not callable -> NEW, 30 inputs
