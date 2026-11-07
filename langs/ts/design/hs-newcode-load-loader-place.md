# hs-newcode-load: a loader name in another file of the reach is that file's own place

Lane hs-newcode-load. n8n#41805~h2 (`readInitializationMarker`, reached through `isSandboxWorkspaceInitialized`): the walk read
every statement of langsmith-tracing.ts (a namespace held from a dynamic import, lane w9er) and closed the load stubs on
`names __filename (langsmith-tracing.ts:83)`, `const hostRequire = createRequire(__filename)` at load. Every statement of
the unit was reached; this entry alone kept the test from being written.

## The rule

A loader name (`__filename`, `__dirname`) read free in a file of the reach other than the unit's own is that file's place:
lean's loader binds it to the file's path (world.mjs wrapperPrelude; run.mjs's CommonJS wrapper), and vitest and jest give
the same file the same place when the test imports it (the repository's own vitest tests import langsmith-tracing.ts, which
runs `createRequire(__filename)` at load). The entry names no world value: it carries no package (`[]`) and closes nothing.
The unit's own file is loaded under the candidate's name, so its place stays lean's own, as before. node:test and mocha load
ES modules without these names: loadsOf refuses the case there (`LOADER_PLACE`). A shape of the loader's names, never a
file, a repository or a unit. LEAN_BREAK=hs-newcode-load-loader-place: the entry closes the load stubs, as before.

## Pair

`tests/pairs/new_unit_test_loader_place`: `label` holds a helper's namespace whose load runs `createRequire(__filename)`.
Base: refused (the load stubs are closed by: names __filename). Branch: a test with node:module stubbed at load. Under the
break: refused.
