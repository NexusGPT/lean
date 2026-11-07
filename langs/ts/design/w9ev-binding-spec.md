# w9ev: a tainted binding names its own package

Lane w9ev. n8n#41890~h1 (`parseLimit`, reached through `AgentMemoryEntriesService.list`), after lanes w9es and w9eu: the
load stubs were closed by `a package binding \`threadTitleSearchSchema\` is read without a trap (dto.ts:141)`, a module
constant built from a package (a zod schema) and handed to a call as a value.

## The rule

A tainted binding (`taintedNames`: an import of a faked package, or a module constant whose initialiser mentions one)
carries the package it came from (`specs`). A read of it without a trap is restated by that package's stub at load alone
(`ownSpecs`), as a direct import's read is. Before, the note named every package import of the file (`importedSpecs`), or
none when one of them was never linked: an import the compiler erases (a name used as a type without `import type`) is
never loaded, so it is never faked, and the whole list was dropped; the entry then closed the load stubs. A shape of the
file's own imports, never a repository or a unit. `LEAN_BREAK=w9ev-binding-spec`: the file's imports, all or none, as before.

## Pair

`tests/pairs/new_unit_test_binding_own_package`: `limited` hands a schema built from `pkg-z` to a local helper; the file
also imports a name of `pkg-t` used as a type only. Before: refused (the binding's note closed the load stubs). With the
rule: `pkg-z` stubbed at load, a test. Under the break: refused again.
