# hs-thrown-class: a throw of the unit's own construction of a package class, asserted by the class

Lane hs-thrown-class, on db7962a864 (`lane/w9g23`) with lane hs-writer-reach's four commits cherry-picked (its unblock
move takes n8n#41883~h1 to the planted line). Pair `tests/pairs/new_unit_test_thrown_class`, break rows
`hs-thrown-class`, `hs-thrown-class-nested-coerce`.

## The gap

A unit that throws an error built from a package's class (`throw new ConflictError(`…${conflicts.join(', ')}…`)`, with
`ConflictError` from `@n8n/errors`, which the bench checkout does not install) asks lean's world with `new`. fake.mjs
answers the construction with an instance: a bare handle (`new module:<spec>.<Name>#k`), or an object drawn from the
class's declared type, whose fields hold handles (`cause`, `extra`, `tags`). The unit throws what came back, so the
case's outcome is a value of lean's world, and new-test.mjs admit refused it (`outcomeWorld`, reason `world`). Where the
drawn instance held no handle, worldOf refused the construction's answer instead (`new module:@n8n/errors.NotFoundError:
the world answered a value no test restates`, n8n#42112 serve). If such a case had passed, its test would have asserted
lean's drawn message (`"x"`), which is lean's own value and says nothing about the unit.

A test can state this outcome without lean's value. The unit constructed the class on arguments it built and threw what
it got back. The class, the construction's arguments, and the throw are the unit's own.

## The rule

1. **thrownConstruction (admit).** A thrown outcome is a construction's when one `new` answer of the case's world
   (`c.world.answers`, op `new`) renders as the thrown value, and no other construction answered the same value. The
   case is then judged with no outcome value (`c.thrownMade`), so `outcomeWorld` and usableCase do not read the instance.
   It is refused as `thrownMade`, with the reason naming what is missing, when:
   - the constructor is not a package binding (a global);
   - the dialect is node:test or mocha: their mock's construction is not an instance of the mock, so no class matcher
     holds;
   - the unit asked anything of the instance before another request, or wrote or called it. The mock's instance holds
     none of lean's answers.
   The instance's members read in the trace's tail are lean's own reads: run.mjs reads a thrown value's `stack`, `code`,
   `message` and `name` after the call. They are not requests of the unit.
2. **worldOf.** The construction is the package's mock, as every construction is (hs-package-class). Its answer here is
   `function () { return undefined; }`, so `new` gives the mock's own instance in vitest, jest and the runner model's
   spy. lean's tail reads of the instance are not stubbed.
3. **thrownMatcher.** The throw is asserted by the mocked class: `expect(() => f(x)).toThrow(stub_<spec>.<Name>)`, or
   `await expect(f(x)).rejects.toThrow(stub_<spec>.<Name>)` for a promise. The class is imported from the specifier the
   unit imports it from (the stub's `import * as`). The message is the construction's argument, asserted as a call's
   argument (`toHaveBeenNthCalledWith(1, "<message>")`). When the message is a template of the inputs, it holds the
   inputs as the test restates them.
4. **inputsOf, coercions below a member** (`hs-thrown-class-nested-coerce`). The message of 41883 coerces the elements
   of `getSettings().envManagedFields`. inputsOf walked a coerced node's segments again from the node its prefix had
   already reached, so `X.envManagedFields.0` was restated at `X.envManagedFields.envManagedFields.0`. The unit then
   coerced an empty object and the case failed on its literals (re-observation dropped it). The walk now takes the last
   segment only. This applies to every coerced handle two or more members below its root.

A throw lean's world raised is not a construction of the unit's: a seeded fault (`$error`, `fault: …`) or a stand-in's
error never renders as a `new` answer, so it keeps its reading (w9eb). The class route needs no install: the test
mocks the package. The message route the brief describes (`toThrow('<message>')`) asserts the message on the real class
and would need that class's code. The construction's argument states the same text without it.

LEAN_BREAK=hs-thrown-class: the thrown construction is a value of lean's world, refused as before.
LEAN_BREAK=hs-thrown-class-nested-coerce: the prefix is walked twice, as before.

## The pair

`new_unit_test_thrown_class` (vitest; `conflict-errors` declared, not installed) has three units:
- `claim`: sync; throws on a template of its two string inputs;
- `release`: async; throws on a join of a filtered input list;
- `releaseAll`: async; the holders' names are handles below a package call's answer, coerced into the message.

| tree | result |
|---|---|
| base (db7962a864 + hs-writer-reach) | 3 of 6 FAILED (every throwing case `world`, the throw lines missed) |
| rule | ALL PASS (6) |
| `LEAN_BREAK=hs-thrown-class` | 3 of 6 FAILED (the throw lines missed) |
| `LEAN_BREAK=hs-thrown-class-nested-coerce` | 1 of 6 FAILED (releaseAll's coerced-element case dropped, `still held by srwp` absent) |
