# w9cq-load-time-world-values: result

Lean: base c8eb6a1eef, head = this branch. Design: `langs/ts/design/w9cq-load-time-world-values.md`. Work dir:
`/root/da-bench/w9cq/work`.

## 1. Census (before)

Read from lean's own records only (`lean_rows[].records`, kind `new:coverage`, phases `test` and `draw`), by
`/root/da-bench/w9cq/work/census.py`.

- The shape is the first of the three rules the test-phase reason matches; when the test reason names none, the
  draw-phase reason decides.
- The surface is read from the reason text: the package or binding named. "other" is a package the classifier has no
  name for.
- dev8 is w9by3's census of the 8 dev PRs (lean d3848894c4, `census8` + `census8-rerun`). hard and easy s75 are the last
  counts' records (lean c509c4c9a9).

## dev8 (d3848894c4): 8 record files, 114 NEW units with a test-phase record
| shape | surface | units |
|---|---|---|
| 1 load: binding set at load | DI / decorators | 11 |
| 1 load: binding set at load | other | 7 |
| 1 load: binding set at load | zod (schema built at load) | 3 |
| 2 package value read untrapped | DI / decorators | 8 |
| 2 package value read untrapped | node builtin at load (fs/process/path) | 3 |
| 2 package value read untrapped | other | 7 |
| 2 package value read untrapped | package class read as value | 4 |
| 2 package value read untrapped | zod (schema built at load) | 1 |
| 3 handed-out fn holds world value | other | 2 |
| not world-limited | - | 24 |
| proposed | - | 16 |
| world, other surface | - | 28 |

## hard (c509c4c9a9): 36 record files, 78 NEW units with a test-phase record
| shape | surface | units |
|---|---|---|
| 1 load: binding set at load | DI / decorators | 3 |
| 1 load: binding set at load | config class (new at load) | 2 |
| 1 load: binding set at load | node builtin at load (fs/process/path) | 4 |
| 1 load: binding set at load | template runner | 1 |
| 1 load: binding set at load | zod (schema built at load) | 1 |
| 2 package value read untrapped | node builtin at load (fs/process/path) | 1 |
| 2 package value read untrapped | other | 9 |
| 2 package value read untrapped | package class read as value | 5 |
| 2 package value read untrapped | package enum | 10 |
| not world-limited | - | 29 |
| proposed | - | 11 |
| world, other surface | - | 2 |

## easy s75 (c509c4c9a9): 75 record files, 76 NEW units with a test-phase record
| shape | surface | units |
|---|---|---|
| 2 package value read untrapped | node builtin at load (fs/process/path) | 3 |
| 2 package value read untrapped | other | 12 |
| 3 handed-out fn holds world value | other | 3 |
| not world-limited | - | 13 |
| proposed | - | 7 |
| world, other surface | - | 38 |

The three shapes, as counted:
1. load: a module binding set at load / a top-level statement or class run at load.
2. package value: a package binding read without a trap, a package handle held as a value.
3. handed-out: a handed-out function whose outcome holds a value of the world.

## 2. Mechanism

Commits ad97882fcb, bc1c9fdd15, d169cc666d, 720d7ff9cb (the head). The check lines below are from 720d7ff9cb. Files:
- `exec/new-unit.mjs`: `loadCandidate` (links, held, modelled), `heldBindings`, `unitWorld` (notes, the walk past the three
  shown entries), `loadAskedSpecs`, `withLoad`, `joinWorld`.
- `exec/new-test.mjs`: `loadsOf`, `heldRead`, `boundOf`, `takenOf`, `handleStub`, `bindingSpec`, and the gates.
- `tests/break.mjs`: two rows.
- `tests/new-unit-test.mjs`: eight checks and `--only`.
- The pair `tests/pairs/new_unit_test_load`.
- The design note.

### The pair `new_unit_test_load`, red on c8eb6a1eef

