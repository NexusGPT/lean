# A module mock's factory that reads the module it replaces (lane m-mock-factory)

**What the runner does.** A test file's `vi.mock(specifier, factory)` (jest's `jest.mock`) replaces a module for every
importer of the test's graph by the factory's value. The runner calls the factory at the mocked module's first import and
may hand it the module that import would load with no mock: vitest's factory parameter (`importOriginal`, a function
whose call is a promise of the original) and `vi.importActual(spec)` (a promise), jest's `jest.requireActual(spec)` (the
module itself). The factory may be async; the runner awaits it. Most such factories spread the original and replace a
few names (`{ ...await importOriginal(), spawn: vi.fn() }`).

**Before.** prMocks (exec/new-tests.mjs) refused a pull request's test file whose factory had a parameter (`a module
mock whose factory takes the original module`) or was async (`an async module mock factory`, whose async exists to await
the original): the file's tests never ran, and the unit got no new:pr-tests record from them. On the stored records of
the 447 (lean 17 on one half, lean 15 on the other) these two words refused a PR test file of 129 source units on one
half and 111 on the other (lane m-tail-proof facts, FACTS-mock-factory.md).

**The rule.** The original is what lean's loader links for that specifier from the test file with no mock, linked and
evaluated as a dynamic import is (exec/new-unit.mjs originalOf): a repository file is the file itself; an installed
package is the install's; a builtin is Node's own pure members and the world's handle for the rest (linkPure, as an
unmocked import gets); a package lean fakes is its handle. One rule in both attempts: in the real-package attempt the
unmocked link already is the installed package. Every original a factory names (MOCK_ORIGINAL, the runner table in
exec/new-tests.mjs: the parameter, `importActual`, `requireActual`) is loaded first; then each factory runs in the
unit's realm under the test's bound (guardedCall) and its promise is awaited within the same bound (runPrFactories). A
factory runs before the test file links (the loader's `beforeLink`), with the load's state in place.

**Not trusted** (the file's tests are not modelled, named): a factory that throws (`a module mock factory that throws`),
one whose promise does not settle within the bound (`… that does not settle`), one that asks the world itself (a request
on the trace while it ran: `… that asks the world (<spec>: <op> <path>)`; the originals' own loads came before and are
the load's, as an unmocked import's are). A variable of `process.env` a factory reads at load is unset under lean's load
rule (fakes/process.mjs, envUnsetAbsent), as for the module's own load: no request.

**Names the value lacks.** A factory's value that holds every name of the original it read (a spread) keeps the
original's other names too: an importer that binds a name the value lacks gets the original's (originalMember: a faked
package's handle, a builtin's member), as the spread of the real module would hold it. A value that does not hold the
whole original keeps the runner's reading of a missing name (the stand-in's gap), as before.

**Kept.** A factory naming the file's own bindings stays refused (it needs the factory compiled in the file's scope,
as the runner hoists it: a separate change). The originals' files are in the load's graph by design: the post-load
check refuses only an importer that met one of them unmocked (metUnmocked), not the factory's own read of it.

**Limits.** An original's own imports of another mocked module are linked before the mocks are installed, so they get
that module unmocked (the runner gives them the mock once registered). A specifier the factory reads by a computed
value is not modelled.

LEAN_BREAK=mock-original: the factories are refused as before. Pair: tests/pairs/new_unit_test_pr_mocks_original (a
repository file's original, a builtin's, `vi.importActual`, `jest.requireActual`; a factory that throws, one that never
settles, one that asks the network): all seven entries red on the base a3b6ff497c and under the break, green with it.
