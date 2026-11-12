# Lane hs-env-kind: a module runs under the environment its tests give it

## The class

vitest and jest choose the environment per TEST file: its docblock (`@vitest-environment <kind>`), else the config's
per-file glob, else the config's `environment`. A module is never collected; it runs under the environment of whichever
test loads it. lean read a module's kind from its own docblock, its sibling tests (`<name>.test.*` beside it or in
`__tests__`, lane hs-test-environment) and the config's globs. A module whose tests live in another folder kept the
config's kind: svelte's `src/internal/client/dom/elements/events.js` is loaded by `tests/runtime-*/test.ts`, which state
jsdom in their docblocks, and was read under node (vitest's default); past its guard the code reads `document`, both
sides throw the same ReferenceError, and the search reports that no input reaches the changed statement
(svelte#17728~h1, found by lane hs-reach-joint).

## The rule (exec/environment.mjs importersKind)

After the module's own docblock and its sibling tests, and before the config's glob for its own path, for a module that
reads, as a free name, a global only a browser kind holds (`browserReads`: lib.dom.d.ts's globals, `window`, `self`, less
every name Node's global holds: `document`, `HTMLElement`, not `URL` or `fetch`, nor `navigator`, which Node holds). A
module that reads none runs alike under every kind: it keeps the config's kind and nothing is searched (measured: the
search on every module cost 77 s over the 121 files of the 183 units, n8n cli modules up to 8 s each, for one more flip,
react's LegacySyntheticEvent.js jsdom -> node; gated: 8.6 s, median 24 ms).

1. The tests that load the module are the test files whose imports reach it: observed.mjs's import graph (findTests,
   now in exec/import-graph.mjs, moved unchanged), followed through every file in between, at most 6 imports deep,
   under the package folder that holds the module. A test file is a file whose stem names a test (`x.test`, `x.spec`,
   `test`, `test-ssr`; a helper named like one, `test-utils.ts`, counts as one); a helper under a `tests/` folder (`tests/runtime-legacy/shared.ts`) is a file in between, not a
   test, so the walk passes through it to the tests that import it. (The observation's own walk keeps its rule: there a
   file under a `tests/` folder is a test, the walk stops at it.)
2. Each such test is under its own rule: its docblock, else the config's glob that holds it, else the config's kind.
3. One kind among them: the module's kind.
4. They disagree: the module reads a browser-only global (the gate above), so it runs under the browser kind (jsdom,
   happy-dom, browser) most of its tests use, ties by the kind's name: those tests are the ones that run its browser
   reads; under node those reads throw on both sides, so the code past them is never compared. No browser kind among
   them: the config's kind. A kind lean does not know (a custom environment file of the repository) is not one to
   choose between.
5. No test loads the module: the config's kind, as before.

Why not "each kind tried, a difference under any kind is a difference": it doubles every unit's lane B run on
every module whose tests disagree (svelte: most of the client runtime), and it lives in run.mjs/search.mjs, not in the
reading. The rule above is one reading, stated in the row (`kindFrom` names the reads and the count of tests), and it
picks the kind under which the module's own reads exist, which is the kind that can reach the changed line.

Both sides run under one kind: a pair side's copy (`.lean_head_events.js`, a `.lean_base_<pid>_` copy, `parent.ts`
of a pair) is read by the pair's one name (run.mjs `nameOf`, passed as `as`), so its tests are the repository file's.
Before, a copy found no sibling and no importer and could run under node while the candidate ran under jsdom (a false
WITNESS on a unit of the same text that reads `typeof document`: pair env_importers_dom, hasDocument).

Cost: one walk of the package's files per process (cached per package folder), one import search per module name per
process (cached), on the module the sandbox loads first only (run.mjs installEnvironment). svelte's events.js: 0.9 s,
3203 files, 16 tests found.

Boundary: the gate reads the module's own text; a module that reads no browser global but calls one that does keeps
the config's kind (its callee's read throws on both sides, as before).

## Measured (machine 1, /root/fast/unit1.sh; final.md of the lane holds the commands and files)

- 108 hard: against the candidate's own pass w9g56-183830: 82 -> 82 of 108. GAIN svelte#17728~h1 (PASS-bounded ->
  WITNESS, `world arg1[Symbol(events)] := ref:arg0`, one environment row jsdom for both sides). LOST cline#13831~h2
  (WITNESS -> PASS-bounded): the old witness was made of the two sides' kinds (parent copy node, candidate jsdom from
  the sibling rule: two environment rows); its difference was `typeof navigator` at lines 49-53, not the planted line 65.
  With both sides under jsdom the run never takes `!isWindowsDesktop()` false (a reach stop of the search).
- 75 easy: 0 verdicts differ.
- Kind flips: 1 of the 121 unit files (svelte events.js); 3 of 340 readable changed files of the 38 pull requests
  (svelte#17728 events.js, render.js; svelte#18618 attributes.js; all node -> jsdom).

## Switches

- LEAN_BREAK=hs-env-kind-importers: no importer is read, the config's kind as before (env_importers_dom label
  WITNESS -> PASS-bounded).
- LEAN_BREAK=hs-env-kind-side-name: a side's copy is read by its own name (env_importers_dom hasDocument
  PASS-bounded -> a false WITNESS).

## Not this lane's

The observation runs (new-tests.mjs runTests for observed calls) load the found test files under node too:
"the test file did not load: Window is not defined" on 11 svelte units of the hard and easy sets (the observed test
files' own kind; their helpers have no docblock of their own).