Run on a copy of the base worktree, verbatim:
```
| pair | new_unit_test_load | candidate.ts userForm NEW                           | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit_test_load | candidate.ts userForm records new:proposed-test     | FAIL |             | {"missing":[{"kind":"new:proposed-test","dial
| pair | new_unit_test_load | candidate.ts isMissing NEW                          | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit_test_load | candidate.ts isMissing records new:proposed-test    | FAIL |             | {"missing":[{"kind":"new:proposed-test","dial
| pair | new_unit_test_load | candidate.ts targetOf NEW                           | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit_test_load | candidate.ts targetOf records new:proposed-test     | FAIL |             | {"missing":[{"kind":"new:proposed-test","dial
| pair | new_unit_test_load | candidate.ts Labels.label NEW                       | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit_test_load | candidate.ts Labels.label records new:proposed-test | FAIL |             | {"missing":[{"kind":"new:proposed-test","dial
| pair | new_unit_test_load | candidate.ts formFor NEW                            | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit_test_load | candidate.ts formFor records new:proposed-test      | FAIL |             | {"missing":[{"kind":"new:proposed-test","dial
| pair | new_unit_test_load | fs-load.ts capped NEW                               | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit_test_load | fs-load.ts capped records new:coverage              | PASS |             | {"missing":[],"present":[],"records":[{"kind"
```

### The pair, green on the head

`node tests/run.mjs --pair new_unit_test_load`:
```
| TOTAL | 12 checks | ALL PASS |
```

### The checks, on the head
```
new-unit-test exit 0
new-unit-test --break exit 0
opaque-unit --break exit 1
w9bb-hard-ask exit 0
w9bk-cpu-budget exit 0
w9bm-world-decided exit 0
w9bs-bounded-runs exit 0
done
new-unit-test: 73 checks, 0 failed
new-unit-test --break: 54 checks, 0 failed
w9bb-hard-ask: 7 checks, 0 failed
w9bk-cpu-budget: 9 checks, 0 failed
w9bm-world-decided: 26 checks, 0 failed
w9bs-bounded-runs: 20 checks pass
```
`opaque-unit --break` exits 1. Its stderr: `FAIL step line var (wld, retb, u) := ext_block_x(wld, u);` and `FAIL step signature
...`; stdout is empty.

The w9cq rows of `new-unit-test.mjs`, verbatim:
```
| w9cq-load-stubs | a schema a module builds at load from a package: the package is stubbed at load, the test passes (userForm) | PASS | loads ["@acme/di","schema-kit"]; check {"files":1,"selected":1,"passed":1,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| w9cq-load-stubs | a package class read as a value (instanceof): the package is stubbed at load (isMissing) | PASS | loads ["@acme/errors"]; check {"files":1,"selected":1,"passed":1,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| w9cq-load-stubs | a class a DI package decorates at load: the decorator stub keeps the class (Labels.label) | PASS | loads ["@acme/di","schema-kit"]; cases 2; check {"files":1,"selected":2,"passed":2,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| w9cq-held-bindings | a handle the outcome holds is the module binding that holds it (userForm: schema: userSchema) | PASS | bound ["userSchema"] |
| w9cq-held-bindings | a handed-out function whose outcome holds the module's package value (formFor) | PASS | drives {"cases":1,"calls":3}; bound ["userSchema"] |
| w9cq-held-bindings | a package enum member held as a value is the stub's member (targetOf) | PASS | bound ["stub_enum_kit.Target.Legacy"] |
| plain | a binding a behavioural fake set at load (a file read) keeps its refusal, naming the read (fs-load.ts capped) | PASS | 24 call(s), 24 of them asking lean's world, none a test can restate: 24 a call that asks the world where no stub answers (needs a stub of a surface no test stub |
| plain | two runs of the writer on a load-stubbed unit are byte-equal (userForm; targetOf) | PASS | 1684 bytes equal; 2366 bytes equal |
```
The same rows under `--break`:
```
| w9cq-load-stubs | a schema a module builds at load from a package: the package is stubbed at load, the test passes (userForm) | RED (caught) | 24 call(s), 24 of them asking lean's world, none a test can restate: 24 a call whose arguments or outcome hold a value of lean's world (needs a stub) |
| w9cq-load-stubs | a package class read as a value (instanceof): the package is stubbed at load (isMissing) | RED (caught) | 24 call(s), 24 of them asking lean's world, none a test can restate: 24 a call that asks the world where no stub answers (needs a stub of a surface no test stub |
| w9cq-load-stubs | a class a DI package decorates at load: the decorator stub keeps the class (Labels.label) | RED (caught) | 24 call(s), 24 of them asking lean's world, none a test can restate: 24 a call that asks the world where no stub answers (needs a stub of a surface no test stub |
| w9cq-held-bindings | a handle the outcome holds is the module binding that holds it (userForm: schema: userSchema) | RED (caught) | 24 call(s), 24 of them asking lean's world, none a test can restate: 24 a call whose arguments or outcome hold a value of lean's world (needs a stub) |
| w9cq-held-bindings | a handed-out function whose outcome holds the module's package value (formFor) | RED (caught) | 24 call(s), 24 of them asking lean's world, none a test can restate: 24 a handed-out function whose outcome holds a value of the world (needs a stub) |
| w9cq-held-bindings | a package enum member held as a value is the stub's member (targetOf) | RED (caught) | 24 call(s), 24 of them asking lean's world, none a test can restate: 24 a call whose arguments or outcome hold a value of lean's world (needs a stub) |
```

