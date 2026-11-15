# made-error-message (lane q-world-tests, 15 Nov 2026)

**What was missing.** A PR test asserts the message of an error the unit throws: `await
expect(controller.cancelTasks(...)).rejects.toThrow('Session not found')`, the unit `throw new NotFoundError('Session
not found')` with `NotFoundError` from a package the run lacks (`@n8n/errors`, a workspace package lean fakes). Lean's
fake answers the construction by a handle (`new module:@n8n/errors.NotFoundError#1`) and the matcher read its `.message`
(a handle): the assertion failed, the test stopped, and the call of the next unit in the same test
(`controller.streamTaskCancellation(...)`) never ran. hs-newunit-world4's made-class rule already reads `toThrow(C)` by
the fake's path; the message form was left.

**Where it was met** (by hand on my tree): n8n#42216 `agent-chat.controller.test.ts` "rejects cancellation and state
reads for a session the user cannot access" (stops before `streamTaskCancellation` and `getTaskCancellation`),
`agent-task-cancellation.service.test.ts` "rejects a stale displayed plan" (`ConflictError('The plan has changed')`),
`agent-plan.service.test.ts` (`UserError('Unsupported plan format')`); stored rows: n8n#42112 `app-host.service.test.ts`
(`BadRequestError`).

**Rule.** exec/fake.mjs keeps the arguments each fake class construction was handed, by the instance it made
(`constructedWith`, a WeakMap: nothing else reads it). new-tests.mjs `madeMessage`: in `toThrow`/`toThrowError` (and
`rejects.toThrow`, which judges through it), an error that is an instance lean's fake made of a lacking package's class
(path `new module:<pkg>.<Class>#k`) whose construction's first argument is a text has that text as its message, as an
Error subclass's `super(message)` writes it. The construction stays on the test's trace: a failure after it is the
world's (no fact), as before; what grows is how far the test runs (new:pr-tests `reached`, the checker's lever).

**Limits.** Only the throw matchers; `expect(e.message).toBe(...)` on a caught fake still reads the handle. A class whose
constructor takes something else first (a code, an options object) keeps the handle's message and fails as before.
Classes of the project's own source are real classes and untouched.

**Switch.** `LEAN_BREAK=made-error-message`. Test: `node tests/made-error-message.mjs` (pair
`new_unit_pr_tests_made_error_message`: `Sessions.stream` new:pr-tests reached 1, passed 1; red with the switch off).
