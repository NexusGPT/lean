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
   and position are asserted as before. The recorder dialects: rule 5.
4. exec/new-test.mjs admit: a function the unit handed ONLY inside the arguments of a spied callback's call that ran
   nothing is no function the test drives. lean drives every function a unit hands out; this one is reached by no
   path of the test (the spy runs nothing of it). lean's drive of it is set aside (stubRunView with the case's
   spies), and the statements only that drive completed are no reach of the case.
5. THE RECORDER DIALECTS (28 Nov; node:test and mocha, where a spy is a recorder written by hand and there is no
   `expect.anything()`): the call is asserted part by part: the number of calls, each call's number of arguments, and
   each argument that has a literal by its value. The argument with no literal is any value. Read on a trace of the
   hard set (28 Nov): a new method of a package that runs node's own runner; with rules 1 to 4 its tries ran the
   method whole and none was a test.

6. AT ANY DEPTH (`handed-instances-deep`, 28 Nov). Rule 4 read the functions of the handed object one level deep (its
   own members). An object the unit builds holds more objects (a registry with a resolver): their functions were
   still driven by lean alone and refused the case ("a handed-out function the test reaches by no path"). The
   functions are read at every depth of the rendered argument; a handle of lean's world is not entered. And a
   request on an argument lean drew for a set-aside drive (`list drive#k.arg0`), entered while another drive's tag
   stood, is that drive's: it is set aside with it. Read with the measuring aid on a trace of the hard set (28 Nov):
   the view set aside two of five drives, and the case was refused for the argument of one of the two.

7. A DRIVE OF A SET-ASIDE DRIVE'S ARGUMENT (under `handed-instances-deep`, 28 Nov). While lean drives a function, a
   member of the argument it drew for it can be shown as a function (a handle's method read as a value); lean
   drives that one later, as a drive of its own. When the first drive is set aside, a drive whose span holds
   requests and every one of them is below `drive<k>.` of a set-aside drive joins it, until none is added. Read
   with the measuring aid on a trace of the hard set (28 Nov): three of five drives were set aside and the case
   was refused for a call on the argument of one of them, made by a fourth drive.

Syntax and identity only: no repository, package, unit or member name is read. Switch `LEAN_BREAK=handed-instances`.

## Test

tests/handed-instances.mjs: checks 1 to 4 on fixtures/handed-instances/candidate.ts (the default dialect); checks 5 and
6 on fixtures/handed-instances/node-runner (a package that runs node's own runner): before rule 5 the written test
reached 2 of 8 statements and killed 4 of 15 mutants; with it 8 of 8 and 15 of 15. Checks 7 and 8 on
fixtures/handed-instances/nested: 3 of 9 statements with `handed-instances-deep` off, 9 of 9 and 16 of 16 mutants with
rule 6.
