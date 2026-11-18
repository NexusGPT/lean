# A written jest test is placed where the package's own jest projects select a test (m-hard-ask, 18 Nov)

Why: 14 written tests in 3 pull requests ran no case: jest said "No tests found, exiting with code 1" (m-merge-lean's
families2-cmp.tsv). lean put each test beside its unit, under a folder every jest project of the package ignores (react's
compiler package: `testPathIgnorePatterns: ['fixtures', ...]`).

The rule (exec/environment.mjs jestSelection, exec/new-test.mjs placeOf):

- jest runs a file only when one of its projects selects it: inside the project's roots (default its rootDir), matching
  its testMatch globs (default jest's two) or its testRegex, and matching none of its testPathIgnorePatterns (default
  `/node_modules/`), each read against the file's absolute path. `projects` names config files, folders or inline
  objects; each config is read as a value (the environment reader's static evaluation).
- The place lean took (beside the unit, or its `__tests__`) stays when it is selected.
- Else the test goes to the nearest folder that holds a test the projects select (the longest shared path with the unit,
  then the shallower), with that test's extension and the first of lean's names the projects select there
  (`<file>.<unit>.lean.test`, `.lean-test`, `.lean.spec`, ...). Its import of the unit is written from there. Its other
  relative specifiers (module mocks, helper imports), written from the unit's folder, are rebased at the record.
  lean's runner model runs the test under the environment of that place (readsAs).
- With no such folder, no test: the unit's coverage names the reason.
- A selection lean cannot read (a config function, a value computed at run time) keeps the place; the record names why
  (`placement.kept`). A moved test names its move (`placement.moved`).

Only jest for now. Its selection is explicit in its config and the measured family is jest's. vitest's
include/exclude and mocha's spec pattern are read the same way in principle, but no written test of theirs was measured
ending in "No tests found".

Switch: LEAN_BREAK=test-placement. Test: tests/test-placement.mjs. It runs pr.mjs on a fixture whose jest config
ignores `fixtures`, with an added unit under src/fixtures/. On 706a917933 a real jest says "No tests found" (3 of 4 checks
fail); with this change the test is placed in src/__tests__/, and a real jest runs it and passes 3 of 3.
