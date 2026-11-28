# script-runtime-global: a script for another runtime gets a test that states its global and asserts its console line

Lane h28-newfile, on lane/lead-c77-held-refs (28011bf93a). Test `tests/script-runtime-global.mjs`, fixture
`tests/fixtures/script-runtime-global/` (the script, and `planted/` the same script with its console line removed).

## What was read

The stored hard-set run h108f76, case cline__cline#14303~h1. The unit `compressRemoteHelper` belongs to a build script
written for another runtime: the file exports nothing, imports `$` from a package the checkout lacks, reads a global that
runtime sets (`Bun.which("upx")`, which no scope declares: the compiler's TS2867, "Cannot find name 'Bun'"), reads
`process.env.CI`, writes a `console.warn` line, and its top level ends `main().catch((error) => { console.error(error);
process.exitCode = 1; })`, `main` an arrow function whose body calls the package. The planted edit removes the console
line. The record:

- the writer's stop: "30 call(s), 30 of them asking lean's world, none a test can restate: ... the unit's reach: a top-level
  statement names a package binding";
- the draws: 30 of 30 threw `ReferenceError: Bun is not defined` before the unit's second statement.

## Bounded to a script's cases (the lead, 28 Nov)

Rule 4 (`output-asserted`) acts on a script's cases only. The whole suite on the joined tree read two pair checks
red with the rule on every unit (`new_unit_test_console_at_load`, `new_unit_test_runner_surface`; both pass with
the switch off). In the first, the file keeps a console method as a value at load and the unit calls that value:
the test loads the file once at its top, so a mock a case defines afterwards is never the function called, the
case's call count fails, and lean's own check reads the case as reaching the world (passed 0 of 2, world 2). A
script's case imports the script afresh under its stubs, so its mock is always the function called.

## The rules

1. **A free name a call meets is held from the load on** (`held-free-at-run`, exec/new-unit.mjs `heldFreeOf`,
   `runFreeHeld`). The loader answers a free name (a bridge name: freeNameAnswered) only when the module's own evaluation
   throws its ReferenceError. A name read in a function body the load does not run, or one whose error the program
   catches at load (`main().catch`), threw at every call instead. Now a draw whose call threw that ReferenceError adds
   the name. Every later load of the unit's child sets it before the module evaluates: the draws, a script's body runs,
   the writer's re-observations and the mutants. It is set as the load sets one (hostGlobal: `global:<name>`, kept in
   heldGlobals, so the written test's preamble states it), and the same input is drawn again. At most FREE_PASSES names
   are held per unit. The pair path already does the same for a name both versions read (design/search-free-globals.md).
   **Only a runtime's global is held** (`held-free-typo-guard`, exec/new-unit.mjs `runtimeGlobal`). A misspelt global
   is a bridge name too, and new code has no parent to agree on the name. So the name must be one the vendored
   compiler, checking the bare name with no lib and no types, reports in the "Cannot find name 'X'. Do you need to
   install type definitions for ...?" family (2580, 2581, 2582, 2591, 2592, 2593, 2867, 2868, read off its table).
   - Measured: Bun 2868, process 2591, describe 2593 are held; Bumm, Deno, chrome, jQuery, `__DEV__` (2304) are not.
   - A name not held keeps its ReferenceError and the coverage that names the global.
   - A global only a project's own declaration file declares is not held at run. The load's own retry answers it at
     load, as before.
2. **A function-valued constant is not tainted by its body** (`function-constant-body`, exec/new-unit.mjs graphWorld
   `initMentions`). graphWorld taints a module constant whose initialiser names a package binding, because it may hold a
   world value read later without a trap. A function's body runs when it is called, as a function declaration's does,
   and graphWorld already leaves declarations untainted. An initialiser that is an arrow function or a function
   expression (through parentheses, `as`, `satisfies`, `!`) taints nothing. When its body calls the package at load, the
   call is a trap and a load request: loadReads judges it.
3. **A member called of a held free global is stubbed on a stand-in object** (`held-global-members`, exec/new-test.mjs
   `surfaceOf` and the stub writer). `call global:G.m` with G a bridge name was "a global read as a value". Now it is the
   member surface `{ kind: 'member', global: G, member: m, held: true }`.
   - The case defines `globalThis.G` as a plain object for its run, and puts the old descriptor back however the case
     ends.
   - The object holds only the members the case called, each a mock with lean's answers in call order. The stand-in
     answers only what the code asked: a member the case did not call is absent.
   - Only a call, and only a bridge name: a platform or host object stays the runner's own.
4. **A console line the case wrote is asserted** (`output-asserted`, exec/new-test.mjs `worldOf`, `keyOf` and the stub
   writer). Lane w9bg let a console call print unasserted, so a dropped `console.warn(...)` survived every written test.
   Now, where the runner has mocks (vitest, jest), each console call of the case (answered with nothing) is a request of
   kind `output`. The test defines the console method as a mock for the case and puts the descriptor back after. The
   calls are asserted as every stub's are (callsOf). The method is defined, not spied: the runner model's `spyOn`
   assigns, and lean's console (a fake of the world, fake.mjs `set` trap) keeps its own member under an assignment, so a
   spy was never called there. This was measured: re-observation dropped 6 of 7 cases. A defined member is the fake's
   own from then on (fake.mjs defineProperty trap). node:test and mocha keep the line unasserted.

6. **A script's test lets the body settle before it asserts** (the code comments' rule 6; rule 5 is the typo guard under rule 1) (`script-body-settle`, exec/new-test.mjs, the script
   case, `SCRIPT_SETTLE_TURNS`). A script's top level often starts its work without awaiting it (`main().catch(...)`).
   The module's evaluation ends at `main`'s first await, and the rest of the body runs on later turns.
   - lean's body run waits until the body settles, so a case holds every request the body made.
   - The written test awaited only `import('./script')`, and its assertions ran while the body was still between its
     awaits.
   - Measured on tests/fixtures/script-runtime-global/settle.ts: the runner model's run read the global after the
     test's own `finally` had put it back (`define module:console.warn; delete module:console.warn; get
     global:Bun.which`). Re-observation dropped 19 of 20 cases.
   - Now, after the import of a script that completes, the test drains the microtask queue for SCRIPT_SETTLE_TURNS
     turns. Every request of a case is a stub that answers at once, so the rest of the body runs in microtasks. A
     microtask drain needs no timer, so it holds under fake timers too.

Soundness: no process-spawning call runs. The package's `$` is lean's handle and, in the test, the package's mock. The
global's stand-in holds nothing the case did not ask.

## What was measured (stand-in, `node check.mjs --candidate tests/fixtures/script-runtime-global/build-bin.ts --unit pack --n 30 --no-project --json`)

| rules on | result |
|---|---|
| none (base 28011bf93a) | no test; 30 of 30 draws threw `Bun is not defined`; stop "a top-level statement names a package binding" |
| 1 | draws: 7 threw, 23 returned; 6 of 6 statements reached; no test (same stop) |
| 1, 2 | no test: `call global:Bun.which: a global read as a value`; `set module:process.exitCode` |
| 1, 2, 3 | a test (1 case, 5 of 6 statements); the console line printed unasserted, so its removal is not confirmed |
| 1-4 | a test (1 case, 5 of 6 statements, 10 of 11 mutants killed); `console.warn` asserted with its text; its removal killed, confirmed; re-observed 1 of 1 kept |

`tests/script-runtime-global.mjs` (rules 1-4, commit 8e826f632f): 9 checks, green with the rules. It is red under
`--break` (9 failed) and under each switch alone: held-free-at-run 8 failed, function-constant-body 8,
held-global-members 7, output-asserted 3. The planted copy's written test asserts no console line, so it differs from
the script's. A tenth check (typo.ts, an exported unit reading a misspelt global) is red under held-free-typo-guard
alone. Its figures are in the commit that adds it.

Rule 6, measured (`check.mjs --candidate tests/fixtures/script-runtime-global/settle.ts --unit shrink --n 30`):

| | statements | re-observed / dropped | mutants killed |
|---|---|---|---|
| with the rule | 4 of 4 | 1 / 0 | 8 of 8 |
| LEAN_BREAK=script-body-settle | 1 of 4 | 20 / 19 | 6 of 8 |

On a wider stand-in in the case's own shape (my text: an environment-or-`rustc` target, a `.cwd` chain, a helper
module reading the environment, two helpers, the catch writing `process.exitCode`), all rules on, the result went from
no test to a test with 1 case, 5 of 6 statements and 10 of 11 mutants killed. The console line's removal is killed and
confirmed.

## Limits

- A case whose body sets `process.exitCode` (the script's catch) stays refused: `set module:process.exitCode` is a
  request no stub answers.
- A held global's member read as a value (`Bun.version`) is refused as before. So is a member of a member
  (`Bun.file(p).text()`: `global:Bun.file()#1.text`).
- A console line is asserted by its arguments where they print as values (callsOf). A line that prints a handle is
  counted, not compared.
