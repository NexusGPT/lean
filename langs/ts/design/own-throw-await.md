# own-throw-await: a top-level await that rejects on both sides never loads (m-loadfail, 2026-11-23)

## What was wrong
A module whose top level throws, with no call into lean's world before the throw, is the program's own throw and never loads
(own-throw-load, design/w9ep-fake-fidelity.md): the unit's row is ASK, "load failed on both sides". The same module with a
top-level `await` that rejects got a found difference instead, for two reasons:

1. loadInner compiled the emitted CommonJS text and took the compile's own syntax error ("await is only valid ...") as the
   sign of a top-level await. The emit writes `await (f(...))` and `await f(x)`: in a script that is a CALL of a function
   named `await`, which compiles. The free name `await` was then answered by lean's world, and the statement was no await.
2. Where the module did compile as an async body (module-await, lane w9o), a rejection was kept on the module
   (`module.lateError`) and read by nobody: the unit ran, and its change was a WITNESS. Lane A's doubles reading and the
   theorem's counterexample then replayed their input through lane B's runner with the same load, so pr.mjs's row was a
   WITNESS with lane B's ASK beside it.

## The rule
- exec/run.mjs sourceAwaitsAtTop: the SOURCE (read as an ES module) awaits outside every function (an `await`, a `for await`):
  the module is compiled as an async body at once. LEAN_BREAK=await-source: the compile's syntax error decides, as before.
- exec/run.mjs loadInner: the rejection of that body, with no call into lean's world since the evaluation began
  (env.worldOpCount unchanged, as for a throw), is kept on the environment (env.lateOwnThrow: message, error), for the unit's own
  module only. exec/run.mjs lateOwnThrowOf(envs): the message when every side rejected with the same one, else null.
  LEAN_BREAK=own-throw-load-await: none of it, the rejection stays on the module.
- mountSides: lateOwnThrowOf after both loads settled: harnessAsk "load failed on both sides: <message>" (the form of the
  top-level throw). One side alone, or another message on each side: unchanged (the answer by the rules of own-throw-load).
- solve/fp.mjs replay and solve/counterexample.mjs replayInput: both loads first, then lateOwnThrowOf: the replay did not run.
- observeModule (the module unit): a late own rejection is the side's outcome (`threw`) and the module has no export or
  binding to read, as after a top-level throw. A rejection on one side alone is then a difference of the outcomes (found, as for a
  top-level throw on one side; before, PASS-bounded).
- After a call into lean's world (process.cwd() first) nothing changes: rule 6 of w9ep.

## Not covered
- A named import a local module lacks: Node's linker throws, the runners of the repositories (vitest, jest) read `undefined`
  (design/absent-export.md): runner-dependent, left as it is.
- Other readers that load a pair's sides (exec/programs.mjs, exec/program.mjs, exec/finite.mjs, exec/replay-args.mjs,
  exec/react-trace.mjs, conformance/node-side.mjs) do not ask lateOwnThrowOf. Not measured.

## Checks
tests/own-throw-await.mjs (15 checks; --break and --break-source red), pairs world_load_await_{reject,after_world,one_side,
other_reason,ok,local_fn,diff_stmt}, break names in tests/break.mjs, file in tests/suite-files.mjs.
