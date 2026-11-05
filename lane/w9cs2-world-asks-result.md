# w9cs2-world-asks: result (2026-11-05)

Branch `lane/w9cs2-world-asks` from 6a02615dcd (lane/integrate-1). Work dir `/root/da-bench/w9cs2/` (scripts/, runs/,
checkouts/, base = a detached worktree of 6a02615dcd, the "before" tree). Model: Claude Opus 5.5.

## 1. The defect: a dynamic import of a declared fake lost its members

The faked module is a `vm.SyntheticModule` whose export names are fixed at link. w9cs narrowed them from "every member
name of the importing file" to the names read off the module's own *import declarations*; a module reached by
`import('x')` has no declaration, so its synthetic module held `default` alone and `const { call } = await
import('lean-declared-fake')` bound `undefined` (30 faults). Fix (`exec/new-unit.mjs dynamicReads`, `memberNames`, used in
`link`): every literal `import()` of the specifier is followed through parentheses, `!`, `as` and one `await`; what the
file takes of the namespace is an export: a destructuring, a member of the awaited value, a bound namespace (read like
`import * as ns`), a `.then` callback's parameter (identifier or pattern). A namespace the text cannot follow (a kept
promise, handed on, returned, rest, computed key) opens every member name of the file, the pre-w9cs rule, for that
module only. It applies to every kind the loader fakes (declared, builtin, undeclared, generated), not the declared fake
alone. Break `w9cs2-dynamic-reads` (tests/break.mjs). Rows: `dynamic-fake.ts dynamicFake` plus three forms added
(`dynamic-fake-namespace.ts viaNamespace`, `dynamic-fake-then.ts viaThen`, `dynamic-fake-open.ts viaKept`).

Red first (direct check.mjs runs, scripts/unit.sh): every form 30 faults under the break, 0 without:

```
dynamic-fake.ts dynamicFake            none: {"verdict":"NEW","inputs":30,"faults":0}  w9cs2-dynamic-reads: {"verdict":"NEW","inputs":30,"faults":30}
dynamic-fake-namespace.ts viaNamespace none: {"verdict":"NEW","inputs":30,"faults":0}  w9cs2-dynamic-reads: {"verdict":"NEW","inputs":30,"faults":30}
dynamic-fake-then.ts viaThen           none: {"verdict":"NEW","inputs":30,"faults":0}  w9cs2-dynamic-reads: {"verdict":"NEW","inputs":30,"faults":30}
dynamic-fake-open.ts viaKept           none: {"verdict":"NEW","inputs":30,"faults":0}  w9cs2-dynamic-reads: {"verdict":"NEW","inputs":30,"faults":30}
```

## 2. The four rows re-cut to w9cs's rule, each with checks that can fail

| row | asserts | red under |
|---|---|---|
| `undeclared.ts calls` | NEW, 30 inputs; `new:world` rows[1] = `{undeclared, lean-undeclared-absent, load, handle}`; `new:proposed-test` vitest with `vi.mock("lean-undeclared-absent"`, check failed 0 world 0 (rule 4: stubbed as a declared package) | w9cs-world-loader (ASK undeclared external package, no records), w9cs-world-record (no new:world) |
| `commonjs.ts f` | NEW, 30; `new:world` rows[0] = `{loader, __dirname, load, repository}`; `new:coverage` test `a loader binding \`root\` is read without a trap`; no proposed test | w9cs-world-loader (ASK CommonJS wrapper), w9cs-world-record |
| `generated.ts f` | NEW, 30; `new:world` rows[0] = `{generated, ./generated/output, load, handle}`; `new:coverage` draw `a generated module binding \`generated\` is read without a trap`; no proposed test (table: stub none) | w9cs-world-loader (ASK missing generated output), w9cs-world-record |
| `bundle.ts f` | the same with `./compiler.bundle` (`*.bundle`, kind generated) | w9cs-world-loader, w9cs-world-record |

`rows` is matched by the runner's `like` through an object keyed by the row's index (rows sorted by count; tests/run.mjs
untouched). The coverage record for `generated` is the draw phase's (the unit returns the binding itself, so the test
phase's reason is "a call whose arguments or outcome hold a value of lean's world"; world_lacking's buildTag reads it
inside a template, so its test-phase reason names the binding). The `why` names the rule, the lane and the breaks.

