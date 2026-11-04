# w9cq: a value a module took from the world at load is a stub the proposed test states

Lane w9cq, on the new-unit test writer (design/new-unit-test.md) and its world stubs (design/w9al-world-stubs.md,
design/w9as-merge.md).

## The gap

The writer refused a case when the unit's reach (new-unit.mjs `unitWorld`) named a place where the call might read a
world value that no trap sees. Lean's own records show three such places:

- a module binding that loading set by asking a package (`export const schema = z.object(...)`, a class a DI package
  decorates, a top-level statement that ran at load);
- a package's binding read as a value (`instanceof NotFoundError`, `ScriptTarget.Latest`);
- a handed-out function whose outcome holds one of those values.

The refusal reads "a call that asks the world where no stub answers (... the unit's reach: ...)". A related one is "a
call whose arguments or outcome hold a value of lean's world" when the outcome carries such a handle.

The census (`lane/w9cq-load-time-world-values-result.md`) counts these. Hard set (lean c509c4c9a9): 11 units on load,
25 on a package value. dev8: 21 and 23. Easy s75: 15 on a package value.

## The rule

A test may state what lean's run saw at load only if the test's world at load is the world lean's run had. So:

1. **Which packages are stubbed at load** (new-unit.mjs `unitWorld`, `loadAskedSpecs`, `withLoad`). Each reach entry
   keeps the packages that answer it, beside the entry. This uses a non-enumerable `load` on the reach array, so every
   existing reader of the strings is unchanged.
   - What loading asked is answered by every package loading asked past the linker's own reads.
   - Such an entry is answered only when every request at load reached a package the run linked by name. A global,
     the clock, or a behavioural fake (lean's fs or process model, `loaded.modelled`) answers with a value no handle
     restates, so the entry keeps its refusal.
   - A package binding read without a trap is answered by its package. For a module constant made from packages, that
     is the packages its file imports.
   - A read of a package member that lean answered with a handle (an enum member, a class's `prototype`) adds its
     package (new-test.mjs `heldRead`).
   - A case is stubbed at load (`loadsOf`) only when every entry of its reach is answered. Never in node:test or mocha,
     which have no module mock by default.
   - **The whole reach, not its first three entries.** Before this lane the walk stopped at three entries (a repeated
     one counted), since any one entry refused the case. Acceptance needs all of them. Past the three it shows, the
     walk reads on only while every entry so far is answered, only through owners of files it has already read, and
     for at most 64 owners (`REACH_OWNERS`).
     - Reading a new file makes the checker bind it. On n8n#42112 the unbounded walk read 554 owners in 136 files where
       the old walk stopped at 17, 14–19 s per walk, and `AppProtectedResource.resolveByUrl` drew 2 calls instead of
       60.
     - A walk stopped by either bound did not read the reach whole. That reach answers nothing at load.
     - The three entries shown, and so every record's text, are unchanged.
   - A behavioural fake's answer at load is found from the models' memo of the load's own lookups. `env.modelOf` would
     make a model the load never made, which changes the environment the unit then runs in.
2. **The stub is of lean's kind** (new-test.mjs `handleStub`). `vi.mock(spec, factory)` (or `jest.mock`) exports a
   handle for every name the run's importers bind from the package (new-unit.mjs `loadCandidate` `links`). A member a
   case calls stays the w9al mock with its answers. The handle behaves as lean's fake does:
   - a member read is a handle, kept per member;
   - a call or `new` answers a fresh handle;
   - `then`, symbols, `__esModule` and `asymmetricMatch` read nothing, so the runners see no promise, no module
     wrapper and no matcher;
   - a decorator applied (a class handed first, or a target with a member's key) answers nothing. The class stays the
     class, as lean's loader keeps it, and as TypeScript's own `__decorate` keeps it when the decorator returns nothing.
3. **A handle the outcome holds is stated, never guessed** (new-test.mjs `boundOf`, `toSource`, `bindingSpec`).
   - A handle a module binding holds once the graph has loaded (new-unit.mjs `heldBindings`) is that binding. The test
     imports it, using the specifier the unit's file uses for that module (an alias stays an alias), and asserts
     identity.
   - A handle that is a member of a stubbed package (`module:<spec>.a.b`) is that member of the stub,
     `stub_<spec>.a.b`.
   - This also covers a handed-out function's outcome (w9am drives).
   - Any other handle stays a value no test restates.
4. **The proof is the self-check.** The test runs under lean's runner model with the factories linked in place of the
   packages (new-tests.mjs `mockModules`). The module loads under the stubs, so every value the unit reads at load is
   the stub's in the model, as it will be in the repository's runner. The case's outcome must equal what lean saw. The
   model's equality is `Object.is` first, so a bound handle compares by identity.

A stub is still no fact. The test asserts the unit's values, and the stubs answer what lean recorded (a handle where
lean's fake gave a handle).

## Breaks

- `LEAN_BREAK=w9cq-load-stubs`: no entry is noted, and each stays the case's refusal.
- `LEAN_BREAK=w9cq-held-bindings`: no handle is bound.

Checks: tests/new-unit-test.mjs (w9cq rows) and the pair `new_unit_test_load`.

## What it does not do

- **A value a behavioural fake gave at load** (a file read, `process.argv`, the clock). Lean does not log answers
  during load (fake.mjs `answerOf` is off while `env.loading`), so no stub can restate them. They keep their refusal,
  and the reason names the load request. Restating them needs fake.mjs to log load-time answers; that file is held by
  the merge lanes, and the result file says so.
- **A request on a handle during the call** (`schema.parse(x)`). This is still "a member of a value the package
  answered", as before.
- **A unit whose reach names a global** (`names document`, `names process`), a dynamic import, or an import the checker
  cannot follow. Unchanged.
- **The repository's own runner** may differ from lean's model in ways the model does not see. For example, a React
  hook called outside a component works under lean's host React and not under the real one; that is a limit of the
  writer before this lane. The checker's step 7 runs the proposed test on the candidate with the repository's runner.
