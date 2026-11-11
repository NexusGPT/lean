# A side's files are read as the side holds them (the lead)

## The fault

`pr.mjs --repo R --base B --head H` reads a pull request as two commits. The change ledger (ci/ledger.mjs) reads every
changed file from git (`cat-file blob`); the folder at `R` is read only when the head is `WORKTREE`. components.mjs
(lane hs-components) read three things from the folder whatever the side was:

1. `compilerFor`: the `package.json` files above a component, to see that the component sits in its compiler's own
   package (test data of that compiler).
2. `compileVue`: the files the Vue compiler opens beside the component (a props type imported from another file).
3. both, for the old side and for the new side alike: one folder, two sides.

The bench gives lean a repository that holds the two commits and the linked installs, and no file of either commit
(harness/instruments_lean.py fetch_two). There:

- every component of the compiler's own repository reads `component compiler not installed`: 5 files of the 40-PR loop
  (svelte#17662, svelte#18618; run lead-loop40-d494-w9g39), 126 changed files of the 447;
- a Vue component whose props type is imported from a file of the repository reads `component compile failed:
  Failed to resolve import source` (pair sfc_vue_imported_props under the break).

The pairs did not see it: tests/pr-pair.mjs leaves the head commit's files in the folder.

## The rule

A file of the repository is read from the side it belongs to. `ci/ledger.mjs sideRead(ref)` gives a reader for one
side: `read(path)` is the text of a repository-relative path at that commit (`git cat-file blob <commit>:<path>`), or
the worktree's file when the side is `WORKTREE`, or null. `compileComponent(root, rel, text, read)` passes it to
`compilerFor` (the `package.json` walk) and to the compiler's file system (`compileVue`): a path inside the repository
and outside any `node_modules` is the side's; any other path (the install, the compiler's own files) is the disk's.
The compiled-module cache holds the side beside the text: two sides with the same component text may read different
files beside it.

The compiler itself is still resolved on the disk from the component's folder (`createRequire`): it is the install,
which no commit holds, linked where the repository's layout puts it.

## Checks

- tests/hs-components.mjs runs every component pair twice: with the files in the folder, and `commits only`
  (tests/pr-pair.mjs `worktree: false`: every file of the folder removed but `.git` and the linked installs).
- Before the rule: `sfc_own_compiler commits only 0/1`.
- `LEAN_BREAK=hs-side-read` (every side read from the folder): `sfc_own_compiler` and `sfc_vue_imported_props` are
  red on commits only.
- `LEAN_COMPONENT_MODULES` names a folder holding the `svelte` and `vue` packages with their dependencies as real
  files (machine 1: /root/lean-test-compilers/node_modules). A link into an install cache entry breaks when the cache
  is cleaned.
