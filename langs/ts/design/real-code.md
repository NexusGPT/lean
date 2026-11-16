# The repository's real code for a specifier (lane r3-realcode, 2026-11-16)

Shared with m-hard-ask's real-on-demand (the second attempt). `exec/real-code.mjs realCodeOf`.

## Why a second attempt only

A first attempt with lean's stand-ins read the file a manifest names as the code of a package. On a seeded sample of 40
decided units (lane r3-jsown 9cc6c4ab10, rule on against off, 23 run), one decided unit turned open: react#35731
createResponseFromOptions, NEW → ASK "This module must be shimmed by a specific renderer". The code a repository runs is
the file its runner's own map resolves to, which is not always the file a manifest names. Real code also cost CPU on
several units (preinitModule 6.1 → 26.9 s with the same WITNESS).

So the real file is read only by a second attempt: m-hard-ask's trigger, for a unit the first attempt left undecided for a
reason real code can change, after every unit of the pull request has had its first attempt. A decided unit is never
attempted again, so no decided unit can change by construction. That test belongs to the trigger, which owns the choice.

## The order

`realCodeOf(spec, fromAbs, { reading, root }) -> { file, via, declared } | { fake: true, reason }`

1. **runner-map**: the repository's own maps. These are the test configuration's alias (vitest `resolve.alias`, jest
   `moduleNameMapper`: environment.mjs aliasTarget), a package.json `imports` entry (repo-map.mjs), and the nearest
   tsconfig's own `paths` as its file writes them. Lean adds workspace paths of its own to its program options; those
   are not the repository's map.
2. **relative**: a relative specifier's source file, else its JavaScript.
3. **manifest**: a workspace package's entry. That is the TypeScript source that builds the target, else the JavaScript
   file the manifest names, else the JavaScript beside the declaration it names.
4. **subpath**: in a package with no exports map, the file a subpath names, as Node resolves it.
5. **beside-declaration**: the project's resolution lands on a declaration of the repository whose JavaScript sits
   beside it.

A module of the runtime, or a package the repository does not hold, is a fake with its reason. `declared` says a manifest
above the importer lists the package as a dependency; the first attempt's rule makes such a package the environment's.

## The keep and the edges (the loader's, m-hard-ask's)

- A real file that throws at evaluation stays a stand-in, with its reason named. realCodeOf cannot know that a file
  throws.
- A module loads for real only if every edge it needs at load also loads for real. Otherwise it falls back, and so do its
  load-time importers; the evidence goes in the record.

## Test

`tests/real-code.mjs`, on the fixture `fixtures/real-code`: 9 cases, one per way, plus two fakes.

- The fork case: a package whose manifest entry throws, which the app's vitest alias maps to another file. It resolves
  through the runner's map. From a file no map covers, it resolves to the manifest's entry, and the loader's keep holds
  there.
- Under `--break` (`LEAN_BREAK=real-code`), all 7 file cases are red.
