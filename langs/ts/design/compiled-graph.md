# compiled-graph: a new unit's module graph compiled once by the parent, read by each child

## What was missing

A unit no parent holds runs in a child process of its own (exec/new-unit.mjs runNewInner, under the permission model).
Each child compiled every module its unit's graph links (loadCandidate's link: the text as the run reads it, emitted
with lean's statement marks, callback captures and probes). The children of one file compile the same graph again.
Measured on machine 1 (three.js#34978's checkout, unit ClusteredLightsNode._getBoundingSphereRadius, LEAN_UNIT_TRACE=1
with a scratch stage around the compile): of the child's 15.8 s first load, 15.4 s was the compile; on the pull
request's run ten children of that file spent 178.1 s in their first load.

## The rule

The parent (the process that starts the child: pr.mjs's worker) compiles the unit's graph once per file and compiler
options: from the unit's file, every local module its literal specifiers resolve to (static imports and re-exports,
literal `import()` and `require()`), compiled by the same function the child's link uses (compileText), with no probes,
no runner reading, and nothing evaluated: the walk reads syntax only, so no unit code runs in the parent. The compiled
modules go to one file in the parent's temporary folder; the child is given its name and may read it (run.mjs
workerReads), never write it. No child writes any shared store.

## Can a child's graph differ from the parent's?

Yes, in its inputs: the child reads a file under its runner's environment (a run-as-main guard rewritten, exec/
entry-guard.mjs), resolves under the runner's aliases, probes its own unit's file, links virtual files (mutants, proposed
tests), and reads a CommonJS file through a facade whose requires it resolves. The child takes a module only when the
key of its own compile equals the stored one: the file, the full source text as the child reads it, the marks' flag and
state name, and the LEAN_BREAK list. A different text is another key: the child compiles it. The unit's own probed file,
virtual files and CommonJS facades are never taken. The child still runs the compile's checks that ask the disk (the
literal dynamic imports' resolution) on its own parse.

How it is proved here: `LEAN_COMPILED_GRAPH_VERIFY=1` compiles every module taken again in the child and compares the
two entries (`graph.mismatches` on the trace line); 0 on the test's fixture and on the three.js unit by hand; and the
unit's whole result, timing aside, is equal with the switch off and on (tests/compiled-graph.mjs; by hand on three.js).

## Limits

- The walk follows literal specifiers only; a module reached otherwise is compiled by the child, as before.
- The parent pays the walk once per file and options (GRAPH_FILES modules at most); a graph no child takes costs that.
- The file lives in the parent's temporary folder until the parent exits.

## Switch

`LEAN_BREAK=compiled-graph`: each child compiles its graph itself, as before. Test: `tests/compiled-graph.mjs`.

## The pair runs share the tests' graph (lane m-merge-lean, 19 Nov; tests/test-graph.mjs; LEAN_BREAK=test-graph)

The walk above serves a new unit's child only. Lane B's observation (observed.mjs observeCalls, new-tests.mjs runTests)
loads the PR's own test files through loadCandidate in each pair run's worker: the unit's run and each hunk pair's. A test
config whose aliases, built from its own folder, map other workspace packages to their source makes that graph large. On
cline#14206 updateLocalProvider, once 22ecb80295 reads such a config, it is 517 files, and each of the 5 workers compiled
all of them again (2,277 compiles, 87 CPU s at load 18). There was no parent walk to read: the parent cannot resolve as
the children do without reading the runner's aliases, which the walk above leaves out on purpose.

So the graph is built by the children themselves. A worker hands back the compiles it made under a lookup:
- keyed by this note's key, with the loader's options added (new-unit.mjs testKey);
- each entry as the walk stores one (graphEntry).
The parent (run.mjs runPair) keeps them and hands the file of them to the workers it forks after (opts.testGraph, read
only, workerReads). A module of the same key is revived (graphRevive), not compiled.
An entry is taken on the word of the worker
that handed it back, and that worker ran the pull request's code. This adds no new trust: the parent already takes that
same worker's word for its own verdict, by the same channel. A facade and a probed file are never
kept, as above.

There is no walk: the file is written only once a worker has handed some back (run.mjs testGraphNow), so a unit whose
observation loads no test file costs nothing. Workers that run at the same time share nothing; only the ones forked after
a handed-back graph take from it.
