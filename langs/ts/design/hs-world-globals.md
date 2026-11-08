# hs-world-globals: a host global's member typed a primitive, read at load or at run

## The gap

A unit's module (or a module it loads) reads a member of a host object as a plain value: `navigator.userAgent`,
`navigator.language`, `navigator.onLine`, `document.title`, `screen.width`. lib.dom.d.ts types each one as a primitive.
lean's writer could not restate any of them:

- **The engine's objects.** The platform set (exec/fakes/web/platform.mjs, lane w9co) left out every name the host engine
  holds, so it would not shadow what the sandbox hands on. Among lib.dom's host objects Node 24 holds four: `console`,
  `crypto` and `performance`, which lean's sandbox models itself (world.mjs HOST_ROWS), and `navigator`, which it does not
  model (design/lib-globals.md leaves it absent). Under a browser kind the environment then answered `navigator` with an
  untyped fake (`global:navigator`, environment.mjs environmentGlobals). `navigator.userAgent` was a handle, and a regex
  test coerced it to a drawn string. A test cannot restate a handle that only its coercion read.
- **The member read.** A read of a platform object's member was answered (a typed draw, after w9co) but restated
  nowhere. At load, fake.mjs readAnswer kept load answers of the behavioural models alone, so loadAsk closed the load
  stubs on `get global:navigator.userAgent`. A module constant made from such a read (`const BASE = document.title`) was
  tainted by the platform global (taintedNames), and its note named no stub. At run, surfaceOf refused it as `a global
  read as a value`.
- **The bound of a package-free walk.** Once the load is open, the writer reads the unit's reach on (w9ds resumeReach)
  under its own 20 s bound. A load that faked no package but walked a large graph (three.js: the built
  `build/three.webgpu.js`, 86k lines) stopped there. loadsOf refused every case (`the load stubs are closed by: the reach
  not read whole (its walk stopped at the writer's own bound of the resumed walk)`), though no module stub could be
  missing. worldOf already judges such a walk by the case's own trace (lane w9ek rule 2, `unbounded`). loadsOf did not.

## The rules

1. **An engine object the sandbox does not model is a platform object** (platform.mjs `engineObject`). A lib.dom
   `declare var X: Interface` whose name the engine holds as an object, and which HOST_ROWS does not model, is in the
   platform set with its declared type. Today that is `navigator: Navigator`. It is held only under a browser kind
   (index.mjs GLOBAL_SETS, lane w9co2). An engine class (URL, Event) stays the sandbox's.
   LEAN_BREAK=hs-world-globals-engine-objects.
