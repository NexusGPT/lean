// (lane m-reach, design/runner-table.md) The test runners' own knowledge, one row per runner dialect, read by the code that
// decides (no runner named in deciding code; langs/ts/toolcount.mjs counts each row). A row holds only what lean already
// knew of that runner, moved here unchanged:
//   recordPlan   the runner whose standalone recording plan lean builds (exec/record-plan.mjs plan; RUNNERS holds its parts)
//   interop      a module stand-in says __esModule and a value bound from it is read through its default (exec/new-test.mjs)
//   esmFlag      the node flag under which the runner runs a test file as an ES module (environment.mjs jestModuleKind)
//   mockCall, esmMockCall   its module-mock call, and the form an ES-module test file needs (new-test.mjs esmJestText)
//   skipFn, skip the written case's function head and its skip at run time with a note (new-test.mjs, no-observation)
//   throwMessage 'chai': toThrow(string | RegExp) reads the thrown value's message as chai's assertThrows does
//   packages, scriptWord   how a package.json declares the runner (a dependency's name, a word of a script)
//   pageScript   a remote <script src> naming the runner declares its dialect on the page (new-tests.mjs pageEntries)
//   global, blocks   the runner's own global object and its registrations (`QUnit.module` a suite, `QUnit.test` a test)
//   globals      the globals the runner gives a test file beyond the shared ones (new-tests.mjs dialectGlobals)
//   mockObject   the runner's mock API object (`vi`, `jest`): its calls (`.mock`, `.fn`, `.hoisted`) are the runner's own
//   mockApi      the runner has module mocks, spies and a load preamble lean writes (exec/new-test.mjs: the module test,
//                the held globals' preamble, held spies)
//   globalsModule  the module a written test imports the runner's API from
//   requireAfterMocks  the module test loads the module by `require` after its mocks (a static import would load it first)
//   actualModule the expression of a module's own value inside a mock (`jest.requireActual(spec)`)
//   defaultCompiler  with no `transform` of its config taking a file, the runner's default transform compiles the new module
//                syntax (import/export) only where one of `files` applies on the way up, or the nearest manifest holds
//                `manifestKey` (jest's docs, "Using Babel": babel-jest transforms when a babel configuration exists);
//                with neither, a CommonJS test file runs as written (environment.mjs jestTestForm; lane
//                m-hard-survivors-writer-faults, design/jest-test-form.md)
//   virtualMocks a mock of a module the runner cannot resolve is a virtual module
//   mockFn       a mock function's expression; builtinMock: the runner's mocks come from its own module (`mock.fn()`)
//   hoistedCall  the mock API's call that runs before the file's imports (`vi.hoisted`)
//   globalObjectNames  `window` and `self` read at load are the global object (a node environment of the runner)
//   linksByProperty  a named import is read as a property of the module at use (vitest; jest unless the ES flag runs)
//   metaEnv      the runner's own `import.meta.env` keys (vite's: MODE, DEV, PROD, SSR, BASE_URL)
//   moduleReset  the mock API's call that empties the module registry, after which `await import(spec)` in an ES test file
//                loads the module afresh (new-test.mjs, the module-reader case: m-hard-ask, design/module-reader.md)
//   plainRunner  no mock API: no fake clock, no preamble a written test could restate at load (new-test.mjs)
//   loader       how the runner's loader finds a relative source a test names (m-reach, node-import-form): `bare`, whether
//                it finds one named without its extension; `ts`, the name it wants for a TypeScript source (`own`: its own
//                extension, as node's type stripping resolves no other). node:test and mocha load through node's own
//                resolver (ERR_MODULE_NOT_FOUND on `./x`); a row without it (vitest, jest) resolves either form
//                (environment.mjs wholeNames; the package's own tests decide over the row)
//   freshProcess the runner starts each test FILE in a process of its own by default, so a test file's own top-level import
//                of a module is that module's fresh load (exec/new-test.mjs writeModuleTest, its fresh-process form, for a
//                runner with no module-reset call); `isolationOff`: the command flags that switch that isolation off. Only
//                what the runner's own documentation says: node:test (Node's test runner docs, "Test runner execution
//                model": with process isolation, the default, each matching file runs in its own child process;
//                `--test-isolation=none`, before Node 23.6 `--experimental-test-isolation=none`, runs every file in the
//                runner's one process). mocha runs every spec file in one process by its docs (serial mode; parallel
//                mode reuses its workers), so it has no such column; nor do the browser runners (qunit, jasmine)
// The order of the rows is the order the code meets them (a later row's globals override an earlier one's).
export const RUNNER_TABLE = {
  vitest: {
    recordPlan: true, skipFn: 'async (ctx) => {', skip: (note) => `ctx.skip(${note})`, throwMessage: 'chai',
    mockObject: 'vi', mockApi: true, globalsModule: 'vitest', mockFn: 'vi.fn()', hoistedCall: 'hoisted', globalObjectNames: true, linksByProperty: true, moduleReset: 'resetModules',
    metaEnv: (reading) => ({ MODE: 'test', DEV: true, PROD: false, SSR: reading.kind !== 'browser', BASE_URL: '/' }),
  },
  jest: {
    interop: true, esmFlag: '--experimental-vm-modules', mockCall: 'jest.mock(', esmMockCall: 'jest.unstable_mockModule(',
    mockObject: 'jest', mockApi: true, globalsModule: '@jest/globals', requireAfterMocks: true, mockFn: 'jest.fn()',
    actualModule: (spec) => `jest.requireActual(${spec})`, virtualMocks: true, globalObjectNames: true, linksByProperty: 'unless-esm-flag',
    defaultCompiler: { files: ['babel.config.js', 'babel.config.cjs', 'babel.config.mjs', 'babel.config.cts', 'babel.config.json', '.babelrc', '.babelrc.js', '.babelrc.cjs', '.babelrc.mjs', '.babelrc.json'], manifestKey: 'babel' },
  },
  'node:test': { skipFn: 'async (t) => {', skip: (note) => `t.skip(${note})`, builtinMock: true, mockFn: 'mock.fn()', plainRunner: true, loader: { bare: false, ts: 'own' },
    freshProcess: { isolationOff: ['--test-isolation=none', '--experimental-test-isolation=none'] } }, // (m-hard-ask, design/module-fresh-process.md)
  qunit: {
    packages: /^qunit$/, scriptWord: /(?<![\w@/-])qunit(?![\w-])/, pageScript: true,
    global: 'QUnit', blocks: { module: 'suite', test: 'test', only: 'test', skip: 'test', todo: 'test' },
    globals: (a, runner) => (runner.modules.qunit ? { QUnit: runner.modules.qunit.default } : {}),
  },
  mocha: {
    packages: /^mocha$/, scriptWord: /(?<![\w@/-])mocha(?![\w-])/, pageScript: true, skipFn: 'async function () {', skip: () => 'this.skip()', plainRunner: true, loader: { bare: false, ts: 'own' },
    globals: (a, runner, { skip }) => ({ context: a.describe, specify: a.it, suite: a.describe, setup: a.beforeEach, teardown: a.afterEach, suiteSetup: a.beforeAll, suiteTeardown: a.afterAll, xit: skip(a.it), xspecify: skip(a.it), xdescribe: skip(a.describe), xcontext: skip(a.describe) }),
  },
  jasmine: {
    packages: /^(?:jasmine|jasmine-core|karma-jasmine)$/, scriptWord: /(?<![\w@/-])jasmine(?![\w-])/, pageScript: true,
    globals: (a, runner, { skip, only }) => ({ fdescribe: only(a.describe), fit: only(a.it), xdescribe: skip(a.describe), xit: skip(a.it), spyOn: (o, m) => a.vi.spyOn(o, m), fail: (m) => { throw new Error(typeof m === 'string' ? m : 'Failed'); }, pending: () => {}, jasmine: { createSpy: (name, impl) => a.vi.fn(impl) } }),
  },
};
// a runner's row by its name, or null (a name the table does not hold, null, undefined)
export const runnerRow = (name) => (typeof name === 'string' && Object.hasOwn(RUNNER_TABLE, name) ? RUNNER_TABLE[name] : null);
// the rows that have a column, [name, row] in the table's order
export const runnersWith = (col) => Object.entries(RUNNER_TABLE).filter(([, r]) => r[col] !== undefined);
// the row whose mock API object is `name` (`vi`, `jest`), or null
export const mockRow = (name) => Object.values(RUNNER_TABLE).find((r) => r.mockObject === name && typeof name === 'string') ?? null;
// whether a runner reads a named import as a property of the module at use, under the run's NODE_OPTIONS
export const linksByProperty = (name, nodeOptions) => { const r = runnerRow(name); if (!r || !r.linksByProperty) return false; return r.linksByProperty === true || !String(nodeOptions ?? '').includes(r.esmFlag.replace(/^--/, '')); };
// The assertion APIs' own names a matcher of a class is read by: `expect.any(C)` (the runners' expect), and node:assert's
// `throws(fn, C)` / `rejects(p, C)` (the class at the second place)
export const ASSERT_API = { expectGlobal: 'expect', classAny: 'any', classSecond: ['throws', 'rejects'] };
// The packages lean models by a model of its own, one row per model (exec/new-tests.mjs makeRunner's PR modules):
//   mockExtended  the runners' mock-object packages, one API (restated from vitest-mock-extended 3.1.0 lib/index.cjs)
export const PACKAGE_MODELS = { mockExtended: ['vitest-mock-extended', 'jest-mock-extended'] };
// The package managers' own script words: a test script that runs another script (`npm run x`, `pnpm run x`, `yarn x`)
//   runWord      the word before the script's name; bareScript: the script's name right after the manager's name
export const PACKAGE_RUN = { npm: { runWord: 'run' }, pnpm: { runWord: 'run' }, yarn: { bareScript: true } };
// the script a package manager command runs (`npm run x` -> x), or null
export function scriptRun(ws) {
  const pm = typeof ws[0] === 'string' && Object.hasOwn(PACKAGE_RUN, ws[0]) ? PACKAGE_RUN[ws[0]] : null;
  if (!pm) return null;
  if (pm.runWord) return ws[1] === pm.runWord ? ws[2] : null;
  return pm.bareScript && ws[1] && !ws[1].startsWith('-') ? ws[1] : null;
}
