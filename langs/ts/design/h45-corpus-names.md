# h45: lean's code names no project of its corpus (tests/corpus-names.mjs)

## Why

The owner, 1 Dec: "make sure that all we did on benchmark is general enough so that it is applicable in all projects".
A mechanism counts only when it is general: no repository or package named in code, in a code comment, or in a file
name, and tool knowledge lives in one counted table. Audit h42 (/root/fast/h42-named-projects.md) found that no guard
failed when lean's code named a project of the corpus or one of its ids.

## The guard

- **The names are data:** tests/corpus-names.json holds
  - the ten repositories (owner or name);
  - the id shapes (`<name>#<3-6 digits>`, `~h<n>`, `~m<n>`);
  - identifiers of one project's own code;
  - `fileNames`, short names a file name may carry.

  tests/corpus-names.mjs names none and checks that it names none.
- **What it reads:** every tracked langs/ts/**/*.{mjs,ts,js}, leaving out:
  - vendor/, tests/, fixtures/, node_modules/, design/, audit/ and runs/;
  - the bench's case folders;
  - a *.test.mjs beside its module.
- **How it reads:** each file is split into code and comments by the TypeScript parser lean ships (the comment ranges
  before and after every token, JSDoc included), never by a pattern on `//`.
- **(a) Code:** no match outside tests/corpus-names-declared.json `code` ({path, text, reason}). A declared entry that
  no longer matches fails too. Today there is one: census-env.mjs's `NodeJS`, the runtime's type namespace.
- **(b) Comments:** each file's count equals tests/corpus-names-ceilings.json. It is a ratchet: a new comment naming a
  project fails, and a removed one fails until its ceiling is lowered (`node tests/corpus-names.mjs --counts` prints
  them).
- **(c) File names:** no tracked file of langs/ts outside fixtures, vendor/, runs/ and the bench's case folders names a
  project, unless declared in `files`.

## The repairs it asked for

1. **library-rows.mjs:** the 11 rows' `census: { <tree>: n, <tree>: n }` named a project in code, and no code read the
   field. The counts moved, by row id, to library-rows-census.json (data, read by no code).
2. **The test of the typed reading's reuse:** renamed tests/typed-reuse-gate.mjs, with its suite row, break rows,
   fixtures' READMEs, usage lines and output label. Comments that still name the old path sit in pr.mjs, lint/lint.mjs,
   typed.mjs and design/hs-typed-memory.md.
3. **three-mod-head.json:** a stored answer of one run, read by nothing. Removed.

## The tool count

toolcount.mjs `TOOLS` gains the libraries lean fakes or models: lodash, zod, dayjs/luxon/date-fns, uuid, axios, vscode,
preact, undici. Each (kind, tool) has one declared entry with its places and reason, and a ceiling of its count less
that entry. Counting only: no table moved.