2. **A platform object's member typed a primitive is a member answer** (platform.mjs `platformMember`). This covers
   `get global:<object>.<member>` where the object is a platform object and the member's declared type is a
   string, number, boolean, literal, null or undefined, or a union of these. A method, an object-typed member
   (`navigator.clipboard`), an undeclared member and a member of a member are excluded. Its readers:
   - at load, fake.mjs readAnswer keeps lean's answer (`loadAnswers`), and new-unit.mjs loadAsk restates it as a
     `member` answer. stubsOf then writes, in the hook that imports the unit (lane hs-newcode-load's place):
     `Object.getOwnPropertyDescriptor(navigator, "userAgent")`, then
     `Object.defineProperty(navigator, "userAgent", { value: …, configurable: true, … })`, the import, and the
     descriptor put back;
   - a module constant made from such reads alone has its own taint kind (taintedNames `RESTATED`, read through
     `platformRead`, where the environment holds the platform's objects). Its note carries the load's stubs: answered
     when the load is open, closing when it is not, like a `set at load` note;
   - at run, new-test.mjs surfaceOf returns the `member` surface (lane w9cs's member stub). The case defines the member
     to lean's value and puts it back.
   This is the same restatement lane w9cs and w9do write for a modelled host global's member (`process.platform`). The
   runner's own object is the target: jsdom's and happy-dom's `navigator` and `document`, and Node's own `navigator`.
   LEAN_BREAK=hs-world-globals-member.
3. **A package-free walk the writer's bound stopped gives the load's stubs** (new-test.mjs loadsOf `packageFree`). The
   load must have faked no package, the walk must not be early, every note it read must be answered, and the load's
   requests must have restated answers. Then the case is judged on what the walk read, and the rest of the reach by the
   case's own trace, as worldOf does (w9ek). LEAN_BREAK=hs-world-globals-package-free.

4. **`typeof` of a platform object is no stop where the environment holds it** (new-unit.mjs platformTrap
   `platformTypeof`). Under a browser kind, `typeof navigator` and `typeof document` read `'object'` on every input:
   lean's typed fake is a plain object, and jsdom's or a browser's object is too (w9co: "the host is a browser on every
   input"). Before rule 1, `typeof navigator` named an intrinsic and never stopped the walk. Once navigator was a platform
   object, every guard `typeof navigator !== 'undefined'` became a `names navigator` stop, and the dev corpus measured it:
   three.js#34379 `GLTFMaterialsDiffuseRoughnessExtension.constructor` and `.getMaterialType` lost their proposed tests
   (GLTFLoader's parser reads `typeof navigator`). Under node the object is absent and the reading stays the stop.
   LEAN_BREAK=hs-world-globals-typeof.

None of the rules names a file, a repository or a global. The set comes from the declaration file and the sandbox's own
table. The primitive test reads the declared type.

## What stays

- **The environment decides.** Under vitest `environment: "node"` (no browser kind) lean's sandbox holds no platform
  object, as lane w9co2 left it. `document` stays absent on both sides, and the reach stops at `names document` (pair
  `world_globals_node`). cline#13831's `WindowControls` stops there: its config says `node`. The planted line
  (`setIsWindows(true)`) runs only when `"__TAURI_INTERNALS__" in window` holds and the user agent says Windows. Under
  `node`, vitest has no `window`, so the line is unreachable in the environment the configuration states. The
  repository's own test of that file chooses jsdom by its docblock (`// @vitest-environment jsdom`). Choosing the
  environment of an existing test of the same module is exec/environment.mjs's reading, not this lane's.
- **Node's navigator under node.** Node 21+ holds `navigator` (userAgent `Node.js/<major>`), while lean's sandbox under
  node leaves it absent (design/lib-globals.md). That is a fidelity gap the rules do not close: no unit this lane
  measured meets it.
- **A bridge name** (a host app's global with no lib type: React Native's `nativeFabricUIManager.*`, react#36253 in the
  hard base run) has no declared primitive. It is outside rule 2.
- **jsdom's `location`.** Its members are own, non-configurable (`[LegacyUnforgeable]`), so `Object.defineProperty(location,
  "href", …)` throws in jsdom. lean's runner model does not show this: a proposed test restating `location.href` would
  fail under the repository's runner. No measured unit reads it.

## Pairs and checks

- `world_globals_members` (vitest jsdom): `columns` (agent.ts: `const MOBILE = /Mobi|Android/i.test(navigator.userAgent)`
  at load), `label` (title.ts: `const BASE = document.title` at load), `locale` and `online` (navigator.language and
  navigator.onLine at run), `agentLength` and `titleOr` (`typeof navigator` / `typeof document` guards, then a member
  read) each get a proposed test that defines the member, self-check passing. `canCopy`
  (`navigator.clipboard`, an object) stays refused. Base 278b051da2: the four refused. Under
  `hs-world-globals-engine-objects`: columns, locale and online are refused. Under `hs-world-globals-member`: all four are
  refused. On the base agentLength and titleOr are refused too; under `hs-world-globals-typeof` they stop at `names
  navigator` / `names document`.
- `world_globals_node` (vitest node): `heading` stops at `names document`, the same on the base and under every row.
- `tests/hs-world-globals.mjs`: the set, platformMember, and loadsOf's package-free bound (21 checks; `--break` fails 7).

## Measured (by hand, check.mjs NEW=1 on the checkouts)

- three.js#34402~h1 `sampleDirectional`. Base: 16 calls refused (`… the load stubs are closed by: get
  global:navigator.userAgent`). After: a proposed test (2 cases, self-check 2 of 2), and the load restates
  `navigator.userAgent` before the import. It reaches 2 of 10 statements (49, 53). The planted line 58 is not reached:
  every draw throws a TypeError at line 54. lean reads the five JSDoc parameter types (`VXGIVolume`, `Texture3DNode`,
  `Node<vec3>`, `Node<float>`) as unresolved names, so the inputs are drawn numbers, objects with drawn members or
  stand-ins, and `uvw.x.clamp(…)` meets an undefined `x`.
- The same file: `intersectVolume` goes from refused to a proposed test (2 of 2). `createConeTracer` moves from the
  navigator closer to `a handed-out function whose outcome holds a value of the world`.
