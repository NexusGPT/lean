# w9cs: one model of a value from the outside world (2026-11-04)

Owner's instruction, verbatim: "make sure you never do point fixes and always generalise the issues as much as possible
so it can be extended to anything. The benchmarks are only a yard stick to know how far you are. If you have issues on
benchmark, that means there is generally a MUCH BROADER issue at play. For example, the new code with no test and value
from outside world are things we already heard, which means they haven't been generalised enough."

## The recurrence

lean met "a value from the outside world" one surface at a time, and each surface got a rule of its own: a faked module
per Node core module (`exec/fakes/*.mjs`), a typed fake from a declared type (`fake.typed`), a bridge fake for an unset
global (`exec/bridge.mjs`), stubs a proposed test states (w9al, w9as), reach rules for a builtin without declarations,
a declared uninstalled package and a tsconfig alias (`reach-builtins`, `reach-packages`, `reach-resolve`), the
platform globals (w9co), the values a module takes at load (w9cq), the repository's map and bootstrap global (w9cp).
The census (`lane/w9cs-world-model-result.md`, section 1) shows the cost: the same provenance is answered differently
on each path. A bare specifier the checkout lacks is a handle in the pair path and `ASK(undeclared external package)`
in the new-unit path; a build output the checkout lacks is a handle in one and `ASK(missing generated output)` in the
other (hard9168: 58 units); a free global at load is `global:<name>` in one and `ASK(platform global)` in the other
(dev266: 66 units); the wrapper's `__dirname` is CommonJS's in one and `ASK(CommonJS wrapper)` in the other (hard9168:
15 units). The reach stops on a name (`names process`, 15 units of the easy set) that lean's own model answers.

## The model: `exec/world.mjs`

A **world value** is one kind of thing wherever lean meets it:

```
{ kind, name, at, declared, answer, stub, reach }
```

