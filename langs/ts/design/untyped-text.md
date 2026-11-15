# untyped-text: a test lean writes for a ts-jest runner states it is not type-checked

## What was missing

A test lean writes hands the unit lean's draws and stand-ins (an object literal with a key the declared type does not
name, a handle for a service). That is the point of a drawn input at a type boundary. A jest whose transform is ts-jest
type-checks each test file and fails it before any case: `TS2353: Object literal may only specify known properties, and
'loc' does not exist in type …`. vitest and babel-jest strip types and check none.

Counted before the change (rs-b-full, files whose every open piece is a proposed test that failed in the runner): 2
files (react#36921 compiler `HIR/SourceLocation.ts`, `CompilerError.ts`), 4 proposed tests with `error TS`.

## The rule

`tsJestAt(file)`: the runner is jest and its config names ts-jest in quotes, or a config its `projects` glob
(`<rootDir>/dir/*…`) holds does (react's compiler: `scripts/jest/main.config.js`, preset ts-jest). There, `untypedText`
puts `// @ts-nocheck` at the text's top, after the environment's docblock (jest reads a docblock only as the file's first
comment): the writer's texts, the module test, the observed form. Every other text is byte-equal to before (93 pairs pin
texts; a first version that wrote the line on every TypeScript text turned hs-new-code's new_module_test_jest red).

## Measured by hand

react#36921 at its head, the bench's install (9195a9f07bc7a746325d451f) linked, the bench's five stored texts in the
compiler package's real jest 29 + ts-jest:

| text | as stored | through untypedText |
|---|---|---|
| SourceLocation getSourceLocation, getBabelLocation, areSourceLocationsEqual | FAIL TS2353 (3) | PASS (3) |
| SourceLocation (module) | PASS | PASS |
| CompilerError toBabelDiagnosticDetail | FAIL TS2459 (the unit is not exported) | runs, 3 cases fail: the test needs the export the proposal adds (`needs.export`), not applied by hand |

## Limits

- A ts-jest config lean cannot read as text (computed by a call in another file than the config and its projects glob)
  is missed.
- `isolatedModules: true` ts-jest checks no type; the line is then harmless.

## Switch

`LEAN_BREAK=untyped-text`. Test: `tests/untyped-text.mjs` (9 checks; 3 fail under `--break`; part 2 runs a real ts-jest:
`LEAN_TS_JEST_MODULES`, skipped and said so when none is found).
