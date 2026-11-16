# Real or fake: one principle for a module graph (shared: m-merge-lean and m-hard-ask, 2026-11-16)

A unit runs first as today, with lean's stand-ins. The repository's real code is taken only by a second attempt, for a
unit the first attempt left undecided for a reason real code can change, after every unit of the pull request has had
its first attempt. A decided unit is never attempted again, so no decided unit changes by construction.

## Which file is the real code (m-merge-lean: exec/real-code.mjs realCodeOf)

`realCodeOf(spec, fromAbs, { reading, root }) -> { file, via, declared } | { fake: true, reason }`

The function is pure: it reads files and maps, loads nothing, and asks no world. The first step that names a file of
the repository wins:

1. **runner-map**: the repository's own maps, the ones its runner itself follows.
   - the test configuration's alias (vitest `resolve.alias`, jest `moduleNameMapper`; environment.mjs aliasTarget);
   - a package.json `imports` entry (repo-map.mjs);
   - the nearest tsconfig's own `paths` as its file writes them. Lean adds workspace paths of its own to its program
     options; those are not the repository's map.

   This comes first because the code a repository runs is the file its runner's map resolves to, not always the file a
   manifest names. A build or a runner replaces a fork module by another file, and the fork itself throws at load.
2. **relative**: a relative specifier's source file, else its JavaScript.
3. **manifest**: a workspace package's entry. That is the TypeScript source that builds the target, else the JavaScript
   file the manifest names, else the JavaScript beside the declaration it names.
4. **subpath**: in a package with no exports map, the file a subpath names, as Node resolves it.
5. **beside-declaration**: the project's resolution lands on a declaration of the repository whose JavaScript sits beside
   it.

Two more rules:

- **Fakes.** A module of the runtime, a package the repository does not hold, or a map that names a file the checkout
  lacks is a fake, with its reason.
- **declared.** This flag says a manifest above the importer lists the package as a dependency. The first attempt makes
  such a package the environment's; the second attempt's trigger decides what it means there.

Test: `tests/real-code.mjs` runs 9 cases, one per way, and includes the fork shape. Under `LEAN_BREAK=real-code` every
case that names a file is red.

Measured on the rejected first-attempt form (lane r3-jsown 9cc6c4ab10), as evidence for the second-attempt design: on a
seeded sample of 40 decided units, 26 ran. 25 kept their verdict and 1 decided unit turned open (a fork shim). CPU went
up 3 to 5 times on several units with the same WITNESS.

## The edges, the keep and the trigger (m-hard-ask)

- **Edges.** A module loads for real only if every edge it needs at load also loads for real, each edge resolved by
  realCodeOf. If one edge falls back to a fake, the module falls back, and so do its load-time importers. The deciding
  evidence goes in the record.
- **The keep.** A real file that throws at evaluation stays a stand-in, with the reason "the repository's own code
  throws at load: <first line>".
- **The trigger.** (m-hard-ask writes this section.)