### What each red row was on c8eb6a1eef

These are the `cover` reasons, from `punits.sh` on the base tree:
- userForm: "30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call whose arguments or outcome
  hold a value of lean's world (needs a stub)".
- isMissing: "... 30 a call that asks the world where no stub answers (... the unit's reach: a package binding
  `NotFoundError` is read without a trap (candidate.ts:13))".
- targetOf: "... 30 a call whose arguments or outcome hold a value of lean's world (needs a stub)".
- Labels.label: "... the unit's reach: a module binding the call reads was set at load, and loading asked the world
  (candidate.ts:22; ...)".
- formFor: "... the unit's reach: a package binding `userSchema` is read without a trap (candidate.ts:33)".


## 3. Measurements

### 3a. The seven ids, lean alone, c8eb6a1eef against the head

How the units were run:
- **The hard ids**: each unit as pr.mjs checks a unit no parent holds, candidate-only on the planted mutant. The runner
  is `/root/da-bench/w9cq/work/hard-cand.py`, run on the checkouts in `/root/da-bench/w9ct-behaviour-records/work/checkouts`
  after their file sha256 matched the instance.
- **Why not w9bx's runner**: `one.py` runs `check_one` with `--parent`, which reads these units as pairs. They come
  back WITNESS or ASK, never as a new unit's test: Checkmate WITNESS, cline WITNESS, n8n#41805 WITNESS, n8n#41825 ASK,
  n8n#41990 ASK. The records in the brief are pr.mjs's NEW rows, so they are measured as pr.mjs reads them.
- **cline#13857~m2**: `easy-one.py`, check.mjs on the candidate in a private checkout at 6dff28b792, whose file sha256
  matched the instance.
- Both the unit the instance plants in and, where the brief quotes another unit of the same id, that unit too.

