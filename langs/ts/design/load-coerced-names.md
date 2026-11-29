# load-coerced-names: a package member the load coerced is a name its stand-in states

## What was wrong

lean's written test stands in for a package with a factory. The factory states the names the unit's importers bind
(`m`), lays them over the original where the runner has one, and answers every other name through a proxy over lean's
handle. A reader of the proxy itself gets a handle for any name. A loader that asks the mock for its EXPORTS gets the
stated names only: lean's own runner model does (it builds the mocked module from the mock's own keys), and there the
original is none, so the stated names are all there is.

A member of the package that another module of the unit's graph reads at load is not bound by the unit's importers. When
the load coerced its value to a primitive, lean recorded the path (`load.coerced`, design/load-coercions.md) and the
stand-in restates the primitive; but the member's name was not stated. Under the runner model that module read the
member as undefined and the file stopped at its load: "the test file did not load: Cannot read properties of undefined".

So for such a unit every re-observation failed (measured on one real unit: tried 32, dropped 32, one reason), no case
was ever verified, and the written test held only the cases the re-observation clock left unverified. Which cases those
are follows the CPU time of the run: the unit's written test differed from run to run.

## The rule

`handleStub` adds to the stated names the first member of every coerced path of its package
(`module:<package>.<Name>...` gives `<Name>`). The name's value is lean's handle at that path, which already answers
the recorded primitive where the code coerces it.

Nothing else changes: a package with no coerced member states what it stated before.

`LEAN_BREAK=load-coerced-names`: the bound and called names alone, as before.

## What it leaves alone

A member read at load whose value was not coerced (read and held, or called) is not added: lean recorded no path for
it here. If a unit fails at its load on such a member, the runner model's reading of the mock is the place to look.

## Test

tests/load-coerced-names.mjs: the text of the stand-in, with and without a coerced member; `--break` red at check 1.
