# load-builtin-answers: a builtin value call at load, restated by the written test (m-merge-lean, 2026-11-22)

## What was missing
A new unit whose module reads a node builtin for a value while it loads (`const HOME = homedir()`, `const ROOT =
process.cwd()`) got no written test. The load stubs (lane m-world-restate, w9do-load-answers) restate the environment's
variables, a platform object's member and the clock at load. A builtin's call answered by lean's behavioural model
closed them ("the load stubs are closed by: call module:node:os.homedir"), and the constant made from it read as a
world value ("a builtin module binding `HOME` is read without a trap"). In the new-code group of the 276 pull requests
(out/st in the lane's folder) at most 5 files in 3 repositories close on such a builtin (an upper bound: the closers
named after "closed by"); 2 of them close on a standard stream, which this repair does not restate.

## The rule
- exec/load-builtins.mjs LOAD_BUILTIN_VALUES, a counted table: the builtin value calls that are pure reads of the host
  (no write, no network, no process started): the home, temporary and working folders, the host's name, platform,
  type, architecture, release and byte order. The deciding code names no builtin.
- exec/fake.mjs: a pure model's call made while the module loads is kept with its answer (env.loadAnswers, op 'call').
- exec/new-unit.mjs loadAsk: a call of the table, each of whose calls at load has its model's plain value, is an
  answer (kind 'builtin', its values in order), not a closer; the member's read before its call is no question. The
  initialiser that calls it is closed (restatedBuiltinCall), and a constant made from it is a restated read
  (builtinCallOf, taintedNames RESTATED), as a platform member's read is.
- exec/new-test.mjs stubsOf: in the load preamble (set before the test imports the unit, put back once it has), the
  builtin's member answers the recorded values, one a call in order; a call past them throws ("... this call is not one
  of them"). For a builtin module the ES-module bindings are synced (node:module syncBuiltinESMExports); a host global's
  member (`process.cwd`) is set on the global's own object. This is the preamble form of the load answers (as for an
  environment variable or a platform member), not a module mock: it holds for every runner row with a load preamble.
- LEAN_BREAK=load-builtin-answers: none of it, as before.

## Checks
- Pair new_unit_load_builtin: the written test passes (red on 9690d4aa67: no test, the load stubs closed).
- tests/load-builtin-answers.mjs (6 checks): the home folder and the working folder restated, the test asserting a value
  built from them, the writer's planted mutants killed; a call outside the table (the cores) closes as before; a load
  value the unit never reads is not restated; one call more than recorded throws. Its --break is red.
