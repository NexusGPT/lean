# runner-lacks: a package no manifest declares that the runner meets as a failing import

## What was missing

A test lean writes for a new unit mocks each package the install lacks (exec/new-test.mjs `lacksInstall`, lane
hs-newunit-world), but only a package a manifest on the way up declares. The comment said why: "an undeclared specifier is
one the runner can only meet through its own config (a mapper, a setup's mock), which no lean mock overrides". That holds
when the config does map it. It fails for a host's API: a module the editor or the platform provides at run time and no
install holds. `vscode` is the shape: the extension's manifest names it under `engines`, `@types/vscode` declares its
types, no `node_modules/vscode` exists, and the test configuration maps nothing to it. lean's loader linked it as a
handle; the runner fails the import before any case (`Cannot find package 'vscode' imported from …`).

The observed form (design/observed-in-runner.md) mocked nothing at all ("every import is the repository's own"): a
module the runner cannot resolve failed that test the same way.

Counted before the change (scored results rs-a-full / rs-b-full, files whose every open piece is a proposed test that
failed in the runner, `work/mine.py`): 51 files (25 even, 26 odd). Of them, `Cannot find package 'vscode'`: 5 files
(typescript-go#3436, #3516 x2, #4171, #4489).

## The rule

`runnerLacks(spec, file)`: a bare specifier no install on the way up holds (`lacksInstall`), that nothing of the runner's
own maps or mocks: no alias of the test configuration (environment.mjs `aliasTarget`: a vite alias, a jest
moduleNameMapper, read or unread), no tsconfig `paths` key (the workspace's packages among them), no `__mocks__/<spec>`
file in a folder on the way up (jest's mock of a node module), and neither the config's text nor a setup file's names it in
quotes. Such a package is lacking as a declared one is: the module test, the writer's tests (`loadWorld.lacking`) and now
the observed form mock it with lean's handle (`handleStub`; jest: a virtual module, the unit required after the mocks).

## Measured by hand

typescript-go#3516 (two-commit repo of `_extension` at the PR's base and head, the bench's install linked, `pr.mjs`):

| text | base 5e72b5803f in real vitest 4.1.11 | this change |
|---|---|---|
| util.ts resolveTsdkPathToExe (observed form) | `Cannot find package 'vscode'` | 1 passed |
| client.ts Client.get_serverPid | `Cannot find package 'vscode'` | 2 passed (with loadsLacking; `Cannot find module 'vscode'` with runner-lacks alone) |

## The rule's second part: a package whose load requires one the runner lacks (`loadsLacking`)

The runner loads an installed package through Node, outside its module mocks: vscode-languageclient's `lib/node/main.js`
does `require("vscode")` at its top level, and the import of the unit fails (`Cannot find module 'vscode'`) whatever mock
of `vscode` the test writes. `loadsLacking(spec, file)` reads the package's files: its entry as its manifest names it
(`exports` under node, require, default; else `main`), the relative files its load requires (at most 80), and a top-level
`require` of a bare name (outside every function body and every `try`: a lazy or a guarded require is no load failure)
that no install holds and that is no builtin. Such a package is mocked as a lacking one. The manifest is read with the
paths as given: lean's workers run under Node's permission model, where `createRequire().resolve` realpaths a linked
install outside the allowed folders and is refused. Switch `LEAN_BREAK=runner-lacks-required`; pair
new_unit_host_required (a require two files down, and a guarded one that is not mocked).

## Limits

- An alias whose target the checkout lacks (a generated folder: cline's `@shared/proto/*`, 7 files): no mock form
  passes in vitest (the alias rewrites the import and the mock alike, tried: raw, absolute, relative, with extension).
  The checkout needs the build step that writes it: a checker matter, not the test's text.
- A config lean did not read whole and that never names the specifier in quotes may still map it by a pattern.

## Switch

`LEAN_BREAK=runner-lacks` and `LEAN_BREAK=runner-lacks-required`. Test: `tests/runner-lacks.mjs` (pairs
new_unit_host_package, _jest, _setup, new_unit_host_required; 18 checks, 8 fail under `--break`, which sets both).
