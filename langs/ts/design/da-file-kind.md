# A changed file's kind from its extension and its text, never a word in its path (2026-11-10, lane da-file-kind)

Defect. The DA census of the 89 hard-set pull requests (`/root/lanes/da-census/final.md`, question 2) found 167
function-code files lean hands off as artifacts that no instrument then judges; 32 of them are TypeScript or
JavaScript modules lean called configuration only because the word `config` is in the path
(`packages/core/src/config/config.ts`, `web/src/lib/services/system-config.service.ts`, 16
`ReactFlightClientConfig.*.js` forks). The kind is decided in one place, `ci/ledger.mjs` `artifactClass`, and read in
one place, `routeChanges`: an edit outside every listed unit of a file whose kind is not `source` becomes an
`artifact:<kind>` row (handed to another instrument, the Relation instrument, which does not run in the bench). An edit
inside a listed unit already went to its unit whatever the kind, so the defect is the edits a module's own module unit
and types unit read: module-level statements, exports, type declarations, imports.

## The rule before (c2be3f5677)

The lower-cased path; the first test that matches wins:

| # | kind | test | a word of the path? |
|---|---|---|---|
| 1 | lockfile | basename package-lock.json, npm-shrinkwrap.json, yarn.lock, pnpm-lock.yaml, bun.lock(b), cargo.lock, poetry.lock, or `*.lock` | no (whole names, extension) |
| 2 | generated | a folder generated, __generated__, dist or vendor anywhere; or `@generated` / `code generated ... do not edit` in the first 2048 characters | folder words; the marker is text |
| 3 | schema | `schema` anywhere in the path (`schemas/`, `check.schema.ts`, `schema.ts`); or `.graphql`, `.proto`, `.avsc` | a substring of any part |
| 4 | test | a folder test, tests, __tests__, spec or specs; or `.test.` / `.spec.` before the last extension | folder and name words |
| 5 | doc | a part doc, docs, readme, license, changelog (folder or name); or `.md`, `.rst`, `.txt` | folder words |
| 6 | build | basename makefile, dockerfile, cmakelists.txt; a folder build or scripts; or `.sh`, `.bat`, `.ps1` | folder words |
| 7 | config | a basename starting with a dot; package.json; `tsconfig*`; any basename holding `config`; or `.yaml`, `.yml`, `.toml`, `.ini` | `config` anywhere in a name |
| 8 | data | `.json`, `.csv`, `.tsv`, `.xml`, `.sql` | no |
| 9 | source | `.js .jsx .ts .tsx .mjs .cjs .mts .cts` | no |
| 10 | non-source | the rest | no |

Tests 2 to 7 run before test 9, so a code module was not code when its path held one of those words.

## The rule (ci/ledger.mjs artifactClass)

The kind is read from three things only: the extension, the whole name a tool reads a file by (`package.json`,
`yarn.lock`, `Makefile`, `Dockerfile`, a dot-name such as `.gitignore`: the file's identity to that tool, never a word
inside a name), and the file's own text. No folder name decides anything.

