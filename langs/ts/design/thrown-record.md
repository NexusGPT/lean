# thrown-record: where the first error was thrown, in the behaviour record's "first:"

Lane m-hard-survivors, 16 Nov. No switch: a record only. Test `tests/thrown-record.mjs`.

## The gap

A changed statement that no input completes because every input throws before it was worded `first: TypeError`: the
observation keeps an engine-made error's class only (its message is implementation-defined, so no outcome holds it),
and the record kept the observation's outcome. Three of six real unreached-change pieces read only that.

## The record

fake.mjs `render` adds to a rendered error, not enumerable, `$at`: the error's own message and its first stack frame
outside lean's files (file relative to the working directory, line, kind: `builtin` for a `node:` or file-less frame,
`package` under node_modules, `repository` otherwise). Not enumerable, so no observation's JSON, no comparison of the
two sides, no written test and no cache key holds it. behaviour.mjs keeps it in the record's outcome (`thrownAt`) and
words it in "first:": `TypeError: Cannot read properties of undefined (reading 'b') at src/x.ts (repository)`, on
each side. A repository file runs as lean compiles it (`COMPILE.sourceMap` is false), so its frame line is no source
line and is left out; a package or builtin frame keeps its line.

Soundness: no verdict path reads `thrownAt` or the wording (gapReason is the reason text only). No existing test's
expected text quotes "first:" (grep of tests/ for `threw before it (first:` and `left before it (first:`: none).
