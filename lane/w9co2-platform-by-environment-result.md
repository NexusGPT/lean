# w9co2-platform-by-environment: the result

Lane `lane/w9co2-platform-by-environment`, head 46df947688 (the code is final at 136d4a197d; 46df947688 adds a design-note
sentence). It includes lane w9cy (f52b4e5a43) and the shared head 7059424d50. Work dir `/root/da-bench/w9co2/work`.
Done by Claude Opus 5.5 (commits carry `Co-Authored-By: Claude Opus 5.5`; the brief's line named Fable 5.1, a model
that did not do this work).

## The mechanism

The browser's objects (lane w9co's set: lib.dom's classes and typed host objects) exist in a sandbox only when the
environment the package's own tests run in is a browser kind. `exec/environment.mjs` `hostObjects(reading)` decides
this, and three places read it:
- `exec/fakes/web/index.mjs` `GLOBAL_SETS`: the platform set is marked as a browser set.
- `exec/run.mjs` `sandbox`: `installEnvironment` adds the platform set after the reading.
- `exec/new-unit.mjs` `platformTrap`: a trapped read counts only where the fake exists.

The kind comes from the repository's own statements. w9cy's reading already covered vitest `environment`, jest
`testEnvironment`, custom environments and docblocks. This lane adds:
- vitest `test.browser.enabled` and `environmentMatchGlobs`;
- a runner-less `test` script that runs karma or web-test-runner, or a `node` file importing a browser driver (three.js);
- a jest wrapper whose named configs all agree on one kind (React).

Under node, or with no configuration, the set is absent, as it was before w9co. The record names the kind:
`bound.environment[].kind` and `new:environment`, where `globals.hostObjects` follows the same predicate.
`LEAN_BREAK=w9co2-platform-by-kind` puts the set everywhere, as w9co had it. Nothing names a repository or a global.
Design note: `langs/ts/design/w9co2-platform-by-environment.md`.

## Pairs (before: shared head with w9co; after: this lane)

| pair | before | after |
|---|---|---|
| lib_axios | lane B own ASK (FAIL, want WITNESS) | 1 checks ALL PASS |
| bench_drops | warn WITNESS, report PASS-bounded (2 FAILED of 15) | 15 checks ALL PASS |
| new_unit_test_imports | gauge gets new:proposed-test, no `names document` stop (1 FAILED of 10) | 10 checks ALL PASS |
| platform_reads / platform_extends / new_unit_platform | green with no config | green, once each fixture declares a browser kind (vitest jsdom config / jest testEnvironment jsdom in package.json / vitest happy-dom config, added by this lane) |
| env_node_document (new: vitest environment node) | where, heading, hostOf WITNESS (the set everywhere) | PASS-bounded; under the break WITNESS (bUnder and lib-break 3/3) |
| env_no_config | heading WITNESS | heading PASS-bounded (both sides throw at document, as before w9co); w9cy's row restated |

Final pair runs on 136d4a197d (`node tests/run.mjs --pair <name>`):
```
lib_axios: | TOTAL | 1 checks | ALL PASS |
bench_drops: | TOTAL | 15 checks | ALL PASS |
new_unit_test_imports: | TOTAL | 10 checks | ALL PASS |
platform_reads: | TOTAL | 7 checks | ALL PASS |
platform_extends: | TOTAL | 4 checks | ALL PASS |
new_unit_platform: | TOTAL | 4 checks | ALL PASS |
env_node_document: | TOTAL | 6 checks | ALL PASS |
env_no_config: | TOTAL | 4 checks | ALL PASS |
env_jsdom_document: | TOTAL | 2 checks | ALL PASS |
env_jest_mapper: | TOTAL | 2 checks | ALL PASS |
env_setup_global: | TOTAL | 2 checks | ALL PASS |
env_config_alias: | TOTAL | 2 checks | ALL PASS |
```

