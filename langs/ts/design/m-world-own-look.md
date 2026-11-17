# m-world-own-look: a receiver whose class extends a class of the world (lane m-world-restate, 2026-11-17)

## The class

A new class member whose class extends a class of a package lean's world answers (a repository over an ORM's
`Repository`, a command over a CLI framework's `Command`): its methods call members they inherit (`this.find(...)`,
`this.findOne(...)`), and its own constructor, when it has one, calls the world class's constructor. On lean batch 15
(run15, the new-code files) such members got no test with "N call(s), N of them asking lean's world, none a test can
restate", on surfaces that are not the unit's:

- `has <pkg>.<Class>.prototype.<m>`: the writer's plain-object receiver (new-unit.mjs memberCall, kind `object`) tests
  whether a name is the class's with `p in t`. The `in` walks the prototype chain into the world class's prototype, a
  fake, whose `has` trap records the request (and answers false, so the member is drawn as a receiver field).
- `keys <pkg>.<Class>.prototype`: ownCalls (lane w9eq) lists the methods of the receiver's prototype chain to record
  their calls, and Object.getOwnPropertyNames reached the fake prototype's `ownKeys` trap.
- a constructed receiver is the instance the world's class made (fake.mjs subclassInstance), lean's handle with the
  class's members on it. Its cases are refused ("on the test's literal input self.m is not a function"), yet they
  completed every probed statement, so the plain-object receiver, the one a test builds, was never drawn.

## The rule

1. **Lean's own look asks nothing** (fake.mjs `ownLook`, read where a render's reach is read: `isRendering`). The `in`
   test of the plain-object receiver and ownCalls' walk run inside it: no request is recorded, none faults, no draw of
   the unit's demand moves. ownCalls' walk ends at a prototype of the world: the world's members are recorded by its own
   traps when the unit calls them, never a method of the receiver's own class. LEAN_BREAK=m-world-own-look.
2. **A world-made receiver leaves the need open** (new-unit.mjs memberCall `worldMade`, memberCases `builtOnWorld`): a
   constructed receiver that reads as lean's handle completes statements for no test, as a receiver built on a stand-in
   does (lane w9ed), so the plain object is drawn. LEAN_BREAK=m-world-made-receiver.

What the test states is what lean's run observed: the plain object's inherited member is drawn as a receiver field
(`get this.find`, an input handle, lane w9al), and the test builds `Object.create(C.prototype)` with that field, a mock
answering lean's answers in call order and asserted. An own field shadows the inherited member under the runner too.

What would prove it wrong: a unit whose outcome depends on the inherited member being the world class's (an
`instanceof` of the base, a `super.m()` call): the plain object's `super.m` still reaches the mocked package's class, a
request the writer judges as before. Not changed: lane B's receiver (run.mjs pickUnit's `p in Cls.prototype`), which
still records its `has` on both sides alike.

## Check

`node tests/m-world-restate.mjs`: pair new_unit_test_package_base (EntryRepository.countActive on the plain object,
LogRepository.latest with its own constructor), each with a passing test that stubs the inherited member. Red on
47bbd31611 (countActive: "has module:store-kit.Repository.prototype.find: a request no stub answers by itself"; latest:
"on the test's literal input self.latest is not a function"). Each break turns the pair red.
