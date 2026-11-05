# w9dr: a member of a host global the sandbox hands on from the realm is no value of the world

Lane w9dr, 2026-11-05.

## The gap

Slice run six-5c0a1523ea-1, mrdoob__three.js#35267~m3: every input of `getPointShadowDepthFn` (PointShadowNode.js) was
refused with "a host global binding `floats` is read without a trap (TSLCore.js:939)". `floats` is a module constant of
TSLCore.js, `const floats = [ 0.5, 1.5, 1 / 3, …, Math.PI, Math.PI * 2, … ]`, read by two top-level loops at load. The
reach walk (`new-unit.mjs unitWorld`) reads TSLCore.js whole (its nodes are Proxies, a dynamic name: `reach.mjs owners`
is null), and the identifier `floats` resolves to its own declaration in the file (the `else` branch: not an alias, not
a global). It is noted because `taintedNames` tainted it: its initialiser mentions `Math`, `globalKind('Math')` is
`host` (HOST_ROWS: the `random` model), and `mentions` tainted a constant for any read of a world global, whatever
member it read. So neither an alias without declarations nor a JavaScript file outside the typed reading: the checker
held the file and resolved `floats`; the taint read `Math.PI` as the world's.

The sandbox (`run.mjs`) builds Math as `Object.create(Math)` with `random` overridden, and Date as a Proxy that answers
`now`, a construction and a call from the virtual clock and every other member from the realm. Math.PI, Math.floor,
Date.UTC are the language's own: no trace entry, no answer, the same value on every side.

## The rule

- `world.mjs HOST_ROWS`: a row whose model is the realm's object with named members overridden lists them in `answers`
  (Math: `random`; Date: `now`). A row without `answers` (process, console, crypto, performance, fetch, the timers, the
  storage, the global object) is the world's whole, as before.
- `world.mjs realmMember(name, member)`: a member of a host global its row does not answer is the realm's own.
- `new-unit.mjs taintedNames` (`mentions`, through `realmRead`): a world global read as the object of such a member
  (`Math.PI`, `Math['floor']`, `Date.UTC(…)`) taints no constant; the walk goes on into the rest of the initialiser, so
  `[Math.PI, Math.random()]` stays tainted. The global itself, held (`const M = Math`) or called (`Date()`), stays the
  world's.

## Break

- `w9dr-realm-members`: every member of a host global is the world's, as before.

## Checks

- pair `new_unit_test_load_realm_member`: table.js (a JavaScript module, read whole because its node is a Proxy;
  constants from Math.PI, Math.floor and Date.UTC read by top-level loops at load) reached from candidate.ts `scaled`:
  a `new:proposed-test`, no `new:coverage`. jitter.js (the same shape, a constant drawn from Math.random) reached from
  `seeded`: refused, "a host global binding `seeds` is read without a trap (jitter.js:6)". Red on cc4e509af0 (scaled
  refused on `steps`), green, red under the break.
- `new_unit_test_load`, `callee_fact`, `new_unit_test_world`, `new_unit_test_world_stubs`, `tests/new-unit-test.mjs`,
  `tests/w9cs-world-model.mjs` stay green; `tests/opaque-unit.mjs --break` exits 1.