Red lines (verbatim, runs/new_unit.w9cs-world-loader.out and runs/new_unit.w9cs-world-record.out, full files in the
appendix): 8 FAILED under w9cs-world-loader (each row's verdict and records lines), 4 FAILED under w9cs-world-record
(each row's records line), 4 FAILED under w9cs2-dynamic-reads; 37 checks ALL PASS without a break.

Observation, not fixed (outside this lane's ownership): at run `world.mjs pathKind` names every non-builtin `module:`
path `package`, so `undeclared.ts`'s record holds `undeclared` at load and `package` at run for the same module.

## 3. No other pair moves

Each pair and test run one at a time, JOBS=1, nice 15, on the lane tree (after) and the integration head 6a02615dcd
(before). Every line apart from `new_unit` is identical before and after (diff on the lines with paths and times
normalised: "identical" for all ten). The red lines in bench_drops (2), lib_axios (1) and new_unit_test_imports (1)
are red identically on the integration; `opaque-unit.mjs --break` exits 1 on both, as asked. No `dynamic_import` pair
exists.

| run | before | after |
|---|---|---|
| new_unit | 30 checks, 5 FAILED | 37 checks, ALL PASS |
| new_unit_test_load | 12 ALL PASS | 12 ALL PASS |
| new_unit_test_imports | 10, 1 FAILED | 10, 1 FAILED (same line) |
| world_free_global / world_host_trap / world_lacking / world_wrapper | 6 / 6 / 8 / 4 ALL PASS | same |
| lib_axios | 1, 1 FAILED | same |
| bench_drops | 15, 2 FAILED | same |
| tests/new-unit-test.mjs | 74 checks, 0 failed, exit 0 | same |
| tests/opaque-unit.mjs --break | exit 1 | exit 1 |

## 4. The six easy new-code ids (one.py copy: scripts/one.py)

`one.py` reads `bench/hard/instances` only and the w9bx checkouts are gone: the copy reads the easy ids from
`bench/instances`, the checkouts from `/root/da-bench/w9cs2/checkouts` (blobless, fetched for this lane) and puts the
temp dir under the work dir. three.js#35267~m3's edit hashes the file at the instance's `commit` 15a7dfa1 (not its
`head` 57206cc2: `file-differs` there on both trees), so that checkout is at 15a7dfa1.

| id | before | after |
|---|---|---|
| cline#13857~m1 | WITNESS | WITNESS |
| cline#13857~m2 | PASS-bounded | PASS-bounded |
| cline#13799~m1 | WITNESS | WITNESS |
| cline#13799~m2 | WITNESS | WITNESS |
| cline#13799~m3 | PASS-bounded | PASS-bounded |
| three.js#35267~m3 | WITNESS | WITNESS |

No verdict moves (runs/ids.{before,after}.jsonl, runs/three.{before,after}.json).

## Appendix: every line, verbatim

### runs/new_unit.before.out

```
| kind | name     | check                                      | res  | lsc accepts | detail
| pair | new_unit | candidate.ts runs NEW                      | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | candidate.ts faults NEW                    | PASS |             | {"verdict":"NEW","inputs":30,"faults":30}
| pair | new_unit | candidate.ts Added.value NEW               | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | named.ts broken REFUSE                     | PASS |             | {"verdict":"REFUSE","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/named.ts: The requested module './exports' does not provide an export named 'missing'"}
| pair | new_unit | dynamic.ts late REFUSE                     | PASS |             | {"verdict":"REFUSE","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/dynamic.ts: Cannot find module './missing-lazy-module'\nRequire stack:\n- /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/dynamic.ts"}
| pair | new_unit | throws.ts never ASK                        | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/throws.ts: ASK(module evaluation): evaluation exploded"}
| pair | new_unit | unresolved.ts broken REFUSE                | PASS |             | {"verdict":"REFUSE","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/unresolved.ts: Cannot find module './missing-static-module'\nRequire stack:\n- /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/unresolved.ts"}
| pair | new_unit | type-only.ts typeOnly NEW                  | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | dynamic-ok.ts dynamicOk NEW                | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | fake.ts calls NEW                          | PASS |             | {"verdict":"NEW","inputs":30,"faults":3}
| pair | new_unit | undeclared.ts calls ASK                    | FAIL |             | {"verdict":"NEW","inputs":30,"faults":1}
| pair | new_unit | alias/app/main.ts aliased NEW              | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | throws-value.ts never ASK                  | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/throws-value.ts: ASK(module evaluation): raw evaluation failure"}
| pair | new_unit | candidate.ts runs NEW                      | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | ambient.ts ambientSafe NEW                 | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | dynamic-fake.ts dynamicFake NEW            | FAIL |             | {"verdict":"NEW","inputs":30,"faults":30}
| pair | new_unit | excluded.spec.ts f ASK                     | PASS |             | {"verdict":"ASK","inputs":0,"reason":"ASK(test module): /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/excluded.spec.ts"}
| pair | new_unit | excluded.test.ts f ASK                     | PASS |             | {"verdict":"ASK","inputs":0,"reason":"ASK(test module): /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/excluded.test.ts"}
| pair | new_unit | __tests__/excluded.ts f ASK                | PASS |             | {"verdict":"ASK","inputs":0,"reason":"ASK(test module): /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/__tests__/excluded.ts"}
| pair | new_unit | evaluation-link-text.ts f ASK              | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/evaluation-link-text.ts: ASK(module evaluation): The requested module './exports' does not provide an export named 'missing'"}
| pair | new_unit | commonjs.ts f ASK                          | FAIL |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | build-env.ts f ASK                         | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/build-env.ts: ASK(build-injected env): import.meta.env is build-injected in /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/build-env.ts"}
| pair | new_unit | platform.ts f ASK                          | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/platform.ts: ASK(platform global): BroadcastChannel is not defined"}
| pair | new_unit | runner-global.ts f ASK                     | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/runner-global.ts: ASK(test-runner globals): describe is not defined"}
| pair | new_unit | fake-fs.ts f ASK                           | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/fake-fs.ts: ASK(fake answering at module evaluation): EISDIR: illegal operation on a directory, read 'package.json'"}
| pair | new_unit | generated.ts f ASK                         | FAIL |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | bundle.ts f ASK                            | FAIL |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | external-alias/main.ts aliasedExternal NEW | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | commonjs-import.ts f ASK                   | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/commonjs-import.ts: ASK(CommonJS wrapper): The requested module './commonjs-export.js' does not provide an export named 'value'"}
| pair | new_unit | escape.ts escapes NEW                      | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| TOTAL | 30 checks | 5 FAILED |
exit 1
```

### runs/new_unit.none.out

```
| kind | name     | check                                                              | res  | lsc accepts | detail
| pair | new_unit | candidate.ts runs NEW                                              | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | candidate.ts faults NEW                                            | PASS |             | {"verdict":"NEW","inputs":30,"faults":30}
| pair | new_unit | candidate.ts Added.value NEW                                       | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | named.ts broken REFUSE                                             | PASS |             | {"verdict":"REFUSE","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/named.ts: The requested module './exports' does not provide an export named 'missing'"}
| pair | new_unit | dynamic.ts late REFUSE                                             | PASS |             | {"verdict":"REFUSE","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/dynamic.ts: Cannot find module './missing-lazy-module'\nRequire stack:\n- /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/dynamic.ts"}
| pair | new_unit | throws.ts never ASK                                                | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/throws.ts: ASK(module evaluation): evaluation exploded"}
| pair | new_unit | unresolved.ts broken REFUSE                                        | PASS |             | {"verdict":"REFUSE","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/unresolved.ts: Cannot find module './missing-static-module'\nRequire stack:\n- /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/unresolved.ts"}
| pair | new_unit | type-only.ts typeOnly NEW                                          | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | dynamic-ok.ts dynamicOk NEW                                        | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | fake.ts calls NEW                                                  | PASS |             | {"verdict":"NEW","inputs":30,"faults":3}
| pair | new_unit | undeclared.ts calls NEW                                            | PASS |             | {"verdict":"NEW","inputs":30,"faults":1}
| pair | new_unit | undeclared.ts calls records new:world new:proposed-test            | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): call module:lean-undeclared-absent.report; fault module:lean-undeclared-absent.report"},{"kind":"new:environment"}]}
| pair | new_unit | alias/app/main.ts aliased NEW                                      | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | throws-value.ts never ASK                                          | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/throws-value.ts: ASK(module evaluation): raw evaluation failure"}
| pair | new_unit | candidate.ts runs NEW                                              | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | ambient.ts ambientSafe NEW                                         | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | dynamic-fake.ts dynamicFake NEW                                    | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | dynamic-fake-namespace.ts viaNamespace NEW                         | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | dynamic-fake-then.ts viaThen NEW                                   | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | dynamic-fake-open.ts viaKept NEW                                   | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | excluded.spec.ts f ASK                                             | PASS |             | {"verdict":"ASK","inputs":0,"reason":"ASK(test module): /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/excluded.spec.ts"}
| pair | new_unit | excluded.test.ts f ASK                                             | PASS |             | {"verdict":"ASK","inputs":0,"reason":"ASK(test module): /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/excluded.test.ts"}
| pair | new_unit | __tests__/excluded.ts f ASK                                        | PASS |             | {"verdict":"ASK","inputs":0,"reason":"ASK(test module): /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/__tests__/excluded.ts"}
| pair | new_unit | evaluation-link-text.ts f ASK                                      | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/evaluation-link-text.ts: ASK(module evaluation): The requested module './exports' does not provide an export named 'missing'"}
| pair | new_unit | commonjs.ts f NEW                                                  | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | commonjs.ts f records new:world new:coverage no new:proposed-test  | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:coverage","reason":"30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's reach: a loader binding `root` is read without a trap (commonjs.ts:2))"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): a loader binding `root` is read without a trap (commonjs.ts:2); names __dirname (commonjs.ts:1)"},{"kind":"new:environment"}]}
| pair | new_unit | build-env.ts f ASK                                                 | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/build-env.ts: ASK(build-injected env): import.meta.env is build-injected in /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/build-env.ts"}
| pair | new_unit | platform.ts f ASK                                                  | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/platform.ts: ASK(platform global): BroadcastChannel is not defined"}
| pair | new_unit | runner-global.ts f ASK                                             | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/runner-global.ts: ASK(test-runner globals): describe is not defined"}
| pair | new_unit | fake-fs.ts f ASK                                                   | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/fake-fs.ts: ASK(fake answering at module evaluation): EISDIR: illegal operation on a directory, read 'package.json'"}
| pair | new_unit | generated.ts f NEW                                                 | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | generated.ts f records new:world new:coverage no new:proposed-test | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:coverage","reason":"30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call whose arguments or outcome hold a value of lean's world (needs a stub)"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): a generated module binding `generated` is read without a trap (generated.ts:2)"},{"kind":"new:environment"}]}
| pair | new_unit | bundle.ts f NEW                                                    | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | bundle.ts f records new:world new:coverage no new:proposed-test    | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:coverage","reason":"30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call whose arguments or outcome hold a value of lean's world (needs a stub)"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): a generated module binding `generated` is read without a trap (bundle.ts:2)"},{"kind":"new:environment"}]}
| pair | new_unit | external-alias/main.ts aliasedExternal NEW                         | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | commonjs-import.ts f ASK                                           | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/commonjs-import.ts: ASK(CommonJS wrapper): The requested module './commonjs-export.js' does not provide an export named 'value'"}
| pair | new_unit | escape.ts escapes NEW                                              | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| TOTAL | 37 checks | ALL PASS |
exit 0
```

### runs/new_unit.w9cs-world-loader.out

```
| kind | name     | check                                                              | res  | lsc accepts | detail
| pair | new_unit | candidate.ts runs NEW                                              | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | candidate.ts faults NEW                                            | PASS |             | {"verdict":"NEW","inputs":30,"faults":30}
| pair | new_unit | candidate.ts Added.value NEW                                       | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | named.ts broken REFUSE                                             | PASS |             | {"verdict":"REFUSE","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/named.ts: The requested module './exports' does not provide an export named 'missing'"}
| pair | new_unit | dynamic.ts late REFUSE                                             | PASS |             | {"verdict":"REFUSE","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/dynamic.ts: Cannot find module './missing-lazy-module'\nRequire stack:\n- /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/dynamic.ts"}
| pair | new_unit | throws.ts never ASK                                                | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/throws.ts: ASK(module evaluation): evaluation exploded"}
| pair | new_unit | unresolved.ts broken REFUSE                                        | PASS |             | {"verdict":"REFUSE","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/unresolved.ts: Cannot find module './missing-static-module'\nRequire stack:\n- /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/unresolved.ts"}
| pair | new_unit | type-only.ts typeOnly NEW                                          | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | dynamic-ok.ts dynamicOk NEW                                        | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | fake.ts calls NEW                                                  | PASS |             | {"verdict":"NEW","inputs":30,"faults":3}
| pair | new_unit | undeclared.ts calls NEW                                            | FAIL |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/undeclared.ts: ASK(undeclared external package): Cannot find module 'lean-undeclared-absent'\nRequire stack:\n- /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/undeclared.ts"}
| pair | new_unit | undeclared.ts calls records new:world new:proposed-test            | FAIL |             | {"missing":[{"kind":"new:world","rows":{"1":{"kind":"undeclared","name":"lean-undeclared-absent","at":"load","answer":"handle"}}},{"kind":"new:proposed-test","dialect":"vitest","text":"vi.mock(\"lean-undeclared-absent\"","check":{"failed":0,"world":0}}],"present":[],"records":[{"kind":"new:coverage","reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/undeclared.ts: ASK(undeclared external package): Cannot find module 'lean-undeclared-absent'\nRequire stack:\n- /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/undeclared.ts"},{"kind":"new:environment"}]}
| pair | new_unit | alias/app/main.ts aliased NEW                                      | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | throws-value.ts never ASK                                          | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/throws-value.ts: ASK(module evaluation): raw evaluation failure"}
| pair | new_unit | candidate.ts runs NEW                                              | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | ambient.ts ambientSafe NEW                                         | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | dynamic-fake.ts dynamicFake NEW                                    | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | dynamic-fake-namespace.ts viaNamespace NEW                         | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | dynamic-fake-then.ts viaThen NEW                                   | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | dynamic-fake-open.ts viaKept NEW                                   | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | excluded.spec.ts f ASK                                             | PASS |             | {"verdict":"ASK","inputs":0,"reason":"ASK(test module): /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/excluded.spec.ts"}
| pair | new_unit | excluded.test.ts f ASK                                             | PASS |             | {"verdict":"ASK","inputs":0,"reason":"ASK(test module): /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/excluded.test.ts"}
| pair | new_unit | __tests__/excluded.ts f ASK                                        | PASS |             | {"verdict":"ASK","inputs":0,"reason":"ASK(test module): /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/__tests__/excluded.ts"}
| pair | new_unit | evaluation-link-text.ts f ASK                                      | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/evaluation-link-text.ts: ASK(module evaluation): The requested module './exports' does not provide an export named 'missing'"}
| pair | new_unit | commonjs.ts f NEW                                                  | FAIL |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/commonjs.ts: ASK(CommonJS wrapper): __dirname is not defined"}
| pair | new_unit | commonjs.ts f records new:world new:coverage no new:proposed-test  | FAIL |             | {"missing":[{"kind":"new:world","rows":{"0":{"kind":"loader","name":"__dirname","at":"load","answer":"repository"}}},{"kind":"new:coverage","phase":"test","reason":"a loader binding `root` is read without a trap"}],"present":[],"records":[{"kind":"new:coverage","reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/commonjs.ts: ASK(CommonJS wrapper): __dirname is not defined"},{"kind":"new:environment"}]}
| pair | new_unit | build-env.ts f ASK                                                 | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/build-env.ts: ASK(build-injected env): import.meta.env is build-injected in /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/build-env.ts"}
| pair | new_unit | platform.ts f ASK                                                  | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/platform.ts: ASK(platform global): BroadcastChannel is not defined"}
| pair | new_unit | runner-global.ts f ASK                                             | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/runner-global.ts: ASK(test-runner globals): describe is not defined"}
| pair | new_unit | fake-fs.ts f ASK                                                   | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/fake-fs.ts: ASK(fake answering at module evaluation): EISDIR: illegal operation on a directory, read 'package.json'"}
| pair | new_unit | generated.ts f NEW                                                 | FAIL |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/generated.ts: ASK(missing generated output): Cannot find module './generated/output'\nRequire stack:\n- /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/generated.ts"}
| pair | new_unit | generated.ts f records new:world new:coverage no new:proposed-test | FAIL |             | {"missing":[{"kind":"new:world","rows":{"0":{"kind":"generated","name":"./generated/output","at":"load","answer":"handle"}}},{"kind":"new:coverage","phase":"draw","reason":"a generated module binding `generated` is read without a trap"}],"present":[],"records":[{"kind":"new:coverage","reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/generated.ts: ASK(missing generated output): Cannot find module './generated/output'\nRequire stack:\n- /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/generated.ts"},{"kind":"new:environment"}]}
| pair | new_unit | bundle.ts f NEW                                                    | FAIL |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/bundle.ts: ASK(missing generated output): Cannot find module './compiler.bundle'\nRequire stack:\n- /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/bundle.ts"}
| pair | new_unit | bundle.ts f records new:world new:coverage no new:proposed-test    | FAIL |             | {"missing":[{"kind":"new:world","rows":{"0":{"kind":"generated","name":"./compiler.bundle","at":"load","answer":"handle"}}},{"kind":"new:coverage","phase":"draw","reason":"a generated module binding `generated` is read without a trap"}],"present":[],"records":[{"kind":"new:coverage","reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/bundle.ts: ASK(missing generated output): Cannot find module './compiler.bundle'\nRequire stack:\n- /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/bundle.ts"},{"kind":"new:environment"}]}
| pair | new_unit | external-alias/main.ts aliasedExternal NEW                         | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | commonjs-import.ts f ASK                                           | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/commonjs-import.ts: ASK(CommonJS wrapper): The requested module './commonjs-export.js' does not provide an export named 'value'"}
| pair | new_unit | escape.ts escapes NEW                                              | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| TOTAL | 37 checks | 8 FAILED |
exit 1
```

### runs/new_unit.w9cs-world-record.out

```
| kind | name     | check                                                              | res  | lsc accepts | detail
| pair | new_unit | candidate.ts runs NEW                                              | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | candidate.ts faults NEW                                            | PASS |             | {"verdict":"NEW","inputs":30,"faults":30}
| pair | new_unit | candidate.ts Added.value NEW                                       | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | named.ts broken REFUSE                                             | PASS |             | {"verdict":"REFUSE","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/named.ts: The requested module './exports' does not provide an export named 'missing'"}
| pair | new_unit | dynamic.ts late REFUSE                                             | PASS |             | {"verdict":"REFUSE","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/dynamic.ts: Cannot find module './missing-lazy-module'\nRequire stack:\n- /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/dynamic.ts"}
| pair | new_unit | throws.ts never ASK                                                | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/throws.ts: ASK(module evaluation): evaluation exploded"}
| pair | new_unit | unresolved.ts broken REFUSE                                        | PASS |             | {"verdict":"REFUSE","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/unresolved.ts: Cannot find module './missing-static-module'\nRequire stack:\n- /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/unresolved.ts"}
| pair | new_unit | type-only.ts typeOnly NEW                                          | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | dynamic-ok.ts dynamicOk NEW                                        | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | fake.ts calls NEW                                                  | PASS |             | {"verdict":"NEW","inputs":30,"faults":3}
| pair | new_unit | undeclared.ts calls NEW                                            | PASS |             | {"verdict":"NEW","inputs":30,"faults":1}
| pair | new_unit | undeclared.ts calls records new:world new:proposed-test            | FAIL |             | {"missing":[{"kind":"new:world","rows":{"1":{"kind":"undeclared","name":"lean-undeclared-absent","at":"load","answer":"handle"}}}],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): call module:lean-undeclared-absent.report; fault module:lean-undeclared-absent.report"},{"kind":"new:environment"}]}
| pair | new_unit | alias/app/main.ts aliased NEW                                      | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | throws-value.ts never ASK                                          | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/throws-value.ts: ASK(module evaluation): raw evaluation failure"}
| pair | new_unit | candidate.ts runs NEW                                              | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | ambient.ts ambientSafe NEW                                         | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | dynamic-fake.ts dynamicFake NEW                                    | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | dynamic-fake-namespace.ts viaNamespace NEW                         | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | dynamic-fake-then.ts viaThen NEW                                   | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | dynamic-fake-open.ts viaKept NEW                                   | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | excluded.spec.ts f ASK                                             | PASS |             | {"verdict":"ASK","inputs":0,"reason":"ASK(test module): /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/excluded.spec.ts"}
| pair | new_unit | excluded.test.ts f ASK                                             | PASS |             | {"verdict":"ASK","inputs":0,"reason":"ASK(test module): /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/excluded.test.ts"}
| pair | new_unit | __tests__/excluded.ts f ASK                                        | PASS |             | {"verdict":"ASK","inputs":0,"reason":"ASK(test module): /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/__tests__/excluded.ts"}
| pair | new_unit | evaluation-link-text.ts f ASK                                      | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/evaluation-link-text.ts: ASK(module evaluation): The requested module './exports' does not provide an export named 'missing'"}
| pair | new_unit | commonjs.ts f NEW                                                  | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | commonjs.ts f records new:world new:coverage no new:proposed-test  | FAIL |             | {"missing":[{"kind":"new:world","rows":{"0":{"kind":"loader","name":"__dirname","at":"load","answer":"repository"}}}],"present":[],"records":[{"kind":"new:coverage","reason":"30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's reach: a loader binding `root` is read without a trap (commonjs.ts:2))"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): a loader binding `root` is read without a trap (commonjs.ts:2); names __dirname (commonjs.ts:1
| pair | new_unit | build-env.ts f ASK                                                 | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/build-env.ts: ASK(build-injected env): import.meta.env is build-injected in /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/build-env.ts"}
| pair | new_unit | platform.ts f ASK                                                  | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/platform.ts: ASK(platform global): BroadcastChannel is not defined"}
| pair | new_unit | runner-global.ts f ASK                                             | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/runner-global.ts: ASK(test-runner globals): describe is not defined"}
| pair | new_unit | fake-fs.ts f ASK                                                   | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/fake-fs.ts: ASK(fake answering at module evaluation): EISDIR: illegal operation on a directory, read 'package.json'"}
| pair | new_unit | generated.ts f NEW                                                 | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | generated.ts f records new:world new:coverage no new:proposed-test | FAIL |             | {"missing":[{"kind":"new:world","rows":{"0":{"kind":"generated","name":"./generated/output","at":"load","answer":"handle"}}}],"present":[],"records":[{"kind":"new:coverage","reason":"30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call whose arguments or outcome hold a value of lean's world (needs a stub)"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): a generated module binding `generated` is read without a trap (generated.ts:2)"},{"kind":"new:environment"}]}
| pair | new_unit | bundle.ts f NEW                                                    | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | bundle.ts f records new:world new:coverage no new:proposed-test    | FAIL |             | {"missing":[{"kind":"new:world","rows":{"0":{"kind":"generated","name":"./compiler.bundle","at":"load","answer":"handle"}}}],"present":[],"records":[{"kind":"new:coverage","reason":"30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call whose arguments or outcome hold a value of lean's world (needs a stub)"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): a generated module binding `generated` is read without a trap (bundle.ts:2)"},{"kind":"new:environment"}]}
| pair | new_unit | external-alias/main.ts aliasedExternal NEW                         | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | commonjs-import.ts f ASK                                           | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/commonjs-import.ts: ASK(CommonJS wrapper): The requested module './commonjs-export.js' does not provide an export named 'value'"}
| pair | new_unit | escape.ts escapes NEW                                              | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| TOTAL | 37 checks | 4 FAILED |
exit 1
```

### runs/new_unit.w9cs2-dynamic-reads.out

```
| kind | name     | check                                                              | res  | lsc accepts | detail
| pair | new_unit | candidate.ts runs NEW                                              | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | candidate.ts faults NEW                                            | PASS |             | {"verdict":"NEW","inputs":30,"faults":30}
| pair | new_unit | candidate.ts Added.value NEW                                       | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | named.ts broken REFUSE                                             | PASS |             | {"verdict":"REFUSE","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/named.ts: The requested module './exports' does not provide an export named 'missing'"}
| pair | new_unit | dynamic.ts late REFUSE                                             | PASS |             | {"verdict":"REFUSE","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/dynamic.ts: Cannot find module './missing-lazy-module'\nRequire stack:\n- /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/dynamic.ts"}
| pair | new_unit | throws.ts never ASK                                                | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/throws.ts: ASK(module evaluation): evaluation exploded"}
| pair | new_unit | unresolved.ts broken REFUSE                                        | PASS |             | {"verdict":"REFUSE","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/unresolved.ts: Cannot find module './missing-static-module'\nRequire stack:\n- /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/unresolved.ts"}
| pair | new_unit | type-only.ts typeOnly NEW                                          | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | dynamic-ok.ts dynamicOk NEW                                        | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | fake.ts calls NEW                                                  | PASS |             | {"verdict":"NEW","inputs":30,"faults":3}
| pair | new_unit | undeclared.ts calls NEW                                            | PASS |             | {"verdict":"NEW","inputs":30,"faults":1}
| pair | new_unit | undeclared.ts calls records new:world new:proposed-test            | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): call module:lean-undeclared-absent.report; fault module:lean-undeclared-absent.report"},{"kind":"new:environment"}]}
| pair | new_unit | alias/app/main.ts aliased NEW                                      | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | throws-value.ts never ASK                                          | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/throws-value.ts: ASK(module evaluation): raw evaluation failure"}
| pair | new_unit | candidate.ts runs NEW                                              | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | ambient.ts ambientSafe NEW                                         | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | dynamic-fake.ts dynamicFake NEW                                    | FAIL |             | {"verdict":"NEW","inputs":30,"faults":30}
| pair | new_unit | dynamic-fake-namespace.ts viaNamespace NEW                         | FAIL |             | {"verdict":"NEW","inputs":30,"faults":30}
| pair | new_unit | dynamic-fake-then.ts viaThen NEW                                   | FAIL |             | {"verdict":"NEW","inputs":30,"faults":30}
| pair | new_unit | dynamic-fake-open.ts viaKept NEW                                   | FAIL |             | {"verdict":"NEW","inputs":30,"faults":30}
| pair | new_unit | excluded.spec.ts f ASK                                             | PASS |             | {"verdict":"ASK","inputs":0,"reason":"ASK(test module): /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/excluded.spec.ts"}
| pair | new_unit | excluded.test.ts f ASK                                             | PASS |             | {"verdict":"ASK","inputs":0,"reason":"ASK(test module): /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/excluded.test.ts"}
| pair | new_unit | __tests__/excluded.ts f ASK                                        | PASS |             | {"verdict":"ASK","inputs":0,"reason":"ASK(test module): /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/__tests__/excluded.ts"}
| pair | new_unit | evaluation-link-text.ts f ASK                                      | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/evaluation-link-text.ts: ASK(module evaluation): The requested module './exports' does not provide an export named 'missing'"}
| pair | new_unit | commonjs.ts f NEW                                                  | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | commonjs.ts f records new:world new:coverage no new:proposed-test  | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:coverage","reason":"30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's reach: a loader binding `root` is read without a trap (commonjs.ts:2))"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): a loader binding `root` is read without a trap (commonjs.ts:2); names __dirname (commonjs.ts:1)"},{"kind":"new:environment"}]}
| pair | new_unit | build-env.ts f ASK                                                 | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/build-env.ts: ASK(build-injected env): import.meta.env is build-injected in /root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/build-env.ts"}
| pair | new_unit | platform.ts f ASK                                                  | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/platform.ts: ASK(platform global): BroadcastChannel is not defined"}
| pair | new_unit | runner-global.ts f ASK                                             | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/runner-global.ts: ASK(test-runner globals): describe is not defined"}
| pair | new_unit | fake-fs.ts f ASK                                                   | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/fake-fs.ts: ASK(fake answering at module evaluation): EISDIR: illegal operation on a directory, read 'package.json'"}
| pair | new_unit | generated.ts f NEW                                                 | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | generated.ts f records new:world new:coverage no new:proposed-test | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:coverage","reason":"30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call whose arguments or outcome hold a value of lean's world (needs a stub)"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): a generated module binding `generated` is read without a trap (generated.ts:2)"},{"kind":"new:environment"}]}
| pair | new_unit | bundle.ts f NEW                                                    | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | bundle.ts f records new:world new:coverage no new:proposed-test    | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:coverage","reason":"30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call whose arguments or outcome hold a value of lean's world (needs a stub)"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): a generated module binding `generated` is read without a trap (bundle.ts:2)"},{"kind":"new:environment"}]}
| pair | new_unit | external-alias/main.ts aliasedExternal NEW                         | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit | commonjs-import.ts f ASK                                           | PASS |             | {"verdict":"ASK","inputs":0,"reason":"/root/lanes/w9cs2-world-asks/tree/langs/ts/tests/pairs/new_unit/commonjs-import.ts: ASK(CommonJS wrapper): The requested module './commonjs-export.js' does not provide an export named 'value'"}
| pair | new_unit | escape.ts escapes NEW                                              | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| TOTAL | 37 checks | 4 FAILED |
exit 1
```

### runs/after/pair.new_unit_test_load.out

```
| kind | name               | check                                               | res  | lsc accepts | detail
| pair | new_unit_test_load | candidate.ts userForm NEW                           | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit_test_load | candidate.ts userForm records new:proposed-test     | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): a package binding `userSchema` is read without a trap (candidate.ts:9); a module binding the call reads was set at load, and loading asked the world (candidate.ts:23; loading: get module:schema-kit.s.object); a module binding the call reads was set at load, and loading asked the world (schema.ts:4; loading: get module:schema-kit.s.object)"},{"kind":"new:environment"}]}
| pair | new_unit_test_load | candidate.ts isMissing NEW                          | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit_test_load | candidate.ts isMissing records new:proposed-test    | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): a package binding `NotFoundError` is read without a trap (candidate.ts:14); get module:@acme/errors.NotFoundError.prototype"},{"kind":"new:environment"}]}
| pair | new_unit_test_load | candidate.ts targetOf NEW                           | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit_test_load | candidate.ts targetOf records new:proposed-test     | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): a module binding the call reads was set at load, and loading asked the world (candidate.ts:23; loading: get module:schema-kit.s.object); get module:enum-kit.Target.Legacy; get module:enum-kit.Target.Latest"},{"kind":"new:environment"}]}
| pair | new_unit_test_load | candidate.ts Labels.label NEW                       | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit_test_load | candidate.ts Labels.label records new:proposed-test | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): a module binding the call reads was set at load, and loading asked the world (candidate.ts:23; loading: get module:schema-kit.s.object)"},{"kind":"new:environment"}]}
| pair | new_unit_test_load | candidate.ts formFor NEW                            | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit_test_load | candidate.ts formFor records new:proposed-test      | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): a package binding `userSchema` is read without a trap (candidate.ts:34); a module binding the call reads was set at load, and loading asked the world (candidate.ts:23; loading: get module:schema-kit.s.object); a module binding the call reads was set at load, and loading asked the world (schema.ts:4; loading: get module:schema-kit.s.object)"},{"kind":"new:environment"}]}
| pair | new_unit_test_load | fs-load.ts capped NEW                               | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit_test_load | fs-load.ts capped records new:coverage              | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:coverage","reason":"30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's reach: a module binding the call reads was set at load, and loading asked the world (settings.ts:12; loading: call module:node:fs.existsSync))"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): a module binding the call reads was set at load, and loading asked the world (settings.ts:12; loading: ca
| TOTAL | 12 checks | ALL PASS |
exit 0
```

### runs/after/pair.new_unit_test_imports.out

```
| kind | name                  | check                                                                          | res  | lsc accepts | detail
| pair | new_unit_test_imports | packages/app/src/units.ts later NEW                                            | PASS |             | {"verdict":"NEW","inputs":30,"faults":1}
| pair | new_unit_test_imports | packages/app/src/units.ts later records new:proposed-test                      | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): get arg0.now; call arg0.now; fault arg0.now"},{"kind":"new:environment"}]}
| pair | new_unit_test_imports | packages/app/src/units.ts label NEW                                            | PASS |             | {"verdict":"NEW","inputs":30,"faults":2}
| pair | new_unit_test_imports | packages/app/src/units.ts label records new:proposed-test                      | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): get arg0.next; call arg0.next; fault arg0.next"},{"kind":"new:environment"}]}
| pair | new_unit_test_imports | packages/app/src/units.ts hostKind NEW                                         | PASS |             | {"verdict":"NEW","inputs":30,"faults":3}
| pair | new_unit_test_imports | packages/app/src/units.ts hostKind records new:proposed-test                   | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): get arg0.kind; call arg0.kind; fault arg0.kind"},{"kind":"new:environment"}]}
| pair | new_unit_test_imports | packages/app/src/units.ts gauge NEW                                            | PASS |             | {"verdict":"NEW","inputs":30,"faults":1}
| pair | new_unit_test_imports | packages/app/src/units.ts gauge records new:coverage no new:proposed-test      | FAIL |             | {"missing":[{"kind":"new:coverage","phase":"draw","reason":"names document (main.ts:3)"}],"present":["new:proposed-test"],"records":[{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): get arg0.read; call arg0.read; fault arg0.read"},{"kind":"new:environment"}]}
| pair | new_unit_test_imports | packages/app/src/units.ts bannerText NEW                                       | PASS |             | {"verdict":"NEW","inputs":30,"faults":2}
| pair | new_unit_test_imports | packages/app/src/units.ts bannerText records new:coverage no new:proposed-test | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:coverage","reason":"30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's reach: an import lean cannot follow: `VERSION` (banner.ts:5): the tsconfig path for '@/meta/version' names no file)"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): an import lean cannot follow: `VERSION` (banner.ts:5): the tsconfig path for '@/meta/version' names no file; get arg0.text; call arg
| TOTAL | 10 checks | 1 FAILED |
exit 1
```

### runs/after/pair.world_free_global.out

```
| kind | name              | check                                                                | res  | lsc accepts | detail
| pair | world_free_global | candidate.ts tag NEW                                                 | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | world_free_global | candidate.ts tag records new:coverage new:world no new:proposed-test | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:coverage","reason":"30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's reach: a bridge global binding `DEV` is read without a trap (candidate.ts:15))"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): a bridge global binding `DEV` is read without a trap (candidate.ts:15); a bridge global binding `DEV` is read without a trap (candidate.ts:16)"},{"kind":"new:environment
| pair | world_free_global | candidate.ts key NEW                                                 | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | world_free_global | candidate.ts key records new:coverage no new:proposed-test           | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:coverage","reason":"30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's reach: a bridge global binding `EXTENSION` is read without a trap (candidate.ts:20))"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): a bridge global binding `EXTENSION` is read without a trap (candidate.ts:20)"},{"kind":"new:environment"}]}
| pair | world_free_global | candidate.ts host NEW                                                | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | world_free_global | candidate.ts host records new:proposed-test                          | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:environment"}]}
| TOTAL | 6 checks | ALL PASS |
exit 0
```

### runs/after/pair.world_host_trap.out

```
| kind | name            | check                                                             | res  | lsc accepts | detail
| pair | world_host_trap | candidate.ts shellFor NEW                                         | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | world_host_trap | candidate.ts shellFor records new:proposed-test new:world         | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:environment"}]}
| pair | world_host_trap | candidate.ts relativeToCwd NEW                                    | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | world_host_trap | candidate.ts relativeToCwd records new:proposed-test              | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): get module:process.cwd; call module:process.cwd"},{"kind":"new:environment"}]}
| pair | world_host_trap | candidate.ts hasProcess NEW                                       | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | world_host_trap | candidate.ts hasProcess records new:coverage no new:proposed-test | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:coverage","reason":"30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's reach: names process (candidate.ts:19))"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): names process (candidate.ts:19)"},{"kind":"new:environment"}]}
| TOTAL | 6 checks | ALL PASS |
exit 0
```

### runs/after/pair.world_lacking.out

```
| kind | name          | check                                                            | res  | lsc accepts | detail
| pair | world_lacking | candidate.ts label NEW                                           | PASS |             | {"verdict":"NEW","inputs":30,"faults":1}
| pair | world_lacking | candidate.ts label records new:proposed-test new:world           | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:environment"}]}
| pair | world_lacking | candidate.ts width NEW                                           | PASS |             | {"verdict":"NEW","inputs":30,"faults":4}
| pair | world_lacking | candidate.ts width records new:proposed-test                     | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:environment"}]}
| pair | world_lacking | candidate.ts buildTag NEW                                        | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | world_lacking | candidate.ts buildTag records new:coverage no new:proposed-test  | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:coverage","reason":"30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's reach: a generated module binding `BUILD_ID` is read without a trap (candidate.ts:17))"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): a generated module binding `BUILD_ID` is read without a trap (candidate.ts:17)"},{"kind":"new:environment"}]}
| pair | world_lacking | candidate.ts bannerFor NEW                                       | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | world_lacking | candidate.ts bannerFor records new:coverage no new:proposed-test | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:coverage","reason":"30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call whose arguments or outcome hold a value of lean's world (needs a stub)"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): an asset module binding `banner` is read without a trap (candidate.ts:27)"},{"kind":"new:environment"}]}
| TOTAL | 8 checks | ALL PASS |
exit 0
```

### runs/after/pair.world_wrapper.out

```
| kind | name          | check                                                                      | res  | lsc accepts | detail
| pair | world_wrapper | candidate.ts assetPath NEW                                                 | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | world_wrapper | candidate.ts assetPath records new:coverage new:world no new:proposed-test | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:coverage","reason":"30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's reach: a loader binding `ROOT` is read without a trap (candidate.ts:11))"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): a loader binding `ROOT` is read without a trap (candidate.ts:11); names __dirname (candidate.ts:6)"},{"kind":"new:environment"}]}
| pair | world_wrapper | candidate.ts sameFolder NEW                                                | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | world_wrapper | candidate.ts sameFolder records new:coverage no new:proposed-test          | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:coverage","reason":"30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's reach: names __filename (candidate.ts:15))"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): names __filename (candidate.ts:15)"},{"kind":"new:environment"}]}
| TOTAL | 4 checks | ALL PASS |
exit 0
```

### runs/after/pair.lib_axios.out

```
| kind | name      | check              | res  | lsc accepts | detail
| pair | lib_axios | lane B own WITNESS | FAIL |             | ASK
| TOTAL | 1 checks | 1 FAILED |
exit 1
```

### runs/after/pair.bench_drops.out

```
| kind | name        | check                     | res  | lsc accepts | detail
| pair | bench_drops | theorem generated         | PASS |             | ok
| pair | bench_drops | Equal_warn not proved     | PASS |             | doubles unknown: not encoded: an expression statement that is not an assignment to a local: `noti (0 s); real lemma not proved
| pair | bench_drops | Equal_label_ proved       | PASS |             | doubles proved (0.029 s); real lemma proved
| pair | bench_drops | Equal_twice proved        | PASS |             | doubles proved (0.032 s); real lemma proved
| pair | bench_drops | Equal_badge proved        | PASS |             | proved
| pair | bench_drops | Equal_tag not proved      | PASS |             | withheld: identity shape unreadable on parent, candidate; exposed by: result may carry an input or shared reference
| pair | bench_drops | Equal_report not proved   | PASS |             | doubles unknown: not encoded: an expression statement that is not an assignment to a local: `anno (0 s); real lemma not proved
| pair | bench_drops | Equal_level not proved    | PASS |             | doubles unknown: not encoded: an expression statement that is not an assignment to a local: `noti (0 s); real lemma not proved
| pair | bench_drops | lane B warn ASK           | FAIL |             | WITNESS
| pair | bench_drops | lane B label PASS-bounded | PASS |             | PASS-bounded
| pair | bench_drops | lane B twice PASS-bounded | PASS |             | PASS-bounded
| pair | bench_drops | lane B Badge PASS-bounded | PASS |             | PASS-bounded
| pair | bench_drops | lane B Tag WITNESS        | PASS |             | WITNESS
| pair | bench_drops | lane B report ASK         | FAIL |             | PASS-bounded
| pair | bench_drops | lane B level WITNESS      | PASS |             | WITNESS
| TOTAL | 15 checks | 2 FAILED |
exit 1
```

### runs/after/new-unit-test.out

```
| new-reach | the statements of a unit no parent holds are probed and counted | PASS | listed 7, reached 7, missed [] |
| new-reach | the record lists the lines of the statements it counted, so a reader knows which lines the test runs | PASS | lines [3,3,4,4,5,5,6], listed 7 |
| new-test-cases | every closed call is a case | PASS | closed 24, cases 5 |
| new-test-source | a returned value prints as its JavaScript | PASS |     expect(bucket(0, "")).toEqual(":zero"); |     expect(bucket(1, "")).toEqual(":positive(1)"); |
| new-test-check | the text runs under the runner model against the candidate | PASS | {"files":1,"selected":5,"passed":5,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| new-test-mutants | mutants planted in the unit are told apart by the kept cases | PASS | planted 15, killed 15 |
| new-test | the writer runs: a record, or the reason none is written | PASS | proposed |
| new-test-world | a unit that asks the world gets a test from its calls and lean's answers to them | PASS | world {"asked":24,"stubs":3,"calls":6,"surfaces":["global:fetch"]}, check {"files":1,"selected":3,"passed":3,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| new-test-stubs | the answers are stubs in the runner's dialect, and the test passes under them | PASS | vi.mock("node:fs", () => { const m = { readFileSync: vi.fn(), writeFileSync: vi.fn() }; return { ...m, default: m }; }); |     vi.mocked(stu; check {"files":1," |
| new-test-calls | the requests the unit made are asserted (a write's path and content) | PASS | calls 8: expect(stub_node_fs.writeFileSync).toHaveBeenNthCalledWith(1, "note.txt", ""); |
| url-strings | a unit that hands a string to the URL parser meets one it admits (the request is made) | PASS | const fetchStub = vi.fn().mockResolvedValueOnce(new Response("false", { status: 200, statusText: "OK", headers: { "content-type": "applicati |
| plain | an alias of another workspace package's own tsconfig is followed (`@lib/tick` from Clock.now): the unit gets a test (lane w9cs: an alias not followed is an undeclared module the world answers, and its trapped use is no stop, so the row is plain; the gauge row below is the mechanism's) | PASS | cases 3, check {"files":1,"selected":3,"passed":3,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| reach-resolve | a workspace package is read from its source, named by its manifest's build entry (dist/main.js from src/main.ts): what the source reads is seen | PASS | every admitted input reached the world (24 of 24): names document (main.ts:3); get arg0.read; call arg0.read |
| reach-packages | a package the repository declares and the checkout does not install is a package lean fakes (`v7` of uuid, called): the unit gets a test | PASS | cases 2, check {"files":1,"selected":2,"passed":2,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| reach-builtins | a Node builtin read without Node's declarations is a world surface lean answers (`isIP` of node:net, called): the unit gets a test | PASS | cases 4, check {"files":1,"selected":4,"passed":4,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| reach-reason | an import still not followed names why (`@/meta/version`: the tsconfig path names no file) | PASS | every admitted input reached the world (24 of 24): an import lean cannot follow: `VERSION` (banner.ts:5): the tsconfig path for '@/meta/version' names no file;  |
| new-test-caller | an unexported helper gets a test through its exported caller (normalise through key): every statement of the helper reached | PASS | through ["key"], listed 2, reached 2, check {"files":1,"selected":1,"passed":1,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| new-test-through | the test imports and calls the caller, asserting its outcome; mutants planted in the helper are killed through it | PASS | expect(key("", "")).toEqual(":");; mutants planted 1 (in normalise 1), killed 1 |
| new-test-caller-none | no exported caller reaches the helper on an admitted draw: the reason names the callers tried and the first statement none reached | PASS | the unit special is not exported and no exported caller completes a statement of it on a drawn input: tried label (24 admitted call(s)); the first statement non |
| plain | a helper two calls below its exported caller is tested through it (quote through line, by field) | PASS | through ["line"], reached 1 of 1, check {"files":1,"selected":1,"passed":1,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| plain | a private merge of two record lists is tested through its exported builder (mergeNotes through buildPrompt) | PASS | reached 6 of 6, mutants 4/4, check {"files":1,"selected":1,"passed":1,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| new-test-receiver | a helper only a class member calls is tested through it, on a receiver its constructor builds (pad through Ticket.code) | PASS | through ["Ticket.code"], receiver {"constructed":3}, mutants 4/4, check {"files":1,"selected":3,"passed":3,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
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
| w9av-unresolved | a parameter whose declared type the program cannot resolve admits lean's handle; the test passes the input stub it builds | PASS | stand-in {"inputs":7,"closed":7,"world":0} of 12; expect(spanLabel(input_arg0, "")).toEqual(""); check {"files":1,"selected":3,"passed":3,"failed":0,"world":0," |
| w9av-stand-in | a stand-in is no fact: a call that throws without reading its unresolved argument claims no fault | PASS | stand-in {"inputs":7,"closed":7,"world":0}, admitted 0, 0 new:fault; no drawn input is one the declared types say they admit (5 of 12: a parameter type lean rea |
| w9av-cut-leaves | a primitive leaf past lean's depth bound is drawn and admitted as its primitive: the unit gets a test | PASS | admitted 12 of 12, closed 12; expect(deepName({ a: { b: { c: { d: { e: { length: "", name: "vf7yi" }, length: "vi7vo" }, length: "xx" }, length: "xx" }, length: |
| w9av-unread-type | an object type lean reads no member of (an empty interface, a record past the depth bound) admits lean's handle; the test passes input stubs | PASS | stand-in {"inputs":8,"closed":8,"world":0} of 12; const input_arg1_a_b_c_d_e_held = {}; const input_arg0 = {}; check {"files":1,"selected":2,"passed":2,"failed" |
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
| new-test-receiver | a method is called on a receiver its constructor builds from a drawn config object; the outcome and the receiver's fields are asserted (Meter.record) | PASS | receiver {"kind":"constructed","kinds":{"constructed":6},"asserted":12}, reached 6 of 6, mutants 13/13, check {"files":1,"selected":6,"passed":6,"failed":0,"wor |
| new-test-receiver-need | a constructed receiver that completes every statement: no plain object is drawn beside it (Meter.record: half the draws) | PASS | tried {"constructed":{"draws":24,"admitted":24},"object":{"draws":0,"admitted":0,"skipped":"every probed statement completed on a constructed receiver"}}, usabl |
| new-test-receiver | a constructor that reads a file: the read is stubbed with lean's answer before the receiver is built, and asserted (Template.fill) | PASS | receiver {"constructed":1,"object":1}, world {"asked":34,"stubs":2,"calls":2,"surfaces":["input","module:node:fs","receiver"]}, check {"files":1,"selected":2,"p |
| new-test-receiver | a constructor no draw reaches (its base's, in another module): the receiver is an object of the prototype holding the fields the method read (Shelf.count) | PASS | receiver {"kind":"object","fields":["items","limit"]}; const input_this = { items: new Map([]), limit: 0 }; |
| new-test-receiver | no receiver a test builds: the reason names what stopped each kind (a constructor asking the world where no stub answers; a private name) | PASS | 24 call(s), 24 of them asking lean's world, none a test can restate: 24 a call that asks the world where no stub answers (needs a stub of a surface no test stub |
| new-test-receiver | a helper only a member of an unexported class calls: the reason names the class | PASS | the unit slugOf is not exported and no exported function of its file calls it; called by Index.add (its class Index is not exported): the repository's runner ca |
| new-test-receiver-reach | a branch only another method opens (a private field): the test holds the rest, the branch reported with the field it reads (Session.describe) | PASS | unreached [{"line":57,"reads":["this.#token"]}], statements {"listed":3,"reached":2,"lines":[57,57,58],"missed":[],"unreached":[57],"gaps":[{"side":"candidate", |
| new-test-static-and-getter | a static member is called on its class, no receiver built (Meter.parse) | PASS | expect(() => Meter.parse("")).toThrow("no unit in \"\"");; check {"files":1,"selected":3,"passed":3,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| new-test-static-and-getter | a getter is read as a property (Meter.remaining) | PASS | it("self.remaining -> 9007199254740991", () => {; check {"files":1,"selected":2,"passed":2,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| new-test-static-and-getter | a setter is assigned; what it leaves on the receiver is asserted (Meter.allowance) | PASS | it("self.allowance = 0", () => {; asserted 8; check {"files":1,"selected":4,"passed":4,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| plain | two runs of the writer on a member are byte-equal (Meter.record; Template.fill; Shelf.count; Meter.parse; Meter.get_remaining; Session.describe) | PASS | Meter.record: 1866 bytes equal; Template.fill: 900 bytes equal; Shelf.count: 339 bytes equal; Meter.parse: 529 bytes equal; Meter.get_remaining: 478 bytes equal |
| plain | two runs of the writer through a caller are byte-equal (normalise through key; readerAt through openDir) | PASS | normalise: text 214 bytes, equal; record equal; readerAt: text 1713 bytes, equal; record equal |
| w9cq-load-stubs | a schema a module builds at load from a package: the package is stubbed at load, the test passes (userForm) | PASS | loads ["@acme/di","schema-kit"]; check {"files":1,"selected":1,"passed":1,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| w9cq-load-stubs | a package class read as a value (instanceof): the package is stubbed at load (isMissing) | PASS | loads ["@acme/errors"]; check {"files":1,"selected":1,"passed":1,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| w9cq-load-stubs | a class a DI package decorates at load: the decorator stub keeps the class (Labels.label) | PASS | loads ["@acme/di","schema-kit"]; cases 2; check {"files":1,"selected":2,"passed":2,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| w9cq-held-bindings | a handle the outcome holds is the module binding that holds it (userForm: schema: userSchema) | PASS | bound ["userSchema"] |
| w9cq-held-bindings | a handed-out function whose outcome holds the module's package value (formFor) | PASS | drives {"cases":1,"calls":3}; bound ["userSchema"] |
| w9cq-held-bindings | a package enum member held as a value is the stub's member (targetOf) | PASS | bound ["stub_enum_kit.Target.Legacy"] |
| plain | a binding a behavioural fake set at load (a file read) keeps its refusal, naming the read (fs-load.ts capped) | PASS | 24 call(s), 24 of them asking lean's world, none a test can restate: 24 a call that asks the world where no stub answers (needs a stub of a surface no test stub |
| plain | two runs of the writer on a load-stubbed unit are byte-equal (userForm; targetOf) | PASS | 1684 bytes equal; 2366 bytes equal |
| plain | two runs of the writer on a script are byte-equal | PASS | text 4072 bytes, equal; record equal |
new-unit-test: 74 checks, 0 failed
exit 0
```

### runs/after/opaque-unit-break.out

```
FAIL step line var (wld, retb, u) := ext_block_x(wld, u);
FAIL step signature {"id":"block_x","ins":["World","U"],"out":"(World, Option<int>, U)"}
exit 1
```

### runs/before/pair.new_unit_test_imports.out

```
| kind | name                  | check                                                                          | res  | lsc accepts | detail
| pair | new_unit_test_imports | packages/app/src/units.ts later NEW                                            | PASS |             | {"verdict":"NEW","inputs":30,"faults":1}
| pair | new_unit_test_imports | packages/app/src/units.ts later records new:proposed-test                      | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): get arg0.now; call arg0.now; fault arg0.now"},{"kind":"new:environment"}]}
| pair | new_unit_test_imports | packages/app/src/units.ts label NEW                                            | PASS |             | {"verdict":"NEW","inputs":30,"faults":2}
| pair | new_unit_test_imports | packages/app/src/units.ts label records new:proposed-test                      | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): get arg0.next; call arg0.next; fault arg0.next"},{"kind":"new:environment"}]}
| pair | new_unit_test_imports | packages/app/src/units.ts hostKind NEW                                         | PASS |             | {"verdict":"NEW","inputs":30,"faults":3}
| pair | new_unit_test_imports | packages/app/src/units.ts hostKind records new:proposed-test                   | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): get arg0.kind; call arg0.kind; fault arg0.kind"},{"kind":"new:environment"}]}
| pair | new_unit_test_imports | packages/app/src/units.ts gauge NEW                                            | PASS |             | {"verdict":"NEW","inputs":30,"faults":1}
| pair | new_unit_test_imports | packages/app/src/units.ts gauge records new:coverage no new:proposed-test      | FAIL |             | {"missing":[{"kind":"new:coverage","phase":"draw","reason":"names document (main.ts:3)"}],"present":["new:proposed-test"],"records":[{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): get arg0.read; call arg0.read; fault arg0.read"},{"kind":"new:environment"}]}
| pair | new_unit_test_imports | packages/app/src/units.ts bannerText NEW                                       | PASS |             | {"verdict":"NEW","inputs":30,"faults":2}
| pair | new_unit_test_imports | packages/app/src/units.ts bannerText records new:coverage no new:proposed-test | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:coverage","reason":"30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's reach: an import lean cannot follow: `VERSION` (banner.ts:5): the tsconfig path for '@/meta/version' names no file)"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (30 of 30): an import lean cannot follow: `VERSION` (banner.ts:5): the tsconfig path for '@/meta/version' names no file; get arg0.text; call arg
| TOTAL | 10 checks | 1 FAILED |
exit 1
```

### runs/before/pair.lib_axios.out

```
| kind | name      | check              | res  | lsc accepts | detail
| pair | lib_axios | lane B own WITNESS | FAIL |             | ASK
| TOTAL | 1 checks | 1 FAILED |
exit 1
```

### runs/before/pair.bench_drops.out

```
| kind | name        | check                     | res  | lsc accepts | detail
| pair | bench_drops | theorem generated         | PASS |             | ok
| pair | bench_drops | Equal_warn not proved     | PASS |             | doubles unknown: not encoded: an expression statement that is not an assignment to a local: `noti (0 s); real lemma not proved
| pair | bench_drops | Equal_label_ proved       | PASS |             | doubles proved (0.028 s); real lemma proved
| pair | bench_drops | Equal_twice proved        | PASS |             | doubles proved (0.028 s); real lemma proved
| pair | bench_drops | Equal_badge proved        | PASS |             | proved
| pair | bench_drops | Equal_tag not proved      | PASS |             | withheld: identity shape unreadable on parent, candidate; exposed by: result may carry an input or shared reference
| pair | bench_drops | Equal_report not proved   | PASS |             | doubles unknown: not encoded: an expression statement that is not an assignment to a local: `anno (0 s); real lemma not proved
| pair | bench_drops | Equal_level not proved    | PASS |             | doubles unknown: not encoded: an expression statement that is not an assignment to a local: `noti (0 s); real lemma not proved
| pair | bench_drops | lane B warn ASK           | FAIL |             | WITNESS
| pair | bench_drops | lane B label PASS-bounded | PASS |             | PASS-bounded
| pair | bench_drops | lane B twice PASS-bounded | PASS |             | PASS-bounded
| pair | bench_drops | lane B Badge PASS-bounded | PASS |             | PASS-bounded
| pair | bench_drops | lane B Tag WITNESS        | PASS |             | WITNESS
| pair | bench_drops | lane B report ASK         | FAIL |             | PASS-bounded
| pair | bench_drops | lane B level WITNESS      | PASS |             | WITNESS
| TOTAL | 15 checks | 2 FAILED |
exit 1
```

### runs/before/opaque-unit-break.out

```
FAIL step line var (wld, retb, u) := ext_block_x(wld, u);
FAIL step signature {"id":"block_x","ins":["World","U"],"out":"(World, Option<int>, U)"}
exit 1
```

### runs/ids.before.jsonl

```
{"checkout": "/root/da-bench/w9cs2/checkouts/cline__cline#13857", "id": "cline__cline#13857~m1", "laneB": "WITNESS", "laneB_bound": {"component": false, "reached": {"body": 30, "guard": 0}, "search": {"kept": 0, "reached": 8, "reachedByDraws": 8, "stop": "every target branch reached by the draws", "targets": 8, "tried": 0}, "unreached": []}, "lean": "/root/da-bench/w9cs2/base", "reason": "", "seconds": 159.6, "verdict": "WITNESS"}
{"checkout": "/root/da-bench/w9cs2/checkouts/cline__cline#13857", "id": "cline__cline#13857~m2", "laneB": "PASS-bounded", "laneB_bound": {"component": false, "reached": {"body": 58, "guard": 0}, "search": {"kept": 0, "reached": 4, "reachedByDraws": 4, "stop": "input bound", "targets": 8, "tried": 30}, "unreached": [1342, 1342, 1343, 1343]}, "lean": "/root/da-bench/w9cs2/base", "reason": "no input completes line 1343 (`throw new CloudSessionError(`): the condition at line 1342 (`knownForSend && isExpiredRecord(knownForSend)`) never took its true branch (parent); no input completes line", "seconds": 134.3, "verdict": "PASS-bounded"}
{"checkout": "/root/da-bench/w9cs2/checkouts/cline__cline#13799", "id": "cline__cline#13799~m1", "laneB": "WITNESS", "laneB_bound": {"component": false, "reached": {"body": 30, "guard": 0}, "search": {"kept": 0, "reached": 2, "reachedByDraws": 2, "stop": "every target branch reached by the draws", "targets": 2, "tried": 0}, "unreached": []}, "lean": "/root/da-bench/w9cs2/base", "reason": "", "seconds": 6.5, "verdict": "WITNESS"}
{"checkout": "/root/da-bench/w9cs2/checkouts/cline__cline#13799", "id": "cline__cline#13799~m2", "laneB": "WITNESS", "laneB_bound": {"component": false, "reached": {"body": 30, "guard": 0}, "search": {"kept": 0, "reached": 4, "reachedByDraws": 4, "stop": "no change left", "targets": 6, "tried": 25}, "unreached": [22, 22]}, "lean": "/root/da-bench/w9cs2/base", "reason": "", "seconds": 7.7, "verdict": "WITNESS"}
{"checkout": "/root/da-bench/w9cs2/checkouts/cline__cline#13799", "id": "cline__cline#13799~m3", "laneB": "PASS-bounded", "laneB_bound": {"component": false, "reached": {"body": 30, "guard": 0}, "search": {"kept": 0, "reached": 4, "reachedByDraws": 4, "stop": "no change left", "targets": 6, "tried": 25}, "unreached": [22, 22]}, "lean": "/root/da-bench/w9cs2/base", "reason": "the records agree on the 6 input(s) that complete line 22 (parent); the records agree on the 6 input(s) that complete line 22 (candidate)", "seconds": 9.2, "verdict": "PASS-bounded"}
{"checkout": "/root/da-bench/w9cs2/checkouts/mrdoob__three.js#35267", "id": "mrdoob__three.js#35267~m3", "lean": "/root/da-bench/w9cs2/base", "verdict": "file-differs"}
```

### runs/ids.after.jsonl

```
{"checkout": "/root/da-bench/w9cs2/checkouts/cline__cline#13857", "id": "cline__cline#13857~m1", "laneB": "WITNESS", "laneB_bound": {"component": false, "reached": {"body": 30, "guard": 0}, "search": {"kept": 0, "reached": 8, "reachedByDraws": 8, "stop": "every target branch reached by the draws", "targets": 8, "tried": 0}, "unreached": []}, "lean": "/root/lanes/w9cs2-world-asks/tree", "reason": "", "seconds": 201.4, "verdict": "WITNESS"}
{"checkout": "/root/da-bench/w9cs2/checkouts/cline__cline#13857", "id": "cline__cline#13857~m2", "laneB": "PASS-bounded", "laneB_bound": {"component": false, "reached": {"body": 58, "guard": 0}, "search": {"kept": 0, "reached": 4, "reachedByDraws": 4, "stop": "input bound", "targets": 8, "tried": 30}, "unreached": [1342, 1342, 1343, 1343]}, "lean": "/root/lanes/w9cs2-world-asks/tree", "reason": "no input completes line 1343 (`throw new CloudSessionError(`): the condition at line 1342 (`knownForSend && isExpiredRecord(knownForSend)`) never took its true branch (parent); no input completes line", "seconds": 137.9, "verdict": "PASS-bounded"}
{"checkout": "/root/da-bench/w9cs2/checkouts/cline__cline#13799", "id": "cline__cline#13799~m1", "laneB": "WITNESS", "laneB_bound": {"component": false, "reached": {"body": 30, "guard": 0}, "search": {"kept": 0, "reached": 2, "reachedByDraws": 2, "stop": "every target branch reached by the draws", "targets": 2, "tried": 0}, "unreached": []}, "lean": "/root/lanes/w9cs2-world-asks/tree", "reason": "", "seconds": 6.4, "verdict": "WITNESS"}
{"checkout": "/root/da-bench/w9cs2/checkouts/cline__cline#13799", "id": "cline__cline#13799~m2", "laneB": "WITNESS", "laneB_bound": {"component": false, "reached": {"body": 30, "guard": 0}, "search": {"kept": 0, "reached": 4, "reachedByDraws": 4, "stop": "no change left", "targets": 6, "tried": 25}, "unreached": [22, 22]}, "lean": "/root/lanes/w9cs2-world-asks/tree", "reason": "", "seconds": 8.1, "verdict": "WITNESS"}
{"checkout": "/root/da-bench/w9cs2/checkouts/cline__cline#13799", "id": "cline__cline#13799~m3", "laneB": "PASS-bounded", "laneB_bound": {"component": false, "reached": {"body": 30, "guard": 0}, "search": {"kept": 0, "reached": 4, "reachedByDraws": 4, "stop": "no change left", "targets": 6, "tried": 25}, "unreached": [22, 22]}, "lean": "/root/lanes/w9cs2-world-asks/tree", "reason": "the records agree on the 6 input(s) that complete line 22 (parent); the records agree on the 6 input(s) that complete line 22 (candidate)", "seconds": 9.8, "verdict": "PASS-bounded"}
{"checkout": "/root/da-bench/w9cs2/checkouts/mrdoob__three.js#35267", "id": "mrdoob__three.js#35267~m3", "lean": "/root/lanes/w9cs2-world-asks/tree", "verdict": "file-differs"}
```

### runs/three.before.json

```
{"checkout": "/root/da-bench/w9cs2/checkouts/mrdoob__three.js#35267", "id": "mrdoob__three.js#35267~m3", "laneB": "WITNESS", "laneB_bound": {"component": false, "reached": {"body": 30, "guard": 0}, "search": {"kept": 0, "reached": 8, "reachedByDraws": 8, "stop": "every target branch reached by the draws", "targets": 8, "tried": 0}, "unreached": []}, "lean": "/root/da-bench/w9cs2/base", "reason": "", "seconds": 30.0, "verdict": "WITNESS"}
```

### runs/three.after.json

```
{"checkout": "/root/da-bench/w9cs2/checkouts/mrdoob__three.js#35267", "id": "mrdoob__three.js#35267~m3", "laneB": "WITNESS", "laneB_bound": {"component": false, "reached": {"body": 30, "guard": 0}, "search": {"kept": 0, "reached": 8, "reachedByDraws": 8, "stop": "every target branch reached by the draws", "targets": 8, "tried": 0}, "unreached": []}, "lean": "/root/lanes/w9cs2-world-asks/tree", "reason": "", "seconds": 28.8, "verdict": "WITNESS"}
```
