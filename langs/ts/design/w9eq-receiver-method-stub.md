# A receiver's own method whose run asks the world is a stub the test writes (lane w9eq)

The test writer (`exec/new-test.mjs`, `design/new-unit-test.md`) restates a member's calls on a receiver it builds
(`design/w9bj-methods.md`). Before this lane it stubbed modules, globals, environment variables, the clock and the
callbacks a unit was handed. It never stubbed a method of the receiver itself. So when a member's call ran one of its
own receiver's methods (`await this.ensureConnection(id)`), and that method's run asked the world where no stub answers,
the whole case was refused. Some examples: a read of a `Map` of lean's handles, a function handed to a client, a write
to a handle.

A member's bar counts every statement some draw completed, including the draws refused on the world. So the member
then stayed "below the bar". cline#13857 `CloudSessionManager.send` stops this way: every draw past line 1348 enters
`ensureConnection`.

A unit test of a service method does what this lane adds: `vi.spyOn(manager, 'ensureConnection').mockResolvedValue(c)`,
with the value the real call gives.

## Mechanism 1: the calls are recorded (`w9eq-method-calls`, `new-unit.mjs ownCalls`)

`memberCall` puts a recorder on the receiver it built, constructed or plain. The recorder is an own, non-enumerable
member of the instance for each method of the class's prototype chain (not `constructor`, not the unit itself, not a
field holding a function), and it is removed after the call.

Each call is recorded in call order:
- its name;
- its depth: 0 when the member made the call itself, 1 and on when the call was made inside another such call's run
  (`AsyncLocalStorage`, so the depth holds across awaits);
- its arguments;
- `from`/`to`, the positions in the draw's trace and answers its run added;
- `wrote`, the receiver's own fields its run changed;
- its outcome: returned, thrown, resolved or rejected (`pending` when the promise never settled).

Values are shown as `render` shows them, except that a function is an opaque mark. Rendering a function would number
it as an escape the call handed out.

The case record carries the calls as `methods`.

## Mechanism 2: the method the refused request was made in is spied (`w9eq-method-stubs`, `new-test.mjs methodStubs`)

`worldOf` now names the entry it refused on (`entry`). When a case is refused on a request that lies inside the span of
a call the member made itself, the writer does the following:
1. That method is spied, and every call of it is answered: the ones the member made and the ones made inside a
   method that runs for real. Calls made inside another answered call's run go with that run.
2. The requests and answers of the answered runs leave the case's world, and the world is judged again. A request in
   another method's run may name the next spy.
3. A handle a stubbed call handed back is one more input of the case. The member's reads of it after the call make up
   its literal (`inputsOf`), and the case is re-observed on that literal (w9eb).
4. A function the stubbed run handed the world (lean drove it after the call) goes with the run. A case with any other
   drive stays as before.
5. The receiver fields the stubbed run changed are not asserted after the call. When a driven function went with the
   run, no field is asserted, because the drives' writes are in the fields.

A method whose run asked nothing that no stub answers runs for real. A spy of it would hide behaviour the test holds.
The statements of the method's own body are not the unit's: the bar counts the unit's statements only.

## Mechanism 3: the stub in each dialect (`stubsOf` kind `method`, `testText`)

- **vitest and jest:** once the receiver is built,
  `const self_mStub = vi.spyOn(self as any, "m").mockImplementation(() => { throw ... }).mockResolvedValueOnce(v)...`.
  The answers come in call order, and a call past them throws. The calls are asserted as a stub's are
  (`toHaveBeenNthCalledWith`), and `afterEach` restores the mocks.
- **node:test and mocha:** an own member defined on the instance by hand, which records the calls and answers with
  thunks. The instance is the case's own and goes with it.
- The record names the surface `method this.m`.

## Pairs and measures

- **Pairs:**
  - `new_unit_test_method_stub`: `connect` fetches and hands the hub a function, so it is spied.
  - `new_unit_test_method_closed`: `balance` is spied and `format` runs for real.
  - `new_unit_test_method_rejects`: `mockRejectedValueOnce` and the unit's catch path.
- **Unit check:** `tests/new-unit-test.mjs` `w9eq-method-stubs`.
- The lane report has the census, cline#13857 before and after, and what stays open.

## What stays out

- A refusal no request entry names: a static reach entry (`graph`), or a timer the call armed.
- A call that never settled.
- An outcome that holds a world value no input restates.
- A member whose drives are its own.
- One load per test (w9do `loadOther`): a stubbed case whose load drew other values is still dropped. On cline#13857
  `send`, that drops the one case that reaches 10 statements.
