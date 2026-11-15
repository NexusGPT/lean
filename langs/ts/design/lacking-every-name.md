# lacking-every-name: jest's virtual module answers every name as lean's handle does (lane q-runner)

## What was missing
A module the runner cannot resolve (runner-lacks, hs-newunit-world's absent packages) or one lean's loader held as a handle
(held-undeclared) is mocked in a jest text as a virtual module: `jest.mock(spec, () => { …; return { ...m, default }; },
{ virtual: true })`, where `m` holds the names lean listed (the unit's file's imports, the names the run's importers bound).
A module deeper in the load that binds a name nobody listed reads `undefined` where lean's handle answered a handle:
react#36253's `ReactFabricEventEmitter.js:45` `const {customBubblingEventTypes, customDirectEventTypes} =
ReactNativeViewConfigRegistry` (a name of `react-native/Libraries/ReactPrivate/ReactNativePrivateInterface`, which
`ReactNativeResponder.js` never imports) fails the suite: `Cannot read properties of undefined (reading
'customBubblingEventTypes')`. vitest's form already answers every name (a Proxy over the module, `has` true for every
string, `get` falling back to lean's handle: design/hs-proposed-runs.md); jest's did not.

## The rule (exec/new-test.mjs handleStub)
A jest virtual module returns the same object as a Proxy: a name the object holds is its own, any other string name lean's
handle's (`__esModule` excepted, so babel's interop reads no ES module flag off the handle), and `has` holds every string
name. A module the runner resolves (not virtual) keeps the names lean listed, as before.

## Count
It carries held-undeclared and runner-lacks where the load goes deeper than the unit's own imports; measured by hand on
react#36253 (below). No file of the count is held by this alone.

## Limits
- lean's runner model (new-unit.mjs link) reads a stand-in's names by `Object.keys` and links an unlisted one to a gap, so
  its self-check of such a text says "not modelled: the name … of the stand-in" and the repository's runner decides
  (runnerDecides). Making the model read `in` was not done: a model that then follows the load and fails a case would drop a
  test the runner passes.
- The text is longer by one Proxy per virtual module; no pinned pair text changed (the suites below).

## Switch
`LEAN_BREAK=lacking-every-name`: the names lean listed alone, as before.
Test: `node tests/lacking-every-name.mjs` (3 checks: the text, the not-virtual form unchanged, the text in a real jest where
a module deeper in the load binds another name), `--break` 2 red (`Cannot destructure property 'types' of 'registry'`).

## Measured by hand (react#36253, the bench's install b14b5f9ea0752fcb2234ba41 with workspace links re-pointed, the
checker's command)
ReactNativeResponder.js isStartish and getShouldSetEventName, lean's texts in react's jest:
- both rules off (held-undeclared, lacking-every-name): both files fail "This module must be shimmed by a specific renderer";
- held-undeclared alone: both fail `Cannot read properties of undefined (reading 'customBubblingEventTypes')`;
- both on: 2 of 2 cases pass in each file.
CPU: none at run time (one Proxy in the written text).
