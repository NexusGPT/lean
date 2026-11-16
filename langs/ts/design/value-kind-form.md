# The written expectation states a value as the code's own API shows it (lane m-tail-proof)

**Problem.** lean's render keeps an object's own keys only. When the writer printed that rendering as a literal, it lost
the value's kind. The runner's toEqual and toStrictEqual compare the kind too:
- a class instance became `{ _options: undefined }`, where the runner has `Emitter{…}`;
- a typed array became `{ "0": 0, "1": 129 }`, where the runner has `Float32Array[0, 129]`;
- a SharedArrayBuffer in a Map became `{}`;
- an error subclass with its own fields became `new Error(…)` with a name;
- an iterator was stated by its own keys (`{ next }`), where the runner's has one more.

These are 13 pieces in 4 repositories (b6 records).

**Rule.** fake.mjs render keeps, beside the rendered object and never in it, the kind of value it stood for (`renderedAs`,
a WeakMap). No comparison, record or text of lean reads it. The writer (new-test.mjs toSource, kindSource) prints each kind
as follows:
- **Typed array:** `new Float32Array([…])` with its elements.
- **ArrayBuffer or SharedArrayBuffer:** `new ArrayBuffer(n)`, with its bytes set when they are not all zero.
- **Instance:** `Object.assign(Object.create(cls_X.prototype), { own fields })`. The class is imported from the module of
  the load that exports it: new-unit.mjs exportersOf, the case's `exportersAtLoad`. For a class of the unit's own module,
  the import is from the unit's import path. For another module, it is from that module's path seen from the test, and
  from the unit's folder for the self-check (`respec`). The fields stay, so the test still separates a mutant that changes
  a field.
- **Error:** its own fields added (`Object.assign`), and its class set (`Object.setPrototypeOf(…, cls_X.prototype)`). Real
  vitest 3.2.4 compares an error's class: the fixture's `fail` failed without it.
- **Iterator:** `expect.objectContaining({ next: expect.any(Function) })`. The sequence it yields is asserted by the drives
  that call its `next`, which lean already writes.

**Bound.** Classes are imported only where the unit itself is imported at the file's top: no load hook, no jest require
after mocks, no node:test module mocks. A class no export of the load reaches (an anonymous class, a class no module
exports) keeps the plain form. The record names it:
`valueKinds: {imported: […], unnamed: […], why: "value's class not nameable from the test"}`.

**Switch.** `LEAN_BREAK=value-kind-form` prints the plain form, as before.

**Test.** tests/value-kind-form.mjs uses a pull request whose new module returns:
- an instance of its own class, holding a Float32Array;
- an instance of a class from another module;
- a Map holding an ArrayBuffer;
- an Error subclass with a field.

With the switch on, it passes 10 checks. The same tests, run by a real vitest 3.2.4 (an oracle install, read only), pass
16 of 16 (out/vk-e2e2.txt). With the switch off, lean's own model refused makeBox and buffers, and the runner failed `fail`
4 times (out/vk-e2e-break.txt). The test is red under --break.