| id | unit | c8eb6a1eef | head 720d7ff9cb |
|---|---|---|---|
| bluewave-labs__Checkmate#3288~h1 | useSettingsForm | new:coverage: 30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call whose arguments or outcome hold a value of lean's world (needs a stub) | new:proposed-test: 2 case(s); runner model passed 2 of 2, world 0; stubbed at load ['zod']; bound ['settingsSchema'] |
| cline__cline#14303~h1 | compressRemoteHelper | new:coverage: 30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's reach: a top-level statement names a package binding (build-sidecar-bin.lean-w9cq.ts:130)) | new:coverage: 30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's reach: a top-level statement names a package binding (build-sidecar-bin.lean-w9cq.ts:130)) |
| n8n-io__n8n#41805~h1 | N8nSandboxServiceSandbox.recover | new:coverage: 30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's reach: a package binding `SandboxServiceError` is read without a trap (n8n-sandbox-sandbox.lean-w9cq.ts:83)); receivers: const | new:coverage: 30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's reach: a package binding `SandboxServiceError` is read without a trap (n8n-sandbox-sandbox.lean-w9cq.ts:83)); receivers: const |
| n8n-io__n8n#41805~h1 | isNotFound | new:coverage: through N8nSandboxServiceSandbox.withClient, N8nSandboxServiceSandbox.isRemoteGone, N8nSandboxServiceSandbox.executeCommand, 47 call(s), 47 of them asking lean's world, none a test can restate: 47 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's r | new:coverage: through N8nSandboxServiceSandbox.withClient, N8nSandboxServiceSandbox.isRemoteGone, N8nSandboxServiceSandbox.executeCommand, 47 call(s), 47 of them asking lean's world, none a test can restate: 47 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's r |
| n8n-io__n8n#41825~h3 | PublicApiRateLimitService.createEnforceLimitsMiddleware | new:coverage: 60 call(s), 60 of them asking lean's world, none a test can restate: 55 a handed-out function whose outcome holds a value of the world; 4 a call that asks the world where no stub answers; 1 a call whose arguments or outcome hold a value of lean's world (needs a stub of a surface no test stubs: the u | new:coverage: 60 call(s), 60 of them asking lean's world, none a test can restate: 55 a handed-out function whose outcome holds a value of the world; 4 a call that asks the world where no stub answers; 1 a call whose arguments or outcome hold a value of lean's world (needs a stub of a surface no test stubs: the u |
| n8n-io__n8n#41990~h3 | startSink | new:coverage: no closed call of the unit: every drawn input reached the world or was not admitted by the declared types | new:coverage: no closed call of the unit: every drawn input reached the world or was not admitted by the declared types |
| n8n-io__n8n#41990~h3 | decodeBody | new:coverage: 18 call(s), 18 of them asking lean's world, none a test can restate: 17 a call that asks the world where no stub answers; 1 a call whose arguments or outcome hold a value of lean's world (needs a stub of a surface no test stubs: the unit's reach: a top-level statement of a file the call reaches runs | new:coverage: 18 call(s), 18 of them asking lean's world, none a test can restate: 17 a call that asks the world where no stub answers; 1 a call whose arguments or outcome hold a value of lean's world (needs a stub of a surface no test stubs: the unit's reach: a top-level statement of a file the call reaches runs |
| google-gemini__gemini-cli#27631~h3 | collectEvalCalls | new:coverage: through analyzeEvalSource, 4 call(s), 4 of them asking lean's world, none a test can restate: 4 a handed-out function whose outcome holds a value of the world (needs a stub of a surface no test stubs: get module:typescript.ScriptTarget.Latest: the unit holds a handle of the package as a value) | new:coverage: through analyzeEvalSource, 4 call(s), 4 of them asking lean's world, none a test can restate: 4 a handed-out function whose outcome holds a value of the world (needs a stub of a surface no test stubs: call module:typescript.createSourceFile: the world answered a value no test restates ({"returns":{" |
| google-gemini__gemini-cli#27631~h3 | analyzeEvalSource | new:coverage: 30 call(s), 30 of them asking lean's world, none a test can restate: 25 a call that asks the world where no stub answers; 5 a handed-out function whose outcome holds a value of the world (needs a stub of a surface no test stubs: get module:typescript.ScriptTarget.Latest: the unit holds a handle of t | new:coverage: a test from the closed calls completes 3 of 23 statements of the unit (missed: lines 78, 79, 80, 82, 83, 84, 85, 86, 87, 92, 93, 101, 102, 108, 111, 112, 113, 121, 137, 139): below the bar, no test proposed |
| cline__cline#13857~m2 (easy) | CloudSessionManager.send | new:coverage: 31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold a value of lean's world; 30 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's reach: names process (index.ts:1317)); receivers: constructe | new:coverage: 31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose arguments or outcome hold a value of lean's world; 30 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's reach: names process (index.ts:1317)); receivers: constructe |

In short:
- **Checkmate#3288~h1**: goes from refused to a proposed test. Its 2 cases pass under lean's runner model (24 of 24
  mutants killed on the earlier head's run). zod is stubbed at load, and `schema` is asserted as `settingsSchema`,
  imported from `@/Validation/settings`. The second case asserts `checkTTL: 0` for `data.checkTTL = 0`, which is the
  planted `|| 30` → `?? 30` change.
- **The other five hard ids**: still refused, each now on a later gate that is outside this lane:
  - n8n#41805 recover: a timer the call armed, and the late-error process.
  - gemini collectEvalCalls: `ts.createSourceFile` answered a handle no test restates.
  - gemini analyzeEvalSource: cases are now usable, but they reach 3 of 23 statements, below the bar.
  - cline#14303: the graph rule, "a top-level statement names a package binding"; `unitWorld` is not read there.
  - n8n#41825: handed-out functions whose outcome holds a value of the world (not a bound handle).
  - n8n#41990 decodeBody: `process.argv` at load, a global no module stub answers.
  - n8n#41990 startSink: no admitted input.
- **cline#13857~m2**: unchanged; its reach names `process`, a global.

### 3b. The quick set

The base run is `quick-c8eb-w9cq`: "c8eb6a1eef M rendered 19 of 20 (95.0 %), record 17 of 20, completed 20 of 20, wall 36.1 min".

