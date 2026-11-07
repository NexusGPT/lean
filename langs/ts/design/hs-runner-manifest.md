# hs-runner-manifest: the runner a repository runs a new unit's test with, and node:test's module mocks

## The gap

`runnerOf` (exec/new-test.mjs) read the runner of a new unit's test from the unit's ancestor manifests only, and wrote
vitest when none named one. A repository may run a folder from a manifest that is no ancestor: a tooling package whose
test script names the folder by a path or a glob (`"test": "node --test --experimental-test-module-mocks
../../scripts/telemetry/*.test.mjs"`). Lean then wrote a vitest test the repository never runs, which the checker ran with
`npx vitest run` where vitest is not installed (exit 127). And had the runner been read as node:test, the writer would have
refused every package stub, every stub that runs a handed function and every fake clock, as node:test has none of those
"by default", though under `--experimental-test-module-mocks` it has `mock.module`, and `mock.fn` and `mock.timers`
always.

A third gap stood in the way on the measured unit: a member of the output read as a value (`log = console.log`, a default
parameter the unit never calls on that input) refused the case as "a handle of the package held as a value", though an
output call through the same member is the runner's own console (isOutput).

## The rules

1. **The repository's run of a file** (exec/environment.mjs `commandOf`, `namesFile`, `namingRun`, `siblingRun`, `ownRun`;
   exec/new-test.mjs `runnerOf`). With no ancestor naming a runner, every manifest of the repository is read (the
   nearest folder holding `.git` or a workspace root: pnpm-workspace.yaml, lerna.json, a manifest's `workspaces`; every
   package.json under it, node_modules never, once per process): each command of its test scripts (`test`, `test:*`,
   and the scripts they run by `npm run x`), word by word: the runner's word, the environment assignments before it
   (NODE_OPTIONS' words are flags too), each flag with a known option's value, each operand; `cd x &&` moves the folder.
   An operand names the test lean writes when it is that file, a folder holding it whose runner's default pattern names
   it, or a glob that matches it, read from the command's folder. The nearest such manifest is the run; with none, a test
   beside the unit (`<name>.test.*`, `<name>.spec.*`, in its folder or `__tests__`) that imports a runner names it (its
   module mocks when it calls `mock.module`). An ancestor's `node --test` keeps its command's flags too. The proposed
   test's record carries the run: `command` (the runner's words and flags, the test as the operand), `cwd`, and `run`
   (`via`, `manifest`, `script`, `stated`, `flags`, `mocks`), paths relative to the record's `dir`.
   LEAN_BREAK=hs-runner-manifest-names: the ancestors alone, as before.
2. **node:test's module mocks** (exec/new-test.mjs `moduleMocks`, worldOf/loadsOf/stubsOf `mocks`, handleStub `node`,
   callsOf, testText; exec/new-tests.mjs `nodeMock`, selection). When the run's flags hold
   `--experimental-test-module-mocks` and the test is an ES module (`.mjs`/`.mts`, or a package of `type: module`), the
   writer stubs a package as a const of `mock.fn()` members registered with `mock.module(spec, { namedExports,
   defaultExport })` before the unit is imported (`const { unit } = await import(...)`, after the mocks); a package
   stubbed at load is the same handle stub, its default an object (node:test defines a CommonJS module's named exports,
   a builtin's, onto its default, which must be an object); a mock's answers are set in call order (`inTurn`:
   `mockImplementationOnce(impl, n + k)`, since node:test's own default index is the current count, which a second answer
   set before any call overwrites), a stub that runs the function it is handed is that answer's implementation, its calls
   are asserted through `.mock.callCount()` and `.mock.calls[k].arguments`, the mocks are reset after each case, and a
   fixed clock read through `new Date` is `mock.timers.enable({ apis: ['Date'], now })`. Lean's runner model runs that
   dialect for the self-check: `mock.fn`, `mock.module` (linked as the loader links the next import of the specifier;
   Node's own refusal of a builtin's named exports on a default that is no object), `mock.timers` on Date, and the
   selection reads a top-level `await import` of the unit as its import. LEAN_BREAK=hs-runner-manifest-mocks: refused
   as before.
3. **A held output member** (exec/new-test.mjs `heldOutput`). A `get` of an output member (`module:console.log` and
   the other OUTPUT members) answered with lean's handle is the runner's console in the test, as the call is: no stub,
   no refusal. LEAN_BREAK=hs-runner-manifest-output-held: refused as before.

Nothing names a repository, a package or a unit: the manifest's shape (a test script, a command, an operand, a flag) and
the runner's documented API are what is read.

## The pair

`tests/pairs/new_unit_test_runner_manifest` (candidateOnly): a workspace (pnpm-workspace.yaml) whose root runs `turbo
run test`, a tooling package `tools/` whose test runs `node --test --experimental-test-module-mocks ./*.test.mjs
../lib/sink/*.test.mjs`, and two units in `lib/sink/`:

- `logLine` (node:fs's mkdirSync and appendFileSync, `new Date().toISOString()`): a proposed test in node:test with
  `mock.module("node:fs", ...)` and `mock.timers`, its record `command: node --test --experimental-test-module-mocks
  ../lib/sink/sink.logLine.lean.test.mjs`, `cwd: tools`, self-check passed. The same text passes under Node 24's own
  `node --test --experimental-test-module-mocks` from `tools/` (2 of 2).
- `report({ items, log = console.log })`, typed from its call site without `log`: a proposed test whose empty-items case
  reads the default and never calls it.

States: with the rules 4/4; LEAN_BREAK=hs-runner-manifest-names 3/4 (logLine is vitest, no command);
LEAN_BREAK=hs-runner-manifest-mocks 3/4 (logLine refused: "a package stub needs the runner's module mock");
LEAN_BREAK=hs-runner-manifest-output-held 3/4 (report 3 of 4 statements, below the bar); on the base 6b256ea33a 2/4.

## Measured

n8n#41990~h2 and ~h3 (unit startSink, scripts/telemetry/sink.mjs), the writer path (NEW) on the hour run's checkout:

| id | base 6b256ea33a | with the rules |
|---|---|---|
| ~h2 | no test: 22 of 31 statements, lines 133-134 missed (the OPTIONS inputs refused on `get module:console.log`), vitest dialect | proposed test, node:test with mock.module: 5 cases, 24 of 31 reached, none missed, 24/24 mutants killed, self-check 5/5; `node --test --experimental-test-module-mocks` from `.github/scripts`: 5/5 on the mutant, 3/5 on the PR head |
| ~h3 | the same | proposed test: 25 of 32, 24/24 mutants, self-check 5/5; the real runner: 5/5 on the mutant, 3/5 on the PR head |

The checker renders a proposed test once the repository's runner passes it; its planner must run the record's `command`
in its `cwd` (the sibling checker lane's half).

The bench (`only-hs-runner-manifest-27edb592da-da08ee907c3f-1`, checker 08ee907c3f): both rows now hold startSink's
proposed test in node:test (`runner`, `dialect`, `command`, `cwd: .github/scripts` on lean's record; h2 24/31 and 24/24
killed, h3 25/32 and 22/22), neither int11 nor w9ez had one; the checker still runs `npx vitest run` at the root (exit
127), so 0 hits gained and 0 lost. The checker lane da-runner-manifest (d3f618dd2b) plans the record's command in its cwd.
