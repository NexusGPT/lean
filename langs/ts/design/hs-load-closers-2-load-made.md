# hs-load-closers-2: a value the load made from a package, used by the call

## The gap

A module binding set at load from a package (`export const store = new Store()`, `const ioTraceScope = new
AsyncLocalStorage()`, `const client = createClient()`) is a handle of lean's world: the fake answers the construction or
the call with a handle named by its count (fake.mjs `made`/`request`: `new <path>#k`, `<path>()#k`), kept per name. Two
things went wrong when the unit's call used it.

1. lean's own run (new-unit.mjs, the five places a draw starts its call after the load): the count of each fake's calls
   and constructions started again at the call (`env.calls.clear()`), so the call's first `new Store()` was named `#1`,
   the name of the store the load had built, and the fake answered it with that very handle. The unit met one object
   where the program makes two: `new Store() === store` held in lean's run, and requests on the two were one handle's.
   n8n#41805~h2 showed it: the AsyncLocalStorage that langsmith-tracing.ts builds at the call was answered as
   sandbox-tracing.ts's own, built at load, and the getStore calls of both were one literal's in the test, three calls
   where the test makes two.
2. The writer: a request of the case on that handle (`call new module:store-kit.Store#1.get`) named no surface a stub
   answers (new-test.mjs surfaceOf: `a request no stub answers by itself`), though the package is stubbed at load and its
   construction is the stub's.

## The rule

- lean's run: the count goes on from the load's (`pastLoad`), so a handle the call makes is never one the load made.
- loadAsk lists the handles the load made: each call or `new` of a named member of a faked package, `k`-th by its
  count, and whether the load itself asked something of the handle (`atLoad`). The case's record carries the list
  (`load.made`).
- worldOf: when the package is stubbed at load (`loads`) and the load asked nothing of the handle, a request of the case
  below it makes it one of the case's made handles: restated as the literal of the reads the case made of it (inputsOf),
  as a handle a stub made at the call is.
- The test: the load stub's member answers, in the load's order, the k-th call a forward (handleStub: a callable proxy,
  as lean's handle is callable, whose reads, `in`, writes and calls go to the literal the running case set in the mock's
  `leanMade`), then a handle of lean's kind; each case sets its literal (`<stub>.<member>.leanMade.set('<handle>',
  input_…)`) after building it. The case's own calls of the member take their answers once each, as before.
- The load's calls of a member a case asserts are no request of the case: a case of such a test starts with
  `vi.clearAllMocks()` (records only; the answers set later stay), so `toHaveBeenCalledTimes` counts the case's calls.

A handle the load used itself, a package not stubbed at load, a default export's construction, node:test and mocha stay
as before (refused). Nothing names a package or a unit: the rule reads the load's trace (a construction or a call of a
package member) and the paths of the case's requests.

## The pair

`tests/pairs/new_unit_test_load_made`: store.ts is `export const store = new Store()` of the package store-kit.
`current` calls `store.get('k')`; `fresh` returns `new Store() === store`.

- on the base (ff342b76f8): current below the bar (its cases that call `get` refused), fresh's test fails its self-check
  (lean's outcome `true`): 2 of 4 FAILED;
- with the rule: 4 checks pass (current: 5 cases, `leanMade.set("new module:store-kit.Store#1", …)`; fresh: `false`);
- `LEAN_BREAK=hs-load-closers-2-load-made`: 2 FAILED (current refused; fresh's test counts the load's construction);
- `LEAN_BREAK=hs-load-closers-2-load-numbering`: fresh FAILED (lean's run answers the call's store with the load's).

## Measured

n8n#41805~h2 by hand: with rules 1 and 2 the 4 calls through isSandboxWorkspaceInitialized were refused or dropped (the
conflated AsyncLocalStorage); with this rule 2 calls reach their re-observation and are dropped there on a module mock
that lacks a name a module loaded at the call imports (`runInSandbox` of @n8n/agents/sandbox): rule
hs-load-closers-2-mock-names.
