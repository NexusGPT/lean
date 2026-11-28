# held-refs: two places the search made one object are one object in the written test

Switch `LEAN_BREAK=held-refs`. Code: exec/new-test.mjs `inputOf` (`heldOf`), `worldOf` (`c.oneWith`), `stubMemberExpr`,
`inputsOf`, and the naming after a case's answers are known (writeRoute). Check: tests/held-refs.mjs on
tests/fixtures/method-kinds.

## What was read

A unit that compares two places by identity (`activeEditor?.document !== document`: a value of a package against a
member of its argument) goes on only when the two are one object. The search says so by either of two changes:

- A: the input's member is answered by the package's handle (`arg0.document := ref:module:<spec>.window...document`);
- B: the package's value is answered by the input's handle (`module:<spec>.window...document := ref:arg0.document`).

The writer restated neither. For A the member was a handle held unread and printed as an empty object. For B the read
of the package's value was taken as one the load stub's own handle answers, and nothing was written. In the test the
two places were two objects: the unit returned at the guard, and the case was refused at re-observation.

Read with the measuring aid on a trace of the hard set (28 Nov): the second search of a new unit tried change B first,
the run went past the guard on lean's handle, and the case was refused ("on the test's literal input expected the
promise to reject; it resolved"); the search had "no change left" after it.

## The rule

The outcome's handles of a stubbed package already print as the stub's members (boundOf, lane w9cq:
`stub_<spec>.<members>`). A handle of a stubbed package that an input holds gets the same name, and the input's
literal holds it by that name:

- A: inputOf keeps the path of the handle that answered (`heldOf`).
- B: worldOf keeps the pair (`c.oneWith`: the input's path, the package's path) where it took the read as the load
  stub's; the pair is written as A when the case read nothing below the input's member (a literal with members of its
  own cannot be the stub's handle: such a case is refused as before).
- Named only for a member path of a package the load stubs (`stubMemberExpr`): never the answer of a call, never the
  package itself, never a package the test does not stub.

Identity and syntax only: no repository, package, unit or member name is read.

## Two older tests on the same stand-in

tests/method-kinds.mjs and tests/reobserved-reach.mjs showed their rules through the cases this fixture's identity
guard dropped. With held-refs no case is dropped there, the second search does not run, and neither rule changes
the outcome on this fixture (a probe without the guard: 7 of 7 statements and 18 of 20 mutants with method-kinds on
and off). Both tests run with `LEAN_BREAK=held-refs` on every run: each passes its 3 checks and fails 2 under its
own switch. Open: a stand-in where each of the two rules shows with held-refs on, or the measure that says it is
no longer needed.

## Measured on the stand-in

tests/fixtures/method-kinds, unit `AutoInsert.onDidChangeTextDocument`: with the switch off 15 cases re-observed, 10
dropped, 14 of 22 mutants killed, line 24 not separated; with the rule 4 re-observed, none dropped, 17 of 22 killed,
line 24 separated. The guard of line 25 is still not passed (its false branch needs the set to hold the text's last
character: the search proposes that change in its second pass only, which no longer runs once no case is dropped).
