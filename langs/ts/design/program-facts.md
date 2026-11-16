# Program facts lean answered as the world (lane m-hard-ask)

Three rules, each under its own switch, none needing real installed packages. Each states what is true of the program
or of the runner, not a list of names.

## The program-state rule (LEAN_BREAK=global-program-state)

A property of the global object that the program's own code assigns (a loaded program file holds `<expr>.NAME = …` or
`<expr>['NAME'] = …`) and the runtime does not define is program state, not the host's: it reads undefined until the
program writes it, then what was written. One model of globals for both paths (exec/bridge.mjs bridgeGlobal); before, such
a name was a bridge name, present as lean's handle on about three draws in four.
Real case: cline#14224 sdk/packages/shared/src/runtime/cline-client-identity.ts, getClineClientIdentity: with the rule a
written test `expect(getClineClientIdentity()).toStrictEqual(undefined)` that passes lean's model; without it the
refusal "expected {"$fake":"global:__clineClientIdentity"} to strictly equal {"$undefined":true}".
tests/global-program-state.mjs (the new unit's test, and the pair whose sides differ from the first draw).

## The handed-function rule (LEAN_BREAK=handed-function-binding)

A module binding whose value is a function or a class, read as a value (put into an object, passed along:
`randomId: randomUUID`), is no read without a trap: the read hands the module's own callable over, and each call or
construction of it is trapped where it happens. The binding's declared type decides; for a core module whose type the
program does not read, the runtime's own value (typeof function). exec/new-unit.mjs unitWalk.
tests/handed-function-binding.mjs.

## The load-time environment rule (LEAN_BREAK=env-unset-at-load)

On the new-unit path, a variable neither the repository's test configuration (its setup files, its config's env, its
test script's prefix) nor lean's run defines, read while a module loads, is unset in the runner: it reads undefined, and
that read is no stop; one the configuration defines reads as configured (exec/fakes/process.mjs). A read inside a call
stays an input the test may set (vi.stubEnv), drawn as before; the pair path draws as before. The written test names each
such variable: "// ran with NAME unset, as the repository's test configuration leaves it", and the proposed-test
record lists them (envUnset).
What it gives up: lean no longer draws values for such a variable, so a difference that only shows under a set variable
at load is not searched. Counted on the stored new-unit rows (units whose world rows name `process` at load, an upper
bound): even half b6-a-full 320 of 3,039 units in 107 files; odd half b6-b-full 423 of 2,576 units in 104 files. The one
file it opens today: gemini-cli#28015 tools/caretaker-agent/cloudrun/ingestion-service/server.ts, whose module throws at
load on an unset variable ("Missing required environment variable: PROJECT_ID"), as it would in the runner.
tests/new-unit-env.mjs. tests/new-unit-test.mjs: five rows whose script or module constants restate drawn values read at
load (new-test-script, new-test-output, new-test-through-order, w9do-load-answers, the byte-equal row) run with this
switch off, their expectation unchanged.
