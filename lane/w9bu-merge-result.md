# w9bu-merge-w9bd-w9bf: result

Lane w9bu, from lean 4b1d25a936. Branch `lane/w9bu-merge-w9bd-w9bf`, not pushed. The design note is
`langs/ts/design/w9bu-merge.md`.

## Commits (first parent, oldest last)

```
45f6a2d3ce w9bu: the pairs say what the merged mechanisms reach: type_tests subclassTest is a WITNESS by the instance draws; reach_drive_callbacks' break row lists the exit climbs too
d375deb842 w9bu: one shape where w9bd and w9bf answered two ways: a function the value calls while it evaluates is the value's own, an instance's fill answers by the function's text
878e6337ec w9bu: the reach-drive-callbacks break row names what drives.mjs switches off (the quiet inputs), not a drive-argument draw
1c3eb3daae Merge lane/w9bf-reach-limits: instance draws, quiet inputs for handed-out callbacks, loop growth, for-in keys
3dd9a579f5 w9bu: w9bb's zod-4 fixture calls .loose() on a schema, a zod-4 member of a value zod 3 makes, so its range row stays red with w9bd's recorded namespace members merged
930283cdb0 Merge lane/w9bd-early-exit: a member the running statement calls answers a function, the world search climbs past an exit no draw ran the change behind, the row says unreached
```

The checks, breaks, writer runs, pairs and the head's full suite ran on d375deb842. 45f6a2d3ce changes only two pairs'
`expect.json`, and its rows were rerun with `lib-break` (below). The head suite's own `type_tests` row already gives
the WITNESS that the new expectation names.

## Summary

