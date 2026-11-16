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

### The edge rule

A module loads for real only when every edge it needs at load (each import its evaluation runs, and each require its
top-level code reaches) also loads for real. If any of those edges is lean's fake, the module stays lean's handle as a
whole, and so does every importer that reads it at load; the record names the edge that kept it a handle.

In the loader (exec/new-unit.mjs) this is the linked-source path: a load that fails on a real module adds the
specifiers its error names (refusedBy) to linkedRefused, clears the cache and loads again, so those modules and their
load-time importers fall back to lean's handle. Today each edge is resolved by the loader's own resolveModule;
realCodeOf (above) is not called yet.

### The keep

A real file that throws at evaluation stays a stand-in. In the loader, that throw is the refusal above, so the module
falls back. The record does not yet give the reason "the repository's own code throws at load: <first line>": that text
is still to be written, together with the call to realCodeOf.

### The trigger (pr.mjs realPass, lane/m-hard-ask-worldtests cf239ddac1)

- Every first attempt runs with lean's stand-ins. The real graph (installed packages, workspace sources, ES packages)
  runs only when `LEAN_REAL_ATTEMPT=1` is in the attempt's environment (exec/fakes/lib/installed.mjs realGraph).
  `LEAN_BREAK=new-unit-installed` turns it off even then, and pr.mjs then gives no second attempt.
- pr.mjs sets it for a unit's second attempt only. Second attempts are the pull request's last phase: after every unit's
  first attempt and after the hunk pass, cheapest first by the first attempt's CPU seconds, while the run's budget leaves
  time.
- A unit qualifies when its first row is NEW or ASK and names only stops real code can change: a fake answering at
  module evaluation, an absent export, a load that asked a package, a package binding read without a trap, or a written
  test the runner model refused. Any other stop disqualifies it: no admitted input, a member the runner cannot call, a
  handed-out function with no path, a world call no stub answers, or the budget. When all its stops name packages, one
  of them must resolve from the unit's folder; that answer is cached per package and folder.
- A qualifying unit's first row is held, as the hunk pass holds its rows, and committed when its second attempt ends
  (each run's artifact is written once). The second row replaces the first only when it decides more: its written test
  passes the runner model where the first's did not, or passes with fewer reading stops, or it gives a verdict where the
  first asked. Otherwise the first row stands. Either way the row records `realAttempt`. A second row is never cached. A
  unit that does not qualify keeps its first row unchanged.
- tests/real-on-demand.mjs: a unit stopped on an installed package is replaced by a test of the real package; a unit
  that never qualifies has the same row with the switch on and off.
