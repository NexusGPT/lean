# What one unit costs in lane B (lane hs-unit-load)

A unit with a parent runs lane B in a worker process of its own (exec/run.mjs runPair forks exec/worker.mjs under
node's permission model): the reading of the unit's types (inputPlan: specOf, TypeScript programs), the loads of both
sides' module graphs for each input (mountSides: sandbox, loadInner, compileWithSites), the unit's calls, the searches,
and the records. Every change here is a cost change: the verdict, the rows, the record and the witnesses stay the same,
byte for byte.

## Census (machine 2, check.mjs on planted functions, the worker's CPU profile)

`--cpu-prof` writes nothing under the permission model; a scratch tree (never committed) started an inspector session
in the worker and handed the profile to the parent over IPC (`--allow-inspector` on the child only).

| unit | worker CPU s | type programs | first program | callerFile | loadInner |
|---|---|---|---|---|---|
| n8n#41959~h1 AgentMessageList.forLlm | 18.7 | 5.2 | 3.5 | 2.5 | 3.4 |
| n8n#42216~h3 AgentChatController.requireTaskThread | 39.5 | 16.2 | 11.3 | 1.9 | small |
| cline#15402~h2 CloudSessionController.createInnerSessionOnce | 40.2 | 5.1 | 3.0 | 5.8 | 4.3 |

1. A worker builds 4-5 TypeScript programs (specOf's, spec.mjs `other`, programs.mjs runPrograms, callees.mjs sideOf);
   the first is cold, the later ones share its parses (common.mjs sharedParses). In pr.mjs every unit's worker is a new
   process, so the first program is cold again for every unit. Reusing a worker across units would keep it warm, but
   the sandbox shares the host's Array, Map, Set and Object with the unit's code, and some 150 module-level cells of
   exec/ (counters that number record ids, the fakes, the transition recorder's ids) would carry one unit's state into
   the next: not built (no byte-equal guarantee without resetting each).
2. vm.compileFunction is 0.08-0.15 s self a unit: compileWithSites memoises each file's compile; V8 compiling the same
   text in each fresh context is not a cost here (refuted for the pair path).
3. The transition recorder (exec/transitions.mjs) learns the caller's file of every built-in call made while a window is
   open from a ten-frame stack trace formatted to text: lean's own harness (callee-trace.mjs, the TypeScript parser,
   regex-sample.mjs) makes most of those calls, and formatting was 2-6 s a unit.
4. compiled.early (the early unit surface of a module whose load may throw or await) parsed the whole source at every
   load of the unit's own module; the decorator helper replacement and the __filename test ran on the emitted text at
   every load of every file.

## Mechanism 1: the trace read as call sites (LEAN_BREAK=hs-unit-short-trace)
callerFile takes the ten frames as call sites (a prepareStackTrace that returns them, set for the one capture and put
back) and formats a frame's line, `    at ${callsite}`, the text node's own formatter writes for it, only when the search
reaches it; the search stops at the first line with a file, as before. The same frames, the same lines, the same file.
Taken only while Error.prepareStackTrace is node's own and source maps are off; otherwise the text as before. The break
list is read once per window (startRecording), not per call. A first form (a two-frame trace first, ten only when it
named no file) saved almost nothing: the cost is node's formatting of each capture, not the frames it walks.
Verified on n8n#41959~h1 (a scratch tree computing both at each call): 192,865 calls, 0 differ.

## Mechanism 2: the loader's text once per compile (LEAN_BREAK=hs-unit-loader-text)
loaderText keeps, on the compiled record, the emitted text with the decorator helper replaced and the __filename test
per emit mode (env.declaredCode); compiled.early keeps its surface. Each is a function of the compiled text alone.

## Mechanism 3: the loader's disk questions once per path in a unit's run (LEAN_BREAK=hs-unit-loader-paths)
realPathOf (insideRoot's realpath) and resolveRelative (which file a relative import names) answer once per path and
per (folder, specifier); runPairInFlight starts them afresh, so a long-lived process (pr.mjs's own in-process units)
never carries them from one unit to the next. The checkout does not change while a unit runs (a side's copy is written
before its run, and a copy is never an import's target).

## Measured
Lane B alone (measure/laneb.mjs: check.mjs's runPair call, n 30, seed 1, project on; machine 2, the bugs' kept
checkouts with installs linked), the worker's CPU (LEAN_PHASE_CLOCK `lean worker ... cpu`), base cfc6c0a675 and the
three mechanisms run back to back on the same bug, twice; verdict and the record with its witnesses (timings and
search counters aside) byte-equal in every run:

| bug | base CPU s | three mechanisms CPU s |
|---|---|---|
| n8n#41959~h1 | 16.9, 17.9 | 13.9, 16.8 |
| n8n#42216~h3 | 43.8, 37.8 | 34.7, 33.9 |
| three.js#34610~h3 | 58.6, 54.6 | 43.5 |

A larger young generation for the worker (`--max-semi-space-size=64`) was measured beside them and dropped (no gain).

Check: tests/hs-unit-load.mjs runs lane B in process on five units of pairs array_callbacks_rest and
key_order_imported_class with each mechanism on and off: verdicts, witnesses and records the same (timings aside), and
the work counted smaller (traces formatted whole 5,319 -> 0, loader texts 324 + 252 -> 11 + 10, disk questions 412 ->
9); each break turns its check red.