- **provenance** (`kind`, `name`): where the value was read. Decided by a declaration or a resolution, never by a
  hand list of names:
  - `global`: `platform` (a name TypeScript's `lib.dom.d.ts` declares as a host object and Node does not hold:
    `document`; w9co), `host` (a name the sandbox answers with a model of its own: `process`, `console`, `crypto`,
    `performance`, `fetch`, the clock, the timers, the storage, the global object by its names; `world.mjs HOST_ROWS`,
    the sandbox's own table), `intrinsic` (the language's own, or a host class the sandbox hands on pure of the world:
    `Object`, `Buffer`, `URL`, `Event`, `HTMLElement`: no world value), `absent` (a lib-declared host name the sandbox
    leaves undefined on purpose: design/lib-globals.md), `bridge` (a name no default lib declares: an app's preload
    bridge, a build define such as `__DEV__`, a host's own such as `chrome`; `exec/bridge.mjs`), `bootstrap` (a name
    the repository declares in a declaration file and exactly one pure file of it defines: `primordials`; w9cp),
    `loader` (the module wrapper's own: `__dirname`, `__filename`, `require`, `module`, `exports`), `test-runner`
    (`describe`, `vi`: a test module, which the model leaves to the runner). A name declared only ambiently in the
    program (`declare const chrome`, a `declare global` block, a `.d.ts`) is a type for a value the host holds: the
    name's kind is read as if undeclared.
  - `module`: `builtin` (`node:*`, with its model: `file` for `fs`, `env` for `process`, `network` for `http`,
    `random` for `crypto`, `clock` for `timers` and `perf_hooks`; a module whose model is quiet, `path`, is a
    function of its arguments and taints nothing), `package` (a bare specifier a manifest declares, installed or not;
    `decorator` when the package is a DI container of the decorator table), `undeclared` (a bare specifier no manifest
    declares: a host runtime's `bun` or `vscode`, a package the checkout lacks), `mapped` (the repository's own
    `imports` or `paths` map to one of its files; w9cp), `generated` (a path of the repository the checkout lacks that a
    build writes: `generated/`, `dist/`, `build/`, `*.generated.*`, a `.d.ts` standing for a built file), `asset` (css,
    svg, ...), `missing` (a relative file the checkout lacks that no build writes, or a tsconfig alias to a source file
    that is not there: the repository's own linkage).
  - `member`: a member or a call's answer of a world value (the recording proxy's path below its root): its provenance
    is its root's.
  - `input`: a handle drawn for a parameter type lean cannot read (w9av's stand-in).
  - `state`: a module's state cell read before the program set it (w9bm).
- **`at`**: `load` (the module graph's evaluation) or `run` (the unit's call).
- **`declared`**: where its type comes from: `lib` (TypeScript's lib files), `types` (the package's declarations or
  `@types`), `repository` (an ambient declaration of the project), `jsdoc`, or `none`.
- **`answer`**: what lean hands the program: `model` (a behavioural fake: the file tree, the clock, the fetch table,
  a vendored library), `typed` (a fake drawn from the declared type, seeded by its path), `handle` (the recording proxy),
  `repository` (the repository's own code or value, loaded), `absent` (a host name the sandbox leaves undefined on
  this input), `refuse` (with a reason that names the provenance).
- **`recorded`**: what the run saw, by path: the trace entry and the answer log (`env.answers`, w9al), the basis of a
  replay and of a stub.
- **`stub`**: how a proposed test restates it: `module` (a module mock of a member called), `load` (a module mock of
  handles at load, w9cq), `global` (`vi.stubGlobal` of a global called), `member` (a member of a host global set to
  its value, `process.platform`), `env`, `clock`, `random`, `input` (an input stub), `binding` (a module binding that
  holds the handle, imported; w9cq), or `none` (refused, naming the provenance).
- **`reach`**: what the static reach makes of a naming of it: `trap` (a use that runs a trap is a request the run
  records: a member read, a call, `new`, a tag), `value` (a use that holds it as a value is read with no trap: a stop
  unless a stub states it), `stop` (every naming stops the writer).

## The rule set (one function per consumer, all reading the one table)

1. **The loader answers every provenance but two.** A free name, a bare specifier or a build output the checkout lacks
   is the world's: answered as the table says (a model, a typed fake, a handle, the repository's own file), with its
   provenance on the record (`bound.world`, `new:world`). Never a load failure. The two the loader does not answer: a
   relative file the checkout lacks that no build writes (`missing`: REFUSE, the repository's own linkage) and a test
   module (`test-runner`: ASK(test module), the runner's). The pair path (`run.mjs` sandbox) and the new-unit path
   (`new-unit.mjs` loadCandidate) read the same rows, so a module loads on both or on neither.
2. **The differential records every operation on a world value as a request**, and both sides of a pair get the same
   answer to the same request (seeded by the path). A model that is a function of its arguments alone (`path.join`, a
   digest) is a computation, not a request. Unchanged from `exec/fake.mjs`; the table names which rows are quiet.
3. **The reach stops only where no trap and no stub reach.** A naming of a world value that runs a trap is a request
   the run records: no stop, whatever the kind (w9co's `platformTrap` generalised from `document` to every global the
   sandbox answers with a model or a typed fake, so `process.platform`, `fetch(...)`, `require('x')` stop no unit). A
   use that holds the value (`const d = document`, `typeof process`, `x instanceof NotFoundError`) is a stop unless a
   stub states the value: a package's binding is stated at load (w9cq), a bound handle by its binding (w9cq). A module
   constant made from a world value at load with no trap at the read (`const EXT = chrome.runtime.id`, `const ROOT =
   path.resolve(__dirname, '..')`, `const WIN = process.platform === 'win32'`) carries the world's answer: it is
   tainted by the value's kind (`a bridge global binding`, `a loader binding`, `a host global binding`), as a package's
   binding is tainted by its import (w9k), and a unit reading it is refused by that kind.
4. **The writer states a stub by the value's provenance** (`surfaceOf`, `memberStub`): one row per kind, the refusal
   naming the kind and the path when no row states it. A member of a host global (`process.platform` read,
   `process.cwd()` called) is the `member` stub: the member defined on the object to lean's value, or to a spy with
   lean's answers, and put back however the case ends (defined, not assigned: a host's own accessor takes it, and so
   does lean's fake, which stores a defined member). A module the checkout lacks that a build writes (`generated`,
   `asset`) gets no stub: the repository's runner cannot resolve the file here, and the reason says so; an undeclared
   package is stubbed as a declared one. A handle a case's outcome holds is stated when the load stubs made it (w9cq);
   a handle of a value the runner cannot hold (a live handle, a function the world made) is refused by its kind.
5. **The record names the provenance.** Each run lists the world values it met by kind, name, `at` and answer
   (`new:world` on a NEW row; `bound.provenance` on a pair row, through the `run.mjs` hunk held for the lead), so the
   census after any change is read from lean's own records by kind, and a new surface shows up as a count under a kind
   before anyone writes a lane for it.

## The table: every existing surface as a row

| kind | recognised by | answer | reach | stub | the code today (kept, moved or gone) |
|---|---|---|---|---|---|
| global/platform | `lib.dom.d.ts` declares, Node lacks | typed (a real base class for a class) | trap | none (`a global read as a value`) | w9co `exec/fakes/web/platform.mjs` (kept as the row's model) |
| global/host | the sandbox's table (`world.mjs HOST_ROWS`): a model of lean's own | model | trap | `global` for a call (`fetch`), `member` for a member read or call (`process.platform`, `process.cwd()`), `env` for `process.env.X` | `run.mjs sandbox` globals, `exec/fakes/*.mjs`, `web/*.mjs`; `new-unit.mjs HANDLE_GLOBALS` gone (read off the table) |
| global/intrinsic | a fresh realm's own, or a host class the sandbox hands on (`Buffer`, `URL`, `HTMLElement`) | the real value | - (no world value) | - | unchanged |
| global/bridge | no default lib declares, the repository does not define (an app's bridge, a build define `__DEV__`, `chrome`) | handle (`global:<name>`), the bridge fake at run drawn present 3 in 4 | value | none | `exec/bridge.mjs` kept; `loadCandidate`'s `ASK(platform global)` gone (the free-name retry `run.mjs loadDefining` already has) |
| global/bootstrap | the repository declares it and one pure file defines it | repository (the file run in the sandbox) | trap | none | w9cp `exec/repo-map.mjs bootstrapGlobal` (kept as the row) |
| global/loader | `__dirname`, `__filename` in a file loaded as ESM (`require`, `module`, `exports` name a CommonJS module: the failure keeps its class) | repository (the file's own place: lean's, never asserted) | value | none | `loadCandidate`'s `ASK(CommonJS wrapper)` gone for the two names: bound at the module's start (`world.mjs wrapperPrelude`) |
| global/test-runner | `describe`, `it`, `vi`, `jest` | outside the model: ASK(test module) | - | - | unchanged |
| module/builtin | `node:` or Node's list | model (`exec/fakes/index.mjs MODULES`) or handle | trap; a binding read as a value: value | `module` (a member called) | `fakes/index.mjs` kept; `importSurface`'s `{builtin}` read off the row |
| module/package | a manifest declares it (installed or not) | handle typed by its declarations (`shapes.imports`), or a library row (`fakes/lib/index.mjs ROWS`) | trap; value → `load` stub | `module`, `load`, `binding` | `fakes/lib` kept; `importSurface`'s `{package}` read off the row; w9cq's `loadsOf` kept as the `load` stub |
| module/decorator | a package of the decorator table | handle; its guard, pipe and metadata rows | trap | `load` | `run.mjs decoratedModule` kept |
| module/undeclared | a bare specifier no manifest declares (a host runtime's `bun`, a package the checkout lacks) | handle (the same as a declared one), provenance recorded | trap; value: `load` stub | `module` | `loadCandidate`'s `ASK(undeclared external package)` gone; `importSurface` names the kind |
| module/mapped | the repository's own `imports` or `paths` map | repository (the file, loaded) | as the file | - | w9cp `repo-map.mjs repositoryModule` kept as the row |
| module/generated, module/asset | a path of the repository the checkout lacks under a build folder; an asset extension | handle | value: stop (`a generated module binding ... read without a trap`) | none (the runner cannot resolve the file here: the reason says so) | `loadCandidate`'s `ASK(missing generated output)` gone (the pair path already fakes it) |
| module/missing | a relative file the checkout lacks that no build writes | REFUSE (linkage) | - | - | unchanged |
| member | a path below a world value | as the root's row | - | `module` when the root is a package member called; `member` when the root is a host global | `fake.mjs` kept |
| input | a stand-in for a type lean cannot read | handle | - | `input` | w9av, w9al kept |
| state | a module's state cell | the untyped menu | - | none | w9bm kept |

## What goes away

- `new-unit.mjs`: `HANDLE_GLOBALS` (a hand list) and `worldGlobal`; `importSurface`'s three-way answer; the
  `environmentClass` regex chain of `loadCandidate` for `CommonJS wrapper`, `platform global`, `undeclared external
  package`, `missing generated output`, `build-injected env` (each becomes an answered row, the class kept only on the
  record's provenance); w9co's `platformTrap` (the general trap rule of row 3).
- `new-test.mjs`: `surfaceOf`'s chain of special cases becomes `stubOf(row)`; the `env` special case (w9bg) is the
  `member` stub of the `process` row.
- `new-tests.mjs platformGlobal`, `new-unit.mjs platformGap`: a ReferenceError for a name is read through the table.
- Nothing of the fakes moves: the table lists them; the models stay where their conformance families test them.

## Migration order (the census' weight, by units that end in a refusal or a load failure)

1. `module/generated`, `module/undeclared`, `module/alias` at load (hard9168: 58 + 4 + 5; dev8: 3 + 7 + 3; dev266:
   83 + 23): the new-unit loader answers them as the pair path does (`world.mjs lackingKind`).
2. `global/loader` (hard9168: 15; hardc509: 2; dev266: 25): the wrapper values bound in an ESM-loaded module.
3. `global/platform`, `global/bridge` (a build define among them) at load in the new-unit loader (dev266: 22 + 11;
   dev8: 3): the free-name retry the pair path has (`world.mjs freeNameAnswered`).
4. `global/host` named through a trap (easy: 15 + 13; dev8: 10; hard: 5 + 1): no reach stop; the `member` stub.
5. `module/package` at load and read as a value (dev8: 43 + 39; hard: 4 + 18, 4 + 22): w9cq's rows, absorbed.
6. `global/bootstrap`, `module/mapped` (hard9168: 3; dev266: 33): w9cp's rows, absorbed (the `run.mjs` hook).

## Soundness

A row answers a value from the world; it never decides a verdict. Both sides of a pair read the same row and the same
seeded answer; a candidate that reads the world differently from its parent differs on the trace, as before. A row that
answers what was a load failure adds inputs lean runs in, never a PASS: a NEW row stays NEW, a pair's PASS stays bounded
by what the world answered, named on the record. The reach rule stops less only where the run records the read (a trap)
or a stub restates it (a load stub, a binding): what a test cannot restate is still refused, by its kind.

## Breaks (tests/break.mjs; tests/w9cs-world-model.mjs, green and `--break` red)

- `w9cs-world-loader`: the new-unit loader fails on a free name, an undeclared package, a build output and the
  wrapper's `__dirname` as before (`ASK(platform global)`, `ASK(undeclared external package)`, `ASK(missing generated
  output)`, `ASK(CommonJS wrapper)`); pairs `world_lacking`, `world_free_global`, `world_wrapper`.
- `w9cs-world-trap`: every naming of a host global is the reach's stop, as before; pair `world_host_trap`.
- `w9cs-world-member`: a host global's member read or call is a request no stub answers, as before.
- `w9cs-world-record`: no provenance row on the record (`new:world`).

## The record

A NEW row carries `new:world`: `rows: [{ kind, name, at, answer, n }]`, every world value the unit's inputs met, by
provenance kind, name, when and what lean answered, counted over the inputs (`world.mjs noteWorld`, read at the load
for each module linked and each free name answered, and at the run from the trace by `pathKind`). The census script
(`/root/da-bench/w9cs/work/scripts/census.py`) reads it, so the census after any change is the records' own.

## A dynamic import keeps the module whole (lane w9cs2, 2026-11-05)

**What went wrong.** A faked module is a `vm.SyntheticModule` whose export names are fixed when it links
(`new-unit.mjs link`). Before w9cs every property name and binding key of the whole importing file was an export of
every faked module it imported. w9cs narrowed that to the names the file reads off the module's own identifiers (the
names a static `import { a }` binds, and the members read on an `import * as ns` or default binding), so a graph of a
hundred modules no longer spends the operation budget at link. That reading looks only at import and export
*declarations*: a module reached by `import('x')` has no declaration, so its synthetic module held `default` alone.
`const { call } = await import('lean-declared-fake')` then bound `call` to `undefined`, and `dynamicFake` threw
`fake export missing` on every input (pair `new_unit`, 30 faults; 0 on the shared head 7059424d50).

**The rule.** A dynamic import's namespace is the module's exports, as a static namespace import's is. `dynamicReads`
follows every `import(<literal>)` of the specifier through parentheses, `!`, `as` and one `await`, and reads what the
file takes of the namespace: a destructuring (`const { a } = await import('x')`), a member of the awaited value
(`(await import('x')).a`), a binding (`const ns = await import('x')`, or a `.then((ns) => ...)` callback's parameter: read
below as a static `import * as ns` is) or a `.then(({ a }) => ...)` parameter. When the namespace goes where the text does
not follow (a promise kept in a variable, handed on, returned, a rest element, a computed key), every member name the
file reads is an export (`memberNames`, the rule before w9cs, for that module only). It reads every kind of module the
loader fakes (a declared package, a builtin, a module the world answers), not the declared fake alone.
`LEAN_BREAK=w9cs2-dynamic-reads`: the integration's behaviour; pair `new_unit` rows `dynamic-fake.ts dynamicFake`,
`dynamic-fake-namespace.ts viaNamespace`, `dynamic-fake-then.ts viaThen`, `dynamic-fake-open.ts viaKept` go from 0 to
30 faults.

**The new-unit rows re-cut to rule 1.** `new_unit`'s four rows that expected the earlier rule (`undeclared.ts`,
`commonjs.ts`, `generated.ts`, `bundle.ts`, each an ASK) now assert what this design promises, never only `NEW`: the
`new:world` row of the kind (`undeclared`, `loader __dirname` answered `repository`, `generated`), the coverage record
that names the value read without a trap where the table's stub is `none`, the proposed test withheld (`loader`,
`generated`) or kept with the package mocked (`undeclared`, rule 4). Each goes red under `w9cs-world-loader` (back to
ASK) and `w9cs-world-record` (no `new:world`).

**Open (not this lane's to fix).** At run `pathKind` calls every non-builtin `module:` path `package`, so an undeclared
package reads as `undeclared` at load and `package` at run in the same `new:world` record (`undeclared.ts`: two rows).
The loader's kinds (`link`'s `kinds`, runNew's `lastKinds`) could name the run rows too.
