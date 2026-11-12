# Lane hs-new-code-decide: new code gets a decision

Census (lead's 38-PR run lead-loop38-b650e85691-w9g45, /root/lanes/hs-new-code-decide/final.md): of 82 proposed tests the
repository runner ran, 30 failed. 15 of them are lean's module test in the jest dialect, the `await import()` form:
react's jest (babel, CommonJS) leaves `import()` native, and node refuses it without `--experimental-vm-modules`
("A dynamic import callback was invoked without --experimental-vm-modules"). Every unit test lean writes for the same
files imports by a static import and passes there.

Rule (exec/new-test.mjs writeModuleTest): in the jest dialect the module test imports its module by a static namespace
import (`import * as m from '<place>'`), the form the runner's own transform loads in CommonJS (babel-jest, ts-jest) and
in native ESM alike. The test file is the module's first import in its own module registry, so that load is the
module's fresh evaluation; the case asserts the keys lean saw exported, as before. A throw at load fails the file
("Test suite failed to run"): no case passes, so no decision, as a throwing case gave none before. vitest keeps
`vi.resetModules(); await import()`, which vitest runs itself.

What it does not do: a module whose load reads a global the runner does not define (`get global:$$$config.*` in its
new:module requests: 5 react forks) still fails in the runner; restating such a global is a stub lean's runner model
would have to check, not built here.

Pair tests/pairs/new_module_test_jest (driven by tests/hs-new-code.mjs). LEAN_BREAK=hs-new-code-decide-jest-module-import.

The checker's half (da/new-code-decide, harness/da/outcomes.py throws_in_full): a unit that threw on every drawn input
is decided by a passed proposed test when lean's record of that test says it reaches every listed statement and asks
no world.
