# jest-test-form: a written jest test in the module form jest gives its file

Lane m-hard-survivors-writer-faults, on 1cb5a31c31 (from candidate 23c, 0ddf4c395f). Switch: `LEAN_BREAK=jest-test-form`.
Test: `tests/writer-jest-test-form.mjs`, pairs `jest_form_plain`, `jest_form_transform`, `jest_form_witness`.

## The fault, in the runner's words

A CommonJS jest package (no `"type"`, no `--experimental-vm-modules`) whose config names no `transform` and which holds
no babel configuration: the pinned jest 30.5.2, run inside the checker's sandbox, finds lean's two tests and fails both:
`Must use import to load ES Module ... The file contains ESM syntax (import/export) that could not be executed as
CommonJS. Either: Configure a transform (e.g. babel-jest) that compiles this file to CommonJS`.

## Why the old reading wrote the new syntax

`environment.mjs jestModuleKind` (design/jest-module-kind.md) reads, by jest's own rule, which module kind jest gives a
test file, and here it says `commonjs` ("the jest command runs no --experimental-vm-modules"), which is right.
`esmJestText` then leaves a CommonJS file's text as written, in the new syntax, on the comment's assumption that the file
is "the transform's output": that a transform compiles `import` to `require`. Jest's default transform (babel-jest) does
so only where a babel configuration applies ("Using Babel" in jest's docs). Nothing read whether one does.

## The rule (environment.mjs jestTestForm, new-test.mjs cjsJestText)

The form, first match: `esm` where jestModuleKind says ES module (esmJestText, unchanged); `import` for a file that is not
a plain script (`.ts`, `.tsx`, `.jsx`, `.mts`, `.cts`: such a file runs only through a transform); the witness, the
package's own tests its selection names nearest the file (plain scripts): `import` when more of them use an import
statement, `require` when more use require; `import` when a pattern of the config's `transform` takes the file, or the
dialect table's `defaultCompiler` (jest row: the babel configuration file names, the manifest key `babel`) applies on the
way up, or the configuration does not read; else `require`.

`require`: each static import of the text becomes a require of the same specifier (a namespace import the module, a
default import the module's default where it says `__esModule`, else the module, named imports destructured), the
runner's API (`@jest/globals`) where its import stood, the other modules after the last module mock, since no transform
hoists `jest.mock` in such a file. A text that still holds an import or export statement has no CommonJS form: no test,
and the reason says why. The unit test, the module test and the observed test take the same form.

The runner's knowledge (the babel file names, the manifest key) is a column of the dialect table, counted with the row.

## Proof (the real pinned runner, inside the sandbox)

scripts/jest_form_sandbox.py (machine 1, out/args33): each pair's head files plus lean's written tests, jest 30.5.2 from
the pinned tools folder (read-only), `jest --listTests` and `jest --ci --json` inside build_sandbox (network closed).
Before (rule absent): plain 0 of 2 pass (the words above), transform 2 of 2, witness 2 of 2. After: plain 2 of 2,
transform 2 of 2 with byte-equal texts, witness 2 of 2 written as require, following the package's own test.

## What it does not do

A babel configuration that does not compile modules (a preset with `modules: false`) is read as compiling them. A
transform pattern lean cannot read as a regular expression is taken as not matching.
