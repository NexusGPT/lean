# reply-places: the re-draw's type guard reads the place of a reply

Switch `LEAN_BREAK=reply-places`. Code: exec/new-test.mjs `literalPlaceRefused` (`placeSegments`, `placeSpec`,
`replySpecOf`, `calleeSpecOf`, `importedPlace`). Check: tests/reply-places.mjs on tests/fixtures/reply-places.

## What was read

A case of a written test restates lean's handles as literals. When the test of the case does not pass on its literals,
the case is re-drawn to the value the test's own run gives (design/hs-literal-redraw.md), but only when every restated
literal stands at a place whose declared type admits it (design/hs-coerced-handles.md rule 3). The guard read a place
below a parameter, a constructor parameter or a drive's argument by members and elements only. The answer of a stub
(`arg1.sample()#1`: the first reply of the member called) was "a place the writer has not read", whatever the type of
its holder: the case was dropped with no re-draw.

Read on a record of the hard set (run h108e70, 28 Nov): a new unit of a plain script whose parameters are declared by
type names the file does not import, that hands the replies of their methods to its module's functions and returns an
object the module builds. Nine cases re-observed, one dropped: the one that returns. Its outcome on lean's handle was
the module's object; the re-draw was refused for `arg1.sample()#1.level()#1.mul()#1`. The written test reached 9 of 10
statements, the `return` missed, and a changed bound of the unit's loop did not change the test.

## The rule

A place is `<root><segment>*`; a segment is a member, an element or a reply (`()#k`, the k-th answer of the value
called, as exec/fake.mjs names it). The reply's type is the declared return of what is called:

- a service's method: its `returns`; a function type that declares one: its `returns`;
- a promise: its value (the handle stands for what the promise resolves to);
- `any`, `unknown` or a type lean cannot resolve: `any`, as a member of one is;
- a union: the options that have a reply;
- anything else (a member declared a number, a function with no declared return): a place not read, as before.

The literal is then judged as at any place (`admitsLiteral`): a reply declared a number admits no object. A handle the
load made (`module:...`) stays a place not read: its path is below no parameter.

## Part 2: the reply of an imported function

Counted on the stored records of the same run (278 written tests): 8 had a re-draw refused for a place not read;
by the first place named, 2 below the reply of a member of a parameter or of a constructor parameter, 1 below the
reply of an imported function, 5 at an object the load built or below one. The imported one stood below no
parameter: `module:<specifier>.<member>()#1.cause`, what a function of an imported module answered. The unit's type
record holds the module's typed members (exec/spec.mjs `imports`, the types exec/fake.mjs answers the module's calls
by), so the place is read below `imports[<specifier>]`: the member called, its declared return, the members below
(the longest specifier that fits the path). Not read, as before: a member of the module itself with no reply on the
way, a module the file does not import, an object the load built (`new module:...`, design/hs-coerced-handles.md
point 4) and every reply below one.

Types and syntax only: no repository, package, unit or member name is read.

## Measured on the stand-in

tests/fixtures/reply-places (a method of the module's class marks its object when it is handed a function, so the unit
returns one value on lean's handle and another on the literal): with the switch off the written test reaches 8 of 9
statements, the `return` missed, 5 cases dropped for a place not read, and the loop's bound survives (`operator (<)`,
`loop-bound (<)`); with the rule 9 of 9, no case dropped, one re-drawn, the loop's bound killed.
