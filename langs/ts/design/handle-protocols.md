# The written stand-in answers the protocol reads lean's handle answers (m-hard-ask, 17 Nov)

The rule: a stand-in lean writes into a test behaves, under every read the runner's language and module system make of
it, as lean's own handle behaved in lean's run. Where the two differ, lean's model accepts a load the real tool refuses,
and the test starts no case in the repository's runner.

Three reads differed (exec/fake.mjs against exec/new-test.mjs handleSource):

- Coercion to a primitive. lean's callable handle answers `Symbol.toPrimitive`, `valueOf` and `toString` with a
  primitive (fake.mjs, the `!plain` branches). The written handle answered every symbol with `undefined` and `valueOf` /
  `toString` with a child handle, so the runner's `ToPrimitive` threw "Cannot convert object to primitive value"
  (a template, a computed key, arithmetic). The written handle now answers `Symbol.toPrimitive`: a string hint gives a
  string of its own per handle (two computed keys stay two), any other hint 0. A path the load coerced keeps the
  primitive lean gave (design/load-coercions.md); that answer comes first.
- Iteration. lean's callable handle answers `Symbol.iterator` with a finite list. The written handle was not iterable
  ("x is not iterable"). It now iterates and ends at once. lean's list had a drawn length; the written one is empty
  (a known difference: a load that reads elements of the list gets none).
- The CommonJS interop mark. jest runs a unit through a CommonJS transform; babel's `interopRequireDefault` and
  TypeScript's `__importDefault` read a module's `default` only when the module says `__esModule`. The jest factory
  returned `{ ...members, default }` with no mark, so `import X from 'pkg'` bound the whole module object, and
  `new X()` threw "X.default is not a constructor", where lean's loader bound the default handle. The jest factory's
  module (the plain and the virtual form) now says `__esModule: true`. vitest reads `default` itself: no change.

- A name of a mocked package no case calls (design/uncalled-name-handle.md) is a mock function whose implementation is
  lean's handle. A function coerces to a string, but it is not iterable, so a constant list the load spreads threw
  "function is not iterable" where lean's handle iterated, and a member read on it (`Schema.optional()`) found
  nothing where lean's handle gave a handle. That mock now reads every name its mock function does not hold through
  lean's handle of that name: a member, the iteration, the coercion.

The per-handle string is a count kept on `handle` itself, so the stand-in's text keeps its head
(`const handle = () => {`), and the jest mark follows the module's names (`{ ...m, default: d, __esModule: true }`).

Every other symbol, `then`, `__esModule` on a handle and `asymmetricMatch` still find nothing: a handle is no promise,
no module wrapper and no matcher.

Switch: LEAN_BREAK=handle-protocols (the three as before). Test: tests/handle-protocols.mjs (red on bb81b72f11 with
the runner's own words; red with the switch).
