# w9cp: a repository's own module map and bootstrap file are followed by lean's loader

Lane w9cp, on the shared head c8eb6a1eef. Code: `exec/repo-map.mjs` (new), a hook in `exec/run.mjs` `sandbox` (held for
the lead as a hunk: `lane/w9cp-repository-loader-result.md`). Checks: pairs `w9cp_imports_map`,
`w9cp_bootstrap_global`, `w9cp_bootstrap_world`; `tests/w9cp-repository-loader.mjs` (node core's shape, fixture
`tests/fixtures/w9cp-repository`); breaks `w9cp-map`, `w9cp-bootstrap` (tests/break.mjs). Census: `design/w9cp-census.mjs`.

## The gap

Lane B's loader compiles relative imports inside the importer's package (the nearest `package.json`; with none, the
file's own folder) and a tsconfig `paths` alias whose target is inside that package; every other bare specifier is a
recording fake, and every name a module reads that no scope declares is the fake `global:<name>` (lane w9j). Node core
has no manifest: its root tsconfig maps `internal/*` to `./lib/internal/*`, and every library file reads `primordials`,
which `lib/internal/per_context/primordials.js` defines. So `internal/util` was a fake, and `primordials` was a fake
whose `Symbol(...)` answers keys drawn in the order of the module's requests: on node#66154~h2 the PR changed the
module's top level, the key drawn for `kState` changed (`arg0.su56` against `arg0.se2h`), and the unit's first trace
entry differed on every input: a false WITNESS. Svelte's `packages/svelte/package.json` maps `#client/constants`
through its `imports` field, which the loader never read.

## Rule 1, the map (`repositoryModule`, LEAN_BREAK=w9cp-map)

A bare specifier the repository's own map resolves to a file of the repository is that file, loaded as a relative import
is (its failures the environment's, as `loadOrEnvironment` already does): a `package.json` `imports` entry (Node's
subpath imports: the nearest manifest, an exact key or the longest `*` pattern, the conditions node, require, import,
module-sync, default in the object's order, a built `.js` read back to the `.ts` beside it; a declaration-file target is
types alone and stays the fake), and a tsconfig `paths` entry (common.mjs `aliasTarget`) whose target is in the
importer's package (as before) or under the folder of the tsconfig that declares it with no other manifest between (the
repository maps its own files). A target another manifest holds is another package's: a fake, as before.

## Rule 2, the bootstrap global (`bootstrapGlobal`, LEAN_BREAK=w9cp-bootstrap)

A name a module reads free, that the repository declares (an ambient declaration in a declaration file of the project
that holds the reader) and that exactly one source file of that project defines (it writes `G.x` or `G[k]` while `G` is
free in it, TypeScript's binder on the file alone), is run from that file in the sandbox's realm, `G` bound to a fresh
object and `globalThis` to the language's global (each intrinsic of a fresh realm, the sandbox's own clock and random
where it gives one, never the bridge of host names), when the file reads no world: it imports nothing and every name it
reads free is an intrinsic or `G`. Otherwise `G` stays the fake, and lane B's bound names why (`bound.repository`: no
defining file, several, the file imports `x`, it reads `process`, running it threw).

## What it does not do

- It reads no loader table of the repository's own loader file (node's `BuiltinModule` map comes from C++): no
  repository of the census needs one; node's map is its tsconfig's.
- A global the host defines in native code (node's `internalBinding`) stays the fake, its reason named.
- A module loaded through the map that fails to load in the sandbox is the environment's, as a relative import's is.
