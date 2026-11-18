# file-run-equal: a changed file whose runtime text is equal on both sides (lane m-hard-survivors; note written from the code by lane m-reach, 18 Nov)

Code: exec/file-run-equal.mjs (fileRunEqual, runtimeText), read by pr.mjs before the ledger worker starts. Cited by
exec/file-run-equal.mjs:1, pr.mjs (import, the file-decided block, decidedFiles) and tests/file-run-equal.mjs.

## The rule (as the code holds it)

A changed code file (`.js`, `.jsx`, `.ts`, `.tsx` and their `c`/`m` forms) of class source or test, not a declaration
file, not a component, not renamed or copied, with both sides present, is read on each side as its runtime text: the text
the loader reads (common.mjs sourceText: the Flow reading), transpiled alone by TypeScript (ES2022, ES modules, comments
removed, experimental decorators with their metadata, define semantics for class fields, isolated modules), then
printed by TypeScript's printer, so formatting is erased. Types, annotations, `import type`, type-only declarations and
exports and imports used only as types are erased; enums, decorators, decorator metadata, parameter properties,
namespaces and class fields are kept. A side with parse diagnostics, or one that declares a `const enum` (its members are
inlined into its importers), is not read: the file runs as before.

When the two runtime texts are equal, every unit task of the file is decided before the worker starts, with the reason
"no executable change at file level ..." and no run spent on it; the worker skips the file. Exception: a TypeScript file's
types unit stays with the typed reading (a type edit may change another file's emit, such as decorator metadata naming a
class through an alias this file declares), and the file is then not skipped by the worker.

LEAN_BREAK=file-run-equal: no file is decided so.

## What would prove it wrong

Two sides whose printed runtime texts are equal but whose programs differ at run time: a construct the transpile erases
that the runtime reads (the rule keeps the ones listed above), or a file whose runtime depends on its own path (excluded:
renames and copies).
