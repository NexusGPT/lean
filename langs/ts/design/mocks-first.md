# mocks-first: a jest text with a module mock requires its imports after the mocks

## What was missing

A test lean writes for jest imports the stub aliases (`import * as stub_x from "x"`) and the unit at the file's top and
registers `jest.mock("x", factory)` below. That order works only where the transform hoists `jest.mock` above the imports
(babel-jest always adds babel-preset-jest, which does). react's own preprocessor (scripts/jest/preprocessor.js:
plugin-transform-modules-commonjs, no preset-jest) keeps the file's order: each import runs first and loads the real
module.

- react's Flight and Fizz client files: the real `react-client/src/ReactFlightClient` loads the config fork that throws at
  load, "This module must be shimmed by a specific renderer" (the mock the text wrote for it never applies).
- react-devtools: the alias holds the real function, `_globals.jest.mocked(...).mockReturnValueOnce is not a function`.

Counted before the change (rs-a-full / rs-b-full, files whose every open piece is a proposed test that failed in the
runner): 9 files on "must be shimmed" (react#35731 x3, #37315 x5, #36576), 1 on `jest.mocked(...)` in react (#35986).

## The rule

`mocksFirst(stubs)`: a jest text whose hoisted lines hold a `jest.mock(` and whose stub aliases are all namespace imports.
Then (testText's `required` form, the one lane hs-newunit-world wrote for a held global or a lacking package) the aliases
are required after the mocks (`const stub_x = require("x");`, aliasRequire) and the unit after them (jestRequire): the one
order a hoisting and a non-hoisting transform both run as written.

## Measured by hand

react#37315 at its head (the bench's install 539e405a51f8e2fbdb3cf582 linked, workspace links re-pointed at the
checkout), the bench's stored text of react-server-dom-parcel ReactFlightDOMClientBrowser encodeReply, run with the
checker's own command (`node scripts/jest/jest-cli.js … --runTestsByPath …`):

| text | result |
|---|---|
| as stored (imports above the mocks) | Test suite failed to run: "This module must be shimmed by a specific renderer." |
| the same text, imports turned into requires after the mocks (this rule's form) | 2 passed |
| lean's own text with this change (pr.mjs --units on a two-commit repo of the PR's base and head) | 2 passed |

## Limits

- An alias that is not a namespace import keeps the old order (the rule needs every alias in the require form).
- A jest run as native ESM (`--experimental-vm-modules`) has no `require`; the existing required form has the same limit.
- Cases that pass only through state an import left before the mocks: none known.

## Switch

`LEAN_BREAK=mocks-first`. Test: `tests/mocks-first.mjs` (pair new_unit_mocks_first_jest and its text under a real jest
whose transform is @babel/core alone: 5 checks, 2 fail under `--break`; part 2 needs `LEAN_JEST_MODULES`, skipped and
said so when none is found).
