# extend-member: a driven member below an export is written on a function target (lane m-merge-lean, 18 Nov)

**What failed.** A written test replaces a module and drives a static of one of its exports: `NotFoundError.isDefinedAndNotNull`.
nestedMembers wrote that export as a Proxy over a plain object: the mocks the case drives, and lean's handle for every
other read. In n8n#41862 the unit's module graph also extends that export at load, in project.service.ee.ts:60:
`export class ProjectNotFoundError extends NotFoundError`. A plain object is not a constructor, so the runner's load threw
"Class extends value #<Object> is not a constructor or null". That was 5 written tests of one pull request on the stored
records. Lean batch 16 still writes the same text (out/repro/lean41862.json).

**Lean's own world.** The export is lean's fake of it, a callable fake, so it is constructible and has a prototype, and
lean's run went on past the load. Only the writer disagreed, in its target. fake.mjs is unchanged.

**The rule.** When the member has a handle behind it (`base`), it is written on a function target:
`Object.assign(function () {}, o)`, where `o` is the object of mocks as before. Its get trap answers `prototype` from the
function, and every other key as before: `o`'s own keys and Object.prototype's names from `o`, and the handle for the
rest. LEAN_BREAK=extend-member: the plain object, as before.

**Reads that differ between the two targets, and what lean's run observed:**
- `typeof`: was `object`, now `function`. Lean's fake is callable, so lean's run saw `function`.
- `prototype`: was the handle's member (a handle), now the function's own prototype object. Lean's fake answers a
  prototype too: a class extends it and constructs.
- A call or a `new` of the member: was a TypeError (not a function, not a constructor), now a call that returns undefined
  and a `new` that returns an object. Lean's run called or constructed its fake without a throw. A throw there in the
  runner was a difference from lean's run, never the code's.
- `name` and `length`: unchanged. The get trap does not read the function's own; it answers from `o`, then the handle,
  as before.
- Object.keys, a spread, `in` and `has`: Object.keys and a spread give `o`'s keys (the mocks) on both targets, since the
  function's own `length`, `name` and `prototype` are not enumerable. `k in member` (the proxy has no has trap) now also
  holds for the function's own names and Function.prototype's (call, apply, bind). Lean's fake is a function too, so it
  holds them as well.
- Members without a handle behind them (`base` null: an object below a node built-in's member, or a jest manual shape)
  are unchanged.

**Test.** tests/extend-member.mjs, in the vi and jest forms:
- a class the load extends from the member constructs;
- a `new` of the member gives an object;
- the driven static is the case's own mock;
- Object.keys gives the mocks only;
- another member is lean's handle.
On lane/batch17 (6ece82b36f) and under the switch, 4 of 10 fail: the extends and the `new`, in both forms. With the
rule, 10 of 10 pass.
