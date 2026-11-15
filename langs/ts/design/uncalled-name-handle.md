# uncalled-name-handle: a mocked package's name the unit's load calls

## What was missing

A test lean writes for a new unit mocks each package the unit's cases ask (exec/new-test.mjs `stubsOf`). The mock holds
every name the run's importers bind from the package. A name a case calls is a mock function the case answers. Every
other bound name was a bare mock function too: it answers `undefined`.

The unit's module may call such a name when it loads: a decorator at a class's definition (`@Injectable()`), a module
binding (`const log = createLogger()`). In lean's own run the package is a recording fake: the call answers a handle, and
a decorator applied answers nothing, so the class stays the class. In the repository's runner the bare mock answers
`undefined` and the import fails before any case (`decorator is not a function`), or a later read fails
(`Cannot read properties of undefined`).

Counted on the even half of the 447 pull requests (fin11-a, proposed tests that did not pass in the runner): 11 units end
with `decorator is not a function` (n8n, immich).

## The rule

A bound name of a mocked package that no case calls is a mock function whose implementation is lean's handle
(`handleSource`): a call answers a handle, a decorator applied answers nothing, `new` answers a handle. A name a case calls
stays a bare mock function the case answers once per call.

## Limits

- After `resetAllMocks` some runner versions drop the implementation; the load has run by then, and no case calls the name.
- node:test's module mocks (`mock.module`) are unchanged.

## Switch

`LEAN_BREAK=uncalled-name-handle`. Test: `tests/uncalled-name-handle.mjs`.
