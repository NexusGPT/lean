# handed-instances: a callback handed an object of the unit's own making is still a spy (the lead, 28 Nov)

## The gap

A new unit (no parent) gets a test from the calls lean observed. A callback parameter is a stand-in function in
lean's run and a spy in the test; the case is a test's only when a spy does what the stand-in did.

Three rules together refused every such case of a unit that builds an object of its own class and hands it to the
callback (read on a real trace with the measuring aid, 28 Nov: 92 tries of a new method ran it whole, each refused
for the callback's handle; stand-in: tests/fixtures/handed-instances):

1. exec/fake.mjs: a stand-in function that is called runs the functions it is handed: its function arguments, and the
   function-valued members of an object argument, as the callbacks of an options bag (`{ onDone, onError }`). An
   instance of a class that keeps a function as a field (the function it was constructed with) is an object too: the
   stand-in ran that field, which no caller of a callback does.
2. exec/new-unit.mjs callbackCalls: a callback's call whose arguments hold a function is no spy's call ("lean's fake
   runs it, a spy would not").
3. exec/new-test.mjs: an argument that holds a function has no literal the test can state.

## The rule

1. Only a PLAIN object is an options bag: its prototype is the root one (of any realm) or none. An instance of a
   class keeps its fields: a stand-in handed one runs none of them.
2. A callback's call whose arguments hold a function is a spy's call when lean's stand-in ran nothing in that call
   (the call's own record: `ran` 0).
3. Such an argument is stated `expect.anything()` in the spy's call assertion (the expect dialects). The call's count
   and position are asserted as before; under a dialect with no `expect.anything()` the case is refused as before.

Syntax and identity only: no repository, package, unit or member name is read. Switch `LEAN_BREAK=handed-instances`.

## Test

tests/handed-instances.mjs.
