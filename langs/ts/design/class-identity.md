# The instance test of a class name answers for both realms (lane m-hard-survivors-class-identity)

**What stays different from one engine realm after route 1.** (1) The constructor and prototype cells of
tests/class-identity.known.json (29): `.constructor === <name>` for every class lean hands wrapped and for every value the
context makes, `Object.getPrototypeOf(value) === <name>.prototype` for values the context makes, a handed Uint8Array's
shape. (The Map and Set prototype read agrees since build A: lean's readers check the brand before they read.) (2) The 11 prototype-extension cells of tests/class-identity.ext-known.json: a member put
on Object.prototype or String.prototype by name read from a record literal, a string or a number; a member put on a
literal's own prototype read from a handed array or record; and 3 cells the join itself makes (a member put on a record
literal's own prototype, read from an array, a promise or an engine error: a joined chain leaves the context's
Object.prototype out). Only the larger route removes them: while the program's global names are the host's classes, a
value the context makes and a value the host makes have two prototypes for one class, and no chain holds both Object
prototypes (each is immutable); when the names ARE the context's own classes (route 3), one realm holds every value.
The prototype joins are writes on the CONTEXT's objects (its intrinsic prototypes), so they stand in no host-state table;
the host Object's instance rule is host state, set once: exec/host-state.mjs HOST_NOT_HELD.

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

**What it leaves (known, tests/class-identity.known.json, 29 cells since build A).** `.constructor === <name>` for every class lean hands
wrapped (the name is the proxy, never the constructor) and for every value the context makes (its constructor is the
intrinsic); `Object.getPrototypeOf(value) === <name>.prototype` for values the context makes; a handed Uint8Array, which lean draws as a record stand-in (its instance test too,
the one instance-test cell kept, by name). The larger route turns them green one by one; nothing else may differ.

**Build A, the brand check.** lean's readers of a value with a Map's or a Set's tag (the meet probe, search.mjs meetHeld;
the world walk, run.mjs; the recording window's snapshot, transitions.mjs) read it only when it is one (util.types, or the
host's own has taken before any window): a Map's prototype holds the tag and no Map data, and the reader called on it
threw "incompatible receiver" into the program's own comparison. The snapshot records a value it cannot read as
unreadable, in its own words. `LEAN_BREAK=snapshot-brand`; test tests/snapshot-brand.mjs.

**Build B, a draw for an instance test of a builtin class is a real value of that class.** The count, from the code
(lean 88982f091c). Two draws make a value of a class for an instance test:
- the instance draw (exec/instances.mjs giveInstances, on the odd inputs, run.mjs): a class whose chain reaches a slotted
  builtin (Map, Set, WeakMap, WeakSet, Date, RegExp, a typed array, ArrayBuffer, SharedArrayBuffer, DataView, a boxed
  primitive) was made real by that builtin, empty (lane w9ep); every other class was an object of its prototype: Array,
  Promise (its maker refused no executor), the error classes, Function, Object, and each class of the program. Of these,
  Array, Promise, the error classes and Function hold engine state.
- the class meet (search.mjs classMeetChanges): a builtin with an instance row in the parse table (the typed arrays,
  ArrayBuffer, Map, Set, WeakMap, WeakSet, Date, Array, Object) is met by a real value (`cls:`); every other class by a
  handle of the world with the class's prototype (`proto:`): RegExp, Promise, the error classes, Function, the wrapper
  classes, DataView, SharedArrayBuffer among the builtins. One recipe for both sides: no divergence. Repaired: such a builtin is met by a real value (`cls:`, classPairOf
  checks its own maker makes one; a Promise gets an executor); a class of the program keeps `proto:`.
- the divergence: each side gave the instances of its own function's tests (run.mjs, the instance draw), so on one
  input a side that tests `a instanceof Array` ran on `{ length: 0 }` and a side that tests `Array.isArray(a)` on the
  drawn `[347]` (pair c: WITNESS on two arguments).
The repair (instances.mjs realInstance, bothSidesTests, otherSideClasses): for a builtin the instance is made by the
class's own maker in the program's realm with the drawn content (a drawn value already of the class kept as drawn; an
array the drawn elements, a Map or a Set the drawn iterable, a Date the drawn number or string, an error the drawn string
as message, a Promise the drawn value resolved); a class of the program keeps its way. Each side gives the instances of
BOTH sides' tests; a class only the other side tests is looked up in this side's module exports. Left open: a class the
other side tests that this side neither tests nor exports is still made on one side only. `LEAN_BREAK=builtin-draw`;
test tests/builtin-draw.mjs (pair c, one-arg, promise: no WITNESS; apart and the program-class control: WITNESS).

**Switch.** `LEAN_BREAK=class-identity`: as before.
