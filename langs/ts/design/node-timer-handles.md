# node-timer-handles (lane q-world-tests, 15 Nov 2026)

**What was missing.** The sandbox's `setTimeout`, `setInterval` and `setImmediate` (exec/run.mjs `sandbox`) answered the
arm counter, a number: a browser's handle. Node answers a `Timeout` object, and server code calls its members:
`const heartbeat = setInterval(beat, ms); heartbeat.unref()` (a keep-alive that must not hold the process open). On lean's
model the call threw `heartbeat.unref is not a function` on lean's own account: the unit stopped at the statement, and a
PR test that drives it was "the world's" with no statement of the unit reached (new:pr-tests `reached: 0`), so the
checker's `pr_test_passed` could not decide the unit although the repository's runner passed the file.

**Where it was met.** n8n#42216 `agent-sse-stream.ts:164` (`initSseStream`, the first statement of
`AgentChatRelayService.relayQueuedStop` and of every SSE route of `AgentChatController`); n8n#41816
`agent-runtime-reconstruction-integration-tools.test.ts` (`setInterval(...).unref is not a function`).

**Rule.** When the environment reading of the unit's test configuration (exec/environment.mjs, `env.environment`) is
present and is not a DOM kind (jsdom, happy-dom, browser: `hostObjects`), each arm returns a handle holding Node's
members on the same virtual clock: `ref()`, `unref()`, `refresh()` return the handle, `hasRef()` is true, `close()`
clears the timer, and `[Symbol.toPrimitive]` is the arm id (so `+h`, a handle used as a key, and a clear by the number
keep working). `clearTimeout/clearInterval/clearImmediate` read the id of a handle they are given (`timerId`). Nothing
else about the timers changes: the queue, the firing order, the recorded trace (`setInterval` pending entries carry the
id, never the handle).

**Limits.** No reading (a `--no-project` unit), or a DOM kind, keeps the number, as before. `refresh()` does not move the
due instant; `hasRef()` is always true (no `unref` bookkeeping: lean's clock never waits on the process). The `timers`
module model (exec/fakes/timers.mjs) and the runner's fake timers (new-tests.mjs, which already returned this shape) are
untouched.

**Switch.** `LEAN_BREAK=node-timer-handles`: the number everywhere. Test: `node tests/node-timer-handles.mjs` (3 checks:
node kind WITNESS, switch off not, jsdom not), `--break` red.