Other changes outside the owned files, each forced by this lane:
- `tests/run.mjs`: a candidate-only step is keyed by every file of its pair folder (lane B's steps already were). A
  config beside the unit decides its kind, and the stale cache hid that.
- `tests/w9co-platform-globals.mjs` and the `break` rows of platform_reads and platform_extends: the w9co break now
  names `w9co-platform-globals,w9cy-environment-kind`. Under a browser kind, w9cy's generic host fakes answer when
  w9co's typed set is off (the convention in tests/break.mjs for a second mechanism that also answers).
- `tests/w9cy-environment.mjs` `w9cy-environment-record` row: heading PASS-bounded with `hostObjects 0`. That test's
  own header already said "both sides fail at the read, PASS-bounded".
- Already failing on the shared head 5ece7aca1e, not touched: the platform_reads `isParser` break row (WITNESS ->
  WITNESS under LEAN_BREAK=w9co-platform-globals). Not this lane's to fix either: w9co's typed `document` fake has
  `typeof` 'function', where a browser says 'object'.

## Check lines (verbatim, lean 46df947688)

```
node tests/w9co2-platform-by-environment.mjs -> exit 0: w9co2: 2 checks, 0 failed
node tests/w9co2-platform-by-environment.mjs --break -> exit 0: w9co2: 2 checks under their breaks, 0 failed
node tests/w9cy-environment.mjs -> exit 0: w9cy: 6 + reading checks, 0 failed
node tests/w9cy-environment.mjs --break -> exit 0: w9cy: 6 checks under their breaks, 0 failed
node tests/w9co-platform-globals.mjs -> exit 0: w9co: 2 checks, 0 failed
node tests/w9co-platform-globals.mjs --break -> exit 0: w9co: 2 checks under their breaks, 0 failed
node tests/new-unit-test.mjs -> exit 0: new-unit-test: 66 checks, 0 failed
node tests/opaque-unit.mjs --break -> exit 1: FAIL step signature {"id":"block_x","ins":["World","U"],"out":"(World, Option<int>, U)"}
node tests/lib-break.mjs --pair env_node_document --jobs 2 -> exit 0: lib-break: 3 rows, 0 failed
```

## Measured

**three.js#34585** (`bench/new_unit_facts.py --set dev --only mrdoob__three.js#34585 --jobs 2 --load-max 120`, lean
1057b80ab0; the checkout needs `GIT_ALTERNATE_OBJECT_DIRECTORIES=<full fetch>/.git/objects`, because the promisor fetch
of the PR's blobs fails):

| lean | units | verdicts | proposed tests | `names document` stops | kind |
|---|---|---|---|---|---|
| c8eb6a1eef (before w9co; w9co's record) | 18 | 15 NEW, 3 ASK | 2 | 12 (4 by it alone) | - |
| f7b2aa31b4 (w9co head; w9co's record) | 18 | 15 NEW, 3 ASK | 4 | 0 | - |
| 1057b80ab0 (this lane) | 18 | 15 NEW, 3 ASK | 4 | 0 | browser: "the test-unit script of package.json runs test/unit/puppeteer.unit.js, which drives a browser (puppeteer)" (15 rows) |

Kept. Without the test-script reading, three.js has no configuration lean could read (no vitest, jest or mocha), and
the gain would be lost.

**The census of kinds** (`kind-census.mjs`, `kind-census.{md,json}`; 296 dev PRs from bench/splits/dev.txt, deduplicated;
the brief says 266, the split holds 296; every changed code file read in its package; skeletons of each PR's head
commit, 4 approximate):

| class | packages | files | repositories |
|---|---|---|---|
| browser | 121 | 846 | 12 |
| node (declared) | 203 | 1552 | 33 |
| node (runner default) | 97 | 731 | 17 |
| none | 105 | 174 | 4 |

PRs by the classes of their packages (118 touch a browser package, 139 node only, 33 no configuration, 6 node + none; 296):

- browser: 79
- node (declared): 67
- node (runner default): 61
- none: 33
- mixed: browser + node (declared): 30
- mixed: node (declared) + node (runner default): 11
- mixed: node (runner default) + none: 6
- mixed: browser + node (runner default): 4
- mixed: browser + node (runner default) + none: 3
- mixed: browser + node (declared) + node (runner default): 2

Per repository:

- bluewave-labs__Checkmate: node (declared) node (server/jest.config.ts): 117; node (runner default) node (client/vite.config.ts): 67
- cline__cline: node (declared) node (apps/examples/desktop-app/vitest.config.ts): 189; node (declared) node (sdk/packages/core/vitest.config.ts): 166; node (declared) node (apps/vscode/vitest.config.ts): 105; browser jsdom (apps/vscode/webview-ui/vite.config.ts): 41
- facebook__react: browser jsdom (package.json): 476; node (runner default) node (compiler/packages/babel-plugin-react-compiler/jest.config.js): 100; node (declared) node (package.json): 14; browser jsdom (fixtures/flight/package.json): 10
- google-gemini__gemini-cli: node (runner default) node (packages/core/vitest.config.ts): 137; node (runner default) node (vitest's default): 35; node (declared) node (packages/cli/vitest.config.ts): 22
- immich-app__immich: node (runner default) node (server/test/vitest.config.mjs): 68; browser happy-dom (web/vite.config.ts): 35; none node (no test configuration: the sandbox defaults): 5; node (runner default) node (e2e/vitest.config.ts): 3
- microsoft__typescript-go: node (runner default) node (node --test: Node): 103; none node (no test configuration: the sandbox defaults): 85
- mrdoob__three.js: browser browser (the test-unit script of package.json runs test/unit/puppeteer.unit.js,): 151
- n8n-io__n8n: node (declared) node (packages/cli/vitest.config.ts): 586; browser jsdom (packages/frontend/editor-ui/vitest.config.mts): 116; node (declared) node (packages/@n8n/agents/vite.config.ts): 88; none node (no test configuration: the sandbox defaults): 49
- nodejs__node: none node (no test configuration: the sandbox defaults): 35
- sveltejs__svelte: node (runner default) node (vitest.config.js): 172; browser jsdom (vitest.config.js): 1

A browser kind comes from: jsdom (vitest/jest config, React's six wrapper configs, cline's webview-ui, n8n's editor-ui
through `@n8n/vitest-config/frontend`), happy-dom (immich web), browser (three.js's puppeteer test script, 151 files).
Census trees: w9cy's fallback checkouts are gone, so this lane rebuilt the skeletons of 94 PRs (n8n, svelte, node) and
54 runner-less ones (three.js, typescript-go, immich) with the files their scripts run. n8n's skeletons were patched
with the source of the workspace package their configs import.

**Quick set** (`bash /root/runs/quick-branch.sh w9co2 /root/da-bench/w9co2/work/tree-136d4a197d 136d4a197d`, a frozen
worktree):
```
quick-w9co2-136d4a197d-1 exit 0: 136d4a197d M rendered 19 of 20 (95.0 %), record 17 of 20, completed 20 of 20, wall 35.7 min
Raw: quick-w9co2-136d4a197d-1 completed 20, record 17, rendered 19; quick-c8eb6a1eef-lead-1 completed 17, record 17, rendered 19. Outcome differs on the intersection: none.
MOVE: outcomes equal on the intersection, M precision 0.6333 vs base 0.6333, comment sets differ (9 neither)
```
Determinism: 27 of 27 byte-equal; 0 timeout rows. An earlier run on a376c60cdc was stopped. It read the live tree while
I edited it; its folders are removed.

**The whole suite** (`JOBS=6 node tests/run.mjs`, lean 46df947688, wall 3223 s): `| TOTAL | 6493 checks | 14 FAILED |`.
```
| differential      | pattern_defaults                         | 3 inputs, TS vs Dafny                                                                                                                                                                              
| pair              | cex_record_field                         | lane B lane PASS-bounded                                                                                                                                                                           
| pair              | cex_record_field                         | counterexample lane WITNESS                                                                                                                                                                        
| pair              | cex_string_literal                       | lane B route PASS-bounded                                                                                                                                                                          
| pair              | cex_string_literal                       | counterexample route WITNESS                                                                                                                                                                       
| pair              | conditional_expressions                  | theorem generated                                                                                                                                                                                  
| pair              | opaque_copied_argument                   | theorem generated                                                                                                                                                                                  
| pair              | opaque_for_in                            | break opaque-drop-read: Equal_upstream flips to proved (a false PASS-proved without the mechanism)                                                                                                 
| pair              | opaque_read_after_call                   | break handle-write: Equal_written flips to proved (a false PASS-proved without the mechanism)                                                                                                      
| pair              | search_boundary                          | lane B refKey WITNESS                                                                                                                                                                              
| pair              | search_boundary                          | search refKey: WITNESS with it (source: search)                                                                                                                                                    
| runtime           | search-inputs                            | the diff mapped to the unit's branches; a kept input continued; two pairs PASS-bounded off and WITNESS by search on; byte-equal reruns                                                             
| runtime           | w1h-breaks                               | every w1h pair goes red with each of its mechanisms switched off                                                                                                                                   
| repo              | pr intake                                | coverage and preview                                                                                                                                                                               
```
- 10 rows: the brief's baseline (search_boundary x2, cex_record_field x2, cex_string_literal x2, conditional_expressions,
  opaque_copied_argument, opaque_for_in, opaque_read_after_call).
- 4 rows outside that list, each run alone on this lane and on the shared head 7059424d50, with the same result:
  - `pr intake`: `1 !== 0` at test.mjs:51, on both trees.
  - `w1h-breaks`: "3 run(s) wrong" on both, the same rows. The only text difference is the `new:environment` record
    w9cy adds.
  - `search-inputs`: the same crash on both.
  - `pattern_defaults`: Dafny "Translation was aborted", with a byte-identical .dfy on both trees; this lane touches
    no translator file.

  None is caused by this lane.

## Not done

- The test-writer measurement on the dev split (`new_unit_facts.py --set dev`, all PRs) was not run. three.js#34585
  is the measured new-unit case.
