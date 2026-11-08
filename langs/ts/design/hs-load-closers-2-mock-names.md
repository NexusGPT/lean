# hs-load-closers-2: a module mock holds every name the run's importers bind

## The gap

A package the test mocks without a stub at load (new-test.mjs stubsOf, the plain module mock: a case calls a member, the
load asked nothing of it) held the names the unit's own file imports and the members a case calls. The runner links every
importer of the package against the mock, not the unit's file alone: another module of the graph that binds another name
of it (a sibling the unit imports, a module the call imports dynamically) fails its import (`The requested module 'x'
does not provide an export named 'y'`), the test file does not load, and the test fails its self-check. vitest's own mock
refuses so too (`No "y" export is defined on the "x" mock`).

n8n#41805~h2 met it once its case got past the load-made AsyncLocalStorage (design/hs-load-closers-2-load-made.md):
sandbox-setup.ts binds `getWorkspaceRoot` of @n8n/agents/sandbox, which the case calls; sandbox-fs.ts, loaded with it,
binds `runInSandbox`.

## The rule

The mock starts from every name the run's importers bind from the package (lean's loader records them per package:
`links`, the load's and the call's), as the unit's own imports were held: each a mock function, a case's called member
answered once per call as before. Nothing else changes (a stub at load already held the linked names, handleStub).

## The pair

`tests/pairs/new_unit_test_mock_names`: candidate.ts binds `post` of wire-kit and imports client.ts, which binds `retry`
of it; `ping` calls `post`, the load asks nothing.

- on the base (ff342b76f8): `the test file did not load: The requested module 'wire-kit' does not provide an export named
  'retry'`, no test: red;
- with the rule: a test whose mock holds `retry: vi.fn()`, self-check passes: green;
- `LEAN_BREAK=hs-load-closers-2-mock-names`: as on the base, red.

## Measured

n8n#41805~h2 by hand: see final.md (the measure after this rule).
