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
// The order of the rows is the order the code meets them (a later row's globals override an earlier one's).
export const RUNNER_TABLE = {
  vitest: { recordPlan: true, skipFn: 'async (ctx) => {', skip: (note) => `ctx.skip(${note})`, throwMessage: 'chai' },
  jest: { interop: true, esmFlag: '--experimental-vm-modules', mockCall: 'jest.mock(', esmMockCall: 'jest.unstable_mockModule(' },
  'node:test': { skipFn: 'async (t) => {', skip: (note) => `t.skip(${note})` },
  qunit: {
    packages: /^qunit$/, scriptWord: /(?<![\w@/-])qunit(?![\w-])/, pageScript: true,
    global: 'QUnit', blocks: { module: 'suite', test: 'test', only: 'test', skip: 'test', todo: 'test' },
    globals: (a, runner) => (runner.modules.qunit ? { QUnit: runner.modules.qunit.default } : {}),
  },
  mocha: {
    packages: /^mocha$/, scriptWord: /(?<![\w@/-])mocha(?![\w-])/, pageScript: true, skipFn: 'async function () {', skip: () => 'this.skip()',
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
