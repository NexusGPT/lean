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

## Two pieces the first real measure needed

- **The page in lean's copy.** pr.mjs reads a version from its snapshot, which held no HTML, so the page was not found.
  The snapshot now also takes a tracked page that a package.json script names by its file name
  (ci/supervise.mjs, under the same switch).
- **The side copy's name.** pr.mjs reads a side from a sibling copy (`.lean_head_<pid>_<name>`). The entry imports the
  file by its own name, so the copy's prefix is read off.

A unit of a collected test file that is no runner block (a helper its tests call) now loads with the runner model's
globals: the file's evaluation registers its tests on them, over a runner whose registrations run nothing. Before, it
stopped on "QUnit is not defined". Test: the fixture's `area.tests.js` helper, read as a new unit, and red under the
switch.
