# host-closed (lane m-hard-ask, 22 Nov)

## What it fixes
The unit runs in a vm context that is handed some of the host's own classes (Error, Buffer and others). The constructor
of a host class's constructor is the HOST's function maker. `(Error).constructor('return process')()` gave the worker's
real process. Its switches and test-only names are read at each use. In the pairs of 22 Nov (out/env), a load wrote
LEAN_BREAK and LEAN_TEST_CLOCK_CUT there. That changed its own unit's run: the drawn witness was gone and a false clock cut
appeared. The record showed no trace.

## The rule
- Node's option --disallow-code-generation-from-strings closes the realm it applies to: eval and the function maker
  with a text throw the engine's EvalError. A vm context keeps its own eval and function maker, as in plain Node. A host
  class's function maker throws inside the program. The option works only from the process start: set at run time
  (v8.setFlagsFromString) it does nothing (out/cg probe, p3).
- lean's own starts of a process that runs code under check pass it (exec/closed-host.mjs closedFlags):
  - lane B's worker (exec/run.mjs runPair fork);
  - the new-file child (exec/new-unit.mjs runNewFile);
  - the list entry's worker (exec/replay-batch.mjs);
  - pr.mjs's ledger worker (pr.mjs supervise).
- Each entry that can run a unit in its own process starts itself closed (startClosed): check.mjs, pr.mjs, exec/run.mjs
  and exec/replay-witness.mjs. A process started without the option starts the same program once more with it:
  - every argument, every node option, the environment, the working folder and the three streams are kept;
  - a stop signal (TERM, INT, HUP, QUIT) is forwarded;
  - it ends with the child's exit code, or with the same signal;
  - the child stays in the caller's process group.
  A caller that passes the option meets no second start.
- In replay-witness.mjs the first stage loads only closed-host.mjs and break.mjs; its heavy imports load after the test.
- In check.mjs, pr.mjs and exec/run.mjs the test is the entry block's first statement. Their static imports (each
  imported by other modules too: 3, 8 and 24 lean files) are loaded first. An open first stage therefore evaluates lean's
  own modules but runs no code under check (measured: about 0.3 s and 85 MB more than a bare node).
- Lean's own code makes no code from text in its realm (a count of every Function( and eval( call, vendored parts and
  fakes included: 2, both in the vendored lodash; its template uses the side's function maker, tests/host-closed.mjs 4).
- LEAN_BREAK=host-code-open: no option and no second start; the host realm stays open, as before.

## A known difference
A program that calls the constructor of a HOST class's constructor with a text gets the engine's refusal under lean, and
a function in plain Node. Its own eval, `new Function`, `Function('return this')()` and a function literal's constructor
with a text give plain Node's values (tests/host-closed.mjs 3).

## The suite's escape units
They leave the context through Buffer's function maker on purpose, to test the permission model behind it:
- sandbox_boundary: envLeak, reachNet and reachFetch;
- new_unit: escape.ts escapes;
- exec/sandbox-list.test.mjs and exec/sandbox-trust.test.mjs.
They run with LEAN_BREAK=host-code-open, their expectations unchanged and their texts saying so. Each has rows under the
default with expectations of their own: the reach refused, nothing started, nothing written. These are the bClosed and
netDenyClosed keys, the second escape.ts entry, and tests/host-closed-sandbox.mjs.

## Tests
- tests/host-closed.mjs (rows host-closed, host-closed-break).
- tests/host-closed-sandbox.mjs --trust and --list (rows host-closed-sandbox-trust, -list, -break).

## The entries' first stage (the lead's word of 22 Nov)
Accepted as built: check.mjs, pr.mjs and exec/run.mjs test the option as their entry block's first statement, after their
static imports load. An open first stage costs about 0.3 s and 85 MB and runs no code under check. The checker passes the
option itself (built on the checker by another lane), so its runs meet no second start.

## A preview loads nothing of the repository (the lead's ruling of 22 Nov)
A preview (pr.mjs --preview) starts no closed second process (startClosed runsCode false: its audit,
tests/fixtures/pr-intake/preview-audit.mjs, refuses any process a preview starts). It may stay open only because it loads
NO code of the repository or its install. The one place lean resolves and loads such code in a preview's path is
components.mjs compilerFor (a component file's compiler from the component's own folder, and through it a style
preprocessor): in a preview it refuses (previewLoadsNothing, set by pr.mjs prReportRun) with the reason "a preview loads no
compiler of the repository: the component file is read as text, its units are not listed before a run". The preview loses
the listing of a component file's units before the run; nothing reads those rows but the preview's own report (the checker
starts no preview). LEAN_BREAK=preview-loads-nothing: as before. Test: tests/preview-loads-nothing.mjs (a stand-in
compiler in the stand-in repository's install writes a marker when loaded: none in a preview; in a normal run it is loaded
by pr.mjs's own process, closed).

| Process of a normal run | What it loads of the repository or its install | Closed |
|---|---|---|
| pr.mjs (the entry, started again closed by startClosed) | the component compiler (manifest, ledger), a style preprocessor in-process only when the host is open | yes |
| the ledger worker (pr.mjs --ledger-worker, started with closedFlags) | the component compiler (the manifest built again) | yes |
| lane B's worker (exec/run.mjs fork, closedFlags, permission mode) | the code under check, its imports | yes |
| the new-file child (exec/new-unit.mjs, closedFlags) | the code under check | yes |
| the replay batch (exec/replay-batch.mjs fork, closedFlags) | the code under check | yes |
| check.mjs (startClosed) | the code under check (in-process units) | yes |
| the stylesheet child (exec/style-child.mjs) | the stylesheet compiler from LEAN_COMPONENT_MODULES only; the side's stylesheets as text handed by its parent | no: the only one |
