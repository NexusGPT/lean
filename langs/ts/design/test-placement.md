# A written test is placed where the package's own runner selects a test (m-hard-ask, 18 Nov)

Why: a runner runs a test file only when its own selection names it. lean put each test beside its unit. Where the
package's runner selects tests elsewhere, the runner found none. 14 written react tests in 3 pull requests
(facebook__react#35204, #35214, #36921) ended "No tests found, exiting with code 1": their package's jest projects ignore
`fixtures`. The cause is general: the same failure comes from a vitest include that selects only `tests/**`, a mocha
spec pattern, or node:test's file names.

The rule: one selection reading per runner row (exec/environment.mjs SELECTION, testSelection), each from the
repository's own config and test command:

| runner | a file is selected when |
|---|---|
| jest | it is inside a project's roots (default rootDir), matches its testMatch globs (default jest's two, extglobs read) or its testRegex, and none of its testPathIgnorePatterns (default /node_modules/); `projects` names config files, folders or inline objects |
| vitest | it is under `dir` (default the root), matches an include glob (default `**/*.{test,spec}.?(c|m)[jt]s?(x)`) and no exclude glob, and contains a filter the test command hands vitest; a workspace or `projects` list: the project that holds the file |
| mocha | its spec names it (the `.mocharc.*` config's, found in mocha's own order, else the test command's operands, else `./test`): a glob's match, or a folder's file of its extensions (that folder only unless recursive), and no ignore glob names it |
| node:test | the test command's file or glob operands name it, else Node's default names (`*.test.*`, `*-test.*`, `*_test.*`, `test-*.*`, `test.*`, a `test/` folder's files) outside node_modules; a package with no node:test command has no row |

The same three outcomes for every runner (exec/new-test.mjs placeOf, placedRecord):

- the place lean took (beside the unit, or its `__tests__`) stays when the selection names it;
- else the test goes to the nearest folder that holds a test the selection names (the longest shared path, then the
  shallower), with that test's extension and the first of lean's names the selection names there (`.lean.test`,
  `.lean-test`, `.lean.spec`, ...); its import of the unit is written from there and its other relative specifiers are
  rebased at the record; lean's runner model checks it under the environment of that place;
- with no such folder, no test, and the unit's coverage names the reason.

A selection lean cannot read (a config function, a value computed at run time, a YAML mocharc) keeps the place, and the
record names why (`placement.kept`). A moved test names its move (`placement.moved`). A runner with no row keeps
today's place. The run's snapshot holds the runners' data configs the reading needs (`.mocharc.json`/`.jsonc`/`.yaml`/
`.yml`, `jest.config.json`; ci/supervise.mjs).

Switch: LEAN_BREAK=test-placement. Test: tests/test-placement.mjs, one fixture per row, each with an added unit outside
its runner's selection. The real runner then runs the package's own selection: jest and vitest from stored installs,
node:test as node itself. No mocha install is stored on machine 1, so mocha's real run is not done. A fifth fixture holds a
vitest config written as a function: its place is kept, with the reason. Red on 827054ee53 (jest only): vitest, mocha
and node:test placed beside the unit, and the real runners ran 1 of the 4 cases. Green: each runner runs 4 of 4.

The tool count's new entries (the four SELECTION rows, the .git folder of vitest's default exclude) are declared in
toolcount-declared.json.

Follow-up (the lead's read): the module test names a refused place in the unit's coverage, as the unit writer does,
instead of writing nothing. A record finds its place by the unit's folder (its candidate's) and the test's file name
(`placings`), set by placeOf and read by withAbsent, so another unit placed in between cannot lend it its place.


## By path (m-go-kinds, 18 Nov, selection-by-path)

Why: on the odd half (lean a3b6ff497c, /root/fast/l17rec/b) the writer stopped on 75 units with "the package's runner would
find no test". For vitest, mocha and node:test that refusal was stricter than the runner: the checker runs a proposed test
by path (vitest: a config that imports the package's own and includes the one file; mocha and node:test: the file as an
operand), under the package's own environment, transforms, setup and aliases. jest is the exception: its run by path keeps
only the paths its selection names (@jest/core 29.7.0 SearchSource findTestsByPaths), which is the "No tests found" above.

The rule: a selection reading says `byPath` when its runner's run can name one file and keep the package's config (vitest,
mocha, node:test; not jest). Where no folder of selected tests takes a lean test, such a runner's test stays at lean's
place, and the record says so (`placement.outside`): the test ran under the repository's own config, but it is not a test
the repository would collect. jest keeps the refusal. The knowledge is in the rows' readings alone (no new constant).

Switch: LEAN_BREAK=selection-by-path. Test: tests/test-selection-by-path.mjs (vitest with an include of `*.eval.mjs`,
node:test whose command names built output, jest with a testRegex): lean's own run, then the by-path run of the stored
vitest install and of node. Red on a3b6ff497c: 5 of 6 checks failed (each refused); green: 8 of 8.

## What the test command hands the runner (m-go-kinds, 18 Nov)

Three readings, each a general rule; facts in /root/da-lanes/m-go-kinds/writer/FACTS.md.

1. A wrapper's selection (LEAN_BREAK=wrapper-selection). A test script that runs `node <wrapper>` (a file whose text
   names the runner) hands the runner the wrapper's selection, not the manifest's own key (react's key selects one file
   that says "run the tests with the test script"). The one config file the wrapper's text names is read. A wrapper
   whose text names none, or several (one picked at run time), gives no reading: "selection not read: ...". Unknown
   never refuses: the test stays at lean's place, and the runner's own run decides. A refusal needs a selection lean
   read in full that leaves the place out.
2. Launchers (LAUNCHERS, LEAN_BREAK=runner-launchers). One row per launcher the 447's manifests name that starts one of
   the runners: `react-scripts test` (jest, with Create React App's base config of roots `<rootDir>/src` and its two
   testMatch globs, which the manifest's `jest` key extends; taken from its documentation, no install stored),
   `borp` (node:test, its `-p` patterns the operands; with no pattern, "selection not read"), `ts-mocha` (mocha, its
   positional specs). Counted in launchers.out: 7, 18 and 1 commands. Not rows: playwright test, tap and tui-test (their
   own runners), vscode-test (mocha inside an editor host), a repository's own tool.
3. The root of a selection (LEAN_BREAK=selection-root). Where each runner roots its patterns, by its own rule:

| runner | patterns rooted at | lean before |
|---|---|---|
| jest | rootDir: the config file's folder (the package.json's for its key), or the config's rootDir | the same |
| vitest | root: the folder the command runs in (process.cwd()), or the config's root; a project at its own config's folder | the config file's folder: fixed |
| mocha | the folder the command runs in | the same |
| node:test | the folder the command runs in | the same |

   The vitest fixture runs the real vitest with its config in test/ from the package folder: it selects src/**.

Test: tests/test-selection-reading.mjs (a wrapper naming one jest config; one naming two; react-scripts; borp; a vitest
config in a sub-folder), lean's own run, and the real runner where one is stored (jest through the wrapper, node --test
over borp's pattern, vitest). Red on a1f93ce74a: 8 of 8 failed; green 9 of 9; --break 8 of 8 failed.
