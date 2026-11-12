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

## Mechanism 4: a bound ends when nothing can settle its promise (LEAN_BREAK=hs-unit-quiet-wait)
Lane B's observation of the repository's tests (observed.mjs observeCalls -> new-tests.mjs runTests) bounds each test's
promise by a real timer of max(ms x 5, 5 s) = 10 s. A test that awaits what lean's world never settles (a fake's promise,
a timer of lean's own) waits all of it: a worker sampled once a second (scratch tree, the crumb's phase and whether the
second was idle) spent 286 of 312 wall s idle in `observed` on gemini#26594~h3 and 66 of 98 on cline#15402~h2, at 20-30
CPU s. exec/quiet.mjs quietStop polls process.getActiveResourcesInfo every 50 ms (an unref'd timer): when the process
holds no live resource but the bounds' own timers (no host timer, immediate, file or socket request, child) for 500 ms,
nothing can settle the promise and the bound fires as its timer would, through the same rejection of the same
Promise.race (the microtask order of the race is unchanged). A live resource of anyone's (a host timer a test armed, a
file read) keeps the wait as before.
Measured (lane B alone, same bug back to back): gemini#26594~h3 wall 312 -> 36.7 s (CPU 21 -> 20.4), cline#15402~h2
96.8 -> 31.8 s (CPU 26.7 -> 27.0); records and witnesses sha-equal with the base runs.

## Measured and not built
- A larger young generation for the worker (`--max-semi-space-size=64`): no gain beside the mechanisms (n8n#41959~h1
  14.9/17.9 against 13.9/16.8 s, n8n#42216~h3 39.3/34.8 against 34.7/33.9 s).
- Call sites two frames first, ten only when the two name no file: 0 differ on 1.58 M calls, but the ten were still
  needed on 69 % of n8n#41959~h1's calls (callee-trace.mjs's own frames come first and are skipped) and the CPU moved by
  noise only.
- node's compile cache for lean's own modules in each worker: 0.13 s a worker (importing run.mjs is 0.3 s).
- Reusing a lane B worker across the units of a pull request (the first type program, 3-11 s, cold in every worker):
  the sandbox hands the host's Array, Map, Set and Object to the unit's code, and exec/ holds some 150 module-level cells
  (the numbering of handles, the recorder's ids, the probes): a later unit would start from an earlier one's state, so
  no byte-equal guarantee without a reset of each. Not built.
- Where a budget-stopped n8n pull request's CPU goes (n8n#42216 by hand, the install linked): 1,040 of the 1,200 CPU s
  are spent before the first unit (the lint about 170, the typed reading about 760 in its 151 wall s); the mechanisms
  here moved the units reached 72 -> 75 (wall clock). The units of such a pull request wait on the pre-unit phases,
  not on lane B.
