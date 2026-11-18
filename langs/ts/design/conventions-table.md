# conventions-table: file-name and emit conventions in one table (lane m-reach, 18 Nov)

The g5 audit (10 to 16 Nov, parts A to C) judged five mechanisms TOOL-BOUND for a convention named inline in deciding
code: da-file-kind-path (row 59, the schema formats), hs-newunit-world4-decorators (121, TypeScript's `__decorate`),
hs-load-files-project (135, `.git`, `package.json`, `node_modules` as root and install markers), hs-env-kind-importers
(144, the test file names beside DEFAULT_TEST) and test-helper-units (195, the `__tests__`/`.spec.`/`.test.` names).
exec/conventions.mjs holds them (TEST_FILE_NAMES, ROOT_MARKERS, EMIT_HELPERS, SCHEMA_EXT) with the values the code held;
the code reads the table. No decision moves. The general forms the audit names (a runner's own testMatch for the test
names, another compiler's decorator emit) change what the rules decide and are not built here. Tests: test-helper-units,
hs-newunit-world4, da-file-kind and the pairs that name the switches, the same checks before and after.
