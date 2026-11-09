# hs-path-literals: a path-like string leaf draws the path model's distinguished values

Lane hs-path-literals. Rule commit d8e716eadc. Break row `hs-path-literals`. Pair `new_unit_test_path_literals`.

## The shape

A string leaf is drawn as a word (`v1x3k`), as one of the unit's string literals, or as one of gen.mjs STR_EDGE. Read as a
path, a word is a relative path of one segment. The path model (fakes/path.mjs: Node's own posix functions, with the
world's working directory `/app`) resolves it under `/app`. So the inputs never hold the root `/`, never `.` or `..`, and
never a path that lies under another drawn path. The only absolute string is the edge `/path/to/file.txt`, and no root
it lies under is ever drawn with it. These guards stay on one side:

- an absoluteness test (`isAbsolute(p)`, `p.startsWith('/')`);
- lying under a root (`relative(root, p)` with no `..` start);
- the walk up to the root (`dirname(p) === p`);
- a compare with the root or a separator (`p === '/'`, `p === path.sep`, `p.endsWith('/')`).

The census over the dev split's NEW units (`measure/scripts/census.mjs`, syntactic reads of the unit at the PR's head)
read 1374 units: 26 have a path-like parameter or such a guard (24 path-like parameters in 19 units, 12 guards).

## The rule (named by what it reads)

- **spec.mjs `pathLeaves`**: the leaves of the input the unit reads as paths. A leaf is a parameter by its index or a
  member by its name, found as `parsedLeaves` finds a date string. The walk is now `sinkLeaves`, which both share: the
  unit's body and its local callees to PARSED_DEPTH, a callee's parameter bound to its call's argument. These reads make
  a leaf a path:
  - an argument of a member of Node's path module: `path.join(p)`, `resolve(p)` imported from `node:path`,
    `path.posix.dirname(p)`, or a `require('path')` binding (the import is read from the declaration, so no
    `@types/node` is needed);
  - a compare with `/`, `.`, `..`, `./`, `../` or the module's `sep`;
  - `startsWith` or `endsWith` of one of those.

  The spec carries `paths: { keys, params, strings: PATH_STRINGS }`.
- **PATH_STRINGS**: `/`, `.`, `..`, `lean/`, `/lean`, `lean`. These are the root, the current and the parent folder, one
  segment with a trailing separator, and that one segment in its absolute and relative forms. With one segment, a root
  (`/`, `/lean`, `.`) and a path (`/lean`, `lean`) meet in every relation: equal, under, outside, and above.
- **gen.mjs `pathAt`**: a path leaf takes one of PATH_STRINGS after its declared draw, one leaf in PATH_SHARE (0.5). It
  uses its own stream, so every other leaf of the input keeps its earlier draw. The value joins the input's pool, so two
  path leaves meet the same path as often as the pool makes them meet. A union that admits a string takes it too.
- **search.mjs `changesOf` `paths`**: a path leaf holding a string (or nothing) takes each of PATH_STRINGS its declared
  type admits as a tier-1 move, with the unit's literals. The writer's search (new-unit.mjs searchMeets) passes
  `spec.paths`.
- **The fs model is unchanged.** The brief asked for these answers, and fakes/fs.mjs already gives them. `/` is a folder
  in every world (ROOTS), and `realpath('/')` is `/`. A drawn path under it is decided once by the seed (absent, a file,
  a folder) and then kept, so a root holds the other drawn paths or holds none. No answer needed a change, and no
  measure called for one.

## Three states of the pair

`new_unit_test_path_literals` (`climb(root, target)`: an absoluteness test, containment through `within`, a function of
its file that calls `relative`, and the walk up to the root):

| tree | result |
|---|---|
| base db7962a864 | FAIL: 4 of 12, lines 14–20 unreached (the containment never holds) |
| rule d8e716eadc | ALL PASS: 12 of 12; the test holds `outside` and `root after 3` |
| `LEAN_BREAK=hs-path-literals` | FAIL, as on the base |

## What it does not do

It adds no path string to the unit-wide string pool. A path read through no member or parameter (a computed string) gets
nothing, unlike `parsedLeaves`' `loose`. The rule also changes nothing on the pair path's input search (run.mjs, not this
lane's file), though the pair path's draws come from gen.mjs and take the values there too.
