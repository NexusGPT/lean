# vitest-throw-message: the runner model reads toThrow's message as vitest does

The real tool showed it (a written test of a function that rejects with its signal's `reason`): lean's model passed
`await expect(p).rejects.toThrow("true")` for a promise rejected with `true`, and vitest 4.1.11 failed it with
"TypeError: Cannot read properties of undefined (reading 'indexOf')".

What vitest does (@vitest/expect 4.1.11 toThrow, read in a stored install): for a string or RegExp matcher it calls chai's
`throws` (chai 6.2.2 assertThrows). chai checks the message only when the thrown value is truthy, and reads it through
check-error compatibleMessage: a string thrown is its own message, any other value's own `message` is read as it is, then
`message.indexOf(matcher)` for a string matcher and `matcher.test(message)` for a RegExp. So:
- a thrown value with no string message (true, a number, an object without `message`) under a string matcher: the
  matcher itself throws a TypeError, and the test fails;
- a falsy thrown value (false, 0, '', null, undefined) passes any message matcher;
- a RegExp tests the message as text (`undefined` when there is none).
jest reads `String(value)` when the value has no string message; the model keeps that reading for jest (runnerKind null).

The model (exec/new-tests.mjs makeExpect toThrow) now reads a string or RegExp matcher under vitest the same way. A
written test that asserts such a rejection by its text no longer passes the model, so the writer's self-check drops that
case, as the runner would fail it.

Switch: LEAN_BREAK=vitest-throw-message (jest's reading under vitest too, as before). Test: tests/vitest-throw-message.mjs
(7 checks; 3 red with the switch off and on 47bbd31611).
