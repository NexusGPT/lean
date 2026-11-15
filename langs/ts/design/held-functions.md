# A function held in a receiver's collection is a mock of the written test (lane p-hard-newunit, 2026-11-15)

## What was missing
A Set (or a Map, a list) the receiver holds may hold functions: `for (const l of this.listeners) l(event)`. Lean
draws its elements as handles named below the read (`this.listeners{0}#fn`, gen.mjs `set`). Since stated-collections,
the Set's answer prints them by name as literals of the test. A call of such an element, though, is the call of the
handle itself. inputOf refused it: "an argument the unit calls (a handed function: lane w9am)". The w9am spies are only
for the functions lean draws for the unit's own parameters (`arg<k>#fn`). So the cases that run the loop body were no
case of the test.

## Count
cline#14417 `sdk/packages/core/src/cloud/controller.ts` (`CloudSessionController.publish`; the file is open as
proof/not-reached) and cline#15205 `hub-client.ts` hold such Sets in their stored rows (`this.listeners{0}#fn`, rs-b-full).
No file whose last open piece it is, measured.

## The rule
inputOf: a root lean drew as a function (`…#fn`) that is not a parameter's (`arg<k>#fn`, `ctor<k>#fn`) nor a drive's
argument, called itself, is `{ kind: 'input', root, segs: [], self: true }`. inputsOf restates it as
`vi.fn()` (`jest.fn()`) answering each call as lean's fake answered it (onceOf, the seeded fault as its throw), its
members, if read, assigned onto it. Its calls are asserted as a stub's (`targets`). node:test and mocha: refused
(no runner mock). The case is re-observed on the literals (w9eb `answered-handle`); the self-check runs the test.

## Limits
A function the unit itself put into the collection (`this.listeners.add(fn)` with a function of its own) is `{"$fn"}`,
a value no test restates, as before. A callback the test spies that a collection holds is held-spies.

## Switch and test
`LEAN_BREAK=held-functions`. `tests/held-functions.mjs` (2 checks; `--break` fails the first).

## Measured by hand (check.mjs --candidate, --n 30)
- cline#14417 `CloudSessionController.publish` (15b81f0579): held-functions off 2 of 4 statements, 1 of 7 mutants; on
  4 of 4 statements, 4 of 7 mutants (held-spies off changes nothing).
- Synthetic `Emitter.emit` (the test): 3 of 5 → 5 of 5 statements, 2 of 6 → 6 of 6 mutants; the text passes real vitest 4.1.11 (3 of 3).
