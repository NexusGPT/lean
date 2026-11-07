# hs-http-server: a server the unit creates, and the test that restates it (2026-11-07)

## The gap

`node:http`, `node:https` and `node:net` had no model (exec/fakes/index.mjs MODULES), so a unit's
`http.createServer(handler)` was the generic proxy's call (fake.mjs `request`). The proxy ran the handler once at the call
on two handles (lane hs-newcode-callbacks) and answered `createServer()#1` from the varied menu (fake.mjs `answer`:
undefined, null, `[]`, a handle, ...). The common shape of a unit that starts a server,
`await new Promise((resolve) => server.listen(port, host, resolve))`, then threw (a member read of a dead value) or, on a
handle answer, never settled (the handle's `listen` calls nothing back). Inside the handler, `res.writeHead(204).end()`
threw, because `writeHead` answered a varied value. So no statement past `listen` was ever completed, and the test lean
writes stayed below the bar (n8n#41990 `startSink`: 17 of 31 statements; this lane's pair: 5 of 10).

Where the writer stopped, once a server was answered (each step found on the pair and on startSink, in this order):
1. a call answered with a handle the case already restates (the response's `setHeader` answers the response): "the
   world answered a value no test restates";
2. a mock answer naming its own literal (`input_res.setHeader` answering `input_res`): a `const` read in its own
   initializer;
3. the module stub of a package stubbed at load (`handleStub`) gave the unit's default import (`import http from
   'node:http'`, then `http.createServer`) a bare handle, so the call never met the `createServer` mock;
4. the unit returns the server: "a call whose arguments or outcome hold a value of lean's world";
5. the unit writes members on the server (`server.stop = () => ...`): "set ...: a request no stub answers by itself";
6. lean drives those functions, and the test reaches none of them (`unreached`); a function of no parameters is refused
   for want of declared parameter types (`driveType`);
7. lean's drive of `stop` never ended: `close`'s callback calls `file.end(resolve)` on the generic proxy's write
   stream, which faults on its seeded draw, so `resolve` is never called (`driveShape: budget: unsettled`).

## The rule

**The model** (exec/fakes/http.mjs; one shape for the three modules). `createServer([options][, listener])` and
`new Server(...)` answer a server: a handle of the world (`<path>()#k`) whose members the model holds (common.mjs
`modelHandle`, read by fakes/index.mjs `modelAt` for a path `<handle>.<member>`).
- `listen(...)` reads its arguments as Node's `normalizeArgs` does. With a port alone it binds in the call; with a host
  it binds after the job (Node's `dns.lookup`). It calls its callback after the job, as Node emits 'listening' on the
  next tick, and answers the server.
- `listening` and `address()` read the bound state: `{ address, family, port }`, with `::`/IPv6 when no host is given
  and `::1` for localhost.
- `close(cb)` unbinds and calls back after the job; a server that was not listening hands its callback Node's
  `ERR_SERVER_NOT_RUNNING`.
- `on`/`once`/`addListener`/`prependListener`/`off` keep listeners. 'listening', 'close' and 'error' fire as Node fires
  them.
- The listener handed to `createServer` (or to `on('request' | 'connection' | 'secureConnection')`) runs once at the
  call, on the world's request and response, as lean runs every function it is handed (fake.mjs `runHanded`, factored
  out of the generic `request`).
- The response is a model handle too: `setHeader`/`writeHead`/`end` answer the response, `write` answers true, the
  headers set are read back, and `statusCode`, `headersSent` and `writableEnded` follow what the unit wrote. Each
  write is still a request on the trace.
- The world's failure: while the unit listens for 'error', `listen` faults on its seeded draw. Node's error for a port
  in use (`listen EADDRINUSE: address already in use <host>:<port>`, code, errno -98, syscall, address, port) is emitted
  after the job; the server stays unbound and the callback is never called. With no 'error' listener, Node throws the
  error out of the process, which no outcome of the unit holds, so no fault is drawn. (Drawing it made the unit wait on a
  callback nothing calls, a harness stop that ended the writer's draws: the pair's first run, `input 14: timeout`.)
  `createServer` never fails.

The model is checked against Node itself (exec/fakes/http.test.mjs, 6 protocols: http and net create/listen/
address/close against a real server on 127.0.0.1, in the same order of callbacks; the unspecified address; EADDRINUSE
against a really occupied port; ERR_SERVER_NOT_RUNNING; the response's answers against a real ServerResponse). Under
`--break` every protocol fails.

**The writer** (exec/new-test.mjs), one step per stop above:
1. an answer that is a handle the case already restates (an input's, or one a stub made) is that literal (worldOf);
2. a mock answer naming a literal is read when the mock is called (`namesLiteral`: `mockImplementationOnce(() =>
   input_x)`);
3. `handleStub`'s default routes a member the case calls to its mock, every other name to the handle;
4. an outcome holding handles the stubs make is judged once the case's world is, and asserted as those literals (`c.bound`
   gets `{ expr: input_<path> }`);
5. a member written on a handle the test restates is the literal's own write (refused when lean read it back, because
   lean's handle never holds the write);
6. a function written on a handle the outcome holds is reached through that member (`out.stop`); a drive of a function
   of no parameters, called with none, has no argument to admit;
7. a drive lean never saw end (`undriven`: an unsettled promise or a timeout) holds no observation: `stubRunView` sets it
   aside with its requests and answers, as it sets aside the drives a stub runs, and the test makes no claim on it.

The `ran` record of a model's callback carries `later: true`; `ranOnce` then runs it in `Promise.resolve().then(...)`,
as the model does.

`LEAN_BREAK=hs-http-server` turns all of it off: the three modules are the recording proxy alone (MODULES' row), and every
writer step is as before.

## The pair

`tests/pairs/new_unit_test_http_server` (candidate-only, vitest): `startEcho(port, greeting)` creates a server whose
handler sets a header and answers 204 to HEAD or 200 with the greeting; it awaits `listen(port, '127.0.0.1', cb)` and
answers `{ port: address().port, listening }`.
- base 67b8310b39: FAIL ("a test from the closed calls completes 5 of 10 statements (missed: lines 18, 19, 20): below the
  bar");
- rule: PASS (one case: createServer's stub runs the handler on literals of the request and the response; listen's stub
  runs its callback after the job; self-check passes);
- `LEAN_BREAK=hs-http-server`: FAIL, as on the base.

## Measured

On the bench (hour.py --only, hard set, checker 08ee907c3f; base `only-hs-http-server-67b8310b39-da08ee907c3f-1`,
after `only-hs-http-server-30c52a31b9-da08ee907c3f-1`):

| id | base 67b8310b39 | after 30c52a31b9 |
|---|---|---|
| n8n#41990~h2 `startSink` | new-code/no-test: 17 of 31 statements, below the bar | a new:proposed-test with 22 of 31 statements, none missed (self-check 2 of 2, 24 of 24 planted mutants killed); not rendered: the checker's runner verdict is `vitest: not found` |
| n8n#41990~h3 | new-code/no-test: 18 of 32, below the bar | a new:proposed-test with 23 of 32 statements; not rendered, for the same reason |
| gemini-cli#28167~h2 (an express route) | hit | hit |

No hit was gained and none was lost. The checker renders a proposed test only when the repository's runner passes it.
For files under n8n's `scripts/`, the checker runs `npx vitest` at the root, which declares no vitest. The repository
runs those tests from `.github/scripts/package.json` with `node --test --experimental-test-module-mocks`, a manifest
outside the file's ancestors that names the folder by a glob. Neither lean's `runnerOf` nor the checker's planner
reads it. The lane report (/root/lanes/hs-http-server/final.md) has the whole census and the closers.

## Open

- `close` of a server that is not listening hands its callback an error. The `ran` record has no value but a handle to
  hand a function, so such a call stays refused ("the unit hands the world a function"; 13 of startSink's 24 draws, where
  lean drives `stop` twice).
- A default parameter that holds a host module's member (`log = console.log`) is a handle of the package held as a
  value (5 of startSink's draws), refused as before.
- 'listening', 'close' and 'error' listeners the model fires later have no stub that fires them, so a case handing one
  is refused, as before.
