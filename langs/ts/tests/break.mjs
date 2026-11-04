// The one --break convention of the suite (W1 amendment A6; every lane uses it, nobody invents a second one).
//
// A mechanism that keeps a proof sound has a name. The code under test reads `LEAN_BREAK` (a comma-separated list of
// names) through `broken(name)` and, when its name is listed, skips that mechanism. A suite row runs a named pair with
// the variable set and asserts the verdict flips: a lemma the pair expects not proved becomes proved (a false
// PASS-proved the suite refuses to count as a pass), so the row shows the mechanism is what keeps the pair honest.
//
// In a pair's expect.json, one shape (an array of rows, each naming its mechanism), whichever lane the row reads:
//   "break": [{ "mechanism": "<name>", "equal": { "<lemma unit>": true }, "b": { "<unit>": "<verdict>" } }]
// `equal` (lane A) lists the lemmas the broken run proves; each must be expected `false` in the pair's own `equal` (a
// flip). A mechanism that keeps a reading well-formed rather than honest flips the other way: `"<lemma unit>": false`
// lists a lemma the pair expects proved that the broken run does not prove (refused or unproved), so the row shows the
// mechanism is what makes the proof. The runner (tests/run.mjs) translates both sides again with LEAN_BREAK=<name> and
// checks each listed lemma.
// `b` (lane B) lists the verdicts lane B gives under the break; each unit is in the pair's own `b` with another verdict
// (a flip). tests/lib-break.mjs runs lane B on each such unit as is and under the break. A row carries either or both.
// Why the array: a pair's rows may share a mechanism (opaque_async_origin) and a row may name two (below); keyed by
// mechanism, the second row of a name has no place, and both readers read every row through breakRows below.
// When a second mechanism also refuses the unit, `mechanism` lists both ("<name>,<other>"): every guard off, the false
// proof shows, and the row stays a break of each name it lists.
//
// Mechanisms registered here, one line each, by the lane that owns them:
export const MECHANISMS = {
  'opaque-drop-read': 'translate/opaque.mjs opaqueForm: the first scalar read of an opaque step is dropped (lane w1a; lane w1b: a statement site\'s step is the same opaqueForm, its read-only values first)',
  'opaque-drop-write': 'translate/opaque.mjs opaqueForm and translate.mjs reachesOutside: the writes of an opaque step as its callers see them are dropped, its first written output and its reach to the world (lanes w1a, w1b)',
  'opaque-drop-callees': 'translate/translate.mjs opaqueTail, opaqueStep: the code the step reaches leaves its key and its CALLS line is not written (lanes w1a, w1b)',
  'opaque-calls-drop-write': 'translate/opaque-calls.mjs reachWrites: a statement step writes only the names it assigns, no reference in scope, no closure-written name (A2; lane w1c, tests/opaque-calls.mjs)',
  'opaque-calls-drop-callees': 'translate/opaque-calls.mjs calleeTexts and translate.mjs siteStep: a statement step\'s key is its own text alone and its CALLS line is not written (A3; lane w1c, tests/opaque-calls.mjs)',
  'handle-value': 'translate/translate.mjs handleNow: a read of a handed object after the call takes it as it was before the call, not ext_now (lane w1g)',
  'reach-closure': 'common.mjs readAfterCall share: a read through a holder of what the call was handed is not counted as reached (lane w1g)',
  'handed-skeleton': 'translate/translate.mjs handedArg: which parts of a handed literal are new leaves the handed term\'s name (lane w1g)',
  'assertion-read': 'translate/translate.mjs convertToD: the outside slot\'s conversion of a value whose type nothing checked stops reading the value (lane w1g)',
  'fresh-site': 'translate/translate.mjs namedSite: a new object a name holds is named by its value alone, not its site (lane w1g)',
  'handle-write': 'translate/translate.mjs pathUpdate: a one-level write to a handle after the call is not told to the world (lane w1g)',
  'sealed-collection': 'common.mjs readAfterCall sealedCollection: a primitive collection is sealed whatever its uses, one handed to a call too (lane w1g)',
  'unhanded-collection': 'common.mjs readAfterCall unhandedCollection: a collection a call was handed is taken for one no call holds (lane w1g; tests/w1g-opaque-handed.mjs)',
  'handed-call': 'translate/translate.mjs handedArg: a same-file call\'s result is handed without the code its callee reaches in its key (lane w1g)',
  'outside-slot': 'common.mjs outsideSlot: every callee taken for the outside, a same-file callee with a body included (lane w1g; tests/w1g-opaque-handed.mjs)',
  'fresh-unheld': 'common.mjs readAfterCall unheldAt: an array, object or collection the unit made is taken for one no call holds whatever its uses, one let out before the write or the read too (lane w9cm; pair read_after_call_reached, tests/w9cm-read-after-call.mjs)',
  'reached-callee': 'common.mjs readAfterCall reachedHands: a call of a same-file unit hands the outside nothing, whatever its body hands on (lane w9cm; pair read_after_call_reached, tests/w9cm-read-after-call.mjs)',
  'element-world-write': 'translate/translate.mjs element write: `x[k] = v` after a call that may change x writes into x as it was before the call, the world not told (lane w9cm; pair read_after_call_reached, tests/w9cm-read-after-call.mjs)',
  'literal-argument': 'common.mjs readAfterCall takes: a primitive literal handed to an outside call is taken as its type says, one an open type may hold (lane w9cm; tests/w9cm-read-after-call.mjs, the admitted case refused)',
  // the mechanisms of the lanes merged before the registry held every name (they read LEAN_BREAK through ../break.mjs
  // now; each lane's own test drives them: w1h tests/w1h-new-units.mjs, w1f tests/w1f-module-units.mjs, w3a the pair
  // runner's `counterexample` rows, w2d tests/package-rows.test.mjs and tests/lib-break.mjs)
  'platform-gap': 'exec/new-tests.mjs platformGlobal and exec/new-unit.mjs: a ReferenceError for a platform global is not read as the platform\'s gap (lane w1h)',
  'closed-test': 'exec/new-tests.mjs: a test that touched the world is read as closed (lane w1h)',
  'declared-edges': 'exec/declared.mjs edgePlan: the declared type\'s edge inputs are not drawn (lane w1h)',
  'declared-throws': 'exec/declared.mjs declaredThrow: a declared throw is not read as the declaration\'s (lane w1h)',
  'admitted-input': 'exec/new-unit.mjs: every input is taken as admitted by the declared type (lane w1h)',
  'closed-call': 'exec/new-unit.mjs: the world the unit touched is not counted, so every admitted input reads as a closed call (lane w1h)',
  'declared-shape': 'exec/new-unit.mjs: the result is not checked against the declared shape (lane w1h)',
  'shape-drives': 'exec/new-unit.mjs: the shape check runs although the observer drove functions the unit handed out (lane w1h)',
  'pr-tests': 'exec/new-unit.mjs: the tests the change adds are not run (lane w1h)',
  // lane w9k (tests/w9k-new-code.mjs drives them)
  'unit-reach': 'exec/new-unit.mjs unitWorld: the world a new unit can read is the whole module graph\'s, not its own reach (lane w9k)',
  'real-buffer': 'exec/new-unit.mjs worldGlobal: naming `Buffer`, Node\'s own in the sandbox, reads as naming a world handle (lane w9k)',
  'nan-fact': 'exec/new-unit.mjs: a NaN returned on an input holding none is not recorded (lane w9k)',
  'ignored-param': 'exec/new-unit.mjs parameterTrials: the parameter trials do not run (lane w9k)',
  'findings-records': 'pr.mjs: a new unit under a lint finding loses its records (lane w9k)',
  'fault-origin': 'exec/new-unit.mjs builtBy: every new:fault is read as the engine\'s raise, the unit\'s own `throw new E(...)` too (lane w9k)',
  'undefined-global': 'exec/new-unit.mjs platformGap: a ReferenceError for a name Node does not hold (a build or host global) is read as the unit\'s fault (lane w9k)',
  'trials-constant': 'exec/new-unit.mjs: the parameter trials run although the unit returned one value on every drawn input (lane w9k)',
  'lint-wanted': 'pr.mjs changedUnits: every unit of a changed file is linted, also those the ledger does not route or --units leaves out (lane w9k)',
  'typed-own-first': 'typed.mjs ownFirst: a change whose own file emits differently is read by the full typed reading, both whole-project programs made (lane w9k)',
  'w1f-module': 'ci/ledger.mjs: the module unit\'s route is removed (lane w1f)',
  'w1f-js': 'ci/ledger.mjs: a JavaScript file takes the route before the JavaScript module unit (lane w1f)',
  'w1f-types': 'ci/ledger.mjs: a type-only or directive edit is not routed to the types unit (lane w1f)',
  'w1f-emit': 'typed.mjs: the typed reading compares no emit (it never decides; lane w1f)',
  'w1f-closure': 'typed.mjs: the typed reading\'s reach is the changed file alone (lane w1f)',
  'w1f-directive': 'lint/directives.mjs: directives matched by their line number, not their anchor (lane w1f)',
  'w9f-typed-reuse': 'typed.mjs sideProgram: a program with an old program parses every file anew instead of taking the old one\'s SourceFile of the same text (lane w9f; tests/w9f-n8n-gate.mjs)',
  'w9f-lint-routed': 'pr.mjs changedUnits: every unit of a changed file is linted, not only the units the ledger routes to (lane w9f; tests/w9f-n8n-gate.mjs)',
  'w9f-lint-once': 'pr.mjs changedUnits: the routed units are linted one call per unit, not once over all their spans (lane w9f; tests/w9f-n8n-gate.mjs)',
  'w9f-typed-first': 'typed.mjs: a unit\'s typed reading emits its whole reach instead of stopping at its first differing file (lane w9f; tests/w9f-n8n-gate.mjs)',
  'cex-replay': 'solve/counterexample.mjs: the model\'s input is taken as the WITNESS without running it (lane w3a)',
  'cex-replay-by-index': 'solve/counterexample.mjs: lane B\'s draw at the replay\'s index is replayed instead of the model\'s value (lane w3a)',
  'package-rows': 'library-rows.mjs: every package call keeps the outside call\'s reading (lane w2d)',
  'library-fakes': 'exec/fakes/lib/index.mjs libraryFakesOn: every library fake is off, the recording proxy answers (lane w2d)',
  'handed-key-order': 'translate/translate.mjs orderedArg and translate/heap.mjs: a record handed to an outside call is handed bare, without its key order (lane w8c; tests/handed-key-order.mjs, pair handed_key_order)',
  'same-file-key-order': 'translate/translate.mjs paramReadsOrder, unitArgOrdered: a record handed to a same-file function whose parameter may reach a reader of its key order is handed bare again, so the callee hands the caller\'s two literal orders to JSON.stringify as one value (lane w9y; pair handed_key_order_callee)',
  'world-write': 'common.mjs readAfterCall write points: a write through an object the world may hold is a write to a local copy, not told to the world (lane w8c; pair lib_lodash_get)',
  'async-branch-exit': 'translate/translate.mjs awaitExits: an await inside an if of an async unit no longer leaves the unit: the branches merge as values before what follows and an awaited condition is not tested for a fault (the rejection read as a branch\'s state; lane w8d, pairs async_branch_exit, async_branch_exit_arms)',
  'async-loop-exit': 'translate/translate.mjs coreLoop faultExit, awaitLeaves, asyncExit: an await inside a loop of an async unit no longer leaves the loop on a rejection: the passes after it run on the faulted world and a return inside the loop gives its value instead of the rejected promise (lane w9y, pair async_loop_exit)',
  'faithful-steps': 'translate/translate.mjs early (site-steps) and translate/faithful.mjs steps: the faithful rewrite reads the statements the lint reads as opaque steps (and the async family\'s constructs) too, rewriting their numbers and finding reasons inside them (lane w8d, pairs opaque_iterator-protocol, opaque_operator-value-context, opaque_async_origin tick)',
  'faithful-lines': 'translate/faithful.mjs keepLines: a rewritten operation keeps the line breaks of its arguments no longer, so a multi-line Math call moves the lines after it and the faithful text of the whole file is refused (lane w8d, pair faithful_lines)',
  'lexical-this': 'lint/lint.mjs callback loop: an arrow callback under an instance member does not read the member\'s receiver (lane w1e; tests/w1e-opaque-this-globals.mjs)',
  'held-key': 'translate/translate.mjs: the classes\' code leaves the name of a request on a held receiver (lane w1e)',
  'unresolved-global': 'lint/lint.mjs unresolvedGlobal: a global nothing declares is not read as the world value keyed by its name (lane w1e)',
  'environment-handle': 'lint/lint.mjs environmentHandle: an unresolved name read as an opaque handle sets its unit aside again (lane w1e)',
  'incomplete-member': 'lint/lint.mjs: a member of a type that reaches the error type keeps its ts-strict refusal (lane w1e)',
  'effectful-cell': 'lint/lint.mjs: a module let/var with an effectful initializer keeps its toplevel-effect refusal (lane w1e)',
  'cell-key': 'translate/translate.mjs: the declaration leaves a module cell\'s name (lane w1e)',
  'relative-unloadable': 'exec/run.mjs sandbox loadOrEnvironment: a relative import of the package whose load fails (a build-time fork that throws, a file TypeScript cannot emit) fails the importer\'s load, instead of being the environment\'s module (lane w9j; tests/w9j-parent-load.mjs)',
  'emit-intrinsics': 'exec/run.mjs intrinsicPrologue: the emit\'s prologue reads an intrinsic (`Object`) by its name although the file shadows it at module scope, so it reads the file\'s binding in its dead zone (lane w9j)',
  'new-reach': 'exec/new-unit.mjs newUnitProbes: a candidate-only run probes no branch and no statement of the unit, so no case says which statements it completed (new-unit tests)',
  'new-test-cases': 'exec/new-unit.mjs runNew: a closed call of a unit no parent holds is not kept as a case, so no test is written (new-unit tests)',
  'new-test-source': 'exec/new-test.mjs toSource: every value prints as null, so the test asserts nothing the unit returned (new-unit tests)',
  'new-test-mutants': 'exec/new-test.mjs killsOf: no mutant is planted in a unit no parent holds, so the record counts no kill and the cases keep no killer (new-unit tests)',
  'new-test-check': 'exec/new-test.mjs writeNewTest: the proposed test is not run under lean\'s runner model against the candidate, so a test that fails or asks the world is proposed all the same (new-unit tests)',
  'new-test-drives': 'exec/new-test.mjs usableCase: a case whose call handed out a function (a closure, an object\'s method) stays out of the test, so the test never calls what the unit handed out (lane w9am; tests/new-unit-test.mjs)',
  'new-test-drive-types': 'exec/new-test.mjs driveAdmitted: a handed-out function is called on whatever lean drew, though its declared parameter types do not admit it, so the test file does not type-check where the unit does (lane w9am; tests/new-unit-test.mjs)',
  'new-test-callbacks': 'exec/new-unit.mjs callbackCalls: a call whose only requests call a callback lean drew is no case, so the test never passes a spy (lane w9am; tests/new-unit-test.mjs)',
  'w9av-unresolved': 'exec/declared.mjs member (unresolvedHandle): a parameter whose declared type the program cannot resolve (a package type with no declarations in the checkout) admits no input, lean\'s handle neither, so the unit has no closed call (lane w9av; tests/new-unit-test.mjs)',
  'w9av-stand-in': 'exec/new-unit.mjs runNew: an input admitted only through a stand-in (lean\'s handle for a type it cannot read) is admitted as any other, so a throw on a call that never read it is claimed a fault, though a test of its truth, type or identity runs no trap (lane w9av; tests/new-unit-test.mjs, pair new_unit_fault opaque)',
  'w9av-unread-type': 'exec/declared.mjs member (unresolvedHandle): an object type lean reads no member of (cut at spec.mjs\'s depth or budget bound, or a named type with no members) admits no input, lean\'s handle neither (lane w9av; tests/new-unit-test.mjs)',
  'w9av-cut-leaves': 'exec/spec.mjs cutSpec: a primitive or literal type past the depth or budget bound is opaque, so no drawn value of it is admitted and lane B draws a handle for it (lane w9av; tests/new-unit-test.mjs)',
  'new-test': 'exec/new-unit.mjs runNew: the test writer (exec/new-test.mjs) does not run, so a unit no parent holds gets neither a proposed test nor the coverage record naming why (new-unit tests)',
  'url-strings': 'exec/spec.mjs specOf: a unit that hands a value to the platform\'s URL parser (the global fetch, new URL, new Request) meets no string the parser admits, so every request is refused before it is made (lane w9al; tests/new-unit-test.mjs)',
  'new-test-world': 'exec/new-unit.mjs runNew and exec/fake.mjs answerOf: a call of a unit no parent holds that asked lean\'s world keeps no record of the world\'s answers, so it is no case and the writer says no closed call (lane w9al; tests/new-unit-test.mjs)',
  'new-test-stubs': 'exec/new-test.mjs stubsOf: a case that asked the world gets no stub in the runner\'s dialect, so its test asks the real world and fails under lean\'s runner model (lane w9al; tests/new-unit-test.mjs)',
  'new-test-calls': 'exec/new-test.mjs callsOf: a stubbed case asserts its outcome alone, never the requests the unit made of the world (lane w9al; tests/new-unit-test.mjs)',
  'new-test-drive-stubs': 'exec/new-test.mjs usableCase/handedBody: a case that asked the world and handed out a function stays out (each lane alone: w9al kept no case with drives, w9am no drive that asked the world), so the test never calls a handed-out function under the stubs of lean\'s answers (lane w9as; tests/new-unit-test.mjs)',
  'new-test-callback-stubs': 'exec/new-unit.mjs callbackCalls: a call is a callback case only when its every request calls the callback, so a callback called beside a request the world\'s stubs answer gets no spy and the case stays out (lane w9as; tests/new-unit-test.mjs)',
  'emit-intrinsics-hoisted': 'exec/run.mjs intrinsicPrologue: the scan of the emit\'s prologue stops at the marks\' hoisted temporaries (`var _a, _b;`), so the helpers after them keep a bare `Object` the file shadows at module scope (node#66159, 2026-11-03)',
  // the lead (design/lead-cold-load.md; tests/lead-cold-load.mjs drives it): a side's import graph compiled once, outside any input's bound
  'cold-load': 'exec/run.mjs warmCompile: before input 0\'s timed load of a module unit, the side\'s import graph is loaded once in a throwaway environment with no bound, so compileWithSites has memoised every module and the timed load pays the evaluation alone; the record names what the warm load paid (bound.coldLoad)',
  'free-global': 'exec/run.mjs sandbox loadDefining: a name the module\'s evaluation reads that nothing declares fails the load, instead of being the environment\'s fake (lane w9j)',
  'free-global-call': 'exec/run.mjs sharedFreeReads: a ReferenceError at a call for a name both versions of the file read undeclared stays the outcome, instead of the name being the environment\'s fake (lane w9j)',
  'w9cp-map': 'exec/repo-map.mjs repositoryModule: a bare specifier the repository\'s own map resolves (a package.json `imports` entry; a tsconfig `paths` entry into the package of the tsconfig that declares it) is the environment\'s fake, as before: only a `paths` alias inside the importer\'s package is loaded (lane w9cp; pair w9cp_imports_map, tests/w9cp-repository-loader.mjs)',
  'w9cp-bootstrap': 'exec/repo-map.mjs bootstrapGlobal: a global the repository declares and one pure file of it defines is the environment\'s fake `global:<name>`, as before, never that file\'s value (lane w9cp; pair w9cp_bootstrap_global, tests/w9cp-repository-loader.mjs)',
  'jsdoc-unnamed-param': 'translate/translate.mjs collectAssertionWrites: a call resolved to a JSDoc function type hands its arguments to parameters that bind no name, whose undefined name crashes the file-wide scan, so every unit of the file is refused translator-crash (lane w9u; tests/w9u-unit-runs.mjs)',
  'w9u-units-lint': 'pr.mjs changedUnits: a routed unit --units leaves out is linted and translated too, though it gets no task and no row (lane w9u; tests/w9u-unit-runs.mjs)',
  'regex-literal-brace': 'exec/regex-sample.mjs quantified: every `{` after an atom is read as a quantifier, a literal `{` (Annex B) too, so the scan for its `}` runs past the source to V8\'s string limit on every draw and the pattern yields no string (lane w9q; tests/w9q-parent-load-rest.mjs)',
  'w9l-bounds': 'exec/run.mjs and exec/search.mjs searchWorld: after the draws agree, no world search propagates a change the values of its lines show (lane w9l; tests/w9l-bounded-and-moves.mjs)',
  'w9l-typed': 'exec/run.mjs mountSides: a search\'s changed input is run whether or not the whole value still fits its declared type (lane w9l; tests/w9l-bounded-and-moves.mjs, type_tests hasKey)',
  'w9l-moves': 'ci/ledger.mjs pairMoves: an added file and a deleted file git did not pair keep no parent, whatever units they share (lane w9l; tests/w9l-bounded-and-moves.mjs)',
  'callee-fact': 'callee-facts.mjs factDecider: under check.mjs every eligible callee fact is read as confirmed, lane B\'s record unread (lane w8e)',
  'callee-fact-prior': 'exec/callee-trace.mjs factCall: lane B reads only the call\'s own receiver and arguments, not what the run handed the calls before it (lane w8e)',
  'callee-fact-held': 'common.mjs readAfterCall heldBy: a value a fact call was handed is taken for one the world does not hold, so a later write through it is a local write the world never sees (lane w9aa; tests/callee-fact.mjs keptWrite)',
  'callee-fact-trace': 'exec/callee-trace.mjs factCall: lane B\'s record of a call sees no write and no shared answer (lane w8e)',
  'opaque-drop-sharing': 'translate/translate.mjs opaqueStep: a statement step that changes or compares an object is admitted after a statement that may share one (lane w1b; no pair flips: the heap identity guard refuses first, design/w1b-opaque-statements.md)',
  'async-drop-reads': 'translate/translate.mjs opaqueExpression: an async-family step no longer reads the unit\'s locals (lane w1d)',
  'async-drop-origins': 'opaque-async.mjs stepWrites: a step writes the names it mentions only, not the names they share an object with (lane w1d)',
  'async-drop-callees': 'opaque-async.mjs reachedFunctions: the texts of the same-file functions a step reaches leave its key (lane w1d)',
  'async-drop-carry': 'translate/translate.mjs assignedOutside: a branch or a loop around an async-family step no longer carries its writes out (lane w1d)',
  'async-drop-pending': 'opaque-async.mjs pendingWork: a step whose pending work reaches the unit\'s bindings is admitted (lane w1d)',
  'converted-text': 'exec/spec.mjs boundaryOf CONVERTED_TEXT: a string leaf the unit reads as a number (usage.mjs converted) is drawn without the texts the conversions disagree on (lane w9o; pair converted_text)',
  'core-string-args': 'exec/usage.mjs pathModuleOf: a parameter handed to a node:path function is not read as a string (lane w9o; pair core_string_args)',
  'module-await': 'exec/run.mjs sandbox loadInner: a module whose top level awaits is not run as an async body, so its load fails (lane w9o; pair module_await)',
  'world-clock': 'exec/run.mjs awaitUnit onClock: a promise the unit returned is awaited on the wall clock alone, so a unit awaiting a timer armed by setTimeout\'s callback form runs out its wall time on every input, and one no world call settles waits its whole allowance (lane w9ab; pair world_await backoff, tests/w9ab-world-calls.mjs)',
  'reason-names': 'pr.mjs checkoutNamed: a row\'s reason names the temporary copy of the head or base ref it was read from (.lean-run/runs/<run>/sources/<dir>/.lean_head_<pid>_<file>), not the file (lane w9ab; tests/w9ab-world-calls.mjs)',
  'await-units': 'exec/run.mjs earlyUnitShim and exec/new-unit.mjs loadCandidate: the unit surface of a module whose top level awaits is written at its body\'s end, the timers its paused body armed fire in a unit\'s observation, a new unit\'s module is awaited to its end and one input whose world its evaluation refuses ends the unit (lane w9ab; pair world_await request, tests/w9ab-world-calls.mjs)',
  'programs-share': 'exec/programs.mjs runPrograms maxCpuMs: the method programs of a class unit have no share of the unit\'s CPU bound, so slow commands spend all of it before any draw runs (lane w9o; tests/programs-share.mjs --break, suite row programs-share --break)',
  'w9af-omitted-drives': 'exec/run.mjs omittedForms: a function the unit hands out is driven on its drawn arguments alone, never with a trailing optional argument left out on the first call\'s leading ones (lane w9af; pair omitted_args_returned)',
  'w9af-drive-sites': 'exec/run.mjs laterDrives: of an input\'s differing drives only the first is located, so an earlier handed-out function\'s difference hides a later one\'s (lane w9af; exec/omitted.test.mjs)',
  'w9af-omitted-args': 'exec/gen.mjs omitTrailing: a unit\'s optional trailing parameter drawn absent is always passed as an explicit undefined, never left out of the call (lane w9af; pair omitted_args_unit)',
  'w9ac-compare-literals': 'exec/search.mjs searchWorld worldMoves: a climb no longer tries first the answers the functions a run entered compare a read against (exec/compared.mjs), only the moves its position order gives (lane w9ac; tests/w9ac-compare-literals.mjs, pair world_guard_path)',
  'w9ac-callee-files': 'exec/usage.mjs declaredFn: a callee in another local file (an import, a namespace member, a base method through super) is not read, so the literals it compares the unit\'s arguments against are not drawn (lane w9ac; tests/w9ac-compare-literals.mjs, pair callee_file_literals)',
  'reach-resolve': 'common.mjs resolveFrom: every file of a unit\'s reading resolves its imports with the candidate\'s options, not its own project\'s (`paths`), and a workspace package is not its manifest entry\'s source, so the reach cannot follow them (lane w9au; tests/new-unit-test.mjs later, gauge)',
  'reach-packages': 'exec/new-unit.mjs importSurface: an import of a package the repository declares and the checkout does not install is no package lean fakes, so the reach cannot follow it (lane w9au; tests/new-unit-test.mjs label)',
  'reach-builtins': 'exec/new-unit.mjs importSurface: an import of a Node builtin read without Node\'s declarations is no world surface lean\'s node fakes answer, so the reach cannot follow it (lane w9au; tests/new-unit-test.mjs hostKind)',
  'new-test-caller': 'exec/new-test.mjs throughCallers: an unexported unit\'s exported callers are not drawn, so it is refused as not exported (lane w9be; tests/new-unit-test.mjs key)',
  'new-test-through': 'exec/new-test.mjs testText: a case drawn through an exported caller calls the unexported unit by its own name, which the runner cannot import (lane w9be; tests/new-unit-test.mjs key)',
  'new-test-caller-none': 'exec/new-test.mjs throughCallers: an unexported unit no exported caller reaches is refused without the callers tried or the statement none reached (lane w9be; tests/new-unit-test.mjs special)',
  'reach-reason': 'exec/new-unit.mjs unitWorld: an import the reach still cannot follow is refused without its cause (lane w9au; tests/new-unit-test.mjs bannerText)',
  'fake-callable-member': 'exec/fake.mjs Environment.calledHere: a member the running statement calls (exec/called.mjs) is drawn from the varied menu like any read, so a dead answer makes the call throw `x is not a function` on the world\'s account (lane w9bd; tests/w9bd-early-exit.mjs, pair early_exit_world)',
  'search-past-exit': 'exec/search.mjs searchWorld: with no draw that ran the changed code, the world search climbs no draw (it starts only from an infected one), so a unit every input of which leaves at a world answer before the change is never searched past it (lane w9bd; tests/w9bd-early-exit.mjs, pair early_exit_world)',
  'unreached-edit': 'exec/run.mjs runPairOnce: the verdict carries no `unreached` record when no input ran the changed code (lane w9bd; tests/w9bd-early-exit.mjs)',
  'w9ac-falsy-last': 'exec/search.mjs searchWorld: the infected draws are climbed in their order alone, a draw whose every differing value is falsy on both sides (run.mjs infectionOf) not last (lane w9ac; tests/w9ac-compare-literals.mjs)',
  // lane w9ct (tests/w9ct-behaviour-records.mjs drives them; pairs behaviour_gap, behaviour_unseparated, behaviour_agree, behaviour_unreached)
  'behaviour-record': 'exec/behaviour.mjs beginRecord: no behaviour record is written on either path, so the writer and the differential keep their own bookkeeping, no output carries the statements\' status and a run with no difference gives no reason (lane w9ct)',
  'behaviour-gaps': 'exec/behaviour.mjs summaryOf/agreementReason: the record names no gap (no statement no input completes, no unseparated line, no reason text), so a writer stop and a PASS-bounded say what they said before (lane w9ct)',
  // lane w9aj (tests/w9aj-numeric-conversion.mjs drives them; pairs conversion_flow, conversion_round, conversion_world)
  'w9aj-conversions': 'exec/usage.mjs converts: a leaf a numeric conversion takes through arithmetic, a local, a text kept but for case or blanks, or another conversion, or any conversion but the w9o string reading, carries no family, so it is drawn without the values the family\'s members disagree on (exec/conversions.mjs; lane w9aj)',
  'w9aj-conversion-changes': 'exec/search.mjs leafValues: the input search\'s leaf changes leave out the values of the conversions a leaf goes through (spec.mjs boundaryOf conv; lane w9aj; tests/w9aj-numeric-conversion.mjs)',
  'w9aj-world-conversions': 'exec/compared.mjs and exec/search.mjs searchWorld worldInfect: an answer of the world a numeric conversion on a changed line takes is not set to the values its family disagrees on (lane w9aj; pair conversion_world)',
  // lane w9bs (tests/w9bs-bounded-runs.mjs drives them)
  'jsdoc-this': 'exec/spec.mjs specOf: a free function whose JSDoc declares its receiver (`@this {T}`) runs with `this` undefined, not a receiver drawn from T as a TypeScript `this` parameter is (lane w9bs; pair jsdoc_this)',
  'fake-define': 'exec/fake.mjs defineProperty: a property a unit defines on a world object (Object.defineProperty) is not recorded (nor read back: the one trap of design/w9cc-merge.md is off, as under w9bm-define-on-handle), so a dropped or changed define is no difference on the trace, while a set or a delete is (lane w9bs; pair jsdoc_this)',
  'fake-finite-depth': 'exec/fake.mjs answer: a member the world answers past FAKE_DEPTH reads (or FAKE_PATH characters) is another fake, so a walk along the world\'s links never meets its end and stops the input at the path budget (lane w9bs; pair world_walk)',
  // lane w9bf (tests/w9bf-reach-limits.mjs drives them; pairs reach_instanceof, reach_drive_callbacks, reach_loop_depth, reach_for_in)
  'reach-instanceof': 'exec/instances.mjs: a parameter or a driven callback\'s argument the function tests with instanceof is never made an instance of the class, and a host class the sandbox lacks gets no stand-in (lane w9bf; pair reach_instanceof)',
  'reach-drive-callbacks': 'exec/drives.mjs quietInput + fake.mjs faultDraw: a unit whose changed line sits in a function it hands out (not an array or string method\'s callback, not an immediately invoked function) keeps its seeded faults on every input, so a unit that makes many world calls before it returns almost never returns and the function is never driven (lane w9bf; pair reach_drive_callbacks)',
  'reach-loop-depth': 'exec/search.mjs changesOf: a collection or a counter driving the loop that holds an unreached target is never grown past its drawn length (lane w9bf; pair reach_loop_depth)',
  'reach-for-in': 'exec/usage.mjs: a for-in or Object.keys/entries key gets no node, so a drawn object has no keys from the literals and conversions the body applies to its keys (lane w9bf; pair reach_for_in)',
  // lane w9bu (design/w9bu-merge.md; tests/w9bu-merge.mjs): one shape where w9bd and w9bf answered two ways
  'w9bu-own-called-now': 'exec/search.mjs valueSites own: every function nested in a value is one the value only creates, an array\'s or a string\'s method\'s callback and an immediately invoked function too (drives.mjs calledNow), so a change in a map callback is never run as far as `executed` reads, the world search climbs every draw as an exit and the row says `unreached` (lane w9bu; tests/w9bu-merge.mjs part 1)',
  'w9bu-instance-fills': 'exec/instances.mjs giveInstances fill: a field an instance is filled with before the function runs is drawn as a lazy read, by the statement that ran last (fake.mjs calledHere\'s stale site), so a field the function calls may be a dead value and one it reads a handle (lane w9bu; tests/w9bu-merge.mjs part 2)',
  'lint-flush': 'lint/lint.mjs command line: the exit no longer waits for stdout to drain, so a large --json on a pipe is cut (lane w9aq; tests/w9aq-lint-flush.mjs --break)',
  'w9bb-source-nul': 'ci/ledger.mjs binaryBytes: a JavaScript or TypeScript file whose UTF-8 text holds a NUL byte (a raw NUL in a string or template literal) is read as binary, so no unit of it is listed (lane w9bb; tests/w9bb-hard-ask.mjs)',
  'w9bb-runner-bound': 'exec/run.mjs boundedChild: the new unit\'s runner (exec/new-unit.mjs runNew) is bounded by wall time alone, not by its CPU time with a far wall guard, so a load past the cores kills a unit that is still within its budget (lane w9bb; tests/w9bb-hard-ask.mjs)',
  'w9bb-runner-reason': 'exec/new-unit.mjs runnerReason: a runner that gives no result is ASK with the spawn\'s message (`spawnSync node ETIMEDOUT`) or `candidate runner exited <n>: <stdout>`, the budget it hit and the child\'s stderr unsaid (lane w9bb; tests/w9bb-hard-ask.mjs)',
  'w9bb-platform-events': 'exec/run.mjs platformEvents: the sandbox holds no Event, EventTarget, CustomEvent or DOMException, so a module whose class extends Event fails at its load (`ASK(platform global): Event is not defined`, react#36253) (lane w9bb; tests/w9bb-hard-ask.mjs)',
  'w9co-platform-globals': 'exec/fakes/web/platform.mjs platformGlobals: the sandbox holds none of the host objects and classes lib.dom.d.ts declares and Node does not (document, location, HTMLElement, DOMParser), so a module whose class extends HTMLElement fails at its load and a read of document.title throws on both sides (lane w9co; pairs platform_reads, platform_extends; tests/w9co-platform-globals.mjs)',
  'w9co-platform-reach': 'exec/new-unit.mjs platformTrap: a platform global lane B answers with its typed fake, named only through a trap (`document.createElementNS(...)`), is the reach\'s stop `names document` as before, and the unit gets no test (lane w9co; pair new_unit_platform; tests/w9co-platform-globals.mjs)',
  'w9bb-types-declared': 'exec/new-unit.mjs resolveModule: a module a package declares only through its types package (`@types/bun` for `bun` and `bun:*`, `@types/vscode` for `vscode`) is an undeclared external package, its load an ASK, not the recording fake a declared package is (lane w9bb; tests/w9bb-hard-ask.mjs)',
  'w9bb-vendored-range': 'exec/fakes/lib/index.mjs declaredAdmits: a vendored library row answers whatever version range the project declares, so zod 3 answers a project on zod ^4 and `z.email` is not a function at the module\'s load (Checkmate#3288) (lane w9bb; tests/w9bb-hard-ask.mjs)',
  'w9bb-runner-late-errors': 'exec/run.mjs inUnitRun: the new unit\'s runner child does not count its run as a unit run, so a rejection the unit left unawaited exits the child (`candidate runner exited 1: `, n8n#41805) instead of a late-error record (lane w9bb; tests/w9bb-hard-ask.mjs)',
  'new-test-script': 'exec/new-unit.mjs isScript/scriptCases + exec/new-test.mjs writeNewTest/testText/killsOf + exec/new-tests.mjs selection/resetModules: a unit of a script (a module that exports nothing) is refused as not exported; with the mechanism its cases are the body\'s runs, each a test that imports the script afresh under the stubs of lean\'s answers and asserts its requests (lane w9bg; tests/new-unit-test.mjs, fixtures script.ts, script-main.ts)',
  'new-test-script-reach': 'exec/new-test.mjs writeNewTest: a script\'s test is proposed with no bar, the unit\'s statements its runs never complete under the stubs unread; with the mechanism they are the bar and are reported (lane w9bg; tests/new-unit-test.mjs, script-main.ts main)',
  'new-test-env': 'exec/new-test.mjs surfaceOf/stubsOf + exec/new-unit.mjs envRead: an environment variable the code reads (`process.env.NAME`) is a request no stub answers and `process` a world global; with the mechanism the test sets or deletes it as lean\'s process answered and puts it back (lane w9bg; tests/new-unit-test.mjs, env.ts greeting)',
  'new-test-source-name': 'exec/new-test.mjs placeOf + pr.mjs newUnitOpts + check.mjs --source-name: a proposed test is named after the file lean read, the temporary sibling `.lean_head_<pid>_<name>` pr.mjs writes, and imports it by that name, a file the checkout does not hold; with the mechanism it is named after the repository file and imports it (lane w9bg; tests/new-unit-test.mjs)',
  'new-test-output': 'exec/new-test.mjs isOutput: a console call (a script\'s output) is a request no stub answers; with the mechanism the test lets it print, as lean\'s console answers nothing (lane w9bg; tests/new-unit-test.mjs, script.ts: the run that completes)',
  // lane w9bh (design/w9bh-merge.md): the helpers-via-callers path (w9be) on the merged writer (w9as, w9bg)
  'new-test-through-cases': 'exec/new-unit.mjs callerCases + exec/new-test.mjs writeNewTest optsOf: an exported caller\'s call is recorded as lane w9be had it (drives a boolean, no callbacks, the call\'s own requests, no handed draws) and judged with the unit\'s own declaration, so a helper whose call hands out a function or is handed a callback gets no test through its caller; with the mechanism the case is runNew\'s (callCase) and its drives, spies and stubs are the caller\'s (lane w9bh; tests/new-unit-test.mjs, through.ts)',
  'new-test-through-order': 'exec/new-test.mjs writeNewTest: a top-level unit no export names goes to its exported callers before a script\'s runs are read, so a script\'s unit (no export, no caller) is refused; with the mechanism a script\'s unit takes the script\'s runs and only another module\'s goes to its callers (lane w9bh; tests/new-unit-test.mjs, script.ts send)',
  // lane w9bk (tests/w9bk-cpu-budget.mjs drives them): pr.mjs's whole-run budgets under LEAN_BUDGET_CLOCK=cpu
  'budget-clock-cpu': 'pr.mjs prWorker + ci/group-clock.mjs budgetClock: `--time-budget` is wall seconds since the worker began even under LEAN_BUDGET_CLOCK=cpu, not CPU seconds of pr.mjs\'s process group (session or process group, a vanished process its last reading), so a load past the cores stops a run its CPU budget still admits (lane w9bk; tests/w9bk-cpu-budget.mjs)',
  'budget-clock-worker': 'ci/supervise.mjs supervise: the ledger worker\'s deadline is a wall timer that kills the worker alone, not CPU seconds of the group with a far wall guard and a stall guard that kill the worker\'s whole tree (lane w9bk; tests/w9bk-cpu-budget.mjs)',
  'budget-clock-group-base': 'ci/group-clock.mjs groupOf: a pr.mjs that leads no session counts its process group\'s CPU from the group\'s start, not its own: a driver\'s cutime (every run it reaped before) is spent before the first unit (lane w9bk; tests/w9bk-cpu-budget.mjs)',
  'budget-clock-report': 'pr.mjs prWorker/workerStop: the run\'s stop record carries no clock, no CPU or wall seconds, no load and no cores, so a CPU stop and a wall stop read alike (lane w9bk; tests/w9bk-cpu-budget.mjs)',
  // lane w9bj (design/w9bj-methods.md): a class member called on a receiver a test builds
  'new-test-receiver': 'exec/new-unit.mjs memberCases/memberCall + exec/new-test.mjs writeNewTest/callersOf/testText: a member\'s calls are drawn on lean\'s proxy receiver alone, which no test can make, so a member gets no test (`is a member: the runner cannot call it by name`) and a helper only a member calls stops at the member limit; with the mechanism the receiver is one a test builds, the class\'s constructor on drawn admitted arguments (its requests stubbed) or an object of its prototype holding the fields the call read, and the test builds it, calls the member on it and asserts the outcome, the requests and the receiver\'s fields (lane w9bj; tests/new-unit-test.mjs, members.ts, helpers.ts Ticket.code)',
  'new-test-receiver-reach': 'exec/new-test.mjs writeNewTest/readsAt: every statement of a member is the bar, so a branch no receiver a test builds reaches (a private field only another method sets) blocks the test; with the mechanism the bar is the statements some receiver completes and each one none does is reported with the receiver fields it reads (lane w9bj; tests/new-unit-test.mjs, members.ts Session.describe)',
  'new-test-receiver-need': 'exec/new-unit.mjs memberCases: the plain-object receiver is drawn for every member, beside a constructed one that already completed every probed statement, doubling the draws (two of the census\'s files then pass their wall); with the mechanism it is drawn only where the constructed receiver leaves a need: no admitted call, a statement no constructed call completed, or a constructor whose own reach asks the world the member\'s does not (lane w9bj; tests/new-unit-test.mjs, members.ts Meter.record)',
  'new-test-static-and-getter': 'exec/new-test.mjs calleeOf/callExpr/receiverLine + exec/new-unit.mjs memberCall: a static member is called on a receiver and a getter or setter called as a method, which the self-check fails; with the mechanism a static is called on its class, a getter read and a setter assigned (lane w9bj; tests/new-unit-test.mjs, members.ts Meter.parse, Meter.get_remaining, Meter.set_allowance)',
  // lane w9bm (design/w9bm-world-decided.md; tests/w9bm-world-decided.mjs drives them): the gates the world decides
  'w9bm-meet': 'exec/search.mjs meetTable/meetMarks/meetValues/worldMeetChanges + exec/run.mjs keepMeets + exec/fake.mjs edited: the input search records no pair of a gate\'s equality or lookup that did not meet, so no leaf (an input\'s, a world answer\'s) takes the other side\'s value (lane w9bm; tests/w9bm-world-decided.mjs, pairs world_meet_lookup, world_meet_field)',
  'w9bm-unblock': 'exec/search.mjs unblockChanges + searchInputs `further` + exec/run.mjs keepBlock: a run that threw keeps the untyped answers that stopped it, and a run that went further but reached no target is not climbed (lane w9bm; tests/w9bm-world-decided.mjs, pair world_unblock)',
  'w9bm-free-this': 'exec/spec.mjs readsOwnThis + exec/run.mjs pickUnit: a free function whose own body reads an undeclared `this` is called with `this` undefined, so its first read throws on every input (lane w9bm; tests/w9bm-world-decided.mjs, pair world_free_this)',
  'w9bm-define-on-handle': 'exec/fake.mjs defineProperty trap: Object.defineProperty on a handle of the world falls on the proxy\'s hidden target, unrecorded and never read back (the one trap of design/w9cc-merge.md, off as under fake-define; lane w9bm; tests/w9bm-world-decided.mjs, pair world_define_handle)',
  'w9bm-module-state': 'exec/run.mjs stateCellsOf + sandbox load: an imported module\'s exported state cell (a `let` that starts absent and a function of its module assigns) is read at its load value at every call, never answered by the world (lane w9bm; tests/w9bm-world-decided.mjs, pair world_module_state)',
  'w9bm-absorb': 'exec/search.mjs meetTable \'absorb\' + absorbPairOf + exec/run.mjs siteState.mz: an operand of a flag or product compared with 0 is not met with 0 (lane w9bm; tests/w9bm-world-decided.mjs, pair world_flag_zero, with w9bm-unblock)',
  // lane w9cr (design/w9cr-strictness-of-the-repository.md; tests/w9cr-strictness.mjs drives them): lean types a file as
  // the repository's own tsconfig does
  'project-lookup': 'project-config.mjs projectConfigOf: a file is read with the nearest tsconfig.json even when that config does not cover it (a solution-style config, `"files": []` with references), so its options are the solution\'s (no target: ES5, its own checkJs) (lane w9cr; tests/w9cr-strictness.mjs, pair repo_lib_promise)',
  'repository-strictness': 'common.mjs repositoryRaises + lint/lint.mjs: every compiler diagnostic of lean\'s strict program refuses as ts-strict, the ones the repository\'s own compiler options do not raise included (lane w9cr; tests/w9cr-strictness.mjs, pair repo_null_checks)',
  'name-family': 'common.mjs RESOLUTION_CODES: TS2304\'s own variants the compiler reports for a name a declaration package provides (`Bun` TS2867/2868, a test runner\'s `describe` TS2582/2593, jQuery TS2581/2592) and TS2712 are ts-strict refusals, not the environment\'s (lane w9cr; tests/w9cr-strictness.mjs, pair repo_types_global)',
  'snapshot-workspace': 'ci/supervise.mjs materializeSources: the source snapshot pr.mjs reads holds no pnpm-workspace.yaml, so a tsconfig that extends a workspace package\'s config reads TypeScript\'s defaults (target ES5: TS2705 on every async function, n8n#41805) (lane w9cr; tests/w9cr-strictness.mjs)',
  // lane w9cx (design/w9cx-cpu-bounds.md; tests/w9cx-cpu-bounds.mjs drives it)
  'cpu-bounds': 'exec/cpu-clock.mjs clockBound/boundNow: the bounds inside a unit\'s run (the input search\'s share and reach ceiling, the world search\'s quarter, the draws past a witness, the receiver draws, the mutant loop) read the wall clock, not CPU time of the thread, so the machine\'s load changes the inputs a unit tries (lane w9cx; tests/w9cx-cpu-bounds.mjs)',
  // lane w9cw (design/w9cw-hunk-witnesses.md; tests/w9cw-hunk-witnesses.mjs drives them): every changed hunk of a unit its own witness attempt
  'hunk-attribution': 'exec/run.mjs hunkOfWitness/attribute: a kept difference is attributed to no hunk (no where.hunk: not to the hunk whose lines hold its site, nor, for a downstream site, to the hunk its input ran first), so the record marks no hunk `witness` and the search past the first witness has every hunk as its goal (lane w9cw; pair hunk_two_sites, tests/w9cw-hunk-witnesses.mjs)',
  'hunk-objective': 'exec/run.mjs (the search\'s goals, the world search past a witness) + exec/search.mjs searchInputs goals/searchWorld onDiff: past the first witness the search has no per-hunk objective: the input search orders its entries by every target alike and no world search runs for the hunks with no witness, so a hunk behind an exit or masked by the world past the first difference is never witnessed (lane w9cw; pairs hunk_exit, hunk_masked, tests/w9cw-hunk-witnesses.mjs)',
  'hunk-trace-regions': 'exec/run.mjs traceRegions/fieldDifferences: of two traces only the first differing event is a site, so a changed call early in the unit hides every later region the traces differ in (a changed write of another hunk, in the unit or a callee) on every input, whatever the search reaches (lane w9cw; pair hunk_two_sites, tests/w9cw-hunk-witnesses.mjs)',
  'hunk-record': 'exec/run.mjs bound.hunks: the record says nothing per hunk (no `hunks`: no verdict witness / reached, no difference within the bound / unreached, no site, no inputs), so a hunk lean reached and found equal reads like one it never ran (lane w9cw; pair hunk_inert, tests/w9cw-hunk-witnesses.mjs)',
  // lane w9ca (tests/w9ca-reading-store.mjs drives them): the per-PR readings a mutant side shares with its parent
  'w9ca-typed-wanted': 'typed.mjs typedReading `wanted` (pr.mjs: the files holding a unit the run checks or refuses): every compared file is decided, as before, not the files a row reads alone (lane w9ca; tests/w9ca-reading-store.mjs)',
  'w9ca-store-verify': 'reading-store.mjs storedReading: a stored reading (LEAN_READING_STORE) is read back on its key alone, not only when every question of its build\'s trace (a file read, a path probed, a folder listed) gets the same answer now, so a change to a file the PR does not touch is read stale (lane w9ca; tests/w9ca-reading-store.mjs)',
  // lane w9cq (design/w9cq-load-time-world-values.md; tests/new-unit-test.mjs, pair new_unit_test_load)
  'w9cq-load-stubs': 'exec/new-unit.mjs unitWorld/withLoad + exec/new-test.mjs loadsOf/stubsOf/handleStub: an entry of a unit\'s reach naming a module binding set at load, a top-level statement run at load or a package binding read without a trap is a refusal of the writer, so no test is proposed; with the mechanism the packages that answer it are stubbed at load with handles of lean\'s kind and the test runs under lean\'s runner model with them (lane w9cq)',
  'w9cq-held-bindings': 'exec/new-test.mjs boundOf/toSource/bindingSpec: a handle of the world the outcome (or a handed-out function\'s outcome) holds is a value no test restates; with the mechanism it is the module binding that holds it, imported by the test, or the member of the package stub it is (lane w9cq)',
  // lane w9cy (design/w9cy-environment-from-test-setup.md; tests/w9cy-environment.mjs drives them): the sandbox is built
  // from the repository's own test configuration (exec/environment.mjs), not from a rule per surface
  'w9cy-environment-kind': 'exec/environment.mjs environmentGlobals + exec/run.mjs sandbox installEnvironment: the environment kind the test configuration states (jsdom, happy-dom) gives the sandbox no host object, the runner\'s globals and the config\'s declared values are not set, so a module reading `document` (or `describe` under `globals: true`) fails its load as before (lane w9cy; pairs env_jsdom_document, env_jest_mapper, tests/w9cy-environment.mjs)',
  'w9cy-environment-setup': 'exec/environment.mjs setupFiles + exec/run.mjs sandbox installEnvironment: the setup files the test configuration names are not loaded before the unit\'s module, so a global a setup file defines is the world\'s fake, as before (lane w9cy; pair env_setup_global)',
  'w9cy-environment-alias': 'exec/environment.mjs aliasTarget + exec/repo-map.mjs repositoryModule: an alias the test configuration declares (vitest resolve.alias, jest moduleNameMapper) is not the loader\'s resolution, so a module imported through it is the environment\'s fake, as before (lane w9cy; pairs env_config_alias, env_jest_mapper)',
  'w9cy-environment-record': 'exec/environment.mjs environmentRow: no row names the reading a run went under (bound.environment, new:environment) (lane w9cy; tests/w9cy-environment.mjs)',
};
// the switch itself is product code (../break.mjs), so the product never imports from tests/
export { BREAK_ENV, broken } from '../break.mjs';
// a pair's break rows, checked for shape: a mechanism must be registered, a lemma or a verdict must flip. One reader for
// both runners: lane A rows ({ lane: 'A', mechanism, unit }) for tests/run.mjs, lane B rows ({ lane: 'B', mechanism,
// unit, verdict }) for tests/lib-break.mjs
export function breakRows(exp) {
  const rows = [];
  if (exp.break !== undefined && !Array.isArray(exp.break)) throw new Error('break: the key is an array of rows ({ mechanism, equal, b }), tests/break.mjs');
  for (const b of exp.break ?? []) {
    // a unit two mechanisms guard is broken by both: `mechanism` may list them ("a,b"), each registered
    for (const m of String(b.mechanism).split(',')) if (!MECHANISMS[m]) throw new Error(`break: ${m} is not a registered mechanism (tests/break.mjs MECHANISMS)`);
    if (!b.equal && !b.b) throw new Error(`break ${b.mechanism}: the row lists no lemma (equal) and no verdict (b)`);
    for (const [unit, want] of Object.entries(b.equal ?? {})) {
      if (typeof want !== 'boolean' || exp.equal?.[unit] !== !want) throw new Error(`break ${b.mechanism}: ${unit} must be expected not proved and proved under the break, or proved and not proved under it (a flip)`);
      rows.push({ lane: 'A', mechanism: b.mechanism, unit, proves: want });
    }
    for (const [unit, verdict] of Object.entries(b.b ?? {})) {
      if (!(unit in (exp.b ?? {})) || exp.b[unit] === verdict) throw new Error(`break ${b.mechanism}: lane B ${unit} must be in the pair's b with another verdict than ${verdict} (a flip)`);
      rows.push({ lane: 'B', mechanism: b.mechanism, unit, verdict });
    }
  }
  return rows;
}
