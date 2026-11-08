# hs-load-closers-2: a package the call's dynamic import links is a package the run linked by name

## The gap

The writer stubs a package member a case calls only when the package is one the run linked by name: new-test.mjs
surfaceOf finds the request's specifier among `specifiers`, which new-unit.mjs runNew takes from each input's load
(`loaded.fakes`, a copy made when the load ends). A module the unit imports dynamically loads when the call runs the
import (loadCandidate importModuleDynamically, lane w9er), and the loader links that module's packages then, by name, as
it links the load's own (link, fake: `fakeNames`). Those names never reached `specifiers` (the cache keys runNew adds
are `module:` paths, which the writer drops), so a case's call of such a package's member was refused: `call
module:<spec>.<member>: a package the run did not link by name`.

n8n#41805~h2 met it once its key listing passed (design/hs-load-closers-2-keys.md): the langsmith tracing module the
caller imports dynamically calls `context.active()` of @opentelemetry/api.

## The rule

After each call, every package the loader has linked by name so far (loadCandidate `linked`, a live read of
`fakeNames`) is one of the run's specifiers, as the load's packages are. The case's call of its member is stubbed by the
test's module mock, which the runner applies to the dynamic import as well (vi.mock and jest.mock hoist over the whole
module graph of the test file), and the test's run under lean's runner model checks the outcome. Nothing else changes:
a package the call did not link stays unnamed, a request no stub answers stays refused.

## The pair

`tests/pairs/new_unit_test_call_links`: `ping` imports client.ts dynamically; client.ts imports `post` of the package
wire-kit and the call's answer decides the outcome.

- on the base (ff342b76f8): the cases that reach `post` are refused, the closed calls complete 2 of 4 statements, below
  the bar, no test: red;
- with the rule: a proposed test (`vi.mocked(stub_wire_kit.post).mockReturnValueOnce(...)`, 2 cases, both pass the
  self-check, 4 of 4 statements): green;
- `LEAN_BREAK=hs-load-closers-2-call-links`: as on the base, red.

## Measured

n8n#41805~h2 by hand (one.py, NEW=1, with the keys rule): the 1 call that reached `context.active` moves on to `call
module:@opentelemetry/api.context.active: a member of a value the package answered` (a member of a package's member,
`context.active`, which surfaceOf reads as one identifier only).