| validator | result |
|---|---|
| the checks (new-unit-test, w9bd, w9bf, w9bu, w9bb, w9aj, w9aq, w9k, w9ab, w9ac) | 0 failed. No `tests/w9b[e-h]*.mjs` or `tests/w9a[lmsu]*.mjs` file is present |
| `--break` on each check file that has it | every one red by its file's convention. `opaque-unit --break` exits 1 |
| each mechanism name alone | `fake-callable-member`, `search-past-exit`, `unreached-edit` (w9bd), `reach-instanceof`, `reach-drive-callbacks`, `reach-loop-depth`, `reach-for-in` (w9bf), `w9bu-own-called-now`, `w9bu-instance-fills` (w9bu): each exits 1 at its own part |
| the pairs: early_exit_world, w9bf's four, new_unit_test*, callee_fact, world_guard_path | every row of them PASS (56 rows). The run's other sections fail 3 rows, and the base's full suite fails the same 3 |
| `lib-break` (the pairs' lane B break rows) | reach_instanceof, reach_loop_depth, reach_for_in, world_guard_path (its row lists fake-callable-member), type_tests: 0 failed. reach_drive_callbacks: 2 failed with the row as w9bf had it, 0 failed once it names `reach-drive-callbacks,search-past-exit` |
| full suite, `JOBS=2 nice -n 15 node tests/run.mjs --jobs 2` | head: 6385 checks, 8 FAILED. base 4b1d25a936: 6373 checks, 7 FAILED. The 7 base failures are failures on the head too. The head's 8th is `pair type_tests lane B subclassTest PASS-bounded` (got WITNESS), a real difference the instance draws reach; the expectation is now WITNESS (45f6a2d3ce) |
| writer, two runs on each side's fixtures | all 12 units of early_exit_world and w9bf's four: the JSON is byte-equal without `certificate.timing` (the only field that differs). `rate` gets a proposed test, byte-equal across the runs; the other units stay under the writer's bar |

### The failing sets of the full suite

Both sides fail these 7:
1. differential pattern_defaults "3 inputs, TS vs Dafny"
2. pair conditional_expressions "theorem generated"
3. pair opaque_copied_argument "theorem generated"
4. pair opaque_for_in "break opaque-drop-read: Equal_upstream flips to proved"
5. pair opaque_read_after_call "break handle-write: Equal_written flips to proved"
6. runtime w1h-breaks "every w1h pair goes red with each of its mechanisms switched off" (3 runs wrong)
7. repo "pr intake" coverage and preview

The head alone fails one more: pair type_tests "lane B subclassTest PASS-bounded" (WITNESS). It is fixed in the
expectation and explained in the design note.

### How the runs were made

- **`--jobs` is ignored.** `tests/run.mjs` reads `JOBS` from the environment and ignores `--jobs`. My first
  `LEAN_PAIRS` run therefore ran at 31 jobs for about 9 minutes, and my first full suite also started at 31 before I
  stopped it (my pids). Every run whose lines are below set `JOBS=1` (pairs, lib-break) or `JOBS=2` (the suites). The
  lead was told on the channel.
- **Serial.** One validator at a time: the battery, then the writer, the pairs, the head suite, the base suite and
  lib-break, all at `nice -n 15`.
- **Not merged.** w9bf's design note `langs/ts/design/w9bf-reach-limits.md` is not on its branch at 0541e99d3c, so it
  is not merged.

## Raw lines

### The checks (`checks.txt`)

```
== node tests/new-unit-test.mjs
| new-reach | the statements of a unit no parent holds are probed and counted | PASS | listed 7, reached 7, missed [] |
| new-test-cases | every closed call is a case | PASS | closed 24, cases 5 |
| new-test-source | a returned value prints as its JavaScript | PASS |     expect(bucket(0, "")).toEqual(":zero"); |     expect(bucket(1, "")).toEqual(":positive(1)"); |
| new-test-check | the text runs under the runner model against the candidate | PASS | {"files":1,"selected":5,"passed":5,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| new-test-mutants | mutants planted in the unit are told apart by the kept cases | PASS | planted 15, killed 15 |
| new-test | the writer runs: a record, or the reason none is written | PASS | proposed |
| new-test-world | a unit that asks the world gets a test from its calls and lean's answers to them | PASS | world {"asked":24,"stubs":3,"calls":6,"surfaces":["global:fetch"]}, check {"files":1,"selected":3,"passed":3,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| new-test-stubs | the answers are stubs in the runner's dialect, and the test passes under them | PASS | vi.mock("node:fs", () => { const m = { readFileSync: vi.fn(), writeFileSync: vi.fn() }; return { ...m, default: m }; }); |     vi.mocked(stu; check {"files":1," |
| new-test-calls | the requests the unit made are asserted (a write's path and content) | PASS | calls 8: expect(stub_node_fs.writeFileSync).toHaveBeenNthCalledWith(1, "note.txt", ""); |
| url-strings | a unit that hands a string to the URL parser meets one it admits (the request is made) | PASS | const fetchStub = vi.fn().mockResolvedValueOnce(new Response("false", { status: 200, statusText: "OK", headers: { "content-type": "applicati |
| reach-resolve | an alias of another workspace package's own tsconfig is followed (`@lib/tick` from Clock.now): the unit gets a test | PASS | cases 3, check {"files":1,"selected":3,"passed":3,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| reach-resolve | a workspace package is read from its source, named by its manifest's build entry (dist/main.js from src/main.ts): what the source reads is seen | PASS | every admitted input reached the world (24 of 24): names document (main.ts:3); get arg0.read; call arg0.read |
| reach-packages | a package the repository declares and the checkout does not install is a package lean fakes (`v7` of uuid, called): the unit gets a test | PASS | cases 2, check {"files":1,"selected":2,"passed":2,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| reach-builtins | a Node builtin read without Node's declarations is a world surface lean answers (`isIP` of node:net, called): the unit gets a test | PASS | cases 4, check {"files":1,"selected":4,"passed":4,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| reach-reason | an import still not followed names why (`@/meta/version`: the tsconfig path names no file) | PASS | every admitted input reached the world (24 of 24): an import lean cannot follow: `VERSION` (banner.ts:5): the tsconfig path for '@/meta/version' names no file;  |
| new-test-caller | an unexported helper gets a test through its exported caller (normalise through key): every statement of the helper reached | PASS | through ["key"], listed 2, reached 2, check {"files":1,"selected":1,"passed":1,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| new-test-through | the test imports and calls the caller, asserting its outcome; mutants planted in the helper are killed through it | PASS | expect(key("", "")).toEqual(":");; mutants planted 1 (in normalise 1), killed 1 |
| new-test-caller-none | no exported caller reaches the helper on an admitted draw: the reason names the callers tried and the first statement none reached | PASS | the unit special is not exported and no exported caller completes a statement of it on a drawn input: tried label (24 admitted call(s)); the first statement non |
| plain | a helper two calls below its exported caller is tested through it (quote through line, by field) | PASS | through ["line"], reached 1 of 1, check {"files":1,"selected":1,"passed":1,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| plain | a private merge of two record lists is tested through its exported builder (mergeNotes through buildPrompt) | PASS | reached 6 of 6, mutants 4/4, check {"files":1,"selected":1,"passed":1,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| plain | a helper only a class member calls keeps the member limit, and the reason names the member | PASS | the unit pad is not exported and no exported function of its file calls it; called by Ticket.code, a member the runner cannot call by name (the member limit): t |
| plain | a `.js` specifier naming a `.ts` file is followed (TypeScript's own resolution): the unit gets a test | PASS | cases 1, check {"files":1,"selected":1,"passed":1,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| plain | node:net called by the unit is mocked with lean's answers | PASS | vi.mock("node:net", () => { const m = { isIP: vi.fn() }; return { ...m, default: m }; }); | vi.mocked(stub_node_net.isIP).mockReturnValueOnce(false); |
| plain | the clock read once is fake timers at lean's instant | PASS | vi.setSystemTime(1700000007922); | expect(stamp("")).toEqual("@1700000007922"); |
| plain | Math.random is spied with lean's draws | PASS | vi.spyOn(Math, 'random').mockReturnValueOnce(0.14662797399796546); |
| plain | an argument lean answers member by member is passed as an object of its answers, its calls asserted | PASS | const input_arg0 = { find: vi.fn().mockResolvedValueOnce({ find: "v1fmo", id: 1, name: "" }), count: vi.fn().mockReturnValueOnce(-791) }; |
| plain | a unit that asks the world where no stub answers gets no test, and the reason names the surface | PASS | 24 call(s), 24 of them asking lean's world, none a test can restate: 24 a call that asks the world where no stub answers (needs a stub of a surface no test stub |
| plain | a helper only the module's top level calls gets no test, and the reason says where it is called | PASS | the unit banner is not exported and no exported function of its file calls it; called at the module's top level (the file's own evaluation, no function a test c |
| plain | a helper nothing calls gets no test, with the reason | PASS | the unit orphan is not exported and no exported function of its file calls it: the repository's runner cannot reach it (needs a stub) |
| plain | a promise-returning unit is awaited | PASS |     await expect(later(0)).resolves.toEqual(1); |
| new-test-drives | a function the unit handed out is called by the test as lean drove it | PASS | drives {"cases":1,"calls":6}, reached 5 of 5, expect(out.next()).toEqual(1); |     expect(out.next()).toEqual(2); |
| new-test-drive-types | a handed-out function is called on arguments its declared types admit, a method on its holder | PASS | makeAdder: out(0), out(0), out(-168), out(0); tally: proposed |
| new-test-callbacks | a callback the unit is handed is a spy answering what lean answered, its calls asserted | PASS | callbacks {"cases":2,"calls":1}, const f = vi.fn(); | const f = vi.fn().mockReturnValueOnce(1000000000); |
| plain | a handed-out function that asks the world gets no test, with the reason | PASS | 24 call(s), 24 of them asking lean's world, none a test can restate: 24 a handed-out function whose outcome holds a value of the world (needs a stub of a surfac |
| plain | the node:test dialect asserts handed-out functions and callbacks with node:assert | PASS | node:test; assert.deepStrictEqual(fCalls, [[""]]); |
| new-test-drive-stubs | a handed-out function that asks the world is called under the stubs of lean's answers | PASS | loader: drives {"cases":2,"calls":3}, world {"asked":24,"stubs":3,"calls":5,"surfaces":["module:node:fs"]}, check {"files":1,"selected":2,"passed":2,"failed":0, |
| new-test-callback-stubs | a callback called beside a request of the world is a spy, the request a stub | PASS | callbacks {"cases":2,"calls":1}, world {"asked":24,"stubs":2,"calls":0,"surfaces":["clock"]}, check {"files":1,"selected":2,"passed":2,"failed":0,"world":0,"not |
| plain | the node:test dialect spies on a callback beside a hand stub of the clock, restored in finally | PASS | node:test; } finally { Date.now = nowStub.saved; } |
| new-test-script | a unit of a script gets a test that imports the script under the stubs of lean's answers and asserts its requests | PASS | cases 5, reached 4 of 4, world {"asked":24,"stubs":9,"calls":8,"surfaces":["env","global:fetch"]}, check {"files":1,"selected":5,"passed":5,"failed":0,"world":0 |
| new-test-script | a script that only defines functions and calls one: a unit its call chain reaches gets the test | PASS | cases 2, expect(fetchStub).toHaveBeenNthCalledWith(1, "https://files.example.test/files/notes.txt", { body: "notes.txt", headers: |
| new-test-script-reach | a statement of a script's unit no run completes under the stubs is reported: no test below the bar | PASS | a test from the script's runs completes 3 of 5 statements of the unit (missed: lines 24, 25): below the bar, no test proposed |
| new-test-env | an environment variable the unit reads is set as lean's process answered, then put back | PASS | cases 2, surfaces ["env"], check {"files":1,"selected":2,"passed":2,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| new-test-output | a console line the script prints is let through: the run that completes is a case | PASS | cases 5: the script rejects: /report answered 500; the script rejects: /report answered 400; the script rejects: STATUS_TOKEN is required; the script |
| new-test-source-name | a unit read from a temporary copy (pr.mjs .lean_head_<pid>_) gets a test named after the repository file, importing it | PASS | file env.greeting.lean.test.ts; import { greeting } from './env';; check {"files":1,"selected":2,"passed":2,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| new-test-through-cases | a helper that hands out functions is tested through its caller: the test drives what the caller returned (counterFrom through makeCounter) | PASS | through ["makeCounter"], drives {"cases":1,"calls":6}, reached 5 of 5, check {"files":1,"selected":1,"passed":1,"failed":0,"world":0,"notModelled":0,"unsettled" |
| new-test-through-cases | a helper whose handed-out function reads files is tested through its caller under node:fs stubs, the drives' reads asserted (readerAt through openDir) | PASS | drives {"cases":2,"calls":3}, world {"asked":24,"stubs":3,"calls":5,"surfaces":["module:node:fs"]}, check {"files":1,"selected":2,"passed":2,"failed":0,"world": |
| new-test-through-cases | a helper that calls a callback beside the clock is tested through its caller: a spy and fake timers (stampEach through tagItems) | PASS | callbacks {"cases":2,"calls":1}, world {"asked":24,"stubs":2,"calls":0,"surfaces":["clock"]}, check {"files":1,"selected":2,"passed":2,"failed":0,"world":0,"not |
| new-test-through-order | a unit of a script takes the script's runs, not the callers it cannot have (script.ts send: a script test, no `through`) | PASS | script {"runs":24,"imported":"./script"}, through null |
| plain | two runs of the writer through a caller are byte-equal (normalise through key; readerAt through openDir) | PASS | normalise: text 214 bytes, equal; record equal; readerAt: text 1713 bytes, equal; record equal |
| plain | two runs of the writer on a script are byte-equal | PASS | text 4072 bytes, equal; record equal |
new-unit-test: 50 checks, 0 failed
exit=0
== node tests/w9bd-early-exit.mjs
w9bd-early-exit: 18 checks pass
exit=0
== node tests/w9bf-reach-limits.mjs
w9bf-reach-limits: 35 checks pass
exit=0
== node tests/w9bu-merge.mjs
w9bu-merge: 13 checks pass
exit=0
== node tests/w9bb-hard-ask.mjs
| w9bb-source-nul | a TypeScript file with a raw NUL in a template literal is text, its changed unit listed | exit 0; bridge.ts: wrap checked PASS-bounded; blob.bin, declared.ts: blob.bin artifact:binary, declared.ts artifact:binary | PASS |
| w9bb-runner-bound | a runner waiting without CPU outlives its budget; a spinning one stops at its CPU bound, the reason naming it | waiting child: exit 0, {"verdict":"NEW"}; spinning child: runner-bound: the candidate runner passed its CPU-time bound of 1 s (max(30 s, (n 2 + 78 trial runs) x 100 ms + 10 s)) after 3 s of wall time and 1 s of CPU time, one-minute load 121.5 on 32 cores | PASS |
| w9bb-runner-reason | a runner that exits with no result names its stderr | "candidate runner exited 1: Error: Cannot read properties of undefined (reading 'sandbox')" | PASS |
| w9bb-platform-events | a class extending Event loads; its changed constructor is a WITNESS, an EventTarget dispatch PASS | constructor: WITNESS; relay: PASS-bounded | PASS |
| w9bb-types-declared | a module declared by its @types package (bun) is the recording fake; the script's new unit runs | NEW | PASS |
| w9bb-vendored-range | a vendored library answers only a range on its major: zod 3 never answers zod ^4 | NEW; zod 3.25.76 against ^4.1.11, ^3.22.0, ~3.25.0, 3.24.1, >=3 <4, 4.x, ^3.25.0 || ^4.0.0, 2.x, workspace:*, catalog:: as npm reads them | PASS |
| w9bb-runner-late-errors | a rejection the new unit left unawaited is its late-error record, not the runner's exit | NEW, a late-error record | PASS |
w9bb-hard-ask: 7 checks, 0 failed
exit=0
== node tests/w9aj-numeric-conversion.mjs
w9aj-numeric-conversion: 23 checks pass
exit=0
== node tests/w9aq-lint-flush.mjs
exit 1 (want 1); stdout 373477 bytes; JSON parses: true; units with a finding: 600 of 600
PASS
exit=0
== node tests/w9k-new-code.mjs
ok   new_unit_facts: 30 checks, 0 failed
the pair is green
exit=0
== node tests/w9ab-world-calls.mjs
| await-units | a new unit of a script that awaits the world at its top level runs | NEW; body {"state":"rejected","reason":"/session returned 401"}; refused 4 of 12 | PASS |
| world-clock | a promise no world call settles is named at its await | ASK: every input timed out (2 of 2); first: unsettled: the unit awaits at never.ts:4 `await new Promise(() => {});` a promise no world call settles (last world call: call global:fetch; nothing armed) (21 s) | PASS |
| reason-names | a row's reason names the checkout file | apps/vscode/scripts/repro-cloud-session.mjs: ASK(fake answering at module evaluation): POST /api/v1/session returned 404 | PASS |
w9ab-world-calls: 3 checks, 0 failed
exit=0
== node tests/w9ac-compare-literals.mjs
w9ac-compare-literals: 22 checks pass
exit=0
```

### The breaks (`breaks.txt`)

```
== node tests/new-unit-test.mjs --break
| new-reach | the statements of a unit no parent holds are probed and counted | RED (caught) | listed 0, reached 0, missed [] |
| new-test-cases | every closed call is a case | RED (caught) | no record: no closed call of the unit: every drawn input reached the world or was not admitted by the declared types |
| new-test-source | a returned value prints as its JavaScript | RED (caught) | no text |
| new-test-check | the text runs under the runner model against the candidate | RED (caught) | no check on the record |
| new-test-mutants | mutants planted in the unit are told apart by the kept cases | RED (caught) | no mutants on the record |
| new-test | the writer runs: a record, or the reason none is written | RED (caught) | neither record |
| new-test-world | a unit that asks the world gets a test from its calls and lean's answers to them | RED (caught) | no closed call of the unit: every drawn input reached the world or was not admitted by the declared types |
| new-test-stubs | the answers are stubs in the runner's dialect, and the test passes under them | RED (caught) | the test does not pass under lean's runner model on the candidate (selected 5, passed 2, failed 0, world 3, not modelled 0, unsettled 0; the test reached the wo |
| new-test-calls | the requests the unit made are asserted (a write's path and content) | RED (caught) | calls 0: none asserted |
| url-strings | a unit that hands a string to the URL parser meets one it admits (the request is made) | RED (caught) | a test from the closed calls completes 0 of 2 statements of the unit (missed: lines 7, 8): below the bar, no test proposed |
| reach-resolve | an alias of another workspace package's own tsconfig is followed (`@lib/tick` from Clock.now): the unit gets a test | RED (caught) | every admitted input reached the world (24 of 24): an import lean cannot follow: `tick` (clock.ts:5): no tsconfig path for '@lib/tick', and no package '@lib/tic |
| reach-resolve | a workspace package is read from its source, named by its manifest's build entry (dist/main.js from src/main.ts): what the source reads is seen | RED (caught) | no drawn input is one the declared types say they admit (24 of 24: a parameter type lean reads as opaque, a type parameter, or a draw wider than the d |
| reach-packages | a package the repository declares and the checkout does not install is a package lean fakes (`v7` of uuid, called): the unit gets a test | RED (caught) | every admitted input reached the world (24 of 24): an import lean cannot follow: `v7` (ids.ts:5): package 'uuid' has no declarations the checker reads; get arg0 |
| reach-builtins | a Node builtin read without Node's declarations is a world surface lean answers (`isIP` of node:net, called): the unit gets a test | RED (caught) | every admitted input reached the world (24 of 24): an import lean cannot follow: `isIP` (host.ts:5): 'node:net' is a Node builtin without its declarations; get  |
| reach-reason | an import still not followed names why (`@/meta/version`: the tsconfig path names no file) | RED (caught) | every admitted input reached the world (24 of 24): an import lean cannot follow: `VERSION` (banner.ts:5); get arg0.text; call arg0.text |
| new-test-caller | an unexported helper gets a test through its exported caller (normalise through key): every statement of the helper reached | RED (caught) | the unit normalise is not exported: the repository's runner cannot import it (needs a stub) |
| new-test-through | the test imports and calls the caller, asserting its outcome; mutants planted in the helper are killed through it | RED (caught) | through key, the test does not pass under lean's runner model on the candidate (selected 0, passed 0, failed 0, world 0, not modelled 0, unsettled 0; ) |
| new-test-caller-none | no exported caller reaches the helper on an admitted draw: the reason names the callers tried and the first statement none reached | RED (caught) | the unit special is not exported: the repository's runner cannot import it (needs a stub) |
| new-test-drives | a function the unit handed out is called by the test as lean drove it | RED (caught) | 24 closed call(s), none a test can restate by value: 24 a call that hands out a function (LEAN_BREAK=new-test-drives: the writer keeps none) (needs a stub) |
| new-test-drive-types | a handed-out function is called on arguments its declared types admit, a method on its holder | RED (caught) | makeAdder: out([]), out([]), out(null); tally: 24 call(s), 24 of them asking lean's world, none a test can restate: 24 a handed-out function whose outcome holds |
| new-test-callbacks | a callback the unit is handed is a spy answering what lean answered, its calls asserted | RED (caught) | 24 call(s), 20 of them asking lean's world, none a test can restate: 24 a call whose arguments or outcome hold a value of lean's world (needs a stub) |
| new-test-drive-stubs | a handed-out function that asks the world is called under the stubs of lean's answers | RED (caught) | loader: 24 call(s), 24 of them asking lean's world, none a test can restate: 24 a handed-out function whose outcome holds a value of the world (needs a stub); s |
| new-test-callback-stubs | a callback called beside a request of the world is a spy, the request a stub | RED (caught) | 24 call(s), 24 of them asking lean's world, none a test can restate: 24 a call whose arguments or outcome hold a value of lean's world (needs a stub) |
| new-test-script | a unit of a script gets a test that imports the script under the stubs of lean's answers and asserts its requests | RED (caught) | the unit send is not exported and no exported function of its file calls it; called at the module's top level (the file's own evaluation, no function a test cal |
| new-test-script | a script that only defines functions and calls one: a unit its call chain reaches gets the test | RED (caught) | the unit headers is not exported and no exported function of its file calls it; called at the module's top level (the file's own evaluation, no function a test  |
| new-test-script-reach | a statement of a script's unit no run completes under the stubs is reported: no test below the bar | RED (caught) | a test was proposed (3 cases, statements {"listed":0,"reached":3,"missed":[],"unreached":[]}) |
| new-test-env | an environment variable the unit reads is set as lean's process answered, then put back | RED (caught) | 24 call(s), 24 of them asking lean's world, none a test can restate: 24 a call that asks the world where no stub answers (needs a stub of a surface no test stub |
| new-test-output | a console line the script prints is let through: the run that completes is a case | RED (caught) | a test from the script's runs completes 3 of 4 statements of the unit (missed: lines 19): below the bar, no test proposed |
| new-test-source-name | a unit read from a temporary copy (pr.mjs .lean_head_<pid>_) gets a test named after the repository file, importing it | RED (caught) | file .lean_head_1828247_env.greeting.lean.test.ts; import { greeting } from './.lean_head_1828247_env';; check {"files":1,"selected":2,"passed":2,"failed":0,"wo |
| new-test-through-cases | a helper that hands out functions is tested through its caller: the test drives what the caller returned (counterFrom through makeCounter) | RED (caught) | through makeCounter, 24 closed call(s), none a test can restate by value: 24 a call whose arguments or outcome hold a value of lean's world (needs a stub) |
| new-test-through-cases | a helper whose handed-out function reads files is tested through its caller under node:fs stubs, the drives' reads asserted (readerAt through openDir) | RED (caught) | the test writer failed: (c.drives ?? []).some is not a function |
| new-test-through-cases | a helper that calls a callback beside the clock is tested through its caller: a spy and fake timers (stampEach through tagItems) | RED (caught) | through tagItems, 24 call(s), 24 of them asking lean's world, none a test can restate: 24 a call whose arguments or outcome hold a value of lean's world (needs  |
| new-test-through-order | a unit of a script takes the script's runs, not the callers it cannot have (script.ts send: a script test, no `through`) | RED (caught) | the unit send is not exported and no exported function of its file calls it; called at the module's top level (the file's own evaluation, no function a test cal |
new-unit-test --break: 33 checks, 0 failed
exit=0
== node tests/w9bd-early-exit.mjs --break
w9bd-early-exit: FAIL a member the vendored zod lacks (z.email) is a handle (undefined)
exit=1
== node tests/w9bf-reach-limits.mjs --break
node:internal/modules/run_main:107
    triggerUncaughtException(
    ^

AssertionError [ERR_ASSERTION]: a stand-in for a host class the libs declare, none for another name ([])
    at ok (file:///root/lanes/w9bu-merge-w9bd-w9bf/tree/langs/ts/tests/w9bf-reach-limits.mjs:40:31)
    at file:///root/lanes/w9bu-merge-w9bd-w9bf/tree/langs/ts/tests/w9bf-reach-limits.mjs:58:3 {
  generatedMessage: false,
  code: 'ERR_ASSERTION',
  actual: false,
  expected: true,
  operator: '==',
  diff: 'simple'
}

Node.js v24.22.2
exit=1
== node tests/w9bu-merge.mjs --break
w9bu-merge: FAIL a map callback's changed line is the value's own ([false])
exit=1
== node tests/w9bb-hard-ask.mjs --break
| w9bb-source-nul | a TypeScript file with a raw NUL in a template literal is text, its changed unit listed | LEAN_BREAK=w9bb-source-nul: exit 0; bridge.ts: (edits from 3f376ddd8c31 artifact:binary) artifact:binary ASK; blob.bin, declared.ts: blob.bin artifact:binary, declared.ts artifact:binary | RED as it must be |
| w9bb-runner-bound | a runner waiting without CPU outlives its budget; a spinning one stops at its CPU bound, the reason naming it | LEAN_BREAK=w9bb-runner-bound: waiting child: stopped at wall-clock after 1 s; spinning child: runner-bound: the candidate runner passed its wall-clock bound of 1 s (max(30 s, (n 2 + 78 trial runs) x 100 ms + 10 s)) after 1 s of wall time and 0 s of CPU time, one-minute load 100.2 on 32 cores | RED as it must be |
| w9bb-runner-reason | a runner that exits with no result names its stderr | LEAN_BREAK=w9bb-runner-reason: "candidate runner exited 1: " | RED as it must be |
| w9bb-platform-events | a class extending Event loads; its changed constructor is a WITNESS, an EventTarget dispatch PASS | LEAN_BREAK=w9bb-platform-events: constructor: ASK parent: load failed: Event is not defined; relay: ASK parent: load failed: Event is not defined | RED as it must be |
| w9bb-types-declared | a module declared by its @types package (bun) is the recording fake; the script's new unit runs | LEAN_BREAK=w9bb-types-declared: ASK: /root/lanes/w9bu-merge-w9bd-w9bf/tree/langs/ts/tests/fixtures/w9bb-hard-ask/bun-script/scripts/build-bin.ts: ASK(undeclared external package): Cannot find module 'bun'
Require stack:
- /root/lanes/w9b | RED as it must be |
| w9bb-vendored-range | a vendored library answers only a range on its major: zod 3 never answers zod ^4 | LEAN_BREAK=w9bb-vendored-range: ASK: /root/lanes/w9bu-merge-w9bd-w9bf/tree/langs/ts/tests/fixtures/w9bb-hard-ask/zod4/src/settings.ts: ASK(fake answering at module evaluation): z.object(...).loose is not a function; zod 3.25.76 against ^4.1.11, ^3.22.0, ~3.25.0, 3.24.1, >=3 <4, 4.x, ^3.25.0 || ^4.0.0, 2.x, workspace:*, catalog:: as npm reads them | RED as it must be |
| w9bb-runner-late-errors | a rejection the new unit left unawaited is its late-error record, not the runner's exit | LEAN_BREAK=w9bb-runner-late-errors: ASK: candidate runner exited 1: lean: unhandled rejection outside a unit run: Error: Sandbox failed to start (status: pending) | at Object.construct (file:///root/lanes/w9bu-merge-w9bd-w9bf/tree/langs/ts/exec/fake.mjs:438:46) | RED as it must be |
w9bb-hard-ask --break: 7 checks, 0 failed
exit=0
== node tests/w9aj-numeric-conversion.mjs --break
node:internal/modules/run_main:107
    triggerUncaughtException(
    ^

AssertionError [ERR_ASSERTION]: pageSize: the trimmed local is converted, differently by the two versions ({"converts":[],"by":[]})
    at ok (file:///root/lanes/w9bu-merge-w9bd-w9bf/tree/langs/ts/tests/w9aj-numeric-conversion.mjs:29:31)
    at file:///root/lanes/w9bu-merge-w9bd-w9bf/tree/langs/ts/tests/w9aj-numeric-conversion.mjs:60:3 {
  generatedMessage: false,
  code: 'ERR_ASSERTION',
  actual: false,
  expected: true,
  operator: '==',
  diff: 'simple'
}

Node.js v24.22.2
exit=1
== node tests/w9aq-lint-flush.mjs --break
exit 1 (want 1); stdout 146176 bytes; JSON parses: false; units with a finding: 0 of 600
RED (caught): without the drain the output is cut
exit=0
== node tests/w9k-new-code.mjs --break
ok   new_unit_facts (LEAN_BREAK=unit-reach): 30 checks, 4 failed
     | pair | new_unit_facts | reach.ts hexOf records new:fault | FAIL | | {"missing":[{"kind":"new:fault","error":{"name":"TypeError","message":"Unknown encoding"},"built":"engine"}],"present":[],"records":[{"kind":"new:cove
     | pair | new_unit_facts | reach.ts hexOr records no new:fault no new:coverage no new:ignored no new:unread | FAIL | | {"missing":[],"present":["new:coverage"],"records":[{"kind":"new:coverage","reason":"30 call(s), 30 of
     | pair | new_unit_facts | reach.ts nonEmpty records new:fault | FAIL | | {"missing":[{"kind":"new:fault","built":"program","error":{"name":"Error","message":"empty"}}],"present":[],"records":[{"kind":"new:coverage","reas
     | pair | new_unit_facts | reach.ts devOnly records new:coverage no new:fault | FAIL | | {"missing":[{"kind":"new:coverage","phase":"draw","reason":"the unit reads the global `__DEV__`, which lean's sandbox does not defin
ok   new_unit_facts (LEAN_BREAK=real-buffer): 30 checks, 2 failed
     | pair | new_unit_facts | reach.ts hexOf records new:fault | FAIL | | {"missing":[{"kind":"new:fault","error":{"name":"TypeError","message":"Unknown encoding"},"built":"engine"}],"present":[],"records":[{"kind":"new:cove
     | pair | new_unit_facts | reach.ts hexOr records no new:fault no new:coverage no new:ignored no new:unread | FAIL | | {"missing":[],"present":["new:coverage"],"records":[{"kind":"new:coverage","reason":"30 call(s), 30 of
ok   new_unit_facts (LEAN_BREAK=nan-fact): 30 checks, 2 failed
     | pair | new_unit_facts | nan.ts mean records new:nan | FAIL | | {"missing":[{"kind":"new:nan","args":[[]],"returned":{"$nan":true}}],"present":[],"records":[{"kind":"new:proposed-test"}]}
     | pair | new_unit_facts | nan.ts stats records new:nan | FAIL | | {"missing":[{"kind":"new:nan","at":".mean"}],"present":[],"records":[{"kind":"new:proposed-test"}]}
ok   new_unit_facts (LEAN_BREAK=ignored-param): 30 checks, 2 failed
     | pair | new_unit_facts | params.ts label records new:unread no new:ignored | FAIL | | {"missing":[{"kind":"new:unread","param":"unit","index":1}],"present":[],"records":[{"kind":"new:proposed-test"}]}
     | pair | new_unit_facts | params.ts pick records new:ignored no new:unread | FAIL | | {"missing":[{"kind":"new:ignored","param":"b","index":1}],"present":[],"records":[{"kind":"new:proposed-test"}]}
ok   new_unit_facts (LEAN_BREAK=fault-origin): 30 checks, 1 failed
     | pair | new_unit_facts | reach.ts nonEmpty records new:fault | FAIL | | {"missing":[{"kind":"new:fault","built":"program","error":{"name":"Error","message":"empty"}}],"present":[],"records":[{"kind":"new:fault","input":
ok   new_unit_facts (LEAN_BREAK=undefined-global): 30 checks, 1 failed
     | pair | new_unit_facts | reach.ts devOnly records new:coverage no new:fault | FAIL | | {"missing":[{"kind":"new:coverage","phase":"draw","reason":"the unit reads the global `__DEV__`, which lean's sandbox does not defin
ok   new_unit_facts (LEAN_BREAK=trials-constant): 30 checks, 1 failed
     | pair | new_unit_facts | params.ts take records no new:ignored no new:unread | FAIL | | {"missing":[],"present":["new:ignored"],"records":[{"kind":"new:ignored","input":0},{"kind":"new:ignored","input":0},{"kind":"new:p
ok   typed (LEAN_BREAK=typed-own-first): red
ok   pr (LEAN_BREAK=lint-wanted): red
ok   pr (LEAN_BREAK=findings-records): red
every break turns red
exit=0
== node tests/w9ab-world-calls.mjs --break
| await-units | a new unit of a script that awaits the world at its top level runs | LEAN_BREAK=await-units: ASK; body null; refused 0 of 12; /root/lanes/w9bu-merge-w9bd-w9bf/tree/langs/ts/tests/fixtures/w9ab-world-calls/script.mjs: ASK(fake answering at module evaluation): /session returned 401 | RED as it must be |
| world-clock | a promise no world call settles is named at its await | LEAN_BREAK=world-clock: ASK: every input timed out (2 of 2); first: timed out at never.ts:4 `await new Promise(() => {});` (last world call: call global:fetch) (46 s) | RED as it must be |
| reason-names | a row's reason names the checkout file | LEAN_BREAK=reason-names: /w/ck/a#1~m1/lean/a#1~m1/.lean-run/runs/run-lVB1Lf/sources/apps/vscode/scripts/.lean_head_2682037_repro-cloud-session.mj | RED as it must be |
w9ab-world-calls --break: 3 checks, 0 failed
exit=0
== node tests/w9ac-compare-literals.mjs --break
node:internal/modules/run_main:107
    triggerUncaughtException(
    ^

AssertionError [ERR_ASSERTION]: the guard's read set absent first, kept though the fault behind it stops the run, then the fault taken back (no change left, [{"from":0,"changes":[],"world":["this.cache = fake","this.cache.get()#1.any = fake","this.cache.get()#1.any.sub = fake","this.cache.get()#1.any.sub.sub = fake","this.cache.get()#1.any.sub.sub.sub = fake","this.cache.get()#1.any.sub.sub.sub.sub = fake","this.cache.get()#1.any.sub.sub.sub.sub.sub = fake","this.cache.get()#1.any.sub.sub.sub.sub.sub.sub = fake","this.cache.get()#1.any.sub.sub.sub.sub.sub.sub.sub = fake","this.cache.get()#1.any.sub.sub.sub.sub.sub.sub.sub.sub = fake","this.cache.get()#1.any.sub.sub.sub.sub.sub.sub.sub.sub.sub = fake"],"ran":26}])
    at ok (file:///root/lanes/w9bu-merge-w9bd-w9bf/tree/langs/ts/tests/w9ac-compare-literals.mjs:33:31)
    at file:///root/lanes/w9bu-merge-w9bd-w9bf/tree/langs/ts/tests/w9ac-compare-literals.mjs:96:3 {
  generatedMessage: false,
  code: 'ERR_ASSERTION',
  actual: false,
  expected: true,
  operator: '==',
  diff: 'simple'
}

Node.js v24.22.2
exit=1
== node tests/opaque-unit.mjs --break
FAIL step line var (wld, retb, u) := ext_block_x(wld, u);
FAIL step signature {"id":"block_x","ins":["World","U"],"out":"(World, Option<int>, U)"}
exit=1
== LEAN_BREAK=fake-callable-member node tests/w9bd-early-exit.mjs
w9bd-early-exit: FAIL a member the vendored zod lacks (z.email) is a handle (undefined)
exit=1
== LEAN_BREAK=search-past-exit node tests/w9bd-early-exit.mjs
w9bd-early-exit: FAIL labels: WITNESS from an exit climb that takes a fault back (PASS-bounded, null)
exit=1
== LEAN_BREAK=unreached-edit node tests/w9bd-early-exit.mjs
w9bd-early-exit: FAIL the row says the edit never ran, and where every draw left (null)
exit=1
== LEAN_BREAK=w9bu-own-called-now node tests/w9bu-merge.mjs
w9bu-merge: FAIL a map callback's changed line is the value's own ([false])
exit=1
== LEAN_BREAK=w9bu-instance-fills node tests/w9bu-merge.mjs
w9bu-merge: FAIL a field the function only calls is a handle (undefined)
exit=1
== LEAN_BREAK=reach-instanceof node tests/w9bf-reach-limits.mjs
node:internal/modules/run_main:107
    triggerUncaughtException(
    ^

AssertionError [ERR_ASSERTION]: a stand-in for a host class the libs declare, none for another name ([])
    at ok (file:///root/lanes/w9bu-merge-w9bd-w9bf/tree/langs/ts/tests/w9bf-reach-limits.mjs:40:31)
    at file:///root/lanes/w9bu-merge-w9bd-w9bf/tree/langs/ts/tests/w9bf-reach-limits.mjs:58:3 {
  generatedMessage: false,
  code: 'ERR_ASSERTION',
  actual: false,
  expected: true,
  operator: '==',
  diff: 'simple'
}

Node.js v24.22.2
exit=1
== LEAN_BREAK=reach-drive-callbacks node tests/w9bf-reach-limits.mjs
node:internal/modules/run_main:107
    triggerUncaughtException(
    ^

AssertionError [ERR_ASSERTION]: the odd inputs of such a unit run with no seeded fault
    at ok (file:///root/lanes/w9bu-merge-w9bd-w9bf/tree/langs/ts/tests/w9bf-reach-limits.mjs:40:31)
    at file:///root/lanes/w9bu-merge-w9bd-w9bf/tree/langs/ts/tests/w9bf-reach-limits.mjs:72:3 {
  generatedMessage: false,
  code: 'ERR_ASSERTION',
  actual: false,
  expected: true,
  operator: '==',
  diff: 'simple'
}

Node.js v24.22.2
exit=1
== LEAN_BREAK=reach-loop-depth node tests/w9bf-reach-limits.mjs
node:internal/modules/run_main:107
    triggerUncaughtException(
    ^

AssertionError [ERR_ASSERTION]: a counted loop over a parameter: the count one past first ([])
    at ok (file:///root/lanes/w9bu-merge-w9bd-w9bf/tree/langs/ts/tests/w9bf-reach-limits.mjs:40:31)
    at file:///root/lanes/w9bu-merge-w9bd-w9bf/tree/langs/ts/tests/w9bf-reach-limits.mjs:86:3 {
  generatedMessage: false,
  code: 'ERR_ASSERTION',
  actual: false,
  expected: true,
  operator: '==',
  diff: 'simple'
}

Node.js v24.22.2
exit=1
== LEAN_BREAK=reach-for-in node tests/w9bf-reach-limits.mjs
node:internal/modules/run_main:107
    triggerUncaughtException(
    ^

AssertionError [ERR_ASSERTION]: a for-in key: its compared literals, its prefix, its pattern and the captured part's suffix
    at ok (file:///root/lanes/w9bu-merge-w9bd-w9bf/tree/langs/ts/tests/w9bf-reach-limits.mjs:40:31)
    at file:///root/lanes/w9bu-merge-w9bd-w9bf/tree/langs/ts/tests/w9bf-reach-limits.mjs:117:3 {
  generatedMessage: false,
  code: 'ERR_ASSERTION',
  actual: null,
  expected: true,
  operator: '==',
  diff: 'simple'
}

Node.js v24.22.2
exit=1
```

### The pairs (`pairs.txt`: the named pairs' rows, the failing rows of the run's other sections, the total)

```
== JOBS=1 LEAN_PAIRS=early_exit_world,reach_instanceof,reach_drive_callbacks,reach_loop_depth,reach_for_in,new_unit_test,new_unit_test_drives,new_unit_test_imports,new_unit_test_through,new_unit_test_world,callee_fact,world_guard_path nice -n 15 node tests/run.mjs --jobs 1
| pair              | callee_fact                              | candidate.ts tags PASS-proved (lane A PASS-proved)                                                                                                                                                                | PASS |             | {"verdict":"PASS-proved","reason":"proved under 1 declared assumption(s): callee shape.ts isPlainObject writes none of its arguments and answers none of their objects (lane B: 60 recorded call(s) at 1 site(s), none wrote or shared)","laneA":"PASS-proved"}
| pair              | callee_fact                              | candidate.ts tagsWriter WITNESS                                                                                                                                                                                   | PASS |             | {"verdict":"WITNESS"}
| pair              | callee_fact                              | candidate.ts sameWriter PASS-bounded                                                                                                                                                                              | PASS |             | {"verdict":"PASS-bounded"}
| pair              | callee_fact                              | candidate.ts kept PASS-proved (lane A PASS-proved)                                                                                                                                                                | PASS |             | {"verdict":"PASS-proved","reason":"proved under 2 declared assumption(s): callee keep.ts isSmall writes none of its arguments and answers none of their objects (lane B: 60 recorded call(s) at 1 site(s), none wrote or shared); callee keep.ts remember writes none of its arguments and answers none of their objects (lane B: 60 recorded call(s) at 1 site(s), none wrote or shared)","laneA":"PASS-proved"}
| pair              | callee_fact                              | candidate.ts keptWriter WITNESS                                                                                                                                                                                   | PASS |             | {"verdict":"WITNESS"}
| pair              | callee_fact                              | candidate.ts sameKeptWriter PASS-bounded                                                                                                                                                                          | PASS |             | {"verdict":"PASS-bounded"}
| pair              | callee_fact                              | candidate.ts keptWrite WITNESS                                                                                                                                                                                    | PASS |             | {"verdict":"WITNESS"}
| pair              | early_exit_world                         | lane B onKey WITNESS                                                                                                                                                                                              | PASS |             | WITNESS
| pair              | early_exit_world                         | lane B labels WITNESS                                                                                                                                                                                             | PASS |             | WITNESS
| pair              | new_unit_test                            | candidate.ts bucket NEW                                                                                                                                                                                           | PASS |             | {"verdict":"NEW","inputs":30,"faults":9}
| pair              | new_unit_test                            | candidate.ts later NEW                                                                                                                                                                                            | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair              | new_unit_test_drives                     | candidate.ts makeAdder NEW                                                                                                                                                                                        | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair              | new_unit_test_drives                     | candidate.ts makeAdder records new:proposed-test                                                                                                                                                                  | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"}]}
| pair              | new_unit_test_drives                     | candidate.ts counter NEW                                                                                                                                                                                          | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair              | new_unit_test_drives                     | candidate.ts counter records new:proposed-test                                                                                                                                                                    | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"}]}
| pair              | new_unit_test_drives                     | candidate.ts mapAll NEW                                                                                                                                                                                           | PASS |             | {"verdict":"NEW","inputs":30,"faults":9}
| pair              | new_unit_test_drives                     | candidate.ts mapAll records new:proposed-test                                                                                                                                                                     | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"}]}
| pair              | new_unit_test_imports                    | packages/app/src/units.ts later NEW                                                                                                                                                                               | PASS |             | {"verdict":"NEW","inputs":30,"faults":1}
| pair              | new_unit_test_imports                    | packages/app/src/units.ts later records new:proposed-test                                                                                                                                                         | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): get arg0.now; call arg0.now; fault arg0.now"}]}
| pair              | new_unit_test_imports                    | packages/app/src/units.ts label NEW                                                                                                                                                                               | PASS |             | {"verdict":"NEW","inputs":30,"faults":2}
| pair              | new_unit_test_imports                    | packages/app/src/units.ts label records new:proposed-test                                                                                                                                                         | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): get arg0.next; call arg0.next; fault arg0.next"}]}
| pair              | new_unit_test_imports                    | packages/app/src/units.ts hostKind NEW                                                                                                                                                                            | PASS |             | {"verdict":"NEW","inputs":30,"faults":3}
| pair              | new_unit_test_imports                    | packages/app/src/units.ts hostKind records new:proposed-test                                                                                                                                                      | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): get arg0.kind; call arg0.kind; fault arg0.kind"}]}
| pair              | new_unit_test_imports                    | packages/app/src/units.ts gauge NEW                                                                                                                                                                               | PASS |             | {"verdict":"NEW","inputs":30,"faults":1}
| pair              | new_unit_test_imports                    | packages/app/src/units.ts gauge records new:coverage no new:proposed-test                                                                                                                                         | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:coverage","reason":"30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's reach: names document (main.ts:3))"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): names document (main.ts:3); get arg0.read; call arg0.read"}]}
| pair              | new_unit_test_imports                    | packages/app/src/units.ts bannerText NEW                                                                                                                                                                          | PASS |             | {"verdict":"NEW","inputs":30,"faults":2}
| pair              | new_unit_test_imports                    | packages/app/src/units.ts bannerText records new:coverage no new:proposed-test                                                                                                                                    | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:coverage","reason":"30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's reach: an import lean cannot follow: `VERSION` (banner.ts:5): the tsconfig path for '@/meta/version' names no file)"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): an import lean cannot follow: `VERSION` (banner.ts:5): the tsconfig path for '@/meta/version' names no file; get arg0.text; call arg0.text"}]}
| pair              | new_unit_test_through                    | candidate.ts mergeEntries NEW                                                                                                                                                                                     | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair              | new_unit_test_through                    | candidate.ts mergeEntries records new:proposed-test                                                                                                                                                               | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"}]}
| pair              | new_unit_test_through                    | candidate.ts slug NEW                                                                                                                                                                                             | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair              | new_unit_test_through                    | candidate.ts slug records new:proposed-test                                                                                                                                                                       | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"}]}
| pair              | new_unit_test_through                    | candidate.ts cents NEW                                                                                                                                                                                            | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair              | new_unit_test_through                    | candidate.ts cents records new:coverage no new:proposed-test                                                                                                                                                      | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:coverage","reason":"the unit cents is not exported and no exported function of its file calls it; called by Price.inCents, a member the runner cannot call by name (the member limit): the repository's runner cannot reach it (needs a stub)"}]}
| pair              | new_unit_test_world                      | candidate.ts fetchJson NEW                                                                                                                                                                                        | PASS |             | {"verdict":"NEW","inputs":30,"faults":25}
| pair              | new_unit_test_world                      | candidate.ts fetchJson records new:proposed-test                                                                                                                                                                  | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): names fetch (candidate.ts:7); call global:fetch; fault global:fetch"}]}
| pair              | new_unit_test_world                      | candidate.ts stamp NEW                                                                                                                                                                                            | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair              | new_unit_test_world                      | candidate.ts stamp records new:proposed-test                                                                                                                                                                      | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): call Date.now"}]}
| pair              | new_unit_test_world                      | candidate.ts readConfig NEW                                                                                                                                                                                       | PASS |             | {"verdict":"NEW","inputs":30,"faults":24}
| pair              | new_unit_test_world                      | candidate.ts readConfig records new:proposed-test                                                                                                                                                                 | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): call module:node:fs.readFileSync; fault module:node:fs.readFileSync"}]}
| pair              | new_unit_test_world                      | candidate.ts pick NEW                                                                                                                                                                                             | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair              | new_unit_test_world                      | candidate.ts pick records new:proposed-test                                                                                                                                                                       | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"}]}
| pair              | new_unit_test_world                      | candidate.ts saveNote NEW                                                                                                                                                                                         | PASS |             | {"verdict":"NEW","inputs":30,"faults":4}
| pair              | new_unit_test_world                      | candidate.ts saveNote records new:proposed-test                                                                                                                                                                   | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): call module:node:fs.writeFileSync; fault module:node:fs.writeFileSync"}]}
| pair              | new_unit_test_world                      | candidate.ts describeUser NEW                                                                                                                                                                                     | PASS |             | {"verdict":"NEW","inputs":30,"faults":7}
| pair              | new_unit_test_world                      | candidate.ts describeUser records new:proposed-test                                                                                                                                                               | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): get arg0.find; call arg0.find; get arg0.count; fault arg0.find"}]}
| pair              | reach_drive_callbacks                    | lane B rateActions WITNESS                                                                                                                                                                                        | PASS |             | WITNESS
| pair              | reach_drive_callbacks                    | lane B mount WITNESS                                                                                                                                                                                              | PASS |             | WITNESS
| pair              | reach_for_in                             | lane B samples WITNESS                                                                                                                                                                                            | PASS |             | WITNESS
| pair              | reach_for_in                             | lane B gold WITNESS                                                                                                                                                                                               | PASS |             | WITNESS
| pair              | reach_for_in                             | lane B attrs WITNESS                                                                                                                                                                                              | PASS |             | WITNESS
| pair              | reach_for_in                             | lane B extract WITNESS                                                                                                                                                                                            | PASS |             | WITNESS
| pair              | reach_instanceof                         | lane B rate WITNESS                                                                                                                                                                                               | PASS |             | WITNESS
| pair              | reach_instanceof                         | lane B keyActions WITNESS                                                                                                                                                                                         | PASS |             | WITNESS
| pair              | reach_loop_depth                         | lane B tail WITNESS                                                                                                                                                                                               | PASS |             | WITNESS
| pair              | reach_loop_depth                         | lane B lateRows WITNESS                                                                                                                                                                                           | PASS |             | WITNESS
| pair              | world_guard_path                         | lane B Fallback.uniformOf WITNESS                                                                                                                                                                                 | PASS |             | WITNESS
-- rows outside the named pairs that fail (the run's other sections; the same rows fail on the base's full suite):
| differential      | pattern_defaults                         | 3 inputs, TS vs Dafny                                                                                                                                                                                             | FAIL |             | want 14|12|7 got    |          ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^||Translation was aborted because errors were found 
| runtime           | w1h-breaks                               | every w1h pair goes red with each of its mechanisms switched off                                                                                                                                                  | FAIL |             | 3 run(s) wrong
| repo              | pr intake                                | coverage and preview                                                                                                                                                                                              | FAIL |             |     at file:///root/lanes/w9bu-merge-w9bd-w9bf/tree/langs/ts/tests/fixtures/pr-intake/test.mjs:169:69
| TOTAL | 943 checks | 3 FAILED |
exit=1
```

### lib-break (`lib-break.txt`)

```
== node tests/lib-break.mjs --pair reach_instanceof --jobs 1
| pair | unit | break | verdict as is -> broken | res |
| --- | --- | --- | --- | --- |
| reach_instanceof | rate | LEAN_BREAK=reach-instanceof | WITNESS -> PASS-bounded | PASS |
| reach_instanceof | keyActions | LEAN_BREAK=reach-instanceof | WITNESS -> PASS-bounded | PASS |
lib-break: 2 rows, 0 failed
exit=0
== node tests/lib-break.mjs --pair reach_drive_callbacks --jobs 1
| pair | unit | break | verdict as is -> broken | res |
| --- | --- | --- | --- | --- |
| reach_drive_callbacks | rateActions | LEAN_BREAK=reach-drive-callbacks | WITNESS -> WITNESS | FAIL (want WITNESS -> PASS-bounded) |
| reach_drive_callbacks | mount | LEAN_BREAK=reach-drive-callbacks | WITNESS -> WITNESS | FAIL (want WITNESS -> PASS-bounded) |
lib-break: 2 rows, 2 failed
exit=1
== node tests/lib-break.mjs --pair reach_loop_depth --jobs 1
| pair | unit | break | verdict as is -> broken | res |
| --- | --- | --- | --- | --- |
| reach_loop_depth | tail | LEAN_BREAK=reach-loop-depth | WITNESS -> PASS-bounded | PASS |
| reach_loop_depth | lateRows | LEAN_BREAK=reach-loop-depth | WITNESS -> PASS-bounded | PASS |
lib-break: 2 rows, 0 failed
exit=0
== node tests/lib-break.mjs --pair reach_for_in --jobs 1
| pair | unit | break | verdict as is -> broken | res |
| --- | --- | --- | --- | --- |
| reach_for_in | samples | LEAN_BREAK=reach-for-in | WITNESS -> PASS-bounded | PASS |
| reach_for_in | gold | LEAN_BREAK=reach-for-in | WITNESS -> PASS-bounded | PASS |
| reach_for_in | attrs | LEAN_BREAK=reach-for-in | WITNESS -> PASS-bounded | PASS |
| reach_for_in | extract | LEAN_BREAK=reach-for-in | WITNESS -> PASS-bounded | PASS |
lib-break: 4 rows, 0 failed
exit=0
== node tests/lib-break.mjs --pair world_guard_path --jobs 1
| pair | unit | break | verdict as is -> broken | res |
| --- | --- | --- | --- | --- |
| world_guard_path | Fallback.uniformOf | LEAN_BREAK=w9ac-compare-literals,w9ac-falsy-last,fake-callable-member | WITNESS -> PASS-bounded | PASS |
lib-break: 1 rows, 0 failed
exit=0
== node tests/lib-break.mjs --pair type_tests --jobs 1
| pair | unit | break | verdict as is -> broken | res |
| --- | --- | --- | --- | --- |
| type_tests | subclassTest | LEAN_BREAK=reach-instanceof | WITNESS -> PASS-bounded | PASS |
lib-break: 1 rows, 0 failed
exit=0
LIBBREAK-DONE
== after the break row names reach-drive-callbacks,search-past-exit: node tests/lib-break.mjs --pair reach_drive_callbacks --jobs 1 (exit 0)
| pair | unit | break | verdict as is -> broken | res |
| --- | --- | --- | --- | --- |
| reach_drive_callbacks | rateActions | LEAN_BREAK=reach-drive-callbacks,search-past-exit | WITNESS -> PASS-bounded | PASS |
| reach_drive_callbacks | mount | LEAN_BREAK=reach-drive-callbacks,search-past-exit | WITNESS -> PASS-bounded | PASS |
lib-break: 2 rows, 0 failed
```

### Full suite, merged head (`suite-head-fail.txt`: the totals and every failing row)

```
== JOBS=2 nice -n 15 node tests/run.mjs --jobs 2 (head: merged head; exit 1)
| PROOF-HUNT TOTAL | 1878 units read by both lanes | NO HIDDEN FALSE PROOF | 2 exempt by a door (adapter, NaN or infinity on a unit with no number operation) |
| TEXT-ONLY WITNESS TOTAL | 1152 witnesses read | NONE RESTS ON FUNCTION TEXT |
| conformance       | fakes                                    | every fake under exec/fakes and every good fixture keeps its protocol against the real module; each wrong fixture refused on its clause, and admitted under --break (conformance/fakes.mjs)                       | PASS |             | | FAKE-CONFORMANCE TOTAL | 35 fake(s) under exec/fakes, 35 pass | 12 of 12 good fixtures pass | 3 of 3 wrong fixtures refused | 204 clauses, 27794 checks | seed 1 | ALL PASS |; --break: exit 1, 0 of 3 wrong fixtures refused; index.mjs#node:fs pass: fs/agree 336, fs/write-then-read 9, fs/mkdir-then-exists 7, fs/unlink-then-ENOENT 9, fs/determinism 12, fs/recorded 336; index.mjs#node:fs/promises pass: fs/promises/agree 110, fs/promises/write-then-read 8, fs/promises/mkdir-then-exists 7, fs/promises/unlink-then-ENOENT 8, fs/promises/determinism 12, fs/promises/recorded 110; index.mjs#node:path pass: path/agree 712, path/determinism 712, path/agree (posix) 712, path/determinism (posix) 712, path/agree (win32) 0, path/determinism (win32) 0; index.mjs#node:path/posix pass: path/agree 712, path/determinism 712, path/agree (posix) 712, path/determinism (posix) 712, path/agree (win32) 0, path/determinism (win32) 0; index.mjs#node:url pass: url/agree 268, url/determinism 268; index.mjs#node:crypto pass: crypto/agree 72, crypto/determinism 72, crypto/randomUUID shape 40, crypto/randomBytes length 40, crypto/seeded draws 3, crypto/recorded (draws) 40; index.mjs#node:timers pass: timers/virtual order 12, timers/delay coercion 7, timers/determinism 12, timers/recorded 12; index.mjs#node:timers/promises pass: timers/promises/resolution order 12; index.mjs#node:process pass: process/env is a record of strings 24, process/cwd 2, process/argv 1, process/exit is a fault 1; index.mjs#node:console pass: console/captured on the trace 5; index.mjs#node:buffer pass: buffer/agree 504, buffer/determinism 504; index.mjs#node:os pass: os/shape 17, os/stated facts agree 2, os/determinism 1; lib/index.mjs#axios pass: library vectors/vectors: getUri: baseURL, url, params 40, library vectors/vectors not run 0; lib/index.mjs#date-fns pass: library vectors/vectors: format, add, difference 40, library vectors/vectors: parseISO, isValid, formatDistance 40; lib/index.mjs#dayjs pass: library vectors/vectors: add, format 40, library vectors/vectors: diff, startOf, endOf 40, library vectors/vectors: parse strings 40, library vectors/vectors: utc plugin 40; lib/index.mjs#lodash pass: lodash/agree 960, lodash/determinism 960, lodash/vectors: get 40, lodash/vectors: set on a copy 40, lodash/vectors: has 40, lodash/vectors: pick 40, lodash/vectors: omit 40, lodash/vectors: groupBy 40, lodash/vectors: keyBy and countBy 40, lodash/vectors: uniq and uniqBy 40, lodash/vectors: sortBy and orderBy 40, lodash/vectors: isEqual and isEmpty 40, lodash/vectors: merge 40, lodash/vectors: chunk, flatten, compact, difference 40, lodash/vectors: sum, max, min, mean 40, lodash/vectors: case and string functions 40, lodash/vectors: mapValues, toPairs, fromPairs, partition 40; lib/index.mjs#luxon pass: library vectors/vectors: plus, toISO 40, library vectors/vectors: diff, startOf 40; lib/index.mjs#uuid pass: uuid/agree 217, uuid/determinism 217, uuid/v4 shape 20, uuid/seeded draws 3, uuid/recorded 20, uuid/vectors: v5, v3 40, uuid/vectors: validate, version, parse/stringify 40; lib/index.mjs#zod pass: library vectors/vectors: object parse 40, library vectors/vectors: union, literal, nullable, transform 40, library vectors/vectors: parse throws ZodError 40; web/index.mjs#global:AbortController pass: AbortController/agree 12, AbortController/determinism 12; web/index.mjs#global:AbortSignal pass: AbortSignal/agree 4, AbortSignal/timeout on the virtual clock 3; web/index.mjs#global:Blob pass: Blob/agree 12, Blob/determinism 12; web/index.mjs#global:DOMException pass: DOMException/agree 6, DOMException/determinism 6; web/index.mjs#global:FormData pass: FormData/agree 12, FormData/determinism 12; web/index.mjs#global:Headers pass: Headers/agree 36, Headers/determinism 36; web/index.mjs#global:Request pass: Request/Response/agree 36, Request/Response/determinism 36; web/index.mjs#global:Response pass: Request/Response/agree 44, Request/Response/determinism 44; web/index.mjs#global:TextDecoder pass: encoding/agree 36, encoding/determinism 36; web/index.mjs#global:TextEncoder pass: encoding/agree 10, encoding/determinism 10; web/index.mjs#global:URL pass: URL/agree 136, URL/determinism 136; web/index.mjs#global:URLSearchParams pass: URL/agree 36, URL/determinism 36; web/index.mjs#global:fetch pass: fetch/request 6, fetch/a real Response 72, fetch/json is the parse of text 72, fetch/repeat 24, fetch/seeded 0, fetch/determinism 1, fetch/recorded 72; web/index.mjs#global:localStorage pass: localStorage/agree 360, localStorage/determinism 12, localStorage/recorded 12; web/index.mjs#global:sessionStorage pass: sessionStorage/agree 360, sessionStorage/determinism 12, sessionStorage/recorded 12; web/index.mjs#global:structuredClone pass: structuredClone/agree 17, structuredClone/determinism 17
| conformance       | model                                    | each unit's two Dafny models against Node on lane B's inputs (conformance/run.mjs) on the 166 changed pair(s)                                                                                                     | PASS |             | | MODEL-CONFORMANCE TOTAL | 429 units in 90 pairs (76 skipped) | 26 executable: 25 agree, 1 disagree | 375 not executable, 0 outside domain, 28 not bridged, 0 model error, 0 skipped | 0 coupling finding(s) (2 sampled) | NO NEW FINDING |
| TOTAL | 6385 checks | 8 FAILED |
| differential      | pattern_defaults                         | 3 inputs, TS vs Dafny                                                                                                                                                                                             | FAIL |             | want 14|12|7 got    |          ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^||Translation was aborted because errors were found 
| pair              | conditional_expressions                  | theorem generated                                                                                                                                                                                                 | FAIL |             | theorem: refused: the parent input /tmp/lean-ts-L9DFVH/pair_conditional_expressions/parent.dfy does not exist (the translator produced no file for this side)
| pair              | opaque_copied_argument                   | theorem generated                                                                                                                                                                                                 | FAIL |             | theorem: refused: the parent input /tmp/lean-ts-L9DFVH/pair_opaque_copied_argument/parent.dfy does not exist (the translator produced no file for this side)
| pair              | opaque_for_in                            | break opaque-drop-read: Equal_upstream flips to proved (a false PASS-proved without the mechanism)                                                                                                                | FAIL |             | not proved under LEAN_BREAK=opaque-drop-read: the mechanism is not what refuses it
| pair              | opaque_read_after_call                   | break handle-write: Equal_written flips to proved (a false PASS-proved without the mechanism)                                                                                                                     | FAIL |             | not proved under LEAN_BREAK=handle-write: the mechanism is not what refuses it
| pair              | type_tests                               | lane B subclassTest PASS-bounded                                                                                                                                                                                  | FAIL |             | WITNESS
| runtime           | w1h-breaks                               | every w1h pair goes red with each of its mechanisms switched off                                                                                                                                                  | FAIL |             | 3 run(s) wrong
| repo              | pr intake                                | coverage and preview                                                                                                                                                                                              | FAIL |             |     at file:///root/lanes/w9bu-merge-w9bd-w9bf/tree/langs/ts/tests/fixtures/pr-intake/test.mjs:169:69
```

### Full suite, base 4b1d25a936 (`suite-base-fail.txt`)

```
== JOBS=2 nice -n 15 node tests/run.mjs --jobs 2 (base: base 4b1d25a936, worktree /root/lanes/w9bu-merge-w9bd-w9bf/base; exit 1)
| PROOF-HUNT TOTAL | 1878 units read by both lanes | NO HIDDEN FALSE PROOF | 2 exempt by a door (adapter, NaN or infinity on a unit with no number operation) |
| TEXT-ONLY WITNESS TOTAL | 1133 witnesses read | NONE RESTS ON FUNCTION TEXT |
| conformance       | fakes                                    | every fake under exec/fakes and every good fixture keeps its protocol against the real module; each wrong fixture refused on its clause, and admitted under --break (conformance/fakes.mjs)                       | PASS |             | | FAKE-CONFORMANCE TOTAL | 35 fake(s) under exec/fakes, 35 pass | 12 of 12 good fixtures pass | 3 of 3 wrong fixtures refused | 204 clauses, 27808 checks | seed 1 | ALL PASS |; --break: exit 1, 0 of 3 wrong fixtures refused; index.mjs#node:fs pass: fs/agree 336, fs/write-then-read 12, fs/mkdir-then-exists 11, fs/unlink-then-ENOENT 12, fs/determinism 12, fs/recorded 336; index.mjs#node:fs/promises pass: fs/promises/agree 110, fs/promises/write-then-read 10, fs/promises/mkdir-then-exists 7, fs/promises/unlink-then-ENOENT 10, fs/promises/determinism 12, fs/promises/recorded 110; index.mjs#node:path pass: path/agree 712, path/determinism 712, path/agree (posix) 712, path/determinism (posix) 712, path/agree (win32) 0, path/determinism (win32) 0; index.mjs#node:path/posix pass: path/agree 712, path/determinism 712, path/agree (posix) 712, path/determinism (posix) 712, path/agree (win32) 0, path/determinism (win32) 0; index.mjs#node:url pass: url/agree 268, url/determinism 268; index.mjs#node:crypto pass: crypto/agree 72, crypto/determinism 72, crypto/randomUUID shape 40, crypto/randomBytes length 40, crypto/seeded draws 3, crypto/recorded (draws) 40; index.mjs#node:timers pass: timers/virtual order 12, timers/delay coercion 7, timers/determinism 12, timers/recorded 12; index.mjs#node:timers/promises pass: timers/promises/resolution order 12; index.mjs#node:process pass: process/env is a record of strings 24, process/cwd 2, process/argv 1, process/exit is a fault 1; index.mjs#node:console pass: console/captured on the trace 5; index.mjs#node:buffer pass: buffer/agree 504, buffer/determinism 504; index.mjs#node:os pass: os/shape 17, os/stated facts agree 2, os/determinism 1; lib/index.mjs#axios pass: library vectors/vectors: getUri: baseURL, url, params 40, library vectors/vectors not run 0; lib/index.mjs#date-fns pass: library vectors/vectors: format, add, difference 40, library vectors/vectors: parseISO, isValid, formatDistance 40; lib/index.mjs#dayjs pass: library vectors/vectors: add, format 40, library vectors/vectors: diff, startOf, endOf 40, library vectors/vectors: parse strings 40, library vectors/vectors: utc plugin 40; lib/index.mjs#lodash pass: lodash/agree 960, lodash/determinism 960, lodash/vectors: get 40, lodash/vectors: set on a copy 40, lodash/vectors: has 40, lodash/vectors: pick 40, lodash/vectors: omit 40, lodash/vectors: groupBy 40, lodash/vectors: keyBy and countBy 40, lodash/vectors: uniq and uniqBy 40, lodash/vectors: sortBy and orderBy 40, lodash/vectors: isEqual and isEmpty 40, lodash/vectors: merge 40, lodash/vectors: chunk, flatten, compact, difference 40, lodash/vectors: sum, max, min, mean 40, lodash/vectors: case and string functions 40, lodash/vectors: mapValues, toPairs, fromPairs, partition 40; lib/index.mjs#luxon pass: library vectors/vectors: plus, toISO 40, library vectors/vectors: diff, startOf 40; lib/index.mjs#uuid pass: uuid/agree 217, uuid/determinism 217, uuid/v4 shape 20, uuid/seeded draws 3, uuid/recorded 20, uuid/vectors: v5, v3 40, uuid/vectors: validate, version, parse/stringify 40; lib/index.mjs#zod pass: library vectors/vectors: object parse 40, library vectors/vectors: union, literal, nullable, transform 40, library vectors/vectors: parse throws ZodError 40; web/index.mjs#global:AbortController pass: AbortController/agree 12, AbortController/determinism 12; web/index.mjs#global:AbortSignal pass: AbortSignal/agree 4, AbortSignal/timeout on the virtual clock 3; web/index.mjs#global:Blob pass: Blob/agree 12, Blob/determinism 12; web/index.mjs#global:DOMException pass: DOMException/agree 6, DOMException/determinism 6; web/index.mjs#global:FormData pass: FormData/agree 12, FormData/determinism 12; web/index.mjs#global:Headers pass: Headers/agree 36, Headers/determinism 36; web/index.mjs#global:Request pass: Request/Response/agree 36, Request/Response/determinism 36; web/index.mjs#global:Response pass: Request/Response/agree 44, Request/Response/determinism 44; web/index.mjs#global:TextDecoder pass: encoding/agree 36, encoding/determinism 36; web/index.mjs#global:TextEncoder pass: encoding/agree 10, encoding/determinism 10; web/index.mjs#global:URL pass: URL/agree 136, URL/determinism 136; web/index.mjs#global:URLSearchParams pass: URL/agree 36, URL/determinism 36; web/index.mjs#global:fetch pass: fetch/request 6, fetch/a real Response 72, fetch/json is the parse of text 72, fetch/repeat 24, fetch/seeded 0, fetch/determinism 1, fetch/recorded 72; web/index.mjs#global:localStorage pass: localStorage/agree 360, localStorage/determinism 12, localStorage/recorded 12; web/index.mjs#global:sessionStorage pass: sessionStorage/agree 360, sessionStorage/determinism 12, sessionStorage/recorded 12; web/index.mjs#global:structuredClone pass: structuredClone/agree 17, structuredClone/determinism 17
| conformance       | model                                    | each unit's two Dafny models against Node on lane B's inputs (conformance/run.mjs) on the 161 changed pair(s)                                                                                                     | PASS |             | | MODEL-CONFORMANCE TOTAL | 429 units in 90 pairs (71 skipped) | 26 executable: 25 agree, 1 disagree | 375 not executable, 0 outside domain, 28 not bridged, 0 model error, 0 skipped | 0 coupling finding(s) (2 sampled) | NO NEW FINDING |
| TOTAL | 6373 checks | 7 FAILED |
| differential      | pattern_defaults                         | 3 inputs, TS vs Dafny                                                                                                                                                                                             | FAIL |             | want 14|12|7 got    |          ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^||Translation was aborted because errors were found 
| pair              | conditional_expressions                  | theorem generated                                                                                                                                                                                                 | FAIL |             | theorem: refused: the parent input /tmp/lean-ts-wZhjXj/pair_conditional_expressions/parent.dfy does not exist (the translator produced no file for this side)
| pair              | opaque_copied_argument                   | theorem generated                                                                                                                                                                                                 | FAIL |             | theorem: refused: the parent input /tmp/lean-ts-wZhjXj/pair_opaque_copied_argument/parent.dfy does not exist (the translator produced no file for this side)
| pair              | opaque_for_in                            | break opaque-drop-read: Equal_upstream flips to proved (a false PASS-proved without the mechanism)                                                                                                                | FAIL |             | not proved under LEAN_BREAK=opaque-drop-read: the mechanism is not what refuses it
| pair              | opaque_read_after_call                   | break handle-write: Equal_written flips to proved (a false PASS-proved without the mechanism)                                                                                                                     | FAIL |             | not proved under LEAN_BREAK=handle-write: the mechanism is not what refuses it
| runtime           | w1h-breaks                               | every w1h pair goes red with each of its mechanisms switched off                                                                                                                                                  | FAIL |             | 3 run(s) wrong
| repo              | pr intake                                | coverage and preview                                                                                                                                                                                              | FAIL |             |     at file:///root/lanes/w9bu-merge-w9bd-w9bf/base/langs/ts/tests/fixtures/pr-intake/test.mjs:169:69
```

### Writer runs (`writer.txt`)

```
early_exit_world onKey writer run 1: exit=0
early_exit_world onKey writer run 2: exit=0
early_exit_world/candidate.ts onKey: 8878 bytes, whole JSON differs; without timing byte-equal; NEW; no proposed test: a test from the closed calls completes 1 of 8 statements of the unit (missed: lines 8, 9, 10, 11, 12, 13, 14): below the bar, no test proposed
early_exit_world labels writer run 1: exit=0
early_exit_world labels writer run 2: exit=0
early_exit_world/candidate.ts labels: 79989 bytes, whole JSON differs; without timing byte-equal; NEW; no proposed test: 24 call(s), 24 of them asking lean's world, none a test can restate: 24 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: call module:host-i18n.i18n.translate:
reach_instanceof rate writer run 1: exit=0
reach_instanceof rate writer run 2: exit=0
reach_instanceof/candidate.ts rate: 11553 bytes, whole JSON differs; without timing byte-equal; NEW; proposed test 198 bytes, 1 cases, text byte-equal, record equal
reach_instanceof keyActions writer run 1: exit=0
reach_instanceof keyActions writer run 2: exit=0
reach_instanceof/candidate.ts keyActions: 7315 bytes, whole JSON differs; without timing byte-equal; NEW; no proposed test: 24 call(s), 23 of them asking lean's world, none a test can restate: 24 a handed-out function whose outcome holds a value of the world (needs a stub of a surface no test stubs: get drive#0.arg0.event:
reach_drive_callbacks rateActions writer run 1: exit=0
reach_drive_callbacks rateActions writer run 2: exit=0
reach_drive_callbacks/candidate.ts rateActions: 41207 bytes, whole JSON differs; without timing byte-equal; NEW; no proposed test: a test from the closed calls completes 3 of 4 statements of the unit (missed: lines 10): below the bar, no test proposed
reach_drive_callbacks mount writer run 1: exit=0
reach_drive_callbacks mount writer run 2: exit=0
reach_drive_callbacks/candidate.ts mount: 24303 bytes, whole JSON differs; without timing byte-equal; NEW; no proposed test: a test from the closed calls completes 1 of 4 statements of the unit (missed: lines 13, 14, 14): below the bar, no test proposed
reach_loop_depth tail writer run 1: exit=0
reach_loop_depth tail writer run 2: exit=0
reach_loop_depth/candidate.ts tail: 6955 bytes, whole JSON differs; without timing byte-equal; NEW; no proposed test: a test from the closed calls completes 4 of 5 statements of the unit (missed: lines 8): below the bar, no test proposed
reach_loop_depth lateRows writer run 1: exit=0
reach_loop_depth lateRows writer run 2: exit=0
reach_loop_depth/candidate.ts lateRows: 6984 bytes, whole JSON differs; without timing byte-equal; NEW; no proposed test: a test from the closed calls completes 5 of 6 statements of the unit (missed: lines 17): below the bar, no test proposed
reach_for_in samples writer run 1: exit=0
reach_for_in samples writer run 2: exit=0
reach_for_in/candidate.ts samples: 7623 bytes, whole JSON differs; without timing byte-equal; NEW; no proposed test: a test from the closed calls completes 3 of 9 statements of the unit (missed: lines 11, 12, 13, 14, 15, 16): below the bar, no test proposed
reach_for_in gold writer run 1: exit=0
reach_for_in gold writer run 2: exit=0
reach_for_in/candidate.ts gold: 6958 bytes, whole JSON differs; without timing byte-equal; NEW; no proposed test: a test from the closed calls completes 4 of 5 statements of the unit (missed: lines 25): below the bar, no test proposed
reach_for_in attrs writer run 1: exit=0
reach_for_in attrs writer run 2: exit=0
reach_for_in/candidate.ts attrs: 8048 bytes, whole JSON differs; without timing byte-equal; NEW; no proposed test: a test from the closed calls completes 3 of 14 statements of the unit (missed: lines 32, 33, 34, 35, 36, 37, 38, 38, 38, 38, 39): below the bar, no test proposed
reach_for_in extract writer run 1: exit=0
reach_for_in extract writer run 2: exit=0
reach_for_in/candidate.ts extract: 8096 bytes, whole JSON differs; without timing byte-equal; NEW; no proposed test: a test from the closed calls completes 2 of 19 statements of the unit (missed: lines 46, 47, 47, 48, 48, 49, 50, 51, 52, 52, 53, 54, 55, 55, 55, 55, 56): below the bar, no test proposed
WRITER-DONE
```
