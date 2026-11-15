# free-name-every-run: a name the host sets, met first by a search's run

## What was missing

A unit that reads a name no scope declares and the sandbox does not give (a host global such as WebGPU's
`GPUBufferUsage`, a bundler define) throws `ReferenceError: X is not defined` in the sandbox. For a draw, lean already
treats such a name as the environment's (exec/run.mjs `sharedFreeReads`, `freeThrown`): the draw's run sets the name to
the world's fake `global:X` and runs the input again (runInput). The two searches (the input search, `inputSearch`'s
`pairOf`, and the world search's `pairOf`) did not: their run stood as the throw. When the read sits behind a guard no draw
meets and a search change does (a world class change, a compared literal), the first run that reaches the read is a
search's, and every later search run threw there too, so the code past the read was never reached.

Read on three.js#34734~h3 (`WebGPUAttributeUtils.createAttribute`, lean 5e72b5803f, by hand with the fast loop's
command): the search's class change `this.backend.getBufferAttribute()#1.array := cls:Uint16Array` enters the branch at
line 130 (`array.constructor === Uint16Array || ...`); its next statement reads `usage & GPUBufferUsage.INDEX`; that try
threw `ReferenceError: GPUBufferUsage is not defined` (the only one of 406 tries that met it) and line 143 was never
evaluated (both outcomes of `isIndexBuffer` unreached). With the rule, the same try runs again with the name set, and
line 143 takes its false branch (targets reached 20 -> 22 of 33).

## The rule

After a search's run (input search and world search), while the parent's or the candidate's outcome threw a
ReferenceError on a name of `sharedFreeReads` that the run has not yet set, the name joins `runFree` (every later mount
sets it, as for a draw) and the same recipe is mounted and observed again. Each pass adds one name of the file's free
reads, so the loop ends. Nothing else changes: the name's value is the same fake a draw gives it.

## Count

Of the 141 files whose last open piece is `proof/unreached-change` (78 even, 63 odd; /tmp/fast2/lanes/m-hard-ask/cnt2-*.log),
the stored records keep no thrown message per search run, so the files this rule flips are not countable from them;
the count the dossier states is a source scan (see the dossier, section "count of free-name-every-run").

## Limits

- Only names `sharedFreeReads` holds: read by both versions and a bridge name (not a name of the default libs, not on
  the bridge deny list). A name only one side reads stays that side's failure, as for a draw.
- A rerun costs one more mount and run per new name; at most the number of free names of the file per recipe.

## Switch

`LEAN_BREAK=free-name-every-run`: a search's run stands as it threw, as before. Test: `tests/free-name-every-run.mjs`
(2 checks; both fail on 5e72b5803f and under `--break`).