1. **Code** (a `.js .jsx .ts .tsx .mjs .cjs .mts .cts` extension, `.d.ts` included) is `source` wherever it lives and
   whatever marks it generated: a generated module runs as any module does, and its units were already listed and
   checked; only its module-level and type edits were handed off. It is `test` only when its own evaluation runs a test:
   its module scope (outside every function, class and object member) calls a case name (`describe`, `it`, `test`,
   `suite`, `bench`, `specify` and their f/x forms, directly, through a member or a call of it: `test.skip(...)`,
   `describe.each(rows)(...)`) that the file does not declare itself, or calls a binding it imports or requires from a
   test runner or an assertion module (`vitest`, `@jest/globals`, `mocha`, `chai`, `node:test`, `node:assert`,
   `bun:test`, `@playwright/test`, ...: node core's own tests assert at module scope with no `describe`). A helper in a
   tests folder runs nothing at load, so it is code, also when it imports `expect` for its functions.
2. **A text file that is not code** takes, in order: `lockfile` (a lock's whole name, `.lock`, a JSON `lockfileVersion`);
   `generated` (the marker in its first 2048 characters); for `.json .jsonc .json5` its own top-level keys, read by
   TypeScript's tolerant JSON parser (comments, trailing commas): `schema` when `$schema` names a json-schema.org
   meta-schema (a JSON Schema document), `config` when it has `compilerOptions`, any other `$schema` (a settings file
   naming the schema it obeys: biome.json, tauri.conf.json), is `package.json` or a dot-name, else `data`; `schema` by
   extension (`.graphql .gql .proto .avsc .avdl .xsd .prisma .thrift`); `build` (Makefile, Dockerfile, CMakeLists and the
   like by whole name, `.sh .bash .zsh .bat .cmd .ps1 .mk .dockerfile`, or an extension-less file starting `#!`); `doc`
   (README, LICENSE, CHANGELOG and the like with no extension, `.md .mdx .markdown .rst .txt .adoc`); `config` (a
   dot-name, `.yaml .yml .toml .ini .cfg .conf .properties`); `data` (`.csv .tsv .xml .sql .jsonl .ndjson`); else
   `non-source` (another language: `.svelte`, `.vue`, `.go`, `.rs`, ..., or an image).

`LEAN_BREAK=da-file-kind-path` (tests/break.mjs) returns the path rule above, unchanged, as `pathClass`.

The rule names no file of any one repository: every test is an extension, a tool's whole name, a parsed module scope or
a JSON document's top-level keys, so a new kind is one more line of the same form.

## Pairs and checks

Four pairs read as pull requests (tests/pr-pair.mjs; it now copies a pair's folders, takes `<name>.parent.<ext>` sides of
any extension, and checks `pr.artifacts`: the run's `artifact:<kind>` rows are exactly the listed file and kind):

| pair | the file | after | under --break da-file-kind-path |
|---|---|---|---|
| file_kind_config_folder | `src/config/config.ts`, a module constant 3 to 4 | `(module)` WITNESS, no artifact row | `artifact:config`, no module row (2 red) |
| file_kind_test_helper | `tests/helpers/make-user.ts` (no case at load) beside `tests/user.test.ts` (vitest `describe`) | helper `(module)` WITNESS; the test `artifact:test` | the helper `artifact:test` too (2 red) |
| file_kind_generated_code | `src/generated/api.ts` with `// Code generated by apigen. DO NOT EDIT.` | `(module)` WITNESS | `artifact:generated` (2 red) |
| file_kind_json_data | `src/schemas/user.json` (a record), `settings/compile.json` (`compilerOptions`, comments, trailing comma) | `artifact:data`, `artifact:config` | `artifact:schema`, `artifact:data` (1 red) |

`node tests/da-file-kind.mjs`: the four green, each red under the break (suite row `da-file-kind`, `--breaks`; the
pairs section runs the four green). `ci/ledger.test.mjs` holds a 35-row kind table (red under the break).
`tests/fixtures/pr-intake` holds `app.config.json` = `{ "retries": 1 }`: its kind is now `data` (its keys), still
handed over ASK; the two lines that named `artifact:config` name `artifact:data`.

## Measured

Scripts and outputs under `/root/lanes/da-file-kind/measure/` (final.md there names each).

- Census, the 447 calib pull requests (6,932 changed files, the lists from git; the records only name the ids): 549
  code files change kind before the assertion-module line, 533 after it (in 187 pull requests). The 5,133 code files
  under the path rule: source 3,016, test 1,764 (of which 177 run no test at load: helpers, factories, mocks, compiler
  input fixtures), config 141, generated 101, build 55, schema 54, binary 2; under this rule source 3,534, test 1,597,
  binary 2.
- The ledger before (`LEAN_BREAK=da-file-kind-path`) and after, the 89 hard-set pull requests: files handed over 637 to
  560; 79 code files no longer handed over (config 40, test 15, build 13, schema 6, generated 5); units listed 6,781
  to 6,866 (89 added: 69 module, 20 types, in 26 pull requests; 4 no longer listed: two gemini `evals/*.eval.ts`
  tests). 20 more of the 447: 332 to 255 handed over, 1,541 to 1,642 units (102 added, 1 no longer listed).
- Checked (`pr.mjs --no-project --units <the added units>`, both rules): the 89 added rows are 33 module WITNESS, 24
  module NEW, 9 module PASS-bounded, 16 types ASK, 3 types PASS-typed, 4 removed; the 20's 102: 12 WITNESS, 53 NEW, 10
  PASS-bounded, 24 types ASK, 3 PASS-typed. CPU added 1,128 s over the 26 pull requests (median 21 s each, most 218 s)
  and 680 s over the 17; the ledger's own time +2.3 s over the 89 (+2.9 %).

## Bounds

- A test file is read by its module scope. A test that registers its cases only through a wrapper of its own, imported
  from a local module and not a case name (cline's `e2e("...", async () => ...)` from `./utils/helpers`), is `source`;
  its callbacks are listed units either way, so only its module-level lines go to the module unit.
- A file generated but not marked (n8n's `*.generated.yml`, typescript-go's `docs/generated/*.md`) takes its
  extension's kind: no name or folder says generated any more.
- Three gemini-cli `evals/*.eval.ts` files register vitest cases at module scope: they are tests now (before: `source`),
  and their module and types units (5 in the 109 measured pull requests) are no longer listed; every other test file is
  handed over the same way.
- `pr.mjs`'s `TEST_FILE` (the test modules new-unit.mjs leaves out of a unit's own load) is still a path test; it is not
  the file-kind decision and is not changed here.