| run | lean | first line of hour.md |
|---|---|---|
| quick-c8eb-w9cq | c8eb6a1eef | c8eb6a1eef M rendered 19 of 20 (95.0 %), record 17 of 20, completed 20 of 20, wall 36.1 min |
| quick-w9cq-head | ad97882fcb | ad97882fcb M rendered 19 of 20 (95.0 %), record 17 of 20, completed 17 of 20, wall 86.6 min |
| quick-w9cq-head2 | bc1c9fdd15 | bc1c9fdd15 M rendered 19 of 20 (95.0 %), record 17 of 20, completed 17 of 20, wall 78.4 min |
| quick-w9cq-head3 | d169cc666d | d169cc666d M rendered 19 of 20 (95.0 %), record 17 of 20, completed 17 of 20, wall 48.1 min |
| quick-w9cq-head5 | 720d7ff9cb | 720d7ff9cb M rendered 14 of 20 (70.0 %), record 12 of 20, completed 12 of 20, wall 104.8 min |

**Flips: 0.** Every head run's line reads "Outcome differs on the intersection: none". The intersection is 17 mutants in
the first three head runs and 12 in the last. The comment sets differ only where hour.md classes the instance itself:

- **three.js#35267 (the parent and m1/m2/m3): timeout class in every head run.** The `(module)` unit's lane B stopped
  at "input N: parent timeout". This is not the lane's code:
  - Run alone with check.mjs, the head gave WITNESS on m1 (twice), m2 (2 of 3) and the PR (3 of 3).
  - c8eb6a1eef gave the same "parent timeout" flake alone (PR, 1 of 3).
  - A bench run of only these three mutants on c8eb6a1eef (`quick-c8eb-three`, 8.8 min) timed out m1 and m3 too:
    "c8eb6a1eef M rendered 2 of 3 (66.7 %), record 0 of 3, completed 1 of 3". The same run on 720d7ff9cb
    (`quick-w9cq-three4`) completed 0 of 3.
  - So the base's full run, which completed all three, was the lucky draw of a flaky bound.
- **Two commits made while chasing it** are real fixes of side effects, but neither cured the timeout, which is not
  this lane's:
  - bc1c9fdd15: `env.modelOf` → the models' memo.
  - 720d7ff9cb: no eager read of the graph's exports.
