# Lane hs-newunit-world: what a new unit's load reads of the world is stated by its test

Census (/root/lanes/hs-newunit-world/final.md step 1): the new-code proposed tests that the repository's runner fails
before any case (react#35945: 8 tests, "ReferenceError: $$$config is not defined"; gemini#28015: 4 tests, "Cannot find
package 'express-rate-limit'") share one cause. lean's loader holds something at the unit's load that the runner does
not, and the test lean writes never says so:

- **a free global the load reads** (`$$$config.rendererVersion` at a fork's top level). A bridge name (world.mjs
  globalKind `bridge`) that the load throws on is set to the handle `global:<name>`, and the module is evaluated again
  (new-unit.mjs hostGlobal / retry). The repository's build supplies it; its runner does not.
- **a package the side's install lacks** (a folder with its own manifest that the install never ran in). The loader
  links it as a handle (new-unit.mjs `fake`), whether or not a case calls it. The runner cannot resolve the specifier.

lean's own check of a function test passes all the same, because the check's load (new-test.mjs writeNewTest ->
runTests with loadCandidate) answers both again.

## Rule: the load's world is a preamble of the test, in the runner's hoisted form

Every proposed test of a new unit (a function unit's test, and the module test) states what the load held:

1. **A load global** is set before the unit's module evaluates, only where the runner holds no value of that name
   (`if (!('N' in globalThis)) globalThis.N = handle();`). So a value the repository's own setup gives (a jest
   `globals` entry, a setup file) stands untouched. `handle()` is the handle every lean module stub already restates
   (new-test.mjs handleStub): members are handles, calls answer handles, protocol reads (`then`, `__esModule`) find
   nothing. That is what lean's `global:N` fake answered.
   - Function tests: the names lean's load answered with a handle (new-unit.mjs: the names `retry` set, kept on the
     load as `heldGlobals`).
   - The module test (written by run.mjs, which hands the writer no load): the bridge names the module's text reads in
     a value position outside any function body and outside `typeof`. Those are the reads that throw at load when nothing
     holds the name, which are the names lean's loader answers.
   - The form: vitest `vi.hoisted(() => { ... })`, which vitest runs before the file's imports. jest:
     `jest.mock('<the unit's place>', () => { ...; return jest.requireActual('<the unit's place>'); })`. babel-jest hoists
     it above the imports, and the factory runs when the unit's module is first required, before its evaluation. The
     factory names only globals (`globalThis`, `Proxy`, `Map`), which babel-plugin-jest-hoist 29 allows
     (ALLOWED_IDENTIFIERS takes every own name of `globalThis`). The module is itself: the factory returns the original.
2. **A package the install lacks** is mocked with a factory in every test of the unit, the module test included,
   whether or not a case calls it. "Lacks" means a bare specifier the loader linked as a module (never a handle's
   path, never a runner's module, never one the loader answers with its own model: React's JSX runtime), whose package
   a manifest on the way up declares, with no `node_modules/<name>` on the way from the unit's file to the root: the
   same walk the runner's resolver makes. An undeclared specifier stays unmocked: the runner can only meet it through
   its own config (a moduleNameMapper, a setup file's mock: react's `react-native/Libraries/...`), which a lean mock
   would override. vitest: the existing `vi.mock(spec, factory)` (handleStub, over the
   original, which does not load). jest: `jest.mock(spec, factory, { virtual: true })`, jest's form for a module it
   cannot resolve. For the module test, the specifiers come from the module's own imports and those of the repository
   files it imports (a static walk). A mock replaces the module graph-wide, so a lacking package two files down fails
   the load just the same.
3. **lean's runner model reads the preamble** (new-tests.mjs mockModules, lean's own form). A top-level
   `vi.hoisted(cb)`, and a `jest.mock(S, factory)` whose factory ends in `return jest.requireActual(S)`, run their
   statements in the unit's realm before the file loads (the context's onContext), and S is linked as itself. The file's
   own `vi.hoisted` call is then a no-op.

What would prove each kind wrong:
- global: a test whose preamble sets a name the runner does define while the test still fails (the conditional set
  rules that out), or a case whose outcome rests on the handle's value where the runner's own value differs. The second
  cannot arise, because the set is skipped wherever the runner holds the name.
- package: a specifier the runner does resolve (a workspace link, a hoisted install the walk misses) mocked so a case
  differs. The walk reads the same node_modules folders the runner does; a mocked package that is present would show as
  a case whose outcome depends on the mock, which only applies where lean's own world already answered it with a handle.
- model: a test lean's model passes and the runner fails on the preamble (a hoist the runner refuses). That is measured
  on the real runner, by hand (final.md).

Not built: a bridge global read only **at call** (cline#14303~h1's `Bun.which`, unanswered at call, every input a
ReferenceError), and a script whose load does world work. Both are reach stops of new-unit.mjs before any writer. The
self-check's load still answers a free name itself (honesty: a test without the preamble would pass lean's check). With
the preamble written wherever the load held one, that gap is closed by construction for this writer, not by the check.

Breaks: LEAN_BREAK=hs-newunit-world-load-globals (no global preamble), LEAN_BREAK=hs-newunit-world-absent-packages (no
mock of a lacking package), LEAN_BREAK=hs-newunit-world-preamble-model (lean's model ignores the preamble: the vitest
`vi.hoisted` call is a Gap and the jest own-module mock is a mock, as before).
