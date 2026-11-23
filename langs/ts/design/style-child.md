# The stylesheet child (lane m-hard-ask, the lead's ruling 1 of 22 Nov)

## Why it exists

The closed host (design/host-closed.md) starts every lean process that runs code under check with
`--disallow-code-generation-from-strings`, pr.mjs included. The scss compiler (sass, a compiled Dart runtime) makes its
exception class from a string while it loads (`new self.Function(...)`). So under that flag a component's scss block
could not compile: every style edit read `ASK unassigned:component style`. Pairs sfc_vue_scss_paths and sfc_vue_scss_use
lost their WITNESS from fc956b0d12 on.

The flag stays on every process that runs code under check. The compile runs in ONE child started without that one flag:
exec/style-child.mjs, started by components.mjs styleChildRun.

## The child's limits

- Node's permission mode. It reads only lean's own tree and the compiler's folders: LEAN_COMPONENT_MODULES, its real
  folder, and the package store its sass links into. It reads no file of the repository at all. It has no write, no child
  process and no worker (none is allowed). The network is denied as LEAN_NET says (exec/net-deny.mjs, at its start).
- It loads only the compiler, `sass` resolved from LEAN_COMPONENT_MODULES. If that name is unset, the block's reason says
  so. It loads no file of the repository as code: no configuration file, no plugin, no custom function, no importer
  written by the repository.
- Its input is data on its standard input:
  `{ compiler, syntax, filename, data, files: { path: text }, resolved: { "<loading file>\0<url>": path | null } }`.
- Its output is data on its standard output: `{ ok, css, loaded }`, `{ ok: false, error }` or `{ ok: false, need }`.
- Every load the compile asks for is answered by the parent:
  - The child's importer reads only `resolved` and `files`. A load not answered yet ends the run with `need: { from, url }`.
  - The parent resolves it with the side importer (the side's own files, the project's module map).
  - The parent reads EXACTLY what the side importer followed before the closed host, no wider (the lead's correction of
    22 Nov), and hands it on as TEXT: a stylesheet file (.scss, .sass, .css; never a script, a configuration or a
    package's code) inside the side's tree, or a package's stylesheet in an install folder of the side (found as the side
    importer finds a bare load: the package folder an install holds, a link followed to its real folder). The child
    reads nothing of the repository and nothing of an install.
  - Anything else (a relative or absolute load out of the tree) is NOT followed, and the reason says `component style
    import not followed: <url> leaves the side's own tree and its install folders`.
  - The child then starts again with the answer, at most STYLE_ROUNDS (64) loads.
- Bounds:
  - processor time, read from the system (`/proc/<pid>/stat`) every STYLE_POLL_MS; the child is killed past STYLE_CPU_MS
    (20000 ms of processor time);
  - a wall guard of STYLE_FAR_GUARD times that;
  - output size, STYLE_OUTPUT_MAX (8 MB).
  A kill or an error is the block's reason, and the row reads ASK, as before. With no processor reading (no /proc), only
  the output bound and the wall guard hold. Tests inject the bound (LEAN_STYLE_TEST_FAULT=spin, STYLE_TEST_CPU_MS): their
  red or green is the reason word, never a time.
- A preview reads no stylesheet, so it starts no child. Its audit (tests/fixtures/pr-intake/preview-audit.mjs) stands.

## What in the compiler's input could run code, and how each is closed

| Way in | How it is closed | Test |
|---|---|---|
| A custom function (sass `functions`: a JavaScript function a stylesheet calls) | The child hands the compiler no `functions` option. Its input is JSON, which cannot hold a function. A call of a function no stylesheet defines stays CSS text. | tests/style-child.mjs 5 |
| An importer hook (sass `importer`/`importers`) | The child's only importer is its own, over the parent's answers. The repository's importers, and the side importer itself, are never handed to the child. | 1, 2, 3 |
| The compiler's own file-system loads | Every stylesheet is named by a URL of lean's own scheme (`lean-side:`), never a `file:` URL, so the compiler resolves no load against the disk (a `file:` entry URL makes sass read relative loads from the disk itself); the permission mode refuses the side's tree anyway. | 1, 2 |
| `meta.load-css` and `@use`/`@forward`/`@import` of a far file | Answered by the parent; a file outside the side's tree and its install folders is not followed; a package's stylesheet in an install folder is read by the parent as text. | 2, 3, 4 |
| A source map hook | `sourceMap: false`, no map option. | none needed: no option |
| A logger of the repository | None is handed; the compiler's silent logger when it has one. | none needed: no option |
| The compiler's own code made from a string | Runs inside the child only, which reads no file of the repository and runs none. | 1 (the parent still refuses code from a string) |
| The package importer (`pkg:` loads) | Not handed; a `pkg:` URL is a scheme the importer does not answer. | none needed: no option |

## The switch

LEAN_BREAK=style-child: the compile runs in lean's own process, as before. Under the closed host it fails: component
style ASK.

## Tests

- tests/style-child.mjs: cases 1 to 6; `--break` fails at 1.
- Pairs sfc_vue_scss_paths and sfc_vue_scss_use: WITNESS again.
