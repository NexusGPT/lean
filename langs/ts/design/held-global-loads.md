# held-global-loads: a held global's requests at load are the preamble's handle's (lane p-load-world)

## What was missing
A global no scope declares (a browser extension's `chrome`, typed by an ambient declaration only) is answered at load by
lean's handle (new-unit.mjs loadCandidate `hostGlobal`, kept in `heldGlobals`), and since lane hs-newunit-world the proposed
test states the same handle before the unit's module evaluates where the runner holds no value of that name
(new-test.mjs loadPreamble: `if (!("chrome" in globalThis)) globalThis["chrome"] = handle()`). loadAsk still took every
request of it at load as one no stub restates: react#35208 evalInInspectedWindow.js
`chrome.runtime.onMessage.addListener(...)` at its top level closed the load stubs of all three new units
(`the load stubs are closed by: get global:chrome.runtime, get global:chrome.runtime.onMessage, ..., call global:chrome.runtime.onMessage.addListener`).

## The count (447 public pull requests, rs-a-full / rs-b-full)
Of the 45 files held by the two load causes alone, react#35208 has a held global's navigation as its closers (with the
listener's run at load, which load-drives answers). Checkmate#3975's `__CHECKMATE_CONFIG__` reads look alike but the
global is not one the load held (the closer stays).

## The rule
In loadAsk, a get, call or new whose path is below `global:<name>` with `<name>` in the load's `heldGlobals` is neither a
closer nor an answer (the preamble's handle answers it, as a faked package's stub answers the package's paths); the case's
load lists the globals so (`load.globals`). A write on it (set, define, delete) closes the load stubs as before. node:test and
mocha write no preamble: loadsOf refuses such a load there.

## Limits
- A held global the runner does hold (a name its environment sets) is the runner's value in the test, not lean's handle,
  as for every preamble global (lane hs-newunit-world).
- lean's handle for a typed global may answer a typed primitive where the preamble's handle answers a handle; the same
  holds for a faked package and its stub, and is judged by the case, as before.

## Switch
`LEAN_BREAK=held-global-loads`: every request of a held global closes the load stubs, as before.
Test: `node tests/held-global-loads.mjs` (4 checks), `--break` fails 2.

## Measured by hand (`check.mjs --n 30`, lane tree, with load-drives)
react#35208 (head 99a1740259) packages/react-devtools-extensions/src/main/evalInInspectedWindow.js:
before, all three units refused for the load (closers above); after, handleEvalInInspectedWindow gets a proposed test
(22 usable, 2 cases, 2 of 2 pass in lean's runner model); evalInInspectedWindow and fallbackEvalInInspectedWindow stop at
case requests (`get global:chrome.devtools: a global read as a value`, a function driven after a timer), another cause.
The file does not flip. Checkmate#3975 IncidentModal unchanged.
