# w9co2: the browser's objects exist in the sandbox only where the repository's environment has them

## The gap

Lane w9co (design/w9co-platform-globals.md) put lib.dom's 609 names (590 classes, 19 host objects) into every sandbox
as real base classes and typed fakes, whatever the repository. Code written for Node meets them too: a module that
probes for a browser (`typeof document !== 'undefined'`, `typeof window`, `typeof location`) takes the branch its real
environment never runs, and a read of `document` answers where the real environment throws. On the shared head the
whole suite showed three pairs flipped by that merge alone: `lib_axios` (lane B `own` ASK, expected WITNESS),
`bench_drops` (`warn` WITNESS and `report` PASS-bounded, expected ASK) and `new_unit_test_imports` (`gauge` got a
proposed test, where its reach should stop at `names document`).

Lane w9cy (design/w9cy-environment-from-test-setup.md, exec/environment.mjs) already reads the environment a package's
own tests run in from its test configuration. This lane makes that reading decide whether the browser's objects
exist.

## The mechanism

One predicate, `hostObjects(reading)` in exec/environment.mjs, says whether the environment holds the browser's
objects. It is true under a browser kind the repository states:
- `jsdom` or `happy-dom`, from vitest `test.environment`, jest `testEnvironment` (config file or the package.json
  `jest` key), a custom jest environment file whose base is one, a file's `@vitest-environment` / `@jest-environment`
  docblock, or a vitest `environmentMatchGlobs` glob that holds the file. When a jest wrapper script picks the
  config, every config file the wrapper names is read, and if all of those that state a `testEnvironment` agree, that
  is the kind (React's `scripts/jest/jest-cli.js` names six configs, all extending `ReactJSDOMEnvironment`);
- `browser`, from vitest's browser mode (`test.browser.enabled`), or a package that no unit-test runner reads whose
  `test` script (and the scripts it runs by `npm run x`) runs its tests in a browser page. That means the script runs
  a browser test runner (karma, web-test-runner), or runs `node <file>` where the file imports a browser driver
  (puppeteer, playwright, selenium-webdriver, webdriverio). three.js states its kind this way: `test-unit` is
  `node test/unit/puppeteer.unit.js --testPage=UnitTests.html`.

It is false under `node`, under a runner's default, under a custom environment lean cannot place on a browser base,
and with no configuration at all.

The predicate's readers:
1. `exec/fakes/web/index.mjs` `GLOBAL_SETS`: each behavioural set says whether it is a browser's. The web fakes
   (fetch, URL, AbortController, storage) are always held. The platform set is held only when `hostObjects` holds for
   the environment's reading. An environment that no sandbox reads (a fake's own test, conformance/fakes.mjs) is the
   catalogue and holds every set. A sandbox whose reading is still pending (`env.environment === null`) holds none.
2. `exec/run.mjs` `sandbox`: the global object starts without the platform set. `installEnvironment` reads the
   environment before the unit's module loads, then adds the sets that kind holds, before the kind's other host names
   (w9cy's generic world fakes for names outside w9co's set).
3. `exec/new-unit.mjs` `platformTrap`: a trapped use of a platform object counts as a recorded read of its fake only
   where that fake exists, so under node `names document` stays the reach stop.
4. The record names the kind: `bound.environment[].kind` and the `new:environment` row (w9cy's fields).
   `globals.hostObjects` follows the same predicate.

Under node, a unit that reads `document` gets what it got before w9co: the name is absent. At load this is the failure
it always was (`isBridgeName` refuses a lib.dom name). In a call, both sides throw the same ReferenceError. There is no
world handle for it, because the real environment holds none.

Nothing names a repository, a package of the code under test, or a global. The lists are the runners' and drivers' own
names, as `RUNNERS` and `RUNNER_SCRIPT` already are.

`LEAN_BREAK=w9co2-platform-by-kind`: `hostObjects` is true everywhere, as w9co had it.

## Tests

- Pairs, red on the shared head and green here: `lib_axios`, `bench_drops`, `new_unit_test_imports`.
- New pair `env_node_document` (vitest `environment: 'node'`): `where`, `heading` and `hostOf` are PASS-bounded. Each
  is WITNESS under the break (`bUnder` and `break` rows; lib-break 3 of 3).
- `env_no_config` (no configuration): `heading` is back to PASS-bounded, its row reads `hostObjects: 0`.
- w9co's pairs (`platform_reads`, `platform_extends`, `new_unit_platform`) now declare their browser kind in their
  fixture config: a vitest jsdom config, a jest `testEnvironment: 'jsdom'` in package.json, a vitest happy-dom config.
  Their w9co break rows now name `w9co-platform-globals,w9cy-environment-kind`: under a browser kind, w9cy's generic
  host fakes answer when w9co's typed set is off.
- `tests/w9co2-platform-by-environment.mjs` covers the predicate over every way of stating a kind (14 packages) and a
  module's view of `document`, `HTMLElement` and `location` in the sandbox under node, no configuration and jsdom.
  Each check turns red under `--break`.
- `tests/run.mjs`: a candidate-only step is keyed by every file of its pair folder (lane B's steps already were), since
  a config file beside the unit decides its kind.

## Open (m-hard-ask, 23 Nov, recorded by the lead, not built): the global object without the host's names

The state found: where the repository states no browser environment, the platform set is absent (the rule above), yet
the global object is still reachable as `window` (exec/bridge.mjs, design/bridge-fake.md), and the bridge leaves every
lib-declared name absent (exec/bridge.test.mjs asserts `w.location === undefined`). A unit's own browser guard
(`typeof window !== "undefined" ? window.location.origin : undefined`) then sees a browser and meets a non-browser: it
throws `TypeError ... reading 'origin'` on every input, a state no real host makes (Node has no `window`; a browser has
both). Bare `location.origin` throws `ReferenceError`, as Node does. Shown on stand-ins on candidate 41c (the helper's
out/q3/probe3). Count: 1 file, 2 units of the stored results, under the build line of 3 files; its effect is in the safe
direction (the unit throws on every input and its row stays open; no file is decided wrongly by it).

The form of a repair, if the class reaches 3 files: the host kind is a fact of the world, drawn per input where the
repository states none, as the bridge already draws a name's presence (bridgePresent): on some inputs a browser
(`window` and the platform set both there), on the others not a browser (`typeof window` is "undefined"), the same on
both sides of one input, so both arms of a `typeof window` guard run. The owner's decision of 31 Oct (design/bridge-fake.md)
rules the fake for a name no lib declares; it does not rule whether the global object is named `window` where no browser
is stated, so it does not forbid this repair, but a repair that removed `window` there on every input would cost the
applications that decision was made for: hence a draw, never a removal.
