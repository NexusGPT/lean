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

In a second attempt the loader (exec/new-unit.mjs resolveModule) asks realCodeOf for each bare edge, after the test
configuration's alias, which it already reads first. When realCodeOf names a file of the repository, outside any
install, that file is loaded as a linked module.

### The keep

A real module that throws at evaluation stays a stand-in. The failed load adds the specifiers named by the error's frames
to linkedRefused (refusedBy). On the next pass such a specifier is lean's handle (`{ external }`), and so is every
importer that reads it at load. The record has one `new:kept` entry per module kept this way. Its reason is "the
repository's own code throws at load: <first line>", or "the installed package throws at load: <first line>" for a
module inside an install. tests/real-keep.mjs: a declared workspace package that a first attempt reads as a handle is
real in a second attempt (its test states 41, with no mock), and one whose source throws at load is kept, with that
reason. LEAN_BREAK=real-code: no edge is real.

### The trigger (pr.mjs realPass)

- Every first attempt runs with lean's stand-ins. The real graph runs only when `LEAN_REAL_ATTEMPT=1` is in the
  attempt's environment (exec/fakes/lib/installed.mjs realGraph). pr.mjs sets it only for a unit's second attempt.
  `LEAN_BREAK=new-unit-installed` gives no real graph and no second attempt.
- Second attempts are the pull request's last phase: after every unit's first attempt and after the hunk pass, cheapest
  first by the first attempt's CPU seconds, while the run's budget leaves time.
- A decided unit never changes. A first row that decides its unit is committed at once, never held, and gets no second
  attempt. That covers a verdict other than NEW or ASK, and a NEW row whose written test passes lean's runner model.
- An undecided row qualifies when it names only stops real code can change: a fake answering at module evaluation, an
  absent export, a load that asked a package, a package binding read without a trap, or a written test the runner model
  refused. Any other stop disqualifies it: no admitted input, a member the runner cannot call, a handed-out function with
  no path, a world call no stub answers, or the budget. When all its stops name packages, one named package must resolve
  from the unit's folder; that answer is cached per package and folder.
- A qualifying row is held, and at the same time written to its task's folder in the pass (ci/supervise.mjs
  holdArtifact: held-row.json). If the worker is gone before the second attempt ends, reconcileTasks commits that file:
  the row is the first attempt's (undecided, its own stops), with `realAttempt.stop` "the worker ended before the second
  attempt did", never a failed task. LEAN_BREAK=real-held-rows: no file, a failed task as before.
- The second row replaces the first only when it decides more: its written test passes the runner model, or it gives a
  verdict where the first asked. Otherwise the first row stands. Either way the row records `realAttempt`. A second row
  is never cached.
- tests/real-on-demand.mjs: a unit left ASK by a fake at module evaluation is replaced by a test of the real package. A
  unit a mocked test already decides, and a unit with no package, both keep the same row with the switch on and off.
- tests/real-held-rows.mjs: the worker dies in the second phase (LEAN_LEDGER_TEST_FAULT=worker-crash-real-phase). The
  held unit's row equals its row with the switch off, and the decided units keep theirs.

### The runtime's shape and identity in a second attempt (exec/fake.mjs coreShape, exec/fakes/process.mjs)

While the graph loads in a second attempt:

- A core module's key listing is the runtime module's own names. A member Node's module lacks is absent. A member lean's
  model holds, or a function member read before any call, asks nothing; a call is a request as before.
  LEAN_BREAK=core-module-shape. tests/core-module-shape.mjs.
- The runtime's identity is the runtime's own: process.version, versions and arch, a short member list of values fixed
  for the life of the process, as the platform is lean's. Members that change while the process runs or between runs
  (pid, ppid, uptime, hrtime, memoryUsage, moduleLoadList) stay out. The checker pins a Node release per repository, so
  no written test may state these values: a unit whose run read one gets no test, and the row says so ("the run read the
  runtime's process.version …"). LEAN_BREAK=runtime-identity. tests/runtime-identity.mjs.

## Why a package stays a stand-in (m-hard-ask, 18 Nov)

A second attempt with the real graph can still answer a package with lean's handle. On gemini-cli#26338 the second
attempt of getAllowedMemoryPatchRoots ran 185 CPU-s and stopped on the same words ("loading: get module:ajv.default").
No record said why. Now the record does. It decides nothing.
- installed.mjs installedModule names why it gives no value for a package (env.installedWhy):
  - lean's own renderer answers it (react and its kin);
  - it does not resolve from its importer's package folder;
  - it resolves outside node_modules (a workspace source, which the loader reads itself);
  - the install refused it, with the first line of the refusal (a throw at its load, a size cap, a native addon).
- new-unit.mjs keeps, per process, why each package got no real value (realHeldWhy). This includes an ES package whose
  graph was refused, and lean's own model of the renderer's protocol. A package kept after a throw at load keeps its
  reason from the keep (linkedKept).
- runNew puts on a second attempt's row the record `new:real-held`. It holds each package (not a core module) that the
  run answered with lean's handle, with its kind and why, at most 24, then a count. A package the loader never asked
  the install for says so.
- pr.mjs finish: when the first row stands, its `realAttempt` gets `held`: the second row's held packages, with
  `moreHeld` when there are more. It is not a record of its own: tests/real-probe.mjs holds a row equal to the row
  with the probe off, except for realAttempt. The checker's instance file drops realAttempt (instruments_lean.py
  ROW_KEYS), so the checker sees `held` only once ROW_KEYS keeps realAttempt. That is a finding for the checker side.

Switch: `LEAN_BREAK=real-held-why`. No new:real-held record and no `held`, as before.

Test: tests/real-held-why.mjs, 5 checks. The fixture is an installed package whose file throws at load, called at the
load of a module whose evaluation checks its answer. The first row stands, and its realAttempt.held names the package with
the install's refusal. Apart from `held`, the row equals the row with the switch off. With the switch off, `held` is absent.
Red on a3b6ff497c (1 of 5: the name and refusal) and under `--break` (1 of 5).
