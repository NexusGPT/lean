# w9cp-repository-loader: result

Branch `lane/w9cp-repository-loader`, commit 694a8bb9d8 on the shared head c8eb6a1eef, which had not moved at the end
(`git -C /root/runs/merge-w9aj rev-parse HEAD` = c8eb6a1eef). The `exec/run.mjs` hook belongs to merge lane w9ci, so it
is **not** on this branch. It is the hunk at the end of this file, and commit 04310f4692 on
`lane/w9cp-repository-loader-hook` (this branch plus the hunk). Every "head" measurement below ran with the hunk applied.

**Stopped early on the disk rule.** `df -BG /` showed 39 GB free while my quick-set run on c8eb6a1eef was starting. The
dip was not mine: my folders held about 2.5 GB, the bench's fresh checkouts included. The run's disk guard sent SIGTERM
30 s in. I stopped my node#66159 checks, removed everything I had made under my work dirs except the result files
(13 MB left), and reported on the channel. The quick set and node#66159 m2/m3 did not run; the exact commands are under
"Not run".

## 1. Census (table first)

Scope: 232 unit files over 37 PRs: the 8 dev PRs (their changed source files) and the 30 parent PRs of the hard set's 36
mutants (each mutant's file); immich#32498 is in both. Trees: the w9bx checkouts where one exists at the head. Otherwise
a skeleton from the blob store: every path present, with contents only for the manifests, tsconfigs, declaration files
and unit files (`design/w9cp-skeleton.py`). Census code: `design/w9cp-census.mjs`, which calls the same
`repositoryModule` and `definingFile` that lane B runs, with and without LEAN_BREAK=w9cp-map. Raw rows:
`/root/da-bench/w9cp-repository-loader/work/census.json`.

| repository (PRs) | bare specifiers lean fakes at c8eb6a1eef that the repository's map resolves | bootstrap globals read at load that the repository declares |
|---|---|---|
| nodejs/node (66154, hard) | 11 in readablestream.js, all through the root tsconfig `paths`: `internal/errors`, `internal/util`, `internal/util/types`, `internal/validators`, `internal/worker/io`, `internal/worker/js_transferable`, `internal/process/task_queues`, `internal/streams/utils`, `internal/assert`, `internal/events/abort_listener`, `buffer` | `primordials` (typings/primordials.d.ts; defined by lib/internal/per_context/primordials.js, which reads no world: **loaded**); `internalBinding` (typings/globals.d.ts; no file defines it, it is native: **faked, reason named**) |
| sveltejs/svelte (17921, 18326 hard; 18881 dev) | `#client/constants` through `packages/svelte/package.json` `imports`: 1 file in 17921, 1 in 18326, 8 in 18881 | none |
| n8n, cline, gemini-cli, immich, react, three.js, typescript-go, Checkmate (the other 32 PRs) | 0 | 0 the repository declares. Free names lean fakes as `global:` exist (test globals `describe`/`it`/`vi`, `process`, `Buffer`, three.js's `BASIS`, WebGPU's `GPUBufferUsage`), but no project declares one and defines it in a file, so nothing changes for them. |

Two notes on the table:
- The skeleton holds empty source files, so its census said `primordials` had "no file of the project defines its
  members". On the real node tree (lib, typings and tsconfig at the PR head), `definingFile` finds exactly one defining
  file, lib/internal/per_context/primordials.js, and it is pure. That run's bound row is in §3.
- `sharedFreeReads` also counts names from JSX and type positions in react's .tsx files (`className`, `onClick`, ...).
  None of them is declared as a bootstrap global, so none is affected.

## 2. The mechanism: red on c8eb6a1eef, green on the head

One design line per rule is in `langs/ts/design/w9cp-repository-loader.md`.
- Rule 1 (`repositoryModule`, break `w9cp-map`): a bare specifier the repository's own map sends to one of its files is
  loaded as a relative import is. The map is a package.json `imports` entry, or a tsconfig `paths` entry whose target is
  under the declaring tsconfig's folder with no other manifest in between.
- Rule 2 (`bootstrapGlobal`, break `w9cp-bootstrap`): a free global the project declares, and that exactly one pure file
  of the project defines, is run from that file in the sandbox's realm. Otherwise it is the fake, with the reason in
  `bound.repository`.

Lane B (`exec/run.mjs --n 30 --no-project`) on c8eb6a1eef (`/root/runs/merge-w9aj`) and on the head, same files, verbatim
(`work/red-green.txt`). FX is tests/fixtures/w9cp-repository (node's shape: no manifest, a root tsconfig `paths`, a
bootstrap file), copied with a `.git` to a fresh folder:

```
w9cp_imports_map level c8eb6a1eef WITNESS
w9cp_imports_map level head PASS-bounded
w9cp_imports_map levelOff c8eb6a1eef WITNESS
w9cp_imports_map levelOff head WITNESS
w9cp_bootstrap_global level c8eb6a1eef WITNESS
w9cp_bootstrap_global level head PASS-bounded
w9cp_bootstrap_global tagOf c8eb6a1eef WITNESS
w9cp_bootstrap_global tagOf head PASS-bounded
w9cp_bootstrap_world level c8eb6a1eef WITNESS
w9cp_bootstrap_world level head WITNESS
w9cp_bootstrap_world tagOf c8eb6a1eef WITNESS
w9cp_bootstrap_world tagOf head WITNESS
FX level c8eb6a1eef WITNESS
FX level head PASS-bounded
FX levelOff c8eb6a1eef WITNESS
FX levelOff head WITNESS
```

What each pair shows:
- `w9cp_imports_map`: the callee is reached only through the `imports` map.
- `w9cp_bootstrap_global`: the units read a member of the bootstrap global. `tagOf` reproduces node's symptom: the
  candidate makes one more key before `kTag`, so the fake's request-ordered key string changes.
- `w9cp_bootstrap_world`: the defining file reads `process`, so the global is faked and the reason is named.
- `levelOff` is a real difference and stays a WITNESS.

Checks on the head, verbatim:
```
w9cp_imports_map exit 0        | TOTAL | 3 checks | ALL PASS |   (level PASS-bounded, levelOff WITNESS, level under LEAN_BREAK=w9cp-map: WITNESS)
w9cp_bootstrap_global exit 0   | TOTAL | 4 checks | ALL PASS |   (level, tagOf PASS-bounded; both WITNESS under LEAN_BREAK=w9cp-bootstrap)
w9cp_bootstrap_world exit 0    | TOTAL | 2 checks | ALL PASS |
| w9cp_imports_map | level | LEAN_BREAK=w9cp-map | PASS-bounded -> WITNESS | PASS |            lib-break: 1 rows, 0 failed
| w9cp_bootstrap_global | level | LEAN_BREAK=w9cp-bootstrap | PASS-bounded -> WITNESS | PASS |   lib-break: 1 rows, 0 failed
w9cp-repository-loader: 7 checks, 0 failed
w9cp-repository-loader: 7 checks, 5 failed (LEAN_BREAK=w9cp-map,w9cp-bootstrap)        (--break: must fail)
opaque-unit --break exit 1
tests/new-unit-test.mjs exit 0 299s :: new-unit-test: 65 checks, 0 failed     (reach-resolve x2, reach-packages, reach-builtins: PASS)
tests/w9bb-hard-ask.mjs exit 0 76s :: w9bb-hard-ask: 7 checks, 0 failed
tests/w9bk-cpu-budget.mjs exit 0 252s :: w9bk-cpu-budget: 9 checks, 0 failed
tests/w9bm-world-decided.mjs exit 0 42s :: w9bm-world-decided: 26 checks, 0 failed
tests/w9bs-bounded-runs.mjs exit 0 2s :: w9bs-bounded-runs: 20 checks pass
```

`tagOf`'s break row is a `bUnder` (lane B) row, not a `lib-break` row. `check.mjs`'s lane A proves `tagOf` because its
text is unchanged, so its check.mjs verdict is PASS-proved, not lane B's.

## 3. Measurements

Trees for these runs, all under my work dir and removed after:
- node#66154: `lib`, `typings` and `tsconfig.json` at the PR head, plus the merge-base copy of readablestream.js.
- node#66159: the same at its head.
- svelte: the root manifests plus `packages/svelte`.

Each tree had a `.git`, as a checkout has. Lane B's worker reads from the git root (`treeOf`); without it the worker could
read neither the tsconfig nor the bootstrap file.

| id | how | c8eb6a1eef | head | note |
|---|---|---|---|---|
| node#66154~h2 | PR-level, as the recorded false witness arose: `check.mjs --parent <merge-base readablestream.js> --candidate <head + mutant> --unit readableStreamPipeTo --n 30 --dafny-seconds 30` | **WITNESS** (50 s) | **PASS-bounded** (127 s) | The false witness is gone. `bound.repository`: `primordials` loaded from lib/internal/per_context/primordials.js; `internalBinding` "declared by typings/globals.d.ts and no file of the project defines its members". The planted line 1636/1623 is still unreached: search 21 targets, 0 reached, stop "wall-time bound". The source/dest arguments are fakes, and the brand checks before line 1623 are not passed (w9ce's finding). |
| node#66154~h2 | `one.py` (head vs head+mutant, the hard harness) | PASS-bounded (124 s) | PASS-bounded (170 s) | Unreached 1613, 1615 x3, 1623 on both. No line shift on this path, so no false witness to remove. |
| svelte#17921~h2 | `one.py` | PASS-bounded (62 s) | PASS-bounded (42 s) | unreached 330, 330 on both |
| svelte#18326~h2 | `one.py` | WITNESS (27 s) | WITNESS (69 s) | found on both |
| node#66159~m1 | `check.mjs --parent inspect.js --candidate <mutant> --unit formatError` | WITNESS (120 s) | WITNESS (58 s) | head bound: `primordials` loaded |
| node#66159~m1 | the same, parent = merge-base inspect.js | WITNESS (27 s) | not run (stopped) | |
| node#66159~m2, ~m3 | | not run | not run | stopped on the disk rule |
| quick set (20 mutants) | `hour.py --set quick` | stopped 30 s in (disk guard) | not run | |

The svelte rows ran while one edit landed in repo-map.mjs (an `imports` target that is a `.d.ts` is types alone, so it
stays the fake). The census found no runtime import of such an entry in the svelte files.

Cost: the head loads node's real `internal/*` graph. node#66154~h2 PR-level took 50 s → 127 s; `one.py` 124 s → 170 s.
Modules whose load needs `internalBinding` (bootstrap/realm.js, buffer.js, worker/io.js) are the environment's, through
the existing `loadOrEnvironment`.

Impact so far: one id moves. node#66154~h2's PR-level comparison goes from a false WITNESS to PASS-bounded. No flip on
the five other id/path rows measured. The quick-set flip count is **unmeasured**.

## Not run (exact commands)

Run these once `/root/runs/LIFT` exists, `df -BG /` shows well over 40 GB, and `free -g` is over 20 GB:

```
mkdir -p /root/da-bench/w9cp/work/w /root/da-bench/w9cp/work/out
/root/da-bench/w9cp/work/run-quick.sh /root/runs/merge-w9aj c8eb6a1eef115a6f348bc81c9237883b8b2b566a w9cp-quick-c8eb6a1eef
/root/da-bench/w9cp/work/run-quick.sh /root/lanes/w9cp-repository-loader/tree 04310f4692 w9cp-quick-04310f4692
```

`run-quick.sh` runs `python3 -I bench/hour.py --lean <tree> --lean-head <commit> --name <name> --set quick --jobs 2 --no-lock --work /root/da-bench/w9cp/work/w --out /root/da-bench/w9cp/work/out`
at nice 15. It sends SIGTERM to the bench's pid file if `/` falls under 40 GB free. Compare the two `hour.md` lines
(`--compare w9cp-quick-c8eb6a1eef` on the second).

node#66159 m1 to m3: extract the tree, write each candidate from the instance doc's `edit`, and run check.mjs:
```
git -C /root/da-calib/checkouts/blobs-nodejs__node archive 0f7d877424cc581ccdc8541ac52d44daf862cf8c tsconfig.json typings lib | tar -x -C <T>; (cd <T> && git init -q .)
/root/da-bench/w9cp-repository-loader/work/scripts/n66159.sh
```
(Write the candidates as in the census session: `s[:start] + text + s[end:]` of `bench/instances/nodejs__node#66159~mK.json` `edit`.)

## The hunk for the lead (exec/run.mjs; also commit 04310f4692)

```diff
@@ imports
+import { repositoryModule, bootstrapGlobal, repositoryRows } from './repo-map.mjs'; // (lane w9cp) the repository's own map and bootstrap globals (design/w9cp-repository-loader.md)
@@ sandbox, before loadDefining
-  for (const name of env.freeGlobals ?? []) g[name] = env.fake(`global:${name}`); // the names this run found to be the environment's (sharedFreeReads): set before the module loads
+  const hostGlobal = (name, from) => bootstrapGlobal(env, ctx, name, from)?.value ?? env.fake(`global:${name}`); // (lane w9cp) a global the repository declares and one pure file of it defines is that file's (exec/repo-map.mjs), else the environment's fake
+  for (const name of env.freeGlobals ?? []) g[name] = hostGlobal(name, root); // the names this run found to be the environment's (sharedFreeReads): set before the module loads
@@ loadDefining
-        g[m[1]] = env.fake(`global:${m[1]}`);
+        g[m[1]] = hostGlobal(m[1], path.dirname(abs));
@@ req
-      const alias = aliasTarget(abs, spec); // the project's own `paths` alias to a file of this package is code, loaded like a relative import
-      if (alias && insideRoot(alias) && loadOrEnvironment(spec, alias, out)) return out.exports;
+      const mapped = repositoryModule(abs, spec, insideRoot); // the repository's own map (a `paths` alias, a package.json `imports` entry) to a file of the repository is code, loaded like a relative import (exec/repo-map.mjs; lane w9cp)
+      if (mapped?.reason) (env.repositoryRows ??= new Map()).set(`module:${spec}`, { module: spec, faked: mapped.reason });
+      if (mapped?.file && loadOrEnvironment(spec, mapped.file, out)) return out.exports;
@@ runPairOnce, before mountSides
+  const mountedEnvs = {};
@@ mountSides, before the load
+      mountedEnvs[name] = env; // (lane w9cp) the bound names what each side's loader took from the repository
@@ the bound
+  { const rows = repositoryRows(Object.values(mountedEnvs)); if (rows) bound.repository = rows; } // (lane w9cp) each global and mapped module the loader took from the repository, or the reason it faked one
```

`aliasTarget` stays imported in run.mjs; `repositoryModule` calls it. The patch with context is
`/root/da-bench/w9cp-repository-loader/work/run-hook.patch`.
