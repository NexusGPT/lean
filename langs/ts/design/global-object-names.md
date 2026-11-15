# global-object-names: the global object by a browser's name, read at load, under a node runner (lane q-runner)

## What was missing
lean's sandbox binds `window` (and the global object's other names, `globalThis`, `global`) to its global object under
every kind (exec/run.mjs installEnvironment: `g.window = named`), as a browser does. Node holds no `window` and no `self`.
A module the unit's load evaluates that reads one of them unguarded at its top level loads in lean and throws in a runner
whose kind is node, before any case: Checkmate#3980's `client/src/Features/UI/uiSlice.ts:55`
`const initialMode = window?.matchMedia?.("(prefers-color-scheme: dark)")?.matches ? "dark" : "light"` (optional chaining
guards the member, not the name), reached from the new components through the tsconfig alias `@/Features/UI/uiSlice`. The
client declares no runner, so the checker runs its own vitest 3.2.4 under node: `ReferenceError: window is not defined`
for every test lean wrote of CheckStatusLabel.tsx and StatusBox.tsx. No preamble stated it: the load-globals walk
(moduleLoadWorld) keeps only names lean's loader answered with a handle (`window` is the sandbox's own) and follows
relative imports only.

## The count (b1-a-full, even half; rs-b-full, odd half)
Files whose every open piece is a proposed test the runner failed (`work/mine.py`): 2 of the 25 even files have
`window is not defined` as their words (CheckStatusLabel.tsx, StatusBox.tsx), 0 of the 26 odd ones. Over all proposed tests
whose words name `window`/`self`/`document`/`navigator`/`localStorage is not defined`: even 4 tests in 3 files, odd 5 tests
in 2 files (`words.py`).

## The rule (exec/new-test.mjs globalObjectLoads, loadPreamble)
Where the test lean writes runs under the kind node (the environment docblock lean writes for it, else the reading at the
test's place), the unit's load graph is walked: the module, its relative imports, and the imports its runner's aliases
(environment.mjs aliasTarget) or tsconfig `paths` (ts.resolveModuleName) send to a file of the checkout; no installed
package, at most MODULE_WALK (200) files, stopped once both names are found; a file is parsed only when a code line names one of them. A free read of `window` or `self` at a
file's top level (not under `typeof`, not a member name, not a binding the file declares) is a name the load needs. Each
is stated before the module evaluates, in the preamble form of the load's held globals (vitest `vi.hoisted`, jest a
statement and the unit required after it), set to the global object, only where the runner holds no such name:
`if (!("window" in globalThis)) globalThis["window"] = globalThis;`. All three texts: the module test, the observed form,
the writer's form (its `loadWorld.globals`). lean's runner model holds `window` already, so its self-check is unchanged.

## Limits
- Top-level reads only: a read in a function body the unit calls throws at the call in the runner as before (lean's run
  had the global object there too). Not measured how many cases that holds.
- A read under a guard (`typeof window !== "undefined" && window.x`) needs no name and gets none; such a module took the
  window branch in lean and the other one in the runner: another cause, not touched.
- jsdom and happy-dom hold `window`: nothing is stated there. A member the runner's DOM lacks (`window.matchMedia is not
  a function` under jsdom, cline#14312) is a different cause.
- Members of the global object the unit reads through `window` are the runner's own: `window.matchMedia` is undefined in
  Node as in lean's sandbox, so the outcome agrees; a member lean answered with a model the runner lacks still differs.

## Switch
`LEAN_BREAK=global-object-names`: no name stated, as before.
Test: `node tests/global-object-names.mjs` (9 checks: the preamble line, its run in Node, the pair
`new_unit_global_object` read as a pull request), `--break` 5 red.

## Measured
- The pair's written texts in the tool vitest 3.2.4 under node: 4 files, 8 tests pass; switch off: label.ts's two files
  fail `ReferenceError: window is not defined` at ui/theme.ts:1.
- By hand, Checkmate#3980 (two-commit repo of `client` at the PR's base and head, the bench's install
  fef54c2b02a3ce0fd960c342 copied from machine 3, `pr.mjs --units` CheckStatusLabel.tsx::CheckStatusLabel,
  StatusBox.tsx::DegradedChecksBox, lean's own texts run in the tool vitest 3.2.4 under node with the client's `@` alias):
  switch off 2 files failed (`ReferenceError: window is not defined`, 7 cases not run); on: 2 files, 7 of 7 cases pass.
- CPU: the walk, once per unit file per process (cached), with the environment and the tsconfig already read (they are
  read for every unit before): CheckStatusLabel.tsx 142 ms, StatusBox.tsx 85 ms, EgressBanner.tsx (no read) 2 ms; the
  client's whole App.tsx graph 401 ms. A file no code line of which names `window`/`self` is not parsed (its imports
  read by `ts.preProcessFile`, a type-only import left out); a bare specifier is resolved only when a tsconfig `paths` key
  matches it. Nothing under any kind other than node.
