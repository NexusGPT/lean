# command-wrappers: the runner's settings set before a wrapper (m-hard-ask, 23 Nov)

## The fault

A package's test script `NODE_OPTIONS=--experimental-vm-modules c8 jest --runInBand` runs jest as an ES-module runner: the
assignment is the environment of the whole line, and the coverage wrapper `c8` starts jest under it. exec/environment.mjs
commandOf read only the assignments directly before the runner's word, so jest read as a runner without
`--experimental-vm-modules` (jestModuleKind "the jest command runs no --experimental-vm-modules"), and the written test took
the CommonJS form (`jest.mock`, `require`). In the real runner: "ReferenceError: require is not defined" before any case.
The stored records hold 3 such files in 3 pull requests of one repository (out/form/runfail-all.txt of the helper).

## The rule (exec/environment.mjs commandEnv, COMMAND_WRAPPERS)

- The words before the runner's command word are read forward: an environment assignment is the runner's (the nearest
  wins); a word of the counted table `COMMAND_WRAPPERS` (a wrapper that starts the next command: coverage wrappers, an
  environment setter) is read through with its own options (`valueFlags`: an option whose value is no command word).
- A word that is neither, standing after an assignment, is not read through. Only where an assignment before it holds,
  in its value, the flag the runner's row reads for the module kind (runner-table `esmFlag`) does the command carry
  `unread` (the word and the names set before it): lean knows a setting that decides the form stands there and cannot
  tell whether it reaches the runner. Any other assignment before an unknown word (a time zone, an environment name, a
  memory option) leaves the command read as before this change, word for word (the lead's word of 23 Nov: the first
  form gave `unread` for every such script and lost tests that pass). jestModuleKind then gives
  `unread` (unless the runner's own words already carry the flag), jestTestForm no form, and the writer writes no jest test
  in a guessed form: the reason names the word ("the script <name> sets <names> before '<word>', a command lean does not
  read through, ..."), in the writer's refusal, the module test's coverage record and the observed test's refusal.
- A script with no assignment before an unknown word is read as before, word for word.

## Not covered

A CommonJS unit under node's own test runner (lean writes an ES import in a `.js` test file of a `type: commonjs`
package; the host runner: "Cannot use import statement outside a module"; lean's own runner model passes it): a known
fault, held by the lead's word (no count on the records).

Switch: LEAN_BREAK=command-wrappers. Test: tests/command-wrappers.mjs (8 checks; 5 fail under --break).
