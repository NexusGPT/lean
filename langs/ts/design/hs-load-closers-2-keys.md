# hs-load-closers-2: a key listing of a handle the test restates

## The gap

A key listing (`Object.keys`, `Object.values`, `Object.entries`, a spread, a for-in) of a handle of lean's world is a
`keys` request (fake.mjs fake, the `ownKeys` trap). Two readers refused it whatever the handle was:

- at load, new-unit.mjs loadAsk closed the load stubs on it (`a write, a key listing, a fault: the stub restates no such
  answer`), so every module binding set at load closed too and the unit got no test;
- in a case's trace, new-test.mjs worldOf's request loop admitted get, call, new and fault only (w9ed's literalAnswers let
  a listing of an input handle through, nothing else): `keys <path>: a request no stub answers by itself`.

And lean's own answer was not the one a test's stub gives: a callable handle (every handle but w9ed's plain object) held
its path, `__fakePath`, as an enumerable own key, so `Object.values(handle)` was `['module:pkg.NAME']`, a list of one of
lean's bookkeeping strings, where the test's handle stub (handleStub: a proxy of a function) lists none.

n8n#41805~h2 stopped there: the caller isSandboxWorkspaceInitialized imports the langsmith tracing module dynamically,
which loads tool-ids.ts, whose top level is `Object.values(AGENT_BUILDER_TOOL_NAMES)` of @n8n/api-types, a package the
test stubs at load (`keys module:@n8n/api-types.AGENT_BUILDER_TOOL_NAMES: a request no stub answers by itself`).

## The rule

A key listing of a handle the test restates is the restated object's own listing:

- a member of a package the test stubs at load (new-test.mjs `stubbedMember`: `module:<spec>.<member>` with `<spec>` among
  the case's `loads`): the stub's handle lists no key;
- a handle a stub made (a call's answer, a value held below it: restated as the literal of the reads the case made of it)
  and an input's handle (as w9ed had it): the literal's keys are the members the unit read, and the case is re-observed
  on the literal (w9eb), which keeps it only where the literal's outcome is lean's.

worldOf judges the listings after its answers loop, once the handles the stubs make are known (`restatedKeys`); loadAsk
counts a listing of a member of a faked package as that package's request, so the package is stubbed at load. A listing
of a package's namespace itself (the stub's export names), or of a handle no stub restates, stays refused.

The fidelity half (fake.mjs fake): a callable handle's path is no enumerable key, as a plain handle's never was. It is
read through the get trap (`__fakePath`, `__isFake`) by every reader of lean's own; nothing enumerated it on purpose.
So lean's listing is the stub's: none, and the self-check (the test under lean's runner model) holds.

Nothing names a package, a repository or a unit: the rule reads the request's op (`keys`) and whether the handle it
lists is one the test restates.

## The pair

`tests/pairs/new_unit_test_load_keys`: tools.ts's top level is `Object.values(TOOL_NAMES)` of the package tool-names;
`toolCount` reads that list (the listing ran at the load of a module the unit's file imports: loadAsk);
`lazyToolCount` also imports lazy-tools.ts dynamically, whose top level is `Object.keys(TOOL_NAMES)` (the listing runs in
the case's trace: worldOf). Each gets a proposed test that stubs tool-names at load and passes its self-check.

- on the base (ff342b76f8): both refused (no test), red;
- with the rule: 4 checks pass;
- `LEAN_BREAK=hs-load-closers-2-keys`: both refused again, red;
- `LEAN_BREAK=hs-load-closers-2-handle-keys`: lean's handle lists its path, the list has one element in lean's run and
  none under the stub, and both tests fail their self-check (`the test does not pass under lean's runner model`), red.

## Measured

n8n#41805~h2 by hand (one.py, NEW=1): on the base the 4 calls through isSandboxWorkspaceInitialized stop at
`keys module:@n8n/api-types.AGENT_BUILDER_TOOL_NAMES`; with the rule the listing passes and the stop moves to the
langsmith module's own package (`call module:@opentelemetry/api.context.active: a package the run did not link by name`,
lane rule hs-load-closers-2-call-links) and, for 3 of the 4 calls, to their re-observation on the literal input.
