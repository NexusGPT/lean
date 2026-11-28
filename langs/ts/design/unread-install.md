# unread-install: at a checkout with no install, a declared package lean held is mocked (helper h28-load, 28 Nov)

## What was read

Counted check hs120a (machine 3), case microsoft__typescript-go#3436~h3, unit `AutoInsert.onDidChangeTextDocument`
(a new file). lean's written test differs between the pull request and the planted version, and lean's model check
passed 6 of 6 cases. The checker's own run of it failed: `the checker's own vitest 3.2.4 ran no case of the proposed
test twice (exit 1): Cannot find module 'vscode' Require stack: - node_modules/vscode-languageclient/lib/node/main.js`.
The test's head: `// lean: absent at the checkout: ["vscode"]`, one `vi.mock("vscode", ...)`. The unit's file also
imports `vscode-languageclient/node` (declared by the extension's manifest; `InsertTextFormat.Snippet` is a value use),
which lean's load answered with a handle (world row `at: load, kind: package, n: 30`). No case calls it, so the test
left it to the install.

`loadsLacking` (design/runner-lacks.md) is made for exactly this package, and it is in the lean of hs120a (28011bf93a
holds 895b70b0ff). On six stand-ins where lean can read the package's files (a plain install, a linked one, a subpath
through an `exports` map, the absent module also imported directly, a method of a non-exported class with a helper
that imports the package) lean mocks the package every time. With no `node_modules` on the way up it does not: the
written test then mocks the host module alone, the record's own shape. `lacksInstall` says "a side with no install on
the way up tells nothing of what the runner holds" and gives false, and `loadsLacking` finds no package home. So the
case fits a checkout lean read with no install while the checker's runner had one. That lean's run read no install
there is the stand-in's reading, not a fact read off the bench.

## The rule

`unreadInstall(spec, from)` (exec/new-test.mjs): a bare, non-builtin specifier whose package a manifest on the way up
declares, at a file with no `node_modules` folder on the way up to the root (`installUp`). The writer's tests
(`loadWorld.lacking`) and the observed form (`moduleLoadWorld` lacking) mock it with lean's handle, as lean's run held
it. lean's run never loaded the package (every package path is a handle: world.mjs `pathKind`), so the mock is the
world the cases were drawn in. Where an install is readable nothing changes: `loadsLacking` decides as before.
Switch `LEAN_BREAK=unread-install`.

## What was measured (tests/fixtures/unread-install, unit Inserter.onChange, n 30)

| checkout | switch | mocks in the written test | lean's model check |
|---|---|---|---|
| no install | on | host-kit, host-client/node | 4 of 4 passed |
| no install | off | host-kit | 4 of 4 passed |
| install/ as node_modules | on | host-kit, host-client/node | 4 of 4 passed |

Why the real runner fails without the rule: the checker runs the written test where the install exists. An installed
package the test does not mock is loaded by Node, outside vitest's module mocks. In the installed copy,
`node -e "require('host-client/node')"` exits 1 with `Cannot find module 'host-kit'` and a require stack through
`host-client/lib/node/main.js`, the record's own failure. With the rule the test mocks `host-client/node`, so that load
never happens. A real vitest run was not made: no runner can be installed on machine 1 (safety rules).

## Test

tests/unread-install.mjs: the bare and the installed copies of the fixture (made in a temporary folder), and Node's
load of the package in the installed copy. `--break` turns the rule off: the bare copy's package mock is missing (red).
