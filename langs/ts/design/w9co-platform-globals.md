# w9co: a platform global the program reads is a world surface lean answers

A unit of browser code reads values the browser host holds under global names: `class Badge extends HTMLElement`
reads `HTMLElement` while its module loads; `document.title`, `location.pathname`, `new DOMParser()` and
`x instanceof HTMLElement` read them while the unit runs. lean's lane B runs on Node, which holds none of them. The
load failed (`ASK(platform global): HTMLElement is not defined`, every unit of the file ASK), and a read at run threw
ReferenceError on both sides, so a change behind it was never seen (PASS-bounded). The test writer's reach also stopped
every unit whose code names `document`, even through a member call it never makes (`names document (utils.js:133)`,
three.js PMREMGenerator: 14 units of the 8 dev PRs, 6 stopped there alone).

## The set: the declaration file's

`exec/fakes/web/platform.mjs platformNames`: every `declare var|let|const` of TypeScript's own `lib.dom.d.ts` (the one
vendored in `langs/ts/vendor/typescript/lib`) whose declared type is a host object:

- a class: a `{ prototype: X; new(...): X }` type, or a named constructor (`Image: { new(): HTMLImageElement }`): 590;
- an object of a declared `interface` (`document: Document`, `location: Location`, `customElements`, `history`,
  `screen`, `indexedDB`): 19.

It leaves out:

- a name the host engine itself holds (`name in globalThis` in lean's process: Node's `Event`, `URL`, `navigator`,
  `crypto`, `performance`, `Blob`). The sandbox gives it (`exec/run.mjs`: w9bb's event classes, the web fakes) or
  leaves it absent (design/lib-globals.md);
- the global object by another name (`window`, `self`: `Window & typeof globalThis`), which is `exec/bridge.mjs`'s;
- a property of the Window whose type is a primitive, a union, a function or a type alias (`name`, `length`,
  `onload`, `onerror`, `top`, `frames`, `parent`).

`exec/fakes/web/index.mjs GLOBAL_SETS` holds the set before the web fakes, so `localStorage` and `sessionStorage` stay
the storage fake's. Only `LEAN_FAKES=recording` turns the behavioural globals off, and with them this set.

## One line per shape

- **Read at run** (`document.title`, `location.pathname.split('/')`): the object is `env.fake('global:<name>', spec)`. A
  member is typed by the checker over `lib.dom.d.ts` (a string member draws a string, a method answers its declared
  return type, an interface member is a fake typed in turn). Each read and call goes on the trace, seeded by its path,
  so both sides of a pair read the same answer (pair `platform_reads`).
- **Read at load / `extends`** (`class Badge extends HTMLElement`): the class is a real constructor, its prototype a plain object. `new Sub()` makes a
  plain object of the program, its own fields and writes its own, and the construction is recorded as
  `new global:HTMLElement`. A member the program does not hold but the instance type declares is read through the
  instance's handle (`new global:HTMLElement#1.setAttribute`), a method as a callable fake. A write to a declared member
  is recorded and lands on the instance. A static the class's type declares is `global:<C>.<member>`. A class whose type
  declares no `new` throws TypeError (Illegal constructor) (pair `platform_extends`).
- **`instanceof`**: holds for what `new C` or a subclass made, and for no plain object and no value the world handed (a
  typed fake carries no brand of its declaration) (pair `platform_reads` isParser, `platform_extends` isBadge).
- **`typeof`**: the host is a browser on every input, as `window` already is (the sandbox's global object). So
  `typeof document !== 'undefined'` takes the browser's branch (pair `platform_reads` browserOnly). Absence is not drawn
  per input: lane B loads the module once per input, so a load that reads a class (`extends`) would fail on an input
  where the class was drawn absent, and that unit would be ASK. The server branch of such a guard is now the branch no
  input runs, as it was already for `typeof window`.
- **The reach** (`exec/new-unit.mjs platformTrap`): a platform object this set answers (`document`, `location`), named
  as the object of a member read, a callee, the target of `new` or a tag, is a request the run records, as a package
  binding's trapped use is. A use that holds it as a value (`const d = document`, `typeof document`, `if (document)`)
  stays the stop (pair `new_unit_platform`).
- **The test writer**: a case whose run reads a member of a platform object still asks the world where no stub answers
  (`get global:document.title`: a global read as a value). A stub restating it (`vi.stubGlobal('document', {...})`)
  is not written here. The cases that never read one are closed, and those give the test.

## Cost

The name set is read from the declaration file once per process (about 50 ms). Each sandbox holds the 609 values,
about 2.7 ms per environment, measured warm (`/root/da-bench/w9co/work/scripts/cost.mjs`): a class is a constructor and
a prototype object, and one member proxy and one static proxy per environment answer every class. The sandbox is built
outside the unit's timed calls. The checker over lib.dom.d.ts is built once per process, on the first member a unit
reads (about 2 s). A unit that reads none never pays it: loading three.js#35267's PointShadowNode.js builds no checker.

## Breaks (tests/break.mjs)

- `w9co-platform-globals`: no value of the set. The load fails and the read throws, as before (pairs `platform_reads`,
  `platform_extends` through `tests/lib-break.mjs`; `tests/w9co-platform-globals.mjs --break`).
- `w9co-platform-reach`: every naming of a platform object is the reach's stop, as before (pair `new_unit_platform`;
  `tests/w9co-platform-globals.mjs --break`).

`conformance/fakes.mjs` holds a `platform` family: a declared member answers and is recorded, an undeclared one is
absent, two fakes from one seed answer alike, and a subclass constructs a plain object of the program that is an
instance of both. Its reference is `lib.dom.d.ts`, since no real one runs in Node.
