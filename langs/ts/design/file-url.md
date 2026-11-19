# file-url: a file's URL and a path, as Node makes and reads them (lane m-world-restate, 2026-11-18)

## The class

lean made file URLs from paths as text (`'file://' + path`) and read paths from file URLs by slicing (`slice(7)`,
`replace(/^file:\/\//, '')`) or by `.pathname`. Node makes `import.meta.url` with `pathToFileURL`: `#` is `%23`, `?` is
`%3F`, `%` is `%25`, a space `%20`, a non-ASCII letter its UTF-8 escapes. Under a folder whose name holds such a character,
lean read another place than Node gives:

- every pass of this program runs lean's checkouts under `ck/<owner>__<repo>#<pr>`: a text URL is cut at the `#`, the
  rest of the path read as a fragment;
- a user's checkout under `My Projects` or a non-ASCII folder: a sliced path keeps `%20`.

So the benchmark read places a user's machine never reads, both ways: a unit could be decided only because lean misread
its path (cline#14014 `useChatSession`: the `@` alias of its vitest config named no folder, its module graph did not load,
and lane B gave WITNESS; read exactly, the graph loads and the unit passes its CPU bound, as on a user's machine).

## The rule: one pair, every site (exec/file-url.mjs)

`urlOfPath(abs)` is Node's `pathToFileURL(abs).href`; `pathOfUrl(u)` is Node's `fileURLToPath(u)`; `pathOfFrame(f)` reads a
stack frame's file (a module's encoded URL decoded, a script's raw path as it is); `selfPath(import.meta.url)` is lean's
own file's place. Each site keeps its own switch, which restores its former text:

| site | where | switch |
|---|---|---|
| a config's `import.meta.url`, every reading (selection, aliases) | exec/environment.mjs configUrl/configPath | m-world-config-url |
| lane B's load of the program: `import.meta.url`, `.filename`, `.dirname` | exec/run.mjs loadInner (both forms), metaPaths | file-url-meta |
| a frame's file: lean's harness frames, a thrown value's place, a recorded call's caller | exec/run.mjs frameOf, exec/fake.mjs thrownAt, exec/transitions.mjs fileOfLine | file-url-frames |
| lean's own place (its tables, its worker, a CLI's run-as-main test) | 20 files: `new URL(import.meta.url).pathname` | file-url-self |

Already right before this lane: the writer's own load (exec/new-unit.mjs `initializeImportMeta`: `pathToFileURL`), and
the written test's paths (exec/new-test.mjs `urlUnsafe`: it escapes `%`, `#`, `?`, `\`, newline, return and tab, the
characters `pathToFileURL` escapes on a POSIX path beyond what the URL parser escapes itself; compared against
`pathToFileURL` on a list of paths, out/urlunsafe.out), read back with `decodeURIComponent(u.pathname)`.

Under `file-url-self` lean cannot run from such a folder at all (ENOENT on translate/library.json): no pass has ever run
lean's own code from one; the checkouts it reads are the ones that hold `#`.

## Check

`node tests/file-url.mjs` (8 checks; lean copied under `lean #copy x`, the program under `repo #fix x`): self (lean runs),
writer (the written test states the folder), meta (lane B: a candidate computing its folder is equal to a parent stating
it), frames (a thrown value's place), trace (a recorded call's caller). Red on a3b6ff497c (0 of 8); `--break <switch>`
red for file-url-self, file-url-meta, file-url-frames. The config site: `node tests/m-world-test-root.mjs`, its fixture
under a folder whose name holds `#` and a space.

## The entry test (lane m-world-restate, 19 Nov)

Node gives a module its real path (`import.meta.url`, symbolic links resolved) and the entry as typed (`process.argv[1]`).
Every run-as-main test of lean compared the two as text, so lean started through a linked folder ran no main and exited 0
with no rows: a silent empty result (found when a count's base tree was a link: 39 records `pr.mjs exit 0`, no rows).
`isEntry(import.meta.url)` (exec/file-url.mjs) compares the real paths of both sides. It replaces the test in every entry
that carries one: pr.mjs, check.mjs (both forms), exec/run.mjs, exec/new-unit.mjs, exec/spec.mjs, exec/finite.mjs,
exec/usage.mjs, exec/mutate.mjs, exec/repr.mjs, exec/record-plan.mjs, lower.mjs, convert.mjs, solve/fp.mjs,
translate/translate.mjs, census.mjs, census-env.mjs, concepts.mjs, reach-gap.mjs, toolcount.mjs, lint/lint.mjs,
ci/comment.mjs, ci/pairs-repo.mjs, audit/schema.mjs, audit/fixtures.mjs. exec/worker.mjs carries none (it runs as a
worker). LEAN_BREAK=entry-realpath. `node tests/entry-link.mjs`: pr.mjs, check.mjs and exec/run.mjs started through a link
write their rows (0 of 3 on c013a03aac, each exit 0 with nothing written; 3 of 3 after; 0 of 3 under the break).
