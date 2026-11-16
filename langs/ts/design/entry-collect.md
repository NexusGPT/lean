# A test file collected through the entry a test script or its page loads (lane r3-entry, 2026-11-16)

On the runner globals of lane r3-runner-globals (db9019cc65). The method and the bound are written before the build in
the lane's out folder: entry-method.md.

## What was missing

Lean collects a test file by its name (`.test.`, `.spec.`, a `__tests__` folder), or by the `include` of a config that
a test script hands vitest or jest. A repository whose tests a page runs names its test files differently. three.js:
`node test/unit/puppeteer.unit.js --testPage=UnitTests.html`, a page that loads QUnit from a CDN and an entry module that
imports every `*.tests.js`. Such a file was no test to lean: a new unit of it stopped on "QUnit is not defined".

## The rule

The rule reads files and never runs any.

1. From each package.json between the file and the repository root, read the `test` and `test*` scripts, and the
   scripts they call (`npm run`, `yarn`, `pnpm run`), one level deep.
2. In each command part, a word or a flag value that names a code file is an entry.
3. A word or flag value that names an HTML page is read as the page, found from the package's folder, else beside a code
   file the command names. Its local `<script src>` files are entries, and so are its inline module scripts' relative
   imports. A remote script whose URL names qunit, mocha or jasmine declares that dialect for the page.
4. Follow the entries' static relative imports (depth 10, at most 3,000 files). A file in that closure is collected, and
   the page's dialects join the package's for its runner globals.

## Switch and test

`LEAN_BREAK=entry-collect`: by name and config alone, as before.

`tests/entry-collect.mjs`, on `fixtures/entry-collect` (a page, its entry, an imported tests file and an orphan):

- the imported file's `QUnit.module('clamp')#1` passes 2 tests;
- the orphan stays uncollected;
- under the switch, the imported file stops on "QUnit is not defined" again.