- **The last run (head5) also lost sides to the machine's disk.** Six Checkmate sides were refused under the 40 GB
  floor (#3185 and #3257 differ for that reason). The Checkmate#3718~c1 comment changed class only because its
  witness replay was skipped: "a head checkout (~0.0 GB) would cross the 40 GB disk floor (free 39.7 GB)". Its lean rows
  are byte-equal to the base run's.
- **new code** in the quick set: units 3, proposed tests 0, on both trees.

One cost regression was found and fixed (d169cc666d), and measured, not by the quick set but by the census:
- On bc1c9fdd15, the unbounded walk over the whole reach bound every file it crossed: 554 owners in 136 files, where
  the walk stopped at 17 before, 14–19 s per walk.
- `AppProtectedResource.resolveByUrl` (n8n#42112) drew 2 calls in 66 s, against c8eb6a1eef's 60 calls in 14 s, and its
  file passed the 300 s bound.
- After the fix: 4 s, 60 calls (c8eb6a1eef alone: 9 s, 60 calls).


### 3c. The census after

The before is c8eb6a1eef. The census script and the 8 PRs are w9by3's (`bench/new_unit_facts.py --set dev --only <the 8>`,
jobs 2).

## dev8 base c8eb6a1eef: 8 record files, 114 NEW units with a test-phase record
| shape | surface | units |
|---|---|---|
| 1 load: binding set at load | DI / decorators | 17 |
| 1 load: binding set at load | config class (new at load) | 3 |
| 1 load: binding set at load | other | 7 |
| 1 load: binding set at load | zod (schema built at load) | 7 |
| 2 package value read untrapped | DI / decorators | 8 |
| 2 package value read untrapped | node builtin at load (fs/process/path) | 3 |
| 2 package value read untrapped | other | 8 |
| 2 package value read untrapped | package class read as value | 4 |
| 2 package value read untrapped | zod (schema built at load) | 1 |
| 3 handed-out fn holds world value | other | 3 |
| not world-limited | - | 25 |
| proposed | - | 16 |
| world, other surface | - | 12 |

The head census measured is on **bc1c9fdd15**, the head before the walk bound. Its n8n#42112 rows lost 4 units to the
file's 300 s bound, the cost regression above, and that is why it has 15 proposed against 16:

## dev8 head bc1c9fdd15: 8 record files, 113 NEW units with a test-phase record
| shape | surface | units |
|---|---|---|
| 1 load: binding set at load | DI / decorators | 17 |
| 1 load: binding set at load | config class (new at load) | 2 |
| 1 load: binding set at load | other | 7 |
| 1 load: binding set at load | zod (schema built at load) | 8 |
| 2 package value read untrapped | DI / decorators | 7 |
| 2 package value read untrapped | node builtin at load (fs/process/path) | 3 |
| 2 package value read untrapped | other | 6 |
| 2 package value read untrapped | package class read as value | 4 |
| 2 package value read untrapped | zod (schema built at load) | 1 |
| 3 handed-out fn holds world value | other | 4 |
| not world-limited | - | 25 |
| proposed | - | 15 |
| world, other surface | - | 14 |

**What moved, bc1c9fdd15 against c8eb6a1eef (per unit):**
- n8n#42112: `AppAuthService.returnPath`, `cookie`, `AppProtectedResource.resolveByUrl` and
  `AppServingController.serve` went to ASK (the 300 s bound, the regression fixed in d169cc666d).
  `AppAuthService.begin` went the other way, ASK on base to NEW.
- immich#32498: `getUserConfigQuery` and `withEffectiveFlags` moved from shape 2 to shape 3 (the reach entry is now
  answered; the handed-out function's outcome still holds an unbound handle).
- three.js#34585: `_getGGXMaterial` and `_getMaterial` swapped NEW and ASK rows under the same 300 s bound.

**Not measured: the census on the final head 720d7ff9cb.** It was started and stopped when `df` showed 19 GB free.
Exactly what to run:
```
cd /root/runs/truth-main/research/open-code-review/d3 && NODE_OPTIONS=--max-old-space-size=3072 nice -n 15 python3 -I bench/new_unit_facts.py --lean <tree at 720d7ff9cb> --set dev --only cline__cline#13827,facebook__react#36786,google-gemini__gemini-cli#26655,immich-app__immich#32498,mrdoob__three.js#34585,n8n-io__n8n#42112,n8n-io__n8n#42174,sveltejs__svelte#18881 --out /root/da-bench/w9cq/work/census-head --jobs 2 --load-max 1000 --work /root/da-bench/w9cq/work/census-work-head
python3 -I /root/da-bench/w9cq/work/census.py "dev8 head=/root/da-bench/w9cq/work/census-head/*.json"
```

**The measured impact, in one line:** one of the seven ids (Checkmate#3288~h1) goes from refused to a proposed test
that passes under lean's runner model. On the dev8 units no unit was proposed by this mechanism. Its shapes there are
DI classes whose methods also ask other surfaces, enum and class reads beside calls, and handed-out functions holding
unbound handles, so each stays refused on a later gate. The quick set shows no flip.



## 4. The merge of the moved shared head, and what is owed

The shared head moved to 2c29e5ef69 during the lane. It is merged as 30c5f35dad. The conflicts:
- `tests/break.mjs`: both sides' rows are kept.
- `exec/new-unit.mjs`: the head's `platformTrap` condition is kept inside w9cq's noted `names` entries.
- `exec/new-test.mjs`: the head's record line, with w9cq's `world` fields.

All three modules import. **No check was run on the merged tree**: `df` showed 16–19 GB free (the 40 GB line), so the
lane stopped, removed its checkouts and said so on the channel. Every check line above is from 720d7ff9cb.

What to run on 30c5f35dad, from `langs/ts`:
```
LC_ALL=en_US.UTF-8 JOBS=2 NODE_OPTIONS=--max-old-space-size=3072 nice -n 15 node tests/new-unit-test.mjs
LC_ALL=en_US.UTF-8 JOBS=2 NODE_OPTIONS=--max-old-space-size=3072 nice -n 15 node tests/new-unit-test.mjs --break
node tests/opaque-unit.mjs --break        # exit 1
for f in tests/w9b*.mjs; do node $f; done
LC_ALL=en_US.UTF-8 LEAN_Z3=/opt/dafny/z3/bin/z3-4.12.1 node tests/run.mjs --pair new_unit_test_load
```
Then the census on the final head (§3c).
