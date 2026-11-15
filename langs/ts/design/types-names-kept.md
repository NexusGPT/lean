# types-names-kept: an added file's types unit taken out keeps the names it declares

## What was missing

An added file's types unit is read on its own text: the head with the unit's own edits taken out (pr.mjs ownEditsOut)
against the head, in this file and in every file that imports it (design/hs-new-code.md, rule 1). Taking a declaration
out as text takes its name out too. Where the file reads that name in a decorated signature under emitDecoratorMetadata,
the head's metadata says `Object` (a type-only import, an interface: nothing a value holds), and the text taken out reads
whatever the name is outside the file: `Request` and `Response` are globals of the DOM library, so the metadata named the
global classes; a name no scope holds emits the `typeof N !== "undefined"` guard. The emits differed for a name gone, not
for anything the declarations say, and the types unit was ASK "without this unit's text the emit differs".

Counted on the 447 (rs-a-full + rs-b-full, file level): of the 10 new-code files whose last open piece is this `(types)`
ASK row, 4 are decorated n8n controllers whose types unit is `import type { Request, Response } from 'express'` (or
`AuthenticatedRequest` and `Response`) read in decorated method parameters: n8n#41890 agent-memory.controller.ts,
n8n#42112 app-auth.controller.ts, n8n#42670 assistant-agent.controller.ts, n8n#41883 rate-limits.public.controller.ts.
Every other piece of the four files is decided (new-module-loads, new-unit-test-passed).

## The rule

The text taken out ends with one declaration per name the head declares as a type and the text no longer declares in
any form: `type N<_0 = any, ...> = any` (pr.mjs keptTypeNames). Names kept: an interface's and a type alias's (their own
count of type parameters, each defaulted; `export` when the head exported it, so an importer's reference stays bound), a
type-only import's bindings, whole (`import type`) or per specifier (`import { type A }`), with four defaulted parameters
(their arity is the other module's). A name bound to `any` emits what an interface or a type-only import emits (`Object`);
a declaration whose content the emit reads still differs:

- `type Id = number` read in decorator metadata says `Number` on the head, `Object` with the name kept: ASK
  (tests/pairs/new_types_names_read, in the file; tests/pairs/new_types_reach, in an importer).

## Limits

- A namespace import (`import type * as ns`) is not kept: `ns.T` stays unresolved, read as before (ASK when it shows).
- A name the text taken out still declares in any form (a value of the same name) is not added.
- Changed files are not touched: their types unit is put back from the parent's text, which keeps its names.
- An exported type-only file also keeps its module form through the `export type N = any` lines; a file made a module by
  a type-only import alone needs design/types-module-form.md (its pair is that shape).

## Measured by hand

`pr.mjs --units '<file>::(types)'` on a checkout at the pull request's head, LEAN_BREAK=types-names-kept then on:
n8n#41890 agent-memory.controller.ts ASK -> PASS-typed (4 files read), n8n#42112 app-auth.controller.ts ASK -> PASS-typed
(4), n8n#42670 assistant-agent.controller.ts ASK -> PASS-typed (6), n8n#41883 rate-limits.public.controller.ts ASK -> PASS-typed
(294). react#35944 ReactFiberConfigNoop.js (Flow, exported types): ASK with both rules off, PASS-typed with either on.

## Switch

`LEAN_BREAK=types-names-kept`. Test: `tests/types-names-kept.mjs` (pairs new_types_names, new_types_names_read,
new_types_reach, new_types_module_form, new_types_erased); `--break` must fail.
