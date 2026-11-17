# A written jest test has the module kind jest gives its file (m-hard-ask, 17 Nov)

The rule: lean writes a jest test in the module form jest runs its file in. jest's own rule decides the form, read from
the repository: the file is an ES module only when the run hands node `--experimental-vm-modules` (the first jest command
of the nearest manifest that holds one, NODE_OPTIONS' words included) and the file is `.mjs`, or its extension is one the
config's `extensionsToTreatAsEsm` lists, or it is `.js` under a nearest package.json whose `type` is `module`. A `.cjs`
file never is. Every other file is CommonJS (exec/environment.mjs jestModuleKind).

Before, every jest test was written in CommonJS form: `jest.mock(...)` and, where the unit must load after its mocks,
`const x = require(...)`. In an ES module file jest defines no `require` ("ReferenceError: require is not defined") and
`jest.mock` replaces no module an ES import loads, so the test started no case. lean's runner model accepted the text.

Now, in an ES module file (exec/new-test.mjs esmJestText):

- each module mock is `jest.unstable_mockModule(spec, factory)`;
- the mocked modules and the unit are read by `await import()` after every mock (an import statement would load them
  first); `jest` comes from '@jest/globals';
- a text that still needs `require`, or a virtual module mock (a package the install lacks: jest resolves an ES import
  before any mock, "Cannot find module"), has no ES form, and the writer refuses it with that reason.

lean's runner model reads `jest.unstable_mockModule` as a module mock (exec/new-tests.mjs mockModules), so its
self-check runs the ES form the real tool runs.

Switch: LEAN_BREAK=jest-module-kind (CommonJS form always, as before). Test: tests/jest-module-kind.mjs. It runs pr.mjs
on a fixture whose test script is `NODE_OPTIONS=--experimental-vm-modules jest`, and runs the written test in a real
jest from a stored install. On 47bbd31611 the before form fails there with "require is not defined".
