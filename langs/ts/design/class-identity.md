# The instance test of a class name answers for both realms (lane m-hard-survivors-class-identity)

**The fault.** The unit's context hands the program the HOST's classes by name (exec/run.mjs: Object, Array, String,
Boolean, Map, Set, Symbol, Promise, URL, URLSearchParams, TextEncoder, TextDecoder, BigInt, Proxy; the parse proxies of
RegExp and Number; WeakMap and WeakSet as subclasses; Date as lean's FakeDate; Buffer; the eight error classes through
programConstructor; the event classes and the behavioural fakes' globals), while what syntax and the engine make in the
program's code is the context's own: an array or record literal, a regular expression literal, an async function's
promise, a TypeError of `null.x`, a ReferenceError of an undeclared name. So `[] instanceof Array`, `{} instanceof Object`
and `e instanceof TypeError` read false under lean where one engine realm reads true. A version that tests the class and
one that does not was a false WITNESS; a real change behind the test was hidden (tests/class-identity-pairs.mjs a, b, c2).
The typed arrays are the context's own by name, so a host Buffer was no instance of the program's Uint8Array.

**The rule (route 1, the instance test only).** exec/realm-join.mjs joinRealms(ctx), once per context before any program
code: each intrinsic prototype the context makes for such a class (the array, regular expression and promise of syntax;
the engine's TypeError, ReferenceError, RangeError and SyntaxError) takes the host's prototype of the same class as its
own prototype, read from a value the context makes, with the host's own functions. The host's class is then on the chain
and `instanceof` answers true; no constructor's identity changes (a host-made value keeps `.constructor === Array`). The
context's Object.prototype cannot take a prototype: the host's Object answers `instanceof` for a value whose chain holds a
context's Object.prototype (an own Symbol.hasInstance; a subclass keeps the ordinary test). Each typed-array constructor
of the context answers for the host's instances too.

**What it leaves (known, tests/class-identity.known.json, 33 cells).** `.constructor === <name>` for every class lean hands
wrapped (the name is the proxy, never the constructor) and for every value the context makes (its constructor is the
intrinsic); `Object.getPrototypeOf(value) === <name>.prototype` for values the context makes; a Map's and a Set's
prototype read, which throws in the recording window's snapshot (exec/transitions.mjs: `Object.getPrototypeOf(x).entries`
called on the Map prototype itself); a handed Uint8Array, which lean draws as a record stand-in (its instance test too,
the one instance-test cell kept, by name). The larger route turns them green one by one; nothing else may differ.

**Switch.** `LEAN_BREAK=class-identity`: as before.
