# m-world-load-closed: a module constant set at load from the program's own values (lane m-world-restate, 2026-11-18)

## The stop

The reach walk (exec/new-unit.mjs, the unit's world walk) notes, when the load of the unit's module graph asked the world
anything (`asked`, loadReads), three kinds of load-time code on the way to the unit:

- `a module binding the call reads was set at load, and loading asked the world` for every `let`/`var` and every `const`
  whose initialiser calls or constructs anything (runsAtLoad);
- `a class the call reaches runs code at load, ...` for a class with a heritage or static initialiser that calls anything;
- `a top-level statement of a file the call reaches runs at load, ...` for every other top-level statement of a file it reads.

None of the three looks at what the code reads. `const SLASH = '/'.charCodeAt(0)` is noted because some other module of
the graph read `spawn` of `node:child_process` at load; the note closes the load stubs and the writer refuses every case.
On the odd half (lean 17 records) 113 units of 54 files stop on a reach note at load, 44 of them on the binding note.

## The rule

A binding's value at the unit's call is the world's only if load-time code made it from the world. So:

1. A module constant is closed when its initialiser reads nothing but literals, names it binds itself (the parameters and
   locals of a function it holds), the runtime's own values (world.mjs globalKind 'intrinsic': `Set`, `Uint8Array`,
   `SharedArrayBuffer`, `Buffer`, `JSON`; a member of a host global its model does not answer, realmRead: `Math.floor`,
   `Date.UTC`), other closed constants of the program, and functions and classes of the program whose whole text is so
   made (`new Wtf8Decoder()`). A `let` or `var` is closed when its initialiser is and no load-time code of its file
   assigns it (an assignment inside a function runs in the unit's own call, traced as any other request).
2. A class is closed when it has no static block and its heritage and static initialisers are closed.
3. A top-level statement that only registers a listener on the process (`process.on('exit', () => ...)`), with closed
   arguments: the registration already asks nothing (processListener, lane w9ek); its statement asks nothing either.

A closed binding is not noted. Two guards:

- An object a closed constant holds is closed only while no load-time code of the unit's module graph writes it (the
  files the start file's static imports reach): a top-level statement, a constant's initialiser or a static initialiser,
  and the bodies of the program's functions such code calls (followed by name, depth 4). A write is an assignment, a
  delete or a ++/-- through it, a method called on it, or the object handed to a call; matched by name, so a name read
  for another binding can only keep a binding the world's. `TABLE.push(crypto.randomUUID())` in another module's load
  keeps `const TABLE = new Array()` noted (pair: firstEntry). LEAN_BREAK=m-world-load-closed-writes.
- What the load asked of the world is restated on its own account. Where a closed binding (class, listener) is left
  unnoted and a package's stub at load answers every request of the load (loadSpecs), the walk notes those requests once,
  `loading asked the world, restated by the stubs at load (<requests>)`, with those packages: the test stubs them at
  load exactly as it did when the stub hung on the binding's note (new-unit-test w9cq-load-stubs Labels.label: the
  decorator's package `@acme/di` is still stubbed). The entry refuses nothing: where the runner writes no stub at load
  (node:test, mocha with no module mocks) new-test.mjs worldOf passes it over. Where some request of the load is one no
  stub answers (loadSpecs null) nothing is noted: the unit reads nothing made from it.

The expected reason of pair new_unit_test_load_linked_source (sessionTitle) changes, by the lead's word of 18 Nov: `const
LIMITS = createLimits(3)` is closed (createLimits's whole text is `return { max }`, rebuilt by every fresh load of the module,
so the runner's load makes the same value as lean's), and the load's request (`call module:@acme/live.openSession`) is
noted on its own account: from "a module binding the call reads was set at load, and loading asked the world
(candidate.ts:9; loading: call module:@acme/live.openSession); names Date (index.ts:11)" to "loading asked the world,
restated by the stubs at load (loading: call module:@acme/live.openSession); names Date (index.ts:11)". Anything else is noted as before: an import of a package or a builtin, a world global
(`Date.now()`, `crypto.randomUUID()`, `process.env`), a `let` the top level assigns, a static block. LEAN_BREAK=m-world-load-closed.

## What the written test claims, and what it does not

The test loads the module for real in the repository's runner; the closed constants are computed there as lean computed
them, by construction (same literals, the same language and runtime). The test states the unit's outcome on lean's inputs
and its requests' answers, as any test of the writer. It does not state anything about the load's own requests (a session
id drawn, a listener registered): those stay the runner's, and the unit's outcome does not rest on them, since nothing
it reads was made from them. A process listener registered at load is registered in the runner's process too (no effect
on the unit's call; the listener runs at the process's exit).

## Check

`node tests/m-world-load-closed.mjs`: pair new_unit_test_load_closed (5 units get a passing test, 2 reading clock values
set at load stay refused). Red on 5dfb682d05 (5 failed); the break turns it red.
